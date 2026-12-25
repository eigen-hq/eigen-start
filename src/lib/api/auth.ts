// The sign-in: OpenID Connect authorization code with PKCE at the cell's
// identity (GET /v0/login says where), as the console of eigen-platform does
// it (E-588). Tokens live in sessionStorage, so they end with the tab. While
// the page is open its token is renewed in place; a page that cannot renew
// it signs in anew, which the identity answers without asking while its own
// session lasts.
import type { components } from "./schema";
import { lang, w } from "../words/index.ts";

type Login = components["schemas"]["Login"];
type Tokens = { access: string; idToken: string; expires: number; obtained: number };
type Pending = { verifier: string; state: string; back: string; change?: Change; unsent?: string };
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
  const res = await fetch("/v0/login").catch(() => undefined);
  if (!res?.ok) throw new SignInAway(w.login.away);
  return (await res.json()) as Login;
}

/** The current access token, or undefined when a login is needed. */
export function token(): string | undefined {
  const t = load<Tokens>(TOKENS);
  return t && t.expires > Date.now() + 30_000 ? t.access : undefined;
}

/** What the person is called, as the sign-in says; nothing where it does not. */
export function called(): string {
  try {
    const claims = load<Tokens>(TOKENS)!.idToken.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/");
    return ((JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(claims), (c) => c.charCodeAt(0)))) as { name?: string }).name ?? "").trim();
  } catch {
    return "";
  }
}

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
  const tokens: Tokens = { access: a.access_token!, idToken: a.id_token ?? old?.idToken ?? "", expires: Date.now() + (a.expires_in ?? 300) * 1000, obtained: before ? (old?.obtained ?? 0) : Date.now() };
  sessionStorage.setItem(TOKENS, JSON.stringify(tokens));
  renewal = a.refresh_token ?? before;
  return tokens.access;
}

/** Whether the token came from a login in the last minute: if the API refuses such a token, another login would only bring the same answer. */
export function justSignedIn(): boolean {
  const t = load<Tokens>(TOKENS);
  return !!t && Date.now() - t.obtained < 60_000;
}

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
export function signIn(change?: Change): Promise<never> {
  return depart(async () => {
    const l = await login();
    const pending: Pending = { verifier: random(32), state: random(16), back: change ? "/me" : location.pathname + location.search, change, unsent: unsent.now() };
    const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pending.verifier))));
    const url = new URL(l.authorizationEndpoint);
    url.search = new URLSearchParams({
      response_type: "code", client_id: l.clientId, redirect_uri: l.redirectUri, scope: l.scope,
      state: pending.state, code_challenge: challenge, code_challenge_method: "S256", ui_locales: lang,
      ...(change ? { kc_action: ACTION[change] } : {}),
    }).toString();
    return { url, keep: () => sessionStorage.setItem(PENDING, JSON.stringify(pending)) };
  });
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
  const l = await login();
  const { body } = await tokens(l, { grant_type: "authorization_code", code: code!, redirect_uri: l.redirectUri, code_verifier: pending.verifier });
  if (!body.access_token) throw new LoginError(w.login.refused);
  keep(body);
  // The identity says whether they went through with it or turned back.
  if (pending.change && params.get("kc_action_status") === "success") changed = pending.change;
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
  return depart(async () => {
    const url = new URL((await login()).endSessionEndpoint);
    if (idToken) url.searchParams.set("id_token_hint", idToken);
    return { url };
  }, true);
}
