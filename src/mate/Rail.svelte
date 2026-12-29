<script lang="ts">
  // Who it is and how it is, the places of the page, and what was said.
  import Icon from "@cell/ui/Icon.svelte";
  import { menu } from "@cell/ui/keyboard";
    import { signOut } from "../lib/api/auth.ts";
  import { ago } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import Buddy from "./Buddy.svelte";
  import type { Desk, View } from "./desk.svelte.ts";
  let { d }: { d: Desk } = $props();
  const places: [View, "clock" | "files" | "bookmark" | "tools" | "sliders"][] = [["routines", "clock"], ["files", "files"], ["memory", "bookmark"], ["tools", "tools"], ["settings", "sliders"]];
  const icon = { clock: "clock", files: "files", bookmark: "book", tools: "tools", sliders: "sliders" } as const;
  let find = $state(""), field = $state<HTMLInputElement>(), me = $state(false);
  const groups = $derived(d.groups(find));
  // The start page's address, in the same company.
  const start = location.origin.replace(/\/\/assistant\./, "//start.");
  function keys(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "k" && field) e.preventDefault(), field.focus(), field.select();
  }
</script>

<svelte:window onkeydown={keys} />

<nav class="rail" aria-label={m.nav.label}>
  <button class="who" data-mood={d.mood} onclick={() => d.go("home")} aria-label={`${d.name}, ${d.status}`}>
    <Buddy mood={d.mood} size={48} look />
    <span><b>{d.name}</b><small>{#if d.can}<i class="dot" class:agent={d.busy} class:pulse={d.busy}></i>{/if}{d.status}</small></span>
  </button>
  {#if d.own && d.own.state !== "off"}<ul>
    <li><button class="nv" aria-current={d.view === "home" ? "page" : undefined} onclick={() => d.go("home")}><Icon name="sun" size={18} /><span>{m.nav.today}</span>{#if d.waiting}<i class="cnt" aria-label={m.today.waits(d.waiting)} role="img">{d.waiting}</i>{/if}</button></li>
    {#each places as [v, i] (v)}<li><button class="nv" aria-current={d.view === v ? "page" : undefined} onclick={() => d.go(v)}><Icon name={icon[i]} size={18} />{m.nav[v as "files"]}</button></li>{/each}
  </ul>{/if}
  {#if d.chats.length}
    <div class="find"><Icon name="search" size={16} /><input type="search" bind:this={field} bind:value={find} placeholder={m.nav.find} aria-label={m.nav.find} onkeydown={(e) => e.key === "Escape" && find && (e.stopPropagation(), (find = ""))} /><button class="ib" aria-label={m.nav.fresh} title={m.nav.fresh} onclick={() => (d.go("home"), d.focus())}><Icon name="write" size={16} /></button></div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="talks" role="region" aria-label={m.nav.talks} tabindex="0">
      {#each groups as g, i (i)}
        <h2>{g.title}</h2>
        <ul>{#each g.items as c (c.id)}
          <li><button class="tlk" aria-current={d.conversation?.name === c.id ? "page" : undefined} title={`${c.title}\n${ago(c.at)}`} onclick={() => d.talk(c.id)}><span>{c.title}</span>{#if c.state === "running"}<i class="run" role="img" aria-label={w.state.run}></i>{:else if d.isNew(c)}<i class="new" role="img" aria-label={m.home.news(d.name)}></i>{/if}</button></li>
        {/each}</ul>
      {:else}<p class="mute">{m.nav.none}</p>{/each}
    </div>
  {/if}
  <div class="me">
    {#if me}
      <button class="under" tabindex="-1" aria-hidden="true" onclick={() => (me = false)}></button>
      <ul role="menu" class="pop" use:menu={() => (me = false)}>
        <li role="none"><a role="menuitem" href={start}><Icon name="apps" size={16} />{m.nav.start}</a></li>
        <li role="none"><a role="menuitem" href={`${start}/me`}><Icon name="user" size={16} />{m.nav.me}</a></li>
        <li role="none"><button role="menuitem" onclick={() => void signOut()}><Icon name="out" size={16} />{w.me.out}</button></li>
      </ul>
    {/if}
    <button class="nv" aria-haspopup="menu" aria-expanded={me} onclick={() => (me = !me)}><span class="av" data-i={d.initials} aria-hidden="true"></span><span>{d.full || d.who.username}</span></button>
  </div>
</nav>
