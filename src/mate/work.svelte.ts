// What the assistant has in hand: what waits for a yes, what it does right
// now, and what it finished, most of it without being asked.
import { api, must, type Schemas } from "../lib/api/client.ts";

export type Work = {
  id: string; at: string; state: "waits" | "running" | "done"; title: string;
  /** What one reads before the yes: the mail as it would go out. */
  text?: string;
  link?: { title?: string; url: string };
  /** What the yes does, in a word: "Senden". */
  yes?: string;
  talk?: string;
  /** They asked for it; otherwise it began by itself. */
  asked: boolean;
  app?: string;
  /** The call it is at. */
  now?: { name: string; args: string };
  /** When it comes back to it by itself. */
  again?: string;
  /** Why it is here again after a yes. */
  why?: string;
};
export type Answer = { yes: boolean } | { text: string };

// Its operations come with the platform's next version; until then what the
// conversations tell stands here.
type Call = (path: string, init?: object) => Promise<{ data?: unknown; error?: unknown; response: Response }>;
const get = api.GET as unknown as Call, post = api.POST as unknown as Call, del = api.DELETE as unknown as Call;
const AT = "/v0/me/assistant/work";
let there = true;
export async function readWork(chats: Schemas["MyTalk"][]): Promise<Work[]> {
  if (there) {
    const r = await get(AT);
    there = r.response.status !== 404 && r.response.status !== 405;
    if (there) return (must(r as never) as { items: Work[] }).items;
  }
  const week = Date.now() - 7 * 86_400_000;
  return chats.filter((c) => c.state === "running" || (new Date(c.at).getTime() > week && c.state !== "failed")).map((c) => ({ id: c.id, at: c.at, state: c.state === "running" ? "running" : "done", title: c.title, talk: c.id, asked: !c.unasked }));
}
export const answerWork = async (id: string, body: Answer) => must((await post(`${AT}/{id}/answer`, { params: { path: { id } }, body })) as never) as Work;
export const clearWork = async (id: string) => void must((await del(`${AT}/{id}`, { params: { path: { id } } })) as never);
/** Whether one can be cleared away: a conversation stays where it is. */
export const clears = () => there;
