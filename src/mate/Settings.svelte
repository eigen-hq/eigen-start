<script lang="ts">
  import Icon from "@cell/ui/Icon.svelte";
  import { say } from "@cell/ui/keyboard";
  import { look, setLook, type Look } from "../lib/look.svelte.ts";
  import { locale, w } from "../lib/words/index.ts";
  import { m } from "../lib/words/mate.ts";
  import type { Desk } from "./desk.svelte.ts";
  import Dress from "./Dress.svelte";
  import Head from "./Head.svelte";
  let { d }: { d: Desk } = $props();
  const o = $derived(d.own!), money = $derived(new Intl.NumberFormat(locale, { style: "currency", currency: o.currency, trailingZeroDisplay: "stripIfInteger" }));
  let copied = $state(false);
  // What was refused reads again as it is.
  const set = (e: Event & { currentTarget: HTMLInputElement }, was: string, body: Parameters<Desk["set"]>[0]) => {
    const x = e.currentTarget;
    if (!x.value || x.value === was || !x.checkValidity()) return void (x.value = was);
    void d.set(body).catch((err: unknown) => ((x.value = was), d.oops(err)));
  };
  let paused = $derived(o.paused);
  const pause = () => {
    paused = !paused;
    void d.set({ paused }).catch((e: unknown) => ((paused = !paused), d.oops(e)));
  };
  async function copy() {
    await navigator.clipboard.writeText(o.address!);
    copied = true;
    say(m.settings.copied);
    setTimeout(() => (copied = false), 1600);
  }
  const looks: Look[] = ["system", "light", "dark"];
</script>

<Head {d} />
<ul class="rows set">
  <li><label class="nm" for="s-name"><b>{m.settings.name}</b></label><input id="s-name" type="text" maxlength="60" value={o.name ?? ""} onchange={(e) => set(e, o.name ?? "", { name: e.currentTarget.value.trim() || o.name })} /></li>
  {#if o.address}<li><span class="nm"><b>{m.settings.mail}</b><small>{o.address}</small></span><button class="ib" aria-label={w.talk.copy} title={w.talk.copy} onclick={copy}><Icon name={copied ? "check" : "copy"} size={16} /></button></li>{/if}
  <li><span class="nm"><b>{m.settings.paused}</b><small>{m.settings.pausedWhy}</small></span><button class="sw" role="switch" aria-checked={paused} aria-label={m.settings.paused} onclick={pause}></button></li>
  <li><label class="nm" for="s-limit"><b>{m.settings.limit}</b><small>{m.settings.spent(money.format(o.spent), money.format(o.limit))}</small><span class="bar" class:full={o.reached} aria-hidden="true"><i style:width={`${Math.min(100, (o.spent / (o.limit || 1)) * 100)}%`}></i></span></label><span class="num"><input id="s-limit" type="number" inputmode="decimal" min="0" max={o.maxLimit} step="any" value={o.limit} title={m.settings.most(money.format(o.maxLimit))} onchange={(e) => set(e, String(o.limit), { limit: e.currentTarget.valueAsNumber })} /><span aria-hidden="true">{o.currency}</span></span></li>
  <li><span class="nm"><b>{m.settings.quiet}</b><small>{m.settings.quietWhy}</small></span><span class="num"><input type="time" aria-label={`${m.settings.quiet}: ${m.settings.from}`} value={o.quietFrom} onchange={(e) => set(e, o.quietFrom, { quietFrom: e.currentTarget.value })} /><span aria-hidden="true">–</span><input type="time" aria-label={`${m.settings.quiet}: ${m.settings.to}`} value={o.quietTo} onchange={(e) => set(e, o.quietTo, { quietTo: e.currentTarget.value })} /></span></li>
  <li class="dr"><span class="nm"><b>{m.figure.title}</b></span><Dress {d} group="settings" /></li>
  <li><span class="nm"><b>{m.settings.look}</b></span><div class="seg" role="radiogroup" aria-label={m.settings.look}>{#each looks as l (l)}<label><input type="radio" name="look" checked={look.is === l} onchange={() => setLook(l)} /><span>{w.me.looks[l]}</span></label>{/each}</div></li>
  <li><span class="nm"><b>{m.settings.more}</b></span><a class="b" href={o.page}>{m.settings.console}</a></li>
</ul>
