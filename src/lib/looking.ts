// What the agent does, step by step, in the words of someone who watches a
// colleague work: "Ich sehe in Dateien nach", never the name of a tool. What
// people see most has words of its own (steps.known); everything else is a
// look or a piece of work, in the app it names.
import { w } from "./words/index.ts";
import type { Step } from "./thread.ts";

export type Seen = { /** The app it happened in, "" for none. */ app: string; now: string; did: string };

const camel = (s: string) => s.replace(/_+([a-z])/g, (_, c: string) => c.toUpperCase());
const str = (x: unknown) => (typeof x === "string" ? x : "");

/** One call of the agent in plain words; label turns an app's name into the one the person knows, "" for one they do not. */
export function look(tool: string, args: string, label: (app: string) => string): Seen {
  let v: Record<string, unknown> = {};
  try {
    const x: unknown = JSON.parse(args);
    if (x && typeof x === "object") v = x as Record<string, unknown>;
  } catch {
    // A call still being written has no whole arguments: its name says enough.
  }
  const name = camel(tool);
  // One call that makes another: what counts is the one it makes.
  if ((name === "callOperation" || name === "readOperation") && typeof v.operation === "string") return look(v.operation, JSON.stringify(Object.assign({}, v.body, v.query, v.path)), label);
  const known = w.steps.known[name];
  if (known) return { app: "", did: known[0], now: known[1] };
  const app = str(v.app) || str(v.name), a = app ? label(app) : "";
  const reads = /^(get|list|read|search|check|find|describe|query|open|cell|app|trends|capacity|hosting|node)/.test(name) && !/^callApp/.test(name);
  return { app: a ? app : "", now: reads ? w.steps.reading(a) : w.steps.doing(a), did: reads ? w.steps.read(a) : w.steps.did(a) };
}

/** A turn's steps as one watches them: each thing once, in order, and what it is at now. */
export function trail(steps: Step[], label: (app: string) => string): { done: Seen[]; now: Seen | null } {
  const done: Seen[] = [];
  let now: Seen | null = null;
  for (const s of steps) {
    if (s.kind !== "call") continue;
    const l = look(s.name, s.args, label);
    if (s.output === null) now = l;
    else if (!s.failed && !done.some((d) => d.did === l.did)) done.push(l);
  }
  return { done, now };
}
