// The figures in 3D: each a file, and a picture per colour until it is there.
import blob from "./models/blob.glb?url";
import flip from "./models/flip.glb?url";
import fluff from "./models/fluff.glb?url";
import line from "./models/line.glb?url";
import type { Hue } from "./figure.svelte.ts";
const pictures = import.meta.glob<string>("./models/*.webp", { eager: true, query: "?url", import: "default" });
const of = (name: string, src: string) => ({ src, picture: (h: Hue) => pictures[`./models/${name}-${h}.webp`] });
export const MODELS = { blob: of("blob", blob), fluff: of("fluff", fluff), flip: of("flip", flip), line: of("line", line) };
