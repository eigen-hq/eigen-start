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
  const large = $derived(ui.mode === "start" ? s.large() : ui.mode === "talk" && ui.conversation?.own ? s.large(ui.conversation.name) : "");
  // Where the agent is at it, a person can still take over.
  const human = $derived(s.ai && ui.mode === "talk" && !!ui.conversation?.t && !ui.conversation.own && !ui.conversation.closed && !ui.conversation.busy);
</script>

<div class="lft">
  <button class="fc" onclick={ui.fresh} aria-label={w.side.fresh}><Mascot mood={s.ai ? (ui.mood === "neutral" ? "listen" : ui.mood) : "sleep"} size={104} look={s.ai} /></button>
  <nav class="sd" aria-label={ui.mode === "hits" ? w.hits.in : w.head.past}><Side {ui} /></nav>
</div>
<div class="ct" data-mode={ui.mode}>
  {#if ui.mode === "start"}
    <div class="st0">
      {#if s.ai}
        <h1>{s.first ? w.start.first : w.start.title}</h1>
        <div class="hits" id="hits" role="listbox" aria-label={w.start.sub}>{#each ui.ideas as [icon, text, sub], i}<button class="hit" id="hit-{i}" style:--i={i} aria-selected={i === ui.sel} role="option" tabindex="-1" onclick={() => ui.idea(text)}><span class="ic0"><Icon name={icon as "ai"} size={20} /></span><span><b>{text}</b><small>{sub}</small></span></button>{/each}</div>
        {#if s.asleep}<a class="hit mate" href={s.asleep.page}><span class="ic0"><Icon name="user" size={20} /></span><span><b>{s.asleep.title}</b><small>{s.asleep.why}</small></span></a>{/if}
        {#if s.tooling}<a class="hit mate" href={s.tooling.page}><span class="ic0"><Icon name="tools" size={20} /></span><span><b>{w.start.tools}</b><small>{s.tooling.more ? w.start.toolsMore(s.tooling.titles, s.tooling.more) : w.and(s.tooling.titles)}</small></span></a>{/if}
      {:else}<h1>{w.start.quiet}</h1><p>{w.start.quietSub}</p>{#if s.toAI}<div class="bts"><a class="b p" href={s.toAI}>{w.start.connect}</a></div>{/if}{/if}
    </div>
  {:else if ui.mode === "hits"}<Hits {ui} />
  {:else if ui.mode === "read" && e}
    <article class="read">
      <h1>{e.title}</h1><p class="by">{#if app}<AppIcon title={app.label} mark={app.mark} size={20} />{/if}{[app?.label ?? (e.mine ? w.hits.mine : w.hits.from(e.ownerName ?? e.owner)), ago(e.updatedAt)].join(" | ")}</p>
      {#if e.body !== undefined}<Prose text={e.body} leads={s.leads} />{:else if e.snippet}<p>{e.snippet}</p>{/if}
      {#if e.links?.length}<div class="src">{#each e.links.filter((l) => l.kind !== "guide" && l.kind !== "reference").slice(0, 4) as l (l.id)}{@const a = l.app ? s.item(l.app) : undefined}<button onclick={() => ui.read({ ...e, id: l.id, title: l.title, app: l.app, ref: undefined, body: undefined, snippet: undefined, links: undefined })}><AppIcon title={a?.label ?? l.title} mark={a?.mark} size={34} /><span><b>{l.title}</b><small>{a?.label ?? ""}</small></span></button>{/each}</div>{/if}
    </article>
  {:else if r}<Asked {ui} {r} />
  {:else}<Talk {ui} />{/if}
</div>
{#if !ui.phone}
  <div class="tr0">
    {#if human}<button class="b hm" onclick={() => ui.say(w.side.humanAsk)}><Icon name="user" size={14} />{w.side.human}</button>{/if}
    {#if large}<a class="xx" href={large} title={w.side.large} aria-label={w.side.large}><Icon name="full" size={16} /></a>{/if}
    <button class="xx" aria-label={w.close} onclick={ui.home}><Icon name="x" size={18} /></button>
  </div>
{/if}
