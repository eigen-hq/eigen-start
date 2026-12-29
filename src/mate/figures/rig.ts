export type Kind = "face" | "blob" | "fluff" | "flip" | "line";
const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** Somebody wants everything to stand still. */
export const stills = () => calm.matches;
