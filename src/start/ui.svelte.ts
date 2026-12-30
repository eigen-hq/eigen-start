// Where the person is on the page and what they are at: which side of the
// laptop shows, what stands in the line, what opens. Every place has an
// address, so the browser's back button works and a link leads there.
import { tick } from "svelte";
import type { Schemas } from "../lib/api/client.ts";
import { api, codeOf, held, must, signsOut } from "../lib/api/client.ts";
import { forget, unsent } from "../lib/api/auth.ts";
import { fault } from "../lib/fault.ts";
import { newest, STALE } from "@cell/ui/newest";
import { lang, w } from "../lib/words/index.ts";
import type { Logo } from "@cell/ui/logos";
import type { Mood } from "@cell/ui/mascot";
import { begin, Conversation } from "./conversation.svelte.ts";
import { beginOwn, FILE, FILES, give, isOwn, OwnConversation } from "./own.svelte.ts";
import { find, fold, item, type Item } from "./shelf.ts";
import { title } from "./computers.ts";
import type { Wait } from "./waits.ts";
import type { World, News } from "./world.svelte.ts";

type Entry = Schemas["ContextEntry"];
export type View = "home" | "work" | "all" | "inbox" | "me" | "back" | "mob" | "tell";
export type Mode = "start" | "hits" | "talk" | "read";
export type Hit =
  | { kind: "app"; key: string; app: Item }
  | { kind: "closed"; key: string; app: Item }
  | { kind: "doc"; key: string; doc: Entry }
  | { kind: "inside"; key: string; app: Pick<Item, "name" | "label" | "mark">; title: string; text: string; url: string }
  | { kind: "ask" | "new"; key: string; text: string }
  | { kind: "idea"; key: string; text: string };
export type Toast = { text: string; why?: string; act?: { label: string; run: () => void }; stays?: boolean };
type Box = { x: number; y: number; w: number; h: number };
/** What opens: the screen becomes its window. */
export type Enter = { label: string; sub: string; mark?: Logo; name: string; from?: Box; url: string };

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const still = () => calm.matches;
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Every word they typed stands in it. */
const holds = (text: string, q: string) => fold(q).split(/\s+/).every((x) => fold(text).includes(x));
/** Found by its meaning, not by the words: it may be about something else. */
const vague = (h: Hit) => h.kind === "doc" && !!h.doc.similar;

// One address for the phone: on a computer it shows the code that leads there, on the phone what it can do.
const PATH: Record<View, string> = { home: "/", all: "/apps", inbox: "/waiting", work: "/ask", me: "/me", back: "/computer", mob: "/phone", tell: "/phone" };

export class Ui {
  view = $state<View>("home");
  mode = $state<Mode>("start");
  /** What stands in the line. */
  q = $state("");
  /** Shows only what lies in this app. */
  only = $state("");
  private at = $state<number | null>(null);
  /** The conversation or request that shows. */
  talk = $state("");
  /** Asked just now, while the conversation does not exist yet. */
  pending = $state<{ text: string; files: string[]; error?: unknown } | null>(null);
  conversation = $state.raw<Conversation | null>(null);
  entry = $state.raw<Entry | null>(null);
  /** The computer whose back shows; "new" for one more. */
  dev = $state("");
  sheet = $state(false);
  phone = $state(false);
  menu = $state.raw<{ app: Item; at: Box } | null>(null);
  entering = $state.raw<Enter | null>(null);
  toast = $state.raw<Toast | null>(null);
  /** The lid is open; the opening is over. */
  live = $state(false);
  done = $state(false);
  spinning = $state(false);
  /** The edge and the back show the computer as locked only once the lid is down. */
  leaving = $state(false);
  /** The screen of their own assistant shows over the page. */
  watching = $state(false);
  /** How the agent looks for a moment. */
  passing = $state<Mood | "">("");
  listening = $state(false);

  root!: HTMLElement;
  turn!: HTMLElement;
  input: HTMLInputElement | undefined;

  readonly w: World;
  constructor(world: World) {
    this.w = world;
    unsent.now = () => this.q.trim() || this.sending;
  }
  /** On its way to the platform right now. */
  private sending = "";
  /** What goes along with the next words to their own assistant; kept: the name it has there. */
  files = $state.raw<{ id: number; name: string; kept?: string }[]>([]);
  /** The line speaks with their own assistant, which takes files. */
  takes = $derived.by(() => !!this.w.mate && (this.view !== "work" || this.mode !== "talk" || !!this.conversation?.own));
  private giving = new Set<Promise<void>>();
  private nth = 0;
  attach = async (all: Iterable<File>) => {
    const l = [...all];
    if (!l.length || !this.takes) return;
    if (this.view !== "work") await this.go("work", "start");
    for (const f of l) {
      if (this.files.length >= FILES) return this.oops(new Error(w.line.many(FILES)));
      if (f.size > FILE << 20) {
        this.oops(new Error(w.line.large(f.name, FILE)));
        continue;
      }
      const one = { id: ++this.nth, name: f.name };
      this.files = [...this.files, one];
      const p: Promise<void> = give(f)
        .then((kept) => void (this.files = this.files.map((x) => (x.id === one.id ? { ...x, kept } : x))))
        .catch((e: unknown) => (this.detach(one.id), this.oops(e)))
        .finally(() => this.giving.delete(p));
      this.giving.add(p);
    }
    void this.focus();
  };
  detach = (id: number) => void (this.files = this.files.filter((x) => x.id !== id));
  /** With files: once all of them are there. */
  private async sendAlong(text: string) {
    const was = this.files.length;
    await Promise.all(this.giving);
    // One did not arrive, and they read why: what they wrote waits for them.
    if (this.files.length < was || !this.takes) return;
    const names = this.files.map((x) => x.kept!);
    this.files = [];
    this.q = "";
    if (this.view === "work" && this.mode === "talk") await this.say(text, names);
    else await this.ask(text, names);
  }

  /** What the conversation or request that shows is about. */
  about = $derived.by(() => this.w.talks.find((t) => t.id === this.talk)?.title ?? this.conversation?.first ?? this.pending?.text ?? "");

  /* ---- Getting about ---- */

  path = $derived.by(() => this.view === "work" && this.talk ? `/ask/${this.talk}` : this.view === "back" && this.dev && this.dev !== this.w.mine?.id ? `/computer/${this.dev}` : PATH[this.view]);
  private note() {
    if (location.pathname !== this.path) history.pushState(null, "", this.path);
  }
  /** Goes where the address says; the way in, and the browser's back button. */
  arrive = (path = location.pathname) => {
    const [, a = "", b = ""] = path.split("/").map(decodeURIComponent);
    if (this.w.guest && !["", "waiting", "me"].includes(a)) return this.set("home");
    // The screen over the page went, and what is under it is where they were.
    const was = this.watching;
    this.watching = a === "screen" && !!this.w.mate;
    if (was && path === this.path) return;
    if (this.watching) return;
    if (a === "ask" && b && b === this.talk && this.view === "work") return; // it is open, and what they just said is on its way
    if (a === "ask" && !b) {
      // A page of the console leads here with the first words; they send them.
      const words = new URLSearchParams(location.search).get("say");
      this.set("work", "start");
      if (words) (this.q = words.slice(0, 4000)), history.replaceState(null, "", "/ask");
      return;
    }
    if (a === "ask") return this.open(b, false);
    if (a === "computer" && (this.w.mine || this.w.kind === "none")) return (this.dev = b || (this.w.mine?.id ?? "new")), this.set("back");
    this.set(a === "apps" ? "all" : a === "waiting" ? "inbox" : a === "me" ? "me" : a === "phone" ? (this.phone ? "tell" : "mob") : "home");
  };

  /** Shows the screen of their own assistant; back, or its cross, leads to where they were. */
  watch = () => {
    if (!this.w.mate) return;
    this.watching = true;
    history.pushState({ over: true }, "", "/screen");
  };
  /** A link led straight to the screen: there is nothing to go back to. */
  private straight = false;
  unwatch = async () => {
    this.watching = false;
    this.straight = !(history.state as { over?: boolean } | null)?.over;
    if ((history.state as { over?: boolean } | null)?.over) await new Promise((gone) => (addEventListener("popstate", gone, { once: true }), history.back()));
    else history.replaceState(null, "", this.path);
  };

  private set(v: View, mode: Mode = "start") {
    this.menu = null;
    this.sheet = false;
    if (v !== "work") {
      this.q = "";
      this.only = "";
      this.input?.blur();
    }
    if (v !== "work" || mode !== "talk") this.leaveTalk();
    this.view = v;
    this.mode = mode;
    this.at = null;
  }
  go = (v: View, mode: Mode = "start") => {
    this.live = this.done = true;
    const was = this.view, flip = (v === "back") !== (was === "back") && v !== "mob" && was !== "mob";
    const now = () => (this.set(v, mode), this.note());
    if (flip) return this.spin(now, v === "back" ? 1 : -1);
    now();
    return Promise.resolve();
  };
  home = () => this.go("home");
  focus = async () => {
    if (this.phone) return;
    await tick();
    this.input?.focus({ preventScroll: true });
  };

  /** Turns the laptop around; mid happens while it stands on edge. */
  async spin(mid: () => void, dir = 1) {
    if (still() || !this.turn) return mid();
    this.spinning = true;
    const p = "perspective(2200px)", t = this.turn;
    await t.animate([{ transform: `${p} rotateY(0) scale(1)` }, { transform: `${p} rotateY(${dir * 89}deg) scale(0.94)` }], { duration: 300, easing: "cubic-bezier(.55,0,.85,.4)", fill: "forwards" }).finished;
    mid();
    await tick();
    t.getAnimations().forEach((a) => a instanceof CSSTransition || a.cancel());
    await t.animate([{ transform: `${p} rotateY(${dir * -89}deg) scale(0.94)` }, { transform: `${p} rotateY(0) scale(1)` }], { duration: 640, easing: "cubic-bezier(.16,1,.3,1)" }).finished;
    this.spinning = false;
  }

  /* ---- The line: find, ask, have it done ---- */

  docs = $state.raw<Entry[]>([]);
  closed = $state.raw<Item[]>([]);
  looking = $state(false);
  /** What their apps have right now, each asked with its own search. */
  inside = $state.raw<(Hit & { kind: "inside" })[]>([]);
  asking = $state(false);
  /** Apps that did not answer in time, as people call them. */
  silent = $state.raw<string[]>([]);
  private search = newest();
  private inquire = newest();
  private soon: ReturnType<typeof setTimeout> | undefined;
  private then: ReturnType<typeof setTimeout> | undefined;

  typed = () => {
    if (this.view === "work" && this.mode === "talk") return;
    const q = this.q.trim(), mode = q ? "hits" : "start";
    if (!q) this.only = "";
    if (this.view !== "work") {
      const text = this.q;
      void this.go("work", mode);
      this.q = text;
    } else this.mode = mode;
    this.at = null;
    clearTimeout(this.soon);
    clearTimeout(this.then);
    this.silent = [];
    this.inside = this.inside.filter((h) => holds(`${h.title} ${h.text}`, q));
    this.asking = q.length > 2;
    if (this.asking) this.then = setTimeout(() => void this.lookInside(q), 500);
    else this.inside = [];
    if (q.length < 2) return void ((this.docs = []), (this.closed = []), (this.looking = false));
    this.looking = true;
    this.soon = setTimeout(() => void this.lookUp(q), 180);
  };
  /** Every app is asked anew, which takes a moment: so only once they stop typing, and what is there meanwhile stays where it is. */
  private async lookInside(q: string) {
    try {
      const got = await this.inquire(api.GET("/v0/me/search", { params: { query: { q: q.slice(0, 200) } } }).then(must));
      if (got === STALE || this.q.trim() !== q) return;
      const on = this.at === null ? undefined : this.hits[this.at]?.key;
      this.inside = got.apps
        .flatMap((a) => a.found.map((f) => ({ kind: "inside" as const, key: `i:${a.app}:${f.url ?? ""}:${f.title ?? ""}`, app: this.w.item(a.app) ?? { name: a.app, label: a.title }, title: f.title ?? a.title, text: f.text ?? "", url: f.url ?? a.url ?? "" })))
        .filter((h) => h.url);
      this.silent = got.unreached.map((a) => this.w.label(a.app) || a.title);
      if (on) this.at = Math.max(0, this.hits.findIndex((h) => h.key === on));
    } catch {
      // What is written down still shows; the next letter tries again.
    }
    this.asking = false;
  }
  private async lookUp(q: string) {
    try {
      const got = await this.search(
        Promise.all([api.GET("/v0/context", { params: { query: { q: q.slice(0, 200), limit: 20 } } }).then(must), api.GET("/v0/me/apps", { params: { query: { for: q.slice(0, 200) } } }).then(must)]),
      );
      if (got === STALE) return;
      // The platform's own guide is for the people who run it.
      this.docs = got[0].filter((d) => d.kind !== "guide" && d.kind !== "reference");
      this.closed = got[1].filter((a) => a.closed).map(item).filter((i) => !this.w.items.some((x) => x.name === i.name));
    } catch {
      // The apps still show; the next letter tries again.
    }
    this.looking = false;
  }

  /**
   * What the line offers, in the order the arrow keys walk through: apps
   * first, then what I can do about it, then what is written about it; who
   * writes a sentence wants it done. A guess always comes last.
   */
  hits: Hit[] = $derived.by(() => {
    const q = this.q.trim(), ai = this.w.ai;
    if (this.mode === "start") return ai ? this.ideas.map(([, text]) => ({ kind: "idea" as const, key: text, text })) : [];
    if (this.mode !== "hits" || !q) return [];
    const words = q.split(/\s+/).length;
    const sentence = words > 3 || /\?/.test(q) || (lang === "de" ? /^(was|wo|wie|wann|wer|warum|kannst|leg|mach|erinner|ich|schreib|such|zeig|rechne|hilf|bitte)\b/i : /^(what|where|how|when|who|why|can|make|remind|i|write|show|help|please|find)\b/i).test(q);
    const apps: Hit[] = this.only ? [] : find(this.w.items, q).slice(0, 4).map((app) => ({ kind: "app", key: `a:${app.name}`, app }));
    const docs: Hit[] = this.docs.filter((d) => !this.only || (d.app ?? "") === this.only).slice(0, 7).map((doc) => ({ kind: "doc", key: `d:${doc.id}`, doc }));
    const closed: Hit[] = this.only ? [] : this.closed.slice(0, 2).map((app) => ({ kind: "closed", key: `c:${app.name}`, app }));
    // Of each app a few, unless they look at one alone.
    const inside: Hit[] = this.there.filter((h) => !this.only || h.app.name === this.only).filter((h, i, all) => this.only || all.slice(0, i).filter((x) => x.app.name === h.app.name).length < 3).slice(0, 12);
    const ask: Hit[] = this.only ? [] : ai ? [{ kind: "ask", key: "ask", text: q }] : !apps.length && !this.looking && !this.asking && !inside.length ? [{ kind: "new", key: "new", text: q }] : [];
    const about = docs.filter((h) => !vague(h)), like = docs.filter(vague);
    if (!ai) {
      // Without an agent all I can do is ask for an app: what is called like that goes first, what only mentions it after.
      const called = about.filter((h) => h.kind === "doc" && holds(h.doc.title, q));
      // A question waits until there is one; who looks for a thing finds that first.
      const wait: Hit[] = this.only || (!sentence && (this.looking || this.asking)) ? [] : [{ kind: "ask", key: "ask", text: q }];
      const rest = about.filter((h) => !called.includes(h));
      return sentence ? [...wait, ...apps, ...closed, ...called, ...inside, ...ask, ...rest, ...like] : [...apps, ...closed, ...called, ...inside, ...ask, ...wait, ...rest, ...like];
    }
    // What the apps answer comes a moment later: the first few stay where they are.
    const found = [...about.slice(0, 3), ...inside, ...about.slice(3)];
    return sentence ? [...ask, ...found, ...apps, ...closed, ...like] : [...apps, ...closed, ...ask, ...found, ...like];
  });
  /** What the apps have, without what already stands there because it is written down too. */
  private there = $derived(this.inside.filter((h) => !this.docs.some((d) => d.app === h.app.name && fold(d.title) === fold(h.title))));
  /** What Enter takes: what they moved to, else the first. Not a guess, and no request to a colleague while something they may mean is there. */
  get sel() {
    const h = this.mode === "hits" ? this.hits[0] : undefined;
    return this.at ?? (!h || vague(h) || (h.kind === "new" && this.hits.some((x) => x.kind !== "new" && x.kind !== "ask")) ? -1 : 0);
  }
  set sel(i: number) {
    this.at = i;
  }
  /** Shows only what lies in one app; the same again shows all. */
  within = (app: string) => {
    this.only = this.only === app ? "" : app;
    this.at = null;
  };
  /** Where hits lie, and how many. */
  places = $derived.by(() => {
    const by = new Map<string, number>();
    for (const app of [...this.docs.map((d) => d.app ?? ""), ...this.there.map((h) => h.app.name)]) by.set(app, (by.get(app) ?? 0) + 1);
    return [...by];
  });
  /** What one could ask, as far as there is an app for it. */
  ideas = $derived.by(() => {
    const has = new Set(this.w.apps.flatMap((a) => a.capabilities.map((c) => c.capability as string)));
    return (this.w.mate ? w.start.mates : this.w.first || !this.w.apps.length ? w.start.firsts : w.start.asks).filter(([, , , need]) => !need || has.has(need)).slice(0, 5);
  });

  submit = () => {
    const text = this.q.trim();
    if (this.files.length && this.takes) return void this.sendAlong(text);
    if (!text) return;
    if (this.view === "work" && this.mode === "talk") {
      this.q = "";
      return void this.say(text);
    }
    const hit = this.mode === "hits" ? this.hits[this.sel] : undefined;
    if (hit) return this.take(hit);
    if (this.w.ai) return void this.ask(text);
    if (this.hits.length) this.sel = 0; // the next Enter takes it
  };
  take = (h: Hit, el?: Element | null) => {
    if (h.kind === "app") return h.app.state ? this.showMenu(h.app, el ?? this.root.querySelector(`[data-key="${CSS.escape(h.key)}"]`)) : this.enter(h.app, el);
    if (h.kind === "doc") return this.read(h.doc, el);
    if (h.kind === "inside") return this.enter({ name: h.app.name, label: h.title, product: "", mark: h.app.mark, url: h.url }, el, h.app.label);
    if (h.kind === "closed") return void this.access(h.app);
    if (h.kind === "new") return void this.need(h.text);
    void this.idea(h.text);
  };
  /** What they had typed when they had to sign in stands in the line again. */
  goOn = () => {
    const text = unsent.before;
    unsent.before = "";
    if (!text || this.w.guest) return;
    if (this.view === "work" && this.mode === "talk") this.q = text;
    else void this.fill(text);
  };
  /** Starts the line with words to finish. */
  fill = async (text: string) => {
    await this.go("work", "start");
    this.q = text;
    this.typed();
    await tick();
    this.input?.focus({ preventScroll: true });
    this.input?.setSelectionRange(text.length, text.length);
  };

  /** Opens what was found: where it lies, or right here when it has no page of its own. */
  read = async (d: Entry, el?: Element | null) => {
    if (d.ref) {
      const app = d.app ? this.w.item(d.app) : undefined;
      return this.enter({ name: d.app ?? d.id, label: d.title, product: "", mark: app?.mark, url: d.ref }, el, app?.label);
    }
    this.entry = d;
    await this.go("work", "read");
    try {
      const whole = must(await api.GET("/v0/context/{id}", { params: { path: { id: d.id } } }));
      if (this.entry?.id === d.id) this.entry = whole;
    } catch (e) {
      this.oops(e);
    }
  };

  /* ---- Conversations ---- */

  /** One that ends open is theirs to finish. */
  idea = (text: string) => (text.endsWith("…") ? void this.fill(text.slice(0, -1)) : void this.ask(text));
  ask = async (text: string, files: string[] = []) => {
    this.q = "";
    await this.go("work", "talk");
    this.leaveTalk();
    this.w.see("hello");
    this.pending = { text, files };
    this.sending = text;
    try {
      const name = await (this.w.mate ? beginOwn(text, files) : begin(text));
      // They went on to something else meanwhile: it is in the list.
      if (this.pending?.text === text && this.mode === "talk") {
        await this.show(name);
        this.note();
      }
      void this.w[isOwn(name) ? "readChats" : "readTalks"]();
    } catch (error) {
      void this.w.readOwn(); // it may have been paused elsewhere: then the next word goes to the agent
      if (this.pending?.text === text) this.pending = { text, files, error };
    } finally {
      this.sending = "";
    }
  };
  private async show(name: string) {
    const c = isOwn(name) ? new OwnConversation(name, this.w.label, () => void this.w.readChats().then(() => this.conversation === c && this.seeTalk(name))) : new Conversation(name, this.w.label);
    const stop = c.start();
    this.conversation = c;
    this.talk = name;
    this.w.onTask = (n) => (!n || n === name) && c.moved();
    this.end = () => (stop(), (this.w.onTask = () => {}));
    // A read that a newer one overtook brings nothing: what they asked stays until the conversation shows it.
    do await c.load();
    while (this.conversation === c && !c.t && !c.failed);
    if (this.conversation === c) this.pending = null;
  }
  /** What came of it is no news to who has it open. */
  private seeTalk(id: string) {
    const t = this.w.talks.find((x) => x.id === id);
    if (t) this.w.see(`${t.id}:${t.at}`);
  }
  private end: (() => void) | undefined;
  private leaveTalk() {
    this.end?.();
    this.end = undefined;
    this.conversation = null;
    this.talk = "";
    this.pending = null;
  }
  open = (id: string, note = true) => {
    this.seeTalk(id);
    const put = () => {
      if (this.mode === "hits") this.q = ""; // what they looked for is no message to anybody
      this.set("work", "talk");
      this.leaveTalk();
      if (this.w.requests.some((r) => r.id === id)) this.talk = id;
      else void this.show(id);
      if (note) this.note();
      void this.focus();
    };
    this.live = this.done = true;
    if (this.view === "back") void this.spin(put, -1);
    else put();
  };
  /**
   * They gave the screen back, and their own assistant goes on in talk: that one
   * shows. Where none waited for them, text is said in the one that shows or,
   * where a link in a mail or another window led here, in the one they had last.
   */
  handBack = async (talk: string | undefined, text: string) => {
    if (talk && this.talk === talk) return void (await this.conversation?.load());
    if (talk) return text || this.straight ? this.open(talk) : void (await this.w.readChats());
    if (!text && !this.straight) return;
    if (!this.conversation?.own) {
      if (!this.w.talks.some((t) => t.kind === "own")) await this.w.readChats();
      const last = this.w.talks.find((t) => t.kind === "own" && !t.unasked);
      if (!last) return;
      this.open(last.id);
    }
    if (text) await this.say(text);
  };
  fresh = () => (void this.go("work", "start"), this.focus());
  say = async (text: string, files: string[] = []) => {
    const r = this.w.requests.find((x) => x.id === this.talk);
    this.sending = text;
    try {
      if (r) await this.w.answer(r.id, text);
      else if (this.conversation && !this.conversation.closed) await this.conversation.reply(text, undefined, files);
      else await this.ask(text, files);
    } catch (e) {
      this.q ||= text;
      this.oops(e);
    } finally {
      this.sending = "";
    }
  };

  /* ---- Apps ---- */

  /** Asks for an app that is there but closed. */
  access = async (app: Item) => {
    try {
      const r = await this.w.request({ kind: "access", app: app.name, for: "me" });
      this.closed = this.closed.filter((c) => c.name !== app.name);
      this.smile();
      this.open(r.id);
    } catch (e) {
      this.oops(e);
    }
  };
  /** Asks for something nobody has yet, where no agent can take it on. */
  need = async (what: string) => {
    try {
      this.open((await this.w.request({ kind: "app", what, for: "me" })).id);
    } catch (e) {
      this.oops(e);
    }
  };
  tap = (e: MouseEvent, app: Item) => {
    // A new tab or window, as the person asked their browser for.
    if (!app.state && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return void this.w.countOpen(app.name);
    e.preventDefault();
    if (app.state) this.showMenu(app, e.currentTarget as Element);
    else this.enter(app, e.currentTarget as Element);
  };
  enter = (a: Pick<Item, "name" | "label" | "product" | "mark" | "url">, el?: Element | null, inApp?: string) => {
    if (!a.url || this.entering) return;
    this.menu = null;
    if (!inApp && this.w.item(a.name)) this.w.countOpen(a.name);
    this.entering = { name: a.name, label: a.label, sub: inApp ? w.app.opensIn(inApp) : w.app.signedIn, mark: a.mark, url: a.url, from: this.box(el?.querySelector(".tile") ?? el ?? this.root.querySelector(`.pn.on [data-app="${CSS.escape(a.name)}"] .tile`)) };
  };
  showMenu = (app: Item, el?: Element | null) => {
    const at = this.box(el?.querySelector(".tile") ?? el);
    if (at) this.menu = { app, at };
  };
  /** Where an element lies on the page. */
  box(el?: Element | null): Box | undefined {
    if (!el) return undefined;
    const a = el.getBoundingClientRect(), b = this.root.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  }

  /* ---- What waits for them ---- */

  /** Where it is settled, or shown whole: the app's own page, the conversation, the console. */
  look = (x: Wait, e?: MouseEvent) => {
    if (!x.way || (e && x.way.to !== "talk" && (e.metaKey || e.ctrlKey || e.shiftKey || e.button))) return; // a new tab, as they asked their browser for
    e?.preventDefault();
    if (x.way.to === "talk") return this.open(x.way.id);
    if (x.way.to === "console") return void location.assign(x.way.url);
    const app = this.w.item(x.app), el = (e?.currentTarget as Element | undefined)?.closest(".wt");
    this.enter({ name: x.app, label: x.title, product: "", mark: app?.mark, url: x.way.url }, el?.querySelector(".tile"), x.label);
  };
  /** Starts a question about it, for them to finish. */
  askAbout = (x: Wait) => this.fill(w.wait.about(x.title, x.label));
  putOff = (x: Wait) => this.w.putOff(x).catch(this.oops);
  bring = (id: string) => this.w.bring(id).catch(this.oops);

  /* ---- The computer ---- */

  flip = () => {
    if (this.view === "back") return void this.home();
    if (this.w.kind === "off" || this.w.kind === "join") return;
    this.dev = this.w.mine?.id ?? "new";
    void this.go("back");
  };
  device = async (id: string) => {
    if (this.view === "back") return this.spin(() => ((this.dev = id), this.note()));
    this.dev = id;
    await this.go("back");
  };
  /** Loads the program that connects this computer, and waits for it. */
  join = async (url: string) => {
    await this.go("home");
    // A file of the platform, for this computer: it loads, the page stays.
    location.assign(url);
    try {
      if (await this.w.join()) this.say_(w.news.joined, "happy");
    } catch (e) {
      this.oops(e);
    }
  };
  lock = async (id: string) => {
    this.leaving = id === this.w.mine?.id;
    try {
      await signsOut(() => this.w.lose(id));
      // Signed out everywhere, here too: nothing asks for the sign-in until they do. The token goes
      // now, as the API may take it for another minute and a page loaded again would go on with it.
      this.w.out = true;
      forget();
      if (id === this.w.mine?.id) await this.shutLid();
      this.say_(w.news.locked, "neutral");
      this.toast = { text: w.plate.signedOut, act: { label: w.plate.again, run: () => location.assign("/") }, stays: true };
    } catch (e) {
      // It may be locked all the same, with only the signing out not done: the page says what is.
      await this.w.readComputers().catch(() => undefined);
      this.leaving = false;
      this.oops(e);
      if (!this.w.devices.find((d) => d.id === id)?.lost) throw e;
    }
  };
  unlock = async (id: string) => {
    try {
      if (held.on) return void location.assign(`/computer/${id}`);
      this.leaving = id === this.w.mine?.id;
      await this.w.found(id);
      if (id === this.w.mine?.id) await this.shutLid();
      this.say_(w.news.found, "happy");
    } catch (e) {
      this.leaving = false;
      this.oops(e);
      throw e;
    }
  };
  private async shutLid() {
    await wait(still() ? 60 : 380);
    await this.go("home");
    await wait(still() ? 0 : 80);
    this.leaving = false;
    await wait(still() ? 60 : 1500);
  }
  takeOff = async (id: string) => {
    const d = this.w.devices.find((x) => x.id === id);
    try {
      await this.w.removeComputer(id);
      await this.go("home");
      this.toast = { text: w.plate.removed(d ? title(d) : "") };
    } catch (e) {
      this.oops(e);
    }
  };

  /* ---- News, moods, notes ---- */

  /** Said here just now, such as after locking; before what the platform has. */
  private just = $state.raw<News | null>(null);
  news = $derived.by(() => this.just ?? this.w.news);
  private say_(text: string, mood: Mood) {
    if (this.w.guest) return;
    this.just = { key: "", text, go: { to: "ask" }, mood: mood as News["mood"] };
  }
  hush = () => {
    if (this.just) this.just = null;
    else if (this.w.news) this.w.see(this.w.news.key);
  };
  follow = (n: News) => {
    this.hush();
    if (n.go.to === "talk") this.open(n.go.id!);
    else if (n.go.to === "computer") void this.device(n.go.id!);
    else if (n.go.to === "app") {
      const a = this.w.item(n.go.id!);
      if (a) this.enter(a);
    } else if (n.go.to === "apps") void this.go("all");
    else if (n.go.to === "waits") void this.go("inbox");
    else if (n.go.to === "tell") void this.go("tell");
    else if (n.go.to === "mate") location.assign(this.w.asleep!.page);
    else void this.fresh();
  };
  mood: Mood = $derived.by(() => {
    if (this.listening) return "listen";
    if (this.passing) return this.passing;
    if (this.view === "tell" && !this.w.tells) return "ask";
    const c = this.conversation;
    if (this.view === "work" && this.mode === "talk") {
      if (this.pending?.error) return "sorry";
      if (this.pending || c?.busy) return "think";
      if (c?.t?.phase === "WaitingForInput") return "ask";
      if (c?.t?.answer?.receipt?.outcome === "worked") return "happy";
    }
    return "neutral";
  });
  smile = (m: Mood = "happy", ms = 2600) => {
    this.passing = m;
    setTimeout(() => this.passing === m && (this.passing = ""), ms);
  };
  tell = (text: string, act?: Toast["act"]) => (this.toast = { text, act });
  oops = (e: unknown, again?: () => void) => {
    const f = fault(e);
    if (codeOf(e) !== "not-confirmed") this.smile("sorry"); // that one is no failure: they left it
    this.toast = { text: f.title, why: f.why, ...(again && { act: { label: w.fail.again, run: again } }) };
  };
}
