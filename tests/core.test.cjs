const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../rubric.js');
require('../core.js');
const rubric = globalThis.MEDIUM_RUBRIC;
const core = globalThis.MediumCore;
test('11 Originalbereiche und genau 55 Teilpunkte', () => {
  assert.equal(rubric.length, 11);
  assert.equal(new Set(rubric.map(c => c.id)).size, 11);
  assert.ok(rubric.every(c => c.items.length === 5));
});
test('Offen ist von bewerteten 0 Punkten unterscheidbar', () => {
  const state = core.empty(rubric);
  assert.deepEqual(core.totals(state), { points: 0, assessed: 0, count: 55 });
  state.scores[0][0] = 0;
  state.scores[0][1] = 0.5;
  state.scores[0][2] = 1;
  assert.deepEqual(core.totals(state), { points: 1.5, assessed: 3, count: 55 });
});
test('Vollständige Bewertung ergibt maximal 55', () => {
  const state = core.empty(rubric);
  state.scores = rubric.map(c => c.items.map(() => 1));
  assert.deepEqual(core.totals(state), { points: 55, assessed: 55, count: 55 });
});
test('Export und Import bewahren halbe Punkte, offene Werte und Notizen', () => {
  const state = core.empty(rubric);
  state.name = 'Testperson'; state.scores[1][2] = 0.5; state.notes[1] = 'Beleg bei 0:42';
  for (const medium of ['', 'Buch', 'Lied', 'Game', 'Film', 'Andere']) {
    state.medium = medium;
    assert.deepEqual(core.validate(JSON.parse(JSON.stringify(state)), rubric), state);
  }
});
test('Ungültiger Import wird vor jeder Änderung abgewiesen', () => {
  for (const invalid of [2, -1, '1', true, 0.25, undefined]) {
    const state = core.empty(rubric); state.scores[0][0] = invalid;
    assert.throws(() => core.validate(state, rubric));
  }
  for (const mutate of [s => s.scores.pop(), s => s.scores[0].pop(), s => s.version = 2, s => s.notes[0] = {}, s => s.medium = 'Ungültiger Wert', s => s.date = 'kein Datum']) {
    const state = core.empty(rubric); mutate(state);
    assert.throws(() => core.validate(state, rubric));
  }
});

test('Notenskala 1–6 und Rundung auf eine Dezimalstelle', () => {
  assert.equal(core.grade(0), 1);
  assert.equal(core.grade(27.5), 3.5);
  assert.equal(core.grade(33), 4);
  assert.equal(core.grade(44), 5);
  assert.equal(core.grade(55), 6);
  assert.equal(core.grade(40), 4.6);
  assert.equal(core.grade(40.5), 4.7);
});

test('Alle Exporte verwenden Schülername und Datum im Dateinamen', () => {
  assert.equal(core.fileBaseName({name:'Livia Arheit',date:'2026-12-03'}), 'Mein-Medium_Livia-Arheit_2026-12-03');
  assert.equal(core.fileBaseName({name:'  Anna  Müller / Meier  ',date:'2026-12-05'}), 'Mein-Medium_Anna-Müller-Meier_2026-12-05');
  assert.equal(core.fileBaseName({name:'   ',date:''}), 'Mein-Medium_ohne-name');
});

test('Interne Ablage erhält unabhängige Bewertungen samt Note und Rückmeldung', () => {
  const first = core.empty(rubric);
  first.name = 'Testperson A'; first.feedback = 'Konkrete Rückmeldung';
  first.scores = rubric.map(c => c.items.map(() => 1));
  first.scores[0][0] = 0.5;
  const second = core.empty(rubric); second.name = 'Testperson B';
  const archive = core.validateArchive(JSON.parse(JSON.stringify([
    { id: 'a', updatedAt: '2026-12-05', state: first },
    { id: 'b', updatedAt: '2026-12-05', state: second }
  ])), rubric);
  assert.deepEqual(archive[0].state, first);
  assert.deepEqual(archive[1].state, second);
  archive[0].state.scores[0][0] = 0;
  assert.equal(first.scores[0][0], 0.5);
  assert.equal(archive[1].state.scores[0][0], null);
  assert.equal(core.grade(core.totals(archive[0].state).points), 5.9);
  assert.throws(() => core.validateArchive([archive[0], archive[0]], rubric));
  assert.throws(() => core.validateArchive({}, rubric));
});
test('Leeres Formular wird nicht abgelegt, bewertete 0 und Notizen schon', () => {
  const state = core.empty(rubric);
  assert.equal(core.hasContent(state), false);
  state.scores[0][0] = 0;
  assert.equal(core.hasContent(state), true);
  state.scores[0][0] = null; state.notes[0] = 'Beobachtung';
  assert.equal(core.hasContent(state), true);
});

test('Vollständigkeit erkennt einzelne offene Kriterien; 0 Punkte sind bewertet', () => {
  const state = core.empty(rubric);
  Object.assign(state, { name: 'Testperson', className: 'KS1', work: 'Testwerk', medium: 'Film', feedback: 'Kurzrückmeldung' });
  state.scores = rubric.map(c => c.items.map(() => 0));
  assert.equal(core.completeness(state, rubric).complete, true);
  state.scores[4][1] = null;
  const result = core.completeness(state, rubric);
  assert.equal(result.complete, false);
  assert.deepEqual(result.openCriteria, [{ ci: 4, ii: 1, title: rubric[4].items[1][0], category: rubric[4].title }]);
  assert.deepEqual(result.messages, ['1 Teilkriterium offen']);
  assert.deepEqual(result.missingFields, []);
});
test('Vollständigkeit nennt fehlende Angaben und Rückmeldung; Beobachtungen bleiben optional', () => {
  const state = core.empty(rubric);
  Object.assign(state, { name: 'Testperson', className: 'KS1', work: 'Testwerk', medium: 'Film', feedback: '   ' });
  state.scores = rubric.map(c => c.items.map(() => 1));
  assert.deepEqual(core.completeness(state, rubric).missingFields, [{ id: 'feedback', label: 'Kurzrückmeldung' }]);
  state.feedback = 'Vorhanden'; state.medium = '';
  assert.deepEqual(core.completeness(state, rubric).missingFields, [{ id: 'medium', label: 'Medium' }]);
  state.medium = 'Andere';
  assert.equal(core.completeness(state, rubric).complete, true);
  assert.ok(state.notes.every(n => n === ''));
});

test('Kurzrückmeldung entsteht automatisch und folgt geänderten Beobachtungen', () => {
  const state = core.empty(rubric);
  assert.equal(core.ensureAutomaticFeedback(state, rubric), false);
  state.scores[0][0] = 1; state.notes[1] = 'Konkreter erklären, warum die Figur ein Vorbild ist.';
  assert.equal(core.ensureAutomaticFeedback(state, rubric), true);
  assert.match(state.feedback, /warum die Figur ein Vorbild ist/);
  assert.match(state.feedback, /vorläufig/);
  assert.equal(state.feedbackMode, 'auto');
  assert.equal(core.ensureAutomaticFeedback(state, rubric), false);
  state.notes[1] = 'Zeige die persönliche Bedeutung an einer konkreten Szene.';
  assert.equal(core.ensureAutomaticFeedback(state, rubric), true);
  assert.match(state.feedback, /konkreten Szene/);
  state.feedback = 'Meine eigene Formulierung'; state.feedbackMode = 'manual';
  state.notes[1] = 'Neue Beobachtung';
  assert.equal(core.ensureAutomaticFeedback(state, rubric), false);
  assert.equal(state.feedback, 'Meine eigene Formulierung');
  assert.deepEqual(core.validate(JSON.parse(JSON.stringify(state)), rubric), state);
});
test('Ohne Notizen ist die Ableitung aus Teilpunkten erkennbar', () => {
  const state = core.empty(rubric); state.scores[0][0] = 0;
  core.ensureAutomaticFeedback(state, rubric);
  assert.match(state.feedback, /keine schriftlichen Beobachtungen/);
  assert.match(state.feedback, /Ein gewähltes Medium/);
  assert.equal(core.validate(state, rubric).feedbackMode, 'auto');
});
