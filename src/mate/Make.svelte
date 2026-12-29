<script lang="ts">
  // From whatever somebody has to a figure that lives: a picture, a few words,
  // or a file that is a figure already. One field takes all of it.
  import Icon from "@cell/ui/Icon.svelte";
  import { fault } from "../lib/fault.ts";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import { owns, type Own } from "./figures/own.svelte.ts";
  let { d, ondone }: { d: Desk; ondone: (f: Own) => void } = $props();
  const MOST = 20, t = m.figure.own;
  let file = $state.raw<File | null>(null), src = $state(""), about = $state(""), over = $state(false), busy = $state(false), why = $state("");
  const can = $derived(owns.all?.canMake ?? true), admin = $derived(d.who.role === "admin");
  const finished = (f: File) => /\.(zip|glb|vrm)$/i.test(f.name);
  /** A pet's pictures are one wide sheet, in rows of one height. */
  const sheet = async (f: File) => {
    const b = await createImageBitmap(f).catch(() => null), is = b?.width === 1536 && b.height >= 1872 && b.height % 208 === 0;
    b?.close();
    return is;
  };
  async function take(f?: File | null) {
    why = "";
    if (!f) return;
    if (f.size > MOST << 20) return void (why = t.large(MOST));
    file = f;
    if (finished(f) || (await sheet(f))) return void send();
    if (!can) return void ((file = null), (why = t.onlyDone));
    URL.revokeObjectURL(src);
    src = URL.createObjectURL(f);
  }
  $effect(() => () => URL.revokeObjectURL(src));
  async function send() {
    if (busy) return;
    busy = true;
    why = "";
    try {
      ondone(await owns.add(file, about.trim()));
    } catch (e) {
      const f = fault(e);
      why = [f.title, f.why].filter(Boolean).join(". ");
      if (file && finished(file)) file = null;
    }
    busy = false;
  }
  function drop(e: DragEvent) {
    over = false;
    if (!e.dataTransfer?.files.length) return;
    e.preventDefault();
    e.stopPropagation(); // the page would send it along with the next words
    take(e.dataTransfer.files[0]);
  }
  function paste(e: ClipboardEvent) {
    const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
    if (f) (e.preventDefault(), e.stopImmediatePropagation(), take(f));
  }
</script>

<svelte:window onpastecapture={paste} />
<form class="make" onsubmit={(e) => (e.preventDefault(), (file || about.trim()) && void send())}>
  <label class="drop" class:over class:has={!!src} ondragover={(e) => (e.preventDefault(), e.stopPropagation(), (over = true))} ondragleave={() => (over = false)} ondrop={drop}>
    <input type="file" accept="image/*,.zip,.glb,.vrm" aria-label={src ? t.other : can ? t.pick : t.pickFile} disabled={busy} onchange={(e) => (take(e.currentTarget.files?.[0]), (e.currentTarget.value = ""))} />
    {#if src}<img {src} alt="" /><span class="swap">{t.other}</span>
    {:else if busy}<i class="run"></i>
    {:else}<span class="pic"><Icon name="spark" size={26} /></span><b>{can ? (d.phone ? t.pick : t.drop) : d.phone ? t.pickFile : t.dropFile}</b><small>{can ? t.any : t.done}</small>{/if}
  </label>
  {#if can}
    <label class="say"><b>{src ? t.about : t.words}</b><input type="text" maxlength="600" bind:value={about} placeholder={src ? t.aboutHint : t.wordsHint} disabled={busy} /></label>
    <div class="row"><button class="b p" disabled={busy || (!file && !about.trim())}>{#if busy}<i class="run"></i>{:else}<Icon name="spark" size={16} />{/if}{t.go}</button>{#if src}<small>{t.sent}</small>{:else}<a href="https://petdex.dev" target="_blank" rel="noreferrer">{t.pets}<Icon name="open" size={14} /></a>{/if}</div>
  {:else}
    <div class="row"><p>{owns.all?.cannotWhy}</p>{#if owns.all?.missing && admin && d.own}<a class="b" href={new URL("/ai", d.own.page).href}>{t.setUp}</a>{/if}<a href="https://petdex.dev" target="_blank" rel="noreferrer">{t.pets}<Icon name="open" size={14} /></a></div>
  {/if}
  {#if why}<p class="bad" role="alert">{why}</p>{/if}
</form>
