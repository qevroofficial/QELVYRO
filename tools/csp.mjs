// Replaces 'unsafe-inline' scripts with hashes of the inline scripts in the HTML pages. Run after editing any inline script.
import fs from 'node:fs'; import { createHash } from 'node:crypto';
export function scriptSrc() {
  const pages = ['.', 'admin', 'app'].flatMap(d => fs.readdirSync(d).filter(f => f.endsWith('.html')).map(f => `${d}/${f}`));
  const h = new Set();
  for (const p of pages) for (const m of fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g))
    h.add(`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  return `script-src 'self' ${[...h].sort().join(' ')};`;
}
if (process.argv[1].endsWith('csp.mjs')) for (const f of ['_headers', 'netlify.toml', 'vercel.json']) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/script-src [^;]*;/, scriptSrc()));
