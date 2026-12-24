// The person's computers as the page shows them: how one is, and what its
// back says about it.
import type { Schemas } from "../lib/api/client.ts";
import type { IconName } from "@cell/ui/icons";
import { onDay } from "../lib/dates.ts";
import { w } from "../lib/words/index.ts";

export type Device = Schemas["Device"];
/** none: not connected yet; join: on its way in; off: this page has no computer to show. */
export type Kind = "good" | "todo" | "quiet" | "lost" | "none" | "join" | "off";

export function kind(d: Device): Exclude<Kind, "off"> {
  if (d.lost) return "lost";
  if (d.state === "attention" || d.state === "closed") return "todo";
  return d.state === "quiet" ? "quiet" : "good";
}
/** On the person's own list: what the company took back or erased is no longer theirs. */
export const shown = (d: Device) => d.state !== "left" && d.state !== "erased";

const DAY = 86_400_000;
/** Joined within the last hour. */
export const fresh = (d: Device, now = Date.now()) => now - new Date(d.joined).getTime() < DAY / 24;
/** Its name as people say it: the one somebody gave it, else what it is, such
 * as ThinkPad X1 Carbon. A host name (lena-thinkpad, DESKTOP-4F8A2) and a part
 * number (20XW005PGE) are neither. */
export const title = (d: Pick<Device, "name" | "model">) => [d.name, d.model].find((x) => x && / /.test(x.trim())) ?? w.computer.yours;
const issue = (d: Device) => d.issues[0]?.key;

/** Its state in a few words, for the edge and beside its picture. */
export function says(d: Device): string {
  const k = kind(d), c = w.computer;
  if (k === "lost") return c.lost;
  if (k === "todo") return c.todo[issue(d) ?? "other"]!;
  if (k === "quiet") return c.quiet;
  return d.state === "waiting" ? c.waiting : fresh(d) ? c.fresh : c.good;
}

export type Sticker = { icon: IconName; a: string; b: string; tone?: "ok" | "info" | "warn" };
const sticker = (icon: IconName, [a, b]: string[], tone?: Sticker["tone"]): Sticker => ({ icon, a: a!, b: b!, tone });

/** What sticks on its back: three things at most, the one to do something about first. */
export function stickers(d: Device, company: string): Sticker[] {
  const p = w.plate, k = kind(d);
  if (k === "lost") {
    const [out, locks, locked, it] = p.lostSteps as [string[], string[], string[], string[]];
    return [sticker("check", out, "ok"), d.locked ? sticker("lock", locked, "ok") : sticker("lock", locks), sticker("user", it)];
  }
  const eye = sticker("eye", p.private(company));
  if (d.state === "waiting") return [sticker("clock", p.waiting, "info"), eye];
  const todo = d.issues.map((i, n) => {
    const [a, b] = p.issue[i.key]!;
    const until = n ? "" : d.state === "closed" ? ` ${p.closed}` : d.closes ? ` ${p.closes(onDay(d.closes))}` : "";
    return sticker({ restart: "reset", updates: "reset", encryption: "shield", room: "warn" }[i.key] as IconName, [a, b + until], "warn");
  });
  const has = (x: string) => d.issues.some((i) => i.key === x);
  const more = [
    ...(k === "quiet" ? [sticker("clock", p.quiet, "warn")] : []),
    ...(has("encryption") ? [] : [d.encrypted ? sticker("shield", p.encrypted, "ok") : sticker("shield", p.unknown)]),
    ...(has("updates") || has("restart") || k === "quiet" ? [] : [d.restart ? sticker("reset", p.restartSoon, "info") : sticker("reset", p.current, "ok")]),
    eye,
  ];
  return [...todo, ...more].slice(0, 3);
}
