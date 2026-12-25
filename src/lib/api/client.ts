// The platform API, typed from api/openapi.json. Every request carries the
// sign-in's token; without one, or when the API refuses it, the browser goes
// to the login, unless the token is brand new. It also says which language
// the page speaks, so the platform answers in it.
import createClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "./schema";
import { fresh, justSignedIn, LoginError, signIn } from "./auth.ts";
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

/** While the person was signed out everywhere (a lost computer), nothing leaves on its own: they read what happened first. */
export const held = { on: false };

const auth: Middleware = {
  async onRequest({ request }) {
    const t = await fresh();
    if (held.on) return new Promise<never>(() => {});
    if (!t) return signIn();
    request.headers.set("Authorization", `Bearer ${t}`);
    // The first whoami teaches the platform the person's language, and what their browser reads says it best.
    if (!request.url.endsWith("/v0/whoami")) request.headers.set("Accept-Language", lang);
    return request;
  },
  async onResponse({ response }) {
    if (response.status !== 401) return undefined;
    if (held.on) return new Promise<never>(() => {});
    if (justSignedIn()) throw new LoginError(w.login.unknown);
    return signIn();
  },
  onError({ error }) {
    if (error instanceof TypeError && /fetch|network|load failed/i.test(error.message)) return new ApiError({ error: w.fail.offline, code: "offline", detail: w.fail.offlineWhy, raw: error.message }, lang);
    return error instanceof Error ? error : new Error(String(error));
  },
};

export const api = createClient<paths>({ baseUrl: location.origin, fetch: (r) => patient(r) });
api.use(auth);

/** Turns an API answer into its data or throws its failure. */
export function must<T>(r: { data?: T; error?: unknown; response: Response }): T {
  if (r.data !== undefined || r.response.status === 204) return r.data as T;
  const p = r.error as Partial<Problem> | undefined;
  if (typeof p?.error === "string") throw new ApiError({ ...p, error: p.error, code: p.code ?? "unknown" }, (r.response.headers.get("Content-Language") ?? "en").slice(0, 2));
  // No failure in the API's shape: a proxy in front of it answered, or it restarts.
  throw new ApiError({ error: w.fail.away, code: "away", detail: w.fail.awayWhy, raw: `HTTP ${r.response.status}` }, lang);
}

/** The code of an API failure, "" for anything else. */
export const codeOf = (e: unknown) => (e instanceof ApiError ? e.problem.code : "");
