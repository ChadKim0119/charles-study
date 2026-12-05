// 그림 메타·이미지: GET 목록, POST 저장(메타 + o/f/t base64), PATCH 메타, DELETE ?id=
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'not configured' });
  if (!L.isAuthed(req)) return L.send(res, 401, { error: 'family code needed' });
  try {
    if (req.method === 'GET') return L.send(res, 200, await L.rpc('list'));
    if (req.method === 'DELETE') { const { id } = L.query(req); if (!id) return L.send(res, 400, { error: 'id' }); return L.send(res, 200, await L.rpc('delete', { id })); }
    const b = await L.body(req);
    if (!b.meta || !b.meta.id || !/^[a-z0-9]{6,40}$/i.test(b.meta.id)) return L.send(res, 400, { error: 'meta' });
    if (req.method === 'PATCH') return L.send(res, 200, await L.rpc('meta', { meta: b.meta }));
    if (req.method === 'POST') { const a = { meta: b.meta }; for (const k of ['o', 'f', 't']) if (typeof b[k] === 'string' && b[k]) a[k] = b[k]; return L.send(res, 200, await L.rpc('put', a)); }
    return L.send(res, 405, { error: 'method' });
  } catch (e) { return L.send(res, 500, { error: 'server' }); }
};
