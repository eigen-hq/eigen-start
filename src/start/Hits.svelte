<script lang="ts">
  // What the line found: apps, what lies in them, and what the agent can do
  // about it, each one Enter away.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { say } from "@cell/ui/keyboard";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { ago } from "../lib/dates.ts";
  import { marked } from "../lib/marked.ts";
  import { w } from "../lib/words/index.ts";
  import type { Ui, Hit } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const q = $derived(ui.q.trim());
  $effect(() => {
    if (!ui.looking && !ui.asking && q.length > 1) say(ui.hits.length ? w.hits.count(ui.hits.length) : w.hits.none);
  });
  const go = (h: Hit) => (h.kind === "app" ? (h.app.state ? "" : w.open) : h.kind === "inside" ? w.open : h.kind === "doc" ? (h.doc.ref ? w.open : w.hits.read) : h.kind === "ask" ? w.hits.ask : w.hits.request);
  const sub = (h: Hit & { kind: "doc" }) => [h.doc.app ? (ui.w.label(h.doc.app) || h.doc.app) : h.doc.mine ? w.hits.mine : w.hits.from(h.doc.ownerName ?? h.doc.owner), h.doc.kind ? w.hits.kinds[h.doc.kind] : "", ago(h.doc.updatedAt)].filter(Boolean).join(" | ");
</script>

{#snippet hl(text: string)}{#each marked(text, q) as x, i (i)}{#if x.hit}<mark>{x.v}</mark>{:else}{x.v}{/if}{/each}{/snippet}

<h1 class="vh">{w.hits.list}</h1>
{#if ui.hits.length}
  <div class="hits" id="hits" role="listbox" aria-label={w.hits.list}>
    {#each ui.hits as h, i (h.key)}
      <button class="hit" id="hit-{i}" role="option" tabindex="-1" aria-selected={i === ui.sel} data-key={h.key} onclick={(e) => ui.take(h, e.currentTarget)} onpointermove={() => (ui.sel = i)}>
        {#if h.kind === "app" || h.kind === "closed"}<AppIcon title={h.app.label} mark={h.app.mark} class={h.kind === "closed" ? "ask" : h.app.state} size={40} /><span><b>{@render hl(h.app.label)}</b><small>{#if h.kind === "closed"}{w.hits.closed}{:else if h.app.note}{h.app.note}{:else}{@render hl([h.app.product, h.app.use].filter(Boolean).join(" | "))}{/if}</small></span>
        {:else if h.kind === "doc"}
          {@const a = h.doc.app ? ui.w.item(h.doc.app) : undefined}
          {#if h.doc.app}<AppIcon title={a?.label ?? h.doc.app} mark={a?.mark} size={40} />{:else}<span class="ic0"><Icon name="write" size={20} /></span>{/if}<span><b>{@render hl(h.doc.title)}</b><small>{sub(h)}</small>{#if h.doc.snippet}<small class="x">{@render hl(h.doc.snippet)}</small>{/if}</span>
        {:else if h.kind === "inside"}<AppIcon title={h.app.label} mark={h.app.mark} size={40} /><span><b>{@render hl(h.title)}</b><small>{@render hl([h.app.label, h.text].filter(Boolean).join(" | "))}</small></span>
        {:else if h.kind === "ask"}<span class="ic0"><Mascot size={26} /></span><span><b>{h.text}</b><small>{ui.w.ai ? w.hits.askWhy : w.hits.askLater}</small></span>
        {:else}<span class="ic0"><Icon name="plus" size={20} /></span><span><b>{w.hits.new(h.text)}</b><small>{w.hits.noneNew}</small></span>{/if}
        {#if go(h)}<em>{go(h)}{#if !ui.phone}<kbd aria-hidden="true">↵</kbd>{/if}</em>{/if}
      </button>
    {/each}
  </div>
{/if}
{#if ui.looking || ui.asking}<p class="lookup">{w.hits.looking}</p>
{:else if ui.silent.length}<p class="lookup">{w.hits.silent(ui.silent)}</p>
{:else if !ui.hits.length}<div class="st0"><h2>{w.hits.none}</h2><p>{w.hits.noneWhy}</p></div>{/if}
