// Light or dark: the look the person chose in the console holds here too
// (its cookie lies on the domain both share), and what they choose here
// holds there. Without a choice it follows their computer.
import { share, shared } from "./shared.ts";

const LOOKS = ["system", "light", "dark"] as const;
export type Look = (typeof LOOKS)[number];
export type Tone = "light" | "dark";
const dark = matchMedia("(prefers-color-scheme: dark)");

const chosen = (): Look => shared("cell_tone", LOOKS) ?? "system";
const state = $state({ is: chosen(), dark: dark.matches });
dark.addEventListener("change", () => (state.dark = dark.matches));
// The other page may have changed it meanwhile.
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && (state.is = chosen()));

export const look = {
  get is(): Look {
    return state.is;
  },
  get tone(): Tone {
    return state.is === "system" ? (state.dark ? "dark" : "light") : state.is;
  },
};

export function setLook(l: Look) {
  share("cell_tone", l);
  state.is = l;
}
