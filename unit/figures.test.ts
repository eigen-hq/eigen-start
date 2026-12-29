import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { STATES } from "../src/mate/figures/states.ts";

const at = new URL("../src/mate/figures/models/", import.meta.url);
test("each of our figures can do everything the page asks of it, and has its picture", () => {
  const all = readdirSync(at), models = all.filter((f) => f.endsWith(".glb"));
  assert.ok(models.length);
  for (const f of models) {
    const b = readFileSync(new URL(f, at)), clips = (JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { animations: { name: string }[] }).animations.map((a) => a.name);
    assert.deepEqual(STATES.filter((s) => !clips.includes(s) && s !== "work"), [], f);
    for (const h of ["blue", "violet", "pink", "coral", "yellow", "green"]) assert.ok(all.includes(f.replace(".glb", `-${h}.webp`)), h);
  }
});
