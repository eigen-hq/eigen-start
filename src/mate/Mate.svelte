<script lang="ts">
  // The way in: the sign-in, then the assistant. What stands in the way is
  // said here, and tried again by itself where it passes.
  import Icon from "@cell/ui/Icon.svelte";
  import { finishSignIn, handsOver, LoginError, signIn, SignInAway } from "../lib/api/auth.ts";
  import { onOver, onWho } from "../lib/api/client.ts";
  import { fault, over, type Fault } from "../lib/fault.ts";
  import { look } from "../lib/look.svelte.ts";
  import { w } from "../lib/words/index.ts";
  import Again from "../start/Again.svelte";
  import { again } from "../start/again.svelte.ts";
  import { back } from "./tools.svelte.ts";
  import Room from "./Room.svelte";
  import { Desk } from "./desk.svelte.ts";
  import Buddy from "./Buddy.svelte";
  import { figure, HUES } from "./figures/figure.svelte.ts";

  const d = new Desk();
  let failed = $state<(Fault & { login: boolean }) | null>(null), done = $state<{ title: string; why: string } | null>(null);
  onWho(again.ask);
  async function begin() {
    if (!failed?.passing) failed = null;
    try {
      back.take(); // from a tool's sign-in, which is none here
      await finishSignIn();
      await d.open();
      failed = null;
    } catch (e) {
      const away = e instanceof SignInAway, login = e instanceof LoginError;
      failed = { ...(login ? { title: away ? w.login.awayTitle : w.login.title, why: e.message, raw: "", passing: away } : fault(e)), login: login && !away };
    }
  }
  if (!handsOver((waited) => (done = { title: w.again.handed, why: w.again.handedWhy(waited) }))) void begin();
  onOver((e) => {
    d.close();
    failed = { ...over(e, { company: "" }), login: true };
  });
  $effect(() => () => d.close());
  $effect(() => {
    if (!failed?.passing) return;
    const t = setTimeout(begin, 8000);
    return () => clearTimeout(t);
  });
  $effect(() => {
    document.documentElement.dataset.tone = look.tone === "light" ? "paper" : "dark";
  });
</script>

<div class="scr mate" data-tone={look.tone} data-device={d.phone ? "phone" : "desk"} style:--hue={HUES[figure.hue]}>
  {#if d.ready && !failed}
    <svelte:boundary onerror={(e) => (console.error(e), d.close(), (failed = { ...fault(e), title: w.fail.drawn, why: w.fail.drawnWhy, login: false }))}><Room {d} /></svelte:boundary>
  {:else if done || failed}
    <main class="stop" role={failed ? "alert" : "status"}>
      <Buddy mood={failed ? "sorry" : "happy"} size={104} />
      <h1>{(done ?? failed)!.title}</h1><p>{(done ?? failed)!.why}</p>
      {#if failed}<button class="b p big" onclick={() => (failed!.login ? void signIn() : void begin())}>{failed.login ? w.login.again : w.fail.again}</button>
        {#if failed.raw}<details class="how"><summary>{w.fail.details}<Icon name="caret" size={12} /></summary><pre>{failed.raw}</pre></details>{/if}{/if}
    </main>
  {/if}
</div>
{#if again.asked}<Again {...again.asked} />{/if}
