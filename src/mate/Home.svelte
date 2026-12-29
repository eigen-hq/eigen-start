<script lang="ts">
  // Where one begins: a question, and what goes on without one.
  import Icon from "@cell/ui/Icon.svelte";
  import Mascot from "@cell/ui/Mascot.svelte";
  import type { ComponentProps } from "svelte";
  import { ago, due } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import Composer from "./Composer.svelte";
  import type { Desk } from "./desk.svelte.ts";
  let { d }: { d: Desk } = $props();
  const next = $derived((d.routines ?? []).filter((r) => r.next && !r.paused).sort((a, b) => a.next!.localeCompare(b.next!)).slice(0, 3));
  const mine = $derived(d.chats.filter((c) => c.unasked).slice(0, 3)), busy = $derived(d.running.slice(0, 4));
  function take(text: string) {
    if (!text.endsWith("…")) return void d.begin(text);
    d.q = text.slice(0, -1);
    d.focus();
  }
  $effect(() => {
    if (!d.phone) d.focus();
  });
</script>

<div class="home">
  <div class="hero">
    <Mascot mood={d.mood === "neutral" ? "hello" : d.mood} size={96} look />
    <h2>{w.hello(new Date().getHours(), d.first).replace(/\.$/, "")}</h2>
    <Composer {d} place={m.ask(d.name)} />
    <ul class="ideas">{#each m.ideas as [icon, text], i (i)}<li><button onclick={() => take(text)}><Icon name={icon as ComponentProps<typeof Icon>["name"]} size={16} />{text}</button></li>{/each}</ul>
  </div>
  {#if busy.length || mine.length || next.length}
    <div class="goes">
      {#if busy.length}<section><h3>{m.home.busy}</h3><ul>{#each busy as c (c.id)}<li><button onclick={() => d.talk(c.id)}><i class="run"></i><span><b>{c.title}</b><small>{ago(c.at)}</small></span></button></li>{/each}</ul></section>{/if}
      {#if mine.length}<section><h3>{m.home.news(d.name)}</h3><ul>{#each mine as c (c.id)}<li><button onclick={() => d.talk(c.id)}>{#if d.isNew(c)}<i class="new"></i>{:else}<Icon name="chat" size={18} />{/if}<span><b>{c.title}</b><small>{ago(c.at)}</small></span></button></li>{/each}</ul></section>{/if}
      {#if next.length}<section><h3>{m.home.next}</h3><ul>{#each next as r (r.id)}<li><button onclick={() => d.go("routines")}><Icon name="clock" size={18} /><span><b>{r.name}</b><small>{due(r.next!)}</small></span></button></li>{/each}</ul></section>{/if}
    </div>
  {/if}
</div>
