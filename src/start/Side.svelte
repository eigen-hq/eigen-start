<script lang="ts">
  // Beside the conversation: what runs for the person and what they asked
  // before; while they search, where the hits lie.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { w } from "../lib/words/index.ts";
  import type { Talk } from "./talks.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w);
  const going = (t: Talk) => t.st === "run" || t.st === "later" || t.st === "wait";
  const open = $derived(s.talks.filter(going)), old = $derived(s.talks.filter((t) => !going(t)));
  let all = $state(false);
</script>

{#snippet row(t: Talk)}
  <div class="th" class:on={t.id === ui.talk}><button onclick={() => ui.open(t.id)} aria-current={t.id === ui.talk ? "true" : undefined}><b>{t.title}</b><small class={t.st}>{#if t.st === "run"}<i class="dot run"></i>{:else if t.st === "wait"}<i class="dot warn"></i>{:else if t.st === "later"}<Icon name="clock" size={12} />{/if}{t.when}</small></button></div>
{/snippet}

{#if ui.mode === "hits"}
  {#if ui.places.length > 1}
    <h2>{w.hits.in}</h2>
    <button class="fl" aria-pressed={!ui.only} onclick={() => ui.within("")}><Icon name="apps" size={20} /><span>{w.hits.everywhere}</span><em>{ui.places.reduce((n, [, m]) => n + m, 0)}</em></button>
    {#each ui.places.filter(([p]) => p) as [p, n] (p)}
      {@const a = s.item(p)}
      <button class="fl" aria-pressed={ui.only === p} onclick={() => ui.within(p)}><AppIcon title={a?.label ?? p} mark={a?.mark} size={22} /><span>{a?.label ?? p}</span><em>{n}</em></button>
    {/each}
  {/if}
{:else}
  {#if ui.mode === "talk" || ui.mode === "read"}<button class="nwq" onclick={ui.fresh}><Icon name="write" size={16} />{w.side.fresh}</button>{/if}
  {#if open.length || s.later.length}
    <h2>{w.side.running}</h2>
    {#each open as t (t.id)}{@render row(t)}{/each}
    {#each s.later as p (p.id)}
      <div class="th"><button onclick={() => ui.open(p.task)}><b>{p.title}</b><small><Icon name="clock" size={12} />{p.when}</small></button>
        {#if p.released}<button class="stp on" title={w.undo} aria-label={w.undo} onclick={() => s.restore(p.id).catch(ui.oops)}><Icon name="undo" size={14} /></button>
        {:else}<button class="stp" title={w.side.end(p.title)} aria-label={w.side.end(p.title)} onclick={() => s.release(p.id).catch(ui.oops)}><Icon name="x" size={14} /></button>{/if}</div>
    {/each}
  {/if}
  {#if old.length}
    <h2>{w.side.talks}</h2>
    {#each all ? old : old.slice(0, 6) as t (t.id)}{@render row(t)}{/each}
    {#if old.length > 6 && !all}<button class="nwq" onclick={() => (all = true)}>{w.talk.more}</button>{/if}
  {/if}
  {#if !s.talks.length && !s.later.length}<p class="none">{w.side.none}</p>{/if}
{/if}
