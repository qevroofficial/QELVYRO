// Builds a signed JazzCash hosted-checkout form for a pending plan order. The browser never sees the salt or password.
// Secrets (Dashboard > Edge Functions > Secrets):
//   JAZZCASH_MERCHANT_ID, JAZZCASH_PASSWORD, JAZZCASH_INTEGRITY_SALT
//   JAZZCASH_FORM_URL   (sandbox/live address of the merchant form, copy it from your JazzCash integration guide)
//   SITE_URL            (e.g. https://yoursite.com)
//   JAZZCASH_TXN_TYPE   (optional; leave unset unless your guide says otherwise, e.g. MWALLET)
// This file is self-contained so it can be pasted into the Supabase dashboard editor.
// NOT TESTED against JazzCash: this sandbox has no merchant account and cannot reach JazzCash.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
// ===== shared helpers (identical in jazzcash-checkout and jazzcash-return; copy of _shared/jazzcash.ts) =====
function hex(buf: ArrayBuffer): string { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase(); }

async function sign(fields: Record<string, string>, salt: string): Promise<string> {
  const keys = Object.keys(fields).filter((k) => k.startsWith("pp") && k !== "pp_SecureHash" && fields[k] !== "" && fields[k] != null).sort();
  const msg = [salt, ...keys.map((k) => String(fields[k]))].join("&");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(salt), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
}

async function verify(fields: Record<string, string>, salt: string): Promise<boolean> {
  const got = String(fields["pp_SecureHash"] ?? "").toUpperCase(), want = await sign(fields, salt);
  if (got.length !== want.length || got.length === 0) return false;
  let diff = 0; for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);   // constant-time compare
  return diff === 0;
}

// Pakistan time (UTC+5), format yyyyMMddHHmmss
function pkt(d: Date): string {
  const t = new Date(d.getTime() + 5 * 3600 * 1000), p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}${p(t.getUTCHours())}${p(t.getUTCMinutes())}${p(t.getUTCSeconds())}`;
}

// ===== end shared helpers =====
const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
const corsHeaders = (origin: string | null) => ({
  ...(site && origin === site ? { "Access-Control-Allow-Origin": site, "Vary": "Origin" } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});
Deno.serve(async (req) => {
  const origin = req.headers.get("origin"), headers = corsHeaders(origin);
  const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...headers, "content-type": "application/json", "cache-control": "no-store" } });
  if (req.method === "OPTIONS") return !site || (origin && origin !== site) ? new Response(null, { status: 403, headers }) : new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!site || !origin || origin !== site) return json({ error: "origin not allowed" }, 403);
  const authorization = req.headers.get("authorization") ?? "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return json({ error: "authentication required" }, 401);
  try {
    const raw = await req.text();
    if (raw.length > 1024) return json({ error: "request too large" }, 413);
    const { order_id } = JSON.parse(raw);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(order_id ?? "")) return json({ error: "bad request" }, 400);
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")?.default;
    if (!url || !anon) return json({ error: "payment service is not configured" }, 503);
    const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
    const auth = await sb.auth.getUser(tokenMatch[1]);
    if (auth.error || !auth.data.user) return json({ error: "authentication required" }, 401);
    const o = await sb.from("plan_orders").select("txn_ref,amount_paisa,status,plan_id,org_id,created_by").eq("id", order_id).maybeSingle();
    if (!o.data || o.data.status !== "pending" || o.data.created_by !== auth.data.user.id) return json({ error: "order not found or not permitted" }, 404);
    if (!Number.isSafeInteger(o.data.amount_paisa) || o.data.amount_paisa <= 0 || !o.data.txn_ref) return json({ error: "invalid order" }, 422);
    if (["MERCHANT_ID", "PASSWORD", "INTEGRITY_SALT", "FORM_URL"].some((k) => !Deno.env.get(`JAZZCASH_${k}`))) return json({ error: "online payment is not set up yet" }, 503);
    const salt = Deno.env.get("JAZZCASH_INTEGRITY_SALT")!, now = new Date();
    const fields: Record<string, string> = {
      pp_Version: "1.1", pp_TxnType: Deno.env.get("JAZZCASH_TXN_TYPE") ?? "", pp_Language: "EN",
      pp_MerchantID: Deno.env.get("JAZZCASH_MERCHANT_ID")!, pp_SubMerchantID: "", pp_Password: Deno.env.get("JAZZCASH_PASSWORD")!,
      pp_BankID: "TBANK", pp_ProductID: "RETL", pp_TxnRefNo: o.data.txn_ref, pp_Amount: String(o.data.amount_paisa),
      pp_TxnCurrency: "PKR", pp_TxnDateTime: pkt(now), pp_BillReference: "QELVYRO", pp_Description: `QELVYRO ${o.data.plan_id} plan`,
      pp_TxnExpiryDateTime: pkt(new Date(now.getTime() + 3600 * 1000)), pp_ReturnURL: `${url}/functions/v1/jazzcash-return`,
      ppmpf_1: "", ppmpf_2: "", ppmpf_3: "", ppmpf_4: "", ppmpf_5: "",
    };
    fields.pp_SecureHash = await sign(fields, salt);
    return json({ action: Deno.env.get("JAZZCASH_FORM_URL"), fields });
  } catch (_e) { return json({ error: "invalid request" }, 400); }
});
