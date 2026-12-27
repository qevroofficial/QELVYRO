// Authenticated, owner-scoped receipt byte check. This function never approves a payment.
// Required platform secrets: SUPABASE_URL, SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEYS),
// SUPABASE_SERVICE_ROLE_KEY, SITE_URL. Keep Verify JWT enabled.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
const corsHeaders = (origin: string | null) => ({
  ...(site && origin === site ? { "Access-Control-Allow-Origin": site, "Vary": "Origin" } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

function matches(path: string, bytes: Uint8Array): boolean {
  const at = (i: number, signature: number[]) => signature.every((value, n) => bytes[i + n] === value);
  const ext = path.toLowerCase().split(".").pop();
  if (ext === "jpg" || ext === "jpeg") return at(0, [0xff, 0xd8, 0xff]);
  if (ext === "png") return at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (ext === "webp") return at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50]);
  if (ext === "pdf") return at(0, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  return false;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "content-type": "application/json", "cache-control": "no-store" },
  });

  if (req.method === "OPTIONS") {
    if (!site || (origin && origin !== site)) return new Response(null, { status: 403, headers });
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!site || !origin || origin !== site) return json({ error: "origin not allowed" }, 403);

  const authorization = req.headers.get("authorization") ?? "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return json({ error: "authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? (() => {
    try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}").default ?? ""; }
    catch { return ""; }
  })();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !serviceKey) return json({ error: "receipt verification is not configured" }, 503);

  try {
    const raw = await req.text();
    if (raw.length > 1024) return json({ error: "request too large" }, 413);
    const body = JSON.parse(raw);
    const id = String(body?.id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return json({ error: "invalid submission" }, 400);
    }

    // First prove identity and ownership through the caller's JWT and a narrowly scoped RPC.
    const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
    const { data: userData, error: userError } = await userClient.auth.getUser(tokenMatch[1]);
    if (userError || !userData.user) return json({ error: "authentication required" }, 401);
    const { data: path, error: pathError } = await userClient.rpc("my_payment_receipt_path", { p_submission: id });
    if (pathError || typeof path !== "string") return json({ error: "receipt not found or not permitted" }, 404);

    // The database owns the path; reject anything outside the expected workspace/order/file shape.
    if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[A-Za-z0-9_-]{1,80}\.(?:jpg|jpeg|png|webp|pdf)$/i.test(path)) {
      return json({ error: "invalid stored receipt path" }, 422);
    }

    // Service role is used only after the user-scoped ownership check, for private Storage bytes
    // and the receipt_check result. It is never accepted from the browser.
    const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: file, error: downloadError } = await service.storage.from("payment-receipts").download(path);
    if (downloadError || !file || file.size < 5 || file.size > 5 * 1024 * 1024) {
      return json({ error: "receipt could not be checked" }, 422);
    }
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const valid = matches(path, bytes);
    const { error: updateError } = await service.from("manual_payment_submissions")
      .update({ receipt_check: valid ? "ok" : "failed" })
      .eq("id", id)
      .eq("receipt_path", path);
    if (updateError) return json({ error: "receipt check could not be saved" }, 500);

    return json({ ok: valid, checked: true });
  } catch (_error) {
    return json({ error: "invalid request" }, 400);
  }
});
