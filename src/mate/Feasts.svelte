<script lang="ts">
  // Which feasts the figure joins in. Those of the country are on; the rest
  // is one press away.
  import Icon from "@cell/ui/Icon.svelte";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import { picture } from "./figures/feasts.ts";
  import { owns } from "./figures/own.svelte.ts";
  let { d }: { d: Desk } = $props();
  const t = m.figure.feasts, on = $derived(owns.all?.seasons ?? false);
  let more = $state(false);
  /** Those on when it opened stay in sight when they are switched off. */
  let first = $state.raw<string[]>([]);
  const all = $derived(owns.all?.feasts ?? []);
  $effect(() => {
    if (!first.length && all.length) first = all.filter((f) => f.wanted).map((f) => f.name);
  });
  const seen = $derived(more ? all : all.filter((f) => f.wanted || first.includes(f.name)));
</script>

{#if owns.all}<section class="feasts" aria-label={t.title}>
  <div class="line"><span>{t.title}</span><button class="sw" role="switch" aria-checked={on} aria-label={t.title} onclick={() => void owns.choose({ seasons: !on }).catch(d.oops)}></button></div>
  {#if on}<div class="row">{#each seen as f (f.name)}<button aria-pressed={f.wanted} onclick={() => void owns.feast(f.name, !f.wanted).catch(d.oops)}><img src={picture(f.name)} alt="" /><span>{t.names[f.name] ?? f.name}</span></button>{/each}{#if !more && seen.length < all.length}<button class="more" onclick={() => (more = true)}><Icon name="plus" size={16} /><span>{t.more}</span></button>{/if}</div>{/if}
</section>{/if}
