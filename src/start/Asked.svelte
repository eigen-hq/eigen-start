<script lang="ts">
  // A request to the people who look after the IT, as a conversation: what
  // was asked, where it stands, and what one can do about it.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import { say } from "@cell/ui/keyboard";
  import { ago } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import { coming, item, type Request } from "./shelf.ts";
  import { asked } from "./talks.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui, r }: { ui: Ui; r: Request } = $props();
  const app = $derived((r.app && ui.w.item(r.app.name)) ?? coming(r) ?? (r.app ? item({ name: r.app.name, title: r.app.title, url: r.app.url, capabilities: [] }) : undefined));
  const title = $derived(app?.label ?? r.title);
  const says = $derived(r.state === "ready" ? w.request.ready(title) : w.request[r.state]);
  // Who says yes, and what happens then: nobody has to ask around the office.
  const waits = $derived(r.state === "sent" || r.state === "looking"), own = $derived(ui.w.who.role === "admin" && ui.w.place.console);
  const decides = $derived(own ? w.request.yours : w.request.decides(r.deciders ?? ui.w.place.admins));
  // Where it stands is said when it opens, and what comes while one looks at it.
  let seen = { id: "", state: "", n: 0 };
  $effect(() => {
    const last = r.messages.at(-1), now = { id: r.id, state: r.state, n: r.messages.length };
    if (seen.id !== now.id) say([`${title}.`, says, waits ? decides : ""].filter(Boolean).join(" "));
    else if (seen.n !== now.n && last && last.from !== "you") say(`${last.name}: ${last.text}`);
    else if (seen.state !== now.state || seen.n !== now.n) say(says);
    seen = now;
  });
  const letters = (n: string) => n.split(/[\s._-]+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();
</script>

<div class="tk">
  <h1 class="vh">{ui.about || title}</h1>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="tk-th" role="region" aria-label={w.talk.here} tabindex="0">
    <div class="tk-q"><h2 class="vh">{w.talk.you}</h2>{asked(r)}</div>
    {#each r.messages as m, i (i)}
      {#if m.from === "you"}<div class="tk-q"><h2 class="vh">{w.talk.you}</h2>{m.text}</div>
      {:else}<div class="tk-an"><span class="av" data-i={letters(m.name)}></span><div><small>{m.name} | {ago(m.at)}</small><p>{m.text}</p></div></div>{/if}
    {/each}
    <div class="tk-a came">
      <h2 class="vh">{w.talk.answer}</h2>
      {#if r.state === "declined" && r.why}<div class="tk-an"><span class="av" data-i={letters(ui.w.place.admins[0] ?? "IT")}></span><div><small>{ago(r.changedAt)}</small><p>{r.why}</p></div></div>{/if}
      <p>{says}{#if waits}{" "}{decides}{/if}</p>
      {#if waits}<p>{w.request.then[r.kind]}</p>{/if}
      {#if app && r.state !== "withdrawn" && r.state !== "declined"}
        {#if app.url}
          <a class="crd" href={app.url} onclick={(e) => ui.tap(e, app)}><AppIcon title={app.label} mark={app.mark} size={44} /><span><b>{app.label}</b><small>{app.product || app.use || w.app.signedIn}</small></span></a>
        {:else}<div class="crd"><AppIcon title={app.label} mark={app.mark} class={app.state} size={44} /><span><b>{app.label}</b><small>{app.note}</small></span></div>{/if}
      {/if}
      {#if r.next.includes("withdraw")}<div class="bts">{#if waits && own}<a class="b p" href={new URL(`changes/requests/${r.id}`, own).href}>{w.request.decide}</a>{/if}<button class="b" onclick={() => ui.w.withdraw(r.id).catch(ui.oops)}>{w.request.back}</button></div>{/if}
    </div>
  </div>
</div>
