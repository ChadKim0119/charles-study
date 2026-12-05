// 서버 전용: Supabase charles_api RPC는 API_SECRET(환경변수)로만 호출, 가족 코드는 서명된 쿠키로 확인
const crypto = require('crypto');
const env = k => process.env[k] || '';
const COOKIE = 'cs_family';
const MAX_AGE = 60 * 60 * 24 * 180; // 180일

async function rpc(op, args = {}) {
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/charles_api`, {
    method: 'POST',
    headers: { apikey: env('SUPABASE_KEY'), Authorization: `Bearer ${env('SUPABASE_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: env('API_SECRET'), p_op: op, p_args: args })
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`rpc ${op} ${r.status}`);
  return t ? JSON.parse(t) : null;
}
const hmac = (key, s) => crypto.createHmac('sha256', key).update(s).digest('hex');
const codeHash = code => hmac(env('API_SECRET'), 'family:' + String(code || '').trim().toLowerCase());
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
function cookies(req) { const o = {}; (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); }); return o; }
function isAuthed(req) {
  const v = cookies(req)[COOKIE]; if (!v) return false;
  const [exp, sig] = v.split('.'); if (!exp || !sig || +exp < Date.now()) return false;
  return safeEq(sig, hmac(env('COOKIE_SECRET'), 'ok.' + exp));
}
function setAuthCookie(res) {
  const exp = Date.now() + MAX_AGE * 1000;
  res.setHeader('Set-Cookie', `${COOKIE}=${exp}.${hmac(env('COOKIE_SECRET'), 'ok.' + exp)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`);
}
const clearCookie = res => res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
async function body(req) {
  if (req.body !== undefined && req.body !== null) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  const chunks = []; for await (const c of req) chunks.push(c); const t = Buffer.concat(chunks).toString('utf8'); return t ? JSON.parse(t) : {};
}
const query = req => Object.fromEntries(new URL(req.url, 'http://x').searchParams);
const configured = () => !!(env('SUPABASE_URL') && env('SUPABASE_KEY') && env('API_SECRET') && env('COOKIE_SECRET'));
module.exports = { rpc, codeHash, safeEq, isAuthed, setAuthCookie, clearCookie, send, body, query, configured };
