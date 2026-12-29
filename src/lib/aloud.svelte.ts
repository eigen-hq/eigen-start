// An answer read aloud, by a voice of the person's own device: a browser may
// also offer voices that send the text to its maker, and those stay out.
import { spoken } from "./prose.ts";
import { locale } from "./words/index.ts";

const synth: SpeechSynthesis | undefined = globalThis.speechSynthesis;
// Android writes de_DE.
const tag = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();

function best(): SpeechSynthesisVoice | undefined {
  const want = locale.toLowerCase(), own = (synth?.getVoices() ?? []).filter((v) => v.localService && tag(v).slice(0, 2) === want.slice(0, 2));
  const here = own.filter((v) => tag(v) === want), from = here.length ? here : own;
  return from.find((v) => v.default) ?? from[0];
}

class Aloud {
  private voice = $state(best());
  /** What is being read; "" for nothing. */
  now = $state("");
  private turn = 0;
  constructor() {
    // Most browsers know their voices only a moment later.
    synth?.addEventListener?.("voiceschanged", () => (this.voice = best()));
  }
  get can() {
    return !!this.voice;
  }
  read(text: string, own = false) {
    this.stop();
    // Paragraph by paragraph: some browsers fall silent within a long one.
    const parts = spoken(text, own);
    if (!synth || !this.voice || !parts.length) return;
    this.now = text;
    const turn = ++this.turn; // what was cut off ends late
    const said = parts.map((p) => Object.assign(new SpeechSynthesisUtterance(p), { voice: this.voice, lang: this.voice!.lang }));
    const over = () => {
      if (this.turn === turn) this.now = "";
    };
    said.at(-1)!.onend = over;
    for (const s of said) {
      s.onerror = over;
      synth.speak(s);
    }
  }
  stop() {
    if (!this.now) return;
    this.now = "";
    synth?.cancel();
  }
}

export const aloud = new Aloud();
