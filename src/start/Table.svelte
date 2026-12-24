<script lang="ts">
  // What lies on the table: the person's computers, their phone, one more.
  import Laptop from "../ds/Laptop.svelte";
  import { w } from "../lib/words/index.ts";
  import { kind, says, title } from "./computers.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w);
</script>

{#each s.devices as d (d.id)}
  {@const k = kind(d)}
  <button class="dv" aria-pressed={ui.view === "back" && ui.dev === d.id} onclick={() => ui.device(d.id)}>
    <Laptop kind={k} /><span><b>{title(d)}</b><small>{#if k === "todo" || k === "lost"}<i class="dot {k === 'todo' ? 'warn' : 'bad'}"></i>{/if}{k === "good" && s.isHere(d) ? w.computer.here : says(d)}</small></span>
  </button>
{/each}
<button class="dv" aria-pressed={ui.view === "mob"} onclick={() => ui.go("mob")}><span class="tel sm"><i></i></span><span><b>{w.computer.phone}</b><small>{w.computer.phoneWhy}</small></span></button>
{#if s.devices.length && s.computers?.enabled}
  <button class="dv" aria-pressed={ui.view === "back" && ui.dev === "new"} onclick={() => ui.device("new")}><Laptop kind="none" plus /><span><b>{w.computer.another}</b><small>{w.computer.connectShort}</small></span></button>
{/if}
