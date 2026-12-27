// Regression: events missed while disconnected are fetched after reconnecting, each delivered once.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../../assets/js/qv-core.js', import.meta.url), 'utf8');
let events = [{ id: 1, audience: 'platform' }], channels = [];
const from = () => {
  let min = -1, asc = true, max = 1000;
  const q = {
    select: () => q, eq: () => q, gt: (_c, v) => { min = v; return q; }, order: (_c, o) => { asc = o.ascending; return q; }, limit: n => { max = n; return q; },
    then: done => done({ data: events.filter(e => e.id > min).sort((a, b) => asc ? a.id - b.id : b.id - a.id).slice(0, max), error: null }),
  };
  return q;
};
const client = {
  from, rpc: async () => ({ data: null, error: null }),
  channel: () => { const ch = { on: (_t, _f, cb) => { ch.insert = cb; return ch; }, subscribe: cb => { ch.status = cb; channels.push(ch); return ch; } }; return ch; },
};
const document = { currentScript: null, documentElement: { setAttribute() {}, getAttribute() {} }, addEventListener() {}, hidden: false };
const window = { QV_CONFIG: { SUPABASE_URL: 'https://x.test', SUPABASE_ANON_KEY: 'k' }, supabase: { createClient: () => client }, addEventListener() {} };
vm.runInNewContext(src, { window, document, localStorage: { getItem: () => null, setItem() {} }, location: {} });

const got = [];
window.QVLive.watchPlatform(e => got.push(e.id));
const ch = channels.at(-1), tick = () => new Promise(r => setImmediate(r));
ch.status('SUBSCRIBED'); await tick();
assert.deepEqual(got, [], 'existing history is not replayed on first connect');
events.push({ id: 2, audience: 'platform' }); ch.insert({ new: events[1] }); ch.insert({ new: events[1] });
assert.deepEqual(got, [2], 'duplicates are ignored');
events.push({ id: 3, audience: 'platform' }, { id: 4, audience: 'platform' });   // missed while offline
ch.status('SUBSCRIBED'); await tick();
assert.deepEqual(got, [2, 3, 4], 'missed events are delivered after reconnect');
console.log('realtime catch-up test passed');
