// What went wrong, for the person: what happened, why, and nothing from the
// technology. The platform says it in English; for a German page the codes
// people meet here have words of their own, any other keeps to what helps.
import { ApiError } from "./api/client.ts";
import { lang, w } from "./words/index.ts";

export type Fault = { title: string; why: string; /** What the platform said, for the people who look after it. */ raw: string; /** It answers again by itself. */ passing: boolean };

export function fault(e: unknown): Fault {
  if (!(e instanceof ApiError)) return { title: w.fail.title, why: e instanceof Error || typeof e === "string" ? String(e instanceof Error ? e.message : e) : w.fail.other, raw: "", passing: false };
  const p = e.problem, raw = [p.error, p.detail, p.raw].filter(Boolean).join("\n");
  if (p.code === "offline" || p.code === "away") return { title: p.error, why: p.detail ?? "", raw: "", passing: true };
  if (w.fail.codes[p.code]) return { title: w.fail.title, why: w.fail.codes[p.code]!, raw, passing: false };
  return lang === "en" ? { title: p.error, why: p.detail || w.fail.other, raw, passing: false } : { title: w.fail.title, why: w.fail.other, raw, passing: false };
}
