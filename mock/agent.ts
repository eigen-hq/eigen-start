// The agent of the made-up cell: a few asks it knows its way with, each with
// what it does on the way, so one sees it think, act, ask back and answer.
import type { Cell, S, Talk } from "./cell.ts";
import { HOUR, ME } from "./cell.ts";

type Call = [name: string, args: object];
type Play = { calls: Call[]; says?: string; ask?: { question: string; options: string[] }; answer?: S["TaskAnswer"]; proposal?: { says: string; why?: string; with?: { name: string; value: unknown }[]; done: string }; fails?: boolean; waits?: S["Task"]["waits"]; after?: (c: Cell) => void };

function play(text: string, c: Cell): Play {
  const t = text.toLowerCase(), first = c.scene === "first" || c.scene === "empty";
  // Something holds the agent up: the money for AI is used up, or the AI does not answer.
  const held = (reason: "budget" | "away", until: Date, summary: string): Play => ({ calls: [["searchContext", { q: text }]], answer: { summary }, waits: { reason, for: "", since: new Date().toISOString(), until: until.toISOString() } });
  if (/urlaub|leave/.test(t)) return held("budget", new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1), "Du hast noch **zwölf Tage**. Fünf davon darfst du ins nächste Jahr mitnehmen, bis Ende März.");
  if (/hefe|yeast/.test(t)) return held("away", new Date(Date.now() + 10 * 60_000), "Für 20 Kilo Mehl nehmt ihr **400 Gramm** frische Hefe.");
  if (/umfrage|survey/.test(t)) return { calls: [["findSoftware", { for: "Umfragen" }]], ask: { question: "Dafür passt **Formbricks** gut: Fragen zusammenklicken, Link verschicken, Antworten ansehen. Wer soll es benutzen?", options: ["Nur ich", "Alle im Verkauf", "Alle bei Krume"] } };
  if (/nur ich|alle im verkauf|alle bei krume/.test(t))
    return {
      calls: [["createMyRequest", {}]],
      answer: { summary: "Ich habe Anna gefragt. Sobald sie Ja sagt, richte ich **Formbricks** ein und schreibe dir hier. Das dauert dann nur ein paar Minuten.", followUps: ["Welche Fragen sollte ich stellen?"] },
      after: (x) => void x.requests.push({ id: `r-${Date.now()}`, kind: "app", title: "Formbricks", state: "sent", says: "", next: ["add", "withdraw"], for: "me", app: { name: "formbricks", title: "Formbricks" }, what: "Umfragen", messages: [], others: 0, createdAt: new Date().toISOString(), changedAt: new Date().toISOString() }),
    };
  if (/erinner|remind/.test(t))
    return {
      calls: [["createPromise", {}]],
      answer: { summary: "Mache ich. Morgen um 9 Uhr schreibe ich dir hier und per Mail." },
      after: (x) => void x.promises.push({ id: `p-${Date.now()}`, task: x.tasks[0]!.name, agent: "eigen", person: ME, what: "An den Monatsbericht erinnern", due: new Date(Date.now() + 20 * HOUR).toISOString(), at: new Date().toISOString(), state: "open" }),
    };
  if (/geht.*nicht|funktioniert|does not work|problem|was ist los/.test(t)) return { calls: [["listMyApps", {}], ["checkApp", { app: c.apps.find((a) => a.down)?.name ?? "nextcloud" }]], ask: { question: "Das sehe ich mir gleich an. Was passiert, wenn du es öffnest?", options: ["Die Seite bleibt leer", "Ich komme nicht hinein", "Es ist sehr langsam"] } };
  if (/leer|hinein|langsam/.test(t))
    return {
      calls: [["getAppLogs", { app: "nextcloud" }], ["reportProblem", { app: "nextcloud" }]],
      answer: { summary: "Ich habe es weitergegeben, jemand kümmert sich gerade darum. Du musst nichts tun: Sobald es wieder läuft, schreibe ich dir.\n\nDeine Dateien sind sicher.", followUps: ["Wie komme ich so lange an meine Dateien?"] },
    };
  if (/lösch|räum|delete/.test(t)) return { calls: [["queryAppData", { app: "vikunja" }]], says: "In deiner Liste liegen 14 Aufgaben, die seit über einem Jahr erledigt sind.", proposal: { says: "14 erledigte Aufgaben löschen", why: "Sie sind danach endgültig weg.", with: [{ name: "Erledigt vor", value: "dem 1. Januar 2026" }, { name: "Mit Anhängen", value: true }], done: "Erledigt. Die 14 alten Aufgaben sind weg, alle offenen sind noch da." } };
  if (/mehl|hartmann/.test(t))
    return {
      calls: [["searchContext", { q: "Weizenmehl Preis" }], ["queryAppData", { app: "nextcloud" }], ["queryAppData", { app: "element" }]],
      answer: { summary: "Im Vertrag stehen **0,48 € je Kilo**, gültig bis Ende Dezember. Ab Januar will die Mühle Hartmann **0,51 €**, das hat Murat am Montag geschrieben.\n\n| | bis Dezember | ab Januar |\n|---|---|---|\n| Preis je Kilo | 0,48 € | 0,51 € |\n| Kosten im Monat | 1.284 € | 1.364 € |", blocks: [{ id: "b1", component: "App", subject: "nextcloud" }, { id: "b2", component: "App", subject: "element" }], followUps: ["Schreib Hartmann eine Antwort", "Wer hat den Vertrag unterschrieben?"] },
    };
  if (/schreib|write/.test(t)) return { calls: [["webSearch", { q: "Weizenpreis" }]], answer: { summary: "Hier ist mein Vorschlag:\n\n> Guten Tag, wir arbeiten gern weiter mit Ihnen. Bei 0,51 € je Kilo bitten wir um eine Zusage für das ganze Jahr.", sources: [{ url: "https://example.org/weizen", title: "Weizenpreise im Dezember" }], options: [{ title: "Freundlich, aber bestimmt", why: "Ihr kauft seit Jahren dort, das darf man sagen.", recommended: true }, { title: "Kurz und sachlich", why: "Nur Preis und Laufzeit." }] } };
  if (/scheitern|fehler/.test(t)) return { calls: [["listMyApps", {}]], fails: true };
  if (first) return { calls: [["listMyApps", {}]], answer: { summary: c.apps.length ? "Für den Anfang reichen drei Dinge:\n\n- **Chat**: hier schreiben alle miteinander.\n- **Wiki**: hier steht, wie bei uns etwas geht.\n- **Dateien**: hier liegt alles, was ihr teilt.\n\nMit deinem Konto bist du überall schon angemeldet." : "Sag mir einfach, was du tun möchtest. Ich suche etwas Passendes und frage Anna, ob du es haben kannst.", followUps: ["Wen frage ich, wenn etwas nicht geht?"] } };
  return { calls: [["searchContext", { q: text }], ["queryAppData", { app: "vikunja" }]], answer: { summary: "Heute stehen drei Dinge auf deiner Liste:\n\n1. Allergene aushängen, bis 10 Uhr\n2. Familie Brandt zurückrufen\n3. Tortenkartons nachbestellen\n\nAm eiligsten ist der Aushang, er fehlt seit gestern.", blocks: [{ id: "b1", component: "App", subject: "vikunja" }], followUps: ["Erinnere mich um 14 Uhr an Familie Brandt", "Was steht morgen an?"] } };
}

/** How a conversation goes on that something holds up. */
const waiting = new WeakMap<Talk, () => void>();
/** What held the agent up is over: there is money for AI again, or the AI answers. */
export const goOn = (c: Cell) => c.tasks.forEach((t) => waiting.get(t)?.());

/** The model's words as they come, for whoever listens. */
export type Hear = (e: S["RunEvent"]) => void;

export function run(c: Cell, t: Talk, text: string, moved: () => void, hear: Hear) {
  const put = (item: S["TranscriptItem"]) => t.items.push({ seq: t.items.length, at: new Date().toISOString(), item });
  const parts = (x: string): S["TranscriptPart"][] => [{ mediaType: "text/plain", text: x }];
  const p = play(text, c), base = t.items.length, open = () => t.phase === "Running" || t.phase === "Pending";
  t.phase = "Pending";
  t.answer = null;
  t.finishedAt = null;
  const steps: [number, () => void][] = [
    [500, () => {
      t.phase = "Running";
      t.startedAt = new Date().toISOString();
      put(base ? { type: "message", role: "user", name: ME, parts: parts(text) } : { type: "message", role: "user", parts: parts(`Task ${t.name}: someone who works here asks about the cell:\n\n${text}`) });
    }],
    ...p.calls.flatMap(([name, args], i): [number, () => void][] => [
      [700, () => put({ type: "function_call", callId: `c${base}-${i}`, name, arguments: JSON.stringify(args) })],
      [900, () => put({ type: "function_call_output", callId: `c${base}-${i}`, output: `[step ${t.stepCount++ + 1}] ok` })],
    ]),
  ];
  const said = p.ask?.question ?? p.answer?.summary ?? p.says ?? "";
  const end = () => {
    if (p.fails) return void ((t.phase = "Failed"), (t.finishedAt = new Date().toISOString()), (t.result = "the model did not answer"));
    const id = `c${base}-end`;
    if (p.says) put({ type: "message", role: "assistant", parts: parts(p.says) });
    else {
      put({ type: "function_call", callId: id, name: p.ask ? "ask" : "answer", arguments: JSON.stringify(p.ask ?? { summary: said }) });
      put({ type: "function_call_output", callId: id, output: "Recorded." });
    }
    t.phase = p.ask || p.proposal ? "WaitingForInput" : "Succeeded";
    t.result = said;
    t.answer = p.answer ?? null;
    t.proposal = p.proposal ? { operation: "deleteTasks", values: { steps: [{ says: p.proposal.says, why: p.proposal.why, with: p.proposal.with }], done: p.proposal.done }, credentials: [], step: t.stepCount, at: new Date().toISOString() } : null;
    t.finishedAt = new Date().toISOString();
    p.after?.(c);
  };
  const next = () => {
    if (!open()) return;
    const s = steps.shift();
    if (s) return void setTimeout(() => open() && (s[1](), moved(), next()), s[0]);
    if (p.waits) {
      Object.assign(t, { phase: "Pending", waits: p.waits });
      waiting.set(t, () => {
        waiting.delete(t);
        p.waits = undefined;
        if (!open()) return;
        Object.assign(t, { phase: "Running", waits: undefined });
        moved();
        next();
      });
      return moved();
    }
    // It writes, a few words at a time.
    const bits = said.match(/(\S+\s*){1,3}/g) ?? [], id = `m${base}`;
    hear({ type: "TEXT_MESSAGE_START", messageId: id, role: "assistant" } as S["RunEvent"]);
    const write = () => {
      if (!open()) return;
      const delta = bits.shift();
      if (delta) return hear({ type: "TEXT_MESSAGE_CONTENT", messageId: id, delta } as S["RunEvent"]), void setTimeout(write, 45);
      end();
      moved();
    };
    write();
  };
  next();
}

/** Their own assistant: what it does on the way, what it says, what they may say next. */
function mate(text: string, origin = "http://localhost:5220"): { calls: Call[]; says: string; next: string[]; fails?: boolean } {
  const t = text.toLowerCase();
  // Long enough to watch it at work.
  if (/kartons|boxes/.test(t))
    return {
      calls: [["readAppTool", { app: "nextcloud", tool: "files" }], ["webSearch", { query: "Tortenkartons 28 cm Großhandel" }], ["readWebPage", { url: "https://www.kartonhaus.example/torten" }], ["readWebPage", { url: "https://www.backbedarf.example/kartons" }], ["browser_navigate", { url: "https://www.verpackung24.example" }], ["browser_exec", {}], ["browser_click", {}], ["browser_navigate", { url: "https://www.backbedarf.example/warenkorb" }], ["execute_code", {}]],
      says: "**Backbedarf** ist am günstigsten und liefert bis Donnerstag. 200 Kartons liegen dort im Warenkorb, bestellt habe ich noch nicht.\n\n| Anbieter | 200 Stück | Lieferung |\n| --- | --- | --- |\n| Backbedarf | 86,00 € | Donnerstag |\n| Kartonhaus | 94,50 € | Freitag |\n| Verpackung24 | 91,00 € | 5. Januar |\n\nDer Vergleich als Tabelle: [Tortenkartons.xlsx](files/Tortenkartons.xlsx)",
      next: ["Bestell sie bei Backbedarf", "Frag nach einem Rabatt ab 400 Stück"],
    };
  if (/pdf|angebot|vergleich|compare|offer/.test(t)) return { calls: [["webSearch", { query: text }], ["readWebPage", { url: "https://example.com" }]], says: "Das Angebot an Familie Brandt ist fertig, eine Seite, gültig bis 15. Januar: [Angebot Brandt.pdf](files/Angebot%20Brandt.pdf)\n\nDie Preise für Törtchen liegen bei anderen zwischen 2,10 € und 3,40 €. Du bist mit 2,60 € in der Mitte. Das steht bei [Preise für Kuchen und Torten](https://www.konditoren.example/preise) und auf https://www.torten.example/liste.\n\n| Menge | Preis |\n| --- | --- |\n| 80 Törtchen | 208,00 € |", next: ["Schick es ihnen"] };
  if (/umsatz|sales/.test(t)) return { calls: [["readAppTool", { app: "office", tool: "office_files" }], ["execute_code", {}]], says: "Der April war mit 17.300 € der beste Monat, 22 % über dem Februar.\n\n[Umsatz bis April](files/Umsatz%20bis%20April.png)\n\nIm März hattet ihr vier Tage zu.", next: ["Als PDF für die Steuerberaterin"] };
  if (/tisch|table/.test(t)) return { calls: [["webSearch", { query: text }], ["browser_exec", {}], ["browser_exec", {}]], says: `Im Mehlwurm ist Freitag um 19:30 Uhr noch ein Tisch für vier frei. Zum Reservieren musst du dich dort anmelden: [Bildschirm übernehmen](${origin}/screen)`, next: [] };
  if (/ich bin fertig|i'm done/.test(t)) return { calls: [["browser_exec", {}]], says: "Der Tisch ist reserviert: Freitag, 19:30 Uhr, vier Personen, auf deinen Namen.", next: ["Trag es in meinen Kalender ein"] };
  if (/scheitern/.test(t)) return { calls: [["searchEverything", { q: text }]], says: "", next: [], fails: true };
  if (/kürzer|shorter/.test(t)) return { calls: [["callAppTool", { app: "my--gmail" }]], says: "Ist jetzt drei Sätze lang und liegt wieder in deinen Entwürfen.", next: ["Schick sie ab"] };
  if (/schick/.test(t)) return { calls: [["callAppTool", { app: "my--gmail" }]], says: "Ist raus.", next: [] };
  if (/entwirf|draft/.test(t)) return { calls: [["readAppTool", { app: "my--gmail" }], ["readAppTool", { app: "office" }], ["callAppTool", { app: "my--gmail" }]], says: "Zwei Antworten liegen in deinen Entwürfen:\n\n- **Mühle Hartmann**: 0,51 € je Kilo, wenn der Preis das ganze Jahr gilt.\n- **Familie Brandt**: 80 Törtchen für den 9. Januar, geliefert bis 11 Uhr.", next: ["Schick beide ab", "Mach sie kürzer"] };
  return { calls: [["readAppTool", { app: "my--gmail" }], ["readAppTool", { app: "vikunja" }]], says: "Zwei Dinge sind heute wichtig:\n\n1. **Bis 12 Uhr** will die Mühle Hartmann wissen, ob ihr den neuen Preis annehmt.\n2. **Um 14 Uhr** triffst du Familie Brandt. Offen ist noch, wer die Törtchen liefert.", next: ["Entwirf die Antwort an Hartmann", "Bereite mich auf 14 Uhr vor"] };
}

type Chat = Cell["chats"][number];
export function answerOwn(t: Chat, said: string, hear: Hear, origin?: string) {
  const [text = "", names] = said.split("\u0000"), files = names ? (JSON.parse(names) as string[]) : [];
  const put = (item: S["TranscriptItem"]) => t.entries.push({ seq: t.entries.length, at: new Date().toISOString(), item });
  const m = mate(text, origin), base = t.entries.length, id = `r${base}`;
  Object.assign(t, { state: "running", queued: [text || files.join(", ")], next: [], at: new Date().toISOString() });
  const steps: [number, () => void][] = [
    [400, () => (t.queued!.shift(), put({ type: "message", role: "user", name: ME, parts: [...(text ? [{ mediaType: "text/plain" as const, text }] : []), ...files.map((f) => ({ mediaType: "application/octet-stream" as const, attachment: f, name: f }))] }), hear({ type: "RUN_STARTED" } as S["RunEvent"]))],
    ...m.calls.flatMap(([name, args], i): [number, () => void][] => [
      [500, () => (put({ type: "function_call", callId: `${id}-${i}`, name, arguments: JSON.stringify(args) }), hear({ type: "STEP_STARTED", stepName: name } as S["RunEvent"]))],
      [m.calls.length > 5 ? 2400 : 900, () => (put({ type: "function_call_output", callId: `${id}-${i}`, output: "" }), hear({ type: "STEP_FINISHED", stepName: name } as S["RunEvent"]))],
    ]),
    [200, () => hear({ type: "TEXT_MESSAGE_START", messageId: id, role: "assistant" } as S["RunEvent"])],
    ...(m.says.match(/(\S+\s*){1,3}/g) ?? []).map((delta): [number, () => void] => [60, () => hear({ type: "TEXT_MESSAGE_CONTENT", messageId: id, delta } as S["RunEvent"])]),
  ];
  const next = () => {
    if (t.state !== "running") return;
    const s = steps.shift();
    if (s) return void setTimeout(() => t.state === "running" && (s[1](), next()), s[0]);
    if (m.says) put({ type: "message", role: "assistant", parts: [{ mediaType: "text/plain", text: m.says }] });
    const more = t.queued!.shift();
    Object.assign(t, { state: m.fails ? "failed" : "done", next: m.next, at: new Date().toISOString() });
    hear({ type: "TEXT_MESSAGE_END", messageId: id } as S["RunEvent"]);
    hear({ type: m.fails ? "RUN_ERROR" : "RUN_FINISHED" } as S["RunEvent"]);
    if (more) answerOwn(t, more, hear, origin);
  };
  next();
}
