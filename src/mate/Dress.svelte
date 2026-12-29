<script lang="ts">
  // What the assistant looks like: every figure alive, each colour a press
  // away, and beside them those somebody has of their own.
  import Icon from "@cell/ui/Icon.svelte";
  import { m } from "../lib/words/mate.ts";
  import Buddy from "./Buddy.svelte";
  import type { Desk } from "./desk.svelte.ts";
  import { figure, HUES, KINDS, type Hue } from "./figures/figure.svelte.ts";
  import { owns } from "./figures/own.svelte.ts";
  import type { Kind } from "./figures/rig.ts";
  import Feasts from "./Feasts.svelte";
  import Make from "./Make.svelte";
  import Newborn from "./Newborn.svelte";
  import Tricks from "./Tricks.svelte";
  let { d, group = "figure" }: { d: Desk; group?: string } = $props();
  const hues = Object.keys(HUES) as Hue[];
  /** The one looked at: a figure of theirs that is not done shows how far it is. */
  let at = $state(""), making = $state(false);
  const own = $derived(owns.list.find((f) => f.id === at) ?? owns.worn);
  const is = (k: Kind) => !making && !own && figure.kind === k;
  const take = (k: Kind) => ((making = false), (at = ""), void figure.set({ kind: k }).catch(d.oops));
  function wear(id: string) {
    making = false;
    at = id;
    if (owns.list.find((f) => f.id === id)?.state === "ready") void owns.choose({ own: id }).catch(d.oops);
  }
  let row = $state<HTMLElement>();
  $effect(() => {
    void [own?.id, making];
    const x = row?.querySelector<HTMLElement>(making ? ".plus" : "label:has(:checked)");
    if (row && x) row.scrollLeft = x.offsetLeft - (row.clientWidth - x.offsetWidth) / 2;
  });
  $effect(() => void owns.read().catch(() => undefined));
</script>

<div class="dress">
  <div class="figs" bind:this={row} role="radiogroup" aria-label={m.figure.title}>
    {#each KINDS as k (k)}<label><input type="radio" name={group} checked={is(k)} onchange={() => take(k)} /><span class="fig"><Buddy kind={k} size={84} mood={is(k) ? "hello" : "neutral"} look festive={is(k)} /><b>{m.figure.kinds[k]}</b></span></label>{/each}
    {#each owns.list as f (f.id)}<label><input type="radio" name={group} checked={!making && own?.id === f.id} onchange={() => wear(f.id)} /><span class="fig">{#if f.state === "ready"}<Buddy own={f} size={84} mood={!making && own?.id === f.id ? "hello" : "neutral"} festive={!making && own?.id === f.id} />{:else}<Newborn {f} size={84} />{/if}<b>{f.state === "making" ? m.figure.own.making : f.name || m.figure.own.make}</b></span></label>{/each}
    <button class="fig plus" aria-expanded={making} onclick={() => (making = !making)}><span><Icon name="plus" size={26} /></span><b>{m.figure.own.make}</b></button>
  </div>
  {#if making}<Make {d} ondone={(f) => (making = false, at = f.id)} />
  {:else if own}<Tricks {d} f={own} />
  {:else if figure.kind !== "face"}<div class="hues" role="radiogroup" aria-label={m.figure.hue}>{#each hues as h (h)}<label title={m.figure.hues[h]}><input type="radio" name={`${group}-hue`} aria-label={m.figure.hues[h]} checked={figure.hue === h} onchange={() => void figure.set({ hue: h }).catch(d.oops)} /><i style:--hue={HUES[h]}></i></label>{/each}</div>{/if}
  {#if !making}<Feasts {d} />{/if}
</div>
