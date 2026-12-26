// The person's apps as the start page shows them: by what each is for, as
// the platform says it in their language (E-1135), with the product's own
// name below (E-562), and with what they asked for and does not run yet
// beside them. One the company gave a name is called by that (E-1250).
import type { Schemas } from "../lib/api/client.ts";
import { logo, type Logo } from "@cell/ui/logos";
import { w } from "../lib/words/index.ts";

export type App = Schemas["MyApp"];
export type Request = Schemas["MyRequest"];

/** "" runs; ask waits for a yes; new is being set up; busy is back in a while; down has a problem; paused is switched off. */
export type State = "" | "ask" | "new" | "busy" | "down" | "paused";
/** Why nobody can use an app right now, as the platform says it. */
export type Away = NonNullable<App["state"]>;
const AWAY: Record<Away, State> = { starting: "busy", updating: "busy", restoring: "busy", restarting: "busy", down: "down", paused: "paused" };
export type Item = {
  name: string;
  /** What it is for, in a word: Dateien. */
  label: string;
  /** The product: Nextcloud, or what one the company named is for; "" when the label says it already. */
  product: string;
  /** What one does with it, in a few words. */
  use: string;
  group: keyof typeof w.groups;
  mark?: Logo;
  url?: string;
  state: State;
  away?: Away;
  /** What the state means for the person; "" for an app that runs. */
  note: string;
  /** Only the person's own. */
  own: boolean;
  /** The request it comes from, while it does not run. */
  request?: string;
};

type Group = keyof typeof w.groups;
const GROUPS: Record<Group, string> = {
  work: "mail chat video-calls calendar contacts file-storage office-editing document-archive wiki projects whiteboard forms",
  business: "crm helpdesk newsletter website analytics shop booking invoices accounting expenses erp e-signature dashboards",
  team: "staff absences recruiting training time-tracking",
  make: "design photos code builds issues packages tables automation ai-quality monitoring backup",
  you: "notes passwords ai-assistant",
  other: "",
};
const groupOf = new Map(Object.entries(GROUPS).flatMap(([g, ids]) => ids.split(" ").map((id) => [id, g as Group] as const)));
export const groups = Object.keys(GROUPS) as Group[];

export const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").toLowerCase();

export function item(a: App): Item {
  const job = a.capabilities[0]?.capability, words = job && w.jobs[job];
  const label = a.personal || a.named ? a.title : a.usedFor || a.title, below = a.named ? (a.usedFor ?? "") : a.title;
  return {
    name: a.name,
    label,
    product: label === below ? "" : below,
    use: words ? words[1] : "",
    group: a.personal ? "you" : ((job && groupOf.get(job)) ?? "other"),
    mark: logo(a.logo, a.name, a.title),
    url: a.url,
    state: a.state ? AWAY[a.state] : "",
    away: a.state,
    note: a.state ? w.app.away[a.state] : a.personal ? w.app.own : "",
    own: !!a.personal,
  };
}

const OPEN = ["sent", "looking", "question", "approved", "setup"];
export const isOpen = (r: Request) => OPEN.includes(r.state);

/** What an open request will put on the shelf; nothing for an app that is there already. */
export function coming(r: Request): Item | undefined {
  if (!isOpen(r) || r.kind === "share") return undefined;
  const title = r.app?.title ?? r.title;
  const soon = r.state === "approved" || r.state === "setup";
  return {
    name: r.app?.name ?? r.id, label: title, product: "", use: "", group: "other", mark: logo(r.app?.name, r.catalog, r.product, title), own: false, request: r.id,
    state: soon ? "new" : "ask", note: soon ? w.app.new : r.state === "question" ? w.app.question : w.app.askOf(r.deciders ?? []),
  };
}

/** Everything on the shelf, by its label; what is not there yet comes last. */
export function shelf(apps: App[], requests: Request[]): Item[] {
  const here = apps.map(item);
  // Two apps for the same job say which they are.
  for (const it of here) if (it.product && here.some((o) => o !== it && o.label === it.label)) (it.label = it.product), (it.product = "");
  const known = new Set(here.map((i) => i.name));
  return [...here.sort((a, b) => a.label.localeCompare(b.label)), ...requests.flatMap((r) => coming(r) ?? []).filter((i) => !known.has(i.name))];
}

/** Apps whose name or purpose starts with what was typed, the best first. */
export function find(items: Item[], q: string): Item[] {
  const n = fold(q.trim());
  if (!n) return [];
  const starts = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).some((x) => x.startsWith(n)) || fold(s).startsWith(n);
  const score = (i: Item) => (fold(i.label).startsWith(n) ? 3 : starts(i.label) || starts(i.product) ? 2 : n.length > 3 && fold(i.use).includes(n) ? 1 : 0);
  return items.map((i) => [score(i), i] as const).filter(([s]) => s).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
}

/** The apps a small screen has room for: the most opened first, with what is on its way, down or new to them in sight. */
export function front(items: Item[], opened: Record<string, number>, room: number, isNew: (app: string) => boolean = () => false): Item[] {
  if (items.length <= room + 1) return items;
  const must = [...items.filter((i) => i.state), ...items.filter((i) => !i.state && isNew(i.name))].slice(0, 3);
  const rest = items.filter((i) => !must.includes(i)).map((i, n) => [opened[i.name] ?? 0, -n, i] as const).sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, room - must.length).map((x) => x[2]);
  // In their usual order, so nothing jumps about.
  return items.filter((i) => must.includes(i) || rest.includes(i));
}
