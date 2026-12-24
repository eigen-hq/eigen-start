<script lang="ts">
  // Who is greeted, and how their things are, in one line.
  import { w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), n = $derived(s.apps.length);
  const say = $derived.by((): { h: string; p: string; agent?: boolean } => {
    const down = s.items.find((a) => a.state === "down"), wait = s.items.find((a) => a.state === "ask"), soon = s.items.find((a) => a.state === "new");
    const hi = w.hello(new Date().getHours(), s.name);
    if (s.kind === "lost") return { h: w.home.lost, p: w.home.lostWhy };
    if (s.joining) return { h: s.first ? w.home.first(s.company) : hi, p: w.home.joining };
    if (s.born && s.born === s.mine?.id) return { h: w.home.joined, p: w.home.joinedWhy };
    if (s.guest) return { h: hi, p: n ? w.home.guest(s.company, n, s.until) : w.home.guestNone(s.company) };
    if (!n) return { h: s.first ? w.home.first(s.company) : hi, p: s.ai ? w.home.none : w.home.noneQuiet };
    if (s.first) return { h: w.home.first(s.company), p: w.home.firstApps(n) };
    if (down) return { h: hi, p: w.home.down(down.label) };
    if (soon) return { h: hi, p: w.home.coming(soon.label), agent: true };
    if (wait) return { h: hi, p: w.home.asked(wait.label) };
    return { h: hi, p: w.home.fine };
  });
</script>

<h1>{say.h}</h1>
<p>{#if say.agent}<span class="agentv">{say.p}</span>{:else}{say.p}{/if}</p>
