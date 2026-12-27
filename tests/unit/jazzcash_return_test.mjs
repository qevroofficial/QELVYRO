// Runs the real jazzcash-return handler with a fake Deno and database client.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHmac } from 'node:crypto'; import { pathToFileURL } from 'node:url';
const src = fs.readFileSync(new URL('../../supabase/functions/jazzcash-return/index.ts', import.meta.url), 'utf8').replace(/^import .*$/m, 'const createClient = (globalThis as any).__cc;');
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'qv-')), 'h.ts'); fs.writeFileSync(tmp, src);
const env = { JAZZCASH_INTEGRITY_SALT: 'salt', JAZZCASH_MERCHANT_ID: 'MC1', SUPABASE_URL: 'https://db.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only-secret', SITE_URL: 'https://x.test/' };
let handler; const calls = [];
globalThis.Deno = { env: { get: k => env[k] }, serve: h => { handler = h; } };
globalThis.__ledgerStatus = 'paid';
globalThis.__cc = () => ({ rpc: async (n, a) => { calls.push(a); return { data: { status: globalThis.__ledgerStatus || (a.p_paid ? 'paid' : 'failed') } }; } });
await import(pathToFileURL(tmp));
const signed = f => { const msg = ['salt', ...Object.keys(f).filter(k => f[k] !== '').sort().map(k => f[k])].join('&'); return { ...f, pp_SecureHash: createHmac('sha256', 'salt').update(msg).digest('hex') }; };
const send = async f => (await handler(new Request('https://f.test', { method: 'POST', body: new URLSearchParams(f).toString() }))).headers.get('location');
const base = { pp_MerchantID: 'MC1', pp_TxnRefNo: 'T1', pp_Amount: '100', pp_TxnCurrency: 'PKR', pp_ResponseCode: '000' };
const results = [
  ['valid payment', (await send(signed(base))).includes('result=paid') && calls.length === 1],
  ['tampered amount', (await send({ ...signed(base), pp_Amount: '1' })).includes('result=invalid') && calls.length === 1],
  ['other merchant', (await send(signed({ ...base, pp_MerchantID: 'MC2' }))).includes('result=invalid') && calls.length === 1],
  ['failed code', (await send(signed({ ...base, pp_ResponseCode: '124' }))).includes('result=failed') && calls[1].p_paid === false],
  ['ledger rejection never shows paid', (globalThis.__ledgerStatus = 'failed', (await send(signed(base))).includes('result=failed'))],
  ['missing currency rejected', (await send(signed((({ pp_TxnCurrency, ...rest }) => rest)(base)))).includes('result=invalid')],
  ['zero amount rejected', (await send(signed({ ...base, pp_Amount: '0' }))).includes('result=invalid')],
];
for (const [n, ok] of results) console.log(ok ? 'ok ' : 'BAD', n);
process.exit(results.every(r => r[1]) ? 0 : 1);
