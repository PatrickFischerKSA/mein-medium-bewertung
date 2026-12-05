import '../rubric.js';
import '../core.js';
const core = globalThis.MediumCore;
const rubric = globalThis.MEDIUM_RUBRIC;
let keyCache;
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const decode = value => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export async function authenticate(request, env, fetchKeys = fetch) {
  try {
    if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ALLOWED_EMAIL) return false;
    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!token || token.length > 20000) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const header = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(decode(parts[1])));
    const now = Date.now() / 1000;
    const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || claims.iss !== issuer || !Number.isFinite(claims.exp) || claims.exp <= now || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now)) || ![claims.aud].flat().includes(env.ACCESS_AUD) || claims.email !== env.ALLOWED_EMAIL) return false;
    if (!keyCache || keyCache.issuer !== issuer || keyCache.until < Date.now() || !keyCache.keys.some(k => k.kid === header.kid)) {
      const response = await fetchKeys(`${issuer}/cdn-cgi/access/certs`);
      if (!response.ok) return false;
      const { keys } = await response.json();
      keyCache = { issuer, keys, until: Date.now() + 300000 };
    }
    const jwk = keyCache.keys.find(k => k.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  } catch { return false; }
}
export async function handleApi(request, env) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({ error: 'Ungültige Anfragequelle.' }, 403);
  if (url.pathname === '/api/bewertungen' && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, data, revision, updated_at FROM mein_medium_assessments ORDER BY updated_at DESC, id').all();
    return json(results.map(row => ({ id: row.id, state: JSON.parse(row.data), revision: row.revision, updatedAt: row.updated_at })));
  }
  const match = url.pathname.match(/^\/api\/bewertungen\/([a-zA-Z0-9_-]{1,100})$/);
  if (!match || request.method !== 'PUT') return json({ error: 'Nicht gefunden.' }, 404);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'JSON erwartet.' }, 415);
  if (Number(request.headers.get('Content-Length')) > 1000000) return json({ error: 'Bewertung zu gross.' }, 413);
  let body;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > 1000000) return json({ error: 'Bewertung zu gross.' }, 413);
    body = JSON.parse(text);
    body.state = core.validate(body.state, rubric);
    if (!Number.isSafeInteger(body.revision) || body.revision < 0) throw new Error();
  } catch { return json({ error: 'Ungültige Bewertung.' }, 400); }
  const id = match[1], updatedAt = new Date().toISOString();
  const data = JSON.stringify(body.state);
  let result;
  if (body.revision === 0) {
    result = await env.DB.prepare('INSERT INTO mein_medium_assessments (id, data, revision, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(id) DO NOTHING').bind(id, data, updatedAt).run();
  } else {
    result = await env.DB.prepare('UPDATE mein_medium_assessments SET data = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?').bind(data, updatedAt, id, body.revision).run();
  }
  if (result.meta.changes !== 1) return json({ error: 'Diese Bewertung wurde auf einem anderen Gerät geändert. Dein Entwurf bleibt erhalten. Lade die Cloud-Liste neu und speichere deinen Entwurf bei Bedarf als separate Bewertung.' }, 409);
  return json({ id, state: body.state, revision: body.revision + 1, updatedAt });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!await authenticate(request, env)) return json({ error: 'Bitte mit deiner Schuladresse über Cloudflare Access anmelden.' }, 401);
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env);
      if (url.pathname === '/cloud-config.js') return new Response('globalThis.MEDIUM_CLOUD = true;', { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' } });
      const asset = await env.ASSETS.fetch(request);
      const response = new Response(asset.body, asset);
      response.headers.set('Cache-Control', 'private, no-store');
      response.headers.set('X-Content-Type-Options', 'nosniff');
      response.headers.set('Referrer-Policy', 'same-origin');
      response.headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
      return response;
    } catch { return json({ error: 'Cloud-Ablage momentan nicht erreichbar. Dein lokaler Entwurf bleibt erhalten.' }, 503); }
  }
};
