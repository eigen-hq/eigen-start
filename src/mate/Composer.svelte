<script lang="ts">
  // Where they write: as many lines as it takes, with files and their voice.
  import Icon from "@cell/ui/Icon.svelte";
  import { ApiError } from "../lib/api/client.ts";
  import { aloud } from "../lib/aloud.svelte.ts";
  import { canSpeak, listen, type Listening } from "../lib/voice.ts";
  import { w } from "../lib/words/index.ts";
  import type { Desk } from "./desk.svelte.ts";
  let { d, place }: { d: Desk; place: string } = $props();

  let mic = $state<Listening | null>(null), opening: AbortController | undefined, pick = $state<HTMLInputElement>();
  $effect(() => () => (opening?.abort(), mic?.cancel(), (d.listening = false)));
  async function speak() {
    if (mic) return mic.stop();
    if (opening) return;
    opening = new AbortController();
    const base = d.q ? `${d.q.trimEnd()} ` : "";
    try {
      d.listening = true;
      aloud.stop();
      mic = await listen({
        heard: (done, growing) => (d.q = `${base}${done}${growing}`),
        writing: () => {},
        end: (failure) => {
          mic = null;
          d.listening = false;
          if (failure) d.oops(failure instanceof ApiError ? failure : new Error(failure));
          d.focus();
        },
      }, opening.signal);
    } catch (e) {
      d.listening = false;
      d.oops(e);
    } finally {
      opening = undefined;
    }
  }
  // As tall as what stands in it.
  $effect(() => {
    void d.q;
    const x = d.input;
    if (!x) return;
    x.style.height = "auto";
    x.style.height = `${x.scrollHeight}px`;
  });
  function keys(e: KeyboardEvent) {
    // A phone's Enter makes a line, as people know it from there.
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || (d.phone && matchMedia("(pointer: coarse)").matches)) return;
    e.preventDefault();
    send();
  }
  function paste(e: ClipboardEvent) {
    if (!e.clipboardData?.files.length) return;
    e.preventDefault();
    d.attach(e.clipboardData.files);
  }
  const send = () => (mic?.cancel(), void d.submit());
  const some = $derived(!!d.q.trim() || d.along.length > 0), halts = $derived(!!d.conversation?.busy && !some);
</script>

<form class="cmp" class:rec={!!mic} onsubmit={(e) => (e.preventDefault(), send())}>
  {#if d.along.length}<ul class="att">{#each d.along as f (f.id)}<li class:up={!f.kept}><Icon name="clip" size={14} /><span>{f.name}</span>{#if !f.kept}<span class="vh">{w.line.coming}</span>{/if}<button type="button" aria-label={w.line.without(f.name)} onclick={() => d.detach(f.id)}><Icon name="x" size={12} /></button></li>{/each}</ul>{/if}
  <textarea bind:this={d.input} bind:value={d.q} rows="1" placeholder={place} aria-label={place} maxlength="4000" enterkeyhint="send" onkeydown={keys} onpaste={paste}></textarea>
  <div class="row">
    <input type="file" multiple hidden bind:this={pick} onchange={(e) => (d.attach(e.currentTarget.files ?? []), (e.currentTarget.value = ""))} />
    <button type="button" class="ib" aria-label={w.line.attach} title={w.line.attach} onclick={() => pick?.click()}><Icon name="plus" size={20} /></button>
    <span class="gap"></span>
    {#if d.voice && canSpeak}<button type="button" class="ib" class:on={!!mic} aria-pressed={!!mic} aria-label={mic ? w.line.stop : w.line.speak} title={mic ? w.line.stop : w.line.speak} onclick={speak}><Icon name={mic ? "stop" : "mic"} size={18} /></button>{/if}
    {#if halts}<button type="button" class="ib send" aria-label={w.talk.stop} title={w.talk.stop} onclick={d.halt}><Icon name="stop" size={18} /></button>
    {:else}<button class="ib send" aria-label={w.line.send} title={w.line.send} aria-disabled={!some}><Icon name="up" size={18} /></button>{/if}
  </div>
</form>
