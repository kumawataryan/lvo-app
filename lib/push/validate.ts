// The server later posts to this address, so only the browsers' own push services are accepted.
export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const { protocol, hostname, port } = new URL(value);
    return protocol === "https:" && !port && (hostname === "fcm.googleapis.com" || /\.(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(hostname));
  } catch {
    return false;
  }
}

export const isPushKey = (value: unknown, bytes: number): value is string =>
  typeof value === "string" && /^[\w-]+={0,2}$/.test(value) && Buffer.from(value, "base64url").length === bytes;
