<script lang="ts">
  // The feast around a figure, the same for every kind of it: a thing to each
  // side, and something in the air. What hangs is on the left: the palette is on the right.
  import { manner, picture } from "./figures/feasts.ts";
  import { owns } from "./figures/own.svelte.ts";
  const now = $derived(owns.feasts.filter(picture)), air = $derived(now.map((n) => manner(n).air).find(Boolean));
</script>

{#if air}{#key air}<span class="air {air}">{#each { length: 12 } as _, i (i)}<i></i>{/each}</span>{/key}{/if}
{#each now as n, i (n)}<span class="fest" class:left={manner(n).hangs || (i > 0 && !manner(now[0]!).hangs)} class:hangs={manner(n).hangs} class:glows={manner(n).glows}><img src={picture(n)} alt="" draggable="false" /></span>{/each}
