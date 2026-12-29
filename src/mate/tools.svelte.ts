// The way to a tool outside and back (E-1602 of the platform): its sign-in
// ends in the console, which sends the browser on to here where a cookie on
// the domain both share says that it began here.
import { share } from "../lib/shared.ts";

type Back = { code: string; state: string; iss: string; error: string };
let got: Back | null = null;

export const back = {
  /** What a tool's sign-in brought back is no sign-in of this page: it is set aside before that looks. */
  take() {
    const q = new URLSearchParams(location.search), state = q.get("state") ?? "";
    if (location.pathname !== "/tools" || !state.startsWith("tool.")) return;
    got = { state, code: q.get("code") ?? "", iss: q.get("iss") ?? "", error: q.get("error") ?? "" };
    history.replaceState(null, "", "/tools");
  },
  /** Once: a code is good a single time. */
  use(): Back | null {
    const b = got;
    got = null;
    return b;
  },
};

/** Goes to the tool's sign-in, whose way back leads here. */
export function away(to: string) {
  share("cell_tools", "assistant");
  location.assign(to);
}
