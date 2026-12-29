// The figures in 3D: each a file, and a picture per colour until it is there.
import fluff from "./models/fluff.glb?url";
import type { Hue } from "./figure.svelte.ts";
const pictures = import.meta.glob<string>("./models/*.webp", { eager: true, query: "?url", import: "default" });
const of = (name: string, src: string) => ({ src, picture: (h: Hue) => pictures[`./models/${name}-${h}.webp`] });
export const MODELS = { fluff: of("fluff", fluff) };
