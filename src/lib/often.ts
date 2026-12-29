// When something comes again and again, in words: what an assistant does by
// itself is scheduled by cron expressions. After the console's lib/routine.ts.
import { m } from "./words/mate.ts";
import { w } from "./words/index.ts";

const NAMES = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** The weekdays a cron field names, Monday first; nothing where it is no list of days. */
function weekdays(field: string): number[] {
  const one = (s: string) => {
    const i = NAMES.indexOf(s.slice(0, 3).toLowerCase());
    return i >= 0 ? i : /^[0-7]$/.test(s) ? +s % 7 : NaN;
  };
  const out = new Set<number>();
  for (const part of field.split(",")) {
    const [a, b] = part.split("-").map(one);
    if (Number.isNaN(a) || Number.isNaN(b)) return [];
    for (let d = a!; ; d = (d + 1) % 7) {
      out.add(d);
      if (b === undefined || d === b) break;
    }
  }
  return [...out].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7));
}

/** A schedule in words, "" where there are none for it. */
export function often(schedule: string): string {
  const say = m.often, every = /^every (\d+)\s?(m|h|d)/.exec(schedule);
  if (every) {
    const n = +every[1]!, unit = every[2] as "m" | "h" | "d";
    return unit === "m" && n % 60 === 0 ? say.every(n / 60, "h") : say.every(n, unit);
  }
  const [minute, hour, date, month, week, more] = schedule.trim().split(/\s+/);
  if (!week || more || !/^\d+$/.test(minute!) || !/^\d+(,\d+)*$/.test(hour!) || month !== "*") return "";
  const at = w.and(hour!.split(",").map((h) => say.clock(`${h.padStart(2, "0")}:${minute!.padStart(2, "0")}`)));
  if (date === "*" && week === "*") return say.daily(at);
  if (week === "*") return /^\d+$/.test(date!) ? say.month(date!, at) : "";
  if (date !== "*") return "";
  const days = weekdays(week);
  if (!days.length) return "";
  if (days.length === 7) return say.daily(at);
  const name = (d: number) => say.days[d]!;
  if (days.length > 2 && days.every((d, i) => !i || d === (days[i - 1]! + 1) % 7)) return say.on(say.span(name(days[0]!), name(days.at(-1)!)), at);
  return say.on(days.length === 1 ? say.each(name(days[0]!)) : w.and(days.map(name)), at);
}
