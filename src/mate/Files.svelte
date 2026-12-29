<script lang="ts">
  import Icon from "@cell/ui/Icon.svelte";
  import { ago } from "../lib/dates.ts";
  import { api, must } from "../lib/api/client.ts";
  import { locale, w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import { take } from "../start/own.svelte.ts";
  import type { Desk } from "./desk.svelte.ts";
  import Empty from "./Empty.svelte";
  import File from "./File.svelte";
  import Head from "./Head.svelte";
  import Sure from "./Sure.svelte";
  let { d }: { d: Desk } = $props();
  let find = $state("");
  const shown = $derived((d.files ?? []).filter((f) => f.name.toLowerCase().includes(find.trim().toLowerCase())));
  const size = (n: number) => (n < 1_000_000 ? new Intl.NumberFormat(locale, { style: "unit", unit: "kilobyte", maximumFractionDigits: 0 }).format(Math.max(1, n / 1000)) : new Intl.NumberFormat(locale, { style: "unit", unit: "megabyte", maximumFractionDigits: 1 }).format(n / 1_000_000));
  const drop = (name: string) => d.doing(api.DELETE("/v0/me/assistant/files/{name}", { params: { path: { name } } }).then((r) => (must(r), (d.files = d.files!.filter((f) => f.name !== name)))));
</script>

<Head {d} />
<Empty {d} there={d.files} mood="listen" title={m.files.none} why={m.files.noneWhy(d.name)}>
  {#if (d.files?.length ?? 0) > 6}<div class="find"><Icon name="search" size={16} /><input type="search" bind:value={find} placeholder={m.files.find} aria-label={m.files.find} /></div>{/if}
  <ul class="rows files">{#each shown as f (f.name)}
    <li><File {d} name={f.name} note={`${ago(f.at)}, ${size(f.size)}`} />
      <div class="ends"><button class="ib" aria-label={`${m.files.use}: ${f.name}`} title={m.files.use} onclick={() => d.use(f.name)}><Icon name="chat" size={16} /></button><button class="ib dn" aria-label={w.talk.save(f.name)} title={w.talk.save(f.name)} onclick={() => d.doing(take(f.name))}><Icon name="arrow" size={16} /></button><Sure label={m.sure.delete} sure={m.sure.really} icon="x" onsure={() => void drop(f.name)} /></div></li>
  {:else}<li class="mute">{m.nav.none}</li>{/each}</ul>
</Empty>
