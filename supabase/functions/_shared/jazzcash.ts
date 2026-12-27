// JazzCash "Page Redirection / Hosted Checkout" helpers. Pure functions, no secrets stored here.
// IMPORTANT: JazzCash does not publish a public API reference. The signing rule below is the one used by
// common integrations (sorted non-empty pp* fields, salt prepended, HMAC-SHA256 keyed with the salt).
// Compare with the Integration Guide from your JazzCash merchant portal BEFORE going live.

export function hex(buf: ArrayBuffer): string { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase(); }

export async function sign(fields: Record<string, string>, salt: string): Promise<string> {
  const keys = Object.keys(fields).filter((k) => k.startsWith("pp") && k !== "pp_SecureHash" && fields[k] !== "" && fields[k] != null).sort();
  const msg = [salt, ...keys.map((k) => String(fields[k]))].join("&");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
}

export async function verify(fields: Record<string, string>, salt: string): Promise<boolean> {
  const got = String(fields["pp_SecureHash"] ?? "").toUpperCase(), want = await sign(fields, salt);
  if (got.length !== want.length || got.length === 0) return false;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);   // constant-time compare
  return diff === 0;
}

// Pakistan time (UTC+5), format yyyyMMddHHmmss
export function pkt(d: Date): string {
  const t = new Date(d.getTime() + 5 * 3600 * 1000), p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}${p(t.getUTCHours())}${p(t.getUTCMinutes())}${p(t.getUTCSeconds())}`;
}
