// Optional invitation email delivery. Keep Verify JWT enabled.
// Required secrets: SITE_URL, RESEND_API_KEY, MAIL_FROM; Supabase URL and anon key are project settings.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const site = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
const corsHeaders = (origin: string | null) => ({
  ...(site && origin === site ? { "Access-Control-Allow-Origin": site, "Vary": "Origin" } : {}),
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]!));

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = corsHeaders(origin);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...headers, "content-type": "application/json", "cache-control": "no-store" },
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
  const resend = Deno.env.get("RESEND_API_KEY"), from = Deno.env.get("MAIL_FROM");
  if (!url || !anon || !resend || !from) return json({ error: "invitation email is not configured" }, 503);

  try {
    const raw = await req.text();
    if (raw.length > 2048) return json({ error: "request too large" }, 413);
    const input = JSON.parse(raw);
    const org = String(input?.org ?? "");
    const email = String(input?.email ?? "").trim().toLowerCase();
    const token = String(input?.token ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(org) || !/^[a-f0-9]{64}$/i.test(token) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return json({ error: "invalid invitation request" }, 400);
    }

    const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization } } });
    const { data: userData, error: userError } = await userClient.auth.getUser(tokenMatch[1]);
    if (userError || !userData.user) return json({ error: "authentication required" }, 401);
    const { data: valid, error: validationError } = await userClient.rpc("validate_invitation_email_token", {
      p_org: org, p_email: email, p_token: token,
    });
    if (validationError || valid !== true) return json({ error: "invitation not found or not permitted" }, 403);

    const { data: orgRow, error: orgError } = await userClient.from("organizations").select("name").eq("id", org).maybeSingle();
    if (orgError || !orgRow) return json({ error: "workspace not found" }, 404);
    const name = escapeHtml(String(orgRow.name ?? "a workspace"));
    const safeEmail = escapeHtml(email);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resend}`, "content-type": "application/json" },
      body: JSON.stringify({
        from, to: [email], subject: `You are invited to ${String(orgRow.name ?? "a workspace").slice(0, 100)} on QELVYRO`,
        html: `<p>You have been invited to <b>${name}</b> on QELVYRO.</p><p>Your invitation code:</p><p style="font:14px monospace;word-break:break-all">${escapeHtml(token)}</p><p>Sign in to QELVYRO with this email address, then paste the code under Join a workspace.</p><p>This code works once, only for ${safeEmail}, and expires in 7 days.</p>`,
      }),
    });
    if (!response.ok) return json({ error: "email provider refused the request" }, 502);
    return json({ sent: true });
  } catch (_error) {
    return json({ error: "invalid request" }, 400);
  }
});
