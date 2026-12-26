// Dates and times as people say them, in their language and their own zone.
import { lang, locale, w } from "./words/index.ts";

const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
const clock = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" });

/** "28. Dezember" */
export const onDay = (at: string | number | Date) => day.format(new Date(at));
/** "16 Uhr", "16:30 Uhr"; "4 PM", "4:30 PM"; "16:00" where the day has 24 hours */
export function atTime(at: string | number | Date): string {
  const d = new Date(at), t = clock.format(d);
  if (lang === "de") return `${d.getMinutes() ? t : d.getHours()} Uhr`;
  return t.replace(/:00(?=\s?[ap]m)/i, "");
}
/** The platform's texts name moments in UTC, "2026-12-08 15:04 UTC": here they stand in the person's own time. */
export const localTimes = (text: string) =>
  text.replace(/\b(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) UTC\b/g, (_, day: string, time: string) => {
    const at = new Date(`${day}T${time}:00Z`);
    return `${onDay(at)}, ${atTime(at)}`;
  });
/** An hour of the day, as the clock says it: "7 Uhr", "7 AM". */
export const oClock = (hour: number) => atTime(new Date(2026, 0, 1, hour));
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** How many days from today, by the calendar. */
export const daysAway = (at: string | number | Date, now = new Date()) => Math.round((midnight(new Date(at)) - midnight(now)) / 86_400_000);

/** When something was: "Gerade eben", "Heute, 9:12 Uhr", "Gestern", "3. Dezember". */
export function ago(at: string, now = new Date()): string {
  if (now.getTime() - new Date(at).getTime() < 90_000) return w.when.now;
  const n = daysAway(at, now);
  return n === 0 ? w.when.today(atTime(at)) : n === -1 ? w.when.yesterday : onDay(at);
}
/** When something will be: "Heute um 16 Uhr", "Morgen um 9 Uhr", "7. Januar um 9 Uhr". */
export function due(at: string, now = new Date()): string {
  const n = daysAway(at, now);
  return n === 0 ? w.when.laterToday(atTime(at)) : n === 1 ? w.when.tomorrow(atTime(at)) : w.when.at(onDay(at), atTime(at));
}
/** When something goes on, inside a sentence: "gleich", "um 16:20 Uhr", "am 1. Januar". */
export function goesOn(at: string, now = new Date()): string {
  const ahead = new Date(at).getTime() - now.getTime();
  return ahead <= 0 ? w.when.soon : ahead < 12 * 3_600_000 ? w.when.clock(atTime(at)) : w.when.on(onDay(at));
}
