// The sign-in: OpenID Connect authorization code with PKCE at the cell's
// identity (GET /v0/login says where), as the console of eigen-platform does
// it (E-588). Tokens live in sessionStorage, so they end with the tab. While
// the page is open its token is renewed in place; a page that cannot renew
// it signs in anew, which the identity answers without asking while its own
// session lasts.
import type { components } from "./schema";
import { lang, w } from "../words/index.ts";

type Login = components["schemas"]["Login"];
type Tokens = { access: string; idToken: string; expires: number };
type Pending = { verifier: string; state: string; back: string; change?: Change; unsent?: string; /** They signed in once more for a step that wants it (E-1142). */ again?: true };
/** What people change about their own sign-in at the identity (E-933). */
export type Change = "password" | "phone";
const ACTION: Record<Change, string> = { password: "UPDATE_PASSWORD", phone: "CONFIGURE_TOTP" };

const TOKENS = "start.tokens";
const PENDING = "start.login";
const AGAIN = "start.again";

export class LoginError extends Error {}
/** The sign-in does not answer right now, such as while it restarts: it comes back by itself. */
export class SignInAway extends LoginError {}

const b64url = (data: Uint8Array) => btoa(String.fromCharCode(...data)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = (bytes: number) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
function load<T>(key: string): T | undefined {
  const raw = sessionStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : undefined;
}

// The browser is on its way to the identity while a trip is set. Requests
// that find no token meanwhile join it instead of starting a second login,
// which would overwrite the pending one or turn a sign-out back into a
// sign-in. A sign-out always starts its own trip; only the latest one leaves.
let trip = 0;
let current: Promise<never> | null = null;
let latest: Promise<never> = Promise.resolve() as Promise<never>;

function depart(where: () => Promise<{ url: URL; keep?: () => void }>, force = false): Promise<never> {
  if (current && !force) return current;
  const mine = ++trip;
  const run = (async (): Promise<never> => {
    try {
      const to = await where();
      if (mine !== trip) return latest;
      to.keep?.();
      location.assign(to.url);
    } catch (e) {
      if (mine !== trip) return latest;
      current = null;
      throw e;
    }
    return new Promise<never>(() => {});
  })();
  current = latest = run;
  return run;
}

async function login(): Promise<Login> {
  // The platform writes it into the page when the identity answered (E-1465): good for the moments in which the page opens.
  const told = performance.now() < 10_000 ? globalThis.document?.getElementById?.("cell-login") : null;
  if (told) return JSON.parse(told.textContent) as Login;
  const res = await fetch("/v0/login").catch(() => undefined);
  if (!res?.ok) throw new SignInAway(w.login.away);
  return (await res.json()) as Login;
}

/** The current access token, or undefined when a login is needed. */
export function token(): string | undefined {
  const t = load<Tokens>(TOKENS);
  return t && t.expires > Date.now() + 30_000 ? t.access : undefined;
}

/** What the sign-in says about the person; nothing where it does not. */
function claims(): { name?: string; sub?: string; auth_time?: number } {
  try {
    const part = load<Tokens>(TOKENS)!.idToken.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
  } catch {
    return {};
  }
}

/** What the person is called; nothing where the sign-in does not say. */
export const called = (): string => claims().name?.trim() ?? "";

/** The last token, also one that ended: whose it was is all it still says. */
export const last = (): string | undefined => load<Tokens>(TOKENS)?.access;
/** The identity ended the session while the page was open: it may be that the account is closed. */
export let refused = false;

// What renews the token. Only in this page's memory, never in the storage: it
// outlives the token, and a page loaded again gets its own with its next login.
let renewal: string | undefined;
let renewing: Promise<string | undefined> | null = null;

/** The access token, renewed when it is about to end; undefined when a login is needed. */
export async function fresh(): Promise<string | undefined> {
  const t = token();
  if (t || !renewal) return t;
  return (renewing ??= renew(renewal).finally(() => (renewing = null)));
}

async function renew(mine: string): Promise<string | undefined> {
  // A newer page is served by now: the login loads it.
  if (await replaced()) return undefined;
  const { status, body } = await tokens(await login(), { grant_type: "refresh_token", refresh_token: mine });
  if (renewal !== mine) return undefined; // signed out meanwhile
  if (status === 400 || status === 401) {
    renewal = undefined; // the session ended: the identity decides whether to ask
    refused = true;
    return undefined;
  }
  if (!body.access_token) throw new SignInAway(w.login.away); // that says nothing about the session, which stays
  return keep(body, mine);
}

/** Asks the identity for tokens. One that is away answers through the ingress, which no page may read: a failed fetch. */
async function tokens(l: Login, by: Record<string, string>): Promise<{ status: number; body: Answer }> {
  const res = await fetch(l.tokenEndpoint, { method: "POST", body: new URLSearchParams({ ...by, client_id: l.clientId }) }).catch(() => undefined);
  if (!res || res.status >= 500) throw new SignInAway(w.login.away);
  return { status: res.status, body: (await res.json().catch(() => ({}))) as Answer };
}

async function replaced(): Promise<boolean> {
  const runs = document.querySelector('script[type="module"][src]')?.getAttribute("src");
  const res = await fetch("/");
  return !!runs && res.ok && !(await res.text()).includes(runs);
}

type Answer = { access_token?: string; id_token?: string; refresh_token?: string; expires_in?: number };

/** Keeps what the identity gave; with before, a renewal by that token, which is no new login. */
function keep(a: Answer, before?: string): string {
  const old = before ? load<Tokens>(TOKENS) : undefined;
  const tokens: Tokens = { access: a.access_token!, idToken: a.id_token ?? old?.idToken ?? "", expires: Date.now() + (a.expires_in ?? 300) * 1000 };
  sessionStorage.setItem(TOKENS, JSON.stringify(tokens));
  if (!before) obtained = Date.now();
  renewal = a.refresh_token ?? before;
  return tokens.access;
}

let obtained = 0;
/**
 * Whether this page itself got its token from a login in the last minute: if the API refuses such a token, another
 * login would only bring the same answer. One it found in the tab says nothing: whoever was here before may have
 * signed out since, and somebody else came (E-1146).
 */
export const justSignedIn = (): boolean => Date.now() - obtained < 60_000;

let round: boolean | undefined;
/** Whether a refused token led to the login within this minute already: once more would only go in circles. */
export function circles(): boolean {
  if (round === undefined) {
    round = Date.now() - Number(sessionStorage.getItem(AGAIN)) < 60_000;
    sessionStorage.setItem(AGAIN, String(Date.now()));
  }
  return round;
}

/** What the person typed and nobody read yet: the way through the login keeps it. */
export const unsent = { now: () => "", before: "" };

/**
 * Sends the browser to the identity's login; with change, to where the person
 * chooses a new password or connects a phone, and back to their own page.
 */
export function signIn(change?: Change, within?: number): Promise<never> {
  return depart(async () => {
    const l = await login();
    const pending: Pending = { verifier: random(32), state: random(16), back: change ? "/me" : location.pathname + location.search, change, unsent: unsent.now(), ...(within ? { again: true } : {}) };
    const url = await authorization(l, pending, { ...(change ? { kc_action: ACTION[change] } : {}), ...(within ? { max_age: maxAge(within) } : {}) });
    return { url, keep: () => sessionStorage.setItem(PENDING, JSON.stringify(pending)) };
  });
}

/** The address at the identity to sign in at, whose answer brings state back. */
async function authorization(l: Login, { verifier, state }: Pick<Pending, "verifier" | "state">, more: Record<string, string>): Promise<URL> {
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const url = new URL(l.authorizationEndpoint);
  url.search = new URLSearchParams({
    response_type: "code", client_id: l.clientId, redirect_uri: l.redirectUri, scope: l.scope,
    state, code_challenge: challenge, code_challenge_method: "S256", ui_locales: lang, ...more,
  }).toString();
  return url;
}

// What does lasting harm wants a sign-in from a short while ago (E-1142). The
// person makes it at the identity, never here, in a small window: the page
// they are on stays as it is. The window comes back to this page's address,
// hands over what the identity said and closes. The code is good for nobody
// else: what redeems it is only in this page's memory. The console does the
// same (its lib/api/auth.ts).
const BACK = "again-";
const HANDS = "start.again";
type Handed = { state: string; code?: string | null; error?: string | null; /** It arrived: the window may go. */ got?: true };

/** How old a sign-in may be, in the identity's words. A little less than the platform allows: else it finds one just good enough that was just refused. */
const maxAge = (within: number) => String(Math.max(within - 300, 1));

/** How long ago the person signed in, in seconds. */
export const signedInFor = () => Date.now() / 1000 - (claims().auth_time ?? 0);

/** Sends the whole page to sign in once more, where no small window opens; confirmed() says so when it is back. */
export const signInAgain = (within: number): Promise<never> => signIn(undefined, within);
let again = false;
/** Whether the page just came back from signing in once more; what they were about to do is not done yet. */
export const confirmed = () => again;

export type Once = {
  /** Opens the small window, or brings it back to the front. Only right at a click: later the browser keeps it shut. */
  open: () => Window | null;
  /** They signed in, and this page has the new sign-in. False where somebody else did. */
  done: Promise<boolean>;
  stop: () => void;
};

/** Gets a sign-in no older than so many seconds ready for a click. */
export async function once(within: number): Promise<Once> {
  const l = await login(), mine = { verifier: random(32), state: BACK + random(16) };
  const url = await authorization(l, mine, { max_age: maxAge(within) });
  const hands = new BroadcastChannel(HANDS);
  const done = new Promise<boolean>((yes, no) => {
    hands.onmessage = ({ data }: MessageEvent<Handed>) => {
      if (data.state !== mine.state || data.got) return;
      hands.postMessage({ state: mine.state, got: true } satisfies Handed);
      hands.close();
      const who = claims().sub;
      if (data.code) redeem(l, data.code, mine.verifier).then(() => yes(claims().sub === who), no);
      else no(new LoginError(w.login.refused));
    };
  });
  const width = 480, height = 720;
  const at = Object.entries({ popup: 1, width, height, left: Math.round(screenX + (outerWidth - width) / 2), top: Math.round(screenY + Math.max(0, (outerHeight - height) / 3)) });
  return {
    open: () => {
      const small = window.open(url, "start-again", at.map((x) => x.join("=")).join());
      small?.focus();
      return small;
    },
    done,
    stop: () => hands.close(),
  };
}

/**
 * In the small window: hands what the identity said to the page that waits for
 * it. False when this page is no such window. It closes by itself; stays()
 * hears whether somebody waited, for a browser that keeps it open.
 */
export function handsOver(stays: (waited: boolean) => void): boolean {
  const params = new URLSearchParams(location.search), state = params.get("state");
  if (!state?.startsWith(BACK)) return false;
  history.replaceState(null, "", "/");
  const hands = new BroadcastChannel(HANDS);
  const over = (waited: boolean) => (clearTimeout(alone), hands.close(), stays(waited));
  const alone = setTimeout(over, 3000, false);
  hands.onmessage = ({ data }: MessageEvent<Handed>) => {
    if (data.state !== state || !data.got) return;
    over(true);
    window.close();
  };
  hands.postMessage({ state, code: params.get("code"), error: params.get("error") } satisfies Handed);
  return true;
}

/** What the person just changed at the identity, to say it once. */
let changed: Change | undefined;
export function justChanged(): Change | undefined {
  const c = changed;
  changed = undefined;
  return c;
}

/** Finishes a login when the identity sent the browser back with a code. */
export async function finishSignIn(): Promise<void> {
  const params = new URLSearchParams(location.search);
  const code = params.get("code"), error = params.get("error");
  if (!code && !error) return;
  const pending = load<Pending>(PENDING);
  sessionStorage.removeItem(PENDING);
  history.replaceState(null, "", pending?.back ?? "/");
  if (error) throw new LoginError(w.login.refused);
  if (!pending || params.get("state") !== pending.state) throw new LoginError(w.login.old);
  unsent.before = pending.unsent ?? "";
  await redeem(await login(), code!, pending.verifier);
  again = !!pending.again;
  // The identity says whether they went through with it or turned back.
  if (pending.change && params.get("kc_action_status") === "success") changed = pending.change;
}

/** Turns the identity's code into this page's tokens. */
async function redeem(l: Login, code: string, verifier: string): Promise<void> {
  const { body } = await tokens(l, { grant_type: "authorization_code", code, redirect_uri: l.redirectUri, code_verifier: verifier });
  if (!body.access_token) throw new LoginError(w.login.refused);
  keep(body);
}

/** Lets go of the token in this browser alone, such as after the person signed out everywhere. */
export function forget() {
  renewal = undefined;
  sessionStorage.removeItem(TOKENS);
}

/** Drops the token and ends the session at the identity. The token goes even if the identity cannot be reached. */
export function signOut(): Promise<never> {
  const idToken = load<Tokens>(TOKENS)?.idToken;
  forget();
  // Going back would show this page as it stood, to whoever sits here next.
  globalThis.addEventListener?.("pageshow", (e) => e.persisted && location.reload());
  return depart(async () => {
    const url = new URL((await login()).endSessionEndpoint);
    if (idToken) url.searchParams.set("id_token_hint", idToken);
    return { url };
  }, true);
}
