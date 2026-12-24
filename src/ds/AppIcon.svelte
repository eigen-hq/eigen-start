<script lang="ts" module>
  /** "" runs; ask waits for a yes; new is being set up; down has a problem. */
  export type AppState = "" | "ask" | "new" | "down";
</script>

<script lang="ts">
  // An app as people know it from their phone: its logo on its brand color.
  // size is in pixels, or a CSS length where the place around it decides.
  import Mark from "@cell/ui/Mark.svelte";
  import type { Logo } from "./logos.ts";
  let { title, mark, state = "", size = 56 }: { title: string; mark?: Logo; state?: AppState; size?: number | string } = $props();
  const hex = $derived(mark && "hex" in mark ? mark.hex : undefined);
</script>

<span class="tile {state}" class:img={mark && "url" in mark} class:own={mark && "own" in mark} style:--ts={typeof size === "number" ? `${size}px` : size} style:--c={hex ? `color-mix(in oklch, #${hex} 90%, var(--app-mono))` : undefined}>
  {#if mark && "own" in mark}<Mark />
  {:else if mark && "path" in mark}<svg viewBox="0 0 24 24" aria-hidden="true"><path d={mark.path} /></svg>
  {:else if mark && "url" in mark}<img src={mark.url} alt="" draggable="false" />
  {:else}<b aria-hidden="true" data-i={title.trim()[0]?.toUpperCase() ?? ""}></b>{/if}
</span>
