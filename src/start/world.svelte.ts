// Everything the page knows about the person's place: who they are, their
// apps, requests, conversations and computers, read from the platform's API
// and kept current. One instance per page; the views only read it and call
// what it does.
import { api, must, type Schemas } from "../lib/api/client.ts";
import { called } from "../lib/api/auth.ts";
import { keep } from "../lib/keep.ts";
import { follow } from "../lib/live.ts";
import { coalesce } from "@cell/ui/newest";
import { speak, w } from "../lib/words/index.ts";
import { onDay } from "../lib/dates.ts";
import { fresh, kind, says, shown, title, type Device, type Kind } from "./computers.ts";
import { shelf, type App, type Item, type Request } from "./shelf.ts";
import { later, talks, theirs, type Promised, type Task } from "./talks.ts";

type S = Schemas;
export type News = { key: string; text: string; go: { to: "talk" | "computer" | "app" | "ask"; id?: string }; mood: "happy" | "ask" | "worry" | "hello" };

const DAY = 86_400_000;
const seen = keep<string[]>("seen", []);
const since = keep<number>("since", 0);
const opened = keep<Record<string, number>>("opened", {});
const here = keep<string>("computer", "");

export class World {
  who = $state.raw<S["Caller"]>()!;
  place = $state.raw<S["MyWorkplace"]>({ company: "", admins: [], voice: false });
  apps = $state.raw<App[]>([]);
  requests = $state.raw<Request[]>([]);
  tasks = $state.raw<Task[]>([]);
  promises = $state.raw<Promised[]>([]);
  released = $state<string[]>([]);
  computers = $state.raw<S["Devices"] | null>(null);
  /** The first look at everything is through. */
  ready = $state(false);
  /** Nothing answers right now: what shows is what it was. */
  away = $state<unknown>(null);

  // What "Du" shows, read when it opens.
  prefs = $state.raw<S["MyPreferences"] | null>(null);
  notes = $state.raw<S["Note"][]>([]);
  signIn = $state.raw<S["MySignIn"] | null>(null);
  mail = $state.raw<S["MyMailAddress"] | null>(null);
  assistants = $state.raw<S["Assistant"][]>([]);

  private seen = $state<string[]>(seen.get());
  private opened = $state.raw(opened.get());
  private here = $state(here.get());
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
  talks = $derived(talks(this.tasks, this.requests, this.who?.username ?? ""));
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
    this.who = must(await api.GET("/v0/whoami"));
    // Their account may say another language than their browser: the page starts over in it.
    if (this.who.language) await speak(this.who.language);
    await Promise.all([this.readApps(), ...(this.guest ? [] : [this.readPlace(), this.readRequests(), this.readTalks(), this.readComputers()])]);
    this.ready = true;
    this.keepCurrent();
  }
  stop() {
    this.ends.forEach((f) => f());
    this.ends = [];
  }

  readApps = async () => void (this.apps = must(await api.GET("/v0/me/apps")));
  readPlace = async () => void (this.place = must(await api.GET("/v0/me/workplace")));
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
    if (!this.ai && !this.who.agentReady) return;
    const [tasks, promises] = await Promise.all([api.GET("/v0/tasks").then(must), api.GET("/v0/me/promises").then(must)]);
    // An admin's list holds everyone's: here only their own shows.
    this.tasks = tasks.filter((t) => theirs(t, this.who.username));
    this.promises = promises.filter((p) => !p.person || p.person === this.who.username);
  };
  readComputers = async () => void (this.computers = must(await api.GET("/v0/me/devices")));
  readMe = async () => {
    const own = [
      api.GET("/v0/me/sign-in").then((r) => (this.signIn = must(r))),
      api.GET("/v0/me/mail-address").then((r) => (this.mail = must(r))),
      api.GET("/v0/me/preferences").then((r) => (this.prefs = must(r))),
    ];
    if (!this.guest) own.push(api.GET("/v0/me/notes").then((r) => (this.notes = must(r).filter((n) => !n.retiredAt))) as never, api.GET("/v0/me/assistants").then((r) => (this.assistants = must(r))) as never);
    await Promise.all(own);
  };

  /** Follows what moves: conversations at once, the rest in a rhythm that fits what is under way. */
  private keepCurrent() {
    const all = coalesce(async () => {
      try {
        await Promise.all([this.readApps(), ...(this.guest ? [] : [this.readRequests(), this.readComputers()])]);
        this.away = null;
      } catch (e) {
        this.away = e;
      }
    });
    let timer: ReturnType<typeof setTimeout>;
    const again = () => {
      const busy = !!this.away || this.items.some((i) => i.state) || this.computers?.devices.some((d) => d.state === "waiting" || (d.lost && !d.locked));
      timer = setTimeout(() => (document.visibilityState === "visible" && all.run(), again()), busy ? 12_000 : 90_000);
    };
    again();
    const back = () => document.visibilityState === "visible" && all.run();
    document.addEventListener("visibilitychange", back);
    this.ends.push(() => clearTimeout(timer), () => document.removeEventListener("visibilitychange", back), all.stop);
    if (this.guest || !this.who.agentReady) return;
    const list = coalesce(() => this.readTalks().catch((e: unknown) => void (this.away = e)));
    let soon: ReturnType<typeof setTimeout> | undefined;
    const moved = () => (clearTimeout(soon), (soon = setTimeout(list.run, 350)));
    this.ends.push(
      follow(
        (signal) => api.GET("/v0/events", { parseAs: "stream", signal }),
        (e) => {
          if (e.kind !== "Task") return;
          this.onTask(e.name);
          moved();
        },
        () => (moved(), this.onTask("")),
      ),
      () => clearTimeout(soon),
      list.stop,
    );
  }

  /* ---- What is new ---- */

  see(...keys: string[]) {
    const more = keys.filter((k) => !this.seen.includes(k));
    if (!more.length) return;
    this.seen = [...this.seen, ...more].slice(-300);
    seen.set(this.seen);
  }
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
    for (const t of this.talks) {
      if (t.kind !== "task") continue;
      if (t.st === "wait") l.unshift({ key: `${t.id}:${t.at}`, text: w.news.wait, go: { to: "talk", id: t.id }, mood: "ask" });
      if (t.st === "done" && t.at > after) l.push({ key: `${t.id}:${t.at}`, text: w.news.done(t.title), go: { to: "talk", id: t.id }, mood: "happy" });
    }
    const m = this.mine;
    if (m && kind(m) === "todo") l.push({ key: `${m.id}:${m.issues.map((i) => i.key).join()}`, text: w.news.device(title(m)), go: { to: "computer", id: m.id }, mood: "worry" });
    if (this.first && this.ai) l.push({ key: "hello", text: w.news.hello(this.name), go: { to: "ask" }, mood: "hello" });
    return l.find((n) => !this.seen.includes(n.key)) ?? null;
  });

  /* ---- Apps ---- */

  /** How often each app was opened from here, for the ones that stand in front. */
  get often() {
    return this.opened;
  }
  countOpen(app: string) {
    this.opened = { ...this.opened, [app]: (this.opened[app] ?? 0) + 1 };
    opened.set(this.opened);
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
    this.released = this.released.filter((x) => x !== id);
    await this.readTalks();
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
    const mine = (this.waits = {});
    const end = Date.now() + DAY / 24;
    const step = setTimeout(() => this.waits === mine && this.joining === 1 && (this.joining = 2), 2600);
    try {
      while (this.waits === mine && Date.now() < end) {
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
      if (this.waits === mine) (this.joining = 0), (this.waits = null);
    }
  }
  private waits: object | null = null;
  stopJoin() {
    this.waits = null;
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
    const { length, words, quietFrom, quietUntil, emergency } = this.prefs!;
    const before = this.prefs!;
    this.prefs = { ...before, ...p };
    try {
      this.prefs = must(await api.PUT("/v0/me/preferences", { body: { length, words, quietFrom, quietUntil, emergency, ...p } }));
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
  setMail = async (address: string, code?: string) => void (this.mail = must(await api.PUT("/v0/me/mail-address", { body: { address, ...(code && { code }) } })));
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
