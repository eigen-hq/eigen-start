<script lang="ts">
  // What it knows about them and their work, in its own sentences, and the ways of working it wrote down for itself.
  import Icon from "@cell/ui/Icon.svelte";
  import { api, must, type Schemas } from "../lib/api/client.ts";
  import Prose from "../lib/Prose.svelte";
  import { ago } from "../lib/dates.ts";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import Empty from "./Empty.svelte";
  import Head from "./Head.svelte";
  import Sure from "./Sure.svelte";
  let { d }: { d: Desk } = $props();
  type N = Schemas["AssistantNote"];
  const kinds = [["person", m.memory.person], ["work", m.memory.work]] as const;
  let fresh = $state(""), edits = $state(""), text = $state("");
  const put = (r: Parameters<typeof must<N[]>>[0]) => (d.notes = must(r));
  const at = (n: N) => ({ params: { path: { id: n.id } } });
  const add = () => {
    const said = fresh.trim();
    if (said) void d.doing(api.POST("/v0/me/assistant/notes", { body: { text: said } }).then((r) => (put(r), (fresh = ""), d.smile())));
  };
  const change = (n: N) => void d.doing(text.trim() === n.text || !text.trim() ? Promise.resolve((edits = "")) : api.PATCH("/v0/me/assistant/notes/{id}", { ...at(n), body: { text: text.trim() } }).then((r) => (put(r), (edits = ""))));
  const forget = (n: N) => void d.doing(api.DELETE("/v0/me/assistant/notes/{id}", at(n)).then(put));
  const unlearn = (name: string) => void d.doing(api.DELETE("/v0/me/assistant/skills/{name}", { params: { path: { name } } }).then((r) => (must(r), (d.skills = d.skills.filter((s) => s.name !== name)))));
  const first = (x: HTMLTextAreaElement) => (x.focus(), x.select());
</script>

<Head {d} />
{#if d.notes}<form class="add" onsubmit={(e) => (e.preventDefault(), add())}><input type="text" bind:value={fresh} placeholder={m.memory.add} aria-label={m.memory.add} maxlength="500" /><button class="b p" disabled={!fresh.trim()}>{m.memory.save}</button></form>{/if}
<Empty {d} there={d.notes && [...d.notes, ...d.skills]} mood="ask" title={m.memory.none}>
  {#each kinds as [about, title] (about)}
    {@const l = d.notes!.filter((n) => n.about === about)}
    {#if l.length}<section><h2>{title}</h2><ul class="rows notes">{#each l as n (n.id)}
      <li>{#if edits === n.id}<form onsubmit={(e) => (e.preventDefault(), change(n))}><textarea bind:value={text} maxlength="500" rows="3" aria-label={m.memory.edit} use:first onkeydown={(e) => e.key === "Escape" && (edits = "")}></textarea><div class="bts"><button class="b p">{m.memory.keep}</button><button type="button" class="b" onclick={() => (edits = "")}>{m.memory.cancel}</button></div></form>
        {:else}<p>{n.text}</p><div class="ends"><button class="ib" aria-label={`${m.memory.edit}: ${n.text}`} title={m.memory.edit} onclick={() => ((edits = n.id), (text = n.text))}><Icon name="write" size={16} /></button><Sure label={m.memory.forget} sure={m.sure.forget} icon="x" onsure={() => forget(n)} /></div>{/if}</li>
    {/each}</ul></section>{/if}
  {/each}
  {#if d.skills.length}<section><h2>{m.memory.learned}</h2><ul class="rows">{#each d.skills as s (s.name)}
    <li><details><summary><span class="nm"><b>{s.about}</b><small>{ago(s.at)}</small></span></summary><Prose text={s.text} leads={d.leads} /><div class="bts"><Sure label={m.memory.forget} sure={m.sure.forget} onsure={() => unlearn(s.name)} /></div></details></li>
  {/each}</ul></section>{/if}
</Empty>
