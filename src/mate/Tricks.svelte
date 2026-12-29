<script lang="ts">
  // One figure of theirs: how far it is, what it does now and then, and more
  // of that for the asking.
  import Icon from "@cell/ui/Icon.svelte";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import { owns, type Own } from "./figures/own.svelte.ts";
  import Newborn from "./Newborn.svelte";
  import Sure from "./Sure.svelte";
  let { d, f }: { d: Desk; f: Own } = $props();
  const t = m.figure.own, extras = $derived(f.scenes.filter((s) => s.wish || s.season));
  const step = $derived(f.still && f.still !== "source" ? 1 : 0);
  let wish = $state("");
  const ideas = $derived(t.ideas.filter((i) => !extras.some((s) => s.wish === i)).slice(0, d.phone ? 2 : 3));
  const what = (s: Own["scenes"][number]) => s.wish || t.season[s.season!] || s.season!;
  const learn = (text: string) => {
    if (!text.trim()) return;
    wish = "";
    void owns.wish(f.id, text.trim()).catch((e: unknown) => ((wish = text), d.oops(e)));
  };
  const remove = () => void owns.remove(f.id).catch(d.oops);
</script>

{#if f.state === "making"}
  <div class="coming" role="status"><Newborn {f} size={d.phone ? 120 : 168} />
    <div><ol>{#each t.steps as s, i (i)}<li class:done={i < step} class:on={i === step}>{#if i < step}<Icon name="check" size={16} />{:else if i === step}<i class="run"></i>{:else}<i class="dot0"></i>{/if}{s}</li>{/each}</ol><small>{t.wait}</small></div></div>
{:else if f.state === "failed"}
  <div class="coming" role="alert"><Newborn {f} size={96} /><div><b>{t.failed}</b><p>{f.why}</p><div class="bts"><button class="b p" onclick={() => void owns.retry(f.id).catch(d.oops)}>{t.again}</button><Sure label={t.remove} sure={t.sure} onsure={remove} /></div></div></div>
{:else}
  <div class="tricks">
    {#if f.kind === "made"}
      {#if extras.length}<h4>{t.does}</h4><ul>{#each extras as s (s.name)}<li class:soon={s.state === "making"} class:bad={s.state === "failed"} title={s.why}>{#if s.state === "making"}<i class="run"></i>{:else if s.state === "ready" && s.now}<button class="see" onclick={() => (d.trick = "", queueMicrotask(() => (d.trick = s.name)))}>{what(s)}</button>{/if}{#if s.state !== "ready" || !s.now}<span>{what(s)}</span>{/if}<button class="ib" aria-label={t.unwish(what(s))} title={t.unwish(what(s))} onclick={() => void owns.unwish(f.id, s.name).catch(d.oops)}><Icon name="x" size={14} /></button></li>{/each}</ul>{/if}
      <form onsubmit={(e) => (e.preventDefault(), learn(wish))}><input type="text" maxlength="300" bind:value={wish} aria-label={t.wish} placeholder={t.wish} disabled={!owns.all?.canMake} />{#if wish.trim()}<button class="b p">{t.add}</button>{/if}</form>
      {#if owns.all?.canMake}<div class="hint">{#each ideas as i (i)}<button onclick={() => learn(i)}>{i}</button>{/each}</div>{:else}<small>{owns.all?.cannotWhy}</small>{/if}
      <div class="line"><span>{t.seasons}</span><button class="sw" role="switch" aria-checked={owns.all?.seasons} aria-label={t.seasons} onclick={() => void owns.choose({ seasons: !owns.all?.seasons }).catch(d.oops)}></button></div>
    {/if}
    <div class="end"><Sure label={t.remove} sure={t.sure} onsure={remove} /></div>
  </div>
{/if}
