<script lang="ts">
  // What waits for the person, in every app and here, as one list: most of it
  // is settled right in its line, with the answers the app itself offers, the
  // first what it recommends (E-1131). What was answered says so where it
  // stood, so nothing moves under a finger.
  import { flip } from "svelte/animate";
  import { slide } from "svelte/transition";
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { arrived } from "@cell/ui/keyboard";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { due } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import { still, type Ui } from "./ui.svelte.ts";
  import type { Wait } from "./waits.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), n = $derived(s.open.length);
  const calm = still() ? 0 : 320;
</script>

{#snippet face(x: Wait)}
  {@const app = s.item(x.app)}
  {#if app || x.label}<AppIcon title={app?.label ?? x.label} mark={app?.mark} size={44} />
  {:else}<span class="ic0">{#if x.way?.to === "talk"}<Mascot size={34} />{:else}<Icon name="tools" size={22} />{/if}</span>{/if}
{/snippet}
{#snippet says(x: Wait)}
  <b>{x.title}</b>
  {#if x.why}<small class="x">{x.why}</small>{/if}
  {#if x.urgent || x.label || x.due}<small class="m">{#if x.urgent}<em>{w.wait.urgent}</em>{/if}{#if x.label}<span>{x.label}</span>{/if}{#if x.due}<span class:late={x.late}>{x.due}</span>{/if}</small>{/if}
{/snippet}

<div class="scroll">
  <div class="top"><h1>{w.wait.title}</h1>{#if s.waits.length}<p>{w.wait.sub(n)}</p>{/if}</div>
  {#if s.waits.length}
    <ul class="wts">
      {#each s.waits as x (x.id)}
        {@const g = s.of(x.id)}
        <li class="wt {g?.st ?? ''}" animate:flip={{ duration: calm }} out:slide={{ duration: calm }}>
          {@render face(x)}
          {#if x.way?.to === "talk"}<button class="wx" onclick={(e) => ui.look(x, e)}>{@render says(x)}</button>
          {:else if x.way}<a class="wx" href={x.way.url} onclick={(e) => ui.look(x, e)}>{@render says(x)}</a>
          {:else}<div class="wx">{@render says(x)}</div>{/if}
          {#if g?.st === "soon"}
            <div class="wa" use:arrived><span>{w.wait.soon(g.label)}</span><button class="b take" onclick={() => s.takeBack(x.id)}>{w.cancel}<span class="vh">: {x.title}</span></button></div>
          {:else if g?.st === "going"}
            <div class="wa" use:arrived><span class="tk-dots" aria-label={w.wait.going}><i></i><i></i><i></i></span></div>
          {:else if g?.st === "done"}
            <div class="wa" use:arrived><span class="ok"><Icon name="check" size={18} />{w.wait.done}</span></div>
          {:else if g?.st === "later"}
            <div class="wa" use:arrived><span>{w.wait.back}</span><button class="b" onclick={() => ui.bring(x.id)}>{w.undo}<span class="vh">: {x.title}</span></button></div>
          {:else}
            <div class="wa">
              {#each x.answers as a, i}<button class="b" class:p={!i && !g} use:arrived onclick={() => s.give(x, a)}>{a.label}<span class="vh">: {x.title}</span></button>{/each}
              {#if g || (!x.answers.length && x.way)}
                {#if x.way?.to === "talk"}<button class="b" class:p={!g} use:arrived onclick={(e) => ui.look(x, e)}>{w.wait.look}<span class="vh">: {x.title}</span></button>
                {:else if x.way}<a class="b" class:p={!!g} href={x.way.url} use:arrived onclick={(e) => ui.look(x, e)}>{x.label && g ? w.wait.lookIn(x.label) : w.wait.look}<span class="vh">: {x.title}</span></a>{/if}
              {/if}
              <span class="more">
                {#if s.ai && x.way?.to !== "talk"}<button class="stp" title={w.wait.ask} aria-label="{w.wait.ask}: {x.title}" onclick={() => ui.askAbout(x)}><Icon name="chat" size={16} /></button>{/if}
                {#if x.later !== null}<button class="stp" title={w.wait.later} aria-label="{w.wait.later}: {x.title}" onclick={() => ui.putOff(x)}><Icon name="clock" size={16} /></button>{/if}
              </span>
            </div>
            {#if g?.why}<p class="wn" role="alert"><b>{w.wait.failed}</b> {g.why}</p>{/if}
          {/if}
        </li>
      {/each}
    </ul>
  {:else if s.inbox}
    <div class="all-done"><Mascot mood="happy" size={104} /><h2>{w.wait.none}</h2><p>{w.wait.noneWhy}</p><button class="b" onclick={ui.home}>{w.wait.apps}</button></div>
  {:else}<p class="lookup">{w.wait.looking}</p>{/if}
  {#if s.quiet.length}<p class="wq"><i class="dot none"></i>{w.wait.quiet(s.quiet)}</p>{/if}
  {#if s.putAway.length}
    <h2 class="wh">{w.wait.put}</h2>
    <ul class="wts put">
      {#each s.putAway as x (x.id)}
        <li class="wt">{@render face(x)}<div class="wx"><b>{x.title}</b><small class="m">{#if x.label}<span>{x.label}</span>{/if}<span>{due(x.later!)}</span></small></div><div class="wa"><button class="b" onclick={() => ui.bring(x.id)}>{w.wait.now}<span class="vh">: {x.title}</span></button></div></li>
      {/each}
    </ul>
  {/if}
  {#if s.offers && s.inbox}<div class="wo"><span>{w.tell.offer}</span><button class="b" onclick={() => ui.go("tell")}>{w.tell.offerYes}</button></div>{/if}
</div>
{#if !ui.phone}<button class="xx" aria-label={w.close} onclick={ui.home}><Icon name="x" size={18} /></button>{/if}
