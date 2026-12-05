(() => {
  'use strict';
  const rubric = globalThis.MEDIUM_RUBRIC;
  const core = globalThis.MediumCore;
  const key = 'mein-medium-bewertung-v1';
  const archiveKey = 'mein-medium-bewertungen-v1';
  const screenTitle = document.title;
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n).toLocaleString('de-CH');
  const gradeText = result => result.assessed ? core.grade(result.points).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—';
  const gradeLabel = result => result.assessed && result.assessed < result.count ? 'Vorläufige Note' : 'Note';
  let state = core.empty(rubric);
  let storageMessage = '';
  let archive = [], activeId = null, archiveAvailable = true;
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = core.validate(parsed, rubric);
      activeId = typeof parsed.archiveId === 'string' ? parsed.archiveId : null;
    }
  } catch (_) { storageMessage = 'Gespeicherte Daten konnten nicht geladen werden. Bitte eine gesicherte JSON-Datei laden.'; }

  try {
    archive = core.validateArchive(JSON.parse(localStorage.getItem(archiveKey) || '[]'), rubric);
  } catch (_) {
    archiveAvailable = false;
    storageMessage = 'Interne Ablage nicht verfügbar. Bitte aktuelle Bewertung als JSON sichern; das Formular bleibt erhalten.';
  }

  function save() {
    document.title = state.name.trim() ? core.fileBaseName(state) : screenTitle;
    try {
      localStorage.setItem(key, JSON.stringify({ ...state, archiveId: activeId }));
      $('save-status').textContent = 'Auf diesem Gerät gespeichert.';
      return true;
    } catch (_) { $('save-status').textContent = 'Lokales Speichern nicht möglich. Bitte die Bewertung als JSON sichern.'; return false; }
  }
  function storeInArchive() {
    if (!core.hasContent(state)) return true;
    try {
      if (!archiveAvailable) throw new Error('Interne Ablage nicht verfügbar.');
      // Read the latest archive to retain entries saved in another tab.
      const latest = core.validateArchive(JSON.parse(localStorage.getItem(archiveKey) || '[]'), rubric);
      const id = activeId || crypto.randomUUID();
      const entry = { id, updatedAt: new Date().toISOString(), state: core.validate(state, rubric) };
      const next = [entry, ...latest.filter(item => item.id !== id)];
      localStorage.setItem(archiveKey, JSON.stringify(next));
      archive = next;
      activeId = id;
      renderArchive();
      save();
      $('save-status').textContent = 'Bewertung in der internen Ablage gespeichert.';
      return true;
    } catch (_) {
      $('save-status').textContent = 'Interne Speicherung fehlgeschlagen. Bitte als JSON sichern. Die aktuelle Bewertung bleibt geöffnet.';
      return false;
    }
  }
  function replaceCurrent(next, id) {
    try {
      localStorage.setItem(key, JSON.stringify({ ...next, archiveId: id }));
    } catch (_) {
      $('save-status').textContent = 'Speichern fehlgeschlagen. Die aktuelle Bewertung bleibt geöffnet. Bitte als JSON sichern.';
      return false;
    }
    state = next; activeId = id; render();
    return true;
  }
  function renderArchive() {
    const list = $('archive-list');
    list.replaceChildren();
    $('archive-count').textContent = `${archive.length} gespeichert`;
    if (!archive.length) {
      const p = document.createElement('p');
      p.textContent = archiveAvailable ? 'Noch keine Bewertungen abgelegt.' : 'Die interne Ablage konnte nicht geladen werden.';
      list.append(p);
    }
    archive.forEach(entry => {
      const row = document.createElement('li');
      const text = document.createElement('span');
      const result = core.totals(entry.state);
      text.textContent = `${entry.state.name || 'Ohne Namen'} · ${entry.state.work || 'Ohne Werktitel'} · ${entry.state.date || 'Ohne Datum'} · ${fmt(result.points)} / 55 · ${gradeLabel(result)} ${gradeText(result)}`;
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = 'Öffnen';
      button.setAttribute('aria-label', `${entry.state.name || 'Bewertung ohne Namen'} aus interner Ablage öffnen`);
      button.addEventListener('click', () => {
        if (!storeInArchive()) return;
        const loaded = archive.find(item => item.id === entry.id);
        if (replaceCurrent(core.validate(loaded.state, rubric), entry.id)) {
          $('save-status').textContent = 'Bewertung aus der internen Ablage geöffnet.';
          $('name').focus();
        }
      });
      row.append(text, button); list.append(row);
    });
  }
  function render() {
    const container = $('criteria');
    container.replaceChildren();
    rubric.forEach((category, ci) => {
      const card = document.createElement('article');
      card.className = 'criterion';
      card.id = category.id;
      // Only trusted, bundled rubric data is inserted as HTML; all imported/user text uses value/textContent.
      card.innerHTML = `<header class="criterion-head"><div><span class="criterion-no">${String(ci + 1).padStart(2, '0')}</span><h3>${category.title}</h3></div><output id="subtotal-${ci}" aria-label="Punkte ${category.title}"></output></header><p class="focus">${category.focus}</p><details class="criteria-detail" open><summary>Teilkriterien und Punkte</summary><div class="items"></div></details><label class="note-label" for="note-${ci}">Beobachtung / Zeitstelle <span>optional</span></label><textarea id="note-${ci}" rows="2" maxlength="20000" placeholder="z. B. 0:42 – konkretes Beispiel …"></textarea>`;
      category.items.forEach(([title, description], ii) => {
        const row = document.createElement('fieldset');
        row.className = 'item';
        row.innerHTML = `<legend>${title}</legend><p id="desc-${ci}-${ii}">${description}</p><div class="rating" role="group" aria-label="${title}"></div><button type="button" class="clear-score" aria-label="${title}: Auswahl aufheben">Offen lassen</button><span class="print-score" id="print-${ci}-${ii}"></span>`;
        [0, 0.5, 1].forEach(value => {
          const label = document.createElement('label');
          const wording = value === 0 ? 'Nicht erfüllt' : value === 0.5 ? 'Teilweise erfüllt' : 'Erfüllt';
          label.innerHTML = `<input type="radio" name="score-${ci}-${ii}" value="${value}" aria-label="${title}: ${wording}, ${fmt(value)} ${value === 1 ? 'Punkt' : 'Punkte'}" aria-describedby="desc-${ci}-${ii}"><span>${value === 0.5 ? '½' : value}</span>`;
          label.querySelector('input').checked = state.scores[ci][ii] === value;
          label.querySelector('input').addEventListener('change', () => { state.scores[ci][ii] = value; update(); save(); });
          row.querySelector('.rating').append(label);
        });
        row.querySelector('.clear-score').addEventListener('click', () => {
          state.scores[ci][ii] = null;
          row.querySelectorAll('input').forEach(input => { input.checked = false; });
          update(); save();
        });
        card.querySelector('.items').append(row);
      });
      const note = card.querySelector('textarea');
      note.value = state.notes[ci];
      note.addEventListener('input', () => { state.notes[ci] = note.value; save(); });
      container.append(card);
    });
    ['name', 'className', 'work', 'medium', 'date', 'feedback'].forEach(id => { $(id).value = state[id]; });
    $('breakdown').replaceChildren();
    rubric.forEach((category, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<a href="#${category.id}">${category.title}</a><span id="breakdown-${i}"></span>`;
      $('breakdown').append(li);
    });
    $('toggle-details').textContent = 'Alle Erläuterungen schliessen';
    update();
  }
  function update() {
    document.title = state.name.trim() ? core.fileBaseName(state) : screenTitle;
    const result = core.totals(state);
    $('total').textContent = fmt(result.points);
    $('grade').textContent = gradeText(result);
    $('grade-label').textContent = gradeLabel(result);
    $('progress').value = result.assessed;
    $('progress-text').textContent = `${result.assessed} von ${result.count} Teilkriterien bewertet`;
    $('summary-heading').textContent = result.assessed === result.count ? 'Gesamtergebnis' : 'Zwischenstand';
    $('completion').textContent = result.assessed === result.count ? `${fmt(Math.round(result.points / 55 * 1000) / 10)} % der möglichen Punkte. Alle Kriterien sind bewertet.` : `${result.count - result.assessed} offen. * markiert vorläufige Bereichssummen.`;
    rubric.forEach((category, ci) => {
      const scores = state.scores[ci];
      const count = scores.filter(x => x !== null).length;
      const total = scores.reduce((a, x) => a + (x ?? 0), 0);
      const text = count ? `${fmt(total)} / 5${count < 5 ? ' *' : ''}` : 'offen';
      $(`subtotal-${ci}`).textContent = text;
      $(`breakdown-${ci}`).textContent = text;
      $(`subtotal-${ci}`).title = count < 5 ? `${5 - count} Teilkriterien offen; vorläufige Summe` : 'Vollständig bewertet';
      category.items.forEach((_, ii) => { $(`print-${ci}-${ii}`).textContent = scores[ii] === null ? 'Offen' : `${fmt(scores[ii])} / 1 Punkt`; });
    });
  }
  function download(content, extension, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${core.fileBaseName(state)}.${extension}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function confirmReplace(message) {
    const dialog = $('confirm-dialog');
    $('confirm-message').textContent = message;
    dialog.returnValue = 'cancel';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'continue'), { once: true });
      dialog.showModal();
    });
  }
  function report() {
    const totals = core.totals(state);
    const lines = ['MEIN MEDIUM · PODCAST-BEURTEILUNG', `Name: ${state.name}`, `Klasse: ${state.className} | Datum: ${state.date}`, `Werk: ${state.work} | Medium: ${state.medium}`, '', `${totals.assessed === totals.count ? 'Gesamtergebnis' : 'Vorläufiger Zwischenstand'}: ${fmt(totals.points)} / 55 Punkte`, `${gradeLabel(totals)}: ${gradeText(totals)} (1 + 5 × Punkte / 55; auf eine Dezimalstelle gerundet)`, `${totals.assessed} / 55 Teilkriterien bewertet; ${totals.count - totals.assessed} offen.`, '', 'Je Teilkriterium: 0 = nicht erfüllt; 0,5 = teilweise erfüllt; 1 = erfüllt. Offen ist nicht 0.'];
    rubric.forEach((category, ci) => {
      lines.push('', `${ci + 1}. ${category.title}`);
      category.items.forEach(([title, description], ii) => lines.push(`  ${state.scores[ci][ii] === null ? 'offen' : fmt(state.scores[ci][ii]) + ' / 1'} · ${title}: ${description}`));
      if (state.notes[ci]) lines.push(`Beobachtung: ${state.notes[ci]}`);
    });
    lines.push('', 'RÜCKMELDUNG', state.feedback || '(Keine Rückmeldung ergänzt.)', '', 'Teilkriterien: Konkretisierungsvorschlag zum Auftrag, keine zusätzlichen Originalvorgaben.', 'Auftrag: https://mein-medium-projektjournal.patrick-fischer.workers.dev/#auftrag');
    return lines.join('\n');
  }
  ['name', 'className', 'work', 'medium', 'date', 'feedback'].forEach(id => {
    $(id).addEventListener('input', () => { state[id] = $(id).value; save(); });
  });
  $('toggle-details').addEventListener('click', () => {
    const details = [...document.querySelectorAll('.criteria-detail')];
    const open = details.some(d => !d.open);
    details.forEach(d => { d.open = open; });
    $('toggle-details').textContent = open ? 'Alle Erläuterungen schliessen' : 'Alle Erläuterungen öffnen';
  });
  function preparePrint() {
    document.title = core.fileBaseName(state);
    const root = $('print-report');
    root.replaceChildren();
    const add = (parent, tag, text, className) => {
      const element = document.createElement(tag);
      element.textContent = text;
      if (className) element.className = className;
      parent.append(element);
      return element;
    };
    const result = core.totals(state);
    add(root, 'h1', 'Mein Medium · Podcast-Beurteilung');
    add(root, 'p', 'Mein Buch, mein Lied, mein Game und ich');
    add(root, 'p', `Name: ${state.name || '—'} · Klasse: ${state.className || '—'} · Datum: ${state.date || '—'}`);
    add(root, 'p', `Werk: ${state.work || '—'} · Medium: ${state.medium || '—'}`);
    add(root, 'h2', `${result.assessed === result.count ? 'Gesamtergebnis' : 'Vorläufiger Zwischenstand'}: ${fmt(result.points)} / 55 Punkte`);
    add(root, 'p', `${gradeLabel(result)}: ${gradeText(result)} · 1 + 5 × Punkte / 55, auf eine Dezimalstelle gerundet.`);
    add(root, 'p', `${result.assessed} von 55 Teilkriterien bewertet · ${result.count - result.assessed} offen. Offen ist nicht 0 Punkte.`);
    add(root, 'p', 'Je Teilkriterium: 0 = nicht erfüllt · ½ = teilweise erfüllt · 1 = erfüllt. Die Teilkriterien konkretisieren das Originalraster als Vorschlag.');
    rubric.forEach((category, ci) => {
      const section = add(root, 'section', '', 'report-category');
      const scores = state.scores[ci];
      const assessed = scores.filter(x => x !== null).length;
      const sum = scores.reduce((a, x) => a + (x ?? 0), 0);
      const points = assessed ? `${fmt(sum)} / 5${assessed < 5 ? ' (vorläufig)' : ''}` : 'offen';
      add(section, 'h2', `${ci + 1}. ${category.title} · ${points}`);
      const table = add(section, 'table', '');
      const tbody = add(table, 'tbody', '');
      category.items.forEach(([title, description], ii) => {
        const row = add(tbody, 'tr', '');
        const content = add(row, 'td', '');
        add(content, 'strong', title);
        add(content, 'p', description);
        add(row, 'td', scores[ii] === null ? 'Offen' : `${fmt(scores[ii])} / 1`, 'report-points');
      });
      if (state.notes[ci]) add(section, 'p', `Beobachtung / Zeitstelle: ${state.notes[ci]}`, 'report-note');
    });
    add(root, 'h2', 'Rückmeldung');
    add(root, 'p', state.feedback || 'Keine Rückmeldung ergänzt.', 'report-note');
    add(root, 'p', 'Auftrag: https://mein-medium-projektjournal.patrick-fischer.workers.dev/#auftrag', 'report-source');
  }
  window.addEventListener('beforeprint', preparePrint);
  window.addEventListener('afterprint', () => {
    $('print-report').replaceChildren();
  });
  $('print').addEventListener('click', () => { preparePrint(); window.print(); });
  $('export').addEventListener('click', () => download(JSON.stringify(state, null, 2), 'json', 'application/json'));
  $('text-export').addEventListener('click', () => download(report(), 'txt', 'text/plain;charset=utf-8'));
  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('Die Datei ist zu gross (maximal 2 MB).');
      const loaded = core.validate(JSON.parse(await file.text()), rubric);
      if (!await confirmReplace('Die geladene Datei ersetzt die aktuelle Bewertung. Die aktuelle Bewertung wird zuerst intern abgelegt. Jetzt laden?')) return;
      if (!storeInArchive() || !replaceCurrent(loaded, null)) return;
      $('save-status').textContent = 'Bewertung geladen. Die vorherige Bewertung liegt in der internen Ablage.';
    } catch (error) { $('save-status').textContent = `Laden fehlgeschlagen: ${error.message}`; }
    finally { event.target.value = ''; }
  });
  $('archive-save').addEventListener('click', storeInArchive);
  $('reset').addEventListener('click', () => {
    if (!storeInArchive() || !replaceCurrent(core.empty(rubric), null)) return;
    $('save-status').textContent = 'Bereit für die nächste Bewertung. Die vorherige Bewertung findest du in der internen Ablage.';
    $('name').focus();
  });
  render();
  renderArchive();
  $('save-status').textContent = storageMessage || 'Bereit. Änderungen werden automatisch lokal gespeichert.';
})();
