import fs from 'node:fs';
import assert from 'node:assert/strict';
const source = fs.readFileSync('app/engine.js', 'utf8');
for (const [fragment, message] of [
  ['aria-modal="true" aria-labelledby="', 'dialogs expose modal semantics and a programmatic title'],
  [`titleId + '">`, 'dialog heading is referenced by aria-labelledby'],
  ["(k === 'Tab' || k === 9) && modals.length", 'Tab navigation is constrained while a modal is open'],
  ['ev.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))', 'Shift+Tab wraps to the last dialog control'],
  ['!ev.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))', 'Tab wraps to the first dialog control'],
  ['m.prev.focus()', 'focus returns to the invoking control when the dialog closes']
]) assert.ok(source.includes(fragment), message);
console.log('app modal accessibility contracts passed');
