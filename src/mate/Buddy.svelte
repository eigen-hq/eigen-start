<script lang="ts">
  // The assistant's figure, in the shape and colour its person chose. A tap
  // makes it jump, a hand over it pleases it, and a large one can be carried.
  import Mascot from "@cell/ui/Mascot.svelte";
  import type { Mood } from "@cell/ui/mascot";
  import { DRAWS } from "./figures/draw.ts";
  import Mine, { type Moves } from "./figures/Mine.svelte";
  import Model from "./figures/Model.svelte";
  import { owns, type Own } from "./figures/own.svelte.ts";
  import { stateOf } from "./figures/states.ts";
  import { MODELS } from "./figures/models.ts";
  import { figure, HUES } from "./figures/figure.svelte.ts";
  import { alive, hold, jump, pet, stills, type Kind } from "./figures/rig.ts";
  let { mood = "neutral", size = 40, kind, own, still = false, show = "", look = false, cheers = 0 }: { mood?: Mood; size?: number; kind?: Kind; /** One of their own in place of the one it wears. */ own?: Own; still?: boolean; /** One thing it does, at once. */ show?: string; look?: boolean; /** Counts what there is to be glad about. */ cheers?: number } = $props();
  const is = $derived(kind ?? figure.kind), id = $props.id();
  const mine = $derived(own ?? (kind ? null : owns.worn));
  let svg = $state<SVGSVGElement>(), box = $state<HTMLElement>();
  let body: Moves | null = null;
  let from: { x: number; y: number; moved: boolean } | null = null;
  const big = $derived(size > 90);
  function down(e: PointerEvent) {
    if (!big || e.button) return;
    from = { x: e.clientX, y: e.clientY, moved: false };
    box?.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!from) return void (big && e.pointerType === "mouse" && Math.abs(e.movementX) > 1 && (pet(svg, e.movementX), body?.pet(e.movementX)));
    const k = 200 / size, x = (e.clientX - from.x) * k, y = (e.clientY - from.y) * k;
    if (!from.moved && Math.hypot(x, y) < 8) return;
    from.moved = true;
    const at = { x: Math.max(-140, Math.min(140, x)), y: Math.max(-120, Math.min(0, y)) };
    hold(svg, at);
    body?.hold({ x: at.x / 200, y: -at.y / 200 });
  }
  function up() {
    const was = from;
    from = null;
    hold(svg, null);
    body?.hold(null);
    if (was && !was.moved) jump(svg, 0.7), body?.jump(0.7);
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
    if (had >= 0 && cheers > had) jump(svg), body?.jump(), confetti();
    had = cheers;
  });
</script>

{#snippet snore()}<g class="zz" aria-hidden="true"><path data-p="z0" d="M-6 -6H6L-6 6H6" /><path data-p="z1" d="M-6 -6H6L-6 6H6" /></g>{/snippet}
{#snippet oval(p: string)}<g data-p={p}><ellipse rx="7" ry="9.5" class="eye" /><circle cx="2.2" cy="-3.6" r="2.3" class="gl" /></g>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="bud" class:big bind:this={box} style:--bs={`${size / 16}rem`} aria-hidden="true" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
  {#if mine && !owns.dark.includes(mine.id)}{#key mine.id}<Mine f={mine} state={stateOf(mood)} {size} {still} {show} {look} hue={HUES[figure.hue]} onready={(f) => (body = f)} />{/key}
  {:else if is === "face"}<Mascot {mood} size={size * 0.86} {look} />
  {:else if is === "fluff"}<Model src={MODELS[is].src} poster={MODELS[is].picture(figure.hue)} state={stateOf(mood)} {size} hue={HUES[figure.hue]} onready={(f) => (body = f)} />
  {:else}{#key is}
    <svg viewBox="0 0 200 200" bind:this={svg} use:alive={{ draw: DRAWS[is as Exclude<Kind, "face" | "fluff">], mood, big }}>
      {#if is !== "line"}<ellipse data-p="shade" ry="6" class="shade" />{/if}
      {#if is === "blob"}
        <defs><radialGradient id="{id}-s" cx="0.36" cy="0.24" r="0.92"><stop offset="0" class="s1" /><stop offset="0.5" class="s2" /><stop offset="1" class="s3" /></radialGradient></defs>
        <g data-p="all">
          <circle data-p="d0" r="10" class="drop" /><circle data-p="d1" r="8" class="drop" />
          <path data-p="skin" fill="url(#{id}-s)" /><path data-p="skin2" class="rim" />
          <g data-p="shine" class="gl"><ellipse cx="72" cy="82" rx="13" ry="7" transform="rotate(-38 72 82)" opacity="0.8" /><circle cx="56" cy="102" r="3.4" opacity="0.7" /></g>
          <g data-p="face"><g data-p="cheeks" class="cheek"><ellipse cx="66" cy="131" rx="8" ry="5" /><ellipse cx="134" cy="131" rx="8" ry="5" /></g>{@render oval("el")}{@render oval("er")}<path data-p="lids" class="lids" /><path data-p="mouth" class="mouth" /></g>
          <circle data-p="d2" r="9" class="drop" />
        </g>
      {:else if is === "flip"}
        <path data-p="leg0" class="limb" /><path data-p="leg1" class="limb" /><ellipse data-p="foot0" rx="11" ry="5.5" class="foot" /><ellipse data-p="foot1" rx="11" ry="5.5" class="foot" />
        <g data-p="body">
          <g data-p="lid"><rect x="-56" y="-88" width="112" height="86" rx="15" class="case" /><rect x="-49" y="-81" width="98" height="71" rx="9" class="pane" />
            <g data-p="face"><g data-p="cheeks" class="cheek"><ellipse cx="-34" cy="-37" rx="7" ry="4" /><ellipse cx="34" cy="-37" rx="7" ry="4" /></g><rect data-p="el" x="-5.5" y="-10" width="11" height="20" rx="5.5" class="lit" /><rect data-p="er" x="-5.5" y="-10" width="11" height="20" rx="5.5" class="lit" /><path data-p="lids" class="lids lit" /><path data-p="mouth" class="mouth lit" /></g></g>
          <path d="M-58 -4H58L66 9Q67 14 60 14H-60Q-67 14 -66 9Z" class="deck" /><path d="M-46 1H46M-49 6H49" class="keys" />
        </g>
        <path data-p="arm0" class="limb" /><path data-p="arm1" class="limb" /><circle data-p="hand0" r="7" class="hand" /><circle data-p="hand1" r="7" class="hand" />
      {:else}
        <path data-p="line" class="line" />
        <g data-p="face"><ellipse data-p="el" rx="5" ry="8" class="ink" /><ellipse data-p="er" rx="5" ry="8" class="ink" /><path data-p="lids" class="lids ink" /><path data-p="mouth" class="mouth ink" /></g>
      {/if}
      {@render snore()}
    </svg>
  {/key}{/if}
</span>
