// Which parts of a text match what was searched for.
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function marked(text: string, q: string): { v: string; hit: boolean }[] {
  const words = q.split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 1).map(escape).sort((a, b) => b.length - a.length);
  if (!words.length) return [{ v: text, hit: false }];
  // At the start of a word, or inside one for words long enough to mean it.
  const re = new RegExp(`(${words.map((x) => (x.length > 3 ? x : `(?<![\\p{L}\\p{N}])${x}`)).join("|")})`, "giu");
  return text.split(re).filter(Boolean).map((v) => ({ v, hit: new RegExp(`^(?:${words.join("|")})$`, "iu").test(v) }));
}
