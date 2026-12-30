// `npm run dev`: the page without a cell. It answers the calls the page
// makes from the made-up bakery in cell.ts and signs the person in with a
// token that is no token, once per tab: who signs out gets to a made-up
// sign-in. ?scene=first shows another day (cell.ts, scenes); every load with
// it starts that day anew, signed in. Each browser has a bakery of its own.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { answerOwn, goOn, run } from "./agent.ts";
import { blank, cell, company, GERMAN, joined, ME, newRequest, scenes, type Cell, type S, type Scene, type Talk } from "./cell.ts";

const day = new Map<string, Cell>();
const events = new Set<ServerResponse>(), streams = new Map<string, Set<ServerResponse>>();
const sceneOf = (req: IncomingMessage) => (/(?:^|; )scene=(\w+)/.exec(req.headers.cookie ?? "")?.[1] ?? "normal") as Scene;
const whose = (req: IncomingMessage) => `${/(?:^|; )day=([\w-]+)/.exec(req.headers.cookie ?? "")?.[1] ?? ""} ${sceneOf(req)}`;
const sse = (res: ServerResponse, e: object) => res.write(`data: ${JSON.stringify(e)}\n\n`);

const idToken = (name: string, at = 0) => `mock.${Buffer.from(JSON.stringify({ name, sub: name, auth_time: at })).toString("base64url")}.mock`;
const tokens = (name: string) => JSON.stringify({ access: "mock", idToken: idToken(name), expires: 8.64e15 });

class Refusal extends Error {
  readonly status: number;
  readonly body: object;
  constructor(status: number, code: string, error: string) {
    super(error);
    this.status = status;
    this.body = { error, code };
  }
}
const gone = () => new Refusal(404, "not-found", "It is not there any more");

const view = (t: Talk) => ({ ...t, items: undefined });
/** The files that went along with what was said, for answerOwn. */
const along = (b: Record<string, unknown>) => ((b.files as string[] | undefined)?.length ? `\u0000${JSON.stringify(b.files)}` : "");
type Call = { c: Cell; id: string; at: string; q: URLSearchParams; body: Record<string, unknown>; /** The page is in German. */ de: boolean; origin: string };
const task = ({ c, id }: Call) => c.tasks.find((t) => t.name === id) ?? (() => { throw gone(); })();
const moved = (t: Talk) => events.forEach((r) => sse(r, { type: "MODIFIED", kind: "Task", name: t.name, phase: t.phase }));
const go = (c: Cell, t: Talk, text: string) => run(c, t, text, () => moved(t), (e) => streams.get(t.name)?.forEach((r) => sse(r, e)));
const req = ({ c, id }: Call) => c.requests.find((r) => r.id === id) ?? (() => { throw gone(); })();
const dev = ({ c, id }: Call) => c.devices.devices.find((d) => d.id === id) ?? (() => { throw gone(); })();
const own = ({ c, id }: Call) => c.chats.find((t) => t.id === id) ?? (() => { throw gone(); })();
const now = () => new Date().toISOString();
/** The platform's word that something about somebody's apps or requests moved. */
const tell = (what: "apps" | "requests") => events.forEach((r) => sse(r, { type: "MODIFIED", kind: "Workplace", name: what }));
const fold = (s: string) => s.toLowerCase();
const inbox = (c: Cell): S["Inbox"] => {
  const off = (i: S["InboxItem"]) => (c.later[i.id] ?? "") > now(), items = c.waits.filter((i) => !off(i));
  return { count: items.length, items, later: c.waits.filter(off).map((i) => ({ ...i, later: c.later[i.id] })), unreached: c.unreached };
};

type Fig = S["MyFigure"];
type Scene1 = Fig["scenes"][number];
const brought = new Map<string, Buffer>();
const fig = (c: Cell, id: string) => c.figures.figures.find((f) => f.id === id) ?? (() => { throw gone(); })();
/** Plays the AI that makes a figure: whatever goes in, a cat comes out (tools/figures/minka.ts). */
const lives = (c: Cell, f: Fig) => {
  setTimeout(() => (f.still = "base"), 4000);
  setTimeout(() => {
    f.state = "ready";
    for (const s of f.scenes) s.state = "ready";
    c.figures.own = f.id;
  }, 9000);
  return f;
};
const figure = (c: Cell, q: URLSearchParams, data: Buffer, de: boolean): Fig => {
  const id = `f${Date.now()}`, file = q.get("name") ?? "", name = file.replace(/\.[^.]*$/, ""), kind = /\.(glb|vrm)$/i.test(file) ? "model" : /pet|\.zip$/i.test(file) || (data.toString("latin1", 0, 4) === "RIFF" && data.length > 0 && /sheet/i.test(file)) ? "pet" : "made";
  const f: Fig = { id, kind, name: name || (q.get("about") ?? "").slice(0, 40), state: "ready", scenes: [], moves: [], at: now() };
  if (kind !== "made") {
    if (file.endsWith(".zip")) throw new Refusal(400, "invalid", de ? "Das ist kein Codex Pet" : "This is no Codex pet");
    Object.assign(f, { file: "figure", vrm: /vrm$/i.test(file) });
    c.figures.own = id;
  } else {
    Object.assign(f, { state: "making", back: "#00B140", ...(data.length && { still: "source" }) });
    f.scenes = [...["idle", "work", "happy", "ask", "sleep"].map((name): Scene1 => ({ name, state: "making", now: true })), { name: "season-christmas", season: "christmas", state: "making", now: true }];
    lives(c, f);
  }
  brought.set(id, data);
  c.figures.figures.unshift(f);
  return f;
};

/** What waits first, then what runs, then what is done, the newest first. */
const works = (c: Cell) => {
  const chats = c.chats.filter((t) => t.state === "running").map((t) => ({ id: t.id, at: t.at, state: "running" as const, title: t.title, talk: t.id, asked: true })), order = ["waits", "running", "done"];
  return [...c.work, ...chats].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || b.at.localeCompare(a.at));
};
/** Which way the word in the morning takes, as the platform works it out. */
const notices = (c: Cell): S["MyNotices"] => ({ ...c.notices, morning: c.prefs.morning === "off" ? "off" : c.notices.browsers.length ? "browsers" : "mail", hour: c.prefs.quietFrom === c.prefs.quietUntil ? 7 : Math.max(7, c.prefs.quietUntil) });
const companies = (c: Cell): S["MyCompanies"] => ({ here: company(c.caller.outside?.company ?? c.place.company, "krume.example"), items: c.companies });
const told = ({ c, id }: Call) => c.notices.browsers.find((b) => b.id === id) ?? (() => { throw gone(); })();

const routes: Record<string, (x: Call) => unknown> = {
  "GET whoami": ({ c }) => c.caller,
  "GET me/workplace": ({ c }) => c.place,
  "GET inbox": ({ c }) => inbox(c),
  "POST inbox/*": ({ c, body }) => {
    const { item, until } = body as { item: string; until?: string };
    if (until) c.later[item] = until;
    else delete c.later[item];
    return inbox(c);
  },
  // An app does what its button says. The rule wants a signature first: what an app refuses is an answer too.
  "POST apps/*/tools/*": async ({ c, id, body }) => {
    const uid = (body.arguments as { id: string }).id;
    await new Promise((r) => setTimeout(r, 700));
    if (uid === "hygiene") return { isError: true, content: [{ type: "text", text: "Dafür fehlt noch deine Unterschrift. Unterschreib unten auf der Seite, dann zählt es." }] };
    c.waits = c.waits.filter((i) => i.app !== id || i.uid !== uid);
    return { content: [{ type: "text", text: "ok" }] };
  },
  "GET me/apps": ({ c, q, de }) => {
    const f = fold(q.get("for") ?? ""), german = (a: S["MyApp"]) => GERMAN[a.usedFor ?? ""] ?? a.usedFor;
    const l = f ? [...c.apps, ...c.closed].filter((a) => fold(`${a.title} ${a.usedFor ?? ""} ${german(a) ?? ""}`).includes(f)) : c.apps;
    return de ? l.map((a) => ({ ...a, usedFor: german(a) })) : l;
  },
  "GET me/requests": ({ c }) => ({ items: c.requests, cursor: "1", more: false }),
  "POST me/requests": ({ c, body }) => {
    const b = body as S["MyRequestNew"], a = c.closed.find((x) => x.name === b.app);
    const r = newRequest(Date.now(), `r${Date.now()}`, a?.title ?? b.what ?? "", "sent", { kind: b.kind, what: b.what, ...(a && { app: { name: a.name, title: a.title } }), changedAt: now(), createdAt: now() });
    c.requests.push(r);
    return r;
  },
  "POST me/requests/*/messages": (x) => Object.assign(req(x), { state: "looking", deciders: x.c.place.admins, messages: [...req(x).messages, { at: now(), from: "you", name: "Lena Krämer", text: String(x.body.text) }], changedAt: now() }),
  "POST me/requests/*/withdraw": (x) => Object.assign(req(x), { state: "withdrawn", next: [], deciders: undefined, changedAt: now() }),
  "GET context": ({ c, q }) => {
    // What holds every word comes first; what holds some is a guess, as the platform marks it.
    const f = fold(q.get("q") ?? "").split(/\s+/).filter((w) => w.length > 1);
    const has = (e: S["ContextEntry"]) => f.filter((w) => fold(`${e.title} ${e.body}`).includes(w)).length;
    return c.entries.filter(has).sort((a, b) => has(b) - has(a)).map((e) => ({ ...e, body: undefined, snippet: e.body?.split("\n")[0], ...(has(e) < f.length && { similar: true }) }));
  },
  "GET me/search": ({ c, q }) => {
    const f = fold(q.get("q") ?? "").split(/\s+/), on = c.apps.filter((a) => c.inside[a.name]);
    const apps = on.map((a) => ({ app: a.name, title: a.title, url: a.url, found: c.inside[a.name]!.filter((h) => f.every((w) => fold(`${h.title} ${h.text}`).includes(w))) }));
    return { apps: apps.filter((a) => a.found.length), known: [], unreached: c.unreached } satisfies S["Search"];
  },
  "GET context/*": ({ c, id }) => c.entries.find((e) => e.id === id) ?? (() => { throw gone(); })(),
  "GET tasks": ({ c }) => c.tasks.map(view),
  "POST tasks": ({ c, body }) => {
    const t = blank(`ask-${Date.now().toString(36)}`, String(body.input), Date.now());
    c.tasks.unshift(t);
    if (c.caller.agentReady) go(c, t, t.input); // else it waits for an AI: /mock-ai connects one
    return view(t);
  },
  "GET tasks/*": (x) => view(task(x)),
  "GET tasks/*/items": (x) => task(x).items,
  "POST tasks/*/reply": (x) => {
    const t = task(x), text = String(x.body.text);
    t.proposal = null;
    if (t.phase === "Running" || t.phase === "Pending") (t.queued ??= []).push({ by: ME, at: now(), text });
    else {
      t.reply = { by: ME, at: now(), text };
      t.stopped = null;
      go(x.c, t, text);
    }
    return view(t);
  },
  "POST tasks/*/stop": (x) => (Object.assign(task(x), { phase: "Failed", stopped: { by: ME, at: now() }, finishedAt: now() }), moved(task(x)), view(task(x))),
  "POST tasks/*/proposal/approve": (x) => {
    const t = task(x), done = String(t.proposal!.values.done);
    t.proposal = { ...t.proposal!, sent: now() };
    t.items.push({ seq: t.items.length, at: now(), item: { type: "function_call", callId: "yes", name: "answer", arguments: JSON.stringify({ summary: done }) } }, { seq: t.items.length + 1, at: now(), item: { type: "function_call_output", callId: "yes", output: "Recorded." } });
    Object.assign(t, { phase: "Succeeded", result: done, answer: { summary: done } });
    moved(t);
    return view(t);
  },
  "PUT tasks/*/ratings/*": (x) => (Object.assign(task(x), { ratings: [{ at: Number(x.at), ...x.body }] }), {}),
  "DELETE tasks/*/ratings/*": (x) => (Object.assign(task(x), { ratings: [] }), {}),
  "POST transcriptions": () => ({ text: "Was steht heute auf meiner Aufgabenliste?", segments: [] }),
  "GET me/promises": ({ c }) => c.promises,
  "POST me/promises/*/release": ({ c, id }) => Object.assign(c.promises.find((p) => p.id === id)!, { state: "released" }),
  "POST me/promises/*/restore": ({ c, id }) => Object.assign(c.promises.find((p) => p.id === id)!, { state: "open" }),
  // The third look after the file loaded, the computer is there.
  "GET me/devices": ({ c }) => {
    if (c.joins && ++c.joins > 4) (c.joins = 0), c.devices.devices.push(joined(Date.now()));
    return c.devices;
  },
  "POST me/devices/codes": () => ({ packages: [{ kind: "deb", arch: "amd64", url: "/mock-file/lenas-computer.deb" }, { kind: "rpm", arch: "amd64", url: "/mock-file/lenas-computer.rpm" }], command: "curl -fsS https://api.krume.example/join/k7f2-m9qd | sudo sh", expiresAt: new Date(Date.now() + 3_600_000).toISOString() }),
  "PUT me/devices/*/lost": (x) => (setTimeout(() => Object.assign(dev(x), { locked: true }), 6000), Object.assign(dev(x), { state: "lost", lost: now(), locked: false })),
  "DELETE me/devices/*/lost": (x) => Object.assign(dev(x), { state: "good", lost: undefined, locked: undefined }),
  "DELETE me/devices/*": ({ c, id }) => void (c.devices.devices = c.devices.devices.filter((d) => d.id !== id)),
  "GET me/preferences": ({ c }) => c.prefs,
  "PUT me/preferences": ({ c, body }) => ((c.caller.language = (body as S["Preferences"]).language ?? c.caller.language), Object.assign(c.prefs, body)),
  "GET me/notices": ({ c }) => notices(c),
  "POST me/notices": ({ c, body }) => (c.notices.browsers.push({ id: String(Date.now()), name: String(body.name), since: now() }), c.notices.browsers.at(-1)),
  "DELETE me/notices/*": (x) => void (x.c.notices.browsers = x.c.notices.browsers.filter((b) => b !== told(x))),
  "POST me/notices/*/try": (x) => void Object.assign(told(x), { lastAt: now() }),
  "GET me/notes": ({ c }) => c.notes,
  "DELETE me/notes/*": ({ c, id }) => void Object.assign(c.notes.find((n) => n.id === id)!, { retiredAt: now() }),
  "POST me/notes/*/restore": ({ c, id }) => Object.assign(c.notes.find((n) => n.id === id)!, { retiredAt: undefined }),
  "GET me/sign-in": ({ c }) => c.signIn,
  "DELETE me/sign-in/phones/*": ({ c, id }) => ((c.signIn.phones = c.signIn.phones.filter((p) => p.id !== id)), c.signIn),
  "GET me/mail-address": ({ c }) => c.mail,
  "PUT me/mail-address": ({ c, body }) => {
    const to = String(body.address);
    if (!to.includes("@")) throw new Refusal(400, "no-mail-address", "That is not a mail address");
    if (to === c.mail.mailbox || body.code === "123456") return Object.assign(c.mail, { address: to, waiting: undefined });
    if (body.code) throw new Refusal(400, "wrong-code", "The code is not right");
    return Object.assign(c.mail, { waiting: { address: to, until: new Date(Date.now() + 900_000).toISOString() } });
  },
  "GET me/sessions": ({ c }) => c.places,
  "DELETE me/sessions": ({ c }) => {
    const ended = c.places.length - 1;
    c.places = c.places.filter((p) => p.here);
    return { ended };
  },
  "DELETE me/sessions/*": ({ c, id }) => (c.places = c.places.filter((p) => p.id !== id)),
  "GET me/companies": ({ c }) => companies(c),
  "POST me/companies": ({ c, body }) => {
    const at = String(body.address).trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/^(start|console)\./, "");
    if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(at)) throw new Refusal(400, "no-company-address", "That does not look like an address");
    if (at === "krume.example") throw new Refusal(409, "own-company", "That is the company you are in");
    if (at.startsWith("shop")) throw new Refusal(422, "no-company-there", "There is no platform like this one there");
    if (at.startsWith("typo")) throw new Refusal(422, "company-away", "I do not reach it");
    if (!c.companies.some((x) => x.domain === at)) c.companies.push(company(at.includes("roesterei") ? "Rösterei Nord" : at, at));
    return companies(c);
  },
  "DELETE me/companies/*": ({ c, id }) => ((c.companies = c.companies.filter((x) => x.domain !== id)), companies(c)),
  "GET me/assistant": ({ c }) => c.own,
  "GET me/assistant/talks": ({ c }) => c.chats.map(({ entries: _, ...t }) => t).sort((a, b) => b.at.localeCompare(a.at)),
  "POST me/assistant/talks": ({ c, body, origin }) => {
    const text = String(body.text) + along(body), t: Cell["chats"][number] = { id: `talk-${Date.now().toString(36).padStart(16, "0")}`, title: (String(body.text) || String((body.files as string[])?.[0])).slice(0, 60), at: now(), state: "running", entries: [] };
    c.chats.unshift(t);
    answerOwn(t, text, (e) => streams.get(t.id)?.forEach((r) => sse(r, e)), origin);
    return t;
  },
  "GET me/assistant/talks/*": (x) => own(x),
  "POST me/assistant/talks/*/messages": (x) => {
    const t = own(x), text = String(x.body.text) + along(x.body), { origin } = x;
    if (text === "Schick sie ab") t.asks = { id: "q1", text: "E-Mail an brandt@example.com senden?\n\nLiebe Familie Brandt,\n80 Törtchen bis 11 Uhr passen gut.\nViele Grüße" };
    if (t.state === "running") (t.queued ??= []).push(text);
    else answerOwn(t, text, (e) => streams.get(t.id)?.forEach((r) => sse(r, e)), origin);
    return t;
  },
  "POST me/assistant/talks/*/answer": (x) => {
    const t = own(x), { origin } = x;
    if (t.asks?.id !== x.body.id) throw new Refusal(409, "already-answered", "This question is not open any more");
    delete t.asks;
    if (x.body.yes) answerOwn(t, "Ja, mach das.", (e) => streams.get(t.id)?.forEach((r) => sse(r, e)), origin);
    return t;
  },
  "POST me/assistant/talks/*/stop": (x) => Object.assign(own(x), { state: "stopped", queued: [], at: now() }),
  "POST me/assistant/files": ({ q }) => {
    const name = q.get("name") ?? "file";
    return { name, size: 1000, at: now() };
  },
  "GET me/assistant/files/*": () => ({}),
  "GET me/assistant/files": ({ c }) => c.files,
  "DELETE me/assistant/files/*": ({ c, id }) => void (c.files = c.files.filter((f) => f.name !== id)),
  "PATCH me/assistant": ({ c, body }) => Object.assign(c.own, body, { state: (body.paused ?? c.own.paused) ? "paused" : "running" }),
  "GET me/assistant/work": ({ c }) => ({ items: works(c) }),
  "POST me/assistant/work/*/answer": ({ c, id, body }) => {
    const x = c.work.find((y) => y.id === id);
    if (!x) throw gone();
    if (body.yes === false) c.work = c.work.filter((y) => y !== x);
    else {
      Object.assign(x, { state: "running", at: now(), now: { name: body.text ? "callAppTool" : "mailPerson", args: "{}" } });
      setTimeout(() => Object.assign(x, body.text ? { state: "waits", text: String(x.text).split("\n\n").slice(0, 2).join("\n\n"), now: undefined } : { state: "done", at: now(), text: undefined, now: undefined }), 5000);
    }
    return x;
  },
  "DELETE me/assistant/work/*": ({ c, id }) => void (c.work = c.work.filter((y) => y.id !== id)),
  "GET me/assistant/figures": ({ c }) => c.figures,
  "PATCH me/assistant/figures": ({ c, body: { feasts, ...body } }) => Object.assign(c.figures, body, body.set !== undefined && { own: "" }, feasts && { feasts: c.figures.feasts.map((f) => ({ ...f, wanted: (feasts as Record<string, boolean>)[f.name] ?? f.wanted })) }),
  "POST me/assistant/figures": ({ c, q, body, de }) => figure(c, q, body.raw as Buffer, de),
  "DELETE me/assistant/figures/*": ({ c, id }) => void ((c.figures.figures = c.figures.figures.filter((f) => f.id !== id)), c.figures.own === id && (c.figures.own = "")),
  "POST me/assistant/figures/*/retry": ({ c, id }) => lives(c, Object.assign(fig(c, id), { state: "making" as const, why: undefined })),
  "POST me/assistant/figures/*/scenes": ({ c, id, body }) => {
    const f = fig(c, id), s: Scene1 = { name: `s-${Date.now()}`, wish: String(body.wish), state: "making", now: true };
    f.scenes.push(s);
    setTimeout(() => (s.state = "ready"), 5000);
    return f;
  },
  "DELETE me/assistant/figures/*/scenes/*": ({ c, id, at }) => Object.assign(fig(c, id), { scenes: fig(c, id).scenes.filter((s) => s.name !== at) }),
  "GET me/assistant/notes": ({ c }) => c.remembers,
  "POST me/assistant/notes": ({ c, body }) => (c.remembers = [{ id: `n${Date.now()}`, about: "person", text: String(body.text) }, ...c.remembers]),
  "PATCH me/assistant/notes/*": ({ c, id, body }) => (c.remembers = c.remembers.map((n) => (n.id === id ? { ...n, id: `n${Date.now()}`, text: String(body.text) } : n))),
  "DELETE me/assistant/notes/*": ({ c, id }) => (c.remembers = c.remembers.filter((n) => n.id !== id)),
  "GET me/assistant/skills": ({ c }) => c.skills,
  "DELETE me/assistant/skills/*": ({ c, id }) => void (c.skills = c.skills.filter((x) => x.name !== id)),
  "GET me/assistant/routines": ({ c }) => c.routines,
  "PATCH me/assistant/routines/*": ({ c, id, body }) => Object.assign(c.routines.find((r) => r.id === id)!, body),
  "DELETE me/assistant/routines/*": ({ c, id }) => void (c.routines = c.routines.filter((r) => r.id !== id)),
  "POST me/assistant/routines/*/run": () => undefined,
  "GET me/assistant/screen": ({ c, q }) => ({ on: true, hands: !c.hands ? "assistant" : c.hands === q.get("view") ? "you" : "elsewhere" }),
  "PUT me/assistant/screen/*": ({ c, id, body, origin }) => {
    c.hands = body.yours ? id : "";
    // Given back, it goes on where its last answer led to the screen.
    const t = body.yours ? undefined : c.chats.find((x) => JSON.stringify(x.entries?.at(-1) ?? "").includes("/screen)"));
    if (t && t.state !== "running") answerOwn(t, "Ich bin fertig, mach weiter.", (e) => streams.get(t.id)?.forEach((r) => sse(r, e)), origin);
    return { on: true, hands: body.yours ? "you" : "assistant", ...(t && { talk: t.id }) };
  },
  "GET me/tools": ({ c }) => c.tools,
  // Linear wants a key, any other its own sign-in, which the mock leaves out.
  "POST me/tools": ({ c, body }) => {
    const name = String(body.name ?? new URL(String(body.address)).hostname), had = c.tools.tools.find((t) => t.name === name), o = c.tools.offers.find((x) => x.name === name);
    if (name === "linear" && !body.key) throw new Refusal(422, "tool-wants-key", "It wants a key");
    if (had) had.state = "connected";
    else c.tools.tools.push({ name, title: o?.title ?? name, site: name, since: now(), state: "connected" });
    c.tools.offers = c.tools.offers.filter((x) => x !== o);
    return { tools: c.tools.tools };
  },
  "DELETE me/tools/*": ({ c, id }) => void (c.tools.tools = c.tools.tools.filter((t) => t.name !== id)),
  "GET me/assistants": ({ c }) => c.assistants,
  "DELETE me/assistants/*": ({ c, id }) => void (c.assistants = c.assistants.filter((a) => a.id !== id)),
};

async function read(r: IncomingMessage): Promise<Record<string, unknown>> {
  const all: Buffer[] = [];
  for await (const b of r) all.push(b as Buffer);
  try {
    return JSON.parse(Buffer.concat(all).toString()) as Record<string, unknown>;
  } catch {
    return { raw: Buffer.concat(all) };
  }
}

// The assistant's screen: enough of the RFB protocol for a viewer to show one
// still picture, a page with a sign-in, and to say what is typed on it.
const lines = new Map<string, { out: ServerResponse; step: number; typed: string; size: [number, number] }>();
function playScreen(r: IncomingMessage, res: ServerResponse, id: string) {
  if (r.method === "GET") {
    lines.set(id, { out: res, step: 0, typed: "", size: [1440, 900] });
    res.writeHead(200, { "Content-Type": "application/octet-stream" });
    r.on("close", () => lines.delete(id));
    return void res.write("RFB 003.008\n");
  }
  const all: Buffer[] = [];
  r.on("data", (b: Buffer) => all.push(b)).on("end", () => {
    const line = lines.get(id), said = Buffer.concat(all);
    res.statusCode = line ? 204 : 410;
    res.end();
    if (!line) return;
    let [W, H] = line.size;
    if (line.step < 3) {
      const name = Buffer.from("Mika"), init = Buffer.alloc(24);
      init.writeUInt16BE(W, 0), init.writeUInt16BE(H, 2);
      init.set([32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0], 4);
      init.writeUInt32BE(name.length, 20);
      line.out.write([Buffer.from([1, 1]), Buffer.from([0, 0, 0, 0]), Buffer.concat([init, name])][line.step++]!);
      return;
    }
    for (let i = 0; i < said.length; ) {
      const t = said[i]!, long = t === 0 ? 20 : t === 2 ? 4 + 4 * said.readUInt16BE(i + 2) : t === 3 ? 10 : t === 4 ? 8 : t === 5 ? 6 : t === 150 ? 10 : t === 255 ? 12 : t === 251 ? 8 + 16 * said[i + 6]! : said.length;
      if (t === 4 && said[i + 1]) line.typed += "•";
      if (t === 251) [W, H] = line.size = [said.readUInt16BE(i + 2), said.readUInt16BE(i + 4)];
      // It says how large it is and that it can be another size.
      if (t === 251 || (t === 3 && !said[i + 1])) {
        const b = Buffer.alloc(36);
        b.writeUInt16BE(1, 2);
        [t === 251 ? 1 : 0, 0, W, H].forEach((v, k) => b.writeUInt16BE(v, 4 + 2 * k));
        b.writeInt32BE(-308, 12);
        b[16] = 1;
        [W, H].forEach((v, k) => b.writeUInt16BE(v, 28 + 2 * k));
        line.out.write(b);
      }
      if ((t === 3 && !said[i + 1]) || (t === 4 && said[i + 1]) || t === 251) {
        const L = Math.round(W / 2 - 180); // where the sign-in begins
        const box = (x: number, y: number, w: number, h: number, [red, green, blue]: number[]) => {
          const b = Buffer.alloc(20);
          [x, y, w, h].forEach((v, k) => b.writeUInt16BE(v, 2 * k));
          b.writeInt32BE(2, 8); // RRE: one colour, no rectangles in it
          b.set([red!, green!, blue!, 0], 16);
          return b;
        };
        const boxes = [box(0, 0, W, H, [236, 238, 242]), box(0, 0, W, 72, [255, 255, 255]), box(24, 18, W - 48, 36, [236, 238, 242]), box(L - 40, 240, 440, 420, [255, 255, 255]), box(L, 290, 200, 26, [40, 44, 52]), box(L, 370, 360, 52, [236, 238, 242]), box(L, 446, 360, 52, [236, 238, 242]), box(L, 560, 360, 52, [32, 90, 200]), box(L + 20, 392, 160, 8, [90, 96, 110]), ...[...line.typed].slice(0, 20).map((_, k) => box(L + 20 + 16 * k, 467, 10, 10, [40, 44, 52]))];
        const head = Buffer.from([0, 0, 0, 0]);
        head.writeUInt16BE(boxes.length, 2);
        line.out.write(Buffer.concat([head, ...boxes]));
      }
      i += long;
    }
  });
}

export function mock(): Plugin {
  return {
    name: "mock",
    transformIndexHtml(_, ctx) {
      const asked = new URL(ctx.originalUrl ?? "/", "http://mock").searchParams.get("scene") as Scene | null;
      const anew = `document.cookie = "day=${randomUUID()}; path=/";`;
      const set = asked && scenes.includes(asked) ? `document.cookie = "scene=${asked}; path=/"; ${anew} sessionStorage.removeItem("mock.in");` : `if (!document.cookie.includes("day=")) ${anew}`;
      return [{ tag: "script", children: `${set} if (!sessionStorage.getItem("mock.in")) { sessionStorage.setItem("mock.in", "1"); sessionStorage.setItem("start.tokens", JSON.stringify(document.cookie.includes("scene=guest") ? ${tokens("Carla Neumann")} : ${tokens("Lena Krämer")})); }`, injectTo: "head-prepend" }];
    },
    configureServer(server) {
      server.middlewares.use(async (r, res, next) => {
        const url = new URL(r.url ?? "/", `http://${r.headers.host ?? "localhost"}`), p = url.pathname;
        if (p.startsWith("/mock-app/")) {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          return void res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>${p.slice(10).replace(/\W/g, "")}</title><body style="font:16px system-ui;display:grid;place-content:center;min-height:90vh;text-align:center"><p>Hier öffnet sich <b>${p.slice(10).replace(/\W/g, "")}</b>.</p><p><a href="/">Zurück</a></p>`);
        }
        if (p === "/v0/login") {
          const o = url.origin, l: S["Login"] = { issuer: o, authorizationEndpoint: `${o}/mock-login`, tokenEndpoint: `${o}/mock-token`, endSessionEndpoint: `${o}/mock-login`, clientId: "start", redirectUri: `${o}/`, scope: "openid" };
          res.setHeader("Content-Type", "application/json");
          return void res.end(JSON.stringify(l));
        }
        if (p === "/mock-login") {
          const back = new URL(url.searchParams.get("redirect_uri") ?? "/", url.origin);
          if (back.origin === url.origin && url.searchParams.has("state")) back.search = new URLSearchParams({ code: "mock", state: url.searchParams.get("state")! }).toString();
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          return void res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Anmeldung</title><body style="font:16px system-ui;display:grid;place-content:center;min-height:90vh;text-align:center"><p>Hier meldest du dich an.</p><p><a href="${back.origin === url.origin ? (back.pathname + back.search).replace(/&/g, "&amp;").replace(/"/g, "&quot;") : "/"}">Anmelden</a></p>`);
        }
        if (p === "/mock-token") {
          const known = day.get(whose(r));
          if (known) known.old = false;
          res.setHeader("Content-Type", "application/json");
          return void res.end(JSON.stringify({ access_token: "mock", id_token: idToken(sceneOf(r) === "guest" ? "Carla Neumann" : "Lena Krämer", Math.floor(Date.now() / 1000)), expires_in: 86_400 }));
        }
        const c = day.get(whose(r)) ?? cell(sceneOf(r), Date.now(), url.origin);
        day.set(whose(r), c);
        if (day.size > 200) day.delete(day.keys().next().value!);
        // Anna opens the cash book to them, as she would in the console.
        if (p === "/mock-open") {
          c.apps = [...c.apps, ...c.closed.map((a) => ({ ...a, closed: undefined, url: `${url.origin}/mock-app/${a.name}` }))];
          c.requests = c.requests.map((x) => (c.closed.some((a) => a.name === x.app?.name) ? { ...x, state: "ready" as const, next: [], deciders: undefined, changedAt: now() } : x));
          c.closed = [];
          tell("apps");
          tell("requests");
          return void res.end("Open.");
        }
        if (p === "/mock-ai") {
          c.caller.agentReady = true;
          c.tasks.filter((t) => t.phase === "Pending" && !t.waits).forEach((t) => (go(c, t, t.input), moved(t)));
          return void res.end("Connected.");
        }
        // Anna closes their account, or locks it with ?as=locked; a guest's day comes.
        if (p === "/mock-close") {
          c.over = url.searchParams.get("as") === "locked" ? "account-locked" : c.scene === "guest" ? "guest-closed" : "account-closed";
          tell("apps");
          return void res.end("Closed.");
        }
        // They signed in days ago, and what does lasting harm asks whether it is still them.
        if (p === "/mock-old") {
          c.old = true;
          return void res.end("Old.");
        }
        // Anna raises the budget for AI, and the AI answers again.
        if (p === "/mock-on") {
          goOn(c);
          return void res.end("On.");
        }
        if (/^\/v0\/me\/assistant\/files\/.*\.png$/.test(p)) {
          res.setHeader("Content-Type", "application/octet-stream");
          return void res.end(readFileSync(new URL("chart.png", import.meta.url)));
        }
        const film = /^\/v0\/me\/assistant\/figures\/([^/]+)\/files\/([\w-]+)$/.exec(p);
        if (film) {
          const [, id = "", name = ""] = film, played = (f: string) => readFileSync(new URL(`figure/${f}`, import.meta.url));
          res.setHeader("Content-Type", "application/octet-stream");
          return void res.end(name === "source" || name === "figure" ? brought.get(id) : name === "base" ? played("base.png") : played(`${/^(idle|work|happy|ask|sleep)$/.test(name) ? name : "bauble"}.webm`));
        }
        if (p.startsWith("/mock-file/")) {
          c.joins = 1;
          res.setHeader("Content-Disposition", `attachment; filename="${p.slice(11)}"`);
          return void res.end("A made-up file of the mock.");
        }
        if (!p.startsWith("/v0/")) {
          // The assistant's page has a host of its own, as in a cell: http://assistant.localhost:5220
          if (url.hostname.startsWith("assistant.") && r.method === "GET" && /\btext\/html\b/.test(r.headers.accept ?? "")) r.url = `/assistant.html${url.search}`;
          return next();
        }
        if (c.over) {
          res.statusCode = 401;
          res.setHeader("Content-Type", "application/json");
          const people = c.scene === "guest" ? [c.caller.outside!.invitedBy!] : c.place.admins;
          return void res.end(JSON.stringify({ error: "Your account here is closed", code: c.over, next: [{ text: `Ask ${people.join(" or ")}.`, people }] } satisfies S["Error"]));
        }
        if (c.old && r.method !== "GET" && /^\/v0\/(me\/(data|devices\/codes|mail-address|sign-in\/)|tasks\/[^/]+\/proposal\/approve)/.test(p)) {
          const de = /^de/.test(r.headers["accept-language"] ?? "");
          res.writeHead(401, { "Content-Type": "application/json", "Content-Language": de ? "de" : "en", "WWW-Authenticate": 'Bearer error="insufficient_user_authentication", max_age="43200"' });
          return void res.end(JSON.stringify((de
            ? { error: "Bitte bestätige kurz, dass du es bist", code: "sign-in-again", detail: "Deine Anmeldung ist über zwölf Stunden her. Bevor jemand Rechte bekommt, ein Passwort herausgeht oder sich etwas öffnet, frage ich noch einmal nach, falls gerade jemand anderes an deinem Gerät sitzt.", next: [{ text: "Melde dich einmal neu an, dann geht es weiter." }] }
            : { error: "Please confirm that it is you", code: "sign-in-again", detail: "You signed in over twelve hours ago. Before somebody gets rights, a password goes out or something opens up, I ask once more, in case somebody else sits at your device.", next: [{ text: "Sign in once more, then it goes on." }] }) satisfies S["Error"]));
        }
        const parts = p.slice(4).split("/").map(decodeURIComponent);
        if (p === "/v0/events" || p.endsWith("/stream")) {
          res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
          res.write(": connected\n\n");
          const of = parts[parts[0] === "me" ? 3 : 1]!, set = p === "/v0/events" ? events : (streams.get(of) ?? streams.set(of, new Set()).get(of)!);
          set.add(res);
          return void r.on("close", () => set.delete(res));
        }
        if (/^\/v0\/me\/assistant\/screen\/[^/]+\/(picture|input)$/.test(p)) return playScreen(r, res, parts[3]! + url.searchParams.get("n"));
        // What is kept about them: here an archive with nothing in it.
        if (p === "/v0/me/data" && r.method === "POST") {
          res.writeHead(200, { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${c.caller.username}-data.zip"` });
          return void res.end(Buffer.from([0x50, 0x4b, 5, 6, ...Array<number>(18).fill(0)]));
        }
        // Where in the address the thing itself stands.
        const which = parts[0] !== "me" ? 1 : parts[1] === "sign-in" || (parts[1] === "assistant" && ["talks", "files", "screen", "notes", "skills", "routines", "work", "figures"].includes(parts[2]!)) ? 3 : 2;
        const keys = [parts.join("/"), parts.map((x, i) => (i === which || ((parts[2] === "ratings" || parts[2] === "tools") && i === 3) || (parts[4] === "scenes" && i === 5) ? "*" : x)).join("/")];
        const f = keys.map((k) => routes[`${r.method} ${k}`]).find(Boolean);
        try {
          if (!f) throw new Refusal(501, "not-in-mock", `The mock does not play ${r.method} ${p}`);
          const out = await f({ c, id: parts[which] ?? "", at: parts[parts[4] === "scenes" ? 5 : 3] ?? "", q: url.searchParams, body: await read(r), de: /^de/.test(r.headers["accept-language"] ?? ""), origin: url.origin });
          res.statusCode = out === undefined ? 204 : 200;
          if (out === undefined) return void res.end();
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(out));
        } catch (e) {
          if (!(e instanceof Refusal)) console.error(e);
          res.statusCode = e instanceof Refusal ? e.status : 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(e instanceof Refusal ? e.body : { error: String(e), code: "internal" }));
        }
      });
    },
  };
}
