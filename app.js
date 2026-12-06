(() => {
  'use strict';
  const rubric = globalThis.MEDIUM_RUBRIC;
  const core = globalThis.MediumCore;
  const key = 'mein-medium-bewertung-v1';
  const cloud = globalThis.MEDIUM_CLOUD === true;
  let activeRevision = 0, busy = false;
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
      activeRevision = Number.isSafeInteger(parsed.cloudRevision) ? parsed.cloudRevision : 0;
    }
  } catch (_) { storageMessage = 'Gespeicherte Daten konnten nicht geladen werden. Bitte eine gesicherte JSON-Datei laden.'; }

  try {
    archive = core.validateArchive(JSON.parse(localStorage.getItem(archiveKey) || '[]'), rubric);
  } catch (_) {
    archiveAvailable = false;
    storageMessage = 'Interne Ablage nicht verfügbar. Bitte aktuelle Bewertung als JSON sichern; das Formular bleibt erhalten.';
  }

  function updateAutomaticFeedback() {
    if (core.ensureAutomaticFeedback(state, rubric)) $('feedback').value = state.feedback;
    $('feedback-source').textContent = state.feedbackMode === 'auto' && state.feedback.trim() ? 'Automatisch aus den Beobachtungen bzw. dem Bewertungsraster erstellt. Du kannst den Text bearbeiten.' : 'Fehlende Rückmeldungen werden automatisch ergänzt. Eigene Formulierungen bleiben erhalten.';
  }
  function save() {
    updateAutomaticFeedback();
    renderCompleteness();
    document.title = state.name.trim() ? core.fileBaseName(state) : screenTitle;
    try {
      localStorage.setItem(key, JSON.stringify({ ...state, archiveId: activeId, cloudRevision: activeRevision }));
      $('save-status').textContent = cloud ? 'Entwurf auf diesem Gerät gespeichert. Für andere Geräte: «In Cloud speichern».' : 'Auf diesem Gerät gespeichert.';
      return true;
    } catch (_) { $('save-status').textContent = 'Lokales Speichern nicht möglich. Bitte die Bewertung als JSON sichern.'; return false; }
  }
  async function cloudRequest(path, options = {}) {
    const response = await fetch(path, { ...options, credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
    if (response.status === 401 || response.status === 403) throw new Error('Anmeldung abgelaufen. Sichere deinen Entwurf als JSON und melde dich nach dem Neuladen erneut an.');
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Cloud-Ablage nicht erreichbar.');
    return body;
  }
  function setBusy(value) {
    busy = value;
    ['archive-save', 'reset', 'cloud-refresh', 'cloud-copy', 'import', 'bulk-pdf'].forEach(id => { $(id).disabled = value; });
    $('archive-list').querySelectorAll('button').forEach(button => { button.disabled = value; });
    document.querySelectorAll('.metadata input, .metadata select, #criteria input, #criteria textarea, #criteria button, #feedback').forEach(input => { input.disabled = value; });
  }
  async function refreshCloud() {
    const automatic = await cloudRequest('/api/rueckmeldungen/ergaenzen', { method: 'POST' });
    if (automatic.diagnostics?.length) console.warn('Automatische Rückmeldung verwendet lokale Zusammenfassung:', automatic.diagnostics.join('; '));
    const entries = await cloudRequest('/api/bewertungen');
    core.validateArchive(entries, rubric);
    archive = entries;
    archiveAvailable = true;
    const remote = archive.find(entry => entry.id === activeId);
    if (remote && remote.revision !== activeRevision) {
      const content = value => JSON.stringify(['name', 'className', 'work', 'medium', 'date', 'scores', 'notes'].map(field => value[field]));
      if (content(state) === content(remote.state) && (!state.feedback.trim() || state.feedbackMode === 'auto' || state.feedback === remote.state.feedback)) {
        replaceCurrent(core.validate(remote.state, rubric), remote.id, remote.revision);
      }
    }
    renderArchive();
    $('cloud-status').textContent = 'Cloud-Ablage geladen. Zugriff nur mit deiner Schuladresse.';
  }
  async function storeInArchive() {
    if (!core.hasContent(state)) return true;
    updateAutomaticFeedback();
    if (cloud) {
      try {
        const id = activeId || crypto.randomUUID();
        const entry = await cloudRequest(`/api/bewertungen/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: core.validate(state, rubric), revision: activeRevision }) });
        state = core.validate(entry.state, rubric);
        $('feedback').value = state.feedback;
        activeId = id; activeRevision = entry.revision;
        archive = [entry, ...archive.filter(item => item.id !== id)];
        renderArchive(); save();
        $('save-status').textContent = 'In Cloudflare gespeichert – auf deinen anderen Geräten verfügbar.';
        $('cloud-status').textContent = `Zuletzt in Cloud gespeichert: ${new Date(entry.updatedAt).toLocaleString('de-CH')}`;
        return true;
      } catch (error) {
        $('save-status').textContent = `Nicht in Cloud gespeichert: ${error.message} Dein Entwurf bleibt geöffnet.`;
        $('cloud-status').textContent = 'Cloud-Speicherung fehlgeschlagen. Entwurf nur auf diesem Gerät.';
        return false;
      }
    }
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
  function replaceCurrent(next, id, revision = 0) {
    core.ensureAutomaticFeedback(next, rubric);
    try {
      localStorage.setItem(key, JSON.stringify({ ...next, archiveId: id, cloudRevision: revision }));
    } catch (_) {
      $('save-status').textContent = 'Speichern fehlgeschlagen. Die aktuelle Bewertung bleibt geöffnet. Bitte als JSON sichern.';
      return false;
    }
    state = next; activeId = id; activeRevision = revision; render();
    return true;
  }
  function renderArchive() {
    if (!cloud && archiveAvailable) {
      let changed = false;
      archive.forEach(entry => { if (core.ensureAutomaticFeedback(entry.state, rubric)) changed = true; });
      if (changed) {
        try { localStorage.setItem(archiveKey, JSON.stringify(archive)); } catch { $('save-status').textContent = 'Lokale Ablage konnte nicht gespeichert werden. Bitte als JSON sichern.'; }
      }
    }
    const list = $('archive-list');
    list.replaceChildren();
    const incomplete = archive.filter(entry => !core.completeness(entry.state, rubric).complete);
    $('archive-count').textContent = `${archive.length} ${cloud ? 'in Cloud gespeichert' : 'lokal gespeichert'} · ${incomplete.length} unvollständig`;
    $('archive-warning').hidden = !incomplete.length;
    $('archive-warning-title').textContent = `${incomplete.length} ${incomplete.length === 1 ? 'Bewertung ist noch unvollständig' : 'Bewertungen sind noch unvollständig'}`;
    $('archive-warning-list').replaceChildren();
    incomplete.forEach(entry => {
      const li = document.createElement('li');
      li.textContent = `${entry.state.name || 'Ohne Namen'}: ${core.completeness(entry.state, rubric).messages.join(' · ')}`;
      $('archive-warning-list').append(li);
    });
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
      const status = core.completeness(entry.state, rubric);
      const info = document.createElement('div');
      info.className = 'archive-entry';
      const badge = document.createElement('span');
      badge.className = `completion-badge ${status.complete ? 'is-complete' : 'is-warning'}`;
      badge.textContent = status.complete ? 'Vollständig' : `Unvollständig · ${status.messages.join(' · ')}`;
      info.append(text, badge);
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = 'Öffnen';
      button.setAttribute('aria-label', `${entry.state.name || 'Bewertung ohne Namen'} aus ${cloud ? 'Cloud-Ablage' : 'interner Ablage'} öffnen`);
      button.addEventListener('click', async () => {
        if (busy) return;
        setBusy(true);
        try {
        if (!await storeInArchive()) return;
        const loaded = archive.find(item => item.id === entry.id);
        if (replaceCurrent(core.validate(loaded.state, rubric), entry.id, loaded.revision || 0)) {
          $('save-status').textContent = cloud ? 'Bewertung aus der Cloud-Ablage geöffnet. Änderungen mit «In Cloud speichern» sichern.' : 'Bewertung aus der internen Ablage geöffnet.';
          $('name').focus();
        }
        } finally { setBusy(false); }
      });
      row.append(info, button); list.append(row);
    });
  }
  function render() {
    core.ensureAutomaticFeedback(state, rubric);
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
        row.id = `item-${ci}-${ii}`;
        row.tabIndex = -1;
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
    updateAutomaticFeedback();
    update();
  }
  function renderCompleteness() {
    const result = core.completeness(state, rubric);
    const begun = core.hasContent(state);
    $('current-completeness').hidden = !begun;
    $('current-completeness').className = `completion-panel ${result.complete ? 'is-complete' : 'is-warning'}`;
    $('current-completeness-title').textContent = result.complete ? 'Bewertung vollständig' : 'Bewertung noch unvollständig';
    $('current-completeness-text').textContent = result.complete ? 'Alle Teilkriterien, Angaben und die Kurzrückmeldung sind vorhanden.' : result.messages.join(' · ');
    $('completion-details').hidden = result.complete;
    const list = $('completion-issues');
    list.replaceChildren();
    const addIssue = (label, target, category) => {
      const li = document.createElement('li'), link = document.createElement('a');
      link.href = `#${target}`;
      link.textContent = label;
      link.addEventListener('click', event => {
        event.preventDefault();
        if (category !== undefined) $(`item-${category.ci}-${category.ii}`).closest('details').open = true;
        $(target).focus();
        $(target).scrollIntoView({ block: 'center' });
      });
      li.append(link); list.append(li);
    };
    result.missingFields.forEach(field => addIssue(`${field.label} ergänzen`, field.id));
    result.openCriteria.forEach(item => addIssue(`${item.category}: ${item.title}`, `item-${item.ci}-${item.ii}`, item));
    rubric.forEach((category, ci) => {
      const card = $(category.id);
      if (!card) return;
      category.items.forEach((_, ii) => {
        $(`item-${ci}-${ii}`).classList.toggle('is-open', begun && state.scores[ci][ii] === null);
      });
    });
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
    renderCompleteness();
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
  function downloadNamed(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function download(content, extension, type) {
    downloadNamed(content, `${core.fileBaseName(state)}.${extension}`, type);
  }
  let pdfLibraries;
  function loadPdfLibraries() {
    if (!pdfLibraries) {
      const load = src => new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error('PDF-Dateien konnten nicht geladen werden. Bitte erneut versuchen.')); };
        document.head.append(script);
      });
      pdfLibraries = (async () => {
        await Promise.all([load('vendor/jspdf.umd.min.js'), load('vendor/fflate.min.js'), load('vendor/pdf-fonts.js'), load('pdf-export.js?v=1')]);
        if (!globalThis.jspdf?.jsPDF || !globalThis.fflate?.zipSync || !globalThis.MEDIUM_PDF_FONTS || !globalThis.MediumPdf) throw new Error('PDF-Export ist nicht verfügbar. Bitte die Seite neu laden.');
      })().catch(error => { pdfLibraries = null; throw error; });
    }
    return pdfLibraries;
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
    updateAutomaticFeedback();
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
    $(id).addEventListener('input', () => { state[id] = $(id).value; if (id === 'feedback') { state.feedbackMode = 'manual'; state.feedbackBasis = ''; state.feedbackEngine = ''; } save(); });
  });
  $('toggle-details').addEventListener('click', () => {
    const details = [...document.querySelectorAll('.criteria-detail')];
    const open = details.some(d => !d.open);
    details.forEach(d => { d.open = open; });
    $('toggle-details').textContent = open ? 'Alle Erläuterungen schliessen' : 'Alle Erläuterungen öffnen';
  });
  function preparePrint() {
    updateAutomaticFeedback();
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
    if (!file || busy) return;
    try {
      if (file.size > 2_000_000) throw new Error('Die Datei ist zu gross (maximal 2 MB).');
      const loaded = core.validate(JSON.parse(await file.text()), rubric);
      if (!await confirmReplace(`Die geladene Datei ersetzt die aktuelle Bewertung. Die aktuelle Bewertung wird zuerst ${cloud ? 'in der Cloud gespeichert' : 'intern abgelegt'}. Jetzt laden?`)) return;
      setBusy(true);
      if (!await storeInArchive() || !replaceCurrent(loaded, null)) return;
      $('save-status').textContent = cloud ? 'Datei als Entwurf geladen. Jetzt «In Cloud speichern» wählen.' : 'Bewertung geladen. Die vorherige Bewertung liegt in der internen Ablage.';
    } catch (error) { $('save-status').textContent = `Laden fehlgeschlagen: ${error.message}`; }
    finally { event.target.value = ''; setBusy(false); }
  });
  async function archiveAction(action) {
    if (busy) return;
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  }
  $('archive-save').addEventListener('click', () => archiveAction(storeInArchive));
  $('reset').addEventListener('click', () => archiveAction(async () => {
    if (!await storeInArchive() || !replaceCurrent(core.empty(rubric), null)) return;
    $('save-status').textContent = 'Bereit für die nächste Bewertung. Die vorherige Bewertung findest du in der Ablage.';
    $('name').focus();
  }));
  $('cloud-refresh').addEventListener('click', () => archiveAction(async () => {
    try { await refreshCloud(); } catch (error) { $('cloud-status').textContent = error.message; }
  }));
  $('bulk-pdf').addEventListener('click', () => archiveAction(async () => {
    try {
      $('bulk-status').textContent = 'PDF-Export wird vorbereitet …';
      await loadPdfLibraries();
      if (!await storeInArchive()) {
        $('bulk-status').textContent = 'Export abgebrochen: Die geöffnete Bewertung konnte nicht gespeichert werden. Bitte den Speicherhinweis beachten.';
        return;
      }
      if (cloud) await refreshCloud();
      else {
        archive = core.validateArchive(JSON.parse(localStorage.getItem(archiveKey) || '[]'), rubric);
        renderArchive();
      }
      const result = await globalThis.MediumPdf.createZip(archive, {
        rubric, core, jsPDF: globalThis.jspdf.jsPDF, fonts: globalThis.MEDIUM_PDF_FONTS,
        zipSync: globalThis.fflate.zipSync,
        onProgress: (done, total) => { $('bulk-status').textContent = `PDFs werden erstellt: ${done} von ${total} …`; }
      });
      const stamp = new Date().toLocaleDateString('sv-SE');
      downloadNamed(result.bytes, `Mein-Medium_Alle-Bewertungen_${stamp}.zip`, 'application/zip');
      $('bulk-status').textContent = `${result.count} einzelne PDFs als ZIP-Datei heruntergeladen. Jeweils der zuletzt gespeicherte Stand${cloud ? ' aus der Cloud' : ' aus der lokalen Ablage'}.`;
    } catch (error) {
      $('bulk-status').textContent = `PDF-Export fehlgeschlagen: ${error.message}`;
    }
  }));
  $('cloud-copy').addEventListener('click', () => archiveAction(async () => {
    const previousId = activeId, previousRevision = activeRevision;
    activeId = null; activeRevision = 0;
    if (!await storeInArchive()) { activeId = previousId; activeRevision = previousRevision; }
  }));
  if (cloud) {
    archive = []; archiveAvailable = false;
    $('archive-heading').textContent = 'Cloud-Ablage';
    $('archive-save').textContent = 'In Cloud speichern';
    $('archive-help').textContent = 'Bewertungen werden geschützt in deinem Cloudflare-Konto gespeichert. Mit deiner Schuladresse kannst du sie auf anderen Geräten öffnen. Klicke nach Änderungen auf «In Cloud speichern». «Speichern & nächste Bewertung» speichert zuerst in der Cloud und leert dann das Formular. Während der Eingabe bleibt ein lokaler Entwurf erhalten.';
    $('cloud-controls').hidden = false;
    $('cloud-link').hidden = true;
    $('privacy-help').textContent = '«Bewertung speichern» lädt eine zusätzliche JSON-Sicherung herunter. Änderungen werden während der Eingabe nur als lokaler Entwurf gesichert. Mit «In Cloud speichern» oder «Speichern & nächste Bewertung» werden sie geschützt in deinem Cloudflare-Konto gespeichert und auf anderen Geräten verfügbar. Zugriff nur nach Anmeldung mit deiner Schuladresse.';
    $('cloud-status').textContent = 'Cloud-Ablage wird geladen …';
  }
  render();
  renderArchive();
  $('save-status').textContent = storageMessage || (cloud ? 'Entwürfe werden lokal gesichert. Für andere Geräte: «In Cloud speichern».' : 'Bereit. Änderungen werden automatisch lokal gespeichert.');
  if (cloud) archiveAction(async () => {
    try { await refreshCloud(); } catch (error) { $('cloud-status').textContent = `Cloud-Ablage nicht geladen: ${error.message}`; }
  });
})();
