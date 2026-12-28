import assert from "node:assert/strict";
import { test } from "node:test";

test("a sign-in that ended leads to the login and back with what was typed; one the platform never took says so", async () => {
  const store = new Map<string, string>(), gone: string[] = [], json = { "Content-Type": "application/json" };
  let takes = true; // the platform takes the token
  Object.assign(globalThis, {
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    location: { origin: "https://start.example", pathname: "/ask", search: "", assign: (to: URL) => void gone.push(to.href) },
    history: { replaceState: () => {} },
    document: { querySelector: () => null },
    fetch: async (call: Request | string) => {
      const url = typeof call === "string" ? call : call.url;
      if (url.endsWith("/v0/login")) return Response.json({ authorizationEndpoint: "https://id.example/auth", tokenEndpoint: "https://id.example/token", clientId: "start", redirectUri: "https://start.example/", scope: "openid" });
      if (url === "https://id.example/token") return Response.json({ access_token: "a", expires_in: 300 });
      return takes ? Response.json({ username: "lena" }) : new Response(JSON.stringify({ error: "Your sign-in ran out", code: "signed-out" }), { status: 401, headers: json });
    },
  });
  store.set("start.login", JSON.stringify({ verifier: "v", state: "s", back: "/ask" }));
  const auth = await import("../src/lib/api/auth.ts"), { api } = await import("../src/lib/api/client.ts");
  Object.assign(location, { search: "?code=c&state=s" });
  await auth.finishSignIn();
  Object.assign(location, { search: "" });

  // Never taken: another login would only bring the same answer.
  takes = false;
  await assert.rejects(api.GET("/v0/whoami"), auth.LoginError);
  assert.equal(gone.length, 0);

  // Taken until now: it ended, however new it is, and what was typed comes along.
  takes = true;
  await api.GET("/v0/whoami");
  takes = false;
  auth.unsent.now = () => "Wie viele Torten?";
  void api.GET("/v0/whoami");
  void api.GET("/v0/whoami");
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(gone.length, 1);
  assert.match(gone[0]!, /^https:\/\/id\.example\/auth\?/);
  const trip = JSON.parse(store.get("start.login")!) as { state: string; back: string };
  Object.assign(location, { search: `?code=c&state=${trip.state}` });
  await auth.finishSignIn();
  assert.equal(trip.back, "/ask");
  assert.equal(auth.unsent.before, "Wie viele Torten?");
  // The page that opens then does not go in circles.
  const next = (await import(`../src/lib/api/auth.ts${"?next"}`)) as typeof auth;
  assert.equal(next.circles(), true);
});

test("what a page will read is asked for once, before it knows who is there; a no is heard where it is read", async () => {
  const store = new Map<string, string>(), asked: string[] = [];
  let no = new Set<string>();
  Object.assign(globalThis, {
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    location: { origin: "https://start.example", pathname: "/", search: "" },
    fetch: async (call: Request) => {
      const p = new URL(call.url).pathname;
      asked.push(`${p} ${call.headers.get("Authorization")}`);
      return no.has(p) ? Response.json({ error: "Not for guests", code: "forbidden" }, { status: 403 }) : Response.json({ of: p });
    },
  });
  const { api, early, late } = await import("../src/lib/api/client.ts");
  early(["/v0/me/apps"]);
  assert.deepEqual(asked, [], "nobody is signed in yet");
  store.set("start.tokens", JSON.stringify({ access: "a", idToken: "", expires: Date.now() + 300_000 }));
  no = new Set(["/v0/me/devices"]);
  early(["/v0/me/apps", "/v0/me/devices", "/v0/tasks"]);
  assert.deepEqual((await api.GET("/v0/me/apps")).data, { of: "/v0/me/apps" });
  assert.equal((await api.GET("/v0/me/devices")).response.status, 403);
  late();
  await api.GET("/v0/me/apps");
  await api.GET("/v0/tasks");
  assert.deepEqual(asked.map((a) => a.split(" ")[0]), ["/v0/me/apps", "/v0/me/devices", "/v0/tasks", "/v0/me/devices", "/v0/me/apps", "/v0/tasks"], "taken once, then asked anew");
  assert.ok(asked.every((a) => a.endsWith(" Bearer a")));
});
