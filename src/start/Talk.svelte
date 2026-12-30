<script lang="ts">
  // A conversation with the agent: the person's words on the right, the
  // agent's as plain text, and under them only what is needed to go on.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { say } from "@cell/ui/keyboard";
  import { aloud } from "../lib/aloud.svelte.ts";
  import { ago } from "../lib/dates.ts";
  import { fault } from "../lib/fault.ts";
  import type { Seen } from "../lib/looking.ts";
  import { plain } from "../lib/prose.ts";
  import Prose from "../lib/Prose.svelte";
  import { newsOf, said } from "../lib/said.ts";
  import { w } from "../lib/words/index.ts";
  import Proposal from "./Proposal.svelte";
  import { pictured, read, take } from "./own.svelte.ts";
  import { haltedBy, short } from "./talks.ts";
  import { still, type Ui } from "./ui.svelte.ts";

  let { ui }: { ui: Ui } = $props();
  const c = $derived(ui.conversation), t = $derived(c?.t ?? null);

  // The model's words come while it works; so do its steps.
  const live = $derived(!!c && t?.phase === "Running");
  $effect(() => {
    if (live && c) return c.listen();
  });

  // What moves in shows the end of it, unless the person reads further up.
  let box = $state<HTMLElement>(), low = true, first = $state(true);
  const moved = $derived([c?.name, ui.pending?.text, c?.words, c?.heard.text, c?.trail.done.length, c?.next.length, c?.sent.length, t?.phase, t?.proposal?.step, c?.question?.id].join("|"));
  $effect(() => {
    void moved;
    if (box && (low || first)) box.scrollTo({ top: box.scrollHeight, behavior: still() || first ? "auto" : "smooth" });
    if (first && c?.t) first = false;
  });
  const scrolled = () => box && (low = box.scrollHeight - box.scrollTop - box.clientHeight < 80);

  // What holds it up, and the way out for who can end that.
  const own = $derived(ui.w.who.role === "admin" && ui.w.place.console);
  const held = $derived(c?.halted ? haltedBy(c.halted, own ? "" : ui.w.helper) : "");
  const solves = $derived(!!own && !!c?.halted && ["budget", "refused", "credit", "unknown"].includes(c.halted.reason) && new Date(c.halted.until).getTime() > Date.now());
  // Nobody can think about it yet: it waits, and is answered once an AI is connected.
  const noAI = $derived(!ui.w.ai && !c?.own && t?.phase === "Pending");
  $effect(() => {
    if (noAI) say(ui.w.toAI ? w.talk.noAI : w.talk.noAITold);
  });
  $effect(() => {
    if (held) say(held);
  });

  // Said while one is here: that it thinks, and what came of it; for one that is opened, what it is about and where it stands.
  let was = { id: "", busy: false, words: "" };
  $effect(() => {
    const busy = (!!ui.pending && !ui.pending.error) || !!c?.busy, now = { id: ui.talk, busy, words: busy ? "" : (c?.words ?? "") };
    if (busy && !was.busy && !held) say(w.talk.thinking);
    else if (ui.pending?.error) say(fault(ui.pending.error).title);
    else if (!busy && t && (was.busy ? !was.id || was.id === now.id : was.id !== now.id || (was.words && was.words !== now.words))) say([was.busy || was.id === now.id ? "" : /[.?!…]$/.test(ui.about) ? ui.about : `${ui.about}.`, t.stopped ? w.talk.stopped : t.phase === "Failed" ? w.talk.failed : short(plain(c!.words), 600), waits ? w.talk.propose : ""].filter(Boolean).join(" "));
    if (busy || t) was = now;
  });

  const news = (raw: string) => {
    if (newsOf(raw)) return w.talk.news.change;
    const a = /^The problem with (.+?): /.exec(raw)?.[1];
    if (a) return w.talk.news.problem(a);
    const due = /^It is time: ([\s\S]+?) \(promise \d+, /.exec(raw)?.[1];
    return due ? w.talk.news.due(due) : w.talk.news.passed;
  };
  const waits = $derived(!!t?.proposal && !t.proposal.ended && !t.proposal.sent && !c?.busy);
  const todos = $derived((t?.todos ?? []).filter((d) => d.state === "open"));
  const rights = $derived((t?.rights ?? []).filter((r) => r.state === "open"));
  const more = $derived(!c || c.busy || c.asks.length || waits || c.closed ? [] : c.more);
  const at = $derived(c?.now?.outcome?.kind === "answer" ? c.now.outcome.seq : undefined);
  const mine = $derived(t?.ratings?.find((r) => r.at === at));
  let why = $state(""), asksWhy = $state(false);

  const send = (text: string) => ui.say(text);
  const doing = (p: Promise<unknown>) => p.catch((e: unknown) => ui.oops(e));
  // What their own assistant wrote may name files of its own and its sources.
  const onpicture = $derived(c?.own ? pictured : undefined);
  const onfile = $derived(c?.own ? (name: string) => doing(take(name)) : undefined);
  const onopen = $derived(c?.own ? (name: string) => doing(read(name)) : undefined);
  const onscreen = $derived(c?.own ? ui.watch : undefined);
  // It falls silent when they go elsewhere or ask on.
  $effect(() => {
    void [ui.talk, c?.busy];
    return () => aloud.stop();
  });
  async function copy(text: string) {
    await navigator.clipboard.writeText(plain(text, c?.own));
    ui.tell(w.talk.copied);
  }
</script>

{#snippet q(text: string, platform = false, files: string[] = [])}
  {@const x = said(text, platform)}
  {#if x.tap}<p class="tk-n">{x.text}</p>{:else if x.text || files.length}<div class="tk-q"><h2 class="vh">{w.talk.you}</h2>{x.text}{#each files as f, i (i)}<span class="gave"><Icon name="clip" size={14} />{f}</span>{/each}</div>{/if}
{/snippet}
{#snippet dots()}<span class="tk-dots" role="img" aria-label={w.talk.thinking}><i></i><i></i><i></i></span>{/snippet}
{#snippet step(x: Seen, i: number, now = false)}
  {@const app = x.app ? ui.w.item(x.app) : undefined}
  <li style:--i={i}>{#if app}<AppIcon title={app.label} mark={app.mark} size={20} />{:else}<span class="no"><Icon name={now ? "search" : "check"} size={14} /></span>{/if}<span>{now ? x.now : x.did}</span>{#if app && !now}<Icon name="check" size={14} />{/if}</li>
{/snippet}
{#snippet error(e: unknown, again?: () => void)}
  {@const f = fault(e)}
  <div class="tk-a came"><div><p><b>{f.title}</b></p><p>{f.why}</p></div>{#if again}<div class="bts"><button class="b p" onclick={again}>{w.fail.again}</button></div>{/if}{#if f.raw}<details class="how"><summary>{w.fail.details}<Icon name="caret" size={12} /></summary><pre>{f.raw}</pre></details>{/if}</div>
{/snippet}

<div class="tk">
  <h1 class="vh">{ui.about}</h1>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="tk-th" role="region" aria-label={w.talk.here} tabindex="0" bind:this={box} onscroll={scrolled} onloadcapture={() => box && low && box.scrollTo({ top: box.scrollHeight })}>
    {#if ui.pending}
      {@render q(ui.pending.text, false, ui.pending.files)}
      {#if ui.pending.error}{@const { text, files } = ui.pending}{@render error(ui.pending.error, () => ui.ask(text, files))}{:else}<div class="tk-a">{@render dots()}</div>{/if}
    {:else if c && t}
      {#each c.past as turn, i (i)}
        {#if turn.from}{#if turn.from.news}<p class="tk-n">{news(turn.from.text)}</p>{:else}{@render q(turn.from.first ? t.input : turn.from.text, turn.from.platform, turn.from.files.map((f) => f.name))}{/if}{/if}
        {#if turn.outcome}<div class="tk-a"><h2 class="vh">{w.talk.answer}</h2><Prose text={turn.outcome.text} leads={ui.w.leads} {onfile} {onopen} {onpicture} {onscreen} /></div>{/if}
      {/each}
      {#if c.now?.from}{#if c.now.from.news}<p class="tk-n">{news(c.now.from.text)}</p>{:else}{@render q(c.now.from.first ? t.input : c.now.from.text, c.now.from.platform, c.now.from.files.map((f) => f.name))}{/if}
      {:else if !c.past.length && t.input}{@render q(t.input)}{/if}
      {#each [...c.next, ...c.sent.filter((s) => !c.next.includes(s))] as text, i (i)}{@render q(text)}{/each}

      {#if c.busy}
        <div class="tk-a">
          {#if c.trail.done.length || c.trail.now}<ul class="now">{#each c.trail.done.slice(-4) as x, i}{@render step(x, i)}{/each}{#if c.trail.now}{@render step(c.trail.now, 4, true)}{/if}</ul>{/if}
          {#if c.heard.text}<Prose text={c.heard.text} leads={ui.w.leads} {onfile} {onopen} {onpicture} {onscreen} />{/if}
          {#if noAI}<p>{ui.w.toAI ? w.talk.noAI : w.talk.noAITold}</p>{:else if held}<p>{held}</p>{:else if c.waits}<p>{w.talk.waits}</p>{/if}
          <span class="wait">{#if noAI}{#if ui.w.toAI}<a class="b p" href={ui.w.toAI}>{w.start.connect}</a>{/if}{:else if !held}{@render dots()}{:else if solves}<a class="b p" href={new URL("ai", own as string).href}>{w.talk.halted.look}</a>{/if}{#if c.screen}<button class="b" onclick={ui.watch}><Icon name="eye" size={16} />{w.screen.watch}</button>{/if}{#if !c.closed}<button class="lk" onclick={() => doing(c.stop().then((unread) => (ui.q ||= unread)))}>{noAI ? w.talk.withdraw : w.talk.stop}</button>{/if}</span>
        </div>
      {:else}
        <div class="tk-a" class:came={!first}>
          <h2 class="vh">{w.talk.answer}</h2>
          {#if c.words}<Prose text={c.words} leads={ui.w.leads} {onfile} {onopen} {onpicture} {onscreen} />
          {:else if t.stopped}<p>{w.talk.stopped}</p>
          {:else if t.phase === "Failed"}<p>{w.talk.failed}</p>{/if}

          {#if c.apps.length}
            <div class="src">{#each c.apps.flatMap((n) => ui.w.item(n) ?? []) as a (a.name)}<a href={a.url ?? "#"} onclick={(e) => ui.tap(e, a)}><AppIcon title={a.label} mark={a.mark} class={a.state} size={34} /><span><b>{a.label}</b><small>{a.note || a.product || a.use}</small></span></a>{/each}</div>
          {/if}
          {#if t.answer?.sources?.length}
            <div class="web"><small>{w.talk.sources}</small>{#each t.answer.sources.slice(0, 5) as x}<a class="lk" href={x.url} target="_blank" rel="noopener noreferrer">{short(x.title || new URL(x.url).hostname, 70)}</a>{/each}</div>
          {/if}
          {#if waits && t.proposal}<Proposal {ui} {c} p={t.proposal} />{/if}
          {#each todos as d (d.id)}
            <div class="job"><b>{d.title}</b><p>{d.why}</p>{#if d.steps.length}<ol>{#each d.steps as x, i (i)}<li>{x}</li>{/each}</ol>{/if}
              <div class="bts"><button class="b p" onclick={() => doing(c.todo(d.id, "done"))}>{w.talk.done}</button><button class="b" onclick={() => doing(c.todo(d.id, "declined"))}>{w.talk.declined}</button></div></div>
          {/each}
          {#if rights.length}<p class="mute">{w.talk.waitsAdmin(ui.w.helper)}</p>{/if}
          {#if !waits && t.answer?.options?.length && !c.closed}
            <div class="opt">{#each t.answer.options as o, i (i)}<button onclick={() => send(o.title)}><span><b>{o.title}</b>{#if o.why}<small>{o.why}</small>{/if}</span>{#if o.recommended}<em>{w.talk.recommended}</em>{/if}</button>{/each}</div>
          {/if}
          {#if c.question}{@const [line, ...rest] = c.question.text.split("\n")}
            <div class="job"><b>{line}</b>{#if rest.join("").trim()}<p class="ex">{rest.join("\n").trim()}</p>{/if}
              <div class="bts"><button class="b p" onclick={() => doing(c.answer(true))}>{w.talk.proposed}</button><button class="b" onclick={() => doing(c.answer(false))}>{w.talk.reject}</button></div></div>
          {/if}
          {#if c.asks.length && !c.closed}<div class="bts">{#each c.asks as o, i (i)}<button class="b" class:p={i === 0} onclick={() => send(o)}>{o}</button>{/each}</div>{/if}

          {#if c.trail.done.length}
            <details class="how"><summary>{w.talk.how}<Icon name="caret" size={12} /></summary><ul>{#each c.trail.done as x, i}{@render step(x, i)}{/each}</ul></details>
          {/if}
          {#if at !== undefined || (c.own && c.words)}
            <div class="acts">
              <button class="stp" title={w.talk.copy} aria-label={w.talk.copy} onclick={() => copy(c.words)}><Icon name="copy" size={16} /></button>
              {#if aloud.can && c.words}{@const on = aloud.now === c.words}<button class="stp" title={on ? w.talk.hush : w.talk.aloud} aria-label={on ? w.talk.hush : w.talk.aloud} onclick={() => (on ? aloud.stop() : aloud.read(c.words, c.own))}><Icon name={on ? "stop" : "sound"} size={16} /></button>{/if}
              {#if at !== undefined}
              <button class="stp" title={w.talk.helped} aria-label={w.talk.helped} aria-pressed={mine?.rating === "up"} onclick={() => doing(c.rate(at, mine?.rating === "up" ? "" : "up").then(() => ((asksWhy = false), ui.smile())))}><Icon name="good" size={16} /></button>
              <button class="stp" title={w.talk.not} aria-label={w.talk.not} aria-pressed={mine?.rating === "down"} onclick={() => doing(c.rate(at, mine?.rating === "down" ? "" : "down").then(() => (asksWhy = mine?.rating === "down")))}><Icon name="bad" size={16} /></button>
              {/if}
              {#if t.finishedAt}<small>{ago(t.finishedAt)}</small>{/if}
            </div>
            {#if asksWhy && at !== undefined}
              <form class="why" onsubmit={(e) => { e.preventDefault(); const x = why.trim(); if (!x) return; asksWhy = false; why = ""; void doing(c.rate(at, "down", x)); void send(x); }}>
                <input type="text" bind:value={why} placeholder={w.talk.offHint} aria-label={w.talk.off} /><button class="b" disabled={!why.trim()}>{w.talk.offGo}</button>
              </form>
            {/if}
          {/if}
        </div>
      {/if}
      {#if more.length}<div class="bts more">{#each more as m}<button class="b" onclick={() => send(m)}>{m}</button>{/each}</div>{/if}
      {#if c.closed}<p class="tk-n">{w.talk.old}</p>{/if}
    {:else if c?.failed}{@render error(c.failed, () => c.load())}
    {:else}<div class="tk-a">{@render dots()}</div>{/if}
  </div>
</div>
