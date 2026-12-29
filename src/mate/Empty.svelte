<script lang="ts" generics="T">
  // What a list shows before it is there, when it could not be read, and while it holds nothing.
  import Mascot from "@cell/ui/Mascot.svelte";
  import type { Mood } from "@cell/ui/mascot";
  import type { Snippet } from "svelte";
  import { fault } from "../lib/fault.ts";
  import { w } from "../lib/words/index.ts";
  import type { Desk } from "./desk.svelte.ts";
  let { d, there, mood, title, why = "", more, children }: { d: Desk; there: T[] | null; mood: Mood; title: string; why?: string; more?: Snippet; children: Snippet } = $props();
</script>

{#if there?.length}{@render children()}
{:else if there}<div class="none"><Mascot {mood} size={96} /><h2>{title}</h2>{#if why}<p>{why}</p>{/if}{@render more?.()}</div>
{:else if d.failed}{@const f = fault(d.failed)}<div class="none" role="alert"><Mascot mood="sorry" size={96} /><h2>{f.title}</h2><p>{f.why}</p><button class="b p" onclick={d.read}>{w.fail.again}</button></div>
{:else}<div aria-hidden="true"><i class="sk row"></i><i class="sk row"></i><i class="sk row"></i></div>{/if}
