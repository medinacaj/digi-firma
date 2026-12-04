import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../assets/site.js', import.meta.url), 'utf8');
const markup = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function exercise() {
  const listeners = {};
  let focused = null;
  const toggle = {
    attributes: { 'aria-expanded': 'false' },
    getAttribute(name) { return this.attributes[name]; },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(name, fn) { listeners['toggle:' + name] = fn; },
    focus() { focused = this; }
  };
  const nav = {
    classList: { toggle() {}, remove() {} },
    addEventListener(name, fn) { listeners['nav:' + name] = fn; }
  };
  const section = { focus(options) { assert.equal(options.preventScroll, true); focused = this; } };
  const nodes = { 'nav-toggle': toggle, 'site-nav': nav, funciones: section, 'copyright-year': {} };
  runInNewContext(source, { document: {
    getElementById(id) { return nodes[id]; },
    addEventListener(name, fn) { listeners['document:' + name] = fn; }
  }});
  return { listeners, toggle, section, focused: () => focused };
}

test('skip link and all public menu sections have programmatically focusable destinations', () => {
  for (const id of ['principal', 'funciones', 'proceso', 'seguridad', 'preguntas']) {
    assert.match(markup, new RegExp('<[^>]+id="' + id + '"[^>]+tabindex="-1"'));
  }
});

test('collapsing the mobile menu on internal activation moves focus to the selected section', () => {
  const { listeners, toggle, section, focused } = exercise();
  listeners['toggle:click']();
  listeners['nav:click']({ target: { closest: () => ({ getAttribute: () => '#funciones' }) }, button: 0 });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(focused(), section);
});

test('Escape returns focus; modified clicks and external navigation do not move focus', () => {
  const { listeners, toggle, focused } = exercise();
  const go = (href, extra = {}) => listeners['nav:click']({
    target: { closest: () => ({ getAttribute: () => href }) }, button: 0, ...extra
  });
  listeners['toggle:click']();
  go('#funciones', { ctrlKey: true });
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(focused(), null);
  listeners['document:keydown']({ key: 'Escape' });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(focused(), toggle);
  listeners['toggle:click']();
  go('./app/');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(focused(), toggle);
});
