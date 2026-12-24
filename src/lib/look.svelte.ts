// Light or dark: the look the person chose in the console holds here too
// (its cookie lies on the domain both share), and what they choose here
// holds there. Without a choice it follows their computer.
export type Look = "system" | "light" | "dark";
export type Tone = "light" | "dark";
const dark = matchMedia("(prefers-color-scheme: dark)");

const chosen = (): Look => (/(?:^|; )cell_tone=(dark|light|system)/.exec(document.cookie)?.[1] as Look | undefined) ?? "system";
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
  const up = location.hostname.split(".").slice(1).join(".");
  document.cookie = `cell_tone=${l}; path=/; max-age=31536000; samesite=lax${up.includes(".") ? `; domain=${up}; secure` : ""}`;
  state.is = l;
}
