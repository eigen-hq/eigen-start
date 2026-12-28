// What the person asked and what came of it, as one list: their
// conversations with the agent, their requests to the people who look after
// the IT, and what the agent promised to do later.
import type { Schemas } from "../lib/api/client.ts";
import { ago, due, goesOn } from "../lib/dates.ts";
import { said } from "../lib/said.ts";
import { w } from "../lib/words/index.ts";
import { isOpen, type Request } from "./shelf.ts";

export type Task = Schemas["Task"];
export type Promised = Schemas["Promise"];

export type Talk = { id: string; kind: "task" | "request" | "own"; title: string; st: "run" | "later" | "wait" | "done" | "failed" | "stopped"; when: string; at: number; /** Their assistant began it. */ unasked?: boolean };
export type Later = { id: string; task: string; title: string; when: string; released: boolean };

/** The start of a text as a title: whole words, no line breaks. */
export function short(text: string, most = 60): string {
  const s = text.replace(/\s+/g, " ").trim();
  return s.length <= most ? s : `${s.slice(0, most - 1).replace(/\s+\S*$/, "")} …`;
}

export const running = (t: Task) => t.phase === "Pending" || t.phase === "Running";
/** What holds the agent up and passes: it goes on by itself where it was (E-1055, E-1037 of the platform). */
export const halted = (t: Task) => (running(t) && t.waits) || null;
/** The same in words; who looks after the IT, "" where that is the one who reads. */
export function haltedBy(x: NonNullable<Task["waits"]>, who: string): string {
  const when = goesOn(x.until), say = w.talk.halted;
  switch (x.reason) {
    case "budget":
      return new Date(x.until).getTime() <= Date.now() ? say.over : say.budget(when, who);
    case "refused":
    case "credit":
    case "unknown":
      return say.broken(who);
    case "limit":
      return say.limit(when);
    case "platform":
      return say.platform(when);
    default:
      return say.away(when);
  }
}
const lastMove = (t: Task) => [t.finishedAt, t.reply?.at, t.startedAt, t.createdAt].reduce((a, b) => (b && (!a || b > a) ? b : a), "") as string;

/** Whether a task is a conversation this person started. */
export const theirs = (t: Task, username: string) => t.kind === "ask" && t.requester.kind === "Human" && t.requester.name === username && !t.parent;

export function talkOf(t: Task): Talk {
  const at = lastMove(t);
  const later = halted(t), st = later ? "later" : running(t) ? "run" : t.phase === "WaitingForInput" ? "wait" : t.stopped ? "stopped" : t.phase === "Failed" ? "failed" : "done";
  return { id: t.name, kind: "task", title: short(said(t.input).text), st, when: later ? w.state.later(goesOn(later.until)) : st === "run" ? w.state.run : st === "wait" ? w.state.wait : st === "failed" ? w.state.failed : ago(at), at: new Date(at).getTime() };
}

/** What a request asks for, in the person's words where they said it. */
export function asked(r: Request): string {
  const app = r.app?.title ?? r.title;
  return r.kind === "share" ? w.request.share(app) : r.kind === "access" ? w.request.for(app) : r.what ? w.request.app(r.what) : w.request.for(app);
}

/** One with their own assistant. */
export function talkOfOwn(c: Schemas["MyTalk"]): Talk {
  const st = c.state === "running" ? "run" : c.state;
  return { id: c.id, kind: "own", title: short(c.title), st, when: st === "run" ? w.state.run : st === "failed" ? w.state.failed : ago(c.at), at: new Date(c.at).getTime(), unasked: c.unasked };
}

export function talkOfRequest(r: Request): Talk {
  const st = r.state === "question" ? "wait" : isOpen(r) ? "run" : "done";
  const when = r.state === "question" ? w.app.question : r.state === "setup" || r.state === "approved" ? w.app.new : isOpen(r) ? w.app.ask : ago(r.changedAt);
  return { id: r.id, kind: "request", title: w.request.title(r.app?.title ?? r.title), st, when, at: new Date(r.changedAt).getTime() };
}

export function talks(tasks: Task[], requests: Request[], username: string, own: Schemas["MyTalk"][] = []): Talk[] {
  return [...own.map(talkOfOwn), ...tasks.filter((t) => theirs(t, username)).map(talkOf), ...requests.map(talkOfRequest)].sort((a, b) => b.at - a.at);
}

/** Open promises, the soonest first; one just let go of stays, so it can be taken back. */
export function later(promises: Promised[], released: string[]): Later[] {
  return promises
    .filter((p) => p.state === "open" || (p.state === "released" && released.includes(p.id)))
    .map((p) => ({ id: p.id, task: p.task, title: short(p.what, 80), when: p.state === "released" ? w.side.ended : due(p.due), released: p.state === "released" }));
}
