<script lang="ts">
  // What the assistant looks like: every figure alive, each colour a press away.
  import { m } from "../lib/words/mate.ts";
  import Buddy from "./Buddy.svelte";
  import { figure, HUES, KINDS, type Hue } from "./figures/figure.svelte.ts";
  let { group = "figure" }: { group?: string } = $props();
  const hues = Object.keys(HUES) as Hue[];
</script>

<div class="dress">
  <div class="figs" role="radiogroup" aria-label={m.figure.title}>{#each KINDS as k (k)}<label><input type="radio" name={group} checked={figure.chosen && figure.kind === k} onchange={() => figure.set({ kind: k })} /><span class="fig"><Buddy kind={k} size={84} mood={figure.chosen && figure.kind === k ? "hello" : "neutral"} look /><b>{m.figure.kinds[k]}</b></span></label>{/each}</div>
  <div class="hues" role="radiogroup" aria-label={m.figure.hue}>{#each hues as h (h)}<label title={m.figure.hues[h]}><input type="radio" name={`${group}-hue`} aria-label={m.figure.hues[h]} checked={figure.hue === h} onchange={() => figure.set({ hue: h })} /><i style:--hue={HUES[h]}></i></label>{/each}</div>
</div>
