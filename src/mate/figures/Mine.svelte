<script module lang="ts">
  import type { Figure } from "./stage.ts";
  /** What a hand does to any figure. */
  export type Moves = Pick<Figure, "jump" | "pet" | "hold">;
</script>

<script lang="ts">
  // A figure of their own, whichever kind. One in 3D knows how to be carried;
  // films and pets learn it from here.
  import Clips from "./Clips.svelte";
  import Model from "./Model.svelte";
  import { owns, pull, type Own } from "./own.svelte.ts";
  import { stills } from "./rig.ts";
  import Sheet from "./Sheet.svelte";
  import type { State } from "./states.ts";
  let { f, state: is = "idle", size, still = false, show = "", look = false, hue, onready }: { f: Own; state?: State; size: number; still?: boolean; show?: string; look?: boolean; hue: number; onready?: (m: Moves | null) => void } = $props();
  let el = $state<HTMLElement>(), src = $state(""), glad = $state(false), up = $state(false), timer = 0;
  const now = $derived<State>(up ? "wow" : glad ? "happy" : is);
  const run = (k: Keyframe[], ms: number) => void (stills() || el?.animate(k, { duration: ms, easing: "cubic-bezier(.3,.7,.3,1)" }));
  const please = (ms: number) => ((glad = true), clearTimeout(timer), (timer = window.setTimeout(() => (glad = false), ms)));
  const moves: Moves = {
    jump: () => (please(2400), run([{ transform: "none" }, { transform: "scale(1.07, 0.9)", offset: 0.18 }, { transform: "translateY(-14%) scale(0.95, 1.06)", offset: 0.45 }, { transform: "scale(1.06, 0.93)", offset: 0.75 }, { transform: "none" }], 620)),
    pet: (by) => (is === "sleep" || please(900), el?.getAnimations().length || run([{ transform: "none" }, { transform: `rotate(${Math.max(-5, Math.min(5, by / 2))}deg) scale(1.03, 0.97)` }, { transform: "none" }], 420)),
    hold: (at) => {
      if (!el) return;
      const was = el.style.transform;
      up = !!at;
      el.style.transform = at ? `translate(${at.x * 100}%, ${-at.y * 100}%) scale(0.97, 1.04)` : "";
      if (!at && was) run([{ transform: was, easing: "ease-in" }, { transform: "scale(1.09, 0.88)", offset: 0.5 }, { transform: "scale(0.97, 1.04)", offset: 0.75 }, { transform: "none" }], 560);
    },
  };
  $effect(() => {
    if (f.kind === "model") return;
    onready?.(moves);
    return () => (clearTimeout(timer), onready?.(null));
  });
  const fail = () => void (owns.dark = [...owns.dark, f.id]);
  $effect(() => {
    if (f.kind !== "model") return;
    let url = "", gone = false;
    void pull(f.id, f.file ?? "figure").then((b) => gone || (src = url = URL.createObjectURL(b))).catch(() => undefined);
    return () => ((gone = true), URL.revokeObjectURL(url));
  });
</script>

{#if f.kind === "model"}{#if src}<Model {src} state={is} {size} {hue} {look} theirs={{ vrm: !!f.vrm }} onready={(m) => onready?.(m)} onfail={fail} />{/if}
{:else}<span class="mine" bind:this={el}>{#if f.kind === "made"}<Clips {f} state={now} {size} {still} {show} />{:else}<Sheet {f} state={now} {size} {still} />{/if}</span>{/if}
