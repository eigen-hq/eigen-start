// Too many calls at once (429) did nothing yet, and the platform says how
// long to wait. A short while passes here, before anybody reads about it.

/** The seconds until the call may go out again; nothing for an answer to hand on. */
async function pause(answer: Response): Promise<number | undefined> {
  const after = answer.headers.get("Retry-After");
  if (answer.status !== 429 || after === null || !(Number(after) <= 10)) return undefined;
  // Any other reason than "too many" is news for the person, such as a code that is on its way.
  const said = (await answer.clone().json().catch(() => ({}))) as { code?: string };
  return (said.code ?? "rate-limited") === "rate-limited" ? Number(after) : undefined;
}

export async function patient(call: Request, send: (r: Request) => Promise<Response> = fetch, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<Response> {
  for (let tries = 0; ; tries++) {
    const answer = await send(call.clone());
    const s = tries < 3 ? await pause(answer) : undefined;
    if (s === undefined) return answer;
    await wait(1000 * (s + Math.random())); // not every page at the same moment again
  }
}
