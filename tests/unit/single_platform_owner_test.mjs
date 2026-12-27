import fs from 'node:fs';
import assert from 'node:assert/strict';

const migration = fs.readFileSync('supabase/migrations/038_single_platform_owner_security.sql','utf8');
const core = fs.readFileSync('assets/js/qv-core.js','utf8');
const login = fs.readFileSync('admin/login.js','utf8');
const mfa = fs.readFileSync('admin/mfa-guard.js','utf8');
const roles = fs.readFileSync('admin/owner-roles.js','utf8');

assert.match(migration,/platform_admins_single_owner_idx[\s\S]*?on public\.platform_admins \(\(true\)\)/i);
assert.match(migration,/platform_admins contains % rows/i);
assert.match(migration,/interval '180 seconds'/i);
assert.match(migration,/auth\.jwt\(\)->>'aal'[\s\S]*?aal2/i);
assert.match(migration,/method->>'method'='totp'/i);
assert.match(migration,/platform_set_role[\s\S]*?role assignment is disabled/i);
assert.match(migration,/platform_revoke_role[\s\S]*?role assignment is disabled/i);
assert.match(migration,/revoke all on public\.platform_admins from public, anon, authenticated/i);
assert.match(core,/am_i_platform_admin/);
assert.match(core,/\/admin\/login\.html/);
assert.match(login,/signInWithPassword/);
assert.match(login,/am_i_platform_owner_identity/);
assert.match(mfa,/platform_owner_start_session/);
assert.match(core,/platform_owner_end_session/);
assert.match(login,/platform_owner_end_session/);
assert.match(mfa,/originalEnroll/);
assert.match(mfa,/remove\.remove\(\)/);
assert.match(roles,/Platform staff accounts cannot be created/);
assert.doesNotMatch(login,/signUp\(/);
console.log('single platform owner security tests passed');
