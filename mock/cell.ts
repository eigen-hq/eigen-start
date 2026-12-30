// A made-up bakery and one person who works there, in the situations people
// meet this page in. Everything the API answers comes from here, in the
// shapes of the platform's API.
import type { components } from "../src/lib/api/schema";
import type { Work } from "../src/mate/work.svelte.ts";

/** As internal/feasts of the platform has them, as they come in a year. */
const FEASTS = ["new-year", "christmas-orthodox", "lunar-new-year", "carnival", "holi", "nowruz", "easter", "easter-orthodox", "songkran", "midsummer", "eid-al-fitr", "eid-al-adha", "rosh-hashanah", "mid-autumn", "diwali", "halloween", "day-of-the-dead", "thanksgiving", "hanukkah", "christmas"];

export type S = components["schemas"];
type Cap = S["AppJob"]["capability"];

export const scenes = ["normal", "first", "many", "two", "broken", "update", "empty", "nodev", "noai", "connect", "guest", "mate", "asleep"] as const;
export type Scene = (typeof scenes)[number];

export const ME = "lena.kraemer";
export const HOUR = 3_600_000, DAY = 24 * HOUR;
const iso = (t: number) => new Date(t).toISOString();

export type Talk = S["Task"] & { items: S["TranscriptEntry"][] };
export type Cell = {
  scene: Scene;
  /** Their account was closed, with the code the platform answers from then on (/mock-close). */
  over?: string;
  /** They signed in a while ago: what does lasting harm wants it once more. */
  old?: boolean;
  caller: S["Caller"];
  place: S["MyWorkplace"];
  apps: S["MyApp"][];
  closed: S["MyApp"][];
  requests: S["MyRequest"][];
  tasks: Talk[];
  promises: S["Promise"][];
  devices: S["Devices"];
  /** What was taken off the list, to bring back when one joins. */
  joins: number;
  prefs: S["MyPreferences"];
  notices: S["MyNotices"];
  notes: S["Note"][];
  signIn: S["MySignIn"];
  /** Where they are signed in. */
  places: S["MySession"][];
  mail: S["MyMailAddress"];
  assistants: S["Assistant"][];
  /** Their own assistant in the cell, and what they said to it. */
  own: S["MyAssistant"];
  /** What it looks like, and which AI makes figures: none, or the played one. */
  figures: S["MyFigures"];
  /** The window that has their assistant's screen in hand. */
  hands?: string;
  chats: (S["MyTalk"] & { entries: S["TranscriptEntry"][] })[];
  /** What it made and got, what it remembers and learned, what it does by itself. */
  files: S["AssistantFile"][];
  remembers: S["AssistantNote"][];
  skills: S["AssistantSkill"][];
  routines: S["Routine"][];
  work: Work[];
  /** The other companies they switch to. */
  companies: S["MyCompany"][];
  entries: S["ContextEntry"][];
  /** What their apps have right now, by app. */
  inside: Record<string, S["Search"]["apps"][number]["found"]>;
  /** What waits for them, in their apps and on the platform. */
  waits: S["InboxItem"][];
  /** Until when they put something off, by its id. */
  later: Record<string, string>;
  unreached: S["Inbox"]["unreached"];
};

/** What the platform's catalog says in German; another word is the company's own, the same in every language. */
export const GERMAN: Record<string, string> = { Files: "Dateien", Passwords: "Passwörter", Tasks: "Aufgaben", "Letters and receipts": "Briefe und Belege", "Visitor analytics": "Besucherzahlen", Notes: "Notizen" };

export const company = (name: string, domain: string): S["MyCompany"] => ({ name, domain, start: `https://start.${domain}/`, console: `https://console.${domain}/` });

const app = (host: string) => (name: string, title: string, usedFor: string, cap: Cap, more: Partial<S["MyApp"]> = {}): S["MyApp"] => ({
  name, title, usedFor, url: `${host}/mock-app/${name}`, capabilities: [{ capability: cap, title: usedFor }], ...more,
});

function apps(host: string) {
  const a = app(host);
  return {
    first: [
      a("office", "Eigen Office", "Office", "office-editing", { logo: "office" }),
      a("nextcloud", "Nextcloud", "Files", "file-storage", { logo: "nextcloud" }),
      a("element", "Element", "Chat", "chat", { usedFor: "Chat" }),
      a("bookstack", "BookStack", "Wiki", "wiki", { logo: "bookstack" }),
      a("vaultwarden", "Vaultwarden", "Passwords", "passwords"),
    ],
    more: [
      a("vikunja", "Vikunja", "Tasks", "projects", { logo: "vikunja" }),
      a("schichtplan", "Schichtplan", "", "staff", { usedFor: undefined }),
      a("paperless", "Paperless-ngx", "Letters and receipts", "document-archive"),
      a("jitsi", "Jitsi Meet", "Videoanrufe", "video-calls"),
      a("immich", "Immich", "Fotos", "photos"),
    ],
    many: [
      a("cal", "Cal.com", "Termine", "booking"), a("odoo", "Odoo", "Kunden", "crm"), a("erpnext", "ERPNext", "Rechnungen", "invoices"), a("woocommerce", "WooCommerce", "Webshop", "shop"),
      a("listmonk", "listmonk", "Newsletter", "newsletter"), a("plausible", "Plausible", "Visitor analytics", "analytics"), a("mealie", "Omas Kochbuch", "Rezepte", "wiki", { named: true }), a("zeiten", "Arbeitszeiten", "", "time-tracking", { usedFor: undefined }),
      a("moodle", "Moodle", "Lernen", "training"), a("excalidraw", "Excalidraw", "Skizzen", "whiteboard"), a("wordpress", "WordPress", "Webseite", "website"), a("memos", "Memos", "Notes", "notes"),
      a("flyer", "Mein Flyerbau", "", "design", { usedFor: undefined, personal: true }),
    ],
    closed: [a("actual", "Actual", "Kassenbuch", "accounting", { url: undefined, closed: true })],
  };
}

const NAMES: Record<string, string> = { "anna.weber": "Anna Weber", "jonas.lindner": "Jonas Lindner", "murat.yildiz": "Murat Yildiz", "greta.hoff": "Greta Hoff", [ME]: "Lena Krämer" };
const entry = (now: number, host: string) => (id: string, app: string, title: string, body: string, owner: string, days: number, more: Partial<S["ContextEntry"]> = {}): S["ContextEntry"] => ({
  id, app, title, body, owner, ownerName: NAMES[owner], mine: owner === ME, readers: ["everyone"], ref: `${host}/mock-app/${app}?open=${id}`, createdAt: iso(now - days * DAY), updatedAt: iso(now - days * DAY), ...more,
});

function entries(now: number, host: string): S["ContextEntry"][] {
  const e = entry(now, host);
  return [
    e("vertrag", "nextcloud", "Rahmenvertrag Mühle Hartmann.pdf", "Weizenmehl 550 zu 0,48 € je Kilo, gültig bis Jahresende. Lieferung dienstags und freitags vor 5 Uhr.", "anna.weber", 340, { kind: "document" }),
    e("chat-h", "element", "Hartmann will ab Januar 0,51 €", "Hab mit der Mühle Hartmann telefoniert: ab Januar 0,51 € je Kilo, wenn wir beim Weizenmehl bleiben.", "murat.yildiz", 3),
    e("aufg-h", "vikunja", "Neuen Preis mit Mühle Hartmann aushandeln", "Vor Vertragsende klären, auch die Lieferzeit am Freitag.", "anna.weber", 2, { kind: "ticket" }),
    e("re-h", "paperless", "Rechnung Mühle Hartmann, Dezember", "2.675 kg Weizenmehl 550, vier Lieferungen, 1.284,00 €.", "anna.weber", 5, { kind: "document" }),
    e("roggen", "bookstack", "Roggenmischbrot, 40 Stück", "14 kg Roggenmehl 1150, 6 kg Weizenmehl 550, 9 kg Sauerteig, 11 l Wasser, 400 g Salz.", "murat.yildiz", 60),
    e("dinkel", "bookstack", "Dinkelvollkornbrot, 30 Stück", "12 kg Dinkelvollkornmehl, 6 kg Vorteig, Quellstück über Nacht. Das Brot braucht 70 Minuten.", "murat.yildiz", 41),
    e("ofen", "bookstack", "Ofen 2 heizt nicht: was tun", "Erst die Sicherung im Flur, dann die Tür zweimal schließen. Hilft das nicht, Keller Backtechnik anrufen.", "jonas.lindner", 120),
    e("allergene", "office", "Allergene Winter", "Alle Brote und Sorten mit Gluten, Nuss, Ei und Milch, zum Aushängen.", "greta.hoff", 1, { kind: "document" }),
    e("preise", "office", "Preisliste ab Januar", "Brote plus 10 Cent, Brötchen bleiben.", "anna.weber", 4, { kind: "document" }),
    e("schicht", "schichtplan", "Woche vom 28. Dezember", "Lena: Montag, Dienstag und Donnerstag, 6 bis 14 Uhr.", "anna.weber", 1),
    e("urlaub", "bookstack", "Urlaub beantragen", "Trag die Tage im Schichtplan ein. Anna sagt innerhalb von zwei Tagen Bescheid.", "anna.weber", 200),
    e("firma", "", "Was Bäckerei Krume macht", "Wir backen in der dritten Generation: Brot, Brötchen und Torten für zwei Läden und 40 Cafés.", "anna.weber", 30, { app: undefined, ref: undefined }),
    e("milchhof", "", "Milchhof Arens", "Milch, Butter und Sahne. Ansprechpartner ist Herr Arens, erreichbar bis 11 Uhr.\n\n- Bestellung bis Mittwoch, 12 Uhr\n- Lieferung am Donnerstag ab 5 Uhr\n- Leergut nimmt er mit", ME, 9, { app: undefined, ref: undefined }),
  ];
}

/** What the apps of the bakery find when somebody searches in them. */
function inside(host: string): Cell["inside"] {
  const at = (app: string, title: string, text: string) => ({ title, text, url: `${host}/mock-app/${app}/${encodeURIComponent(title.toLowerCase().replace(/\W+/g, "-"))}` });
  return {
    vikunja: [
      at("vikunja", "80 Törtchen für Familie Brandt", "Bis heute Abend zusagen, bei Lena"),
      at("vikunja", "Neuen Preis mit Mühle Hartmann aushandeln", "Bei Anna, offen"),
      at("vikunja", "Mehl bei Mühle Hartmann nachbestellen", "Jeden zweiten Dienstag, bei Murat"),
    ],
    nextcloud: [at("nextcloud", "Hochzeit Brandt, Angebot.docx", "In „Aufträge 2027“, gestern geändert"), at("nextcloud", "Brandt, Skizze der Torte.jpg", "In „Aufträge 2027“")],
    element: [at("element", "Backstube", "Murat: Für Brandt halte ich Ofen 1 am 9. frei")],
    schichtplan: [at("schichtplan", "Greta Hoff", "Filiale am Markt, heute bis 14 Uhr")],
  };
}

/** Next Sunday at 18:00 in Berlin's winter. */
function sunday(now: number): number {
  const d = new Date(now);
  d.setDate(d.getDate() + (7 - d.getDay()));
  return d.setUTCHours(17, 0, 0, 0);
}
const words = (text: string): S["TranscriptPart"][] => [{ mediaType: "text/plain", text }];
/** A conversation as the platform keeps it: what the person said, what the agent did, what came of it. */
export function talk(now: number, name: string, input: string, ago: number, answer: S["TaskAnswer"], calls: [string, object][] = [], more: Partial<S["Task"]> = {}): Talk {
  const at = iso(now - ago), items: S["TranscriptEntry"][] = [];
  const put = (item: S["TranscriptItem"]) => items.push({ seq: items.length, at, item });
  put({ type: "message", role: "user", parts: words(`Task ${name}: someone who works here asks about the cell:\n\n${input}`) });
  calls.forEach(([n, args], i) => {
    put({ type: "function_call", callId: `${name}-${i}`, name: n, arguments: JSON.stringify(args) });
    put({ type: "function_call_output", callId: `${name}-${i}`, output: `[step ${i + 1}] ok` });
  });
  put({ type: "function_call", callId: `${name}-end`, name: "answer", arguments: JSON.stringify({ summary: answer!.summary }) });
  put({ type: "function_call_output", callId: `${name}-end`, output: "Recorded." });
  return { ...blank(name, input, now - ago), phase: "Succeeded", startedAt: at, finishedAt: at, result: answer!.summary, answer, items, ...more };
}
export function blank(name: string, input: string, at: number): Talk {
  return {
    name, kind: "ask", app: null, input, requester: { kind: "Human", name: ME }, phase: "Pending", assignee: null, todos: [], rights: [], createdAt: iso(at), startedAt: null, finishedAt: null, result: "", answer: null,
    reply: null, queued: [], proposal: null, stopped: null, stepCount: 0, lastStep: null, steps: [], attempt: 1, items: [], ratings: [],
  } as unknown as Talk;
}

const device = (now: number, id: string, name: string, more: Partial<S["Device"]> = {}): S["Device"] => ({
  id, person: ME, name, vendor: "Lenovo", model: "ThinkPad X13", os: "Ubuntu", version: "24.04", state: "good", apps: [], failed: [], issues: [], joined: iso(now - 120 * DAY), seen: iso(now - 60_000), encrypted: true, updated: iso(now - DAY), ...more,
});
export const joined = (now: number) => device(now, "d-new", "Lenas Laptop", { state: "waiting", joined: iso(now) });

const request = (now: number, id: string, title: string, state: S["MyRequest"]["state"], more: Partial<S["MyRequest"]> = {}): S["MyRequest"] => ({
  id, kind: "app", title, state, says: "", next: state === "sent" || state === "looking" || state === "question" ? ["answer", "withdraw"] : [], ...((state === "sent" || state === "looking") && { deciders: ["Anna Weber", "Jonas Lindner"] }), for: "me", messages: [], others: 0, createdAt: iso(now - DAY), changedAt: iso(now - 5 * HOUR), ...more,
});
export { request as newRequest };

/** Something that waits in an app, as its own tool lists it; each answer is a call of that app. */
const waiting = (now: number, host: string) => (id: string, app: string, appTitle: string, title: string, why: string, answers: string[], more: Partial<S["InboxItem"]> = {}): S["InboxItem"] => ({
  id: `app:${app}:${id}`, kind: "app", app, appTitle, uid: id, title, why, by: { kind: "app", name: appTitle }, at: iso(now - 3 * HOUR), priority: 5, url: `${host}/mock-app/${app}?open=${id}`,
  actions: answers.map((label, i) => ({ answer: "do", label, operation: "callAppTool", params: { name: app, tool: i ? "decline" : "accept" }, body: { arguments: { id } } })), ...more,
});
/** The evening of a day some days from now, the same day here and in the test's browser. */
const dayEnd = (now: number, days: number) => { const d = new Date(now); d.setHours(20, 0, 0, 0); return iso(d.getTime() + days * DAY); };

function waits(now: number, host: string, scene: Scene): S["InboxItem"][] {
  const a = waiting(now, host);
  if (scene === "guest") return [a("abschluss", "vikunja", "Vikunja", "Sind die Unterlagen für den Jahresabschluss vollständig?", "Anna hat am Montag alles hochgeladen und fragt, ob noch etwas fehlt.", ["Ja, vollständig"], { due: dayEnd(now, 5) })];
  const day = [
    a("brandt", "vikunja", "Vikunja", "Familie Brandt will heute wissen, ob 80 Törtchen klappen", "Die Hochzeit ist am 9. Januar. Murat hat den Platz im Ofen schon frei gehalten.", ["Zusagen", "Absagen"], { priority: scene === "many" ? 1 : 5, due: dayEnd(now, 0) }),
    a("tausch", "schichtplan", "Schichtplan", "Greta möchte am Donnerstag mit dir tauschen", "Du hättest dann am Freitag von 6 bis 14 Uhr Dienst und am Donnerstag frei.", ["Tauschen", "Lieber nicht"], { due: dayEnd(now, 1) }),
    a("hygiene", "bookstack", "BookStack", "Lies die neue Hygieneregel und bestätige sie", "", ["Gelesen"], { due: dayEnd(now, 9) }),
  ];
  if (scene === "normal") return day;
  if (scene === "noai" || scene === "connect") return day.slice(1, 2);
  if (scene !== "many") return [];
  return [
    day[0]!,
    { id: "change:update-odoo", kind: "change", title: "Odoo auf Version 19 bringen", means: "Dabei ist Odoo etwa zehn Minuten nicht da. Zurück geht es jederzeit.", why: "Es ist ein großer Schritt, deshalb fragt ihr vorher.", app: "odoo", by: { kind: "agent", name: "ops" }, at: iso(now - HOUR), open: { operation: "getChange", params: { name: "update-odoo" } }, actions: [{ answer: "yes", label: "Ja", operation: "approveChange", params: { name: "update-odoo" }, body: { revision: "1" } }] },
    { id: "request:r9", kind: "request", title: "Greta Hoff möchte Canva benutzen", why: "Für die Aushänge im Laden", by: { kind: "person", name: "greta.hoff" }, at: iso(now - 4 * HOUR), open: { operation: "getRequest", params: { id: "r9" } }, actions: [] },
    a("rechnung", "erpnext", "ERPNext", "Die Rechnung an das Café Anton ist seit zwei Wochen offen", "340 € für Brote im November. Eine freundliche Erinnerung liegt bereit.", ["Erinnerung schicken", "Noch warten"], { due: dayEnd(now, -3) }),
    ...day.slice(1),
    a("beleg", "paperless", "Paperless-ngx", "Wohin gehört dieser Beleg?", "Ein Kassenzettel über 23,40 € vom Baumarkt, ohne Hinweis, wofür er war.", [], { priority: scene === "many" ? 1 : 7 }),
  ];
}

/** Without a question their assistant began it. */
const chat = (now: number, id: string, title: string, asked: string, ago: number, answer: string, next: string[]): Cell["chats"][number] => ({
  id, title, at: iso(now - ago), state: "done", next, ...(!asked && { unasked: true }),
  entries: [
    ...(!asked ? [] : [{ seq: 0, at: iso(now - ago - 40_000), item: { type: "message", role: "user", name: ME, parts: [{ mediaType: "text/plain", text: asked }] } }] as Cell["chats"][number]["entries"] & {}),
    { seq: 1, at: iso(now - ago), item: { type: "message", role: "assistant", parts: [{ mediaType: "text/plain", text: answer }] } },
  ],
});

/** What an assistant has gathered after a few weeks. */
const keeps = (now: number): Pick<Cell, "files" | "remembers" | "skills" | "routines" | "work"> => {
  const at = (days: number, hour: number) => {
    const d = new Date(now + days * DAY);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour).toISOString();
  };
  const ago = (min: number) => iso(now - min * 60_000);
  return {
    work: [
      { id: "w1", at: ago(12), state: "waits", title: "Erinnerung an das Café Anton", app: "gmail", yes: "Senden", asked: false, talk: "talk-0self00000000001", text: "Hallo Herr Anton,\n\ndie Rechnung 2025-118 über 340 € für die Brote im November ist noch offen. Können Sie sie diese Woche überweisen?\n\nFalls sie schon unterwegs ist, vergessen Sie diese Mail einfach.\n\nViele Grüße\nLena Krämer, Bäckerei Krume" },
      { id: "w2", at: ago(48), state: "waits", title: "Herr Weber will auf 16 Uhr verschieben", app: "google-calendar", yes: "Zusagen", asked: false, again: new Date(Date.now() + 2 * 86_400_000).toISOString(), text: "Dein Kalender ist um 16 Uhr frei. Murat ist auch noch da." },
      { id: "w3", at: ago(2), state: "running", title: "Mehlpreise für Januar vergleichen", asked: true, now: { name: "webSearch", args: "{}" } },
      { id: "w4", at: ago(75), state: "done", title: "Vier Belege vom Wochenende abgelegt", app: "paperless", asked: false },
      { id: "w5", at: ago(130), state: "done", title: "Lieferung für Donnerstag bestätigt", text: "Mühle Hartmann, 600 kg", app: "gmail", asked: false },
      { id: "w6", at: ago(190), state: "done", title: "Morgenbrief", asked: true, talk: "talk-0self00000000001" },
      { id: "w7", at: at(-1, 16), state: "done", title: "Umsatz bis April als Diagramm", asked: true, talk: "talk-umsatz0000000001" },
      { id: "w8", at: at(-1, 11), state: "done", title: "Doppelten Termin am Freitag aufgelöst", app: "google-calendar", asked: false },
      { id: "w9", at: at(-2, 15), state: "done", title: "Antwort an Familie Brandt entworfen", asked: true, talk: "talk-brandt0000000001" },
      { id: "w10", at: at(-3, 9), state: "done", title: "Lieferanten für Mehl verglichen", asked: true, talk: "talk-mehl000000000001" },
    ],
    files: [["Angebot Brandt.pdf", 84_000, 0.1], ["Umsatz bis April.png", 212_000, 1], ["Lieferanten Mehl.xlsx", 31_000, 3], ["Dienstplan Januar.csv", 4_200, 9], ["Allergene Aushang.docx", 56_000, 16]].map(([name, size, days]) => ({ name: String(name), size: Number(size), at: iso(now - Number(days) * DAY) })),
    remembers: [
      { id: "n1", about: "person", text: "Lena möchte kurze Antworten und duzt alle im Team." },
      { id: "n2", about: "person", text: "Dienstags ist Lena nicht im Laden." },
      { id: "n3", about: "work", text: "Mehl kommt von der Mühle Hartmann, Ansprechpartner ist Jens Hartmann." },
      { id: "n4", about: "work", text: "Bestellungen für den nächsten Tag nimmt der Verkauf bis 15 Uhr an." },
    ],
    skills: [{ name: "angebot", about: "Angebote für Torten und Törtchen schreiben", text: "1. Preise aus der Liste in den Dateien nehmen\n2. Lieferung bis 11 Uhr anbieten, 15 € Pauschale\n3. Als PDF in die Entwürfe legen, nie selbst verschicken", at: iso(now - 6 * DAY) }],
    routines: [
      { id: "r1", name: "Morgenbrief", task: "Fass zusammen, was heute ansteht: Termine, eilige Mails, offene Aufgaben.", schedule: "0 7 * * 1-5", paused: false, next: at(1, 7), last: at(0, 7) },
      { id: "r2", name: "Offene Rechnungen", task: "Sieh nach, welche Rechnungen seit mehr als 14 Tagen offen sind, und entwirf eine Erinnerung.", schedule: "0 9 * * 5", paused: false, next: at(3, 9), last: at(-4, 9) },
      { id: "r3", name: "Mehlpreise", task: "Vergleiche die Mehlpreise unserer drei Lieferanten.", schedule: "0 8 1 * *", paused: true, last: at(-28, 8) },
    ],
  };
};

export function cell(scene: Scene, now: number, host: string): Cell {
  const a = apps(host), guest = scene === "guest", first = scene === "first", ai = scene !== "noai" && scene !== "connect" && !guest;
  const day = scene === "normal" || scene === "two" || scene === "broken" || scene === "update" || scene === "nodev" || scene === "many";
  const shelf = guest ? [a.first[1]!, a.more[0]!] : first ? a.first : scene === "empty" ? [] : [...a.first, ...a.more, ...(scene === "many" ? a.many : [])];
  const c: Cell = {
    scene,
    caller: guest
      ? { username: "carla.neumann", role: "none", groups: ["cell-guests"], agentReady: false, outside: { company: "Bäckerei Krume", invitedBy: "Anna Weber", until: iso(now + 20 * DAY) } }
      : { username: ME, role: "none", groups: ["verkauf"], agentReady: ai },
    place: { company: "Bäckerei Krume", admins: ["Anna Weber", "Jonas Lindner"], voice: ai },
    apps: shelf,
    closed: guest || scene === "empty" ? [] : a.closed,
    requests: [],
    tasks: [],
    promises: [],
    devices: { enabled: true, devices: [], reports: [], acts: [], settings: { updates: true, screen: 10, keepOut: false, apps: [] }, removeCommand: "" },
    joins: 0,
    prefs: { length: "normal", words: "plain", quietFrom: 0, quietUntil: 0, emergency: "mail", morning: "on", timeZone: "Europe/Berlin", warned: scene === "many", mail: "" },
    // What waits reaches her phone on the busy day; the key is made up and nobody holds the other half.
    notices: { key: "BHwmF__TTx1SjLkUGgTvigJvaCrqri4aWygv0Dn0ukOz7kJL2JUlJMx6n3ZsGb-emoNOvgZlGqHFYe-MGAr1iAc", morning: "mail", hour: 7, browsers: scene === "many" ? [{ id: "3", name: "Pixel 9", since: iso(now - 41 * DAY), lastAt: iso(now - DAY) }] : [] },
    notes: [],
    signIn: { username: guest ? "carla.neumann" : ME, passwordSet: iso(now - (first ? 0 : 90 * DAY)), passwordLength: 12, phones: guest || first ? [] : [{ id: "p1", name: "Lenas Handy", added: iso(now - 88 * DAY) }], phoneRequired: false, changePassword: "", addPhone: "", forgotten: "mail" },
    places: [
      { id: "here", here: true, browser: "Firefox", system: "Linux", address: "203.0.113.24", started: iso(now - DAY / 8), lastSeen: iso(now), stays: false, console: false, start: true, apps: [] },
      ...(guest || first ? [] : [
        { id: "phone", here: false, browser: "Chrome", system: "Android", address: "198.51.100.7", started: iso(now - 9 * DAY), lastSeen: iso(now - DAY), stays: true, console: false, start: true, apps: [] },
        { id: "other", here: false, address: "192.0.2.80", started: iso(now - 6 * DAY), lastSeen: iso(now - 5 * DAY), stays: false, console: false, start: false, apps: ["chat"] },
      ]),
    ],
    mail: { address: guest ? "carla@steuer-neumann.example" : "lena@krume.example", mailbox: guest ? undefined : "lena.kraemer@krume.example", sendsMail: true, makesMailboxes: true },
    own: {
      state: scene === "mate" ? "running" : scene === "asleep" ? "signedOut" : "off", ...((scene === "mate" || scene === "asleep") && { name: "Mika", app: "assistant-lena", since: iso(now - 20 * DAY) }),
      ...(scene === "asleep" && { why: "Dein Passwort ist neu. Melde Mika einmal wieder an, dann geht es weiter." }), ...(scene === "empty" && { unavailable: "Noch kein Mailserver." }),
      paused: false, limit: 5, maxLimit: 5, spent: 1.2, reached: false, currency: "EUR", quietFrom: "20:00", quietTo: "07:00", timeZone: "Europe/Berlin", software: "", memory: "400 MB", changing: false, desk: `${host.replace("localhost", "assistant.localhost")}`, page: `${host}/mock-app/console`,
    },
    tools: { tools: [], offers: [{ name: "notion", title: "Notion", for: "notes" }, { name: "linear", title: "Linear", for: "tasks" }, { name: "slack", title: "Slack", login: "google", for: "chat" }, { name: "airtable", title: "Airtable", for: "data" }, { name: "todoist", title: "Todoist", for: "tasks" }, { name: "miro", title: "Miro", for: "design" }, { name: "clickup", title: "ClickUp", for: "tasks" }, { name: "calendly", title: "Calendly", for: "calendar" }, { name: "mailchimp", title: "Mailchimp", for: "marketing" }, { name: "attio", title: "Attio", for: "customers" }, { name: "fireflies", title: "Fireflies", for: "meetings" }, { name: "deepl", title: "DeepL", for: "texts" }, { name: "webflow", title: "Webflow", for: "websites" }, { name: "zapier", title: "Zapier", for: "automation" }, { name: "gitlab", title: "GitLab", for: "software" }, { name: "gmail", title: "Gmail", login: "google", for: "mail" }, { name: "google-calendar", title: "Google Calendar", login: "google", for: "calendar" }] } as S["MyTools"],
    figures: { seasons: true, feasts: FEASTS.map((name) => ({ name, wanted: ["new-year", "carnival", "easter", "halloween", "christmas"].includes(name), now: name === "christmas" })), canMake: true, figures: [] },
    ...(scene === "mate" ? keeps(now) : { files: [], remembers: [], skills: [], routines: [], work: [] }),
    chats: scene === "mate" ? [chat(now, "talk-0self00000000001", "Weber kommt erst um 16 Uhr", "", 20 * 60_000, "Herr Weber hat euer Treffen von 14 auf 16 Uhr verschoben. Die Zusage liegt in deinen Entwürfen, dein Kalender passt.", []), chat(now, "talk-brandt0000000001", "Antwort an Familie Brandt", "Entwirf eine Antwort an Familie Brandt", 5 * HOUR, "Der Entwurf liegt in deinem Postfach. Ich habe 80 Törtchen bis 11 Uhr zugesagt, wie du es mit Murat besprochen hast.", ["Schick sie ab", "Mach sie kürzer"]),
      chat(now, "talk-umsatz0000000001", "Umsatz bis April als Diagramm", "Mach mir ein Diagramm vom Umsatz bis April", 26 * HOUR, "Der April war mit 17.300 € der beste Monat, 22 % über dem Februar.\n\n[Umsatz bis April](files/Umsatz%20bis%20April.png)", ["Als PDF für die Steuerberaterin"]),
      chat(now, "talk-mehl000000000001", "Lieferanten für Mehl vergleichen", "Vergleiche unsere drei Lieferanten für Mehl", 3 * DAY, "Die Mühle Hartmann ist mit 0,51 € je Kilo am günstigsten: [Lieferanten Mehl.xlsx](files/Lieferanten%20Mehl.xlsx)", []),
      chat(now, "talk-plan000000000001", "Dienstplan für Januar", "Mach einen Dienstplan für Januar", 9 * DAY, "Steht: [Dienstplan Januar.csv](files/Dienstplan%20Januar.csv)", [])] : [],
    assistants: scene === "many" ? [{ id: "a1", name: "Claude", since: iso(now - 12 * DAY) }] : [],
    companies: scene === "many" ? [company("Rösterei Nord", "roesterei-nord.example")] : [],
    entries: guest ? [] : entries(now, host).filter((e) => !e.app || shelf.some((x) => x.name === e.app)),
    inside: guest ? {} : inside(host),
    waits: waits(now, host, scene),
    later: {},
    unreached: scene === "many" ? [{ app: "cal", title: "Cal.com" }] : [],
  };
  if (day) {
    c.tasks = [
      talk(now, "ask-schicht", "Wann arbeite ich nächste Woche?", 3 * HOUR, { summary: "Nächste Woche stehst du **Montag, Dienstag und Donnerstag** im Plan, jeweils von 6 bis 14 Uhr in der Filiale am Markt.", followUps: ["Wer arbeitet mit mir?", "Ich möchte am Donnerstag tauschen"], blocks: [{ id: "b1", component: "App", subject: "schichtplan" }] }, [["searchContext", { q: "Schichtplan Lena" }], ["queryAppData", { app: "schichtplan" }]]),
      talk(now, "ask-brandt", "Schreib der Familie Brandt, dass 80 Törtchen klappen", 2 * DAY, { summary: "Hier ist ein Entwurf, den du so übernehmen kannst:\n\n> Liebe Familie Brandt, 80 Törtchen für den 9. Januar sind kein Problem. Wir liefern alles bis 11 Uhr ins Gutshaus.\n\nIch habe ihn in **Office** neben das Angebot gelegt.", blocks: [{ id: "b1", component: "App", subject: "office" }] }, [["searchContext", { q: "Brandt Hochzeit" }], ["callAppTool", { app: "office" }]]),
      talk(now, "ask-urlaub", "Wie beantrage ich Urlaub?", 12 * DAY, { summary: "Trag die Tage im Schichtplan ein. Anna sagt dir innerhalb von zwei Tagen Bescheid." }, [["searchContext", { q: "Urlaub" }]]),
    ];
    c.promises = [{ id: "7", task: "ask-schicht", agent: "eigen", person: ME, what: "Jeden Sonntag um 18 Uhr deine Schichten der nächsten Woche", due: iso(sunday(now)), at: iso(now - 3 * HOUR), state: "open" }];
    c.requests = [request(now, "penpot", "Penpot", "setup", { app: { name: "penpot", title: "Penpot" }, what: "Flyer und Schilder gestalten", messages: [{ at: iso(now - 20 * HOUR), from: "admin", name: "Anna Weber", text: "Gute Idee, das können alle im Laden brauchen." }] })];
    c.notes = [
      { id: "n1", scope: { kind: "person", name: ME }, kind: "fact", text: "Lena arbeitet in der Filiale am Markt.", writerKind: "agent", writer: "eigen", createdAt: iso(now - 30 * DAY) },
      { id: "n2", scope: { kind: "person", name: ME }, kind: "rule", text: "Preise immer mit Cent schreiben.", writerKind: "person", writer: ME, createdAt: iso(now - 9 * DAY) },
    ] as S["Note"][];
  }
  if (scene === "noai") c.requests = [request(now, "umfragen", "Formbricks", "question", { app: { name: "formbricks", title: "Formbricks" }, what: "Kunden nach neuen Sorten fragen", messages: [{ at: iso(now - 2 * HOUR), from: "admin", name: "Anna Weber", text: "Soll die Umfrage auch auf der Webseite stehen?" }] })];
  if (scene !== "nodev" && !first && !guest) c.devices.devices = [device(now, "d1", "Lenas Laptop")];
  if (scene === "two") {
    c.devices.devices = [
      device(now, "d1", "Lenas Laptop", { state: "attention", restart: true, updated: iso(now - 40 * DAY), issues: [{ key: "restart", say: "", do: "" }], closes: iso(now + 5 * DAY) }),
      device(now, "d2", "Kassenrechner", { vendor: "Dell", model: "OptiPlex", encrypted: undefined }),
    ];
  }
  if (scene === "broken") c.apps = c.apps.map((x) => (x.name === "nextcloud" ? { ...x, down: true, state: "down" as const } : x));
  if (scene === "update") c.apps = c.apps.map((x) => (x.name === "vaultwarden" ? { ...x, state: "updating" as const } : x));
  if (scene === "nodev") c.devices = { ...c.devices, enabled: false };
  if (scene === "many" || scene === "connect") {
    c.place.console = `${host}/mock-app/console`;
    c.caller = { ...c.caller, role: "admin" };
  }
  return c;
}
