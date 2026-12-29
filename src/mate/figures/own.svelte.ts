// The figures somebody has of their own, and the one their assistant wears.
// The platform keeps them; this browser remembers the last answer, so the
// page opens with the right one.
import { api, must, type Schemas } from "../../lib/api/client.ts";
import { keep } from "../../lib/keep.ts";

export type Own = Schemas["MyFigure"];
type All = Schemas["MyFigures"];
const kept = keep<All | null>("mate.figures", null);

const files = new Map<string, Promise<Blob>>();
/** A file of a figure, fetched once. */
export function pull(id: string, name: string): Promise<Blob> {
  const key = `${id}/${name}`, had = files.get(key);
  if (had) return had;
  const got = api.GET("/v0/me/assistant/figures/{id}/files/{name}", { params: { path: { id, name } }, parseAs: "blob" }).then(must) as unknown as Promise<Blob>;
  files.set(key, got);
  got.catch(() => files.delete(key));
  return got;
}

class Owns {
  all = $state.raw<All | null>(kept.get());
  /** Those that came alive while the page was open: shown off once. */
  born = $state.raw<Own | null>(null);
  /** Those this browser cannot show: the face it had stays. */
  dark = $state.raw<string[]>([]);
  list = $derived(this.all?.figures ?? []);
  worn = $derived(this.list.find((f) => f.id === this.all?.own && f.state === "ready") ?? null);
  making = $derived(this.list.filter((f) => f.state === "making"));
  /** The feasts of these days it joins in, two at most; one just switched on shows itself for a moment. */
  private peek = $state("");
  feasts = $derived(this.peek ? [this.peek] : this.all?.seasons ? (this.all.feasts ?? []).filter((f) => f.wanted && f.now).map((f) => f.name).slice(-2) : []);
  private peeking = 0;
  private timer = 0;
  private busy = $derived(this.list.some((f) => f.state === "making" || f.scenes.some((s) => s.state === "making")));

  private take(all: All) {
    const was = new Set(this.making.map((f) => f.id));
    this.all = all;
    kept.set(all);
    this.born = all.figures.find((f) => was.has(f.id) && f.state === "ready") ?? this.born;
    clearTimeout(this.timer);
    if (this.busy) this.timer = window.setTimeout(() => void this.read().catch(() => undefined), document.hidden ? 20_000 : 4000);
  }
  read = async () => {
    try {
      this.take(must(await api.GET("/v0/me/assistant/figures")));
    } catch (e) {
      clearTimeout(this.timer);
      if (this.busy) this.timer = window.setTimeout(() => void this.read().catch(() => undefined), 20_000);
      throw e;
    }
  };
  choose = async (body: { set?: string; hue?: number; own?: string; seasons?: boolean }) => {
    const was = this.all;
    if (was) this.all = { ...was, ...body, ...(body.set !== undefined && { own: "" }) };
    try {
      this.take(must(await api.PATCH("/v0/me/assistant/figures", { body })));
    } catch (e) {
      this.all = was;
      throw e;
    }
  };
  feast = async (name: string, wanted: boolean) => {
    const was = this.all;
    if (was) this.all = { ...was, feasts: was.feasts.map((f) => (f.name === name ? { ...f, wanted } : f)) };
    clearTimeout(this.peeking);
    this.peek = wanted ? name : "";
    if (wanted) this.peeking = window.setTimeout(() => (this.peek = ""), 6000);
    try {
      this.take(must(await api.PATCH("/v0/me/assistant/figures", { body: { feasts: { [name]: wanted } } })));
    } catch (e) {
      this.all = was;
      this.peek = "";
      throw e;
    }
  };
  add = async (file: File | null, about: string): Promise<Own> => {
    const f = must(await api.POST("/v0/me/assistant/figures", { params: { query: { ...(file && { name: file.name }), ...(about && { about }) } }, body: (file ?? new Blob()) as never, bodySerializer: (b: unknown) => b as Blob, headers: { "Content-Type": "application/octet-stream" } }));
    await this.read();
    return f;
  };
  remove = async (id: string) => {
    must(await api.DELETE("/v0/me/assistant/figures/{id}", { params: { path: { id } } }));
    await this.read();
  };
  private put = (f: Own) => this.take({ ...this.all!, figures: this.list.map((x) => (x.id === f.id ? f : x)) });
  retry = async (id: string) => this.put(must(await api.POST("/v0/me/assistant/figures/{id}/retry", { params: { path: { id } } })));
  wish = async (id: string, wish: string) => this.put(must(await api.POST("/v0/me/assistant/figures/{id}/scenes", { params: { path: { id } }, body: { wish } })));
  unwish = async (id: string, scene: string) => this.put(must(await api.DELETE("/v0/me/assistant/figures/{id}/scenes/{scene}", { params: { path: { id, scene } } })));
}
export const owns = new Owns();
