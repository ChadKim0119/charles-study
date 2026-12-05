// GET ?id=&k=o|f|t&v= → JPEG (가족 코드 쿠키 필요)
const L = require('./_lib');
module.exports = async (req, res) => {
  if (!L.configured()) return L.send(res, 503, { error: 'not configured' });
  if (!L.isAuthed(req)) return L.send(res, 401, { error: 'family code needed' });
  try {
    const { id, k } = L.query(req);
    if (!id || !['o', 'f', 't'].includes(k)) return L.send(res, 400, { error: 'bad request' });
    const r = await L.rpc('img', { id, kind: k });
    if (!r || !r.data) return L.send(res, 404, { error: 'not found' });
    const buf = Buffer.from(r.data, 'base64');
    res.statusCode = 200; res.setHeader('Content-Type', 'image/jpeg'); res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable'); res.end(buf);
  } catch (e) { return L.send(res, 500, { error: 'server' }); }
};
