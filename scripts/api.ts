// Cuts the platform's API description down to what this page calls, so its
// types stay small and a change of the platform that matters shows in one
// readable diff. Run it when the platform moves on:
//
//   npm run api -- ../eigen-platform
//
// The operations are listed in api/operations.txt; the commit they were read
// at stands in the result as x-from.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const root = process.argv[2];
if (!root) throw new Error("name the folder of eigen-platform: npm run api -- ../eigen-platform");
// js-yaml comes along with openapi-typescript; nothing else needs YAML here.
const require = createRequire(createRequire(import.meta.url).resolve("@redocly/openapi-core"));
const yaml = require("js-yaml") as { load(s: string): unknown };

type Doc = { openapi: string; info: unknown; paths: Record<string, Record<string, unknown>>; components: Record<string, Record<string, unknown>> };
const full = yaml.load(readFileSync(`${root}/api/openapi.yaml`, "utf8")) as Doc;
const want = new Set(readFileSync("api/operations.txt", "utf8").split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean));

const out: Doc & { "x-from": string } = {
  openapi: full.openapi,
  info: full.info,
  "x-from": execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  paths: {},
  components: {},
};
const METHODS = ["get", "put", "post", "delete", "patch"];
for (const [path, item] of Object.entries(full.paths))
  for (const m of METHODS) {
    const op = item[m] as { operationId?: string } | undefined;
    if (!op?.operationId || !want.delete(op.operationId)) continue;
    out.paths[path] ??= item.parameters ? { parameters: item.parameters } : {};
    out.paths[path][m] = op;
  }
if (want.size) throw new Error(`the platform has no operation called ${[...want].join(", ")}`);

// Everything the operations point at, and what that points at.
const seen = new Set<string>();
const follow = (v: unknown): void => {
  if (Array.isArray(v)) return v.forEach(follow);
  if (!v || typeof v !== "object") return;
  for (const [k, x] of Object.entries(v)) {
    if (k !== "$ref" || typeof x !== "string") {
      follow(x);
      continue;
    }
    if (seen.has(x)) continue;
    seen.add(x);
    const [, , kind, name] = x.split("/") as [string, string, string, string];
    const target = full.components[kind]?.[name];
    if (!target) throw new Error(`${x} leads nowhere`);
    (out.components[kind] ??= {})[name] = target;
    follow(target);
  }
};
follow(out.paths);
follow({ $ref: "#/components/schemas/Event" });
follow({ $ref: "#/components/schemas/RunEvent" });
follow({ $ref: "#/components/schemas/Login" });
for (const k of Object.keys(out.components)) out.components[k] = Object.fromEntries(Object.entries(out.components[k]!).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync("api/openapi.json", `${JSON.stringify(out, null, 1)}\n`);
console.log(`${Object.values(out.paths).reduce((n, p) => n + Object.keys(p).filter((k) => METHODS.includes(k)).length, 0)} operations at ${out["x-from"].slice(0, 9)}`);
