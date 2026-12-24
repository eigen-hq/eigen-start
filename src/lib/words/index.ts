// The page speaks the language of the person's browser: German or English.
// Every word people read is in de.ts and en.ts; en.ts has to have the same
// ones, the type check sees to it.
import { de } from "./de.ts";
import { en } from "./en.ts";

export type Words = typeof de;
const tongue = (globalThis.navigator?.languages ?? []).map((l) => l.slice(0, 2)).find((l) => l === "de" || l === "en");
export const lang: "de" | "en" = tongue === "de" ? "de" : "en";
export const w: Words = lang === "de" ? de : en;
/** The person's own locale where it is one of the page's languages, for dates. */
export const locale = globalThis.navigator?.languages?.find((l) => l.startsWith(lang)) ?? lang;
