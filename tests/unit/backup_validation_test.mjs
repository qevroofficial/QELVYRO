import fs from 'node:fs';
const s = fs.readFileSync(new URL('../../app/engine.js', import.meta.url), 'utf8');
const i = s.indexOf('function validateBackup'), j = s.indexOf('/* ---------- currency change', i);
const colls = ['invoices', 'payments'];
const v = new Function('APP', 'FAMILY', 'COLLS', 'COLL_SINCE', s.slice(i, j) + 'return validateBackup;')({ name: 'Q', schema: 1 }, 'q', colls, {});
const make = id => ({ app: 'Q', kind: 'backup', schemaVersion: 1, data: { settings: {}, invoices: [{ id, lines: [] }], payments: [] } });
const good = v(make('mxyil90e00191zf')).ok, bad = v(make('"><img src=x>')).ok;
console.log('normal id accepted:', good, '| unsafe id rejected:', !bad);
process.exit(good && !bad ? 0 : 1);
