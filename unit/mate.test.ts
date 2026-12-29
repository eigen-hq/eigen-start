import assert from "node:assert/strict";
import { test } from "node:test";
import { story } from "../src/lib/looking.ts";
import { often } from "../src/lib/often.ts";

test("says a schedule in words, and nothing about one it cannot say", () => {
  assert.equal(often("0 7 * * 1-5"), "Monday to Friday at 07:00");
  assert.equal(often("30 9 * * fri"), "Every Friday at 09:30");
  assert.equal(often("0 8 1 * *"), "On day 1 of each month at 08:00");
  assert.equal(often("0 7 * * *"), often("0 7 * * 0-6"));
  assert.notEqual(often("every 120m"), "");
  for (const s of ["*/5 * * * *", "0 7 1 3 *", "nonsense"]) assert.equal(often(s), "");
});

test("knows the screen's address on both pages, and no other's", async () => {
  (globalThis as { location?: unknown }).location = new URL("https://assistant.shop.example/");
  const { isScreen } = await import("../src/lib/screen.ts"); // it reads where the page is at once
  assert.ok(isScreen("https://start.shop.example/screen"));
  assert.ok(isScreen("https://assistant.shop.example/screen"));
  assert.ok(!isScreen("https://assistant.evil.example/screen"));
});

test("tells its work step by step, the same step once", () => {
  const step = (name: string, args: object, output: string | null) => ({ kind: "call", name, args: JSON.stringify(args), output, at: "2026-12-29T10:00:00Z" });
  const told = story([step("readWebPage", { url: "https://a.example/x" }, "ok"), step("readWebPage", { url: "https://a.example/x" }, "ok"), step("webSearch", { query: "Kartons" }, null)] as never, () => "");
  assert.deepEqual(told.map((t) => [t.about, t.state]), [["a.example", "done"], ["Kartons", "now"]]);
});
