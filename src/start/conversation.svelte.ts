// One conversation with the agent as the page follows it: the task, its
// transcript, and what the model says right now. It reads again when an
// event says the task moved; the slow poll is for a stream that hangs.
// After the console's ds/talk/follow.svelte.ts.
import { api, must, type Schemas } from "../lib/api/client.ts";
import { follow, hear, quiet, settled, type RunEvent } from "../lib/live.ts";
import { coalesce, newest, STALE } from "@cell/ui/newest";
import { turns } from "../lib/thread.ts";
import { trail } from "../lib/looking.ts";
import { said } from "../lib/said.ts";
import { halted, running, type Task } from "./talks.ts";

type Entry = Schemas["TranscriptEntry"];
type Block = NonNullable<NonNullable<Task["answer"]>["blocks"]>[number];

export class Conversation {
  t = $state.raw<Task | null>(null);
  entries = $state.raw<Entry[]>([]);
  heard = $state.raw(quiet);
  failed = $state.raw<unknown>(null);
  /** Said here and not read by the agent yet. */
  sent = $state<string[]>([]);
  protected guard = newest();
  private reload = coalesce(() => this.load());
  private soon: ReturnType<typeof setTimeout> | undefined;

  /** With their own assistant, not with the agent of the cell. */
  readonly own: boolean = false;
  /** It is at other conversations and begins with this one after them. */
  waits = $state(false);
  /** What an app asks before it does what their own assistant called for. */
  question = $state.raw<Schemas["MyTalk"]["asks"] | null>(null);
  readonly name: string;
  private label: (app: string) => string;
  constructor(name: string, label: (app: string) => string) {
    this.name = name;
    this.label = label;
  }

  busy = $derived(!!this.t && running(this.t));
  /** Something that passes holds the agent up. */
  halted = $derived(this.t && halted(this.t));
  private thread = $derived(turns(this.entries));
  // A reply the agent has not read yet opens no turn of the transcript.
  private unread = $derived.by(() => {
    const r = this.t?.reply;
    if (!r || !this.busy) return null;
    const when = new Date(r.at).getTime();
    return this.thread.some((x) => x.from && !x.from.first && new Date(x.from.at).getTime() >= when) ? null : r;
  });
  // The last turn with their own assistant is over as soon as the next word waits; a task says so by its answer instead.
  // Until the agent posts something on the reply it works on, every turn of the transcript is done.
  private whole = $derived(this.busy && (!!this.unread || (!!this.thread.at(-1)?.outcome && (this.thread.at(-1)!.outcome!.kind !== "text" || (this.own && !!this.t?.queued?.length)))));
  now = $derived(this.whole ? null : (this.thread.at(-1) ?? null));
  past = $derived(this.whole ? this.thread : this.thread.slice(0, -1));
  /** What the person said that the agent reads next. */
  next = $derived([...(this.unread ? [this.unread.text] : []), ...(this.busy ? (this.t?.queued ?? []).map((x) => x.text) : [])]);
  /** What the agent did in the last turn, and what it is at. */
  trail = $derived.by(() => trail(this.now?.steps ?? [], this.label));
  /** Their own assistant works with its browser: there is a screen to watch. */
  screen = $derived(this.own && (this.now?.steps ?? []).some((s) => s.kind === "call" && /^(browser|computer)_/.test(s.name)));
  asks = $derived(this.t?.phase === "WaitingForInput" && this.now?.outcome?.kind === "ask" ? this.now.outcome.options : []);
  closed = $derived(!!this.t?.replyClosed || !!this.t?.readOnly);
  /** The agent's words of the last turn. */
  words = $derived.by(() => {
    const t = this.t;
    if (!t || running(t)) return "";
    if (t.answer && !this.own) return t.answer.summary;
    return this.now?.outcome?.text ?? (t.phase === "Succeeded" || t.phase === "WaitingForInput" ? t.result : "");
  });
  /** The apps the answer shows beside its words. */
  apps = $derived([...new Set((this.t?.answer?.blocks ?? []).flatMap((b: Block) => (b.component === "App" && b.subject ? [b.subject] : [])))]);
  first = $derived(this.t ? said(this.t.input).text : "");
  /** What they may want to say next, for one press. */
  more = $derived((this.t?.answer?.followUps ?? []).slice(0, 3));

  /** Their yes or no to that. */
  async answer(_yes: boolean): Promise<void> {}

  async load(): Promise<void> {
    const at = { params: { path: { name: this.name } } };
    try {
      const got = await this.guard(Promise.all([api.GET("/v0/tasks/{name}", at).then(must), api.GET("/v0/tasks/{name}/items", at).then(must)]));
      if (got === STALE) return;
      [this.t, this.entries] = got;
      this.sent = this.sent.filter((s) => !this.holds(s));
      this.heard = settled(this.heard);
      this.failed = null;
    } catch (e) {
      this.failed = e;
    }
  }
  protected holds = (text: string) => this.next.includes(text) || this.thread.some((x) => x.from && !x.from.first && x.from.text === text);

  /** The task moved. */
  moved = () => {
    clearTimeout(this.soon);
    this.soon = setTimeout(this.reload.run, 200);
  };
  start(): () => void {
    void this.reload.run();
    const poll = setInterval(this.reload.run, 30_000);
    return () => {
      clearInterval(poll);
      clearTimeout(this.soon);
      this.reload.stop();
    };
  }
  /** Hears the model's words as they come, while the task runs. */
  listen(): () => void {
    const stop = follow<RunEvent>(
      (signal) => api.GET("/v0/tasks/{name}/stream", { params: { path: { name: this.name } }, parseAs: "stream", signal }),
      (e) => (this.heard = hear(this.heard, e)),
    );
    return () => {
      stop();
      this.heard = quiet;
    };
  }

  /** Says something in it; proposal is the step of a proposal this turns down. */
  async reply(text: string, proposal?: number, _files: string[] = []) {
    this.sent = [...this.sent, text];
    try {
      this.t = must(await api.POST("/v0/tasks/{name}/reply", { params: { path: { name: this.name } }, body: { text, ...(proposal !== undefined && { proposal }) } }));
    } catch (e) {
      this.sent = this.sent.filter((s) => s !== text);
      throw e;
    }
    await this.load();
  }
  /** Stops it; what they said and it never read, for them to say again. */
  async stop(): Promise<string> {
    this.t = must(await api.POST("/v0/tasks/{name}/stop", { params: { path: { name: this.name } } }));
    await this.load();
    return "";
  }
  async approve(step: number, credentials: Record<string, string>) {
    this.t = must(await api.POST("/v0/tasks/{name}/proposal/approve", { params: { path: { name: this.name } }, body: { step, ...(Object.keys(credentials).length && { credentials }) } }));
    await this.load();
  }
  async todo(id: number, outcome: "done" | "declined") {
    must(await api.POST("/v0/tasks/{name}/todos/{id}/answer", { params: { path: { name: this.name, id } }, body: { outcome } }));
    await this.load();
  }
  /** Whether the answer helped; "" takes it back. */
  async rate(at: number, rating: "up" | "down" | "", comment = "") {
    const path = { name: this.name, at };
    if (rating) must(await api.PUT("/v0/tasks/{name}/ratings/{at}", { params: { path }, body: { rating, ...(comment && { comment }) } }));
    else must(await api.DELETE("/v0/tasks/{name}/ratings/{at}", { params: { path } }));
    const others = (this.t?.ratings ?? []).filter((r) => r.at !== at);
    if (this.t) this.t = { ...this.t, ratings: rating ? [...others, { at, rating, comment }] : others };
  }
}

/** Starts a conversation with what the person wrote; its name. */
export async function begin(text: string): Promise<string> {
  return must(await api.POST("/v0/tasks", { body: { kind: "ask", input: text, effort: "medium" } })).name;
}
