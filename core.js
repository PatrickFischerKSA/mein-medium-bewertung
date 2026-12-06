(function (root) {
  'use strict';
  const fields = ['name', 'className', 'work', 'medium', 'date', 'feedback'];
  const allowed = [null, 0, 0.5, 1];
  function empty(rubric) {
    return { version: 1, name: '', className: '', work: '', medium: '', date: new Date().toLocaleDateString('sv-SE'), feedback: '', scores: rubric.map(c => c.items.map(() => null)), notes: rubric.map(() => '') };
  }
  function validate(input, rubric) {
    if (!input || input.version !== 1 || !Array.isArray(input.scores) || input.scores.length !== rubric.length || !Array.isArray(input.notes) || input.notes.length !== rubric.length) throw new Error('Die Datei ist keine passende Bewertung (Version 1).');
    const result = empty(rubric);
    for (const f of fields) {
      if (typeof input[f] !== 'string' || input[f].length > 20000) throw new Error('Ungültige oder zu lange Textfelder.');
      result[f] = input[f];
    }
    if (!['', 'Buch', 'Lied', 'Game', 'Film', 'Andere'].includes(input.medium) || (input.date !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(input.date))) throw new Error('Medium oder Datum ist ungültig.');
    result.scores = input.scores.map((row, i) => {
      if (!Array.isArray(row) || row.length !== rubric[i].items.length || row.some(x => !allowed.includes(x))) throw new Error('Ungültige Punkte. Erlaubt sind offen, 0, ½ und 1.');
      return [...row];
    });
    result.notes = input.notes.map(n => {
      if (typeof n !== 'string' || n.length > 20000) throw new Error('Ungültige Notizen.');
      return n;
    });
    return result;
  }
  function totals(state) {
    const values = state.scores.flat();
    return { points: values.reduce((sum, x) => sum + (x ?? 0), 0), assessed: values.filter(x => x !== null).length, count: values.length };
  }
  function grade(points) {
    return Math.round((1 + 5 * points / 55) * 10) / 10;
  }
  function fileBaseName(state) {
    const name = state.name.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'ohne-name';
    return `Mein-Medium_${name}${state.date ? '_' + state.date : ''}`;
  }
  function hasContent(state) {
    return ['name', 'className', 'work', 'medium', 'feedback'].some(f => state[f].trim()) || state.notes.some(n => n.trim()) || totals(state).assessed > 0;
  }
  function validateArchive(input, rubric) {
    if (!Array.isArray(input)) throw new Error('Die interne Ablage ist ungültig.');
    const ids = new Set();
    return input.map(entry => {
      if (!entry || typeof entry.id !== 'string' || !entry.id || ids.has(entry.id) || typeof entry.updatedAt !== 'string') throw new Error('Die interne Ablage ist ungültig.');
      ids.add(entry.id);
      return { id: entry.id, updatedAt: entry.updatedAt, state: validate(entry.state, rubric) };
    });
  }
  function completeness(state, rubric) {
    const openCriteria = [];
    state.scores.forEach((row, ci) => row.forEach((value, ii) => {
      if (value === null) openCriteria.push({ ci, ii, title: rubric[ci].items[ii][0], category: rubric[ci].title });
    }));
    const labels = { name: 'Name', className: 'Klasse', date: 'Datum', work: 'Werktitel', medium: 'Medium', feedback: 'Kurzrückmeldung' };
    const missingFields = Object.entries(labels).filter(([id]) => !state[id].trim()).map(([id, label]) => ({ id, label }));
    const messages = [];
    if (openCriteria.length) messages.push(`${openCriteria.length} ${openCriteria.length === 1 ? 'Teilkriterium offen' : 'Teilkriterien offen'}`);
    if (missingFields.length) messages.push(`Fehlt: ${missingFields.map(field => field.label).join(', ')}`);
    return { complete: !openCriteria.length && !missingFields.length, openCriteria, missingFields, messages };
  }
  root.MediumCore = { empty, validate, totals, grade, fileBaseName, hasContent, validateArchive, completeness };
})(globalThis);
