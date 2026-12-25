<script lang="ts">
  // The page on the person's phone: they point its camera at the code.
  import Mark from "@cell/ui/Mark.svelte";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { onDay } from "../lib/dates.ts";
  import { qr } from "@cell/ui/qr";
  import { w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), code = qr(location.origin + "/phone");
  const path = code?.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("") ?? "";
  $effect(() => {
    if (!s.signIn) void s.readMe().catch(ui.oops);
  });
  const phone = $derived(s.signIn?.phones.at(-1));
</script>

<div class="tx"><h1>{w.phone.h}</h1><p>{s.ai ? w.phone.pAi : w.phone.p}</p></div>
<div class="tel big"><div class="qr">{#if s.ai}<Mascot mood="happy" size={74} />{:else}<Mark size={40} />{/if}
  {#if code}<svg viewBox="-2 -2 {code.length + 4} {code.length + 4}" role="img" aria-label={w.phone.qr} shape-rendering="crispEdges"><path d={path} /></svg>{/if}<small>{w.hello(new Date().getHours(), s.name)}</small></div></div>
<div class="tx two">
  {#if s.signIn}
    <h2>{w.phone.codes}</h2><p>{#if phone}<b>{phone.name}</b>, {w.phone.since(onDay(phone.added))}{:else}{w.phone.noCodes}{/if}</p>
    <div class="bts"><a class="b" href="/me?change=phone">{phone ? w.phone.new : w.phone.add}</a>{#if phone && s.ai}<button class="b" onclick={() => ui.ask(w.phone.lostAsk)}>{w.phone.lost}</button>{/if}</div>
  {/if}
</div>
