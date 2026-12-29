<script lang="ts">
  // The screen of their own assistant's computer: they watch it work, and take
  // it over where only they can go on, such as a sign-in. While they have it,
  // the assistant waits and sees nothing of it.
  import { tick } from "svelte";
  import type RFB from "@novnc/novnc";
  import Icon from "@cell/ui/Icon.svelte";
  import { dialog, say } from "@cell/ui/keyboard";
  import { api, ApiError, must, type Schemas } from "../lib/api/client.ts";
  import { fault } from "../lib/fault.ts";
  import { fit, keyOf, Wire } from "../lib/screen.ts";
  import { w } from "../lib/words/index.ts";
  let { name, phone, onclose, ondone }: { /** The assistant's. */ name: string; phone: boolean; onclose: () => void | Promise<void>; /** They gave it back: the assistant goes on in talk by itself. Without one, says is what they say with Done. */ ondone: (talk: string | undefined, says: string) => void } = $props();

  const view = crypto.randomUUID();
  let stage = $state<HTMLElement>(), rfb: RFB | undefined, wire: Wire | undefined, n = 0, tries = 0, gone = false;
  let hands = $state<Schemas["AssistantScreen"]["hands"]>("assistant"), there = $state(false), note = $state(""), failed = $state.raw<unknown>(null), typing = $state<HTMLInputElement>();
  const mine = $derived(hands === "you");

  async function open() {
    failed = null;
    const { default: Viewer } = await import("@novnc/novnc");
    if (gone || !stage) return;
    const way = (wire = new Wire(view, ++n));
    const now = (rfb = new Viewer(stage, way as unknown as WebSocket, { shared: true }));
    now.scaleViewport = true;
    now.background = "transparent";
    now.viewOnly = !mine;
    now.addEventListener("connect", () => ((there = true), (tries = 0), void look()));
    // It ends every quarter of an hour and when the platform updates: then it comes back by itself.
    now.addEventListener("disconnect", () => {
      if (gone || now !== rfb) return;
      there = false;
      // Its computer may be starting anew, on another machine: that takes a minute or two.
      const starts = way.why instanceof ApiError && way.why.problem.code === "screen-off";
      if (++tries > (starts ? 30 : 3)) return void (failed = way.why ?? new Error(w.screen.lost));
      setTimeout(() => gone || void open(), starts ? 4000 : 700 * tries);
    });
  }
  $effect(() => {
    void open();
    const t = setInterval(() => void look(), 5000);
    return () => {
      gone = true;
      clearInterval(t);
      rfb?.disconnect();
      wire?.close();
    };
  });
  $effect(() => {
    const on = mine;
    if (rfb) rfb.viewOnly = !on;
  });
  // While they have it, it is as large as the place it has here.
  $effect(() => {
    if (!mine || !there || !stage) return;
    let t = 0;
    const place = stage, now = rfb, size = (left = 20) => {
      clearTimeout(t);
      t = window.setTimeout(() => now && !fit(now, place.getBoundingClientRect()) && left && size(left - 1), 200);
    };
    const o = new ResizeObserver(() => size());
    o.observe(place);
    return () => (o.disconnect(), clearTimeout(t));
  });

  /** Whether they still have it: another window may have taken it. */
  async function look() {
    try {
      hands = must(await api.GET("/v0/me/assistant/screen", { params: { query: { view } } })).hands;
    } catch {
      // The picture says whether it is still there.
    }
  }
  async function have(yours: boolean) {
    const now = must(await api.PUT("/v0/me/assistant/screen/{view}", { params: { path: { view } }, body: { yours } }));
    hands = now.hands;
    return now.talk;
  }
  async function take() {
    note = "";
    try {
      await have(true);
      say(w.screen.yours(name));
      await tick();
      if (phone) typing?.focus();
      else rfb?.focus();
    } catch (e) {
      sorry(e);
    }
  }
  const sorry = (e: unknown) => {
    const f = fault(e);
    note = `${f.title} ${f.why}`;
  };
  async function leave(done = false) {
    let talk: string | undefined;
    try {
      // It waits for exactly this, and goes on by itself.
      if (mine) talk = await have(false);
    } catch (e) {
      if (done) return sorry(e);
    }
    // What shows next takes its place in the history only once this one left it.
    await onclose();
    ondone(talk, done ? w.screen.go : "");
  }

  // What they copied here goes there with the keys they know; the viewer
  // would send only the letter.
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape" && !mine) return e.stopPropagation(), void leave();
    if (mine && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v" && e.target !== typing) e.stopPropagation();
  }
  function paste(e: ClipboardEvent) {
    const text = e.clipboardData?.getData("text/plain");
    if (!mine || !rfb || !text || e.target === typing) return;
    e.preventDefault();
    write(text);
  }
  // Letter by letter, as from a keyboard: it lands in every field, and nothing of it stays behind over there.
  function write(text: string) {
    for (const x of text.replace(/\r\n?/g, "\n")) rfb?.sendKey(x === "\n" ? 0xff0d : x === "\t" ? 0xff09 : keyOf(x), null as never);
  }
  function put(e: InputEvent) {
    e.preventDefault();
    if (e.inputType.startsWith("deleteContent")) rfb?.sendKey(0xff08, "Backspace");
    else if (e.inputType === "insertLineBreak") rfb?.sendKey(0xff0d, "Enter");
    else write(e.data ?? e.dataTransfer?.getData("text/plain") ?? "");
  }
</script>

<svelte:window onkeydowncapture={keys} onpaste={paste} />

<div class="mirror" role="dialog" aria-label={w.screen.title(name)} tabindex="-1" use:dialog>
  <div class="top">
    <div><h2>{w.screen.title(name)}</h2>{#if note}<p role="alert">{note}</p>{:else if there && hands !== "assistant"}<p>{mine ? w.screen.yours(name) : w.screen.elsewhere}</p>{/if}</div>
    {#if there}{#if mine}<button class="b p" onclick={() => leave(true)}>{w.screen.done}</button>{:else}<button class="b p" onclick={take}>{w.screen.take}</button>{/if}{/if}
    <button class="xx" aria-label={w.close} onclick={() => leave()}><Icon name="x" size={18} /></button>
  </div>
  <div class="stage" class:mine bind:this={stage} hidden={!there} role={mine ? "application" : "img"} aria-label={w.screen.title(name)}></div>
  {#if failed}{@const f = fault(failed)}
    <div class="wait"><p><b>{f.title}</b></p><p>{f.why}</p><button class="b p" onclick={() => ((tries = 0), void open())}>{w.fail.again}</button></div>
  {:else if !there}<div class="wait" role="status"><span class="tk-dots" aria-hidden="true"><i></i><i></i><i></i></span><p>{w.screen.opens}</p></div>{/if}
  {#if phone && mine && there}<input class="type" bind:this={typing} placeholder={w.screen.type} aria-label={w.screen.type} autocapitalize="off" autocomplete="off" spellcheck="false" onbeforeinput={put} onkeydown={(e) => e.key === "Enter" && (e.preventDefault(), rfb?.sendKey(0xff0d, "Enter"))} />{/if}
</div>

<style>
  .mirror { position: fixed; z-index: 80; inset: 0; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 0.75rem; padding: 0.75rem 1rem 1rem; padding-bottom: max(1rem, env(safe-area-inset-bottom)); background: var(--bg-page); outline: 0; animation: fade 0.25s both; }
  .top { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; min-height: 2.75rem; }
  .top div { flex: 1 1 11rem; min-width: 0; }
  h2 { overflow: hidden; font-size: 1rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
  p { color: var(--t2); font-size: 0.875rem; line-height: 1.4; text-wrap: pretty; }
  .xx { display: grid; place-items: center; width: 2.25rem; height: 2.25rem; border-radius: 50%; color: var(--t2); }
  .xx:hover { background: var(--tint2); }
  .stage { grid-row: 2; min-height: 0; overflow: hidden; }
  .stage :global(canvas) { border-radius: 0.75rem; outline: 1px solid var(--hl2); outline-offset: -1px; }
  .stage.mine :global(canvas) { outline: 2px solid var(--ink); outline-offset: -2px; }
  .stage:not(.mine) :global(canvas) { cursor: default !important; }
  .wait { grid-row: 2; display: grid; place-content: center; justify-items: center; gap: 0.75rem; text-align: center; }
  .wait b { color: var(--ink); font-size: 1.0625rem; }
  .type { width: 100%; height: 2.75rem; padding: 0 1rem; border: 0; border-radius: 1rem; background: var(--shade); color: var(--ink); font: inherit; font-size: 1rem; }
</style>
