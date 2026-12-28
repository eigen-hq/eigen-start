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

  private put(c: Chat) {
    const ran = this.busy;
    const first = c.entries?.find((e) => e.item.type === "message" && e.item.role === "user")?.item.parts?.map((p) => p.text).join("\n") ?? "";
    this.t = {
      name: c.id, kind: "ask", input: first, createdAt: c.at, finishedAt: c.at, phase: PHASE[c.state], result: "", stepCount: 0,
      stopped: c.state === "stopped" ? { by: "", at: c.at } : null,
      queued: (c.queued ?? []).map((text) => ({ by: "", at: c.at, text })),
      ...(c.next?.length && { answer: { summary: "", followUps: c.next } }),
    } as unknown as Task;
    this.entries = (c.entries ?? []).filter((e) => e.item.type !== "function_call" || !ASIDE.has(e.item.name ?? ""));
    if (ran && !this.busy) this.ended();
  }
  override async load() {
    try {
      const got = await this.guard(api.GET("/v0/me/assistant/talks/{id}", { params: { path: { id: this.name } } }).then(must));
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
        if (e.type !== "RUN_FINISHED" && e.type !== "RUN_ERROR") this.heard = hear(this.heard, e);
        if (!/^TEXT_MESSAGE_(START|CONTENT)$/.test(e.type)) this.moved();
      },
      this.moved,
    );
    return () => {
      stop();
      this.heard = quiet;
    };
  }
  override async reply(text: string) {
    this.sent = [...this.sent, text];
    try {
      this.put(must(await api.POST("/v0/me/assistant/talks/{id}/messages", { params: { path: { id: this.name } }, body: { text } })));
    } finally {
      this.sent = this.sent.filter((s) => s !== text);
    }
  }
  override async stop() {
    const waited = this.next;
    this.put(must(await api.POST("/v0/me/assistant/talks/{id}/stop", { params: { path: { id: this.name } } })));
    this.moved();
    return waited.filter((s) => !this.holds(s)).join("\n");
  }
}

/** Says something to their own assistant in a new conversation; its name. */
export const beginOwn = async (text: string): Promise<string> => must(await api.POST("/v0/me/assistant/talks", { body: { text } })).id;
