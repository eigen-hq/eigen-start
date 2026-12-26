<script lang="ts">
  // What the agent would do and may not without a yes: the yes carries it
  // out. What it needs of the person, such as a key for an app, they enter
  // here; it goes past the agent.
  import { localTimes } from "../lib/dates.ts";
  import { w } from "../lib/words/index.ts";
  import type { Schemas } from "../lib/api/client.ts";
  import type { Conversation } from "./conversation.svelte.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui, c, p }: { ui: Ui; c: Conversation; p: NonNullable<Schemas["Task"]["proposal"]> } = $props();
  let given = $state<Record<string, string>>({}), busy = $state(false);
  // says may hold, below an empty line, all an app shows before a yes; with is what of a call the line does not name.
  type Step = { says?: string; means?: string; why?: string; with?: { name: string; value: unknown }[] };
  const parts = (says = "") => [says.split("\n\n", 1)[0]!, says.split("\n\n").slice(1).join("\n\n")] as const;
  const text = (v: unknown) => (typeof v === "boolean" ? w.talk.truth(v) : v === null || v === undefined ? w.talk.nothing : localTimes(String(v)));
  const steps = $derived(Array.isArray(p.values.steps) ? (p.values.steps as Step[]).filter((s) => s.says) : []);
  async function yes(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    try {
      await c.approve(p.step, given);
      given = {};
      ui.smile();
    } catch (x) {
      ui.oops(x);
    } finally {
      busy = false;
    }
  }
  const no = () => c.reply(w.talk.reject, p.step).catch((e: unknown) => ui.oops(e));
</script>

{#if c.closed}<p class="mute">{w.talk.waitsAdmin(ui.w.helper)}</p>
{:else}
  <form class="job" onsubmit={yes} autocomplete="off">
    <b>{w.talk.propose}</b>
    {#if steps.length}<ol>{#each steps as s, i (i)}{@const [line, more] = parts(s.says)}<li>
      {localTimes(line)}{#if s.means}<small class="mn">{localTimes(s.means)}</small>{/if}{#if s.why}<small>{s.why}</small>{/if}
      {#if more}<p class="ex">{more}</p>{/if}
      {#if s.with?.length}<dl>{#each s.with as v}<dt>{v.name}</dt><dd>{text(v.value)}</dd>{/each}</dl>{/if}
    </li>{/each}</ol>{/if}
    {#each p.credentials as f (f)}
      <label><span>{f}</span><input type="password" autocomplete="off" bind:value={given[f]} required /></label>
    {/each}
    {#if p.credentials.length}<small>{w.talk.secret}</small>{/if}
    <div class="bts"><button class="b p" disabled={busy}>{w.talk.proposed}</button><button type="button" class="b" disabled={busy} onclick={no}>{w.talk.reject}</button></div>
  </form>
{/if}
