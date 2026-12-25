<script lang="ts">
  // On the phone: whether what waits for the person may come to it by itself
  // (E-1140). It asks before the browser does, sends the first message at
  // once, and where something is in the way it says which step comes next.
  import Icon from "@cell/ui/Icon.svelte";
  import { arrived } from "@cell/ui/keyboard";
  import { oClock } from "../lib/dates.ts";
  import { apple, can, installed, putOnScreen } from "../lib/notices.ts";
  import { w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), t = w.tell;
  let now = $state(can()), busy = $state(false), first = $state(false), sent = $state(false), screen = $state(putOnScreen.can);
  const st = $derived(s.tells && !busy ? "on" : now), hour = $derived(oClock(s.notices?.hour ?? 7));
  // On an iPhone the question itself comes only once it is opened from the home screen.
  $effect(() => {
    if (st !== "install") s.see("tell");
  });
  $effect(() => {
    void s.readNotices().catch(ui.oops);
    // They come back from the phone's settings, where they said yes after all.
    const back = () => (now = can());
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  });
  async function yes() {
    busy = true;
    try {
      if (await s.connect()) {
        first = sent = true;
        ui.smile();
        if (s.notices?.morning === "off") await s.setPrefs({ morning: "on" });
        await s.tryOut(s.tells);
      } else now = can();
    } catch (e) {
      ui.oops(e);
    }
    busy = false;
  }
  const once = () => s.tryOut(s.tells).then(() => ((sent = true), ui.tell(t.sent)), ui.oops);
  const off = () => s.disconnect(s.tells).then(() => (ui.tell(t.ended), ui.home()), ui.oops);
  const put = async () => (await putOnScreen.run(), (screen = putOnScreen.can));
  /** What it will look like: their own things where some wait right now. */
  const sample = $derived(s.open.length ? [w.wait.count(s.open.length), s.open[0]!.title] : t.sample);
</script>

{#snippet note(title: string, text: string, when: string)}
  <figure class="note" aria-label={t.looks}><img src="/icon-192.png" alt="" width="40" height="40" /><span><b>{title}</b><small>{text}</small></span><i>{when}</i></figure>
{/snippet}

<div class="scroll">
  {#if st === "on"}
    <div class="qs" use:arrived><h1>{first ? t.done : t.on}</h1><p>{first ? t.doneWhy : t.p(hour)}</p></div>
    {#if first}{@render note(t.first[0]!, t.first[1]!, t.just)}{:else}{@render note(sample[0]!, sample[1]!, hour)}{/if}
    {#if sent}<details class="how"><summary>{t.missing}<Icon name="caret" size={12} /></summary><p>{apple() ? t.missingApple : t.missingOther}</p><button class="b" onclick={once}>{t.again}</button></details>{/if}
    <div class="go">
      {#if screen}<button class="b" onclick={put}><Icon name="plus" size={16} />{t.screen}</button>{/if}
      <button class="b p" onclick={() => ui.go(s.open.length ? "inbox" : "home")}>{s.open.length ? t.see : t.apps}</button>
      {#if !first}<button class="b" onclick={once}>{t.try}</button><button class="b" onclick={off}>{t.off}</button>{/if}
    </div>
  {:else if st === "ask"}
    <div class="qs"><h1>{t.h}</h1><p>{t.p(hour)}</p></div>
    {@render note(sample[0]!, sample[1]!, hour)}
    <div class="go">
      <button class="b p" disabled={busy || !s.notices} onclick={yes}>{t.yes}</button>
      <button class="b" onclick={ui.home}>{t.no}</button>
    </div>
  {:else if st === "install"}
    <div class="qs"><h1>{t.install}</h1><p>{t.installWhy}</p></div>
    <ol class="stk">{#each t.steps as [a, b], i (a)}<li><Icon name={(["share", "plus", "phone"] as const)[i]!} size={24} /><span><b>{a}</b><small>{b}</small></span></li>{/each}</ol>
    <div class="go"><button class="b" onclick={ui.home}>{t.no}</button></div>
  {:else}
    <div class="qs" use:arrived><h1>{st === "denied" ? t.denied : t.cannot}</h1><p>{st === "no" ? t.cannotWhy : apple() ? t.deniedApple : installed() ? t.deniedApp : t.deniedOther}</p>{#if s.notices?.morning === "mail"}<p>{t.mail}</p>{/if}</div>
    <div class="go">
      {#if st === "denied"}<button class="b p" onclick={() => (now = can()) === "ask" && yes()}>{t.allowed}</button>{/if}
      <button class="b" onclick={ui.home}>{t.apps}</button>
    </div>
  {/if}
</div>
