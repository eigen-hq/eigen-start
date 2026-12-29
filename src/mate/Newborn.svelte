<script lang="ts">
  // A figure on its way: the picture it comes from, with light going over it.
  import Icon from "@cell/ui/Icon.svelte";
  import Clips from "./figures/Clips.svelte";
  import { pull, type Own } from "./figures/own.svelte.ts";
  let { f, size }: { f: Own; size: number } = $props();
  let src = $state("");
  const still = $derived(f.still), drawn = $derived(still === "base");
  $effect(() => {
    if (!still || drawn) return;
    let url = "", gone = false;
    void pull(f.id, still).then((b) => gone || (src = url = URL.createObjectURL(b))).catch(() => undefined);
    return () => ((gone = true), URL.revokeObjectURL(url));
  });
</script>

<span class="egg" class:drawn class:bad={f.state === "failed"} style:--bs={`${size / 16}rem`}>{#if drawn}<Clips {f} {size} still />{:else if src}{#key src}<img {src} alt="" />{/key}{:else}<Icon name="spark" size={size / 3} />{/if}</span>
