// What went wrong, for the person: what happened, why and what helps, and
// nothing from the technology. The platform knows the case best, so its words
// count where they come in the page's language and say why; else the codes
// people meet here have words of their own, and any other keeps to what helps.
import { ApiError } from "./api/client.ts";
import { lang, w } from "./words/index.ts";

export type Fault = { title: string; why: string; /** What the platform said, for the people who look after it. */ raw: string; /** It answers again by itself. */ passing: boolean };

/** The person's account signs in no more. Who can change that comes from the platform, by name. */
export function over(e: ApiError, at: { company: string; invitedBy?: string }): Fault {
  const p = e.problem, who = (p.next ?? []).flatMap((n) => n.people ?? []), says = w.over[p.code as keyof typeof w.over] ?? w.over["account-closed"];
  return { title: says.title, why: says.why(w.company(at.company), who, !!who[0] && who[0] === at.invitedBy), raw: "", passing: false };
}

/** Who helps when nothing else does, by name; "" while nobody's is known. */
export const help = { who: "" };

const sentence = (s: string) => (/[.?!:…][“”"]?$/.test(s) ? s : `${s}.`);

export function fault(e: unknown): Fault {
  if (!(e instanceof ApiError)) {
    // Our own words are plain errors; what the browser throws, such as for an answer that is no JSON, speaks to nobody here.
    const said = typeof e === "string" ? e : e instanceof Error && e.name === "Error" ? e.message : "";
    return { title: w.fail.title, why: said || w.fail.other(help.who), raw: said ? "" : String(e), passing: false };
  }
  const p = e.problem, raw = [p.error, p.detail, p.raw].filter(Boolean).join("\n"), ours = e.language === lang;
  if (p.code === "offline" || p.code === "away") return { title: p.error, why: p.detail ?? "", raw: "", passing: true };
  // They left it, and nothing happened: that is no failure.
  if (p.code === "not-confirmed") return { title: p.error, why: p.detail ?? "", raw: "", passing: false };
  if (ours && p.detail) return { title: sentence(p.error), why: [p.detail, p.next?.[0]?.text ?? ""].filter(Boolean).map(sentence).join(" "), raw: p.raw ?? "", passing: false };
  return { title: ours && !w.fail.codes[p.code] ? sentence(p.error) : w.fail.title, why: w.fail.codes[p.code] ?? w.fail.other(help.who), raw, passing: false };
}
