// Which figure and colour the person gave their assistant; this browser keeps it.
import { keep } from "../../lib/keep.ts";
import type { Kind } from "./rig.ts";
export const KINDS: Kind[] = ["face", "blob", "fluff", "flip", "line"];
/** Colours by their angle on the wheel. */
export const HUES = { blue: 258, violet: 298, pink: 350, coral: 32, yellow: 85, green: 158 } as const;
export type Hue = keyof typeof HUES;
const kept = keep<{ kind?: Kind; hue?: Hue }>("mate.figure", {});
class Figure {
  private is = $state.raw(kept.get());
  /** They have chosen; until then they are asked. */
  chosen = $derived(!!this.is.kind);
  kind = $derived<Kind>(this.is.kind ?? "face");
  hue = $derived<Hue>(this.is.hue ?? "blue");
  set(v: { kind?: Kind; hue?: Hue }) {
    this.is = { ...this.is, ...v };
    kept.set(this.is);
  }
}
export const figure = new Figure();
