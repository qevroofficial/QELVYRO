// Runs static checks, unit tests and mock browser tests: node tools/test.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const unitOnly = process.argv.includes('--unit-only');
const site = unitOnly ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'qv-e2e-site-'));
if (!unitOnly) {
  fs.cpSync('.', site, { recursive: true });
  fs.writeFileSync(path.join(site, 'assets/js/config.js'), "window.QV_CONFIG={SUPABASE_URL:'https://mock.supabase.co',SUPABASE_ANON_KEY:'mockkey',PRODUCT_NAME:'QELVYRO',SUPPORT_EMAIL:'',INVITE_EMAILS:false};\n");
}
const py = process.platform === 'win32' ? 'python' : 'python3';
const jobs = [[process.execPath, 'tools/check.mjs'], [process.execPath, '--experimental-strip-types', 'tests/unit/jazzcash_signing_test.mjs'], [process.execPath, 'tests/unit/backup_validation_test.mjs'], [process.execPath, '--experimental-strip-types', 'tests/unit/jazzcash_return_test.mjs'], [process.execPath, 'tests/unit/feature_demo_test.mjs'], [process.execPath, 'tests/unit/mobile_nav_test.mjs'], [process.execPath, 'tests/unit/workspace_bottom_nav_test.mjs'], [process.execPath, 'tests/unit/trial_policy_test.mjs'], [process.execPath, 'tests/unit/pricing_catalog_test.mjs'], [process.execPath, 'tests/unit/app_responsive_css_test.mjs'], [process.execPath, 'tests/unit/app_modal_accessibility_test.mjs'], [process.execPath, 'tests/unit/app_route_coverage_test.mjs'], [process.execPath, 'tests/unit/backend_edge_security_test.mjs'], [process.execPath, 'tests/unit/realtime_updates_test.mjs'], [process.execPath, 'tests/unit/sync_refused_rows_test.mjs'], [process.execPath, 'tests/unit/realtime_catchup_test.mjs'], [process.execPath, 'tests/unit/single_platform_owner_test.mjs'], [process.execPath, 'tests/unit/auth_email_delivery_test.mjs'], [process.execPath, 'tests/unit/auth_mfa_ui_seo_test.mjs'],
  ...(unitOnly ? [] : fs.readdirSync('tests/e2e').filter(f => f.endsWith('.py')).map(f => [py, 'tests/e2e/' + f]))];
let failed = 0, browserBlocked = false;
try {
  for (const [cmd, ...args] of jobs) {
    const isBrowser = String(args[0] || '').startsWith('tests/e2e/');
    if (isBrowser && browserBlocked) { failed++; console.log('SKIPPED (browser navigation blocked)', args.at(-1)); continue; }
    const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 180000, env: { ...process.env, ...(site ? { QV_E2E_SITE: site } : {}) } });
    const output = (r.stdout || '') + (r.stderr || '');
    const blocked = isBrowser && (r.error && r.error.code === 'ETIMEDOUT' || output.includes('ERR_BLOCKED_BY_ADMINISTRATOR'));
    const ok = r.status === 0; if (!ok) failed++;
    if (blocked) browserBlocked = true;
    console.log(ok ? 'PASS' : blocked ? 'BLOCKED' : 'FAIL', args.at(-1)); if (!ok) console.log(output.slice(-800));
  }
  console.log('Note: browser scripts mostly print results; PASS means the script finished.');
} finally {
  if (site) {
    try { fs.rmSync(site, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 }); }
    catch (e) { console.warn('Temporary test site cleanup warning:', e.message); }
  }
}
process.exit(failed ? 1 : 0);
