import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../../pricing.html', import.meta.url), 'utf8');
const publicJs = await readFile(new URL('../../assets/js/v6-public.js', import.meta.url), 'utf8');
const configJs = await readFile(new URL('../../assets/js/config.js', import.meta.url), 'utf8');
assert.ok(html.indexOf('assets/js/config.js') < html.indexOf('assets/js/qv-core.js'), 'config must load before QVCore initializes');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x => x[1]).find(x => x.includes("var C=QVCore,box=document.getElementById('plans')"));
assert.ok(script, 'pricing catalogue script exists');
assert.match(script,/eq\('is_archived',false\)/,'only active plans are queried');
assert.match(script,/eq\('is_public',true\)/,'hidden plans never appear in public pricing');
assert.match(script,/marketing_features/,'website feature bullets are read from the editable plan catalogue');
assert.match(script,/is_featured/,'featured plan state is read from the catalogue');
assert.match(script,/features/,'included feature flags come from each database plan');
assert.doesNotMatch(configJs,/PLAN_PRICES/,'no static plan price fallback remains in browser config');
assert.match(publicJs,/querySelector\('\.qv-price'\)/,'comparison table reads the price node even when a plan description exists');
assert.match(publicJs,/cell\.scope='col'/,'comparison table plan headings are column headers');
assert.match(publicJs,/Compare plan prices, limits and included features/,'comparison table has an accessible name');

async function render({ rows = [], error = null, client = true } = {}) {
  const box = { innerHTML: '' };
  const query = { select(){return this;}, eq(){return this;}, neq(){return this;}, async order(){return {data:rows,error};} };
  const QVCore = {
    config: { SUPPORT_EMAIL: 'support@example.test' },
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
    client: client ? { from: table => { assert.equal(table,'plans'); return query; } } : null
  };
  const context = { QVCore, window: {}, document: { getElementById: id => id === 'plans' ? box : null } };
  const instrumented = script.replace('(async function(){', 'globalThis.__pricingPromise=(async function(){');
  vm.runInNewContext(instrumented, context);
  await context.__pricingPromise;
  return box.innerHTML;
}

const paid = await render({rows:[{id:'starter',name:'Starter',description:'Small workspace',max_members:5,max_records:1000,features:{multi_user:true,export:false},price_paisa:123450,billing_days:30,sort_order:1}]});
assert.match(paid,/Starter/);
assert.match(paid,/Rs 1,234\.5 \/ 30 days/);
assert.match(paid,/Up to 5 members/);
assert.match(paid,/Up to 1,000 records/);
assert.match(paid,/Team members and invitations/);
assert.doesNotMatch(paid,/Backup and CSV export/,'disabled plan features are not claimed');

const contact = await render({rows:[{id:'enterprise',name:'Enterprise',max_members:null,max_records:null,features:{multi_user:false,export:false},price_paisa:null,billing_days:null}]});
assert.match(contact,/Contact us/);
assert.match(contact,/Unlimited members/);
assert.match(contact,/Unlimited records/);
assert.doesNotMatch(contact,/Team members and invitations|Backup and CSV export/);

const failed = await render({error:new Error('database unavailable')});
assert.match(failed,/Plans are unavailable right now/);
assert.match(failed,/could not load current prices and limits/i);
assert.doesNotMatch(failed,/Starter|Unlimited members/);

const empty = await render({rows:[]});
assert.match(empty,/No paid plans are currently published/);

const disconnected = await render({client:false});
assert.match(disconnected,/pricing service is not connected/i);

console.log('pricing_catalog_test: PASS (config order, DB prices/limits/features, contact state, empty/error/offline states)');
