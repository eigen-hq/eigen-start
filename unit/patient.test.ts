import assert from "node:assert/strict";
import { test } from "node:test";
import { patient } from "../src/lib/api/patient.ts";

const answer = (status: number, code = "", after?: string) => new Response(JSON.stringify(code ? { error: "x", code } : { ok: true }), { status, headers: after ? { "Retry-After": after } : {} });
/** A platform that gives these answers in turn, and what the call sent and how long it waited. */
async function call(...answers: Response[]) {
  const sent: string[] = [], waited: number[] = [];
  const r = await patient(new Request("https://cell.example/v0/me/requests", { method: "POST", body: "please" }), async (q) => (sent.push(await q.text()), answers.shift()!), async (ms) => void waited.push(ms));
  return { status: r.status, sent, waited };
}

test("too many calls at once wait as long as the platform says, and nobody hears of it", async () => {
  const r = await call(answer(429, "rate-limited", "2"), answer(200));
  assert.deepEqual([r.status, r.sent], [200, ["please", "please"]]); // the whole call again, with what it carried
  assert.ok(r.waited.length === 1 && r.waited[0]! >= 2000 && r.waited[0]! < 3000, `${r.waited}`);
});

test("a wait has its end, and what is no crowd goes on to the person", async () => {
  assert.deepEqual(((r) => [r.status, r.sent.length])(await call(...Array.from({ length: 5 }, () => answer(429, "rate-limited", "1")))), [429, 4]);
  for (const a of [answer(429, "code-just-sent", "5"), answer(429, "rate-limited", "600"), answer(429, "rate-limited"), answer(503, "", "1")])
    assert.deepEqual(((r) => [r.status, r.sent.length])(await call(a)), [a.status, 1]);
});
