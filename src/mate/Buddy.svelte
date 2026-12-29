<script lang="ts">
  // The assistant's figure, in the shape and colour its person chose. A tap
  // makes it jump, a hand over it pleases it, and a large one can be carried.
  import Mascot from "@cell/ui/Mascot.svelte";
  import type { Mood } from "@cell/ui/mascot";
  import Festive from "./Festive.svelte";
  import Mine, { type Moves } from "./figures/Mine.svelte";
  import Model from "./figures/Model.svelte";
  import { owns, type Own } from "./figures/own.svelte.ts";
  import { stateOf } from "./figures/states.ts";
  import { MODELS } from "./figures/models.ts";
  import { figure, HUES } from "./figures/figure.svelte.ts";
  import { stills, type Kind } from "./figures/rig.ts";
  let { mood = "neutral", size = 40, kind, own, still = false, show = "", look = false, cheers = 0, festive = false }: { mood?: Mood; size?: number; kind?: Kind; /** One of their own in place of the one it wears. */ own?: Own; still?: boolean; /** One thing it does, at once. */ show?: string; look?: boolean; /** Counts what there is to be glad about. */ cheers?: number; /** With what stands beside it around a feast. */ festive?: boolean } = $props();
  const is = $derived(kind ?? figure.kind), id = $props.id();
  const mine = $derived(own ?? (kind ? null : owns.worn));
  let box = $state<HTMLElement>();
  let body: Moves | null = null;
  let from: { x: number; y: number; moved: boolean } | null = null;
  const big = $derived(size > 90);
  function down(e: PointerEvent) {
    if (!big || e.button) return;
    from = { x: e.clientX, y: e.clientY, moved: false };
    box?.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!from) return void (big && e.pointerType === "mouse" && Math.abs(e.movementX) > 1 && body?.pet(e.movementX));
    const k = 200 / size, x = (e.clientX - from.x) * k, y = (e.clientY - from.y) * k;
    if (!from.moved && Math.hypot(x, y) < 8) return;
    from.moved = true;
    body?.hold({ x: Math.max(-0.7, Math.min(0.7, x / 200)), y: Math.max(0, Math.min(0.6, -y / 200)) });
  }
  function up() {
    const was = from;
    from = null;
    body?.hold(null);
    if (was && !was.moved) body?.jump(0.7);
  }
  function confetti() {
    if (!box || stills()) return;
    for (let i = 0; i < 18; i++) {
      const p = document.createElement("i"), a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, far = size * (0.5 + Math.random() * 0.6), x = Math.cos(a) * far, y = Math.sin(a) * far;
      p.className = `cf c${i % 4}`;
      box.append(p);
      p.animate([{ transform: "translate(-50%, -50%) scale(0.4)", opacity: 1 }, { transform: `translate(${x}px, ${y}px) rotate(${Math.random() * 300}deg)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${x * 1.25}px, ${y + size * 0.8}px) rotate(${Math.random() * 700}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.15,.8,.4,1)" }).onfinish = () => p.remove();
    }
  }
  let had = -1;
  $effect(() => {
    if (had >= 0 && cheers > had) body?.jump(), confetti();
    had = cheers;
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="bud" class:big bind:this={box} style:--bs={`${size / 16}rem`} aria-hidden="true" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
  {#if mine && !owns.dark.includes(mine.id)}{#key mine.id}<Mine f={mine} state={stateOf(mood)} {size} {still} {show} {look} hue={HUES[figure.hue]} onready={(f) => (body = f)} />{/key}
  {:else if is === "face"}<Mascot {mood} size={size * 0.86} {look} />
  {:else}{#key is}<Model src={MODELS[is].src} poster={MODELS[is].picture(figure.hue)} state={stateOf(mood)} {size} hue={HUES[figure.hue]} onready={(f) => (body = f)} />{/key}{/if}
  {#if festive}<Festive />{/if}
</span>
