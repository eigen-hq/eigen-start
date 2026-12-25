// The page speaks the person's language, German or English: the one on their
// account, which every page of the platform keeps in a cookie they share, so
// it is known before the sign-in; until then the one of their browser. Every
// word people read is in de.ts and en.ts; en.ts has to have the same ones,
// the type check sees to it.
import { share, shared } from "../shared.ts";
import { de } from "./de.ts";
import { en } from "./en.ts";

export type Words = typeof de;
export const LANGUAGES = ["de", "en"] as const;
export type Language = (typeof LANGUAGES)[number];
const reads = globalThis.navigator?.languages ?? [];
const known = (l: string | undefined) => LANGUAGES.find((x) => x === l);
const COOKIE = "cell_lang";

export const lang: Language = shared(COOKIE, LANGUAGES) ?? reads.map((l) => known(l.slice(0, 2))).find(Boolean) ?? "en";
export const w: Words = lang === "de" ? de : en;
/** The person's own locale where it is one of the page's languages, for dates. */
export const locale = reads.find((l) => l.startsWith(lang)) ?? { de: "de-DE", en: "en-GB" }[lang];

/** Keeps the person's language for the platform's pages. This one loads again to speak it; then the promise never ends. */
export function speak(l: Language): Promise<void> {
  if (l === lang && !shared(COOKIE, LANGUAGES)) return Promise.resolve(); // the browser says it already
  share(COOKIE, l);
  // A browser that keeps no cookies would load for ever.
  if (l === lang || shared(COOKIE, LANGUAGES) !== l) return Promise.resolve();
  location.reload();
  return new Promise(() => {});
}
