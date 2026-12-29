<script lang="ts">
  // An agent's prose with its marks and links (see prose.ts): no HTML.
  import { prose, type Block, type Inline, type Leads } from "./prose.ts";
  import Picture from "./Picture.svelte";
  import { isScreen } from "./screen.ts";
  import { w } from "./words/index.ts";
  import Icon from "@cell/ui/Icon.svelte";
  let { text, leads, onfile, onopen, onpicture, onscreen }: { text: string; leads?: Leads; /** One's own assistant wrote it: its sources are links, its files come with a press. */ onfile?: (name: string) => void; /** A PDF opens to be read, with a second press beside it that keeps it. */ onopen?: (name: string) => void; /** Its pictures show where they are named. */ onpicture?: (name: string) => Promise<Blob>; /** Its screen opens over the page. */ onscreen?: () => void } = $props();
  const all = $derived(prose(text, leads, !!onfile));
</script>

{#snippet file(label: string, name: string)}<button type="button" class="file" onclick={() => onfile?.(name)}><Icon name="clip" size={16} />{label}</button>{/snippet}

{#snippet line(parts: Inline[])}
  <!-- one line on purpose: whitespace between the tags would show in the text -->
  {#each parts as x, i (i)}{#if x.t === "text"}{x.v}{:else if x.t === "bold"}<strong>{@render line(x.parts)}</strong>{:else if x.t === "code"}<code>{x.v}</code>{:else if x.t === "file"}{#if onpicture && /\.(png|jpe?g|webp|gif)$/i.test(x.name)}<Picture label={x.v} load={() => onpicture(x.name)} onpress={() => onfile?.(x.name)}>{@render file(x.v, x.name)}</Picture>{:else if onopen && /\.pdf$/i.test(x.name)}<span class="two"><button type="button" class="file" onclick={() => onopen(x.name)}><Icon name="clip" size={16} />{x.v}</button><button type="button" class="file" aria-label={w.talk.save(x.v)} title={w.talk.save(x.v)} onclick={() => onfile?.(x.name)}><Icon name="arrow" size={16} /></button></span>{:else}{@render file(x.v, x.name)}{/if}{:else if onscreen && isScreen(x.href) && parts.length > 1}<button type="button" class="lk" onclick={onscreen}>{x.v}</button>{:else if onscreen && isScreen(x.href)}<button type="button" class="file" onclick={onscreen}><Icon name="desktop" size={16} />{x.v}</button>{:else if x.site !== undefined}<a class="lk" href={x.href} target="_blank" rel="noopener noreferrer">{x.v}</a>{#if x.site}<small>{" "}{x.site}</small>{/if}{:else}<a class="lk" href={x.href}>{x.v}</a>{/if}{/each}
{/snippet}

{#snippet draw(blocks: Block[])}
  {#each blocks as b, i (i)}
    {#if b.t === "p"}<p>{@render line(b.parts)}</p>
    {:else if b.t === "ul"}<ul>{#each b.items as it, j (j)}<li>{@render line(it)}</li>{/each}</ul>
    {:else if b.t === "ol"}<ol start={b.start}>{#each b.items as it, j (j)}<li>{@render line(it)}</li>{/each}</ol>
    {:else if b.t === "quote"}<blockquote>{@render draw(b.blocks)}</blockquote>
    {:else if b.t === "table"}<div class="tb"><table><thead><tr>{#each b.head as c, j (j)}<th>{@render line(c)}</th>{/each}</tr></thead><tbody>{#each b.rows as r, j (j)}<tr>{#each r as c, n (n)}<td>{@render line(c)}</td>{/each}</tr>{/each}</tbody></table></div>{/if}
  {/each}
{/snippet}

<div class="prose">{@render draw(all)}</div>

<style>
  .prose { display: grid; grid-template-columns: minmax(0, auto); gap: 0.6em; max-width: 100%; user-select: text; -webkit-user-select: text; }
  .prose > :global(:not(.tb)) { max-width: 60ch; }
  p, li { white-space: pre-line; text-wrap: pretty; overflow-wrap: anywhere; }
  ul, ol { display: grid; gap: 0.3em; padding-left: 1.3em; list-style: disc; }
  ol { list-style: decimal; }
  li::marker { color: var(--mute); }
  blockquote { display: grid; gap: 0.6em; margin: 0; padding: 12px 16px; border-radius: 14px; background: var(--shade); }
  /* A table takes the room beside the text; still wider than that, it says by its bar that it goes on. */
  .tb { overflow-x: auto; scrollbar-width: thin; }
  table { border-collapse: collapse; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  th, td { min-width: 6rem; max-width: 24rem; padding: 0.4375rem 1.25rem 0.4375rem 0; border-bottom: 1px solid var(--hl2); text-align: left; vertical-align: top; }
  th { color: var(--mute); font-size: 0.8125rem; font-weight: 500; }
  tr:last-child td { border-bottom: 0; }
  small { color: var(--mute); font-size: 0.8em; }
  .file { display: inline-flex; align-items: center; gap: 0.45em; max-width: 100%; margin: 0.15em 0; padding: 0.4em 0.8em; border-radius: 0.8em; background: var(--shade); font: inherit; font-weight: 500; text-align: left; vertical-align: middle; overflow-wrap: anywhere; }
  button.lk { display: inline; padding: 0; background: none; font: inherit; text-align: inherit; text-decoration: underline; text-underline-offset: 0.18em; }
  .two { display: inline-flex; gap: 0.25rem; max-width: 100%; }
  .two .file { min-width: 0; }
  .two .file + .file { flex: none; }
  .two .file + .file :global(svg) { transform: rotate(90deg); }
  .file:hover { background: var(--shade-h); }
  code { padding: 0.05em 0.35em; border-radius: 5px; background: var(--shade); font: inherit; font-size: 0.92em; white-space: pre-wrap; }
</style>
