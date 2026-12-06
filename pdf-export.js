(function (root) {
  'use strict';
  const text = value => String(value).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const fmt = value => Number(value).toLocaleString('de-CH');
  function createPdf(state, rubric, core, jsPDF, fonts) {
    state = core.validate(state, rubric);
    const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
    for (const style of ['normal', 'bold']) {
      doc.addFileToVFS(`Medium-${style}.ttf`, fonts[style]);
      doc.addFont(`Medium-${style}.ttf`, 'Medium', style);
    }
    doc.setProperties({ title: `Podcast-Beurteilung - ${state.name || 'Ohne Namen'}`, author: 'Mein Medium', subject: state.work });
    const left = 16, right = 194, bottom = 277, width = right - left;
    let y = 19;
    function page() { doc.addPage(); y = 19; }
    function ensure(height) { if (y + height > bottom) page(); }
    function lines(value, size, style, maxWidth) {
      doc.setFont('Medium', style); doc.setFontSize(size);
      return doc.splitTextToSize(text(value), maxWidth);
    }
    function paragraph(value, { size = 9, style = 'normal', color = [30, 44, 38], after = 2, maxWidth = width, x = left } = {}) {
      const wrapped = lines(value, size, style, maxWidth);
      const step = size * 0.352778 * 1.4;
      doc.setTextColor(...color);
      for (const line of wrapped) {
        ensure(step);
        doc.setFont('Medium', style); doc.setFontSize(size); doc.setTextColor(...color);
        doc.text(line, x, y);
        y += step;
      }
      y += after;
    }
    function heading(value) {
      const height = lines(value, 11, 'bold', width).length * 5.5;
      ensure(height + 38);
      y += 3;
      paragraph(value, { size: 11, style: 'bold', color: [23, 59, 51], after: 3 });
    }
    paragraph('MEIN MEDIUM', { size: 9, style: 'bold', color: [94, 107, 100], after: 3 });
    paragraph('Podcast-Beurteilung', { size: 21, style: 'bold', after: 5 });
    paragraph(`Name: ${state.name || '—'}`, { size: 11, style: 'bold' });
    paragraph(`Klasse: ${state.className || '—'}    Datum: ${state.date || '—'}`);
    paragraph(`Werk: ${state.work || '—'}    Medium: ${state.medium || '—'}`, { after: 4 });
    const result = core.totals(state);
    const grade = result.assessed ? core.grade(result.points).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—';
    paragraph(`${result.assessed === result.count ? 'Gesamtergebnis' : 'Zwischenstand'}: ${fmt(result.points)} / 55 Punkte`, { size: 14, style: 'bold' });
    paragraph(`${result.assessed && result.assessed < result.count ? 'Vorläufige Note' : 'Note'}: ${grade}`, { size: 14, style: 'bold', after: 3 });
    paragraph('Notenskala 1–6: 1 + 5 × Punkte / 55, auf eine Dezimalstelle gerundet.', { size: 8 });
    paragraph(`${result.assessed} von 55 Teilkriterien bewertet; ${result.count - result.assessed} offen. Offen ist nicht 0 Punkte.`, { size: 8 });
    paragraph('Je Teilkriterium: 0 = nicht erfüllt; ½ = teilweise erfüllt; 1 = erfüllt.', { size: 8, after: 3 });
    rubric.forEach((category, ci) => {
      const scores = state.scores[ci];
      const assessed = scores.filter(v => v !== null).length;
      const sum = scores.reduce((total, v) => total + (v ?? 0), 0);
      heading(`${ci + 1}. ${category.title} · ${assessed ? `${fmt(sum)} / 5${assessed < 5 ? ' (vorläufig)' : ''}` : 'offen'}`);
      category.items.forEach(([title, description], ii) => {
        const contentWidth = width - 24;
        const titleLines = lines(title, 9, 'bold', contentWidth);
        const descriptionLines = lines(description, 8, 'normal', contentWidth);
        const height = titleLines.length * 4.45 + descriptionLines.length * 3.96 + 5;
        ensure(height);
        doc.setDrawColor(210, 216, 209); doc.setLineWidth(0.2); doc.line(left, y - 2, right, y - 2);
        doc.setFont('Medium', 'normal'); doc.setFontSize(9); doc.setTextColor(23, 59, 51);
        doc.text(scores[ii] === null ? 'Offen' : `${fmt(scores[ii])} / 1`, right, y, { align: 'right' });
        paragraph(title, { style: 'bold', maxWidth: contentWidth, after: 0.5 });
        paragraph(description, { size: 8, maxWidth: contentWidth, color: [80, 90, 83], after: 3 });
      });
      if (state.notes[ci]) {
        ensure(13);
        paragraph('Beobachtung / Zeitstelle', { size: 8, style: 'bold', after: 1 });
        paragraph(state.notes[ci]);
      }
    });
    heading('Kurzrückmeldung');
    paragraph(state.feedback || 'Keine Rückmeldung ergänzt.', { size: 10, after: 5 });
    paragraph('Die Teilkriterien konkretisieren das Originalraster als Vorschlag.', { size: 7 });
    paragraph('Auftrag: mein-medium-projektjournal.patrick-fischer.workers.dev/#auftrag', { size: 7 });
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i); doc.setFont('Medium', 'normal'); doc.setFontSize(7); doc.setTextColor(94, 107, 100);
      doc.text(`Mein Medium · Seite ${i} / ${pages}`, right, 287, { align: 'right' });
    }
    return new Uint8Array(doc.output('arraybuffer'));
  }
  async function createZip(entries, { rubric, core, jsPDF, fonts, zipSync, onProgress = () => {} }) {
    entries = core.validateArchive(entries, rubric);
    if (!entries.length) throw new Error('Es sind noch keine Bewertungen gespeichert.');
    const files = Object.create(null), used = new Set();
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const base = core.fileBaseName(entry.state);
      let filename = `${base}.pdf`, suffix = 2;
      while (used.has(filename.normalize('NFC').toLowerCase())) filename = `${base}_${suffix++}.pdf`;
      used.add(filename.normalize('NFC').toLowerCase());
      files[filename] = createPdf(entry.state, rubric, core, jsPDF, fonts);
      onProgress(i + 1, entries.length);
      // Give the browser a chance to paint progress and remain responsive.
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    return { bytes: zipSync(files, { level: 0 }), count: entries.length };
  }
  root.MediumPdf = { createPdf, createZip };
})(globalThis);
