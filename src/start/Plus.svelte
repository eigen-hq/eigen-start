<script lang="ts">
  // One more app: the line starts with the words for it.
  import Icon from "@cell/ui/Icon.svelte";
  import { w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui, i = 0, wide = false }: { ui: Ui; i?: number; wide?: boolean } = $props();
</script>

<button class="ap plus" style:--i={i} onclick={() => ui.fill(ui.w.ai ? w.home.need : "")}>
  <span class="tile" style:--ts="var(--ai)"><Icon name="plus" size={24} /></span><span>{w.home.more}{#if wide}<small>{w.home.moreWhy}</small>{/if}</span>
</button>
