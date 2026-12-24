<script lang="ts">
  // The latch: sliding it locks the computer, sliding it back opens it. One
  // does not slide it by accident, and nothing else asks "sure?". With the
  // keyboard it takes Enter twice.
  import Icon from "@cell/ui/Icon.svelte";
  import { w } from "../lib/words/index.ts";
  import { still } from "./ui.svelte.ts";
  let { name, on, short = false, done }: { name: string; /** Locked. */ on: boolean; short?: boolean; done: () => Promise<void> } = $props();

  let at = $state<number | null>(null); // while it is held, or thrown
  const x = $derived(at ?? (on ? 1 : 0));
  let drag = $state(false), armed = $state(false), thrown = $state(false), nudge = $state(false);
  let track = $state<HTMLElement>(), knob = $state<HTMLElement>();
  let from: { px: number; x: number; room: number } | null = null, moved = false;
  const text = $derived(armed ? (on ? w.latch.openSure : w.latch.lockSure) : on ? (short ? w.latch.openShort : w.latch.open) : short ? w.latch.lockShort : w.latch.lock);

  async function commit() {
    thrown = true;
    armed = false;
    at = on ? 0 : 1;
    await new Promise((r) => setTimeout(r, still() ? 60 : 420));
    try {
      await done();
    } catch {
      // Why it did not work is said elsewhere; the latch goes back.
    }
    thrown = false;
    at = null;
  }
  function down(e: PointerEvent) {
    if (thrown) return;
    knob!.setPointerCapture(e.pointerId);
    from = { px: e.clientX, x, room: track!.offsetWidth - knob!.offsetWidth - 12 };
    moved = false;
    drag = true;
  }
  function move(e: PointerEvent) {
    if (!from) return;
    const d = e.clientX - from.px;
    if (Math.abs(d) > 3) moved = true;
    at = Math.max(0, Math.min(1, from.x + d / from.room));
  }
  function up() {
    if (!from) return;
    from = null;
    drag = false;
    if ((on ? 1 - x : x) > 0.72) return void commit();
    at = null;
    // A mere tap shows which way it goes.
    if (!moved) (nudge = false), requestAnimationFrame(() => (nudge = true));
  }
  function key(e: KeyboardEvent) {
    if (![" ", "Enter", on ? "ArrowLeft" : "ArrowRight"].includes(e.key) || thrown) return;
    e.preventDefault();
    if (armed) return void commit();
    armed = true;
    at = on ? 0.75 : 0.25;
  }
  const leave = () => armed && !thrown && ((armed = false), (at = null));
</script>

<div class="latch" class:on class:drag class:go={thrown} class:nudge onanimationend={() => (nudge = false)}>
  <div class="tr" bind:this={track} style:--x={x}>
    <span class="tx" data-t={text}></span>
    <button class="kn" bind:this={knob} aria-label={armed ? text : on ? w.latch.openLabel(name) : w.latch.lockLabel(name)} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={key} onblur={leave}><Icon name={(thrown ? !on : on) ? "lock" : "open"} size={22} /></button>
  </div>
</div>
