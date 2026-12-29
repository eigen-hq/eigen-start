<script lang="ts">
  // One file: a picture shows itself, any other its kind. A press opens or takes it.
  import Icon from "@cell/ui/Icon.svelte";
  import { pictured, read, take } from "../start/own.svelte.ts";
  import type { Desk } from "./desk.svelte.ts";
  let { d, name, note = "" }: { d: Desk; name: string; note?: string } = $props();
  const kind = $derived(/\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase() ?? ""), base = $derived(kind ? name.slice(0, -kind.length - 1) : name);
  const picture = $derived(/^(png|jpe?g|webp|gif)$/.test(kind)), pdf = $derived(kind === "pdf");
  const HUE: Record<string, string> = { pdf: "red", xls: "green", xlsx: "green", csv: "green", doc: "blue", docx: "blue", md: "blue", txt: "blue", ppt: "amber", pptx: "amber" };
  let src = $state("");
  $effect(() => {
    if (!picture) return;
    let url = "", gone = false;
    pictured(name).then((b) => gone || (src = url = URL.createObjectURL(b)), () => {});
    return () => ((gone = true), URL.revokeObjectURL(url), (src = ""));
  });
</script>

<button class="file" title={name} onclick={() => d.doing(pdf ? read(name) : take(name))}>
  <span class="kd {HUE[kind] ?? ''}" aria-hidden="true">{#if src}<img {src} alt="" />{:else if kind}{kind}{:else}<Icon name="files" size={18} />{/if}</span>
  <span class="nm"><b>{base}{#if kind}<span class="vh">.{kind}</span>{/if}</b>{#if note}<small>{note}</small>{/if}</span>
</button>
