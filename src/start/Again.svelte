<script lang="ts">
  // Asks somebody who has been signed in for a while to do it once more, before
  // what does lasting harm (E-1142). They do it at the sign-in, in a small
  // window, never in a field of this page: a password goes nowhere else. What
  // they were doing stays there, and goes on by itself.
  import Mascot from "@cell/ui/Mascot.svelte";
  import { dialog } from "@cell/ui/keyboard";
  import { once, signInAgain, type Once } from "../lib/api/auth.ts";
  import type { ApiError } from "../lib/api/client.ts";
  import { installed } from "../lib/notices.ts";
  import { lang, w } from "../lib/words/index.ts";

  let { why, within, answer }: { why: ApiError; within: number; answer: (yes: boolean) => void } = $props();
  // Opened from the home screen there is no second window: the page itself goes there and comes back.
  const alone = installed();
  // The platform knows best why it asks; the page has words of its own for another language.
  const says = $derived(why.language === lang && why.problem.detail ? { title: `${why.problem.error}.`, why: why.problem.detail } : w.again);
  let ready = $state.raw<Once>();
  let small = $state.raw<Window | null>(null);
  let failed = $state(false);

  // Ready before the click: a browser opens a window only right at one.
  $effect(() => {
    let over = false;
    const prepare = () =>
      void once(within).then(
        (o) => {
          if (over) return o.stop();
          ready = o;
          // As somebody else this is not their page: it opens anew.
          o.done.then((same) => (same ? answer(true) : location.replace("/")), () => over || ((failed = true), (small = null), prepare()));
        },
        () => (failed = true),
      );
    if (!alone) prepare();
    return () => ((over = true), ready?.stop());
  });
  // They closed it without signing in: back to the question. It also closes
  // by itself after they did, a moment before the new sign-in is here.
  $effect(() => {
    if (!small) return;
    let gone = 0;
    const t = setInterval(() => small?.closed && ++gone > 3 && (small = null), 400);
    return () => clearInterval(t);
  });

  function go() {
    failed = false;
    small = ready?.open() ?? null;
    if (!small) void signInAgain(within);
  }
  const leave = () => (small?.close(), answer(false));
</script>

<svelte:window onkeydowncapture={(e) => e.key === "Escape" && (e.stopPropagation(), leave())} />

<div class="again" role="dialog" aria-label={says.title} tabindex="-1" use:dialog>
  <div class="ask">
    <Mascot mood={small ? "think" : failed ? "sorry" : "ask"} size={84} />
    <h2>{says.title}</h2>
    {#if small}<p role="status">{w.again.open}</p>
    {:else}
      <p>{says.why}</p>
      {#if failed}<p class="no" role="alert">{w.again.failed}</p>{/if}
    {/if}
    <div class="bts"><button class="b p big" disabled={!alone && !ready} onclick={go}>{small ? w.again.show : w.again.go}</button><button class="b big" onclick={leave}>{w.again.no}</button></div>
    {#if !small}<small>{alone ? w.again.whole : w.again.small}</small>{/if}
  </div>
</div>
