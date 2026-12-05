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
