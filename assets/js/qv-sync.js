/* QELVYRO sync layer: local-first records <-> Supabase `records` table.
   - The engine keeps writing to IndexedDB exactly as before; every write is also queued here.
   - Outbox is persisted in localStorage so offline work survives reloads.
   - Conflict rule: last write wins per record (client timestamp), enforced by the database.
   - Remote changes (other devices/users) are pulled on boot, by Realtime, and every 45 s. */
(function () {
  'use strict';
  var Q = window.QV, core = window.QVCore, sb = core.client;
  var org = Q.orgId, OB_KEY = 'qv_outbox_' + org, CUR_KEY = 'qv_cursor_' + org;
  /* Rows the server refused and has no copy of: the only copy is on this device, so it is kept and retried. */
  var HELD_KEY = 'qv_held_' + org, REC_KEY = 'qv_recovery_' + org, held = {};
  var outbox = {}, known = {}, StoreRef = null, ready = false, applyLive = null;
  var state = { state: 'sync', msg: '', last: 0 }, pushing = false, pulling = false, pushTimer = null, backoff = 2000, channel = null;

  function k(c, id) { return c + '|' + id; }
  function loadOutbox() { try { outbox = JSON.parse(localStorage.getItem(OB_KEY) || '{}') || {}; } catch (e) { outbox = {}; } }
  function saveOutbox() { try { localStorage.setItem(OB_KEY, JSON.stringify(outbox)); } catch (e) { setState('error', 'Device storage is full; sync paused'); } }
  function pendingCount() { return Object.keys(outbox).length; }
  function loadHeld() { try { held = JSON.parse(localStorage.getItem(HELD_KEY) || '{}') || {}; } catch (e) { held = {}; } }
  function saveHeld() { try { localStorage.setItem(HELD_KEY, JSON.stringify(held)); } catch (e) { setState('error', 'Device storage is full; sync paused'); } }
  function heldCount() { return Object.keys(held).length; }
  function logRecovery(entry) {
    try { var a = JSON.parse(localStorage.getItem(REC_KEY) || '[]'); a.push(entry); localStorage.setItem(REC_KEY, JSON.stringify(a.slice(-50))); } catch (e) { }
  }
  function retryHeld() {
    var keys = Object.keys(held); if (!keys.length || Q.readOnly) return;
    keys.forEach(function (kk) { var h = held[kk]; if (!outbox[kk]) outbox[kk] = { c: h.c, id: h.id, deleted: h.deleted, data: h.data, ts: h.ts }; delete held[kk]; });
    saveOutbox(); saveHeld();
  }
  function setState(s, m) { state.state = s; state.msg = m || ''; if (s === 'ok') state.last = Date.now(); }
  function status() { return { state: state.state, msg: state.msg, last: state.last, pending: pendingCount(), held: heldCount(), heldReason: heldCount() ? held[Object.keys(held)[0]].reason : '' }; }

  function enqueue(ops) {
    if (Q.readOnly) return;
    var i, o, now = Date.now();
    for (i = 0; i < ops.length; i++) {
      o = ops[i];
      if (o.t === 'put' && o.v && o.v.id) { outbox[k(o.c, o.v.id)] = { c: o.c, id: o.v.id, deleted: false, data: o.v, ts: now }; known[k(o.c, o.v.id)] = 1; }
      else if (o.t === 'del') { outbox[k(o.c, o.id)] = { c: o.c, id: o.id, deleted: true, data: null, ts: now }; delete known[k(o.c, o.id)]; }
      else if (o.t === 'clear') { Object.keys(known).forEach(function (kk) { var p = kk.split('|'); if (p[0] !== 'meta') outbox[kk] = { c: p[0], id: p.slice(1).join('|'), deleted: true, data: null, ts: now }; }); known = {}; }
    }
    Object.keys(held).forEach(function (kk) { if (outbox[kk]) delete held[kk]; });   /* a newer edit replaces the held copy */
    saveOutbox(); saveHeld(); schedulePush(800);
  }
  /* Restore from a backup file: replace everything, but never silently drop what the backup contains. */
  function replaceAll(ops) {
    var keep = {}, now = Date.now(), i, o;
    for (i = 0; i < ops.length; i++) { o = ops[i]; if (o.t === 'put' && o.v && o.v.id) keep[k(o.c, o.v.id)] = 1; }
    Object.keys(known).forEach(function (kk) { if (!keep[kk]) { var p = kk.split('|'); if (p[0] !== 'meta') outbox[kk] = { c: p[0], id: p.slice(1).join('|'), deleted: true, data: null, ts: now }; } });
    known = {};
    enqueue(ops.filter(function (x) { return x.t === 'put'; }));
  }

  function schedulePush(ms) { if (pushTimer) clearTimeout(pushTimer); pushTimer = setTimeout(push, ms); }
  async function push() {
    pushTimer = null;
    if (pushing || !pendingCount()) return;
    if (!navigator.onLine) { setState('offline'); return; }
    pushing = true;
    try {
      var keys = [], bytes = 0, all = Object.keys(outbox), ki;
      for (ki = 0; ki < all.length && keys.length < 200; ki++) { var sz = JSON.stringify(outbox[all[ki]]).length; if (keys.length && bytes + sz > 900000) break; keys.push(all[ki]); bytes += sz; }
      var rows = keys.map(function (kk) { var r = outbox[kk]; return { c: r.c, id: r.id, deleted: r.deleted, data: r.data, ts: r.ts }; });
      var res = await sb.rpc('push_records', { p_org: org, p_rows: rows });
      if (res.error) throw res.error;
      var rej = (res.data && res.data.rejected) || [], refused = [];
      var rejMap = {}; rej.forEach(function (x) { rejMap[k(x.c, x.id)] = x; });
      keys.forEach(function (kk, i) {
        if (!outbox[kk] || outbox[kk].ts !== rows[i].ts) return;   /* edited again while sending: push the newer one */
        if (rejMap[kk]) refused.push({ c: rows[i].c, id: rows[i].id, deleted: rows[i].deleted, data: rows[i].data, ts: rows[i].ts, reason: rejMap[kk].reason || 'not allowed' });
        delete outbox[kk];
      });
      /* hold refused rows before doing anything else, so a reload in between cannot lose them */
      refused.forEach(function (x) { held[k(x.c, x.id)] = x; });
      saveHeld(); saveOutbox(); backoff = 2000;
      if (refused.length) await settleRefused(refused);
      setState('ok');
      if (pendingCount()) schedulePush(100);
    } catch (e) {
      var offline = !navigator.onLine || /fetch|network|Failed/i.test(String(e && e.message));
      setState(offline ? 'offline' : 'error', core.msg(e));
      backoff = Math.min(backoff * 2, 60000); schedulePush(backoff);
    } finally { pushing = false; }
  }

  function rowsToChanges(rows) {
    return rows.map(function (r) { return { c: r.collection, id: r.id, v: r.deleted ? null : r.data, deleted: !!r.deleted }; });
  }
  function applyToStore(changes) {
    var ops = [];
    changes.forEach(function (ch) {
      if (outbox[k(ch.c, ch.id)] || held[k(ch.c, ch.id)]) return;   /* local unsent change wins until pushed */
      if (ch.deleted) { ops.push({ t: 'del', c: ch.c, id: ch.id }); delete known[k(ch.c, ch.id)]; }
      else if (ch.v) {
        if (ch.c === 'meta' && ch.v.id !== 'settings') return;
        ops.push({ t: 'put', c: ch.c, v: ch.v }); known[k(ch.c, ch.id)] = 1;
      }
    });
    if (ops.length) StoreRef.write(ops, function () { });
    return changes.filter(function (ch) { return !outbox[k(ch.c, ch.id)] && !held[k(ch.c, ch.id)]; });
  }
  async function pull(full) {
    if (pulling || !navigator.onLine) return false;
    pulling = true;
    try {
      var cursor = full ? null : (localStorage.getItem(CUR_KEY) || null), maxTs = cursor, all = [], from = 0, page = 1000;
      for (;;) {
        var q = sb.from('records').select('collection,id,data,deleted,updated_at').eq('org_id', org).order('updated_at', { ascending: true }).order('id', { ascending: true }).range(from, from + page - 1);
        if (cursor) q = q.gte('updated_at', new Date(new Date(cursor).getTime() - 5000).toISOString());   /* small overlap: idempotent */
        var r = await q; if (r.error) throw r.error;
        all = all.concat(r.data || []);
        if (!r.data || !r.data.length) break; from += r.data.length;   /* the server may cap a page below 1000; keep going until an empty page */
      }
      all.forEach(function (x) { if (!maxTs || x.updated_at > maxTs) maxTs = x.updated_at; });
      var applied = applyToStore(rowsToChanges(all));
      if (maxTs) try { localStorage.setItem(CUR_KEY, maxTs); } catch (e) { }
      if (ready && applyLive && applied.length) applyLive(applied);
      setState('ok'); return true;
    } catch (e) { setState(!navigator.onLine ? 'offline' : 'error', core.msg(e)); return false; }
    finally { pulling = false; }
  }
  /* If the server has its own version, show that (and remember the refused edit). If it has none, keep ours. */
  async function settleRefused(list) {
    var restored = 0, kept = 0;
    for (var i = 0; i < list.length; i++) {
      var x = list[i], kk = k(x.c, x.id);
      var r = await sb.from('records').select('collection,id,data,deleted').eq('org_id', org).eq('collection', x.c).eq('id', x.id).maybeSingle();
      if (!held[kk] || held[kk].ts !== x.ts) continue;
      if (r.data) {
        logRecovery(x); delete held[kk]; restored++;
        var ch = rowsToChanges([r.data]); applyToStore(ch); if (applyLive) applyLive(ch);
      } else if (!r.error && x.deleted) { delete held[kk]; }
      else kept++;
    }
    saveHeld();
    if (kept) core.toast(kept + ' change(s) could not be saved to the cloud (' + list[0].reason + '). They are kept on this device only.', true);
    else if (restored) core.toast(restored + ' change(s) were not accepted (' + list[0].reason + '). The latest saved version was restored.', true);
  }


  /* ---- unique bill numbers: each device reserves blocks of 10 from the server ---- */
  var BL_KEY = 'qv_blocks_' + org, blocks = {}, reserving = {}, COLL = { inv: 'invoices', quo: 'quotations', 'case': 'cases' };
  try { blocks = JSON.parse(localStorage.getItem(BL_KEY) || '{}') || {}; } catch (e) { blocks = {}; }
  function saveBlocks() { try { localStorage.setItem(BL_KEY, JSON.stringify(blocks)); } catch (e) { } }
  function remaining(kind) { return (blocks[kind] || []).reduce(function (a, b) { return a + Math.max(0, b.end - b.next); }, 0); }
  async function reserve(kind, floor) {
    if (reserving[kind] || !navigator.onLine || Q.readOnly || !Q.canWrite(COLL[kind])) return;
    reserving[kind] = true;
    try {
      var r = await sb.rpc('reserve_numbers', { p_org: org, p_kind: kind, p_count: 10, p_floor: Math.max(1, floor | 0) });
      if (r.error) throw r.error;
      var st = Number(r.data); (blocks[kind] = blocks[kind] || []).push({ next: st, end: st + 10 }); saveBlocks();
    } catch (e) { /* offline or not allowed: the app falls back to its own counter */ }
    finally { reserving[kind] = false; }
  }
  function takeNumber(kind, floor) {
    var arr = blocks[kind] || [], i, n = null;
    for (i = 0; i < arr.length; i++) { if (arr[i].next < arr[i].end) { n = arr[i].next++; break; } }
    blocks[kind] = arr.filter(function (b) { return b.next < b.end; }); saveBlocks();
    if (remaining(kind) < 4) reserve(kind, floor);
    return n;
  }
  function prefetchNumbers() {
    var D = window.__qvDbSnapshot && window.__qvDbSnapshot(); if (!D) return;
    var st = D.settings || {};
    if (remaining('inv') < 4) reserve('inv', parseInt(st.invNext, 10) || 1);
    if (remaining('quo') < 4) reserve('quo', parseInt(st.quoNext, 10) || 1);
    if ((D.cases && D.cases.length) || st.bizType === 'law') { if (remaining('case') < 4) reserve('case', parseInt(st.caseNext, 10) || 1); }
  }

  /* Called by the engine before it reads local data. */
  async function initialSync(Store, start) {
    StoreRef = Store; loadOutbox(); loadHeld(); retryHeld();
    Store.loadAll(async function (recs) {
      (recs || []).forEach(function (r) { if (r && r.v && r.v.id) known[k(r.c, r.v.id)] = 1; });
      var firstDevice = !localStorage.getItem(CUR_KEY);
      var pullOk = false;
      try { if (navigator.onLine) pullOk = await pull(firstDevice); else setState('offline'); } catch (e) { }
      /* first time on this device with local data but nothing in the cloud: upload it */
      if (pullOk && firstDevice && localStorage.getItem(CUR_KEY) === null && (recs || []).length && !Q.readOnly) {
        var ops = (recs || []).filter(function (r) { return r && r.v && r.v.id; }).map(function (r) { return { t: 'put', c: r.c, v: r.v }; });
        enqueue(ops);
      }
      ready = true; applyLive = window.__qvApply;
      start();
      schedulePush(300);
      setTimeout(prefetchNumbers, 1500);
      try {
        channel = sb.channel('rec-' + org).on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: 'org_id=eq.' + org }, function () { setTimeout(function () { pull(false); }, 300); }).subscribe();
      } catch (e) { }
      setInterval(function () { pull(false); if (pendingCount()) schedulePush(100); }, 45000);
      window.addEventListener('online', function () { setState('sync'); retryHeld(); pull(false); schedulePush(100); });
      window.addEventListener('offline', function () { setState('offline'); });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) { pull(false); } });
    });
  }
  function syncNow() { retryHeld(); return push().then(function () { return pull(false); }); }

  window.QVSync = { takeNumber: takeNumber, enqueue: enqueue, replaceAll: replaceAll, initialSync: initialSync, syncNow: syncNow, status: status,
    _debug: { outbox: function () { return outbox; }, held: function () { return held; }, pull: pull, push: push } };
})();
