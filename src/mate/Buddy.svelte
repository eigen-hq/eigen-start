<script lang="ts">
  // The assistant's figure, in the shape and colour its person chose. A tap
  // makes it jump, a hand over it pleases it, and a large one can be carried.
  import Mascot from "@cell/ui/Mascot.svelte";
  import type { Mood } from "@cell/ui/mascot";
  import { DRAWS } from "./figures/draw.ts";
  import Clips from "./figures/Clips.svelte";
  import { figure } from "./figures/figure.svelte.ts";
  import { owns, type Own, type State } from "./figures/own.svelte.ts";
  import Sheet from "./figures/Sheet.svelte";
  import { alive, hold, jump, pet, stills, type Kind } from "./figures/rig.ts";
  let { mood = "neutral", size = 40, kind, own, still = false, show = "", look = false, cheers = 0 }: { mood?: Mood; size?: number; kind?: Kind; /** One of their own in place of what it wears. */ own?: Own; still?: boolean; show?: string; look?: boolean; /** Counts what there is to be glad about. */ cheers?: number } = $props();
  const is = $derived(kind ?? figure.kind), id = $props.id();
  const mine = $derived(own ?? (kind ? null : owns.worn));
  const NAMES: Partial<Record<Mood, State>> = { neutral: "idle", wink: "happy", worry: "sorry", urgent: "ask" };
  const at = $derived((NAMES[mood] ?? mood) as State);
  let svg = $state<SVGSVGElement>(), box = $state<HTMLElement>();
  let from: { x: number; y: number; moved: boolean } | null = null;
  const big = $derived(size > 90);
  function down(e: PointerEvent) {
    if (!big || e.button) return;
    from = { x: e.clientX, y: e.clientY, moved: false };
    box?.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!from) return void (big && e.pointerType === "mouse" && Math.abs(e.movementX) > 1 && pet(svg, e.movementX));
    const k = 200 / size, x = (e.clientX - from.x) * k, y = (e.clientY - from.y) * k;
    if (!from.moved && Math.hypot(x, y) < 8) return;
    from.moved = true;
    if (body) body.style.transform = `translate(${x / 2}%, ${Math.min(0, y) / 2}%) rotate(${Math.max(-14, Math.min(14, e.movementX))}deg)`;
    hold(svg, { x: Math.max(-140, Math.min(140, x)), y: Math.max(-120, Math.min(0, y)) });
  }
  function up() {
    const was = from;
    from = null;
    hold(svg, null);
    if (was && !was.moved) jump(svg, 0.7);
    if (body && was?.moved) springs([{ transform: body.style.transform }, { transform: "translateY(4%) scale(1.06, 0.94)", offset: 0.55 }, { transform: "translateY(-2%) scale(0.98, 1.02)", offset: 0.78 }, { transform: "none" }], 520);
    else if (was) hop();
    if (body) body.style.transform = "";
  }
  // Their own figures move by themselves; being carried, tapped and glad comes from here.
  let body = $state<HTMLElement>();
  const springs = (k: Keyframe[], ms: number) => void (stills() || body?.animate(k, { duration: ms, easing: "cubic-bezier(.3,.7,.3,1)" }));
  const hop = () => springs([{ transform: "none" }, { transform: "scale(1.07, 0.9)", offset: 0.18 }, { transform: "translateY(-14%) scale(0.95, 1.06)", offset: 0.45 }, { transform: "translateY(0) scale(1.06, 0.93)", offset: 0.75 }, { transform: "none" }], 620);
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
    if (had >= 0 && cheers > had) jump(svg), hop(), confetti();
    had = cheers;
  });
</script>

{#snippet snore()}<g class="zz" aria-hidden="true"><path data-p="z0" d="M-6 -6H6L-6 6H6" /><path data-p="z1" d="M-6 -6H6L-6 6H6" /></g>{/snippet}
{#snippet oval(p: string)}<g data-p={p}><ellipse rx="7" ry="9.5" class="eye" /><circle cx="2.2" cy="-3.6" r="2.3" class="gl" /></g>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span class="bud" class:big bind:this={box} style:--bs={`${size / 16}rem`} aria-hidden="true" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
  {#if mine}{#key mine.id}<span class="mine" bind:this={body}>{#if mine.kind === "made"}<Clips f={mine} state={at} {size} {still} {show} />{:else if mine.kind === "pet"}<Sheet f={mine} state={at} {size} {still} />{/if}</span>{/key}
  {:else if is === "face"}<Mascot {mood} size={size * 0.86} {look} />
  {:else}{#key is}
    <svg viewBox="0 0 200 200" bind:this={svg} use:alive={{ draw: DRAWS[is], mood, big }}>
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
      {:else if is === "fluff"}
        <g data-p="all">
          <ellipse data-p="fl" rx="13" ry="6.5" class="foot" /><ellipse data-p="fr" rx="13" ry="6.5" class="foot" />
          <path data-p="al" d="M-6 0Q-9 34 0 44Q9 34 6 0Z" class="fur" /><path data-p="ar" d="M-6 0Q-9 34 0 44Q9 34 6 0Z" class="fur" />
          <path data-p="fur" class="fur" /><g data-p="ball"><circle cx="100" cy="122" r="53" class="fur" /><circle cx="100" cy="119" r="38" class="fur2" /></g><path data-p="fur2" class="fur2" />
          <g data-p="face"><g data-p="cheeks" class="cheek"><ellipse cx="62" cy="133" rx="8" ry="5" /><ellipse cx="138" cy="133" rx="8" ry="5" /></g>
            {#each ["el", "er"] as p (p)}<g data-p={p}><circle r="18" class="white" /><g data-p="{p}p"><circle r="10.5" class="eye" /><circle cx="3.6" cy="-4" r="3.6" class="gl" /></g></g>{/each}
            <path data-p="lids" class="lids" /><path data-p="mouth" class="mouth" /></g>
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
