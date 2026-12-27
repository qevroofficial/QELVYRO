(function () {
'use strict';
/*CFG-BEGIN*/
var CFG = {"name":"QELVYRO","desc":"QELVYRO: business management workspace","db":"QelvyroDB_"+((window.QV&&window.QV.orgId)||"local"),"ls":"qv_"+((window.QV&&window.QV.orgId)||"local")+":","rev":"qv_rev_"+((window.QV&&window.QV.orgId)||"local"),"file":"QELVYRO","wl":true,"tag":"","about":"","link":"","preset":null,"support":null};
/*CFG-END*/
var APP = { name: CFG.name, version: '2.3', schema: 3 }, FAMILY = 'bizbook-1';
var RS = { nav: [['cloud', 'Workspace', 'shield'], ['files', 'Files', 'file']] }; /* optional extra tools; stays empty when they are not part of this file */
var MAXMONEY = 100000000000, MAXQTY = 1000000000, MAXTOTAL = 900000000000000;

/* ---------- small helpers ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) {
  s = (s === null || s === undefined) ? '' : String(s);
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function extend(a) {
  for (var i = 1; i < arguments.length; i++) {
    var b = arguments[i];
    if (b) { for (var k in b) { if (Object.prototype.hasOwnProperty.call(b, k)) a[k] = b[k]; } }
  }
  return a;
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function pad(n, len) { var s = String(n); while (s.length < len) s = '0' + s; return s; }
function matches(el, sel) { var f = el.matches || el.webkitMatchesSelector || el.msMatchesSelector; return f ? f.call(el, sel) : false; }
function closest(el, sel) { while (el && el.nodeType === 1) { if (matches(el, sel)) return el; el = el.parentNode; } return null; }
var _uidc = 0;
function uid() { _uidc++; return Date.now().toString(36) + pad(_uidc.toString(36), 3) + pad(Math.floor(Math.random() * 1679616).toString(36), 4); }
function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
function lc(s) { return String(s || '').toLowerCase(); }
function sum(arr, fn) { var t = 0; for (var i = 0; i < arr.length; i++) t += fn(arr[i]); return t; }
function sortBy(arr, fn, desc) {
  return arr.sort(function (a, b) { var x = fn(a), y = fn(b); return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1); });
}

/* ---------- money and numbers (integers only) ---------- */
var CURRENCIES = {
  PKR: { sym: 'Rs', dec: 2, name: 'Pakistani Rupee', cc: '92' },
  INR: { sym: '₹', dec: 2, name: 'Indian Rupee', cc: '91' },
  BDT: { sym: 'Tk', dec: 2, name: 'Bangladeshi Taka', cc: '880' },
  AED: { sym: 'AED', dec: 2, name: 'UAE Dirham', cc: '971' },
  SAR: { sym: 'SAR', dec: 2, name: 'Saudi Riyal', cc: '966' },
  QAR: { sym: 'QAR', dec: 2, name: 'Qatari Riyal', cc: '974' },
  KWD: { sym: 'KWD', dec: 3, name: 'Kuwaiti Dinar', cc: '965' },
  OMR: { sym: 'OMR', dec: 3, name: 'Omani Rial', cc: '968' },
  BHD: { sym: 'BHD', dec: 3, name: 'Bahraini Dinar', cc: '973' },
  USD: { sym: '$', dec: 2, name: 'US Dollar', cc: '1' },
  GBP: { sym: '£', dec: 2, name: 'British Pound', cc: '44' },
  EUR: { sym: '€', dec: 2, name: 'Euro', cc: '49' }
};
var CUR_ORDER = ['PKR', 'INR', 'BDT', 'AED', 'SAR', 'QAR', 'KWD', 'OMR', 'BHD', 'USD', 'GBP', 'EUR'];

/* Parse a typed decimal into an integer scaled by 10^dec. No floats. Returns NaN if invalid or negative. */
function parseDec(str, dec) {
  str = String(str === null || str === undefined ? '' : str).replace(/[,\s]/g, '');
  if (str === '' || str === '.' || !/^\d*\.?\d*$/.test(str)) return NaN;
  var p = str.split('.'), ip = p[0] || '0', fp = p[1] || '', up = false;
  if (ip.length > 13) return NaN;
  if (fp.length > dec) { up = fp.charAt(dec) >= '5'; fp = fp.substr(0, dec); }
  while (fp.length < dec) fp += '0';
  return parseInt(ip, 10) * Math.pow(10, dec) + (dec ? parseInt(fp, 10) : 0) + (up ? 1 : 0);
}
/* Exact a*b/div with half-up rounding, for non-negative integers. */
function mulDiv(a, b, div) {
  var q = Math.floor(b / div), r = b % div;
  return a * q + Math.round(a * r / div);
}
function groupInt(s, style) {
  if (style === 'sa') {
    if (s.length <= 3) return s;
    return s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
  }
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
/* Format a scaled integer. trim: 'zero' drops decimals only when all zero, 'tail' drops trailing zeros. */
function fmtScaled(n, dec, o) {
  o = o || {};
  n = Math.round(n);
  var neg = n < 0, s = String(Math.abs(n));
  while (s.length <= dec) s = '0' + s;
  var ip = dec ? s.slice(0, -dec) : s, fp = dec ? s.slice(-dec) : '';
  var out = o.group ? groupInt(ip, o.style) : ip;
  if (dec) {
    if (o.trim === 'zero' && /^0+$/.test(fp)) fp = '';
    if (o.trim === 'tail') fp = fp.replace(/0+$/, '');
    if (fp) out += '.' + fp;
  }
  return (neg && n !== 0 ? '-' : '') + out;
}
function curInfo() { return CURRENCIES[S().currency] || CURRENCIES.PKR; }
function curDec() { return curInfo().dec; }
function money(n) {
  var cu = curInfo();
  var s = fmtScaled(n || 0, cu.dec, { group: true, style: S().numFmt, trim: 'zero' });
  var neg = s.charAt(0) === '-';
  if (neg) s = s.substr(1);
  return (neg ? '-' : '') + cu.sym + (/[A-Za-z]$/.test(cu.sym) ? ' ' : '') + s;
}
function moneyPlain(n) { return fmtScaled(n || 0, curDec(), { trim: 'zero' }); }
function moneyIn(n) { return n ? moneyPlain(n) : ''; }
function fmtQty(q) { return fmtScaled(q || 0, 3, { group: true, style: S().numFmt, trim: 'tail' }); }
function qtyPlain(q) { return fmtScaled(q || 0, 3, { trim: 'tail' }); }
function fmtPct(bp) { return fmtScaled(bp || 0, 2, { trim: 'tail' }); }

/* ---------- dates (device local time zone) ---------- */
var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var MONTHS_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2); }
function today() { return dstr(new Date()); }
function pdate(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0); }
function validDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && dstr(pdate(s)) === s; }
function addDays(s, n) { var d = pdate(s); d.setDate(d.getDate() + n); return dstr(d); }
function fdate(s) { if (!s || !validDate(s)) return ''; var d = pdate(s); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
function monthStart(s) { return s.substr(0, 8) + '01'; }
function monthEnd(s) { var d = pdate(s); return dstr(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); }
function weekStart(s) { var d = pdate(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dstr(d); }
function daysBetween(a, b) { return Math.round((pdate(b).getTime() - pdate(a).getTime()) / 86400000); }
function agoText(ts) {
  if (!ts) return 'never';
  var d = daysBetween(dstr(new Date(ts)), today());
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago';
}

/* ---------- images: find the real type from the first bytes (phones often give an empty file type) ---------- */
function sniffImage(b) {
  function str(i, n) { var o = ''; for (var k = i; k < i + n && k < b.length; k++) o += String.fromCharCode(b[k]); return o; }
  if (!b || b.length < 12) return { mime: '', heic: false };
  if (b[0] === 0x89 && str(1, 3) === 'PNG') return { mime: 'image/png', heic: false };
  if (b[0] === 0xFF && b[1] === 0xD8) return { mime: 'image/jpeg', heic: false };
  if (str(0, 3) === 'GIF') return { mime: 'image/gif', heic: false };
  if (str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') return { mime: 'image/webp', heic: false };
  if (str(0, 2) === 'BM') return { mime: 'image/bmp', heic: false };
  if (str(4, 4) === 'ftyp') {
    var br = str(8, 4);
    if (br === 'avif' || br === 'avis') return { mime: 'image/avif', heic: false };
    if (/^(heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1|heif)$/.test(br)) return { mime: 'image/heic', heic: true };
  }
  var head = str(0, Math.min(b.length, 1024));
  if (/^[^<]{0,8}</.test(head) && /<svg[\s>]/i.test(head)) return { mime: 'image/svg+xml', heic: false };
  return { mime: '', heic: false };
}

/* ---------- phone numbers ---------- */
var NLEN = { '92': 10, '91': 10, '880': 10, '971': 9, '966': 9, '974': 8, '965': 8, '968': 8, '973': 8, '1': 10, '44': 10, '33': 9, '34': 9, '31': 9, '353': 9, '61': 9, '65': 8, '90': 10, '20': 10, '234': 10, '27': 9, '254': 9, '94': 9, '977': 10, '93': 9, '63': 10 };
function normPhone(raw, cc) {
  var s = String(raw || '').replace(/^\s+|\s+$/g, '');
  var plus = s.charAt(0) === '+';
  var d = s.replace(/\D/g, '');
  cc = String(cc || '').replace(/\D/g, '');
  if (!d) return '';
  if (plus) { /* already international */ }
  else if (d.indexOf('00') === 0) d = d.substr(2);
  else if (d.charAt(0) === '0') d = cc + d.substr(1);
  else if (cc && d.indexOf(cc) === 0 && NLEN[cc] && d.length === cc.length + NLEN[cc]) { /* already has the country code */ }
  else if (d.length <= 10) d = cc + d;
  if (d.length < 8 || d.length > 15) return '';
  return d;
}

/* ---------- storage: IndexedDB, falling back to localStorage, then memory ---------- */
var Store = (function () {
  var mode = 'memory', idb = null, DBN = CFG.db, OS = 'records', LSP = CFG.ls;
  var pending = [], timer = null, errCb = function () { };
  function key(c, id) { return c + '|' + id; }
  function init(cb) {
    var done = false, t = null;
    function finish(m) { if (done) return; done = true; if (t) clearTimeout(t); mode = m; cb(m); }
    function tryLS() {
      try { var k = LSP + '__t'; window.localStorage.setItem(k, '1'); window.localStorage.removeItem(k); finish('local'); }
      catch (e) { finish('memory'); }
    }
    try {
      var f = window.indexedDB;
      if (!f) { tryLS(); return; }
      var req = f.open(DBN, 1);
      t = setTimeout(tryLS, 6000);
      req.onupgradeneeded = function () {
        try { var d = req.result; if (!d.objectStoreNames.contains(OS)) d.createObjectStore(OS, { keyPath: 'k' }); } catch (e) { }
      };
      req.onsuccess = function () {
        if (done) { try { req.result.close(); } catch (e) { } return; }
        idb = req.result;
        idb.onversionchange = function () { try { idb.close(); } catch (e) { } };
        finish('idb');
      };
      req.onerror = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); tryLS(); };
    } catch (e) { tryLS(); }
  }
  function loadAll(cb) {
    var out = [];
    if (mode === 'idb') {
      try {
        var tx = idb.transaction(OS, 'readonly'), st = tx.objectStore(OS), fin = false, rq;
        var end = function (bad) { if (fin) return; fin = true; cb(out, bad); };
        if (st.getAll) { rq = st.getAll(); rq.onsuccess = function () { out = rq.result || []; }; }
        else { rq = st.openCursor(); rq.onsuccess = function () { var cur = rq.result; if (cur) { out.push(cur.value); cur['continue'](); } }; }
        tx.oncomplete = function () { end(false); };
        tx.onerror = function () { end(true); };
        tx.onabort = function () { end(true); };
      } catch (e) { cb(out, true); }
    } else if (mode === 'local') {
      try {
        for (var i = 0; i < window.localStorage.length; i++) {
          var k = window.localStorage.key(i);
          if (k && k.indexOf(LSP) === 0) {
            try { var rest = k.substr(LSP.length); out.push({ k: rest, c: rest.split('|')[0], v: JSON.parse(window.localStorage.getItem(k)) }); } catch (e) { }
          }
        }
      } catch (e) { }
      cb(out, false);
    } else cb(out, false);
  }
  function write(ops, cb) {
    if (!ops.length) { if (cb) cb(true); return; }
    var i, o;
    if (mode === 'idb') {
      try {
        var tx = idb.transaction(OS, 'readwrite'), st = tx.objectStore(OS), failed = false;
        var fail = function (ev) {
          if (failed) return; failed = true;
          errCb(tx.error || (ev && ev.target && ev.target.error) || null);
          if (cb) cb(false);
        };
        tx.oncomplete = function () { if (cb) cb(true); };
        tx.onerror = fail; tx.onabort = fail;
        for (i = 0; i < ops.length; i++) {
          o = ops[i];
          if (o.t === 'put') st.put({ k: key(o.c, o.v.id), c: o.c, v: o.v });
          else if (o.t === 'del') st['delete'](key(o.c, o.id));
          else if (o.t === 'clear') st.clear();
        }
      } catch (e) { errCb(e); if (cb) cb(false); }
    } else if (mode === 'local') {
      try {
        for (i = 0; i < ops.length; i++) {
          o = ops[i];
          if (o.t === 'put') window.localStorage.setItem(LSP + key(o.c, o.v.id), JSON.stringify(o.v));
          else if (o.t === 'del') window.localStorage.removeItem(LSP + key(o.c, o.id));
          else if (o.t === 'clear') {
            var ks = [], j;
            for (j = 0; j < window.localStorage.length; j++) { var k = window.localStorage.key(j); if (k && k.indexOf(LSP) === 0) ks.push(k); }
            for (j = 0; j < ks.length; j++) window.localStorage.removeItem(ks[j]);
          }
        }
        if (cb) cb(true);
      } catch (e) { errCb(e); if (cb) cb(false); }
    } else if (cb) cb(true);
  }
  function ping() { try { window.localStorage.setItem(CFG.rev, String(Date.now()) + Math.random()); } catch (e) { } }
  function flush(cb) {
    if (timer) { clearTimeout(timer); timer = null; }
    var ops = pending; pending = [];
    if (ops.length) ping();
    if (ops.length && window.QVSync) { try { window.QVSync.enqueue(ops); } catch (e) { } }
    write(ops, cb);
  }
  function queue(op) { pending.push(op); if (!timer) timer = setTimeout(function () { flush(); }, 0); }
  return {
    init: init, loadAll: loadAll, write: write, queue: queue, flush: flush, ping: ping,
    mode: function () { return mode; },
    onError: function (f) { errCb = f; }
  };
})();
function isQuotaErr(e) {
  return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
}
/* ---------- data model ---------- */
var COLLS = ['customers', 'items', 'invoices', 'quotations', 'payments', 'expenses', 'stockMoves', 'appointments', 'projects', 'cases'];
var COLL_SINCE = { appointments: 2, projects: 2, cases: 3 }; /* schema version in which a collection was added */
var DB = null, PERSIST = true;
var PRESETS = ['#18181B', '#000000', '#1D4ED8', '#0E7490', '#18181B', '#BE185D', '#C2410C', '#334155'];
var METHOD_KEYS = ['cash', 'bank', 'card', 'wallet'];

function baseSettings() {
  return {
    id: 'settings', schemaVersion: APP.schema, setupDone: false, bizType: 'shop', bizName: '', owner: '', cc: '92', phone: '',
    email: '', address: '', logo: '', currency: 'PKR', numFmt: 'intl', brand: PRESETS[0], theme: 'system',
    taxPct: 0, invPrefix: 'INV-', invNext: 1, quoPrefix: 'QUO-', quoNext: 1, casePrefix: 'CASE-', caseNext: 1,
    footer: 'Thank you for your business!',
    methods: { cash: 'Cash', bank: 'Bank Transfer', card: 'Card', wallet: 'Mobile Wallet' },
    expCats: ['Rent', 'Salary', 'Utilities', 'Purchase', 'Transport', 'Marketing', 'Other'],
    lastBackupAt: 0, printLayout: 'a4', custom: null, createdAt: Date.now()
  };
}
function defaultSettings() { return applyPreset(baseSettings(), CFG.preset); }
/* A client copy starts with its business details already filled in. Unknown or invalid values are ignored. */
function applyPreset(d, p) {
  if (!p || typeof p !== 'object') return d;
  var keys = ['bizName', 'cc', 'phone', 'address', 'logo'], i;
  for (i = 0; i < keys.length; i++) { if (typeof p[keys[i]] === 'string' && p[keys[i]]) d[keys[i]] = p[keys[i]]; }
  if (p.bizType && TYPE_ORDER.indexOf(p.bizType) >= 0) d.bizType = p.bizType;
  if (p.currency && CURRENCIES[p.currency]) d.currency = p.currency;
  if (p.numFmt === 'sa' || p.numFmt === 'intl') d.numFmt = p.numFmt;
  if (/^#[0-9a-fA-F]{6}$/.test(p.brand || '')) d.brand = p.brand;
  if (d.bizType === 'custom' && p.custom) d.custom = cleanCustom(p.custom);
  return d;
}
function newDB() {
  var d = { settings: defaultSettings(), idx: {}, _c: null };
  for (var i = 0; i < COLLS.length; i++) { d[COLLS[i]] = []; d.idx[COLLS[i]] = {}; }
  return d;
}
function S() { return DB.settings; }
function getRec(c, id) { return id ? (DB.idx[c][id] || null) : null; }
function saveRec(c, rec) {
  if (PERSIST && window.QV && !QV.canWrite(c)) { QV.denied(c); return rec; }
  if (!rec.id) rec.id = uid();
  var old = DB.idx[c][rec.id];
  if (!old) DB[c].push(rec);
  else if (old !== rec) { var i = DB[c].indexOf(old); if (i >= 0) DB[c][i] = rec; else DB[c].push(rec); }
  DB.idx[c][rec.id] = rec;
  DB._c = null;
  if (PERSIST) Store.queue({ t: 'put', c: c, v: rec });
  return rec;
}
function delRec(c, id) {
  if (PERSIST && window.QV && !QV.canWrite(c)) { QV.denied(c); return; }
  var r = DB.idx[c][id];
  if (!r) return;
  var i = DB[c].indexOf(r);
  if (i >= 0) DB[c].splice(i, 1);
  delete DB.idx[c][id];
  DB._c = null;
  if (PERSIST) Store.queue({ t: 'del', c: c, id: id });
}
function saveSettings() { if (PERSIST && window.QV && !QV.canWrite('meta')) { QV.denied('meta'); return; } DB._c = null; if (PERSIST) Store.queue({ t: 'put', c: 'meta', v: DB.settings }); }

/* ---------- schema migrations ----------
   To change the data format later: raise APP.schema and add MIGRATIONS[oldVersion] = function (data) { ... }.
   Each step upgrades data from oldVersion to oldVersion + 1, so old backups and old devices upgrade without loss. */
var MIGRATIONS = {
  /* 1 -> 2: appointments and projects were added. Old data simply gets two empty lists; nothing else is touched. */
  1: function (data) {
    if (!(data.appointments instanceof Array)) data.appointments = [];
    if (!(data.projects instanceof Array)) data.projects = [];
  },
  /* 2 -> 3: cases were added (Dental Lab and Advocate Diary). Old data gets one empty list; nothing else is touched. */
  2: function (data) {
    if (!(data.cases instanceof Array)) data.cases = [];
  }
};
function migrateData(data) {
  var st = data.settings || (data.settings = defaultSettings());
  var v = parseInt(st.schemaVersion, 10) || 1;
  while (v < APP.schema) {
    if (MIGRATIONS[v]) MIGRATIONS[v](data);
    v++;
    st.schemaVersion = v;
  }
  var def = defaultSettings(), k;
  for (k in def) { if (def.hasOwnProperty(k) && (st[k] === undefined || st[k] === null)) st[k] = def[k]; }
  for (k in def.methods) { if (!st.methods[k]) st.methods[k] = def.methods[k]; }
  if (!CURRENCIES[st.currency]) st.currency = 'PKR';
  st.id = 'settings';
  for (var i = 0; i < COLLS.length; i++) { if (!(data[COLLS[i]] instanceof Array)) data[COLLS[i]] = []; }
  return data;
}
function loadData(data) {
  var d = newDB();
  migrateData(data);
  d.settings = data.settings;
  for (var i = 0; i < COLLS.length; i++) {
    var c = COLLS[i], arr = data[c];
    for (var j = 0; j < arr.length; j++) {
      var r = arr[j];
      if (r && r.id && !d.idx[c][r.id]) { d[c].push(r); d.idx[c][r.id] = r; }
    }
  }
  DB = d;
}

/* ---------- business types: one core, adapted wording ---------- */
var TYPES = {
  shop: { name: 'Shop', desc: 'Retail, grocery, mobile, clothing', cust: ['Customer', 'Customers'], item: ['Product', 'Products'], bill: ['Bill', 'Bills'], stock: true, f: {} },
  freelancer: { name: 'Freelancer', desc: 'Services, projects, clients', cust: ['Client', 'Clients'], item: ['Service', 'Services'], bill: ['Invoice', 'Invoices'], stock: false, f: { project: 1, due: 14, credit: 1 } },
  restaurant: { name: 'Restaurant', desc: 'Cafe, fast food, dhaba', cust: ['Customer', 'Customers'], item: ['Menu item', 'Menu items'], bill: ['Bill', 'Bills'], stock: false, f: { grid: 1, order: 1 } },
  clinic: { name: 'Clinic', desc: 'Doctor, dentist, lab', cust: ['Patient', 'Patients'], item: ['Service', 'Services'], bill: ['Bill', 'Bills'], stock: false, f: { visit: 1 } },
  tutor: { name: 'Tutor or Academy', desc: 'Tuition, school, classes', cust: ['Student', 'Students'], item: ['Fee item', 'Fee items'], bill: ['Fee bill', 'Fee bills'], stock: false, f: { fees: 1, credit: 1 } },
  home: { name: 'Home Business', desc: 'Baking, tailoring, crafts', cust: ['Customer', 'Customers'], item: ['Product', 'Products'], bill: ['Order', 'Orders'], stock: false, f: { delivery: 1 } },
  services: { name: 'Home Services', desc: 'Plumber, electrician, AC repair, movers', cust: ['Customer', 'Customers'], item: ['Item', 'Items'], bill: ['Job', 'Jobs'], stock: false, f: { jobs: 1 } },
  ecom: { name: 'E-commerce / Online Store', desc: 'Online orders, COD, couriers', cust: ['Customer', 'Customers'], item: ['Product', 'Products'], bill: ['Order', 'Orders'], stock: true, f: { ship: 1 } },
  wholesale: { name: 'Wholesale / Distributor', desc: 'Parties, credit limits, bulk supply', cust: ['Party', 'Parties'], item: ['Product', 'Products'], bill: ['Invoice', 'Invoices'], stock: true, f: { wprice: 1, limit: 1, credit: 1 } },
  agency: { name: 'Agency', desc: 'Marketing, web, design retainers', cust: ['Client', 'Clients'], item: ['Service', 'Services'], bill: ['Invoice', 'Invoices'], stock: false, f: { fees: 1, projects: 1, project: 1, due: 14, credit: 1 }, fee: { word: 'Monthly retainer', gen: 'Generate monthly invoices', due: 'Retainers to receive', active: 'Active client', one: 'invoice' } },
  salon: { name: 'Beauty Parlour / Salon', desc: 'Appointments, services, bridal bookings', cust: ['Client', 'Clients'], item: ['Service', 'Services'], bill: ['Bill', 'Bills'], stock: false, f: { appts: 1, event: 1 } },
  lab: { name: 'Dental Lab', desc: 'Cases, due dates, doctor billing', cust: ['Doctor', 'Doctors'], item: ['Service', 'Services'], bill: ['Invoice', 'Invoices'], stock: false, f: { cases: 'lab', credit: 1 } },
  law: { name: 'Advocate Diary', desc: 'Cases, hearings, fees', cust: ['Client', 'Clients'], item: ['Service', 'Services'], bill: ['Invoice', 'Invoices'], stock: false, f: { cases: 'law', credit: 1 } },
  other: { name: 'Other', desc: 'The full general version', cust: ['Customer', 'Customers'], item: ['Item', 'Items'], bill: ['Bill', 'Bills'], stock: true, f: { project: 1 } },
  custom: { name: 'Custom', desc: 'Your own words and features', cust: ['Customer', 'Customers'], item: ['Item', 'Items'], bill: ['Bill', 'Bills'], stock: true, f: {} }
};
var TYPE_ORDER = ['shop', 'freelancer', 'restaurant', 'clinic', 'tutor', 'home', 'services', 'ecom', 'wholesale', 'agency', 'salon', 'lab', 'law', 'other', 'custom'];
var FEE_DEF = { word: 'Monthly fee', gen: 'Generate monthly fees', due: 'Fee due', active: 'Active', one: 'fee bill' };
TYPES.tutor.fee = { word: 'Monthly fee', gen: 'Generate monthly fees', due: 'Fee due', active: 'Active student', one: 'fee bill' };
/* ---------- custom business type: the user's own words and features ---------- */
var SINGULAR = { Customers: 'Customer', Clients: 'Client', Patients: 'Patient', Students: 'Student', Parties: 'Party', Products: 'Product', Services: 'Service', 'Menu items': 'Menu item', Items: 'Item' };
var CUST_WORDS = ['Customers', 'Clients', 'Patients', 'Students', 'Parties'], ITEM_WORDS = ['Products', 'Services', 'Menu items'];
function tidy(s, max) { return String(s === null || s === undefined ? '' : s).replace(/[<>]/g, '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '').substr(0, max || 40); }
function singularOf(p) {
  p = tidy(p, 24);
  if (SINGULAR[p]) return SINGULAR[p];
  if (/ies$/i.test(p) && p.length > 4) return p.replace(/ies$/i, 'y');
  if (/s$/i.test(p) && !/ss$/i.test(p) && p.length > 3) return p.substr(0, p.length - 1);
  return p;
}
function cleanCustom(c) {
  c = c || {};
  var cu = tidy(c.cust instanceof Array ? c.cust[1] : c.cust, 24) || 'Customers', it = tidy(c.item instanceof Array ? c.item[1] : c.item, 24) || 'Items', f = c.f || {};
  return { name: tidy(c.name, 30) || 'Custom', cust: [singularOf(cu), cu], item: [singularOf(it), it], f: { stock: !!f.stock, appts: !!f.appts, delivery: !!f.delivery, fees: !!f.fees } };
}
var _ctSrc = null, _ctOut = null;
function customType(c) {
  if (c && c === _ctSrc) return _ctOut;
  var k = cleanCustom(c), f = {};
  if (k.f.appts) f.appts = 1;
  if (k.f.delivery) f.delivery = 1;
  if (k.f.fees) { f.fees = 1; f.credit = 1; }
  _ctSrc = c || null;
  _ctOut = { name: k.name, desc: TYPES.custom.desc, cust: k.cust, item: k.item, bill: ['Bill', 'Bills'], stock: k.f.stock, f: f, custom: true };
  return _ctOut;
}
function T() { var s = S(); return s.bizType === 'custom' ? customType(s.custom) : (TYPES[s.bizType] || TYPES.other); }
function feeWords() { return T().fee || FEE_DEF; }
/* ---------- order, job and delivery status flows ---------- */
var FLOWS = {
  delivery: { list: ['Pending', 'Ready', 'Delivered'], done: 'Delivered', ends: [], label: 'Order status', word: 'Order' },
  ship: { list: ['New', 'Confirmed', 'Packed', 'Shipped', 'Delivered'], done: 'Delivered', ends: ['Returned', 'Cancelled'], label: 'Order status', word: 'Order' },
  jobs: { list: ['Scheduled', 'In progress', 'Completed'], done: 'Completed', ends: ['Cancelled'], label: 'Job status', word: 'Job' }
};
function flowOf() { var f = T().f; return f.ship ? FLOWS.ship : f.jobs ? FLOWS.jobs : f.delivery ? FLOWS.delivery : null; }
function flowStatus(inv) { var fl = flowOf(); return fl ? (inv.orderStatus || fl.list[0]) : ''; }
function fmtTime(t) {
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || ''));
  if (!m) return '';
  var h = +m[1], mi = m[2];
  if (h > 23 || +mi > 59) return '';
  return ((h % 12) || 12) + ':' + mi + ' ' + (h < 12 ? 'AM' : 'PM');
}
var ORDER_TYPES = ['Dine-in', 'Takeaway', 'Delivery'];
var ORDER_STATUS = FLOWS.delivery.list;
function methodName(k) { return S().methods[k] || k || 'Cash'; }

/* ---------- totals ---------- */
function lineAmounts(l) {
  var gross = mulDiv(l.price || 0, l.qty || 0, 1000);
  var disc = Math.min(l.disc || 0, gross);
  return { gross: gross, disc: disc, total: gross - disc, cost: mulDiv(l.cost || 0, l.qty || 0, 1000) };
}
function calcTotals(doc) {
  var sub = 0, ld = 0, cogs = 0, gross = 0, lines = doc.lines || [];
  for (var i = 0; i < lines.length; i++) {
    var a = lineAmounts(lines[i]);
    gross += a.gross; ld += a.disc; sub += a.total; cogs += a.cost;
  }
  var disc = doc.discType === 'pct' ? mulDiv(sub, Math.min(doc.discVal || 0, 10000), 10000) : Math.min(doc.discVal || 0, sub);
  var taxable = sub - disc;
  var tax = doc.taxBp ? mulDiv(taxable, doc.taxBp, 10000) : 0;
  return { gross: gross, lineDisc: ld, subtotal: sub, discount: disc, taxable: taxable, tax: tax, total: taxable + tax, cogs: cogs };
}

/* ---------- derived numbers: always calculated, never stored ---------- */
function C() {
  if (DB._c) return DB._c;
  var c = { tot: {}, paid: {}, bal: {}, stock: {} }, i, j;
  for (i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i], t = calcTotals(inv);
    c.tot[inv.id] = t;
    if (inv.status !== 'cancelled' && inv.customerId) c.bal[inv.customerId] = (c.bal[inv.customerId] || 0) + t.total;
  }
  for (i = 0; i < DB.payments.length; i++) {
    var p = DB.payments[i];
    if (p['void']) continue;
    for (j = 0; j < p.allocs.length; j++) {
      var a = p.allocs[j], iv = DB.idx.invoices[a.invoiceId];
      c.paid[a.invoiceId] = (c.paid[a.invoiceId] || 0) + a.amount;
      if (iv && iv.status !== 'cancelled' && iv.customerId) c.bal[iv.customerId] = (c.bal[iv.customerId] || 0) - a.amount;
    }
  }
  for (i = 0; i < DB.stockMoves.length; i++) {
    var m = DB.stockMoves[i];
    c.stock[m.itemId] = (c.stock[m.itemId] || 0) + m.qty;
  }
  DB._c = c;
  return c;
}
function invTotals(inv) { return C().tot[inv.id] || calcTotals(inv); }
function invPaid(inv) { return C().paid[inv.id] || 0; }
function invBalance(inv) { return inv.status === 'cancelled' ? 0 : invTotals(inv).total - invPaid(inv); }
function invState(inv) {
  if (inv.status === 'cancelled') return 'cancelled';
  var b = invBalance(inv);
  if (b <= 0) return 'paid';
  return invPaid(inv) > 0 ? 'partial' : 'unpaid';
}
function isOverdue(inv) { return inv.status !== 'cancelled' && !!inv.dueDate && inv.dueDate < today() && invBalance(inv) > 0; }
function custBalance(id) { return C().bal[id] || 0; }
function stockOf(id) { return C().stock[id] || 0; }
function totalOwed() { var b = C().bal, t = 0; for (var k in b) { if (b[k] > 0) t += b[k]; } return t; }
function quoteState(q) {
  if (q.invoiceId) return 'accepted';
  if ((q.status === 'draft' || q.status === 'sent') && q.validUntil && q.validUntil < today()) return 'expired';
  return q.status || 'draft';
}

/* ---------- numbering: never reused ---------- */
function numberUsed(coll, num) {
  var arr = DB[coll];
  for (var i = 0; i < arr.length; i++) { if (arr[i].number === num) return true; }
  return false;
}
function nextNumber(kind) {
  var s = S(), key = kind === 'inv' ? 'invNext' : kind === 'case' ? 'caseNext' : 'quoNext', pre = kind === 'inv' ? s.invPrefix : kind === 'case' ? (s.casePrefix || 'CASE-') : s.quoPrefix;
  var coll = kind === 'inv' ? 'invoices' : kind === 'case' ? 'cases' : 'quotations', n = parseInt(s[key], 10) || 1, num;
  if (PERSIST && window.QVSync && window.QVSync.takeNumber) { var tk = window.QVSync.takeNumber(kind, n); if (tk) n = tk; }
  do { num = pre + pad(n, 4); n++; } while (numberUsed(coll, num));
  s[key] = n;
  saveSettings();
  return num;
}

/* ---------- invoices ---------- */
function syncSaleMoves(inv) {
  var old = [], i;
  for (i = 0; i < DB.stockMoves.length; i++) { var m = DB.stockMoves[i]; if (m.refId === inv.id && m.type === 'sale') old.push(m.id); }
  for (i = 0; i < old.length; i++) delRec('stockMoves', old[i]);
  if (inv.status === 'cancelled') return;
  for (i = 0; i < inv.lines.length; i++) {
    var l = inv.lines[i], it = getRec('items', l.itemId);
    if (it && it.track && l.qty > 0) {
      var mv = { id: uid(), itemId: it.id, date: inv.date, type: 'sale', qty: -l.qty, cost: 0, refId: inv.id, note: inv.number, createdAt: Date.now() };
      if (inv.demo) mv.demo = true;
      saveRec('stockMoves', mv);
    }
  }
}
function addPayment(customerId, amount, method, date, note, allocs, demo) {
  var p = { id: uid(), date: date || today(), customerId: customerId || '', amount: amount, method: method || 'cash', note: note || '', allocs: allocs, createdAt: Date.now() };
  if (demo) p.demo = true;
  return saveRec('payments', p);
}
function saveInvoice(doc, pay) {
  var isNew = !doc.id || !getRec('invoices', doc.id), now = Date.now();
  if (isNew) {
    if (!doc.id) doc.id = uid();
    if (!doc.number) doc.number = nextNumber('inv');
    doc.createdAt = doc.createdAt || now;
    doc.status = 'active';
  }
  doc.updatedAt = now;
  saveRec('invoices', doc);
  syncSaleMoves(doc);
  if (pay && pay.amount > 0) addPayment(doc.customerId, pay.amount, pay.method, pay.date || doc.date, pay.note || '', [{ invoiceId: doc.id, amount: pay.amount }], doc.demo);
  return doc;
}
function cancelInvoice(id, reason, endStatus) {
  var inv = getRec('invoices', id), i;
  if (!inv || inv.status === 'cancelled') return false;
  var moves = [];
  for (i = 0; i < DB.stockMoves.length; i++) { var m = DB.stockMoves[i]; if (m.refId === id && m.type === 'sale') moves.push(m); }
  for (i = 0; i < moves.length; i++) {
    var mv = { id: uid(), itemId: moves[i].itemId, date: today(), type: 'return', qty: -moves[i].qty, cost: 0, refId: id, note: 'Cancelled ' + inv.number, createdAt: Date.now() };
    if (inv.demo) mv.demo = true;
    saveRec('stockMoves', mv);
  }
  var pays = DB.payments.slice();
  for (i = 0; i < pays.length; i++) {
    var p = pays[i], keep = [], removed = 0;
    if (p['void']) continue;
    for (var j = 0; j < p.allocs.length; j++) { if (p.allocs[j].invoiceId === id) removed += p.allocs[j].amount; else keep.push(p.allocs[j]); }
    if (removed > 0) {
      p.allocs = keep;
      p.amount -= removed;
      p.reversed = (p.reversed || 0) + removed;
      p.reversedFor = inv.number;
      if (p.amount <= 0) { p.amount = 0; p['void'] = true; }
      saveRec('payments', p);
    }
  }
  inv.status = 'cancelled';
  if (endStatus) inv.orderStatus = endStatus;
  inv.cancelReason = reason || '';
  inv.cancelledAt = Date.now();
  saveRec('invoices', inv);
  return true;
}
function deleteInvoice(id) {
  var inv = getRec('invoices', id);
  if (!inv || inv.status === 'cancelled' || invPaid(inv) > 0) return false;
  var ids = [], i;
  for (i = 0; i < DB.stockMoves.length; i++) { if (DB.stockMoves[i].refId === id) ids.push(DB.stockMoves[i].id); }
  for (i = 0; i < ids.length; i++) delRec('stockMoves', ids[i]);
  delRec('invoices', id);
  return true;
}
function unpaidInvoices(customerId) {
  var out = [];
  for (var i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (inv.customerId === customerId && inv.status !== 'cancelled' && invBalance(inv) > 0) out.push(inv);
  }
  return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0); });
}
/* A customer payment is applied to the oldest unpaid invoices first. */
function recordCustomerPayment(customerId, amount, method, date, note, demo) {
  var list = unpaidInvoices(customerId), left = amount, allocs = [];
  for (var i = 0; i < list.length && left > 0; i++) {
    var b = invBalance(list[i]), a = Math.min(b, left);
    if (a > 0) { allocs.push({ invoiceId: list[i].id, amount: a }); left -= a; }
  }
  var applied = amount - left;
  if (applied <= 0) return null;
  return addPayment(customerId, applied, method, date, note, allocs, demo);
}
function recordInvoicePayment(invoiceId, amount, method, date, note) {
  var inv = getRec('invoices', invoiceId);
  if (!inv || inv.status === 'cancelled') return null;
  var a = Math.min(amount, invBalance(inv));
  if (a <= 0) return null;
  return addPayment(inv.customerId, a, method, date, note, [{ invoiceId: invoiceId, amount: a }], false);
}

/* ---------- stock ---------- */
function addMove(itemId, type, qty, cost, date, note, demo) {
  var m = { id: uid(), itemId: itemId, date: date || today(), type: type, qty: qty, cost: cost || 0, refId: '', note: note || '', createdAt: Date.now() };
  if (demo) m.demo = true;
  return saveRec('stockMoves', m);
}
function stockIn(itemId, qty, unitCost, date, note, demo) {
  var it = getRec('items', itemId);
  if (!it) return null;
  if (unitCost > 0 && it.cost !== unitCost) { it.cost = unitCost; saveRec('items', it); }
  return addMove(itemId, 'in', qty, unitCost, date, note, demo);
}
function adjustStock(itemId, delta, reason) { return addMove(itemId, 'adjust', delta, 0, today(), reason, false); }

/* ---------- quotations ---------- */
function saveQuote(doc) {
  var isNew = !doc.id || !getRec('quotations', doc.id);
  if (isNew) {
    if (!doc.id) doc.id = uid();
    if (!doc.number) doc.number = nextNumber('quo');
    doc.createdAt = Date.now();
  }
  return saveRec('quotations', doc);
}
function convertQuote(id) {
  var q = getRec('quotations', id);
  if (!q || q.invoiceId) return null;
  var lines = clone(q.lines);
  for (var i = 0; i < lines.length; i++) { var it = getRec('items', lines[i].itemId); if (it) lines[i].cost = it.cost || 0; }
  var inv = {
    date: today(), dueDate: '', customerId: q.customerId, customerName: q.customerName, lines: lines,
    discType: q.discType, discVal: q.discVal, taxBp: q.taxBp, notes: q.notes || '', fromQuote: q.id, project: q.project || ''
  };
  if (q.demo) inv.demo = true;
  saveInvoice(inv, null);
  q.status = 'accepted';
  q.invoiceId = inv.id;
  saveRec('quotations', q);
  return inv;
}

/* ---------- tutor: monthly fees ---------- */
function generateFees(ym) {
  var made = 0, skipped = 0, nofee = 0, have = {}, i;
  for (i = 0; i < DB.invoices.length; i++) { var v = DB.invoices[i]; if (v.feeMonth === ym && v.status !== 'cancelled') have[v.customerId] = 1; }
  var p = ym.split('-'), label = feeWords().word + ' - ' + MONTHS_L[+p[1] - 1] + ' ' + p[0];
  var cs = DB.customers.slice();
  for (i = 0; i < cs.length; i++) {
    var c = cs[i];
    if (c.active === false) continue;
    if (!(c.monthlyFee > 0)) { nofee++; continue; }
    if (have[c.id]) { skipped++; continue; }
    saveInvoice({
      date: today(), dueDate: '', customerId: c.id, customerName: c.name, feeMonth: ym,
      lines: [{ itemId: '', name: label, unit: '', qty: 1000, price: c.monthlyFee, disc: 0, cost: 0 }],
      discType: 'amt', discVal: 0, taxBp: 0, notes: ''
    }, null);
    made++;
  }
  return { made: made, skipped: skipped, nofee: nofee };
}

/* ---------- reports: Profit = Sales - cost of items sold - expenses ---------- */
function report(from, to) {
  var r = { from: from, to: to, sales: 0, tax: 0, cogs: 0, expenses: 0, profit: 0, count: 0, received: 0, items: {}, custs: {}, methods: {}, expCats: {} }, i, j;
  var c = C();
  for (i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (inv.status === 'cancelled' || inv.date < from || inv.date > to) continue;
    var t = c.tot[inv.id];
    r.sales += t.taxable; r.tax += t.tax; r.cogs += t.cogs; r.count++;
    for (j = 0; j < inv.lines.length; j++) {
      var l = inv.lines[j], k = l.itemId || ('x:' + l.name), a = lineAmounts(l);
      var e = r.items[k] || (r.items[k] = { name: l.name, qty: 0, amount: 0 });
      e.qty += l.qty; e.amount += a.total;
    }
    var ck = inv.customerId || '-';
    var ce = r.custs[ck] || (r.custs[ck] = { id: inv.customerId, name: inv.customerName || 'Walk-in customer', amount: 0, count: 0 });
    ce.amount += t.total; ce.count++;
  }
  for (i = 0; i < DB.expenses.length; i++) {
    var x = DB.expenses[i];
    if (x.date < from || x.date > to) continue;
    r.expenses += x.amount;
    r.expCats[x.category] = (r.expCats[x.category] || 0) + x.amount;
  }
  for (i = 0; i < DB.payments.length; i++) {
    var p = DB.payments[i];
    if (p['void'] || p.date < from || p.date > to) continue;
    r.methods[p.method] = (r.methods[p.method] || 0) + p.amount;
    r.received += p.amount;
  }
  r.profit = r.sales - r.cogs - r.expenses;
  return r;
}
/* ---------- trends: compare a number with the previous period ---------- */
function trendOf(cur, prev) {
  cur = cur || 0; prev = prev || 0;
  if (cur === prev) return { dir: (cur === 0 ? 'none' : 'flat'), pct: 0 };
  if (prev <= 0) return { dir: cur > prev ? 'up' : 'down', pct: null };
  var pct = Math.round(Math.abs(cur - prev) * 100 / prev);
  if (pct === 0) return { dir: 'flat', pct: 0 };
  return { dir: cur > prev ? 'up' : 'down', pct: Math.min(pct, 999) };
}
function prevMonthSameDays(t) {
  var d = pdate(t), ps = dstr(new Date(d.getFullYear(), d.getMonth() - 1, 1, 12)), pe = monthEnd(ps), same = ps.substr(0, 8) + pad(d.getDate(), 2);
  return [ps, same < pe ? same : pe];
}
function mapList(m, key) {
  var out = [];
  for (var k in m) { if (m.hasOwnProperty(k)) out.push(m[k]); }
  return out.sort(function (a, b) { return b[key] - a[key]; });
}
function salesByDay(from, to) {
  var m = {}, c = C();
  for (var i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (inv.status === 'cancelled' || inv.date < from || inv.date > to) continue;
    m[inv.date] = (m[inv.date] || 0) + c.tot[inv.id].taxable;
  }
  return m;
}
function debtors() {
  var out = [], b = C().bal;
  for (var i = 0; i < DB.customers.length; i++) { var cu = DB.customers[i], v = b[cu.id] || 0; if (v > 0) out.push({ c: cu, bal: v }); }
  return out.sort(function (a, z) { return z.bal - a.bal; });
}
function lowStock() {
  var out = [];
  for (var i = 0; i < DB.items.length; i++) {
    var it = DB.items[i];
    if (it.track && stockOf(it.id) <= (it.lowLevel || 0)) out.push(it);
  }
  return out;
}

/* ---------- backup ---------- */
function makeBackup() {
  var data = { settings: clone(S()) };
  for (var i = 0; i < COLLS.length; i++) data[COLLS[i]] = clone(DB[COLLS[i]]);
  return { app: APP.name, family: FAMILY, kind: 'backup', appVersion: APP.version, schemaVersion: APP.schema, exportedAt: new Date().toISOString(), data: data };
}
function validateBackup(o) {
  if (!o || typeof o !== 'object' || o instanceof Array) return { ok: false, msg: 'This file is not a ' + APP.name + ' backup.' };
  if ((o.app !== APP.name && o.family !== FAMILY) || o.kind !== 'backup') return { ok: false, msg: 'This file is not a ' + APP.name + ' backup.' };
  var v = parseInt(o.schemaVersion, 10);
  if (!v || v < 1) return { ok: false, msg: 'This backup has no version number, so it cannot be restored.' };
  if (v > APP.schema) return { ok: false, msg: 'This backup was made by a newer version of ' + APP.name + '. Update the app, then restore.' };
  var d = o.data;
  if (!d || typeof d !== 'object' || !d.settings || typeof d.settings !== 'object') return { ok: false, msg: 'This backup file is damaged (business settings are missing).' };
  var sm = {};
  for (var i = 0; i < COLLS.length; i++) {
    var arr = d[COLLS[i]];
    if (arr === undefined && COLL_SINCE[COLLS[i]] > v) arr = [];
    if (!(arr instanceof Array)) return { ok: false, msg: 'This backup file is damaged (' + COLLS[i] + ' are missing).' };
    for (var j = 0; j < arr.length; j++) { if (!arr[j] || typeof arr[j] !== 'object' || !arr[j].id || String(arr[j].id).length > 64 || /["'<>&`\s]/.test(String(arr[j].id))) return { ok: false, msg: 'This backup file is damaged (a record in ' + COLLS[i] + ' is broken).' }; }
    sm[COLLS[i]] = arr.length;
  }
  for (i = 0; i < d.invoices.length; i++) { if (!(d.invoices[i].lines instanceof Array)) return { ok: false, msg: 'This backup file is damaged (an invoice has no items).' }; }
  for (i = 0; i < d.payments.length; i++) { if (!(d.payments[i].allocs instanceof Array)) return { ok: false, msg: 'This backup file is damaged (a payment is broken).' }; }
  return { ok: true, summary: sm, name: d.settings.bizName || '', date: o.exportedAt || '', version: v };
}

/* ---------- currency change keeps the same visible numbers ---------- */
function rescaleMoney(fromDec, toDec) {
  if (fromDec === toDec) return;
  var up = toDec > fromDec, f = Math.pow(10, Math.abs(toDec - fromDec));
  function cv(n) { n = n || 0; return up ? n * f : Math.round(n / f); }
  var i, j;
  function lines(doc) {
    for (j = 0; j < doc.lines.length; j++) { var l = doc.lines[j]; l.price = cv(l.price); l.disc = cv(l.disc); l.cost = cv(l.cost); }
    if (doc.discType !== 'pct') doc.discVal = cv(doc.discVal);
  }
  for (i = 0; i < DB.items.length; i++) { DB.items[i].price = cv(DB.items[i].price); DB.items[i].cost = cv(DB.items[i].cost); if (DB.items[i].wprice) DB.items[i].wprice = cv(DB.items[i].wprice); saveRec('items', DB.items[i]); }
  for (i = 0; i < DB.customers.length; i++) { if (DB.customers[i].monthlyFee || DB.customers[i].creditLimit) { DB.customers[i].monthlyFee = cv(DB.customers[i].monthlyFee); if (DB.customers[i].creditLimit) DB.customers[i].creditLimit = cv(DB.customers[i].creditLimit); saveRec('customers', DB.customers[i]); } }
  for (i = 0; i < DB.invoices.length; i++) { lines(DB.invoices[i]); saveRec('invoices', DB.invoices[i]); }
  for (i = 0; i < DB.quotations.length; i++) { lines(DB.quotations[i]); saveRec('quotations', DB.quotations[i]); }
  for (i = 0; i < DB.expenses.length; i++) { DB.expenses[i].amount = cv(DB.expenses[i].amount); saveRec('expenses', DB.expenses[i]); }
  for (i = 0; i < DB.stockMoves.length; i++) { if (DB.stockMoves[i].cost) { DB.stockMoves[i].cost = cv(DB.stockMoves[i].cost); saveRec('stockMoves', DB.stockMoves[i]); } }
  /* payments: keep each payment equal to the sum of its parts after rounding */
  for (i = 0; i < DB.payments.length; i++) {
    var p = DB.payments[i], t = 0;
    for (j = 0; j < p.allocs.length; j++) { p.allocs[j].amount = cv(p.allocs[j].amount); t += p.allocs[j].amount; }
    p.amount = p['void'] ? 0 : t;
    if (p.reversed) p.reversed = cv(p.reversed);
    saveRec('payments', p);
  }
}
/* ---------- wholesale: price lists and credit limits ---------- */
function priceFor(it, list) { return (list === 'w' && it.wprice > 0) ? it.wprice : (it.price || 0); }
function creditInfo(custId, extra) {
  var c = getRec('customers', custId), lim = c ? (c.creditLimit || 0) : 0, bal = (custId ? custBalance(custId) : 0) + (extra || 0);
  return { limit: lim, bal: bal, over: lim > 0 && bal > lim ? bal - lim : 0 };
}
function overLimit() {
  var out = [];
  for (var i = 0; i < DB.customers.length; i++) { var ci = creditInfo(DB.customers[i].id, 0); if (ci.over > 0) out.push({ c: DB.customers[i], bal: ci.bal, over: ci.over, limit: ci.limit }); }
  return out.sort(function (a, b) { return b.over - a.over; });
}
/* ---------- agency: retainers and projects ---------- */
function mrr() {
  var a = 0, n = 0;
  for (var i = 0; i < DB.customers.length; i++) { var c = DB.customers[i]; if (c.active !== false && c.monthlyFee > 0) { a += c.monthlyFee; n++; } }
  return { amount: a, count: n };
}
var PROJECT_STATUS = ['Planned', 'Active', 'On hold', 'Completed'];
function projectLate(p) { return p.status !== 'Completed' && !!p.deadline && p.deadline < today(); }
function openProjects() {
  var out = [];
  for (var i = 0; i < DB.projects.length; i++) { if (DB.projects[i].status !== 'Completed') out.push(DB.projects[i]); }
  return out.sort(function (a, b) { var x = a.deadline || '9999', y = b.deadline || '9999'; return x < y ? -1 : x > y ? 1 : 0; });
}
/* ---------- online store: cash on delivery, returns, messages ---------- */
function codStats() {
  var out = { pending: 0, count: 0, list: [] };
  for (var i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (inv.payType !== 'cod' || inv.status === 'cancelled') continue;
    var b = invBalance(inv);
    if (b > 0) { out.pending += b; out.count++; out.list.push(inv); }
  }
  out.list.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  return out;
}
function orderState(inv) {
  if (inv.status === 'cancelled') return inv.orderStatus === 'Returned' ? 'Returned' : 'Cancelled';
  return inv.orderStatus || 'New';
}
function ecomStats(from, to) {
  var r = { by: {}, total: 0, delivered: 0, returned: 0, codReceived: 0, ratePm: 0 }, i, j;
  for (i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (inv.date < from || inv.date > to) continue;
    var st = orderState(inv);
    r.by[st] = (r.by[st] || 0) + 1; r.total++;
    if (st === 'Delivered') r.delivered++;
    if (st === 'Returned') r.returned++;
  }
  for (i = 0; i < DB.payments.length; i++) {
    var p = DB.payments[i];
    if (p['void'] || p.date < from || p.date > to) continue;
    for (j = 0; j < p.allocs.length; j++) { var iv = DB.idx.invoices[p.allocs[j].invoiceId]; if (iv && iv.payType === 'cod') r.codReceived += p.allocs[j].amount; }
  }
  if (r.delivered + r.returned > 0) r.ratePm = Math.round(r.returned * 1000 / (r.delivered + r.returned));
  return r;
}
/* A returned order is cancelled as "Returned": stock comes back and nothing is owed. */
function returnOrder(id) { return cancelInvoice(id, 'Returned by customer', 'Returned'); }
function orderLinesText(inv) {
  var L = [];
  for (var i = 0; i < inv.lines.length; i++) { var l = inv.lines[i]; L.push((i + 1) + '. ' + l.name + ' x ' + fmtQty(l.qty) + ' = ' + money(lineAmounts(l).total)); }
  return L.join('\n');
}
function orderConfirmText(inv) {
  var t = calcTotals(inv), addr = [inv.shipAddress, inv.city].join(', ').replace(/^, |, $/g, '');
  return 'Hello ' + (inv.customerName || '') + ',\n\nThank you for your order at ' + S().bizName + '.\n\nOrder: ' + inv.number + '\n' + orderLinesText(inv) + '\nTotal: ' + money(t.total) + ' (' + (inv.payType === 'cod' ? 'Cash on Delivery' : 'Prepaid') + ')' +
    (addr ? '\nDelivery address: ' + addr : '') + '\n\nPlease reply YES to confirm your order. Thank you!';
}
function trackingText(inv) {
  return 'Hello ' + (inv.customerName || '') + ',\n\nYour order ' + inv.number + ' from ' + S().bizName + ' has been shipped.\nCourier: ' + (inv.courier || '-') + '\nTracking number: ' + (inv.tracking || '-') +
    (inv.payType === 'cod' && invBalance(inv) > 0 ? '\n\nPlease keep ' + money(invBalance(inv)) + ' ready for Cash on Delivery.' : '') + '\n\nThank you for shopping with us!';
}
/* ---------- appointments ---------- */
var APPT_STATUS = ['Booked', 'Done', 'Cancelled', 'No-show'];
function apptsOn(date) {
  var out = [];
  for (var i = 0; i < DB.appointments.length; i++) { if (DB.appointments[i].date === date) out.push(DB.appointments[i]); }
  return out.sort(function (a, b) { var x = a.time || '99', y = b.time || '99'; return x < y ? -1 : x > y ? 1 : (a.createdAt || 0) - (b.createdAt || 0); });
}
function apptDateText(d) { return validDate(d) ? DAYS[pdate(d).getDay()] + ', ' + fdate(d) : ''; }
function apptReminderText(a) {
  return 'Hello ' + (a.customerName || '') + ',\n\nThis is a reminder from ' + S().bizName + ' for your appointment.\nDate: ' + apptDateText(a.date) + (fmtTime(a.time) ? '\nTime: ' + fmtTime(a.time) : '') +
    (a.service ? '\nService: ' + a.service : '') + (a.staff ? '\nWith: ' + a.staff : '') + '\n\nPlease reply to confirm, or tell us if you need to change the time. Thank you!';
}
function staffNames() {
  var m = {}, out = [];
  for (var i = 0; i < DB.appointments.length; i++) { var s = DB.appointments[i].staff; if (s && !m[s]) { m[s] = 1; out.push(s); } }
  return out.sort();
}
function upcomingByDate(test) {
  var out = [], t = today();
  for (var i = 0; i < DB.invoices.length; i++) { var inv = DB.invoices[i]; if (inv.status !== 'cancelled' && test(inv, t)) out.push(inv); }
  return out.sort(function (a, b) { var x = (a.deliveryDate || '9999') + (a.jobTime || ''), y = (b.deliveryDate || '9999') + (b.jobTime || ''); return x < y ? -1 : x > y ? 1 : 0; });
}
/* ---------- cases: one engine for Dental Lab and Advocate Diary ----------
   A case has a client, dates, a status pipeline, notes and a history.
   Amounts, balances, overdue flags and alerts are always calculated, never stored. */
var CASE_CFG = {
  lab: { statuses: ['Received', 'In Progress', 'Trial', 'Completed', 'Delivered', 'Remake'], closed: ['Delivered'], ready: ['Completed', 'Delivered'], kinds: ['Crown', 'Bridge', 'Denture', 'Implant', 'Aligner', 'Other'] },
  law: { statuses: ['Active', 'Adjourned', 'Decided', 'Closed'], closed: ['Decided', 'Closed'], ready: [], kinds: ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Labour', 'Tax', 'Other'] }
};
function caseMode() { return T().f.cases || ''; }
function caseCfg(mode) { return CASE_CFG[mode] || CASE_CFG.lab; }
function caseOpen(c) { return caseCfg(c.mode).closed.indexOf(c.status) < 0; }
function casesOf(mode) {
  var out = [];
  for (var i = 0; i < DB.cases.length; i++) { if (DB.cases[i].mode === mode) out.push(DB.cases[i]); }
  return out;
}
function caseTitle(c) {
  if (c.mode === 'law') return c.title || 'Untitled case';
  return (c.patient || 'No patient name') + (c.kind ? ' (' + c.kind + ')' : '');
}
function logCase(c, text, d) {
  if (!(c.history instanceof Array)) c.history = [];
  c.history.push({ d: validDate(d) ? d : today(), t: Date.now(), text: String(text) });
  if (c.history.length > 300) c.history.splice(0, c.history.length - 300);
}
function saveCase(c) {
  var isNew = !c.id || !getRec('cases', c.id), cfg = caseCfg(c.mode), now = Date.now();
  if (cfg.statuses.indexOf(c.status) < 0) c.status = cfg.statuses[0];
  if (isNew) {
    if (!c.id) c.id = uid();
    if (!c.number) c.number = nextNumber('case');
    c.createdAt = c.createdAt || now;
    if (!(c.history instanceof Array)) c.history = [];
    if (!c.history.length) logCase(c, 'Case opened (' + c.status + ')');
  }
  c.updatedAt = now;
  return saveRec('cases', c);
}
function setCaseStatus(id, status) {
  var c = getRec('cases', id);
  if (!c || caseCfg(c.mode).statuses.indexOf(status) < 0 || c.status === status) return false;
  logCase(c, 'Status changed from ' + c.status + ' to ' + status);
  c.status = status;
  if (c.mode === 'lab' && status === 'Delivered') c.deliveredOn = today();
  if (c.mode === 'law' && !caseOpen(c)) { c.nextDate = ''; c.nextPurpose = ''; }
  saveCase(c);
  return true;
}
function addCaseNote(id, text) {
  var c = getRec('cases', id);
  text = tidy(text, 500);
  if (!c || !text) return false;
  logCase(c, 'Note: ' + text);
  saveCase(c);
  return true;
}
function renameCaseClient(custId, name) {
  for (var i = 0; i < DB.cases.length; i++) { var c = DB.cases[i]; if (c.customerId === custId && c.customerName !== name) { c.customerName = name; saveRec('cases', c); } }
}
function caseInvoices(c, all) {
  var out = [];
  for (var i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (inv.caseIds instanceof Array && inv.caseIds.indexOf(c.id) >= 0 && (all || inv.status !== 'cancelled')) out.push(inv);
  }
  return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0); });
}

/* ---------- dental lab: due dates, billing, doctor statement ---------- */
function caseAmount(c) { return mulDiv(c.rate || 0, c.units || 0, 1000); }
function caseInvoice(c) {
  var inv = getRec('invoices', c.invoiceId);
  return inv && inv.status !== 'cancelled' && inv.caseIds instanceof Array && inv.caseIds.indexOf(c.id) >= 0 ? inv : null;
}
function caseBilled(c) { return !!caseInvoice(c); }
function caseLate(c, t) { return c.mode === 'lab' && caseOpen(c) && !!c.dueDate && c.dueDate < (t || today()); }
function byDue(a, b) { return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : (a.createdAt || 0) - (b.createdAt || 0); }
function labDue(t) {
  t = t || today();
  var out = { today: [], overdue: [] }, list = casesOf('lab');
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    if (!caseOpen(c) || !c.dueDate) continue;
    if (c.dueDate < t) out.overdue.push(c); else if (c.dueDate === t) out.today.push(c);
  }
  out.overdue.sort(byDue); out.today.sort(byDue);
  return out;
}
function unbilledCases(custId, from, to) {
  var out = [], list = casesOf('lab');
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    if (custId && c.customerId !== custId) continue;
    if (caseBilled(c) || !(caseAmount(c) > 0)) continue;
    if ((from && c.openDate < from) || (to && c.openDate > to)) continue;
    out.push(c);
  }
  return out.sort(function (a, b) { return a.openDate < b.openDate ? -1 : a.openDate > b.openDate ? 1 : (a.createdAt || 0) - (b.createdAt || 0); });
}
function caseWork(c) { return ((c.material ? c.material + ' ' : '') + (c.kind || 'Case')).replace(/\s+/g, ' '); }
function caseLineName(c) {
  var p = [caseWork(c)];
  if (c.patient) p.push('patient ' + c.patient);
  if (c.teeth) p.push('teeth ' + c.teeth);
  return (p.join(', ') + ' (' + c.number + ')').substr(0, 140);
}
/* One invoice for one case or for many cases of the same doctor. Each case becomes one line. */
function invoiceCases(ids, date, extra) {
  var list = [], custId = null, i, c;
  for (i = 0; i < ids.length; i++) {
    c = getRec('cases', ids[i]);
    if (!c || c.mode !== 'lab' || caseBilled(c) || !(caseAmount(c) > 0) || list.indexOf(c) >= 0) continue;
    if (custId === null) custId = c.customerId;
    if (c.customerId !== custId) continue;
    list.push(c);
  }
  if (!list.length) return null;
  var cu = getRec('customers', custId), lines = [], cids = [];
  for (i = 0; i < list.length; i++) {
    c = list[i];
    var it = getRec('items', c.itemId), linked = it && !it.track;
    lines.push({ itemId: linked ? it.id : '', name: caseLineName(c), unit: 'unit', qty: c.units, price: c.rate, disc: 0, cost: linked ? (it.cost || 0) : 0 });
    cids.push(c.id);
  }
  var inv = extend({ date: date || today(), dueDate: '', customerId: custId || '', customerName: cu ? cu.name : (list[0].customerName || ''), lines: lines, discType: 'amt', discVal: 0, taxBp: S().taxPct || 0, notes: '', caseIds: cids }, extra);
  saveInvoice(inv, null);
  for (i = 0; i < list.length; i++) { list[i].invoiceId = inv.id; logCase(list[i], 'Invoiced on ' + inv.number, inv.date); saveCase(list[i]); }
  return inv;
}
function caseStatement(custId, from, to) {
  var out = { rows: [], count: 0, units: 0, total: 0, billed: 0, unbilled: 0 }, list = casesOf('lab');
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    if (c.customerId !== custId || (from && c.openDate < from) || (to && c.openDate > to)) continue;
    var amt = caseAmount(c), inv = caseInvoice(c);
    out.rows.push({ c: c, amount: amt, inv: inv });
    out.count++; out.units += c.units || 0; out.total += amt;
    if (inv) out.billed += amt; else out.unbilled += amt;
  }
  out.rows.sort(function (a, b) { return a.c.openDate < b.c.openDate ? -1 : a.c.openDate > b.c.openDate ? 1 : (a.c.createdAt || 0) - (b.c.createdAt || 0); });
  return out;
}
function caseStatementHTML(custId, from, to) {
  var c = getRec('customers', custId), s = S(), st = caseStatement(custId, from, to), bal = custBalance(custId), i;
  var h = '<div class="doc a4" style="--dc:' + esc(s.brand) + ';--dci:' + brandInk(s.brand) + '">' + docHead('Case Statement', '<div class="dno">' + fdate(from) + ' to ' + fdate(to) + '</div>') +
    '<div class="dparty"><div class="dto"><div class="dl">' + esc(T().cust[0]) + '</div><div class="dcn">' + esc(c ? c.name : '') + '</div>' + (c && c.phone ? '<div>' + esc(c.phone) + '</div>' : '') + (c && c.address ? '<div>' + esc(c.address) + '</div>' : '') + '</div>' +
    '<div class="dmeta"><div><span>Cases</span><b>' + st.count + '</b></div><div><span>Units</span><b>' + fmtQty(st.units) + '</b></div><div><span>Printed on</span><b>' + fdate(today()) + '</b></div></div></div>' +
    '<table><thead><tr><th>Received</th><th>Case</th><th>Patient and work</th><th>Status</th><th class="n">Amount</th></tr></thead><tbody>';
  for (i = 0; i < st.rows.length; i++) {
    var r = st.rows[i], k = r.c;
    h += '<tr><td style="white-space:nowrap">' + fdate(k.openDate) + '</td><td style="white-space:nowrap">' + esc(k.number) + '</td><td><b>' + esc(k.patient || 'No patient name') + '</b><br>' + esc(caseWork(k) + (k.teeth ? ', teeth ' + k.teeth : '') + (k.shade ? ', shade ' + k.shade : '') + ', ' + fmtQty(k.units || 0) + ' x ' + money(k.rate || 0)) + '</td><td>' + esc(k.status) + (r.inv ? '<br>' + esc(r.inv.number) : '') + '</td><td class="n">' + money(r.amount) + '</td></tr>';
  }
  if (!st.rows.length) h += '<tr><td colspan="5" style="text-align:center;color:#666">No cases were received in these dates.</td></tr>';
  h += '</tbody></table><div class="dsum"><div class="dnote"></div><div class="dtot"><div><span>Invoiced</span><span>' + money(st.billed) + '</span></div><div><span>Not invoiced yet</span><span>' + money(st.unbilled) + '</span></div><div class="gt"><span>Total for these cases</span><span>' + money(st.total) + '</span></div><div class="bd"><span>Balance to pay now</span><span>' + money(bal) + '</span></div></div></div>' + (s.footer ? '<div class="dfoot">' + esc(s.footer) + '</div>' : '') + '</div>';
  return h;
}
function caseStatementText(custId, from, to) {
  var c = getRec('customers', custId), s = S(), st = caseStatement(custId, from, to), L = [], i, max = 40;
  L.push('*' + s.bizName + '*');
  L.push('Case statement for ' + (c ? c.name : ''));
  L.push(fdate(from) + ' to ' + fdate(to));
  L.push('');
  for (i = 0; i < st.rows.length && i < max; i++) {
    var k = st.rows[i].c;
    L.push((i + 1) + '. ' + k.number + ', ' + fdate(k.openDate) + ', ' + (k.patient || 'No patient name') + ', ' + caseWork(k) + ' x ' + fmtQty(k.units || 0) + ', ' + k.status + ': ' + money(st.rows[i].amount));
  }
  if (st.rows.length > max) L.push('... and ' + (st.rows.length - max) + ' more cases');
  if (!st.rows.length) L.push('No cases were received in these dates.');
  L.push('');
  L.push('Cases: ' + st.count);
  L.push('Total: ' + money(st.total));
  L.push('Invoiced: ' + money(st.billed));
  L.push('Not invoiced yet: ' + money(st.unbilled));
  L.push('*Balance to pay now: ' + money(custBalance(custId)) + '*');
  L.push('');
  L.push('Thank you!');
  return L.join('\n');
}
function caseStatusText(c) {
  var s = S();
  return 'Hello ' + (c.customerName || '') + ',\n\nUpdate from ' + s.bizName + ' for case ' + c.number + ':\nPatient: ' + (c.patient || '-') + '\nWork: ' + caseWork(c) + (c.teeth ? ', teeth ' + c.teeth : '') + (c.shade ? ', shade ' + c.shade : '') +
    '\nStatus: ' + c.status + (c.dueDate && caseOpen(c) ? '\nDue date: ' + fdate(c.dueDate) : '') + '\n\nThank you!\n' + s.bizName;
}

/* ---------- advocate diary: hearings, alerts, fees ---------- */
function byNext(a, b) { return a.nextDate < b.nextDate ? -1 : a.nextDate > b.nextDate ? 1 : (a.createdAt || 0) - (b.createdAt || 0); }
/* Records what happened at a hearing and sets the next hearing date. */
function addHearing(id, h) {
  var c = getRec('cases', id);
  if (!c || c.mode !== 'law' || !h || !validDate(h.date)) return null;
  if (!(c.hearings instanceof Array)) c.hearings = [];
  var rec = { id: uid(), date: h.date, purpose: tidy(h.purpose, 120), outcome: tidy(h.outcome, 400) };
  c.hearings.push(rec);
  c.hearings.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  logCase(c, 'Hearing on ' + fdate(rec.date) + (rec.purpose ? ' (' + rec.purpose + ')' : '') + (rec.outcome ? ': ' + rec.outcome : ''));
  var cfg = caseCfg('law');
  if (h.status && cfg.statuses.indexOf(h.status) >= 0 && h.status !== c.status) { logCase(c, 'Status changed from ' + c.status + ' to ' + h.status); c.status = h.status; }
  if (!caseOpen(c)) { c.nextDate = ''; c.nextPurpose = ''; }
  else {
    c.nextDate = validDate(h.nextDate) ? h.nextDate : '';
    c.nextPurpose = c.nextDate ? tidy(h.nextPurpose, 120) : '';
    if (c.nextDate) logCase(c, 'Next hearing on ' + fdate(c.nextDate) + (c.nextPurpose ? ' (' + c.nextPurpose + ')' : ''));
  }
  saveCase(c);
  return rec;
}
/* pending: the hearing date has passed and nobody wrote what happened. next3: hearings from today to 3 days ahead. */
function hearingAlerts(t) {
  t = t || today();
  var out = { pending: [], today: [], tomorrow: [], later: [], next3: [] }, t1 = addDays(t, 1), t3 = addDays(t, 3), list = casesOf('law');
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    if (!caseOpen(c) || !c.nextDate) continue;
    if (c.nextDate < t) out.pending.push(c);
    else if (c.nextDate <= t3) {
      out.next3.push(c);
      if (c.nextDate === t) out.today.push(c); else if (c.nextDate === t1) out.tomorrow.push(c); else out.later.push(c);
    }
  }
  out.pending.sort(byNext); out.today.sort(byNext); out.tomorrow.sort(byNext); out.later.sort(byNext); out.next3.sort(byNext);
  return out;
}
function caseFees(c) {
  var fee = c.fee || 0, invd = 0, paid = 0, list = caseInvoices(c);
  for (var i = 0; i < list.length; i++) { invd += invTotals(list[i]).total; paid += invPaid(list[i]); }
  return { fee: fee, invoiced: invd, paid: paid, balance: Math.max(0, Math.max(fee, invd) - paid), toInvoice: Math.max(0, fee - invd) };
}
function feeLineName(c) { return ('Professional fee - ' + (c.title || 'Case') + (c.caseNo ? ' (' + c.caseNo + ')' : '')).substr(0, 140); }
function feeInvoice(id, amount, date, desc, extra) {
  var c = getRec('cases', id);
  if (!c || c.mode !== 'law' || !(amount > 0)) return null;
  var cu = getRec('customers', c.customerId);
  var inv = extend({ date: date || today(), dueDate: '', customerId: c.customerId || '', customerName: cu ? cu.name : (c.customerName || ''), lines: [{ itemId: '', name: tidy(desc, 140) || feeLineName(c), unit: '', qty: 1000, price: amount, disc: 0, cost: 0 }], discType: 'amt', discVal: 0, taxBp: S().taxPct || 0, notes: '', caseIds: [c.id] }, extra);
  saveInvoice(inv, null);
  logCase(c, 'Fee invoice ' + inv.number + ' for ' + money(invTotals(inv).total), inv.date);
  saveCase(c);
  return inv;
}
/* A fee payment clears the unpaid invoices of the case first. Anything more gets its own invoice, so every payment has a document. */
function receiveCaseFee(id, amount, method, date, note, demo) {
  var c = getRec('cases', id);
  if (!c || c.mode !== 'law' || !(amount > 0)) return null;
  var list = caseInvoices(c), left = amount, allocs = [], i;
  for (i = 0; i < list.length && left > 0; i++) {
    var a = Math.min(invBalance(list[i]), left);
    if (a > 0) { allocs.push({ invoiceId: list[i].id, amount: a }); left -= a; }
  }
  if (left > 0) {
    var ex = { taxBp: 0 };
    if (demo) { ex.demo = true; ex.number = 'DEMO-F' + pad(DB.invoices.length + 1, 4); }
    var inv = feeInvoice(id, left, date, '', ex);
    allocs.push({ invoiceId: inv.id, amount: left });
  }
  var p = addPayment(c.customerId, amount, method, date, note || '', allocs, demo);
  logCase(c, 'Fee received: ' + money(amount) + ' (' + methodName(method || 'cash') + ')', date);
  saveCase(c);
  return p;
}
function hearingText(c) {
  var s = S();
  return 'Hello ' + (c.customerName || '') + ',\n\nThis is ' + (s.owner || s.bizName) + '. Update on your case "' + (c.title || '') + '"' + (c.caseNo ? ' (' + c.caseNo + ')' : '') + ':\n' +
    (c.court ? 'Court: ' + c.court + '\n' : '') + (c.nextDate && caseOpen(c) ? 'Next hearing: ' + fdate(c.nextDate) + (c.nextPurpose ? ' (' + c.nextPurpose + ')' : '') : 'Status: ' + c.status) + '\n\nThank you.\n' + s.bizName;
}

/* ---------- payment receipt (all business types) ---------- */
function receiptHTML(pid) {
  var p = getRec('payments', pid), s = S();
  if (!p) return '';
  var cu = getRec('customers', p.customerId), name = cu ? cu.name : '', rows = '', i, j;
  for (i = 0; i < p.allocs.length; i++) {
    var inv = getRec('invoices', p.allocs[i].invoiceId), txt = inv ? T().bill[0] + ' ' + inv.number : 'Payment';
    if (inv && !name) name = inv.customerName || '';
    if (inv && inv.caseIds instanceof Array) {
      var names = [];
      for (j = 0; j < inv.caseIds.length && j < 3; j++) { var k = getRec('cases', inv.caseIds[j]); if (k) names.push(k.mode === 'law' ? (k.title + (k.caseNo ? ' (' + k.caseNo + ')' : '')) : k.number); }
      if (names.length) txt += ', ' + names.join(', ') + (inv.caseIds.length > 3 ? ' and more' : '');
    }
    rows += '<tr><td>' + esc(txt) + '</td><td class="n">' + money(p.allocs[i].amount) + '</td></tr>';
  }
  if (!rows) rows = '<tr><td>Payment</td><td class="n">' + money(p.amount) + '</td></tr>';
  var bal = cu ? custBalance(cu.id) : 0;
  return '<div class="doc a4" style="--dc:' + esc(s.brand) + ';--dci:' + brandInk(s.brand) + '">' + docHead('Payment Receipt', '<div class="dno">' + fdate(p.date) + '</div>') +
    '<div class="dparty"><div class="dto"><div class="dl">Received from</div><div class="dcn">' + esc(name || 'Walk-in customer') + '</div>' + (cu && cu.phone ? '<div>' + esc(cu.phone) + '</div>' : '') + '</div>' +
    '<div class="dmeta"><div><span>Date</span><b>' + fdate(p.date) + '</b></div><div><span>Paid by</span><b>' + esc(methodName(p.method)) + '</b></div>' + (p.note ? '<div><span>Note</span><b>' + esc(p.note) + '</b></div>' : '') + '</div></div>' +
    '<table><thead><tr><th>Received for</th><th class="n">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="dsum"><div class="dnote"></div><div class="dtot"><div class="gt"><span>Amount received</span><span>' + money(p.amount) + '</span></div>' + (cu ? '<div class="bd"><span>Balance still to pay</span><span>' + money(bal) + '</span></div>' : '') + '</div></div>' +
    (s.footer ? '<div class="dfoot">' + esc(s.footer) + '</div>' : '') + '</div>';
}
function receiptText(pid) {
  var p = getRec('payments', pid), s = S();
  if (!p) return '';
  var cu = getRec('customers', p.customerId);
  return '*' + s.bizName + '*\nPayment receipt\n\nReceived from: ' + (cu ? cu.name : 'Customer') + '\nDate: ' + fdate(p.date) + '\nAmount: *' + money(p.amount) + '*\nPaid by: ' + methodName(p.method) + (cu ? '\nBalance still to pay: ' + money(custBalance(cu.id)) : '') + '\n\nThank you!';
}
/* ---------- icons ---------- */
var ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.8M16 4.2a3.5 3.5 0 0 1 0 6.6',
  box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  menu: 'M4 7h16M4 12h16M4 17h16',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  back: 'M15 5l-7 7 7 7',
  chev: 'M9 5l7 7-7 7',
  chart: 'M4 20V10M10 20V4M16 20v-8M21 20H3',
  wallet: 'M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H3zM3 7V6a2 2 0 0 1 2-2h11M16 13.5h2',
  gear: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  chat: 'M4 20l1.5-4.5A8 8 0 1 1 9 19z',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  print: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6L6 18',
  down: 'M12 3v12M8 11l4 4 4-4M5 21h14',
  up: 'M12 15V3M8 7l4-4 4 4M5 21h14',
  alert: 'M12 3l10 18H2zM12 10v5M12 18v.5',
  cash: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  tup: 'M5 15l7-7 7 7',
  tdn: 'M5 9l7 7 7-7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
  bolt: 'M13 3L5 13h6l-1 8 8-10h-6z'
};
function ic(n, sz) {
  sz = sz || 20;
  return '<svg class="ic" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[n] + '"/></svg>';
}

/* ---------- errors and toasts ---------- */
var ERRLOG = [], lastErrToast = 0;
function handleErr(e) {
  try {
    ERRLOG.push(String((e && e.stack) || e));
    if (ERRLOG.length > 20) ERRLOG.shift();
    var now = Date.now();
    if (now - lastErrToast > 3000) { lastErrToast = now; toast('Something went wrong. Your data is safe. Please try again.', 'bad'); }
  } catch (x) { }
}
function toast(msg, kind) {
  var box = $('#toasts');
  if (!box) return;
  if (window.QV && window.QV._denyUntil > Date.now() && !kind) return; /* do not show 'saved' right after a blocked save */
  var d = document.createElement('div');
  d.className = 'toast' + (kind === 'bad' ? ' bad' : '');
  d.textContent = msg;
  box.appendChild(d);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, kind === 'bad' ? 5200 : 2800);
}
var quotaShown = 0;
function storageError(e) {
  if (isQuotaErr(e)) {
    if (Date.now() - quotaShown < 15000) return;
    quotaShown = Date.now();
    openModal({
      title: 'Storage is full',
      body: '<p>Your device has no more space for ' + APP.name + ', so the last change may not be saved.</p><p class="mu" style="margin-top:8px">Download a backup now to keep your data safe. Then free some space on this device, or remove the logo in Settings.</p>',
      foot: '<button class="btn out" data-act="modal-x">Close</button><button class="btn pri" data-act="backup">Backup Now</button>'
    });
  } else {
    ERRLOG.push('storage: ' + String((e && e.name) || e));
    toast('Could not save to this device. Please make a backup.', 'bad');
  }
}

/* ---------- modals ---------- */
var modals = [], otherTab = false, modalSeq = 0;
var IS_TOUCH = ('ontouchstart' in window);
function openModal(o) {
  var ov = document.createElement('div'), titleId = 'qv-dialog-title-' + (++modalSeq);
  ov.className = 'ov';
  ov.innerHTML = '<div class="modal' + (o.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '" tabindex="-1"><div class="mh"><h2 id="' + titleId + '">' + esc(o.title) + '</h2>' +
    (o.sticky ? '' : '<button class="x" data-act="modal-x" aria-label="Close">' + ic('x', 18) + '</button>') + '</div><div class="mb">' + o.body + '</div><div class="mf">' + (o.foot || '') + '</div></div>';
  $('#ovroot').appendChild(ov);
  modals.push({ el: ov, on: o.on || {}, o: o, prev: document.activeElement });
  document.body.style.overflow = 'hidden';
  try {
    var f = $('[data-focus]', ov);
    if (!f && !IS_TOUCH) f = $('.mb input:not([type=hidden]):not([type=file]):not([type=checkbox]),.mb select,.mb textarea', ov);
    if (!f) f = $('.modal', ov);
    if (f) f.focus();
  } catch (e) { }
  return ov;
}
function closeModal() {
  var m = modals.pop();
  if (!m) return;
  if (m.el.parentNode) m.el.parentNode.removeChild(m.el);
  if (!modals.length) document.body.style.overflow = '';
  try { if (m.prev && m.prev.focus && document.body.contains(m.prev)) m.prev.focus(); } catch (e) { }
  if (m.o.onClose) m.o.onClose();
}
function closeAllModals() { while (modals.length) closeModal(); }
function mroot() { return modals.length ? modals[modals.length - 1].el : document; }
function confirmDlg(o, cb) {
  openModal({
    title: o.title,
    body: '<p>' + esc(o.msg) + '</p>' + (o.extra || ''),
    foot: '<button class="btn out" data-act="modal-x">' + esc(o.cancel || 'Cancel') + '</button><button class="btn ' + (o.danger ? 'dngs' : 'pri') + '" data-act="dlg-ok" data-primary="1">' + esc(o.ok || 'OK') + '</button>',
    on: { 'dlg-ok': function () { if (o.keep) cb(); else { closeModal(); cb(); } } }
  });
}

/* ---------- forms ---------- */
var fidc = 0;
function fld(o) {
  var id = 'f' + (++fidc) + '_' + o.n, a = ' id="' + id + '" name="' + o.n + '"' + (o.attrs ? ' ' + o.attrs : ''), h;
  h = '<div class="fld' + (o.cls ? ' ' + o.cls : '') + '"><label for="' + id + '">' + esc(o.label) + (o.req ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label>';
  if (o.type === 'select') {
    h += '<select' + a + '>';
    for (var i = 0; i < o.opts.length; i++) {
      var op = o.opts[i], val = (op instanceof Array) ? op[0] : op, lab = (op instanceof Array) ? op[1] : op;
      h += '<option value="' + esc(val) + '"' + (String(val) === String(o.val) ? ' selected' : '') + '>' + esc(lab) + '</option>';
    }
    h += '</select>';
  } else if (o.type === 'textarea') {
    h += '<textarea' + a + ' rows="' + (o.rows || 3) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + esc(o.val || '') + '</textarea>';
  } else {
    var t = o.type || 'text', im = '';
    if (t === 'money' || t === 'dec') { t = 'text'; im = ' inputmode="decimal" autocomplete="off"'; }
    h += '<input type="' + t + '"' + a + im + ' value="' + esc(o.val === undefined || o.val === null ? '' : o.val) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.req ? ' aria-required="true"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + '>';
  }
  if (o.hint) h += '<div class="hint">' + esc(o.hint) + '</div>';
  return h + '<div class="err" data-err="' + o.n + '" role="alert"></div></div>';
}
function fel(root, n) { return $('[name="' + n + '"]', root); }
function fval(root, n) { var el = fel(root, n); if (!el) return ''; return el.type === 'checkbox' ? el.checked : String(el.value).replace(/^\s+|\s+$/g, ''); }
function ferr(root, n, msg) {
  var e = $('[data-err="' + n + '"]', root), el = fel(root, n);
  if (e) e.textContent = msg || '';
  if (el) { if (msg) el.className += ' bad'; else el.className = el.className.replace(/\s*\bbad\b/g, ''); }
}
function validator(root) {
  var errs = $all('[data-err]', root), i;
  for (i = 0; i < errs.length; i++) errs[i].textContent = '';
  var bads = $all('.bad', root);
  for (i = 0; i < bads.length; i++) { if (!bads[i].getAttribute('data-keepbad')) bads[i].className = bads[i].className.replace(/\s*\bbad\b/g, ''); }
  var v = { ok: true };
  v.err = function (n, msg) {
    ferr(root, n, msg);
    if (v.ok) { v.ok = false; var el = fel(root, n); if (el) { try { el.focus(); } catch (e) { } } }
  };
  v.text = function (n, req, msg) { var s = fval(root, n); if (req && !s) v.err(n, msg || 'This field is required.'); return s; };
  v.dec = function (n, dec, o) {
    o = o || {};
    var s = fval(root, n);
    if (s === '') { if (o.req) v.err(n, o.msg || 'This field is required.'); return 0; }
    var x = parseDec(s, dec);
    if (isNaN(x)) { v.err(n, 'Enter a valid number. Minus values are not allowed.'); return 0; }
    if (o.max !== undefined && x > o.max) { v.err(n, o.maxMsg || 'This number is too large.'); return 0; }
    if (o.pos && x <= 0) { v.err(n, o.posMsg || 'Enter a number more than zero.'); return 0; }
    return x;
  };
  v.money = function (n, o) { return v.dec(n, curDec(), extend({ max: MAXMONEY }, o)); };
  v.date = function (n, req) {
    var s = fval(root, n);
    if (!s) { if (req) v.err(n, 'Choose a date.'); return ''; }
    if (!validDate(s)) { v.err(n, 'Enter a valid date.'); return ''; }
    return s;
  };
  return v;
}
function emptyHTML(icon, title, text, btn) {
  return '<div class="empty"><div class="eic">' + ic(icon, 30) + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (btn || '') + '</div>';
}
function badge(kind, text) { return '<span class="bdg ' + kind + '">' + esc(text) + '</span>'; }
function stateBadge(st) {
  return st === 'paid' ? badge('ok', 'Paid') : st === 'partial' ? badge('warn', 'Partly Paid') : st === 'unpaid' ? badge('bad', 'Unpaid') : badge('', 'Cancelled');
}
function initials(n) { var p = String(n || '?').replace(/^\s+|\s+$/g, '').split(/\s+/); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }

/* ---------- theme ---------- */
function hexRgb(h) {
  h = String(h || '').replace('#', '');
  if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
  var n = parseInt(h, 16);
  if (h.length !== 6 || isNaN(n)) return [24, 24, 27];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lum(c) {
  var a = [0, 0, 0];
  for (var i = 0; i < 3; i++) { var v = c[i] / 255; a[i] = v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
}
function mixc(c, to, p) { return [Math.round(c[0] + (to[0] - c[0]) * p), Math.round(c[1] + (to[1] - c[1]) * p), Math.round(c[2] + (to[2] - c[2]) * p)]; }
function brandInk(hex) { return lum(hexRgb(hex)) > 0.42 ? '#10201A' : '#ffffff'; }
function resolvedTheme() {
  var th = S().theme;
  if (th === 'light' || th === 'dark') return th;
  try { return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; } catch (e) { return 'light'; }
}
function applyTheme() {
  var th = resolvedTheme(), root = document.documentElement, rgb = hexRgb(S().brand), p = 0;
  // Default (near-black or legacy violet) accent turns light on dark backgrounds; custom colours are kept.
  var k = rgb.join(',');
  if (k === '139,92,246' || k === '24,24,27') rgb = th === 'dark' ? [244, 244, 245] : [24, 24, 27];
  var tx = rgb;
  root.setAttribute('data-theme', th);
  if (th === 'dark') { while (lum(tx) < 0.3 && p < 1) { p += 0.1; tx = mixc(rgb, [255, 255, 255], p); } }
  else { while (lum(tx) > 0.2 && p < 1) { p += 0.1; tx = mixc(rgb, [0, 0, 0], p); } }
  var st = root.style;
  st.setProperty('--brand', 'rgb(' + rgb.join(',') + ')');
  st.setProperty('--brandd', 'rgb(' + mixc(rgb, [0, 0, 0], lum(rgb) > 0.42 ? 0.1 : 0.26).join(',') + ')');
  st.setProperty('--brandink', lum(rgb) > 0.42 ? '#111113' : '#ffffff');
  st.setProperty('--brandtx', 'rgb(' + tx.join(',') + ')');
  st.setProperty('--brandsoft', 'rgba(' + tx.join(',') + ',' + (th === 'dark' ? '.18' : '.1') + ')');
  var m = $('meta[name=theme-color]');
  if (m) m.setAttribute('content', th === 'dark' ? '#0A0A0B' : '#FAFAF9');
}
function drawIcon(size, img, mask) {
  var cv = document.createElement('canvas'), x, s = S();
  cv.width = cv.height = size;
  x = cv.getContext('2d');
  if (img && img.width > 0 && img.height > 0) {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, size, size);
    var box = size * (mask ? 0.6 : 0.8), sc = Math.min(box / img.width, box / img.height), w = img.width * sc, h = img.height * sc;
    x.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  } else {
    x.fillStyle = s.brand || PRESETS[0]; x.fillRect(0, 0, size, size);
    x.fillStyle = brandInk(s.brand);
    x.font = 'bold ' + Math.round(size * (mask ? 0.44 : 0.58)) + 'px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText((s.bizName || APP.name || 'A').replace(/^\s+/, '').charAt(0).toUpperCase() || 'A', size / 2, size * 0.54);
  }
  return cv.toDataURL('image/png');
}
/* The install details browsers read: app name, brand color and icon. */
function manifestData(pageUrl, i192, i512, i512m) {
  var base = String(pageUrl).split('#')[0].split('?')[0];
  return {
    name: APP.name, short_name: APP.name, id: base, start_url: base, scope: base.replace(/[^\/]*$/, ''), display: 'standalone',
    background_color: '#FAFAF9', theme_color: S().brand || PRESETS[0],
    icons: [{ src: i192, sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: i512, sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: i512m, sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
  };
}
var MANI = { url: '', prompt: null };
function setManifest(i192, i512, i512m) {
  try {
    var U = window.URL || window.webkitURL;
    if (!/^https?:$/.test(window.location.protocol) || !window.Blob || !U || !U.createObjectURL) return;
    var url = U.createObjectURL(new Blob([JSON.stringify(manifestData(window.location.href, i192, i512, i512m))], { type: 'application/manifest+json' }));
    var l = document.getElementById('manifest'), old = MANI.url;
    if (!l) { l = document.createElement('link'); l.id = 'manifest'; l.rel = 'manifest'; l.href = url; document.head.appendChild(l); } else l.href = url;
    MANI.url = url;
    if (old) setTimeout(function () { try { U.revokeObjectURL(old); } catch (e) { } }, 4000);
  } catch (e) { }
}
function setAppIcon() {
  var done = function (img) {
    try {
      var u = drawIcon(180, img, false), a = $('#favicon'), b = $('#touchicon');
      if (a) a.href = u;
      if (b) b.href = u;
      setManifest(drawIcon(192, img, false), drawIcon(512, img, false), drawIcon(512, img, true));
    } catch (e) { }
  };
  try {
    if (S().logo) { var im = new Image(); im.onload = function () { done(im); }; im.onerror = function () { done(null); }; im.src = S().logo; }
    else done(null);
  } catch (e) { done(null); }
}

/* ---------- router ---------- */
var ROUTES = {}, ACT = {}, INP = {}, CHG = {}, LISTS = {}, VS = {}, CURR = { name: 'home', arg: '', arg2: '' }, lastKey = '', ED = null;
function vs(name, def) { if (!VS[name]) VS[name] = clone(def); return VS[name]; }
function parseHash() {
  var p = String(window.location.hash || '').replace(/^#\/?/, '').split('/');
  function dec(s) { try { return decodeURIComponent(s || ''); } catch (e) { return s || ''; } }
  return { name: p[0] || 'home', arg: dec(p[1]), arg2: dec(p[2]) };
}
function go(h, replace) {
  if (window.location.hash === h) { render(true); return; }
  if (replace) { try { window.location.replace(h); return; } catch (e) { } }
  window.location.hash = h;
}
function navLinks() {
  var t = T();
  return (t.f.cases ? [['home', 'Home', 'home', 'Dashboard'], ['cases', 'Cases', 'file'], ['bills', t.bill[1], 'bill'], ['customers', t.cust[1], 'users'], ['items', t.item[1], 'box']] :
    [['home', 'Home', 'home', 'Dashboard'], ['bills', t.bill[1], 'bill'], ['customers', t.cust[1], 'users'], ['items', t.item[1], 'box']]).concat([
    ['quotes', 'Quotations', 'file']], t.f.appts ? [['appts', 'Appointments', 'clock']] : [], t.f.projects ? [['projects', 'Projects', 'file']] : [], [['expenses', 'Expenses', 'wallet'], ['reports', 'Reports', 'chart'], ['settings', 'Settings', 'gear'], ['install', 'Install app', 'down'], ['about', 'About', 'info']
  ], RS && RS.nav ? RS.nav : []);
}
function buildNav() {
  var l = navLinks().filter(function (x) { return !(window.QV && QV.hidden && QV.hidden[x[0]]); }), s = S(), h = '', b = '', i;
  h += '<div class="brand"><div class="lg">' + (s.logo ? '<img src="' + s.logo + '" alt="">' : esc(initials(s.bizName || APP.name).charAt(0))) + '</div><div style="min-width:0"><b>' + esc(s.bizName || '' + APP.name + '') + '</b><small>' + esc(T().name) + '</small></div></div>';
  for (i = 0; i < l.length; i++) h += '<a class="nv" data-nav="' + l[i][0] + '" href="#/' + l[i][0] + '">' + ic(l[i][2]) + '<span>' + esc(l[i][3] || l[i][1]) + '</span></a>';
  h += '<div class="sp"></div><div class="ft">' + esc(APP.name) + ' v' + APP.version + (CFG.tag ? '<br>' + esc(CFG.tag) : '') + '</div>';
  $('#side').innerHTML = h;
  for (i = 0; i < 4; i++) b += '<a data-nav="' + l[i][0] + '" href="#/' + l[i][0] + '"><i class="nb">' + ic(l[i][2], 22) + '</i><span>' + esc(l[i][1]) + '</span></a>';
  b += '<a data-nav="more" href="#/more"><i class="nb">' + ic('menu', 22) + '</i><span>More</span></a>';
  $('#bottom').innerHTML = b;
}
function render(keep) {
  if (!DB) return;
  if (!S().setupDone) { wizShow(); return; }
  var r = parseHash(), def = ROUTES[r.name];
  if (window.QV && QV.hidden && QV.hidden[r.name]) def = null;
  if (!def) { r = { name: 'home', arg: '', arg2: '' }; def = ROUTES.home; }
  var key = r.name + '/' + r.arg + '/' + r.arg2, same = key === lastKey;
  CURR = r;
  if (!def.editor) ED = null;
  var html;
  try { html = def.render(r); }
  catch (e) { handleErr(e); html = emptyHTML('alert', 'This screen could not be shown', 'Your data is safe. Go back to Home and try again.', '<a class="btn pri" href="#/home">Go to Home</a>'); }
  if (html === null) return;
  lastKey = key;
  document.body.className = def.editor ? 'nonav' : '';
  var title = typeof def.title === 'function' ? def.title(r) : def.title;
  $('#ttl').textContent = title;
  document.title = title + ' | ' + APP.name + '';
  var back = typeof def.back === 'function' ? def.back(r) : def.back, bk = $('#bk');
  if (back) { bk.href = back; bk.className = 'bk'; } else bk.className = 'bk hide';
  $('#tact').innerHTML = def.actions ? def.actions(r) : '';
  var tl = $('#tlogo');
  if (tl) {
    if (r.name === 'home') { tl.className = ''; tl.innerHTML = S().logo ? '<img src="' + S().logo + '" alt="">' : esc(initials(S().bizName || APP.name).charAt(0)); }
    else { tl.className = 'hide'; tl.innerHTML = ''; }
  }
  $('#view').innerHTML = html;
  var nav = def.nav || r.name, links = $all('[data-nav]');
  for (var i = 0; i < links.length; i++) {
    var n = links[i].getAttribute('data-nav'), on = n === nav || (n === 'more' && (typeof def.more === 'function' ? def.more() : def.more) && window.innerWidth < 900);
    links[i].className = links[i].className.replace(/\s*\bon\b/g, '') + (on ? ' on' : '');
    if (on) links[i].setAttribute('aria-current', 'page'); else links[i].removeAttribute('aria-current');
  }
  if (!same && !keep) window.scrollTo(0, 0);
  if (def.after) { try { def.after(r); } catch (e2) { handleErr(e2); } }
}
function refresh() { render(true); }
function runAct(name, el, ev) {
  try {
    var top = modals[modals.length - 1], f = (top && top.on[name]) || ACT[name];
    if (f) f(el, ev);
  } catch (e) { handleErr(e); }
}
function bindEvents() {
  document.addEventListener('click', function (ev) {
    var el = closest(ev.target, '[data-act]');
    if (el) { if (el.tagName === 'A' && !el.getAttribute('href')) ev.preventDefault(); runAct(el.getAttribute('data-act'), el, ev); return; }
    if (ev.target && ev.target.className === 'ov' && modals.length) {
      var top = modals[modals.length - 1];
      if (top.el === ev.target && !top.o.sticky) closeModal();
    }
  });
  document.addEventListener('input', function (ev) {
    var el = closest(ev.target, '[data-inp]');
    if (el && INP[el.getAttribute('data-inp')]) { try { INP[el.getAttribute('data-inp')](el, ev); } catch (e) { handleErr(e); } }
  });
  document.addEventListener('change', function (ev) {
    var el = closest(ev.target, '[data-chg]');
    if (el && CHG[el.getAttribute('data-chg')]) { try { CHG[el.getAttribute('data-chg')](el, ev); } catch (e) { handleErr(e); } }
  });
  document.addEventListener('keydown', function (ev) {
    var k = ev.key || ev.keyCode;
    if ((k === 'Tab' || k === 9) && modals.length) {
      var activeModal = modals[modals.length - 1].el;
      var dialog = $('.modal', activeModal);
      var focusable = $all('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', dialog).filter(function (node) { return !!(node.offsetWidth || node.offsetHeight || node.getClientRects().length); });
      if (!focusable.length) { ev.preventDefault(); if (dialog) dialog.focus(); return; }
      var first = focusable[0], last = focusable[focusable.length - 1];
      if (ev.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { ev.preventDefault(); last.focus(); return; }
      if (!ev.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { ev.preventDefault(); first.focus(); return; }
    }
    if (k === 'Escape' || k === 'Esc' || k === 27) {
      if (modals.length && !modals[modals.length - 1].o.sticky) { closeModal(); ev.preventDefault(); }
    } else if ((k === 'Enter' || k === 13 || k === ' ' || k === 32) && ev.target && ev.target.getAttribute && ev.target.getAttribute('data-lbl')) {
      var fi = document.getElementById(ev.target.getAttribute('data-lbl'));
      if (fi) { ev.preventDefault(); fi.click(); }
    } else if (k === 'Enter' || k === 13) {
      var t = ev.target;
      if (!t || t.tagName !== 'INPUT' || t.type === 'checkbox' || t.type === 'file') return;
      var root = modals.length ? modals[modals.length - 1].el : ($('#wiz.on') || null);
      if (!root || !root.contains(t)) return;
      var b = $('[data-primary]', root);
      if (b) { ev.preventDefault(); b.click(); }
    }
  });
  function tipFrom(ev) { var h = closest(ev.target, '.hit'); if (h) chartTip(h); else if (!closest(ev.target, '.chartw')) chartTip(null); }
  document.addEventListener('mouseover', tipFrom);
  document.addEventListener('click', tipFrom);
  document.addEventListener('focusin', function (ev) { keepFieldVisible(ev.target); });
  window.addEventListener('hashchange', function () { closeAllModals(); render(); });
  window.addEventListener('scroll', function () { var t = $('#top'); if (t) t.className = window.pageYOffset > 4 ? 'sc' : ''; });
  window.addEventListener('error', function (ev) { handleErr((ev && ev.error) || (ev && ev.message)); if (ev && ev.preventDefault) ev.preventDefault(); });
  window.addEventListener('unhandledrejection', function (ev) { handleErr(ev && ev.reason); if (ev && ev.preventDefault) ev.preventDefault(); });
  window.addEventListener('beforeinstallprompt', function (ev) {
    try { ev.preventDefault(); MANI.prompt = ev; if (CURR.name === 'install' && DB && S().setupDone) refresh(); } catch (e) { }
  });
  window.addEventListener('appinstalled', function () { MANI.prompt = null; toast(APP.name + ' is installed.'); if (CURR.name === 'install') refresh(); });
  window.addEventListener('pagehide', function () { Store.flush(); });
  window.addEventListener('storage', function (ev) {
    if (!ev || ev.key !== CFG.rev || otherTab) return;
    otherTab = true;
    closeAllModals();
    openModal({
      title: '' + APP.name + ' is open in another tab', sticky: true,
      body: '<p>Your data was changed in another tab or window. Reload this one to see the latest data and keep the numbers correct.</p>',
      foot: '<button class="btn pri" data-act="tab-reload" data-primary="1">Reload now</button>',
      on: { 'tab-reload': function () { window.location.reload(); } }
    });
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') Store.flush(); });
  try {
    var mq = window.matchMedia('(prefers-color-scheme: dark)'), fn = function () { if (DB && S().theme === 'system') applyTheme(); };
    if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn);
  } catch (e) { }
}
/* ---------- chart tooltip ---------- */
function chartTip(hit) {
  var tips = $all('.ctip.on'), i;
  for (i = 0; i < tips.length; i++) tips[i].className = 'ctip';
  var hov = $all('.chart .bar.hov');
  for (i = 0; i < hov.length; i++) hov[i].setAttribute('class', 'bar');
  var charts = $all('.chart.hasl');
  for (i = 0; i < charts.length; i++) charts[i].setAttribute('class', 'chart');
  if (!hit) return;
  var w = closest(hit, '.chartw'), tip = w && $('.ctip', w);
  if (!tip) return;
  tip.innerHTML = '<b class="num">' + esc(hit.getAttribute('data-v')) + '</b>' + esc(hit.getAttribute('data-t'));
  tip.style.left = Math.max(14, Math.min(86, parseFloat(hit.getAttribute('data-x')) || 50)) + '%';
  tip.className = 'ctip on';
  var bar = $('.bar[data-i="' + hit.getAttribute('data-i') + '"]', w), svg = $('.chart', w);
  if (bar) bar.setAttribute('class', 'bar hov');
  if (svg) svg.setAttribute('class', 'chart hasl');
}

/* ---------- layout guards: hosting badge (Netlify) and the on-screen keyboard ---------- */
/* How much room to keep free at the bottom so nothing sits under a fixed bottom badge. 0 when there is no badge. */
function badgeReserve(rect, vw, vh) {
  if (!rect || !(rect.width > 1) || !(rect.height > 1)) return 0;
  if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) return 0;
  if (rect.top < vh * 0.5) return 0;
  return Math.max(0, Math.min(Math.round(vh - rect.top) + 8, 160));
}
var badgeTimer = null, lastBadge = -1, badgeEl = null, badgeMo = null;
function checkBadge() {
  var r = 0, el = null;
  try {
    el = document.getElementById('nl-badge-frame');
    if (el) {
      var cs = window.getComputedStyle(el);
      if (cs.display !== 'none' && cs.visibility !== 'hidden') r = badgeReserve(el.getBoundingClientRect(), window.innerWidth, window.innerHeight);
      if (el !== badgeEl && badgeMo) { badgeEl = el; badgeMo.observe(el, { attributes: true }); if (el.addEventListener) el.addEventListener('load', queueBadge); }
    }
  } catch (e) { r = 0; }
  if (r !== lastBadge) {
    lastBadge = r;
    var root = document.documentElement;
    root.style.setProperty('--badge', r + 'px');
    root.className = root.className.replace(/\s*\bhasbadge\b/g, '') + (r ? ' hasbadge' : '');
  }
}
function queueBadge() { if (badgeTimer) return; badgeTimer = setTimeout(function () { badgeTimer = null; checkBadge(); }, 100); }
function watchBadge() {
  try {
    if (window.MutationObserver) {
      badgeMo = new MutationObserver(queueBadge);
      badgeMo.observe(document.documentElement, { childList: true });
      badgeMo.observe(document.body, { childList: true });
    }
  } catch (e) { badgeMo = null; }
  checkBadge();
  window.addEventListener('resize', queueBadge);
  window.addEventListener('load', queueBadge);
  var n = 0, iv = setInterval(function () { checkBadge(); if (++n >= 12) clearInterval(iv); }, 1500);
}
var KB = { open: false, base: 0 };
function isField(el) { return !!el && el.nodeType === 1 && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|file|color|button|submit)$/.test(el.type))); }
function updateKeyboard() {
  var vv = window.visualViewport, root = document.documentElement, ih = window.innerHeight, kb = 0, zoomed = false;
  if (ih > KB.base) KB.base = ih;
  if (vv) {
    zoomed = !!vv.scale && Math.abs(vv.scale - 1) > 0.05;
    if (!zoomed) kb = Math.max(0, Math.round(ih - vv.height - vv.offsetTop));
  }
  if (kb < 80) kb = 0;
  var typing = isField(document.activeElement) && document.activeElement.tagName !== 'SELECT';
  var open = kb > 0 || (typing && IS_TOUCH && KB.base - ih > 120);
  root.style.setProperty('--kb', kb + 'px');
  if (vv && !zoomed && kb > 0) { root.style.setProperty('--vvh', Math.round(vv.height) + 'px'); root.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px'); }
  else { root.style.removeProperty('--vvh'); root.style.removeProperty('--vvt'); }
  if (open !== KB.open) { KB.open = open; root.className = root.className.replace(/\s*\bkb\b/g, '') + (open ? ' kb' : ''); }
}
function keepFieldVisible(el) {
  if (!isField(el)) return;
  var go = function () {
    try {
      updateKeyboard();
      if (document.activeElement !== el || !KB.open) return;
      var vv = window.visualViewport, top = vv ? vv.offsetTop : 0, h = vv ? vv.height : window.innerHeight, r = el.getBoundingClientRect();
      var mb = closest(el, '.mb'), hi, lo;
      if (mb) { var mr = mb.getBoundingClientRect(); hi = Math.max(mr.top, top) + 8; lo = Math.min(mr.bottom, top + h) - 8; }
      else { var bar = $('.edbar') || $('.savebar'); hi = top + 68; lo = top + h - (bar ? bar.offsetHeight + 14 : 16); }
      if (r.top >= hi && r.bottom <= lo) return;
      var delta = (r.top + r.height / 2) - (hi + lo) / 2;
      if (mb) mb.scrollTop += delta; else window.scrollBy(0, delta);
    } catch (e) { }
  };
  setTimeout(go, 320); setTimeout(go, 700);
}
function watchKeyboard() {
  var vv = window.visualViewport, t = null;
  var later = function () { if (t) clearTimeout(t); t = setTimeout(updateKeyboard, 60); };
  try { if (vv) { vv.addEventListener('resize', updateKeyboard); vv.addEventListener('scroll', updateKeyboard); } } catch (e) { }
  window.addEventListener('resize', later);
  window.addEventListener('orientationchange', function () { KB.base = 0; later(); });
  document.addEventListener('focusin', later);
  document.addEventListener('focusout', later);
  updateKeyboard();
}
ACT['modal-x'] = function () { closeModal(); };
ACT.more = function (el) {
  var v = el.getAttribute('data-view');
  if (VS[v]) VS[v].n = (VS[v].n || 50) + 50;
  var box = $('#list');
  if (box && LISTS[v]) box.innerHTML = LISTS[v](); else refresh();
};
ACT.filter = function (el) {
  var v = el.getAttribute('data-view');
  if (!VS[v]) VS[v] = {};
  VS[v].f = el.getAttribute('data-f'); VS[v].n = 50;
  refresh();
};
INP.search = debounce(function (el) {
  var v = el.getAttribute('data-view');
  if (!VS[v]) VS[v] = {};
  VS[v].q = el.value; VS[v].n = 50;
  var box = $('#list');
  if (box && LISTS[v]) box.innerHTML = LISTS[v]();
}, 180);
function searchBox(view, ph) {
  var q = (VS[view] && VS[view].q) || '';
  return '<div class="srch">' + ic('search', 18) + '<input type="search" data-inp="search" data-view="' + view + '" value="' + esc(q) + '" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" autocomplete="off"></div>';
}
function chipsHTML(view, list, cur) {
  var h = '<div class="chips" role="tablist">';
  for (var i = 0; i < list.length; i++) h += '<button class="chip' + (list[i][0] === cur ? ' on' : '') + '" data-act="filter" data-view="' + view + '" data-f="' + list[i][0] + '">' + esc(list[i][1]) + '</button>';
  return h + '</div>';
}
function moreBtn(view, total, shown) {
  return total > shown ? '<button class="more" data-act="more" data-view="' + view + '">Show more (' + (total - shown) + ' more)</button>' : '';
}

/* ---------- files, sharing ---------- */
function download(name, text, mime) {
  try {
    var blob = new Blob([text], { type: mime + ';charset=utf-8' });
    if (window.navigator.msSaveBlob) { window.navigator.msSaveBlob(blob, name); return true; }
    var url = (window.URL || window.webkitURL).createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { document.body.removeChild(a); (window.URL || window.webkitURL).revokeObjectURL(url); } catch (e) { } }, 2000);
    return true;
  } catch (e) {
    try { window.open('data:' + mime + ';charset=utf-8,' + encodeURIComponent(text), '_blank'); return true; } catch (e2) { return false; }
  }
}
function csvCell(v) { v = (v === null || v === undefined) ? '' : String(v); if (/^[=+\-@\t\r]/.test(v) && isNaN(Number(v))) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function toCSV(rows) {
  var out = [];
  for (var i = 0; i < rows.length; i++) { var r = []; for (var j = 0; j < rows[i].length; j++) r.push(csvCell(rows[i][j])); out.push(r.join(',')); }
  return '﻿' + out.join('\r\n');
}
function exportCSV(name, rows) {
  if (rows.length < 2) { toast('Nothing to export yet.'); return; }
  if (download(CFG.file + '-' + name + '-' + today() + '.csv', toCSV(rows), 'text/csv')) toast('CSV file downloaded.');
  else toast('This browser could not download the file.', 'bad');
}
function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { }, function () { }); return true; }
  } catch (e) { }
  try {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select();
    var ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e2) { return false; }
}
function openWhatsApp(phone, text) {
  var num = normPhone(phone, S().cc);
  var url = 'https://wa.me/' + num + '?text=' + encodeURIComponent(text);
  try { var w = window.open(url, '_blank'); if (!w) window.location.href = url; } catch (e) { window.location.href = url; }
  if (phone && !num) toast('The phone number looks wrong, so WhatsApp opened without a number.');
}
function shareText(title, text) {
  try {
    if (navigator.share) {
      navigator.share({ title: title, text: text }).then(function () { }, function () { });
      return;
    }
  } catch (e) { }
  if (copyText(text)) toast('Copied. Paste it in any app to share.');
  else toast('Sharing is not available in this browser.', 'bad');
}
/* ---------- shared bits ---------- */
function hasDemo() {
  for (var i = 0; i < COLLS.length; i++) { var a = DB[COLLS[i]]; for (var j = 0; j < a.length; j++) { if (a[j].demo) return true; } }
  return false;
}
function hasReal() {
  var cs = ['invoices', 'customers', 'items', 'expenses', 'quotations', 'cases'];
  for (var i = 0; i < cs.length; i++) { var a = DB[cs[i]]; for (var j = 0; j < a.length; j++) { if (!a[j].demo) return true; } }
  return false;
}
function addBtn(act, label) { return '<button class="btn pri sml dsk" data-act="' + act + '">' + ic('plus', 16) + esc(label) + '</button>'; }
function fab(act, label) { return '<button class="fab" data-act="' + act + '">' + ic('plus', 20) + esc(label) + '</button>'; }
function listCard(title, link, rows, emptyText) {
  return '<div class="card flat"><div class="hd"><h3>' + esc(title) + '</h3>' + (link || '') + '</div>' +
    (rows ? '<div class="rows" style="border-top:0">' + rows + '</div>' : '<p class="mu sm" style="padding:0 16px 16px">' + esc(emptyText) + '</p>') + '</div>';
}
function billIcon(inv) {
  var st = invState(inv);
  if (st === 'cancelled') return ['neu', 'x'];
  if (isOverdue(inv)) return ['bad', 'alert'];
  if (st === 'paid') return ['ok', 'check'];
  if (st === 'partial') return ['warn', 'cash'];
  return ['bad', 'clock'];
}
function billRow(inv) {
  var st = invState(inv), t = invTotals(inv), od = isOverdue(inv), sub = esc(inv.number) + ', ' + fdate(inv.date), bi = billIcon(inv);
  if (flowOf()) { if (inv.status !== 'cancelled') sub += ', ' + esc(flowStatus(inv)); else if (inv.orderStatus === 'Returned') sub += ', Returned'; }
  if (T().f.order && inv.orderType) sub += ', ' + esc(inv.orderType) + (inv.tableNo ? ' T' + esc(inv.tableNo) : '');
  return '<a class="row" href="#/bill/' + inv.id + '"><div class="av ' + bi[0] + '">' + ic(bi[1], 20) + '</div><div class="rm"><div class="rt">' + esc(inv.customerName || 'Walk-in customer') + '</div><div class="rs">' + sub + '</div></div>' +
    '<div class="rr"><div class="ra num"' + (st === 'cancelled' ? ' style="text-decoration:line-through;opacity:.6"' : '') + '>' + money(t.total) + '</div><div class="rb">' + (od ? badge('bad', 'Overdue') : stateBadge(st)) + '</div></div></a>';
}
function chartHTML(days) {
  var t = today(), from = addDays(t, -(days - 1)), m = salesByDay(from, t), max = 0, tot = 0, vals = [], i;
  for (i = 0; i < days; i++) { var d = addDays(from, i), v = m[d] || 0; vals.push([d, v]); if (v > max) max = v; tot += v; }
  var small = window.innerWidth < 700, W = small ? 340 : 700, H = small ? 160 : 200, pb = 22, pt = 14, cw = W / days, bw = Math.max(4, Math.min(46, cw * (days > 10 ? 0.62 : 0.5))), ph = H - pb - pt;
  var s = '<div class="chartw"><div class="ctip" aria-hidden="true"></div><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sales for the last ' + days + ' days. Total ' + esc(money(tot)) + '."><line class="g" x1="0" y1="' + pt + '" x2="' + W + '" y2="' + pt + '"/><line class="g" x1="0" y1="' + (pt + ph / 2).toFixed(1) + '" x2="' + W + '" y2="' + (pt + ph / 2).toFixed(1) + '"/><line x1="0" y1="' + (H - pb) + '" x2="' + W + '" y2="' + (H - pb) + '"/>';
  if (max > 0) s += '<text x="2" y="' + (pt - 4) + '">' + esc(money(max)) + '</text>';
  var hits = '';
  for (i = 0; i < days; i++) {
    var val = vals[i][1], bh = max ? Math.max(val > 0 ? 3 : 0, ph * val / max) : 0, x = i * cw + (cw - bw) / 2, dt = pdate(vals[i][0]);
    if (bh > 0) s += '<rect class="bar" data-i="' + i + '" x="' + x.toFixed(1) + '" y="' + (H - pb - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="' + Math.min(6, bw / 2).toFixed(1) + '"/>';
    var lab = days <= 7 ? DAYS[dt.getDay()] : ((days - 1 - i) % 5 === 0 ? String(dt.getDate()) : '');
    if (lab) s += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + lab + '</text>';
    hits += '<rect class="hit" data-i="' + i + '" data-x="' + (100 * (i + 0.5) / days).toFixed(1) + '" data-v="' + esc(money(val)) + '" data-t="' + esc(DAYS[dt.getDay()] + ', ' + fdate(vals[i][0])) + '" x="' + (i * cw).toFixed(1) + '" y="0" width="' + cw.toFixed(1) + '" height="' + (H - pb) + '"><title>' + esc(fdate(vals[i][0]) + ': ' + money(val)) + '</title></rect>';
  }
  return { svg: s + hits + '</svg></div>', total: tot };
}
function trendHTML(cur, prev, goodUp, label) {
  var t = trendOf(cur, prev);
  if (t.dir === 'none') return '<span>' + esc(label) + '</span>';
  if (t.dir === 'flat') return '<span class="trd">Same</span><span>' + esc(label) + '</span>';
  var up = t.dir === 'up';
  return '<span class="trd ' + (up === goodUp ? 'good' : 'poor') + '">' + ic(up ? 'tup' : 'tdn', 12) + (t.pct === null ? (up ? 'Up' : 'Down') : t.pct + '%') + '</span><span>' + esc(label) + '</span>';
}

/* ---------- dashboard ---------- */
ROUTES.home = {
  title: function () { return S().bizName || '' + APP.name + ''; },
  render: function () {
    var t = today(), ms = monthStart(t), me = monthEnd(t), rd = report(t, t), rm = report(ms, me), st = S(), ty = T(), v = vs('home', { days: 7 }), h = '', i;
    var any = DB.invoices.length || DB.customers.length || DB.items.length || DB.expenses.length || DB.cases.length;
    if (window.QVSync && window.QVSync.status().state === 'offline') h += '<div class="ban info"><div class="gr">You are offline. Your work is saved on this device and will sync automatically when you reconnect.</div></div>';
    if (window.QV && window.QV.readOnly) h += '<div class="ban info"><div class="gr">You have read-only access to this workspace.</div></div>';
    if (Store.mode() === 'local') h += '<div class="ban info"><div class="gr">Basic storage mode: this browser blocks the main database, so ' + APP.name + ' is using simple storage with less space. Please back up often.</div></div>';
    if (Store.mode() === 'memory') h += '<div class="ban"><div class="gr">This browser blocks storage (private mode). Your data will be lost when you close this page, so download a backup before you leave.</div><button class="btn sml" data-act="backup">Backup</button></div>';
    if (hasDemo()) h += '<div class="ban info"><div class="gr">Demo data is loaded so you can explore the app.</div><button class="btn sml" data-act="demo-clear">Clear Demo Data</button></div>';
    if (hasReal() && (!st.lastBackupAt || daysBetween(dstr(new Date(st.lastBackupAt)), t) >= 7))
      h += '<div class="ban"><div class="gr">' + (st.lastBackupAt ? 'Your last backup was ' + agoText(st.lastBackupAt) + '.' : 'You have not made a backup yet.') + ' A backup keeps your data safe if this phone is lost.</div><button class="btn sml" data-act="backup">Backup Now</button></div>';
    var yd = addDays(t, -1), ry = report(yd, yd), tt = trendOf(rd.sales, ry.sales), pm = prevMonthSameDays(t), rmt = report(ms, t), rpm = report(pm[0], pm[1]), nd = debtors().length;
    var chip = tt.dir === 'none' ? '' : '<span class="trd">' + (tt.dir === 'flat' ? 'Same as yesterday' : ic(tt.dir === 'up' ? 'tup' : 'tdn', 12) + (tt.pct === null ? (tt.dir === 'up' ? 'Up' : 'Down') : tt.pct + '%') + ' vs yesterday') + '</span>';
    h += '<section class="hero' + (brandInk(st.brand) === '#ffffff' ? '' : ' dk') + '" aria-label="Today’s business summary"><div class="hrow"><span class="lb">' + (ty.f.cases === 'law' ? 'Fees billed today' : 'Today\'s sales') + '</span>' + chip + '</div><div class="big num">' + money(rd.sales) + '</div><div class="hsub">' + rd.count + ' ' + lc(rd.count === 1 ? ty.bill[0] : ty.bill[1]) + ' today, ' + money(rd.received) + ' received</div><div class="qa">' +
      (ty.f.cases ? '<button class="main" data-act="case-new">' + ic('plus', 18) + 'New Case</button>' : '<button class="main" data-act="new-bill">' + ic('plus', 18) + 'New ' + esc(ty.bill[0]) + '</button>') + '<button data-act="recv">' + ic('cash', 18) + 'Receive Payment</button><button data-act="exp-new">' + ic('wallet', 18) + 'Add Expense</button></div></section>';
    h += '<section class="stats" aria-label="Key business metrics">' +
      '<a class="st" href="#/reports"><div class="sti">' + ic('chart', 19) + '</div><div class="lb">This month\'s sales</div><div class="v num">' + money(rm.sales) + '</div><div class="s">' + trendHTML(rmt.sales, rpm.sales, true, 'vs last month') + '</div></a>' +
      '<a class="st" href="#/customers"><div class="sti w">' + ic('users', 19) + '</div><div class="lb">To receive</div><div class="v num warnc">' + money(totalOwed()) + '</div><div class="s"><span>Credit / Udhaar, ' + nd + ' ' + lc(nd === 1 ? ty.cust[0] : ty.cust[1]) + '</span></div></a>' +
      '<a class="st" href="#/expenses"><div class="sti n">' + ic('wallet', 19) + '</div><div class="lb">Expenses this month</div><div class="v num">' + money(rm.expenses) + '</div><div class="s">' + trendHTML(rmt.expenses, rpm.expenses, false, 'vs last month') + '</div></a>' +
      '<a class="st" href="#/reports"><div class="sti g">' + ic('bolt', 19) + '</div><div class="lb">Profit this month</div><div class="v num ' + (rm.profit < 0 ? 'badc' : 'okc') + '">' + money(rm.profit) + '</div><div class="s">' + trendHTML(rmt.profit, rpm.profit, true, 'vs last month') + '</div></a></section>';
    if (!any) {
      h += '<div class="card">' + emptyHTML(ty.f.cases ? 'file' : 'bill', 'Welcome to ' + APP.name + '', 'Create your first ' + (ty.f.cases ? 'case' : lc(ty.bill[0])) + ', or load demo data to see how everything works.',
        '<div class="acts" style="justify-content:center">' + (ty.f.cases ? '<button class="btn pri" data-act="case-new">New Case</button>' : '<button class="btn pri" data-act="new-bill">New ' + esc(ty.bill[0]) + '</button>') + '<button class="btn out" data-act="demo-load">Load Demo Data</button></div>') + '</div>';
      return h;
    }
    var ch = chartHTML(v.days);
    h += '<section class="card home-sales" aria-label="Sales trend"><div class="hd"><div><h3 style="margin:0">Sales</h3><div class="mu sm num">' + money(ch.total) + ' in the last ' + v.days + ' days</div></div>' +
      '<div class="seg" style="width:176px"><button class="' + (v.days === 7 ? 'on' : '') + '" data-act="chart-days" data-d="7">7 days</button><button class="' + (v.days === 30 ? 'on' : '') + '" data-act="chart-days" data-d="30">30 days</button></div></div>' + ch.svg + '</section>';
    var tc = typeCards(), fw = feeWords();
    h += tc.top + '<div class="cols home-columns"><section class="home-column home-primary" aria-label="Business activity">' + tc.body;
    if (ty.f.fees) {
      var dbt = debtors(), fr = '';
      for (i = 0; i < Math.min(5, dbt.length); i++) fr += '<a class="row" href="#/customer/' + dbt[i].c.id + '"><div class="av">' + esc(initials(dbt[i].c.name)) + '</div><div class="rm"><div class="rt">' + esc(dbt[i].c.name) + '</div></div><div class="rr"><div class="ra num badc">' + money(dbt[i].bal) + '</div></div></a>';
      h += listCard(fw.due, '<button class="btn sml pri" data-act="gen-fees">' + esc(fw.gen) + '</button>', fr, 'Nothing is due. Use the button to create this month\'s ' + fw.one + 's for every active ' + lc(ty.cust[0]) + ' in one tap.');
    }
    if (ty.f.delivery) {
      var po = [], pr = '';
      for (i = 0; i < DB.invoices.length; i++) { var o = DB.invoices[i]; if (o.status !== 'cancelled' && (o.orderStatus || 'Pending') !== 'Delivered') po.push(o); }
      po.sort(function (a, b) { var x = a.deliveryDate || '9', y = b.deliveryDate || '9'; return x < y ? -1 : x > y ? 1 : 0; });
      for (i = 0; i < Math.min(5, po.length); i++) pr += '<a class="row" href="#/bill/' + po[i].id + '"><div class="av info">' + ic('box', 20) + '</div><div class="rm"><div class="rt">' + esc(po[i].customerName || 'Walk-in customer') + '</div><div class="rs">' + esc(po[i].number) + (po[i].deliveryDate ? ', deliver ' + fdate(po[i].deliveryDate) : '') + '</div></div><div class="rr">' + badge(po[i].orderStatus === 'Ready' ? 'info' : 'warn', po[i].orderStatus || 'Pending') + '</div></a>';
      h += listCard('Orders to deliver', po.length > 5 ? '<a class="lnk sm" href="#/bills">See all</a>' : '', pr, 'No pending orders.');
    }
    var od = [], odr = '';
    for (i = 0; i < DB.invoices.length; i++) { if (isOverdue(DB.invoices[i])) od.push(DB.invoices[i]); }
    od.sort(function (a, b) { return a.dueDate < b.dueDate ? -1 : 1; });
    for (i = 0; i < Math.min(5, od.length); i++) odr += '<a class="row" href="#/bill/' + od[i].id + '"><div class="av bad">' + ic('alert', 20) + '</div><div class="rm"><div class="rt">' + esc(od[i].customerName) + '</div><div class="rs">' + esc(od[i].number) + ', due ' + fdate(od[i].dueDate) + '</div></div><div class="rr"><div class="ra num badc">' + money(invBalance(od[i])) + '</div></div></a>';
    h += listCard('Overdue ' + lc(ty.bill[1]), od.length > 5 ? '<button class="lnk sm" data-act="filter" data-view="bills" data-f="overdue" data-go="1">See all ' + od.length + '</button>' : '', odr, 'Nothing is overdue.');
    h += '</section><section class="home-column home-secondary" aria-label="Business summaries">';
    var tracked = false;
    for (i = 0; i < DB.items.length; i++) { if (DB.items[i].track) { tracked = true; break; } }
    if (tracked) {
      var ls = lowStock(), lr = '';
      for (i = 0; i < Math.min(5, ls.length); i++) lr += '<a class="row" href="#/item/' + ls[i].id + '"><div class="av warn">' + ic('box', 20) + '</div><div class="rm"><div class="rt">' + esc(ls[i].name) + '</div><div class="rs">Low-stock level: ' + fmtQty(ls[i].lowLevel) + '</div></div><div class="rr">' + badge(stockOf(ls[i].id) <= 0 ? 'bad' : 'warn', fmtQty(stockOf(ls[i].id)) + ' ' + (ls[i].unit || '') + ' left') + '</div></a>';
      h += listCard('Low stock', ls.length > 5 ? '<button class="lnk sm" data-act="filter" data-view="items" data-f="low" data-go="1">See all ' + ls.length + '</button>' : '', lr, 'All stock levels are fine.');
    }
    var tcu = mapList(rm.custs, 'amount'), tr = '', n = 0;
    for (i = 0; i < tcu.length && n < 5; i++) {
      if (!tcu[i].id) continue;
      n++;
      tr += '<a class="row" href="#/customer/' + tcu[i].id + '"><div class="av">' + esc(initials(tcu[i].name)) + '</div><div class="rm"><div class="rt">' + esc(tcu[i].name) + '</div><div class="rs">' + tcu[i].count + ' ' + lc(tcu[i].count === 1 ? ty.bill[0] : ty.bill[1]) + ' this month</div></div><div class="rr"><div class="ra num">' + money(tcu[i].amount) + '</div></div></a>';
    }
    h += listCard('Top ' + lc(ty.cust[1]) + ' this month', '', tr, 'No sales to saved ' + lc(ty.cust[1]) + ' yet this month.');
    h += '</section></div><p class="mu sm c" style="margin-top:6px">Last backup: ' + agoText(st.lastBackupAt) + '</p>';
    return h;
  }
};
ACT['chart-days'] = function (el) { vs('home', { days: 7 }).days = +el.getAttribute('data-d'); refresh(); };
ACT['new-bill'] = function () { go('#/bill-edit/new'); };
var _filter = ACT.filter;
ACT.filter = function (el) {
  _filter(el);
  if (el.getAttribute('data-go')) go('#/' + el.getAttribute('data-view'));
};

/* ---------- bills ---------- */
function billMatch(inv, f) {
  if (f === 'all') return true;
  if (f === 'overdue') return isOverdue(inv);
  var fl = flowOf();
  if (f === 'Returned') return inv.status === 'cancelled' && inv.orderStatus === 'Returned';
  if (fl && fl.list.indexOf(f) >= 0) return inv.status !== 'cancelled' && flowStatus(inv) === f;
  return invState(inv) === f;
}
LISTS.bills = function () {
  var v = vs('bills', { q: '', f: 'all', n: 50 }), q = lc(v.q).replace(/^\s+|\s+$/g, ''), arr = [], ty = T(), i;
  for (i = 0; i < DB.invoices.length; i++) {
    var inv = DB.invoices[i];
    if (!billMatch(inv, v.f || 'all')) continue;
    if (q && lc(inv.number).indexOf(q) < 0 && lc(inv.customerName).indexOf(q) < 0) continue;
    arr.push(inv);
  }
  if (!arr.length) {
    if (!DB.invoices.length) return '<div class="card">' + emptyHTML('bill', 'No ' + lc(ty.bill[1]) + ' yet', 'Create your first ' + lc(ty.bill[0]) + '. It takes less than a minute.', '<button class="btn pri" data-act="new-bill">New ' + esc(ty.bill[0]) + '</button>') + '</div>';
    return '<div class="card">' + emptyHTML('search', 'Nothing found', 'No ' + lc(ty.bill[1]) + ' match this search or filter.') + '</div>';
  }
  arr.sort(function (a, b) { return a.date > b.date ? -1 : a.date < b.date ? 1 : (b.createdAt || 0) - (a.createdAt || 0); });
  var h = '', n = Math.min(arr.length, v.n || 50);
  for (i = 0; i < n; i++) h += billRow(arr[i]);
  return '<div class="card flat"><div class="rows">' + h + '</div>' + moreBtn('bills', arr.length, n) + '</div>';
};
ROUTES.bills = {
  title: function () { return T().bill[1]; },
  actions: function () { return addBtn('new-bill', 'New ' + T().bill[0]); },
  render: function () {
    var v = vs('bills', { q: '', f: 'all', n: 50 }), ty = T();
    var chips = [['all', 'All'], ['unpaid', 'Unpaid'], ['partial', 'Partly Paid'], ['paid', 'Paid'], ['overdue', 'Overdue']];
    var fl = flowOf(), fi;
    if (fl) { for (fi = 0; fi < fl.list.length; fi++) chips.push([fl.list[fi], fl.list[fi]]); }
    if (ty.f.ship) chips.push(['Returned', 'Returned']);
    chips.push(['cancelled', 'Cancelled']);
    return '<div class="tools">' + searchBox('bills', 'Search by number or ' + lc(ty.cust[0])) + '</div>' + chipsHTML('bills', chips, v.f || 'all') +
      '<div id="list">' + LISTS.bills() + '</div>' + fab('new-bill', 'New ' + ty.bill[0]);
  }
};
ROUTES.bill = {
  nav: 'bills', back: '#/bills',
  title: function (r) { var inv = getRec('invoices', r.arg); return inv ? inv.number : T().bill[0]; },
  render: function (r) {
    var inv = getRec('invoices', r.arg), ty = T(), i;
    if (!inv) return '<div class="card">' + emptyHTML('bill', 'Not found', 'This ' + lc(ty.bill[0]) + ' does not exist. It may have been deleted.', '<a class="btn pri" href="#/bills">Back to ' + lc(ty.bill[1]) + '</a>') + '</div>';
    var t = invTotals(inv), paid = invPaid(inv), bal = invBalance(inv), st = invState(inv), cu = getRec('customers', inv.customerId), h = '';
    if (st === 'cancelled') h += '<div class="ban"><div class="gr">Cancelled' + (inv.cancelReason ? ': ' + esc(inv.cancelReason) : '') + '. Stock and balances were reversed.</div></div>';
    h += '<div class="card"><div class="hd"><div style="min-width:0"><h3 style="margin:0;font-size:18px">' + (cu ? '<a class="lnk" href="#/customer/' + cu.id + '">' + esc(inv.customerName) + '</a>' : esc(inv.customerName || 'Walk-in customer')) + '</h3><div class="mu sm">' + esc(inv.number) + ', ' + fdate(inv.date) + '</div></div><div>' + (isOverdue(inv) ? badge('bad', 'Overdue') + ' ' : '') + stateBadge(st) + '</div></div>';
    if (inv.dueDate) h += '<div class="kv"><span>Due date</span><span>' + fdate(inv.dueDate) + '</span></div>';
    if (inv.project) h += '<div class="kv"><span>Project</span><span>' + esc(inv.project) + '</span></div>';
    if (inv.orderType && ty.f.order) h += '<div class="kv"><span>Order</span><span>' + esc(inv.orderType) + (inv.tableNo ? ', table ' + esc(inv.tableNo) : '') + '</span></div>';
    if (inv.feeMonth) h += '<div class="kv"><span>' + (ty.f.projects ? 'Retainer month' : 'Fee month') + '</span><span>' + MONTHS_L[+inv.feeMonth.split('-')[1] - 1] + ' ' + inv.feeMonth.split('-')[0] + '</span></div>';
    h += billInfoHTML(inv, st) + caseBillHTML(inv);
    if (inv.visitNotes) h += '<div class="lbl" style="margin-top:10px">Visit notes</div><p style="white-space:pre-wrap">' + esc(inv.visitNotes) + '</p>';
    h += '<div class="kv tot"><span>Total</span><span class="num">' + money(t.total) + '</span></div>';
    if (st !== 'cancelled') h += '<div class="kv"><span>Paid</span><span class="num okc">' + money(paid) + '</span></div><div class="kv"><span>' + (inv.payType === 'cod' && ty.f.ship ? 'Balance (COD pending)' : 'Balance (Credit / Udhaar)') + '</span><span class="num b ' + (bal > 0 ? 'badc' : '') + '">' + money(bal) + '</span></div>';
    h += '</div><div class="card"><div class="acts">';
    if (bal > 0) h += '<button class="btn pri" data-act="pay" data-inv="' + inv.id + '">' + ic('cash', 18) + (inv.payType === 'cod' && ty.f.ship ? 'Receive COD Payment' : 'Receive Payment') + '</button>';
    h += billActsHTML(inv, st) + '<button class="btn" data-act="wa-bill">' + ic('chat', 18) + 'Send on WhatsApp</button><button class="btn" data-act="share-bill">' + ic('share', 18) + 'Share</button><button class="btn" data-act="print-doc" data-kind="inv">' + ic('print', 18) + 'Print / PDF</button>';
    if (bal > 0) h += '<button class="btn" data-act="wa-remind" data-inv="' + inv.id + '">' + ic('chat', 18) + 'Send Reminder</button>';
    if (st !== 'cancelled') {
      h += '<a class="btn out" href="#/bill-edit/' + inv.id + '">' + ic('edit', 18) + 'Edit</a><button class="btn out" data-act="bill-cancel">Cancel ' + esc(lc(ty.bill[0])) + '</button>';
      if (paid <= 0) h += '<button class="btn dng" data-act="bill-del">' + ic('trash', 18) + 'Delete</button>';
    }
    h += '</div></div><div class="card flat"><div class="hd"><h3>Items</h3></div><div class="rows" style="border-top:0">';
    for (i = 0; i < inv.lines.length; i++) {
      var l = inv.lines[i], a = lineAmounts(l);
      h += '<div class="row"><div class="rm"><div class="rt">' + esc(l.name) + '</div><div class="rs num">' + fmtQty(l.qty) + (l.unit ? ' ' + esc(l.unit) : '') + ' x ' + money(l.price) + (a.disc ? ', discount ' + money(a.disc) : '') + '</div></div><div class="rr"><div class="ra num">' + money(a.total) + '</div></div></div>';
    }
    h += '</div><div style="padding:6px 16px 14px;border-top:1px solid var(--ln)"><div class="kv"><span>Subtotal</span><span class="num">' + money(t.subtotal) + '</span></div>';
    if (t.discount) h += '<div class="kv"><span>Discount' + (inv.discType === 'pct' ? ' (' + fmtPct(inv.discVal) + '%)' : '') + '</span><span class="num">-' + money(t.discount) + '</span></div>';
    if (t.tax) h += '<div class="kv"><span>Tax (' + fmtPct(inv.taxBp) + '%)</span><span class="num">' + money(t.tax) + '</span></div>';
    h += '<div class="kv b"><span>Total</span><span class="num">' + money(t.total) + '</span></div></div></div>';
    var ps = [];
    for (i = 0; i < DB.payments.length; i++) { var p = DB.payments[i]; if (p['void']) continue; for (var j = 0; j < p.allocs.length; j++) { if (p.allocs[j].invoiceId === inv.id) ps.push({ p: p, a: p.allocs[j].amount }); } }
    if (ps.length) {
      h += '<div class="card flat"><div class="hd"><h3>Payments</h3></div><div class="rows" style="border-top:0">';
      for (i = 0; i < ps.length; i++) h += '<div class="row"><div class="rm"><div class="rt">' + esc(methodName(ps[i].p.method)) + '</div><div class="rs">' + fdate(ps[i].p.date) + (ps[i].p.note ? ', ' + esc(ps[i].p.note) : '') + '</div></div><div class="rr"><div class="ra num okc">' + money(ps[i].a) + '</div></div><button class="xb" data-act="pay-receipt" data-id="' + ps[i].p.id + '" aria-label="Print receipt">' + ic('print', 17) + '</button><button class="xb" data-act="pay-del" data-id="' + ps[i].p.id + '" aria-label="Delete payment">' + ic('trash', 17) + '</button></div>';
      h += '</div></div>';
    }
    if (inv.notes) h += '<div class="card"><h3>Notes</h3><p style="white-space:pre-wrap">' + esc(inv.notes) + '</p></div>';
    return h;
  }
};
ACT['ord-status'] = function (el) {
  var inv = getRec('invoices', CURR.arg);
  if (!inv) return;
  inv.orderStatus = el.getAttribute('data-s');
  saveRec('invoices', inv);
  toast(((flowOf() || {}).word || 'Order') + ' marked as ' + inv.orderStatus + '.');
  refresh();
};
ACT['bill-cancel'] = function () {
  var inv = getRec('invoices', CURR.arg), ty = T();
  if (!inv) return;
  var paid = invPaid(inv);
  openModal({
    title: 'Cancel ' + inv.number + '?',
    body: '<p>The ' + lc(ty.bill[0]) + ' stays in your records as Cancelled, and its number is never used again. Stock goes back' + (paid > 0 ? ', and the payment of ' + money(paid) + ' is reversed (give this money back to the ' + lc(ty.cust[0]) + ')' : '') + '.</p><div style="height:12px"></div>' +
      fld({ n: 'reason', label: 'Reason', req: 1, ph: 'For example: wrong items, customer returned goods', max: 200 }),
    foot: '<button class="btn out" data-act="modal-x">Keep it</button><button class="btn dngs" data-act="do-cancel" data-primary="1">Cancel ' + esc(lc(ty.bill[0])) + '</button>',
    on: {
      'do-cancel': function () {
        var v = validator(mroot()), reason = v.text('reason', true, 'Write a short reason.');
        if (!v.ok) return;
        cancelInvoice(inv.id, reason, flowOf() && flowOf().ends.indexOf('Cancelled') >= 0 ? 'Cancelled' : '');
        closeModal(); toast(inv.number + ' cancelled.'); refresh();
      }
    }
  });
};
ACT['bill-del'] = function () {
  var inv = getRec('invoices', CURR.arg);
  if (!inv) return;
  confirmDlg({ title: 'Delete ' + inv.number + '?', msg: 'This unpaid ' + lc(T().bill[0]) + ' will be removed and its stock goes back. The number ' + inv.number + ' will not be used again.', ok: 'Delete', danger: true }, function () {
    if (deleteInvoice(inv.id)) { toast(inv.number + ' deleted.'); go('#/bills', true); }
    else toast('This one has payments, so it can only be cancelled.', 'bad');
  });
};
ACT['pay-del'] = function (el) {
  var p = getRec('payments', el.getAttribute('data-id'));
  if (!p) return;
  confirmDlg({ title: 'Delete this payment?', msg: 'The payment of ' + money(p.amount) + ' on ' + fdate(p.date) + ' will be removed and the balance will go up again.', ok: 'Delete payment', danger: true }, function () {
    delRec('payments', p.id); toast('Payment deleted.'); refresh();
  });
};

/* ---------- payments ---------- */
function methodOpts() { var o = []; for (var i = 0; i < METHOD_KEYS.length; i++) o.push([METHOD_KEYS[i], methodName(METHOD_KEYS[i])]); return o; }
function openPay(o) {
  var inv = o.inv ? getRec('invoices', o.inv) : null, cid = inv ? inv.customerId : o.cust, cu = getRec('customers', cid);
  var max = inv ? invBalance(inv) : custBalance(cid);
  if (max <= 0) { toast('Nothing to receive. The balance is zero.'); return; }
  openModal({
    title: 'Receive payment',
    body: '<p class="mu sm" style="margin-bottom:12px">' + (inv ? 'For ' + esc(inv.number) + (cu ? ', ' + esc(cu.name) : '') : 'From ' + esc(cu ? cu.name : '') + '. The payment is applied to the oldest unpaid ' + lc(T().bill[1]) + ' first.') + '</p>' +
      fld({ n: 'amount', label: 'Amount received', type: 'money', req: 1, val: moneyPlain(max), hint: 'Balance: ' + money(max) }) +
      '<div class="g2">' + fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: today() }) + fld({ n: 'method', label: 'Payment method', type: 'select', opts: methodOpts(), val: 'cash' }) + '</div>' +
      fld({ n: 'note', label: 'Note (optional)', max: 120 }),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="pay-save" data-primary="1">Save payment</button>',
    on: {
      'pay-save': function () {
        var root = mroot(), v = validator(root), amt = v.money('amount', { req: true, pos: true }), date = v.date('date', true);
        if (v.ok && amt > max) v.err('amount', 'This is more than the balance of ' + money(max) + '.');
        if (!v.ok) return;
        var m = fval(root, 'method'), note = fval(root, 'note');
        if (inv) recordInvoicePayment(inv.id, amt, m, date, note); else recordCustomerPayment(cid, amt, m, date, note, false);
        closeModal(); toast('Payment of ' + money(amt) + ' saved.'); refresh();
      }
    }
  });
}
ACT.pay = function (el) { openPay({ inv: el.getAttribute('data-inv'), cust: el.getAttribute('data-cust') }); };
ACT.recv = function () {
  if (!debtors().length) { toast('No one owes you money right now.'); return; }
  openCustPicker({ title: 'Who is paying?', debt: true, cb: function (id) { openPay({ cust: id }); } });
};

/* ---------- customer picker ---------- */
var PICK = null;
function pickList() {
  var o = PICK, q = lc(o.q).replace(/^\s+|\s+$/g, ''), arr = [], i, h = '';
  if (o.debt) { var d = debtors(); for (i = 0; i < d.length; i++) arr.push(d[i].c); }
  else arr = DB.customers.slice().sort(function (a, b) { return lc(a.name) < lc(b.name) ? -1 : 1; });
  if (o.walkin && !q) h += '<button class="row" data-act="pick" data-id=""><div class="av">' + ic('users', 18) + '</div><div class="rm"><div class="rt">Walk-in customer</div><div class="rs">No name saved. Full payment only.</div></div></button>';
  var n = 0;
  for (i = 0; i < arr.length && n < 40; i++) {
    var c = arr[i];
    if (q && lc(c.name).indexOf(q) < 0 && String(c.phone || '').replace(/\D/g, '').indexOf(q.replace(/\D/g, '') || '~') < 0) continue;
    n++;
    var b = custBalance(c.id);
    h += '<button class="row" data-act="pick" data-id="' + c.id + '"><div class="av">' + esc(initials(c.name)) + '</div><div class="rm"><div class="rt">' + esc(c.name) + '</div><div class="rs">' + esc(c.phone || 'No phone') + '</div></div>' + (b > 0 ? '<div class="rr"><div class="ra num badc">' + money(b) + '</div><div class="rb">to receive</div></div>' : '') + '</button>';
  }
  if (!n && !(o.walkin && !q)) h += '<p class="mu c" style="padding:18px">No ' + lc(T().cust[0]) + ' found.</p>';
  return h;
}
function openCustPicker(o) {
  PICK = o; PICK.q = '';
  openModal({
    title: o.title || 'Choose ' + lc(T().cust[0]),
    body: '<div class="srch" style="margin-bottom:10px">' + ic('search', 18) + '<input type="search" data-inp="pick-q" placeholder="Search name or phone" aria-label="Search name or phone" autocomplete="off"></div><div id="pick-list" class="rows" style="border:1px solid var(--ln);border-radius:12px;overflow:hidden">' + pickList() + '</div>',
    foot: o.allowNew ? '<button class="btn pri" data-act="pick-new">' + ic('plus', 16) + 'Add new ' + esc(lc(T().cust[0])) + '</button>' : ''
  });
}
INP['pick-q'] = debounce(function (el) { if (!PICK) return; PICK.q = el.value; var b = $('#pick-list'); if (b) b.innerHTML = pickList(); }, 150);
ACT.pick = function (el) { var cb = PICK.cb, id = el.getAttribute('data-id'); closeModal(); cb(id); };
ACT['pick-new'] = function () { var cb = PICK.cb; closeModal(); openCustForm(null, function (c) { cb(c.id); }); };

/* ---------- customers ---------- */
function openCustForm(id, cb) {
  var c = id ? getRec('customers', id) : null, ty = T(), nm = lc(ty.cust[0]);
  var body = fld({ n: 'name', label: ty.cust[0] + ' name', req: 1, val: c ? c.name : '', max: 80 }) +
    fld({ n: 'phone', label: 'Phone / WhatsApp', type: 'tel', val: c ? c.phone : '', ph: 'For example 0300 1234567', hint: 'Used for WhatsApp bills and reminders.', max: 24 }) +
    (ty.f.fees ? '<div class="g2">' + fld({ n: 'fee', label: feeWords().word, type: 'money', val: c ? moneyIn(c.monthlyFee) : '', ph: '0' }) +
      '<div class="fld"><span class="lbl">Status</span><label class="chk"><input type="checkbox" name="active"' + (!c || c.active !== false ? ' checked' : '') + '> ' + esc(feeWords().active) + '</label></div></div>' : '') +
    (ty.f.limit ? fld({ n: 'limit', label: 'Credit limit', type: 'money', val: c ? moneyIn(c.creditLimit) : '', ph: '0', hint: 'You get an alert when the balance goes above this. Leave empty for no limit.' }) : '') +
    fld({ n: 'email', label: 'Email (optional)', type: 'email', val: c ? c.email : '', max: 80 }) +
    fld({ n: 'address', label: 'Address (optional)', val: c ? c.address : '', max: 160 }) +
    fld({ n: 'note', label: ty.f.visit ? 'Notes (age, allergies, history)' : 'Note (optional)', type: 'textarea', rows: 2, val: c ? c.note : '' });
  openModal({
    title: c ? 'Edit ' + nm : 'New ' + nm, body: body,
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="cust-save" data-primary="1">Save ' + esc(nm) + '</button>',
    on: {
      'cust-save': function () {
        var root = mroot(), v = validator(root), name = v.text('name', true, 'Enter a name.'), phone = v.text('phone'), email = v.text('email');
        if (phone && phone.replace(/\D/g, '').length < 7) v.err('phone', 'This phone number is too short.');
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) v.err('email', 'Enter a valid email address.');
        var fee = ty.f.fees ? v.money('fee') : (c ? c.monthlyFee || 0 : 0), lim = ty.f.limit ? v.money('limit') : 0;
        if (!v.ok) return;
        var rec = c || { id: uid(), createdAt: Date.now(), active: true, monthlyFee: 0 };
        rec.name = name; rec.phone = phone; rec.email = email; rec.address = fval(root, 'address'); rec.note = fval(root, 'note');
        if (ty.f.fees) { rec.monthlyFee = fee; rec.active = !!fval(root, 'active'); }
        if (ty.f.limit) rec.creditLimit = lim;
        saveRec('customers', rec);
        if (c) { for (var i = 0; i < DB.invoices.length; i++) { var inv = DB.invoices[i]; if (inv.customerId === rec.id && inv.customerName !== name) { inv.customerName = name; saveRec('invoices', inv); } } renameCaseClient(rec.id, name); }
        closeModal(); toast(ty.cust[0] + ' saved.');
        if (cb) cb(rec); else refresh();
      }
    }
  });
}
ACT['cust-new'] = function () { openCustForm(null); };
ACT['cust-edit'] = function () { openCustForm(CURR.arg); };
LISTS.customers = function () {
  var v = vs('customers', { q: '', f: 'all', n: 50 }), q = lc(v.q).replace(/^\s+|\s+$/g, ''), qd = q.replace(/\D/g, ''), ty = T(), arr = [], i;
  for (i = 0; i < DB.customers.length; i++) {
    var c = DB.customers[i];
    if (v.f === 'due' && custBalance(c.id) <= 0) continue;
    if (q && lc(c.name).indexOf(q) < 0 && !(qd && String(c.phone || '').replace(/\D/g, '').indexOf(qd) >= 0)) continue;
    arr.push(c);
  }
  if (!arr.length) {
    if (!DB.customers.length) return '<div class="card">' + emptyHTML('users', 'No ' + lc(ty.cust[1]) + ' yet', 'Add your first ' + lc(ty.cust[0]) + ' to track bills, payments and Credit / Udhaar.', '<button class="btn pri" data-act="cust-new">Add ' + esc(lc(ty.cust[0])) + '</button>') + '</div>';
    return '<div class="card">' + emptyHTML('search', 'Nothing found', 'No ' + lc(ty.cust[1]) + ' match this search or filter.') + '</div>';
  }
  if (v.f === 'due') arr.sort(function (a, b) { return custBalance(b.id) - custBalance(a.id); });
  else arr.sort(function (a, b) { return lc(a.name) < lc(b.name) ? -1 : lc(a.name) > lc(b.name) ? 1 : 0; });
  var h = '', n = Math.min(arr.length, v.n || 50);
  for (i = 0; i < n; i++) {
    var cu = arr[i], b = custBalance(cu.id);
    h += '<a class="row" href="#/customer/' + cu.id + '"><div class="av">' + esc(initials(cu.name)) + '</div><div class="rm"><div class="rt">' + esc(cu.name) + (cu.active === false ? ' ' + badge('', 'Inactive') : '') + (ty.f.limit && creditInfo(cu.id, 0).over ? ' ' + badge('bad', 'Over limit') : '') + '</div><div class="rs">' + esc(cu.phone || 'No phone') + '</div></div><div class="rr">' +
      (b > 0 ? '<div class="ra num badc">' + money(b) + '</div><div class="rb">to receive</div>' : '<div class="rb">No balance</div>') + '</div></a>';
  }
  return '<div class="card flat"><div class="rows">' + h + '</div>' + moreBtn('customers', arr.length, n) + '</div>';
};
ROUTES.customers = {
  title: function () { return T().cust[1]; },
  actions: function () { return addBtn('cust-new', 'Add ' + lc(T().cust[0])); },
  render: function () {
    var v = vs('customers', { q: '', f: 'all', n: 50 }), ty = T();
    return '<div class="tools">' + searchBox('customers', 'Search name or phone') + '</div>' +
      chipsHTML('customers', [['all', 'All'], ['due', ty.f.fees ? feeWords().due : 'With balance']], v.f || 'all') +
      '<div class="card sum"><span class="mu">Total to receive (Credit / Udhaar)</span><b class="num warnc">' + money(totalOwed()) + '</b></div>' +
      '<div id="list">' + LISTS.customers() + '</div>' + fab('cust-new', 'Add ' + lc(ty.cust[0]));
  }
};
function custHistory(id) {
  var out = [], i;
  for (i = 0; i < DB.invoices.length; i++) { if (DB.invoices[i].customerId === id) out.push({ k: 'i', d: DB.invoices[i].date, t: DB.invoices[i].createdAt || 0, r: DB.invoices[i] }); }
  for (i = 0; i < DB.payments.length; i++) { var p = DB.payments[i]; if (p.customerId === id && (p.amount > 0 || p.reversed)) out.push({ k: 'p', d: p.date, t: p.createdAt || 0, r: p }); }
  return out.sort(function (a, b) { return a.d > b.d ? -1 : a.d < b.d ? 1 : b.t - a.t; });
}
LISTS.cust = function () {
  var v = vs('cust', { n: 30 }), hist = custHistory(CURR.arg), h = '', n = Math.min(hist.length, v.n || 30), ty = T();
  if (!hist.length) return '<p class="mu sm" style="padding:0 16px 16px">No ' + lc(ty.bill[1]) + ' or payments yet.</p>';
  for (var i = 0; i < n; i++) {
    var e = hist[i];
    if (e.k === 'i') {
      var hb = billIcon(e.r);
      h += '<a class="row" href="#/bill/' + e.r.id + '"><div class="av ' + hb[0] + '">' + ic(hb[1], 20) + '</div><div class="rm"><div class="rt">' + esc(ty.bill[0]) + ' ' + esc(e.r.number) + '</div><div class="rs">' + fdate(e.d) + (e.r.visitNotes ? ', ' + esc(e.r.visitNotes) : '') + '</div></div><div class="rr"><div class="ra num">' + money(invTotals(e.r).total) + '</div><div class="rb">' + stateBadge(invState(e.r)) + '</div></div></a>';
    } else {
      h += '<div class="row"><div class="av ok">' + ic('cash', 20) + '</div><div class="rm"><div class="rt">Payment received</div><div class="rs">' + fdate(e.d) + ', ' + esc(methodName(e.r.method)) + (e.r.note ? ', ' + esc(e.r.note) : '') + (e.r.reversed ? ', ' + money(e.r.reversed) + ' reversed (' + esc(e.r.reversedFor || 'cancelled') + ')' : '') + '</div></div><div class="rr"><div class="ra num okc">' + money(e.r.amount) + '</div></div>' +
        (e.r['void'] ? '' : '<button class="xb" data-act="pay-receipt" data-id="' + e.r.id + '" aria-label="Print receipt">' + ic('print', 17) + '</button><button class="xb" data-act="pay-del" data-id="' + e.r.id + '" aria-label="Delete payment">' + ic('trash', 17) + '</button>') + '</div>';
    }
  }
  return '<div class="rows" style="border-top:0">' + h + '</div>' + moreBtn('cust', hist.length, n);
};
ROUTES.customer = {
  nav: 'customers', back: '#/customers',
  title: function (r) { var c = getRec('customers', r.arg); return c ? c.name : T().cust[0]; },
  render: function (r) {
    var c = getRec('customers', r.arg), ty = T();
    if (!c) return '<div class="card">' + emptyHTML('users', 'Not found', 'This ' + lc(ty.cust[0]) + ' does not exist.', '<a class="btn pri" href="#/customers">Back to ' + lc(ty.cust[1]) + '</a>') + '</div>';
    if (VS.custId !== c.id) { VS.custId = c.id; VS.cust = { n: 30 }; }
    var b = custBalance(c.id), h = '';
    h += '<div class="card"><div class="hd"><div style="display:flex;gap:12px;align-items:center;min-width:0"><div class="av lgx">' + esc(initials(c.name)) + '</div><div style="min-width:0"><h3 style="margin:0;font-size:18px">' + esc(c.name) + '</h3><div class="mu sm">' + esc(c.phone || 'No phone number') + (c.email ? ', ' + esc(c.email) : '') + '</div></div></div>' + (c.active === false ? badge('', 'Inactive') : '') + '</div>';
    if (c.address) h += '<div class="kv"><span>Address</span><span class="r">' + esc(c.address) + '</span></div>';
    var ci = creditInfo(c.id, 0);
    if (ty.f.limit && ci.limit) h += '<div class="kv"><span>Credit limit</span><span class="num">' + money(ci.limit) + (ci.over ? ' ' + badge('bad', 'Over by ' + money(ci.over)) : '') + '</span></div>';
    if (ty.f.fees) h += '<div class="kv"><span>' + esc(feeWords().word) + '</span><span class="num">' + money(c.monthlyFee || 0) + '</span></div>';
    if (c.note) h += '<div class="kv"><span>Note</span><span class="r" style="white-space:pre-wrap">' + esc(c.note) + '</span></div>';
    h += '<div class="kv tot"><span>Balance to receive</span><span class="num ' + (b > 0 ? 'badc' : 'okc') + '">' + money(b) + '</span></div><div class="mu sm">Credit / Udhaar. Calculated from all ' + lc(ty.bill[1]) + ' and payments.</div></div>';
    h += '<div class="card"><div class="acts">';
    if (b > 0) h += '<button class="btn pri" data-act="pay" data-cust="' + c.id + '">' + ic('cash', 18) + 'Record Payment</button><button class="btn" data-act="wa-remind" data-cust="' + c.id + '">' + ic('chat', 18) + 'Send Reminder on WhatsApp</button>';
    h += custCaseActs(c);
    h += '<a class="btn' + (b > 0 || ty.f.cases ? '' : ' pri') + '" href="#/bill-edit/new/' + c.id + '">' + ic('plus', 18) + 'New ' + esc(lc(ty.bill[0])) + '</a><button class="btn" data-act="statement">' + ic('print', 18) + (ty.f.limit ? 'Party Ledger' : 'Statement') + '</button><button class="btn out" data-act="cust-edit">' + ic('edit', 18) + 'Edit</button><button class="btn out" data-act="cust-del">' + ic('trash', 18) + 'Delete</button></div></div>';
    h += custCasesHTML(c);
    h += '<div class="card flat"><div class="hd"><h3>' + (ty.f.visit ? 'Patient history' : 'History') + '</h3></div><div id="list">' + LISTS.cust() + '</div></div>';
    return h;
  }
};
ACT['cust-del'] = function () {
  var c = getRec('customers', CURR.arg), i, used = false;
  if (!c) return;
  for (i = 0; i < DB.invoices.length && !used; i++) { if (DB.invoices[i].customerId === c.id) used = true; }
  for (i = 0; i < DB.quotations.length && !used; i++) { if (DB.quotations[i].customerId === c.id) used = true; }
  for (i = 0; i < DB.cases.length; i++) { if (DB.cases[i].customerId === c.id) { toast(c.name + ' has cases, so the record must stay. You can still edit it.'); return; } }
  if (used) { toast(c.name + ' has ' + lc(T().bill[1]) + ' or quotations, so the record must stay. You can still edit it.'); return; }
  confirmDlg({ title: 'Delete ' + c.name + '?', msg: 'This ' + lc(T().cust[0]) + ' has no bills and will be removed.', ok: 'Delete', danger: true }, function () {
    delRec('customers', c.id); toast('Deleted.'); go('#/customers', true);
  });
};

/* ---------- items ---------- */
var UNITS = ['pcs', 'kg', 'g', 'litre', 'ml', 'hour', 'day', 'month', 'dozen', 'box', 'pack', 'plate', 'job', 'visit', 'metre'];
function categories() {
  var m = {}, out = [];
  for (var i = 0; i < DB.items.length; i++) { var c = DB.items[i].category; if (c && !m[c]) { m[c] = 1; out.push(c); } }
  return out.sort();
}
function datalist(id, arr) { var h = '<datalist id="' + id + '">'; for (var i = 0; i < arr.length; i++) h += '<option value="' + esc(arr[i]) + '">'; return h + '</datalist>'; }
function openItemForm(id, cb, preName) {
  var it = id ? getRec('items', id) : null, ty = T(), nm = lc(ty.item[0]), track = it ? !!it.track : ty.stock;
  var body = fld({ n: 'name', label: ty.item[0] + ' name', req: 1, val: it ? it.name : (preName || ''), max: 80 }) +
    '<div class="g2">' + fld({ n: 'price', label: 'Selling price', type: 'money', req: 1, val: it ? moneyPlain(it.price) : '', ph: '0' }) +
    fld({ n: 'cost', label: 'Cost price', type: 'money', val: it ? moneyIn(it.cost) : '', ph: '0', hint: 'Used to calculate profit.' }) + '</div>' +
    (ty.f.wprice ? '<div class="g2">' + fld({ n: 'wprice', label: 'Wholesale price', type: 'money', val: it ? moneyIn(it.wprice) : '', ph: '0', hint: 'The selling price above is the retail price.' }) + fld({ n: 'pack', label: 'Pieces per box or carton', type: 'dec', val: it && it.pack ? qtyPlain(it.pack) : '', ph: '0', hint: 'For adding whole boxes to a bill.' }) + '</div>' : '') +
    '<div class="g2">' + fld({ n: 'category', label: 'Category', val: it ? it.category : '', attrs: 'list="dl-cat"', max: 40 }) + datalist('dl-cat', categories()) +
    fld({ n: 'unit', label: 'Unit', val: it ? it.unit : (ty.stock ? 'pcs' : ''), attrs: 'list="dl-unit"', ph: 'pcs, kg, hour', max: 16 }) + datalist('dl-unit', UNITS) + '</div>' +
    '<label class="chk"><input type="checkbox" name="track" data-chg="item-track"' + (track ? ' checked' : '') + '> Track stock for this ' + esc(nm) + '</label>' +
    '<div id="trk" class="g2' + (track ? '' : ' hide') + '" style="margin-top:8px">' +
    (it ? '' : fld({ n: 'opening', label: 'Opening stock', type: 'dec', ph: '0', hint: 'How many you have now.' })) +
    fld({ n: 'low', label: 'Low-stock level', type: 'dec', val: it && it.lowLevel ? qtyPlain(it.lowLevel) : '', ph: '0', hint: 'Alert at or below this.' }) + '</div>';
  openModal({
    title: it ? 'Edit ' + nm : 'New ' + nm, body: body,
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="item-save" data-primary="1">Save ' + esc(nm) + '</button>',
    on: {
      'item-save': function () {
        var root = mroot(), v = validator(root), name = v.text('name', true, 'Enter a name.'), price = v.money('price', { req: true, msg: 'Enter the selling price (0 is allowed).' }), cost = v.money('cost');
        var tr = !!fval(root, 'track'), low = tr ? v.dec('low', 3, { max: MAXQTY }) : 0, open = (tr && !it) ? v.dec('opening', 3, { max: MAXQTY }) : 0;
        var wp = ty.f.wprice ? v.money('wprice') : (it ? it.wprice || 0 : 0), pk = ty.f.wprice ? v.dec('pack', 3, { max: MAXQTY }) : (it ? it.pack || 0 : 0);
        if (!v.ok) return;
        var rec = it || { id: uid(), createdAt: Date.now() };
        rec.name = name; rec.price = price; rec.cost = cost; rec.category = fval(root, 'category'); rec.unit = fval(root, 'unit'); rec.track = tr; rec.lowLevel = low;
        if (ty.f.wprice) { rec.wprice = wp; rec.pack = pk; }
        saveRec('items', rec);
        if (open > 0) addMove(rec.id, 'in', open, cost, today(), 'Opening stock', false);
        closeModal(); toast(ty.item[0] + ' saved.');
        if (cb) cb(rec); else refresh();
      }
    }
  });
}
CHG['item-track'] = function (el) { var b = $('#trk', mroot()); if (b) b.className = 'g2' + (el.checked ? '' : ' hide'); };
ACT['item-new'] = function () { openItemForm(null); };
ACT['item-edit'] = function () { openItemForm(CURR.arg); };
LISTS.items = function () {
  var v = vs('items', { q: '', f: 'all', n: 50 }), q = lc(v.q).replace(/^\s+|\s+$/g, ''), ty = T(), arr = [], i;
  for (i = 0; i < DB.items.length; i++) {
    var it = DB.items[i];
    if (v.f === 'low' && !(it.track && stockOf(it.id) <= (it.lowLevel || 0))) continue;
    if (v.f && v.f.indexOf('c:') === 0 && it.category !== v.f.substr(2)) continue;
    if (q && lc(it.name).indexOf(q) < 0 && lc(it.category).indexOf(q) < 0) continue;
    arr.push(it);
  }
  if (!arr.length) {
    if (!DB.items.length) return '<div class="card">' + emptyHTML('box', 'No ' + lc(ty.item[1]) + ' yet', 'Add what you sell with a price, so billing becomes one tap.', '<button class="btn pri" data-act="item-new">Add ' + esc(lc(ty.item[0])) + '</button>') + '</div>';
    return '<div class="card">' + emptyHTML('search', 'Nothing found', 'No ' + lc(ty.item[1]) + ' match this search or filter.') + '</div>';
  }
  arr.sort(function (a, b) { return lc(a.name) < lc(b.name) ? -1 : lc(a.name) > lc(b.name) ? 1 : 0; });
  var h = '', n = Math.min(arr.length, v.n || 50);
  for (i = 0; i < n; i++) {
    var x = arr[i], s = stockOf(x.id), low = x.track && s <= (x.lowLevel || 0);
    h += '<a class="row" href="#/item/' + x.id + '"><div class="av ' + (low ? (s <= 0 ? 'bad' : 'warn') : 'neu') + '">' + esc(initials(x.name)) + '</div><div class="rm"><div class="rt">' + esc(x.name) + '</div><div class="rs">' + esc(x.category || 'No category') + '</div></div><div class="rr"><div class="ra num">' + money(x.price) + (x.unit ? '<span class="mu sm" style="font-weight:500"> / ' + esc(x.unit) + '</span>' : '') + '</div>' +
      (x.track ? '<div class="rb">' + badge(low ? (s <= 0 ? 'bad' : 'warn') : 'ok', fmtQty(s) + ' in stock') + '</div>' : '') + '</div></a>';
  }
  return '<div class="card flat"><div class="rows">' + h + '</div>' + moreBtn('items', arr.length, n) + '</div>';
};
ROUTES.items = {
  title: function () { return T().item[1]; }, more: function () { return !!T().f.cases; },
  actions: function () { return addBtn('item-new', 'Add ' + lc(T().item[0])); },
  render: function () {
    var v = vs('items', { q: '', f: 'all', n: 50 }), ty = T(), chips = [['all', 'All'], ['low', 'Low stock']], cats = categories();
    for (var i = 0; i < cats.length && i < 12; i++) chips.push(['c:' + cats[i], cats[i]]);
    return '<div class="tools">' + searchBox('items', 'Search ' + lc(ty.item[1])) + '</div>' + chipsHTML('items', chips, v.f || 'all') + '<div id="list">' + LISTS.items() + '</div>' + fab('item-new', 'Add ' + lc(ty.item[0]));
  }
};
var MOVE_NAMES = { sale: 'Sale', 'in': 'Stock in', adjust: 'Adjustment', 'return': 'Return (cancelled bill)' };
LISTS.item = function () {
  var v = vs('item', { n: 30 }), id = CURR.arg, arr = [], i, h = '';
  for (i = 0; i < DB.stockMoves.length; i++) { if (DB.stockMoves[i].itemId === id) arr.push(DB.stockMoves[i]); }
  if (!arr.length) return '<p class="mu sm" style="padding:0 16px 16px">No stock movements yet. Use Stock In when you buy more.</p>';
  arr.sort(function (a, b) { return a.date > b.date ? -1 : a.date < b.date ? 1 : (b.createdAt || 0) - (a.createdAt || 0); });
  var n = Math.min(arr.length, v.n || 30);
  for (i = 0; i < n; i++) {
    var m = arr[i];
    h += '<div class="row"><div class="av ' + (m.qty < 0 ? 'neu' : 'ok') + '">' + ic(m.qty < 0 ? 'up' : 'down', 19) + '</div><div class="rm"><div class="rt">' + (MOVE_NAMES[m.type] || 'Movement') + '</div><div class="rs">' + fdate(m.date) + (m.note ? ', ' + esc(m.note) : '') + (m.cost ? ', cost ' + money(m.cost) : '') + '</div></div><div class="rr"><div class="ra num ' + (m.qty < 0 ? 'badc' : 'okc') + '">' + (m.qty > 0 ? '+' : '') + fmtQty(m.qty) + '</div></div></div>';
  }
  return '<div class="rows" style="border-top:0">' + h + '</div>' + moreBtn('item', arr.length, n);
};
ROUTES.item = {
  nav: 'items', back: '#/items',
  title: function (r) { var it = getRec('items', r.arg); return it ? it.name : T().item[0]; },
  render: function (r) {
    var it = getRec('items', r.arg), ty = T();
    if (!it) return '<div class="card">' + emptyHTML('box', 'Not found', 'This ' + lc(ty.item[0]) + ' does not exist.', '<a class="btn pri" href="#/items">Back to ' + lc(ty.item[1]) + '</a>') + '</div>';
    if (VS.itemId !== it.id) { VS.itemId = it.id; VS.item = { n: 30 }; }
    var s = stockOf(it.id), low = it.track && s <= (it.lowLevel || 0), h = '';
    h += '<div class="card"><div class="hd"><div><h3 style="margin:0;font-size:18px">' + esc(it.name) + '</h3><div class="mu sm">' + esc(it.category || 'No category') + '</div></div></div>' +
      '<div class="kv"><span>Selling price</span><span class="num b">' + money(it.price) + (it.unit ? ' / ' + esc(it.unit) : '') + '</span></div>' +
      '<div class="kv"><span>Cost price</span><span class="num">' + money(it.cost) + '</span></div>' +
      (ty.f.wprice && it.wprice ? '<div class="kv"><span>Wholesale price</span><span class="num b">' + money(it.wprice) + (it.pack ? ', box of ' + fmtQty(it.pack) : '') + '</span></div>' : '') +
      '<div class="kv"><span>Profit per unit</span><span class="num ' + (it.price - it.cost < 0 ? 'badc' : 'okc') + '">' + money(it.price - (it.cost || 0)) + '</span></div>';
    if (it.track) h += '<div class="kv tot"><span>In stock</span><span class="num ' + (low ? 'badc' : '') + '">' + fmtQty(s) + ' ' + esc(it.unit || '') + '</span></div>' + (low ? '<div class="warnc sm b">Low stock. The alert level is ' + fmtQty(it.lowLevel) + '.</div>' : '');
    else h += '<div class="mu sm" style="margin-top:6px">Stock is not tracked for this ' + lc(ty.item[0]) + '.</div>';
    h += '</div><div class="card"><div class="acts">';
    if (it.track) h += '<button class="btn pri" data-act="stock-in">' + ic('down', 18) + 'Stock In</button><button class="btn" data-act="stock-adj">Adjust stock</button>';
    h += '<button class="btn out" data-act="item-edit">' + ic('edit', 18) + 'Edit</button><button class="btn out" data-act="item-del">' + ic('trash', 18) + 'Delete</button></div></div>';
    if (it.track) h += '<div class="card flat"><div class="hd"><h3>Stock movement log</h3></div><div id="list">' + LISTS.item() + '</div></div>';
    return h;
  }
};
ACT['stock-in'] = function () {
  var it = getRec('items', CURR.arg);
  if (!it) return;
  openModal({
    title: 'Stock in: ' + it.name,
    body: '<div class="g2">' + fld({ n: 'qty', label: 'Quantity received', type: 'dec', req: 1, ph: '0' }) + fld({ n: 'cost', label: 'Cost per ' + (it.unit || 'unit'), type: 'money', val: moneyIn(it.cost), ph: '0', hint: 'Updates the cost price.' }) + '</div>' +
      fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: today() }) + fld({ n: 'note', label: 'Note (optional)', ph: 'Supplier or bill number', max: 120 }),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="si-save" data-primary="1">Add stock</button>',
    on: {
      'si-save': function () {
        var root = mroot(), v = validator(root), q = v.dec('qty', 3, { req: true, pos: true, max: MAXQTY }), cost = v.money('cost'), date = v.date('date', true);
        if (!v.ok) return;
        stockIn(it.id, q, cost, date, fval(root, 'note'), false);
        closeModal(); toast('Added ' + fmtQty(q) + ' to stock.'); refresh();
      }
    }
  });
};
ACT['stock-adj'] = function () {
  var it = getRec('items', CURR.arg), dir = -1;
  if (!it) return;
  openModal({
    title: 'Adjust stock: ' + it.name,
    body: '<p class="mu sm" style="margin-bottom:10px">Now in stock: ' + fmtQty(stockOf(it.id)) + ' ' + esc(it.unit || '') + '</p><div class="seg" style="margin-bottom:14px"><button class="on" data-act="adj-dir" data-d="-1">Remove</button><button data-act="adj-dir" data-d="1">Add</button></div>' +
      fld({ n: 'qty', label: 'Quantity', type: 'dec', req: 1, ph: '0' }) + fld({ n: 'reason', label: 'Reason', req: 1, attrs: 'list="dl-rs"', ph: 'Damaged, lost, counting correction', max: 120 }) + datalist('dl-rs', ['Damaged', 'Expired', 'Lost', 'Counting correction', 'Returned to supplier', 'Used at home']),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="adj-save" data-primary="1">Save adjustment</button>',
    on: {
      'adj-dir': function (el) { dir = +el.getAttribute('data-d'); var bs = $all('.seg button', mroot()); for (var i = 0; i < bs.length; i++) bs[i].className = bs[i] === el ? 'on' : ''; },
      'adj-save': function () {
        var root = mroot(), v = validator(root), q = v.dec('qty', 3, { req: true, pos: true, max: MAXQTY }), reason = v.text('reason', true, 'Write a short reason.');
        if (!v.ok) return;
        adjustStock(it.id, dir * q, reason);
        closeModal(); toast('Stock adjusted.'); refresh();
      }
    }
  });
};
ACT['item-del'] = function () {
  var it = getRec('items', CURR.arg);
  if (!it) return;
  confirmDlg({ title: 'Delete ' + it.name + '?', msg: 'It will be removed from your list with its stock log. Old ' + lc(T().bill[1]) + ' keep the item name and amounts.', ok: 'Delete', danger: true }, function () {
    var ids = [], i;
    for (i = 0; i < DB.stockMoves.length; i++) { if (DB.stockMoves[i].itemId === it.id) ids.push(DB.stockMoves[i].id); }
    for (i = 0; i < ids.length; i++) delRec('stockMoves', ids[i]);
    delRec('items', it.id); toast('Deleted.'); go('#/items', true);
  });
};

/* ---------- quotations ---------- */
var QSTATE = { draft: ['', 'Draft'], sent: ['info', 'Sent'], accepted: ['ok', 'Accepted'], expired: ['bad', 'Expired'] };
function qBadge(q) { var s = QSTATE[quoteState(q)] || QSTATE.draft; return badge(s[0], s[1]); }
LISTS.quotes = function () {
  var v = vs('quotes', { q: '', f: 'all', n: 50 }), q = lc(v.q).replace(/^\s+|\s+$/g, ''), arr = [], i;
  for (i = 0; i < DB.quotations.length; i++) {
    var x = DB.quotations[i];
    if (v.f && v.f !== 'all' && quoteState(x) !== v.f) continue;
    if (q && lc(x.number).indexOf(q) < 0 && lc(x.customerName).indexOf(q) < 0) continue;
    arr.push(x);
  }
  if (!arr.length) {
    if (!DB.quotations.length) return '<div class="card">' + emptyHTML('file', 'No quotations yet', 'Send a price offer first. When the customer says yes, convert it to a ' + lc(T().bill[0]) + ' with one tap.', '<button class="btn pri" data-act="quote-new">New quotation</button>') + '</div>';
    return '<div class="card">' + emptyHTML('search', 'Nothing found', 'No quotations match this search or filter.') + '</div>';
  }
  arr.sort(function (a, b) { return a.date > b.date ? -1 : a.date < b.date ? 1 : (b.createdAt || 0) - (a.createdAt || 0); });
  var h = '', n = Math.min(arr.length, v.n || 50);
  for (i = 0; i < n; i++) h += '<a class="row" href="#/quote/' + arr[i].id + '"><div class="av info">' + ic('file', 20) + '</div><div class="rm"><div class="rt">' + esc(arr[i].customerName || 'No customer') + '</div><div class="rs">' + esc(arr[i].number) + ', ' + fdate(arr[i].date) + '</div></div><div class="rr"><div class="ra num">' + money(calcTotals(arr[i]).total) + '</div><div class="rb">' + qBadge(arr[i]) + '</div></div></a>';
  return '<div class="card flat"><div class="rows">' + h + '</div>' + moreBtn('quotes', arr.length, n) + '</div>';
};
ACT['quote-new'] = function () { go('#/quote-edit/new'); };
ROUTES.quotes = {
  title: 'Quotations', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  actions: function () { return addBtn('quote-new', 'New quotation'); },
  render: function () {
    var v = vs('quotes', { q: '', f: 'all', n: 50 });
    return '<div class="tools">' + searchBox('quotes', 'Search quotations') + '</div>' + chipsHTML('quotes', [['all', 'All'], ['draft', 'Draft'], ['sent', 'Sent'], ['accepted', 'Accepted'], ['expired', 'Expired']], v.f || 'all') + '<div id="list">' + LISTS.quotes() + '</div>' + fab('quote-new', 'New quotation');
  }
};
ROUTES.quote = {
  nav: 'quotes', more: 1, back: '#/quotes',
  title: function (r) { var q = getRec('quotations', r.arg); return q ? q.number : 'Quotation'; },
  render: function (r) {
    var q = getRec('quotations', r.arg), i;
    if (!q) return '<div class="card">' + emptyHTML('file', 'Not found', 'This quotation does not exist.', '<a class="btn pri" href="#/quotes">Back to quotations</a>') + '</div>';
    var t = calcTotals(q), st = quoteState(q), inv = getRec('invoices', q.invoiceId), h = '';
    h += '<div class="card"><div class="hd"><div><h3 style="margin:0;font-size:18px">' + esc(q.customerName || 'No customer') + '</h3><div class="mu sm">' + esc(q.number) + ', ' + fdate(q.date) + '</div></div>' + qBadge(q) + '</div>' +
      (q.validUntil ? '<div class="kv"><span>Valid until</span><span>' + fdate(q.validUntil) + '</span></div>' : '') +
      '<div class="kv tot"><span>Total</span><span class="num">' + money(t.total) + '</span></div>' +
      (inv ? '<div class="sm" style="margin-top:6px">Converted to <a class="lnk" href="#/bill/' + inv.id + '">' + esc(inv.number) + '</a></div>' : '') + '</div><div class="card"><div class="acts">';
    if (!q.invoiceId) h += '<button class="btn pri" data-act="quote-conv">' + ic('check', 18) + 'Convert to ' + esc(T().bill[0]) + '</button>';
    h += '<button class="btn" data-act="wa-quote">' + ic('chat', 18) + 'Send on WhatsApp</button><button class="btn" data-act="print-doc" data-kind="quo">' + ic('print', 18) + 'Print / PDF</button>';
    if (!q.invoiceId) {
      if (st !== 'sent') h += '<button class="btn" data-act="quote-st" data-s="sent">Mark as Sent</button>';
      if (st !== 'draft') h += '<button class="btn out" data-act="quote-st" data-s="draft">Mark as Draft</button>';
      h += '<a class="btn out" href="#/quote-edit/' + q.id + '">' + ic('edit', 18) + 'Edit</a>';
    }
    h += '<button class="btn dng" data-act="quote-del">' + ic('trash', 18) + 'Delete</button></div></div><div class="card flat"><div class="hd"><h3>Items</h3></div><div class="rows" style="border-top:0">';
    for (i = 0; i < q.lines.length; i++) { var l = q.lines[i], a = lineAmounts(l); h += '<div class="row"><div class="rm"><div class="rt">' + esc(l.name) + '</div><div class="rs num">' + fmtQty(l.qty) + (l.unit ? ' ' + esc(l.unit) : '') + ' x ' + money(l.price) + (a.disc ? ', discount ' + money(a.disc) : '') + '</div></div><div class="rr"><div class="ra num">' + money(a.total) + '</div></div></div>'; }
    h += '</div><div style="padding:6px 16px 14px;border-top:1px solid var(--ln)"><div class="kv"><span>Subtotal</span><span class="num">' + money(t.subtotal) + '</span></div>' +
      (t.discount ? '<div class="kv"><span>Discount</span><span class="num">-' + money(t.discount) + '</span></div>' : '') + (t.tax ? '<div class="kv"><span>Tax (' + fmtPct(q.taxBp) + '%)</span><span class="num">' + money(t.tax) + '</span></div>' : '') +
      '<div class="kv b"><span>Total</span><span class="num">' + money(t.total) + '</span></div></div></div>';
    if (q.notes) h += '<div class="card"><h3>Notes</h3><p style="white-space:pre-wrap">' + esc(q.notes) + '</p></div>';
    return h;
  }
};
ACT['quote-conv'] = function () {
  var inv = convertQuote(CURR.arg);
  if (!inv) { toast('This quotation was already converted.'); return; }
  toast('Converted to ' + inv.number + '.');
  go('#/bill/' + inv.id);
};
ACT['quote-st'] = function (el) {
  var q = getRec('quotations', CURR.arg);
  if (!q || q.invoiceId) return;
  q.status = el.getAttribute('data-s');
  saveRec('quotations', q); refresh();
  if (q.status === 'sent' && quoteState(q) === 'expired') toast('Saved, but the valid-until date has passed. Edit the date to make it active.');
};
ACT['quote-del'] = function () {
  var q = getRec('quotations', CURR.arg);
  if (!q) return;
  confirmDlg({ title: 'Delete ' + q.number + '?', msg: 'The quotation will be removed. Its number will not be used again.', ok: 'Delete', danger: true }, function () {
    delRec('quotations', q.id); toast('Quotation deleted.'); go('#/quotes', true);
  });
};

/* ---------- expenses ---------- */
function openExpForm(id) {
  var x = id ? getRec('expenses', id) : null, cats = S().expCats.slice();
  if (x && cats.indexOf(x.category) < 0) cats.push(x.category);
  var opts = cats.concat([['__new', '+ Add a new category']]);
  openModal({
    title: x ? 'Edit expense' : 'Add expense',
    body: '<div class="g2">' + fld({ n: 'amount', label: 'Amount', type: 'money', req: 1, val: x ? moneyPlain(x.amount) : '', ph: '0' }) + fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: x ? x.date : today() }) + '</div>' +
      fld({ n: 'category', label: 'Category', type: 'select', opts: opts, val: x ? x.category : cats[0], attrs: 'data-chg="exp-cat"' }) +
      '<div id="newcat" class="hide">' + fld({ n: 'newcat', label: 'New category name', max: 30 }) + '</div>' + fld({ n: 'note', label: 'Note (optional)', max: 160 }),
    foot: (x ? '<button class="btn dng" data-act="exp-del" style="flex:0 0 auto" aria-label="Delete expense">' + ic('trash', 18) + '</button>' : '<button class="btn out" data-act="modal-x">Cancel</button>') + '<button class="btn pri" data-act="exp-save" data-primary="1">Save expense</button>',
    on: {
      'exp-save': function () {
        var root = mroot(), v = validator(root), amt = v.money('amount', { req: true, pos: true }), date = v.date('date', true), cat = fval(root, 'category');
        if (cat === '__new') {
          cat = v.text('newcat', true, 'Enter the category name.');
          if (cat && S().expCats.indexOf(cat) < 0) { if (v.ok) { S().expCats.push(cat); saveSettings(); } }
        }
        if (!v.ok) return;
        var rec = x || { id: uid(), createdAt: Date.now() };
        rec.amount = amt; rec.date = date; rec.category = cat; rec.note = fval(root, 'note');
        saveRec('expenses', rec);
        closeModal(); toast('Expense saved.'); refresh();
      },
      'exp-del': function () {
        confirmDlg({ title: 'Delete this expense?', msg: money(x.amount) + ' for ' + x.category + ' on ' + fdate(x.date) + ' will be removed.', ok: 'Delete', danger: true }, function () {
          delRec('expenses', x.id); closeModal(); toast('Expense deleted.'); refresh();
        });
      }
    }
  });
}
CHG['exp-cat'] = function (el) { var b = $('#newcat', mroot()); if (b) b.className = el.value === '__new' ? '' : 'hide'; };
ACT['exp-new'] = function () { openExpForm(null); };
ACT['exp-edit'] = function (el) { openExpForm(el.getAttribute('data-id')); };
LISTS.expenses = function () {
  var v = vs('expenses', { q: '', n: 50 }), q = lc(v.q).replace(/^\s+|\s+$/g, ''), arr = [], i;
  for (i = 0; i < DB.expenses.length; i++) { var x = DB.expenses[i]; if (q && lc(x.category).indexOf(q) < 0 && lc(x.note).indexOf(q) < 0) continue; arr.push(x); }
  if (!arr.length) {
    if (!DB.expenses.length) return '<div class="card">' + emptyHTML('wallet', 'No expenses yet', 'Add rent, salaries, bills and other costs to see your real profit.', '<button class="btn pri" data-act="exp-new">Add expense</button>') + '</div>';
    return '<div class="card">' + emptyHTML('search', 'Nothing found', 'No expenses match this search.') + '</div>';
  }
  arr.sort(function (a, b) { return a.date > b.date ? -1 : a.date < b.date ? 1 : (b.createdAt || 0) - (a.createdAt || 0); });
  var h = '', n = Math.min(arr.length, v.n || 50);
  for (i = 0; i < n; i++) h += '<button class="row" data-act="exp-edit" data-id="' + arr[i].id + '"><div class="av neu">' + ic('wallet', 20) + '</div><div class="rm"><div class="rt">' + esc(arr[i].category) + '</div><div class="rs">' + fdate(arr[i].date) + (arr[i].note ? ', ' + esc(arr[i].note) : '') + '</div></div><div class="rr"><div class="ra num">' + money(arr[i].amount) + '</div></div></button>';
  return '<div class="card flat"><div class="rows">' + h + '</div>' + moreBtn('expenses', arr.length, n) + '</div>';
};
ROUTES.expenses = {
  title: 'Expenses', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  actions: function () { return addBtn('exp-new', 'Add expense'); },
  render: function () {
    var t = today(), r = report(monthStart(t), monthEnd(t));
    return '<div class="tools">' + searchBox('expenses', 'Search category or note') + '</div><div class="card sum"><span class="mu">Expenses this month</span><b class="num">' + money(r.expenses) + '</b></div><div id="list">' + LISTS.expenses() + '</div>' + fab('exp-new', 'Add expense');
  }
};

/* ---------- reports ---------- */
function repRange() {
  var v = vs('reports', { range: 'month', from: '', to: '' }), t = today();
  if (v.range === 'today') return [t, t, 'Today'];
  if (v.range === 'week') return [weekStart(t), addDays(weekStart(t), 6), 'This week'];
  if (v.range === 'custom') {
    var a = validDate(v.from) ? v.from : monthStart(t), b = validDate(v.to) ? v.to : t;
    if (a > b) { var x = a; a = b; b = x; }
    return [a, b, 'Custom'];
  }
  return [monthStart(t), monthEnd(t), 'This month'];
}
function barRows(list, key, max, fmt) {
  var h = '';
  for (var i = 0; i < list.length; i++) h += '<div class="brow"><div class="bt"><span>' + esc(list[i].name) + (list[i].sub ? ' <span class="mu sm">' + esc(list[i].sub) + '</span>' : '') + '</span><b class="num">' + fmt(list[i][key]) + '</b></div><div class="barl"><i style="width:' + (max > 0 ? Math.max(2, Math.round(100 * list[i][key] / max)) : 0) + '%"></i></div></div>';
  return h;
}
function repData() {
  var rg = repRange(), r = report(rg[0], rg[1]), i, k;
  var items = mapList(r.items, 'amount').slice(0, 10), custs = mapList(r.custs, 'amount').slice(0, 10), methods = [], cats = [];
  for (i = 0; i < items.length; i++) items[i].sub = fmtQty(items[i].qty) + ' sold';
  for (i = 0; i < custs.length; i++) custs[i].sub = custs[i].count + (custs[i].count === 1 ? ' bill' : ' bills');
  for (k in r.methods) { if (r.methods.hasOwnProperty(k)) methods.push({ name: methodName(k), amount: r.methods[k] }); }
  for (k in r.expCats) { if (r.expCats.hasOwnProperty(k)) cats.push({ name: k, amount: r.expCats[k] }); }
  methods.sort(function (a, b) { return b.amount - a.amount; });
  cats.sort(function (a, b) { return b.amount - a.amount; });
  return { rg: rg, r: r, items: items, custs: custs, methods: methods, cats: cats, debt: debtors() };
}
ROUTES.reports = {
  title: 'Reports', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  render: function () {
    var v = vs('reports', { range: 'month', from: '', to: '' }), d = repData(), r = d.r, ty = T(), h = '', i;
    function csv(k) { return '<button class="btn sml out" data-act="rep-csv" data-k="' + k + '">' + ic('down', 15) + 'CSV</button>'; }
    h += '<div class="chips">';
    var ranges = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['custom', 'Custom range']];
    for (i = 0; i < ranges.length; i++) h += '<button class="chip' + (v.range === ranges[i][0] ? ' on' : '') + '" data-act="rep-range" data-r="' + ranges[i][0] + '">' + ranges[i][1] + '</button>';
    h += '</div>';
    if (v.range === 'custom') h += '<div class="card"><div class="g2"><div class="fld" style="margin:0"><label for="rf">From</label><input id="rf" type="date" data-chg="rep-date" data-k="from" value="' + d.rg[0] + '"></div><div class="fld" style="margin:0"><label for="rt">To</label><input id="rt" type="date" data-chg="rep-date" data-k="to" value="' + d.rg[1] + '"></div></div></div>';
    h += '<p class="mu sm" style="margin:0 2px 10px">' + fdate(d.rg[0]) + (d.rg[0] !== d.rg[1] ? ' to ' + fdate(d.rg[1]) : '') + '</p>';
    h += '<div class="card"><div class="hd"><h3>Profit summary</h3>' + csv('summary') + '</div>' +
      '<div class="kv"><span>Sales (' + r.count + ' ' + lc(r.count === 1 ? ty.bill[0] : ty.bill[1]) + ')</span><span class="num b">' + money(r.sales) + '</span></div>' +
      '<div class="kv"><span>Cost of items sold</span><span class="num">-' + money(r.cogs) + '</span></div>' +
      '<div class="kv"><span>Expenses</span><span class="num">-' + money(r.expenses) + '</span></div>' +
      '<div class="kv tot"><span>Net profit</span><span class="num ' + (r.profit < 0 ? 'badc' : 'okc') + '">' + money(r.profit) + '</span></div>' +
      '<div class="mu sm">Profit = Sales minus cost of items sold minus expenses.' + (r.tax ? ' Sales are shown before tax. Tax collected: ' + money(r.tax) + '.' : '') + '</div>' +
      '<div class="kv" style="margin-top:6px"><span>Payments received</span><span class="num">' + money(r.received) + '</span></div></div>';
    h += '<div class="cols"><div>';
    h += '<div class="card"><div class="hd"><h3>Top ' + lc(ty.item[1]) + '</h3>' + csv('items') + '</div>' + (d.items.length ? barRows(d.items, 'amount', d.items[0].amount, money) : '<p class="mu sm">No sales in this period.</p>') + '</div>';
    h += '<div class="card"><div class="hd"><h3>Payment methods</h3>' + csv('methods') + '</div>' + (d.methods.length ? barRows(d.methods, 'amount', d.methods[0].amount, money) : '<p class="mu sm">No payments in this period.</p>') + '</div>';
    h += '</div><div>';
    h += '<div class="card"><div class="hd"><h3>Top ' + lc(ty.cust[1]) + '</h3>' + csv('custs') + '</div>' + (d.custs.length ? barRows(d.custs, 'amount', d.custs[0].amount, money) : '<p class="mu sm">No sales in this period.</p>') + '</div>';
    h += '<div class="card"><div class="hd"><h3>Expenses by category</h3>' + csv('cats') + '</div>' + (d.cats.length ? barRows(d.cats, 'amount', d.cats[0].amount, money) : '<p class="mu sm">No expenses in this period.</p>') + '</div>';
    h += '</div></div>';
    var dl = [];
    for (i = 0; i < Math.min(10, d.debt.length); i++) dl.push({ name: d.debt[i].c.name, amount: d.debt[i].bal, sub: d.debt[i].c.phone || '' });
    h += ecomReportHTML(d.rg[0], d.rg[1]) + caseReportHTML(d.rg[0], d.rg[1]);
    h += '<div class="card"><div class="hd"><div><h3 style="margin:0">Outstanding credit (Udhaar)</h3><div class="mu sm">All money owed to you today: <b class="num">' + money(totalOwed()) + '</b></div></div>' + csv('credit') + '</div>' + (dl.length ? barRows(dl, 'amount', dl[0].amount, money) : '<p class="mu sm">No one owes you money.</p>') + '</div>';
    return h;
  }
};
ACT['rep-range'] = function (el) { vs('reports', { range: 'month', from: '', to: '' }).range = el.getAttribute('data-r'); refresh(); };
CHG['rep-date'] = function (el) { var v = vs('reports', { range: 'month', from: '', to: '' }), rg = repRange(); v.from = rg[0]; v.to = rg[1]; if (validDate(el.value)) v[el.getAttribute('data-k')] = el.value; refresh(); };
ACT['rep-csv'] = function (el) {
  var d = repData(), r = d.r, k = el.getAttribute('data-k'), rows = [], i, per = d.rg[0] + ' to ' + d.rg[1];
  if (k === 'summary') rows = [['Report', 'Profit summary'], ['Period', per], ['Currency', S().currency], ['Sales', moneyPlain(r.sales)], ['Cost of items sold', moneyPlain(r.cogs)], ['Expenses', moneyPlain(r.expenses)], ['Net profit', moneyPlain(r.profit)], ['Tax collected', moneyPlain(r.tax)], ['Payments received', moneyPlain(r.received)], ['Number of bills', r.count]];
  else if (k === 'items') { rows = [['Item', 'Quantity sold', 'Amount', 'Period']]; var all = mapList(r.items, 'amount'); for (i = 0; i < all.length; i++) rows.push([all[i].name, qtyPlain(all[i].qty), moneyPlain(all[i].amount), per]); }
  else if (k === 'custs') { rows = [['Customer', 'Bills', 'Amount', 'Period']]; var ac = mapList(r.custs, 'amount'); for (i = 0; i < ac.length; i++) rows.push([ac[i].name, ac[i].count, moneyPlain(ac[i].amount), per]); }
  else if (k === 'methods') { rows = [['Payment method', 'Amount', 'Period']]; for (i = 0; i < d.methods.length; i++) rows.push([d.methods[i].name, moneyPlain(d.methods[i].amount), per]); }
  else if (k === 'cats') { rows = [['Expense category', 'Amount', 'Period']]; for (i = 0; i < d.cats.length; i++) rows.push([d.cats[i].name, moneyPlain(d.cats[i].amount), per]); }
  else { rows = [['Customer', 'Phone', 'Balance to receive']]; for (i = 0; i < d.debt.length; i++) rows.push([d.debt[i].c.name, d.debt[i].c.phone || '', moneyPlain(d.debt[i].bal)]); }
  exportCSV('Report-' + k, rows);
};

/* ---------- more (phone) ---------- */
ROUTES.more = {
  title: 'More',
  render: function () {
    var l = (T().f.cases ? [['items', T().item[1], 'box', 'Your price list for ' + lc(T().bill[1])]] : []).concat([['quotes', 'Quotations', 'file', 'Price offers you can convert to a ' + lc(T().bill[0])], ['expenses', 'Expenses', 'wallet', 'Rent, salaries, bills and other costs'], ['reports', 'Reports', 'chart', 'Sales, profit, top items, credit']], T().f.appts ? [['appts', 'Appointments', 'clock', 'Daily list, staff and WhatsApp reminders']] : [], T().f.projects ? [['projects', 'Projects', 'file', 'Status and deadlines']] : [], [ ['settings', 'Settings', 'gear', 'Business profile, bill design, backup'], ['install', 'Install on Phone or PC', 'down', 'Use it like an app, even offline']]).concat(RS && RS.moreRows ? RS.moreRows : [], [['about', 'About', 'info', 'Version, system check, support']]), h = '';
    l = l.concat([['files', 'Files', 'file', 'Receipts, agreements and photos'], ['cloud', 'Workspace & account', 'shield', 'Team, roles, sync and sign out']]).filter(function (x) { return !(window.QV && QV.hidden && QV.hidden[x[0]]); });
    for (var i = 0; i < l.length; i++) h += '<a class="row" href="#/' + l[i][0] + '"><div class="av">' + ic(l[i][2], 19) + '</div><div class="rm"><div class="rt">' + l[i][1] + '</div><div class="rs">' + esc(l[i][3]) + '</div></div>' + ic('chev', 18) + '</a>';
    return '<div class="card flat"><div class="rows">' + h + '</div></div><div class="card"><div class="hd"><div><h3 style="margin:0">Backup</h3><div class="mu sm">Last backup: ' + agoText(S().lastBackupAt) + '</div></div><button class="btn pri sml" data-act="backup">' + ic('down', 16) + 'Backup Now</button></div></div>';
  }
};
/* ---------- screens and cards that belong to particular business types ---------- */
function kvRow(a, b) { return '<div class="kv"><span>' + esc(a) + '</span><span>' + esc(b) + '</span></div>'; }
function apptBadge(a) { return badge(a.status === 'Done' ? 'ok' : a.status === 'Cancelled' || a.status === 'No-show' ? 'bad' : 'info', a.status || 'Booked'); }
function apptRow(a) {
  return '<button class="row" data-act="appt-edit" data-id="' + a.id + '"><div class="av neu" style="width:74px;font-size:12.5px">' + esc(fmtTime(a.time) || 'Any time') + '</div><div class="rm"><div class="rt">' + esc(a.customerName || 'No name') + '</div><div class="rs">' + esc([a.service, a.staff ? 'with ' + a.staff : ''].join(', ').replace(/^, |, $/g, '') || 'No service chosen') + '</div></div><div class="rr">' + apptBadge(a) + '</div></button>';
}
function projRow(p) {
  var c = getRec('customers', p.customerId), late = projectLate(p);
  return '<button class="row" data-act="proj-edit" data-id="' + p.id + '"><div class="av ' + (late ? 'bad' : p.status === 'Completed' ? 'ok' : 'info') + '">' + ic(late ? 'alert' : p.status === 'Completed' ? 'check' : 'file', 20) + '</div><div class="rm"><div class="rt">' + esc(p.name) + '</div><div class="rs">' + esc((c ? c.name : 'No client') + (p.deadline ? ', deadline ' + fdate(p.deadline) : '')) + '</div></div><div class="rr">' + badge(late ? 'bad' : p.status === 'Completed' ? 'ok' : p.status === 'Active' ? 'info' : '', late ? 'Late' : (p.status || 'Planned')) + '</div></button>';
}
function typeCards() {
  var ty = T(), t = today(), top = '', h = '', i, rows, list, n;
  if (ty.f.projects) { var m = mrr(); top += '<a class="card sum" href="#/customers"><span class="mu">Monthly recurring revenue (' + m.count + ' ' + (m.count === 1 ? 'retainer' : 'retainers') + ')</span><b class="num okc">' + money(m.amount) + '</b></a>'; }
  if (ty.f.ship) { var cs = codStats(); top += '<a class="card sum" href="#/reports"><span class="mu">COD pending from couriers (' + cs.count + ' ' + (cs.count === 1 ? 'order' : 'orders') + ')</span><b class="num warnc">' + money(cs.pending) + '</b></a>'; }
  if (ty.f.appts) {
    list = apptsOn(t); rows = '';
    for (i = 0; i < Math.min(6, list.length); i++) rows += apptRow(list[i]);
    h += listCard('Today\'s appointments', '<a class="btn sml pri" href="#/appts">' + (list.length > 6 ? 'See all ' + list.length : 'Appointments') + '</a>', rows, 'No appointments today. Open Appointments to book one.');
  }
  if (ty.f.event) {
    list = upcomingByDate(function (inv, td) { return !!inv.deliveryDate && inv.deliveryDate >= td; }); rows = '';
    for (i = 0; i < Math.min(5, list.length); i++) rows += '<a class="row" href="#/bill/' + list[i].id + '"><div class="av info">' + ic('file', 20) + '</div><div class="rm"><div class="rt">' + esc(list[i].customerName) + '</div><div class="rs">' + esc(list[i].number + ', ' + fdate(list[i].deliveryDate)) + '</div></div><div class="rr"><div class="ra num">' + money(invTotals(list[i]).total) + '</div><div class="rb">' + (invBalance(list[i]) > 0 ? 'Balance ' + money(invBalance(list[i])) : 'Paid') + '</div></div></a>';
    h += listCard('Upcoming bookings', '', rows, 'No bookings with a future date. Add an event date to a bill to see it here.');
  }
  if (ty.f.jobs) {
    list = upcomingByDate(function (inv) { return flowStatus(inv) !== 'Completed'; }); rows = '';
    for (i = 0; i < Math.min(6, list.length); i++) rows += '<a class="row" href="#/bill/' + list[i].id + '"><div class="av ' + (flowStatus(list[i]) === 'In progress' ? 'warn' : 'info') + '">' + ic('clock', 20) + '</div><div class="rm"><div class="rt">' + esc(list[i].customerName || 'Walk-in customer') + '</div><div class="rs">' + esc([list[i].deliveryDate ? fdate(list[i].deliveryDate) : 'No date', fmtTime(list[i].jobTime), list[i].shipAddress].join(', ').replace(/(, )+/g, ', ').replace(/, $/, '')) + '</div></div><div class="rr">' + badge(flowStatus(list[i]) === 'In progress' ? 'warn' : 'info', flowStatus(list[i])) + '</div></a>';
    h += listCard('Jobs to do', list.length > 6 ? '<a class="lnk sm" href="#/bills">See all ' + list.length + '</a>' : '', rows, 'No open jobs. Tap New Job to schedule one.');
  }
  if (ty.f.ship) {
    list = []; rows = '';
    for (i = 0; i < DB.invoices.length; i++) { var o = DB.invoices[i], s = o.orderStatus || 'New'; if (o.status !== 'cancelled' && (s === 'New' || s === 'Confirmed' || s === 'Packed')) list.push(o); }
    list.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    for (i = 0; i < Math.min(6, list.length); i++) rows += '<a class="row" href="#/bill/' + list[i].id + '"><div class="av info">' + ic('box', 20) + '</div><div class="rm"><div class="rt">' + esc(list[i].customerName) + '</div><div class="rs">' + esc(list[i].number + ', ' + (list[i].city || 'No city') + ', ' + (list[i].payType === 'cod' ? 'COD' : 'Prepaid')) + '</div></div><div class="rr">' + badge(list[i].orderStatus === 'Packed' ? 'warn' : 'info', list[i].orderStatus || 'New') + '</div></a>';
    h += listCard('Orders to ship', list.length > 6 ? '<a class="lnk sm" href="#/bills">See all ' + list.length + '</a>' : '', rows, 'No orders waiting to be shipped.');
  }
  if (ty.f.limit) {
    list = overLimit(); rows = '';
    for (i = 0; i < Math.min(5, list.length); i++) rows += '<a class="row" href="#/customer/' + list[i].c.id + '"><div class="av bad">' + ic('alert', 20) + '</div><div class="rm"><div class="rt">' + esc(list[i].c.name) + '</div><div class="rs">Limit ' + money(list[i].limit) + ', over by ' + money(list[i].over) + '</div></div><div class="rr"><div class="ra num badc">' + money(list[i].bal) + '</div></div></a>';
    h += listCard('Over credit limit', '', rows, 'No ' + lc(ty.cust[0]) + ' is over the credit limit.');
  }
  if (ty.f.projects) {
    list = openProjects(); rows = ''; n = 0;
    for (i = 0; i < Math.min(5, list.length); i++) rows += projRow(list[i]);
    h += listCard('Projects', '<a class="btn sml pri" href="#/projects">' + (list.length > 5 ? 'See all ' + list.length : 'Projects') + '</a>', rows, 'No open projects. Open Projects to add one.');
  }
  if (ty.f.cases) { var cc = caseCards(); top += cc.top; h = cc.body + h; }
  return { top: top, body: h };
}
/* extra facts and the status switch on a bill, by business type */
function billInfoHTML(inv, st) {
  var ty = T(), fl = flowOf(), h = '', i;
  if (ty.f.jobs) {
    if (inv.deliveryDate) h += kvRow('Job date', fdate(inv.deliveryDate) + (fmtTime(inv.jobTime) ? ', ' + fmtTime(inv.jobTime) : ''));
    if (inv.shipAddress) h += kvRow('Site address', inv.shipAddress);
  }
  if (ty.f.ship) {
    h += kvRow('Payment type', inv.payType === 'cod' ? 'Cash on Delivery' : 'Prepaid');
    if (inv.shipAddress || inv.city) h += kvRow('Delivery address', [inv.shipAddress, inv.city].join(', ').replace(/^, |, $/g, ''));
    if (inv.courier) h += kvRow('Courier', inv.courier);
    if (inv.tracking) h += kvRow('Tracking number', inv.tracking);
  }
  if (ty.f.event && inv.deliveryDate) h += kvRow('Event date', fdate(inv.deliveryDate));
  if (ty.f.delivery && inv.deliveryDate) h += kvRow('Delivery date', fdate(inv.deliveryDate));
  if (ty.f.wprice && inv.priceList) h += kvRow('Price list', inv.priceList === 'r' ? 'Retail' : 'Wholesale');
  if (fl && st !== 'cancelled') {
    h += '<div class="lbl" style="margin-top:8px">' + esc(fl.label) + '</div><div class="seg" style="flex-wrap:wrap">';
    for (i = 0; i < fl.list.length; i++) h += '<button style="flex:1 1 ' + (fl.list.length > 3 ? '30%' : 'auto') + '" class="' + (flowStatus(inv) === fl.list[i] ? 'on' : '') + '" data-act="ord-status" data-s="' + fl.list[i] + '">' + fl.list[i] + '</button>';
    h += '</div>';
  } else if (fl && inv.orderStatus === 'Returned') h += kvRow(fl.label, 'Returned');
  return h;
}
function billActsHTML(inv, st) {
  if (!T().f.ship || st === 'cancelled') return '';
  return '<button class="btn" data-act="wa-confirm">' + ic('chat', 18) + 'Confirm on WhatsApp</button><button class="btn" data-act="wa-track">' + ic('chat', 18) + 'Send Tracking on WhatsApp</button><button class="btn out" data-act="order-return">Mark as Returned</button>';
}
ACT['wa-confirm'] = function () {
  var inv = getRec('invoices', CURR.arg), cu = inv && getRec('customers', inv.customerId);
  if (inv) openWhatsApp(cu ? cu.phone : '', orderConfirmText(inv));
};
ACT['wa-track'] = function () {
  var inv = getRec('invoices', CURR.arg), cu = inv && getRec('customers', inv.customerId);
  if (!inv) return;
  if (!inv.courier && !inv.tracking) { toast('Add the courier name and tracking number first. Tap Edit.'); return; }
  openWhatsApp(cu ? cu.phone : '', trackingText(inv));
};
ACT['order-return'] = function () {
  var inv = getRec('invoices', CURR.arg), paid = inv ? invPaid(inv) : 0;
  if (!inv || inv.status === 'cancelled') return;
  confirmDlg({ title: 'Mark ' + inv.number + ' as returned?', msg: 'The order is closed as Returned. The stock goes back, and nothing is owed for it' + (paid > 0 ? '. The payment of ' + money(paid) + ' is reversed, so give this money back' : '') + '.', ok: 'Mark as Returned', danger: true }, function () {
    returnOrder(inv.id); toast(inv.number + ' marked as Returned. Stock is back.'); refresh();
  });
};

/* ---------- appointments ---------- */
function openApptForm(id, date) {
  var a = id ? getRec('appointments', id) : null, names = [], svc = [], i;
  for (i = 0; i < DB.customers.length && i < 400; i++) names.push(DB.customers[i].name);
  for (i = 0; i < DB.items.length && i < 400; i++) svc.push(DB.items[i].name);
  var body = (a ? '<div class="acts" style="margin-bottom:14px"><button class="btn" data-act="wa-appt">' + ic('chat', 18) + 'Send Reminder on WhatsApp</button>' + (a.invoiceId && getRec('invoices', a.invoiceId) ? '<a class="btn" href="#/bill/' + a.invoiceId + '">Open ' + esc(lc(T().bill[0])) + '</a>' : '<button class="btn" data-act="appt-bill">' + ic('bill', 18) + 'Create ' + esc(lc(T().bill[0])) + '</button>') + '</div>' : '') +
    '<div class="g2">' + fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: a ? a.date : (date || today()) }) + fld({ n: 'time', label: 'Time', type: 'time', req: 1, val: a ? a.time : '' }) + '</div>' +
    fld({ n: 'name', label: T().cust[0] + ' name', req: 1, val: a ? a.customerName : '', max: 80, attrs: 'list="dl-an" data-chg="appt-name" autocomplete="off"' }) + datalist('dl-an', names) +
    fld({ n: 'phone', label: 'Phone / WhatsApp', type: 'tel', val: a ? a.phone : '', max: 24, hint: 'Used for the WhatsApp reminder.' }) +
    fld({ n: 'service', label: 'Service', val: a ? a.service : '', max: 80, attrs: 'list="dl-as" autocomplete="off"' }) + datalist('dl-as', svc) +
    '<div class="g2">' + fld({ n: 'staff', label: 'Staff member', val: a ? a.staff : '', max: 40, attrs: 'list="dl-st" autocomplete="off"' }) + datalist('dl-st', staffNames()) + fld({ n: 'status', label: 'Status', type: 'select', opts: APPT_STATUS, val: a ? a.status : 'Booked' }) + '</div>' +
    fld({ n: 'note', label: 'Note (optional)', max: 160, val: a ? a.note : '' });
  function read() {
    var root = mroot(), v = validator(root), date2 = v.date('date', true), time = fval(root, 'time'), name = v.text('name', true, 'Enter the name.'), phone = v.text('phone');
    if (!fmtTime(time)) v.err('time', 'Choose the time.');
    if (phone && phone.replace(/\D/g, '').length < 7) v.err('phone', 'This phone number is too short.');
    if (!v.ok) return null;
    var rec = a || { id: uid(), createdAt: Date.now(), invoiceId: '' }, c = null;
    for (var k = 0; k < DB.customers.length; k++) { if (lc(DB.customers[k].name) === lc(name)) { c = DB.customers[k]; break; } }
    rec.date = date2; rec.time = time; rec.customerName = name; rec.customerId = c ? c.id : ''; rec.phone = phone || (c ? c.phone || '' : ''); rec.service = fval(root, 'service'); rec.staff = fval(root, 'staff'); rec.status = fval(root, 'status') || 'Booked'; rec.note = fval(root, 'note');
    return saveRec('appointments', rec);
  }
  openModal({
    title: a ? 'Appointment' : 'New appointment', body: body,
    foot: (a ? '<button class="btn dng" data-act="appt-del" style="flex:0 0 auto" aria-label="Delete appointment">' + ic('trash', 18) + '</button>' : '<button class="btn out" data-act="modal-x">Cancel</button>') + '<button class="btn pri" data-act="appt-save" data-primary="1">Save appointment</button>',
    on: {
      'appt-save': function () { var r = read(); if (!r) return; closeModal(); toast('Appointment saved for ' + fmtTime(r.time) + '.'); if (VS.appts) VS.appts.d = r.date; refresh(); },
      'appt-del': function () { confirmDlg({ title: 'Delete this appointment?', msg: (a.customerName || 'This appointment') + ' on ' + fdate(a.date) + ' will be removed.', ok: 'Delete', danger: true }, function () { delRec('appointments', a.id); closeModal(); toast('Appointment deleted.'); refresh(); }); },
      'wa-appt': function () { var r = read(); if (r) openWhatsApp(r.phone, apptReminderText(r)); },
      'appt-bill': function () {
        var r = read(); if (!r) return;
        closeModal();
        PENDING_APPT = r.id;
        go('#/bill-edit/new' + (r.customerId ? '/' + r.customerId : ''));
      }
    }
  });
}
var PENDING_APPT = '';
CHG['appt-name'] = function (el) {
  var root = mroot(), ph = fel(root, 'phone');
  if (!ph || ph.value) return;
  for (var k = 0; k < DB.customers.length; k++) { if (lc(DB.customers[k].name) === lc(el.value.replace(/^\s+|\s+$/g, ''))) { ph.value = DB.customers[k].phone || ''; break; } }
};
ACT['appt-new'] = function () { openApptForm(null, VS.appts ? VS.appts.d : today()); };
ACT['appt-edit'] = function (el) { openApptForm(el.getAttribute('data-id')); };
ACT['appt-day'] = function (el) { var v = vs('appts', { d: today() }), d = +el.getAttribute('data-d'); v.d = d === 0 ? today() : addDays(v.d, d); refresh(); };
CHG['appt-date'] = function (el) { if (validDate(el.value)) { vs('appts', { d: today() }).d = el.value; refresh(); } };
ROUTES.appts = {
  title: 'Appointments', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  actions: function () { return addBtn('appt-new', 'New appointment'); },
  render: function () {
    var v = vs('appts', { d: today() }), list = apptsOn(v.d), h = '', i, booked = 0;
    for (i = 0; i < list.length; i++) { if ((list[i].status || 'Booked') === 'Booked') booked++; }
    h += '<div class="card"><div style="display:flex;gap:8px;align-items:center"><button class="btn out" data-act="appt-day" data-d="-1" aria-label="Previous day" style="flex:none;padding:0 12px">' + ic('back', 18) + '</button><input type="date" value="' + v.d + '" data-chg="appt-date" aria-label="Day" style="flex:1"><button class="btn out" data-act="appt-day" data-d="1" aria-label="Next day" style="flex:none;padding:0 12px">' + ic('chev', 18) + '</button></div>' +
      '<div class="hd" style="margin:12px 0 0"><div><b>' + esc(apptDateText(v.d)) + (v.d === today() ? ' (today)' : '') + '</b><div class="mu sm">' + list.length + ' ' + (list.length === 1 ? 'appointment' : 'appointments') + ', ' + booked + ' still to come</div></div>' + (v.d === today() ? '' : '<button class="btn sml" data-act="appt-day" data-d="0">Today</button>') + '</div></div>';
    if (!list.length) h += '<div class="card">' + emptyHTML('clock', 'No appointments on this day', 'Book the client, the service, the time and the staff member. Send a WhatsApp reminder with one tap.', '<button class="btn pri" data-act="appt-new">New appointment</button>') + '</div>';
    else { h += '<div class="card flat"><div class="rows">'; for (i = 0; i < list.length; i++) h += apptRow(list[i]); h += '</div></div>'; }
    return h + fab('appt-new', 'New appointment');
  }
};

/* ---------- projects ---------- */
function openProjForm(id) {
  var p = id ? getRec('projects', id) : null, co = [['', 'No client']], i, cs = DB.customers.slice().sort(function (a, b) { return lc(a.name) < lc(b.name) ? -1 : 1; });
  for (i = 0; i < cs.length && i < 500; i++) co.push([cs[i].id, cs[i].name]);
  openModal({
    title: p ? 'Edit project' : 'New project',
    body: fld({ n: 'name', label: 'Project name', req: 1, val: p ? p.name : '', max: 80 }) + fld({ n: 'customerId', label: T().cust[0], type: 'select', opts: co, val: p ? p.customerId : '' }) +
      '<div class="g2">' + fld({ n: 'status', label: 'Status', type: 'select', opts: PROJECT_STATUS, val: p ? p.status : 'Active' }) + fld({ n: 'deadline', label: 'Deadline', type: 'date', val: p ? p.deadline : '' }) + '</div>' + fld({ n: 'note', label: 'Note (optional)', type: 'textarea', rows: 2, val: p ? p.note : '' }),
    foot: (p ? '<button class="btn dng" data-act="proj-del" style="flex:0 0 auto" aria-label="Delete project">' + ic('trash', 18) + '</button>' : '<button class="btn out" data-act="modal-x">Cancel</button>') + '<button class="btn pri" data-act="proj-save" data-primary="1">Save project</button>',
    on: {
      'proj-save': function () {
        var root = mroot(), v = validator(root), name = v.text('name', true, 'Enter the project name.'), dl = v.date('deadline');
        if (!v.ok) return;
        var rec = p || { id: uid(), createdAt: Date.now() };
        rec.name = name; rec.customerId = fval(root, 'customerId'); rec.status = fval(root, 'status') || 'Active'; rec.deadline = dl; rec.note = fval(root, 'note');
        saveRec('projects', rec); closeModal(); toast('Project saved.'); refresh();
      },
      'proj-del': function () { confirmDlg({ title: 'Delete ' + p.name + '?', msg: 'The project will be removed. Invoices are not changed.', ok: 'Delete', danger: true }, function () { delRec('projects', p.id); closeModal(); toast('Project deleted.'); refresh(); }); }
    }
  });
}
ACT['proj-new'] = function () { openProjForm(null); };
ACT['proj-edit'] = function (el) { openProjForm(el.getAttribute('data-id')); };
ROUTES.projects = {
  title: 'Projects', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  actions: function () { return addBtn('proj-new', 'New project'); },
  render: function () {
    var open = openProjects(), done = [], h = '', i;
    for (i = 0; i < DB.projects.length; i++) { if (DB.projects[i].status === 'Completed') done.push(DB.projects[i]); }
    if (!DB.projects.length) return '<div class="card">' + emptyHTML('file', 'No projects yet', 'Add each client project with its status and deadline, so nothing is delivered late.', '<button class="btn pri" data-act="proj-new">New project</button>') + '</div>' + fab('proj-new', 'New project');
    h += '<div class="card flat"><div class="hd"><h3>Open projects (' + open.length + ')</h3></div>' + (open.length ? '<div class="rows" style="border-top:0">' : '<p class="mu sm" style="padding:0 16px 16px">All projects are completed.</p>');
    for (i = 0; i < open.length; i++) h += projRow(open[i]);
    h += (open.length ? '</div>' : '') + '</div>';
    if (done.length) { h += '<div class="card flat"><div class="hd"><h3>Completed (' + done.length + ')</h3></div><div class="rows" style="border-top:0">'; for (i = 0; i < Math.min(done.length, 50); i++) h += projRow(done[i]); h += '</div></div>'; }
    return h + fab('proj-new', 'New project');
  }
};

/* ---------- reports for the online store ---------- */
function ecomReportHTML(from, to) {
  if (!T().f.ship) return '';
  var e = ecomStats(from, to), cs = codStats(), order = FLOWS.ship.list.concat(FLOWS.ship.ends), rows = [], max = 0, i;
  for (i = 0; i < order.length; i++) { var n = e.by[order[i]] || 0; if (n > max) max = n; rows.push({ name: order[i], amount: n }); }
  return '<div class="card"><div class="hd"><h3>Orders by status</h3><button class="btn sml out" data-act="rep-csv" data-k="orders">' + ic('down', 15) + 'CSV</button></div>' + (e.total ? barRows(rows, 'amount', max, function (x) { return String(x); }) : '<p class="mu sm">No orders in this period.</p>') +
    '<div class="kv" style="margin-top:8px"><span>Return rate (returned out of delivered and returned)</span><b class="num ' + (e.ratePm >= 150 ? 'badc' : '') + '">' + fmtScaled(e.ratePm, 1, { trim: 'tail' }) + '%</b></div>' +
    '<div class="kv"><span>COD received in this period</span><b class="num okc">' + money(e.codReceived) + '</b></div><div class="kv"><span>COD pending from couriers now (' + cs.count + ')</span><b class="num warnc">' + money(cs.pending) + '</b></div></div>';
}
var _repCsv = ACT['rep-csv'];
ACT['rep-csv'] = function (el) {
  if (el.getAttribute('data-k') !== 'orders') { _repCsv(el); return; }
  var rg = repRange(), e = ecomStats(rg[0], rg[1]), cs = codStats(), order = FLOWS.ship.list.concat(FLOWS.ship.ends), rows = [['Order status', 'Orders', 'Period']], i;
  for (i = 0; i < order.length; i++) rows.push([order[i], e.by[order[i]] || 0, rg[0] + ' to ' + rg[1]]);
  rows.push(['Return rate %', fmtScaled(e.ratePm, 1, { trim: 'tail' }), '']); rows.push(['COD received', moneyPlain(e.codReceived), '']); rows.push(['COD pending now', moneyPlain(cs.pending), '']);
  exportCSV('Report-orders', rows);
};
/* ---------- cases: screens for Dental Lab and Advocate Diary ---------- */
function caseFlag(c, t) {
  t = t || today();
  if (!caseOpen(c)) return null;
  if (c.mode === 'lab') {
    if (!c.dueDate) return null;
    if (c.dueDate < t) return ['bad', 'Overdue'];
    return c.dueDate === t ? ['warn', 'Due today'] : null;
  }
  if (!c.nextDate) return null;
  if (c.nextDate < t) return ['bad', 'Pending update'];
  if (c.nextDate === t) return ['warn', 'Hearing today'];
  return c.nextDate === addDays(t, 1) ? ['info', 'Hearing tomorrow'] : null;
}
function caseKind(c) {
  var s = c.status;
  if (c.mode === 'lab') return s === 'Delivered' ? 'ok' : s === 'Completed' ? 'info' : s === 'Remake' ? 'bad' : s === 'Trial' ? 'warn' : '';
  return s === 'Active' ? 'info' : s === 'Adjourned' ? 'warn' : s === 'Decided' ? 'ok' : '';
}
function caseSub(c) {
  if (c.mode === 'lab') return c.number + ', ' + (c.customerName || 'No doctor') + (c.dueDate ? ', due ' + fdate(c.dueDate) : '');
  return (c.caseNo || c.number) + (c.court ? ', ' + c.court : '') + (c.nextDate && caseOpen(c) ? ', next hearing ' + fdate(c.nextDate) : '');
}
function caseRow(c, t) {
  var fl = caseFlag(c, t), shut = !caseOpen(c);
  return '<a class="row" href="#/case/' + c.id + '"><div class="av ' + (fl ? fl[0] : shut ? 'ok' : 'info') + '">' + ic(fl && fl[0] === 'bad' ? 'alert' : shut ? 'check' : c.mode === 'law' ? 'file' : 'clock', 20) + '</div><div class="rm"><div class="rt" style="white-space:normal">' + esc(caseTitle(c)) + '</div><div class="rs">' + esc(caseSub(c)) + '</div></div>' +
    '<div class="rr">' + badge(caseKind(c), c.status) + (fl ? '<div class="rb">' + badge(fl[0], fl[1]) + '</div>' : '') + '</div></a>';
}
function caseRows(list, max, t) { var h = ''; for (var i = 0; i < Math.min(max, list.length); i++) h += caseRow(list[i], t); return h; }
function seeAll(n, max, f) { return n > max ? '<a class="lnk sm" href="#/cases/' + f + '">See all ' + n + '</a>' : ''; }

/* dashboard cards */
function caseCards() {
  var mode = caseMode(), t = today(), top = '', h = '', i;
  if (mode === 'lab') {
    var d = labDue(t), ub = unbilledCases(''), amt = 0;
    for (i = 0; i < ub.length; i++) amt += caseAmount(ub[i]);
    top += '<a class="card sum" href="#/cases/unbilled"><span class="mu">Work not invoiced yet (' + ub.length + ' ' + (ub.length === 1 ? 'case' : 'cases') + ')</span><b class="num warnc">' + money(amt) + '</b></a>';
    h += '<div class="card flat' + (d.overdue.length ? ' hot' : '') + '"><div class="hd"><h3' + (d.overdue.length ? ' class="badc"' : '') + '>Overdue cases (' + d.overdue.length + ')</h3>' + seeAll(d.overdue.length, 6, 'overdue') + '</div>' +
      (d.overdue.length ? '<div class="rows" style="border-top:0">' + caseRows(d.overdue, 6, t) + '</div>' : '<p class="mu sm" style="padding:0 16px 16px">No case is overdue.</p>') + '</div>';
    h += listCard('Due today (' + d.today.length + ')', seeAll(d.today.length, 6, 'today'), caseRows(d.today, 6, t), 'No case is due today.');
  } else if (mode === 'law') {
    var a = hearingAlerts(t);
    if (a.pending.length) top += '<div class="card flat hot" id="pendingCard"><div class="hd"><div style="min-width:0"><h3 class="badc" style="margin:0">Pending update (' + a.pending.length + ')</h3><div class="mu sm">The hearing date has passed. Write what happened and set the next date.</div></div>' + seeAll(a.pending.length, 6, 'pending') + '</div><div class="rows" style="border-top:0">' + caseRows(a.pending, 6, t) + '</div></div>';
    h += listCard('Today\'s hearings (' + a.today.length + ')', seeAll(a.today.length, 8, 'today'), caseRows(a.today, 8, t), 'No hearings today.');
    h += listCard('Tomorrow\'s hearings (' + a.tomorrow.length + ')', '', caseRows(a.tomorrow, 8, t), 'No hearings tomorrow.');
    h += listCard('In 2 to 3 days (' + a.later.length + ')', (a.next3.length ? '<a class="lnk sm" href="#/cases/next3">Next 3 days</a>' : ''), caseRows(a.later, 8, t), 'No hearings in 2 to 3 days.');
  }
  return { top: top, body: h };
}
/* shown once when the app opens: hearings that need an update, and hearings in the next 3 days */
var CASE_ALERT_SHOWN = false;
function caseOpenAlert() {
  if (CASE_ALERT_SHOWN || !DB || !S().setupDone || caseMode() !== 'law') return false;
  var t = today(), a = hearingAlerts(t), b = '';
  if (!a.pending.length && !a.next3.length) return false;
  CASE_ALERT_SHOWN = true;
  if (a.pending.length) b += '<div class="ban bad" style="margin-bottom:8px"><div class="gr">' + ic('alert', 18) + ' Pending update: ' + a.pending.length + ' ' + (a.pending.length === 1 ? 'case' : 'cases') + '. The hearing date has passed without an update.</div></div><div class="rows" style="margin-bottom:16px">' + caseRows(a.pending, 20, t) + '</div>';
  if (a.next3.length) b += '<div class="lbl">Hearings in the next 3 days (' + a.next3.length + ')</div><div class="rows">' + caseRows(a.next3, 30, t) + '</div>';
  openModal({ title: 'Diary alerts', body: b, foot: '<button class="btn pri" data-act="modal-x" data-primary="1">OK</button>' });
  return true;
}

/* ---------- case list ---------- */
function caseFilters(mode) {
  var cfg = caseCfg(mode), l = [['open', 'Open']], i;
  if (mode === 'lab') l.push(['overdue', 'Overdue'], ['today', 'Due today'], ['unbilled', 'Not invoiced']);
  else l.push(['pending', 'Pending update'], ['today', 'Today'], ['next3', 'Next 3 days']);
  for (i = 0; i < cfg.statuses.length; i++) l.push(['s:' + cfg.statuses[i], cfg.statuses[i]]);
  l.push(['all', 'All']);
  return l;
}
function caseMatch(c, f, t) {
  if (f === 'all') return true;
  if (f === 'open') return caseOpen(c);
  if (f.substr(0, 2) === 's:') return c.status === f.substr(2);
  if (c.mode === 'lab') {
    if (f === 'overdue') return caseLate(c, t);
    if (f === 'today') return caseOpen(c) && c.dueDate === t;
    return f === 'unbilled' && !caseBilled(c) && caseAmount(c) > 0;
  }
  if (!caseOpen(c) || !c.nextDate) return false;
  if (f === 'pending') return c.nextDate < t;
  if (f === 'today') return c.nextDate === t;
  return f === 'next3' && c.nextDate >= t && c.nextDate <= addDays(t, 3);
}
function caseSortKey(c) { return caseOpen(c) ? '0' + ((c.mode === 'lab' ? c.dueDate : c.nextDate) || '9999-99-99') : '1'; }
LISTS.cases = function () {
  var mode = caseMode(), v = vs('cases', { q: '', f: 'open', n: 50 }), q = lc(v.q).replace(/^\s+|\s+$/g, ''), t = today(), all = casesOf(mode), arr = [], i;
  for (i = 0; i < all.length; i++) {
    var c = all[i];
    if (!caseMatch(c, v.f || 'open', t)) continue;
    if (q && lc([c.number, c.title, c.patient, c.customerName, c.caseNo, c.court, c.opposing].join(' ')).indexOf(q) < 0) continue;
    arr.push(c);
  }
  if (!arr.length) {
    if (!all.length) return '<div class="card">' + emptyHTML('file', 'No cases yet', mode === 'lab' ? 'Add each case with the doctor, patient, work and due date. You will see what is due today and what is overdue.' : 'Add each case with its court, hearings and fee. You will see today\'s hearings and what needs an update.', '<button class="btn pri" data-act="case-new">New case</button>') + '</div>';
    return '<div class="card">' + emptyHTML('search', 'Nothing found', 'No cases match this search or filter.') + '</div>';
  }
  arr.sort(function (a, b) { var x = caseSortKey(a), y = caseSortKey(b); return x < y ? -1 : x > y ? 1 : (b.createdAt || 0) - (a.createdAt || 0); });
  var n = Math.min(arr.length, v.n || 50);
  return '<div class="card flat"><div class="rows">' + caseRows(arr, n, t) + '</div>' + moreBtn('cases', arr.length, n) + '</div>';
};
ROUTES.cases = {
  title: 'Cases',
  actions: function () { return caseMode() ? addBtn('case-new', 'New case') : ''; },
  render: function (r) {
    var mode = caseMode(), i;
    if (!mode) return '<div class="card">' + emptyHTML('file', 'Cases are not part of this business type', 'Cases are used by the Dental Lab and Advocate Diary business types. You can change the business type in Settings. Your data is always kept.', '<a class="btn pri" href="#/settings">Open Settings</a>') + '</div>';
    var v = vs('cases', { q: '', f: 'open', n: 50 }), fl = caseFilters(mode), ok = false;
    if (r.arg) {
      for (i = 0; i < fl.length; i++) { if (fl[i][0] === r.arg) ok = true; }
      v.f = ok ? r.arg : 'open'; v.q = ''; v.n = 50;
      go('#/cases', true);
      return null;
    }
    for (i = 0; i < fl.length; i++) { if (fl[i][0] === v.f) ok = true; }
    if (!ok) v.f = 'open';
    var all = casesOf(mode), open = 0, t = today(), hot = 0;
    for (i = 0; i < all.length; i++) { if (caseOpen(all[i])) { open++; var f = caseFlag(all[i], t); if (f && f[0] === 'bad') hot++; } }
    return '<div class="tools">' + searchBox('cases', mode === 'lab' ? 'Search patient, doctor or case' : 'Search title, client, court or number') + '</div>' + chipsHTML('cases', fl, v.f) +
      '<div class="card sum"><span class="mu">Open cases' + (hot ? ', ' + hot + ' ' + (mode === 'lab' ? 'overdue' : 'pending update') : '') + '</span><b class="num' + (hot ? ' badc' : '') + '">' + open + '</b></div>' +
      '<div id="list">' + LISTS.cases() + '</div>' + fab('case-new', 'New case');
  }
};

/* ---------- case form ---------- */
function openCaseForm(id, custId) {
  var c = id ? getRec('cases', id) : null, mode = c ? c.mode : caseMode();
  if (!mode) return;
  var cfg = caseCfg(mode), ty = T(), t = today(), cw = lc(ty.cust[0]), i, b = '', locked = !!(c && mode === 'lab' && caseBilled(c));
  var co = [['', 'Choose a ' + cw]], cs = DB.customers.slice().sort(function (a, b2) { return lc(a.name) < lc(b2.name) ? -1 : 1; });
  for (i = 0; i < cs.length && i < 1000; i++) co.push([cs[i].id, cs[i].name]);
  b += fld({ n: 'customerId', label: mode === 'lab' ? 'Doctor or clinic' : 'Client', type: 'select', opts: co, val: c ? c.customerId : (custId || ''), attrs: locked ? 'disabled' : '' });
  if (!locked) b += fld({ n: 'newName', label: 'Or add a new ' + cw, ph: 'Type the name', max: 60, hint: 'Leave this empty if you chose one above.' });
  if (mode === 'lab') {
    var io = [['', 'Choose from price list']];
    for (i = 0; i < DB.items.length && i < 500; i++) io.push([DB.items[i].id, DB.items[i].name + ' (' + money(DB.items[i].price) + ')']);
    b += fld({ n: 'patient', label: 'Patient name', req: 1, val: c ? c.patient : '', max: 60 }) +
      '<div class="g2">' + fld({ n: 'kind', label: 'Case type', type: 'select', opts: cfg.kinds, val: c ? c.kind : 'Crown' }) + fld({ n: 'teeth', label: 'Tooth numbers', val: c ? c.teeth : '', ph: '11, 12, 21', max: 60 }) + '</div>' +
      '<div class="g2">' + fld({ n: 'shade', label: 'Shade', val: c ? c.shade : '', ph: 'A2', max: 20 }) + fld({ n: 'material', label: 'Material', val: c ? c.material : '', ph: 'Zirconia, PFM, E-max', max: 40, attrs: 'list="dl-mat" autocomplete="off"' }) + '</div>' +
      datalist('dl-mat', ['Zirconia', 'PFM', 'E-max', 'Acrylic', 'Flexible', 'Cast Metal', 'Composite', 'Titanium']) +
      (DB.items.length && !locked ? fld({ n: 'itemId', label: 'Service from price list (optional)', type: 'select', opts: io, val: c ? c.itemId || '' : '', attrs: 'data-chg="case-item"' }) : '') +
      '<div class="g2">' + fld({ n: 'units', label: 'Units', type: 'dec', req: 1, val: c ? qtyPlain(c.units) : '1', attrs: locked ? 'disabled' : '' }) + fld({ n: 'rate', label: 'Price per unit', type: 'money', val: c ? moneyIn(c.rate) : '', ph: '0', attrs: locked ? 'disabled' : '' }) + '</div>' +
      (locked ? '<p class="mu sm" style="margin:-4px 0 12px">This case is already invoiced, so the doctor, units and price are locked. Cancel the invoice to change them.</p>' : '') +
      '<div class="g2">' + fld({ n: 'openDate', label: 'Receiving date', type: 'date', req: 1, val: c ? c.openDate : t }) + fld({ n: 'dueDate', label: 'Due date', type: 'date', val: c ? c.dueDate : addDays(t, 5) }) + '</div>';
  } else {
    b += fld({ n: 'title', label: 'Case title', req: 1, val: c ? c.title : '', ph: 'Ahmed Khan vs Bilal Hussain', max: 100 }) +
      '<div class="g2">' + fld({ n: 'caseNo', label: 'Case number', val: c ? c.caseNo : '', ph: 'Civil Suit 412/2026', max: 40 }) + fld({ n: 'kind', label: 'Case type', type: 'select', opts: cfg.kinds, val: c ? c.kind : 'Civil' }) + '</div>' +
      fld({ n: 'court', label: 'Court', val: c ? c.court : '', ph: 'Civil Court, Lahore', max: 80 }) + fld({ n: 'opposing', label: 'Opposing party', val: c ? c.opposing : '', max: 80 }) +
      '<div class="g2">' + fld({ n: 'openDate', label: 'Filing date', type: 'date', val: c ? c.openDate : t }) + fld({ n: 'fee', label: 'Agreed fee', type: 'money', val: c ? moneyIn(c.fee) : '', ph: '0' }) + '</div>' +
      '<div class="g2">' + fld({ n: 'nextDate', label: 'Next hearing date', type: 'date', val: c ? c.nextDate : '' }) + fld({ n: 'nextPurpose', label: 'Purpose of hearing', val: c ? c.nextPurpose : '', ph: 'Evidence, arguments', max: 120 }) + '</div>';
  }
  b += fld({ n: 'status', label: 'Status', type: 'select', opts: cfg.statuses, val: c ? c.status : cfg.statuses[0] }) + fld({ n: 'notes', label: 'Notes (optional)', type: 'textarea', rows: 3, val: c ? c.notes : '' });
  openModal({
    title: c ? 'Edit case ' + c.number : 'New case',
    body: b,
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="case-save" data-primary="1">Save case</button>',
    on: {
      'case-save': function () {
        var root = mroot(), v = validator(root), cid = locked ? c.customerId : fval(root, 'customerId'), nn = locked ? '' : v.text('newName'), rec = c || { id: '', mode: mode, history: [] };
        if (!cid && !nn) v.err('customerId', 'Choose a ' + cw + ' or type a new name below.');
        var od, dd, nd, units = 0, rate = 0, fee = 0, main;
        if (mode === 'lab') {
          main = v.text('patient', true, 'Enter the patient name.');
          units = locked ? c.units : v.dec('units', 3, { req: true, pos: true, max: MAXQTY }); rate = locked ? c.rate : v.money('rate');
          od = v.date('openDate', true); dd = v.date('dueDate');
          if (od && dd && dd < od) v.err('dueDate', 'The due date cannot be before the receiving date.');
        } else {
          main = v.text('title', true, 'Enter the case title.');
          od = v.date('openDate'); fee = v.money('fee'); nd = v.date('nextDate');
        }
        if (!v.ok) return;
        if (!cid) { cid = saveRec('customers', { id: uid(), name: nn, phone: '', email: '', address: '', note: '', active: true, monthlyFee: 0, createdAt: Date.now() }).id; }
        var cu = getRec('customers', cid), st = fval(root, 'status');
        rec.customerId = cid; rec.customerName = cu ? cu.name : '';
        rec.kind = fval(root, 'kind'); rec.openDate = od; rec.notes = fval(root, 'notes');
        if (mode === 'lab') {
          rec.patient = main; rec.teeth = fval(root, 'teeth'); rec.shade = fval(root, 'shade'); rec.material = fval(root, 'material');
          rec.units = units; rec.rate = rate; rec.dueDate = dd;
          if (!locked && fel(root, 'itemId')) rec.itemId = fval(root, 'itemId');
        } else {
          rec.title = main; rec.caseNo = fval(root, 'caseNo'); rec.court = fval(root, 'court'); rec.opposing = fval(root, 'opposing'); rec.fee = fee;
          if (!(rec.hearings instanceof Array)) rec.hearings = [];
          var np = nd ? fval(root, 'nextPurpose') : '';
          if (c && (nd !== (c.nextDate || '') || np !== (c.nextPurpose || ''))) logCase(rec, nd ? 'Next hearing on ' + fdate(nd) + (np ? ' (' + np + ')' : '') : 'Next hearing date removed');
          rec.nextDate = nd; rec.nextPurpose = np;
        }
        if (c && st && st !== c.status && cfg.statuses.indexOf(st) >= 0) logCase(rec, 'Status changed from ' + c.status + ' to ' + st);
        rec.status = st || cfg.statuses[0];
        if (mode === 'lab' && rec.status === 'Delivered' && !rec.deliveredOn) rec.deliveredOn = today();
        if (mode === 'law' && !caseOpen(rec)) { rec.nextDate = ''; rec.nextPurpose = ''; }
        saveCase(rec);
        closeModal(); toast('Case ' + rec.number + ' saved.');
        if (c) refresh(); else go('#/case/' + rec.id);
      }
    }
  });
}
CHG['case-item'] = function (el) {
  var it = getRec('items', el.value), root = mroot(), r = fel(root, 'rate');
  if (it && r && !r.disabled) r.value = moneyPlain(it.price);
};
ACT['case-new'] = function (el) {
  if (!caseMode()) { toast('Cases are used by the Dental Lab and Advocate Diary business types.'); return; }
  openCaseForm(null, el && el.getAttribute ? el.getAttribute('data-cust') : '');
};
ACT['case-edit'] = function () { openCaseForm(CURR.arg); };

/* ---------- one case ---------- */
function casePayments(c) {
  var ids = {}, out = [], list = caseInvoices(c), i, j;
  for (i = 0; i < list.length; i++) ids[list[i].id] = 1;
  for (i = 0; i < DB.payments.length; i++) {
    var p = DB.payments[i], a = 0;
    if (p['void']) continue;
    for (j = 0; j < p.allocs.length; j++) { if (ids[p.allocs[j].invoiceId]) a += p.allocs[j].amount; }
    if (a > 0) out.push({ p: p, a: a });
  }
  return out.sort(function (x, y) { return x.p.date > y.p.date ? -1 : x.p.date < y.p.date ? 1 : (y.p.createdAt || 0) - (x.p.createdAt || 0); });
}
ROUTES['case'] = {
  nav: 'cases', back: '#/cases',
  title: function (r) { var c = getRec('cases', r.arg); return c ? c.number : 'Case'; },
  actions: function (r) { return getRec('cases', r.arg) ? '<button class="btn sml out dsk" data-act="case-edit">' + ic('edit', 16) + 'Edit</button>' : ''; },
  render: function (r) {
    var c = getRec('cases', r.arg), t = today(), h = '', i;
    if (!c) return '<div class="card">' + emptyHTML('file', 'Not found', 'This case does not exist.', '<a class="btn pri" href="#/cases">Back to cases</a>') + '</div>';
    var cfg = caseCfg(c.mode), fl = caseFlag(c, t), cu = getRec('customers', c.customerId), lab = c.mode === 'lab';
    var who = cu ? '<a class="lnk" style="min-width:44px;justify-content:flex-end" href="#/customer/' + cu.id + '">' + esc(cu.name) + '</a>' : esc(c.customerName || 'Not set');
    h += '<div class="card"><div class="hd"><div style="min-width:0"><h3 style="margin:0;font-size:18px">' + esc(caseTitle(c)) + '</h3><div class="mu sm">' + esc(c.number) + '</div></div><div>' + badge(caseKind(c), c.status) + (fl ? ' ' + badge(fl[0], fl[1]) : '') + '</div></div>';
    h += '<div class="kv" style="align-items:center"><span>' + (lab ? 'Doctor or clinic' : 'Client') + '</span><span>' + who + '</span></div>';
    if (lab) {
      h += kvRow('Patient', c.patient || 'Not set') + kvRow('Case type', c.kind || 'Other') + (c.teeth ? kvRow('Tooth numbers', c.teeth) : '') + (c.shade ? kvRow('Shade', c.shade) : '') + (c.material ? kvRow('Material', c.material) : '') + kvRow('Units', fmtQty(c.units || 0)) +
        kvRow('Receiving date', fdate(c.openDate) || 'Not set') + kvRow('Due date', c.dueDate ? fdate(c.dueDate) + (caseLate(c, t) ? ' (' + daysBetween(c.dueDate, t) + ' ' + (daysBetween(c.dueDate, t) === 1 ? 'day' : 'days') + ' late)' : '') : 'Not set') + (c.deliveredOn && c.status === 'Delivered' ? kvRow('Delivered on', fdate(c.deliveredOn)) : '');
    } else {
      h += (c.caseNo ? kvRow('Case number', c.caseNo) : '') + (c.court ? kvRow('Court', c.court) : '') + (c.opposing ? kvRow('Opposing party', c.opposing) : '') + kvRow('Case type', c.kind || 'Other') + (c.openDate ? kvRow('Filing date', fdate(c.openDate)) : '');
    }
    if (c.notes) h += '<div class="lbl" style="margin-top:10px">Notes</div><p style="white-space:pre-wrap">' + esc(c.notes) + '</p>';
    h += '</div><div class="card"><div class="lbl">Status</div><div class="chips" id="caseStatus" style="flex-wrap:wrap;overflow:visible;margin:0;padding:0">';
    for (i = 0; i < cfg.statuses.length; i++) h += '<button class="chip' + (cfg.statuses[i] === c.status ? ' on' : '') + '" data-act="case-status" data-s="' + esc(cfg.statuses[i]) + '">' + esc(cfg.statuses[i]) + '</button>';
    h += '</div></div>';
    if (lab) {
      var amt = caseAmount(c), inv = caseInvoice(c);
      h += '<div class="card"><div class="hd"><h3>Billing</h3>' + (inv ? stateBadge(invState(inv)) : amt > 0 ? badge('warn', 'Not invoiced') : '') + '</div>' + kvRow('Units x price', fmtQty(c.units || 0) + ' x ' + money(c.rate || 0)) + '<div class="kv tot"><span>Amount</span><span class="num">' + money(amt) + '</span></div>';
      if (inv) h += '<div class="kv" style="align-items:center"><span>Invoice</span><span><a class="lnk" style="min-width:44px;justify-content:flex-end" href="#/bill/' + inv.id + '">' + esc(inv.number) + '</a></span></div>';
      else if (amt > 0) h += '<div class="acts" style="margin-top:10px"><button class="btn pri" data-act="case-invoice">' + ic('bill', 18) + 'Create invoice for this case</button>' + (cu ? '<button class="btn" data-act="case-bill" data-cust="' + cu.id + '">' + ic('file', 18) + 'Bill many cases</button>' : '') + '</div>';
      else h += '<p class="mu sm">Add a price per unit to invoice this case. Tap Edit.</p>';
      h += '</div>';
    } else {
      var hs = (c.hearings || []).slice().reverse(), open = caseOpen(c);
      h += '<div class="card flat' + (fl && fl[0] === 'bad' ? ' hot' : '') + '"><div class="hd"><h3>Hearings</h3>' + (open ? '<button class="btn sml pri" data-act="case-hearing">' + ic('edit', 15) + 'Update hearing</button>' : '') + '</div><div style="padding:0 16px 14px">';
      if (!open) h += '<p class="mu sm">This case is ' + esc(lc(c.status)) + '. No next hearing.</p>';
      else if (c.nextDate) h += '<div class="kv"><span>Next hearing</span><span class="b">' + fdate(c.nextDate) + '</span></div>' + (c.nextPurpose ? kvRow('Purpose', c.nextPurpose) : '') + (fl && fl[0] === 'bad' ? '<p class="badc sm" style="font-weight:650">This date has passed. Tap Update hearing to write what happened and set the next date.</p>' : '');
      else h += '<p class="mu sm">No next hearing date. Tap Update hearing to add one.</p>';
      h += '</div>';
      if (hs.length) {
        h += '<div class="rows">';
        for (i = 0; i < hs.length && i < 60; i++) h += '<div class="row"><div class="av neu">' + ic('check', 18) + '</div><div class="rm"><div class="rt" style="white-space:normal">' + fdate(hs[i].date) + (hs[i].purpose ? ', ' + esc(hs[i].purpose) : '') + '</div><div class="rs" style="white-space:normal">' + esc(hs[i].outcome || 'No outcome written') + '</div></div></div>';
        h += '</div>';
      }
      h += '</div>';
      var fe = caseFees(c), ins = caseInvoices(c, true), ps = casePayments(c);
      h += '<div class="card"><div class="hd"><h3>Fees</h3>' + (fe.fee || fe.invoiced ? (fe.balance > 0 ? badge(fe.paid > 0 ? 'warn' : 'bad', fe.paid > 0 ? 'Partly Paid' : 'Unpaid') : badge('ok', 'Paid')) : '') + '</div>' +
        '<div class="kv"><span>Agreed fee</span><span class="num">' + money(fe.fee) + '</span></div><div class="kv"><span>Invoiced</span><span class="num">' + money(fe.invoiced) + '</span></div><div class="kv"><span>Received</span><span class="num okc">' + money(fe.paid) + '</span></div>' +
        '<div class="kv tot"><span>Balance</span><span class="num ' + (fe.balance > 0 ? 'badc' : 'okc') + '">' + money(fe.balance) + '</span></div><div class="acts" style="margin-top:10px"><button class="btn pri" data-act="case-fee-pay">' + ic('cash', 18) + 'Receive fee</button><button class="btn" data-act="case-fee-inv">' + ic('bill', 18) + 'Create fee invoice</button></div></div>';
      if (ins.length || ps.length) {
        h += '<div class="card flat"><div class="hd"><h3>Invoices and receipts</h3></div><div class="rows" style="border-top:0">';
        for (i = 0; i < ins.length; i++) h += billRow(ins[i]);
        for (i = 0; i < ps.length; i++) h += '<div class="row"><div class="av ok">' + ic('cash', 20) + '</div><div class="rm"><div class="rt">Fee received</div><div class="rs">' + fdate(ps[i].p.date) + ', ' + esc(methodName(ps[i].p.method)) + (ps[i].p.note ? ', ' + esc(ps[i].p.note) : '') + '</div></div><div class="rr"><div class="ra num okc">' + money(ps[i].a) + '</div></div><button class="xb" data-act="pay-receipt" data-id="' + ps[i].p.id + '" aria-label="Print receipt">' + ic('print', 17) + '</button></div>';
        h += '</div></div>';
      }
    }
    h += '<div class="card"><div class="acts"><button class="btn" data-act="case-wa">' + ic('chat', 18) + (lab ? 'Send status on WhatsApp' : 'Send hearing date on WhatsApp') + '</button><button class="btn" data-act="case-note">' + ic('plus', 18) + 'Add note</button><button class="btn out" data-act="case-edit">' + ic('edit', 18) + 'Edit</button><button class="btn out" data-act="case-del">' + ic('trash', 18) + 'Delete</button></div></div>';
    var hist = (c.history || []).slice().reverse();
    h += '<div class="card flat"><div class="hd"><h3>History</h3></div>';
    if (hist.length) {
      h += '<div class="rows" style="border-top:0">';
      for (i = 0; i < hist.length && i < 60; i++) h += '<div class="row"><div class="rm"><div class="rt" style="white-space:normal;font-weight:600">' + esc(hist[i].text) + '</div><div class="rs">' + fdate(hist[i].d) + '</div></div></div>';
      h += '</div>';
    } else h += '<p class="mu sm" style="padding:0 16px 16px">No history yet.</p>';
    return h + '</div>';
  }
};
ACT['case-status'] = function (el) {
  var c = getRec('cases', CURR.arg), s = el.getAttribute('data-s');
  if (!c || c.status === s) return;
  if (setCaseStatus(c.id, s)) { toast('Status: ' + s + '.' + (c.mode === 'lab' && s === 'Delivered' && !caseBilled(c) && caseAmount(c) > 0 ? ' This case is not invoiced yet.' : '')); refresh(); }
};
ACT['case-note'] = function () {
  var c = getRec('cases', CURR.arg);
  if (!c) return;
  openModal({
    title: 'Add note',
    body: fld({ n: 'note', label: 'Note', type: 'textarea', rows: 3, req: 1, attrs: 'maxlength="500" data-focus="1"' }),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="note-save" data-primary="1">Save note</button>',
    on: { 'note-save': function () { var v = validator(mroot()), tx = v.text('note', true, 'Write the note.'); if (!v.ok) return; addCaseNote(c.id, tx); closeModal(); toast('Note saved.'); refresh(); } }
  });
};
ACT['case-del'] = function () {
  var c = getRec('cases', CURR.arg);
  if (!c) return;
  if (caseInvoices(c, true).length) { toast('This case has ' + lc(T().bill[1]) + ', so the record must stay. You can change its status instead.'); return; }
  confirmDlg({ title: 'Delete case ' + c.number + '?', msg: 'The case, its notes and its history will be removed. This cannot be undone.', ok: 'Delete', danger: true }, function () { delRec('cases', c.id); toast('Case deleted.'); go('#/cases', true); });
};
ACT['case-wa'] = function () {
  var c = getRec('cases', CURR.arg), cu = c && getRec('customers', c.customerId);
  if (c) openWhatsApp(cu ? cu.phone : '', c.mode === 'lab' ? caseStatusText(c) : hearingText(c));
};

/* ---------- dental lab: invoice one case or many, doctor statement ---------- */
ACT['case-invoice'] = function () {
  var c = getRec('cases', CURR.arg), inv = c ? invoiceCases([c.id], today()) : null;
  if (!inv) { toast('This case cannot be invoiced. Check the units and price.'); return; }
  toast(inv.number + ' created.'); go('#/bill/' + inv.id);
};
var BC = null;
function bcListHTML() {
  var list = unbilledCases(BC.cust, BC.from, BC.to), h = '', i, ready = CASE_CFG.lab.ready;
  if (!list.length) return '<p class="mu sm" style="padding:8px 0">No cases to invoice in these dates. A case needs units and a price per unit before it can be invoiced.</p>';
  for (i = 0; i < list.length; i++) {
    var c = list[i], on = BC.sel ? !!BC.sel[c.id] : ready.indexOf(c.status) >= 0;
    h += '<label class="chk" style="align-items:flex-start;padding:8px 0;border-top:1px solid var(--ln)"><input type="checkbox" name="bc" value="' + c.id + '" data-chg="bc-tick" data-amt="' + caseAmount(c) + '"' + (on ? ' checked' : '') + ' style="margin-top:2px"><span style="flex:1;min-width:0"><span style="display:block">' + esc(c.patient || 'No patient name') + ', ' + esc(caseWork(c)) + '</span><span class="mu sm" style="display:block;font-weight:500">' + esc(c.number + ', ' + fdate(c.openDate) + ', ' + c.status) + '</span></span><span class="num" style="flex:none">' + money(caseAmount(c)) + '</span></label>';
  }
  return h;
}
function bcTotal() {
  var root = mroot(), bs = $all('input[name="bc"]', root), tot = 0, n = 0, i, el = $('#bcTot', root);
  for (i = 0; i < bs.length; i++) { if (bs[i].checked) { tot += +bs[i].getAttribute('data-amt') || 0; n++; } }
  if (el) el.innerHTML = '<span>' + n + ' ' + (n === 1 ? 'case' : 'cases') + ' selected</span><span class="num">' + money(tot) + '</span>';
  return n;
}
function openBillCases(custId) {
  var cu = getRec('customers', custId), t = today();
  if (!cu) return;
  var all = unbilledCases(custId, '', '');
  if (!all.length) { toast('No cases to invoice for ' + cu.name + '.'); return; }
  BC = { cust: custId, from: all[0].openDate < monthStart(t) ? all[0].openDate : monthStart(t), to: all[all.length - 1].openDate > t ? all[all.length - 1].openDate : t, sel: null };
  openModal({
    title: 'Bill cases',
    body: '<p class="mu sm" style="margin-bottom:12px">One invoice for ' + esc(cu.name) + ' with one line per case. Completed and delivered cases are ticked for you.</p><div class="g2">' + fld({ n: 'from', label: 'Received from', type: 'date', val: BC.from, attrs: 'data-chg="bc-range"' }) + fld({ n: 'to', label: 'Received to', type: 'date', val: BC.to, attrs: 'data-chg="bc-range"' }) + '</div>' +
      '<div id="bcList">' + bcListHTML() + '</div><div class="kv tot" id="bcTot"></div>',
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="bc-save" data-primary="1">Create invoice</button>',
    on: {
      'bc-save': function () {
        var bs = $all('input[name="bc"]', mroot()), ids = [], i;
        for (i = 0; i < bs.length; i++) { if (bs[i].checked) ids.push(bs[i].value); }
        if (!ids.length) { toast('Tick at least one case.'); return; }
        var inv = invoiceCases(ids, today());
        if (!inv) { toast('These cases could not be invoiced.'); return; }
        closeModal(); toast(inv.number + ' created for ' + ids.length + ' ' + (ids.length === 1 ? 'case' : 'cases') + '.'); go('#/bill/' + inv.id);
      }
    },
    onClose: function () { BC = null; }
  });
  bcTotal();
}
CHG['bc-range'] = function () {
  if (!BC) return;
  var root = mroot(), f = fval(root, 'from'), t = fval(root, 'to');
  BC.from = validDate(f) ? f : ''; BC.to = validDate(t) ? t : ''; BC.sel = null;
  var box = $('#bcList', root);
  if (box) box.innerHTML = bcListHTML();
  bcTotal();
};
CHG['bc-tick'] = function () { if (BC) bcTotal(); };
ACT['case-bill'] = function (el) { openBillCases(el.getAttribute('data-cust')); };
var CST = null;
function cstSumHTML() {
  var st = caseStatement(CST.cust, CST.from, CST.to);
  return kvRow('Cases', String(st.count)) + '<div class="kv"><span>Invoiced</span><span class="num">' + money(st.billed) + '</span></div><div class="kv"><span>Not invoiced yet</span><span class="num">' + money(st.unbilled) + '</span></div><div class="kv tot"><span>Total</span><span class="num">' + money(st.total) + '</span></div>';
}
function openCaseStatement(custId) {
  var cu = getRec('customers', custId), t = today();
  if (!cu) return;
  CST = { cust: custId, from: monthStart(t), to: t };
  openModal({
    title: 'Case statement',
    body: '<p class="mu sm" style="margin-bottom:12px">All cases received from ' + esc(cu.name) + ' in these dates, with amounts.</p><div class="g2">' + fld({ n: 'from', label: 'From', type: 'date', val: CST.from, attrs: 'data-chg="cst-range"' }) + fld({ n: 'to', label: 'To', type: 'date', val: CST.to, attrs: 'data-chg="cst-range"' }) + '</div><div id="cstSum">' + cstSumHTML() + '</div>',
    foot: '<button class="btn" data-act="cst-wa">' + ic('chat', 18) + 'WhatsApp</button><button class="btn pri" data-act="cst-print" data-primary="1">' + ic('print', 18) + 'Print / PDF</button>',
    on: {
      'cst-print': function () { if (!cstRead()) return; var a = CST.cust, f = CST.from, t2 = CST.to; openPrint(function () { return caseStatementHTML(a, f, t2); }, false); },
      'cst-wa': function () { if (!cstRead()) return; openWhatsApp(cu.phone, caseStatementText(CST.cust, CST.from, CST.to)); }
    }
  });
}
function cstRead() {
  if (!CST) return false;
  var root = modals.length ? modals[0].el : document, i;
  for (i = 0; i < modals.length; i++) { if ($('#cstSum', modals[i].el)) root = modals[i].el; }
  var v = validator(root), f = v.date('from', true), t = v.date('to', true);
  if (v.ok && t < f) v.err('to', 'This date cannot be before the first date.');
  if (!v.ok) return false;
  CST.from = f; CST.to = t;
  var box = $('#cstSum', root);
  if (box) box.innerHTML = cstSumHTML();
  return true;
}
CHG['cst-range'] = function () { cstRead(); };
ACT['case-stmt'] = function (el) { openCaseStatement(el.getAttribute('data-cust')); };

/* ---------- advocate diary: hearing update, fees ---------- */
ACT['case-hearing'] = function () {
  var c = getRec('cases', CURR.arg), t = today();
  if (!c || c.mode !== 'law') return;
  var due = c.nextDate && c.nextDate <= t;
  openModal({
    title: 'Update hearing',
    body: '<p class="mu sm" style="margin-bottom:12px">' + esc(c.title || '') + (c.caseNo ? ', ' + esc(c.caseNo) : '') + '</p>' +
      '<div class="g2">' + fld({ n: 'date', label: 'Hearing date', type: 'date', req: 1, val: due ? c.nextDate : t }) + fld({ n: 'purpose', label: 'Purpose', val: due ? c.nextPurpose || '' : '', ph: 'Evidence, arguments', max: 120 }) + '</div>' +
      fld({ n: 'outcome', label: 'What happened (outcome)', type: 'textarea', rows: 2, req: 1, ph: 'Adjourned. Witness was not present.', attrs: 'maxlength="400"' }) +
      '<div class="g2">' + fld({ n: 'nextDate', label: 'Next hearing date', type: 'date', val: due ? '' : c.nextDate || '' }) + fld({ n: 'nextPurpose', label: 'Purpose of next hearing', val: due ? '' : c.nextPurpose || '', max: 120 }) + '</div>' +
      fld({ n: 'status', label: 'Case status', type: 'select', opts: CASE_CFG.law.statuses, val: c.status, hint: 'Choose Decided or Closed when there is no next hearing.' }),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="hear-save" data-primary="1">Save hearing</button>',
    on: {
      'hear-save': function () {
        var root = mroot(), v = validator(root), d = v.date('date', true), out = v.text('outcome', true, 'Write what happened at this hearing.'), nd = v.date('nextDate');
        if (v.ok && nd && nd <= d) v.err('nextDate', 'The next hearing must be after this hearing.');
        if (!v.ok) return;
        addHearing(c.id, { date: d, purpose: fval(root, 'purpose'), outcome: out, nextDate: nd, nextPurpose: fval(root, 'nextPurpose'), status: fval(root, 'status') });
        closeModal(); toast('Hearing saved.'); refresh();
      }
    }
  });
};
ACT['case-fee-inv'] = function () {
  var c = getRec('cases', CURR.arg);
  if (!c || c.mode !== 'law') return;
  var fe = caseFees(c);
  openModal({
    title: 'Create fee invoice',
    body: '<p class="mu sm" style="margin-bottom:12px">Agreed fee ' + money(fe.fee) + ', already invoiced ' + money(fe.invoiced) + '.</p>' + fld({ n: 'amount', label: 'Amount', type: 'money', req: 1, val: moneyIn(fe.toInvoice), ph: '0' }) +
      fld({ n: 'desc', label: 'Description', val: feeLineName(c), max: 140 }) + fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: today() }),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="fee-save" data-primary="1">Create invoice</button>',
    on: {
      'fee-save': function () {
        var root = mroot(), v = validator(root), amt = v.money('amount', { req: true, pos: true }), d = v.date('date', true);
        if (!v.ok) return;
        var inv = feeInvoice(c.id, amt, d, fval(root, 'desc'));
        closeModal(); toast(inv.number + ' created.'); go('#/bill/' + inv.id);
      }
    }
  });
};
ACT['case-fee-pay'] = function () {
  var c = getRec('cases', CURR.arg);
  if (!c || c.mode !== 'law') return;
  var fe = caseFees(c);
  openModal({
    title: 'Receive fee',
    body: '<p class="mu sm" style="margin-bottom:12px">' + esc(c.title || '') + '. Balance ' + money(fe.balance) + '.</p>' + fld({ n: 'amount', label: 'Amount received', type: 'money', req: 1, val: moneyIn(fe.balance), ph: '0' }) +
      '<div class="g2">' + fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: today() }) + fld({ n: 'method', label: 'Payment method', type: 'select', opts: methodOpts(), val: 'cash' }) + '</div>' + fld({ n: 'note', label: 'Note (optional)', max: 120 }),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="feepay-save" data-primary="1">Save payment</button>',
    on: {
      'feepay-save': function () {
        var root = mroot(), v = validator(root), amt = v.money('amount', { req: true, pos: true }), d = v.date('date', true);
        if (!v.ok) return;
        var p = receiveCaseFee(c.id, amt, fval(root, 'method'), d, fval(root, 'note'));
        closeModal(); toast('Fee of ' + money(amt) + ' received. Tap the printer icon for a receipt.'); refresh();
        return p;
      }
    }
  });
};
ACT['pay-receipt'] = function (el) {
  var id = el.getAttribute('data-id');
  if (getRec('payments', id)) openPrint(function () { return receiptHTML(id); }, false);
};

/* ---------- pieces shown on other screens ---------- */
function custCaseActs(c) {
  var m = caseMode();
  if (!m) return '';
  var h = '<button class="btn' + (custBalance(c.id) > 0 ? '' : ' pri') + '" data-act="case-new" data-cust="' + c.id + '">' + ic('plus', 18) + 'New case</button>';
  if (m === 'lab') h += '<button class="btn" data-act="case-bill" data-cust="' + c.id + '">' + ic('bill', 18) + 'Bill Cases</button><button class="btn" data-act="case-stmt" data-cust="' + c.id + '">' + ic('file', 18) + 'Case Statement</button>';
  return h;
}
function custCasesHTML(c) {
  var m = caseMode();
  if (!m) return '';
  var all = casesOf(m), list = [], i, t = today();
  for (i = 0; i < all.length; i++) { if (all[i].customerId === c.id) list.push(all[i]); }
  list.sort(function (a, b) { var x = caseSortKey(a), y = caseSortKey(b); return x < y ? -1 : x > y ? 1 : (b.createdAt || 0) - (a.createdAt || 0); });
  return '<div class="card flat"><div class="hd"><h3>Cases (' + list.length + ')</h3></div>' + (list.length ? '<div class="rows" style="border-top:0">' + caseRows(list, 30, t) + '</div>' + (list.length > 30 ? '<p class="mu sm" style="padding:10px 16px">' + (list.length - 30) + ' more. Open Cases and search for the name.</p>' : '') : '<p class="mu sm" style="padding:0 16px 16px">No cases yet.</p>') + '</div>';
}
function caseBillHTML(inv) {
  if (!(inv.caseIds instanceof Array) || !inv.caseIds.length) return '';
  var out = [], i;
  for (i = 0; i < inv.caseIds.length && out.length < 3; i++) { var c = getRec('cases', inv.caseIds[i]); if (c) out.push('<a class="lnk" style="min-width:44px;justify-content:flex-end" href="#/case/' + c.id + '">' + esc(c.mode === 'law' ? (c.title || c.number) : c.number) + '</a>'); }
  if (!out.length) return '';
  return '<div class="kv" style="align-items:center"><span>' + (inv.caseIds.length === 1 ? 'Case' : 'Cases (' + inv.caseIds.length + ')') + '</span><span>' + out.join(', ') + (inv.caseIds.length > out.length ? ' and ' + (inv.caseIds.length - out.length) + ' more' : '') + '</span></div>';
}
function caseDate(c) { return c.openDate || dstr(new Date(c.createdAt || Date.now())); }
function caseReportHTML(from, to) {
  var m = caseMode();
  if (!m) return '';
  var cfg = caseCfg(m), all = casesOf(m), by = {}, rows = [], max = 0, n = 0, i, fee = 0, paid = 0, bal = 0;
  for (i = 0; i < all.length; i++) {
    var c = all[i], d = caseDate(c);
    if (d >= from && d <= to) { by[c.status] = (by[c.status] || 0) + 1; n++; }
    if (m === 'law' && caseOpen(c)) { var fe = caseFees(c); fee += fe.fee; paid += fe.paid; bal += fe.balance; }
  }
  for (i = 0; i < cfg.statuses.length; i++) { var k = by[cfg.statuses[i]] || 0; if (k > max) max = k; rows.push({ name: cfg.statuses[i], amount: k }); }
  var h = '<div class="card"><div class="hd"><h3>' + (m === 'lab' ? 'Cases received' : 'Cases filed') + ' (' + n + ')</h3><button class="btn sml out" data-act="rep-csv" data-k="cases">' + ic('down', 15) + 'CSV</button></div>' + (n ? barRows(rows, 'amount', max, function (x) { return String(x); }) : '<p class="mu sm">No cases in this period.</p>');
  if (m === 'law') h += '<div class="kv" style="margin-top:8px"><span>Agreed fees, open cases</span><b class="num">' + money(fee) + '</b></div><div class="kv"><span>Received</span><b class="num okc">' + money(paid) + '</b></div><div class="kv"><span>Balance to receive</span><b class="num ' + (bal > 0 ? 'badc' : '') + '">' + money(bal) + '</b></div>';
  return h + '</div>';
}
var _repCsvCases = ACT['rep-csv'];
ACT['rep-csv'] = function (el) {
  if (el.getAttribute('data-k') !== 'cases') { _repCsvCases(el); return; }
  var m = caseMode(), rg = repRange(), all = casesOf(m), rows = [], i;
  if (m === 'lab') rows.push(['Case', 'Received', 'Due date', 'Doctor or clinic', 'Patient', 'Case type', 'Tooth numbers', 'Shade', 'Material', 'Units', 'Price per unit', 'Amount', 'Status', 'Invoice']);
  else rows.push(['File', 'Case title', 'Case number', 'Court', 'Opposing party', 'Case type', 'Client', 'Status', 'Filing date', 'Next hearing', 'Agreed fee', 'Received', 'Balance']);
  for (i = 0; i < all.length; i++) {
    var c = all[i], d = caseDate(c);
    if (d < rg[0] || d > rg[1]) continue;
    if (m === 'lab') { var inv = caseInvoice(c); rows.push([c.number, c.openDate, c.dueDate, c.customerName, c.patient, c.kind, c.teeth, c.shade, c.material, qtyPlain(c.units), moneyPlain(c.rate), moneyPlain(caseAmount(c)), c.status, inv ? inv.number : '']); }
    else { var fe = caseFees(c); rows.push([c.number, c.title, c.caseNo, c.court, c.opposing, c.kind, c.customerName, c.status, c.openDate, caseOpen(c) ? c.nextDate : '', moneyPlain(fe.fee), moneyPlain(fe.paid), moneyPlain(fe.balance)]); }
  }
  exportCSV('Report-cases', rows);
};
/* ---------- bill / quotation editor ---------- */
function edOpen(mode, id, custId) {
  var isInv = mode === 'inv', src = id && id !== 'new' ? getRec(isInv ? 'invoices' : 'quotations', id) : null, ty = T(), doc;
  if (src) doc = clone(src);
  else {
    doc = { id: '', number: '', date: today(), customerId: '', customerName: '', lines: [], discType: 'amt', discVal: 0, taxBp: S().taxPct || 0, notes: '' };
    if (isInv) {
      doc.dueDate = ty.f.due ? addDays(today(), ty.f.due) : '';
      if (ty.f.order) { doc.orderType = 'Dine-in'; doc.tableNo = ''; }
      if (ty.f.delivery) { doc.deliveryDate = ''; doc.orderStatus = 'Pending'; }
      if (ty.f.jobs) { doc.deliveryDate = today(); doc.jobTime = ''; doc.orderStatus = 'Scheduled'; doc.shipAddress = ''; }
      if (ty.f.ship) { doc.payType = 'cod'; doc.orderStatus = 'New'; doc.shipAddress = ''; doc.city = ''; doc.courier = ''; doc.tracking = ''; }
      if (ty.f.event) doc.deliveryDate = '';
    } else { doc.validUntil = addDays(today(), 15); doc.status = 'draft'; }
    var c = getRec('customers', custId);
    if (c) { doc.customerId = c.id; doc.customerName = c.name; if (isInv && (ty.f.jobs || ty.f.ship)) doc.shipAddress = c.address || ''; }
    if (ty.f.wprice) doc.priceList = 'w';
  }
  var labour = 0, apptId = '', li;
  if (isInv && ty.f.jobs) {
    var keep = [];
    for (li = 0; li < doc.lines.length; li++) { if (doc.lines[li].labour) labour += lineAmounts(doc.lines[li]).total; else keep.push(doc.lines[li]); }
    doc.lines = keep;
  }
  if (isInv && !src && PENDING_APPT) {
    var ap = getRec('appointments', PENDING_APPT);
    PENDING_APPT = '';
    if (ap) {
      apptId = ap.id;
      for (li = 0; li < DB.items.length; li++) { if (ap.service && lc(DB.items[li].name) === lc(ap.service)) { var si = DB.items[li]; doc.lines.push({ itemId: si.id, name: si.name, unit: si.unit || '', qty: 1000, price: si.price || 0, disc: 0, cost: si.cost || 0 }); break; } }
    }
  }
  ED = {
    key: mode + ':' + (id || 'new') + ':' + (custId || ''), mode: mode, isInv: isInv, isNew: !src, doc: doc,
    paid: src && isInv ? invPaid(src) : 0, origCust: src ? src.customerId : '',
    payMode: (ty.f.credit || (ty.f.ship && doc.payType !== 'prepaid')) ? 'unpaid' : 'paid', method: 'cash', cat: '', lineErr: '', labour: labour, apptId: apptId, limitOk: false
  };
}
/* the document with the labour charge added as its own line, for totals */
function edFull() {
  var d = ED.doc, c = {}, k;
  if (!(ED.labour > 0)) return d;
  for (k in d) { if (d.hasOwnProperty(k)) c[k] = d[k]; }
  c.lines = d.lines.concat([{ itemId: '', name: 'Labour charges', unit: '', qty: 1000, price: ED.labour, disc: 0, cost: 0, labour: true }]);
  return c;
}
function edLimit() {
  var d = ED.doc;
  if (!ED.isInv || !T().f.limit || !d.customerId) return null;
  var t = calcTotals(edFull()).total, add;
  if (ED.isNew) {
    var pa = 0, el = fel($('#view'), 'payAmt'), x = el ? parseDec(el.value, curDec()) : NaN;
    if (ED.payMode === 'paid') pa = t; else if (ED.payMode === 'partial') pa = isNaN(x) ? 0 : Math.min(x, t);
    add = t - pa;
  } else {
    var old = getRec('invoices', d.id);
    add = (t - ED.paid) - (old && old.customerId === d.customerId ? invBalance(old) : 0);
  }
  var ci = creditInfo(d.customerId, add);
  return ci.over > 0 ? ci : null;
}
function edDocName() { return ED.isInv ? T().bill[0] : 'Quotation'; }
function edAvail(l) {
  var it = getRec('items', l.itemId);
  if (!it || !it.track || !ED.isInv) return null;
  var s = stockOf(it.id);
  if (!ED.isNew) { var old = getRec('invoices', ED.doc.id); if (old) { for (var i = 0; i < old.lines.length; i++) { if (old.lines[i].itemId === it.id) s += old.lines[i].qty; } } }
  return s;
}
function edCustHTML() {
  var d = ED.doc, c = getRec('customers', d.customerId), ty = T();
  return '<button class="pick" data-act="ed-cust" aria-label="Choose ' + esc(lc(ty.cust[0])) + '"><div class="av">' + (c ? esc(initials(c.name)) : ic('users', 18)) + '</div><div class="rm"><div class="rt b">' + esc(c ? c.name : 'Walk-in customer') + '</div><div class="rs mu sm">' + (c ? esc(c.phone || 'No phone') + (custBalance(c.id) > 0 ? ', owes ' + money(custBalance(c.id)) : '') : 'Tap to choose or add a ' + esc(lc(ty.cust[0]))) + '</div></div>' + ic('chev', 18) + '</button><div class="err" data-err="customer" role="alert"></div>';
}
function edLineHTML(l, i) {
  var a = lineAmounts(l);
  return '<div class="ln" data-i="' + i + '"><div class="ln1"><div class="lnn">' + esc(l.name) + (l.unit ? ' <small>/ ' + esc(l.unit) + '</small>' : '') + '</div><button class="xb" data-act="ed-rm" data-i="' + i + '" aria-label="Remove ' + esc(l.name) + '">' + ic('x', 17) + '</button></div>' +
    '<div class="ln2"><label class="lq">Quantity<div class="stp"><button data-act="ed-step" data-i="' + i + '" data-d="-1" aria-label="Less">-</button><input type="text" inputmode="decimal" autocomplete="off" data-inp="ed-l" data-k="qty" data-i="' + i + '" value="' + qtyPlain(l.qty) + '" aria-label="Quantity of ' + esc(l.name) + '"><button data-act="ed-step" data-i="' + i + '" data-d="1" aria-label="More">+</button></div></label>' +
    '<label>Price<input type="text" inputmode="decimal" autocomplete="off" data-inp="ed-l" data-k="price" data-i="' + i + '" value="' + moneyPlain(l.price) + '" aria-label="Price of ' + esc(l.name) + '"></label>' +
    '<label>Discount<input type="text" inputmode="decimal" autocomplete="off" data-inp="ed-l" data-k="disc" data-i="' + i + '" value="' + moneyIn(l.disc) + '" placeholder="0" aria-label="Discount on ' + esc(l.name) + '"></label></div>' +
    (edPack(l) ? '<button class="btn sml out" data-act="ed-pack" data-i="' + i + '" style="margin-top:8px">' + ic('plus', 15) + 'Add a box of ' + fmtQty(edPack(l)) + '</button>' : '') +
    '<div class="lnf"><span class="warnc b" id="lw' + i + '">' + edWarn(l) + '</span><b class="num" id="lt' + i + '">' + money(a.total) + '</b></div></div>';
}
function edPack(l) { var it = T().f.wprice ? getRec('items', l.itemId) : null; return it && it.pack > 0 ? it.pack : 0; }
function edWarn(l) {
  if (l.bq) return 'Enter a quantity more than zero.';
  if (l.bp) return 'Enter a valid price.';
  if (l.bd) return 'Enter a valid discount.';
  if ((l.disc || 0) > mulDiv(l.price || 0, l.qty || 0, 1000)) return 'Discount is more than the amount.';
  var av = edAvail(l);
  if (av !== null && l.qty > av) return 'Only ' + fmtQty(Math.max(av, 0)) + ' in stock.';
  return '';
}
function edLinesHTML() {
  var d = ED.doc, h = '';
  if (!d.lines.length) return '<p class="mu sm" style="padding:14px 0 4px">No items added yet. Search above' + (T().f.grid && ED.isInv ? ' or tap a menu item' : '') + '.</p>';
  for (var i = 0; i < d.lines.length; i++) h += edLineHTML(d.lines[i], i);
  return h;
}
function edSumHTML() {
  var d = ED.doc, t = calcTotals(edFull()), h = '';
  h += '<div class="kv"><span>Subtotal</span><span class="num">' + money(t.subtotal) + '</span></div>';
  if (t.discount) h += '<div class="kv"><span>Discount</span><span class="num">-' + money(t.discount) + '</span></div>';
  if (t.tax) h += '<div class="kv"><span>Tax (' + fmtPct(d.taxBp) + '%)</span><span class="num">' + money(t.tax) + '</span></div>';
  return h + '<div class="kv tot"><span>Total</span><span class="num">' + money(t.total) + '</span></div>';
}
function edPayHTML() {
  var t = calcTotals(edFull()), h = '<h3>Payment</h3>';
  if (ED.isNew && T().f.ship) {
    return h + (ED.doc.payType === 'prepaid' ? fld({ n: 'method', label: 'Payment method', type: 'select', opts: methodOpts(), val: ED.method, attrs: 'data-chg="ed-method"' }) : '') + '<p class="sm mu" id="ed-payhint">' + edPayHint(t) + '</p>';
  }
  if (ED.isNew) {
    h += '<div class="seg" role="group" aria-label="Payment status"><button class="' + (ED.payMode === 'paid' ? 'on' : '') + '" data-act="ed-pay" data-m="paid">Paid</button><button class="' + (ED.payMode === 'partial' ? 'on' : '') + '" data-act="ed-pay" data-m="partial">Partly Paid</button><button class="' + (ED.payMode === 'unpaid' ? 'on' : '') + '" data-act="ed-pay" data-m="unpaid">Unpaid</button></div><div style="height:12px"></div>';
    if (ED.payMode === 'partial') h += fld({ n: 'payAmt', label: 'Amount received now', type: 'money', req: 1, ph: '0', attrs: 'data-inp="ed-payamt"' });
    if (ED.payMode !== 'unpaid') h += fld({ n: 'method', label: 'Payment method', type: 'select', opts: methodOpts(), val: ED.method, attrs: 'data-chg="ed-method"' });
    h += '<p class="sm mu" id="ed-payhint">' + edPayHint(t) + '</p>';
  } else {
    h += '<div class="kv"><span>Already received</span><span class="num okc">' + money(ED.paid) + '</span></div><div class="kv"><span>Balance after this change</span><span class="num b" id="ed-bal">' + money(Math.max(0, t.total - ED.paid)) + '</span></div><div style="height:8px"></div>' +
      '<div class="g2">' + fld({ n: 'payAmt', label: 'Receive more now (optional)', type: 'money', ph: '0' }) + fld({ n: 'method', label: 'Payment method', type: 'select', opts: methodOpts(), val: ED.method, attrs: 'data-chg="ed-method"' }) + '</div>';
  }
  return h;
}
function edPayHint(t) {
  if (ED.isNew && T().f.ship) return ED.doc.payType === 'prepaid' ? 'Prepaid: full payment of ' + money(t.total) + ' is received now.' : 'Cash on Delivery: ' + money(t.total) + ' stays pending until the courier pays you. Then tap Receive COD Payment on the order.';
  if (ED.payMode === 'paid') return 'Full payment of ' + money(t.total) + ' received now.';
  if (ED.payMode === 'unpaid') return 'The full ' + money(t.total) + ' is added to this ' + lc(T().cust[0]) + '\'s Credit / Udhaar.';
  var el = fel($('#view'), 'payAmt'), a = el ? parseDec(el.value, curDec()) : NaN;
  return 'Balance of ' + money(Math.max(0, t.total - (isNaN(a) ? 0 : a))) + ' is added to Credit / Udhaar.';
}
function edGridHTML() {
  var cats = categories(), h = '', i, n = 0;
  if (!DB.items.length) return '';
  h += '<div class="chips" style="padding-bottom:4px"><button class="chip' + (!ED.cat ? ' on' : '') + '" data-act="ed-cat" data-c="">All</button>';
  for (i = 0; i < cats.length; i++) h += '<button class="chip' + (ED.cat === cats[i] ? ' on' : '') + '" data-act="ed-cat" data-c="' + esc(cats[i]) + '">' + esc(cats[i]) + '</button>';
  h += '</div><div class="tapg">';
  var arr = DB.items.slice().sort(function (a, b) { return lc(a.name) < lc(b.name) ? -1 : 1; });
  for (i = 0; i < arr.length && n < 120; i++) {
    if (ED.cat && arr[i].category !== ED.cat) continue;
    n++;
    h += '<button data-act="ed-add" data-id="' + arr[i].id + '"><span>' + esc(arr[i].name) + '</span><small class="num">' + money(arr[i].price) + '</small></button>';
  }
  return h + '</div>';
}
function edRender() {
  var d = ED.doc, ty = T(), isInv = ED.isInv, h = '', i;
  h += '<div class="card"><div class="lbl">' + esc(ty.cust[0]) + '</div><div id="ed-cust">' + edCustHTML() + '</div><div class="warnc sm b" id="ed-limit" role="alert"></div><div style="height:8px"></div><div class="g2">' +
    fld({ n: 'date', label: 'Date', type: 'date', req: 1, val: d.date }) +
    (isInv ? fld({ n: 'dueDate', label: 'Due date' + (ty.f.due ? '' : ' (optional)'), type: 'date', val: d.dueDate || '' }) : fld({ n: 'validUntil', label: 'Valid until', type: 'date', val: d.validUntil || '' })) + '</div>';
  if (!isInv) h += fld({ n: 'status', label: 'Status', type: 'select', opts: [['draft', 'Draft'], ['sent', 'Sent']], val: d.status === 'sent' ? 'sent' : 'draft', hint: 'Accepted is set when you convert it. Expired is set after the valid-until date.' });
  if (ty.f.project) h += fld({ n: 'project', label: 'Project (optional)', val: d.project || '', max: 80 });
  if (isInv && ty.f.order) h += '<div class="g2">' + fld({ n: 'orderType', label: 'Order type', type: 'select', opts: ORDER_TYPES, val: d.orderType || 'Dine-in' }) + fld({ n: 'tableNo', label: 'Table number', val: d.tableNo || '', max: 10, attrs: 'inputmode="numeric"' }) + '</div>';
  if (isInv && ty.f.delivery) h += '<div class="g2">' + fld({ n: 'deliveryDate', label: 'Delivery date', type: 'date', val: d.deliveryDate || '' }) + fld({ n: 'orderStatus', label: 'Order status', type: 'select', opts: ORDER_STATUS, val: d.orderStatus || 'Pending' }) + '</div>';
  if (isInv && ty.f.jobs) h += '<div class="g2">' + fld({ n: 'deliveryDate', label: 'Job date', type: 'date', val: d.deliveryDate || '' }) + fld({ n: 'jobTime', label: 'Time', type: 'time', val: d.jobTime || '' }) + '</div>' +
    fld({ n: 'orderStatus', label: 'Job status', type: 'select', opts: FLOWS.jobs.list, val: d.orderStatus || 'Scheduled' }) + fld({ n: 'shipAddress', label: 'Site address', val: d.shipAddress || '', max: 200, ph: 'Where the work is done' });
  if (isInv && ty.f.ship) {
    var cr = {}, crl = [], ci2;
    for (ci2 = 0; ci2 < DB.invoices.length; ci2++) { var cn = DB.invoices[ci2].courier; if (cn && !cr[cn]) { cr[cn] = 1; crl.push(cn); } }
    h += '<div class="g2">' + fld({ n: 'payType', label: 'Payment type', type: 'select', opts: [['cod', 'Cash on Delivery'], ['prepaid', 'Prepaid']], val: d.payType === 'prepaid' ? 'prepaid' : 'cod', attrs: 'data-chg="ed-paytype"' }) + fld({ n: 'orderStatus', label: 'Order status', type: 'select', opts: FLOWS.ship.list, val: d.orderStatus || 'New' }) + '</div>' +
      fld({ n: 'shipAddress', label: 'Delivery address', val: d.shipAddress || '', max: 200 }) + '<div class="g2">' + fld({ n: 'city', label: 'City', val: d.city || '', max: 40 }) + fld({ n: 'courier', label: 'Courier name', val: d.courier || '', max: 40, attrs: 'list="dl-cr"' }) + datalist('dl-cr', crl) + '</div>' + fld({ n: 'tracking', label: 'Tracking number', val: d.tracking || '', max: 60 });
  }
  if (isInv && ty.f.event) h += fld({ n: 'deliveryDate', label: 'Event or booking date (optional)', type: 'date', val: d.deliveryDate || '', hint: 'For bridal and package bookings. Choose Partly Paid to take the advance.' });
  if (isInv && ty.f.visit) h += fld({ n: 'visitNotes', label: 'Visit notes', type: 'textarea', rows: 3, val: d.visitNotes || '', ph: 'Symptoms, diagnosis, medicine, next visit' });
  h += '</div><div class="card"><h3>' + esc(ty.item[1]) + '</h3>';
  if (ty.f.wprice) h += '<div class="seg" style="margin-bottom:10px" role="group" aria-label="Price list"><button class="' + (d.priceList !== 'r' ? 'on' : '') + '" data-act="ed-plist" data-p="w">Wholesale prices</button><button class="' + (d.priceList === 'r' ? 'on' : '') + '" data-act="ed-plist" data-p="r">Retail prices</button></div>';
  if (isInv && ty.f.grid) h += '<div id="ed-grid">' + edGridHTML() + '</div>';
  h += '<div class="srch">' + ic('search', 18) + '<input type="search" id="ed-q" data-inp="ed-q" placeholder="Search ' + esc(lc(ty.item[1])) + ' to add" aria-label="Search ' + esc(lc(ty.item[1])) + ' to add" autocomplete="off"></div><div class="res" id="ed-res"></div>' +
    '<div id="ed-lines">' + edLinesHTML() + '</div><div class="err" id="ed-lerr" role="alert" style="margin-top:8px"></div>' +
    '<button class="btn out sml" data-act="ed-custom" style="margin-top:12px">' + ic('plus', 16) + 'Add one-time item</button>' +
    (isInv && ty.f.jobs ? '<div style="height:14px"></div>' + fld({ n: 'labour', label: 'Labour charges', type: 'money', val: moneyIn(ED.labour), ph: '0', attrs: 'data-inp="ed-labour"', hint: 'Added to the total as its own line.' }) : '') + '</div>';
  h += '<div class="card"><h3>Discount and tax</h3><div class="g2"><div class="fld"><span class="lbl">Discount type</span><div class="seg"><button class="' + (d.discType !== 'pct' ? 'on' : '') + '" data-act="ed-dt" data-t="amt">Amount</button><button class="' + (d.discType === 'pct' ? 'on' : '') + '" data-act="ed-dt" data-t="pct">Percent</button></div></div>' +
    fld({ n: 'discVal', label: 'Overall discount', type: 'dec', val: d.discVal ? (d.discType === 'pct' ? fmtPct(d.discVal) : moneyPlain(d.discVal)) : '', ph: '0', attrs: 'data-inp="ed-disc"' }) + '</div>';
  var rate = d.taxBp || S().taxPct || 0;
  if (rate > 0) h += '<label class="chk"><input type="checkbox" name="taxOn" data-chg="ed-tax" data-rate="' + rate + '"' + (d.taxBp ? ' checked' : '') + '> Add tax (' + fmtPct(rate) + '%)</label>';
  h += '<div id="ed-sum" style="margin-top:6px">' + edSumHTML() + '</div><div style="height:10px"></div>' + fld({ n: 'notes', label: 'Notes (optional)', type: 'textarea', rows: 2, val: d.notes || '', ph: 'Shown on the printed ' + lc(edDocName()) }) + '</div>';
  if (isInv) h += '<div class="card" id="ed-pay">' + edPayHTML() + '</div>';
  var backTo = ED.isNew ? (isInv ? '#/bills' : '#/quotes') : (isInv ? '#/bill/' : '#/quote/') + d.id;
  h += '<div class="edbar"><div class="tt"><small>Total</small><b class="num" id="ed-total">' + money(calcTotals(edFull()).total) + '</b></div><a class="btn out" href="' + backTo + '">Cancel</a><button class="btn pri" data-act="ed-save">' + ic('check', 18) + 'Save<span class="dsk">&nbsp;' + esc(lc(edDocName())) + '</span></button></div>';
  return h;
}
function edUpdate(i) {
  var d = ED.doc, t = calcTotals(edFull()), el, lim = edLimit();
  el = $('#ed-limit'); if (el) el.textContent = lim ? 'Over the credit limit: the balance becomes ' + money(lim.bal) + ', the limit is ' + money(lim.limit) + '.' : '';
  if (i !== undefined && d.lines[i]) {
    el = $('#lt' + i); if (el) el.textContent = money(lineAmounts(d.lines[i]).total);
    el = $('#lw' + i); if (el) el.textContent = edWarn(d.lines[i]);
  }
  el = $('#ed-sum'); if (el) el.innerHTML = edSumHTML();
  el = $('#ed-total'); if (el) el.textContent = money(t.total);
  el = $('#ed-payhint'); if (el) el.textContent = edPayHint(t);
  el = $('#ed-bal'); if (el) el.textContent = money(Math.max(0, t.total - ED.paid));
}
function edRedrawLines() { var b = $('#ed-lines'); if (b) b.innerHTML = edLinesHTML(); var e = $('#ed-lerr'); if (e) e.textContent = ''; edUpdate(); }
function edAddItem(it) {
  var d = ED.doc;
  for (var i = 0; i < d.lines.length; i++) {
    if (d.lines[i].itemId === it.id) { d.lines[i].qty = Math.min(MAXQTY, (d.lines[i].qty || 0) + 1000); d.lines[i].bq = false; edRedrawLines(); return; }
  }
  d.lines.push({ itemId: it.id, name: it.name, unit: it.unit || '', qty: 1000, price: priceFor(it, d.priceList), disc: 0, cost: it.cost || 0 });
  edRedrawLines();
}
INP['ed-l'] = function (el) {
  var i = +el.getAttribute('data-i'), k = el.getAttribute('data-k'), l = ED && ED.doc.lines[i], v = el.value.replace(/^\s+|\s+$/g, ''), n, bad;
  if (!l) return;
  if (k === 'qty') { n = parseDec(v, 3); bad = isNaN(n) || n <= 0 || n > MAXQTY; l.bq = bad; l.qty = bad ? 0 : n; }
  else if (k === 'price') { n = v === '' ? 0 : parseDec(v, curDec()); bad = isNaN(n) || n > MAXMONEY; l.bp = bad; l.price = bad ? 0 : n; }
  else { n = v === '' ? 0 : parseDec(v, curDec()); bad = isNaN(n) || n > MAXMONEY; l.bd = bad; l.disc = bad ? 0 : n; }
  el.className = bad ? 'bad' : '';
  if (bad) el.setAttribute('data-keepbad', '1'); else el.removeAttribute('data-keepbad');
  edUpdate(i);
};
ACT['ed-step'] = function (el) {
  var i = +el.getAttribute('data-i'), l = ED.doc.lines[i];
  if (!l) return;
  var q = (l.qty || 0) + (+el.getAttribute('data-d')) * 1000;
  if (q <= 0) q = l.qty > 0 && l.qty < 1000 ? l.qty : 1000;
  l.qty = Math.min(q, MAXQTY); l.bq = false;
  var inp = $('.ln[data-i="' + i + '"] input[data-k="qty"]');
  if (inp) { inp.value = qtyPlain(l.qty); inp.className = ''; inp.removeAttribute('data-keepbad'); }
  edUpdate(i);
};
ACT['ed-pack'] = function (el) {
  var l = ED.doc.lines[+el.getAttribute('data-i')], pk = l ? edPack(l) : 0;
  if (!pk) return;
  l.qty = Math.min(MAXQTY, (l.bq ? 0 : l.qty || 0) + pk); l.bq = false;
  edRedrawLines();
};
ACT['ed-plist'] = function (el) {
  var d = ED.doc, bs = el.parentNode.children, i;
  d.priceList = el.getAttribute('data-p') === 'r' ? 'r' : 'w';
  for (i = 0; i < bs.length; i++) bs[i].className = bs[i] === el ? 'on' : '';
  for (i = 0; i < d.lines.length; i++) { var it = getRec('items', d.lines[i].itemId); if (it) { d.lines[i].price = priceFor(it, d.priceList); d.lines[i].bp = false; } }
  edRedrawLines();
};
INP['ed-labour'] = function (el) {
  var v = el.value.replace(/^\s+|\s+$/g, ''), n = v === '' ? 0 : parseDec(v, curDec());
  ED.labour = isNaN(n) || n > MAXMONEY ? 0 : n;
  edUpdate();
};
CHG['ed-paytype'] = function (el) {
  ED.doc.payType = el.value === 'prepaid' ? 'prepaid' : 'cod';
  ED.payMode = ED.doc.payType === 'prepaid' ? 'paid' : 'unpaid';
  var b = $('#ed-pay'); if (b && ED.isNew) b.innerHTML = edPayHTML();
  edUpdate();
};
ACT['ed-rm'] = function (el) { ED.doc.lines.splice(+el.getAttribute('data-i'), 1); edRedrawLines(); };
ACT['ed-add'] = function (el) {
  var it = getRec('items', el.getAttribute('data-id'));
  if (!it) return;
  edAddItem(it);
  var q = $('#ed-q'), r = $('#ed-res');
  if (r && r.innerHTML) { r.innerHTML = ''; if (q) { q.value = ''; if (!IS_TOUCH) q.focus(); } }
};
ACT['ed-cat'] = function (el) { ED.cat = el.getAttribute('data-c'); var g = $('#ed-grid'); if (g) g.innerHTML = edGridHTML(); };
INP['ed-q'] = debounce(function (el) {
  var q = lc(el.value).replace(/^\s+|\s+$/g, ''), box = $('#ed-res'), h = '', n = 0;
  if (!box || !ED) return;
  if (!q) { box.innerHTML = ''; return; }
  for (var i = 0; i < DB.items.length && n < 8; i++) {
    var it = DB.items[i];
    if (lc(it.name).indexOf(q) < 0 && lc(it.category).indexOf(q) < 0) continue;
    n++;
    h += '<button data-act="ed-add" data-id="' + it.id + '"><span><b>' + esc(it.name) + '</b>' + (it.track ? ' <span class="mu sm">' + fmtQty(stockOf(it.id)) + ' in stock</span>' : '') + '</span><span class="num">' + money(it.price) + '</span></button>';
  }
  h += '<button data-act="ed-custom"><span class="lnk">' + ic('plus', 15) + ' Add "' + esc(el.value.replace(/^\s+|\s+$/g, '')) + '" as a one-time item</span></button>';
  box.innerHTML = h;
}, 150);
ACT['ed-custom'] = function () {
  var q = $('#ed-q'), pre = q ? q.value.replace(/^\s+|\s+$/g, '') : '';
  openModal({
    title: 'One-time item',
    body: '<p class="mu sm" style="margin-bottom:12px">For something you do not sell regularly. It is not saved to your ' + esc(lc(T().item[1])) + ' list.</p>' + fld({ n: 'name', label: 'Item name', req: 1, val: pre, max: 80 }) +
      '<div class="g2">' + fld({ n: 'price', label: 'Price', type: 'money', req: 1, ph: '0' }) + fld({ n: 'qty', label: 'Quantity', type: 'dec', req: 1, val: '1' }) + '</div>' + (T().f.jobs ? fld({ n: 'cost', label: 'Your cost for one (optional)', type: 'money', ph: '0', hint: 'Used to calculate the profit on materials.' }) : ''),
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="cu-add" data-primary="1">Add item</button>',
    on: {
      'cu-add': function () {
        var root = mroot(), v = validator(root), name = v.text('name', true, 'Enter the item name.'), price = v.money('price', { req: true, msg: 'Enter the price.' }), qty = v.dec('qty', 3, { req: true, pos: true, max: MAXQTY });
        var cst = T().f.jobs ? v.money('cost') : 0;
        if (!v.ok) return;
        ED.doc.lines.push({ itemId: '', name: name, unit: '', qty: qty, price: price, disc: 0, cost: cst });
        closeModal();
        var qq = $('#ed-q'), r = $('#ed-res');
        if (qq) qq.value = ''; if (r) r.innerHTML = '';
        edRedrawLines();
      }
    }
  });
};
ACT['ed-cust'] = function () {
  if (ED.isInv && !ED.isNew && ED.paid > 0) { toast('This ' + lc(T().bill[0]) + ' already has payments, so the ' + lc(T().cust[0]) + ' cannot be changed.'); return; }
  openCustPicker({
    walkin: true, allowNew: true, cb: function (id) {
      var c = getRec('customers', id);
      ED.doc.customerId = c ? c.id : ''; ED.doc.customerName = c ? c.name : '';
      var b = $('#ed-cust'); if (b) b.innerHTML = edCustHTML();
      var sa = fel($('#view'), 'shipAddress');
      if (c && sa && !sa.value && c.address) sa.value = c.address;
      ED.limitOk = false; edUpdate();
    }
  });
};
ACT['ed-dt'] = function (el) {
  ED.doc.discType = el.getAttribute('data-t');
  var bs = el.parentNode.children;
  for (var i = 0; i < bs.length; i++) bs[i].className = bs[i] === el ? 'on' : '';
  var inp = fel($('#view'), 'discVal');
  if (inp) INP['ed-disc'](inp);
};
INP['ed-disc'] = function (el) {
  var v = el.value.replace(/^\s+|\s+$/g, ''), pct = ED.doc.discType === 'pct', n = v === '' ? 0 : parseDec(v, pct ? 2 : curDec());
  ED.doc.discVal = isNaN(n) ? 0 : (pct ? Math.min(n, 10000) : n);
  edUpdate();
};
CHG['ed-tax'] = function (el) { ED.doc.taxBp = el.checked ? (+el.getAttribute('data-rate') || 0) : 0; edUpdate(); };
CHG['ed-method'] = function (el) { ED.method = el.value; };
INP['ed-payamt'] = function () { edUpdate(); };
ACT['ed-pay'] = function (el) { ED.payMode = el.getAttribute('data-m'); var b = $('#ed-pay'); if (b) b.innerHTML = edPayHTML(); edUpdate(); };
ACT['ed-save'] = function () {
  if (!ED) return;
  var d = ED.doc, root = $('#view'), v = validator(root), ty = T(), isInv = ED.isInv, i, lerr = '', pay = 0;
  d.date = v.date('date', true);
  if (isInv) {
    d.dueDate = v.date('dueDate');
    if (d.date && d.dueDate && d.dueDate < d.date) v.err('dueDate', 'The due date cannot be before the ' + lc(ty.bill[0]) + ' date.');
    if (ty.f.order) { d.orderType = fval(root, 'orderType'); d.tableNo = fval(root, 'tableNo'); }
    if (ty.f.delivery) { d.deliveryDate = v.date('deliveryDate'); d.orderStatus = fval(root, 'orderStatus') || 'Pending'; }
    if (ty.f.visit) d.visitNotes = fval(root, 'visitNotes');
    if (ty.f.jobs) {
      d.deliveryDate = v.date('deliveryDate'); d.jobTime = fmtTime(fval(root, 'jobTime')) ? fval(root, 'jobTime') : ''; d.orderStatus = fval(root, 'orderStatus') || 'Scheduled'; d.shipAddress = fval(root, 'shipAddress');
      ED.labour = v.money('labour');
    }
    if (ty.f.ship) { d.payType = fval(root, 'payType') === 'prepaid' ? 'prepaid' : 'cod'; d.orderStatus = fval(root, 'orderStatus') || 'New'; d.shipAddress = fval(root, 'shipAddress'); d.city = fval(root, 'city'); d.courier = fval(root, 'courier'); d.tracking = fval(root, 'tracking'); }
    if (ty.f.event) d.deliveryDate = v.date('deliveryDate');
  } else {
    d.validUntil = v.date('validUntil');
    if (d.date && d.validUntil && d.validUntil < d.date) v.err('validUntil', 'This date cannot be before the quotation date.');
    d.status = fval(root, 'status') || 'draft';
  }
  if (ty.f.project) d.project = fval(root, 'project');
  d.notes = fval(root, 'notes');
  if (d.discType === 'pct') { d.discVal = v.dec('discVal', 2, { max: 10000, maxMsg: 'A discount cannot be more than 100%.' }); }
  else d.discVal = v.money('discVal');
  if (!d.lines.length && !(ED.labour > 0)) lerr = 'Add at least one item.';
  for (i = 0; i < d.lines.length && !lerr; i++) {
    var l = d.lines[i];
    if (l.bq || !(l.qty > 0)) lerr = 'Fix the quantity of "' + l.name + '". It must be more than zero.';
    else if (l.bp) lerr = 'Fix the price of "' + l.name + '".';
    else if (l.bd) lerr = 'Fix the discount of "' + l.name + '".';
    else if ((l.disc || 0) > mulDiv(l.price, l.qty, 1000)) lerr = 'The discount on "' + l.name + '" is more than its amount.';
    else if (mulDiv(l.price, l.qty, 1000) > MAXTOTAL) lerr = 'The amount of "' + l.name + '" is too large.';
  }
  var t = calcTotals(edFull());
  if (!lerr && t.total > MAXTOTAL) lerr = 'The total is too large.';
  if (v.ok && d.discType !== 'pct' && d.discVal > t.subtotal && !lerr) v.err('discVal', 'The discount is more than the subtotal of ' + money(t.subtotal) + '.');
  if (isInv && !lerr) {
    if (ED.isNew) {
      if (ED.payMode === 'paid') pay = t.total;
      else if (ED.payMode === 'partial') {
        pay = v.money('payAmt', { req: true, pos: true, msg: 'Enter the amount received.' });
        if (v.ok && pay >= t.total) v.err('payAmt', 'This covers the full total. Choose Paid instead.');
      }
      if (pay < t.total && !d.customerId) v.err('customer', 'Choose a ' + lc(ty.cust[0]) + ' to sell on Credit / Udhaar. A walk-in customer must pay in full.');
    } else {
      if (t.total < ED.paid) lerr = 'The new total (' + money(t.total) + ') is less than the amount already received (' + money(ED.paid) + '). Delete a payment first, or cancel this ' + lc(ty.bill[0]) + '.';
      else {
        pay = v.money('payAmt');
        if (v.ok && pay > t.total - ED.paid) v.err('payAmt', 'This is more than the balance of ' + money(t.total - ED.paid) + '.');
        if (t.total - ED.paid - pay > 0 && !d.customerId) v.err('customer', 'Choose a ' + lc(ty.cust[0]) + ' to keep a balance on Credit / Udhaar.');
      }
    }
  }
  var le = $('#ed-lerr');
  if (le) le.textContent = lerr;
  if (!v.ok || lerr) {
    toast(lerr || 'Please fix the marked fields.', 'bad');
    var fe = lerr ? le : $('.err:not(:empty)', root);
    if (fe && fe.scrollIntoView) { try { fe.scrollIntoView({ block: 'center' }); } catch (e) { } }
    return;
  }
  var lim = edLimit();
  if (lim && !ED.limitOk) {
    confirmDlg({ title: 'Over the credit limit', msg: (d.customerName || 'This ' + lc(ty.cust[0])) + ' will owe ' + money(lim.bal) + '. The credit limit is ' + money(lim.limit) + ', so this is ' + money(lim.over) + ' over.', ok: 'Save anyway', cancel: 'Go back' }, function () { ED.limitOk = true; ACT['ed-save'](); });
    return;
  }
  var clean = [], apptId = ED.apptId;
  for (i = 0; i < d.lines.length; i++) { var x = d.lines[i], o = { itemId: x.itemId || '', name: x.name, unit: x.unit || '', qty: x.qty, price: x.price || 0, disc: x.disc || 0, cost: x.cost || 0 }; if (x.labour) o.labour = true; clean.push(o); }
  if (isInv && ty.f.jobs && ED.labour > 0) clean.push({ itemId: '', name: 'Labour charges', unit: '', qty: 1000, price: ED.labour, disc: 0, cost: 0, labour: true });
  d.lines = clean;
  if (!d.customerId) d.customerName = isInv ? 'Walk-in customer' : '';
  var wasNew = ED.isNew, rec;
  if (isInv) {
    rec = saveInvoice(d, pay > 0 ? { amount: pay, method: ED.method, date: wasNew ? d.date : today() } : null);
    ED = null;
    var ap2 = getRec('appointments', apptId);
    if (ap2) { ap2.invoiceId = rec.id; ap2.status = 'Done'; saveRec('appointments', ap2); }
    toast(rec.number + (wasNew ? ' saved.' : ' updated.'));
    go('#/bill/' + rec.id, true);
  } else {
    rec = saveQuote(d);
    ED = null;
    toast(rec.number + (wasNew ? ' saved.' : ' updated.'));
    go('#/quote/' + rec.id, true);
  }
};
function edRoute(mode) {
  return {
    editor: 1, nav: mode === 'inv' ? 'bills' : 'quotes', more: mode !== 'inv',
    back: function (r) { return r.arg && r.arg !== 'new' ? (mode === 'inv' ? '#/bill/' : '#/quote/') + r.arg : (mode === 'inv' ? '#/bills' : '#/quotes'); },
    title: function (r) { var nm = mode === 'inv' ? T().bill[0] : 'Quotation'; return (r.arg && r.arg !== 'new' ? 'Edit ' : 'New ') + lc(nm); },
    render: function (r) {
      var id = r.arg && r.arg !== 'new' ? r.arg : '', key = mode + ':' + (id || 'new') + ':' + (r.arg2 || '');
      if (id) {
        var src = getRec(mode === 'inv' ? 'invoices' : 'quotations', id);
        if (!src || src.status === 'cancelled' || (mode === 'quo' && src.invoiceId)) { ED = null; return '<div class="card">' + emptyHTML('edit', 'This cannot be edited', 'It was not found, was cancelled, or was already converted.', '<a class="btn pri" href="#/' + (mode === 'inv' ? 'bills' : 'quotes') + '">Go back</a>') + '</div>'; }
      }
      if (!ED || ED.key !== key) edOpen(mode, id, r.arg2);
      return edRender();
    }
  };
}
ROUTES['bill-edit'] = edRoute('inv');
ROUTES['quote-edit'] = edRoute('quo');
/* ---------- printable documents ---------- */
function docInfo(doc, kind) {
  var isInv = kind === 'inv', t = calcTotals(doc), paid = isInv ? invPaid(doc) : 0;
  return { isInv: isInv, t: t, paid: paid, bal: isInv && doc.status !== 'cancelled' ? t.total - paid : 0, title: isInv ? T().bill[0] : 'Quotation', cu: getRec('customers', doc.customerId), cancelled: isInv && doc.status === 'cancelled' };
}
function bizLines() {
  var s = S(), out = [];
  if (s.address) out.push(s.address);
  var c = [];
  if (s.phone) c.push(/^[0+]/.test(s.phone) || !s.cc ? s.phone : '+' + s.cc + ' ' + s.phone);
  if (s.email) c.push(s.email);
  if (c.length) out.push(c.join(', '));
  return out;
}
function docExtra(doc, inf) {
  var out = [], ty = T();
  if (inf.isInv) {
    if (doc.dueDate) out.push(['Due date', fdate(doc.dueDate)]);
    if (doc.orderType && ty.f.order) out.push(['Order', doc.orderType + (doc.tableNo ? ', table ' + doc.tableNo : '')]);
    if (doc.deliveryDate) out.push([ty.f.jobs ? 'Job date' : ty.f.event ? 'Event date' : 'Delivery date', fdate(doc.deliveryDate) + (ty.f.jobs && fmtTime(doc.jobTime) ? ', ' + fmtTime(doc.jobTime) : '')]);
    if (doc.shipAddress && (ty.f.jobs || ty.f.ship)) out.push([ty.f.jobs ? 'Site address' : 'Deliver to', doc.shipAddress + (doc.city ? ', ' + doc.city : '')]);
    if (ty.f.ship && doc.payType) out.push(['Payment', doc.payType === 'cod' ? 'Cash on Delivery' : 'Prepaid']);
    if (ty.f.ship && doc.courier) out.push(['Courier', doc.courier + (doc.tracking ? ', ' + doc.tracking : '')]);
    if (doc.feeMonth) out.push([ty.f.projects ? 'Retainer month' : 'Fee month', MONTHS_L[+doc.feeMonth.split('-')[1] - 1] + ' ' + doc.feeMonth.split('-')[0]]);
  } else if (doc.validUntil) out.push(['Valid until', fdate(doc.validUntil)]);
  if (doc.project) out.push(['Project', doc.project]);
  return out;
}
function docHead(title, sub) {
  var s = S(), biz = bizLines(), h = '<div class="dh"><div class="dbiz">' + (s.logo ? '<img class="dlogo" src="' + s.logo + '" alt="">' : '') + '<div style="min-width:0"><div class="dbn">' + esc(s.bizName) + '</div>';
  for (var i = 0; i < biz.length; i++) h += '<div class="dbl">' + esc(biz[i]) + '</div>';
  return h + '</div></div><div class="dtr"><div class="dtt">' + esc(title) + '</div>' + sub + '</div></div><div class="dbar"></div>';
}
function docHTML(doc, kind, layout) {
  var s = S(), inf = docInfo(doc, kind), t = inf.t, ex = docExtra(doc, inf), biz = bizLines(), h = '', i, anyDisc = t.lineDisc > 0;
  var name = doc.customerName || (inf.isInv ? 'Walk-in customer' : '');
  var st = inf.isInv ? invState(doc) : '', stamp = '';
  if (inf.isInv) stamp = st === 'cancelled' ? '<div class="dst x">CANCELLED</div>' : st === 'paid' ? '<div class="dst">PAID</div>' : st === 'partial' ? '<div class="dst p">PARTLY PAID</div>' : '<div class="dst u">UNPAID</div>';
  if (layout === 'a4') {
    h += '<div class="doc a4" style="--dc:' + esc(s.brand) + ';--dci:' + brandInk(s.brand) + '">' + docHead(inf.title, '<div class="dno">' + esc(doc.number) + '</div>' + stamp);
    h += '<div class="dparty"><div class="dto"><div class="dl">' + (inf.isInv ? 'Bill to' : 'Quotation for') + '</div><div class="dcn">' + esc(name || '-') + '</div>' + (inf.cu && inf.cu.phone ? '<div>' + esc(inf.cu.phone) + '</div>' : '') + (inf.cu && inf.cu.address ? '<div>' + esc(inf.cu.address) + '</div>' : '') + '</div><div class="dmeta"><div><span>Date</span><b>' + fdate(doc.date) + '</b></div>';
    for (i = 0; i < ex.length; i++) h += '<div><span>' + esc(ex[i][0]) + '</span><b>' + esc(ex[i][1]) + '</b></div>';
    h += '</div></div><table><thead><tr><th style="width:30px">#</th><th>Item</th><th class="n">Qty</th><th class="n">Price</th>' + (anyDisc ? '<th class="n">Discount</th>' : '') + '<th class="n">Amount</th></tr></thead><tbody>';
    for (i = 0; i < doc.lines.length; i++) {
      var l = doc.lines[i], a = lineAmounts(l);
      h += '<tr><td>' + (i + 1) + '</td><td><b>' + esc(l.name) + '</b></td><td class="n">' + fmtQty(l.qty) + (l.unit ? ' ' + esc(l.unit) : '') + '</td><td class="n">' + money(l.price) + '</td>' + (anyDisc ? '<td class="n">' + (a.disc ? '-' + money(a.disc) : '') + '</td>' : '') + '<td class="n"><b>' + money(a.total) + '</b></td></tr>';
    }
    h += '</tbody></table><div class="dsum"><div class="dnote">' + (doc.visitNotes ? '<div class="dl">Visit notes</div>' + esc(doc.visitNotes) + '\n\n' : '') + (doc.notes ? '<div class="dl">Notes</div>' + esc(doc.notes) : '') + '</div><div class="dtot"><div><span>Subtotal</span><span>' + money(t.subtotal) + '</span></div>';
    if (t.discount) h += '<div><span>Discount' + (doc.discType === 'pct' ? ' (' + fmtPct(doc.discVal) + '%)' : '') + '</span><span>-' + money(t.discount) + '</span></div>';
    if (t.tax) h += '<div><span>Tax (' + fmtPct(doc.taxBp) + '%)</span><span>' + money(t.tax) + '</span></div>';
    h += '<div class="gt"><span>Total</span><span>' + money(t.total) + '</span></div>';
    if (inf.isInv && !inf.cancelled) h += '<div><span>Paid</span><span>' + money(inf.paid) + '</span></div><div class="bd"><span>Balance</span><span>' + money(inf.bal) + '</span></div>';
    h += '</div></div>' + (s.footer ? '<div class="dfoot">' + esc(s.footer) + '</div>' : '') + '</div>';
    return h;
  }
  h += '<div class="doc th ' + (layout === 't58' ? 't58' : 't80') + '">' + (s.logo ? '<img class="tlogo" src="' + s.logo + '" alt="">' : '') + '<div class="tbn">' + esc(s.bizName) + '</div>';
  for (i = 0; i < biz.length; i++) h += '<div class="c">' + esc(biz[i]) + '</div>';
  h += '<div class="ttl">' + esc(inf.title.toUpperCase()) + '</div><hr class="s"><div class="tr"><span>' + esc(inf.title) + ' ' + esc(doc.number) + '</span><span>' + fdate(doc.date) + '</span></div>';
  if (name) h += '<div>' + esc(T().cust[0]) + ': ' + esc(name) + '</div>';
  for (i = 0; i < ex.length; i++) h += '<div>' + esc(ex[i][0]) + ': ' + esc(ex[i][1]) + '</div>';
  h += '<hr><div class="tr thd"><span>Item</span><span>Amount</span></div><hr>';
  for (i = 0; i < doc.lines.length; i++) {
    var l2 = doc.lines[i], a2 = lineAmounts(l2);
    h += '<div class="ti"><div class="tn">' + esc(l2.name) + '</div><div class="tr"><span>' + fmtQty(l2.qty) + ' x ' + moneyPlain(l2.price) + (a2.disc ? ' - ' + moneyPlain(a2.disc) : '') + '</span><span>' + moneyPlain(a2.total) + '</span></div></div>';
  }
  h += '<hr><div class="tr"><span>Subtotal</span><span>' + money(t.subtotal) + '</span></div>';
  if (t.discount) h += '<div class="tr"><span>Discount</span><span>-' + money(t.discount) + '</span></div>';
  if (t.tax) h += '<div class="tr"><span>Tax ' + fmtPct(doc.taxBp) + '%</span><span>' + money(t.tax) + '</span></div>';
  h += '<hr class="s"><div class="tr gt"><span>Total</span><span>' + money(t.total) + '</span></div><hr class="s">';
  if (inf.isInv && !inf.cancelled) h += '<div class="tr"><span>Paid</span><span>' + money(inf.paid) + '</span></div><div class="tr" style="font-weight:800"><span>Balance</span><span>' + money(inf.bal) + '</span></div>';
  if (inf.cancelled) h += '<div class="c" style="font-weight:800;margin-top:4px">*** CANCELLED ***</div>';
  if (doc.visitNotes) h += '<hr><div style="white-space:pre-wrap">' + esc(doc.visitNotes) + '</div>';
  if (doc.notes) h += '<hr><div style="white-space:pre-wrap">' + esc(doc.notes) + '</div>';
  return h + (s.footer ? '<hr><div class="c">' + esc(s.footer) + '</div>' : '') + '</div>';
}
function statementHTML(cid) {
  var c = getRec('customers', cid), s = S(), rows = [], i, bal = 0, tb = 0, tp = 0;
  for (i = 0; i < DB.invoices.length; i++) { var inv = DB.invoices[i]; if (inv.customerId === cid && inv.status !== 'cancelled') rows.push({ d: inv.date, t: inv.createdAt || 0, o: 0, txt: T().bill[0] + ' ' + inv.number, b: invTotals(inv).total, p: 0 }); }
  for (i = 0; i < DB.payments.length; i++) { var p = DB.payments[i]; if (p.customerId === cid && !p['void'] && p.amount > 0) rows.push({ d: p.date, t: p.createdAt || 0, o: 1, txt: 'Payment received (' + methodName(p.method) + ')', b: 0, p: p.amount }); }
  rows.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.o - b.o) || (a.t - b.t); });
  var h = '<div class="doc a4" style="--dc:' + esc(s.brand) + ';--dci:' + brandInk(s.brand) + '">' + docHead(T().f.limit ? 'Party Ledger' : 'Statement', '<div class="dno">' + fdate(today()) + '</div>') +
    '<div class="dparty"><div class="dto"><div class="dl">' + esc(T().cust[0]) + '</div><div class="dcn">' + esc(c.name) + '</div>' + (c.phone ? '<div>' + esc(c.phone) + '</div>' : '') + (c.address ? '<div>' + esc(c.address) + '</div>' : '') + '</div></div>' +
    (T().f.limit && c.creditLimit ? '<div class="dparty" style="margin-top:-8px"><div class="dmeta"><div><span>Credit limit</span><b>' + money(c.creditLimit) + '</b></div></div></div>' : '') +
    '<table><thead><tr><th>Date</th><th>Details</th><th class="n">Billed</th><th class="n">Paid</th><th class="n">Balance</th></tr></thead><tbody>';
  for (i = 0; i < rows.length; i++) {
    bal += rows[i].b - rows[i].p; tb += rows[i].b; tp += rows[i].p;
    h += '<tr><td style="white-space:nowrap">' + fdate(rows[i].d) + '</td><td>' + esc(rows[i].txt) + '</td><td class="n">' + (rows[i].b ? money(rows[i].b) : '') + '</td><td class="n">' + (rows[i].p ? money(rows[i].p) : '') + '</td><td class="n"><b>' + money(bal) + '</b></td></tr>';
  }
  if (!rows.length) h += '<tr><td colspan="5" style="text-align:center;color:#666">No bills or payments yet.</td></tr>';
  h += '</tbody></table><div class="dsum"><div class="dnote"></div><div class="dtot"><div><span>Total billed</span><span>' + money(tb) + '</span></div><div><span>Total paid</span><span>' + money(tp) + '</span></div><div class="gt"><span>Balance to pay</span><span>' + money(bal) + '</span></div></div></div>' + (s.footer ? '<div class="dfoot">' + esc(s.footer) + '</div>' : '') + '</div>';
  return h;
}

/* ---------- print ---------- */
var PRINT = null;
function printHTML(html, layout) {
  var css = '@page{size:A4;margin:12mm}';
  if (layout === 't80' || layout === 't58') {
    /* measure the receipt so the page is exactly as long as the receipt */
    var hmm = 200;
    try {
      var m = document.createElement('div');
      m.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
      m.innerHTML = html;
      document.body.appendChild(m);
      hmm = Math.max(40, Math.ceil(m.firstChild.offsetHeight * 25.4 / 96) + 8);
      document.body.removeChild(m);
    } catch (e) { }
    css = '@page{size:' + (layout === 't80' ? '80' : '58') + 'mm ' + hmm + 'mm;margin:0}';
  }
  $('#printArea').innerHTML = html;
  $('#printStyle').textContent = css;
  if (typeof window.print !== 'function') { toast('Printing is not available here. Open ' + APP.name + ' in Chrome or Safari.', 'bad'); return; }
  setTimeout(function () {
    try { window.print(); } catch (e) { toast('Printing is not available here. Open ' + APP.name + ' in Chrome or Safari.', 'bad'); }
  }, 80);
}
function drawPreview() {
  var pv = $('#pv');
  if (!pv || !PRINT) return;
  pv.style.transform = ''; pv.style.width = ''; pv.style.height = ''; pv.style.margin = '';
  pv.innerHTML = PRINT.b(PRINT.layout);
  var d = pv.firstChild, box = pv.parentNode, w = d.offsetWidth, avail = box.clientWidth - 24, sc = w > 0 ? Math.min(1, avail / w) : 1;
  pv.style.width = w + 'px';
  if (sc < 1) { pv.style.transform = 'scale(' + sc.toFixed(4) + ')'; pv.style.height = Math.ceil(d.offsetHeight * sc) + 'px'; }
  else pv.style.margin = '0 auto';
}
function openPrint(builder, layouts) {
  PRINT = { b: builder, layout: layouts ? (S().printLayout || 'a4') : 'a4' };
  var seg = '';
  if (layouts) {
    var ls = [['a4', 'A4 invoice'], ['t80', '80mm receipt'], ['t58', '58mm receipt']];
    seg = '<div class="seg" style="margin-bottom:12px" role="group" aria-label="Paper size">';
    for (var i = 0; i < ls.length; i++) seg += '<button class="' + (PRINT.layout === ls[i][0] ? 'on' : '') + '" data-act="pl" data-l="' + ls[i][0] + '">' + ls[i][1] + '</button>';
    seg += '</div>';
  }
  openModal({
    title: 'Print or save as PDF', wide: true,
    body: seg + '<div class="pvbox" style="overflow-x:hidden"><div class="pvin" id="pv"></div></div><p class="mu sm" style="margin-top:10px">To save a PDF, tap Print and choose "Save as PDF" as the printer. If nothing happens, open ' + APP.name + ' in Chrome or Safari instead of inside another app.</p>',
    foot: '<button class="btn out" data-act="modal-x">Close</button><button class="btn pri" data-act="do-print" data-primary="1">' + ic('print', 18) + 'Print</button>',
    on: {
      pl: function (el) {
        PRINT.layout = el.getAttribute('data-l');
        var bs = el.parentNode.children;
        for (var j = 0; j < bs.length; j++) bs[j].className = bs[j] === el ? 'on' : '';
        drawPreview();
      },
      'do-print': function () {
        if (layouts && S().printLayout !== PRINT.layout) { S().printLayout = PRINT.layout; saveSettings(); }
        printHTML(PRINT.b(PRINT.layout), PRINT.layout);
      }
    }
  });
  drawPreview();
}
ACT['print-doc'] = function (el) {
  var kind = el.getAttribute('data-kind'), doc = getRec(kind === 'inv' ? 'invoices' : 'quotations', CURR.arg);
  if (doc) openPrint(function (layout) { return docHTML(doc, kind, layout); }, true);
};
ACT.statement = function () {
  var id = CURR.arg;
  if (getRec('customers', id)) openPrint(function () { return statementHTML(id); }, false);
};

/* ---------- WhatsApp and sharing ---------- */
function docText(doc, kind) {
  var s = S(), inf = docInfo(doc, kind), t = inf.t, L = [], i;
  L.push('*' + s.bizName + '*');
  L.push(inf.title + ': ' + doc.number);
  L.push('Date: ' + fdate(doc.date));
  if (doc.customerName && doc.customerId) L.push(T().cust[0] + ': ' + doc.customerName);
  var ex = docExtra(doc, inf);
  for (i = 0; i < ex.length; i++) L.push(ex[i][0] + ': ' + ex[i][1]);
  L.push('');
  L.push('Items:');
  for (i = 0; i < doc.lines.length; i++) {
    var l = doc.lines[i], a = lineAmounts(l);
    L.push((i + 1) + '. ' + l.name + ' - ' + fmtQty(l.qty) + ' x ' + money(l.price) + (a.disc ? ' - ' + money(a.disc) + ' off' : '') + ' = ' + money(a.total));
  }
  L.push('');
  if (t.discount || t.tax) L.push('Subtotal: ' + money(t.subtotal));
  if (t.discount) L.push('Discount: -' + money(t.discount));
  if (t.tax) L.push('Tax (' + fmtPct(doc.taxBp) + '%): ' + money(t.tax));
  L.push('*Total: ' + money(t.total) + '*');
  if (inf.cancelled) L.push('Status: CANCELLED');
  else if (inf.isInv) { L.push('Paid: ' + money(inf.paid)); L.push('Balance: ' + money(inf.bal)); }
  if (doc.notes) { L.push(''); L.push(doc.notes); }
  if (s.footer) { L.push(''); L.push(s.footer); }
  return L.join('\n');
}
function reminderText(cu, amount, inv) {
  var s = S();
  return 'Hello ' + (cu && cu.name ? cu.name : '') + ',\n\nThis is a friendly reminder from ' + s.bizName + '. ' +
    (inv ? 'A balance of ' + money(amount) + ' is pending for ' + lc(T().bill[0]) + ' ' + inv.number + (inv.dueDate ? ' (due ' + fdate(inv.dueDate) + ')' : '') + '.' : 'Your pending balance is ' + money(amount) + '.') +
    '\n\nPlease pay when you can. If you have already paid, please ignore this message.\n\nThank you!\n' + s.bizName;
}
ACT['wa-bill'] = function () {
  var inv = getRec('invoices', CURR.arg), cu = inv && getRec('customers', inv.customerId);
  if (inv) openWhatsApp(cu ? cu.phone : '', docText(inv, 'inv'));
};
ACT['wa-quote'] = function () {
  var q = getRec('quotations', CURR.arg), cu = q && getRec('customers', q.customerId);
  if (q) openWhatsApp(cu ? cu.phone : '', docText(q, 'quo'));
};
ACT['share-bill'] = function () {
  var inv = getRec('invoices', CURR.arg);
  if (inv) shareText(T().bill[0] + ' ' + inv.number, docText(inv, 'inv'));
};
ACT['wa-remind'] = function (el) {
  var inv = getRec('invoices', el.getAttribute('data-inv')), cid = inv ? inv.customerId : el.getAttribute('data-cust'), cu = getRec('customers', cid);
  var amt = inv ? invBalance(inv) : custBalance(cid);
  if (amt <= 0) { toast('Nothing is due.'); return; }
  openWhatsApp(cu ? cu.phone : '', reminderText(cu, amt, inv));
};

/* ---------- backup, restore, export ---------- */
ACT.backup = function () {
  var prev = S().lastBackupAt;
  S().lastBackupAt = Date.now();
  var b = makeBackup(), ok = download(CFG.file + '-Backup-' + today() + '.json', JSON.stringify(b), 'application/json');
  if (!ok) { S().lastBackupAt = prev; toast('This browser could not download the backup file.', 'bad'); return; }
  saveSettings();
  if (modals.length) closeModal();
  toast('Backup downloaded. Keep the file in a safe place.');
  refresh();
};
function persistAll(cb) {
  if (PERSIST && window.QV && QV.role !== 'owner' && QV.role !== 'admin') { QV.denied('meta'); return; }
  var ops = [{ t: 'clear' }, { t: 'put', c: 'meta', v: DB.settings }];
  for (var i = 0; i < COLLS.length; i++) { var a = DB[COLLS[i]]; for (var j = 0; j < a.length; j++) ops.push({ t: 'put', c: COLLS[i], v: a[j] }); }
  Store.flush();
  Store.ping();
  Store.write(ops, cb);
  if (window.QVSync) { try { window.QVSync.replaceAll(ops); } catch (e) { } }
}
/* After an automatic data upgrade: write records back without clearing anything first, so an interruption can never lose data. */
function persistUpgrade(cb) {
  var ops = [{ t: 'put', c: 'meta', v: DB.settings }];
  for (var i = 0; i < COLLS.length; i++) { var a = DB[COLLS[i]]; for (var j = 0; j < a.length; j++) ops.push({ t: 'put', c: COLLS[i], v: a[j] }); }
  Store.write(ops, cb);
}
function applyBackup(o) {
  var data = clone(o.data), when = Date.parse(o.exportedAt || '');
  data.settings.setupDone = true;
  if (when && !(data.settings.lastBackupAt > when)) data.settings.lastBackupAt = when;
  loadData(data);
  persistAll(function (ok) { if (ok) toast('Backup restored.'); });
  VS = {}; ED = null; WZ = null;
  applyTheme(); setAppIcon(); buildNav(); closeAllModals();
  $('#wiz').className = ''; $('#wiz').innerHTML = ''; $('#app').className = 'on';
  if (window.location.hash === '#/home') render(); else go('#/home');
}
function readBackupFile(file) {
  if (!file) return;
  function bad(msg) { openModal({ title: 'This file cannot be restored', body: '<p>' + esc(msg) + '</p><p class="mu sm" style="margin-top:8px">Your current data was not changed.</p>', foot: '<button class="btn pri" data-act="modal-x">OK</button>' }); }
  if (file.size > 300 * 1024 * 1024) { bad('The file is too large to be a ' + APP.name + ' backup.'); return; }
  var fr;
  try { fr = new FileReader(); } catch (e) { bad('This browser cannot read files.'); return; }
  fr.onerror = function () { bad('The file could not be read.'); };
  fr.onload = function () {
    var o;
    try { o = JSON.parse(String(fr.result).replace(/^﻿/, '')); } catch (e) { bad('This is not a valid backup file. Choose a file named like ' + CFG.file + '-Backup-2026-12-06.json.'); return; }
    var r;
    try { r = validateBackup(o); } catch (e2) { r = { ok: false, msg: 'This backup file is damaged.' }; }
    if (!r.ok) { bad(r.msg); return; }
    var sm = r.summary;
    openModal({
      title: 'Restore this backup?',
      body: '<p>' + (r.name ? '<b>' + esc(r.name) + '</b>, ' : '') + 'saved on ' + esc(r.date ? fdate(String(r.date).substr(0, 10)) : 'an unknown date') + '.</p><div style="margin:10px 0">' +
        '<div class="kv"><span>Customers</span><b>' + sm.customers + '</b></div><div class="kv"><span>Invoices</span><b>' + sm.invoices + '</b></div><div class="kv"><span>Products / services</span><b>' + sm.items + '</b></div><div class="kv"><span>Payments</span><b>' + sm.payments + '</b></div><div class="kv"><span>Expenses</span><b>' + sm.expenses + '</b></div><div class="kv"><span>Quotations</span><b>' + sm.quotations + '</b></div>' + (sm.cases ? '<div class="kv"><span>Cases</span><b>' + sm.cases + '</b></div>' : '') + '</div>' +
        '<div class="ban" style="margin:0"><div class="gr">This replaces ALL data now in the app (' + DB.invoices.length + ' invoices, ' + DB.customers.length + ' customers). This cannot be undone.</div></div>',
      foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn dngs" data-act="do-restore">Replace and restore</button>',
      on: { 'do-restore': function () { try { applyBackup(o); } catch (e3) { handleErr(e3); } } }
    });
  };
  try { fr.readAsText(file); } catch (e4) { bad('The file could not be read.'); }
}
ACT.restore = function () { var f = $('#rfile'); if (f) { f.value = ''; f.click(); } };
CHG['restore-file'] = function (el) { readBackupFile(el.files && el.files[0]); el.value = ''; };
ACT['csv-data'] = function (el) {
  var k = el.getAttribute('data-k'), rows = [], i;
  if (k === 'customers') {
    rows.push(['Name', 'Phone', 'Email', 'Address', 'Note', 'Balance to receive']);
    for (i = 0; i < DB.customers.length; i++) { var c = DB.customers[i]; rows.push([c.name, c.phone, c.email, c.address, c.note, moneyPlain(custBalance(c.id))]); }
  } else if (k === 'items') {
    rows.push(['Name', 'Category', 'Unit', 'Selling price', 'Cost price', 'Stock tracked', 'In stock', 'Low-stock level']);
    for (i = 0; i < DB.items.length; i++) { var it = DB.items[i]; rows.push([it.name, it.category, it.unit, moneyPlain(it.price), moneyPlain(it.cost), it.track ? 'Yes' : 'No', it.track ? qtyPlain(stockOf(it.id)) : '', it.track ? qtyPlain(it.lowLevel) : '']); }
  } else if (k === 'invoices') {
    rows.push(['Number', 'Date', 'Due date', 'Customer', 'Status', 'Items', 'Subtotal', 'Discount', 'Tax', 'Total', 'Paid', 'Balance', 'Notes']);
    var st = { paid: 'Paid', partial: 'Partly Paid', unpaid: 'Unpaid', cancelled: 'Cancelled' };
    for (i = 0; i < DB.invoices.length; i++) {
      var inv = DB.invoices[i], t = invTotals(inv), names = [];
      for (var j = 0; j < inv.lines.length; j++) names.push(qtyPlain(inv.lines[j].qty) + ' x ' + inv.lines[j].name);
      rows.push([inv.number, inv.date, inv.dueDate || '', inv.customerName, st[invState(inv)], names.join('; '), moneyPlain(t.subtotal), moneyPlain(t.discount), moneyPlain(t.tax), moneyPlain(t.total), moneyPlain(invPaid(inv)), moneyPlain(invBalance(inv)), inv.notes || '']);
    }
  } else {
    rows.push(['Date', 'Category', 'Amount', 'Note']);
    for (i = 0; i < DB.expenses.length; i++) { var x = DB.expenses[i]; rows.push([x.date, x.category, moneyPlain(x.amount), x.note]); }
  }
  exportCSV(k.charAt(0).toUpperCase() + k.substr(1), rows);
};

/* ---------- tutor: generate monthly fees ---------- */
ACT['gen-fees'] = function () {
  var d = new Date(), yo = [], mo = [], i;
  for (i = 0; i < 12; i++) mo.push([pad(i + 1, 2), MONTHS_L[i]]);
  for (i = d.getFullYear() - 1; i <= d.getFullYear() + 1; i++) yo.push(String(i));
  var act = 0;
  for (i = 0; i < DB.customers.length; i++) { if (DB.customers[i].active !== false && DB.customers[i].monthlyFee > 0) act++; }
  openModal({
    title: feeWords().gen,
    body: '<p class="mu sm" style="margin-bottom:12px">Creates one unpaid ' + esc(feeWords().one) + ' for every active ' + esc(lc(T().cust[0])) + ' who has a ' + esc(lc(feeWords().word)) + ' (' + act + ' now). Anyone who already has one for the month is skipped.</p><div class="g2">' +
      fld({ n: 'm', label: 'Month', type: 'select', opts: mo, val: pad(d.getMonth() + 1, 2) }) + fld({ n: 'y', label: 'Year', type: 'select', opts: yo, val: String(d.getFullYear()) }) + '</div>',
    foot: '<button class="btn out" data-act="modal-x">Cancel</button><button class="btn pri" data-act="gf-go" data-primary="1">Create ' + esc(feeWords().one) + 's</button>',
    on: {
      'gf-go': function () {
        var root = mroot(), r = generateFees(fval(root, 'y') + '-' + fval(root, 'm'));
        closeModal();
        var fw = feeWords();
        toast(r.made ? r.made + ' ' + fw.one + (r.made === 1 ? '' : 's') + ' created' + (r.skipped ? ', ' + r.skipped + ' already existed.' : '.') : (r.skipped ? 'Every ' + fw.one + ' for this month already exists.' : 'No active ' + lc(T().cust[0]) + ' has a ' + lc(fw.word) + ' yet. Add it in the ' + lc(T().cust[0]) + ' details.'));
        refresh();
      }
    }
  });
};
/* ---------- shared settings controls ---------- */
var CC_LIST = [['92', 'Pakistan (+92)'], ['91', 'India (+91)'], ['880', 'Bangladesh (+880)'], ['971', 'UAE (+971)'], ['966', 'Saudi Arabia (+966)'], ['974', 'Qatar (+974)'], ['965', 'Kuwait (+965)'], ['968', 'Oman (+968)'], ['973', 'Bahrain (+973)'], ['1', 'USA / Canada (+1)'], ['44', 'United Kingdom (+44)'], ['49', 'Germany (+49)'], ['33', 'France (+33)'], ['39', 'Italy (+39)'], ['34', 'Spain (+34)'], ['31', 'Netherlands (+31)'], ['353', 'Ireland (+353)'], ['61', 'Australia (+61)'], ['60', 'Malaysia (+60)'], ['65', 'Singapore (+65)'], ['90', 'Turkey (+90)'], ['20', 'Egypt (+20)'], ['234', 'Nigeria (+234)'], ['27', 'South Africa (+27)'], ['254', 'Kenya (+254)'], ['94', 'Sri Lanka (+94)'], ['977', 'Nepal (+977)'], ['93', 'Afghanistan (+93)'], ['62', 'Indonesia (+62)'], ['63', 'Philippines (+63)']];
var CC_CUR = { '92': 'PKR', '91': 'INR', '880': 'BDT', '971': 'AED', '966': 'SAR', '974': 'QAR', '965': 'KWD', '968': 'OMR', '973': 'BHD', '1': 'USD', '44': 'GBP', '49': 'EUR', '33': 'EUR', '39': 'EUR', '34': 'EUR', '31': 'EUR', '353': 'EUR' };
function curOpts() { var o = []; for (var i = 0; i < CUR_ORDER.length; i++) { var c = CURRENCIES[CUR_ORDER[i]]; o.push([CUR_ORDER[i], CUR_ORDER[i] + ' (' + c.sym + ') ' + c.name]); } return o; }
function swatchesHTML() {
  var h = '<div class="sw" role="group" aria-label="Brand color">', cur = lc(S().brand), found = false;
  for (var i = 0; i < PRESETS.length; i++) { var on = lc(PRESETS[i]) === cur; if (on) found = true; h += '<button style="background:' + PRESETS[i] + '" class="' + (on ? 'on' : '') + '" data-act="set-color" data-c="' + PRESETS[i] + '" aria-label="Color ' + (i + 1) + '"' + (on ? ' aria-pressed="true"' : '') + '></button>'; }
  return h + '<label style="display:flex;align-items:center;gap:8px" class="sm mu"><input type="color" value="' + esc(S().brand) + '" data-chg="set-colorpick" aria-label="Custom color"' + (found ? '' : ' style="outline:3px solid var(--tx);outline-offset:2px"') + '>Custom</label></div>';
}
function themeSegHTML() {
  var l = [['light', 'Light'], ['dark', 'Dark'], ['system', 'System']], h = '<div class="seg" role="group" aria-label="Theme">';
  for (var i = 0; i < l.length; i++) h += '<button class="' + (S().theme === l[i][0] ? 'on' : '') + '" data-act="set-theme" data-t="' + l[i][0] + '">' + l[i][1] + '</button>';
  return h + '</div>';
}
function logoBlockHTML() {
  var s = S();
  return '<div class="logob"><div class="pv' + (s.logo ? ' has' : '') + '" id="logopv">' + (s.logo ? '<img src="' + s.logo + '" alt="Your logo">' : 'No logo yet') + '</div><div><div class="acts"><label class="btn sml pri" for="lfile" tabindex="0" role="button" data-lbl="lfile">' + ic('up', 16) + (s.logo ? 'Change logo' : 'Upload logo') + '</label>' + (s.logo ? '<button class="btn sml out" data-act="logo-rm">Remove</button>' : '') + '</div><div class="hint">PNG or JPG. It is made small automatically (max 300px).</div><div class="err" id="logoerr" role="alert"></div></div></div><input type="file" id="lfile" accept="image/*" data-chg="logo-file" class="vh" tabindex="-1" aria-label="Logo image file">';
}
function afterLook() {
  applyTheme(); setAppIcon(); saveSettings();
  if ($('#wiz').className === 'on') wizRender(); else { buildNav(); refresh(); }
}
ACT['set-color'] = function (el) { S().brand = el.getAttribute('data-c'); afterLook(); };
CHG['set-colorpick'] = function (el) { if (/^#[0-9a-fA-F]{6}$/.test(el.value)) { S().brand = el.value; afterLook(); } };
ACT['set-theme'] = function (el) { S().theme = el.getAttribute('data-t'); afterLook(); };
ACT['logo-pick'] = function () { var f = $('#lfile'); if (f) { f.value = ''; f.click(); } };
ACT['logo-rm'] = function () { S().logo = ''; afterLook(); };
var HEIC_MSG = 'This photo format is not supported. Please choose a PNG or JPG, or take a screenshot of your logo and upload that.';
function logoFail(msg) {
  var e = $('#logoerr');
  if (e) e.textContent = msg;
  toast(msg, 'bad');
}
/* Never trust file.type (often empty on phones). Read the bytes, try to decode, and only fail if decoding fails. */
function processLogo(file, cb) {
  if (!file) return;
  var er = $('#logoerr');
  if (er) er.textContent = '';
  if (file.size > 25 * 1024 * 1024) { logoFail('This image is too large. Choose one under 25 MB.'); return; }
  var U = window.URL || window.webkitURL, sn = { mime: '', heic: false }, finished = false;
  function isHeic() { return sn.heic || /hei[cf]/i.test(file.type || '') || /\.(heic|heif)$/i.test(file.name || ''); }
  function fail() { if (finished) return; finished = true; logoFail(isHeic() ? HEIC_MSG : 'This file could not be opened as an image. Please choose a PNG or JPG.'); }
  function decode(url, revoke) {
    var img = new Image(), timer = setTimeout(function () { end(); fail(); }, 20000);
    function end() { clearTimeout(timer); if (revoke && U) { try { U.revokeObjectURL(url); } catch (e) { } } }
    img.onerror = function () { end(); fail(); };
    img.onload = function () {
      if (finished) return;
      try {
        var iw = img.naturalWidth || img.width || 300, ih = img.naturalHeight || img.height || 300;
        var sc = Math.min(1, 300 / Math.max(iw, ih, 1)), w = Math.max(1, Math.round(iw * sc)), h = Math.max(1, Math.round(ih * sc));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var x = cv.getContext('2d'), alpha = /png|gif|webp|svg|avif/.test(sn.mime || file.type || '');
        if (!alpha) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); }
        x.drawImage(img, 0, 0, w, h);
        var out = alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.84);
        if (out.length > 200000) {
          var c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
          var y = c2.getContext('2d'); y.fillStyle = '#ffffff'; y.fillRect(0, 0, w, h); y.drawImage(cv, 0, 0);
          out = c2.toDataURL('image/jpeg', 0.8);
        }
        if (!out || out.indexOf('data:image/') !== 0 || out.length < 64) throw new Error('empty');
        end(); finished = true; cb(out);
      } catch (e) { end(); fail(); }
    };
    img.src = url;
  }
  function viaDataUrl() {
    try {
      var f2 = new FileReader();
      f2.onerror = fail;
      f2.onload = function () { decode(String(f2.result), false); };
      f2.readAsDataURL(file);
    } catch (e) { fail(); }
  }
  var fr;
  try { fr = new FileReader(); } catch (e0) { logoFail('This browser cannot read files.'); return; }
  fr.onerror = function () { viaDataUrl(); };
  fr.onload = function () {
    try {
      var bytes = new Uint8Array(fr.result);
      sn = sniffImage(bytes.length > 2048 ? bytes.subarray(0, 2048) : bytes);
      var mime = sn.mime || (/^image\//.test(file.type || '') ? file.type : '');
      var blob = new Blob([fr.result], mime ? { type: mime } : {});
      decode(U.createObjectURL(blob), true);
    } catch (e) { viaDataUrl(); }
  };
  try { fr.readAsArrayBuffer(file); } catch (e1) { viaDataUrl(); }
}
CHG['logo-file'] = function (el) {
  var f = el.files && el.files[0];
  processLogo(f, function (url) { S().logo = url; afterLook(); toast('Logo saved.'); });
  try { el.value = ''; } catch (e) { }
};

/* ---------- custom business type form (wizard, settings, client copy) ---------- */
function customFormHTML(c, hidden) {
  c = cleanCustom(c);
  var cp = c.cust[1], ip = c.item[1], ck = CUST_WORDS.indexOf(cp) >= 0, ik = ITEM_WORDS.indexOf(ip) >= 0, f = c.f;
  function chk(n, on, t) { return '<label class="chk"><input type="checkbox" name="' + n + '"' + (on ? ' checked' : '') + '> ' + t + '</label>'; }
  return '<div id="custombox" class="' + (hidden ? 'hide' : '') + '" style="margin-top:14px">' +
    fld({ n: 'c_name', label: 'Name of your business type', req: 1, val: c.name === 'Custom' ? '' : c.name, max: 30, ph: 'For example: Mobile Repair, Printing Press' }) +
    '<div class="g2">' + fld({ n: 'c_cust', label: 'What to call customers', type: 'select', opts: CUST_WORDS.concat([['__c', 'My own word']]), val: ck ? cp : '__c', attrs: 'data-chg="c-word" data-w="c_custw"' }) +
    fld({ n: 'c_item', label: 'What to call items', type: 'select', opts: ITEM_WORDS.concat([['__c', 'My own word']]), val: ik ? ip : '__c', attrs: 'data-chg="c-word" data-w="c_itemw"' }) + '</div>' +
    '<div class="g2"><div id="c_custw" class="' + (ck ? 'hide' : '') + '">' + fld({ n: 'c_custt', label: 'Your word for customers', val: ck ? '' : cp, max: 24, ph: 'For example: Members' }) + '</div><div id="c_itemw" class="' + (ik ? 'hide' : '') + '">' + fld({ n: 'c_itemt', label: 'Your word for items', val: ik ? '' : ip, max: 24, ph: 'For example: Repairs' }) + '</div></div>' +
    '<div class="lbl">Features to show</div>' + chk('c_stock', f.stock, 'Stock tracking') + chk('c_appts', f.appts, 'Appointments') + chk('c_delivery', f.delivery, 'Orders with delivery status') + chk('c_fees', f.fees, 'Monthly fees') + '</div>';
}
function readCustom(root, v) {
  var name = v.text('c_name', true, 'Type the name of your business type.'), cu = fval(root, 'c_cust'), it = fval(root, 'c_item');
  if (cu === '__c') cu = v.text('c_custt', true, 'Type your word.');
  if (it === '__c') it = v.text('c_itemt', true, 'Type your word.');
  return cleanCustom({ name: name, cust: cu, item: it, f: { stock: !!fval(root, 'c_stock'), appts: !!fval(root, 'c_appts'), delivery: !!fval(root, 'c_delivery'), fees: !!fval(root, 'c_fees') } });
}
CHG['c-word'] = function (el) { var w = document.getElementById(el.getAttribute('data-w')); if (w) w.className = el.value === '__c' ? '' : 'hide'; };
CHG['set-type'] = function (el) { var b = $('#custombox'); if (b) b.className = el.value === 'custom' ? '' : 'hide'; };

/* ---------- first-time setup wizard ---------- */
var WZ = null, WZ_STEPS = 6;
function wizShow() {
  if (!WZ) WZ = { step: 0, intro: true };
  $('#app').className = ''; $('#wiz').className = 'on';
  wizRender();
}
function wizRender() {
  var s = S(), st = WZ.step, h, i;
  if (WZ.intro) {
    var pts = [['bill', 'Bills in seconds', 'Send on WhatsApp or print on A4 and thermal paper.'], ['users', 'Never forget Credit / Udhaar', 'See who owes you and send a polite reminder.'], ['chart', 'Know your real profit', 'Sales, stock, expenses and reports in one place.'], ['shield', 'Private to your team', 'Your data is saved to your secure cloud workspace and also on this device.']];
    var ready = CFG.wl && !!s.bizName;
    h = '<div class="wz"><div class="wzi"><div class="art' + (CFG.wl && s.logo ? ' lg' : '') + '">' + (CFG.wl && s.logo ? '<img src="' + s.logo + '" alt="">' : ic('chart', 58)) + '</div><h1>Welcome to ' + esc(APP.name) + '</h1><p class="sub">' +
      (ready ? 'Ready for <b style="color:var(--tx)">' + esc(s.bizName) + '</b>. Bills, credit, stock and profit in one place.' : 'The simple business manager for shops, freelancers, restaurants, clinics, tutors and home businesses.') + '</p><div class="pts">';
    for (i = 0; i < pts.length; i++) h += '<div class="pt"><div class="av">' + ic(pts[i][0], 20) + '</div><div><b>' + pts[i][1] + '</b><small>' + pts[i][2] + '</small></div></div>';
    h += '</div><div class="wzb" style="flex-direction:column"><button class="btn pri" data-act="wz-start" data-primary="1">' + (ready ? 'Start' : 'Get started, it takes 1 minute') + '</button>' +
      (ready ? '<button class="btn out" data-act="wz-edit">Change business details</button>' : '') +
      '<label class="btn out" for="rfile" tabindex="0" role="button" data-lbl="rfile">' + ic('up', 18) + 'I have a backup file</label></div><input type="file" id="rfile" data-chg="restore-file" class="vh" tabindex="-1" aria-label="Backup file"></div></div>';
    $('#wiz').innerHTML = h;
    $('#wiz').scrollTop = 0;
    return;
  }
  h = '<div class="wz"><div class="wzh"><b><i>' + esc(APP.name.charAt(0).toUpperCase()) + '</i>' + esc(APP.name) + '</b><span class="mu sm">Step ' + (st + 1) + ' of ' + WZ_STEPS + '</span></div><div class="wzp" role="progressbar" aria-valuemin="1" aria-valuemax="' + WZ_STEPS + '" aria-valuenow="' + (st + 1) + '" aria-label="Setup progress">';
  for (i = 0; i < WZ_STEPS; i++) h += '<i class="' + (i <= st ? 'on' : '') + '"></i>';
  h += '</div>';
  if (st === 0) {
    h += '<h1>What kind of business do you run?</h1><p class="sub">' + APP.name + ' changes its words and tools to fit your work. You can change this later in Settings.</p><div class="tiles">';
    for (i = 0; i < TYPE_ORDER.length; i++) { var t = TYPES[TYPE_ORDER[i]]; h += '<button class="tile' + (s.bizType === TYPE_ORDER[i] ? ' on' : '') + '" data-act="wz-type" data-t="' + TYPE_ORDER[i] + '"' + (s.bizType === TYPE_ORDER[i] ? ' aria-pressed="true"' : '') + '><b>' + esc(t.name) + '</b><small>' + esc(t.desc) + '</small></button>'; }
    h += '</div>' + customFormHTML(s.custom, s.bizType !== 'custom');
  } else if (st === 1) {
    h += '<h1>Tell us about your business</h1><p class="sub">These details appear on your bills. Only the business name is required.</p>' +
      fld({ n: 'bizName', label: 'Business name', req: 1, val: s.bizName, max: 60, ph: 'For example: Ali General Store' }) + fld({ n: 'owner', label: 'Owner name', val: s.owner, max: 60 }) +
      '<div class="g2">' + fld({ n: 'cc', label: 'Country code', type: 'select', opts: CC_LIST, val: s.cc }) + fld({ n: 'phone', label: 'Phone number', type: 'tel', val: s.phone, max: 20, ph: '300 1234567' }) + '</div>' +
      fld({ n: 'email', label: 'Email (optional)', type: 'email', val: s.email, max: 80 }) + fld({ n: 'address', label: 'Address (optional)', val: s.address, max: 160 });
  } else if (st === 2) {
    h += '<h1>Add your logo</h1><p class="sub">Optional. Your logo is printed at the top of every bill.</p>' + logoBlockHTML();
  } else if (st === 3) {
    var ex = 12345678 * Math.pow(10, CURRENCIES[s.currency].dec) / 100;
    h += '<h1>How do you write money?</h1><p class="sub">Choose your currency and how large numbers look.</p>' + fld({ n: 'currency', label: 'Currency', type: 'select', opts: curOpts(), val: s.currency, attrs: 'data-chg="wz-cur"' }) +
      '<div class="lbl">Number format</div><div class="tiles"><button class="tile' + (s.numFmt !== 'sa' ? ' on' : '') + '" data-act="wz-fmt" data-f="intl"><b>International</b><small class="num">100,000 and 1,000,000</small></button><button class="tile' + (s.numFmt === 'sa' ? ' on' : '') + '" data-act="wz-fmt" data-f="sa"><b>South Asian</b><small class="num">1,00,000 and 10,00,000</small></button></div>' +
      '<p class="mu" style="margin-top:16px">Example: <b class="num" style="color:var(--tx)">' + money(ex) + '</b></p>';
  } else if (st === 4) {
    h += '<h1>Pick your brand color</h1><p class="sub">Used across the app and on your printed bills.</p>' + swatchesHTML() +
      '<div class="hero' + (brandInk(s.brand) === '#ffffff' ? '' : ' dk') + '" style="margin-top:22px"><div class="lb">' + esc(s.bizName || 'Your business') + '</div><div class="big num" style="font-size:28px;margin-bottom:0">' + money(1250 * Math.pow(10, curDec())) + '</div></div>';
  } else {
    h += '<h1>Light or dark?</h1><p class="sub">System follows your phone setting automatically.</p>' + themeSegHTML() +
      '<div class="card" style="margin-top:22px"><h3>You are ready</h3><p class="mu">Your data syncs to your QELVYRO cloud workspace. Remember to make a backup from Settings from time to time.</p></div>';
  }
  h += '<div class="wzb"><button class="btn out" data-act="wz-back" style="flex:0 0 auto">Back</button>' + ((st === 2 || st === 4) ? '<button class="btn out" data-act="wz-next">Skip</button>' : '') +
    '<button class="btn pri" data-act="wz-next" data-primary="1">' + (st === WZ_STEPS - 1 ? 'Start using ' + APP.name + '' : 'Next') + '</button></div></div>';
  $('#wiz').innerHTML = h;
  $('#wiz').scrollTop = 0;
}
function wizRead(strict) {
  var s = S(), root = $('#wiz');
  if (WZ.step === 0 && s.bizType === 'custom' && $('#custombox', root)) {
    var v0 = validator(root), cst = readCustom(root, v0);
    if (strict && !v0.ok) return false;
    s.custom = cst;
  }
  if (WZ.step === 1) {
    var v = validator(root), name = v.text('bizName', strict, 'Enter your business name.'), phone = v.text('phone'), email = v.text('email');
    if (strict && phone && phone.replace(/\D/g, '').length < 7) v.err('phone', 'This phone number is too short.');
    if (strict && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) v.err('email', 'Enter a valid email address.');
    if (strict && !v.ok) return false;
    var oldcc = s.cc;
    s.bizName = name; s.owner = fval(root, 'owner'); s.cc = fval(root, 'cc') || '92'; s.phone = phone; s.email = email; s.address = fval(root, 'address');
    if (s.cc !== oldcc || !WZ.curSet) { if (CC_CUR[s.cc] && !WZ.curTouched) s.currency = CC_CUR[s.cc]; WZ.curSet = true; }
  }
  return true;
}
ACT['wz-start'] = function () { if (CFG.wl && S().bizName) { wizFinish(); return; } WZ.intro = false; wizRender(); };
ACT['wz-edit'] = function () { WZ.intro = false; wizRender(); };
function wizFinish() {
  S().setupDone = true;
  saveSettings();
  WZ = null;
  try { if (navigator.storage && navigator.storage.persist) { var p = navigator.storage.persist(); if (p && p.then) p.then(function () { }, function () { }); } } catch (e) { }
  $('#wiz').className = ''; $('#wiz').innerHTML = ''; $('#app').className = 'on';
  applyTheme(); setAppIcon(); buildNav();
  if (window.location.hash === '#/home') render(); else go('#/home');
}
ACT['wz-type'] = function (el) { wizRead(false); S().bizType = el.getAttribute('data-t'); wizRender(); if (S().bizType === 'custom') { var cb = $('#custombox'); if (cb && cb.scrollIntoView) { try { cb.scrollIntoView({ block: 'center' }); } catch (e) { } } } };
ACT['wz-fmt'] = function (el) { S().numFmt = el.getAttribute('data-f'); wizRender(); };
CHG['wz-cur'] = function (el) { if (CURRENCIES[el.value]) { S().currency = el.value; WZ.curTouched = true; wizRender(); } };
ACT['wz-back'] = function () { wizRead(false); if (WZ.step === 0) WZ.intro = true; else WZ.step--; wizRender(); };
ACT['wz-next'] = function () {
  if (!wizRead(true)) return;
  if (WZ.step < WZ_STEPS - 1) { WZ.step++; saveSettings(); wizRender(); return; }
  wizFinish();
};

/* ---------- settings ---------- */
ROUTES.settings = {
  title: 'Settings', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  render: function () {
    var s = S(), h = '', i, to = [];
    for (i = 0; i < TYPE_ORDER.length; i++) to.push([TYPE_ORDER[i], TYPES[TYPE_ORDER[i]].name]);
    h += '<div class="cols"><div><div class="card"><h3>Business profile</h3>' + fld({ n: 'bizType', label: 'Business type', type: 'select', opts: to, val: s.bizType, hint: 'Changes the words and tools. Your data stays the same.', attrs: 'data-chg="set-type"' }) + customFormHTML(s.custom, s.bizType !== 'custom') +
      fld({ n: 'bizName', label: 'Business name', req: 1, val: s.bizName, max: 60 }) + fld({ n: 'owner', label: 'Owner name', val: s.owner, max: 60 }) +
      '<div class="g2">' + fld({ n: 'cc', label: 'Country code', type: 'select', opts: CC_LIST, val: s.cc }) + fld({ n: 'phone', label: 'Phone number', type: 'tel', val: s.phone, max: 20 }) + '</div>' +
      fld({ n: 'email', label: 'Email', type: 'email', val: s.email, max: 80 }) + fld({ n: 'address', label: 'Address', val: s.address, max: 160 }) + '</div>';
    h += '<div class="card"><h3>Money and tax</h3>' + fld({ n: 'currency', label: 'Currency', type: 'select', opts: curOpts(), val: s.currency, hint: 'Changing this changes the symbol only. Amounts are not converted.' }) +
      '<div class="g2">' + fld({ n: 'numFmt', label: 'Number format', type: 'select', opts: [['intl', 'International (100,000)'], ['sa', 'South Asian (1,00,000)']], val: s.numFmt }) +
      fld({ n: 'tax', label: 'Tax %', type: 'dec', val: s.taxPct ? fmtPct(s.taxPct) : '', ph: '0', hint: '0 means no tax.' }) + '</div></div></div><div>';
    h += '<div class="card"><h3>Bill numbers</h3><div class="g2">' + fld({ n: 'invPrefix', label: 'Invoice prefix', val: s.invPrefix, max: 10 }) + fld({ n: 'invNext', label: 'Next invoice number', val: s.invNext, attrs: 'inputmode="numeric"' }) + '</div><div class="g2">' +
      fld({ n: 'quoPrefix', label: 'Quotation prefix', val: s.quoPrefix, max: 10 }) + fld({ n: 'quoNext', label: 'Next quotation number', val: s.quoNext, attrs: 'inputmode="numeric"' }) + '</div><p class="hint">Next: ' + esc(s.invPrefix + pad(s.invNext, 4)) + ' and ' + esc(s.quoPrefix + pad(s.quoNext, 4)) + '. Numbers only go up and are never used twice.</p></div>';
    h += '<div class="card"><h3>Printed bill</h3>' + fld({ n: 'footer', label: 'Footer note', val: s.footer, max: 140, ph: 'Thank you for your business!' }) + '<div class="lbl">Payment method names</div><p class="hint" style="margin:0 0 8px">Rename to match what you use, for example JazzCash, Easypaisa, UPI or bKash.</p><div class="g2">';
    for (i = 0; i < METHOD_KEYS.length; i++) h += fld({ n: 'm_' + METHOD_KEYS[i], label: 'Method ' + (i + 1), val: s.methods[METHOD_KEYS[i]], max: 24 });
    h += '</div></div></div></div><div class="savebar"><button class="btn pri blk" data-act="set-save" style="min-height:50px">' + ic('check', 18) + 'Save settings</button></div>';
    h += '<div class="cols"><div><div class="card"><h3>Logo</h3>' + logoBlockHTML() + '</div><div class="card"><h3>Brand color</h3>' + swatchesHTML() + '<div style="height:16px"></div><h3>Theme</h3>' + themeSegHTML() + '</div></div><div>';
    h += '<div class="card"><h3>Backup and restore</h3><p class="mu sm" style="margin-bottom:10px">Last backup: <b>' + agoText(s.lastBackupAt) + '</b>. The backup is one file with all your data. Keep a copy in WhatsApp, email or Google Drive.</p><div class="acts"><button class="btn pri" data-act="backup">' + ic('down', 18) + 'Backup Now</button><label class="btn" for="rfile" tabindex="0" role="button" data-lbl="rfile">' + ic('up', 18) + 'Restore</label></div><input type="file" id="rfile" data-chg="restore-file" class="vh" tabindex="-1" aria-label="Backup file"></div>';
    h += '<div class="card"><h3>Export to CSV (Excel)</h3><div class="acts"><button class="btn sml" data-act="csv-data" data-k="customers">Customers</button><button class="btn sml" data-act="csv-data" data-k="items">Products</button><button class="btn sml" data-act="csv-data" data-k="invoices">Invoices</button><button class="btn sml" data-act="csv-data" data-k="expenses">Expenses</button></div></div>';
    h += '<div class="card"><h3>Demo data</h3><p class="mu sm" style="margin-bottom:10px">' + (hasDemo() ? 'Demo data is loaded. Clearing it removes only the demo records and never your own data.' : 'Fill the app with a sample business to see how it works. You can remove it with one tap.') + '</p>' + (hasDemo() ? '<button class="btn" data-act="demo-clear">Clear Demo Data</button>' : '<button class="btn" data-act="demo-load">Load Demo Data</button>') + '</div>';
    h += '<div class="card"><h3>Install like an app</h3><p class="mu sm" style="margin-bottom:10px">Put ' + esc(APP.name) + ' on your home screen or desktop and open it with one tap.</p><a class="btn" href="#/install">' + ic('down', 18) + 'Install on Phone or PC</a></div>';
    if (RS && RS.settingsCard) h += RS.settingsCard();
    h += '<div class="card"><h3>Reset app</h3><p class="mu sm" style="margin-bottom:10px">Not available in cloud workspaces.</p><button class="btn dng" data-act="reset">' + ic('trash', 18) + 'Reset App</button></div></div></div>';
    h += '<p class="mu sm c">Storage: ' + (Store.mode() === 'idb' ? 'device database (IndexedDB)' : Store.mode() === 'local' ? 'basic storage (localStorage)' : 'not available in this browser') + '</p>';
    return h;
  }
};
function hasMoneyData() { return DB.items.length || DB.invoices.length || DB.expenses.length || DB.quotations.length || DB.payments.length; }
ACT['set-save'] = function () {
  var s = S(), root = $('#view'), v = validator(root), i;
  var name = v.text('bizName', true, 'Enter your business name.'), phone = v.text('phone'), email = v.text('email');
  if (phone && phone.replace(/\D/g, '').length < 7) v.err('phone', 'This phone number is too short.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) v.err('email', 'Enter a valid email address.');
  var tax = v.dec('tax', 2, { max: 10000, maxMsg: 'Tax cannot be more than 100%.' });
  var ip = v.text('invPrefix'), qp = v.text('quoPrefix');
  if (!/^[A-Za-z0-9\-_\/#]*$/.test(ip)) v.err('invPrefix', 'Use only letters, numbers and - _ / #.');
  if (!/^[A-Za-z0-9\-_\/#]*$/.test(qp)) v.err('quoPrefix', 'Use only letters, numbers and - _ / #.');
  var inx = fval(root, 'invNext'), qnx = fval(root, 'quoNext'), inn = parseInt(inx, 10), qnn = parseInt(qnx, 10);
  if (!/^\d{1,9}$/.test(inx) || inn < 1) v.err('invNext', 'Enter a whole number, 1 or more.');
  else if (ip === s.invPrefix && inn < s.invNext) v.err('invNext', 'Must be ' + s.invNext + ' or higher. Numbers are never used twice.');
  if (!/^\d{1,9}$/.test(qnx) || qnn < 1) v.err('quoNext', 'Enter a whole number, 1 or more.');
  else if (qp === s.quoPrefix && qnn < s.quoNext) v.err('quoNext', 'Must be ' + s.quoNext + ' or higher. Numbers are never used twice.');
  var newType = TYPES[fval(root, 'bizType')] ? fval(root, 'bizType') : s.bizType, newCustom = newType === 'custom' ? readCustom(root, v) : null;
  if (!v.ok) { toast('Please fix the marked fields.', 'bad'); var fe = $('.err:not(:empty)', root); if (fe && fe.scrollIntoView) { try { fe.scrollIntoView({ block: 'center' }); } catch (e) { } } return; }
  var cur = fval(root, 'currency'), oldDec = curDec();
  s.bizType = newType;
  if (newCustom) s.custom = newCustom;
  s.bizName = name; s.owner = fval(root, 'owner'); s.cc = fval(root, 'cc') || s.cc; s.phone = phone; s.email = email; s.address = fval(root, 'address');
  s.numFmt = fval(root, 'numFmt') === 'sa' ? 'sa' : 'intl';
  s.taxPct = tax; s.invPrefix = ip; s.invNext = inn; s.quoPrefix = qp; s.quoNext = qnn; s.footer = fval(root, 'footer');
  for (i = 0; i < METHOD_KEYS.length; i++) { var mv = fval(root, 'm_' + METHOD_KEYS[i]); if (mv) s.methods[METHOD_KEYS[i]] = mv; }
  if (CURRENCIES[cur] && cur !== s.currency) {
    var nd = CURRENCIES[cur].dec;
    s.currency = cur;
    if (nd !== oldDec && hasMoneyData()) rescaleMoney(oldDec, nd);
  }
  saveSettings();
  applyTheme(); setAppIcon(); buildNav();
  toast('Settings saved.');
  refresh();
};
ACT.reset = function () {
  if (window.QV) { openModal({ title: 'Reset is not available here', body: '<p>This workspace lives in your QELVYRO cloud account and is shared with your team, so it cannot be wiped from a single device.</p><p class="mu" style="margin-top:8px">Download a backup from Settings if you need a copy. A workspace owner can delete the whole workspace from the Workspaces page.</p>', foot: '<button class="btn pri" data-act="modal-x">OK</button>' }); return; }
  openModal({
    title: 'Reset ' + APP.name + '?',
    body: '<p>This deletes <b>everything</b> on this device: ' + DB.invoices.length + ' invoices, ' + DB.customers.length + ' customers, ' + DB.items.length + ' products, all payments, expenses and settings.</p><p class="mu" style="margin-top:8px">Download a backup first. Without a backup, the data cannot be brought back.</p>',
    foot: '<button class="btn pri" data-act="rs-backup">' + ic('down', 18) + 'Backup first</button><button class="btn dng" data-act="rs-next">Continue to reset</button>',
    on: {
      'rs-backup': function () { ACT.backup(); },
      'rs-next': function () {
        closeModal();
        openModal({
          title: 'Are you sure?',
          body: '<p>This is the last step. Type <b>RESET</b> in the box to delete all data.</p><div style="height:10px"></div>' + fld({ n: 'word', label: 'Type RESET to confirm', attrs: 'autocomplete="off" autocapitalize="characters"', max: 10 }),
          foot: '<button class="btn out" data-act="modal-x">Keep my data</button><button class="btn dngs" data-act="rs-go" data-primary="1">Delete everything</button>',
          on: {
            'rs-go': function () {
              var v = validator(mroot());
              if (fval(mroot(), 'word').toUpperCase() !== 'RESET') { v.err('word', 'Type the word RESET to confirm.'); return; }
              closeAllModals();
              Store.flush();
              Store.ping();
              Store.write([{ t: 'clear' }], function () { });
              DB = newDB(); VS = {}; ED = null; WZ = null;
              applyTheme(); setAppIcon();
              toast('' + APP.name + ' was reset.');
              try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { window.location.hash = ''; }
              wizShow();
            }
          }
        });
      }
    }
  });
};

/* ---------- about and system check ---------- */
ROUTES.about = {
  title: 'About', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  render: function () {
    var sp = CFG.support, sup = '';
    if (CFG.wl) {
      sup = '<p>' + esc(APP.name) + ' keeps your business data in your cloud workspace, shared only with your team.</p>';
      if (sp && (sp.name || sp.wa || sp.email)) {
        sup += '<div class="kv tot" style="font-size:16px"><span>Support</span><span>' + esc(sp.name || '') + '</span></div><div class="acts" style="margin-top:8px">' +
          (sp.wa ? '<a class="btn" href="https://wa.me/' + esc(sp.wa) + '" target="_blank" rel="noopener">' + ic('chat', 18) + 'WhatsApp +' + esc(sp.wa) + '</a>' : '') +
          (sp.email ? '<a class="btn" style="overflow-wrap:anywhere;white-space:normal" href="mailto:' + esc(sp.email) + '">' + esc(sp.email) + '</a>' : '') + '</div>';
      }
    } else {
      sup = '<p>' + esc(CFG.about) + '</p><p style="margin-top:6px"><a class="lnk" style="overflow-wrap:anywhere" href="' + esc(CFG.link) + '" target="_blank" rel="noopener">' + esc(CFG.link) + '</a></p>';
    }
    return '<div class="card"><div style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><div class="av lgx" style="background:var(--brand);color:var(--brandink);font-size:24px">' + esc(APP.name.charAt(0).toUpperCase()) + '</div><div style="min-width:0"><h3 style="margin:0;font-size:19px">' + esc(APP.name) + '</h3><div class="mu sm">Version v' + APP.version + '</div></div></div>' + sup + '</div>' +
      (RS && RS.aboutCard ? RS.aboutCard() : '') +
      '<div class="card flat tests"><div class="hd" style="padding-bottom:14px"><div><h3 style="margin:0">System check</h3><div class="mu sm">Tests the calculations inside the app. Your data is not touched.</div></div><button class="btn pri sml" data-act="syscheck">' + ic('shield', 16) + 'Run System Check</button></div><div id="sysout"></div></div>' +
      '<div class="card"><h3>How your data is kept</h3><p class="mu">Your workspace syncs to the cloud. This device also keeps an offline copy (' + (Store.mode() === 'idb' ? 'IndexedDB' : Store.mode() === 'local' ? 'basic storage' : 'storage is blocked') + '). Your cloud copy is the main copy, so losing this device does not lose your data. Last backup file: ' + agoText(S().lastBackupAt) + '.</p></div>';
  }
};
ACT.syscheck = function () {
  var res = runSystemCheck(), h = '', pass = 0, i;
  for (i = 0; i < res.length; i++) {
    if (res[i].ok) pass++;
    h += '<div class="row"><div class="rm"><div class="rt" style="white-space:normal">' + esc(res[i].name) + '</div>' + (res[i].ok ? '' : '<div class="rs badc" style="white-space:normal">' + esc(res[i].det) + '</div>') + '</div>' + badge(res[i].ok ? 'ok' : 'bad', res[i].ok ? 'Pass' : 'Fail') + '</div>';
  }
  $('#sysout').innerHTML = '<div class="rows">' + h + '</div><p class="b ' + (pass === res.length ? 'okc' : 'badc') + '" style="padding:14px 16px" id="sysres">' + pass + ' of ' + res.length + ' checks passed' + (pass === res.length ? '. Everything is working correctly.' : '.') + '</p>';
};

/* ---------- install like an app ---------- */
function illo(k) {
  var s = '<svg class="illo" viewBox="0 0 132 88" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  if (k === 'android') s += '<rect x="44" y="4" width="44" height="80" rx="8"/><path d="M60 78h12"/><path class="a" stroke-width="3.4" d="M80 13h.01M80 19.500h.01M80 26h.01"/><rect class="af" x="50" y="34" width="32" height="13" rx="4"/><path d="M54 56h20M54 64h14"/>';
  else if (k === 'iphone') s += '<rect x="44" y="4" width="44" height="80" rx="11"/><path d="M60 10h12"/><path class="a" d="M66 52V32M59.500 38.500l6.500-6.500 6.500 6.500"/><path class="a" d="M57 46v15h18V46"/><path d="M54 73h24"/>';
  else if (k === 'pc') s += '<rect x="14" y="8" width="104" height="60" rx="6"/><path d="M14 24h104"/><rect x="22" y="13" width="66" height="6" rx="3"/><rect class="af" x="94" y="11" width="17" height="10" rx="3"/><path class="a" d="M102.500 13v5M100 16l2.500 2.500 2.500-2.500"/><path d="M50 81h32M66 68v13"/>';
  else s += '<path d="M38 6h34l18 18v58H38z"/><path d="M72 6v18h18"/><path class="a" d="M50 46h26M50 56h18"/><path class="af" d="M94 58l7 20 4-8 8-3z"/>';
  return s + '</svg>';
}
function instCard(k, title, steps, extra) {
  var h = '<div class="card inst"><div class="ib">' + illo(k) + '</div><div class="it"><h3>' + esc(title) + '</h3><ol class="steps">';
  for (var i = 0; i < steps.length; i++) h += '<li>' + steps[i] + '</li>';
  return h + '</ol>' + (extra || '') + '</div></div>';
}
ROUTES.install = {
  title: 'Install on Phone or PC', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  render: function () {
    var n = esc(APP.name), web = /^https?:$/.test(window.location.protocol), h = '';
    if (MANI.prompt) h += '<div class="card"><div class="hd" style="margin:0"><div><h3 style="margin:0">Ready to install</h3><div class="mu sm">This browser can install ' + n + ' right now.</div></div><button class="btn pri" data-act="pwa-install">' + ic('down', 18) + 'Install now</button></div></div>';
    if (!web) h += '<div class="ban info"><div class="gr">You opened ' + n + ' as a file. Installing on a phone needs the website link (https). On a PC, the file itself works: see the last card.</div></div>';
    h += '<p class="mu" style="margin:0 2px 14px">Installing puts ' + n + ' on your home screen or desktop. It opens in its own window and works without the internet.</p>';
    h += instCard('android', 'Android phone (Chrome)', ['Open ' + n + ' in <b>Chrome</b>.', 'Tap the <b>three dots</b> at the top right.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Tap <b>Install</b>. The icon appears on your home screen.']);
    h += instCard('iphone', 'iPhone or iPad (Safari)', ['Open ' + n + ' in <b>Safari</b>.', 'Tap the <b>Share</b> button (a square with an arrow).', 'Scroll down and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>.']);
    h += instCard('pc', 'PC or laptop (Chrome or Edge)', ['Open ' + n + ' in <b>Chrome</b> or <b>Edge</b>.', 'Click the <b>install icon</b> at the right end of the address bar.', 'If you do not see it, open the <b>menu</b> (three dots) and choose <b>Install</b>.', 'Click <b>Install</b>. It opens like a normal program.']);
    h += instCard('file', 'Use the downloaded file offline on a PC', ['Save the HTML file in a folder you will keep, for example <b>Documents</b>.', '<b>Double-click</b> the file. It opens in Chrome.', 'Always open the <b>same file from the same place</b>, so your data is found.'], RS && RS.installFile ? RS.installFile() : '');
    h += '<div class="ban"><div class="gr">Your data lives on each device separately. Installing on a second phone or PC starts empty. To move your data, tap Backup on the old device, then Restore on the new one.</div><a class="btn sml" href="#/settings">Backup</a></div>';
    return h;
  }
};
ACT['pwa-install'] = function () {
  var p = MANI.prompt;
  if (!p || !p.prompt) { toast('Use the browser menu to install. Follow the steps below.'); return; }
  try {
    p.prompt();
    if (p.userChoice && p.userChoice.then) p.userChoice.then(function () { MANI.prompt = null; if (CURR.name === 'install') refresh(); }, function () { });
  } catch (e) { toast('Use the browser menu to install. Follow the steps below.'); }
};
/* ---------- demo mode: every demo record is tagged demo:true ---------- */
var DEMO_ITEMS = {
  shop: [['Basmati Rice 5kg', 'Grocery', 1850, 1480, 'bag', 1], ['Cooking Oil 1L', 'Grocery', 580, 470, 'pcs', 1], ['Sugar 1kg', 'Grocery', 160, 132, 'kg', 1], ['Tea 475g', 'Grocery', 720, 580, 'pcs', 1], ['Milk Pack 1L', 'Dairy', 290, 245, 'pcs', 1], ['Eggs (dozen)', 'Dairy', 330, 270, 'dozen', 1], ['Bath Soap', 'Household', 120, 88, 'pcs', 1], ['Detergent 1kg', 'Household', 450, 350, 'pcs', 1], ['Biscuits Family Pack', 'Snacks', 140, 105, 'pcs', 1], ['Soft Drink 1.5L', 'Drinks', 220, 175, 'pcs', 1]],
  freelancer: [['Logo Design', 'Design', 15000, 0, 'job', 0], ['Website Design', 'Web', 60000, 8000, 'job', 0], ['SEO Monthly Plan', 'Marketing', 35000, 0, 'month', 0], ['Content Writing', 'Writing', 4000, 0, 'article', 0], ['Consulting', 'Consulting', 5000, 0, 'hour', 0], ['Social Media Management', 'Marketing', 25000, 0, 'month', 0]],
  restaurant: [['Chicken Biryani', 'Rice', 450, 250, 'plate', 0], ['Chicken Karahi (half)', 'Karahi', 1100, 640, 'dish', 0], ['Seekh Kabab (4 pcs)', 'BBQ', 600, 330, 'plate', 0], ['Chicken Tikka', 'BBQ', 420, 240, 'pcs', 0], ['Naan', 'Bread', 40, 16, 'pcs', 0], ['Raita', 'Sides', 80, 28, 'bowl', 0], ['Soft Drink', 'Drinks', 120, 78, 'pcs', 0], ['Mint Lemonade', 'Drinks', 200, 65, 'glass', 0], ['Kheer', 'Dessert', 180, 70, 'bowl', 0], ['Tea', 'Drinks', 80, 22, 'cup', 0]],
  clinic: [['Consultation', 'Visit', 1500, 0, 'visit', 0], ['Follow-up Visit', 'Visit', 800, 0, 'visit', 0], ['Blood Sugar Test', 'Lab', 400, 110, 'test', 0], ['Blood Pressure Check', 'Check', 200, 0, 'visit', 0], ['Dressing', 'Procedure', 600, 140, 'visit', 0], ['ECG', 'Lab', 1200, 280, 'test', 0]],
  tutor: [['Admission Fee', 'Fees', 3000, 0, '', 0], ['Test Series', 'Fees', 2000, 300, '', 0], ['Notes and Printing', 'Other', 500, 200, '', 0], ['Extra Class', 'Fees', 800, 0, 'class', 0]],
  home: [['Chocolate Cake 2 lb', 'Cakes', 2800, 1400, 'pcs', 0], ['Cupcakes (box of 6)', 'Cakes', 1200, 560, 'box', 0], ['Brownies (box of 6)', 'Bakes', 1400, 650, 'box', 0], ['Customized Cake 3 lb', 'Cakes', 5500, 2700, 'pcs', 0], ['Cookies Jar', 'Bakes', 900, 420, 'jar', 0], ['Gift Basket', 'Gifts', 3500, 2100, 'pcs', 0]],
  services: [['PVC Pipe 1 inch (10 ft)', 'Materials', 950, 720, 'pcs', 1], ['Copper Wire 3/29 (coil)', 'Materials', 9500, 8200, 'coil', 1], ['Mixer Tap', 'Materials', 3200, 2500, 'pcs', 1], ['Switch Board 6-gang', 'Materials', 850, 620, 'pcs', 1], ['AC Gas Refill', 'Services', 4500, 2200, 'job', 0], ['AC General Service', 'Services', 2500, 0, 'job', 0], ['Water Tank Cleaning', 'Services', 3000, 400, 'job', 0], ['Visit Charges', 'Services', 500, 0, 'visit', 0]],
  ecom: [['Cotton T-Shirt', 'Clothing', 1499, 780, 'pcs', 1], ['Hoodie', 'Clothing', 3299, 1900, 'pcs', 1], ['Phone Case', 'Accessories', 799, 260, 'pcs', 1], ['Wireless Earbuds', 'Electronics', 4499, 2900, 'pcs', 1], ['Smart Watch', 'Electronics', 6999, 4700, 'pcs', 1], ['Ladies Handbag', 'Bags', 3899, 2300, 'pcs', 1], ['Perfume 50ml', 'Beauty', 2499, 1300, 'pcs', 1], ['Sunglasses', 'Accessories', 1299, 520, 'pcs', 1]],
  wholesale: [['Surgical Gloves (box of 100)', 'Surgical', 1450, 1100, 'box', 1, 1250, 10], ['Face Masks (box of 50)', 'Surgical', 420, 300, 'box', 1, 350, 20], ['Dental Composite Kit', 'Dental', 8500, 6500, 'kit', 1, 7400, 6], ['Disposable Syringes 5ml (box)', 'Surgical', 1150, 860, 'box', 1, 980, 12], ['Dental Burs (pack of 10)', 'Dental', 1800, 1300, 'pack', 1, 1520, 10], ['Cotton Rolls (bag)', 'Dental', 380, 260, 'bag', 1, 310, 24], ['Sterilization Pouches (box)', 'Surgical', 2200, 1650, 'box', 1, 1900, 8], ['Impression Material', 'Dental', 3600, 2700, 'pcs', 1, 3100, 6]],
  agency: [['SEO Monthly Retainer', 'Retainers', 60000, 0, 'month', 0], ['Social Media Management', 'Retainers', 35000, 0, 'month', 0], ['Website Development', 'Projects', 150000, 20000, 'project', 0], ['Logo and Brand Kit', 'Design', 40000, 0, 'project', 0], ['Ad Campaign Setup', 'Marketing', 25000, 0, 'job', 0], ['Content Writing', 'Content', 5000, 0, 'article', 0]],
  salon: [['Haircut and Styling', 'Hair', 1500, 0, '', 0], ['Hair Colour', 'Hair', 6500, 1800, '', 0], ['Facial', 'Skin', 3500, 700, '', 0], ['Manicure and Pedicure', 'Nails', 2800, 400, '', 0], ['Party Makeup', 'Makeup', 8000, 1500, '', 0], ['Threading', 'Skin', 300, 0, '', 0], ['Bridal Package', 'Packages', 85000, 15000, 'package', 0], ['Mehndi Package', 'Packages', 25000, 3000, 'package', 0]]
};
DEMO_ITEMS.lab = [['Zirconia Crown', 'Crown and Bridge', 8000, 2600, 'unit', 0], ['PFM Crown', 'Crown and Bridge', 3500, 1200, 'unit', 0], ['E-max Crown', 'Crown and Bridge', 12000, 4200, 'unit', 0], ['Complete Denture', 'Dentures', 18000, 6500, 'set', 0], ['Acrylic Partial Denture', 'Dentures', 6000, 2000, 'unit', 0], ['Flexible Partial Denture', 'Dentures', 12000, 4500, 'unit', 0], ['Implant Crown', 'Implants', 15000, 5500, 'unit', 0], ['Clear Aligner Set', 'Aligners', 4500, 1500, 'set', 0], ['Night Guard', 'Other', 3500, 1000, 'unit', 0], ['Temporary Crown', 'Crown and Bridge', 800, 250, 'unit', 0]];
DEMO_ITEMS.law = [['Legal Consultation', 'Consultation', 5000, 0, 'session', 0], ['Legal Notice', 'Drafting', 15000, 0, '', 0], ['Agreement Drafting', 'Drafting', 25000, 0, '', 0], ['Court Appearance', 'Court', 10000, 0, 'hearing', 0], ['Power of Attorney', 'Drafting', 8000, 0, '', 0], ['Filing and Court Fee', 'Expenses', 3000, 2500, '', 0], ['Stamp Paper and Attestation', 'Expenses', 1500, 1200, '', 0]];
var DEMO_DOCTORS = ['Dr. Ahmed Khan', 'City Dental Clinic', 'Dr. Sara Malik', 'Smile Care Dental', 'Dr. Bilal Hussain', 'Pearl Dental Studio', 'Dr. Ayesha Siddiqui', 'Family Dental Centre', 'Dr. Usman Tariq', 'Bright Smile Clinic', 'Dr. Fatima Noor', 'Dr. Hamza Sheikh'];
var DEMO_LAB = [[0, 'Crown', 'Zirconia', '11', 1], [1, 'Crown', 'PFM', '36', 1], [2, 'Crown', 'E-max', '21, 22', 2], [0, 'Bridge', 'Zirconia', '14, 15, 16', 3], [1, 'Bridge', 'PFM', '45, 46, 47', 3], [3, 'Denture', 'Acrylic', 'Upper and lower', 1], [4, 'Denture', 'Acrylic', '24, 25', 1], [5, 'Denture', 'Flexible', '34, 35, 36', 1], [6, 'Implant', 'Zirconia', '46', 1], [7, 'Aligner', 'Clear', 'Upper', 2], [8, 'Other', 'Acrylic', 'Upper', 1]];
var DEMO_LAB_OPEN = [[7, -3, 'In Progress'], [8, -2, 'Trial'], [6, -1, 'Remake'], [5, 0, 'In Progress'], [5, 0, 'Completed'], [4, 0, 'Trial'], [4, 1, 'Completed'], [3, 1, 'In Progress'], [3, 2, 'In Progress'], [2, 3, 'Received'], [2, 3, 'Trial'], [1, 4, 'Received'], [1, 5, 'Received'], [0, 5, 'Received']];
var DEMO_PATIENTS = ['Ali Raza', 'Hina Aslam', 'Kamran Yousaf', 'Sadia Parveen', 'Tariq Mehmood', 'Nimra Shah', 'Waqas Butt', 'Rabia Anwar', 'Faisal Iqbal', 'Mehwish Khalid', 'Junaid Akhtar', 'Saima Riaz', 'Adnan Latif', 'Kiran Zafar'];
/* client index, title, case number, court, opposing party, type, status, fee, filed days ago, next hearing in days (null = none), purpose, part paid, full fee invoiced */
var DEMO_LAW = [
  [0, 'Ahmed Khan vs Bilal Traders', 'Civil Suit 412/2026', 'Civil Court, Lahore', 'Bilal Traders', 'Civil', 'Active', 150000, 120, 0, 'Evidence of the plaintiff', 0.5, 1],
  [4, 'State vs Usman Tariq', 'Criminal Case 88/2026', 'Sessions Court, Lahore', 'The State', 'Criminal', 'Active', 250000, 90, 0, 'Bail arguments', 0.4, 0],
  [1, 'Sara Malik vs Imran Malik', 'Family Suit 57/2026', 'Family Court, Lahore', 'Imran Malik', 'Family', 'Adjourned', 80000, 150, 1, 'Reconciliation', 1, 1],
  [5, 'Fatima Noor property transfer', 'Civil Suit 219/2025', 'Civil Court, Faisalabad', 'Rashid Mehmood', 'Property', 'Active', 200000, 300, 1, 'Final arguments', 0.25, 1],
  [6, 'Hamza Sheikh vs City Developers', 'Consumer Case 31/2026', 'Consumer Court, Lahore', 'City Developers', 'Civil', 'Active', 60000, 60, 2, 'Reply of the defendant', 0, 0],
  [7, 'Zainab Ali rent dispute', 'Rent Case 144/2026', 'Rent Tribunal, Lahore', 'Nadeem Akram (tenant)', 'Property', 'Adjourned', 45000, 75, 3, 'Evidence', 1, 0],
  [8, 'Imran Qureshi vs Unity Bank', 'Banking Suit 12/2026', 'Banking Court, Lahore', 'Unity Bank', 'Corporate', 'Active', 300000, 200, -2, 'Framing of issues', 0.33, 1],
  [9, 'Maria Joseph labour claim', 'Labour Case 77/2026', 'Labour Court, Lahore', 'Star Garments', 'Labour', 'Active', 50000, 45, -5, 'Evidence of the claimant', 0.5, 0],
  [10, 'Rahul Verma tax appeal', 'Tax Appeal 305/2026', 'Appellate Tribunal', 'Tax Department', 'Tax', 'Active', 120000, 100, 9, 'Hearing of the appeal', 0.5, 1],
  [11, 'Nadia Rahman vs Kashif Rahman', 'Guardian Case 23/2026', 'Guardian Court, Lahore', 'Kashif Rahman', 'Family', 'Active', 70000, 30, 14, 'Written statement', 0, 0],
  [3, 'Ayesha Siddiqui succession certificate', 'Succession 61/2025', 'Civil Court, Lahore', '', 'Civil', 'Decided', 40000, 260, null, '', 1, 1],
  [2, 'Bilal Hussain cheque case', 'Complaint 190/2025', 'Magistrate Court, Lahore', 'Asif Nawaz', 'Criminal', 'Closed', 90000, 330, null, '', 1, 0]
];
var DEMO_HEAR = [['First appearance', 'Notice issued to the other side.'], ['Written statement', 'Written statement filed. Issues to be framed.'], ['Evidence', 'Adjourned. The witness was not present.']];
var DEMO_NAMES = ['Ahmed Khan', 'Sara Malik', 'Bilal Hussain', 'Ayesha Siddiqui', 'Usman Tariq', 'Fatima Noor', 'Hamza Sheikh', 'Zainab Ali', 'Imran Qureshi', 'Maria Joseph', 'Rahul Verma', 'Nadia Rahman'];
var DEMO_PARTIES = ['City Dental Clinic', 'Al-Shifa Medical Store', 'Smile Care Dental', 'Noor Surgical Centre', 'Family Health Clinic', 'Rehman Pharmacy', 'Sunrise Hospital', 'Pearl Dental Studio', 'Care Plus Clinic', 'Madina Medicos', 'Green Valley Hospital', 'Bright Smile Dental'];
var DEMO_CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Faisalabad', 'Multan', 'Peshawar'];
var DEMO_EXP = [[28, 'Rent', 45000, 'Monthly rent'], [27, 'Salary', 60000, 'Staff salary'], [20, 'Utilities', 8500, 'Electricity bill'], [12, 'Utilities', 3200, 'Internet and phone'], [25, 'Transport', 1500, 'Delivery'], [18, 'Transport', 1200, 'Fuel'], [9, 'Transport', 1800, 'Fuel'], [3, 'Transport', 900, 'Delivery'], [15, 'Marketing', 5000, 'Social media ads'], [6, 'Purchase', 12000, 'Packing material'], [1, 'Other', 700, 'Tea and snacks']];
var DEMO_FX = { PKR: 1, INR: 0.3, BDT: 0.4, AED: 0.013, SAR: 0.0135, QAR: 0.013, KWD: 0.0011, OMR: 0.0014, BHD: 0.00135, USD: 0.0036, GBP: 0.0028, EUR: 0.0033 };
var DEMO_VOL = { lab: [0, 0, 0, 0.5], law: [0, 0, 0, 0.35], shop: [4, 4, 0.5, 0.3], freelancer: [0, 2, 0, 1], restaurant: [3, 4, 0.7, 0.35], clinic: [2, 3, 0, 0.5], tutor: [0, 2, 0, 0.25], home: [0, 3, 0.1, 0.3], other: [3, 4, 0.4, 0.2], services: [1, 2, 0.1, 0.4], ecom: [3, 3, 0, 0.5], wholesale: [1, 3, 0, 0.6], agency: [0, 2, 0, 1], salon: [3, 3, 0.4, 0.5], custom: [3, 4, 0.4, 0.2] };
function demoAmt(pkr) {
  var cu = curInfo(), f = DEMO_FX[S().currency] || 1, unit = Math.pow(10, cu.dec);
  if (f === 1) return pkr * unit;
  var major = pkr * f, step = major >= 100 ? unit * 5 : major >= 10 ? unit / 2 : unit / 20;
  return Math.max(step, Math.round(major * unit / step) * step);
}
function loadDemo() {
  if (hasDemo()) return false;
  var seed = 20261206, t = today(), ty = T(), bt = S().bizType, base = Date.now() - 500000, seq = 0, i, j;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function addr() { return 'House ' + (1 + Math.floor(rnd() * 180)) + ', Street ' + (1 + Math.floor(rnd() * 24)); }
  var defs = DEMO_ITEMS[bt] || DEMO_ITEMS.shop, items = [], custs = [], sold = {}, vol = DEMO_VOL[bt] || DEMO_VOL.other, names = bt === 'lab' ? DEMO_DOCTORS : ty.f.limit ? DEMO_PARTIES : DEMO_NAMES;
  for (i = 0; i < defs.length; i++) {
    var rec = { id: uid(), name: defs[i][0], category: defs[i][1], price: demoAmt(defs[i][2]), cost: defs[i][3] ? demoAmt(defs[i][3]) : 0, unit: defs[i][4], track: !!defs[i][5], lowLevel: defs[i][5] ? 10000 : 0, createdAt: base + i, demo: true };
    if (defs[i][6]) { rec.wprice = demoAmt(defs[i][6]); rec.pack = defs[i][7] * 1000; }
    items.push(saveRec('items', rec));
  }
  for (i = 0; i < names.length; i++) {
    var fee = 0;
    if (ty.f.fees) fee = ty.f.projects ? (i % 3 === 0 ? demoAmt(60000) : i % 3 === 1 ? demoAmt(35000) : 0) : demoAmt(i % 2 ? 5000 : 4500);
    var cr = { id: uid(), name: names[i], phone: '0300 55501' + pad(i + 10, 2), email: '', address: (ty.f.ship || ty.f.jobs) ? addr() : '', note: '', active: i !== 11, monthlyFee: fee, createdAt: base + i, demo: true };
    if (ty.f.limit) cr.creditLimit = demoAmt(i < 2 ? 12000 : [80000, 150000, 50000][i % 3]);
    custs.push(saveRec('customers', cr));
  }
  var notes = ['Fever and cough. Rest for 3 days.', 'Routine check. All normal.', 'Follow-up after 1 week.', 'Blood pressure a little high. Reduce salt.'];
  var projects = ['Website redesign', 'Brand identity', 'Monthly retainer', 'Product launch'], couriers = ['Fast Express', 'City Courier', 'Swift Logistics'], times = ['09:00', '11:30', '14:00', '16:30'];
  function makeInv(date, cu, lines, extra) {
    seq++;
    var inv = { id: uid(), number: 'DEMO-' + pad(seq, 4), date: date, dueDate: '', customerId: cu ? cu.id : '', customerName: cu ? cu.name : 'Walk-in customer', lines: lines, discType: 'amt', discVal: 0, taxBp: 0, notes: '', createdAt: base + 1000 + seq, demo: true };
    return extend(inv, extra);
  }
  for (var dd = 29; dd >= 0; dd--) {
    var date = addDays(t, -dd), n = vol[0] + Math.floor(rnd() * vol[1]);
    if (vol[0] === 0) n = rnd() < 0.62 ? 1 : (rnd() < 0.25 ? 2 : 0);
    if (ty.f.cases) n = bt === 'law' && dd % 6 === 2 ? 1 : 0;
    for (var k = 0; k < n; k++) {
      var cnt = 1 + Math.floor(rnd() * (vol[0] ? 3 : 2)), used = {}, lines = [];
      for (j = 0; j < cnt; j++) {
        var it = pick(items);
        if (used[it.id] || (bt === 'salon' && it.category === 'Packages')) continue;
        used[it.id] = 1;
        var q = ty.f.wprice ? 4 + Math.floor(rnd() * 16) : (it.track || bt === 'restaurant' || bt === 'home') ? 1 + Math.floor(rnd() * 3) : 1;
        lines.push({ itemId: it.id, name: it.name, unit: it.unit, qty: q * 1000, price: priceFor(it, ty.f.wprice ? 'w' : ''), disc: 0, cost: it.cost });
        if (it.track) sold[it.id] = (sold[it.id] || 0) + q * 1000;
      }
      if (!lines.length) continue;
      if (ty.f.jobs && rnd() < 0.85) lines.push({ itemId: '', name: 'Labour charges', unit: '', qty: 1000, price: demoAmt(pick([800, 1500, 2500, 4000])), disc: 0, cost: 0, labour: true });
      var cu = rnd() < vol[2] ? null : pick(custs), inv = makeInv(date, cu, lines, null);
      var tot = calcTotals(inv).total, r = rnd(), pay = tot, end = '';
      if (cu) { if (r > 0.8) pay = 0; else if (r > 0.66) pay = Math.round(tot * (0.3 + rnd() * 0.4) / 100) * 100; }
      if (pay > tot || pay < 0) pay = tot;
      if (ty.f.due) inv.dueDate = addDays(date, 14); else if (cu && pay < tot && rnd() < 0.6) inv.dueDate = addDays(date, 7);
      if (ty.f.order) { inv.orderType = pick(ORDER_TYPES); inv.tableNo = inv.orderType === 'Dine-in' ? String(1 + Math.floor(rnd() * 12)) : ''; }
      if (ty.f.delivery) { inv.deliveryDate = addDays(date, 2); inv.orderStatus = inv.deliveryDate < t ? 'Delivered' : (rnd() < 0.5 ? 'Ready' : 'Pending'); }
      if (ty.f.visit) inv.visitNotes = pick(notes);
      if (ty.f.project && bt === 'freelancer') inv.project = pick(projects);
      if (ty.f.wprice) inv.priceList = 'w';
      if (ty.f.jobs) { inv.deliveryDate = date; inv.jobTime = pick(times); inv.orderStatus = dd > 0 ? 'Completed' : pick(['Scheduled', 'In progress']); inv.shipAddress = cu && cu.address ? cu.address : addr(); if (dd === 0) pay = 0; if (!cu && pay < tot) pay = tot; }
      if (ty.f.ship) {
        var r2 = rnd(), stg = dd > 6 ? (r2 < 0.8 ? 'Delivered' : r2 < 0.93 ? 'Returned' : 'Cancelled') : dd > 2 ? 'Shipped' : pick(['New', 'Confirmed', 'Packed']);
        inv.payType = rnd() < 0.75 ? 'cod' : 'prepaid'; inv.shipAddress = cu.address || addr(); inv.city = pick(DEMO_CITIES); inv.dueDate = '';
        if (stg !== 'New' && stg !== 'Confirmed' && stg !== 'Packed') { inv.courier = pick(couriers); inv.tracking = 'TRK' + (100000 + seq * 37); }
        inv.orderStatus = (stg === 'Returned' || stg === 'Cancelled') ? 'Shipped' : stg;
        end = (stg === 'Returned' || stg === 'Cancelled') ? stg : '';
        pay = inv.payType === 'prepaid' ? tot : (stg === 'Delivered' && dd > 9 && rnd() < 0.85 ? tot : 0);
      }
      saveInvoice(inv, pay > 0 ? { amount: pay, method: pick(['cash', 'cash', 'cash', 'bank', 'wallet', 'card']), date: date } : null);
      if (end === 'Returned') returnOrder(inv.id); else if (end === 'Cancelled') cancelInvoice(inv.id, 'Customer cancelled the order', 'Cancelled');
    }
  }
  if (ty.f.cases === 'lab') {
    var per = {}, nOld = 16, total = nOld + DEMO_LAB_OPEN.length;
    for (i = 0; i < total; i++) {
      var w = DEMO_LAB[(i * 3 + 1) % DEMO_LAB.length], old = i < nOld, plan = old ? null : DEMO_LAB_OPEN[i - nOld];
      var rcv = addDays(t, old ? -(34 - Math.floor(i * 1.6)) : -plan[0]), due = old ? addDays(rcv, 5) : addDays(t, plan[1]), dr = custs[(i * 5 + 3) % 8];
      var lcase = { id: uid(), number: 'DEMO-C' + pad(i + 1, 3), mode: 'lab', customerId: dr.id, customerName: dr.name, patient: DEMO_PATIENTS[(i * 3) % DEMO_PATIENTS.length], kind: w[1], material: w[2], teeth: w[3], shade: w[1] === 'Aligner' ? '' : pick(['A1', 'A2', 'A3', 'B1', 'B2']), units: w[4] * 1000, rate: items[w[0]].price, itemId: items[w[0]].id, openDate: rcv, dueDate: due, status: old ? 'Delivered' : plan[2], notes: i % 7 === 3 ? 'Doctor asked for a natural look. Check the bite.' : '', createdAt: base + 2000 + i, demo: true,
        history: [{ d: rcv, t: base + i, text: 'Case opened (Received)' }] };
      if (old) { lcase.deliveredOn = due; lcase.history.push({ d: addDays(rcv, 1), t: base + i, text: 'Status changed from Received to In Progress' }, { d: due, t: base + i, text: 'Status changed from In Progress to Delivered' }); }
      else if (plan[2] !== 'Received') lcase.history.push({ d: addDays(rcv, 1), t: base + i, text: 'Status changed from Received to ' + plan[2] });
      saveCase(lcase);
      if (old && i < 12) { if (!per[dr.id]) per[dr.id] = []; per[dr.id].push(lcase.id); }
      if (!old && plan[2] === 'Completed' && plan[1] === 0) per.today = [lcase.id];
    }
    var gn = 0;
    for (var did in per) {
      if (!per.hasOwnProperty(did)) continue;
      seq++;
      var ldate = did === 'today' ? t : addDays(t, -(3 + (gn++ * 3) % 13));
      var linv = invoiceCases(per[did], ldate, { demo: true, number: 'DEMO-' + pad(seq, 4), createdAt: base + 1000 + seq, taxBp: 0 }), lr = rnd(), ltot = linv ? calcTotals(linv).total : 0, lpay = lr < 0.45 ? ltot : Math.round(ltot * 0.5 / 100) * 100;
      if (linv && did !== 'today' && lr < 0.75 && lpay > 0) addPayment(linv.customerId, lpay, pick(['cash', 'bank']), addDays(ldate, 2) > t ? t : addDays(ldate, 2), '', [{ invoiceId: linv.id, amount: lpay }], true);
    }
  }
  if (ty.f.cases === 'law') {
    for (i = 0; i < DEMO_LAW.length; i++) {
      var L = DEMO_LAW[i], cl = custs[L[0]], filed = addDays(t, -L[8]), hs = [], hh = [{ d: filed, t: base + i, text: 'Case opened (Active)' }], nh = 1 + (i % 3), fee = demoAmt(L[7]);
      for (j = 0; j < nh; j++) { var hd = addDays(t, -(20 + 25 * (nh - 1 - j))); if (hd <= filed) continue; hs.push({ id: uid(), date: hd, purpose: DEMO_HEAR[j][0], outcome: DEMO_HEAR[j][1] }); hh.push({ d: hd, t: base + i, text: 'Hearing on ' + fdate(hd) + ' (' + DEMO_HEAR[j][0] + '): ' + DEMO_HEAR[j][1] }); }
      if (L[6] === 'Decided' || L[6] === 'Closed') hh.push({ d: addDays(t, -12), t: base + i, text: 'Status changed from Active to ' + L[6] });
      var wcase = saveCase({ id: uid(), number: 'DEMO-C' + pad(i + 1, 3), mode: 'law', customerId: cl.id, customerName: cl.name, title: L[1], caseNo: L[2], court: L[3], opposing: L[4], kind: L[5], status: L[6], fee: fee, openDate: filed, hearings: hs, nextDate: L[9] === null ? '' : addDays(t, L[9]), nextPurpose: L[9] === null ? '' : L[10], notes: i === 0 ? 'Client will bring the original agreement on the next date.' : '', createdAt: base + 2000 + i, demo: true, history: hh });
      if (L[12]) { seq++; feeInvoice(wcase.id, fee, filed, '', { demo: true, number: 'DEMO-' + pad(seq, 4), createdAt: base + 1000 + seq, taxBp: 0 }); }
      if (L[11] > 0) receiveCaseFee(wcase.id, Math.round(fee * L[11] / 100) * 100, i % 2 ? 'bank' : 'cash', addDays(t, -Math.min(L[8], 2 + i * 2)), L[11] < 1 ? 'Part payment' : '', true);
    }
  }
  if (ty.f.jobs) {
    for (i = 0; i < 3; i++) saveInvoice(makeInv(t, custs[i], [{ itemId: items[4 + i].id, name: items[4 + i].name, unit: items[4 + i].unit, qty: 1000, price: items[4 + i].price, disc: 0, cost: items[4 + i].cost }], { deliveryDate: addDays(t, i + 1), jobTime: times[i], orderStatus: 'Scheduled', shipAddress: custs[i].address || addr() }), null);
  }
  if (ty.f.event) {
    var pk = [];
    for (i = 0; i < items.length; i++) { if (items[i].category === 'Packages') pk.push(items[i]); }
    for (i = 0; i < pk.length; i++) saveInvoice(makeInv(addDays(t, -3 - i), custs[3 + i * 2], [{ itemId: pk[i].id, name: pk[i].name, unit: pk[i].unit, qty: 1000, price: pk[i].price, disc: 0, cost: pk[i].cost }], { deliveryDate: addDays(t, 12 + i * 9), notes: 'Advance received. Balance due on the event day.' }), { amount: Math.round(pk[i].price * (0.3 + i * 0.1) / 100) * 100, method: 'cash', date: addDays(t, -3 - i) });
  }
  if (ty.f.appts) {
    var staff = ['Sana', 'Hina', 'Iqra'], slots = ['10:00', '11:00', '12:30', '14:00', '15:30', '17:00'], svc = [];
    for (i = 0; i < items.length; i++) { if (items[i].category !== 'Packages') svc.push(items[i].name); }
    for (i = 0; i < 9; i++) {
      var c2 = custs[(i * 5 + 2) % custs.length], day = i < 6 ? t : addDays(t, 1);
      saveRec('appointments', { id: uid(), date: day, time: slots[i % 6], customerId: c2.id, customerName: c2.name, phone: c2.phone, service: svc[i % svc.length], staff: staff[i % 3], status: i < 2 ? 'Done' : 'Booked', note: '', invoiceId: '', createdAt: base + i, demo: true });
    }
  }
  if (ty.f.projects) {
    var pj = [['Website redesign', 0, 'Active', 12], ['SEO campaign', 1, 'Active', 30], ['Brand identity', 2, 'Active', -3], ['Social media launch', 3, 'Planned', 20], ['Landing pages', 4, 'On hold', 0], ['Logo refresh', 5, 'Completed', -15]];
    for (i = 0; i < pj.length; i++) saveRec('projects', { id: uid(), name: pj[i][0], customerId: custs[pj[i][1]].id, status: pj[i][2], deadline: pj[i][3] ? addDays(t, pj[i][3]) : '', note: '', createdAt: base + i, demo: true });
  }
  if (ty.f.fees) {
    var ym = t.substr(0, 7), label = feeWords().word + ' - ' + MONTHS_L[+ym.split('-')[1] - 1] + ' ' + ym.split('-')[0];
    for (i = 0; i < custs.length; i++) {
      if (custs[i].active === false || !(custs[i].monthlyFee > 0)) continue;
      saveInvoice(makeInv(monthStart(t), custs[i], [{ itemId: '', name: label, unit: '', qty: 1000, price: custs[i].monthlyFee, disc: 0, cost: 0 }], { feeMonth: ym }), rnd() < 0.55 ? { amount: custs[i].monthlyFee, method: 'cash', date: monthStart(t) } : null);
    }
  }
  for (i = 0; i < items.length; i++) {
    if (!items[i].track) continue;
    var open = (sold[items[i].id] || 0) + (i < 2 ? (4 + i * 3) * 1000 : (40 + Math.floor(rnd() * 60)) * 1000);
    addMove(items[i].id, 'in', open, items[i].cost, addDays(t, -30), 'Opening stock', true);
  }
  for (i = 0; i < DEMO_EXP.length; i++) {
    var e = DEMO_EXP[i];
    saveRec('expenses', { id: uid(), date: addDays(t, -e[0]), amount: demoAmt(Math.max(100, Math.round(e[2] * vol[3] / 100) * 100)), category: e[1], note: e[3], createdAt: base + i, demo: true });
  }
  saveRec('quotations', { id: uid(), number: 'DEMO-Q' + pad(1, 3), date: addDays(t, -2), validUntil: addDays(t, 13), customerId: custs[0].id, customerName: custs[0].name, lines: [{ itemId: items[0].id, name: items[0].name, unit: items[0].unit, qty: 2000, price: items[0].price, disc: 0, cost: items[0].cost }], discType: 'pct', discVal: 500, taxBp: 0, notes: 'Prices are valid for 15 days.', status: 'sent', createdAt: base, demo: true });
  return true;
}
/* Removes ONLY demo records. A demo record that your own data depends on is kept and becomes yours. */
function clearDemo() {
  var keepInv = {}, keepCust = {}, keepItem = {}, i, j, removed = 0;
  for (i = 0; i < DB.payments.length; i++) {
    var p = DB.payments[i];
    if (p.demo) continue;
    if (p.customerId) keepCust[p.customerId] = 1;
    for (j = 0; j < p.allocs.length; j++) keepInv[p.allocs[j].invoiceId] = 1;
  }
  function scanDoc(d) { if (d.customerId) keepCust[d.customerId] = 1; for (var x = 0; x < d.lines.length; x++) { if (d.lines[x].itemId) keepItem[d.lines[x].itemId] = 1; } }
  for (i = 0; i < DB.invoices.length; i++) { var inv = DB.invoices[i]; if (!inv.demo || keepInv[inv.id]) { keepInv[inv.id] = 1; scanDoc(inv); } }
  for (i = 0; i < DB.quotations.length; i++) { if (!DB.quotations[i].demo) scanDoc(DB.quotations[i]); }
  for (i = 0; i < DB.stockMoves.length; i++) { if (!DB.stockMoves[i].demo) keepItem[DB.stockMoves[i].itemId] = 1; }
  for (i = 0; i < DB.appointments.length; i++) { if (!DB.appointments[i].demo && DB.appointments[i].customerId) keepCust[DB.appointments[i].customerId] = 1; }
  for (i = 0; i < DB.projects.length; i++) { if (!DB.projects[i].demo && DB.projects[i].customerId) keepCust[DB.projects[i].customerId] = 1; }
  for (i = 0; i < DB.cases.length; i++) { var kc = DB.cases[i]; if (kc.demo) continue; if (kc.customerId) keepCust[kc.customerId] = 1; if (kc.invoiceId) keepInv[kc.invoiceId] = 1; }
  function sweep(coll, keepFn) {
    var arr = DB[coll].slice();
    for (var x = 0; x < arr.length; x++) {
      var r = arr[x];
      if (!r.demo) continue;
      if (keepFn && keepFn(r)) { delete r.demo; saveRec(coll, r); }
      else { delRec(coll, r.id); removed++; }
    }
  }
  sweep('payments', function (r) { for (var x = 0; x < r.allocs.length; x++) { if (keepInv[r.allocs[x].invoiceId]) return true; } return false; });
  sweep('invoices', function (r) { return !!keepInv[r.id]; });
  sweep('quotations', null);
  sweep('stockMoves', function (r) { return !!keepItem[r.itemId]; });
  sweep('items', function (r) { return !!keepItem[r.id]; });
  sweep('appointments', null);
  sweep('projects', null);
  sweep('cases', null);
  sweep('customers', function (r) { return !!keepCust[r.id]; });
  sweep('expenses', null);
  return removed;
}
ACT['demo-load'] = function () {
  if (hasDemo()) { toast('Demo data is already loaded.'); return; }
  loadDemo();
  toast('Demo data loaded. Look around!');
  if (CURR.name === 'home') refresh(); else go('#/home');
};
ACT['demo-clear'] = function () {
  confirmDlg({ title: 'Clear demo data?', msg: 'Only the demo records are removed. Everything you added yourself stays.', ok: 'Clear Demo Data' }, function () {
    var n = clearDemo();
    toast(n + ' demo records removed. Your own data is safe.');
    refresh();
  });
};

/* ---------- built-in system check (runs in a separate empty copy, never on real data) ---------- */
function runSystemCheck() {
  var savedDB = DB, savedP = PERSIST, out = [];
  function eq(a, b, label) { if (a !== b) throw new Error(label + ': expected ' + b + ', got ' + a); }
  function mkInv(custId, lines, extra) { return extend({ date: today(), dueDate: '', customerId: custId || '', customerName: custId ? 'Test' : 'Walk-in customer', lines: lines, discType: 'amt', discVal: 0, taxBp: 0, notes: '' }, extra); }
  function ln(price, qty, disc, itemId, cost) { return { itemId: itemId || '', name: 'Line', unit: '', qty: qty, price: price, disc: disc || 0, cost: cost || 0 }; }
  function cust() { return saveRec('customers', { id: uid(), name: 'Test', phone: '', active: true, monthlyFee: 0 }); }
  function test(name, fn) {
    var ok = false, det = '';
    try { DB = newDB(); DB.settings = baseSettings(); DB.settings.setupDone = true; fn(); ok = true; }
    catch (e) { det = String((e && e.message) || e); }
    out.push({ name: name, ok: ok, det: det });
  }
  PERSIST = false;
  try {
    test('Money rounding (no errors like 0.1 + 0.2)', function () {
      eq(parseDec('0.1', 2) + parseDec('0.2', 2), 30, '0.1 + 0.2');
      eq(fmtScaled(30, 2, {}), '0.30', 'format 0.30');
      eq(parseDec('99.999', 2), 10000, 'round 99.999');
      eq(parseDec('1,234.5', 2), 123450, 'parse 1,234.5');
      eq(isNaN(parseDec('-5', 2)), true, 'negative rejected');
      eq(isNaN(parseDec('abc', 2)), true, 'text rejected');
      eq(mulDiv(999, 333, 1000), 333, 'mulDiv round');
      eq(mulDiv(1005, 500, 1000), 503, 'half rounds up');
      eq(money(123456789), 'Rs 1,234,567.89', 'money format');
      eq(money(150000), 'Rs 1,500', 'whole amount');
      eq(money(9999), 'Rs 99.99', 'no 99.99999');
      DB.settings.numFmt = 'sa';
      eq(money(1234567800), 'Rs 1,23,45,678', 'South Asian format');
      DB.settings.currency = 'KWD'; DB.settings.numFmt = 'intl';
      eq(money(1500), 'KWD 1.500', '3-decimal currency');
      DB.settings.currency = 'USD';
      eq(money(250050), '$2,500.50', 'USD format');
    });
    test('Invoice totals with discounts and tax', function () {
      var t = calcTotals({ lines: [ln(10000, 3000, 1000), ln(4999, 2000, 0)], discType: 'pct', discVal: 1000, taxBp: 1700 });
      eq(t.subtotal, 38998, 'subtotal'); eq(t.discount, 3900, 'discount 10%'); eq(t.taxable, 35098, 'taxable'); eq(t.tax, 5967, 'tax 17%'); eq(t.total, 41065, 'total');
      var t2 = calcTotals({ lines: [ln(2550, 1500, 0)], discType: 'amt', discVal: 825, taxBp: 0 });
      eq(t2.subtotal, 3825, '1.5 x 25.50'); eq(t2.total, 3000, 'amount discount');
      eq(calcTotals({ lines: [ln(1000, 1000, 5000)], discType: 'amt', discVal: 0 }).total, 0, 'discount never below zero');
    });
    test('Partial payments', function () {
      var c = cust(), inv = saveInvoice(mkInv(c.id, [ln(100000, 1000)]), { amount: 40000, method: 'cash' });
      eq(invState(inv), 'partial', 'state after part payment'); eq(invBalance(inv), 60000, 'balance');
      recordInvoicePayment(inv.id, 60000, 'bank', today(), '');
      eq(invState(inv), 'paid', 'state after full payment'); eq(invBalance(inv), 0, 'balance zero');
      eq(recordInvoicePayment(inv.id, 500, 'cash', today(), ''), null, 'overpayment refused');
    });
    test('Customer balance is calculated from invoices and payments', function () {
      var c = cust();
      var a = saveInvoice(mkInv(c.id, [ln(100000, 1000)], { date: addDays(today(), -2) }), null);
      var b = saveInvoice(mkInv(c.id, [ln(50000, 1000)], { date: addDays(today(), -1) }), null);
      eq(custBalance(c.id), 150000, 'balance before payment');
      recordCustomerPayment(c.id, 120000, 'cash', today(), '', false);
      eq(invState(a), 'paid', 'oldest invoice paid first'); eq(invBalance(b), 30000, 'second invoice balance'); eq(custBalance(c.id), 30000, 'balance after payment');
      eq(c.balance === undefined, true, 'balance is not stored'); eq(totalOwed(), 30000, 'total to receive');
    });
    test('Stock reduces on sale and returns on cancellation', function () {
      var c = cust(), it = saveRec('items', { id: uid(), name: 'Widget', price: 10000, cost: 6000, track: true, lowLevel: 0 });
      stockIn(it.id, 10000, 6000, today(), '', false);
      var inv = saveInvoice(mkInv(c.id, [ln(10000, 3000, 0, it.id, 6000)]), { amount: 10000, method: 'cash' });
      eq(stockOf(it.id), 7000, 'stock after sale');
      inv.lines[0].qty = 5000; saveInvoice(inv, null);
      eq(stockOf(it.id), 5000, 'stock after edit'); eq(custBalance(c.id), 40000, 'balance after edit');
      cancelInvoice(inv.id, 'test');
      eq(stockOf(it.id), 10000, 'stock after cancellation'); eq(custBalance(c.id), 0, 'balance after cancellation');
      eq(report(today(), today()).sales, 0, 'cancelled sale not counted'); eq(report(today(), today()).received, 0, 'payment reversed');
      adjustStock(it.id, -2000, 'damaged');
      eq(stockOf(it.id), 8000, 'adjustment');
    });
    test('Quotation converts to invoice', function () {
      var c = cust(), q = saveQuote(mkInv(c.id, [ln(25000, 2000)], { discType: 'pct', discVal: 1000, status: 'sent', validUntil: addDays(today(), 5) }));
      eq(q.number, 'QUO-0001', 'quotation number');
      var inv = convertQuote(q.id);
      eq(inv.number, 'INV-0001', 'invoice number'); eq(invTotals(inv).total, calcTotals(q).total, 'same total'); eq(invTotals(inv).total, 45000, 'total value');
      eq(quoteState(q), 'accepted', 'quotation accepted'); eq(q.invoiceId, inv.id, 'link saved'); eq(convertQuote(q.id), null, 'cannot convert twice'); eq(invState(inv), 'unpaid', 'invoice starts unpaid');
    });
    test('Report profit = sales - cost of items sold - expenses', function () {
      var c = cust();
      saveInvoice(mkInv('', [ln(10000, 2000, 0, '', 6000)]), { amount: 20000, method: 'cash' });
      saveInvoice(mkInv(c.id, [ln(10000, 1000, 0, '', 6000)], { taxBp: 1000 }), null);
      var x = saveInvoice(mkInv('', [ln(99900, 1000, 0, '', 1000)]), { amount: 99900, method: 'cash' });
      cancelInvoice(x.id, 'test');
      saveRec('expenses', { id: uid(), date: today(), amount: 3000, category: 'Rent', note: '' });
      saveRec('expenses', { id: uid(), date: addDays(today(), -40), amount: 77700, category: 'Rent', note: '' });
      var r = report(today(), today());
      eq(r.sales, 30000, 'sales'); eq(r.tax, 1000, 'tax kept apart'); eq(r.cogs, 18000, 'cost of items sold'); eq(r.expenses, 3000, 'expenses'); eq(r.profit, 9000, 'net profit'); eq(r.received, 20000, 'payments received');
    });
    test('Backup export and restore validation', function () {
      var c = cust();
      saveInvoice(mkInv(c.id, [ln(12345, 1000)]), { amount: 345, method: 'cash' });
      var b = JSON.parse(JSON.stringify(makeBackup())), v = validateBackup(b);
      eq(b.app, APP.name, 'app name'); eq(b.schemaVersion, APP.schema, 'schema version'); eq(v.ok, true, 'valid backup accepted'); eq(v.summary.invoices, 1, 'invoice count'); eq(v.summary.customers, 1, 'customer count');
      eq(validateBackup(null).ok, false, 'empty file rejected'); eq(validateBackup({ app: 'Other', kind: 'backup' }).ok, false, 'other app rejected'); eq(validateBackup([1, 2]).ok, false, 'wrong structure rejected');
      var nv = clone(b); nv.schemaVersion = APP.schema + 1; eq(validateBackup(nv).ok, false, 'newer version rejected');
      var ms = clone(b); delete ms.data.payments; eq(validateBackup(ms).ok, false, 'missing data rejected');
      loadData(clone(b.data));
      eq(custBalance(c.id), 12000, 'balance after restore'); eq(DB.invoices.length, 1, 'records after restore');
    });
    test('Invoice numbers are unique and never reused', function () {
      var c = cust(), list = [], seen = {}, i;
      for (i = 0; i < 5; i++) list.push(saveInvoice(mkInv(c.id, [ln(1000, 1000)]), null));
      eq(list[4].number, 'INV-0005', 'fifth number');
      eq(deleteInvoice(list[2].id), true, 'unpaid invoice deleted');
      cancelInvoice(list[3].id, 'test');
      var n6 = saveInvoice(mkInv(c.id, [ln(1000, 1000)]), null), n7 = saveInvoice(mkInv(c.id, [ln(1000, 1000)]), null);
      eq(n6.number, 'INV-0006', 'number after delete'); eq(n7.number, 'INV-0007', 'next number');
      for (i = 0; i < DB.invoices.length; i++) { eq(seen[DB.invoices[i].number], undefined, 'duplicate ' + DB.invoices[i].number); seen[DB.invoices[i].number] = 1; }
      var pd = saveInvoice(mkInv(c.id, [ln(1000, 1000)]), { amount: 1000, method: 'cash' });
      eq(deleteInvoice(pd.id), false, 'paid invoice cannot be deleted');
    });
    test('Dates: month ends, leap years, weeks', function () {
      eq(monthEnd('2028-02-10'), '2028-02-29', 'leap year February'); eq(monthEnd('2027-02-10'), '2027-02-28', 'normal February'); eq(monthEnd('2026-12-06'), '2026-12-31', 'December');
      eq(addDays('2026-12-31', 1), '2027-01-01', 'year end'); eq(addDays('2028-02-28', 1), '2028-02-29', 'leap day'); eq(daysBetween('2028-02-28', '2028-03-01'), 2, 'days between');
      eq(weekStart('2026-12-06'), '2026-11-30', 'week start'); eq(validDate('2027-02-30'), false, 'invalid date rejected'); eq(fdate('2026-12-06'), '6 Dec 2026', 'date format');
    });
    test('WhatsApp phone numbers with country code', function () {
      eq(normPhone('0300 1234567', '92'), '923001234567', 'local with zero'); eq(normPhone('+92 300 1234567', '92'), '923001234567', 'with plus');
      eq(normPhone('0092-300-1234567', '92'), '923001234567', 'with 00'); eq(normPhone('3001234567', '92'), '923001234567', 'without zero');
      eq(normPhone('923001234567', '92'), '923001234567', 'already complete'); eq(normPhone('98765 43210', '91'), '919876543210', 'India'); eq(normPhone('123', '92'), '', 'too short rejected');
    });
    test('Monthly fees and demo data stay separate from real data', function () {
      DB.settings.bizType = 'tutor';
      var a = cust(), b = cust(), c = cust();
      a.monthlyFee = 450000; b.monthlyFee = 500000; c.monthlyFee = 500000; c.active = false;
      var r1 = generateFees('2026-12'), r2 = generateFees('2026-12');
      eq(r1.made, 2, 'fee bills created'); eq(r2.made, 0, 'no duplicates'); eq(r2.skipped, 2, 'skipped existing'); eq(custBalance(a.id), 450000, 'fee due');
      var real = DB.invoices.length + DB.customers.length;
      loadDemo();
      eq(hasDemo(), true, 'demo loaded');
      clearDemo();
      eq(hasDemo(), false, 'demo removed'); eq(DB.invoices.length + DB.customers.length, real, 'real data untouched'); eq(custBalance(a.id), 450000, 'real balance untouched');
    });
    test('Data saved by version 1.0 opens with nothing lost', function () {
      var v1 = {
        settings: { id: 'settings', schemaVersion: 1, setupDone: true, bizType: 'shop', bizName: 'Old Shop', owner: 'Ali', cc: '92', phone: '0300 1234567', email: '', address: 'Main Bazaar', logo: 'data:image/png;base64,AAAA', currency: 'PKR', numFmt: 'sa', brand: '#1D4ED8', theme: 'dark', taxPct: 500, invPrefix: 'INV-', invNext: 3, quoPrefix: 'QUO-', quoNext: 2, footer: 'Thanks', methods: { cash: 'Cash', bank: 'Bank', card: 'Card', wallet: 'JazzCash' }, expCats: ['Rent', 'Other'], lastBackupAt: 1765000000000, printLayout: 't80', createdAt: 1764900000000 },
        customers: [{ id: 'c1', name: 'Bilal', phone: '0301 7654321', email: '', address: '', note: '', active: true, monthlyFee: 0, createdAt: 1 }],
        items: [{ id: 'i1', name: 'Sugar', price: 16000, cost: 14000, category: 'Grocery', unit: 'kg', track: true, lowLevel: 3000, createdAt: 1 }],
        invoices: [{ id: 'v1', number: 'INV-0001', date: '2026-12-01', dueDate: '', customerId: 'c1', customerName: 'Bilal', lines: [{ itemId: 'i1', name: 'Sugar', unit: 'kg', qty: 4000, price: 16000, disc: 4000, cost: 14000 }], discType: 'amt', discVal: 10000, taxBp: 0, notes: '', status: 'active', createdAt: 2, updatedAt: 2 },
          { id: 'v2', number: 'INV-0002', date: '2026-12-02', dueDate: '', customerId: '', customerName: 'Walk-in customer', lines: [{ itemId: '', name: 'Bag', unit: '', qty: 1000, price: 5000, disc: 0, cost: 0 }], discType: 'pct', discVal: 1000, taxBp: 500, notes: '', status: 'cancelled', cancelReason: 'test', cancelledAt: 3, createdAt: 3, updatedAt: 3 }],
        quotations: [{ id: 'q1', number: 'QUO-0001', date: '2026-12-01', validUntil: '2026-12-20', customerId: 'c1', customerName: 'Bilal', lines: [{ itemId: 'i1', name: 'Sugar', unit: 'kg', qty: 1000, price: 16000, disc: 0, cost: 14000 }], discType: 'amt', discVal: 0, taxBp: 0, notes: '', status: 'sent', createdAt: 1 }],
        payments: [{ id: 'p1', date: '2026-12-01', customerId: 'c1', amount: 20000, method: 'wallet', note: '', allocs: [{ invoiceId: 'v1', amount: 20000 }], createdAt: 2 }],
        expenses: [{ id: 'e1', date: '2026-12-01', amount: 250000, category: 'Rent', note: '', createdAt: 1 }],
        stockMoves: [{ id: 'm1', itemId: 'i1', date: '2026-11-30', type: 'in', qty: 10000, cost: 14000, refId: '', note: 'Opening stock', createdAt: 1 }, { id: 'm2', itemId: 'i1', date: '2026-12-01', type: 'sale', qty: -4000, cost: 0, refId: 'v1', note: 'INV-0001', createdAt: 2 }]
      }, i, k;
      eq(validateBackup({ app: APP.name, kind: 'backup', appVersion: '1.0', schemaVersion: 1, exportedAt: '2026-12-06T10:00:00.000Z', data: clone(v1) }).ok, true, 'version 1.0 backup accepted');
      loadData(clone(v1));
      eq(S().schemaVersion, APP.schema, 'schema version');
      for (k in v1.settings) { if (v1.settings.hasOwnProperty(k) && k !== 'schemaVersion') eq(JSON.stringify(S()[k]), JSON.stringify(v1.settings[k]), 'setting ' + k); }
      for (i = 0; i < COLLS.length; i++) eq(JSON.stringify(DB[COLLS[i]]), JSON.stringify(v1[COLLS[i]] || []), COLLS[i] + ' unchanged');
      eq(invTotals(getRec('invoices', 'v1')).total, 50000, 'old invoice total'); eq(invState(getRec('invoices', 'v1')), 'partial', 'old invoice status');
      eq(custBalance('c1'), 30000, 'old customer balance'); eq(stockOf('i1'), 6000, 'old stock'); eq(invState(getRec('invoices', 'v2')), 'cancelled', 'old cancelled invoice');
      eq(methodName('wallet'), 'JazzCash', 'renamed payment method'); eq(nextNumber('inv'), 'INV-0003', 'numbering continues'); eq(nextNumber('quo'), 'QUO-0002', 'quotation numbering continues');
      eq(APP.version, '2.3', 'app version');
    });
    test('Trend indicators compare with the previous period', function () {
      var a = trendOf(120, 100), b = trendOf(80, 100), c = trendOf(0, 0), d = trendOf(50, 0), e = trendOf(100, 100);
      eq(a.dir + a.pct, 'up20', 'up 20%'); eq(b.dir + b.pct, 'down20', 'down 20%'); eq(c.dir, 'none', 'no data'); eq(d.dir, 'up', 'first sales'); eq(d.pct, null, 'no percent without a base'); eq(e.dir, 'flat', 'same');
      eq(prevMonthSameDays('2026-12-08').join(), '2026-11-01,2026-11-08', 'previous month same days'); eq(prevMonthSameDays('2027-03-31').join(), '2027-02-01,2027-02-28', 'short month'); eq(prevMonthSameDays('2027-01-15').join(), '2026-12-01,2026-12-15', 'across years');
    });
    test('Logo files are recognised without a file type (PNG, JPG, HEIC)', function () {
      function bytes(a, tail) { var o = a.slice(), i; for (i = 0; i < (tail || '').length; i++) o.push(tail.charCodeAt(i)); while (o.length < 16) o.push(0); return o; }
      eq(sniffImage(bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])).mime, 'image/png', 'PNG'); eq(sniffImage(bytes([0xFF, 0xD8, 0xFF, 0xE0])).mime, 'image/jpeg', 'JPG');
      eq(sniffImage(bytes([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4], 'WEBP')).mime, 'image/webp', 'WEBP'); eq(sniffImage(bytes([0, 0, 0, 0x18], 'ftypheic')).heic, true, 'HEIC detected'); eq(sniffImage(bytes([0, 0, 0, 0x18], 'ftypmif1')).heic, true, 'HEIF detected');
      eq(sniffImage(bytes([], '<svg xmlns="x">')).mime, 'image/svg+xml', 'SVG'); eq(sniffImage(bytes([1, 2, 3, 4])).mime, '', 'unknown stays unknown'); eq(sniffImage(bytes([0xFF, 0xD8, 0xFF])).heic, false, 'JPG is not HEIC'); eq(sniffImage([]).mime, '', 'empty file');
    });
    test('Space is kept free for a hosting badge only when one exists', function () {
      eq(badgeReserve(null, 390, 844), 0, 'no badge, no gap'); eq(badgeReserve({ top: 796, bottom: 836, left: 262, right: 382, width: 120, height: 40 }, 390, 844), 56, 'badge at bottom right');
      eq(badgeReserve({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }, 390, 844), 0, 'hidden badge'); eq(badgeReserve({ top: 10, bottom: 50, left: 260, right: 380, width: 120, height: 40 }, 390, 844), 0, 'element at the top is ignored');
      eq(badgeReserve({ top: 900, bottom: 940, left: 260, right: 380, width: 120, height: 40 }, 390, 844), 0, 'off-screen badge'); eq(badgeReserve({ top: 100, bottom: 844, left: 0, right: 390, width: 390, height: 744 }, 390, 844), 0, 'large frame is not a badge');
    });
    test('Data upgrade: older data gets the newer lists (appointments, projects, cases) with nothing lost', function () {
      var old = { settings: { id: 'settings', schemaVersion: 1, setupDone: true, bizName: 'Old', bizType: 'shop', currency: 'PKR' }, customers: [{ id: 'c1', name: 'A' }], items: [], invoices: [{ id: 'v1', number: 'INV-0001', date: '2026-12-01', customerId: 'c1', customerName: 'A', lines: [ln(5000, 2000)], discType: 'amt', discVal: 0, taxBp: 0, status: 'active' }], quotations: [], payments: [], expenses: [], stockMoves: [] };
      eq(validateBackup({ app: APP.name, kind: 'backup', schemaVersion: 1, data: clone(old) }).ok, true, 'older backup accepted without the new lists');
      loadData(clone(old));
      eq(APP.schema, 3, 'data version'); eq(S().schemaVersion, 3, 'old data upgraded'); eq(DB.appointments.length + DB.projects.length + DB.cases.length, 0, 'new lists start empty'); eq(S().casePrefix + S().caseNext, 'CASE-1', 'case numbering ready'); eq(custBalance('c1'), 10000, 'balance unchanged'); eq(JSON.stringify(DB.invoices), JSON.stringify(old.invoices), 'old records untouched'); eq(JSON.stringify(DB.customers), JSON.stringify(old.customers), 'old customers untouched');
      var b = JSON.parse(JSON.stringify(makeBackup())), newer = clone(b), miss = clone(b);
      eq(b.schemaVersion, 3, 'backup version'); eq(validateBackup(b).ok, true, 'new backup accepted'); eq(validateBackup(b).summary.appointments, 0, 'summary includes new lists'); eq(validateBackup(b).summary.cases, 0, 'summary includes cases');
      var v2 = { settings: { id: 'settings', schemaVersion: 2, setupDone: true, bizName: 'Salon', bizType: 'salon', currency: 'PKR', custom: null }, customers: [{ id: 'c1', name: 'A' }], items: [], invoices: clone(old.invoices), quotations: [], payments: [{ id: 'p1', date: '2026-12-02', customerId: 'c1', amount: 4000, method: 'cash', note: '', allocs: [{ invoiceId: 'v1', amount: 4000 }] }], expenses: [], stockMoves: [], appointments: [{ id: 'a1', date: '2026-12-08', time: '10:00', customerName: 'A', status: 'Booked' }], projects: [{ id: 'j1', name: 'P', status: 'Active', deadline: '' }] };
      eq(validateBackup({ app: APP.name, kind: 'backup', schemaVersion: 2, data: clone(v2) }).ok, true, 'version 2.2 backup accepted without cases');
      loadData(clone(v2));
      eq(S().schemaVersion, 3, 'version 2.2 data upgraded'); eq(DB.cases.length, 0, 'cases start empty'); eq(JSON.stringify(DB.appointments), JSON.stringify(v2.appointments), 'appointments untouched'); eq(JSON.stringify(DB.projects), JSON.stringify(v2.projects), 'projects untouched'); eq(JSON.stringify(DB.payments), JSON.stringify(v2.payments), 'payments untouched'); eq(custBalance('c1'), 6000, 'balance unchanged after upgrade'); eq(S().bizType, 'salon', 'business type kept');
      loadData(clone(old)); b = JSON.parse(JSON.stringify(makeBackup())); newer = clone(b); miss = clone(b);
      newer.schemaVersion = 4; eq(validateBackup(newer).ok, false, 'newer backup refused');
      delete miss.data.projects; eq(validateBackup(miss).ok, false, 'current backup must be complete');
    });
    test('Custom business type: your own words and features, switching keeps data', function () {
      DB.settings.bizType = 'custom'; DB.settings.custom = cleanCustom({ name: 'Mobile Repair', cust: 'Parties', item: 'Spare parts', f: { stock: true, appts: true } });
      var ty = T(), k, i;
      eq(ty.name, 'Mobile Repair', 'type name'); eq(ty.cust.join(), 'Party,Parties', 'customer words'); eq(ty.item.join(), 'Spare part,Spare parts', 'item words'); eq(!!ty.f.appts, true, 'appointments on'); eq(!!ty.f.delivery, false, 'delivery off'); eq(!!ty.f.fees, false, 'fees off'); eq(ty.stock, true, 'stock on');
      eq(singularOf('Members'), 'Member', 'own word'); eq(singularOf('Companies'), 'Company', 'word ending in ies'); eq(singularOf('Glass'), 'Glass', 'word ending in ss'); eq(cleanCustom({ name: '<b>Shop' }).name, 'bShop', 'unsafe signs removed'); eq(cleanCustom(null).cust[1], 'Customers', 'defaults');
      DB.settings.custom = cleanCustom({ name: 'Gym', cust: 'Members', item: 'Plans', f: { fees: true, delivery: true } });
      eq(T().cust[0] + '|' + !!T().f.fees + '|' + !!T().f.delivery + '|' + !!T().f.appts, 'Member|true|true|false', 'changed custom features');
      var c = cust(), it = saveRec('items', { id: uid(), name: 'Part', price: 1000, cost: 500, track: true });
      stockIn(it.id, 5000, 500, today(), '', false);
      saveInvoice(mkInv(c.id, [ln(1000, 2000, 0, it.id, 500)], { orderStatus: 'Ready', deliveryDate: today() }), { amount: 500, method: 'cash' });
      saveRec('appointments', { id: uid(), date: today(), time: '10:00', customerName: 'A', status: 'Booked' }); saveRec('projects', { id: uid(), name: 'P', status: 'Active', deadline: '' }); saveRec('expenses', { id: uid(), date: today(), amount: 100, category: 'Rent' });
      function count() { var n = 0; for (var x = 0; x < COLLS.length; x++) n += DB[COLLS[x]].length; return n + '|' + custBalance(c.id) + '|' + stockOf(it.id) + '|' + report(today(), today()).profit; }
      var before = count();
      for (i = 0; i < TYPE_ORDER.length; i++) { k = TYPE_ORDER[i]; DB.settings.bizType = k; DB._c = null; eq(!!T().bill[0], true, 'labels for ' + k); typeCards(); eq(count(), before, 'data after switching to ' + k); }
      eq(TYPE_ORDER.length, 15, 'fifteen business types'); eq(before.split('|')[1], '1500', 'balance kept');
    });
    test('Home services: job with materials, labour, status and cancel', function () {
      DB.settings.bizType = 'services';
      var c = cust(), it = saveRec('items', { id: uid(), name: 'Pipe', price: 50000, cost: 30000, track: true });
      stockIn(it.id, 20000, 30000, today(), '', false);
      var job = saveInvoice(mkInv(c.id, [ln(50000, 4000, 0, it.id, 30000), { itemId: '', name: 'Labour charges', unit: '', qty: 1000, price: 250000, disc: 0, cost: 0, labour: true }], { deliveryDate: today(), jobTime: '15:30', orderStatus: 'Scheduled', shipAddress: 'House 12, Model Town' }), { amount: 100000, method: 'cash' });
      var t = invTotals(job);
      eq(T().bill[0], 'Job', 'wording'); eq(flowOf().list.join(), 'Scheduled,In progress,Completed', 'job statuses'); eq(t.total, 450000, 'materials plus labour'); eq(t.cogs, 120000, 'material cost'); eq(report(today(), today()).profit, 330000, 'job profit'); eq(stockOf(it.id), 16000, 'materials leave stock');
      eq(flowStatus(job), 'Scheduled', 'starts scheduled'); eq(fmtTime('15:30'), '3:30 PM', 'time format'); eq(fmtTime('00:05'), '12:05 AM', 'midnight'); eq(fmtTime('25:00'), '', 'bad time ignored'); eq(invBalance(job), 350000, 'balance after advance');
      job.orderStatus = 'Completed'; saveRec('invoices', job);
      eq(upcomingByDate(function (inv) { return flowStatus(inv) !== 'Completed'; }).length, 0, 'completed jobs leave the to-do list');
      cancelInvoice(job.id, 'Customer cancelled', 'Cancelled');
      eq(job.orderStatus, 'Cancelled', 'cancelled status'); eq(stockOf(it.id), 20000, 'materials return to stock'); eq(custBalance(c.id), 0, 'nothing owed after cancel');
    });
    test('Online store: COD pending, COD received, returns and WhatsApp messages', function () {
      DB.settings.bizType = 'ecom'; DB.settings.bizName = 'Test Store';
      var c = cust(), it = saveRec('items', { id: uid(), name: 'Watch', price: 100000, cost: 60000, track: true });
      stockIn(it.id, 10000, 60000, today(), '', false);
      var a = saveInvoice(mkInv(c.id, [ln(100000, 2000, 0, it.id, 60000)], { payType: 'cod', orderStatus: 'Shipped', shipAddress: 'House 5, Street 2', city: 'Lahore', courier: 'Fast Express', tracking: 'FX12345' }), null);
      var b = saveInvoice(mkInv(c.id, [ln(100000, 1000, 0, it.id, 60000)], { payType: 'cod', orderStatus: 'Delivered' }), null);
      saveInvoice(mkInv(c.id, [ln(100000, 1000, 0, it.id, 60000)], { payType: 'prepaid', orderStatus: 'Delivered' }), { amount: 100000, method: 'bank' });
      eq(flowOf().list.join() + '+' + flowOf().ends.join(), 'New,Confirmed,Packed,Shipped,Delivered+Returned,Cancelled', 'order statuses'); eq(codStats().pending, 300000, 'COD pending'); eq(codStats().count, 2, 'COD orders pending'); eq(stockOf(it.id), 6000, 'stock after orders');
      recordInvoicePayment(b.id, 100000, 'cash', today(), 'Courier payment');
      eq(codStats().pending, 200000, 'COD pending after courier paid'); eq(ecomStats(today(), today()).codReceived, 100000, 'COD received (prepaid not counted)');
      var ct = orderConfirmText(a), tt = trackingText(a);
      eq(ct.indexOf(a.number) > 0 && ct.indexOf('Test Store') > 0 && ct.indexOf('1. Line x 2 = Rs 2,000') > 0 && ct.indexOf('Total: Rs 2,000') > 0 && ct.indexOf('Cash on Delivery') > 0 && ct.indexOf('House 5, Street 2, Lahore') > 0, true, 'confirmation message');
      eq(tt.indexOf(a.number) > 0 && tt.indexOf('Fast Express') > 0 && tt.indexOf('FX12345') > 0 && tt.indexOf('Rs 2,000') > 0, true, 'tracking message');
      returnOrder(a.id);
      var e = ecomStats(today(), today());
      eq(orderState(a), 'Returned', 'returned status'); eq(stockOf(it.id), 8000, 'returned stock comes back'); eq(codStats().pending, 0, 'returned order no longer pending'); eq(custBalance(c.id), 0, 'nothing owed'); eq(e.by.Returned, 1, 'orders by status: returned'); eq(e.by.Delivered, 2, 'orders by status: delivered'); eq(e.total, 3, 'orders counted'); eq(e.ratePm, 333, 'return rate 33.3%');
      eq(report(today(), today()).sales, 200000, 'returned order is not a sale');
    });
    test('Wholesale: wholesale and retail prices, boxes and credit limit alert', function () {
      DB.settings.bizType = 'wholesale';
      var it = saveRec('items', { id: uid(), name: 'Gloves', price: 12000, wprice: 10000, cost: 8000, pack: 12000, track: true }), c = cust();
      eq(T().cust[1], 'Parties', 'wording'); eq(priceFor(it, 'w'), 10000, 'wholesale price'); eq(priceFor(it, 'r'), 12000, 'retail price'); eq(priceFor({ price: 500 }, 'w'), 500, 'no wholesale price falls back to retail'); eq(it.pack, 12000, 'box of 12');
      c.creditLimit = 500000;
      saveInvoice(mkInv(c.id, [ln(priceFor(it, 'w'), 40000, 0, it.id, 8000)], { priceList: 'w' }), null);
      eq(custBalance(c.id), 400000, 'balance after first invoice'); eq(creditInfo(c.id, 0).over, 0, 'inside the limit'); eq(creditInfo(c.id, 200000).over, 100000, 'next invoice would cross the limit'); eq(overLimit().length, 0, 'no alert yet');
      saveInvoice(mkInv(c.id, [ln(priceFor(it, 'w'), 20000, 0, it.id, 8000)], { priceList: 'w' }), null);
      eq(creditInfo(c.id, 0).over, 100000, 'over the limit'); eq(overLimit().length, 1, 'alert list'); eq(overLimit()[0].c.id, c.id, 'alert names the party');
      recordCustomerPayment(c.id, 150000, 'bank', today(), '', false);
      eq(creditInfo(c.id, 0).over, 0, 'back inside the limit after payment'); eq(creditInfo(cust().id, 999999).over, 0, 'no limit means no alert');
    });
    test('Agency: retainer invoices in one tap, recurring revenue and project deadlines', function () {
      DB.settings.bizType = 'agency';
      var a = cust(), b = cust(), c = cust(), d = cust();
      a.monthlyFee = 6000000; b.monthlyFee = 3500000; c.monthlyFee = 1000000; c.active = false; d.monthlyFee = 0;
      eq(mrr().amount, 9500000, 'monthly recurring revenue'); eq(mrr().count, 2, 'active retainers');
      var r1 = generateFees('2026-12'), r2 = generateFees('2026-12'), inv = null, i;
      for (i = 0; i < DB.invoices.length; i++) { if (DB.invoices[i].customerId === a.id) inv = DB.invoices[i]; }
      eq(r1.made, 2, 'retainer invoices created'); eq(r2.made, 0, 'no duplicates'); eq(inv.lines[0].name, 'Monthly retainer - December 2026', 'invoice wording'); eq(custBalance(a.id), 6000000, 'retainer due'); eq(generateFees('2027-01').made, 2, 'next month');
      var p1 = saveRec('projects', { id: uid(), name: 'Website', customerId: a.id, status: 'Active', deadline: addDays(today(), -1) }), p2 = saveRec('projects', { id: uid(), name: 'Logo', customerId: b.id, status: 'Completed', deadline: addDays(today(), -5) }), p3 = saveRec('projects', { id: uid(), name: 'Ads', customerId: b.id, status: 'Planned', deadline: '' }), p4 = saveRec('projects', { id: uid(), name: 'SEO', customerId: a.id, status: 'Active', deadline: addDays(today(), 9) });
      eq(projectLate(p1), true, 'late project'); eq(projectLate(p2), false, 'completed is never late'); eq(projectLate(p4), false, 'future deadline'); eq(openProjects().length, 3, 'open projects'); eq(openProjects()[0].id + openProjects()[1].id + openProjects()[2].id, p1.id + p4.id + p3.id, 'sorted by deadline');
    });
    test('Salon: daily appointments, WhatsApp reminder and bridal booking advance', function () {
      DB.settings.bizType = 'salon'; DB.settings.bizName = 'Glow Salon';
      var t = today(), c = cust();
      var a1 = saveRec('appointments', { id: uid(), date: t, time: '15:30', customerName: 'Sara', phone: '0300 1112223', service: 'Facial', staff: 'Hina', status: 'Booked', createdAt: 1 });
      saveRec('appointments', { id: uid(), date: t, time: '09:00', customerName: 'Ayesha', service: 'Haircut', staff: 'Sana', status: 'Booked', createdAt: 2 }); saveRec('appointments', { id: uid(), date: addDays(t, 1), time: '08:00', customerName: 'Other day', status: 'Booked', createdAt: 3 });
      var list = apptsOn(t), msg = apptReminderText(a1);
      eq(!!T().f.appts && !!T().f.event, true, 'salon features'); eq(list.length, 2, 'appointments today'); eq(list[0].customerName + ',' + list[1].customerName, 'Ayesha,Sara', 'sorted by time'); eq(apptsOn(addDays(t, 1)).length, 1, 'tomorrow'); eq(staffNames().join(), 'Hina,Sana', 'staff list');
      eq(msg.indexOf('Sara') > 0 && msg.indexOf('Glow Salon') > 0 && msg.indexOf('3:30 PM') > 0 && msg.indexOf('Facial') > 0 && msg.indexOf('Hina') > 0 && msg.indexOf(fdate(t)) > 0, true, 'reminder message');
      var bk = saveInvoice(mkInv(c.id, [ln(8500000, 1000)], { deliveryDate: addDays(t, 10) }), { amount: 2500000, method: 'cash' });
      eq(invState(bk), 'partial', 'booking with advance'); eq(invBalance(bk), 6000000, 'balance due on the day'); eq(upcomingByDate(function (inv, td) { return !!inv.deliveryDate && inv.deliveryDate >= td; }).length, 1, 'upcoming bookings');
    });
    test('Install details and ready-filled business details', function () {
      var m = manifestData('https://example.com/shop/index.html?x=1#/home', 'a', 'b', 'c');
      eq(m.name, APP.name, 'install name'); eq(m.start_url, 'https://example.com/shop/index.html', 'start address'); eq(m.scope, 'https://example.com/shop/', 'scope'); eq(m.display, 'standalone', 'opens in its own window'); eq(m.theme_color, S().brand, 'brand color'); eq(m.icons.length, 3, 'icons');
      var d = applyPreset({ bizName: '', currency: 'PKR', numFmt: 'intl', bizType: 'shop', brand: '#18181B', phone: '', logo: '', setupDone: false }, { bizName: 'Ahmed Traders', currency: 'INR', numFmt: 'sa', bizType: 'restaurant', brand: '#BE185D', phone: '0300 1112223', logo: 'data:image/png;base64,AA', setupDone: true, hack: 'x' });
      eq(d.bizName, 'Ahmed Traders', 'business name filled'); eq(d.currency, 'INR', 'currency filled'); eq(d.numFmt, 'sa', 'number format filled'); eq(d.bizType, 'restaurant', 'business type filled'); eq(d.brand, '#BE185D', 'brand color filled'); eq(d.logo, 'data:image/png;base64,AA', 'logo filled');
      eq(d.setupDone, false, 'setup still asks to start'); eq(d.hack, undefined, 'unknown values ignored');
      eq(applyPreset({ currency: 'PKR', brand: '#18181B' }, { currency: 'XXX', brand: 'red' }).currency, 'PKR', 'invalid values ignored');
      eq(validateBackup({ app: 'Some other name', family: FAMILY, kind: 'backup', schemaVersion: 1, data: { settings: {}, customers: [], items: [], invoices: [], quotations: [], payments: [], expenses: [], stockMoves: [] } }).ok, true, 'backups move between copies of the app');
    });
    function labCase(cu, units, rate, due, status, extra) { return saveCase(extend({ mode: 'lab', customerId: cu ? cu.id : '', customerName: cu ? cu.name : '', patient: 'Patient', kind: 'Crown', material: 'Zirconia', teeth: '11', units: units, rate: rate, openDate: today(), dueDate: due || '', status: status || 'Received' }, extra)); }
    function lawCase(cu, next, status, fee) { return saveCase({ mode: 'law', customerId: cu ? cu.id : '', customerName: cu ? cu.name : '', title: 'A vs B', caseNo: 'CS 1/2026', court: 'Civil Court', opposing: 'B', kind: 'Civil', status: status || 'Active', fee: fee || 0, openDate: today(), hearings: [], nextDate: next || '', nextPurpose: next ? 'Evidence' : '' }); }
    test('Cases: numbers are never reused, the status pipeline and the history work', function () {
      var cu = cust(), a = labCase(cu, 2000, 800000), b = labCase(cu, 1000, 100, '', 'Nonsense');
      eq(a.number, 'CASE-0001', 'first number'); eq(b.number, 'CASE-0002', 'second number'); eq(b.status, 'Received', 'unknown status falls back to the first step');
      delRec('cases', b.id);
      eq(labCase(cu, 1000, 100).number, 'CASE-0003', 'a deleted number is not reused'); eq(a.history.length, 1, 'opening is in the history');
      eq(setCaseStatus(a.id, 'In Progress'), true, 'status moves'); eq(setCaseStatus(a.id, 'Flying'), false, 'unknown status refused'); eq(setCaseStatus(a.id, 'In Progress'), false, 'same status ignored');
      setCaseStatus(a.id, 'Trial'); setCaseStatus(a.id, 'Completed'); eq(caseOpen(a), true, 'completed is still open');
      setCaseStatus(a.id, 'Delivered'); eq(caseOpen(a), false, 'delivered closes the case'); eq(a.deliveredOn, today(), 'delivery date kept');
      setCaseStatus(a.id, 'Remake'); eq(caseOpen(a), true, 'remake opens it again'); eq(a.history.length, 6, 'every step is in the history');
      eq(addCaseNote(a.id, 'Shade checked'), true, 'note added'); eq(a.history[6].text, 'Note: Shade checked', 'note in history'); eq(addCaseNote(a.id, '   '), false, 'empty note refused');
      var l = lawCase(cu, addDays(today(), 2));
      eq(l.number, 'CASE-0004', 'one number series'); setCaseStatus(l.id, 'Closed'); eq(l.nextDate, '', 'a closed case has no next hearing');
      eq(casesOf('lab').length + '|' + casesOf('law').length, '2|1', 'each type sees its own cases');
      DB.settings.bizType = 'lab'; eq(T().cust[1] + '|' + T().f.cases, 'Doctors|lab', 'dental lab labels'); eq(navLinks()[1][0], 'cases', 'cases in the menu');
      DB.settings.bizType = 'law'; eq(T().cust[1] + '|' + T().f.cases, 'Clients|law', 'advocate labels'); typeCards();
      DB.settings.bizType = 'shop'; eq(DB.cases.length, 3, 'switching type keeps cases'); eq(navLinks()[1][0], 'bills', 'other types are unchanged');
      renameCaseClient(cu.id, 'New Name'); eq(a.customerName, 'New Name', 'client rename reaches the cases');
    });
    test('Dental lab: due today and overdue cases are detected', function () {
      var cu = cust(), t = today();
      var x = labCase(cu, 1000, 100, addDays(t, -1), 'In Progress'), y = labCase(cu, 1000, 100, t, 'Trial');
      labCase(cu, 1000, 100, addDays(t, 1), 'Received'); labCase(cu, 1000, 100, addDays(t, -1), 'Delivered'); labCase(cu, 1000, 100, '', 'In Progress'); labCase(cu, 1000, 100, addDays(t, -3), 'Completed');
      lawCase(cu, addDays(t, -4));
      var d = labDue(t);
      eq(d.overdue.length, 2, 'overdue count'); eq(d.today.length, 1, 'due today count'); eq(d.overdue[0].dueDate, addDays(t, -3), 'most overdue first'); eq(d.today[0].id, y.id, 'due today case');
      eq(caseLate(x, t), true, 'late case'); eq(caseLate(y, t), false, 'due today is not late yet'); eq(caseFlag(x, t)[1] + '|' + caseFlag(y, t)[1], 'Overdue|Due today', 'flags');
      setCaseStatus(x.id, 'Delivered'); eq(labDue(t).overdue.length, 1, 'a delivered case is no longer overdue');
      eq(labDue(addDays(t, 2)).overdue.length, 3, 'two days later, more cases are overdue'); eq(labDue(addDays(t, -5)).overdue.length, 0, 'nothing was overdue before');
      DB.settings.bizType = 'lab'; var cc = caseCards(); eq(cc.body.indexOf('Overdue cases (1)') >= 0 && cc.body.indexOf('Due today (1)') >= 0, true, 'dashboard shows both lists');
    });
    test('Dental lab: invoice from one case or many cases, and the doctor statement', function () {
      var c1 = cust(), c2 = cust(), t = today();
      var a = labCase(c1, 2000, 800000), b = labCase(c1, 1000, 350000), c = labCase(c1, 3000, 350000), d = labCase(c2, 1000, 500000), e = labCase(c1, 1000, 0);
      eq(caseAmount(a), 1600000, 'units x price'); eq(unbilledCases('').length, 4, 'cases without a price cannot be invoiced');
      var i1 = invoiceCases([a.id], t);
      eq(i1.number, 'INV-0001', 'invoice number'); eq(i1.lines.length, 1, 'one line'); eq(invTotals(i1).total, 1600000, 'invoice total'); eq(caseBilled(a), true, 'case is invoiced'); eq(invoiceCases([a.id], t), null, 'a case is never invoiced twice');
      var i2 = invoiceCases([b.id, c.id, d.id, e.id, b.id], t);
      eq(i2.lines.length, 2, 'same doctor only, each case once'); eq(invTotals(i2).total, 1400000, 'monthly invoice total'); eq(caseBilled(d), false, 'other doctor not included'); eq(custBalance(c1.id), 3000000, 'doctor balance'); eq(unbilledCases(c1.id).length, 0, 'nothing left to invoice');
      cancelInvoice(i2.id, 'test'); eq(caseBilled(b) || caseBilled(c), false, 'cancelling the invoice frees its cases'); eq(unbilledCases(c1.id).length, 2, 'cases can be invoiced again');
      var i3 = invoiceCases([b.id], t); eq(caseInvoice(b).id, i3.id, 'invoiced again'); eq(i3.number, 'INV-0003', 'numbers keep counting');
      var st = caseStatement(c1.id, t, t);
      eq(st.count, 4, 'statement cases'); eq(st.total, 3000000, 'statement total'); eq(st.billed, 1950000, 'statement invoiced'); eq(st.unbilled, 1050000, 'statement not invoiced'); eq(caseStatement(c1.id, addDays(t, 1), addDays(t, 9)).count, 0, 'date range is respected');
      DB.settings.bizName = 'Lab';
      eq(caseStatementHTML(c1.id, t, t).indexOf(a.number) > 0, true, 'printable statement lists the case'); eq(caseStatementText(c1.id, t, t).indexOf('Not invoiced yet') > 0, true, 'WhatsApp statement'); eq(caseStatusText(a).indexOf(a.number) > 0, true, 'WhatsApp status message');
      eq(e.history.length, 1, 'uninvoiced case untouched'); eq(a.history[1].text, 'Invoiced on INV-0001', 'invoice in the case history');
    });
    test('Advocate diary: hearings, "Pending update" and next 3 days alerts', function () {
      var cu = cust(), t = today();
      var p1 = lawCase(cu, addDays(t, -1)), p2 = lawCase(cu, addDays(t, -10), 'Adjourned'), td = lawCase(cu, t);
      lawCase(cu, addDays(t, 1)); lawCase(cu, addDays(t, 3)); lawCase(cu, addDays(t, 4)); lawCase(cu, addDays(t, -2), 'Decided'); lawCase(cu, '');
      labCase(cu, 1000, 100, addDays(t, -2), 'In Progress');
      var a = hearingAlerts(t);
      eq(a.pending.length, 2, 'pending update count'); eq(a.pending[0].id, p2.id, 'oldest pending first'); eq(a.today.length + '|' + a.tomorrow.length + '|' + a.later.length, '1|1|1', 'today, tomorrow, later'); eq(a.next3.length, 3, 'hearings in the next 3 days');
      eq(caseFlag(p1, t)[1] + '|' + caseFlag(td, t)[1], 'Pending update|Hearing today', 'flags');
      var h = addHearing(p1.id, { date: addDays(t, -1), purpose: 'Evidence', outcome: 'Adjourned. Witness absent.', nextDate: addDays(t, 2), nextPurpose: 'Arguments', status: 'Adjourned' });
      eq(!!h, true, 'hearing saved'); eq(p1.hearings.length, 1, 'hearing in the list'); eq(p1.hearings[0].outcome, 'Adjourned. Witness absent.', 'outcome kept'); eq(p1.nextDate + '|' + p1.nextPurpose, addDays(t, 2) + '|Arguments', 'next hearing set'); eq(p1.status, 'Adjourned', 'status updated');
      a = hearingAlerts(t); eq(a.pending.length, 1, 'updated case is no longer pending'); eq(a.next3.length, 4, 'new date is in the next 3 days');
      addHearing(p2.id, { date: t, purpose: 'Judgment', outcome: 'Decided in favour.', nextDate: addDays(t, 5), status: 'Decided' });
      eq(p2.nextDate, '', 'a decided case has no next hearing'); eq(hearingAlerts(t).pending.length, 0, 'nothing pending now'); eq(addHearing(p1.id, { date: 'bad' }), null, 'bad date refused');
      eq(hearingAlerts(addDays(t, 1)).pending.length, 1, 'tomorrow, today\'s hearing needs an update'); eq(hearingAlerts(addDays(t, 1)).pending[0].id, td.id, 'the right case');
      DB.settings.bizType = 'law'; var cc = caseCards(); eq(cc.top, '', 'no pending card when all is updated'); eq(cc.body.indexOf(esc('Today\'s hearings (1)')) >= 0 && cc.body.indexOf(esc('Tomorrow\'s hearings (1)')) >= 0, true, 'daily diary on the dashboard');
      td.nextDate = addDays(t, -1); eq(caseCards().top.indexOf('Pending update (1)') > 0, true, 'pending update is highlighted');
    });
    test('Advocate diary: agreed fee, invoices, payments, balance and receipt', function () {
      var cu = cust(), c = lawCase(cu, '', 'Active', 10000000), t = today(), f = caseFees(c);
      eq(f.fee + '|' + f.invoiced + '|' + f.paid + '|' + f.balance + '|' + f.toInvoice, '10000000|0|0|10000000|10000000', 'new case');
      var inv = feeInvoice(c.id, 4000000, t);
      f = caseFees(c); eq(inv.caseIds[0], c.id, 'invoice linked to the case'); eq(f.invoiced + '|' + f.toInvoice + '|' + f.balance, '4000000|6000000|10000000', 'after the fee invoice'); eq(feeInvoice(c.id, 0, t), null, 'zero amount refused');
      recordInvoicePayment(inv.id, 1500000, 'cash', t, '');
      f = caseFees(c); eq(f.paid + '|' + f.balance, '1500000|8500000', 'after the first payment');
      var p = receiveCaseFee(c.id, 5000000, 'bank', t, 'Second part');
      f = caseFees(c); eq(p.allocs.length, 2, 'old invoice cleared first, then a new one'); eq(caseInvoices(c).length, 2, 'every payment has a document'); eq(f.paid + '|' + f.invoiced + '|' + f.balance + '|' + f.toInvoice, '6500000|6500000|3500000|3500000', 'after the second payment'); eq(custBalance(cu.id), 0, 'nothing unpaid on invoices');
      DB.settings.bizName = 'Chamber';
      eq(receiptHTML(p.id).indexOf('Payment Receipt') > 0 && receiptHTML(p.id).indexOf('A vs B') > 0, true, 'printable receipt names the case'); eq(receiptHTML('nope'), '', 'missing payment');
      cancelInvoice(p.allocs[1].invoiceId, 'test');
      f = caseFees(c); eq(f.paid + '|' + f.invoiced + '|' + f.balance, '4000000|4000000|6000000', 'cancelled invoice and its payment are removed from the fee');
      eq(hearingText(c).indexOf('A vs B') > 0, true, 'WhatsApp message'); eq(caseFees(lawCase(cu, '', 'Active', 0)).balance, 0, 'case without a fee');
    });
    if (RS && RS.tests) RS.tests(test, eq);
  } finally { DB = savedDB; PERSIST = savedP; }
  return out;
}




/* ---------- QELVYRO workspace files (Supabase Storage, private bucket org-files) ---------- */
var FILES = { list: null, err: '', loading: false };
function fileSize(n) { n = n || 0; return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function fileLabel(name) { var i = name.indexOf('__'); return i > 0 ? name.slice(i + 2) : name; }
function filesLoad() {
  FILES.loading = true;
  QV.client.storage.from('org-files').list(QV.orgId, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } }).then(function (r) {
    FILES.loading = false; FILES.list = (r.data || []).filter(function (f) { return f.id; }); FILES.err = r.error ? (r.error.message || 'Could not load files.') : '';
    if (parseHash().name === 'files') refresh();
  }, function () { FILES.loading = false; FILES.list = []; FILES.err = 'Could not reach the server.'; if (parseHash().name === 'files') refresh(); });
}
ROUTES.files = {
  title: 'Files', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  render: function () {
    if (!window.QV) return '<div class="card"><p class="mu">Files are available in cloud workspaces.</p></div>';
    if (FILES.list === null && !FILES.loading) filesLoad();
    var h = '<div class="card"><h3>Workspace files</h3><p class="mu" style="margin-bottom:10px">Keep receipts, agreements and photos with your business. Images, PDF, Word, Excel, CSV and text files up to 5 MB. Everyone in the workspace can open them.</p>' +
      (QV.canWrite('meta') ? '<button class="btn pri" data-act="qv-pick">Upload a file</button>' : '<p class="mu">You have read-only access.</p>') + '</div>';
    if (FILES.err) return h + '<div class="card"><p class="mu">' + esc(FILES.err) + '</p></div>';
    if (FILES.list === null) return h + '<div class="card"><p class="mu">Loading files...</p></div>';
    if (!FILES.list.length) return h + '<div class="card"><p class="mu">No files yet.</p></div>';
    var admin = QV.role === 'owner' || QV.role === 'admin';
    return h + '<div class="card">' + FILES.list.map(function (f) {
      var sz = f.metadata && f.metadata.size, dt = f.created_at ? new Date(f.created_at).toLocaleDateString() : '';
      return '<div class="kv"><span><b>' + esc(fileLabel(f.name)) + '</b><br><span class="mu">' + esc(fileSize(sz)) + ' &middot; ' + esc(dt) + '</span></span><span><button class="btn" data-act="qv-fopen" data-n="' + esc(f.name) + '">Open</button>' +
        (admin ? ' <button class="btn out" data-act="qv-fdel" data-n="' + esc(f.name) + '">Delete</button>' : '') + '</span></div>';
    }).join('') + '</div>';
  }
};
ACT['qv-pick'] = function () {
  if (!QV.canWrite('meta')) { QV.denied('meta'); return; }
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt';
  inp.onchange = function () {
    var f = inp.files && inp.files[0]; if (!f) return;
    if (f.size > 5242880) { toast('That file is larger than 5 MB.', 'bad'); return; }
    if (!/\.(jpe?g|png|webp|gif|pdf|docx?|xlsx?|csv|txt)$/i.test(f.name)) { toast('That file type is not allowed.', 'bad'); return; }
    var safe = f.name.replace(/[^A-Za-z0-9._ -]/g, '_').slice(-90), path = QV.orgId + '/' + uid() + '__' + safe;
    toast('Uploading...');
    QV.client.storage.from('org-files').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }).then(function (r) {
      if (r.error) { toast('Upload failed: ' + r.error.message, 'bad'); return; }
      toast('File uploaded.'); FILES.list = null; refresh();
    }, function () { toast('Upload failed. Check your connection.', 'bad'); });
  };
  inp.click();
};
ACT['qv-fopen'] = function (el) {
  QV.client.storage.from('org-files').createSignedUrl(QV.orgId + '/' + el.dataset.n, 120).then(function (r) {
    if (r.error || !r.data) { toast('Could not open the file.', 'bad'); return; }
    window.open(r.data.signedUrl, '_blank', 'noopener');
  });
};
ACT['qv-fdel'] = function (el) {
  openModal({ title: 'Delete this file?', body: '<p>' + esc(fileLabel(el.dataset.n)) + ' will be removed for everyone in the workspace.</p>', foot: '<button class="btn" data-act="modal-x">Cancel</button><button class="btn pri" data-act="qv-fdel-yes" data-n="' + esc(el.dataset.n) + '">Delete</button>' });
};
ACT['qv-fdel-yes'] = function (el) {
  closeModal();
  QV.client.storage.from('org-files').remove([QV.orgId + '/' + el.dataset.n]).then(function (r) {
    if (r.error) toast('Could not delete: ' + r.error.message, 'bad'); else { toast('File deleted.'); FILES.list = null; refresh(); }
  });
};

/* ---------- QELVYRO workspace and account ---------- */
ROUTES.cloud = {
  title: 'Workspace & account', more: 1, back: function () { return window.innerWidth < 900 ? '#/more' : ''; },
  render: function () {
    var q = window.QV || {}, st = window.QVSync ? window.QVSync.status() : { state: 'local', pending: 0, last: 0 };
    var stx = st.state === 'ok' ? 'Synced' + (st.last ? ' ' + agoText(st.last) : '') : st.state === 'offline' ? 'Offline: ' + st.pending + ' change(s) waiting to sync' : st.state === 'error' ? 'Sync problem: ' + esc(st.msg || 'will retry') : 'Syncing...';
    if (st.held) stx = st.held + ' change(s) kept on this device only, not in the cloud (' + (st.heldReason || 'refused') + ')';
    var h = '<div class="card"><h3>' + esc(q.orgName || 'Workspace') + '</h3>' +
      kvRow('Your role', q.roleLabel || '') + kvRow('Plan', q.planName || '') + kvRow('Signed in as', q.email || '') + kvRow('Sync', stx.replace(/<[^>]*>/g, '')) +
      '<div class="acts" style="margin-top:12px"><a class="btn pri" href="../team.html?org=' + encodeURIComponent(q.orgId) + '">Team & roles</a>' + (q.role === 'owner' ? '<a class="btn" href="../billing.html?org=' + encodeURIComponent(q.orgId) + '">Plan & billing</a>' : '') + '<a class="btn" href="../workspaces.html">Switch workspace</a><button class="btn out" data-act="qv-sync">Sync now</button><button class="btn out" data-act="qv-signout">Sign out</button><button class="btn out" data-act="qv-clear-local">Remove from this device</button></div></div>';
    h += '<div class="card"><h3>How your data is kept</h3><p class="mu">Your records are saved in your QELVYRO cloud workspace and shared with the people you invite, according to their role. A copy is kept on this device so you can keep working offline; changes sync when you are back online. Download a backup from Settings from time to time.</p></div>';
    return h;
  }
};
ACT['qv-signout'] = function () {
  if (!window.QV) return;
  var s = window.QVSync ? window.QVSync.status() : {}, n = (s.pending || 0) + (s.held || 0);
  if (!n) { window.QV.signOut(); return; }
  openModal({ title: 'Some changes are not synced yet', body: '<p>' + n + ' change(s) are saved on this device but have not reached the cloud. They stay on this device and sync the next time you sign in here.</p><p class="mu" style="margin-top:8px">Try Sync now first if you are online.</p>', foot: '<button class="btn" data-act="modal-x">Stay signed in</button><button class="btn pri" data-act="qv-signout-force">Sign out anyway</button>' });
};
ACT['qv-signout-force'] = function () { closeModal(); window.QV.signOut(); };
ACT['qv-clear-local'] = function () {
  var s = window.QVSync ? window.QVSync.status() : {}, n = (s.pending || 0) + (s.held || 0);
  if (n) { toast('Sync your ' + n + ' waiting change(s) first, then try again.', 'bad'); return; }
  openModal({ title: 'Remove this workspace from this device?', body: '<p>Use this on a shared or public computer. Your data stays safe in the cloud and comes back when you sign in again.</p>', foot: '<button class="btn" data-act="modal-x">Cancel</button><button class="btn pri" data-act="qv-clear-local-yes">Remove and sign out</button>' });
};
ACT['qv-clear-local-yes'] = function () {
  closeModal();
  Store.write([{ t: 'clear' }], function () {
    try { ['qv_outbox_', 'qv_held_', 'qv_recovery_', 'qv_cursor_', 'qv_blocks_', 'qv_rev_'].forEach(function (p) { localStorage.removeItem(p + window.QV.orgId); }); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('qv_' + window.QV.orgId) === 0) localStorage.removeItem(k); }); } catch (e) { }
    window.QV.signOut();
  });
};
ACT['qv-sync'] = function () { if (window.QVSync) { toast('Syncing...'); window.QVSync.syncNow().then(function () { refresh(); }); } };

/* ---------- QELVYRO cloud bridge: applies changes from other devices/users ---------- */
window.__qvApply = function (changes) {
  var i, ch, c, touched = false;
  for (i = 0; i < changes.length; i++) {
    ch = changes[i]; c = ch.c;
    if (c === 'meta') {
      if (ch.deleted || !ch.v) continue;
      var cur = DB.settings, nv = ch.v;
      ['invNext', 'quoNext', 'caseNext'].forEach(function (k) { nv[k] = Math.max(parseInt(nv[k], 10) || 1, parseInt(cur[k], 10) || 1); });
      DB.settings = extend(nv, { id: 'settings' }); touched = true; continue;
    }
    if (!DB.idx[c]) continue;
    var old = DB.idx[c][ch.id];
    if (ch.deleted) { if (old) { DB[c].splice(DB[c].indexOf(old), 1); delete DB.idx[c][ch.id]; touched = true; } }
    else if (ch.v) {
      if (old) DB[c][DB[c].indexOf(old)] = ch.v; else DB[c].push(ch.v);
      DB.idx[c][ch.id] = ch.v; touched = true;
    }
  }
  if (touched) {
    DB._c = null;
    try { applyTheme(); buildNav(); } catch (e) { }
    if (!ED) render(true);
  }
};
if (window.QV) window.QV.toast = toast;
window.__qvDbSnapshot = function () { return DB; };
/* ---------- start ---------- */
function bootFail(msg) {
  var b = $('#boot');
  if (!b) return;
  b.style.display = 'flex';
  b.innerHTML = '<div style="max-width:340px;text-align:center"><h2 style="margin-bottom:8px">' + APP.name + ' could not start</h2><p style="margin-bottom:16px">' + esc(msg) + '</p><button class="btn pri" id="bootretry">Try again</button></div>';
  var r = $('#bootretry');
  if (r) r.onclick = function () { window.location.reload(); };
}
function boot() {
  $('#bk').innerHTML = ic('back', 22);
  Store.onError(storageError);
  bindEvents();
  watchBadge();
  watchKeyboard();
  Store.init(function () {
    var start = function () { Store.loadAll(function (recs, bad) {
      if (bad) { bootFail('Your saved data could not be read right now. Close other ' + APP.name + ' tabs and try again. Your data has not been changed.'); return; }
      var data = { settings: null }, i, fresh, before;
      for (i = 0; i < COLLS.length; i++) data[COLLS[i]] = [];
      for (i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (!r || !r.v) continue;
        if (r.c === 'meta') { if (r.v.id === 'settings') data.settings = r.v; }
        else if (data[r.c]) data[r.c].push(r.v);
      }
      fresh = !data.settings;
      if (fresh) data.settings = defaultSettings();
      before = data.settings.schemaVersion;
      try { loadData(data); } catch (e) { bootFail('Your saved data could not be opened. Please restore your latest backup file.'); return; }
      if (!fresh && before !== S().schemaVersion) persistUpgrade(function () { });
      applyTheme(); setAppIcon();
      $('#boot').style.display = 'none';
      if (!S().setupDone) wizShow();
      else {
        $('#app').className = 'on';
        buildNav(); render();
        caseOpenAlert();
        try { if (navigator.storage && navigator.storage.persist) { var p = navigator.storage.persist(); if (p && p.then) p.then(function () { }, function () { }); } } catch (e2) { }
      }
    }); };
    if (window.QVSync) window.QVSync.initialSync(Store, start); else start();
  });
}
window.__appDebug = { errors: ERRLOG, check: function () { return runSystemCheck(); }, nextNumber: nextNumber };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();