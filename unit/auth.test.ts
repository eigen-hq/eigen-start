import assert from "node:assert/strict";
import { mock, test } from "node:test";

test("a renewed token is no new login: once it is refused, the person signs in again", async () => {
  mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  const store = new Map<string, string>([["start.login", JSON.stringify({ verifier: "v", state: "s", back: "/" })]]);
  const answer = (body: unknown) => ({ ok: true, status: 200, json: async () => body, text: async () => "" });
  Object.assign(globalThis, {
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    location: { search: "?code=c&state=s", pathname: "/" },
    history: { replaceState: () => {} },
    document: { querySelector: () => null },
    fetch: async (url: string) => answer(url === "/v0/login" ? { tokenEndpoint: "https://id.example/token", clientId: "start" } : { access_token: "a", id_token: "i", refresh_token: "r", expires_in: 300 }),
  });
  const auth = await import("../src/lib/api/auth.ts");
  await auth.finishSignIn();
  assert.equal(auth.justSignedIn(), true);
  mock.timers.tick(290_000);
  assert.equal(auth.token(), undefined);
  assert.equal(await auth.fresh(), "a");
  assert.equal(auth.justSignedIn(), false);
  auth.forget();
  assert.equal(await auth.fresh(), undefined);
  mock.timers.reset();
});
