import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { webcrypto } from "node:crypto";
import { sha256LocalPdf, compareSha256, LocalPdfError, PDF_MAX_BYTES } from "../src/local-pdf.mjs";

const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const program = app.split("// Calculadora de integridad local:")[1]
  .split("// Formato ilustrativo local:")[0].replace(/^.*?\n/, "");

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const digest = bytes => sha256LocalPdf(bytes, webcrypto);
const bytes = name => new TextEncoder().encode("%PDF-1.4\nCaso sintético " + name);
function file(buffer, read = async () => buffer.buffer) {
  return { size: buffer.length, arrayBuffer: read };
}
function setup(hash = digest) {
  const fields = new Map();
  const get = id => {
    if (!fields.has(id)) {
      fields.set(id, {
        files: [], textContent: "", disabled: false, attributes: {}, handlers: {},
        addEventListener(name, action) { this.handlers[name] = action; },
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute(name) { delete this.attributes[name]; },
        set value(next) { this._value = next; if (next === "") this.files = []; },
        get value() { return this._value; }
      });
    }
    return fields.get(id);
  };
  runInNewContext(program, {
    document: { getElementById: get },
    sha256LocalPdf: hash, Uint8Array, compareSha256, LocalPdfError, PDF_MAX_BYTES
  });
  const input = get("pdf-local"), calculate = get("pdf-hash"), compare = get("hash-compare");
  const output = get("hash-result"), status = get("hash-status");
  const pick = selected => {
    input.files = selected ? [selected] : [];
    input.handlers.change();
  };
  const verifyComparison = expected => {
    get("hash-expected").value = expected;
    get("hash-compare-form").handlers.submit({ preventDefault() {} });
    return get("hash-compare-status").textContent;
  };
  return { input, calculate, compare, output, status, pick, verifyComparison };
}

test("a finished read must not replace or clear a newer selection", async () => {
  const ui = setup(), slow = deferred(), a = bytes("A"), b = bytes("B"), selected = file(b);
  ui.pick(file(a, () => slow.promise));
  const earlier = ui.calculate.handlers.click();
  assert.equal(ui.calculate.disabled, true);
  ui.pick(selected);
  slow.resolve(a.buffer);
  await earlier;
  assert.equal(ui.output.textContent, "Sin cálculo");
  assert.equal(ui.compare.disabled, true);
  assert.equal(ui.input.files[0], selected);
  await ui.calculate.handlers.click();
  assert.equal(ui.output.textContent, await digest(b));
  assert.equal(ui.compare.disabled, false);
  assert.match(ui.verifyComparison(await digest(b)), /^Huellas iguales/);
  assert.equal(ui.input.files.length, 0);
});

test("a stale read rejection does not remove the latest successful hash", async () => {
  const ui = setup(), slow = deferred(), a = bytes("A"), b = bytes("B");
  ui.pick(file(a, () => slow.promise));
  const earlier = ui.calculate.handlers.click();
  ui.pick(file(b));
  await ui.calculate.handlers.click();
  slow.reject(new Error("Lectura anterior cancelada"));
  await earlier;
  assert.equal(ui.output.textContent, await digest(b));
  assert.equal(ui.compare.disabled, false);
  assert.match(ui.status.textContent, /^Huella calculada/);
});

test("a stale digest after clearing the chooser does not revive the comparison", async () => {
  const waiting = deferred(), entered = deferred();
  const ui = setup(() => { entered.resolve(); return waiting.promise; });
  const a = bytes("A");
  ui.pick(file(a));
  const earlier = ui.calculate.handlers.click();
  await entered.promise;
  ui.pick(null);
  waiting.resolve(await digest(a));
  await earlier;
  assert.equal(ui.output.textContent, "Sin cálculo");
  assert.equal(ui.calculate.disabled, true);
  assert.equal(ui.compare.disabled, true);
  assert.match(ui.status.textContent, /^Selecciona un archivo/);
});

test("the current invalid file still reports its error and releases the file", async () => {
  const ui = setup(), bad = new TextEncoder().encode("No es PDF");
  ui.pick(file(bad));
  await ui.calculate.handlers.click();
  assert.equal(ui.output.textContent, "No disponible");
  assert.match(ui.status.textContent, /cabecera/);
  assert.equal(ui.compare.disabled, true);
  assert.equal(ui.input.files.length, 0);
});
