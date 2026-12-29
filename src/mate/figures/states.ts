// What a figure can be doing. A clip or a picture strip goes by these names,
// whoever made it; only idle has to be there.
import type { Mood } from "@cell/ui/mascot";
export const STATES = ["idle", "hello", "listen", "think", "work", "ask", "happy", "sorry", "wow", "sleep"] as const;
export type State = (typeof STATES)[number];
const INSTEAD: Partial<Record<State, State>> = { work: "think", think: "work", hello: "happy", wow: "happy" };
/** The state itself, or what stands in for it in a figure that lacks it. */
export const nearest = (s: State, has: (s: State) => boolean): State => (has(s) ? s : INSTEAD[s] && has(INSTEAD[s]) ? INSTEAD[s] : "idle");
const OF: Partial<Record<Mood, State>> = { hello: "hello", listen: "listen", think: "think", ask: "ask", happy: "happy", wink: "happy", sorry: "sorry", worry: "sorry", urgent: "ask", wow: "wow", sleep: "sleep" };
export const stateOf = (m: Mood): State => OF[m] ?? "idle";
