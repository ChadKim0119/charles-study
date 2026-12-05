// 학습 기록 문서 하나: GET {doc, v}, PUT {doc, base} — base가 다르면 {ok:false, doc, v}를 돌려줘 기기에서 합침
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'not configured' });
  if (!L.isAuthed(req)) return L.send(res, 401, { error: 'family code needed' });
  try {
    if (req.method === 'GET') return L.send(res, 200, await L.rpc('state_get'));
    if (req.method === 'PUT') {
      const b = await L.body(req);
      if (!b.doc || typeof b.doc !== 'object' || !Array.isArray(b.doc.sets)) return L.send(res, 400, { error: 'doc' });
      if (JSON.stringify(b.doc).length > 3_000_000) return L.send(res, 413, { error: 'too big' });
      return L.send(res, 200, await L.rpc('state_put', { doc: b.doc, base: Number(b.base) || 0 }));
    }
    return L.send(res, 405, { error: 'method' });
  } catch (e) { return L.send(res, 500, { error: 'server' }); }
};
