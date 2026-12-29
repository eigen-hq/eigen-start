// Plays the films of a made figure as one life: each begins and ends as the
// same still, so the next one follows without a seam. Is something else called
// for in the middle, it goes over softly. Now and then, while it rests, it
// does one of the things its person wished for.
import { draw, survey, type Frame, type Rgb } from "./keyer.ts";

type Film = { v: HTMLVideoElement; key: Rgb; url: string };
const OVER = 260;

export class Player {
  private films = new Map<string, Promise<Film>>();
  private now: { name: string; film: Film } | null = null;
  private was: Film | null = null;
  private since = 0;
  private want = "";
  private extras: string[] = [];
  private rests = 0;
  private until = 2 + Math.random() * 3;
  private frame = 0;
  private drawn = -1;
  private seen = true;
  private gone = false;
  private still: { bitmap: ImageBitmap; key: Rgb } | null = null;
  private eye: IntersectionObserver;

  constructor(private canvas: HTMLCanvasElement, private back: string, private load: (name: string) => Promise<Blob>, private framed: (f: Frame) => void) {
    this.eye = new IntersectionObserver(([e]) => ((this.seen = e!.isIntersecting), this.wake()));
    this.eye.observe(canvas);
    document.addEventListener("visibilitychange", this.wake);
  }
  /** Its picture, at once and for whoever wants no motion. */
  async pose(name: string) {
    const bitmap = await createImageBitmap(await this.load(name)), s = survey(bitmap, this.back);
    if (this.gone) return bitmap.close();
    this.still = { bitmap, key: s.key };
    this.framed(s.frame);
    this.redraw();
  }
  /** A canvas of another size is empty: what it showed comes back at once. */
  redraw() {
    if (this.now && this.now.film.v.readyState >= 2) draw(this.canvas, this.now.film.v, this.now.film.key);
    else if (this.still) draw(this.canvas, this.still.bitmap, this.still.key);
  }
  private film(name: string): Promise<Film> {
    const had = this.films.get(name);
    if (had) return had;
    const got = (async () => {
      const url = URL.createObjectURL(await this.load(name)), v = Object.assign(document.createElement("video"), { muted: true, playsInline: true, preload: "auto", src: url });
      await new Promise((ok, no) => ((v.oncanplay = ok), (v.onerror = no)));
      if (this.gone) URL.revokeObjectURL(url);
      v.onended = () => this.now?.film.v === v && this.next();
      return { v, url, key: survey(v, this.back).key };
    })();
    this.films.set(name, got);
    got.catch(() => this.films.delete(name));
    return got;
  }
  /** What it is at from now on, and what else it may do while it rests. */
  set(want: string, extras: string[]) {
    this.extras = extras;
    if (want === this.want) return;
    this.want = want;
    void this.play(want, true);
  }
  private async play(name: string, soft: boolean) {
    const film = await this.film(name).catch(() => null);
    if (!film || this.gone || (name !== this.want && !this.extras.includes(name))) return;
    if (this.now?.film !== film) {
      this.was = soft ? (this.now?.film ?? null) : null;
      if (!soft) this.now?.film.v.pause();
      this.since = performance.now();
      film.v.currentTime = 0;
    }
    this.now = { name, film };
    this.wake();
  }
  private next() {
    const at = this.now!;
    if (at.name !== this.want) return void this.play(this.want, false);
    if (at.name === "idle" && this.extras.length && ++this.rests >= this.until) {
      this.rests = 0;
      this.until = 3 + Math.random() * 5;
      return void this.play(this.extras[Math.floor(Math.random() * this.extras.length)]!, false);
    }
    at.film.v.currentTime = 0;
    void at.film.v.play().catch(() => undefined);
  }
  /** Shows one thing it does right away. */
  show(name: string) {
    if (this.extras.includes(name) || name === this.want) void this.play(name, true);
  }
  private wake = () => {
    const on = this.seen && !document.hidden && !this.gone, v = this.now?.film.v;
    if (!on) return void (v?.pause(), cancelAnimationFrame(this.frame), (this.frame = 0));
    if (v?.paused && !v.ended) void v.play().catch(() => undefined);
    this.frame ||= v ? requestAnimationFrame(this.step) : 0;
  };
  private step = () => {
    this.frame = requestAnimationFrame(this.step);
    const { v, key } = this.now!.film, t = Math.min(1, (performance.now() - this.since) / OVER);
    if (this.was && t >= 1) (this.was.v.pause(), (this.was = null));
    if (v.readyState < 2 || (!this.was && v.currentTime === this.drawn)) return;
    this.drawn = v.currentTime;
    if (this.was) draw(this.canvas, this.was.v, this.was.key, v, key, t * t * (3 - 2 * t));
    else draw(this.canvas, v, key);
  };
  end() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.eye.disconnect();
    document.removeEventListener("visibilitychange", this.wake);
    this.still?.bitmap.close();
    for (const f of this.films.values()) void f.then(({ v, url }) => (v.pause(), v.removeAttribute("src"), v.load(), URL.revokeObjectURL(url))).catch(() => undefined);
  }
}
