<script lang="ts">
  // The person: how they sign in, where and how the agent writes them, what
  // it remembers, and their own assistant.
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { logo } from "@cell/ui/logos";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { signIn, signOut } from "../lib/api/auth.ts";
  import { codeOf } from "../lib/api/client.ts";
  import { onDay } from "../lib/dates.ts";
  import { fault } from "../lib/fault.ts";
  import { look, setLook, type Look } from "../lib/look.svelte.ts";
  import { lang, LANGUAGES, speak, w } from "../lib/words/index.ts";
  import type { Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w);
  let failed = $state<unknown>(null);
  const read = () => s.readMe().then(() => (failed = null), (e: unknown) => (failed = e));
  $effect(() => void read());
  const doing = (p: Promise<unknown>) => p.catch((e: unknown) => ui.oops(e));

  // Where mail goes: a new address is theirs once they type the code sent to it.
  let editing = $state(false), address = $state(""), code = $state(""), wrong = $state("");
  const waiting = $derived(s.mail?.waiting);
  async function mail(to: string, given?: string) {
    wrong = "";
    try {
      await s.setMail(to, given);
      code = "";
      if (s.mail?.waiting) return;
      editing = false;
      address = "";
      ui.smile();
      ui.tell(w.me.mailDone(s.mail!.address));
    } catch (e) {
      code = "";
      if (codeOf(e) in w.fail.codes) wrong = fault(e).why;
      else ui.oops(e);
    }
  }
  const digits = (e: Event & { currentTarget: HTMLInputElement }) => {
    code = e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6);
    if (code.length === 6) void mail(waiting!.address, code);
  };

  // Quiet hours count for who gets the cell's warnings; for others they would change nothing.
  const quiet = $derived(s.prefs && s.prefs.quietFrom !== s.prefs.quietUntil);
  const loud = (h: number) => !quiet || (s.prefs!.quietFrom < s.prefs!.quietUntil ? h < s.prefs!.quietFrom || h >= s.prefs!.quietUntil : h >= s.prefs!.quietUntil && h < s.prefs!.quietFrom);
  let connect = $state(false), copied = $state(false);
  const mcp = `https://${location.host.replace(/^[^.]+\./, "mcp.")}`;
  async function copy() {
    await navigator.clipboard.writeText(mcp);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
  const forget = (id: string) => doing(s.forget(id).then(() => ui.tell(w.me.forgotten, { label: w.undo, run: () => void doing(s.remember(id)) })));
</script>

<div class="scroll">
  <div class="top"><span><h2>{s.full || s.name}</h2><p>{s.guest ? w.me.guest(s.company, s.until) : [s.who.username, s.company].filter(Boolean).join(" | ")}</p></span><button class="b" onclick={() => signOut()}>{w.me.out}</button></div>
  {#if failed}
    <div class="miss"><p><b>{fault(failed).title}</b> {fault(failed).why}</p><button class="b p" onclick={read}>{w.fail.again}</button></div>
  {/if}
  <div class="cols">
    {#if s.signIn}
      <section><h3>{w.me.signIn}</h3>
        <div class="rw"><span><b>{w.me.password}</b><small>{s.signIn.passwordSet ? w.me.passwordSet(onDay(s.signIn.passwordSet)) : w.me.passwordNone}</small></span><button class="b" onclick={() => signIn("password")}>{w.me.change}</button></div>
        {#each s.signIn.phones as p, i (p.id)}
          <div class="rw"><span><b>{p.name || w.computer.phone}</b><small>{w.me.phoneCodes(onDay(p.added))}</small></span>{#if s.signIn.phones.length > 1 && i < s.signIn.phones.length - 1}<button class="b" onclick={() => doing(s.removePhone(p.id))}>{w.me.remove}</button>{:else}<button class="b" onclick={() => signIn("phone")}>{w.phone.new}</button>{/if}</div>
        {:else}<div class="rw"><span><b>{w.phone.codes}</b><small>{w.phone.noCodes}</small></span><button class="b" onclick={() => signIn("phone")}>{w.phone.add}</button></div>{/each}
      </section>
    {/if}
    {#if s.mail}
      <section><h3>{w.me.mail}</h3>
        {#if editing}
          <div class="rw col">
            {#if waiting}
              <label for="code">{w.me.mailCode(waiting.address)}</label>
              <span class="in"><input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="000000" aria-label={w.me.mailCodeLabel} value={code} oninput={digits} /><button class="b" onclick={() => (editing = false)}>{w.cancel}</button></span>
            {:else}
              <form class="in" onsubmit={(e) => (e.preventDefault(), address.trim() && mail(address.trim()))}><!-- svelte-ignore a11y_autofocus --><input type="email" autofocus autocomplete="email" bind:value={address} placeholder={w.me.mailNew} aria-label={w.me.mailNew} /><button class="b p" disabled={!address.trim()}>{w.me.mailSend}</button><button type="button" class="b" onclick={() => (editing = false)}>{w.cancel}</button></form>
              {#if s.mail.mailbox && s.mail.mailbox !== s.mail.address}{@const box = s.mail.mailbox}<button class="lk" onclick={() => mail(box)}>{w.me.mailBox(box)}</button>{/if}
            {/if}
            {#if wrong}<small class="bad" role="alert">{wrong}</small>{/if}
          </div>
        {:else}
          <div class="rw"><span><b>{s.mail.address || w.me.mailNone}</b><small>{s.mail.address ? w.me.mailWhy : w.me.mailNoneWhy}</small></span><button class="b" onclick={() => (editing = true)}>{w.me.change}</button></div>
        {/if}
        {#if s.prefs?.warned}
          <div class="rw col"><span><b>{w.me.quiet}</b></span>
            <div class="seg" role="group"><button aria-pressed={!quiet} onclick={() => doing(s.setPrefs({ quietFrom: 0, quietUntil: 0 }))}>{w.me.quietAny}</button><button aria-pressed={quiet} onclick={() => doing(s.setPrefs({ quietFrom: 18, quietUntil: 7 }))}>{w.me.quietEvening}</button></div>
            <div class="day" aria-hidden="true">{#each Array(24) as _, h (h)}<i class:on={loud(h)} style:--h={h}></i>{/each}</div>
          </div>
        {/if}
      </section>
    {/if}
    {#if s.ai && s.prefs}
      <section><h3>{w.me.length}</h3>
        <div class="seg" role="group">{#each ["short", "normal", "long"] as const as l (l)}<button aria-pressed={s.prefs.length === l} onclick={() => doing(s.setPrefs({ length: l }))}>{w.me.lengths[l]}</button>{/each}</div>
        <div class="ex"><Mascot size={30} /><p>{w.me.examples[s.prefs.length]}</p></div>
      </section>
      <section><h3>{w.me.notes}</h3>
        {#each s.notes as n (n.id)}<div class="rw nt"><span>{n.text}</span><button class="stp on" aria-label={w.me.forget} title={w.me.forget} onclick={() => forget(n.id)}><Icon name="x" size={14} /></button></div>{:else}<p class="none">{w.me.notesNone}</p>{/each}
      </section>
    {/if}
    <section><h3>{w.me.language}</h3>
      <div class="seg" role="group">{#each LANGUAGES as l (l)}<button lang={l} aria-pressed={lang === l} onclick={() => lang !== l && doing(s.setPrefs({ language: l }).then(() => speak(l)))}>{w.me.languages[l]}</button>{/each}</div>
      <p class="none">{w.me.languageWhy}</p>
    </section>
    <section><h3>{w.me.look}</h3>
      <div class="seg" role="group">{#each ["system", "light", "dark"] as Look[] as l (l)}<button aria-pressed={look.is === l} onclick={() => setLook(l)}>{w.me.looks[l]}</button>{/each}</div>
    </section>
    {#if !ui.phone && !s.guest}
      <section><h3>{w.phone.h}</h3><div class="rw"><span><b>{w.me.phone}</b><small>{w.me.phoneWhy}</small></span><button class="b" onclick={() => ui.go("mob")}>{w.me.phoneShow}</button></div></section>
    {/if}
    {#if !s.guest}
      <section class="wide"><h3>{w.me.ai}</h3>
        {#each s.assistants as a (a.id)}<div class="rw"><span class="ais"><AppIcon title={a.name} mark={logo(a.name.split(/\s/)[0])} size={36} /></span><span><b>{a.name}</b><small>{w.me.aiSince(onDay(a.since))}</small></span><button class="b" onclick={() => doing(s.signOutAssistant(a.id).then(() => ui.tell(w.me.aiEnded(a.name))))}>{w.me.aiEnd}</button></div>{/each}
        <div class="rw"><span class="ais">{#each ["Claude", "ChatGPT", "Mistral"] as n (n)}<AppIcon title={n} mark={logo(n)} size={36} />{/each}</span><span><b>{w.me.aiTitle(w.company(s.company))}</b><small>{connect ? w.me.aiAddress : w.me.aiWhy}</small></span>{#if !connect}<button class="b" onclick={() => (connect = true)}>{w.me.aiConnect}</button>{/if}</div>
        {#if connect}<div class="rw addr"><code>{mcp}</code><button class="b" onclick={copy}>{copied ? w.talk.copied : w.talk.copy}</button></div>{/if}
      </section>
    {/if}
    {#if s.place.console}
      <section class="wide"><h3>{w.me.console}</h3><div class="rw"><span><small>{w.me.consoleWhy}</small></span><a class="b" href={s.place.console}>{w.me.consoleOpen}</a></div></section>
    {/if}
  </div>
</div>
{#if !ui.phone}<button class="xx" aria-label={w.close} onclick={ui.home}><Icon name="x" size={18} /></button>{/if}
