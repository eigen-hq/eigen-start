// What this browser remembers for the person: which computer it runs on,
// which apps they open, what they have seen. Nothing here is lost when it
// goes; a browser that keeps nothing starts afresh each time.
export function keep<T>(key: string, empty: T): { get(): T; set(v: T): void } {
  const k = `start.${key}`;
  let now: T | undefined;
  return {
    get() {
      if (now !== undefined) return now;
      try {
        const raw = localStorage.getItem(k);
        now = raw === null ? empty : (JSON.parse(raw) as T);
      } catch {
        now = empty;
      }
      return now;
    },
    set(v) {
      now = v;
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {
        // A browser that keeps nothing: it holds until the page is closed.
      }
    },
  };
}
