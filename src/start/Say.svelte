<script lang="ts">
  // The one line: it opens an app, finds what lies in one, asks and has
  // things done. It stands in the same place on every side of the page.
  import Icon from "@cell/ui/Icon.svelte";
  import { ApiError } from "../lib/api/client.ts";
  import { aloud } from "../lib/aloud.svelte.ts";
  import { canSpeak, listen, type Listening } from "../lib/voice.ts";
  import { w } from "../lib/words/index.ts";
  import { still, type Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w);
  const hidden = $derived(ui.view === "back" || ui.view === "mob" || ui.view === "tell");
  const rest = $derived(s.mate ? w.line.mate(s.mate) : s.ai ? w.line.ask : w.line.find);
  const place = $derived(
    ui.view === "work" ? (ui.mode === "talk" ? (ui.conversation?.asks.length ? w.line.answer : w.line.on) : s.ai && !s.mate ? w.line.go : rest) : ui.view === "me" && s.ai ? w.line.me : ui.view === "all" ? w.line.app : rest,
  );
  // At rest it shows what one can say, one after the other.
  const shows = $derived(s.ai && ui.view === "home" && !still());
  let n = $state(0);
  const l = $derived([rest, ...ui.ideas.map(([, t]) => t)]);
  $effect(() => {
    if (!shows) return;
    const t = setInterval(() => n++, 4600);
    return () => clearInterval(t);
  });

  let mic = $state<Listening | null>(null), opening: AbortController | undefined;
  $effect(() => () => (opening?.abort(), mic?.cancel()));
  async function speak() {
    if (mic) return mic.stop();
    if (opening) return;
    opening = new AbortController();
    if (ui.view !== "work") await ui.go("work", "start");
    const base = ui.q ? `${ui.q.trimEnd()} ` : "";
    try {
      ui.listening = true;
      aloud.stop();
      mic = await listen({
        heard: (done, growing) => ((ui.q = `${base}${done}${growing}`), ui.typed()),
        writing: () => {},
        end: (failure) => {
          mic = null;
          ui.listening = false;
          if (failure) ui.oops(failure instanceof ApiError ? failure : new Error(failure));
          void ui.focus();
        },
      }, opening.signal);
    } catch (e) {
      ui.listening = false;
      ui.oops(e);
    } finally {
      opening = undefined;
    }
  }

  const offers = $derived(ui.view === "work" && ui.hits.length > 0);
  function keys(e: KeyboardEvent) {
    if (e.isComposing || (e.key !== "ArrowDown" && e.key !== "ArrowUp") || ui.view !== "work" || !ui.hits.length) return;
    e.preventDefault();
    const n = ui.hits.length;
    ui.sel = e.key === "ArrowDown" ? (ui.sel + 1) % n : (ui.sel > 0 ? ui.sel : n) - 1;
    const h = ui.hits[ui.sel];
    if (h?.kind === "idea") ui.q = h.text.replace(/…$/, "");
    document.getElementById(`hit-${ui.sel}`)?.scrollIntoView({ block: "nearest" });
  }
  // Files for their own assistant: picked, dropped anywhere on the page or pasted.
  let pick = $state<HTMLInputElement>(), over = $state(false);
  const carries = (e: DragEvent) => ui.takes && !!e.dataTransfer?.types.includes("Files");
  function drop(e: DragEvent) {
    over = false;
    if (!carries(e)) return;
    e.preventDefault();
    void ui.attach(e.dataTransfer!.files);
  }
  function paste(e: ClipboardEvent) {
    if (!ui.takes || !e.clipboardData?.files.length) return;
    e.preventDefault();
    void ui.attach(e.clipboardData.files);
  }
  const some = $derived(ui.takes && ui.files.length > 0);
  // It leads to where one asks and finds; on a phone only once one taps it.
  const enter = () => ui.view !== "work" && void ui.go("work", ui.q.trim() ? "hits" : "start");
</script>

<svelte:window ondragover={(e) => carries(e) && (e.preventDefault(), (over = true))} ondragleave={(e) => !e.relatedTarget && (over = false)} ondrop={drop} />

{#if ui.takes}<input type="file" multiple hidden bind:this={pick} onchange={(e) => (void ui.attach(e.currentTarget.files ?? []), (e.currentTarget.value = ""))} />{/if}
{#if some && !hidden}
  <ul class="att">{#each ui.files as f (f.id)}<li class:up={!f.kept}><Icon name="clip" size={14} /><span>{f.name}</span>{#if !f.kept}<span class="vh">{w.line.coming}</span>{/if}<button type="button" aria-label={w.line.without(f.name)} onclick={() => ui.detach(f.id)}><Icon name="x" size={12} /></button></li>{/each}</ul>
{/if}
<form class="say" class:off={hidden} class:over class:some class:auto={shows && !ui.q} class:rec={!!mic && !ui.q} inert={hidden} autocomplete="off" onsubmit={(e) => (e.preventDefault(), mic?.cancel(), ui.submit())}>
  <span class="lead"><Icon name={s.ai ? "ai" : "search"} size={18} /></span>
  <input type="text" bind:this={ui.input} bind:value={ui.q} oninput={ui.typed} onfocus={enter} onkeydown={keys} onpaste={paste} placeholder={shows ? " " : place} aria-label={place} autocomplete="off" enterkeyhint="send" maxlength="4000"
    role="combobox" aria-autocomplete="list" aria-expanded={offers} aria-controls="hits" aria-activedescendant={offers && ui.sel >= 0 ? `hit-${ui.sel}` : undefined} />
  <span class="ph" aria-hidden="true">{#if shows}{#key n}<b>{l[n % l.length]}</b>{/key}{/if}</span>
  <span class="wv" aria-hidden="true">{#each Array(18) as _, i (i)}<i></i>{/each}</span>
  {#if ui.takes}<button type="button" class="mic" aria-label={w.line.attach} title={w.line.attach} onclick={() => pick?.click()}><Icon name="clip" size={18} /></button>{/if}
  {#if !s.guest && s.place.voice && canSpeak}<button type="button" class="mic" class:on={!!mic} aria-pressed={!!mic} aria-label={mic ? w.line.stop : w.line.speak} onclick={speak}><Icon name={mic ? "stop" : "mic"} size={18} /></button>{/if}
  <button class="go" aria-label={w.line.send} aria-disabled={!ui.q.trim() && !some}><Icon name="up" size={18} /></button>
</form>
