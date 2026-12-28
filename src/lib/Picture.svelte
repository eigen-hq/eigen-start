<script lang="ts">
  // A picture the assistant made, such as a chart: seen where it is spoken of,
  // and with a press it is theirs to keep. Without one it is a file like others.
  import type { Snippet } from "svelte";
  let { label, load, onpress, children }: { label: string; load: () => Promise<Blob>; onpress: () => void; children: Snippet } = $props();
  let src = $state("");
  $effect(() => {
    let url = "", gone = false;
    load().then((b) => gone || (src = url = URL.createObjectURL(b)), () => {});
    return () => ((gone = true), URL.revokeObjectURL(url));
  });
</script>

{#if src}<button type="button" class="pic" onclick={onpress}><img {src} alt={label} onerror={() => (src = "")} /></button>{:else}{@render children()}{/if}

<style>
  .pic { display: block; max-width: 100%; margin: 0.4em 0; border-radius: 0.8em; overflow: hidden; }
  img { display: block; width: auto; max-width: 100%; max-height: 26rem; }
</style>
