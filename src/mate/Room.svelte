<script lang="ts">
  // The page around everything: the way through it on the left, what one
  // looks at in the middle, the assistant's computer on the right.
  import Icon from "@cell/ui/Icon.svelte";
  import { dialog, lends, turned } from "@cell/ui/keyboard";
  import { w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import Computer from "./Computer.svelte";
  import Buddy from "./Buddy.svelte";
  import type { Desk } from "./desk.svelte.ts";
  import Files from "./Files.svelte";
  import Home from "./Home.svelte";
  import Memory from "./Memory.svelte";
  import Rail from "./Rail.svelte";
  import Routines from "./Routines.svelte";
  import Settings from "./Settings.svelte";
  import Stopped from "./Stopped.svelte";
  import Talk from "./Talk.svelte";
  import Tools from "./Tools.svelte";
  let { d }: { d: Desk } = $props();

  const narrow = matchMedia("(max-width: 56em)"), wide = matchMedia("(min-width: 75em)");
  $effect.pre(() => {
    const change = () => ((d.phone = narrow.matches), (d.beside = wide.matches));
    change();
    narrow.addEventListener("change", change);
    wide.addEventListener("change", change);
    addEventListener("popstate", d.arrive);
    return () => {
      narrow.removeEventListener("change", change);
      wide.removeEventListener("change", change);
      removeEventListener("popstate", d.arrive);
    };
  });
  // The browser's tab says where one is, and that something new is there.
  const place = $derived([d.title, d.name].filter(Boolean).join(" | "));
  $effect(() => {
    document.title = `${d.news.length + d.waiting ? `(${d.news.length + d.waiting}) ` : ""}${place}`;
  });
  let was = "";
  $effect(() => {
    const now = `${d.view} ${d.conversation?.name ?? ""}`;
    if (was && was !== now) turned(d.title || d.name);
    was = now;
  });
  $effect(() => {
    const t = d.toast;
    if (!t) return;
    const timer = setTimeout(() => d.toast === t && (d.toast = null), t.why ? 9000 : 3000);
    return () => clearTimeout(timer);
  });
  // Files dropped anywhere on the page go along.
  const takes = $derived(d.can && (d.view === "home" || d.view === "talk"));
  let over = $state(false);
  const carries = (e: DragEvent) => takes && !!e.dataTransfer?.types.includes("Files");
  function drop(e: DragEvent) {
    over = false;
    if (!carries(e)) return;
    e.preventDefault();
    d.attach(e.dataTransfer!.files);
  }
  const talks = $derived(d.view === "talk"), views = { routines: Routines, files: Files, memory: Memory, tools: Tools, settings: Settings };
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape" && d.menu) d.menu = false;
    else if (e.key === "Escape" && d.phone && d.beside && talks) d.beside = false;
  }
</script>

<svelte:window onkeydown={keys} ondragover={(e) => carries(e) && (e.preventDefault(), (over = true))} ondragleave={(e) => !e.relatedTarget && (over = false)} ondrop={drop} />

<div class="room" class:two={talks && d.beside && !d.phone} data-view={d.view}>
  {#if !d.phone}<Rail {d} />{/if}
  <main tabindex="-1">
    {#if d.phone || talks || d.view === "home"}<header class="bar">
      {#if d.phone}<button class="ib" aria-label={m.nav.open} aria-expanded={d.menu} onclick={() => (d.menu = true)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 8.5h16M4 15.5h10" /></svg>{#if d.news.length || d.waiting}<i class="new"></i>{/if}</button>{/if}
      <h1 class:vh={d.view === "home"} title={d.title}>{d.title || d.name}</h1>
      {#if d.phone && d.view !== "home"}<button class="ib" aria-label={m.nav.fresh} title={m.nav.fresh} onclick={() => (d.go("home"), d.focus())}><Icon name="write" size={18} /></button>{/if}
      {#if talks}<button class="ib comp" class:busy={d.conversation?.busy} aria-pressed={d.beside} aria-label={d.beside ? m.computer.hide(d.name) : m.computer.show(d.name)} title={d.beside ? m.computer.hide(d.name) : m.computer.show(d.name)} onclick={() => (d.beside = !d.beside)}><Icon name="laptop" size={20} /></button>{/if}
    </header>{/if}
    {#if talks}<Talk {d} />
    {:else if d.view === "home"}{#if d.stop}<Stopped {d} stop={d.stop} />{:else}<Home {d} />{/if}
    {:else}{@const View = views[d.view as keyof typeof views]}
      {#if d.own && d.own.state !== "off"}<div class="page"><View {d} /></div>{:else if d.stop}<Stopped {d} stop={d.stop} />{/if}{/if}
  </main>
  {#if talks && d.beside && !d.phone}<Computer {d} />{/if}
</div>

{#if d.phone && d.menu}
  <button class="veil" tabindex="-1" aria-hidden="true" onclick={() => (d.menu = false)}></button>
  <div class="drawer" role="dialog" aria-label={m.nav.open} tabindex="-1" use:dialog><Rail {d} /></div>
{/if}
{#if d.phone && talks && d.beside}
  <button class="veil" tabindex="-1" aria-hidden="true" onclick={() => (d.beside = false)}></button>
  <div class="sheet" role="dialog" aria-label={m.computer.title(d.name)} tabindex="-1" use:dialog><button class="ib x" aria-label={w.close} onclick={() => (d.beside = false)}><Icon name="x" size={18} /></button><Computer {d} /></div>
{/if}
{#if over}<div class="drops" aria-hidden="true"><Buddy mood="wow" size={96} /><b>{m.drop}</b></div>{/if}
{#if d.toast}<div class="toast" role={d.toast.why ? "alert" : "status"} use:lends><span><b>{d.toast.text}</b>{#if d.toast.why}<small>{d.toast.why}</small>{/if}</span><button class="ib" aria-label={w.close} onclick={() => (d.toast = null)}><Icon name="x" size={14} /></button></div>{/if}
{#if d.watching && d.can}{#await import("../start/Screen.svelte") then { default: Screen }}<Screen name={d.name} phone={d.phone} onclose={d.unwatch} ondone={(talk, says) => void d.handBack(talk, says)} />{/await}{/if}
