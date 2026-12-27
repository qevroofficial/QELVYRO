// Regression: rows the server refuses (plan limit, expired access) must never vanish from the device.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../assets/js/qv-sync.js', import.meta.url), 'utf8');

function boot({ reject, serverRow, storage = new Map() }) {
  const writes = [], toasts = [];
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: serverRow ? serverRow() : null, error: null }) };
  const client = {
    rpc: async (_n, a) => ({ data: { rejected: a.p_rows.filter(reject).map(r => ({ c: r.c, id: r.id, reason: 'record limit reached' })) }, error: null }),
    from: () => query,
  };
  const window = { QV: { orgId: 'o1', readOnly: false, canWrite: () => true }, QVCore: { client, toast: m => toasts.push(m), msg: e => String(e) }, addEventListener() {} };
  const ctx = {
    window, navigator: { onLine: true }, document: { addEventListener() {} },
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
  };
  vm.runInNewContext(src, ctx);
  return { sync: window.QVSync, writes, toasts, storage };
}
const put = (id, name) => ({ t: 'put', c: 'customers', v: { id, name } });

// 1. A new record refused by the server stays on the device and survives a reload.
{
  const a = boot({ reject: () => true });
  a.sync.enqueue([put('c1', 'Ali')]);
  await a.sync._debug.push();
  assert.equal(a.sync.status().pending, 0);
  assert.equal(a.sync.status().held, 1, 'refused row must be held');
  assert.equal(a.sync._debug.held()['customers|c1'].data.name, 'Ali');
  assert.match(a.toasts.join(), /kept on this device/);
  assert.match(a.storage.get('qv_held_o1'), /Ali/);
}
// 2. When the server has its own version it is restored, and the refused edit is kept for recovery.
{
  const b = boot({ reject: () => true, serverRow: () => ({ collection: 'customers', id: 'c2', data: { id: 'c2', name: 'Old' }, deleted: false }) });
  // initialSync is what hands the module its store; give it a minimal one
  await b.sync.initialSync({ loadAll: cb => cb([]), write: ops => b.writes.push(...ops) }, () => {});
  b.sync.enqueue([put('c2', 'New')]);
  await b.sync._debug.push();
  assert.equal(b.sync.status().held, 0);
  assert.equal(b.writes.at(-1).v.name, 'Old');
  assert.match(b.storage.get('qv_recovery_o1'), /New/);
}
// 3. A later edit replaces the held copy and is sent; once accepted nothing is held.
{
  let refuse = true;
  const c = boot({ reject: () => refuse });
  c.sync.enqueue([put('c3', 'v1')]);
  await c.sync._debug.push();
  refuse = false;
  c.sync.enqueue([put('c3', 'v2')]);
  assert.equal(c.sync.status().held, 0);
  await c.sync.syncNow().catch(() => {});
  assert.equal(c.sync.status().pending, 0);
}
console.log('sync refused rows test passed');
