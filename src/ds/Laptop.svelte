<script lang="ts">
  // A small computer whose screen says how it is.
  import Icon from "@cell/ui/Icon.svelte";
  let { kind, size = 74, plus = false }: { kind: "good" | "todo" | "lost" | "none" | "join" | "quiet"; size?: number; plus?: boolean } = $props();
</script>

<span class="lap {kind === 'todo' ? 'good todo' : kind}" class:add={plus} style:--w="{size}px" aria-hidden="true">
  <span class="sc">{#if plus}<Icon name="plus" size={16} />{:else if kind === "lost"}<Icon name="lock" size={14} />{:else if kind === "join"}<span class="pg"></span>{/if}</span><span class="bs"></span>
</span>
