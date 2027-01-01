// A phone can reach a Wi-Fi host even when the OS reports no Internet.
export const entry = () =>
  document.querySelector<HTMLMetaElement>('meta[name="ember-entry"]')?.content;
export const available = () => navigator.onLine || Boolean(entry());
export const inviteUrl = (hash: string) =>
  location.origin + (entry() ?? "/") + hash;

// randomUUID is restricted to secure contexts. getRandomValues also works on LAN HTTP.
if (typeof window !== "undefined" && typeof crypto.randomUUID !== "function") {
  crypto.randomUUID = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64;
    b[8] = (b[8] & 63) | 128;
    return Array.from(
      b,
      (v, i) =>
        ([4, 6, 8, 10].includes(i) ? "-" : "") +
        v.toString(16).padStart(2, "0"),
    ).join("") as ReturnType<Crypto["randomUUID"]>;
  };
}
