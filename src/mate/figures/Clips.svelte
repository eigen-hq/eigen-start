<script lang="ts">
  // A figure the AI made from a picture or a few words, alive in its films.
  import type { Frame } from "./keyer.ts";
  import { pull, type Own } from "./own.svelte.ts";
  import { Player } from "./player.ts";
  import { stills } from "./rig.ts";
  import { nearest, type State } from "./states.ts";
  let { f, state: is = "idle", size = 40, still = false, show = "" }: { f: Own; state?: State; size?: number; still?: boolean; /** One thing it does, at once. */ show?: string } = $props();
  let canvas = $state<HTMLCanvasElement>(), frame = $state.raw<Frame>({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }), player = $state.raw<Player>();
  const ready = $derived(f.scenes.filter((s) => s.state === "ready"));
  const extras = $derived(ready.filter((s) => s.now && (s.wish || s.season)).map((s) => s.name).join(" "));
  const want = $derived(nearest(is, (s) => ready.some((x) => x.name === s)));
  // The figure fills its place, however much air its picture has, and stands on the ground.
  const scale = $derived(Math.min(1.9, 0.96 / Math.max(frame.w, frame.h))), dots = $derived(Math.min(720, Math.round(size * scale * Math.min(2, devicePixelRatio))));
  const id = $derived(f.id), back = $derived(f.back ?? "#00B140"), pose = $derived(f.still);
  $effect(() => {
    if (!canvas || !pose) return;
    const of = id, p = new Player(canvas, back, (name) => pull(of, name), (x) => (frame = x));
    void p.pose(pose).catch(() => undefined);
    player = p;
    return () => p.end();
  });
  $effect(() => {
    if (player && !still && !stills() && ready.length) player.set(want, size > 90 && extras ? extras.split(" ") : []);
  });
  $effect(() => {
    void dots;
    player?.redraw();
  });
  $effect(() => {
    if (show) player?.show(show);
  });
</script>

<span class="clips" style:--k={scale} style:--x={`${(0.5 - frame.x - frame.w / 2) * 100}%`} style:--y={`${(1 - frame.y - frame.h) * 100}%`} style:--w={`${frame.w * scale * 100}%`}>
  <i class="ground"></i><canvas bind:this={canvas} width={dots} height={dots}></canvas>
</span>
