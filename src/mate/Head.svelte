<script lang="ts">
  // Which place this is, with the one thing to do there; on a phone the bar above says it already.
  import type { Snippet } from "svelte";
  import type { Desk } from "./desk.svelte.ts";
  let { d, children }: { d: Desk; children?: Snippet } = $props();
</script>

<div class="head">{#if !d.phone}<h1>{d.title}</h1>{/if}{@render children?.()}</div>
