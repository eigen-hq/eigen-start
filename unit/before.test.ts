import assert from "node:assert/strict";
import { test } from "node:test";

// Anna signed in here a moment ago and signed out on another page; Carla came by her invitation in the same tab (E-1146).
test("a sign-in of whoever was here before, however new, leads to a new one instead of a dead end", async () => {
  const store = new Map<string, string>([["start.tokens", JSON.stringify({ access: "annas", idToken: "", expires: Date.now() + 300_000, obtained: Date.now() })]]), gone: string[] = [];
  Object.assign(globalThis, {
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    location: { origin: "https://start.example", pathname: "/", search: "", assign: (to: URL) => void gone.push(to.href) },
    history: { replaceState: () => {} },
    document: { querySelector: () => null },
    fetch: async (call: Request | string) => {
      const url = typeof call === "string" ? call : call.url;
      if (url.endsWith("/v0/login")) return Response.json({ authorizationEndpoint: "https://id.example/auth", tokenEndpoint: "https://id.example/token", clientId: "start", redirectUri: "https://start.example/", scope: "openid" });
      if (url === "https://id.example/token") return Response.json({ access_token: "carlas", expires_in: 300 });
      return (call as Request).headers.get("Authorization") === "Bearer carlas" ? Response.json({ username: "carla" }) : Response.json({ error: "Your sign-in ran out", code: "signed-out" }, { status: 401 });
    },
  });
  const auth = await import("../src/lib/api/auth.ts"), { api } = await import("../src/lib/api/client.ts");
  void api.GET("/v0/whoami");
  await new Promise((r) => setTimeout(r, 50));
  assert.match(gone[0] ?? "", /^https:\/\/id\.example\/auth\?/);
  Object.assign(location, { search: `?code=c&state=${(JSON.parse(store.get("start.login")!) as { state: string }).state}` });
  await auth.finishSignIn();
  assert.deepEqual((await api.GET("/v0/whoami")).data, { username: "carla" });
});
