const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const load = () => import('../cloudflare/worker.mjs');
function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../cloudflare/schema.sql', `file://${__filename}`), 'utf8'));
  return { prepare(sql) {
    let args = [];
    return { bind(...values) { args = values; return this; }, async run() { const result = db.prepare(sql).run(...args); return { meta: { changes: Number(result.changes) } }; }, async all() { return { results: db.prepare(sql).all(...args) }; } };
  } };
}
const origin = 'https://bewertung.example';
function put(state, revision, extra = {}) {
  return new Request(`${origin}/api/bewertungen/test-id`, { method: 'PUT', headers: { Origin: origin, 'Content-Type': 'application/json', ...extra }, body: JSON.stringify({ state, revision }) });
}
test('Cloud-Speicherung erhält Daten; veraltete Geräte überschreiben nichts', async () => {
  const { handleApi } = await load();
  const env = { DB: database() };
  const state = globalThis.MediumCore.empty(globalThis.MEDIUM_RUBRIC);
  state.name = 'Testperson'; state.feedback = 'Kurzrückmeldung'; state.scores[0][0] = 0.5;
  let response = await handleApi(put(state, 0), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).revision, 1);
  const otherDevice = structuredClone(state); otherDevice.feedback = 'Auf Gerät B ergänzt';
  response = await handleApi(put(otherDevice, 1), env);
  assert.equal((await response.json()).revision, 2);
  assert.equal((await handleApi(put(state, 1), env)).status, 409);
  assert.equal((await handleApi(put(state, 0), env)).status, 409);
  const list = await (await handleApi(new Request(`${origin}/api/bewertungen`), env)).json();
  assert.deepEqual(list[0].state, otherDevice);
  assert.equal(list[0].revision, 2);
  assert.equal(list.length, 1);
});
test('API weist fremde Anfragequellen und ungültige Bewertungen zurück', async () => {
  const { handleApi } = await load();
  const env = { DB: database() };
  const state = globalThis.MediumCore.empty(globalThis.MEDIUM_RUBRIC);
  assert.equal((await handleApi(put(state, 0, { Origin: 'https://fremd.example' }), env)).status, 403);
  state.scores[0][0] = 2;
  assert.equal((await handleApi(put(state, 0), env)).status, 400);
  const list = await (await handleApi(new Request(`${origin}/api/bewertungen`), env)).json();
  assert.equal(list.length, 0);
});
test('Ohne gültige Access-Anmeldung sind weder Daten noch App erreichbar', async () => {
  const { default: worker, authenticate } = await load();
  const env = { ACCESS_TEAM_DOMAIN: 'test.cloudflareaccess.com', ACCESS_AUD: 'test-audience', ALLOWED_EMAIL: 'lehrperson@example.com' };
  for (const path of ['/', '/api/bewertungen', '/cloud-config.js']) assert.equal((await worker.fetch(new Request(origin + path), env)).status, 401);
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', pair.publicKey), kid: 'test-key' };
  const fetchKeys = async () => new Response(JSON.stringify({ keys: [jwk] }));
  const encode = input => Buffer.from(JSON.stringify(input)).toString('base64url');
  async function signed(overrides = {}) {
    const claims = { iss: 'https://test.cloudflareaccess.com', aud: ['test-audience'], email: 'lehrperson@example.com', exp: Date.now() / 1000 + 100, ...overrides };
    const message = `${encode({ alg: 'RS256', kid: 'test-key' })}.${encode(claims)}`;
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(message));
    return `${message}.${Buffer.from(signature).toString('base64url')}`;
  }
  const request = token => new Request(origin, { headers: { 'Cf-Access-Jwt-Assertion': token } });
  assert.equal(await authenticate(request(await signed()), env, fetchKeys), true);
  for (const claims of [{ exp: 1 }, { email: 'fremd@example.com' }, { aud: ['anderes-tool'] }, { iss: 'https://fremd.example' }, { nbf: Date.now() / 1000 + 1000 }]) assert.equal(await authenticate(request(await signed(claims)), env, fetchKeys), false);
  const tampered = (await signed()).split('.'); tampered[1] = encode({ email: 'lehrperson@example.com' });
  assert.equal(await authenticate(request(tampered.join('.')), env, fetchKeys), false);
});

test('Cloud ergänzt fehlende Rückmeldungen einmalig und bewahrt eigene Texte', async () => {
  const { handleApi } = await load();
  let calls = 0;
  const env = { DB: database(), AI: { async run(model, input) {
    calls++;
    assert.match(input.messages[0].content, /Erfinde keine Beobachtungen/);
    return { response: 'Erkläre an einer konkreten Szene, warum die Figur ein Vorbild für dich ist. Gib die Aufnahme als MP3 ab.' };
  } } };
  const state = globalThis.MediumCore.empty(globalThis.MEDIUM_RUBRIC);
  state.name = 'Testperson'; state.notes[1] = 'Inwiefern ist die Figur ein Vorbild?'; state.notes[10] = 'mov statt mp3';
  const saved = await (await handleApi(put(state, 0), env)).json();
  assert.equal(saved.state.feedbackEngine, 'cloud');
  assert.match(saved.state.feedback, /MP3/);
  assert.deepEqual(saved.state.scores, state.scores);
  assert.deepEqual(saved.state.notes, state.notes);
  assert.equal(calls, 1);
  const sync = () => handleApi(new Request(`${origin}/api/rueckmeldungen/ergaenzen`, { method: 'POST', headers: { Origin: origin } }), env);
  assert.equal((await (await sync()).json()).updated, 0);
  assert.equal(calls, 1);
  saved.state.feedback = 'Eigene Rückmeldung'; saved.state.feedbackMode = 'manual';
  const updated = await (await handleApi(put(saved.state, saved.revision), env)).json();
  assert.equal(updated.state.feedback, 'Eigene Rückmeldung');
  assert.equal(calls, 1);
  assert.equal((await (await sync()).json()).updated, 0);
});
test('Bei KI-Ausfall bleibt eine belegte automatische Zusammenfassung erhalten', async () => {
  const { automaticFeedback } = await load();
  const state = MediumCore.empty(MEDIUM_RUBRIC); state.notes[10] = 'MP4 statt MP3';
  await automaticFeedback(state, { AI: { async run() { throw new Error('Nicht erreichbar'); } } });
  assert.match(state.feedback, /MP4 statt MP3/);
  assert.equal(state.feedbackEngine, 'local');
});

test('Auch ältere leere Cloud-Einträge werden beim Laden automatisch ergänzt', async () => {
  const { handleApi } = await load();
  const env = { DB: database(), AI: { async run() { return { choices: [{ message: { content: 'Erläutere genauer, warum die Figur für dich ein Vorbild ist. Gib die Aufnahme als MP3 ab.' } }] }; } } };
  const state = MediumCore.empty(MEDIUM_RUBRIC); state.notes[1] = 'Romanfigur als Vorbild konkreter erklären.';
  await env.DB.prepare('INSERT INTO mein_medium_assessments (id, data, revision, updated_at) VALUES (?, ?, 1, ?)').bind('legacy', JSON.stringify(state), '2026-12-06').run();
  const response = await handleApi(new Request(`${origin}/api/rueckmeldungen/ergaenzen`, { method: 'POST', headers: { Origin: origin } }), env);
  assert.equal((await response.json()).updated, 1);
  const rows = await (await handleApi(new Request(`${origin}/api/bewertungen`), env)).json();
  assert.equal(rows[0].revision, 2);
  assert.equal(rows[0].state.feedbackEngine, 'cloud');
  assert.match(rows[0].state.feedback, /MP3/);
  assert.deepEqual(rows[0].state.scores, state.scores);
});

test('Formatkorrekturen sind eindeutig; abgeschlossene Bewertungen sind nicht vorläufig', async () => {
  const { automaticFeedback } = await load();
  const state = MediumCore.empty(MEDIUM_RUBRIC);
  state.scores = MEDIUM_RUBRIC.map(c => c.items.map(() => 1));
  state.notes[10] = 'mov statt mp3';
  await automaticFeedback(state, { AI: { async run() { return { response: 'Erkläre die persönliche Bedeutung konkreter. Nutze MOV statt MP3. Die Rückmeldung ist vorläufig, weil keine Stärken genannt wurden.' }; } } });
  assert.match(state.feedback, /als MP3 statt als MOV/);
  assert.doesNotMatch(state.feedback, /Nutze MOV|vorläufig/);
  assert.equal(state.feedbackEngine, 'cloud');
});
