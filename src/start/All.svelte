<script lang="ts">
  // Every app, by what one does with it.
  import Icon from "@cell/ui/Icon.svelte";
  import { w } from "../lib/words/index.ts";
  import Plus from "./Plus.svelte";
  import { groups } from "./shelf.ts";
  import Tile from "./Tile.svelte";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const parts = $derived(groups.map((g) => ({ g, l: ui.w.items.filter((a) => a.group === g) })).filter((x) => x.l.length));
</script>

<div class="scroll">
  <div class="top"><h2>{w.all.title}</h2><p>{w.all.sub(ui.w.apps.length)}</p></div>
  <div class="secs">
    {#each parts as { g, l }, n (g)}
      {@const last = n === parts.length - 1}
      <section style:--n={l.length + (last ? 1 : 0)}><h3>{w.groups[g]}</h3><div class="grid">{#each l as app, i (app.name)}<Tile {ui} {app} {i} />{/each}{#if last}<Plus {ui} i={l.length} />{/if}</div></section>
    {/each}
  </div>
</div>
{#if !ui.phone}<button class="xx" aria-label={w.close} onclick={ui.home}><Icon name="x" size={18} /></button>{/if}
