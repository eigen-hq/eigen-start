// A conversation of the person with their own assistant in the cell (E-1603
// of the platform). It reads like one with the agent; the platform passes it
// on to the assistant's program, so no event tells that it moved: what is
// heard of it does.
import { api, must, type Schemas } from "../lib/api/client.ts";
import { follow, hear, quiet, settled, type RunEvent } from "../lib/live.ts";
import { STALE } from "@cell/ui/newest";
import { Conversation } from "./conversation.svelte.ts";
import type { Task } from "./talks.ts";

type Chat = Schemas["MyTalk"];

/** Whether a conversation is one with their own assistant, by its name. */
export const isOwn = (name: string) => name.startsWith("talk-");

const PHASE = { running: "Running", done: "Succeeded", failed: "Failed", stopped: "Failed" } as const;
// What it does for itself says nothing to the person.
const ASIDE = new Set(["findOperation", "todo", "skills_list", "skill_view"]);

/** A tool outside the company that they connected goes by its own name: my--google-drive is Google Drive. */
const outside = (app: string) => (app.startsWith("my--") ? app.slice(4).split("-").map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(" ") : "");

export class OwnConversation extends Conversation {
  override readonly own = true;
  constructor(name: string, label: (app: string) => string, private ended: () => void) {
    super(name, (app) => label(app) || outside(app));
  }

  /** Its words as they came; heard has as many of them as show. */
  private full = "";
  private frame = 0;
  private free: (() => void)[] = [];
  /**
   * Its program hands its words on in heaps. They show at an even pace all
   * the same: what waits is written within a second, whoever wants no motion
   * or looks elsewhere has all of it at once.
   */
  private write = (at = performance.now()) => {
    cancelAnimationFrame(this.frame);
    const shown = this.heard.text.length, left = this.full.length - shown;
    if (left <= 0) return this.free.splice(0).forEach((f) => f());
    const all = document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let to = all ? this.full.length : shown + Math.ceil((Math.max(120, left / 0.8) * Math.min(at - this.last, 100)) / 1000);
    this.last = at;
    // Never half of a letter that takes two places.
    if (/[\uD800-\uDBFF]/.test(this.full.charAt(to - 1))) to++;
    if (to > shown) this.heard = { ...this.heard, text: this.full.slice(0, to) };
    this.frame = requestAnimationFrame(this.write);
  };
  private last = 0;
  /** All of its words show, or two seconds went by. */
  private written = () => (this.full.length > this.heard.text.length ? new Promise<void>((r) => (this.free.push(r), setTimeout(r, 2000))) : undefined);

  private put(c: Chat) {
    const ran = this.busy;
    const first = c.entries?.find((e) => e.item.type === "message" && e.item.role === "user")?.item.parts?.map((p) => p.text).join("\n") ?? "";
    this.t = {
      name: c.id, kind: "ask", input: first, createdAt: c.at, finishedAt: c.at, phase: PHASE[c.state], result: "", stepCount: 0,
      stopped: c.state === "stopped" ? { by: "", at: c.at } : null,
      queued: (c.queued ?? []).map((text) => ({ by: "", at: c.at, text })),
      ...(c.next?.length && { answer: { summary: "", followUps: c.next } }),
    } as unknown as Task;
    this.waits = !!c.waits;
    this.question = c.asks ?? null;
    this.entries = (c.entries ?? []).filter((e) => e.item.type !== "function_call" || !ASIDE.has(e.item.name ?? ""));
    if (ran && !this.busy) this.ended();
  }
  /** What a word or a stop answers with. A read from before it knows nothing of that, and would take it off again. */
  private told(c: Chat) {
    void this.guard(Promise.resolve());
    this.put(c);
    this.moved();
  }
  override async load() {
    try {
      const got = await this.guard(api.GET("/v0/me/assistant/talks/{id}", { params: { path: { id: this.name } } }).then(must).then(async (c) => (await this.written(), c)));
      if (got === STALE) return;
      this.put(got);
      this.sent = this.sent.filter((s) => !this.holds(s));
      this.heard = settled(this.heard);
      this.failed = null;
    } catch (e) {
      this.failed = e;
    }
  }
  override listen(): () => void {
    const stop = follow<RunEvent>(
      (signal) => api.GET("/v0/me/assistant/talks/{id}/stream", { params: { path: { id: this.name } }, parseAs: "stream", signal }),
      (e) => {
        // The end stays until the conversation is read again: it holds the same words.
        if (e.type === "TEXT_MESSAGE_CONTENT") {
          if (this.full.length <= this.heard.text.length) this.last = performance.now();
          this.full += e.delta ?? "";
          this.write(this.last);
        } else if (e.type !== "RUN_FINISHED" && e.type !== "RUN_ERROR") {
          if (e.type === "TEXT_MESSAGE_START" || e.type === "RUN_STARTED") this.full = "";
          this.heard = hear(this.heard, e);
        }
        if (!/^TEXT_MESSAGE_(START|CONTENT)$/.test(e.type)) this.moved();
      },
      this.moved,
    );
    return () => {
      stop();
      cancelAnimationFrame(this.frame);
      this.full = "";
      this.heard = quiet;
      this.free.splice(0).forEach((f) => f());
    };
  }
  override async reply(words: string, _proposal?: number, files: string[] = []) {
    const text = words || files.join(", ");
    this.sent = [...this.sent, text];
    try {
      this.told(must(await api.POST("/v0/me/assistant/talks/{id}/messages", { params: { path: { id: this.name } }, body: { text: words, files } })));
    } finally {
      this.sent = this.sent.filter((s) => s !== text);
    }
  }
  override async answer(yes: boolean) {
    const q = this.question;
    if (!q) return;
    this.question = null;
    try {
      this.told(must(await api.POST("/v0/me/assistant/talks/{id}/answer", { params: { path: { id: this.name } }, body: { id: q.id, yes } })));
    } catch (e) {
      this.moved();
      throw e;
    }
  }
  override async stop() {
    const waited = this.next;
    this.told(must(await api.POST("/v0/me/assistant/talks/{id}/stop", { params: { path: { id: this.name } } })));
    return waited.filter((s) => !this.holds(s)).join("\n");
  }
}

/** Says something to their own assistant in a new conversation; its name. */
export const beginOwn = async (text: string, files: string[] = []): Promise<string> => must(await api.POST("/v0/me/assistant/talks", { body: { text, files } })).id;

/** Megabytes a file for it may have, and how many go with one message; the platform checks both. */
export const FILE = 9, FILES = 8;
/** Gives their assistant a file for the next message; the name it keeps it by. */
export const give = async (f: File): Promise<string> =>
  must(await api.POST("/v0/me/assistant/files", { params: { query: { name: f.name } }, body: f as never, bodySerializer: (b: unknown) => b as Blob, headers: { "Content-Type": "application/octet-stream" } })).name;
/** One of its files. */
const fetched = async (name: string): Promise<Blob> => must(await api.GET("/v0/me/assistant/files/{name}", { params: { path: { name } }, parseAs: "blob" })) as unknown as Blob;
const pictures = new Map<string, Promise<Blob>>();
/** A picture among them, fetched once: an answer is drawn anew when it is done. */
export function pictured(name: string): Promise<Blob> {
  const had = pictures.get(name);
  if (had) return had;
  const got = fetched(name);
  pictures.set(name, got);
  got.catch(() => pictures.delete(name));
  return got;
}
/**
 * Opens a PDF of it in a tab of its own, where the browser shows it. The tab
 * comes with the press, or the browser takes it for an advertisement; without
 * one it goes to their downloads. Only ever as a PDF: nothing in it runs here.
 */
export async function read(name: string): Promise<void> {
  const tab = open("", "_blank");
  if (!tab) return take(name);
  tab.opener = null;
  try {
    const at = URL.createObjectURL(new Blob([await fetched(name)], { type: "application/pdf" }));
    tab.location.href = at;
    setTimeout(() => URL.revokeObjectURL(at), 600_000);
  } catch (e) {
    tab.close();
    throw e;
  }
}
/** Takes one of its files into their downloads. */
export async function take(name: string): Promise<void> {
  const file = await fetched(name);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
