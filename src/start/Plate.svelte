<script lang="ts">
  // The back of a computer: what sticks on it says how it is and what to
  // do, and the latch locks it. On a phone the lid shows the mark and the
  // rest lies below it.
  import Icon from "@cell/ui/Icon.svelte";
  import type { IconName } from "@cell/ui/icons";
  import { say } from "@cell/ui/keyboard";
  import Mark from "@cell/ui/Mark.svelte";
  import { onDay } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import { kind, says, stickers, title, type Device } from "./computers.ts";
  import Latch from "./Latch.svelte";
  import { onLinux } from "./world.svelte.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui, part = "all" }: { ui: Ui; part?: "all" | "lid" | "rest" } = $props();
  const s = $derived(ui.w);
  // While it turns away it still shows how it was: the lid says the rest.
  let d = $state.raw<Device | undefined>();
  $effect.pre(() => {
    const now = s.devices.find((x) => x.id === ui.dev);
    if (!ui.leaving) d = now;
  });
  const k = $derived(d ? kind(d) : "none");
  const others = $derived(s.devices.length > 0);
  // Joining from here needs the program for this machine.
  const here = $derived(!d && !others && !ui.phone && onLinux());
  let red = $state(false), copied = $state(false), sure = $state(false);
  $effect(() => {
    void ui.dev;
    sure = false;
  });
  $effect(() => {
    if (here) void s.readCode().catch(ui.oops);
  });
  const arm = /aarch64|arm64/i.test(navigator.userAgent);
  const file = $derived(s.code?.packages.find((p) => p.kind === (red ? "rpm" : "deb") && p.arch === (arm ? "arm64" : "amd64"))?.url);
  type Stick = { icon?: IconName; no?: string; a: string; b: string; tone?: string };
  const plate = $derived.by((): { h: string; p: string; l: Stick[] } => {
    if (d) return { h: title(d), p: says(d), l: stickers(d, s.company || w.someone) };
    if (others) return { h: w.plate.new.h, p: w.plate.new.p, l: w.plate.new.steps.map(([a, b], i) => ({ no: String(i + 1), a: a!, b: b! })) };
    if (here) return { h: w.plate.none.h, p: w.plate.none.p, l: w.plate.none.steps.map(([a, b], i) => ({ no: String(i + 1), a: a!, b: b! })) };
    const [first, then] = w.plate.phone.steps as [string[], string[]], eye = w.plate.private(s.company || w.someone);
    return { h: w.plate.phone.h, p: w.plate.phone.p, l: [{ icon: "laptop", a: first[0]!, b: first[1]! }, { icon: "shield", a: then[0]!, b: then[1]! }, { icon: "eye", a: eye[0]!, b: eye[1]! }] };
  });
  const remind = $derived(k === "todo" && s.ai && d!.issues.some((i) => i.key === "restart") ? w.plate.at[new Date().getHours() < 15 ? 0 : 1] : "");
  const help = $derived(k === "todo" && s.ai && !remind ? d!.issues[0] : undefined);
  const away = $derived(k === "quiet" || d?.state === "waiting");
  async function copy() {
    await navigator.clipboard.writeText(s.code!.command);
    copied = true;
    say(w.talk.copied);
    setTimeout(() => (copied = false), 2000);
  }
</script>

{#if part !== "rest"}<div class="logo" aria-hidden="true"><Mark size={ui.phone ? 64 : 150} /></div>{/if}
{#if part !== "lid"}
  <div class="ph0"><h1>{plate.h}</h1><p><i class="dot {{ lost: 'bad', todo: 'warn', quiet: 'none', none: 'none', good: '' }[k as 'good']}"></i>{plate.p}</p>{#if d && !ui.phone}<small>{w.computer.since(onDay(d.joined))}</small>{/if}</div>
  <ul class="stk">
    {#each plate.l as x, i (x.a)}<li class={x.tone} style:--i={i}>{#if x.no}<b class="no">{x.no}</b>{:else if x.icon}<Icon name={x.icon} size={22} />{/if}<span><b>{x.a}</b><small>{x.b}</small></span></li>{/each}
  </ul>
  <div class="ft">
    {#if here}
      <button class="b p big" disabled={!file} onclick={() => file && ui.join(file)}>{w.plate.none.load}</button>
      <span class="ways"><button class="lk" onclick={() => (red = !red)}>{red ? w.plate.none.otherBack : w.plate.none.other}</button>{#if s.code}<button class="lk" onclick={copy}>{copied ? w.talk.copied : w.plate.none.line}</button>{/if}<small>{copied ? w.plate.none.lineWhy : w.plate.private(s.company || w.someone)[1]}</small></span>
    {:else if d}
      {#if remind}<button class="b" onclick={() => ui.ask(w.plate.remindAsk(title(d!), remind!))}>{w.plate.remind(remind)}</button>
      {:else if help}<button class="b" onclick={() => ui.ask(w.plate.helpAsk(title(d!), w.plate.issue[help.key]![0]))}>{w.plate.help}</button>
      {:else if away}<button class="b" onclick={() => (sure ? ui.takeOff(d!.id) : (sure = true))}>{sure ? w.plate.removeSure : w.plate.remove}</button>{/if}
      {#key d.id + k}<Latch name={title(d)} on={k === "lost"} short={ui.phone} done={() => (k === "lost" ? ui.unlock(d!.id) : ui.lock(d!.id))} />{/key}
    {:else if ui.phone}<small>{w.plate.phone.linux}</small>{/if}
  </div>
{/if}
