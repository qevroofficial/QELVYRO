import fs from 'node:fs';
import assert from 'node:assert/strict';
const receipt = fs.readFileSync('supabase/functions/verify-receipt/index.ts', 'utf8');
const invite = fs.readFileSync('supabase/functions/send-invitation/index.ts', 'utf8');
const migration = fs.readFileSync('supabase/migrations/034_owner_scoped_receipt_verification.sql', 'utf8');
const checkout = fs.readFileSync('supabase/functions/jazzcash-checkout/index.ts', 'utf8');
for (const [source, checks] of [
  [receipt, [
    ['req.method !== "POST"', 'receipt verifier rejects non-POST requests'],
    ['origin !== site', 'receipt verifier rejects unapproved origins'],
    ['req.headers.get("authorization")', 'receipt verifier requires an authorization header'],
    ['userClient.auth.getUser(tokenMatch[1])', 'receipt verifier validates the caller JWT'],
    ['my_payment_receipt_path', 'receipt verifier asks the database to prove ownership'],
    ['receipt could not be checked', 'receipt verifier fails closed on storage errors'],
    ['receipt_check: valid ? "ok" : "failed"', 'receipt verifier only stores a file-signature result'],
    ['5 * 1024 * 1024', 'receipt verifier enforces the receipt size ceiling'],
  ]],
  [checkout, [
    ['origin !== site', 'JazzCash checkout rejects unapproved origins'],
    ['sb.auth.getUser(tokenMatch[1])', 'JazzCash checkout validates caller JWT'],
    ['o.data.created_by !== auth.data.user.id', 'JazzCash checkout binds order to authenticated creator'],
    ['Number.isSafeInteger(o.data.amount_paisa)', 'JazzCash checkout rejects unsafe/non-positive order amount'],
  ]],
  [invite, [
    ['origin !== site', 'invitation email rejects unapproved origins'],
    ['userClient.auth.getUser(tokenMatch[1])', 'invitation email validates the caller JWT'],
    ['validate_invitation_email_token', 'invitation email validates the exact stored token hash'],
    ['escapeHtml(token)', 'invitation email escapes untrusted token text'],
  ]],
  [migration, [
    ['public.my_payment_receipt_path', 'migration adds owner-scoped receipt path RPC'],
    ['s.user_id = auth.uid()', 'receipt path RPC binds submission to caller'],
    ["public.org_role(s.org_id) = 'owner'", 'receipt path RPC requires workspace owner'],
    ['public.validate_invitation_email_token', 'migration adds invitation token validation RPC'],
    ["i.status = 'pending'", 'invitation validation checks pending state'],
    ['i.expires_at > now()', 'invitation validation checks expiry'],
  ]],
]) for (const [fragment, message] of checks) assert.ok(source.includes(fragment), message);
assert.ok(!receipt.includes('"Access-Control-Allow-Origin": "*"'), 'receipt verifier must not use wildcard CORS');
assert.ok(!checkout.includes('\"Access-Control-Allow-Origin\": \"*\"'), 'JazzCash checkout must not use wildcard CORS');
assert.ok(!invite.includes('"Access-Control-Allow-Origin": "*"'), 'invitation email must not use wildcard CORS');
console.log('backend edge security contracts passed');
