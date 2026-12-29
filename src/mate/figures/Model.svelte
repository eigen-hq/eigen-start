<script lang="ts">
  // A figure in 3D. Its picture is there at once; the stage comes after it and
  // takes over, or the picture stays where there is no graphics chip.
  import { onMount } from "svelte";
  import type { Figure } from "./stage.ts";
  import type { State } from "./states.ts";
  let { src, poster, state: doing = "idle", size, hue, look = true, theirs, onready, onfail }: { /** A GLB with a clip per state. */ src: string; poster?: string; state?: State; size: number; hue: number; look?: boolean; /** Somebody brought it: no names to rely on. */ theirs?: { vrm: boolean }; onready?: (f: Figure | null) => void; onfail?: () => void } = $props();
  let el = $state<HTMLCanvasElement>(), it = $state.raw<Figure>();
  onMount(() => {
    let gone = false;
    void import("./stage.ts").then(async (s) => {
      if (s.software() && !theirs) return; // fur is too much without a chip, a plain model is not
      const f = await s.perform(el!, src, size, hue, theirs);
      if (gone) return f.drop();
      f.state(doing);
      f.look(look);
      it = f;
      onready?.(f);
    }).catch(() => gone || onfail?.());
    return () => ((gone = true), it?.drop(), onready?.(null));
  });
  $effect(() => it?.state(doing));
  $effect(() => it?.tint(hue));
  $effect(() => it?.look(look));
</script>

<span class="model" class:live={!!it}>
  <i class="shade"></i>
  {#if poster && !it}<img src={poster} alt="" draggable="false" />{/if}
  <canvas bind:this={el}></canvas>
</span>

<style>
  .model { position: relative; display: block; width: var(--bs); height: var(--bs); --up: 0; --off: 0px; }
  /* Larger than its place, for raised arms: ROOM in stage.ts. */
  canvas, img { position: absolute; inset: -18%; width: 136%; height: 136%; pointer-events: none; }
  /* Without a graphics chip the picture stays, and breathes. */
  img { transform-origin: 50% 86%; animation: breathe 3.6s ease-in-out infinite; }
  @keyframes breathe { 50% { transform: scale(0.985, 1.02); } }
  @media (prefers-reduced-motion: reduce) { img { animation: none; } }
  canvas { visibility: hidden; }
  .live canvas { visibility: visible; }
  .shade { position: absolute; left: 14%; right: 14%; bottom: 1%; height: 13%; border-radius: 50%; background: radial-gradient(closest-side, rgb(20 14 40 / 0.42), rgb(20 14 40 / 0.16) 55%, transparent); transform: translateX(var(--off)) scale(calc(1 - var(--up) * 0.45)); opacity: calc(1 - var(--up) * 0.8); }
</style>
