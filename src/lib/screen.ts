// The way to the screen of one's own assistant (E-1617 of the platform). The
// viewer speaks the RFB protocol as over a socket; here its bytes go over the
// platform's API: the picture streams in, keys and pointer go out one call
// after the other, so they arrive in the order they were made.
import { api, must } from "./api/client.ts";

/** The least time between two calls: a hand moves faster than anyone sees. */
const PACE = 35;

export class Wire {
  binaryType = "arraybuffer";
  protocol = "";
  readyState: "connecting" | "open" | "closed" = "connecting";
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: ArrayBuffer }) => void) | null = null;
  onclose: ((e: { code: number; reason: string; wasClean: boolean }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  /** Why there is no picture, where the platform said so. */
  why: unknown = null;
  private left: Uint8Array[] = [];
  private busy = false;
  private over = new AbortController();
  private readonly at: { path: { view: string }; query: { n: string } };

  constructor(view: string, n: number) {
    this.at = { path: { view }, query: { n: String(n) } };
    void this.read();
  }

  private async read() {
    try {
      const got = must(await api.GET("/v0/me/assistant/screen/{view}/picture", { params: this.at, parseAs: "stream", signal: this.over.signal })) as unknown as ReadableStream<Uint8Array>;
      this.readyState = "open";
      this.onopen?.();
      const all = got.getReader();
      for (;;) {
        const { done, value } = await all.read();
        if (done) break;
        // Where nothing moved, an empty piece says that it is still there.
        if (value.length) this.onmessage?.({ data: value.slice().buffer });
      }
    } catch (e) {
      if (!this.over.signal.aborted) this.why = e;
    }
    this.end();
  }

  send(data: Uint8Array | ArrayBuffer) {
    if (this.readyState !== "open") return;
    this.left.push(new Uint8Array(data instanceof Uint8Array ? data : new Uint8Array(data)));
    void this.write();
  }
  private async write() {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.left.length && this.readyState === "open") {
        const body = new Blob(this.left.splice(0) as BlobPart[]), at = performance.now();
        const r = await api.POST("/v0/me/assistant/screen/{view}/input", { params: this.at, body: body as never, bodySerializer: (b: unknown) => b as Blob, headers: { "Content-Type": "application/octet-stream" } });
        if (r.error) must(r);
        await new Promise((go) => setTimeout(go, PACE - (performance.now() - at)));
      }
    } catch {
      this.close(); // something is missing now, so the rest would say something else
    }
    this.busy = false;
  }

  close() {
    this.over.abort();
    this.end();
  }
  private end() {
    if (this.readyState === "closed") return;
    this.readyState = "closed";
    // As from a socket: never within the call that closes it.
    setTimeout(() => this.onclose?.({ code: 1000, reason: "", wasClean: true }));
  }
}

/** The number a letter has on the protocol's keyboard. */
export const keyOf = (letter: string) => {
  const n = letter.codePointAt(0)!;
  return n < 0x100 ? n : 0x01000000 | n;
};

/** What the viewer keeps to itself of the screen over there. */
type Inside = { _supportsSetDesktopSize?: boolean; _sock: unknown; _screenID: number; _screenFlags: number };
type Sized = { messages: { setDesktopSize(sock: unknown, w: number, h: number, id: number, flags: number): void } };

/**
 * Makes the screen over there as large as its place here, so a phone gets the
 * page as a phone does and nothing has to be read in small. The browser there
 * goes no narrower than 500; the viewer's own way to do this knows no least size.
 */
export function fit(viewer: object, place: DOMRect): boolean {
  const v = viewer as Inside, by = Math.max(1, 500 / place.width);
  if (!v._supportsSetDesktopSize || !place.width || !place.height) return false;
  (viewer.constructor as unknown as Sized).messages.setDesktopSize(v._sock, Math.round(Math.min(1920, place.width * by)), Math.round(Math.min(1200, place.height * by)), v._screenID, v._screenFlags);
  return true;
}

/** Whether a link leads to the screen of one's own assistant: on this page, or on the other of the two that show it. */
export function isScreen(href: string): boolean {
  if (!URL.canParse(href)) return false;
  const at = new URL(href), up = (h: string) => /^(?:start|assistant)\.(.+)$/.exec(h)?.[1];
  return at.pathname === "/screen" && (at.origin === location.origin || (!!up(at.host) && at.protocol === location.protocol && up(at.host) === up(location.host)));
}
