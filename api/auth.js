// GET: 상태 { authed, setup }, POST { code, mode: 'login' | 'setup' }, DELETE: 이 기기 연결 끊기
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'not configured' });
  try {
    if (req.method === 'GET') { const f = await L.rpc('family_get'); return L.send(res, 200, { authed: L.isAuthed(req), setup: !f.hash }); }
    if (req.method === 'DELETE') { L.clearCookie(res); return L.send(res, 200, { ok: true }); }
    if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
    const { code, mode } = await L.body(req);
    const c = String(code || '').trim();
    if (c.length < 4 || c.length > 64) return L.send(res, 400, { error: 'Use 4 to 64 letters or numbers.' });
    if (mode === 'setup') {
      const r = await L.rpc('family_set', { hash: L.codeHash(c) });
      if (!r.ok) return L.send(res, 409, { error: 'A family code already exists. Enter it to connect.' });
      L.setAuthCookie(res); return L.send(res, 200, { ok: true });
    }
    const f = await L.rpc('family_get');
    if (!f.hash) return L.send(res, 409, { error: 'No family code yet. Create one first.' });
    if (!L.safeEq(f.hash, L.codeHash(c))) { await new Promise(r => setTimeout(r, 700)); return L.send(res, 401, { error: 'That code is not right. Try again.' }); }
    L.setAuthCookie(res); return L.send(res, 200, { ok: true });
  } catch (e) { return L.send(res, 500, { error: 'server' }); }
};
