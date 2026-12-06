const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../rubric.js'); require('../core.js'); require('../pdf-export.js'); require('../vendor/pdf-fonts.js');
const { jsPDF } = require('../vendor/jspdf.umd.min.js');
const { zipSync, unzipSync } = require('../vendor/fflate.min.js');
const options = { rubric: globalThis.MEDIUM_RUBRIC, core: globalThis.MediumCore, jsPDF, fonts: globalThis.MEDIUM_PDF_FONTS, zipSync };
function entry(id, name = 'Änne Müller') {
  const state = options.core.empty(options.rubric);
  state.name = name; state.date = '2026-12-06'; state.medium = 'Film';
  state.scores[0][0] = 0.5; state.feedback = 'Stärke: klare Leitidee. Nächster Schritt: konkretere Beispiele.';
  return { id, updatedAt: '2026-12-06', state };
}
test('ZIP enthält je Eintrag ein eigenständiges PDF, auch bei gleichen Dateinamen', async () => {
  const entries = [entry('a'), entry('b'), entry('c', 'Max Beispiel')];
  const before = JSON.stringify(entries), progress = [];
  const result = await MediumPdf.createZip(entries, { ...options, onProgress: (done, total) => progress.push([done, total]) });
  assert.equal(result.count, 3);
  const files = unzipSync(result.bytes);
  assert.deepEqual(Object.keys(files), ['Mein-Medium_Änne-Müller_2026-12-06.pdf', 'Mein-Medium_Änne-Müller_2026-12-06_2.pdf', 'Mein-Medium_Max-Beispiel_2026-12-06.pdf']);
  for (const bytes of Object.values(files)) {
    assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), '%PDF-');
    assert.ok(bytes.length > 10000);
  }
  assert.deepEqual(progress, [[1, 3], [2, 3], [3, 3]]);
  assert.equal(JSON.stringify(entries), before);
});
test('Leere oder fehlerhafte Ablage erzeugt keinen unvollständigen Export', async () => {
  await assert.rejects(MediumPdf.createZip([], options), /keine Bewertungen/);
  const invalid = entry('b'); invalid.state.scores[0][0] = 2;
  const progress = [];
  await assert.rejects(MediumPdf.createZip([entry('a'), invalid], { ...options, onProgress: n => progress.push(n) }));
  assert.deepEqual(progress, []);
});
