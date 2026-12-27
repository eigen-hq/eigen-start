// The platform API, typed from api/openapi.json. Every request carries the
// sign-in's token; without one, or when the API refuses it, the browser goes
// to the login, unless it never took a brand-new one. It also says which
// language the page speaks, so the platform answers in it.
import createClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "./schema";
import { circles, fresh, justSignedIn, last, LoginError, refused, signedInFor, signIn, signInAgain, token } from "./auth.ts";
import { patient } from "./patient.ts";
import { lang, w } from "../words/index.ts";

export type Schemas = components["schemas"];
/** A failure as the API answers it (E-519). */
export type Problem = Schemas["Error"];

export class ApiError extends Error {
  readonly problem: Problem;
  /** The language its words are in. */
  readonly language: string;
  constructor(problem: Problem, language: string) {
    super(problem.error);
    this.problem = problem;
    this.language = language;
  }
}

/** While the person was signed out everywhere (a lost computer) or their account is closed, nothing leaves on its own: they read what happened first. */
export const held = { on: false };

let leaving: Promise<void> | undefined;
const LEAVES = "/v0/me/devices/{id}/lost";
/**
 * Runs the step that signs the person out everywhere, here too (LEAVES). The platform may refuse other calls before the
 * step has answered: they wait for its end, or they would take the person to the sign-in before they read what happened.
 */
export async function signsOut<T>(step: () => Promise<T>): Promise<T> {
  let over = () => {};
  leaving = new Promise((r) => (over = r));
  try {
    const done = await step();
    held.on = true;
    return done;
  } finally {
    leaving = undefined;
    over();
  }
}

// An account that signs in no more: closed, locked, or a guest's day has come.
// Another login would only refuse the person, so the page ends here and says it.
const OVER = new Set(["account-closed", "account-locked", "guest-closed"]);
let over: (e: ApiError) => void = () => {};
/** Hears that the person's account signs in no more. */
export const onOver = (f: typeof over) => (over = f);

// A step that does lasting harm wants a sign-in from a short while ago (E-1142).
// The person makes it in place, and the same call goes out once more.
let asksWho: (why: ApiError, within: number, from: Element | null) => Promise<boolean> = async () => false;
/** Hears that a step waits for the person to sign in once more; true once they did. */
export const onWho = (f: typeof asksWho) => (asksWho = f);
/** What a call is that waits for them, as it was before it went out, and what they pressed for it. */
const again = new WeakMap<Request, { same: Request; from: Element | null }>();
/** How old the sign-in may be at most, in seconds (RFC 9470). */
const within = (r: Response) => Number(/max_age="?(\d+)/.exec(r.headers.get("WWW-Authenticate") ?? "")?.[1]) || 3600;

let taken = false; // the platform took a token of this page

const auth: Middleware = {
  async onRequest({ request }) {
    const from = document.activeElement;
    // A session that ended while the page was open: the platform still knows
    // whose the last token was, and says whether the account is closed.
    const t = (await fresh()) ?? (refused ? last() : undefined);
    if (held.on) return new Promise<never>(() => {});
    if (!t) return signIn();
    request.headers.set("Authorization", `Bearer ${t}`);
    // The first whoami teaches the platform the person's language, and what their browser reads says it best.
    if (!request.url.endsWith("/v0/whoami")) request.headers.set("Accept-Language", lang);
    if (request.method !== "GET") again.set(request, { same: request.clone(), from });
    return request;
  },
  async onResponse({ request, response, options, schemaPath }) {
    if (response.status !== 401) {
      taken ||= response.ok;
      return undefined;
    }
    if (schemaPath !== LEAVES) await leaving;
    if (held.on) return new Promise<never>(() => {});
    const p = (await response.clone().json().catch(() => ({}))) as Partial<Problem>;
    if (p.code && OVER.has(p.code)) {
      held.on = true;
      over(new ApiError({ ...p, error: p.error ?? "", code: p.code }, "en"));
      return new Promise<never>(() => {});
    }
    // Signed in too long ago for this: what a page only reads opens anew with
    // the sign-in, what the person does waits for it right here.
    if (p.code === "sign-in-again") {
      const waits = again.get(request);
      if (waits) {
        const { same, from } = waits;
        if (!(await asksWho(failure(p, response), within(response), from))) throw new ApiError({ error: w.again.left, code: "not-confirmed", detail: w.again.leftWhy }, lang);
        same.headers.set("Authorization", `Bearer ${await fresh()}`);
        return options.fetch(same);
      }
      if (signedInFor() > 60) return signInAgain(within(response));
    }
    // It never took this new token: another login only brings the same answer. One it took until now has ended.
    if (justSignedIn() && (!taken || circles())) throw new LoginError(w.login.unknown);
    return signIn();
  },
  onError({ error }) {
    if (error instanceof TypeError && /fetch|network|load failed/i.test(error.message)) return new ApiError({ error: w.fail.offline, code: "offline", detail: w.fail.offlineWhy, raw: error.message }, lang);
    return error instanceof Error ? error : new Error(String(error));
  },
};

const going = new Map<string, Promise<Response | undefined>>();
/**
 * Asks for what the page is going to read in a moment. Whoever reads it then
 * takes the answer; one that says no is asked for again and heard there.
 */
export function early(paths: string[]) {
  const t = token(), headers = new Headers({ "Accept-Language": lang });
  if (!t) return;
  headers.set("Authorization", `Bearer ${t}`);
  for (const p of paths) going.set(location.origin + p, fetch(new Request(location.origin + p, { headers })).then((a) => (a.ok ? a : undefined), () => undefined));
}
/** What nobody took is of no use later. */
export const late = () => going.clear();
async function send(r: Request): Promise<Response> {
  const mine = r.method === "GET" ? going.get(r.url) : undefined;
  going.delete(r.url);
  return (await mine) ?? patient(r);
}

export const api = createClient<paths>({ baseUrl: location.origin, fetch: send });
api.use(auth);

const failure = (p: Partial<Problem>, r: Response) => new ApiError({ ...p, error: p.error ?? "", code: p.code ?? "unknown" }, (r.headers.get("Content-Language") ?? "en").slice(0, 2));

/** Turns an API answer into its data or throws its failure. */
export function must<T>(r: { data?: T; error?: unknown; response: Response }): T {
  if (r.data !== undefined || r.response.status === 204) return r.data as T;
  const p = r.error as Partial<Problem> | undefined;
  if (typeof p?.error === "string") throw failure(p, r.response);
  // No failure in the API's shape: a proxy in front of it answered, or it restarts.
  throw new ApiError({ error: w.fail.away, code: "away", detail: w.fail.awayWhy, raw: `HTTP ${r.response.status}` }, lang);
}

/** The code of an API failure, "" for anything else. */
export const codeOf = (e: unknown) => (e instanceof ApiError ? e.problem.code : "");
