import fs from 'node:fs';
import assert from 'node:assert/strict';

const auth=fs.readFileSync('auth.html','utf8');
const login=fs.readFileSync('admin/login.js','utf8');
const mfa=fs.readFileSync('admin/mfa.html','utf8');
const guard=fs.readFileSync('admin/mfa-guard.js','utf8');
const core=fs.readFileSync('assets/js/qv-core.js','utf8');
const sitemap=fs.readFileSync('tools/sitemap.py','utf8');

assert.match(auth,/qv-google-mark/);
assert.match(auth,/Continue with Google/);
assert.match(auth,/e\.key!=='Enter'/);
assert.match(auth,/visible\[index\+1\]\.focus\(\)/);
assert.match(auth,/addEventListener\('input'/);
assert.match(login,/signInWithPassword/);
assert.match(login,/am_i_platform_owner_identity/);
assert.match(login,/e\.target\.id==='email'/);
assert.match(mfa,/challengeAndVerify/);
assert.match(mfa,/Verifying code/);
assert.match(mfa,/Enter all 6 digits/);
assert.match(mfa,/listFactors/);
assert.match(guard,/platform_owner_start_session/);
assert.match(core,/verification code is incorrect or has expired/);
assert.match(core,/Complete the authenticator check first/);
assert.match(sitemap,/PUBLIC_PAGES/);
assert.match(sitemap,/sitemap\.xml/);
assert.match(sitemap,/canonical/);
console.log('auth keyboard, Google button, MFA resilience, error copy and SEO tests passed');
