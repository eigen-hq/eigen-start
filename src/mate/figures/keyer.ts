// Takes the one even colour behind a figure away, live and on the graphics
// chip: its films stand before green or magenta, and here only the figure is
// left, single hairs and its own shadow included. One chip context draws for
// every figure on the page.
export type Rgb = [number, number, number];
/** Where the figure stands in its picture, 0 to 1. */
export type Frame = { x: number; y: number; w: number; h: number };

const VERT = `attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `precision highp float;
varying vec2 uv; uniform sampler2D a, b; uniform float mixed; uniform vec3 ka, kb; uniform vec2 px;
vec2 ch(vec3 c) { return vec2(dot(c, vec3(-.1687, -.3313, .5)), dot(c, vec3(.5, -.4187, -.0813))); }
float al(vec3 c, vec2 k) { return smoothstep(.09, .21, distance(ch(c), k)); }
vec4 cut(sampler2D t, vec3 key) {
  vec3 c = texture2D(t, uv).rgb; vec2 k = ch(key), n = ch(c), dir = normalize(k);
  float alpha = al(c, k), near = 0.;
  for (int i = 0; i < 8; i++) { float r = float(i) * .7854; vec2 o = vec2(cos(r), sin(r)) * px * (mod(float(i), 2.) < .5 ? 3. : 7.); near += al(texture2D(t, uv + o).rgb, k); }
  // Only the rim has the colour's reflection; green eyes stay green.
  float rim = 1. - smoothstep(.8, 1., near / 8.), much = max(dot(n, dir), 0.) * rim;
  n -= dir * much;
  float y = dot(c, vec3(.299, .587, .114)) - much * .35;
  c = clamp(vec3(y + 1.402 * n.y, y - .3441 * n.x - .7141 * n.y, y + 1.772 * n.x), 0., 1.);
  return vec4(c * alpha, alpha);
}
void main() { vec4 one = cut(a, ka); gl_FragColor = mixed > 0. ? mix(one, cut(b, kb), mixed) : one; }`;

type Chip = { canvas: HTMLCanvasElement; gl: WebGLRenderingContext; at: Record<string, WebGLUniformLocation | null>; tex: WebGLTexture[] };
let chip: Chip | null | undefined;
function start(): Chip | null {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(kind)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
  const tex = [0, 1].map((i) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  });
  const at = Object.fromEntries(["a", "b", "mixed", "ka", "kb", "px"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform1i(at.a!, 0);
  gl.uniform1i(at.b!, 1);
  // The chip may take it back, such as after sleep: the next picture starts anew.
  canvas.addEventListener("webglcontextlost", () => (chip = undefined));
  return { canvas, gl, at, tex };
}

type Source = HTMLVideoElement | ImageBitmap;
const wide = (s: Source) => (s instanceof HTMLVideoElement ? s.videoWidth : s.width);
const high = (s: Source) => (s instanceof HTMLVideoElement ? s.videoHeight : s.height);

/** Draws a onto the canvas without what is behind it, going over into b by mixed. */
export function draw(to: HTMLCanvasElement, a: Source, ka: Rgb, b?: Source | null, kb?: Rgb, mixed = 0): void {
  const c = (chip ??= start()), out = to.getContext("2d")!, w = to.width, h = to.height;
  out.clearRect(0, 0, w, h);
  if (!c) { // no chip: the picture as it is, in a round frame
    out.save();
    out.beginPath();
    out.arc(w / 2, h / 2, Math.min(w, h) / 2.2, 0, 7);
    out.clip();
    out.drawImage(a, 0, 0, w, h);
    return out.restore();
  }
  const { gl, at } = c;
  if (c.canvas.width !== w || c.canvas.height !== h) (c.canvas.width = w), (c.canvas.height = h);
  gl.viewport(0, 0, w, h);
  gl.activeTexture(gl.TEXTURE0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, a);
  if (b && mixed > 0) {
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, b);
  }
  gl.uniform3fv(at.ka!, ka);
  gl.uniform3fv(at.kb!, kb ?? ka);
  gl.uniform2f(at.px!, 1 / wide(a), 1 / high(a));
  gl.uniform1f(at.mixed!, b ? mixed : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  out.drawImage(c.canvas, 0, 0);
}

const S = 96;
let small: CanvasRenderingContext2D | null = null;
const cc = (r: number, g: number, b: number) => [-0.1687 * r - 0.3313 * g + 0.5 * b, 0.5 * r - 0.4187 * g - 0.0813 * b] as const;
/** The colour a picture really has behind the figure, which a model never hits exactly, and where the figure stands. */
export function survey(s: Source, asked: string): { key: Rgb; frame: Frame } {
  small ??= Object.assign(document.createElement("canvas"), { width: S, height: S }).getContext("2d", { willReadFrequently: true })!;
  small.drawImage(s, 0, 0, S, S);
  const d = small.getImageData(0, 0, S, S).data, want = [1, 3, 5].map((i) => parseInt(asked.slice(i, i + 2), 16) / 255) as Rgb, w = cc(...want);
  const far = (i: number, k: readonly [number, number]) => { const c = cc(d[i]! / 255, d[i + 1]! / 255, d[i + 2]! / 255); return Math.hypot(c[0] - k[0], c[1] - k[1]); };
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (x > 3 && x < S - 4 && y > 3) continue; // the edge, not the floor
    const i = (y * S + x) * 4;
    if (far(i, w) > 0.22) continue;
    for (let c = 0; c < 3; c++) sum[c]! += d[i + c]! / 255;
    n++;
  }
  const key = n > 40 ? (sum.map((v) => v / n) as Rgb) : want, k = cc(...key);
  let x0 = S, x1 = 0, y0 = S, y1 = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (far((y * S + x) * 4, k) > 0.17) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x + 1)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y + 1));
  return { key, frame: x1 > x0 + 4 && y1 > y0 + 4 ? { x: x0 / S, y: y0 / S, w: (x1 - x0) / S, h: (y1 - y0) / S } : { x: 0.1, y: 0.1, w: 0.8, h: 0.8 } };
}
