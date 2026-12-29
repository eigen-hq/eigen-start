<script lang="ts">
  // The day as the assistant tells it: what waits for a yes, what it is at,
  // and what is off one's hands. Writing is always there, below.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { say } from "@cell/ui/keyboard";
  import type { ComponentProps } from "svelte";
  import { tick } from "svelte";
  import { flip } from "svelte/animate";
  import { backOut, cubicOut } from "svelte/easing";
  import { fly } from "svelte/transition";
  import { ago, atTime, daysAway, due, onDay } from "../lib/dates.ts";
  import { look } from "../lib/looking.ts";
  import { w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import Buddy from "./Buddy.svelte";
  import Composer from "./Composer.svelte";
  import type { Desk } from "./desk.svelte.ts";
  import Dress from "./Dress.svelte";
  import { owns } from "./figures/own.svelte.ts";
  import { stills } from "./figures/rig.ts";
  import { mark } from "./marks.ts";
  import { clears, type Work } from "./work.svelte.ts";
  let { d }: { d: Desk } = $props();

  const all = $derived(d.work ?? []), of = (s: Work["state"]) => all.filter((x) => x.state === s);
  const waits = $derived(of("waits")), runs = $derived(of("running")), done = $derived(of("done"));
  const next = $derived((d.routines ?? []).filter((r) => r.next && !r.paused).sort((a, b) => a.next!.localeCompare(b.next!)).slice(0, 3));
  const today = $derived(done.filter((x) => daysAway(x.at) === 0).length);
  const says = $derived(waits.length ? m.today.waits(waits.length) : runs.length ? m.today.runs(runs.length) : today ? m.today.done(today) : m.today.free);
  const mood = $derived(d.mood !== "neutral" ? (d.mood === "think" && waits.length ? "ask" : d.mood) : waits.length ? "ask" : all.length ? "neutral" : "hello");

  let dressing = $state(false), whole = $state(false), changing = $state(""), change = $state(""), open = $state<string[]>([]);
  const top = () => page?.scrollTo({ top: 0, behavior: stills() ? "auto" : "smooth" });
  const dressed = () => ((dressing = false), top(), d.smile("happy", 1600));
  // One that came alive meanwhile steps on with a bow.
  let born = $state("");
  $effect(() => {
    if (!owns.born) return;
    born = m.figure.own.born(owns.born.name);
    owns.born = null;
    d.cheers++;
    d.smile("hello", 4000);
    top();
    say(born);
    setTimeout(() => (born = ""), 6000);
  });
  $effect(() => {
    if (d.trick) top();
  });
  /** What is done, by its day. */
  const days = $derived.by(() => {
    const out: { title: string; items: Work[] }[] = [];
    for (const x of whole ? done : done.slice(0, 6)) {
      const n = daysAway(x.at), title = n === 0 ? m.day.today : n === -1 ? m.day.yesterday : onDay(x.at);
      if (out.at(-1)?.title === title) out.at(-1)!.items.push(x);
      else out.push({ title, items: [x] });
    }
    return out;
  });
  const ms = (n: number) => (stills() ? 0 : n);
  // A card with its yes sinks into what is under way; one without it leaves to the side.
  let left = $state("");
  const comes = (node: Element) => fly(node, { y: -18, duration: ms(420), easing: backOut });
  const leaves = (_: Element, id: string) => ({ duration: ms(260), easing: cubicOut, css: (t: number, u: number) => `opacity: ${t}; transform: ${left === id ? `translateX(${u * -4}rem) rotate(${u * -3}deg)` : `translateY(${u * 3}rem) scale(${1 - u * 0.12})`}` });
  const logo = (x: Work) => {
    const a = x.app ? d.item(x.app) : undefined, l = a?.mark ?? (x.app ? mark(x.app) : undefined);
    return x.app && (a || l) ? { title: a?.label || x.app, mark: l } : null;
  };
  const step = (x: Work) => (x.now ? look(x.now.name, x.now.args, d.label).now : "");
  /** The keys go on at the next one that waits, then where they write. */
  async function onward(id: string) {
    await tick();
    const to = page?.querySelector<HTMLElement>(`.card:not([data-id="${CSS.escape(id)}"]) .go`);
    if (to) to.focus({ preventScroll: true });
    else if (!d.phone) d.focus();
  }
  let page = $state<HTMLElement>();
  function answer(x: Work, how: "yes" | "no") {
    if (how === "no") left = x.id;
    say(how === "yes" ? m.today.yesSaid : m.today.noSaid);
    void d.answer(x, { yes: how === "yes" });
    void onward(x.id);
  }
  function alter(x: Work) {
    const text = change.trim();
    if (!text) return;
    changing = change = "";
    void d.answer(x, { text });
    void onward(x.id);
  }
  function take(text: string) {
    if (!text.endsWith("…")) return void d.begin(text);
    d.q = text.slice(0, -1);
    d.focus();
  }
  /** Nobody says yes to words they cannot see: where some are cut off, it says so. */
  let long = $state<Record<string, boolean>>({});
  function cuts(el: HTMLElement, id: string) {
    const o = new ResizeObserver(() => (long[id] = el.scrollHeight > el.clientHeight + 1));
    o.observe(el);
    return { destroy: () => o.disconnect() };
  }
  const focus = (el: HTMLElement) => el.focus();
  $effect(() => {
    if (!d.phone && !dressing) d.focus();
  });
</script>

{#snippet sign(x: Work)}{@const l = logo(x)}<span class="sg">{#if l}<AppIcon title={l.title} mark={l.mark} size={36} />{:else}<Icon name={x.talk ? "chat" : "spark"} size={18} />{/if}</span>{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="today" bind:this={page} role="region" aria-label={m.nav.today} tabindex="0">
  <div class="tcol">
    <header class="hey">
      <div class="stage"><Buddy {mood} size={d.phone ? 132 : 176} look cheers={d.cheers} show={d.trick} festive />
        <button class="ib brush" aria-expanded={dressing} aria-label={m.figure.title} title={m.figure.title} onclick={() => (dressing = !dressing)}><Icon name="palette" size={18} /></button></div>
      <div class="tells"><p>{w.hello(new Date().getHours(), d.first).replace(/\.$/, "")}</p>{#key born || says}<h2 in:fly={{ y: 10, duration: ms(420), easing: backOut }}>{born || (dressing ? m.figure.ask(d.name) : says)}</h2>{/key}</div>
    </header>

    {#if dressing}<section class="card pick" transition:fly={{ y: 12, duration: ms(260) }}><Dress {d} group="home" /><button class="b p" onclick={dressed}>{m.figure.done}</button></section>{/if}

    {#if waits.length}<section aria-label={m.today.waiting}><ul class="cards">
      {#each waits as x (x.id)}
        <li class="card" data-id={x.id} animate:flip={{ duration: ms(380), easing: cubicOut }} in:comes out:leaves={x.id}>
          <div class="top">{@render sign(x)}<h3>{x.title}<small>{x.asked ? ago(x.at) : `${m.today.self} | ${ago(x.at)}`}</small></h3>{#if x.talk}<button class="ib tk" aria-label={m.today.talk} title={m.today.talk} onclick={() => d.talk(x.talk!)}><Icon name="chat" size={18} /></button>{/if}</div>
          {#if x.why}<p class="why">{x.why}</p>{/if}
          {#if x.text}<div class="txt" class:cut={!open.includes(x.id)}><p use:cuts={x.id}>{x.text}</p></div>{#if long[x.id] && !open.includes(x.id)}<button class="all" onclick={() => (open = [...open, x.id])}>{m.today.whole}</button>{/if}{/if}
          {#if x.link}<a class="lk" href={x.link.url} target="_blank" rel="noreferrer"><Icon name="open" size={14} />{x.link.title || new URL(x.link.url).hostname}</a>{/if}
          {#if x.again}<p class="agn"><Icon name="clock" size={14} />{m.today.again(due(x.again))}</p>{/if}
          {#if changing === x.id}
            <form class="chg" onsubmit={(e) => (e.preventDefault(), alter(x))}><input type="text" use:focus bind:value={change} maxlength="4000" aria-label={m.today.how} placeholder={m.today.how} onkeydown={(e) => e.key === "Escape" && (e.stopPropagation(), (changing = change = ""))} /><button class="b p" disabled={!change.trim()}>{m.today.change}</button><button type="button" class="ib" aria-label={m.memory.cancel} onclick={() => (changing = change = "")}><Icon name="x" size={16} /></button></form>
          {:else}
            <div class="bts"><button class="b p go" aria-label={`${x.yes || m.today.yes}: ${x.title}`} onclick={() => answer(x, "yes")}><Icon name="check" size={16} />{x.yes || m.today.yes}</button><button class="b" aria-label={`${m.today.change}: ${x.title}`} onclick={() => ((changing = x.id), (change = ""))}>{m.today.change}</button><button class="b no" aria-label={`${m.today.no}: ${x.title}`} onclick={() => answer(x, "no")}>{m.today.no}</button></div>
          {/if}
        </li>
      {/each}
    </ul></section>{/if}

    {#if runs.length}<section><h3 class="hd">{m.home.busy}</h3><ul class="runs">
      {#each runs as x (x.id)}
        <li animate:flip={{ duration: ms(380), easing: cubicOut }} in:comes out:leaves={x.id}><svelte:element this={x.talk ? "button" : "div"} role={x.talk ? undefined : "group"} class="rn" onclick={() => x.talk && d.talk(x.talk)}>{@render sign(x)}<span><b>{x.title}</b>{#if step(x)}{#key step(x)}<small class="agentv" in:fly={{ y: 8, duration: ms(300) }}>{step(x)}</small>{/key}{/if}</span><i class="run"></i></svelte:element></li>
      {/each}
    </ul></section>{/if}

    {#if done.length}<section><h3 class="hd">{m.today.finished}</h3>
      {#each days as g, i (i)}<h4>{g.title}</h4><ul class="dns">
        {#each g.items as x (x.id)}
          <li animate:flip={{ duration: ms(380), easing: cubicOut }} in:comes out:fly={{ x: 40, duration: ms(220) }}><svelte:element this={x.talk ? "button" : x.link ? "a" : "div"} role={x.talk || x.link ? undefined : "group"} href={x.talk ? undefined : x.link?.url} target={x.talk || !x.link ? undefined : "_blank"} rel={x.talk || !x.link ? undefined : "noreferrer"} class="rn" onclick={() => x.talk && d.talk(x.talk)}>{@render sign(x)}<span><b>{x.title}</b>{#if x.text}<small>{x.text}</small>{/if}{#if x.again}<small>{m.today.again(due(x.again))}</small>{/if}</span><small class="at">{#if !x.asked}<em>{m.today.self}</em>{/if}{atTime(x.at)}</small></svelte:element>{#if clears()}<button class="ib" aria-label={`${m.today.clear}: ${x.title}`} title={m.today.clear} onclick={() => void d.clear(x)}><Icon name="x" size={14} /></button>{/if}</li>
        {/each}</ul>{/each}
      {#if done.length > 6 && !whole}<button class="b more1" onclick={() => (whole = true)}>{m.home.all}</button>{/if}
    </section>{/if}

    {#if next.length}<section><h3 class="hd">{m.home.next}</h3><ul class="nxt">{#each next as r (r.id)}<li><button onclick={() => d.go("routines")}><Icon name="clock" size={16} /><b>{r.name}</b><small>{due(r.next!)}</small></button></li>{/each}</ul></section>{/if}
  </div>
</div>
<div class="foot">
  {#if d.work && !all.length}<ul class="ideas">{#each m.ideas as [icon, text], i (i)}<li><button onclick={() => take(text)}><Icon name={icon as ComponentProps<typeof Icon>["name"]} size={16} />{text}</button></li>{/each}</ul>{/if}
  <Composer {d} place={m.ask(d.name)} />
</div>
