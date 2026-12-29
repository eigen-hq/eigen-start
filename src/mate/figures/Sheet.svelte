<script lang="ts">
  // A pet as Codex keeps it: a sheet of small pictures, a row for each thing it does.
  import { pull, type Own } from "./own.svelte.ts";
  import { stills } from "./rig.ts";
  import { type State } from "./states.ts";
  let { f, state: is = "idle", size = 40, still = false }: { f: Own; state?: State; size?: number; still?: boolean } = $props();
  const W = 192, H = 208, even = (n: number, ms: number, last: number) => [...Array<number>(n - 1).fill(ms), last];
  /** The row, how long each of its pictures shows, and the pause before it begins again. */
  const ROWS: Record<State, [number, number[], number]> = {
    idle: [0, [280, 110, 110, 140, 140, 320], 900], sleep: [0, [900, 500, 500, 600, 600, 1200], 1200],
    hello: [3, even(4, 140, 280), 500], happy: [4, even(5, 140, 280), 200], wow: [4, even(5, 140, 280), 700], sorry: [5, even(8, 140, 240), 1500],
    ask: [6, even(6, 150, 260), 700], listen: [6, even(6, 150, 260), 300], work: [7, even(6, 120, 220), 0], think: [8, even(6, 150, 280), 400],
  };
  let canvas = $state<HTMLCanvasElement>(), sheet = $state.raw<ImageBitmap>();
  const id = $derived(f.id), file = $derived(f.file ?? "figure"), dots = $derived(Math.round(size * Math.min(2, devicePixelRatio)));
  $effect(() => {
    let gone = false;
    void pull(id, file).then(createImageBitmap).then((b) => (gone ? b.close() : (sheet = b))).catch(() => undefined);
    return () => (gone = true);
  });
  $effect(() => {
    const c = canvas?.getContext("2d");
    if (!c || !sheet) return;
    const [row, times, pause] = ROWS[is], s = sheet, k = dots / H, w = W * k;
    let i = 0, timer = 0, seen = true;
    const next = () => {
      clearTimeout(timer);
      c.clearRect(0, 0, dots, dots);
      c.imageSmoothingQuality = "high";
      c.drawImage(s, i * W, row * H, W, H, (dots - w) / 2, 0, w, dots);
      if (still || stills() || !seen) return;
      const last = i === times.length - 1;
      timer = window.setTimeout(next, times[i]! + (last ? pause : 0));
      i = last ? 0 : i + 1;
    };
    next();
    const eye = new IntersectionObserver(([e]) => ((seen = e!.isIntersecting), seen && next()));
    eye.observe(canvas!);
    return () => (clearTimeout(timer), eye.disconnect());
  });
</script>

<canvas class="sheeted" bind:this={canvas} width={dots} height={dots}></canvas>
