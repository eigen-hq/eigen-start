<script lang="ts">
  // What it does by itself, and when. A new one is said to it in words.
  import Icon from "@cell/ui/Icon.svelte";
  import { api, must, type Schemas } from "../lib/api/client.ts";
  import { due } from "../lib/dates.ts";
  import { often } from "../lib/often.ts";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import Empty from "./Empty.svelte";
  import Head from "./Head.svelte";
  import Sure from "./Sure.svelte";
  let { d }: { d: Desk } = $props();
  type R = Schemas["Routine"];
  const at = (r: R) => ({ params: { path: { id: r.id } } });
  let ran = $state<string[]>([]);
  const all = $derived([...(d.routines ?? [])].sort((a, b) => Number(a.paused) - Number(b.paused) || (a.next ?? "9").localeCompare(b.next ?? "9")));
  // It turns at once; where the platform says no it turns back.
  async function pause(r: R) {
    const put = (x: R) => (d.routines = d.routines!.map((y) => (y.id === r.id ? x : y)));
    put({ ...r, paused: !r.paused });
    try {
      put(must(await api.PATCH("/v0/me/assistant/routines/{id}", { ...at(r), body: { paused: !r.paused } })));
    } catch (e) {
      put(r);
      d.oops(e);
    }
  }
  const run = (r: R) => d.doing(api.POST("/v0/me/assistant/routines/{id}/run", at(r)).then((x) => (must(x), (ran = [...ran, r.id]), d.smile())));
  const drop = (r: R) => d.doing(api.DELETE("/v0/me/assistant/routines/{id}", at(r)).then((x) => (must(x), (d.routines = d.routines!.filter((y) => y.id !== r.id)))));
  function fresh(text = m.routines.prefill) {
    d.go("home");
    d.q = text;
    d.focus();
  }
</script>

<Head {d}>{#if d.routines?.length}<button class="b" disabled={!d.can} onclick={() => fresh()}><Icon name="plus" size={16} />{m.routines.fresh}</button>{/if}</Head>
<Empty {d} there={d.routines} mood="think" title={m.routines.none}>
  {#snippet more()}<ul class="ideas col">{#each m.routines.ideas as text, i (i)}<li><button disabled={!d.can} onclick={() => void d.begin(text)}><Icon name="clock" size={16} />{text}</button></li>{/each}</ul>{/snippet}
  <ul class="rows">{#each all as r (r.id)}
    <li class:off={r.paused}>
      <details><summary><span class="nm"><b>{r.name}</b><small>{(r.once ? m.routines.once : often(r.schedule)) || r.schedule}</small></span></summary><p>{r.task}</p>{#if r.failed && r.why}<p class="bad">{r.why}</p>{/if}<div class="bts"><button class="b" disabled={!d.can || ran.includes(r.id)} onclick={() => run(r)}>{ran.includes(r.id) ? m.routines.running : m.routines.run}</button><Sure label={m.sure.remove} sure={m.sure.removeSure} onsure={() => void drop(r)} /></div></details>
      <small class="st" class:bad={r.failed}>{r.paused ? m.routines.paused : r.failed ? m.routines.failed : r.next ? due(r.next) : ""}</small>
      <button class="sw" role="switch" aria-checked={!r.paused} aria-label={m.routines.on(r.name)} onclick={() => void pause(r)}></button>
    </li>
  {/each}</ul>
</Empty>
