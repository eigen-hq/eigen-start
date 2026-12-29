<script lang="ts">
  import Mascot from "@cell/ui/Mascot.svelte";
  import type { Desk } from "./desk.svelte.ts";
  let { d, stop }: { d: Desk; stop: NonNullable<Desk["stop"]> } = $props();
</script>

<div class="stop">
  <Mascot mood={d.own?.state === "off" ? "hello" : "sleep"} size={120} />
  <h2>{stop.title}</h2>
  {#if stop.why}<p>{stop.why}</p>{/if}
  {#if stop.go && stop.run}<button class="b p big" onclick={stop.run}>{stop.go}</button>{:else if stop.go && stop.to}<a class="b p big" href={stop.to}>{stop.go}</a>{/if}
</div>
