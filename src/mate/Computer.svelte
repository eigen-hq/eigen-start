<script lang="ts">
  // The assistant's computer: what it does right now on its screen, how it
  // got there below, and the files of the conversation.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { story, type Told } from "../lib/looking.ts";
  import { w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import File from "./File.svelte";
  import Glance from "./Glance.svelte";
  let { d }: { d: Desk } = $props();
  const c = $derived(d.conversation), busy = $derived(!!c?.busy || (!!d.pending && !d.pending.error));
  const all = $derived(c ? [...c.past, ...(c.now ? [c.now] : [])] : []);
  // The last turn that did something, or the one whose steps they asked for.
  const turn = $derived(d.turn >= 0 ? all[d.turn] : busy ? c?.now : (all.findLast((x) => x.steps.some((s) => s.kind === "call")) ?? all.at(-1)));
  const steps = $derived(story(turn?.steps ?? [], d.label));
  const now = $derived(busy ? (steps.findLast((s) => s.state === "now") ?? null) : null);
  const app = $derived(now?.app ? d.item(now.app) : undefined);
  const live = $derived(busy && !!c?.screen);
  const says = $derived(now ? now.now : busy ? w.talk.thinking : c?.t?.stopped ? m.computer.stopped : c?.t?.phase === "Failed" ? m.computer.failed : c?.t && steps.length ? m.computer.done : m.computer.idle);
  /** The files it named and those they gave it, each once, the newest first. */
  const files = $derived.by(() => {
    const names = all.flatMap((x) => [...(x.from?.files.map((f) => f.name) ?? []), ...[...(x.outcome?.text ?? "").matchAll(/\]\(files\/([^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)\)/g)].flatMap((f) => { try { return decodeURIComponent(f[1]!); } catch { return []; } })]);
    return [...new Set(names.reverse())];
  });
  let list = $state<HTMLElement>();
  $effect(() => {
    void steps.length;
    if (busy) list?.scrollTo({ top: list.scrollHeight });
  });
</script>

{#snippet step(s: Told)}
  {@const a = s.app ? d.item(s.app) : undefined}
  <li class={s.state}><span class="ic">{#if a}<AppIcon title={a.label} mark={a.mark} size={22} />{:else if s.state === "now"}<i class="run"></i>{:else}<Icon name={s.state === "failed" ? "x" : "check"} size={14} />{/if}</span><span><b>{s.state === "now" ? s.now : s.did}</b>{#if s.about}<small>{s.about}</small>{/if}{#if s.state === "failed"}<small>{m.computer.failed}</small>{/if}</span></li>
{/snippet}

<aside class="side" aria-label={m.computer.title(d.name)}>
  <div class="mach" class:busy class:live>
    <div class="peep" aria-hidden="true"><Mascot mood={busy ? "think" : d.mood} size={72} look={!busy} /></div>
    <div class="lid">
      <div class="glass">
        {#if c}{#key c.name}<Glance on={live} name={d.name}><div class="wall">{#if app}<AppIcon title={app.label} mark={app.mark} size={44} />{/if}<p>{says}</p>{#if now?.about}<small>{now.about}</small>{/if}</div></Glance>{/key}
        {:else}<div class="wall"><p>{says}</p></div>{/if}
        {#if live}<span class="lv"><i class="dot bad"></i>{m.computer.live}</span><button class="ib large" aria-label={w.screen.title(d.name)} title={m.computer.large} onclick={d.watch}><Icon name="full" size={16} /></button>{/if}
      </div>
    </div>
    <div class="base" aria-hidden="true"><i class:busy></i></div>
  </div>
  {#if live}<div class="bts"><button class="b" onclick={d.watch}><Icon name="desktop" size={16} />{w.screen.take}</button></div>{/if}
  <div class="under" bind:this={list}>
    {#if steps.length}<section><h2>{m.computer.steps}{#if d.turn >= 0 && turn?.from}<small>{turn.from.text}</small>{/if}</h2><ol>{#each steps as s, i (i)}{@render step(s)}{/each}</ol></section>{/if}
    {#if files.length}<section><h2>{m.computer.files}</h2><ul class="fls">{#each files as name (name)}<li><File {d} {name} /></li>{/each}</ul></section>{/if}
  </div>
</aside>
