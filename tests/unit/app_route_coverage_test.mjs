import fs from 'node:fs';
import assert from 'node:assert/strict';
const engine = fs.readFileSync('app/engine.js', 'utf8');
const css = fs.readFileSync('assets/css/v6-app.css', 'utf8');
const routeMatches = [...engine.matchAll(/ROUTES(?:\[['"]([^'"]+)['"]\]|\.([A-Za-z0-9_-]+))\s*=/g)];
const routes = [...new Set(routeMatches.map(m => m[1] || m[2]))];
assert.equal(routes.length, 23, 'route inventory reflects all 23 registered workspace routes');
for (const route of routes) {
  const escaped = route.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const selector = new RegExp(`\\[data-r=["']?${escaped}["']?\\]`);
  assert.match(css, selector, `workspace route ${route} has an explicit layout selector`);
}
console.log(`workspace route layout coverage passed (${routes.length} routes)`);
