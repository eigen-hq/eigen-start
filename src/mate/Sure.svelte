<script lang="ts">
  // A step nobody can take back: the first press asks, the second does it.
  import Icon from "@cell/ui/Icon.svelte";
  import { say } from "@cell/ui/keyboard";
  import type { ComponentProps } from "svelte";
  let { label, sure, icon, onsure }: { label: string; sure: string; icon?: ComponentProps<typeof Icon>["name"]; onsure: () => void } = $props();
  let asked = $state(false);
  $effect(() => {
    if (!asked) return;
    say(sure);
    const t = setTimeout(() => (asked = false), 5000);
    return () => clearTimeout(t);
  });
</script>

<button class={asked ? "b bad" : icon ? "ib" : "b"} aria-label={asked ? undefined : label} title={asked ? undefined : label} onblur={() => (asked = false)} onclick={() => (asked ? onsure() : (asked = true))}>{#if asked}{sure}{:else if icon}<Icon name={icon} size={16} />{:else}{label}{/if}</button>
