// What waits for the person as one list (E-1131, E-1210): what their apps
// ask of them, a question about something they asked for, a conversation that
// needs their word and, for who looks after the cell, what is decided in the
// console. The platform puts it in order; this only says it in the page's
// words and knows where each leads.
import type { Schemas } from "../lib/api/client.ts";
import { daysAway, onDay } from "../lib/dates.ts";
import { w } from "../lib/words/index.ts";
import type { Item } from "./shelf.ts";
import type { Talk } from "./talks.ts";

export type Inbox = Schemas["Inbox"];
type Entry = Schemas["InboxItem"];
export type Answer = Schemas["InboxAction"];

/** Where it is settled when no button here does it. */
export type Way = { to: "app"; url: string } | { to: "talk"; id: string } | { to: "console"; url: string };
export type Wait = {
  id: string;
  /** The app it is about, by its short name; "" for none. */
  app: string;
  /** What people call that app; "" for none. */
  label: string;
  title: string;
  why: string;
  /** By when, in words; "" where there is no such time. */
  due: string;
  /** Its time is over. */
  late: boolean;
  urgent: boolean;
  /** Each settles it with one press; the first is what the app recommends. */
  answers: Answer[];
  way?: Way;
  /** Until when they put it off; null for what cannot be put off. */
  later?: string | null;
};

export function by(due: string, now = new Date()): { due: string; late: boolean } {
  const n = daysAway(due, now), d = w.wait.due;
  return { due: n < 0 ? d.late(-n) : n === 0 ? d.today : n === 1 ? d.tomorrow : d.on(onDay(due)), late: n < 0 };
}

/** The page of the console that shows it whole. */
function inConsole(i: Entry): string {
  const p = i.open?.params ?? {}, e = encodeURIComponent;
  if (i.kind === "change") return `changes/${e(p.name ?? "")}`;
  if (i.kind === "request") return `changes/requests/${e(p.id ?? "")}`;
  if (i.kind === "alert") return `malware/${e(p.name ?? "")}`;
  if (i.kind === "hold" || i.kind === "pause") return "mail";
  if (i.kind === "budget") return "ai";
  if (i.kind === "attack") return i.app ? `apps/${e(i.app)}` : "security";
  return p.name ? `agents/${e(p.name)}` : "";
}

function row(i: Entry, console: string | undefined, label: (app: string) => string, talks: Talk[]): Wait {
  const app = i.kind === "app", asked = i.open?.operation === "getMyRequest" ? i.open.params?.id : i.task && talks.some((t) => t.id === i.task) ? i.task : undefined;
  return {
    id: i.id,
    app: i.app ?? "",
    label: i.app ? label(i.app) || i.appTitle || "" : "",
    title: i.title,
    why: [i.means, i.why].filter(Boolean).join(" "),
    ...(i.due ? by(i.due) : { due: "", late: false }),
    urgent: i.priority === 1 || i.kind === "alert" || i.kind === "attack",
    // The platform's own questions have a page that says what a yes does: a conversation here, or the console.
    answers: app ? i.actions.filter((a) => a.operation === "callAppTool" && !a.input?.length) : [],
    way: app ? (i.url ? { to: "app", url: i.url } : undefined) : asked ? { to: "talk", id: asked } : console ? { to: "console", url: new URL(inConsole(i), console).href } : undefined,
    later: i.later,
  };
}

/**
 * All that waits now, what is urgent first. A conversation that waits for
 * their word is theirs whatever their role; the platform's list names it only
 * for who looks after the cell.
 */
export function waits(list: Entry[], talks: Talk[], items: Item[], console?: string): Wait[] {
  const label = (app: string) => items.find((x) => x.name === app)?.label ?? "";
  const all = list.map((i) => row(i, console, label, talks)), known = new Set(all.flatMap((x) => (x.way?.to === "talk" ? [x.way.id] : [])));
  const own = talks.filter((t) => t.st === "wait" && !known.has(t.id)).map((t): Wait => ({ id: `talk:${t.id}:${t.at}`, app: "", label: "", title: t.title, why: t.kind === "task" ? w.wait.answer : w.app.question, due: "", late: false, urgent: false, answers: [], way: { to: "talk", id: t.id }, later: null }));
  return [...all.filter((x) => x.urgent), ...own, ...all.filter((x) => !x.urgent)];
}

/** Tomorrow at eight, the person's clock: when what is put off comes back. */
export const tomorrow = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 8);

/** What an app says when its own tool did not do it: the call itself went well, so the answer has to be read. */
export function refusal(answer: unknown): string | undefined {
  const a = answer as { isError?: boolean; resultType?: string; content?: { text?: string }[] };
  if (!a.isError && a.resultType !== "input_required") return undefined;
  const text = a.content?.find((c) => c.text)?.text?.trim() ?? "";
  return /^[[{<]/.test(text) ? "" : text;
}
