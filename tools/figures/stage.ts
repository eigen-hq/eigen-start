// The figures on a sheet, for looking at them and for their pictures (pictures.cjs).
// The clock stands still until tick(ms) moves it, so slow computers can film too.
import { perform } from "../../src/mate/figures/stage.ts";
const q = new URLSearchParams(location.search), size = Number(q.get("size") ?? 300), hue = Number(q.get("hue") ?? 298);
if (q.has("dark")) document.body.style.background = "#121317";
if (q.has("clear")) document.body.style.background = "none";
const w = window as any; w.all = [];
for (const s of (q.get("s") ?? "idle").split(",")) {
  const c = document.createElement("canvas"); c.style.cssText = `width:${size*1.36}px;height:${size*1.36}px;margin:${-size*.18}px`; document.getElementById("app")!.append(c);
  void perform(c, `/src/mate/figures/models/${q.get("f") ?? "fluff"}.glb`, size, hue).then((f) => { f.state(s as never); f.look(q.has("look")); w.all.push(f); }).catch((e) => console.log("ERR", e));
}
