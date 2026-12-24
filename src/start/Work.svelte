<script lang="ts">
  // Where one finds, asks and has things done.
  import Icon from "@cell/ui/Icon.svelte";
  import Mascot from "@cell/ui/Mascot.svelte";
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Prose from "../lib/Prose.svelte";
  import { ago } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import Asked from "./Asked.svelte";
  import Hits from "./Hits.svelte";
  import Side from "./Side.svelte";
  import Talk from "./Talk.svelte";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w), r = $derived(s.requests.find((x) => x.id === ui.talk));
  const e = $derived(ui.entry), app = $derived(e?.app ? s.item(e.app) : undefined);
  // Where the agent is at it, a person can still take over.
  const human = $derived(s.ai && ui.mode === "talk" && !!ui.conversation?.t && !ui.conversation.closed && !ui.conversation.busy);
</script>

<aside class="lft">
  <button class="fc" onclick={ui.fresh} aria-label={w.side.fresh}><Mascot mood={s.ai ? (ui.mood === "neutral" ? "listen" : ui.mood) : "sleep"} size={104} look={s.ai} /></button>
  <div class="sd"><Side {ui} /></div>
</aside>
<div class="ct" data-mode={ui.mode}>
  {#if ui.mode === "start"}
    <div class="st0">
      {#if s.ai}
        <h2>{s.first ? w.start.first : w.start.title}</h2><p>{w.start.sub}</p>
        <div class="hits">{#each ui.ideas as [icon, text, sub], i (text)}<button class="hit" style:--i={i} aria-selected={i === ui.sel} role="option" onclick={() => ui.ask(text)}><span class="ic0"><Icon name={icon as "ai"} size={20} /></span><span><b>{text}</b><small>{sub}</small></span></button>{/each}</div>
      {:else}<h2>{w.start.quiet}</h2><p>{w.start.quietSub}</p>{/if}
    </div>
  {:else if ui.mode === "hits"}<Hits {ui} />
  {:else if ui.mode === "read" && e}
    <article class="read">
      <h2>{e.title}</h2><p class="by">{#if app}<AppIcon title={app.label} mark={app.mark} size={20} />{/if}{[app?.label ?? (e.mine ? w.hits.mine : w.hits.from(e.owner)), ago(e.updatedAt)].join(" | ")}</p>
      {#if e.body !== undefined}<Prose text={e.body} leads={s.leads} />{:else if e.snippet}<p>{e.snippet}</p>{/if}
      {#if e.links?.length}<div class="src">{#each e.links.filter((l) => l.kind !== "guide" && l.kind !== "reference").slice(0, 4) as l (l.id)}{@const a = l.app ? s.item(l.app) : undefined}<button onclick={() => ui.read({ ...e, id: l.id, title: l.title, app: l.app, ref: undefined, body: undefined, snippet: undefined, links: undefined })}><AppIcon title={a?.label ?? l.title} mark={a?.mark} size={34} /><span><b>{l.title}</b><small>{a?.label ?? ""}</small></span></button>{/each}</div>{/if}
    </article>
  {:else if r}<Asked {ui} {r} />
  {:else}<Talk {ui} />{/if}
</div>
{#if !ui.phone}
  <div class="tr0">
    {#if human}<button class="b hm" onclick={() => ui.say(w.side.humanAsk)}><Icon name="user" size={14} />{w.side.human}</button>{/if}
    <button class="xx" aria-label={w.close} onclick={ui.home}><Icon name="x" size={18} /></button>
  </div>
{/if}
