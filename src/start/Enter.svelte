<script lang="ts">
  // Something opens: its tile flies to the middle while the screen becomes
  // the whole window, and the browser is on its way there meanwhile.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import { say } from "@cell/ui/keyboard";
  import { still, type Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const e = $derived(ui.entering!);
  const hex = $derived(e.mark && "hex" in e.mark ? `#${e.mark.hex}` : "var(--g2)");
  let el = $state<HTMLElement>(), fly = $state<HTMLElement>();
  const S = $derived(ui.phone ? 96 : 120);
  $effect(() => {
    if (!el || !fly) return;
    const W = ui.root.offsetWidth, H = ui.root.offsetHeight, b = e.from ?? { x: W / 2 - 32, y: H / 2 - 32, w: 64, h: 64 };
    const r = ui.phone ? b : (ui.box(ui.root.querySelector(".scn")) ?? b);
    const end = `translate(${W / 2 - S / 2}px, ${H / 2 - S * 0.85}px)`, ez = "cubic-bezier(.22,1,.36,1)";
    const clip = `inset(${r.y}px ${W - r.x - r.w}px ${H - r.y - r.h}px ${r.x}px round 14px)`, full = "inset(0px 0px 0px 0px round 0px)";
    fly.style.transform = end;
    say(`${e.label}. ${e.sub}`);
    if (!still()) {
      el.animate([{ clipPath: clip, opacity: ui.phone ? 1 : 0.2 }, { opacity: 1, offset: 0.25 }, { clipPath: full }], { duration: 760, easing: ez });
      fly.animate([{ transform: `translate(${b.x}px, ${b.y}px) scale(${b.w / S})` }, { transform: end }], { duration: 760, easing: ez });
      if (!ui.phone) ui.turn.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }], { duration: 760, easing: ez });
    }
    const go = setTimeout(() => location.assign(e.url), still() ? 0 : 380);
    // Back on this page, or an address that never answered: the page is there again.
    const away = setTimeout(() => (ui.entering = null), 15_000);
    return () => (clearTimeout(go), clearTimeout(away));
  });
</script>

<div class="enter" bind:this={el} style:--c={hex}>
  <div class="fly" bind:this={fly}><AppIcon title={e.label} mark={e.mark} size={S} /></div>
  <div class="tx"><b>{e.label}</b><small>{e.sub}</small></div>
</div>
