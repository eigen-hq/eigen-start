// An agent's prose, read as a small set of marks: paragraphs, headings, "- "
// lists, tables, quotes, **bold** and `code`. The address of one of the person's apps, or of this
// page, becomes a link; any other address stays text, since the text may
// quote someone else's. A person's own assistant reads the web for them and
// makes files: there its sources are links too, each with its site beside
// it, and `[name](files/name)` is a file to take. Where the agent points at its evidence, [step N],
// nothing shows: that is for those who run the cell. Parsed to tokens and
// drawn as nodes, never as HTML. Its patterns do not overlap: no
// backtracking on long text. From the console of eigen-platform.

export type Inline = { t: "text"; v: string } | { t: "bold"; parts: Inline[] } | { t: "code"; v: string } | { t: "link"; v: string; href: string; /** The site it leads to, outside of the company. */ site?: string } | { t: "file"; v: string; name: string };

export type Block = { t: "p"; parts: Inline[] } | { t: "ul" | "ol"; items: Inline[][]; start?: number } | { t: "quote"; blocks: Block[] } | { t: "table"; head: Inline[][]; rows: Inline[][][] };

/** Whether an address is one the person knows: an app of theirs, or this page. */
export type Leads = (address: string) => boolean;

/** A file's name as its link writes it. */
const named = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** The inline marks of one line; own where one's own assistant wrote it. */
export function inline(text: string, leads: Leads = () => false, own = false): Inline[] {
  const out: Inline[] = [];
  // code, bold, an address. A bold part the text ends in, cut short or still being written, is bold too; a lone backtick stays text.
  const re = /\[(?<label>[^\[\]\n]{1,300})\]\((?<to>(?:https?:\/\/|files\/)[^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)\)|`(?<code>[^`]+)`|\*\*(?<bold>(?:`[^`]*`|[^`*]|\*(?!\*))+?)\*\*|(?<address>https?:\/\/[^\s<>"'`)\]*]*[^\s<>"'`)\]*.,;:!?])|(?<![\w*])\*\*(?<cut>[^\s*/][^*]*)$/g;
  let at = 0;
  const say = (v: string) => v && out.push({ t: "text", v });
  const link = (a: string) => out.push({ t: "link", v: a.replace(/^https?:\/\//, "").replace(/\/$/, ""), href: a });
  const web = (href: string, v?: string) => {
    if (!own || !URL.canParse(href)) return false;
    const site = new URL(href).hostname.replace(/^www\./, "");
    return out.push(v && v !== href ? { t: "link", v, href, site } : { t: "link", v: site, href, site: "" });
  };
  for (const m of text.matchAll(re)) {
    say(text.slice(at, m.index));
    at = m.index + m[0].length;
    const { label, to, code, bold, cut } = m.groups!;
    if (to?.startsWith("files/")) own ? out.push({ t: "file", v: label!, name: named(to.slice(6)) }) : say(label!);
    else if (to) leads(to) ? out.push({ t: "link", v: label!, href: to }) : web(to, label) || say(`${label} (${to})`);
    else if (code !== undefined) leads(code) ? link(code) : out.push({ t: "code", v: code });
    else if (bold !== undefined) out.push({ t: "bold", parts: inline(bold, leads, own) });
    else if (cut !== undefined) out.push({ t: "bold", parts: inline(cut, leads, own) });
    else leads(m[0]) ? link(m[0]) : web(m[0]) || say(m[0]);
  }
  say(text.slice(at));
  return out;
}

const bullet = /^\s*[-*•]\s+/;
const numbered = /^\s*\d+[.)]\s+/;
const heading = /^#{1,6}\s+/;
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** A paragraph that is a table or a quote as a whole. */
function whole(lines: string[], leads?: Leads, own?: boolean): Block | undefined {
  if (lines.every((l) => /^\s*>/.test(l))) return { t: "quote", blocks: prose(lines.map((l) => l.replace(/^\s*> ?/, "")).join("\n"), leads, own) };
  if (lines.length < 2 || !lines.every((l) => /^\s*\|/.test(l)) || !/^[\s|:-]+$/.test(lines[1]!)) return undefined;
  const [head, , ...rows] = lines.map((l) => cells(l).map((c) => inline(c, leads, own)));
  return { t: "table", head: head!, rows };
}

/** The blocks of a text: paragraphs split at blank lines, a run of list lines a list. */
export function prose(text: string, leads?: Leads, own?: boolean): Block[] {
  const out: Block[] = [];
  // A code span over several lines is one piece: its lines are no paragraphs or list items.
  const spans: string[] = [];
  // Spans pair up in order, so a closing backtick never opens the next.
  const kept = text.trim().replace(/\s*\[step \d+\]/g, "").replace(/`[^`]*`/g, (m) => (m.includes("\n") ? `\u0000${spans.push(m) - 1}\u0000` : m));
  const back = (t: string) => t.replace(/\u0000(\d+)\u0000/g, (_, i: string) => spans[Number(i)]!);
  for (const para of kept.split(/\n\s*\n/)) {
    const one = whole(para.split("\n").filter((l) => l.trim()).map(back), leads, own);
    if (one && para.trim()) {
      out.push(one);
      continue;
    }
    // Lines first, inline marks once an item or paragraph is whole.
    const raw: ({ t: "p"; text: string } | { t: "ul" | "ol"; items: string[]; start?: number })[] = [];
    for (const line of para.split("\n")) {
      const kind = bullet.test(line) ? "ul" : numbered.test(line) ? "ol" : null;
      const prev = raw.at(-1);
      if (kind) {
        const item = line.replace(kind === "ul" ? bullet : numbered, "");
        if (prev?.t === kind) prev.items.push(item);
        // A numbered list keeps its first number: a blank line may split it.
        else raw.push(kind === "ol" ? { t: kind, items: [item], start: parseInt(line) } : { t: kind, items: [item] });
      } else if (prev && prev.t !== "p" && /^\s+\S/.test(line)) {
        // An indented line goes on with the item above.
        prev.items[prev.items.length - 1] += `\n${line}`;
      } else if (line.trim()) {
        // Line breaks and indentation inside a paragraph stay: they may be part of a command.
        if (heading.test(line)) raw.push({ t: "p", text: `**${line.replace(heading, "").replace(/\*\*/g, "")}**` });
        else if (prev?.t === "p") prev.text += `\n${line}`;
        else raw.push({ t: "p", text: line });
      }
    }
    for (const r of raw) out.push(r.t === "p" ? { t: "p", parts: inline(back(r.text), leads, own) } : { ...r, items: r.items.map((i) => inline(back(i), leads, own)) });
  }
  return out;
}

/** The text without its marks: for the clipboard. */
export function plain(text: string, own = false): string {
  const flat = (parts: Inline[]): string => parts.map((x) => (x.t === "bold" ? flat(x.parts) : x.t === "link" && x.site !== undefined ? (x.site ? `${x.v} (${x.href})` : x.href) : x.v)).join("");
  const block = (b: Block): string => {
    if (b.t === "p") return flat(b.parts);
    if (b.t === "quote") return b.blocks.map(block).join("\n\n");
    if (b.t === "table") return [b.head, ...b.rows].map((r) => r.map(flat).join("\t")).join("\n");
    return b.items.map((it, i) => (b.t === "ol" ? `${(b.start ?? 1) + i}. ` : "") + flat(it)).join("\n");
  };
  return prose(text, undefined, own).map(block).join("\n\n");
}

/** What one would say of it: no addresses, a table row as a sentence. */
export const spoken = (text: string, own = false) =>
  plain(text, own)
    .replace(/ \(https?:\/\/\S+\)/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\t+/g, ", ")
    .split(/\n+/)
    .map((x) => x.trim())
    .filter((x) => /[\p{L}\p{N}]/u.test(x));
