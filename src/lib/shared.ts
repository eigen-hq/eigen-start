// What the pages of the platform share in this browser: cookies on the domain
// above them, so a choice made on one holds on the others.
export function shared<T extends string>(name: string, values: readonly T[]): T | undefined {
  const v = new RegExp(`(?:^|; )${name}=([\\w-]+)`).exec(globalThis.document?.cookie ?? "")?.[1];
  return values.find((x) => x === v);
}

export function share(name: string, value: string) {
  const up = location.hostname.split(".").slice(1).join(".");
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax${up.includes(".") ? `; domain=${up}; secure` : ""}`;
}
