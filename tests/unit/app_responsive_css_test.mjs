import fs from 'node:fs';
import assert from 'node:assert/strict';
const css = fs.readFileSync('assets/css/v6-app.css', 'utf8');
assert.match(css, /@media\s*\(max-width:\s*760px\)/, 'tablet/small-screen layout exists');
assert.match(css, /@media\s*\(max-width:\s*380px\)/, 'narrow 320–380px layout exists');
assert.match(css, /prefers-reduced-motion:\s*reduce/, 'reduced-motion fallback exists');
assert.match(css, /\.table-wrap|\.scroll-x/, 'wide data surfaces have a horizontal-scroll treatment');
assert.match(css, /min-height:\s*44px/, 'touch controls meet the 44px target baseline');
assert.match(css, /#view\s+:is\(input,select,textarea\):focus-visible/, 'workspace form controls have a visible focus treatment');
assert.match(css, /overflow-wrap:\s*anywhere/, 'long record values can wrap instead of overflowing');
console.log('app responsive CSS contracts passed');
for (const route of ['bills','customers','items','quotes','expenses','reports','settings','bill','quote','customer','item','case','bill-edit','quote-edit']) {
  assert.ok(css.includes(`[data-r="${route}"]`), `route-specific workspace styling exists for ${route}`);
}
