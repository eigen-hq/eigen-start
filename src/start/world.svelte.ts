// Everything the page knows about the person's place: who they are, their
// apps, requests, conversations and computers, read from the platform's API
// and kept current. One instance per page; the views only read it and call
// what it does.
import { api, early, late, must, type Schemas } from "../lib/api/client.ts";
import { called } from "../lib/api/auth.ts";
import { fault, help } from "../lib/fault.ts";
import { keep } from "../lib/keep.ts";
import { follow } from "../lib/live.ts";
import { can, device, drop, known, mine, moved, remember, subscribe } from "../lib/notices.ts";
import { coalesce } from "@cell/ui/newest";
import { speak, w } from "../lib/words/index.ts";
import { onDay } from "../lib/dates.ts";
import { fresh, kind, says, shown, title, type Device, type Kind } from "./computers.ts";
import { shelf, type App, type Item, type Request } from "./shelf.ts";
import { later, talks, theirs, type Promised, type Task } from "./talks.ts";
import { refusal, tomorrow, waits, type Answer, type Inbox, type Wait } from "./waits.ts";

type S = Schemas;
/** key: what it is about, several with spaces between; once seen it stays away. */
export type News = { key: string; text: string; go: { to: "talk" | "computer" | "app" | "apps" | "ask" | "waits" | "tell" | "mate"; id?: string }; mood: "happy" | "ask" | "worry" | "hello" };

/** What became of an answer given in the list: about to be sent, on its way, done, put off, not taken; gone once nothing of it shows any more. */
export type Given = { st: "soon" | "going" | "done" | "later" | "failed" | "gone"; label: string; why?: string; answer?: Answer; row: Wait; at: number };

const DAY = 86_400_000;
/** How long an answer can be taken back before it is sent. */
export const GRACE = 5000;
const seen = keep<string[]>("seen", []);
const since = keep<number>("since", 0);
const opened = keep<Record<string, number>>("opened", {});
const here = keep<string>("computer", "");
/** The apps this browser has shown them, and since when; 0 for those of the first look. */
const met = keep<Record<string, number> | null>("met", null);
/** What the page read for who was here last. */
const was = keep<string[]>("reads", []);

export class World {
  who = $state.raw<S["Caller"]>()!;
  place = $state.raw<S["MyWorkplace"]>({ company: "", admins: [], voice: false });
  apps = $state.raw<App[]>([]);
  requests = $state.raw<Request[]>([]);
  tasks = $state.raw<Task[]>([]);
  promises = $state.raw<Promised[]>([]);
  /** Their own assistant in the cell; null where the platform has none. */
  own = $state.raw<S["MyAssistant"] | null>(null);
  /** The tools outside the company they let it into, and those one press away. */
  tools = $state.raw<S["MyTools"] | null>(null);
  chats = $state.raw<S["MyTalk"][]>([]);
  released = $state<string[]>([]);
  computers = $state.raw<S["Devices"] | null>(null);
  inbox = $state.raw<Inbox | null>(null);
  private given = $state.raw<Record<string, Given>>({});
  /** The first look at everything is through. */
  ready = $state(false);
  /** Nothing answers right now: what shows is what it was. */
  away = $state<unknown>(null);
  /** Signed out everywhere, here too, after a computer was locked. */
  out = $state(false);

  // What "Du" shows, read when it opens.
  prefs = $state.raw<S["MyPreferences"] | null>(null);
  notes = $state.raw<S["Note"][]>([]);
  signIn = $state.raw<S["MySignIn"] | null>(null);
  /** Where they are signed in (E-1143); null where the platform does not say. */
  places = $state.raw<S["MySession"][] | null>(null);
  mail = $state.raw<S["MyMailAddress"] | null>(null);
  assistants = $state.raw<S["Assistant"][]>([]);
  /** This company and the others they switch to (E-1420); null where the platform does not say. */
  companies = $state.raw<S["MyCompanies"] | null>(null);
  /** How what waits reaches them while no page is open (E-1140); null where the platform does not say. */
  notices = $state.raw<S["MyNotices"] | null>(null);
  /** The number of this browser among those it reaches; "" while it is none. */
  tells = $state("");

  private seen = $state<string[]>(seen.get());
  private opened = $state.raw(opened.get());
  private here = $state(here.get());
  private met = $state.raw(met.get() ?? {});
  private ends: (() => void)[] = [];
  /** A task moved: whoever shows it reads it again. */
  onTask: (name: string) => void = () => {};

  get guest() {
    return !!this.who.outside;
  }
  /** There is a model to answer with. */
  get ai() {
    return !this.guest && !!this.who.agentReady;
  }
  /** Where who runs the cell connects an AI while there is none; "" for everyone else. */
  get toAI() {
    return !this.guest && !this.ai && this.who.role === "admin" && this.place.console ? new URL("ai", this.place.console).href : "";
  }
  /** Their own assistant by name, while it can answer: then the line speaks with it. */
  get mate() {
    const o = this.own;
    return this.ai && o && !o.reached && (o.state === "running" || o.state === "starting") ? (o.name ?? "") : "";
  }
  /** What there is to say about it while the line does not speak with it: that it is there to turn on, or what keeps it. */
  get asleep(): { title: string; why: string; page: string; off: boolean } | null {
    const o = this.own, say = w.start.mate;
    if (!this.ai || !o || this.mate || o.unavailable || o.state === "stopped" || o.state === "removing") return null;
    const [title, why] = o.state === "off" ? say.off : (o.reached ? say.reached : o.state === "paused" ? say.paused : o.state === "signedOut" ? say.signedOut : o.state === "waiting" ? say.waiting : say.other)(o.name ?? "");
    return { title: title!, why: why!, page: o.page, off: o.state === "off" };
  }
  /** The tools their assistant could work in too, as long as it works in none. */
  get tooling(): { titles: string[]; more: number; page: string } | null {
    const o = this.own, t = this.tools;
    if (!this.mate || !o || !t || t.tools.length) return null;
    const titles = t.offers.filter((x) => !x.login).map((x) => x.title);
    return titles.length ? { titles: titles.slice(0, 3), more: Math.max(0, titles.length - 3), page: o.desk ? `${o.desk}/tools` : `${o.page}#tools` } : null;
  }
  /** Where it has the whole window: its own page, in this conversation. */
  large(talk?: string) {
    const at = this.mate && this.own?.desk;
    return at ? `${at}/${talk ? `talk/${encodeURIComponent(talk)}` : ""}` : "";
  }
  get company() {
    return this.who.outside?.company ?? this.place.company;
  }
  /** Who to turn to, by name; the job where nobody's name is known. */
  get helper() {
    return this.place.admins.length ? w.and(this.place.admins.slice(0, 2)) : w.someone;
  }
  get until() {
    return this.who.outside?.until ? onDay(this.who.outside.until) : "";
  }

  full = $derived(called());
  /** What a colleague calls them: the first of their names, unless it is a mere initial. */
  name = $derived.by(() => {
    const first = this.full.split(/\s+/)[0] ?? "";
    return /^\p{L}[\p{L}'’-]+$/u.test(first) ? first : this.full || (this.who?.username ?? "");
  });
  initials = $derived(((this.full || (this.who?.username ?? "")).split(/[\s._-]+/).filter(Boolean).map((x) => [...x][0]).filter((_, i, l) => i === 0 || i === l.length - 1).join("") || "?").toUpperCase());

  items: Item[] = $derived(shelf(this.apps, this.requests));
  talks = $derived.by(() => {
    const l = talks(this.tasks, this.requests, this.who?.username ?? "", this.chats);
    return this.who && !this.ai ? l.map((t) => (t.kind === "task" && t.st === "run" ? { ...t, st: "later" as const, when: w.state.noAI } : t)) : l;
  });
  later = $derived(later(this.promises, this.released));
  /** Their first day: nothing asked yet, and this browser is new to the page. */
  first = $derived(this.ready && !this.guest && !this.talks.length && Date.now() - since.get() < DAY);

  label = (app: string) => this.items.find((i) => i.name === app)?.label ?? "";
  item = (app: string) => this.items.find((i) => i.name === app);
  /** Whether an address leads to one of their apps or stays on this page. */
  leads = (address: string) => {
    if (!URL.canParse(address)) return false;
    const o = new URL(address).origin;
    return o === location.origin || this.apps.some((a) => a.url && new URL(a.url).origin === o);
  };

  /* ---- Reading ---- */

  async start(): Promise<void> {
    if (!since.get()) since.set(Date.now());
    // Who they are decides what they see. Mostly it is who was here before, so all of it is asked for at once.
    early(was.get());
    this.who = must(await api.GET("/v0/whoami"));
    // Their account may say another language than their browser: the page starts over in it.
    if (this.who.language) await speak(this.who.language);
    help.who = this.who.outside?.invitedBy ?? "";
    await Promise.all([this.readApps(), ...(this.guest ? [] : [this.readPlace(), this.readRequests(), this.readTalks(), this.readComputers(), this.readOwn()])]);
    late();
    was.set(["/v0/me/apps", ...(this.guest ? [] : ["/v0/me/workplace", "/v0/me/requests", "/v0/me/devices", "/v0/tasks", "/v0/me/promises"])]);
    this.ready = true;
    // Their apps are asked for it, and nobody waits for the slowest of them.
    void this.readWaits().catch(() => undefined);
    // Who was connected here may be somebody else, or have taken this device away on another one.
    if (known()) void this.readNotices().catch(() => undefined);
    this.keepCurrent();
  }
  stop() {
    this.ends.forEach((f) => f());
    this.ends = [];
  }

  readApps = async () => {
    this.apps = must(await api.GET("/v0/me/apps"));
    const more = this.apps.filter((a) => !(a.name in this.met));
    if (!more.length && met.get()) return;
    this.met = { ...this.met, ...Object.fromEntries(more.map((a) => [a.name, met.get() ? Date.now() : 0])) };
    met.set(this.met);
  };
  readPlace = async () => {
    this.place = must(await api.GET("/v0/me/workplace"));
    help.who = this.place.admins[0] ?? "";
  };
  readRequests = async () => {
    const all: Request[] = [];
    let after: string | undefined;
    do {
      const page = must(await api.GET("/v0/me/requests", { params: { query: after ? { after } : {} } }));
      all.push(...page.items);
      after = page.more ? page.cursor : undefined;
    } while (after);
    this.requests = all;
  };
  readTalks = async () => {
    // What was asked before there was an AI waits for one: once it is there, the line speaks with it.
    if (!this.ai && this.ready && (this.who = must(await api.GET("/v0/whoami"))).agentReady) void this.readOwn();
    const [tasks, promises] = await Promise.all([api.GET("/v0/tasks").then(must), api.GET("/v0/me/promises").then(must)]);
    // An admin's list holds everyone's: here only their own shows.
    this.tasks = tasks.filter((t) => theirs(t, this.who.username));
    this.promises = promises.filter((p) => !p.person || p.person === this.who.username);
  };
  /** Their own assistant and what they said to it. Without a word from there the page has all the rest. */
  readOwn = async () => {
    if (!this.ai) return;
    this.own = await api.GET("/v0/me/assistant").then(must).catch(() => null);
    await Promise.all([this.readChats(), this.mate && api.GET("/v0/me/tools").then((r) => (this.tools = must(r))).catch(() => (this.tools = null))]);
  };
  readChats = async () => {
    if (!this.own || !["running", "starting"].includes(this.own.state)) return;
    this.chats = await api.GET("/v0/me/assistant/talks").then(must).catch(() => this.chats);
  };
  readComputers = async () => void (this.computers = must(await api.GET("/v0/me/devices")));
  readPlaces = async () => void (this.places = must(await api.GET("/v0/me/sessions")));
  readMe = async () => {
    const own: Promise<unknown>[] = [
      api.GET("/v0/me/sign-in").then((r) => (this.signIn = must(r))),
      this.readPlaces().catch(() => void (this.places = null)),
      api.GET("/v0/me/mail-address").then((r) => (this.mail = must(r))),
      api.GET("/v0/me/preferences").then((r) => (this.prefs = must(r))),
      api.GET("/v0/me/companies").then((r) => (this.companies = must(r))).catch(() => (this.companies = null)),
    ];
    // Without a word from here the page has all the rest.
    if (!this.guest) own.push(this.readNotices().catch(() => (this.notices = null)), api.GET("/v0/me/notes").then((r) => (this.notes = must(r).filter((n) => !n.retiredAt))), api.GET("/v0/me/assistants").then((r) => (this.assistants = must(r))));
    await Promise.all(own);
  };

  /**
   * Follows what moves while somebody looks, and catches up when they are
   * back. The platform tells an open page that something of theirs moved, so
   * the page reads just that, within a second or two; a slow round finds
   * what nobody told it.
   */
  private keepCurrent() {
    const reads = { apps: this.readApps, requests: this.readRequests, computers: this.readComputers, talks: this.readTalks, waits: this.readWaits, own: this.readOwn };
    type What = keyof typeof reads;
    const due = new Set<What>();
    const some = coalesce(async () => {
      const now = [...due];
      due.clear();
      if (!now.length) return;
      try {
        await Promise.all(now.map((x) => reads[x]()));
        this.away = null;
      } catch (e) {
        now.forEach((x) => due.add(x)); // with the next round, which comes sooner now
        this.away = e;
      }
    });
    let soon: ReturnType<typeof setTimeout> | undefined, at = 0;
    const looking = () => document.visibilityState === "visible";
    /** Reads these in a moment, together with whatever else moves until then; out of sight it only takes note. */
    const moved = (ms: number, ...what: What[]) => {
      what.forEach((x) => due.add(x));
      if (!looking() || (soon && at <= Date.now() + ms)) return;
      clearTimeout(soon);
      at = Date.now() + ms;
      soon = setTimeout(() => ((soon = undefined), void some.run()), ms);
    };
    const all: What[] = this.guest ? ["apps", "waits"] : ["apps", "requests", "computers", "waits", "own"];

    // A platform that never told this page anything may not know how to yet: then what is under way is looked at more often.
    let last = Date.now(), told = false;
    const round = setInterval(() => {
      const waits = this.away || (!told && this.items.some((i) => i.state && i.state !== "paused")) || this.computers?.devices.some((d) => d.state === "waiting" || (d.lost && !d.locked)), setup = this.items.some((i) => i.state === "new");
      if (Date.now() - last < (waits ? 12_000 : setup ? 30_000 : 90_000)) return;
      last = Date.now();
      moved(0, ...all);
    }, 3000);

    // Many pages hear of the same app at the same moment: each asks a little earlier or later.
    const jitter = (ms: number) => Math.random() * ms;
    let quit: (() => void) | undefined, rest: ReturnType<typeof setTimeout> | undefined, after: ReturnType<typeof setTimeout> | undefined;
    const listen = () =>
      (quit ??= follow(
        (signal) => api.GET("/v0/events", { parseAs: "stream", signal }),
        (e) => {
          if (e.kind === "Task") return this.onTask(e.name), moved(350, "talks", "waits");
          if (e.kind === "Workplace") (told = true), moved(300 + jitter(900), ...(e.name === "requests" ? (["requests", "waits"] as const) : (["apps"] as const)));
        },
        () => (this.onTask(""), moved(350 + jitter(1500), "talks", ...all)),
      ));
    if (!this.guest) listen();
    const turned = () => {
      clearTimeout(rest);
      if (!looking()) {
        this.sendNow();
        clearTimeout(soon);
        soon = undefined;
        // A look at another tab is short; for who stays away no line is kept open.
        return void (rest = setTimeout(() => (quit?.(), (quit = undefined)), 60_000));
      }
      moved(0, ...all);
      // What they just did in an app, that app says a moment later: its last word counts for twenty seconds.
      clearTimeout(after);
      after = setTimeout(() => moved(0, "waits"), 21_000);
      if (this.guest || quit) return;
      listen();
      moved(0, "talks");
      this.onTask("");
    };
    document.addEventListener("visibilitychange", turned);
    this.ends.push(() => (clearInterval(round), clearTimeout(soon), clearTimeout(rest), clearTimeout(after)), () => quit?.(), () => document.removeEventListener("visibilitychange", turned), some.stop);
  }

  /* ---- What waits for them ---- */

  /** What waits, in every app and here; what was just answered stays where it stood until it said what came of it. */
  waits: Wait[] = $derived.by(() => {
    const l = waits(this.inbox?.items ?? [], this.talks, this.items, this.place.console).filter((x) => !this.given[x.id]);
    for (const g of Object.values(this.given).filter((x) => x.st !== "gone").sort((a, b) => a.at - b.at)) l.splice(g.at, 0, g.row);
    return l;
  });
  /** What they put off until later. */
  putAway: Wait[] = $derived(waits(this.inbox?.later ?? [], [], this.items, this.place.console).filter((x) => !this.given[x.id]));
  /** Those still without an answer. */
  open = $derived(this.waits.filter((x) => !this.given[x.id] || this.given[x.id]!.st === "failed"));
  /** Apps that did not say what waits in them. */
  quiet = $derived((this.inbox?.unreached ?? []).map((a) => this.label(a.app) || a.title));
  of = (id: string): Given | undefined => this.given[id];
  waitsIn = (app: string) => this.open.filter((x) => x.app === app).length;

  private tries = 0;
  readWaits = async () => {
    this.inbox = must(await api.GET("/v0/inbox"));
    // An app that was slow has its answer a moment later.
    this.tries = this.inbox.unreached.length ? this.tries + 1 : 0;
    if (this.tries && this.tries < 3) setTimeout(() => document.visibilityState === "visible" && void this.readWaits().catch(() => undefined), 5000 * this.tries);
  };
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private mark(id: string, g: Given | undefined, then?: { ms: number; run: () => void }) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    const { [id]: _, ...rest } = this.given;
    this.given = g ? { ...rest, [id]: g } : rest;
    if (then) this.timers.set(id, setTimeout(then.run, then.ms));
  }
  /** Gives an answer. It is sent after a moment in which they can still take it back. */
  give(x: Wait, answer: Answer) {
    const at = this.waits.findIndex((o) => o.id === x.id);
    this.mark(x.id, { st: "soon", label: answer.label, answer, row: x, at }, { ms: GRACE, run: () => void this.send(x.id) });
  }
  /** Not after all, or not yet: it waits as before. */
  takeBack = (id: string) => this.mark(id, undefined);
  /** The page goes out of sight: what was said goes out with it. */
  private sendNow = () => Object.entries(this.given).forEach(([id, g]) => g.st === "soon" && void this.send(id));
  private async send(id: string) {
    const g = this.given[id];
    if (!g?.answer) return;
    this.mark(id, { ...g, st: "going" });
    try {
      const { params = {}, body } = g.answer;
      const said = must(await api.POST("/v0/apps/{name}/tools/{tool}", { params: { path: { name: params.name!, tool: params.tool! } }, body: { arguments: (body?.arguments ?? {}) as Record<string, unknown> }, keepalive: true }));
      const no = refusal(said);
      if (no !== undefined) return this.mark(id, { ...g, st: "failed", why: no || w.wait.more(g.row.label) });
      this.settle(id, { ...g, st: "done" });
    } catch (e) {
      this.mark(id, { ...g, st: "failed", why: fault(e).why });
    }
  }
  /** Says what came of it, then lets go of it. */
  private settle(id: string, g: Given) {
    void this.readWaits().catch(() => undefined);
    this.mark(id, g, {
      ms: g.st === "later" ? 6000 : 2600,
      // The app may say for a moment longer that it waits.
      run: () => this.mark(id, { ...g, st: "gone" }, { ms: 22_000, run: () => void this.readWaits().catch(() => undefined).then(() => this.mark(id, undefined)) }),
    });
  }
  /** Until tomorrow at eight; without a time it is back at once. */
  putOff = async (x: Wait) => {
    const at = this.waits.findIndex((o) => o.id === x.id);
    this.inbox = must(await api.POST("/v0/inbox/snooze", { body: { item: x.id, until: tomorrow().toISOString() } }));
    this.mark(x.id, { st: "later", label: "", row: x, at }, { ms: 6000, run: () => this.mark(x.id, undefined) });
  };
  bring = async (id: string) => {
    this.inbox = must(await api.POST("/v0/inbox/snooze", { body: { item: id } }));
    this.mark(id, undefined);
  };

  /* ---- What is new ---- */

  see(key: string) {
    const more = key.split(" ").filter((k) => !this.seen.includes(k));
    if (!more.length) return;
    this.seen = [...this.seen, ...more].slice(-300);
    seen.set(this.seen);
  }
  wasSeen = (key: string) => this.seen.includes(key);
  /** An app that was opened to them lately and that they have not been in. */
  isNew = (app: string, within = 3 * DAY) => !this.opened[app] && (this.met[app] ?? 0) > Date.now() - within;
  /** The one thing worth a word over the lid; what waits for the person first. */
  news: News | null = $derived.by(() => {
    if (!this.ready) return null;
    const after = Math.max(since.get(), Date.now() - 3 * DAY), is = (at: string | undefined) => !!at && new Date(at).getTime() > after;
    const l: News[] = [];
    for (const r of this.requests) {
      const app = r.app?.title ?? r.title, it = this.items.find((i) => i.name === r.app?.name);
      if (r.state === "question") l.push({ key: `${r.id}:q${r.messages.length}`, text: w.news.question(app), go: { to: "talk", id: r.id }, mood: "ask" });
      if (r.state === "ready" && it?.url && is(r.changedAt)) l.push({ key: `${r.id}:ready`, text: w.news.ready(it.label), go: { to: "app", id: it.name }, mood: "happy" });
      if (r.state === "declined" && is(r.changedAt)) l.push({ key: `${r.id}:no`, text: w.news.answer(app), go: { to: "talk", id: r.id }, mood: "ask" });
    }
    // Once: in the settings alone nobody would find it. Before the answers that are done, since where much is asked these never end.
    const mate = this.asleep?.off && this.apps.length > 0 && !this.seen.includes("mate"), done: News[] = [];
    for (const t of this.talks) {
      if (t.kind === "request") continue;
      if (t.st === "wait") l.unshift({ key: `${t.id}:${t.at}`, text: w.news.wait, go: { to: "talk", id: t.id }, mood: "ask" });
      // What it wrote by itself is news in a browser they open for the first time too.
      if (t.st === "done" && t.at > (t.unasked ? Date.now() - 3 * DAY : after)) done.push({ key: `${t.id}:${t.at}`, text: t.unasked && this.mate ? w.news.says(this.mate, t.title) : w.news.done(t.title), go: { to: "talk", id: t.id }, mood: "happy" });
    }
    if (!mate) l.push(...done);
    // Once per matter, and only what cannot wait: the rest is counted below the greeting.
    // Many at once are one word, or each would keep back what else is new.
    const urgent = this.open.filter((x) => x.urgent && x.app && !this.seen.includes(`wait:${x.id}`));
    if (urgent.length) l.unshift({ key: urgent.map((x) => `wait:${x.id}`).join(" "), text: urgent.length > 1 ? w.news.urgents(urgent.length) : w.news.urgent(urgent[0]!.label || this.item(urgent[0]!.app)?.label || urgent[0]!.app), go: { to: "waits" }, mood: "ask" });
    // An app they asked for has its own word above.
    const asked = new Set(this.requests.filter((r) => r.state === "ready" && is(r.changedAt)).map((r) => r.app?.name));
    const fresh = this.items.filter((i) => i.url && !i.state && !i.own && this.isNew(i.name) && !asked.has(i.name) && !this.seen.includes(`new:${i.name}`));
    if (fresh.length) l.push({ key: fresh.map((i) => `new:${i.name}`).join(" "), text: w.news.fresh(fresh.map((i) => i.label)), go: fresh.length > 1 ? { to: "apps" } : { to: "app", id: fresh[0]!.name }, mood: "happy" });
    const m = this.mine;
    if (m && kind(m) === "todo") l.push({ key: `${m.id}:${m.issues.map((i) => i.key).join()}`, text: w.news.device(title(m)), go: { to: "computer", id: m.id }, mood: "worry" });
    // Once, and only where nothing else is new: what waits can come to this phone by itself.
    if (this.offers && this.open.length) l.push({ key: "tell", text: w.news.tell, go: { to: "tell" }, mood: "ask" });
    if (this.first && this.ai) l.push({ key: "hello", text: w.news.hello(this.name), go: { to: "ask" }, mood: "hello" });
    if (mate) l.push({ key: "mate", text: w.news.mate, go: { to: "mate" }, mood: "ask" }, ...done);
    return l.find((n) => !this.seen.includes(n.key)) ?? null;
  });

  /** This phone could say what waits and does not yet. */
  get offers() {
    return !this.guest && !this.tells && !known() && onPhone() && ["ask", "install"].includes(can());
  }
  readNotices = async () => {
    if (this.guest) return void (await drop());
    const me = this.who.username, on = must(await api.GET("/v0/me/notices")), what = await moved(me, on);
    if (what === "drop") await drop();
    this.notices = on;
    this.tells = mine(me);
    if (what === "again") await this.connect();
  };
  /** Has this browser say what waits; false when the person, or the browser, said no. Follows a press at once. */
  connect = async (): Promise<boolean> => {
    const got = await subscribe(this.notices!.key);
    if (!got) return false;
    try {
      const b = must(await api.POST("/v0/me/notices", { body: { ...(got.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }), name: await device() } }));
      remember(this.who.username, b.id, got);
      this.tells = b.id;
      const { morning, browsers } = this.notices!;
      this.notices = { ...this.notices!, morning: morning === "off" ? morning : "browsers", browsers: [...browsers.filter((x) => x.id !== b.id), b] };
      return true;
    } catch (e) {
      await drop();
      throw e;
    }
  };
  /** Shows on one of them how it looks. One whose browser took its yes back is out of the list then. */
  tryOut = async (id: string) => {
    try {
      must(await api.POST("/v0/me/notices/{id}/try", { params: { path: { id } } }));
    } catch (e) {
      await this.readNotices().catch(() => undefined);
      throw e;
    }
  };
  /** Everything the platform keeps about them, into their downloads; says the file's name. */
  takeData = async () => {
    const r = await api.POST("/v0/me/data", { parseAs: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(must(r) as unknown as Blob);
    a.download = /filename="([^"]+)"/.exec(r.response.headers.get("Content-Disposition") ?? "")?.[1] ?? "data.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    return a.download;
  };
  /** Before they sign out: nobody else who takes up this device reads what waits for them. */
  leave = async () => {
    if (this.tells) await this.disconnect(this.tells);
    else if (known()) await drop();
  };
  disconnect = async (id: string) => {
    if (id === this.tells) await drop();
    must(await api.DELETE("/v0/me/notices/{id}", { params: { path: { id } } }));
    await this.readNotices();
  };

  /* ---- Apps ---- */

  /** How often each app was opened from here, for the ones that stand in front. */
  get often() {
    return this.opened;
  }
  countOpen(app: string) {
    this.opened = { ...this.opened, [app]: (this.opened[app] ?? 0) + 1 };
    opened.set(this.opened);
    // That it is there is no news to somebody who has been in it.
    for (const r of this.requests) if (r.state === "ready" && r.app?.name === app) this.see(`${r.id}:ready`);
  }
  async request(body: S["MyRequestNew"]): Promise<Request> {
    const r = must(await api.POST("/v0/me/requests", { body }));
    this.requests = [...this.requests.filter((x) => x.id !== r.id), r];
    return r;
  }
  private put = (r: Request) => (this.requests = this.requests.map((x) => (x.id === r.id ? r : x)));
  answer = async (id: string, text: string) => this.put(must(await api.POST("/v0/me/requests/{id}/messages", { params: { path: { id } }, body: { text } })));
  withdraw = async (id: string) => this.put(must(await api.POST("/v0/me/requests/{id}/withdraw", { params: { path: { id } } })));

  /* ---- Promises ---- */

  release = async (id: string) => {
    must(await api.POST("/v0/me/promises/{id}/release", { params: { path: { id } } }));
    this.released = [...this.released, id];
    await this.readTalks();
  };
  restore = async (id: string) => {
    must(await api.POST("/v0/me/promises/{id}/restore", { params: { path: { id } } }));
    // First what is, then the mark: the line never goes while the answer is on its way.
    await this.readTalks();
    this.released = this.released.filter((x) => x !== id);
  };

  /* ---- Computers ---- */

  devices: Device[] = $derived((this.computers?.devices ?? []).filter(shown));
  /** The computer the page is about: this one where the browser knows it, else the first. */
  mine: Device | undefined = $derived(this.devices.find((d) => d.id === this.here) ?? this.devices[0]);
  isHere = (d: Device) => d.id === this.here;
  /** While one joins: how far it is, from 1 to 3; 0 when none does. */
  joining = $state(0);
  /** Joined while the page was open. */
  born = $state("");
  kind: Kind = $derived.by(() => {
    if (this.joining) return "join";
    if (this.mine) return kind(this.mine);
    return this.computers?.enabled && canJoin() ? "none" : "off";
  });
  /** The words on the edge for the person's computer. */
  says = $derived(this.mine ? says(this.mine) : "");
  isFresh = $derived(!!this.mine && (this.born === this.mine.id || fresh(this.mine)));

  code = $state.raw<{ packages: { kind: "deb" | "rpm"; arch: "amd64" | "arm64"; url: string }[]; command: string; expiresAt: string } | null>(null);
  readCode = async () => {
    if (this.code && new Date(this.code.expiresAt).getTime() - Date.now() > 5 * 60_000) return this.code;
    return (this.code = must(await api.POST("/v0/me/devices/codes")));
  };
  /** Waits until a computer that was not there before reports itself; false when none came within an hour. */
  async join(): Promise<boolean> {
    const before = new Set((this.computers?.devices ?? []).map((d) => d.id));
    this.joining = 1;
    const mine = (this.watch = {});
    const end = Date.now() + DAY / 24;
    const step = setTimeout(() => this.watch === mine && this.joining === 1 && (this.joining = 2), 2600);
    try {
      while (this.watch === mine && Date.now() < end) {
        await new Promise((r) => setTimeout(r, 4000));
        if (document.visibilityState !== "visible") continue;
        const now = must(await api.GET("/v0/me/devices")), one = now.devices.find((d) => !before.has(d.id) && shown(d));
        if (!one) continue;
        this.joining = 3;
        await new Promise((r) => setTimeout(r, 1400));
        this.here = one.id;
        here.set(one.id);
        this.born = one.id;
        this.computers = now;
        this.code = null;
        return true;
      }
      return false;
    } finally {
      clearTimeout(step);
      if (this.watch === mine) (this.joining = 0), (this.watch = null);
    }
  }
  private watch: object | null = null;
  stopJoin() {
    this.watch = null;
    this.joining = 0;
  }
  private putDevice = (d: Device) => this.computers && (this.computers = { ...this.computers, devices: this.computers.devices.map((x) => (x.id === d.id ? d : x)) });
  lose = async (id: string) => this.putDevice(must(await api.PUT("/v0/me/devices/{id}/lost", { params: { path: { id } } })));
  found = async (id: string) => this.putDevice(must(await api.DELETE("/v0/me/devices/{id}/lost", { params: { path: { id } } })));
  removeComputer = async (id: string) => {
    must(await api.DELETE("/v0/me/devices/{id}", { params: { path: { id } } }));
    await this.readComputers();
  };

  /* ---- The person ---- */

  setPrefs = async (p: Partial<S["Preferences"]>) => {
    const before = this.prefs ?? must(await api.GET("/v0/me/preferences"));
    const { length, words, quietFrom, quietUntil, emergency } = before;
    this.prefs = { ...before, ...p };
    try {
      this.prefs = must(await api.PUT("/v0/me/preferences", { body: { length, words, quietFrom, quietUntil, emergency, ...p } }));
      // When it comes, and which way, follows from it.
      if (this.notices && ("morning" in p || "quietFrom" in p)) await this.readNotices();
    } catch (e) {
      this.prefs = before;
      throw e;
    }
  };
  forget = async (id: string) => {
    must(await api.DELETE("/v0/me/notes/{id}", { params: { path: { id } } }));
    this.notes = this.notes.filter((n) => n.id !== id);
  };
  remember = async (id: string) => {
    const n = must(await api.POST("/v0/me/notes/{id}/restore", { params: { path: { id } } }));
    this.notes = [n, ...this.notes];
  };
  removePhone = async (id: string) => void (this.signIn = must(await api.DELETE("/v0/me/sign-in/phones/{id}", { params: { path: { id } } })));
  /** Signs out at one of the places, or at all but this one. */
  endPlace = async (id: string) => void (this.places = must(await api.DELETE("/v0/me/sessions/{id}", { params: { path: { id } } })));
  endPlaces = async () => {
    must(await api.DELETE("/v0/me/sessions"));
    await this.readPlaces();
  };
  setMail = async (address: string, code?: string) => void (this.mail = must(await api.PUT("/v0/me/mail-address", { body: { address, ...(code && { code }) } })));
  /** Answers the one that is new; undefined when it was on the list already. */
  addCompany = async (address: string) => {
    const before = this.companies?.items.map((c) => c.domain) ?? [];
    this.companies = must(await api.POST("/v0/me/companies", { body: { address } }));
    return this.companies.items.find((c) => !before.includes(c.domain));
  };
  dropCompany = async (domain: string) => void (this.companies = must(await api.DELETE("/v0/me/companies/{domain}", { params: { path: { domain } } })));
  signOutAssistant = async (id: string) => {
    must(await api.DELETE("/v0/me/assistants/{id}", { params: { path: { id } } }));
    this.assistants = this.assistants.filter((a) => a.id !== id);
  };
}

/** Whether this machine is one that can join: Linux on a desk. From a phone the page says how it goes there. */
export function onLinux(ua = navigator.userAgent): boolean {
  return /Linux|X11/.test(ua) && !/Android|CrOS/.test(ua);
}
const onPhone = (ua = navigator.userAgent) => /Android|iPhone|iPad|Mobile/.test(ua);
const canJoin = () => onLinux() || onPhone();
