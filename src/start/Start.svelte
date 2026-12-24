<script lang="ts">
  // The page: a laptop. Its screen holds the apps and the answers, its edge
  // says how the computer is, its back what to do about it, and one line
  // takes everything.
  import Icon from "@cell/ui/Icon.svelte";
  import Mark from "@cell/ui/Mark.svelte";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { BRAND } from "../brand.ts";
  import { justChanged } from "../lib/api/auth.ts";
  import { look } from "../lib/look.svelte.ts";
  import { w } from "../lib/words/index.ts";
  import All from "./All.svelte";
  import { kind, title } from "./computers.ts";
  import Enter from "./Enter.svelte";
  import Greeting from "./Greeting.svelte";
  import Home from "./Home.svelte";
  import Me from "./Me.svelte";
  import Menu from "./Menu.svelte";
  import Mob from "./Mob.svelte";
  import Plate from "./Plate.svelte";
  import Say from "./Say.svelte";
  import Table from "./Table.svelte";
  import { still, type Toast, Ui, wait, type View } from "./ui.svelte.ts";
  import Work from "./Work.svelte";
  import type { World } from "./world.svelte.ts";
  let { world }: { world: World } = $props();
  // svelte-ignore state_referenced_locally
  const ui = new Ui(world), s = world;

  const narrow = matchMedia("(max-width: 760px), (max-height: 480px) and (max-width: 960px)");
  ui.phone = narrow.matches;
  const near = $derived(ui.view === "work" || ui.view === "all" || ui.view === "me");
  // The edge stays as it was until the lid is down.
  // svelte-ignore state_referenced_locally
  let k = $state(world.kind);
  $effect.pre(() => {
    const now = s.kind;
    if (!ui.leaving) k = now;
  });
  // Each side is drawn once it was looked at, then stays, so it fades out with what it held.
  let drawn = $state<View[]>(["home"]);
  $effect.pre(() => {
    if (!drawn.includes(ui.view)) drawn.push(ui.view);
  });
  let news = $state(false); // not before the lid is open
  const told = $derived(news && ui.view === "home" && !!ui.news);
  const face = $derived(!s.ai ? "sleep" : ui.mood !== "neutral" ? ui.mood : told ? ui.news!.mood : s.first ? "hello" : "neutral");

  $effect(() => {
    const change = () => (ui.phone = narrow.matches);
    // Back from an app: the page is as it was left.
    const shown = (e: PageTransitionEvent) => e.persisted && (ui.entering = null);
    const back = () => ui.arrive();
    narrow.addEventListener("change", change);
    addEventListener("pageshow", shown);
    addEventListener("popstate", back);
    ui.arrive();
    const c = justChanged();
    if (c) ui.tell(c === "password" ? w.me.changedPassword : w.me.changedPhone);
    void open();
    return () => {
      narrow.removeEventListener("change", change);
      removeEventListener("pageshow", shown);
      removeEventListener("popstate", back);
    };
  });
  async function open() {
    await wait(still() ? 0 : 40);
    ui.live = true;
    await wait(still() ? 0 : 1460);
    ui.done = true;
    await wait(still() ? 100 : 600);
    news = true;
    // Once it shows by itself that it can be turned around.
    await wait(3100);
    if (still() || ui.phone || ui.view !== "home" || ui.entering || ui.menu || ui.spinning || !s.mine) return;
    ui.turn.animate([{ transform: "none" }, { transform: "perspective(2200px) rotateY(-9deg)", offset: 0.35, easing: "cubic-bezier(.3,0,.2,1)" }, { transform: "perspective(2200px) rotateY(2deg)", offset: 0.75 }, { transform: "none" }], { duration: 1500, easing: "cubic-bezier(.3,0,.2,1)" });
  }
  $effect(() => {
    const t = ui.toast;
    if (!t || t.stays) return;
    const timer = setTimeout(() => ui.toast === t && (ui.toast = null), t.why ? 9000 : 5200);
    return () => clearTimeout(timer);
  });

  /** Does what the message offers. In the markup the message is gone with ui.toast, here it stays in hand. */
  function press(t: Toast) {
    ui.toast = null;
    t.act?.run();
  }

  function keys(e: KeyboardEvent) {
    const a = document.activeElement, field = !!a?.matches("input, textarea");
    if (e.key === "Escape") {
      if (ui.menu) return void (ui.menu = null);
      if (field && a !== ui.input) return (a as HTMLElement).blur();
      if (ui.view === "work" && ui.mode === "hits") return (ui.q = ""), ui.typed();
      if (ui.view !== "home") return e.preventDefault(), void ui.home();
      return;
    }
    // Whoever starts typing means the line.
    if (!ui.input || field || ui.menu || ui.view === "back" || ui.view === "mob" || e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
    if (e.key === "/") e.preventDefault();
    ui.input.focus({ preventScroll: true });
  }
  function outside(e: MouseEvent) {
    const t = e.target as Element;
    if (ui.menu && !t.closest(".pop, [data-app], .hit")) ui.menu = null;
    else if (!ui.phone && near && !t.closest(".lt, .hd, .toast, .pop, .enter")) void ui.home();
  }
  const plate = $derived.by(() => {
    const d = s.devices.find((x) => x.id === ui.dev);
    return !d ? "none" : d.id === s.mine?.id && ui.leaving ? k : kind(d);
  });
  const edge = $derived.by(() => {
    const m = s.mine, c = w.computer;
    if (ui.view === "back") {
      const d = s.devices.find((x) => x.id === ui.dev);
      return { left: d ? title(d) : "", right: c.turnBack, label: c.turnBackLabel, turn: true };
    }
    if (k === "off") return s.guest ? { left: ui.phone ? c.guestShort : c.guest(w.company(s.company)), right: s.until ? c.until(s.until) : "", label: "" } : { left: "", right: "", label: "" };
    if (k === "none") return { mid: ui.phone ? c.connectPhone : c.connect, arrow: true, label: c.connect };
    if (k === "join") return { mid: c.join[s.joining] ?? "", label: c.join[s.joining] ?? "" };
    const says = ui.leaving ? "" : s.says;
    return { left: m ? title(m) : "", right: says, label: `${m ? title(m) : ""}: ${says}. ${c.turn}`, turn: true };
  });
</script>

<svelte:head><title>{ui.view === "home" || !s.company ? BRAND.page : `${BRAND.page} | ${s.company}`}</title></svelte:head>
<svelte:window onkeydown={keys} />

{#snippet panes()}
  {#each ["home", "work", "all", "me", ...(ui.phone ? ["back"] : [])] as View[] as v (v)}
    <section class="pn {v}" class:on={ui.view === v} inert={ui.view !== v}>
      {#if drawn.includes(v)}
        {#if v === "home"}<Home {ui} />{:else if v === "work"}<Work {ui} />{:else if v === "all"}<All {ui} />{:else if v === "me"}<Me {ui} />
        {:else}
          <div class="scroll">
            {#if s.devices.length}<div class="devs">{#each s.devices as d (d.id)}<button class="b" aria-pressed={d.id === ui.dev} onclick={() => ui.device(d.id)}>{title(d)}</button>{/each}<button class="b" aria-pressed={ui.dev === "new"} onclick={() => ui.device("new")}><Icon name="plus" size={14} />{w.computer.more}</button></div>{/if}
            <Plate {ui} part="rest" />
          </div>
        {/if}
      {/if}
    </section>
  {/each}
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scr s-lap" class:near bind:this={ui.root} data-tone={look.tone} data-device={ui.phone ? "phone" : "desk"} data-view={ui.view} data-mode={ui.mode} data-k={k} data-fresh={s.isFresh ? 1 : 0} data-sheet={ui.sheet ? 1 : 0}
  data-who={s.guest ? "guest" : s.ai ? "staff" : "noai"} data-empty={s.items.length ? 0 : 1} onclick={outside}>
  <div class="room" aria-hidden="true"><i></i><i></i></div>
  <header class="hd">
    <button class="brand" aria-label={w.head.home} onclick={ui.home}><Mark size={24} /><b>{BRAND.product}</b>{#if s.company}<span class="sep">{s.company}</span>{/if}</button>
    <div class="hr">
      <button class="ib past" aria-label={w.head.past} aria-expanded={ui.sheet} onclick={() => (ui.sheet = !ui.sheet)}><Icon name="past" size={20} /></button>
      <button class="ib bk" aria-label={w.back} onclick={ui.home}><Icon name="x" size={20} /></button>
      <button class="av" aria-label={w.head.me} aria-pressed={ui.view === "me"} onclick={() => ui.go(ui.view === "me" ? "home" : "me")}>{s.initials}</button>
    </div>
  </header>

  <div class="lt" class:live={ui.live} class:done={ui.done} class:spin={ui.spinning} class:told style:--pr={s.joining / 3}>
    {#if !s.guest}
      <button class="peep" aria-label={s.ai ? w.head.ask : w.head.find} tabindex={ui.view === "home" ? undefined : -1} onclick={ui.fresh}><Mascot mood={face} hover={s.ai ? "happy" : undefined} size={ui.phone ? 64 : 124} look={s.ai} /></button>
    {/if}
    <div class="news" class:on={told} aria-live="polite" inert={!told}>
      {#if ui.news}{@const n = ui.news}<button class="nw" onclick={() => ui.follow(n)}>{n.text}</button><button class="nx" aria-label={w.head.hush} onclick={ui.hush}><Icon name="x" size={12} /></button>{/if}
    </div>
    <div class="glow" aria-hidden="true"></div>
    <div class="turn" bind:this={ui.turn}>
      <div class="lid">
        <div class="frame" aria-hidden="true"><div class="wall"></div></div>
        <svg class="rim" aria-hidden="true"><rect pathLength="100" /></svg>
        <div class="scn" inert={!ui.phone && (ui.view === "back" || ui.view === "mob")}>
          {#if ui.phone}
            <div class="gr"><Greeting {ui} /></div>
            <div class="call">{#if !s.guest}<Mascot mood={s.ai ? (ui.mood === "neutral" ? "listen" : ui.mood) : "sleep"} size={78} look={s.ai} />{/if}</div>
          {:else}
            {@render panes()}
            {#if !s.guest}<Say {ui} />{/if}
          {/if}
        </div>
        {#if ui.view === "back"}<div class="plate" data-st={plate}><Plate {ui} part={ui.phone ? "lid" : "all"} /></div>{/if}
      </div>
      <button class="strip" data-st={k} disabled={ui.view !== "back" && (k === "off" || k === "join")} aria-label={edge.label || undefined} aria-hidden={edge.label ? undefined : "true"} onclick={ui.flip}>
        {#if edge.mid}<span class="mid">{edge.mid}{#if edge.arrow}<Icon name="arrow" size={16} />{/if}</span>
        {:else}<span>{#if k === "lost" && ui.view !== "back"}<Icon name="lock" size={14} />{/if}{edge.left}</span><i class="led" aria-hidden="true"></i><span class="r">{edge.right}{#if edge.turn}<Icon name="turn" size={15} />{/if}</span>{/if}
      </button>
    </div>
    {#if ui.view === "mob"}<div class="mob"><Mob {ui} /></div>{/if}
    {#if !ui.phone && (ui.view === "back" || ui.view === "mob") && !s.guest}<div class="table"><Table {ui} /></div>{/if}
  </div>
  {#if ui.phone}<div class="under phone">{@render panes()}</div>{#if !s.guest}<Say {ui} />{/if}{/if}

  {#if ui.menu}{#key ui.menu}<Menu {ui} />{/key}{/if}
  {#if ui.toast}
    {@const t = ui.toast}
    {#key t}<div class="toast" role="status"><span>{t.text}{#if t.why}<small>{t.why}</small>{/if}</span>{#if t.act}<button onclick={() => press(t)}>{t.act.label}</button>{/if}</div>{/key}
  {/if}
  {#if ui.entering}<Enter {ui} />{/if}
</div>
