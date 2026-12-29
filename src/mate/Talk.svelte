<script lang="ts">
  // A conversation: their words on the right, the assistant's as plain text
  // with room for tables and pictures. How it got there is one press away.
  import Icon from "@cell/ui/Icon.svelte";
  import { say } from "@cell/ui/keyboard";
  import { aloud } from "../lib/aloud.svelte.ts";
  import { ago } from "../lib/dates.ts";
  import { fault } from "../lib/fault.ts";
  import { story } from "../lib/looking.ts";
  import { plain } from "../lib/prose.ts";
  import Prose from "../lib/Prose.svelte";
  import { w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import { pictured, read, take } from "../start/own.svelte.ts";
  import { short } from "../start/talks.ts";
  import Buddy from "./Buddy.svelte";
  import { untrack } from "svelte";
  import Composer from "./Composer.svelte";
  import type { Desk } from "./desk.svelte.ts";
  let { d }: { d: Desk } = $props();
  const c = $derived(d.conversation), t = $derived(c?.t ?? null);
  const live = $derived(t?.phase === "Running");
  $effect(() => {
    if (live && c) return c.listen();
  });

  // What comes shows at the end, unless they read further up.
  let box = $state<HTMLElement>(), low = $state(true), shown = "";
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const moved = $derived([c?.name, d.pending?.text, c?.words, c?.heard.text, c?.trail.now?.now, c?.next.length, c?.sent.length, t?.phase, c?.question?.id].join("|"));
  const down = (smooth = !still()) => box?.scrollTo({ top: box.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  $effect(() => {
    void moved;
    const first = !!c?.t && shown !== c.name;
    if (first) (shown = c.name), (low = true);
    if (low) down(!first && !still());
  });
  const scrolled = () => box && (low = box.scrollHeight - box.scrollTop - box.clientHeight < 90);

  // Whoever listens hears that it thinks and what came of it.
  let was = { id: "", busy: false }, glad = $state(0);
  $effect(() => {
    const now = { id: c?.name ?? "", busy: !!d.pending || !!c?.busy };
    if (now.busy && !was.busy) say(w.talk.thinking);
    else if (!now.busy && was.busy && t && (!was.id || was.id === now.id)) t.phase === "Succeeded" && !t.stopped && untrack(() => glad++), say(t.stopped ? w.talk.stopped : t.phase === "Failed" ? w.talk.failed : short(plain(c!.words, true), 600));
    if (now.busy || t) was = now;
  });
  $effect(() => {
    void [c?.name, c?.busy];
    return () => aloud.stop();
  });

  /** New words come up in the same place: whoever reads or measures them keeps hold of it. */
  const rises = (el: HTMLElement, _: string) => ({ update: () => void (still() || el.animate([{ opacity: 0, transform: "translateY(0.625rem)" }, {}], { duration: 350, easing: "ease-out" })) });

  const onfile = (name: string) => void d.doing(take(name)), onopen = (name: string) => void d.doing(read(name));
  let copied = $state("");
  async function copy(text: string) {
    await navigator.clipboard.writeText(plain(text, true));
    copied = text;
    say(w.talk.copied);
    setTimeout(() => copied === text && (copied = ""), 1600);
  }
  const how = (i: number) => {
    d.turn = i;
    d.beside = true;
  };
  const count = (steps: Parameters<typeof story>[0]) => story(steps, d.label).length;
</script>

{#snippet q(text: string, files: string[] = [])}<div class="q"><h2 class="vh">{w.talk.you}</h2>{text}{#each files as f, i (i)}<span class="gave"><Icon name="clip" size={14} />{f}</span>{/each}</div>{/snippet}
{#snippet words(text: string)}<Prose {text} leads={d.leads} {onfile} {onopen} onpicture={pictured} onscreen={d.watch} />{/snippet}
{#snippet acts(text: string, i: number, steps: number, at = "")}
  <div class="acts">
    {#if text}<button class="ib" aria-label={copied === text ? w.talk.copied : w.talk.copy} title={w.talk.copy} onclick={() => copy(text)}><Icon name={copied === text ? "check" : "copy"} size={16} /></button>
      {#if aloud.can}{@const on = aloud.now === text}<button class="ib" aria-label={on ? w.talk.hush : w.talk.aloud} title={on ? w.talk.hush : w.talk.aloud} onclick={() => (on ? aloud.stop() : aloud.read(text, true))}><Icon name={on ? "stop" : "sound"} size={16} /></button>{/if}{/if}
    {#if steps}<button class="stps" onclick={() => how(i)}><Icon name="laptop" size={16} />{m.steps(steps)}</button>{/if}
    {#if at}<small>{ago(at)}</small>{/if}
  </div>
{/snippet}
{#snippet error(e: unknown, again: () => void)}{@const f = fault(e)}<div class="a" role="alert"><p><b>{f.title}</b></p><p>{f.why}</p><button class="b" onclick={again}>{w.fail.again}</button></div>{/snippet}
{#snippet buddy()}<Buddy mood={d.pending ? "think" : d.mood} size={60} look={!d.busy} cheers={glad} />{/snippet}
{#snippet thinks(text: string)}<div class="does">{@render buddy()}<p class="agentv" use:rises={text}>{text}</p></div>{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="thread" role="region" aria-label={w.talk.here} tabindex="0" bind:this={box} onscroll={scrolled} onloadcapture={() => low && down(false)}>
  <div class="col">
    {#if d.pending}
      {@const p = d.pending}{@render q(p.text, p.files)}
      {#if p.error}{@render error(p.error, () => void d.begin(p.text, p.files))}{:else}<div class="a">{@render thinks(w.talk.thinking)}</div>{/if}
    {:else if c && t}
      {#each c.past as turn, i (i)}
        {#if turn.from}{@render q(turn.from.text, turn.from.files.map((f) => f.name))}{/if}
        {#if turn.outcome}<div class="a"><h2 class="vh">{w.talk.answer}</h2>{@render words(turn.outcome.text)}{@render acts(turn.outcome.text, i, count(turn.steps))}</div>{/if}
      {/each}
      {#if c.now?.from}{@render q(c.now.from.text, c.now.from.files.map((f) => f.name))}{:else if !c.past.length && t.input}{@render q(t.input)}{/if}
      {#each [...c.next, ...c.sent.filter((s) => !c.next.includes(s))] as text, i (i)}{@render q(text)}{/each}
      <div class="a">
        <h2 class="vh">{w.talk.answer}</h2>
        {#if c.busy}
          {#if c.heard.text}{@render words(c.heard.text)}{/if}
          {@render thinks(c.waits ? w.talk.waits : c.heard.text ? "" : (c.trail.now?.now ?? w.talk.thinking))}
        {:else}
          {#if c.words}{@render words(c.words)}{:else if t.stopped}<p>{w.talk.stopped}</p>{:else if t.phase === "Failed"}<p>{w.talk.failed}</p>{/if}
          <div class="does">{@render buddy()}{@render acts(c.words, -1, count(c.now?.steps ?? []), t.finishedAt ?? "")}</div>
          {#if c.question}{@const [line, ...rest] = c.question.text.split("\n")}
            <div class="card"><h3>{line}</h3>{#if rest.join("").trim()}<div class="txt"><p>{rest.join("\n").trim()}</p></div>{/if}
              <div class="bts"><button class="b p" onclick={() => void d.doing(c.answer(true))}><Icon name="check" size={16} />{w.talk.proposed}</button><button class="b no" onclick={() => void d.doing(c.answer(false))}>{w.talk.reject}</button></div></div>
          {/if}
          {#if c.more.length}<div class="more">{#each c.more as text, i (i)}<button class="b" onclick={() => void d.say(text)}>{text}</button>{/each}</div>{/if}
        {/if}
      </div>
    {:else if c?.failed}{@render error(c.failed, () => void c.load())}
    {:else}<div class="a" aria-hidden="true"><i class="sk"></i><i class="sk"></i><i class="sk"></i></div>{/if}
  </div>
</div>
<div class="foot">
  {#if !low}<button class="ib down" aria-label={w.talk.here} onclick={() => ((low = true), down())}><Icon name="caret" size={18} /></button>{/if}
  {#if d.can}<Composer {d} place={m.on(d.name)} />{:else if d.stop}<div class="cmp off"><b>{d.stop.title}</b>{#if d.stop.run}<button class="b p" onclick={d.stop.run}>{d.stop.go}</button>{:else if d.stop.go}<a class="b p" href={d.stop.to}>{d.stop.go}</a>{/if}</div>{/if}
</div>
