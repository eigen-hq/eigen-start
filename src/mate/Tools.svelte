<script lang="ts">
  // The tools outside the company it works in, and those one press away.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { arrived } from "@cell/ui/keyboard";
  import { untrack } from "svelte";
  import { api, must, type Schemas } from "../lib/api/client.ts";
  import { onDay } from "../lib/dates.ts";
  import { m } from "../lib/words/mate.ts";
  import { type Desk, wantsKey } from "./desk.svelte.ts";
  import Empty from "./Empty.svelte";
  import Head from "./Head.svelte";
  import { mark } from "./marks.ts";
  import Sure from "./Sure.svelte";
  import { away, back } from "./tools.svelte.ts";
  let { d }: { d: Desk } = $props();
  type Ask = { name?: string; address?: string; key?: string };
  const FIRST = 12;
  let find = $state(""), whole = $state(false), going = $state(""), address = $state(""), key = $state(""), keyFor = $state<{ id: string; title: string; body: Ask } | null>(null);
  const offers = $derived(d.tools?.offers ?? []), wanted = $derived(find.trim().toLowerCase());
  const found = $derived(wanted ? offers.filter((o) => `${o.title} ${m.tools.use[o.for] ?? ""}`.toLowerCase().includes(wanted)) : [...offers.filter((o) => !o.login), ...offers.filter((o) => o.login)]);
  const shown = $derived(wanted || whole ? found : found.slice(0, FIRST));

  $effect(() => untrack(() => {
    const b = back.use();
    if (!b) return;
    if (b.error || !b.code) return void (b.error === "access_denied" ? (d.toast = { text: m.tools.denied }) : d.oops(new Error("")));
    void d.doing(api.POST("/v0/me/tools/signin", { body: { code: b.code, state: b.state, ...(b.iss && { iss: b.iss }) } }).then((r) => ((d.tools = must(r)), d.smile())));
  }));
  async function connect(id: string, title: string, body: Ask) {
    going = id;
    try {
      const r = must(await api.POST("/v0/me/tools", { body }));
      if (r.authorizeUrl) return away(r.authorizeUrl); // the tile stays busy until the page is gone
      keyFor = null;
      address = key = "";
      await d.readTools();
      d.smile();
    } catch (e) {
      if (wantsKey(e)) (keyFor = { id, title: body.name ? title : new URL(body.address!).hostname, body }), (key = "");
      else d.oops(e);
    }
    going = "";
  }
  const off = (t: Schemas["MyTool"]) => void d.doing(api.DELETE("/v0/me/tools/{name}", { params: { path: { name: t.name } } }).then((r) => (must(r), d.readTools())));
</script>

<Head {d} />
{#snippet asks(id: string)}{#if keyFor?.id === id}{@const k = keyFor}<form class="add key" use:arrived onsubmit={(e) => (e.preventDefault(), void connect(id, k.title, { ...k.body, key: key.trim() }))}><input type="password" bind:value={key} autocomplete="off" placeholder={m.tools.key(k.title)} aria-label={m.tools.key(k.title)} /><button class="b p" disabled={!key.trim() || !!going}>{m.tools.connect}</button></form>{/if}{/snippet}

<Empty {d} there={d.tools && [...d.tools.tools, ...d.tools.offers]} mood="listen" title={m.nav.none}>
  {#if d.tools!.tools.length}<section><h2>{m.tools.connected}</h2><ul class="rows">{#each d.tools!.tools as t (t.name)}
    <li><AppIcon title={t.title} mark={mark(t.name)} size={34} /><span class="nm"><b>{t.title}</b><small class:bad={t.state === "signedOut"}>{t.state === "signedOut" ? m.tools.signedOut : m.tools.since(onDay(t.since))}</small></span><div class="ends">{#if t.state === "signedOut"}<button class="b p" disabled={!!going} onclick={() => connect(t.name, t.title, { name: t.name })}>{m.tools.again}</button>{/if}<Sure label={m.tools.off} sure={m.sure.off} onsure={() => off(t)} /></div>{@render asks(t.name)}</li>
  {/each}</ul></section>{/if}
  <section>
    <h2>{m.tools.more}</h2>
    <div class="find"><Icon name="search" size={16} /><input type="search" bind:value={find} placeholder={m.tools.find} aria-label={m.tools.find} /></div>
    <ul class="tiles">{#each shown as o (o.name)}
      <li><button disabled={!!o.login || !!going} class:busy={going === o.name} title={o.login ? m.tools.waits : undefined} onclick={() => connect(o.name, o.title, { name: o.name })}><AppIcon title={o.title} mark={mark(o.name)} size={34} /><span class="nm"><b>{o.title}</b><small>{o.login ? m.tools.waits : (m.tools.use[o.for] ?? "")}</small></span></button>{@render asks(o.name)}</li>
    {:else}<li class="mute">{m.nav.none}</li>{/each}</ul>
    {#if !wanted && !whole && found.length > FIRST}<button class="b" onclick={() => (whole = true)}>{m.tools.all(found.length)}</button>{/if}
    <form class="add" onsubmit={(e) => (e.preventDefault(), void connect("own", "", { address: address.trim() }))}><input type="url" bind:value={address} placeholder={m.tools.address} aria-label={m.tools.address} pattern="https://.*" /><button class="b" disabled={!URL.canParse(address.trim()) || !!going}>{m.tools.connect}</button></form>
    {@render asks("own")}
  </section>
</Empty>
