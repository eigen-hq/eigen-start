// Which figure and colour the person gave their assistant. The platform keeps
// it for every browser of theirs, this one remembers it for the first moment.
import { keep } from "../../lib/keep.ts";
import { owns } from "./own.svelte.ts";
import type { Kind } from "./rig.ts";
export const KINDS: Kind[] = ["face", "blob", "fluff", "flip", "line"];
/** Colours by their angle on the wheel. */
export const HUES = { blue: 258, violet: 298, pink: 350, coral: 32, yellow: 85, green: 158 } as const;
export type Hue = keyof typeof HUES;
const kept = keep<{ kind?: Kind; hue?: Hue }>("mate.figure", {});
class Figure {
  private is = $state.raw(kept.get());
  /** The product's own face, until they pick another. */
  kind = $derived<Kind>(this.is.kind ?? "face");
  hue = $derived<Hue>(this.is.hue ?? "blue");
  set(v: { kind?: Kind; hue?: Hue }) {
    this.is = { ...this.is, ...v };
    kept.set(this.is);
    return owns.choose({ ...(v.kind && { set: v.kind }), ...(v.hue && { hue: HUES[v.hue] }) });
  }
  /** What the platform has, from another browser too. */
  async read() {
    await owns.read();
    const { set, hue } = owns.all ?? {}, kind = KINDS.find((k) => k === set), name = (Object.keys(HUES) as Hue[]).find((h) => HUES[h] === hue);
    this.is = { ...this.is, ...(kind && { kind }), ...(name && { hue: name }) };
    kept.set(this.is);
  }
}
export const figure = new Figure();
