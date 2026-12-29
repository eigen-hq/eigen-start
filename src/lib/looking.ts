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
  // The browser has many tools, and each is work in it.
  const known = w.steps.known[name] ?? (/^(browser|computer)[A-Z]/.test(name) ? w.steps.known.browserExec : undefined);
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

export type Told = Seen & { /** What it looked for or read, in its own words or the site's name. */ about: string; at: string; state: "now" | "done" | "failed" };

/** What a call was about where a person can read it: the words it searched, the site it read. */
function subject(args: string): string {
  try {
    const v = JSON.parse(args) as Record<string, unknown>, link = str(v.url) || str((v.urls as unknown[] | undefined)?.[0]);
    if (URL.canParse(link)) return new URL(link).hostname.replace(/^www\./, "");
    return (str(v.query) || str(v.q)).slice(0, 120);
  } catch {
    return "";
  }
}

/** A turn's steps one by one, for whoever wants to follow; the same thing twice in a row is one. */
export function story(steps: Step[], label: (app: string) => string): Told[] {
  const out: Told[] = [];
  for (const s of steps) {
    if (s.kind !== "call") continue;
    const one: Told = { ...look(s.name, s.args, label), about: subject(s.args), at: s.at, state: s.output === null ? "now" : s.failed ? "failed" : "done" };
    const last = out.at(-1);
    if (last && last.did === one.did && last.about === one.about && last.app === one.app) out[out.length - 1] = { ...one, at: last.at };
    else out.push(one);
  }
  return out;
}
