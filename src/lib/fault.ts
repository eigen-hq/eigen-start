// What went wrong, for the person: what happened, why and what helps, and
// nothing from the technology. The platform knows the case best, so its words
// count where they come in the page's language and say why; else the codes
// people meet here have words of their own, and any other keeps to what helps.
import { ApiError } from "./api/client.ts";
import { lang, w } from "./words/index.ts";

export type Fault = { title: string; why: string; /** What the platform said, for the people who look after it. */ raw: string; /** It answers again by itself. */ passing: boolean };

const sentence = (s: string) => (/[.?!:…][“”"]?$/.test(s) ? s : `${s}.`);

export function fault(e: unknown): Fault {
  if (!(e instanceof ApiError)) return { title: w.fail.title, why: e instanceof Error || typeof e === "string" ? String(e instanceof Error ? e.message : e) : w.fail.other, raw: "", passing: false };
  const p = e.problem, raw = [p.error, p.detail, p.raw].filter(Boolean).join("\n"), ours = e.language === lang;
  if (p.code === "offline" || p.code === "away") return { title: p.error, why: p.detail ?? "", raw: "", passing: true };
  if (ours && p.detail) return { title: sentence(p.error), why: [p.detail, p.next?.[0]?.text ?? ""].filter(Boolean).map(sentence).join(" "), raw: p.raw ?? "", passing: false };
  return { title: ours && !w.fail.codes[p.code] ? sentence(p.error) : w.fail.title, why: w.fail.codes[p.code] ?? w.fail.other, raw, passing: false };
}
