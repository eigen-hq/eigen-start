<script lang="ts">
  // One app: its logo, what it is for, and the way in. It is a link, so a
  // new tab, a bookmark or dragging it out works as everywhere.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import { w } from "../lib/words/index.ts";
  import type { Item } from "./shelf.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui, app, i = 0, wide = false }: { ui: Ui; app: Item; i?: number; /** With what one does in it beside the name. */ wide?: boolean } = $props();
  const landed = $derived(!app.state && !ui.w.often[app.name] && (ui.w.isNew(app.name, 3600_000) || ui.w.requests.some((r) => r.state === "ready" && r.app?.name === app.name && Date.now() - new Date(r.changedAt).getTime() < 3600_000)));
  const more = $derived(app.note || app.use || app.product), waits = $derived(ui.w.waitsIn(app.name));
  let hold: ReturnType<typeof setTimeout> | undefined, held = false;
  function touch(e: TouchEvent) {
    const el = e.currentTarget as Element;
    held = false;
    hold = setTimeout(() => ((held = true), ui.showMenu(app, el)), 480);
  }
  const lift = () => clearTimeout(hold);
</script>

<a class="ap {app.state}" class:landed style:--i={i} href={app.url ?? "#"} data-app={app.name} title={wide ? undefined : [app.product, more].filter(Boolean).filter((x, n, l) => l.indexOf(x) === n).join(" | ")}
  role={app.state ? "button" : undefined} aria-haspopup={app.state ? "menu" : undefined} draggable={!!app.url}
  onclick={(e) => (held ? (e.preventDefault(), (held = false)) : ui.tap(e, app))}
  oncontextmenu={(e) => (e.preventDefault(), ui.showMenu(app, e.currentTarget))} ontouchstart={touch} ontouchend={lift} ontouchmove={lift} ontouchcancel={lift}>
  <AppIcon title={app.label} mark={app.mark} class={app.state} size="var(--ai)">{#if waits}<i class="n" aria-hidden="true">{waits > 99 ? "99+" : waits}</i>{/if}</AppIcon><span>{app.label}{#if wide && more}<small>{more}</small>{:else if app.note}<span class="vh">, {app.note}</span>{/if}{#if waits}<span class="vh">, {w.wait.count(waits)}</span>{/if}</span>
</a>
