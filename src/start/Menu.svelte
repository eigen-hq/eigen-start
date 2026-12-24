<script lang="ts">
  // What one can do about an app, right where it stands.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import type { IconName } from "@cell/ui/icons";
  import { w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const m = $derived(ui.menu!), a = $derived(m.app), s = $derived(ui.w);
  type Do = { icon: IconName; label: string; run: () => void; href?: string };
  const todo = $derived.by((): Do[] => {
    const out: Do[] = [];
    if (a.url) {
      if (a.state) out.push({ icon: "arrow", label: w.open, run: () => ui.enter(a) });
      out.push({ icon: "go", label: w.app.newTab, href: a.url, run: () => s.countOpen(a.name) });
    }
    if (a.request) {
      const id = a.request, r = s.requests.find((x) => x.id === id);
      out.push({ icon: "chat", label: w.app.how, run: () => ui.open(id) });
      if (r?.next.includes("withdraw")) out.push({ icon: "x", label: w.app.withdraw, run: () => s.withdraw(id).then(() => ui.tell(w.app.withdrawn(a.label)), ui.oops) });
    } else if (s.ai) out.push(a.state === "down" ? { icon: "chat", label: w.app.what, run: () => void ui.ask(w.app.whatAsk(a.label)) } : { icon: "wrench", label: w.app.wrong, run: () => void ui.fill(`${w.app.wrongAsk(a.label)} `) });
    if (!ui.phone && !a.request) out.push({ icon: "phone", label: w.app.phone, run: () => void ui.go("mob") });
    return out;
  });

  let el = $state<HTMLElement>(), left = $state(0), top = $state(0);
  const width = 264;
  $effect(() => {
    if (!el) return;
    const W = ui.root.offsetWidth, H = ui.root.offsetHeight, h = el.offsetHeight, below = m.at.y + m.at.h + 10;
    left = Math.max(12, Math.min(W - width - 12, m.at.x + m.at.w / 2 - width / 2));
    top = below + h < H - 10 ? below : Math.max(10, m.at.y - h - 10);
    const back = document.activeElement as HTMLElement | null;
    el.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    return () => back?.isConnected && back.focus({ preventScroll: true });
  });
  function keys(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const l = [...el!.querySelectorAll<HTMLElement>("[role=menuitem]")], i = l.indexOf(document.activeElement as HTMLElement);
    l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length]?.focus();
  }
  const run = (d: Do) => ((ui.menu = null), d.run());
</script>

<div class="pop" role="menu" tabindex="-1" aria-label={a.label} bind:this={el} style:left="{left}px" style:top="{top}px" style:width="{width}px" onkeydown={keys}>
  <div class="pt"><AppIcon title={a.label} mark={a.mark} class={a.state} size={40} /><span><b>{a.label}</b><small>{a.note || a.product || a.use}</small></span></div>
  {#each todo as d (d.label)}
    {#if d.href}<a role="menuitem" href={d.href} target="_blank" rel="noopener" onclick={() => run(d)}><Icon name={d.icon} size={18} />{d.label}</a>
    {:else}<button role="menuitem" onclick={() => run(d)}><Icon name={d.icon} size={18} />{d.label}</button>{/if}
  {/each}
</div>
