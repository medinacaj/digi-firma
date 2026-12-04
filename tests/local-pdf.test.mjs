import test from "node:test";
import assert from "node:assert/strict";
import { isPdfHeader, sha256LocalPdf, compareSha256, LocalPdfError, PDF_MAX_BYTES } from "../src/local-pdf.mjs";
import { createHash } from "node:crypto";

const demoBytes = new TextEncoder().encode("%PDF-1.7\n%archivo de prueba, no es un PDF válido\n");
test("SHA-256 local coincide con crypto de Node para mismos bytes", async () => {
  assert.ok(isPdfHeader(demoBytes));
  const expected = createHash("sha256").update(demoBytes).digest("hex");
  const actual = await sha256LocalPdf(demoBytes);
  assert.equal(actual, expected);
  assert.equal(compareSha256(actual, expected.toUpperCase()), true);
  assert.equal(compareSha256(actual, "a".repeat(64)), false);
});
test("se rechazan datos sin cabecera, vacío o tamaño excesivo", async () => {
  assert.equal(isPdfHeader(new TextEncoder().encode("HTML")), false);
  await assert.rejects(() => sha256LocalPdf(new Uint8Array()), LocalPdfError);
  await assert.rejects(() => sha256LocalPdf(new TextEncoder().encode("No PDF")), LocalPdfError);
  const big = new Uint8Array(PDF_MAX_BYTES + 1);
  big.set([37,80,68,70,45], 0);
  await assert.rejects(() => sha256LocalPdf(big), (e) => e.code === "LIMIT");
});
test("los hashes inválidos no se interpretan como comparación correcta", () => {
  assert.throws(() => compareSha256("a".repeat(64), "xyz"), LocalPdfError);
  assert.throws(() => compareSha256("", "a".repeat(64)), LocalPdfError);
});

test("panel DEMO: comparación invalida el resultado anterior al editar", async () => {
  const { readFile } = await import("node:fs/promises");
  const { runInNewContext } = await import("node:vm");
  const html = await readFile(new URL("../app/index.html", import.meta.url), "utf8");
  assert.match(html, /<form id="hash-compare-form"[^>]*>[\s\S]*?<button type="submit" id="hash-compare" disabled>Comparar<\/button>[\s\S]*?<\/form>/);
  const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
  const start = app.indexOf('const pdfLocal =');
  const end = app.indexOf('// Formato ilustrativo local:');
  assert.ok(start > 0 && end > start);
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) {
      const listeners = new Map(), attrs = new Map();
      nodes.set(id, { listeners, attrs, setAttribute: (key, value) => attrs.set(key, value),
        removeAttribute: key => attrs.delete(key),
        fire: (type, event) => listeners.get(type)(event),
        addEventListener: (type, listener) => listeners.set(type, listener) });
    }
    return nodes.get(id);
  };
  runInNewContext(app.slice(start, end), { document:{getElementById:node}, sha256LocalPdf, compareSha256, LocalPdfError, PDF_MAX_BYTES, Uint8Array });
  const file = node("pdf-local"), expected = node("hash-expected"), submit = node("hash-compare-form"), status = node("hash-compare-status");
  file.files = [{size: demoBytes.length, arrayBuffer: async () => demoBytes.buffer}];
  file.fire("change");
  await node("pdf-hash").fire("click");
  let prevented = false;
  const event = { preventDefault: () => { prevented = true; } };
  expected.value = createHash("sha256").update(demoBytes).digest("hex");
  submit.fire("submit", event);
  assert.ok(prevented);
  assert.match(status.textContent, /Huellas iguales/);
  expected.value = "a".repeat(64);
  expected.fire("input");
  assert.match(status.textContent, /resultado actualizado/);
  submit.fire("submit", event);
  assert.match(status.textContent, /Huellas diferentes/);
  expected.value = "x";
  submit.fire("submit", event);
  assert.equal(expected.attrs.get("aria-invalid"), "true");
  expected.fire("input");
  assert.equal(expected.attrs.has("aria-invalid"), false);
});
