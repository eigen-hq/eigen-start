<script lang="ts">
  // Who is greeted, and how their things are, in one line.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { say as aloud } from "@cell/ui/keyboard";
  import { w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), n = $derived(s.apps.length);
  // What waits for them takes the place of a line that all is well or on its way, never that of one they have to know.
  const open = $derived(s.open), faces = $derived([...new Set(open.map((x) => x.app))].flatMap((a) => s.item(a) ?? []).slice(0, 3));
  const say = $derived.by((): { h: string; p: string; agent?: boolean; /** It gives way to what waits. */ mild?: boolean } => {
    // What keeps someone from their work comes before what somebody switched off.
    const away = s.items.filter((a) => a.away && a.away !== "paused"), gone = away.find((a) => a.away === "down") ?? away[0] ?? s.items.find((a) => a.away);
    const wait = s.items.find((a) => a.state === "ask"), soon = s.items.find((a) => a.state === "new");
    const hi = w.hello(new Date().getHours(), s.name);
    if (s.kind === "lost") return { h: w.home.lost, p: s.out ? w.home.lostOut : w.home.lostWhy };
    if (s.joining) return { h: s.first ? w.home.first(s.company) : hi, p: w.home.joining };
    if (s.born && s.born === s.mine?.id) return { h: w.home.joined, p: w.home.joinedWhy };
    if (s.guest) return { h: hi, p: n ? w.home.guest(s.company, n, s.until) : w.home.guestNone(s.company) };
    if (!n) return { h: s.first ? w.home.first(s.company) : hi, p: s.ai ? w.home.none : w.home.noneQuiet };
    if (s.first) return { h: w.home.first(s.company), p: w.home.firstApps(n) };
    if (away.length > 1) return { h: hi, p: away.length === n ? w.home.awayAll : w.home.awayMore(away.length) };
    if (gone?.away) return { h: hi, p: n === 1 ? w.home.awayAll : w.home.away[gone.away](gone.label) };
    if (soon) return { h: hi, p: w.home.coming(soon.label), agent: true, mild: true };
    if (wait) return { h: hi, p: w.home.asked(wait.label), mild: true };
    return { h: hi, p: w.home.fine, mild: true };
  });
  // Whoever listens is greeted too, and hears when it changes.
  let told = "";
  $effect(() => {
    const now = [`${say.h}${/[.!?]$/.test(say.h) ? "" : "."}`, open.length && say.mild ? "" : say.p, open.length ? `${w.wait.count(open.length)}.` : ""].filter(Boolean).join(" ");
    if (!ui.live || ui.view !== "home" || now === told) return;
    aloud((told = now));
  });
</script>

<h1>{say.h}</h1>
{#if !open.length || !say.mild}<p>{#if say.agent}<span class="agentv">{say.p}</span>{:else}{say.p}{/if}</p>{/if}
{#if open.length}<button class="wpill" onclick={() => ui.go("inbox")}>{#each faces as a (a.name)}<AppIcon title={a.label} mark={a.mark} size={24} />{/each}<span>{w.wait.count(open.length)}</span><Icon name="arrow" size={16} /></button>{/if}
