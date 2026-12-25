<script lang="ts">
  // The way in: the sign-in, then who the person is; until then the laptop
  // stands there closed, and says so if it cannot open.
  import Icon from "@cell/ui/Icon.svelte";
  import Mark from "@cell/ui/Mark.svelte";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { BRAND } from "./brand.ts";
  import { finishSignIn, handsOver, LoginError, signedInFor, signIn, signInAgain, SignInAway, type Change } from "./lib/api/auth.ts";
  import { api, must, onOver, onWho } from "./lib/api/client.ts";
  import { fault, over, type Fault } from "./lib/fault.ts";
  import { look } from "./lib/look.svelte.ts";
  import { w } from "./lib/words/index.ts";
  import Again from "./start/Again.svelte";
  import { again } from "./start/again.svelte.ts";
  import Start from "./start/Start.svelte";
  import { World } from "./start/world.svelte.ts";

  const world = new World();
  let failed = $state<(Fault & { login: boolean }) | null>(null);
  // They signed in once more (E-1142), and this page has nothing else for them.
  let done = $state<{ title: string; why: string } | null>(null);
  onWho(again.ask);
  async function begin() {
    // What stood in the way stays in sight until it is gone: it is tried every few seconds.
    if (!failed?.passing) failed = null;
    try {
      await finishSignIn();
      // An app wants to know that it is them, and has no sign-in of its own to ask. Who they are is noted for it.
      if (location.pathname === "/again") {
        if (signedInFor() > HOUR) return await signInAgain(HOUR);
        must(await api.GET("/v0/whoami"));
        return void (done = { title: w.again.thanks, why: w.again.thanksWhy });
      }
      // A link of the platform leads straight to a new password or phone.
      const change = new URLSearchParams(location.search).get("change");
      if (location.pathname === "/me" && (change === "password" || change === "phone")) return await signIn(change as Change);
      await world.start();
      failed = null;
    } catch (e) {
      const away = e instanceof SignInAway, login = e instanceof LoginError;
      failed = { ...(login ? { title: away ? w.login.awayTitle : w.login.title, why: e.message, raw: "", passing: away } : fault(e)), login: login && !away };
    }
  }
  const HOUR = 3600;
  // The small window of somebody who signed in once more.
  if (!handsOver((waited) => (done = { title: w.again.handed, why: w.again.handedWhy(waited) }))) void begin();
  // Their account was closed while the page is open: the laptop closes too, and says so.
  onOver((e) => {
    world.stop();
    failed = { ...over(e, { company: world.ready ? world.company : "", invitedBy: world.who?.outside?.invitedBy }), login: true };
  });
  $effect(() => () => world.stop());
  // What answers again by itself is tried again by itself.
  $effect(() => {
    if (!failed?.passing) return;
    const t = setTimeout(begin, 8000);
    return () => clearTimeout(t);
  });
  $effect(() => {
    document.documentElement.dataset.tone = look.tone === "light" ? "paper" : "dark";
  });
</script>

{#if world.ready && !failed}<svelte:boundary onerror={(e) => (console.error(e), world.stop(), (failed = { ...fault(e), title: w.fail.drawn, why: w.fail.drawnWhy, login: false }))}><Start {world} /></svelte:boundary>
{:else}
  <div class="scr s-lap" data-tone={look.tone} data-k="off" data-view="home">
    <div class="room" aria-hidden="true"><i></i><i></i></div>
    <header class="hd"><span class="brand"><Mark size={24} /><b>{BRAND.product}</b></span></header>
    <main tabindex="-1">
    <div class="lt">
      <div class="turn"><div class="lid"><div class="frame" aria-hidden="true"><div class="wall"></div></div></div><div class="strip" aria-hidden="true"><span></span><i class="led"></i><span></span></div></div>
    </div>
    {#if done}
      <div class="stop" role="status">
        <Mascot mood="happy" size={96} />
        <h1>{done.title}</h1><p>{done.why}</p>
        <a class="b big" href="/">{w.again.home}</a>
      </div>
    {:else if failed}
      <div class="stop" role="alert">
        <Mascot mood="sorry" size={96} />
        <h1>{failed.title}</h1><p>{failed.why}</p>
        <button class="b p big" onclick={() => (failed!.login ? void signIn() : void begin())}>{failed.login ? w.login.again : w.fail.again}</button>
        {#if failed.raw}<details class="how"><summary>{w.fail.details}<Icon name="caret" size={12} /></summary><pre>{failed.raw}</pre></details>{/if}
      </div>
    {/if}
    </main>
  </div>
{/if}
{#if again.asked}<Again {...again.asked} />{/if}
