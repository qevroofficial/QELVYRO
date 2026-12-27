// JazzCash posts the payment result here. Deploy this function with "Verify JWT" OFF (JazzCash sends no login token);
// security comes from verifying pp_SecureHash and from the amount check inside complete_plan_order.
// Secrets: JAZZCASH_INTEGRITY_SALT, SITE_URL (and the automatic SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).
// This file is self-contained so it can be pasted into the Supabase dashboard editor.
// NOT TESTED against JazzCash.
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
Deno.serve(async (req) => {
  const site = Deno.env.get("SITE_URL")?.replace(/\/+$/, "") ?? "";
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `${site}/billing.html?${q}` } });
  try {
    if (req.method !== "POST" && req.method !== "GET") return new Response("method not allowed", { status: 405 });
    const f: Record<string, string> = {};
    if (req.method === "POST") new URLSearchParams(await req.text()).forEach((v, k) => { f[k] = v; }); else new URL(req.url).searchParams.forEach((v, k) => { f[k] = v; });
    const salt = Deno.env.get("JAZZCASH_INTEGRITY_SALT");
    const mid = Deno.env.get("JAZZCASH_MERCHANT_ID");
    const txnRef = f.pp_TxnRefNo ?? "";
    const amountText = f.pp_Amount ?? "";
    // Fail closed: a valid hash alone is not enough if merchant identity or transaction fields are absent.
    if (!salt || !mid || !(await verify(f, salt)) || !f.pp_MerchantID || f.pp_MerchantID !== mid ||
        !txnRef || !/^\d+$/.test(amountText) || !Number.isSafeInteger(Number(amountText)) || Number(amountText) <= 0 ||
        f.pp_TxnCurrency !== "PKR") return back("result=invalid");
    const serviceKey = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}")["default"] ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const projectUrl = Deno.env.get("SUPABASE_URL");
    if (!projectUrl || !serviceKey) return back("result=error");
    const sb = createClient(projectUrl, serviceKey);
    const gatewayPaid = f.pp_ResponseCode === "000";
    const r = await sb.rpc("complete_plan_order", { p_txn_ref: txnRef, p_paid: gatewayPaid, p_code: f.pp_ResponseCode ?? "", p_message: f.pp_ResponseMessage ?? "", p_amount: Number(amountText) });
    if (r.error) return back("result=error");
    // Only the server-side ledger's confirmed paid state may produce a paid redirect.
    const ledgerStatus = String(r.data?.status ?? "");
    const confirmedPaid = gatewayPaid && ledgerStatus === "paid";
    return back(`result=${confirmedPaid ? "paid" : "failed"}&ref=${encodeURIComponent(txnRef)}`);
  } catch (_e) { return back("result=error"); }
});
