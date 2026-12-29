// What stands beside a figure around a feast: the one place for all of them.
// When a feast is and who has it on, the platform says (own.svelte.ts).
const files = import.meta.glob<string>("../feasts/*.webp", { eager: true, query: "?url&no-inline", import: "default" });
export const picture = (name: string) => files[`../feasts/${name}.webp`];

type Air = "snow" | "confetti" | "petals";
/** Those that hang or float beside it instead of standing, that give light, and what is in the air. */
const HANGS = ["lunar-new-year", "christmas-orthodox", "midsummer"], GLOWS = ["lunar-new-year", "christmas-orthodox", "eid-al-fitr", "mid-autumn", "diwali", "halloween"];
const AIR: Record<string, Air> = { christmas: "snow", "christmas-orthodox": "snow", "new-year": "confetti", carnival: "confetti", holi: "confetti", songkran: "petals", midsummer: "petals", "day-of-the-dead": "petals" };
export const manner = (name: string) => ({ hangs: HANGS.includes(name), glows: GLOWS.includes(name), air: AIR[name] });
