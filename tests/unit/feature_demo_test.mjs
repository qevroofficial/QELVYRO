import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.listeners = {};
    this.className = ''; this.textContent = ''; this.value = ''; this.id = ''; this.parentNode = null;
  }
  append(...nodes) { nodes.forEach(n => this.appendChild(n)); }
  appendChild(node) { node.parentNode = this; this.children.push(node); return node; }
  insertBefore(node, ref) { node.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(node); else this.children.splice(i, 0, node); return node; }
  removeChild(node) { const i = this.children.indexOf(node); if (i >= 0) this.children.splice(i, 1); node.parentNode = null; return node; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(k, fn) { (this.listeners[k] ||= []).push(fn); }
  dispatch(k) { for (const fn of this.listeners[k] || []) fn({ target: this, key: undefined, preventDefault() {} }); }
  querySelector(selector) {
    const match = n => selector[0] === '.' ? n.className.split(/\s+/).includes(selector.slice(1)) : selector[0] === '#' ? n.id === selector.slice(1) : n.tagName.toLowerCase() === selector.toLowerCase();
    const walk = n => { for (const c of n.children) { if (match(c)) return c; const found = walk(c); if (found) return found; } return null; };
    return walk(this);
  }
  get options() { return this.children; }
  get text() { return this.textContent; }
  set text(v) { this.textContent = String(v); }
  get selectedIndex() { return this.children.findIndex(x => x.value === this.value); }
}

const host = new FakeElement('main');
const document = {
  body: { classList: { contains: name => name === 'v-features' } },
  currentScript: null,
  querySelector: selector => selector === 'main' ? host : null,
  createElement: tag => new FakeElement(tag)
};
const source = await readFile(new URL('../../assets/js/v6-demo.js', import.meta.url), 'utf8');
vm.runInNewContext(source, { document, console });

const demo = host.children[0];
assert.equal(demo.className, 'qv-feature-demo');
const grid = demo.children.find(x => x.className === 'qv-feature-demo-grid');
assert.equal(grid.children.length, 9, 'one independent demo section per feature');
const byTitle = title => grid.children.find(c => c.children[0]?.textContent === title);
const byId = (root, id) => { const walk = n => { if (n.id === id) return n; for (const c of n.children) { const f = walk(c); if (f) return f; } return null; }; return walk(root); };
const byText = (root, text) => { const walk = n => { if (n.textContent === text && n.tagName === 'BUTTON') return n; for (const c of n.children) { const f = walk(c); if (f) return f; } return null; }; return walk(root); };

const billing = byTitle('Billing');
byId(billing, 'demo-bill-qty').value = '2'; byId(billing, 'demo-bill-qty').dispatch('input');
assert.equal(billing.children.find(x => x.tagName === 'DL').children[7].textContent, 'Rs 11,540');

const udhaar = byTitle('Udhaar');
byId(udhaar, 'demo-udhaar-paid').value = '6000'; byId(udhaar, 'demo-udhaar-paid').dispatch('input');
assert.equal(udhaar.children.find(x => x.tagName === 'DL').children[5].textContent, 'Rs 1,940');

const inventory = byTitle('Inventory');
byId(inventory, 'demo-stock-sold').value = '5'; byId(inventory, 'demo-stock-sold').dispatch('input');
assert.equal(inventory.children.find(x => x.tagName === 'DL').children[5].textContent, '15 units');

const expenses = byTitle('Expenses');
byId(expenses, 'demo-expense-amount').value = '1000'; byId(expenses, 'demo-expense-amount').dispatch('input');
assert.equal(expenses.children.find(x => x.tagName === 'DL').children[3].textContent, 'Rs 1,000');

const profit = byTitle('Profit');
byId(profit, 'demo-profit-expenses').value = '1000'; byId(profit, 'demo-profit-expenses').dispatch('input');
assert.equal(profit.children.find(x => x.tagName === 'DL').children[7].textContent, 'Rs 740');

const quotation = byTitle('Quotations');
byText(quotation, 'Mark as accepted').dispatch('click');
assert.equal(quotation.children.find(x => x.tagName === 'DL').children[3].textContent, 'Accepted · ready to convert');

const team = byTitle('Team roles');
const role = byId(team, 'demo-team-role'); role.value = 'manager'; role.dispatch('change');
assert.equal(team.children.find(x => x.tagName === 'DL').children[3].textContent, 'Manager');

const backup = byTitle('Backup & export');
byText(backup, 'Preview sample CSV').dispatch('click');
assert.ok(backup.querySelector('.demo-csv'), 'CSV preview opens');
byText(backup, 'Hide sample CSV').dispatch('click');
assert.equal(backup.querySelector('.demo-csv'), null, 'CSV preview closes');

const offline = byTitle('Offline copy');
byText(offline, 'Preview offline state').dispatch('click');
assert.equal(offline.children.find(x => x.tagName === 'DL').children[1].textContent, 'Offline · waiting to sync');

console.log('feature_demo_test: PASS (9 independent previews and 9 interactions checked)');
