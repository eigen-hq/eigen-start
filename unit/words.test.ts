import assert from "node:assert/strict";
import { test } from "node:test";
import { goesOn } from "../src/lib/dates.ts";
import { look, trail } from "../src/lib/looking.ts";
import { plain, prose } from "../src/lib/prose.ts";
import { turns } from "../src/lib/thread.ts";
import { w } from "../src/lib/words/index.ts";
import { title } from "../src/start/computers.ts";
import { haltedBy } from "../src/start/talks.ts";

const label = (a: string) => ({ nextcloud: "Files" })[a] ?? "";

test("a step reads like a colleague at work, never like a tool", () => {
  assert.equal(look("queryAppData", '{"app":"nextcloud"}', label).did, "Looked into Files");
  assert.equal(look("callOperation", '{"operation":"loseMyDevice","path":{"id":"d1"}}', label).did, "Locked your computer");
  // A tool nobody named, and arguments still being written.
  assert.equal(look("frobnicate_all", '{"app":"nextcl', label).now, "I am doing that");
});

test("a turn's steps: each thing once, failures left out, what is under way last", () => {
  const call = (name: string, output: string | null, failed = false) => ({ kind: "call" as const, at: "", name, label: "", detail: "", args: '{"app":"nextcloud"}', output, step: 0, failed });
  const t = trail([call("queryAppData", "ok"), call("getAppLogs", "ok"), call("callAppTool", "ERROR", true), call("reportProblem", null)], label);
  assert.deepEqual(t.done.map((d) => d.did), ["Looked into Files"]);
  assert.equal(t.now?.now, "I am reporting the problem");
});

test("prose keeps to its marks and links only what the person knows", () => {
  const b = prose("**Yes.** See https://a.example/x and https://evil.example/y.\n\n- one\n- two\n\n| | now |\n|---|---|\n| price | 1 |\n\n> quoted", (a) => a.startsWith("https://a.example"));
  assert.deepEqual(b.map((x) => x.t), ["p", "ul", "table", "quote"]);
  const p = b[0]!;
  assert.ok(p.t === "p");
  assert.deepEqual(p.parts.filter((x) => x.t === "link").map((x) => x.v), ["a.example/x"]);
  assert.equal(plain("# Head\n\n1. a\n2. **b**"), "Head\n\n1. a\n2. b");
});

test("a transcript becomes turns, and the model's brief never shows as the person's words", () => {
  const at = "2026-01-01T00:00:00Z", text = (t: string) => [{ mediaType: "text/plain", text: t }];
  const t = turns([
    { seq: 0, at, item: { type: "message", role: "user", parts: text("Task x: someone asks") } },
    { seq: 1, at, item: { type: "function_call", callId: "1", name: "answer", arguments: '{"summary":"Done."}' } },
    { seq: 2, at, item: { type: "function_call_output", callId: "1", output: "Recorded." } },
  ] as Parameters<typeof turns>[0]);
  assert.equal(t.length, 1);
  assert.ok(t[0]!.from?.first);
  assert.deepEqual(t[0]!.outcome, { kind: "answer", text: "Done.", seq: 1 });
});

test("a computer goes by a name people say", () => {
  for (const [name, model, want] of [["Lena's laptop", "ThinkPad X1 Carbon", "Lena's laptop"], ["lena-thinkpad", "ThinkPad X1 Carbon", "ThinkPad X1 Carbon"], ["DESKTOP-4F8A2", "20XW005PGE", w.computer.yours]] as const)
    assert.equal(title({ name, model }), want);
});

test("what holds the agent up comes with when it goes on, and with who was told unless the reader can end it", () => {
  const now = new Date(2026, 11, 20, 16, 0);
  assert.equal(goesOn(new Date(2026, 11, 20, 15, 59).toISOString(), now), "in a moment");
  assert.match(goesOn(new Date(2026, 11, 20, 16, 20).toISOString(), now), /^at 4:20/);
  assert.match(goesOn(new Date(2027, 0, 1).toISOString(), now), /^on .*January/);
  const held = (reason: "budget" | "refused" | "away", who: string, hours = 1) => haltedBy({ reason, for: "", since: now.toISOString(), until: new Date(Date.now() + hours * 3_600_000).toISOString() }, who);
  assert.match(held("budget", "Anna"), /I have told Anna\. Once it is raised/);
  assert.match(held("budget", ""), /As soon as you raise it/);
  assert.equal(held("budget", "", -1), w.talk.halted.over);
  assert.match(held("refused", "Anna"), /I have told Anna/);
  assert.match(held("away", "Anna"), /I try again at .* You need to do nothing/);
});
