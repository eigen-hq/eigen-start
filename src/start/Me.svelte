<script lang="ts">
  // The person: how they sign in, where and how the agent writes them, what
  // it remembers, and their own assistant.
  import { tick } from "svelte";
  import AppIcon from "@cell/ui/AppIcon.svelte";
  import Icon from "@cell/ui/Icon.svelte";
  import { arrived, say } from "@cell/ui/keyboard";
  import { logo } from "@cell/ui/logos";
  import Mascot from "@cell/ui/Mascot.svelte";
  import { signIn, signOut } from "../lib/api/auth.ts";
  import { codeOf } from "../lib/api/client.ts";
  import { ago, oClock, onDay } from "../lib/dates.ts";
  import { fault } from "../lib/fault.ts";
  import { keep } from "../lib/keep.ts";
  import { look, setLook, type Look } from "../lib/look.svelte.ts";
  import { can } from "../lib/notices.ts";
  import { lang, LANGUAGES, speak, w, type Language } from "../lib/words/index.ts";
  import { wait, type Ui } from "./ui.svelte.ts";
  let { ui }: { ui: Ui } = $props();
  const s = $derived(ui.w);
  let failed = $state<unknown>(null);
  // The parts come together: one after another they would push each other down.
  let whole = $state(false);
  const read = () => s.readMe().then(() => (failed = null), (e: unknown) => (failed = e)).finally(() => (whole = true));
  $effect(() => void read());
  const doing = (p: Promise<unknown>) => p.catch((e: unknown) => ui.oops(e));

  // Another language loads the page again: who chose it is back at the choice.
  const chose = keep("language", false);
  const speaks = (l: Language) => lang !== l && doing(s.setPrefs({ language: l }).then(() => (chose.set(true), speak(l))));
  function back(group: HTMLElement) {
    if (!chose.get()) return;
    chose.set(false);
    void tick().then(() => group.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
  }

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
      const f = fault(e);
      if (codeOf(e) in w.fail.codes) wrong = f.title === w.fail.title ? f.why : `${f.title} ${f.why}`;
      else ui.oops(e);
    }
  }
  const digits = (e: Event & { currentTarget: HTMLInputElement }) => {
    code = e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6);
    if (code.length === 6) void mail(waiting!.address, code);
  };

  // The other companies they work at: each has a sign-in of its own, a press goes there.
  let adding = $state(false), where = $state(""), looking = $state(false), notThat = $state("");
  async function join(at: string) {
    looking = true;
    notThat = "";
    try {
      const c = await s.addCompany(at);
      adding = false;
      where = "";
      ui.smile();
      ui.tell(c ? w.me.companyAdded(c.name) : w.me.companyThere);
    } catch (e) {
      const f = fault(e);
      if (adding && codeOf(e) in w.fail.codes) notThat = f.title === w.fail.title ? f.why : `${f.title} ${f.why}`;
      else ui.oops(e);
    }
    looking = false;
  }
  const part = (c: { name: string; domain: string }) => doing(s.dropCompany(c.domain).then(() => ui.tell(w.me.companyGone(c.name), { label: w.undo, run: () => void join(c.domain) })));

  // What waits for them while no page is open: once in the morning, on what they connected or by mail.
  const told = $derived(s.notices?.browsers ?? []);
  const way = $derived.by(() => {
    const n = s.notices, h = oClock(n?.hour ?? 7), v = w.tell.ways;
    if (!n) return "";
    if (n.morning === "browsers") return v.browsers(h, w.and(n.browsers.map((b) => b.name)));
    if (n.morning === "mail") return v.mail(h, s.mail?.address ?? "");
    if (n.morning === "assistant") return v.assistant;
    return n.morning === "nothing" ? v.nothing : n.browsers.length ? `${v.off} ${v.urgent}` : v.off;
  });
  let turning = $state(false);
  async function turnOn() {
    if (ui.phone) return void ui.go("tell");
    turning = true;
    try {
      if (await s.connect()) await s.tryOut(s.tells);
    } catch (e) {
      ui.oops(e);
    }
    turning = false;
  }
  // Where they are signed in: this place first, then the others.
  type Place = NonNullable<typeof s.places>[number];
  const device = (p: Place) => w.me.devices[p.system ?? ""] ?? p.system ?? w.me.deviceNone;
  const place = (p: Place) => [p.browser, p.here ? w.me.placeHere : w.me.placeLast(ago(p.lastSeen))].filter(Boolean).join(" | ");
  const others = $derived(s.places?.filter((p) => !p.here) ?? []);
  let ending = $state(false);
  async function end(what: () => Promise<void>, done: string) {
    ending = true;
    try {
      await what();
      ui.tell(done);
    } catch (e) {
      ui.oops(e);
    }
    ending = false;
  }
  // What is kept about them, in one file (GDPR Art. 15 and 20).
  let packing = $state(false), packed = $state("");
  async function take() {
    packing = true;
    packed = "";
    try {
      packed = await s.takeData();
      ui.smile();
      say(w.me.dataDone(packed));
    } catch (e) {
      ui.oops(e);
    }
    packing = false;
  }
  /** Nobody reads on this device any more what waits for them; it does not hold up the way out. */
  const leave = async () => (await Promise.race([s.leave().catch(() => undefined), wait(2000)]), signOut());

  // Quiet hours count for what reaches a phone or browser and for the cell's warnings; for others they would change nothing.
  const quiet = $derived(s.prefs && s.prefs.quietFrom !== s.prefs.quietUntil);
  const loud = (h: number) => !quiet || (s.prefs!.quietFrom < s.prefs!.quietUntil ? h < s.prefs!.quietFrom || h >= s.prefs!.quietUntil : h >= s.prefs!.quietUntil && h < s.prefs!.quietFrom);
  let connect = $state(false), copied = $state(false);
  const mcp = `https://${location.host.replace(/^[^.]+\./, "mcp.")}`;
  async function copy() {
    await navigator.clipboard.writeText(mcp);
    copied = true;
    say(w.talk.copied);
    setTimeout(() => (copied = false), 2000);
  }
  const forget = (id: string) => doing(s.forget(id).then(() => ui.tell(w.me.forgotten, { label: w.undo, run: () => void doing(s.remember(id)) })));
</script>

<div class="scroll">
  <div class="top"><span><h1>{s.full || s.name}</h1><p>{s.guest ? w.me.guest(s.company, s.until) : [s.who.username, s.company].filter(Boolean).join(" | ")}</p></span><button class="b" onclick={leave}>{w.me.out}</button></div>
  {#if failed}
    <div class="miss"><p><b>{fault(failed).title}</b> {fault(failed).why}</p><button class="b p" onclick={read}>{w.fail.again}</button></div>
  {/if}
  {#if whole}<div class="cols">
    {#if s.signIn}
      <section><h2>{w.me.signIn}</h2>
        <div class="rw"><span><b>{w.me.password}</b><small>{s.signIn.passwordSet ? w.me.passwordSet(onDay(s.signIn.passwordSet)) : w.me.passwordNone}</small></span><button class="b" onclick={() => signIn("password")}>{w.me.change}<span class="vh">: {w.me.password}</span></button></div>
        {#each s.signIn.phones as p, i (p.id)}
          <div class="rw"><span><b>{p.name || w.computer.phone}</b><small>{w.me.phoneCodes(onDay(p.added))}</small></span>{#if s.signIn.phones.length > 1 && i < s.signIn.phones.length - 1}<button class="b" onclick={() => doing(s.removePhone(p.id))}>{w.me.remove}<span class="vh">: {p.name || w.computer.phone}</span></button>{:else}<button class="b" onclick={() => signIn("phone")}>{w.phone.new}</button>{/if}</div>
        {:else}<div class="rw"><span><b>{w.phone.codes}</b><small>{w.phone.noCodes}</small></span><button class="b" onclick={() => signIn("phone")}>{w.phone.add}</button></div>{/each}
      </section>
    {/if}
    {#if s.places}
      <section><h2>{w.me.places}</h2>
        {#each s.places as p (p.id)}
          <div class="rw"><span><b>{device(p)}</b><small>{place(p)}</small></span>{#if !p.here}<button class="b" disabled={ending} onclick={() => end(() => s.endPlace(p.id), w.me.placeEnded(device(p)))}>{w.me.out}<span class="vh">: {device(p)}, {place(p)}</span></button>{/if}</div>
        {/each}
        {#if others.length}<div class="rw"><span><small>{w.me.placesWhy}</small></span>{#if others.length > 1}<button class="b" disabled={ending} onclick={() => end(s.endPlaces, w.me.placesEnded)}>{w.me.placesEnd}</button>{/if}</div>{/if}
      </section>
    {/if}
    {#if s.companies}{@const here = s.companies.here}
      <section><h2>{w.me.companies}</h2>
        <div class="rw"><span><b>{here.name}</b>{#if here.name !== here.domain}<small>{here.domain}</small>{/if}</span><small>{w.me.companyHere}</small></div>
        {#each s.companies.items as c (c.domain)}
          <div class="rw"><span><b>{c.name}</b>{#if c.name !== c.domain}<small>{c.domain}</small>{/if}</span><span class="two"><a class="b" href={c.start}>{w.me.companyGo}<span class="vh">: {c.name}</span></a><button class="stp on" aria-label="{w.me.companyOff}: {c.name}" title={w.me.companyOff} onclick={() => part(c)}><Icon name="x" size={14} /></button></span></div>
        {/each}
        {#if adding}
          <div class="rw col">
            <label for="company">{w.me.companyWhere}</label>
            <form class="in" onsubmit={(e) => (e.preventDefault(), where.trim() && !looking && void join(where))}><input id="company" use:arrived type="text" inputmode="url" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="start.example.com" bind:value={where} aria-invalid={!!notThat} aria-describedby={notThat ? "company-wrong" : undefined} /><button class="b p" disabled={looking || !where.trim()}>{looking ? w.me.companyLooking : w.me.companyAdd}</button><button type="button" class="b" onclick={() => ((adding = false), (notThat = ""))}>{w.cancel}</button></form>
            {#if notThat}<small class="bad" id="company-wrong" role="alert">{notThat}</small>{/if}
          </div>
        {:else}
          <div class="rw"><span><small>{s.companies.items.length ? w.me.companyWhy : w.me.companyElse}</small></span><button class="b" onclick={() => (adding = true)}>{w.me.companyNew}</button></div>
        {/if}
      </section>
    {/if}
    {#if s.mail}
      <section><h2>{w.me.mail}</h2>
        {#if editing}
          <div class="rw col">
            {#if waiting}
              <label for="code">{w.me.mailCode(waiting.address)}</label>
              <span class="in"><input id="code" use:arrived type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="000000" aria-label={w.me.mailCodeLabel} aria-invalid={!!wrong} aria-describedby={wrong ? "mail-wrong" : undefined} value={code} oninput={digits} /><button class="b" onclick={() => (editing = false)}>{w.cancel}</button></span>
            {:else}
              <form class="in" onsubmit={(e) => (e.preventDefault(), address.trim() && mail(address.trim()))}><!-- svelte-ignore a11y_autofocus --><input type="email" autofocus autocomplete="email" bind:value={address} placeholder={w.me.mailNew} aria-label={w.me.mailNew} aria-invalid={!!wrong} aria-describedby={wrong ? "mail-wrong" : undefined} /><button class="b p" disabled={!address.trim()}>{w.me.mailSend}</button><button type="button" class="b" onclick={() => (editing = false)}>{w.cancel}</button></form>
              {#if s.mail.mailbox && s.mail.mailbox !== s.mail.address}{@const box = s.mail.mailbox}<button class="lk" onclick={() => mail(box)}>{w.me.mailBox(box)}</button>{/if}
            {/if}
            {#if wrong}<small class="bad" id="mail-wrong" role="alert">{wrong}</small>{/if}
          </div>
        {:else}
          <div class="rw"><span><b>{s.mail.address || w.me.mailNone}</b><small>{s.mail.address ? w.me.mailWhy : w.me.mailNoneWhy}</small></span><button class="b" onclick={() => (editing = true)}>{w.me.change}<span class="vh">: {w.me.mail}</span></button></div>
        {/if}
      </section>
    {/if}
    {#if s.prefs && !s.guest}
      <section><h2>{w.tell.when}</h2>
        {#if s.notices}
          <div class="seg" role="radiogroup" aria-label={w.tell.when}><button role="radio" aria-checked={s.notices.morning !== "off"} onclick={() => doing(s.setPrefs({ morning: "on" }))}>{w.tell.morning}</button><button role="radio" aria-checked={s.notices.morning === "off"} onclick={() => doing(s.setPrefs({ morning: "off" }))}>{w.tell.never}</button></div>
          <p class="none">{way}</p>
          {#each told as b (b.id)}
            <div class="rw"><span><b>{b.name}</b><small>{b.id === s.tells ? w.tell.this(onDay(b.since)) : w.tell.since(onDay(b.since))}</small></span><span class="two"><button class="b" onclick={() => doing(s.tryOut(b.id).then(() => ui.tell(w.tell.sent)))}>{w.tell.try}<span class="vh">: {b.name}</span></button><button class="stp on" aria-label="{w.tell.remove}: {b.name}" title={w.tell.remove} onclick={() => doing(s.disconnect(b.id).then(() => ui.tell(w.tell.removed(b.name))))}><Icon name="x" size={14} /></button></span></div>
          {/each}
          {#if !s.tells && can() !== "no"}
            <div class="rw"><span><b>{ui.phone ? w.tell.here : w.tell.hereDesk}</b><small>{!ui.phone && can() === "install" ? w.tell.hereInstall : !ui.phone && can() === "denied" ? w.tell.deniedOther : w.tell.hereWhy}</small></span>{#if ui.phone || can() === "ask"}<button class="b" disabled={turning} onclick={turnOn}>{w.tell.turnOn}<span class="vh">: {ui.phone ? w.tell.here : w.tell.hereDesk}</span></button>{/if}</div>
          {/if}
        {/if}
        {#if !ui.phone}<div class="rw"><span><b>{w.tell.phone}</b><small>{w.tell.phoneWhy}</small></span><button class="b" onclick={() => ui.go("mob")}>{w.tell.phoneShow}</button></div>{/if}
        {#if s.prefs.warned || told.length}
          <div class="rw col"><span><b>{w.me.quiet}</b></span>
            <div class="seg" role="radiogroup" aria-label={w.me.quiet}><button role="radio" aria-checked={!quiet} onclick={() => doing(s.setPrefs({ quietFrom: 0, quietUntil: 0 }))}>{w.me.quietAny}</button><button role="radio" aria-checked={!!quiet} onclick={() => doing(s.setPrefs({ quietFrom: 18, quietUntil: 7 }))}>{w.me.quietEvening}</button></div>
            <div class="day" aria-hidden="true">{#each Array(24) as _, h (h)}<i class:on={loud(h)} style:--h={h}></i>{/each}</div>
          </div>
        {/if}
      </section>
    {/if}
    {#if s.ai && s.prefs}
      <section><h2>{w.me.length}</h2>
        <div class="seg" role="radiogroup" aria-label={w.me.length}>{#each ["short", "normal", "long"] as const as l (l)}<button role="radio" aria-checked={s.prefs.length === l} onclick={() => doing(s.setPrefs({ length: l }))}>{w.me.lengths[l]}</button>{/each}</div>
        <div class="ex"><Mascot size={30} /><p>{w.me.examples[s.prefs.length]}</p></div>
      </section>
      <section><h2>{w.me.notes}</h2>
        {#each s.notes as n (n.id)}<div class="rw nt"><span>{n.text}</span><button class="stp on" aria-label="{w.me.forget}: {n.text}" title={w.me.forget} onclick={() => forget(n.id)}><Icon name="x" size={14} /></button></div>{:else}<p class="none">{w.me.notesNone}</p>{/each}
      </section>
    {/if}
    <section><h2>{w.me.language}</h2>
      <div class="seg" role="radiogroup" aria-label={w.me.language} use:back>{#each LANGUAGES as l (l)}<button role="radio" lang={l} aria-checked={lang === l} onclick={() => speaks(l)}>{w.me.languages[l]}</button>{/each}</div>
      <p class="none">{w.me.languageWhy}</p>
    </section>
    <section><h2>{w.me.look}</h2>
      <div class="seg" role="radiogroup" aria-label={w.me.look}>{#each ["system", "light", "dark"] as Look[] as l (l)}<button role="radio" aria-checked={look.is === l} onclick={() => setLook(l)}>{w.me.looks[l]}</button>{/each}</div>
    </section>
    {#if !s.guest}
      {#if s.ai && s.own && !s.own.unavailable && s.own.state !== "stopped"}
        {@const off = s.own.state === "off"}
        <section class="wide"><h2>{w.me.mate}</h2><div class="rw"><span><b>{off ? w.start.mate.off[0] : s.own.name}</b><small>{off ? w.start.mate.off[1] : (s.own.why ?? "")}</small></span><a class="b" href={off ? s.own.page : (s.own.desk ?? s.own.page)}>{off ? w.me.mateOn : w.me.mateOpen}</a></div></section>
      {/if}
      <section class="wide"><h2>{w.me.ai}</h2>
        {#each s.assistants as a (a.id)}<div class="rw"><span class="ais"><AppIcon title={a.name} mark={logo(a.name.split(/\s/)[0])} size={36} /></span><span><b>{a.name}</b><small>{w.me.aiSince(onDay(a.since))}</small></span><button class="b" onclick={() => doing(s.signOutAssistant(a.id).then(() => ui.tell(w.me.aiEnded(a.name))))}>{w.me.aiEnd}<span class="vh">: {a.name}</span></button></div>{/each}
        <div class="rw"><span class="ais">{#each ["Claude", "ChatGPT", "Mistral"] as n (n)}<AppIcon title={n} mark={logo(n)} size={36} />{/each}</span><span><b>{w.me.aiTitle(w.company(s.company))}</b><small>{connect ? w.me.aiAddress : w.me.aiWhy}</small></span>{#if !connect}<button class="b" onclick={() => (connect = true)}>{w.me.aiConnect}</button>{/if}</div>
        {#if connect}<div class="rw addr" use:arrived><code>{mcp}</code><button class="b" onclick={copy}>{copied ? w.talk.copied : w.talk.copy}</button></div>{/if}
      </section>
    {/if}
    <section class="wide"><h2>{w.me.data}</h2>
      <div class="rw"><span><b>{w.me.dataAll}</b><small>{packed ? w.me.dataDone(packed) : s.guest ? w.me.dataGuest : w.me.dataWhy}</small></span><button class="b" disabled={packing} onclick={take}>{packing ? w.me.dataBusy : w.me.dataTake}</button></div>
    </section>
    {#if s.place.console}
      <section class="wide"><h2>{w.me.console}</h2><div class="rw"><span><small>{w.me.consoleWhy}</small></span><a class="b" href={s.place.console}>{w.me.consoleOpen}</a></div></section>
    {/if}
  </div>{:else}<p class="lookup">{w.me.reading}</p>{/if}
</div>
{#if !ui.phone}<button class="xx" aria-label={w.close} onclick={ui.home}><Icon name="x" size={18} /></button>{/if}
