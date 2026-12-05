// 자료 사진·단어 그림(data URL): GET 목록 / GET ?key= / POST {key,data} / DELETE ?prefix=
const L = require('./_lib');
const okKey = k => typeof k === 'string' && /^(mat|word):[\w.:-]{1,120}$/.test(k);
module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'not configured' });
  if (!L.isAuthed(req)) return L.send(res, 401, { error: 'family code needed' });
  try {
    const q = L.query(req);
    if (req.method === 'GET') {
      if (!q.key) return L.send(res, 200, await L.rpc('blob_keys'));
      if (!okKey(q.key)) return L.send(res, 400, { error: 'key' });
      return L.send(res, 200, (await L.rpc('blob_get', { key: q.key })) || {});
    }
    if (req.method === 'DELETE') { if (!q.prefix || !/^(mat|word):[\w.:-]{1,120}$/.test(q.prefix)) return L.send(res, 400, { error: 'prefix' }); return L.send(res, 200, await L.rpc('blob_del', { prefix: q.prefix })); }
    if (req.method === 'POST') {
      const b = await L.body(req);
      if (!okKey(b.key) || typeof b.data !== 'string' || !b.data.startsWith('data:image/') || b.data.length > 4_000_000) return L.send(res, 400, { error: 'data' });
      return L.send(res, 200, await L.rpc('blob_put', { key: b.key, data: b.data }));
    }
    return L.send(res, 405, { error: 'method' });
  } catch (e) { return L.send(res, 500, { error: 'server' }); }
};
