<script lang="ts">
  // The first page: the greeting and the person's apps, as many as fit.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import { w } from "../lib/words/index.ts";
  import Greeting from "./Greeting.svelte";
  import Plus from "./Plus.svelte";
  import { front } from "./shelf.ts";
  import Tile from "./Tile.svelte";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), all = $derived(s.items);
  const few = $derived(all.length > 0 && all.length <= 6);
  // Two and four stand in pairs, in the middle.
  const two = $derived(few && [2, 4].includes(all.length + (s.guest ? 0 : 1)));
  // Twelve places: with more apps than that the last two are the folder and the plus.
  const list = $derived(front(all, s.often, s.guest ? 12 : 10, (a) => s.isNew(a) || !!s.waitsIn(a))), rest = $derived(all.filter((a) => !list.includes(a)));
</script>

{#if !ui.phone}<div class="gr"><Greeting {ui} /></div>{/if}
{#if !all.length}
  {#if s.ai}<div class="tries">{#each w.home.tries as t (t)}<button class="b" onclick={() => ui.ask(t)}>{t}</button>{/each}</div>{/if}
{:else}
  <div class="aps" class:few class:two style:--n={list.length}>
    {#each list as app, i (app.name)}<Tile {ui} {app} {i} wide={few} />{/each}
    {#if rest.length}
      <button class="ap fold" style:--i={list.length} onclick={() => ui.go("all")}>
        <span class="tile" style:--ts="var(--ai)">{#each rest.slice(0, 9) as a (a.name)}<AppIcon title={a.label} mark={a.mark} size="calc(var(--ai) * .2)" />{/each}</span><span>{w.home.all(all.length)}</span>
      </button>
    {/if}
    {#if !s.guest}<Plus {ui} i={list.length + 1} wide={few} />{/if}
  </div>
{/if}
{#if s.guest}<p class="ask-anna">{w.home.guestAsk(s.who.outside?.invitedBy ?? "")}</p>{/if}
