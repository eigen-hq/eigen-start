// What the assistant's own page knows and does: the assistant, the
// conversations with it, its files, what it remembers, what it does by itself
// and the tools it works in. Its program tells no one when something moved,
// so the page looks again: often while it works, seldom while it rests.
import type { Mood } from "@cell/ui/mascot";
import { coalesce } from "@cell/ui/newest";
import { called } from "../lib/api/auth.ts";
import { api, ApiError, codeOf, must, type Schemas } from "../lib/api/client.ts";
import { daysAway } from "../lib/dates.ts";
import { fault, help } from "../lib/fault.ts";
import { keep } from "../lib/keep.ts";
import { speak, w } from "../lib/words/index.ts";
import { m } from "../lib/words/mate.ts";
import { beginOwn, FILE, FILES, give, OwnConversation } from "../start/own.svelte.ts";
import { shelf, type Item } from "../start/shelf.ts";
import { short } from "../start/talks.ts";
import { figure } from "./figures/figure.svelte.ts";
import { answerWork, clearWork, readWork, type Answer, type Work } from "./work.svelte.ts";

type S = Schemas;
export type View = "home" | "talk" | "routines" | "files" | "memory" | "tools" | "settings";
export type Chat = S["MyTalk"];
const VIEWS: View[] = ["routines", "files", "memory", "tools", "settings"];
/** When they last looked at a conversation, by its name. */
const looked = keep<Record<string, string>>("mate.looked", {});
const since = keep<string>("mate.since", "");

export class Desk {
  who = $state.raw<S["Caller"]>()!;
  /** Null where there is none to have. */
  own = $state.raw<S["MyAssistant"] | null>(null);
  apps = $state.raw<S["MyApp"][]>([]);
  voice = $state(false);
  start = "";
  chats = $state.raw<Chat[]>([]);
  work = $state.raw<Work[] | null>(null);
  /** Each yes is one more thing to be glad about. */
  cheers = $state(0);
  routines = $state.raw<S["Routine"][] | null>(null);
  files = $state.raw<S["AssistantFile"][] | null>(null);
  notes = $state.raw<S["AssistantNote"][] | null>(null);
  skills = $state.raw<S["AssistantSkill"][]>([]);
  tools = $state.raw<S["MyTools"] | null>(null);
  /** Why what a view shows could not be read. */
  failed = $state.raw<unknown>(null);
  ready = $state(false);

  view = $state<View>("home");
  conversation = $state.raw<OwnConversation | null>(null);
  /** Said, and on its way to a new conversation. */
  pending = $state.raw<{ text: string; files: string[]; error?: unknown } | null>(null);
  /** Its screen over the page. */
  watching = $state(false);
  /** Its computer beside the conversation; on a phone over it. */
  beside = $state(true);
  /** The turn whose steps show; -1 is the last. */
  turn = $state(-1);
  phone = $state(false);
  /** One thing its figure does, called for by its person. */
  trick = $state("");
  listening = $state(false);
  toast = $state.raw<{ text: string; why?: string } | null>(null);
  private passing = $state<Mood | "">("");
  private looked = $state.raw(looked.get());

  /** Where who runs the cell connects an AI while there is none. */
  private connect = $state("");
  get name() {
    return this.own?.name || m.stops.off[0]!;
  }
  full = $derived(called());
  first = $derived.by(() => {
    const n = this.full.split(/\s+/)[0] ?? "";
    return /^\p{L}[\p{L}'’-]+$/u.test(n) ? n : this.full || (this.who?.username ?? "");
  });
  initials = $derived(((this.full || (this.who?.username ?? "")).split(/[\s._-]+/).filter(Boolean).map((x) => [...x][0]).filter((_, i, l) => i === 0 || i === l.length - 1).join("") || "?").toUpperCase());
  /** It takes what they say. */
  can = $derived(!!this.own && !this.own.reached && !this.own.paused && (this.own.state === "running" || this.own.state === "starting"));
  /** What keeps it from working, in words, with the one step out of it. */
  stop = $derived.by((): { title: string; why: string; go: string; to?: string; run?: () => void } | null => {
    const o = this.own, s = m.stops, n = this.own?.name || w.start.mate.off[0]!;
    if (this.can || !this.ready) return null;
    const say = ([title, why, go]: string[], to = o?.page, run?: () => void) => ({ title: title!, why: o?.why && o.state !== "off" ? o.why : why!, go: go!, to, run });
    if (this.who.outside) return say(s.guest);
    if (!o) return this.connect ? say(s.noneAdmin, this.connect) : say(s.none);
    if (o.unavailable) return { ...say(s.unavailable), why: o.unavailable };
    if (o.state === "off" || o.state === "stopped" || o.state === "removing") return say(s[o.state]);
    if (o.reached) return say(s.reached(n), undefined, () => this.go("settings"));
    if (o.paused || o.state === "paused") return say(s.paused(n), undefined, () => void this.set({ paused: false }).catch(this.oops));
    if (o.state === "signedOut" || o.state === "noAddress" || o.state === "waiting") return say(s[o.state](n));
    return say(s.other(n));
  });
  running = $derived(this.chats.filter((c) => c.state === "running"));
  status = $derived.by(() => {
    const o = this.own, s = m.status;
    if (this.can) return o!.state === "starting" ? s.starting : !this.busy ? s.ready : this.running.length > 1 ? s.many(this.running.length) : s.busy;
    return !o || o.state === "off" || o.state === "stopped" || o.state === "removing" ? s.off : o.reached ? s.reached : o.paused || o.state === "paused" ? s.paused : o.state === "signedOut" ? s.asleep : s.away;
  });
  busy = $derived(this.can && (this.running.length > 0 || (!!this.pending && !this.pending.error)));
  mood: Mood = $derived.by(() => (this.listening ? "listen" : this.passing ? this.passing : !this.can ? "sleep" : this.busy ? "think" : "neutral"));
  smile(x: Mood = "happy", ms = 2600) {
    this.passing = x;
    setTimeout(() => this.passing === x && (this.passing = ""), ms);
  }

  items: Item[] = $derived(shelf(this.apps, []));
  item = (app: string) => this.items.find((i) => i.name === app);
  label = (app: string) => this.item(app)?.label ?? "";
  leads = (address: string) => {
    if (!URL.canParse(address)) return false;
    const o = new URL(address).origin;
    return o === location.origin || this.apps.some((a) => a.url && new URL(a.url).origin === o);
  };
  /** Finished, or begun by itself, since they last looked. */
  isNew = (c: Chat) => c.state !== "running" && c.id !== this.conversation?.name && c.at > (this.looked[c.id] ?? since.get());
  /** What it did without being asked and they have not seen. */
  news = $derived(this.chats.filter((c) => c.unasked && this.isNew(c)));
  title = $derived(this.view === "talk" ? short(this.chats.find((c) => c.id === this.conversation?.name)?.title || this.conversation?.first || this.pending?.text || m.nav.fresh, 80) : this.view === "home" ? "" : m[this.view].title);

  /** The conversations by how long ago they were, the newest first. */
  groups(find: string): { title: string; items: Chat[] }[] {
    const f = find.trim().toLowerCase(), l = f ? this.chats.filter((c) => c.title.toLowerCase().includes(f)) : this.chats;
    const of = (c: Chat) => ((n) => (n >= 0 ? m.day.today : n === -1 ? m.day.yesterday : n > -7 ? m.day.week : m.day.older))(daysAway(c.at));
    const out: { title: string; items: Chat[] }[] = [];
    for (const c of l) {
      const title = of(c);
      if (out.at(-1)?.title === title) out.at(-1)!.items.push(c);
      else out.push({ title, items: [c] });
    }
    return out;
  }

  /* ---- Reading ---- */

  async open() {
    if (!since.get()) since.set(new Date().toISOString());
    this.who = must(await api.GET("/v0/whoami"));
    if (this.who.language) await speak(this.who.language);
    if (!this.who.outside && this.who.agentReady) {
      const [own, place] = await Promise.all([api.GET("/v0/me/assistant").then(must), api.GET("/v0/me/workplace").then(must).catch(() => null), this.readApps()]);
      this.own = own;
      this.voice = !!place?.voice;
      help.who = place?.admins[0] ?? "";
      await this.readChats();
      await this.readWork().catch(() => undefined);
      void this.readRoutines().catch(() => undefined);
      void figure.read().catch(() => undefined);
    } else if (!this.who.outside && this.who.role === "admin") {
      const { console: at } = must(await api.GET("/v0/me/workplace"));
      if (at) this.connect = new URL("ai", at).href;
    }
    this.arrive();
    this.ready = true;
    this.keepCurrent();
  }
  private readApps = async () => void (this.apps = await api.GET("/v0/me/apps").then(must).catch(() => this.apps));
  private there = () => !!this.own && (this.own.state === "running" || this.own.state === "starting" || this.own.state === "paused");
  readOwn = async () => void (this.own = must(await api.GET("/v0/me/assistant")));
  readChats = async () => {
    if (!this.there()) return;
    const l = must(await api.GET("/v0/me/assistant/talks"));
    this.chats = l.sort((a, b) => b.at.localeCompare(a.at));
  };
  readWork = async () => {
    if (!this.there()) return;
    const n = this.answers, l = await readWork(this.chats);
    // What they decided meanwhile is newer than what was on its way.
    if (n === this.answers) this.work = l;
  };
  private answers = 0;
  /** Decided at once on the page; what was refused comes back as it is. */
  answer = async (x: Work, a: Answer) => {
    const no = "yes" in a && !a.yes, was = this.work ?? [];
    this.answers++;
    this.work = no ? was.filter((y) => y.id !== x.id) : was.map((y) => (y.id === x.id ? { ...y, state: "running" } : y));
    try {
      const now = await answerWork(x.id, a);
      if ("yes" in a && a.yes) this.cheers++;
      if (!no) this.work = (this.work ?? []).map((y) => (y.id === x.id ? now : y));
    } catch (e) {
      this.oops(e);
    }
    this.answers++;
    await this.look.run();
  };
  clear = async (x: Work) => {
    this.answers++;
    this.work = (this.work ?? []).filter((y) => y.id !== x.id);
    await clearWork(x.id).catch(this.oops);
    this.answers++;
  };
  waiting = $derived((this.work ?? []).filter((x) => x.state === "waits").length);
  readRoutines = async () => void (this.there() && (this.routines = must(await api.GET("/v0/me/assistant/routines"))));
  readFiles = async () => void (this.there() && (this.files = must(await api.GET("/v0/me/assistant/files"))));
  readMemory = async () => {
    if (!this.there()) return;
    [this.notes, this.skills] = await Promise.all([api.GET("/v0/me/assistant/notes").then(must), api.GET("/v0/me/assistant/skills").then(must).catch(() => [])]);
  };
  readTools = async () => void (this.tools = must(await api.GET("/v0/me/tools")));
  private reads: Partial<Record<View, () => Promise<unknown>>> = { routines: this.readRoutines, files: this.readFiles, memory: this.readMemory, tools: this.readTools, settings: this.readOwn, home: () => Promise.all([this.readRoutines(), this.readWork()]) };
  read = async () => {
    this.failed = null;
    const at = this.view;
    try {
      await this.reads[at]?.();
    } catch (e) {
      if (at === this.view) this.failed = e;
    }
  };

  private end = () => {};
  private look = coalesce(async () => {
    await Promise.all([this.readOwn(), this.readChats()]).catch(() => undefined); // the next look finds it
    await this.readWork().catch(() => undefined);
  });
  private keepCurrent() {
    if (!this.own) return;
    let last = Date.now();
    const seen = () => document.visibilityState === "visible";
    const t = setInterval(() => {
      if (!seen() || Date.now() - last < (this.running.length || this.work?.some((x) => x.state === "running") || this.own?.state === "starting" ? 4000 : 20_000)) return;
      last = Date.now();
      void this.look.run();
    }, 1000);
    const back = () => seen() && ((last = Date.now()), void this.look.run());
    document.addEventListener("visibilitychange", back);
    this.end = () => (clearInterval(t), this.look.stop(), document.removeEventListener("visibilitychange", back));
  }
  close() {
    this.end();
    this.leaves();
  }

  /* ---- Where they are ---- */

  private leaves = () => {};
  /** The address says where one is. */
  arrive = () => {
    const [, a = "", b = ""] = location.pathname.split("/");
    this.watching = a === "screen" && this.can;
    if (this.watching && this.ready) return; // over whatever shows
    const q = new URLSearchParams(location.search);
    if (a === "talk" && b) return this.show(decodeURIComponent(b));
    this.turnTo(VIEWS.find((v) => v === a) ?? "home");
    // Another page of the platform sends somebody here with the first words; they press send.
    if (a === "" && q.get("say")) {
      this.q = q.get("say")!;
      history.replaceState(null, "", "/");
    }
  };
  private turnTo(v: View) {
    this.leaves();
    this.leaves = () => {};
    this.conversation = null;
    this.pending = null;
    this.view = v;
    void this.read();
  }
  go = (v: View) => {
    this.menu = false;
    const to = v === "home" ? "/" : `/${v}`;
    if (location.pathname !== to) history.pushState(null, "", to);
    this.turnTo(v);
  };
  private show(id: string) {
    this.leaves();
    this.pending = null;
    this.turn = -1;
    const c = new OwnConversation(id, this.label, () => {
      this.smile(c.t?.phase === "Failed" ? "sorry" : "happy");
      this.saw(id);
      void this.look.run();
      if (this.files) void this.readFiles().catch(() => undefined);
    });
    this.conversation = c;
    this.view = "talk";
    this.leaves = c.start();
    this.saw(id);
  }
  /** They looked at it now. */
  private saw(id: string) {
    const at = new Date().toISOString();
    // Only those that are still there are worth remembering.
    this.looked = Object.fromEntries([...Object.entries(this.looked).filter(([k]) => this.chats.some((c) => c.id === k)), [id, at]]);
    looked.set(this.looked);
  }
  talk = (id: string) => {
    this.menu = false;
    if (this.conversation?.name === id && this.view === "talk") return;
    history.pushState(null, "", `/talk/${encodeURIComponent(id)}`);
    this.show(id);
  };
  /** The way through the page, over it on a phone. */
  menu = $state(false);
  watch = () => {
    if (!this.can) return;
    this.watching = true;
    history.pushState({ over: true }, "", "/screen");
  };
  /** A link led straight to its screen: there is nothing to go back to. */
  private straight = false;
  unwatch = async () => {
    this.watching = false;
    this.straight = !(history.state as { over?: boolean } | null)?.over;
    if ((history.state as { over?: boolean } | null)?.over) await new Promise((gone) => (addEventListener("popstate", gone, { once: true }), history.back()));
    else history.replaceState(null, "", this.conversation ? `/talk/${encodeURIComponent(this.conversation.name)}` : "/");
  };
  /**
   * They gave its screen back, and it goes on in talk by itself; where none waited, they say it.
   * Where a link led straight here, they come out in the conversation it is about.
   */
  handBack = async (talk: string | undefined, says: string) => {
    if (talk && this.conversation?.name === talk) return void (await this.conversation.load());
    if (!says && !this.straight) return;
    if (!this.chats.length) await this.read();
    const to = talk ?? this.conversation?.name ?? this.chats.find((c) => !c.unasked)?.id;
    if (!to) return;
    if (this.conversation?.name !== to) this.talk(to);
    if (says && !talk) await this.say(says);
  };

  /* ---- What they say ---- */

  /** What is being written, for each place its own. */
  private drafts = $state<Record<string, string>>({});
  private spot = $derived(this.conversation?.name ?? "");
  get q() {
    return this.drafts[this.spot] ?? "";
  }
  set q(v: string) {
    this.drafts[this.spot] = v;
  }
  along = $state.raw<{ id: number; name: string; kept?: string }[]>([]);
  private nth = 0;
  private giving = new Set<Promise<void>>();
  attach = (all: Iterable<File>) => {
    for (const f of all) {
      if (this.along.length >= FILES) return this.oops(new Error(w.line.many(FILES)));
      if (f.size > FILE << 20) {
        this.oops(new Error(w.line.large(f.name, FILE)));
        continue;
      }
      const one = { id: ++this.nth, name: f.name };
      this.along = [...this.along, one];
      const p: Promise<void> = give(f)
        .then((kept) => void (this.along = this.along.map((x) => (x.id === one.id ? { ...x, kept } : x))))
        .catch((e: unknown) => (this.detach(one.id), this.oops(e)))
        .finally(() => this.giving.delete(p));
      this.giving.add(p);
    }
    this.focus();
  };
  detach = (id: number) => void (this.along = this.along.filter((x) => x.id !== id));
  /** One it has already goes along with the next words. */
  use = (name: string) => {
    this.go("home");
    this.along = [...this.along.filter((x) => x.name !== name), { id: ++this.nth, name, kept: name }];
    this.focus();
  };
  input = $state<HTMLTextAreaElement>();
  focus = () => void setTimeout(() => this.input?.focus());
  submit = async () => {
    const text = this.q.trim(), was = this.along.length, spot = this.spot;
    if (!this.can || (!text && !was)) return;
    await Promise.all(this.giving);
    // One did not arrive, and they read why: what they wrote waits for them.
    if (this.along.length < was || spot !== this.spot) return;
    const files = this.along.map((x) => x.kept!);
    this.along = [];
    this.q = "";
    await this.say(text, files);
  };
  say = async (text: string, files: string[] = []) => {
    const c = this.conversation;
    this.turn = -1;
    if (!c) return this.begin(text, files);
    try {
      await c.reply(text, undefined, files);
      void this.look.run();
    } catch (e) {
      if (this.conversation === c) this.q ||= text;
      this.oops(e);
    }
  };
  begin = async (text: string, files: string[] = []) => {
    this.leaves();
    const mine = (this.pending = { text, files });
    this.view = "talk";
    this.beside = !this.phone;
    try {
      const id = await beginOwn(text, files);
      if (this.pending === mine) {
        history.pushState(null, "", `/talk/${encodeURIComponent(id)}`);
        this.show(id);
      }
      await this.look.run();
    } catch (error) {
      if (this.pending === mine) this.pending = { text, files, error };
      else this.oops(error);
    }
  };
  halt = async () => {
    const c = this.conversation;
    if (!c) return;
    try {
      const unread = await c.stop();
      if (this.conversation === c) this.q ||= unread;
      void this.look.run();
    } catch (e) {
      this.oops(e);
    }
  };

  /* ---- What they set ---- */

  set = async (body: { name?: string; paused?: boolean; limit?: number; quietFrom?: string; quietTo?: string }) => void (this.own = must(await api.PATCH("/v0/me/assistant", { body })));

  oops = (e: unknown) => {
    if (codeOf(e) !== "not-confirmed") this.smile("sorry");
    const f = fault(e);
    this.toast = { text: f.title, why: f.why };
  };
  tell = (text: string) => (this.toast = { text });
  /** A press that may fail, which then says why. */
  doing = (p: Promise<unknown>) => p.catch(this.oops);
}
export const wantsKey = (e: unknown) => e instanceof ApiError && e.problem.code === "tool-wants-key";
