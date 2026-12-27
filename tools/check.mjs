// Static checks, no dependencies: node tools/check.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
const bad = [], read = f => fs.readFileSync(f, 'utf8');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => ['vendor', 'node_modules', '.git'].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk('.');
const parse = (code, name) => { try { new vm.Script(code, { filename: name }); } catch (e) { bad.push(`syntax ${name}: ${e.message}`); } };
for (const f of files) {
  if (f.endsWith('.js')) parse(read(f), f);
  if (f.endsWith('.html')) for (const m of read(f).matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="(?!text\/javascript))[^>]*>([\s\S]*?)<\/script>/g)) parse(m[1], f);
}
// JazzCash helpers are copied into each function; they must not drift apart.
const fnBody = (f, n) => (read(f).match(new RegExp(`function ${n}\\(.*}[ \\t]*$`, 'm')) || read(f).match(new RegExp(`function ${n}\\([\\s\\S]*?\\n}`)) || [''])[0];
for (const n of ['sign', 'verify', 'pkt', 'hex']) for (const f of ['jazzcash-checkout', 'jazzcash-return'])
  if (fnBody(`supabase/functions/${f}/index.ts`, n) !== fnBody('supabase/functions/_shared/jazzcash.ts', n)) bad.push(`drift: ${n} in ${f}`);
// Every file the service worker precaches must exist.
const shell = read('sw.js').match(/const SHELL = \[([^\]]*)\]/)[1];
for (const m of shell.matchAll(/'([^']+)'/g)) if (!fs.existsSync(m[1])) bad.push(`service worker lists missing file ${m[1]}`);
// The browser config must never carry a service-role key.
for (const t of read('assets/js/config.js').matchAll(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g)) if (Buffer.from(t[1], 'base64url').toString().includes('service_role')) bad.push('config.js contains a service_role key');
// The three hosting configs must send the same content security policy.
const csp = ['_headers', 'netlify.toml', 'vercel.json'].map(f => (read(f).match(/default-src [^"\n]*/) || [''])[0].trim());
if (new Set(csp).size !== 1) bad.push('CSP differs between _headers, netlify.toml and vercel.json');
console.log(bad.length ? bad.join("\n") : `checks passed (${files.length} files)`); if (bad.length) process.exit(1);
const { scriptSrc } = await import('./csp.mjs');
if (!read('_headers').includes(scriptSrc())) { console.log('CSP script hashes are stale: run node tools/csp.mjs'); process.exit(1); }
// Inline event handlers and javascript: links are blocked by the policy, so they must not exist.
const inline = files.filter(f => /\.(js|html)$/.test(f) && !/^(tests|tools)/.test(f) && /<[a-z][^<>]*\son[a-z]+=["']|href=["']javascript:/i.test(read(f)));
if (inline.length) { console.log('inline handlers in: ' + inline.join(', ')); process.exit(1); }
for (const p of ['index', 'pricing', 'security', 'privacy', 'terms']) {
  const h = read(`${p}.html`);
  if (!/<title>[^<]+<\/title>/.test(h) || !h.includes('name="description"') || !h.includes('og:title') || /noindex/.test(h)) { console.log(`SEO metadata problem on ${p}.html`); process.exit(1); }
}
if (/sb_secret_/.test(read('assets/js/config.js'))) { console.log('config.js contains a secret key'); process.exit(1); }
