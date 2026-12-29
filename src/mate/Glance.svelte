<script lang="ts">
  // The screen as it moves, only to look at. When its browser closes, the
  // last picture stays: that is where it was.
  import type RFB from "@novnc/novnc";
  import type { Snippet } from "svelte";
  import { Wire } from "../lib/screen.ts";
  import { w } from "../lib/words/index.ts";
  let { on, name, children }: { on: boolean; name: string; children: Snippet } = $props();
  let stage = $state<HTMLElement>(), there = $state(false), last = $state("");
  $effect(() => {
    if (!on || !stage) return;
    const at = stage, view = crypto.randomUUID();
    let gone = false, n = 0, tries = 0, rfb: RFB | undefined, wire: Wire | undefined, t = 0, snap = 0;
    // It may end at any moment, so the picture is kept every few seconds.
    const keep = () => at.querySelector("canvas")?.toBlob((b) => {
      if (!b) return;
      URL.revokeObjectURL(last);
      last = URL.createObjectURL(b);
    }, "image/webp", 0.8);
    const open = async () => {
      const { default: Viewer } = await import("@novnc/novnc");
      if (gone) return;
      wire = new Wire(view, ++n);
      const now = (rfb = new Viewer(at, wire as unknown as WebSocket, { shared: true }));
      now.scaleViewport = true;
      now.viewOnly = true;
      now.background = "transparent";
      now.addEventListener("connect", () => ((there = true), (tries = 0)));
      now.addEventListener("disconnect", () => {
        if (gone || now !== rfb) return;
        there = false;
        // Watching is an extra: without a picture its words say what it does.
        if (++tries < 12) t = window.setTimeout(open, 1500 * tries);
      });
    };
    void open();
    snap = window.setInterval(() => there && keep(), 4000);
    return () => {
      gone = true;
      if (there) keep();
      there = false;
      clearTimeout(t);
      clearInterval(snap);
      rfb?.disconnect();
      wire?.close();
    };
  });
  $effect(() => () => URL.revokeObjectURL(last));
</script>

{#if !there}{#if last}<img class="last" src={last} alt="" />{/if}<div class="says" class:over={!!last}>{@render children()}</div>{/if}
<div class="view" bind:this={stage} hidden={!there} role="img" aria-label={w.screen.title(name)}></div>
