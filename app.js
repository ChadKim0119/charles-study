/* 철수의 공부방 — app.js (바닐라 JS, 브라우저 저장) */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const KEY = 'chulsu-study';

/* ---------------- 저장 ---------------- */
function fresh() {
  const seed = structuredClone(window.SEED_SET);
  const stats = {};
  const r = seed.sheetResult;
  seed.words.forEach(w => stats[w.id] = { right: 0, wrong: 0, known: false, review: false });
  r.wrong.forEach(id => { stats[id].wrong = 1; stats[id].review = true; });
  r.star.forEach(id => stats[id].review = true);
  return {
    v: 1, name: 'Charles', sets: [seed], active: seed.id,
    stats: { [seed.id]: stats }, log: [], sentences: {}, materials: [{
      id: 'm-seed', title: 'Vocabulary Study Guide', kind: 'Worksheet', date: seed.date, setId: seed.id,
      memo: 'Section 1 Match the Meaning 18/20 (precise and exactly swapped), Section 2 Fill in the Blank: 4 starred, 2 not checked, Section 3 Making Sentences not started', photos: 0 }],
    days: [], stars: 0, works: [],
    settings: { theme: (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'night' : 'day', size: 'm', rate: 0.85, motion: 'on', picFirst: false, korean: false }
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (S && S.name === '철수') S.name = 'Charles';
if (S && S.settings && S.settings.korean === undefined) S.settings.korean = false;
if (!S || !S.sets) { S = fresh(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function stampStats() { // 단어별 기록이 바뀐 시각(t) — 기기끼리 합칠 때 더 최근 것이 이김
  const h = (S._sh ||= {}), now = Date.now();
  for (const [sid, m] of Object.entries(S.stats || {})) for (const [wid, x] of Object.entries(m)) {
    const k = sid + ':' + wid, v = `${x.right | 0},${x.wrong | 0},${+!!x.known},${+!!x.review}`;
    if (h[k] === undefined && v === '0,0,0,0') continue; if (h[k] !== v) { if (h[k] !== undefined || v !== '0,0,0,0') x.t = now; h[k] = v; }
  }
}
const DEV = (() => { let d = localStorage.getItem('charles-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); try { localStorage.setItem('charles-dev', d); } catch (e) {} } return d; })();
if (!S.starsBy) S.starsBy = { [DEV]: S.stars || 0 }; // 별은 기기별로 세고 합계를 보여 줌(동시에 모아도 안 사라짐)
const save = (quiet) => { if (!quiet) { S.u = Date.now(); stampStats(); } try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Not enough storage space'); } if (!quiet && window.__syncKick) window.__syncKick(); };
const set = () => S.sets.find(x => x.id === S.active) || S.sets[0];
const words = () => set().words;
const W = id => words().find(w => w.id === id);
const st = id => { const m = (S.stats[set().id] ||= {}); return (m[id] ||= { right: 0, wrong: 0, known: false, review: false }); };
const weak = id => { const s = st(id); return s.review || s.wrong > s.right; };
const sentKey = id => `${set().id}:${id}`;
const setSent = (id, v) => { const k = sentKey(id); if ((S.sentences[k] || '') === v) return; S.sentences[k] = v; (S.sentT ||= {})[k] = Date.now(); };
const tomb = (kind, id) => { ((S.del ||= {})[kind] ||= {})[id] = Date.now(); };
function studied() {
  const t = today(); if (!S.days.includes(t)) { S.days.push(t); S.days = S.days.slice(-400); } save(); paintTop();
}
function streak() {
  const ds = new Set(S.days); let n = 0; const d = new Date();
  if (!ds.has(today())) d.setDate(d.getDate() - 1);
  for (;;) { const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; if (ds.has(k)) { n++; d.setDate(d.getDate() - 1); } else break; }
  return n;
}

/* ---------------- 사진 저장 (IndexedDB) ---------------- */
const idb = (() => {
  let dbp;
  const db = () => dbp ||= new Promise((res, rej) => { const r = indexedDB.open('chulsu-study', 1); r.onupgradeneeded = () => r.result.createObjectStore('pics'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('pics', mode); const s = t.objectStore('pics'); const q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), put: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)),
    keys: () => tx('readonly', s => s.getAllKeys()) };
})();
function shrink(file, max = 1400) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .82)); };
    img.onerror = rej; img.src = url;
  });
}

/* ---------------- 소리 (읽어주기) ---------------- */
let voice = null;
function pickVoice() { const vs = speechSynthesis.getVoices(); voice = vs.find(v => /Samantha|Google US English|Aria|Jenny/i.test(v.name) && /en/i.test(v.lang)) || vs.find(v => v.lang === 'en-US') || vs.find(v => /^en/i.test(v.lang)) || null; }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text, rate) {
  if (!('speechSynthesis' in window)) return toast('This device cannot read aloud');
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/___/g, 'blank'));
  u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = rate || S.settings.rate; speechSynthesis.speak(u);
}

/* ---------------- 공통 UI ---------------- */
function toast(msg) { $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); $('#live').textContent = msg; setTimeout(() => t.remove(), 2200); }
function burst() {
  if (S.settings.motion === 'off') return;
  const b = document.createElement('div'); b.className = 'burst'; const cs = ['#FFC93C', '#4FA8F7', '#2FC58E', '#FF6F61', '#8B6CF6'];
  for (let i = 0; i < 70; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + 'vw'; p.style.background = pick(cs); p.style.animationDelay = Math.random() * .6 + 's'; b.append(p); }
  document.body.append(b); setTimeout(() => b.remove(), 3200);
}
function addStars(n) { const by = (S.starsBy ||= {}); by[DEV] = (by[DEV] || 0) + n; S.stars = Object.values(by).reduce((a, b) => a + b, 0); save(); paintTop(); }
const posKo = p => p || '';
const KO = (txt, cls = 'ko') => S.settings.korean && txt ? `<p class="${cls}" lang="ko">${esc(txt)}</p>` : '';
const hi = (sentence, w) => esc(sentence).replace('___', `<b>${esc(w)}</b>`);
const sayBtn = (text, label, rate) => `<button type="button" class="say" data-say="${esc(text)}"${rate ? ` data-rate="${rate}"` : ''} aria-label="${esc(label)}"><span aria-hidden="true">🔊</span></button>`;
const line = (html, text, label, cls = '') => `<p class="line ${cls}"><span>${html}</span>${sayBtn(text, label)}</p>`;
/* 학습 화면 공통 틀: 위 머리(위치) → 본문(할 일·작업) → 아래 행동 띠(결과 + 오른쪽 아래 다음) */
const pageHead = (title, desc, action = '') => `<header class="page-head"><div><h1>${title}</h1>${desc ? `<p class="muted">${desc}</p>` : ''}</div>${action ? `<div class="ph-a">${action}</div>` : ''}</header>`;
const secHead = (id, title, action = '') => `<div class="sec-head"><h2 id="${id}">${title}</h2>${action}</div>`;
const taskHead = (left, center, right) => `<div class="task-head"><div class="th-l">${left}</div><div class="th-c">${center}</div><div class="th-r">${right}</div></div>`;
function actionBar(el, { msg = '', state = '', left = '', right = '' } = {}) {
  const ab = $('#ab', el) || el; ab.className = 'actionbar ' + state;
  ab.innerHTML = `<div class="ab-l">${left}</div><div class="ab-msg" role="status">${msg}</div><div class="ab-r">${right}</div>`;
}

/* 그림 장면 그리기 */
function sceneHTML(id, opts = {}) {
  const custom = S.customPic && S.customPic[`${set().id}:${id}`];
  const sc = window.SCENES[id];
  if (custom || !sc) {
    if (custom) return `<div class="scene ${opts.nocap ? 'nocap' : ''}" data-pic="${esc(set().id)}:${esc(id)}" role="img" aria-label="Picture hint"><div class="bg-room" style="position:absolute;inset:0"></div></div>`;
    const w = W(id); return `<div class="scene bg-table" role="img" aria-label="No picture"><div class="it" style="left:50%;top:44%;font-size:14cqw"><span>🖼️</span></div><div class="cap">${esc(w ? w.def : '')} — add a picture in “Add Materials”</div></div>`;
  }
  const parts = sc.items.map(it => {
    const st = [`left:${it.x ?? 50}%`, `top:${it.y ?? 50}%`]; if (it.s) st.push(`font-size:${it.s}cqw`);
    if (it.d) st.push(`animation-delay:${it.d}s`); if (it.dur) st.push(`--dur:${it.dur}s`, `animation-duration:${it.dur}s`);
    const cls = ['it', it.a ? 'a-' + it.a : '', it.f ? 'f-' + it.f : '', it.fl ? 'fl' : ''].join(' ');
    const inner = it.d ? ` style="animation-delay:${it.d}s${it.dur ? `;animation-duration:${it.dur}s` : ''}"` : (it.dur ? ` style="animation-duration:${it.dur}s"` : '');
    if (it.t) return `<div class="bub ${it.a ? 'a-' + it.a : ''}" style="${st.join(';')};font-size:max(13px,${it.s || 3.5}cqw)">${esc(it.t)}</div>`;
    if (it.k) return shape(it);
    return `<div class="${cls}" style="${st.join(';')}"><span${inner}>${it.e}</span></div>`;
  }).join('');
  return `<div class="scene bg-${sc.bg} ${opts.nocap ? 'nocap' : ''}" role="img" aria-label="${esc(opts.nocap ? 'Picture hint' : sc.cap)}">${parts}<div class="cap" aria-hidden="true">${esc(sc.cap)}</div></div>`;
}
function shape(it) {
  if (it.k === 'confetti') { let s = ''; const cs = ['#FFC93C', '#4FA8F7', '#2FC58E', '#FF6F61', '#8B6CF6']; for (let i = 0; i < 26; i++) s += `<i style="left:${Math.random() * 100}%;background:${cs[i % 5]};animation-delay:${(Math.random() * 3).toFixed(2)}s"></i>`; return `<div class="k-confetti">${s}</div>`; }
  if (it.k === 'splat') { let s = ''; const cs = ['#4FA8F7', '#4FA8F7', '#8B6CF6', '#FF6F61']; for (let i = 0; i < 22; i++) { const a = (-150 + Math.random() * 160) * Math.PI / 180, r = 6 + Math.random() * 30, z = 1 + Math.random() * 2.6; s += `<i style="left:${40}%;top:${70}%;width:${z}cqw;height:${z}cqw;background:${pick(cs)};--dx:${(Math.cos(a) * r + 14).toFixed(1)}cqw;--dy:${(Math.sin(a) * r * .5 + 4).toFixed(1)}cqw;animation-delay:${(Math.random() * .3).toFixed(2)}s"></i>`; } return `<div class="k-splat">${s}</div>`; }
  return `<div class="k-${it.k}"></div>`;
}
async function hydratePics(root = document) {
  for (const el of $$('[data-pic]', root)) { const url = S.customPic && S.customPic[el.dataset.pic] ? await picGet('word:' + el.dataset.pic) : null; if (url) el.innerHTML = `<img class="photo" src="${url}" alt="Picture hint">`; }
}
const motionBtn = () => { const off = S.settings.motion === 'off'; return `<button type="button" class="motion-btn" data-motion aria-pressed="${off}" aria-label="${off ? 'Play animation' : 'Pause animation'}"><span aria-hidden="true">${off ? '▶' : '⏸'}</span></button>`; };
const sceneBox = (id, opts = {}) => `<div class="scene-box">${sceneHTML(id, opts)}${motionBtn()}</div>`;
function veiled(id, label = 'Show picture hint', opts = {}) {
  if (S.settings.picFirst && !opts.force) return sceneBox(id, opts);
  return `<div class="cover-pic">${sceneBox(id, opts)}<button class="veil" type="button" data-unveil><span><span class="q" aria-hidden="true">🖼️</span><br>${esc(label)}</span></button></div>`;
}
const picfit = html => `<div class="picfit">${html}</div>`;
function openDialog(title, html, cls = '') {
  const d = document.createElement('dialog'); d.className = 'dlg ' + cls; d.setAttribute('aria-labelledby', 'dlgT');
  d.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 id="dlgT">${title}</h2><button type="button" class="iconbtn" data-close aria-label="Close">✕</button></div><div class="dlg-body">${html}</div>`;
  document.body.append(d); d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]') || e.target.closest('a[href^="#/"]')) d.close(); });
  d.showModal(); hydratePics(d); return d;
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (er) {} ta.remove(); }
  toast('Copied ✓');
}
const modelsOf = w => (w.models && w.models.length) ? w.models
  : [w.sheet && w.sheet.replace('___', w.w), w.ex, ...(w.more || []).map(x => x.replace('___', w.w))].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
const markWord = (sent, w) => { const forms = [...(w.forms || [w.w])].sort((a, b) => b.length - a.length).map(f => f.replace(/[^a-z'-]/gi, '')).filter(Boolean);
  return forms.length ? esc(sent).replace(new RegExp(`\\b(${forms.join('|')})\\b`, 'gi'), '<b>$1</b>') : esc(sent); };
const openPic = id => { const w = W(id); if (w) openDialog(`<span class="en">${esc(w.w)}</span>`, sceneBox(id), 'picdlg'); };
document.addEventListener('click', e => {
  const v = e.target.closest('[data-unveil]'); if (v) { const box = v.parentElement; v.remove(); const f = box.querySelector('button,[tabindex]'); (f || box).focus && (f ? f.focus() : null); }
  const sp = e.target.closest('[data-say]'); if (sp) speak(sp.dataset.say, sp.dataset.rate ? +sp.dataset.rate : undefined);
  const pc = e.target.closest('[data-pic-open]'); if (pc) openPic(pc.dataset.picOpen);
  const cp = e.target.closest('[data-copy]'); if (cp) { copyText(cp.dataset.copy); const ic = cp.querySelector('[aria-hidden]'); if (ic) { const o = ic.textContent; ic.textContent = '✓'; setTimeout(() => ic.textContent = o, 1300); } }
  const mb = e.target.closest('button[data-motion]'); if (mb) { S.settings.motion = S.settings.motion === 'off' ? 'on' : 'off'; save(); applySettings();
    $$('button[data-motion]').forEach(b => b.outerHTML = motionBtn()); toast(S.settings.motion === 'off' ? 'Animation paused' : 'Animation playing'); }
});

/* ---------------- 메뉴 ---------------- */
const MENU = [
  ['home', '🏠', 'Home'], ['cards', '🃏', 'Word Cards'], ['quiz', '🎯', 'Quiz'], ['pairs', '🔀', 'Tricky Pairs'],
  ['write', '✏️', 'Sentences'], ['review', '📒', 'Review'], ['materials', '📥', 'Add Materials'], ['record', '📈', 'My Progress'], ['works', '🎨', 'My Works']
];
function paintNav(cur) {
  $('#sideNav').innerHTML = MENU.map(([k, ic, t]) => `<a href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${ic}</span>${t}</a>`).join('') +
    `<a href="#/settings" ${cur === 'settings' ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">⚙️</span>Settings</a>`;
  const tabs = ['home', 'cards', 'quiz', 'write'];
  $('#tabbar').innerHTML = tabs.map(k => { const m = MENU.find(x => x[0] === k); return `<a href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${m[1]}</span>${m[2].replace('Word ', '')}</a>`; }).join('') +
    `<button type="button" id="moreBtn"><span class="ic" aria-hidden="true">☰</span>More</button>`;
  $('#moreBtn').onclick = openMore;
}
function openMore() {
  openDialog('Menu', `<nav class="nav" aria-label="All pages">${MENU.map(([k, ic, t]) => `<a href="#/${k}"><span class="ic" aria-hidden="true">${ic}</span>${t}</a>`).join('')}<a href="#/settings"><span class="ic" aria-hidden="true">⚙️</span>Settings</a></nav>`, 'side-dlg');
}
function paintTop() {
  $$('.brand span').forEach(x => x.textContent = TITLE());
  $('#starCount').textContent = S.stars; $('#streakCount').textContent = streak();
  $('#themeBtn').textContent = S.settings.theme === 'night' ? '☀️' : '🌙';
  $('#verLabel').textContent = `v${window.APP_VERSION} · ${typeof Cloud !== 'undefined' && Cloud.on ? '☁️ synced on every device' : 'saved in this browser'}`;
}
function applySettings() {
  const h = document.documentElement; h.dataset.theme = S.settings.theme; h.dataset.size = S.settings.size; h.dataset.motion = S.settings.motion; paintTop();
}
$('#themeBtn').onclick = () => { S.settings.theme = S.settings.theme === 'night' ? 'day' : 'night'; save(); applySettings(); };
$('#linkBtn').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('#linkBtn').textContent = '✓'; setTimeout(() => $('#linkBtn').textContent = '🔗', 1400); } catch (e) { toast(location.href); } };
$('#setBtn').onclick = () => location.hash = '#/settings';

/* ---------------- 라우터 ---------------- */
const V = {};
const TITLE = () => 'Charles Study';
function route() {
  const [, page = 'home', arg = ''] = (location.hash || '#/home').split('/');
  const fn = V[page] || V.home; const navKey = page === 'models' ? 'write' : page; paintNav(navKey);
  const m = page === 'models' ? ['models', '📚', 'Model Sentences'] : MENU.find(x => x[0] === page); $('#pageTitle').textContent = m ? `${m[1]} ${m[2]}` : (page === 'settings' ? '⚙️ Settings' : TITLE());
  document.title = (m ? m[2] + ' · ' : '') + TITLE();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const view = $('#view'); view.className = 'view'; view.innerHTML = ''; fn(view, decodeURIComponent(arg)); hydratePics(view); window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ================= 처음 화면 ================= */
V.home = (el) => {
  el.classList.add('fit');
  const ws = words(), known = ws.filter(w => st(w.id).known).length, weakList = ws.filter(w => weak(w.id));
  const done = ws.filter(w => (S.sentences[sentKey(w.id)] || '').trim()).length;
  const r = set().sheetResult;
  const hour = new Date().getHours(); const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Hi' : 'Great work today';
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  el.innerHTML = `
  <section class="card sun hero">
    <svg class="mascot" aria-hidden="true"><use href="#tori"/></svg>
    <div><h1>${hello}, ${esc(S.name)}! 🌱</h1>
      <p>Now studying: <b>${esc(set().title)}</b> · ${ws.length} words</p></div>
    <div class="row hero-cta"><a class="btn coral" href="#/quiz/today"><span aria-hidden="true">🎯</span> Today's 10 Questions</a><a class="btn" href="#/cards"><span aria-hidden="true">🃏</span> Word Cards</a></div>
  </section>
  <div class="grid g4 stats">
    <div class="card"><p class="muted">Words I know</p><p class="stat">${known}<small> / ${ws.length}</small></p><div class="bar" role="progressbar" aria-label="Words I know" aria-valuenow="${pct(known, ws.length)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(known, ws.length)}%"></i></div></div>
    <div class="card"><p class="muted">Sentences written</p><p class="stat">${done}<small> / ${ws.length}</small></p><div class="bar" role="progressbar" aria-label="Sentences written" aria-valuenow="${pct(done, ws.length)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct(done, ws.length)}%;background:var(--sky)"></i></div></div>
    <div class="card"><p class="muted">Words to review</p><p class="stat warn">${weakList.length}</p></div>
    <div class="card"><p class="muted">Stars collected</p><p class="stat"><span aria-hidden="true">⭐</span> ${S.stars}</p></div>
  </div>
  <h2 class="h-sec">Try these today</h2>
  <div class="grid g3 today">
    <a class="card coral mode-card" href="#/pairs/precise-exactly"><span class="emo" aria-hidden="true">🔀</span><span><b class="mc-t">precise vs exactly</b><span class="muted">Swapped on the worksheet — learn the difference!</span></span></a>
    <a class="card sky mode-card" href="#/write"><span class="emo" aria-hidden="true">✏️</span><span><b class="mc-t">Making Sentences ${done}/${ws.length}</b><span class="muted">Use the word and show its meaning (Section 3)</span></span></a>
    <a class="card mint mode-card" href="#/quiz/picture"><span class="emo" aria-hidden="true">🖼️</span><span><b class="mc-t">Picture Quiz</b><span class="muted">Watch the moving picture and pick the word</span></span></a>
  </div>
  <div class="grid g2 home-bottom">
    <section class="card" aria-labelledby="revT"><div class="row" style="justify-content:space-between"><h2 id="revT" class="h3">📒 Words to review</h2><a class="btn sm" href="#/review">See all</a></div>
      ${weakList.length ? `<div class="row chips">${weakList.map(w => `<a class="tag coral en big" href="#/cards/${w.id}">${esc(w.w)}</a>`).join('')}</div>` : '<p>No words to review! 🎉</p>'}</section>
    ${r ? `<section class="card" aria-labelledby="wsT"><h2 id="wsT" class="h3">📄 Worksheet results <span class="muted" style="font-size:.8em">${esc(set().date)}</span></h2>
      <ul class="plain">${r.summary.map(x => `<li><b>${esc(x[0].split(' ').slice(0, 2).join(' '))}</b> · ${esc(x[1])}</li>`).join('')}</ul><a href="#/record">Details in My Progress</a></section>` : ''}
  </div>`;
};

/* ================= 단어 카드 ================= */
let cardFilter = 'all', cardIdx = 0;
V.cards = (el, arg) => {
  el.classList.add('fit');
  const all = words();
  let list = cardFilter === 'weak' ? all.filter(w => weak(w.id)) : cardFilter === 'unknown' ? all.filter(w => !st(w.id).known) : all;
  if (!list.length) list = all;
  if (arg) { const i = list.findIndex(w => w.id === arg); if (i >= 0) cardIdx = i; else { cardFilter = 'all'; list = all; cardIdx = Math.max(0, all.findIndex(w => w.id === arg)); } }
  cardIdx = Math.min(Math.max(cardIdx, 0), list.length - 1);
  const w = list[cardIdx], s = st(w.id);
  const ex = pick([w.sheet, ...(w.more || [])].filter(Boolean));
  el.innerHTML = `<h1 class="sr">Word Cards</h1>
  ${taskHead(`<div class="seg" role="group" aria-label="Which cards">${[['all', 'All'], ['weak', 'Review'], ['unknown', 'Not learned']].map(([k, t]) => `<button class="${cardFilter === k ? 'on' : ''}" aria-pressed="${cardFilter === k}" data-f="${k}">${t}</button>`).join('')}</div>`,
    `<div class="bar" role="progressbar" aria-label="Card position" aria-valuenow="${cardIdx + 1}" aria-valuemin="1" aria-valuemax="${list.length}"><i style="width:${(cardIdx + 1) / list.length * 100}%"></i></div>`,
    `<p class="count">${cardIdx + 1} / ${list.length}</p>`)}
  <article class="card task-body split" aria-labelledby="cardWord">
    <div class="col">
      <header class="word-head">
        <div class="tags">${weak(w.id) ? '<span class="tag coral">Review</span>' : ''}${s.known ? '<span class="tag mint">I know it</span>' : ''}<span class="tag en">${esc(w.pos)}</span></div>
        <h2 class="bigword" id="cardWord">${esc(w.w)}</h2>
        <div class="row"><button class="btn sm sky" data-say="${esc(w.w)}"><span aria-hidden="true">🔊</span> Listen</button><button class="btn sm" data-say="${esc(w.w)}" data-rate="0.5"><span aria-hidden="true">🐢</span> Slowly</button></div>
      </header>
      <div class="cover-pic fill">
        <div class="panel sky meaning-panel">
          <p class="label">Meaning</p>
          ${line(esc(w.def), w.def, 'Listen to the meaning', 'def')}
          ${KO(w.ko)}
          ${ex ? `<p class="label">Example</p>${line(hi(ex, w.w), ex.replace('___', w.w), 'Listen to the sentence', 'examp')}` : ''}
          ${w.spellNote ? `<p class="note"><span aria-hidden="true">💡</span> ${esc(w.spellNote)}</p>` : ''}
        </div>
        <button class="veil" type="button" data-unveil><span><span class="q" aria-hidden="true">❓</span><br>Show meaning</span></button>
      </div>
    </div>
    <div class="col pic-fill">${veiled(w.id, 'Show picture hint')}</div>
  </article>
  <div class="actionbar" id="ab"></div>`;
  actionBar(el, { left: `<button class="btn" data-go="-1"><span aria-hidden="true">◀</span> Back</button>`,
    right: `<button class="btn coral" data-mark="again"><span aria-hidden="true">🔁</span> Again later</button><button class="btn mint" data-mark="know"><span aria-hidden="true">👍</span> I know it</button><button class="btn sun" data-go="1">Next <span aria-hidden="true">▶</span></button>` });
  $$('[data-f]', el).forEach(b => b.onclick = () => { cardFilter = b.dataset.f; cardIdx = 0; location.hash = '#/cards'; route(); });
  $$('[data-go]', el).forEach(b => b.onclick = () => { cardIdx = (cardIdx + +b.dataset.go + list.length) % list.length; location.hash = '#/cards/' + list[cardIdx].id; });
  $$('[data-mark]', el).forEach(b => b.onclick = () => {
    if (b.dataset.mark === 'know') { s.known = true; addStars(1); } else { s.known = false; s.review = true; }
    save(); studied(); const nxt = (cardIdx + 1) % list.length; cardIdx = nxt; location.hash = '#/cards/' + list[nxt].id;
  });
};

/* ================= 퀴즈 ================= */
const MODES = {
  today: ['🎯', "Today's 10 Questions", 'A mix of everything, with extra review words'],
  meaning: ['📖', 'Match the Meaning', 'Read the meaning and pick the word (Section 1)'],
  blank: ['🧩', 'Fill in the Blank', 'Pick the word that fits the sentence (Section 2)'],
  picture: ['🖼️', 'Picture Quiz', 'Pick the word the moving picture shows'],
  spell: ['🔤', 'Listen & Spell', 'Hear the word and type it'],
  weak: ['📒', 'Review Words Only', 'Only words you missed or marked']
};
let Q = null;
V.quiz = (el, mode) => {
  if (mode && MODES[mode]) return startQuiz(el, mode);
  el.classList.add('fit');
  el.innerHTML = `<h1>Which quiz do you want?</h1><p class="muted">Get a ⭐ for every right answer. Missed words go to Review automatically.</p>
  <div class="grid g3 tiles">${Object.entries(MODES).map(([k, [e, t, d]], i) => `<a class="card ${['coral', 'sun', 'sky', 'mint', 'grape', ''][i]} mode-card" href="#/quiz/${k}"><span class="emo" aria-hidden="true">${e}</span><span><b class="mc-t">${t}</b><span class="muted">${d}</span></span></a>`).join('')}</div>`;
};
function distractors(w, n = 3) {
  const all = words().filter(x => x.id !== w.id);
  const mates = (window.PAIRS || []).filter(p => p.words.includes(w.id)).flatMap(p => p.words).filter(id => id !== w.id).map(W).filter(Boolean);
  const pool = [...new Set([...shuffle(mates).slice(0, 2), ...shuffle(all)])];
  return pool.slice(0, n);
}
function makeQ(mode, w) {
  if (mode === 'meaning') return { type: 'choice', w, kind: 'meaning', choices: shuffle([w, ...distractors(w)]) };
  if (mode === 'blank') return { type: 'choice', w, kind: 'blank', sent: pick([w.sheet, ...(w.more || [])].filter(Boolean)), choices: shuffle([w, ...distractors(w)]) };
  if (mode === 'picture') return { type: 'choice', w, kind: 'picture', choices: shuffle([w, ...distractors(w)]) };
  return { type: 'spell', w, kind: 'spell' };
}
function startQuiz(el, mode) {
  const ws = words(); let pool;
  if (mode === 'weak') { pool = ws.filter(w => weak(w.id)); if (!pool.length) { el.innerHTML = `<div class="card mint" style="text-align:center"><h2>No words to review! 🎉</h2><a class="btn" href="#/quiz">Other quizzes</a></div>`; return; } }
  else if (mode === 'today') { pool = shuffle([...ws, ...ws.filter(w => weak(w.id)), ...ws.filter(w => weak(w.id))]); pool = [...new Map(pool.map(w => [w.id, w])).values()]; }
  else pool = shuffle(ws);
  const n = mode === 'today' ? 10 : Math.min(10, pool.length);
  const qs = shuffle(pool).slice(0, n).map((w, i) => {
    let m = mode; if (mode === 'today' || mode === 'weak') m = ['meaning', 'blank', 'picture', 'spell'][i % 4];
    if (m === 'blank' && !(w.sheet || (w.more || []).length)) m = 'meaning';
    return makeQ(m, w);
  });
  Q = { mode, qs, i: 0, score: 0, missed: [] };
  drawQ(el);
}
function drawQ(el) {
  el.classList.add('fit');
  const q = Q.qs[Q.i], w = q.w;
  const head = taskHead(`<a class="iconbtn" href="#/quiz" aria-label="Stop quiz"><span aria-hidden="true">✕</span></a>`,
    `<div class="bar" role="progressbar" aria-label="Quiz progress" aria-valuenow="${Q.i}" aria-valuemin="0" aria-valuemax="${Q.qs.length}"><i style="width:${Q.i / Q.qs.length * 100}%"></i></div>`,
    `<p class="count">${Q.i + 1} / ${Q.qs.length}</p>`);
  const ask = { meaning: 'Which word has this meaning?', blank: 'Which word fits the blank?', picture: 'Which word does this picture show?', spell: 'Listen and type the word.' }[q.kind];
  let prompt = '';
  if (q.kind === 'meaning' || q.kind === 'spell') prompt = line(esc(w.def), w.def, 'Listen to the meaning', 'prompt') + KO(w.ko);
  if (q.kind === 'blank') prompt = `<p class="prompt">${esc(q.sent).replace('___', '<span class="blank" aria-label="blank">?</span>')}</p>`;
  const visual = q.kind === 'picture' ? sceneBox(w.id, { nocap: true }) : veiled(w.id, 'Picture hint', { nocap: true, force: true });
  const work = q.type === 'choice'
    ? `<div class="choices-col" role="group" aria-label="Answer choices">${q.choices.map(c => `<button class="choice" data-c="${esc(c.id)}">${esc(c.w)}</button>`).join('')}</div>`
    : `<form id="spF" class="spellbox" autocomplete="off"><div class="row"><button type="button" class="btn sky" data-say="${esc(w.w)}"><span aria-hidden="true">🔊</span> Listen</button><button type="button" class="btn" data-say="${esc(w.w)}" data-rate="0.45"><span aria-hidden="true">🐢</span> Slowly</button></div>
       <label for="spI" class="label">Type the word</label><input class="input spell-input" id="spI" autocapitalize="off" autocorrect="off" spellcheck="false">
       <button type="button" class="btn sm" id="hintB" style="align-self:flex-start"><span aria-hidden="true">💡</span> Show next letter</button></form>`;
  el.innerHTML = `<h1 class="sr">Quiz</h1>${head}
  <section class="card task-body" aria-labelledby="qAsk">
    <div class="prompt-block"><p class="label" id="qAsk">${ask}</p>${prompt}</div>
    <div class="split fill"><div class="col pic-fill">${visual}</div><div class="col">${work}</div></div>
  </section>
  <div class="actionbar" id="ab"></div>`;
  hydratePics(el);
  if (q.kind === 'spell') {
    actionBar(el, { msg: '<span class="muted">Type the word, then press Check.</span>', right: `<button class="btn sun" type="submit" form="spF">Check <span aria-hidden="true">✓</span></button>` });
    setTimeout(() => speak(w.w), 300); const inp = $('#spI'); inp.focus();
    let hintN = 0; $('#hintB').onclick = () => { hintN++; inp.value = w.w.slice(0, hintN); inp.focus(); };
    $('#spF').onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) { inp.focus(); return; } inp.disabled = true; $('#hintB').disabled = true; answer(el, inp.value.trim().toLowerCase() === w.w.toLowerCase(), inp.value.trim()); };
  } else {
    actionBar(el, { msg: '<span class="muted">Pick one answer.</span>', right: `<button class="btn sun" disabled>Next <span aria-hidden="true">▶</span></button>` });
    $$('.choice', el).forEach(b => b.onclick = () => {
      const ok = b.dataset.c === w.id;
      $$('.choice', el).forEach(x => { x.disabled = true; if (x.dataset.c === w.id) { x.classList.add('right'); x.insertAdjacentHTML('afterbegin', '<span aria-hidden="true">✓ </span>'); x.setAttribute('aria-label', x.textContent.replace('✓ ', '') + ', correct answer'); } else if (x === b) { x.classList.add('wrong'); x.insertAdjacentHTML('afterbegin', '<span aria-hidden="true">✗ </span>'); x.setAttribute('aria-label', x.textContent.replace('✗ ', '') + ', your answer, wrong'); } else x.classList.add('dim'); });
      answer(el, ok, b.textContent);
    });
  }
}
function answer(el, ok, given) {
  const q = Q.qs[Q.i], w = q.w, s = st(w.id);
  if (ok) { s.right++; Q.score++; addStars(1); if (s.right >= s.wrong + 2) s.review = false; } else { s.wrong++; s.review = true; s.known = false; Q.missed.push({ w, given, kind: q.kind }); }
  s.last = Date.now(); save();
  const full = q.sent ? q.sent.replace('___', w.w) : '';
  const title = ok ? pick(['Correct! 🎉', 'You got it! ✨', 'Great job! 👏']) : `Not quite. The answer is <b class="en">${esc(w.w)}</b>.`;
  const detail = (!ok && q.kind === 'spell' ? `You wrote <span class="en">${esc(given)}</span>. ` : '') + `<b class="en">${esc(w.w)}</b>: ${esc(w.def)}` + (full ? ` — <span class="en">${hi(q.sent, w.w)}</span>` : '');
  const last = Q.i + 1 >= Q.qs.length;
  actionBar(el, { state: ok ? 'ok' : 'no', msg: `<p class="ab-title">${title}</p><p class="ab-detail">${detail}</p>`,
    right: `${full ? sayBtn(full, 'Listen to the sentence') : sayBtn(w.w, 'Listen to the word')}<button class="btn sun" id="nextB">${last ? 'See results <span aria-hidden="true">🏁</span>' : 'Next <span aria-hidden="true">▶</span>'}</button>` });
  const nb = $('#nextB'); nb.focus();
  nb.onclick = () => { Q.i++; if (Q.i < Q.qs.length) drawQ(el); else endQuiz(el); };
}
function endQuiz(el) {
  el.classList.add('fit');
  const pct = Math.round(Q.score / Q.qs.length * 100);
  S.log.unshift({ t: Date.now(), d: today(), mode: Q.mode, score: Q.score, total: Q.qs.length, set: set().id, missed: Q.missed.map(m => m.w.id) }); S.log = S.log.slice(0, 300);
  studied(); if (pct === 100) { addStars(3); burst(); }
  const mode = Q.mode, missed = Q.missed;
  el.innerHTML = `${taskHead(`<a class="iconbtn" href="#/quiz" aria-label="Back to quizzes"><span aria-hidden="true">✕</span></a>`, `<div class="bar"><i style="width:100%"></i></div>`, `<p class="count">Done</p>`)}
  <section class="card task-body result ${pct >= 80 ? 'mint' : pct >= 50 ? 'sun' : 'coral'}">
    <svg class="mascot" aria-hidden="true"><use href="#tori"/></svg>
    <h1 class="result-big">${Q.score} / ${Q.qs.length}</h1>
    <p class="result-msg">${pct === 100 ? 'Perfect! 3 bonus stars ⭐⭐⭐' : pct >= 80 ? 'Awesome work!' : pct >= 50 ? 'Good, a little more!' : "It's okay — try again and you'll grow!"}</p>
    ${missed.length ? `<p class="label">Words to look at again</p><div class="row center">${missed.map(m => `<a class="tag coral en big" href="#/cards/${m.w.id}">${esc(m.w.w)}</a>`).join('')}</div>` : ''}
  </section>
  <div class="actionbar" id="ab"></div>`;
  actionBar(el, { left: `<a class="btn" href="#/quiz">Other quizzes</a>`,
    right: `${missed.length ? '<button class="btn coral" id="retryMiss"><span aria-hidden="true">🔁</span> Retry missed</button>' : ''}<button class="btn sun" id="again">Play again <span aria-hidden="true">▶</span></button>` });
  $('#again').onclick = () => startQuiz(el, mode);
  if ($('#retryMiss')) $('#retryMiss').onclick = () => { Q = { mode, qs: shuffle(missed.map(m => makeQ(m.kind === 'spell' ? 'spell' : 'meaning', m.w))), i: 0, score: 0, missed: [] }; drawQ(el); };
}

/* ================= 헷갈리는 짝 ================= */
V.pairs = (el, id) => {
  el.classList.add('fit');
  const ps = (window.PAIRS || []).filter(p => p.words.every(w => W(w)));
  if (!ps.length) { el.innerHTML = '<h1>Tricky Pairs</h1><div class="card">No tricky pairs in this unit yet.</div>'; return; }
  const p = ps.find(x => x.id === id);
  if (!p) {
    el.innerHTML = `<h1>Tricky Pairs</h1><p class="muted">Words that look alike or mean almost the same thing, side by side.</p>
    <div class="grid g2 tiles">${ps.map(x => `<a class="card ${x.hot ? 'coral' : ''} mode-card" href="#/pairs/${x.id}"><span><b class="mc-t en">${esc(x.title)}</b><span class="muted">${esc(x.trick)}</span>${x.hot ? '<span class="tag coral" style="margin-top:6px">Mixed up on the worksheet</span>' : ''}</span></a>`).join('')}</div>`;
    return;
  }
  let qi = 0, sc = 0; const qs = shuffle(p.qs);
  el.innerHTML = `${taskHead(`<a class="btn sm" href="#/pairs"><span aria-hidden="true">◀</span> All pairs</a>`, `<h1 class="en h-inline">${esc(p.title)}</h1>`, `<p class="count" id="pqN"></p>`)}
  <div class="grid ${p.words.length === 3 ? 'g3' : 'g2'} tips">${p.tip.map((t, i) => `<section class="card ${['sun', 'sky', 'mint'][i]}" aria-labelledby="tw${i}">
    <div class="tip-head"><h2 class="bigword sm" id="tw${i}">${esc(t[0])}</h2><span class="tag en">${esc(t[1])}</span></div>
    <p class="tip-def">${esc(t[2])}</p>
    <div class="tip-foot"><p class="examp en">${esc(t[3])}</p>${sayBtn(t[0], 'Listen to ' + t[0])}<button type="button" class="say" data-pic-open="${esc(t[0])}" aria-label="Picture for ${esc(t[0])}"><span aria-hidden="true">🖼️</span></button></div></section>`).join('')}</div>
  <p class="trick"><span aria-hidden="true">🧠</span> <b>Memory trick:</b> ${esc(p.trick)}</p>
  <section class="card task-body pairq" aria-labelledby="pqAsk"><p class="label" id="pqAsk">Quick check — which word fits?</p><div id="pqBox"></div></section>
  <div class="actionbar" id="ab"></div>`;
  const draw = () => {
    if (qi >= qs.length) { studied(); if (sc === qs.length) burst(); $('#pqN').textContent = `${sc} / ${qs.length}`;
      $('#pqBox').innerHTML = `<p class="prompt">${sc === qs.length ? 'Perfect! ⭐ You know the difference.' : `You got ${sc} of ${qs.length}.`}</p>`;
      actionBar(el, { left: `<a class="btn" href="#/pairs">Other pairs</a>`, right: `<button class="btn sun" id="pqAgain">Try again <span aria-hidden="true">🔁</span></button>` });
      $('#pqAgain').onclick = () => { qi = 0; sc = 0; draw(); }; return; }
    const q = qs[qi]; $('#pqN').textContent = `${qi + 1} / ${qs.length}`;
    $('#pqBox').innerHTML = `<p class="prompt">${esc(q[0]).replace('___', '<span class="blank" aria-label="blank">?</span>')}</p>
      <div class="pq-choices" role="group" aria-labelledby="pqAsk">${shuffle(p.words).map(w => `<button class="choice" data-a="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
    actionBar(el, { msg: '<span class="muted">Pick one answer.</span>', right: `<button class="btn sun" disabled>Next <span aria-hidden="true">▶</span></button>` });
    $$('#pqBox .choice').forEach(b => b.onclick = () => {
      const ok = b.dataset.a === q[1];
      $$('#pqBox .choice').forEach(x => { x.disabled = true; if (x.dataset.a === q[1]) { x.classList.add('right'); x.insertAdjacentHTML('afterbegin', '<span aria-hidden="true">✓ </span>'); } else if (x === b) { x.classList.add('wrong'); x.insertAdjacentHTML('afterbegin', '<span aria-hidden="true">✗ </span>'); } else x.classList.add('dim'); });
      const s = st(q[1]); ok ? (s.right++, sc++, addStars(1)) : (s.wrong++, s.review = true); save();
      const full = q[0].replace('___', q[1]);
      actionBar(el, { state: ok ? 'ok' : 'no', msg: `<p class="ab-title">${ok ? 'Correct! 🎉' : `Not quite. The answer is <b class="en">${esc(q[1])}</b>.`}</p><p class="ab-detail en">${esc(full)}</p>`,
        right: `${sayBtn(full, 'Listen to the sentence')}<button class="btn sun" id="pqNext">${qi + 1 < qs.length ? 'Next <span aria-hidden="true">▶</span>' : 'Finish <span aria-hidden="true">🏁</span>'}</button>` });
      $('#pqNext').focus(); $('#pqNext').onclick = () => { qi++; draw(); };
    });
  };
  draw();
};

/* ================= 문장 쓰기 ================= */
function checkSentence(w, text) {
  const t = text.trim(); const lower = ' ' + t.toLowerCase().replace(/[^a-z' ]/g, ' ') + ' ';
  const forms = w.forms || [w.w];
  const hasWord = forms.some(f => new RegExp(`\\b${f.toLowerCase()}\\b`).test(lower));
  const cap = /^[A-Z"“]/.test(t); const end = /[.!?]["”]?$/.test(t);
  const count = t.split(/\s+/).filter(Boolean).length;
  const clue = (w.clue || []).filter(c => lower.includes(' ' + c.toLowerCase().replace(/[^a-z' ]/g, ' ').trim()));
  const stars = hasWord ? (cap && end ? 1 : 0) + (count >= 7 ? 1 : 0) + (clue.length ? 1 : 0) : 0;
  return { hasWord, cap, end, count, clue, stars };
}
let writeId = null;
const HOWTO = `<p><b>Use the word</b> in your sentence, and make sure the reader can <b>guess its meaning</b> from the sentence.</p>
  <div class="grid g2"><div class="card coral flat"><b>❌ Weak sentence</b><p class="en">I saw a contraption.</p><p class="muted">The word is there, but we can't tell what it means.</p></div>
  <div class="card mint flat"><b>⭕ Strong sentence</b><p class="en">Grandpa built a funny contraption out of boxes, tape, and a bucket to water the plants.</p><p class="muted">Now we can see it is a funny-looking machine.</p></div></div>
  <p><span aria-hidden="true">💡</span> Tip: show the key words of the meaning (like <i>slowly, quietly, low</i>) as a scene in your sentence!</p>`;
V.write = (el, id) => {
  el.classList.add('fit');
  const order = (set().sentenceOrder || words().map(w => w.id)).filter(x => W(x));
  if (id && W(id)) writeId = id; if (!writeId || !W(writeId)) writeId = order.find(x => !(S.sentences[sentKey(x)] || '').trim()) || order[0];
  const w = W(writeId); const n = order.indexOf(w.id);
  const val = S.sentences[sentKey(w.id)] || '';
  const doneN = order.filter(x => (S.sentences[sentKey(x)] || '').trim()).length;
  el.innerHTML = `<h1 class="sr">Making Sentences</h1>
  ${taskHead(`<nav class="wnav" aria-label="Choose a word">${order.map((x, i) => { const v = (S.sentences[sentKey(x)] || '').trim(); return `<a class="wchip ${v ? 'done' : ''}" href="#/write/${x}" ${x === w.id ? 'aria-current="true"' : ''} aria-label="${i + 1}. ${esc(W(x).w)}${v ? ', done' : ''}" title="${esc(W(x).w)}">${v ? '✓' : i + 1}</a>`; }).join('')}</nav>`, '', `<p class="count" aria-label="${doneN} of ${order.length} sentences done">${doneN}/${order.length}</p>`)}
  <details class="howto"><summary><span aria-hidden="true">✏️</span> How to write (Section 3)</summary><div class="howto-body">${HOWTO}</div></details>
  <section class="card task-body split" aria-labelledby="wWord">
    <div class="col">
      <header class="word-head">
        <div class="tags"><span class="tag">No. ${n + 1}</span><span class="tag en">${esc(w.pos)}</span></div>
        <div class="row" style="align-items:center"><h2 class="bigword md" id="wWord">${esc(w.w)}</h2>${sayBtn(w.w, 'Listen to ' + w.w)}</div>
        <p class="def en">${esc(w.def)}</p>${KO(w.ko)}
      </header>
      <div class="pic-fill fill">${veiled(w.id, 'Show picture hint')}</div>
    </div>
    <div class="col">
      <div class="row between"><label for="sentT" class="label">My sentence</label><p class="stars" id="stars" aria-live="polite"></p></div>
      <textarea class="input en fill" id="sentT" autocapitalize="sentences" spellcheck="true" aria-describedby="checks">${esc(val)}</textarea>
      <ul class="checks" id="checks" aria-label="Sentence checklist"></ul>
      <details class="hintwords"><summary><span aria-hidden="true">💡</span> Helpful hint words</summary><p class="en">${(w.clue || []).map(c => `<span class="tag sky">${esc(c)}</span>`).join(' ')}</p></details>
    </div>
  </section>
  <div class="actionbar" id="ab"></div>
  <div id="printArea" hidden></div>`;
  actionBar(el, { left: `<button class="btn" id="prevW"><span aria-hidden="true">◀</span> Back</button><button class="btn" id="printB"><span aria-hidden="true">🖨</span> Print</button>`,
    right: `<button class="btn sky" id="sayMine"><span aria-hidden="true">🔊</span> Read mine</button><a class="btn grape" href="#/models/${w.id}"><span aria-hidden="true">📚</span> Model sentences</a><button class="btn sun" id="nextW">Next <span aria-hidden="true">▶</span></button>` });
  const ta = $('#sentT');
  const paint = () => {
    const c = checkSentence(w, ta.value);
    const it = (ok, t) => `<li class="check ${ok ? 'ok' : 'no'}"><span aria-hidden="true">${ok ? '✅' : '⬜'}</span> ${t}<span class="sr">${ok ? ' — done' : ' — not yet'}</span></li>`;
    $('#checks').innerHTML = it(c.hasWord, `Uses <span class="en">${esc(w.w)}</span>`) + it(c.cap, 'Capital letter') + it(c.end, 'Ends with . ! ?') + it(c.count >= 7, `7+ words (${c.count})`) + it(c.clue.length, 'Meaning hint' + (c.clue.length ? ` (${c.clue.join(', ')})` : ''));
    const k = ta.value.trim() ? c.stars : 0;
    $('#stars').innerHTML = `<span aria-hidden="true">${'⭐'.repeat(k) + '☆'.repeat(3 - k)}</span><span class="sr">${k} of 3 stars</span>`;
    return c;
  };
  paint();
  let tm; ta.oninput = () => { paint(); clearTimeout(tm); tm = setTimeout(() => { setSent(w.id, ta.value); save(); }, 400); };
  ta.onblur = () => { const before = (val || '').trim(); setSent(w.id, ta.value); save(); const c = paint(); if (!before && ta.value.trim() && c.hasWord) { addStars(c.stars); studied(); if (c.stars === 3) toast('3-star sentence! ⭐⭐⭐'); } };
  $('#sayMine').onclick = () => ta.value.trim() ? speak(ta.value) : toast('Write your sentence first');
  const go = d => { setSent(w.id, ta.value); save(); location.hash = '#/write/' + order[(n + d + order.length) % order.length]; };
  $('#prevW').onclick = () => go(-1); $('#nextW').onclick = () => go(1);
  $('#printB').onclick = () => {
    const pa = $('#printArea');
    pa.innerHTML = `<h2>${esc(S.name)}'s Sentences — ${esc(set().title)}</h2><ol>${order.map(x => `<li style="margin:10px 0"><b class="en">${esc(W(x).w)}</b>: <span class="en">${esc(S.sentences[sentKey(x)] || '')}</span></li>`).join('')}</ol>`;
    pa.hidden = false; $$('#view > *').forEach(x => { if (x !== pa) x.classList.add('noprint'); });
    window.print(); pa.hidden = true; $$('#view > *').forEach(x => x.classList.remove('noprint'));
  };
};

/* ================= 모범 문장 (Section 3) ================= */
V.models = (el, id) => {
  const order = (set().sentenceOrder || words().map(w => w.id)).filter(x => W(x));
  const list = order.map(W);
  const plain = (w, i) => `${i + 1}. ${w.w}\n` + modelsOf(w).map((m, k) => `   ${k + 1}) ${m}`).join('\n');
  const all = list.map(plain).join('\n\n');
  el.innerHTML = `${pageHead('Model Sentences', `3 sentences for each word in ${esc(set().title)}. Read them, then write your own!`,
    `<a class="btn" href="#/write/${esc(id || '')}"><span aria-hidden="true">◀</span> Sentences</a><button class="btn sun" type="button" data-copy="${esc(all)}"><span aria-hidden="true">📋</span> Copy all</button>`)}
  <p class="rule"><span aria-hidden="true">📝</span> <b>Section 3 rule:</b> <span class="en">Write a sentence for each vocabulary. Make sure that the reader can get the hint of the definition of the word through the sentence.</span></p>
  <nav class="jump" aria-label="Jump to a word">${list.map((w, i) => `<a class="wchip wide en" href="#/models/${w.id}" ${w.id === id ? 'aria-current="true"' : ''}>${i + 1}. ${esc(w.w)}</a>`).join('')}</nav>
  <div class="model-list">${list.map((w, i) => { const ms = modelsOf(w); return `<section class="card model-card ${w.id === id ? 'on' : ''}" id="m-${w.id}" aria-labelledby="mh-${w.id}">
    <div class="mc-head"><span class="num" aria-hidden="true">${i + 1}</span><h2 id="mh-${w.id}" class="en">${esc(w.w)}</h2><span class="tag en">${esc(w.pos)}</span><p class="muted en mc-def">${esc(w.def)}</p>
      <a class="btn sm grape" href="#/write/${w.id}"><span aria-hidden="true">✏️</span> Write my own</a><button class="btn sm" type="button" data-copy="${esc(ms.join('\n'))}"><span aria-hidden="true">📋</span> Copy 3</button></div>
    <ol class="model-sents">${ms.map((m, k) => `<li><span class="ms-n" aria-hidden="true">${k + 1}</span><span class="ms-text en">${markWord(m, w)}</span>${sayBtn(m, `Listen to sentence ${k + 1}`)}<button class="say" type="button" data-copy="${esc(m)}" aria-label="Copy sentence ${k + 1} for ${esc(w.w)}"><span aria-hidden="true">📋</span></button></li>`).join('')}</ol></section>`; }).join('')}</div>`;
  if (id) { const t = document.getElementById('m-' + id); if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'start' })); }
};

/* ================= 오답 노트 ================= */
V.review = (el) => {
  const ws = words(); const list = ws.filter(w => weak(w.id)).sort((a, b) => (st(b.id).wrong - st(b.id).right) - (st(a.id).wrong - st(a.id).right));
  el.innerHTML = `${pageHead('Review', `${list.length} word${list.length === 1 ? '' : 's'} to practice. Get a word right 2 more times and it leaves the list.`,
    list.length ? '<a class="btn coral" href="#/quiz/weak"><span aria-hidden="true">📒</span> Review quiz <span aria-hidden="true">▶</span></a>' : '')}
  ${list.length ? `<div class="grid g2 cards-list">${list.map(w => { const s = st(w.id); return `<article class="card item-card" aria-labelledby="rv-${w.id}">
    <div class="ic-head"><h2 class="bigword sm" id="rv-${w.id}">${esc(w.w)}</h2><span class="tag en">${esc(w.pos)}</span><span class="sp"></span><span class="tag coral">Missed ${s.wrong} · Right ${s.right}</span></div>
    <p class="def en">${esc(w.def)}</p>${KO(w.ko)}${w.spellNote ? `<p class="note"><span aria-hidden="true">💡</span> ${esc(w.spellNote)}</p>` : ''}
    <div class="ic-foot">${sayBtn(w.w, 'Listen to ' + w.w)}<button type="button" class="say" data-pic-open="${w.id}" aria-label="Picture for ${esc(w.w)}"><span aria-hidden="true">🖼️</span></button><span class="sp"></span>
      <a class="btn sm" href="#/cards/${w.id}">Card</a><button class="btn sm mint" data-ok="${w.id}"><span aria-hidden="true">✓</span> I know it</button></div></article>`; }).join('')}</div>`
    : `<section class="card mint empty"><svg class="mascot" aria-hidden="true"><use href="#tori"/></svg><h2>No words to review! 🎉</h2><a class="btn sun" href="#/quiz/today">Play today's 10 <span aria-hidden="true">▶</span></a></section>`}`;
  $$('[data-ok]', el).forEach(b => b.onclick = () => { const s = st(b.dataset.ok); s.review = false; s.known = true; s.right = Math.max(s.right, s.wrong); save(); addStars(1); route(); });
};

/* ================= 자료 넣기 ================= */
V.materials = (el) => {
  el.innerHTML = `${pageHead('Add Materials', 'Keep tests, worksheets and notes from school. Photos and scores are saved only in this browser.')}
  <section class="sec" aria-labelledby="unitsT">${secHead('unitsT', '📚 Units')}
  <div class="grid g2 cards-list">${S.sets.map(x => `<article class="card item-card ${x.id === S.active ? 'sun' : ''}"><div class="ic-head"><h3 class="en">${esc(x.title)}</h3><span class="sp"></span>${x.id === S.active ? '<span class="tag mint">Studying now</span>' : ''}</div><p class="muted">${esc(x.date || '')} · ${x.words.length} words · ${esc(x.source || '')}</p>
    <div class="ic-foot"><span class="sp"></span>${x.id !== window.SEED_SET.id ? `<button class="btn sm" data-delset="${x.id}">Delete</button>` : ''}${x.id === S.active ? '' : `<button class="btn sm sun" data-use="${x.id}">Study this unit</button>`}</div></article>`).join('')}</div></section>

  <section class="sec" aria-labelledby="saveT">${secHead('saveT', '📷 Save a test or worksheet')}
  <form class="card form" id="matF">
    <div class="grid g3"><div class="field"><label for="mT">Title</label><input class="input" id="mT" required placeholder="e.g. December word test"></div>
    <div class="field"><label for="mK">Type</label><select class="input" id="mK"><option>Test</option><option>Worksheet</option><option>Textbook</option><option>Notice</option><option>Other</option></select></div>
    <div class="field"><label for="mD">Date</label><input class="input" id="mD" type="date" value="${today()}"></div></div>
    <div class="grid g2"><div class="field"><label for="mS">Score <span class="muted">(optional)</span></label><input class="input" id="mS" placeholder="e.g. 18 / 20"></div>
    <div class="field"><label for="mP">Photos <span class="muted">(one or more)</span></label><input class="input" id="mP" type="file" accept="image/*" multiple></div></div>
    <fieldset class="field"><legend>Missed words <span class="muted">(optional — they go to Review)</span></legend><div class="chipset" id="mW">${words().map(w => `<label class="chk en"><input type="checkbox" value="${w.id}"> ${esc(w.w)}</label>`).join('')}</div></fieldset>
    <div class="field"><label for="mM">Note</label><textarea class="input" id="mM" placeholder="What the teacher said, next test range, etc."></textarea></div>
    <div class="form-actions"><button class="btn sun">Save <span aria-hidden="true">＋</span></button></div>
  </form></section>

  <section class="sec" aria-labelledby="savedT">${secHead('savedT', '🗂 Saved materials')}<div class="grid g2 cards-list" id="matList"></div></section>

  <section class="sec" aria-labelledby="newT">${secHead('newT', '🆕 Make a new word list')}
  <form class="card form" id="setF">
    <p>One word per line, split with <b>|</b>. Meanings and example sentences make the quizzes better.</p>
    <pre class="examp en" style="white-space:pre-wrap;margin:0">word | meaning | (optional note) | example sentence (use ___ or the word itself)
brave | not afraid to do hard things | | The brave girl climbed the tall tree.
gentle | soft and kind | | Be ___ with the baby kitten.</pre>
    <div class="grid g2"><div class="field"><label for="sT">Unit name</label><input class="input" id="sT" required placeholder="e.g. Unit 5 Vocabulary"></div><div class="field"><label for="sD">Date</label><input class="input" id="sD" type="date" value="${today()}"></div></div>
    <div class="field"><label for="sL">Word list</label><textarea class="input en" id="sL" style="min-height:160px" required></textarea></div>
    <div id="sPrev"></div>
    <div class="form-actions"><button type="button" class="btn" id="sPv">Preview</button><button class="btn sun">Make unit <span aria-hidden="true">＋</span></button></div>
  </form></section>

  <section class="sec" aria-labelledby="picT">${secHead('picT', '🖼️ Change a word picture')}
  <form class="card form" id="picF"><p class="muted">Use your own picture or photo instead of the moving picture (current unit).</p>
    <div class="grid g2"><div class="field"><label for="pW">Word</label><select class="input en" id="pW">${words().map(w => `<option value="${w.id}">${esc(w.w)}</option>`).join('')}</select></div>
    <div class="field"><label for="pF">Picture file</label><input class="input" id="pF" type="file" accept="image/*" required></div></div>
    <div class="form-actions"><button type="button" class="btn" id="pReset">Use original picture</button><button class="btn sun">Change picture</button></div></form></section>`;

  $$('[data-use]', el).forEach(b => b.onclick = () => { S.active = b.dataset.use; save(); toast('Unit changed'); route(); });
  $$('[data-delset]', el).forEach(b => b.onclick = () => { if (!confirm('Delete this unit? Its words and records will be gone.')) return; S.sets = S.sets.filter(x => x.id !== b.dataset.delset); tomb('sets', b.dataset.delset); if (S.active === b.dataset.delset) S.active = S.sets[0].id; save(); route(); });

  const paintMats = async () => {
    const box = $('#matList'); if (!box) return;
    box.innerHTML = S.materials.map(m => `<article class="card item-card"><div class="ic-head"><h3>${esc(m.title)}</h3><span class="sp"></span><span class="tag sky">${esc(m.kind)}</span></div>
      <p class="muted">${esc(m.date)}${m.score ? ' · Score ' + esc(m.score) : ''}${m.missed && m.missed.length ? ' · Missed ' + m.missed.map(esc).join(', ') : ''}</p>${m.memo ? `<p>${esc(m.memo)}</p>` : ''}
      <div class="photo-grid" data-mid="${m.id}"></div>${m.id !== 'm-seed' ? `<div class="ic-foot"><span class="sp"></span><button class="btn sm" data-delm="${m.id}">Delete</button></div>` : ''}</article>`).join('');
    for (const m of S.materials) { const g = $(`[data-mid="${m.id}"]`, box); for (let i = 0; i < (m.photos || 0); i++) { const u = await picGet(`mat:${m.id}:${i}`); if (u) { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'thumb'; bt.setAttribute('aria-label', `${m.title} photo ${i + 1}, open large`); bt.innerHTML = `<img src="${u}" alt="">`; bt.onclick = () => openDialog(esc(m.title), `<img class="big-photo" src="${u}" alt="${esc(m.title)} photo ${i + 1}">`, 'picdlg'); g.append(bt); } } }
    $$('[data-delm]', box).forEach(b => b.onclick = async () => { if (!confirm('Delete this item?')) return; const m = S.materials.find(x => x.id === b.dataset.delm); await picDel(`mat:${m.id}:`, m.photos || 0); tomb('materials', m.id); S.materials = S.materials.filter(x => x !== m); save(); paintMats(); });
  };
  paintMats();
  $('#matF').onsubmit = async e => {
    e.preventDefault(); const id = 'm' + Date.now(); const files = [...$('#mP').files];
    const missed = $$('#mW input:checked').map(i => i.value);
    toast('Saving…');
    for (let i = 0; i < files.length; i++) await picPut(`mat:${id}:${i}`, await shrink(files[i]));
    S.materials.unshift({ id, title: $('#mT').value, kind: $('#mK').value, date: $('#mD').value, score: $('#mS').value, memo: $('#mM').value, missed: missed.map(x => W(x).w), setId: set().id, photos: files.length });
    missed.forEach(x => { const s = st(x); s.wrong++; s.review = true; s.known = false; });
    save(); toast('Saved 📥'); route();
  };
  const parse = () => $('#sL').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [w0, def = '', ko = '', sent = ''] = l.split(/\s*[|\t]\s*/); const w = (w0 || '').replace(/\(.*?\)/, '').trim(); const pos = ((w0 || '').match(/\((.*?)\)/) || [])[1] || '';
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*`, 'i');
    const sheet = sent ? (sent.includes('___') ? sent : (re.test(sent) ? sent.replace(re, '___') : '')) : '';
    return { id: w.toLowerCase().replace(/[^a-z0-9]+/g, '-'), w, pos: pos === 'v' ? 'verb' : pos === 'n' ? 'noun' : pos === 'adj' ? 'adjective' : pos, def, ko, sheet, more: [], ex: sent && !sent.includes('___') ? sent : '', clue: def.toLowerCase().split(/\W+/).filter(x => x.length > 3).slice(0, 6), forms: [w.toLowerCase(), w.toLowerCase() + 's', w.toLowerCase() + 'ed', w.toLowerCase() + 'ing', w.toLowerCase().replace(/e$/, '') + 'ing', w.toLowerCase() + 'd'] };
  }).filter(x => x.w);
  $('#sPv').onclick = () => { const ws = parse(); $('#sPrev').innerHTML = ws.length ? `<table class="t" style="margin-bottom:12px"><tr><th>Word</th><th>Meaning</th><th>Note</th><th>Blank sentence</th></tr>${ws.map(w => `<tr><td class="en">${esc(w.w)}</td><td class="en">${esc(w.def)}</td><td>${esc(w.ko)}</td><td class="en">${esc(w.sheet)}</td></tr>`).join('')}</table>` : '<p>No words found.</p>'; };
  $('#setF').onsubmit = e => {
    e.preventDefault(); const ws = parse(); if (ws.length < 2) return toast('Please add at least 2 words');
    const id = 's' + Date.now(); S.sets.push({ id, title: $('#sT').value, date: $('#sD').value, source: 'Typed in', words: ws });
    S.active = id; save(); toast(`Made a unit with ${ws.length} words!`); location.hash = '#/cards';
  };
  S.customPic ||= {};
  $('#picF').onsubmit = async e => { e.preventDefault(); const f = $('#pF').files[0]; if (!f) return; const k = `${set().id}:${$('#pW').value}`; await picPut('word:' + k, await shrink(f, 1200)); S.customPic[k] = Date.now(); save(); toast('Picture changed'); };
  $('#pReset').onclick = async () => { const k = `${set().id}:${$('#pW').value}`; await picDel('word:' + k); delete S.customPic[k]; tomb('customPic', k); save(); toast('Back to the original picture'); };
};
function lightbox(src) { const d = document.createElement('div'); d.className = 'lightbox'; d.innerHTML = `<img src="${src}" alt="Large view">`; d.onclick = () => d.remove(); document.body.append(d); }

/* ================= 학습 기록 ================= */
V.record = (el) => {
  const ws = words(); const days = new Set(S.days);
  const cal = []; const d = new Date(); d.setDate(d.getDate() - 27);
  for (let i = 0; i < 28; i++) { const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; cal.push([k, d.getDate(), days.has(k), d.toLocaleDateString('en-US', { weekday: 'short' })]); d.setDate(d.getDate() + 1); }
  const MN = { today: "Today's 10", meaning: 'Meaning', blank: 'Blank', picture: 'Picture', spell: 'Spelling', weak: 'Review' };
  const r = set().sheetResult;
  el.innerHTML = `${pageHead('My Progress', `${esc(set().title)} · ${ws.length} words`, '<a class="btn sun" href="#/quiz/today">Play today\'s 10 <span aria-hidden="true">▶</span></a>')}
  <div class="grid g3 stats">
    <div class="card sun"><p class="muted">Study streak</p><p class="stat"><span aria-hidden="true">🔥</span> ${streak()} <small>days</small></p></div>
    <div class="card"><p class="muted">Quizzes played</p><p class="stat">${S.log.length}</p></div>
    <div class="card"><p class="muted">Stars collected</p><p class="stat"><span aria-hidden="true">⭐</span> ${S.stars}</p></div></div>
  <div class="grid g2 two-sec">
    <section class="card sec-card" aria-labelledby="calT"><h2 id="calT" class="h3">📅 Last 4 weeks</h2>
      <div class="cal" role="list">${cal.slice(0, 7).map(c => `<span class="cal-h" aria-hidden="true">${c[3].slice(0, 2)}</span>`).join('')}${cal.map(c => `<span role="listitem" class="cal-d ${c[2] ? 'on' : ''}" aria-label="${c[0]}${c[2] ? ', studied' : ''}">${c[2] ? '🌱' : c[1]}</span>`).join('')}</div></section>
    ${r ? `<section class="card sec-card" aria-labelledby="wsT2"><h2 id="wsT2" class="h3">📄 Worksheet results <span class="muted" style="font-size:.8em">${esc(set().date)}</span></h2>
      <ul class="res-list">${r.summary.map(x => `<li><div class="row between"><b>${esc(x[0])}</b><span class="tag">${esc(x[1])}</span></div><p class="muted">${esc(x[2])}</p></li>`).join('')}</ul></section>` : ''}
  </div>
  <section class="sec" aria-labelledby="accT">${secHead('accT', '🎯 How often I get each word right')}
  <div class="card"><ul class="acc-list">${ws.map(w => { const s = st(w.id); const tot = s.right + s.wrong; const pc = tot ? Math.round(s.right / tot * 100) : 0; return `<li><a class="wordlink en" href="#/cards/${w.id}">${esc(w.w)}</a><span class="slot">${weak(w.id) ? '<span class="tag coral">Review</span>' : ''}</span><div class="bar" role="img" aria-label="${tot ? pc + ' percent right' : 'not tried yet'}"><i style="width:${pc}%;background:${pc >= 80 ? 'var(--mint)' : pc >= 50 ? 'var(--sun)' : 'var(--coral)'}"></i></div><span class="pc">${tot ? pc + '%' : '—'}</span></li>`; }).join('')}</ul></div></section>
  <section class="sec" aria-labelledby="histT">${secHead('histT', '🕘 Quiz history')}
  ${S.log.length ? `<table class="t"><thead><tr><th scope="col">Date</th><th scope="col">Quiz</th><th scope="col">Score</th><th scope="col">Missed words</th></tr></thead><tbody>${S.log.slice(0, 40).map(l => `<tr><td>${esc(l.d)}</td><td>${MN[l.mode] || esc(l.mode)}</td><td><b>${l.score}/${l.total}</b></td><td class="en">${(l.missed || []).map(esc).join(', ')}</td></tr>`).join('')}</tbody></table>` : '<div class="card empty-row">No quizzes yet. <a href="#/quiz">Go to quizzes</a></div>'}</section>`;
};

/* ================= 설정 ================= */
V.settings = (el) => {
  const s = S.settings;
  const seg = (key, opts, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" class="${String(s[key]) === String(v) ? 'on' : ''}" aria-pressed="${String(s[key]) === String(v)}" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const row = (title, desc, control) => `<div class="set-row"><div class="sr-t"><p class="sr-title">${title}</p>${desc ? `<p class="muted">${desc}</p>` : ''}</div><div class="sr-c">${control}</div></div>`;
  const dev = window.DEV_SESSION || {};
  el.innerHTML = `${pageHead('Settings', 'Changes are saved right away.')}
  <div class="grid g2 two-sec">
    <section class="card sec-card" aria-labelledby="stMe"><h2 id="stMe" class="h3">🙂 Me</h2>
      ${row('<label for="nm">Name</label>', 'Shown on the home screen.', `<input class="input" id="nm" value="${esc(S.name)}">`)}
      ${row('Korean help', 'Show Korean meanings (for parents).', seg('korean', [[false, 'Off'], [true, 'On']], 'Korean help'))}
      ${row('Reading speed', '', seg('rate', [[0.6, 'Slow'], [0.85, 'Normal'], [1, 'Fast']], 'Reading speed') + sayBtn('The little mouse will creep quietly past the sleeping cat.', 'Try the reading speed'))}
    </section>
    <section class="card sec-card" aria-labelledby="stView"><h2 id="stView" class="h3">🎨 Screen</h2>
      ${row('Theme', '', seg('theme', [['day', '☀️ Day'], ['night', '🌙 Night']], 'Theme'))}
      ${row('Text size', '', seg('size', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']], 'Text size'))}
      ${row('Moving pictures', '', seg('motion', [['on', 'Move'], ['off', 'Stop']], 'Moving pictures'))}
      ${row('Picture hints', '', seg('picFirst', [[false, 'Tap to show'], [true, 'Always']], 'Picture hints'))}
    </section>
  </div>
  <section class="sec" aria-labelledby="stBk">${secHead('stBk', '☁️ Sync & backup')}
    <div class="card sec-card">${row('Family sync', `Stars, quiz scores, sentences, review words, units and materials are the same on every device that has the family code. <span id="syncState" role="status">${syncText()}</span>`, Cloud.on ? '<button class="btn sm" id="syncNow"><span aria-hidden="true">↻</span> Sync now</button>' : '<a class="btn sm sky" href="#/works">Connect</a>')}
    ${row('Back up to a file', 'Keep a copy of the records as a file.', `<div class="row"><button class="btn sun" id="exp"><span aria-hidden="true">⬇️</span> Export</button><label class="btn"><span aria-hidden="true">⬆️</span> Import<input type="file" id="imp" accept="application/json" class="sr"></label></div>`)}
    ${row('Start over', Cloud.on ? 'Erase all learning records on every connected device. Drawings stay.' : 'Erase all learning records on this device. Drawings stay.', '<button class="btn coral" id="rst">Start over</button>')}</div></section>
  <section class="sec" aria-labelledby="stPj">${secHead('stPj', '🛠 Project')}
    <div class="card sec-card">
      ${row('<label for="devName">Session name</label>', '', `<input class="input" lang="ko" id="devName" value="${esc(S.devName || dev.name || '')}">`)}
      ${row('Session link', `<a href="${esc(dev.url || '')}" target="_blank" rel="noopener" class="brk">${esc(dev.url || '')}</a>`, '<button class="btn sm" id="copyDev"><span aria-hidden="true">📋</span> Copy</button>')}
      ${row('Source', `<a href="${esc(dev.repo || '')}" target="_blank" rel="noopener" class="brk">${esc(dev.repo || '')}</a>`, '')}
      ${row('Started', esc(dev.date || ''), '')}
    </div></section>
  <section class="sec" aria-labelledby="stVer">${secHead('stVer', '📝 Version history')}
    <div class="card"><ol class="ver-list">${window.VERSIONS.map(v => `<li><div class="vl-h"><b>v${v[0]}</b><span class="muted">${v[1]}</span></div><p>${esc(v[2])}</p></li>`).join('')}</ol></div>
    <p class="muted foot-note">Design system: Malang v1.4 — cream paper, 5 crayon colors, sticker buttons, Fredoka · Andika</p></section>`;
  $('#nm').onchange = e => { S.name = e.target.value.trim() || 'Charles'; save(); toast('Name changed'); paintTop(); };
  $('#devName').onchange = e => { S.devName = e.target.value.trim(); save(); toast('Saved'); };
  $('#copyDev').onclick = async () => { try { await navigator.clipboard.writeText(dev.url); toast('Link copied'); } catch (er) { toast(dev.url); } };
  $$('[data-k]', el).forEach(b => b.onclick = () => { let v = b.dataset.v; if (b.dataset.k === 'rate') v = +v; if (b.dataset.k === 'picFirst' || b.dataset.k === 'korean') v = v === 'true'; s[b.dataset.k] = v; save(); applySettings(); route(); });
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = `charles-study-${today()}.json`; a.click(); };
  const keepLocal = n => { n.works = S.works; n.worksPref = S.worksPref; n.settings = S.settings; n.devName = S.devName; n.epoch = Date.now(); n.starsBy = { [DEV]: n.stars || 0 }; return n; };
  $('#imp').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.sets) throw 0; const set0 = d.settings; S = keepLocal(d); if (set0) S.settings = set0; save(); applySettings(); toast('Imported'); route(); } catch (er) { toast('Could not read the file'); } };
  $('#rst').onclick = () => { if (confirm(Cloud.on ? 'Erase all learning records on every connected device?' : 'Erase all records and start over?')) { S = keepLocal(fresh()); save(); applySettings(); route(); } };
  const sn = $('#syncNow'); if (sn) sn.onclick = async () => { sn.disabled = true; $('#syncState').textContent = '↻ Syncing…'; await Sync.run(true); paintSync(); sn.disabled = false; };
};

/* ================= My Works (그림 보관함) ================= */
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const niceDate = s => { const [y, m, d] = s.split('-').map(Number); return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`; };
const COLORS = [['Red', [220, 50, 50], 'Fiery'], ['Orange', [245, 140, 40], 'Tangerine'], ['Yellow', [245, 210, 50], 'Sunny'], ['Green', [60, 170, 80], 'Forest'], ['Blue', [50, 110, 220], 'Ocean'], ['Purple', [140, 80, 200], 'Magic'], ['Pink', [240, 120, 170], 'Bubblegum'], ['Brown', [130, 85, 50], 'Cocoa'], ['Black', [35, 35, 40], 'Midnight'], ['Gray', [140, 140, 145], 'Pencil']];
const BADGES = [[1, '🖍️', 'First Drawing'], [5, '🌱', 'Rising Artist'], [10, '🌟', 'Super Artist'], [25, '🏅', 'Master Artist'], [50, '🏆', 'Gallery Legend'], [100, '👑', 'Art Royalty']];
const ensureW = () => { S.works ||= []; S.worksPref ||= { auto: true, clean: true, sort: 'new', view: 'grid' }; };
ensureW();
const b64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
/* 가족 클라우드: 가족 코드를 넣은 기기(폰·아이패드·맥)끼리 같은 그림을 봄 */
const Cloud = {
  avail: false, on: false, setup: false, checked: false, list: [], loadedAt: 0, busy: false,
  async status() { try { const r = await fetch('/api/auth', { cache: 'no-store' }); if (!r.ok) throw 0; const j = await r.json(); this.avail = true; this.on = !!j.authed; this.setup = !!j.setup; } catch (e) { this.avail = false; this.on = false; } this.checked = true; if (this.on) { try { this.list = JSON.parse(localStorage.getItem('charles-works-cache') || '[]'); } catch (e) {} } },
  async auth(code, mode) { const r = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, mode }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Could not connect'); this.on = true; this.setup = false; },
  async signout() { await fetch('/api/auth', { method: 'DELETE' }).catch(() => {}); this.on = false; this.list = []; localStorage.removeItem('charles-works-cache'); },
  async load() { const r = await fetch('/api/works', { cache: 'no-store' }); if (r.status === 401) { this.on = false; return; } if (!r.ok) throw new Error('load'); this.list = await r.json(); this.loadedAt = Date.now(); try { localStorage.setItem('charles-works-cache', JSON.stringify(this.list)); } catch (e) {} },
  img(id, k) { const w = this.list.find(x => x.id === id); return `/api/img?id=${encodeURIComponent(id)}&k=${k}&v=${w ? w.v : 0}`; },
  async put(meta, blobs) { const body = { meta }; for (const k of ['o', 'f', 't']) if (blobs[k]) body[k] = await b64(blobs[k]); const r = await fetch('/api/works', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error('upload'); const j = await r.json(); meta.v = j.v; return j; },
  async meta(m) { const r = await fetch('/api/works', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meta: m }) }); if (!r.ok) throw new Error('save'); try { localStorage.setItem('charles-works-cache', JSON.stringify(this.list)); } catch (e) {} },
  async del(id) { const r = await fetch('/api/works?id=' + encodeURIComponent(id), { method: 'DELETE' }); if (!r.ok) throw new Error('delete'); }
};

/* 학습 기록 동기화 (v1.8): 가족 클라우드에 연결된 기기끼리 같은 기록 — 기기마다 다른 것은 화면 설정·devName뿐 */
const SYNC_KEYS = ['name', 'sets', 'active', 'stats', 'log', 'sentences', 'sentT', 'materials', 'days', 'stars', 'starsBy', 'customPic', 'del', 'epoch', 'u'];
const syncPart = o => { const d = {}; for (const k of SYNC_KEYS) if (o[k] !== undefined) d[k] = o[k]; return d; };
function mergeDocs(a, b) {
  // a, b: 동기화 문서. "Start over"·"Import"(epoch)가 더 최근인 쪽이 통째로 이김
  if ((a.epoch || 0) !== (b.epoch || 0)) return JSON.parse(JSON.stringify((a.epoch || 0) > (b.epoch || 0) ? a : b));
  const [nw, od] = (a.u || 0) >= (b.u || 0) ? [a, b] : [b, a];
  const del = {}; for (const src of [a.del || {}, b.del || {}]) for (const [kind, m] of Object.entries(src)) { del[kind] ||= {}; for (const [id, t] of Object.entries(m)) del[kind][id] = Math.max(del[kind][id] || 0, t); }
  const gone = (kind, id) => !!(del[kind] && del[kind][id]);
  const byId = (x, y, kind) => { const out = [], seen = new Set(); for (const it of [...(x || []), ...(y || [])]) { if (seen.has(it.id) || gone(kind, it.id)) continue; seen.add(it.id); out.push(it); } return out; };
  const m = { epoch: a.epoch || 0, u: Math.max(a.u || 0, b.u || 0), del };
  m.name = nw.name || od.name;
  m.sets = byId(nw.sets, od.sets, 'sets');
  m.active = m.sets.some(x => x.id === nw.active) ? nw.active : (m.sets[0] || {}).id;
  m.stats = {};
  for (const sid of new Set([...Object.keys(nw.stats || {}), ...Object.keys(od.stats || {})])) {
    const N = (nw.stats || {})[sid] || {}, O = (od.stats || {})[sid] || {}, r = m.stats[sid] = {};
    for (const wid of new Set([...Object.keys(N), ...Object.keys(O)])) {
      const x = N[wid], y = O[wid]; if (!x || !y) { r[wid] = { ...(x || y) }; continue; }
      const [hi, lo] = (y.t || 0) > (x.t || 0) ? [y, x] : [x, y];
      r[wid] = { ...lo, ...hi, right: Math.max(x.right || 0, y.right || 0), wrong: Math.max(x.wrong || 0, y.wrong || 0) };
    }
  }
  const lg = new Map(); for (const e of [...(a.log || []), ...(b.log || [])]) lg.set(e.t + ':' + e.mode, e);
  m.log = [...lg.values()].sort((p, q) => q.t - p.t).slice(0, 300);
  m.sentences = {}; m.sentT = {};
  for (const k of new Set([...Object.keys(a.sentences || {}), ...Object.keys(b.sentences || {})])) {
    const ta = (a.sentT || {})[k] || 0, tb = (b.sentT || {})[k] || 0;
    let src; if (ta !== tb) src = ta > tb ? a : b; else src = ((nw.sentences || {})[k] || '').trim() ? nw : od;
    m.sentences[k] = (src.sentences || {})[k] ?? ''; if (ta || tb) m.sentT[k] = Math.max(ta, tb);
  }
  m.materials = byId(nw.materials, od.materials, 'materials').sort((p, q) => String(q.date || '').localeCompare(String(p.date || '')));
  m.days = [...new Set([...(a.days || []), ...(b.days || [])])].sort().slice(-400);
  m.starsBy = {}; for (const src of [a.starsBy || {}, b.starsBy || {}]) for (const [d, n] of Object.entries(src)) m.starsBy[d] = Math.max(m.starsBy[d] || 0, n);
  m.stars = Object.values(m.starsBy).reduce((p, q) => p + q, 0);
  m.customPic = {}; for (const k of new Set([...Object.keys(a.customPic || {}), ...Object.keys(b.customPic || {})])) {
    const t = gone('customPic', k) ? del.customPic[k] : 0; const has = (a.customPic || {})[k] || (b.customPic || {})[k];
    if (has && (!t || (typeof has === 'number' && has > t))) m.customPic[k] = has;
  }
  return m;
}
const Sync = {
  v: +(localStorage.getItem('charles-state-v') || 0), last: localStorage.getItem('charles-state-last') || '', at: +(localStorage.getItem('charles-state-at') || 0),
  busy: false, again: false, err: '', timer: 0, pulledAt: 0,
  setV(v, doc) { this.v = v; this.last = JSON.stringify(doc); this.at = Date.now(); this.err = '';
    try { localStorage.setItem('charles-state-v', v); localStorage.setItem('charles-state-last', this.last); localStorage.setItem('charles-state-at', this.at); } catch (e) {} paintSync(); },
  apply(doc) { const before = JSON.stringify(syncPart(S)); Object.assign(S, doc); for (const k of SYNC_KEYS) if (doc[k] === undefined) delete S[k]; S._sh = {}; for (const [sid, m] of Object.entries(S.stats || {})) for (const [wid, x] of Object.entries(m)) S._sh[sid + ':' + wid] = `${x.right | 0},${x.wrong | 0},${+!!x.known},${+!!x.review}`; save(true); return before !== JSON.stringify(syncPart(S)); },
  kick() { if (!Cloud.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 1500); },
  async run(pull) {
    if (!Cloud.on) return; if (this.busy) { this.again = true; return; } this.busy = true; let changed = false;
    try {
      for (let tries = 0; tries < 4; tries++) {
        let base = this.v, remote = null;
        if (pull || tries) { const r = await fetch('/api/state', { cache: 'no-store' }); if (r.status === 401) { Cloud.on = false; break; } if (!r.ok) throw 0; const j = await r.json(); remote = j.doc; base = j.v; this.pulledAt = Date.now(); }
        let mine = syncPart(S);
        if (remote) { const m = mergeDocs(mine, remote); changed = this.apply(m) || changed; mine = syncPart(S); if (JSON.stringify(mine) === JSON.stringify(remote)) { this.setV(base, mine); break; } }
        else if (base === this.v && JSON.stringify(mine) === this.last) break;
        const r = await fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doc: mine, base }) });
        if (r.status === 401) { Cloud.on = false; break; } if (!r.ok) throw 0;
        const j = await r.json(); if (j.ok) { this.setV(j.v, mine); break; } pull = true; // 다른 기기가 먼저 바꿈 → 다시 합치기
      }
    } catch (e) { this.err = 'offline'; paintSync(); }
    this.busy = false;
    if (changed) onRemoteChange();
    if (this.again) { this.again = false; this.run(); }
  }
};
window.__syncKick = () => Sync.kick();
function onRemoteChange() {
  paintTop(); const a = document.activeElement;
  if (a && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)) return; // 글쓰는 중에는 화면을 바꾸지 않음
  if (document.querySelector('dialog[open]')) return;
  if (!location.hash.startsWith('#/works')) route();
}
function paintSync() { const e = document.getElementById('syncState'); if (e) e.innerHTML = syncText(); }
function syncText() {
  if (!Cloud.checked) return 'Checking…';
  if (!Cloud.on) return Cloud.avail ? '✗ Not connected — records stay on this device only.' : '✗ Offline — records are saved on this device.';
  if (Sync.err) return '⚠ Could not reach the family cloud. Will try again.';
  if (!Sync.at) return '↻ Syncing…';
  const d = new Date(Sync.at); return `✓ Synced at ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
/* 자료 사진·단어 그림도 클라우드에 (기기에는 캐시) */
async function picGet(k) {
  const v = await idb.get(k).catch(() => null); if (v || !Cloud.on) return v || null;
  try { const r = await fetch('/api/blob?key=' + encodeURIComponent(k), { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); if (j && j.data) { idb.put(k, j.data).catch(() => {}); return j.data; } } catch (e) {}
  return null;
}
async function picPut(k, v) { await idb.put(k, v); if (Cloud.on) await fetch('/api/blob', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: k, data: v }) }).catch(() => {}); }
async function picDel(prefix, n) {
  if (n === undefined) await idb.del(prefix).catch(() => {}); else for (let i = 0; i < n; i++) await idb.del(prefix + i).catch(() => {});
  if (Cloud.on) await fetch('/api/blob?prefix=' + encodeURIComponent(prefix), { method: 'DELETE' }).catch(() => {});
}
async function pushLocalPics() {
  if (!Cloud.on) return; try {
    const r = await fetch('/api/blob', { cache: 'no-store' }); if (!r.ok) return; const have = new Set(await r.json());
    const keys = (await idb.keys()).filter(k => typeof k === 'string' && /^(mat|word):/.test(k) && !have.has(k));
    for (const k of keys) { const v = await idb.get(k); if (typeof v === 'string') await fetch('/api/blob', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: k, data: v }) }); }
  } catch (e) {}
}
async function cloudStart() { await Sync.run(true); pushLocalPics(); }
const WL = () => Cloud.on ? Cloud.list : S.works;
const metaOf = w => ({ id: w.id, title: w.title, date: w.date, added: w.added, tags: w.tags, note: w.note, fav: w.fav, rot: w.rot || 0, quad: w.quad || null, clean: w.clean !== false, straightened: !!w.straightened, colors: w.colors || [], w: w.w, h: w.h });
async function persistMeta(w, fields) { if (Cloud.on) { try { await Cloud.meta({ id: w.id, ...fields }); } catch (e) { toast('Could not save to the family cloud — try again'); } } else save(); }
async function getBlob(id, k) { if (Cloud.on) { const r = await fetch(Cloud.img(id, k)); return r.ok ? r.blob() : null; } const b = await idb.get({ o: 'worko:', f: 'work:', t: 'workt:' }[k] + id).catch(() => null); return typeof b === 'string' ? (await fetch(b)).blob() : b; }
const loadImg = blob => new Promise((res, rej) => { const u = URL.createObjectURL(blob); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = e => { URL.revokeObjectURL(u); rej(e); }; im.src = u; });
const toBlob = (c, q = .88) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
const canvasOf = (src, max) => { const k = Math.min(1, max / Math.max(src.width, src.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c; };
const rotateCanvas = (src, q) => { q = ((q % 4) + 4) % 4; if (!q) return src; const c = document.createElement('canvas'); c.width = q % 2 ? src.height : src.width; c.height = q % 2 ? src.width : src.height; const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(q * Math.PI / 2); g.drawImage(src, -src.width / 2, -src.height / 2); return c; };

/* 종이 모서리 찾기: 축소 → 흐림 → Otsu 이진화 → 가장 큰 밝은 덩어리 → 대각 극점 4개 */
function detectQuad(src) {
  const sm = canvasOf(src, 360), w = sm.width, h = sm.height, d = sm.getContext('2d').getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
  const b = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += g[yy * w + xx]; n++; } } b[y * w + x] = s / n; }
  const hist = new Array(256).fill(0); b.forEach(v => hist[v | 0]++);
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i]; let sB = 0, wB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; t = i; } }
  const lab = new Int32Array(w * h).fill(-1); let bestId = -1, bestN = 0, id = 0, pts = null;
  for (let s0 = 0; s0 < w * h; s0++) { if (lab[s0] !== -1 || b[s0] <= t) continue; const st = [s0], mine = []; lab[s0] = id;
    while (st.length) { const p = st.pop(); mine.push(p); const x = p % w, y = (p / w) | 0; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) if (q >= 0 && lab[q] === -1 && b[q] > t) { lab[q] = id; st.push(q); } }
    if (mine.length > bestN) { bestN = mine.length; bestId = id; pts = mine; } id++; }
  if (!pts || bestN < w * h * .12) return null;
  let tl, tr, br, bl, a = Infinity, bb = -Infinity, c = -Infinity, e = Infinity, minX = w, maxX = 0, minY = h, maxY = 0;
  for (const p of pts) { const x = p % w, y = (p / w) | 0; if (x + y < a) { a = x + y; tl = [x, y]; } if (x + y > bb) { bb = x + y; br = [x, y]; } if (x - y > c) { c = x - y; tr = [x, y]; } if (x - y < e) { e = x - y; bl = [x, y]; } minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  if (maxX - minX > w * .985 && maxY - minY > h * .985) return null;
  const k = src.width / w, cx = (tl[0] + tr[0] + br[0] + bl[0]) / 4, cy = (tl[1] + tr[1] + br[1] + bl[1]) / 4;
  return [tl, tr, br, bl].map(([x, y]) => [Math.round((x + (cx - x) * .008) * k), Math.round((y + (cy - y) * .008) * k)]);
}
const fullQuad = c => [[0, 0], [c.width, 0], [c.width, c.height], [0, c.height]];
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
function homography(dst, srcQ) { // 목표 사각형 좌표 → 원본 좌표
  const A = [], B = []; for (let i = 0; i < 4; i++) { const [u, v] = dst[i], [x, y] = srcQ[i]; A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); B.push(x); A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); B.push(y); }
  for (let i = 0; i < 8; i++) { let m = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; [B[i], B[m]] = [B[m], B[i]];
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; } }
  return B.map((v, i) => v / A[i][i]).concat(1);
}
function warp(src, q, max = 2000) {
  let W = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), H = Math.max(dist(q[0], q[3]), dist(q[1], q[2])); const k = Math.min(1, max / Math.max(W, H)); W = Math.max(8, Math.round(W * k)); H = Math.max(8, Math.round(H * k));
  const Hm = homography([[0, 0], [W, 0], [W, H], [0, H]], q), sd = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, sw = src.width, sh = src.height;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d').createImageData(W, H), od = o.data;
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const z = Hm[6] * u + Hm[7] * v + 1, x = (Hm[0] * u + Hm[1] * v + Hm[2]) / z, y = (Hm[3] * u + Hm[4] * v + Hm[5]) / z;
    const x0 = Math.max(0, Math.min(sw - 2, x | 0)), y0 = Math.max(0, Math.min(sh - 2, y | 0)), fx = Math.min(1, Math.max(0, x - x0)), fy = Math.min(1, Math.max(0, y - y0)), i0 = (y0 * sw + x0) * 4, i1 = i0 + sw * 4, oi = (v * W + u) * 4;
    for (let ch = 0; ch < 3; ch++) od[oi + ch] = (sd[i0 + ch] * (1 - fx) + sd[i0 + 4 + ch] * fx) * (1 - fy) + (sd[i1 + ch] * (1 - fx) + sd[i1 + 4 + ch] * fx) * fy; od[oi + 3] = 255; }
  out.getContext('2d').putImageData(o, 0, 0); return out;
}
function cleanColors(c) { // 종이를 하얗게: 채널별 1%·97% 지점으로 레벨 조정
  const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height), d = im.data, n = d.length / 4, lo = [], hi = [];
  for (let ch = 0; ch < 3; ch++) { const hst = new Uint32Array(256); for (let i = ch; i < d.length; i += 4) hst[d[i]]++; let acc = 0, l = 0, h = 255; for (let v = 0; v < 256; v++) { acc += hst[v]; if (acc < n * .01) l = v; if (acc < n * .97) h = v; } lo[ch] = Math.min(l, 60); hi[ch] = Math.max(h, lo[ch] + 40); }
  for (let i = 0; i < d.length; i += 4) for (let ch = 0; ch < 3; ch++) { const v = (d[i + ch] - lo[ch]) / (hi[ch] - lo[ch]); d[i + ch] = Math.max(0, Math.min(255, Math.pow(Math.max(0, v), .92) * 255)); }
  g.putImageData(im, 0, 0); return c;
}
function analyzeColors(c) {
  const sm = canvasOf(c, 60), d = sm.getContext('2d').getImageData(0, 0, sm.width, sm.height).data, cnt = new Map();
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx > 225 && mx - mn < 30) continue; // 종이색 제외
    let bi = 0, bd = Infinity; COLORS.forEach(([, rgb], k) => { const dd = (r - rgb[0]) ** 2 + (g - rgb[1]) ** 2 + (b - rgb[2]) ** 2; if (dd < bd) { bd = dd; bi = k; } }); cnt.set(bi, (cnt.get(bi) || 0) + 1); }
  const tot = [...cnt.values()].reduce((x, y) => x + y, 0);
  const order = [...cnt.entries()].filter(([, v]) => v >= tot * .08).sort((a, b) => b[1] - a[1]).map(([k]) => COLORS[k][0]);
  return order.length ? order.slice(0, 3) : ['Gray'];
}
const autoTitle = colors => { const c = COLORS.find(x => x[0] === colors[0]) || COLORS[9]; const n = WL().filter(w => w.title.startsWith(`${c[2]} ${c[0]}`)).length + 1; return `${c[2]} ${c[0]} #${n}`; };

/* 사진 한 장 처리: 원본 보관 → (자동) 펴기·자르기 → 색 보정 → 저장 */
async function processWork(rec, srcBlob, opt) {
  const im = await loadImg(srcBlob); let base = rotateCanvas(canvasOf(im, 2400), rec.rot || 0);
  let q = opt.quad || (opt.auto ? detectQuad(base) : null); rec.quad = q; rec.straightened = !!q;
  let out = q ? warp(base, q, 1800) : canvasOf(base, 1800); if (opt.clean) out = cleanColors(out); rec.clean = !!opt.clean;
  rec.w = out.width; rec.h = out.height; rec.colors = analyzeColors(out);
  return { f: await toBlob(canvasOf(out, 1800), .86), t: await toBlob(canvasOf(out, 480), .8) };
}
async function storeWork(rec, blobs, isNew) {
  if (Cloud.on) { await Cloud.put(metaOf(rec), blobs); if (isNew) Cloud.list.unshift(rec); try { localStorage.setItem('charles-works-cache', JSON.stringify(Cloud.list)); } catch (e) {} }
  else { for (const [k, p] of [['o', 'worko:'], ['f', 'work:'], ['t', 'workt:']]) if (blobs[k]) await idb.put(p + rec.id, blobs[k]); if (isNew) S.works.unshift(rec); save(); }
  dropThumb(rec.id);
}
async function addWorks(files) {
  ensureW();
  files = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp|gif)$/i.test(f.name)); if (!files.length) return toast('Please choose picture files');
  if (!Cloud.on) try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  const before = WL().length, bar = () => $('#wkProg'); let done = 0;
  for (const f of files) {
    if (bar()) bar().textContent = `${Cloud.on ? 'Fixing & saving to the family cloud' : 'Fixing photo'} ${done + 1} of ${files.length}…`;
    await new Promise(r => setTimeout(r, 30));
    try { const id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); const o = await toBlob(canvasOf(await loadImg(f), 1800), .85);
      const rec = { id, title: '', date: ymd(f.lastModified || Date.now()), added: Date.now(), tags: [], note: '', fav: false, rot: 0 };
      const blobs = await processWork(rec, o, { auto: S.worksPref.auto, clean: S.worksPref.clean }); rec.title = autoTitle(rec.colors);
      await storeWork(rec, { o, ...blobs }, true); done++;
    } catch (e) { toast(Cloud.on ? `Could not save ${f.name} — check the internet` : `Could not open ${f.name}`); }
  }
  if (bar()) bar().textContent = '';
  if (done) { burst(); addStars(done); const badge = BADGES.filter(b => before < b[0] && WL().length >= b[0]).pop();
    toast(badge ? `${badge[1]} New badge: ${badge[2]}!` : `🎨 ${done} drawing${done > 1 ? 's' : ''} added${S.worksPref.auto ? ' and straightened' : ''}!`); }
  if (location.hash.startsWith('#/works')) route();
}
async function uploadLocal() {
  const list = [...S.works]; let n = 0; const bar = () => $('#wkProg');
  for (const w of list) { if (bar()) bar().textContent = `Moving to the family cloud ${n + 1} of ${list.length}…`;
    try { const blobs = { o: await getBlobLocal(w.id, 'o'), f: await getBlobLocal(w.id, 'f'), t: await getBlobLocal(w.id, 't') }; if (!blobs.f) continue;
      await Cloud.put(metaOf(w), blobs); Cloud.list.unshift(w); for (const p of ['work:', 'workt:', 'worko:']) await idb.del(p + w.id); S.works = S.works.filter(x => x !== w); save(); n++;
    } catch (e) { toast('Stopped — check the internet and try again'); break; } }
  if (bar()) bar().textContent = ''; if (n) { toast(`☁️ ${n} drawing${n > 1 ? 's' : ''} moved to the family cloud`); burst(); } route();
}
async function getBlobLocal(id, k) { const b = await idb.get({ o: 'worko:', f: 'work:', t: 'workt:' }[k] + id).catch(() => null); return typeof b === 'string' ? (await fetch(b)).blob() : b; }
const thumbs = new Map();
async function thumbURL(id, full) { if (Cloud.on) return Cloud.img(id, full ? 'f' : 't'); const k = (full ? 'work:' : 'workt:') + id; if (thumbs.has(k)) return thumbs.get(k); const b = await idb.get(k).catch(() => null); if (!b) return ''; const u = typeof b === 'string' ? b : URL.createObjectURL(b); thumbs.set(k, u); return u; }
const dropThumb = id => ['work:', 'workt:'].forEach(p => { const u = thumbs.get(p + id); if (u && u.startsWith('blob:')) URL.revokeObjectURL(u); thumbs.delete(p + id); });

function worksList() {
  const p = S.worksPref, q = (p.q || '').trim().toLowerCase();
  let l = WL().filter(w => (p.f === 'fav' ? w.fav : p.f && p.f.startsWith('c:') ? (w.colors || []).includes(p.f.slice(2)) : p.f && p.f.startsWith('t:') ? w.tags.includes(p.f.slice(2)) : true));
  if (q) l = l.filter(w => [w.title, w.note, w.tags.join(' '), (w.colors || []).join(' '), w.date, niceDate(w.date)].join(' ').toLowerCase().includes(q));
  const s = p.sort; l.sort((a, b) => s === 'old' ? a.date.localeCompare(b.date) || a.added - b.added : s === 'az' ? a.title.localeCompare(b.title) : b.date.localeCompare(a.date) || b.added - a.added);
  return l;
}
V.works = (el) => {
  ensureW();
  if (!Cloud.checked) { el.innerHTML = '<p class="muted" role="status">Opening the gallery…</p>'; Cloud.status().then(() => Cloud.on ? Cloud.load().catch(() => {}) : 0).then(() => { if (location.hash.startsWith('#/works')) route(); }); return; }
  if (Cloud.on && Date.now() - Cloud.loadedAt > 15000 && !Cloud.busy) { Cloud.busy = true; Cloud.load().then(() => { Cloud.busy = false; if (location.hash.startsWith('#/works') && !document.querySelector('dialog[open]')) route(); }).catch(() => { Cloud.busy = false; }); }
  const p = S.worksPref, all = WL(), list = worksList(), n = all.length;
  const cloudCard = !Cloud.avail ? '' : Cloud.on
    ? (S.works.length ? `<section class="card cloud-card sun" aria-labelledby="ccT"><span class="dz-ic" aria-hidden="true">📲</span><div><h2 id="ccT" class="h3">${S.works.length} drawing${S.works.length > 1 ? 's are' : ' is'} only on this device</h2><p class="muted">Move them to the family cloud so every device can see them.</p></div><button class="btn sun" id="ccUp">Move to cloud <span aria-hidden="true">☁️</span></button></section>` : '')
    : `<section class="card cloud-card sky" aria-labelledby="ccT"><span class="dz-ic" aria-hidden="true">☁️</span><div><h2 id="ccT" class="h3">${Cloud.setup ? 'Create a family code' : 'Connect to the family cloud'}</h2>
       <p class="muted">${Cloud.setup ? 'Pick a code (4+ letters or numbers). Enter the same code once on the phone, iPad and Mac — then drawings and learning records show up everywhere.' : 'Enter the family code once on this device to share drawings and learning records with the phone, iPad and Mac.'}</p></div>
       <form id="ccF" class="cc-form" autocomplete="off"><label for="ccC" class="sr">Family code</label><input class="input" id="ccC" type="password" autocomplete="current-password" placeholder="Family code" minlength="4" required>
       ${Cloud.setup ? '<label for="ccC2" class="sr">Type the code again</label><input class="input" id="ccC2" type="password" placeholder="Type it again" minlength="4" required>' : ''}
       <button class="btn sun">${Cloud.setup ? 'Create' : 'Connect'}</button><p class="cc-err" id="ccE" role="status"></p></form></section>`;
  const next = BADGES.find(b => n < b[0]), got = BADGES.filter(b => n >= b[0]);
  const tags = [...new Set(all.flatMap(w => w.tags))].sort(), cols = COLORS.map(c => c[0]).filter(c => all.some(w => (w.colors || []).includes(c)));
  const seg = (key, opts, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" class="${p[key] === v ? 'on' : ''}" aria-pressed="${p[key] === v}" data-wp="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
  const chip = (v, t, extra = '') => `<button type="button" class="fchip ${(p.f || '') === v ? 'on' : ''}" aria-pressed="${(p.f || '') === v}" data-wf="${v}">${extra}${t}</button>`;
  let lastMonth = '';
  const items = list.map(w => { const m = w.date.slice(0, 7); const head = p.sort !== 'az' && m !== lastMonth ? `<h2 class="month">${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}</h2>` : ''; lastMonth = m;
    return `${head}<figure class="work ${p.view === 'wall' ? 'framed' : ''}" style="--tilt:${((w.id.charCodeAt(2) % 5) - 2) * .8}deg"><button type="button" class="work-open" data-open="${w.id}" aria-label="${esc(w.title)}, ${niceDate(w.date)}. Open"><img data-thumb="${w.id}" alt="" width="320" height="240"></button>
      <figcaption><span class="wt">${esc(w.title)}</span><span class="wd">${niceDate(w.date)}</span></figcaption>
      <button type="button" class="favbtn ${w.fav ? 'on' : ''}" data-fav="${w.id}" aria-pressed="${w.fav}" aria-label="Favorite ${esc(w.title)}"><span aria-hidden="true">${w.fav ? '★' : '☆'}</span></button></figure>`; }).join('');
  el.innerHTML = `${pageHead('My Works', `${n} drawing${n === 1 ? '' : 's'} by ${esc(S.name)} · ${Cloud.on ? '<span class="cloud-on">☁️ Family cloud — same on every device</span>' : 'saved on this device'}`,
    `${n ? `<button class="btn" id="wkRand"><span aria-hidden="true">🎲</span> Surprise me</button><button class="btn" id="wkShow"><span aria-hidden="true">▶</span> Slideshow</button>` : ''}<button class="btn sun" id="wkAdd"><span aria-hidden="true">＋</span> Add drawings</button>`)}
  ${cloudCard}
  <input type="file" id="wkFile" accept="image/*" multiple class="sr" tabindex="-1" aria-hidden="true">
  <section class="dropzone ${n ? 'slim' : ''}" id="wkDrop" aria-labelledby="dzT">
    <span class="dz-ic" aria-hidden="true">🖼️</span>
    <div><p id="dzT" class="dz-t">Drop photos of drawings here</p><p class="muted">or <button type="button" class="linklike" id="wkAdd2">choose files</button> · paste with Ctrl/⌘ + V · many at once is OK</p></div>
    <div class="dz-opts">${row2('Auto straighten', 'wkAuto', p.auto)}${row2('Clean colors', 'wkClean', p.clean)}</div>
    <p class="dz-prog" id="wkProg" role="status" aria-live="polite"></p>
  </section>
  ${n ? `<div class="badges" aria-label="Artist badges">${got.map(b => `<span class="badge" title="${b[2]}"><span aria-hidden="true">${b[1]}</span> ${b[2]}</span>`).join('')}${next ? `<span class="badge next"><span aria-hidden="true">${next[1]}</span> ${next[0] - n} more for <b>${next[2]}</b><span class="bar sm" aria-hidden="true"><i style="width:${(n - (got.length ? got[got.length - 1][0] : 0)) / (next[0] - (got.length ? got[got.length - 1][0] : 0)) * 100}%"></i></span></span>` : ''}</div>
  <div class="wk-tools">
    <div class="field search"><label for="wkQ" class="sr">Find a drawing</label><input class="input" id="wkQ" type="search" placeholder="🔎 Find by name, color, tag or month" value="${esc(p.q || '')}"></div>
    ${seg('sort', [['new', 'Newest'], ['old', 'Oldest'], ['az', 'A–Z']], 'Sort')}${seg('view', [['grid', 'Grid'], ['wall', 'Wall']], 'View')}
    <button class="btn sm" id="wkZip"><span aria-hidden="true">⬇️</span> Download all</button>
  </div>
  <div class="fchips" role="group" aria-label="Filter">${chip('', 'All')}${chip('fav', 'Favorites', '★ ')}${cols.map(c => chip('c:' + c, c, `<i class="sw" style="background:rgb(${COLORS.find(x => x[0] === c)[1]})"></i>`)).join('')}${tags.map(t => chip('t:' + t, t, '# ')).join('')}</div>
  <p class="muted result-n" role="status">${list.length === n ? '' : `${list.length} of ${n} shown`}</p>
  ${list.length ? `<div class="works ${p.view}">${items}</div>` : '<div class="card empty-row">No drawings match. Try another word.</div>'}`
  : `<section class="card empty"><svg class="mascot" aria-hidden="true"><use href="#tori"/></svg><h2>Your gallery is waiting!</h2><p class="muted">Take a photo of a drawing and add it. Tori will straighten and name it for you.</p></section>`}
  ${Cloud.on ? '<p class="muted cloud-foot">Connected to the family cloud on this device. <button type="button" class="linklike" id="ccOut">Disconnect this device</button></p>' : ''}`;
  function row2(t, id, on) { return `<label class="toggle"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> <span>${t}</span></label>`; }
  const fi = $('#wkFile'); const pickFiles = () => fi.click();
  $('#wkAdd').onclick = pickFiles; $('#wkAdd2').onclick = pickFiles; fi.onchange = () => { addWorks(fi.files); fi.value = ''; };
  $('#wkAuto').onchange = e => { p.auto = e.target.checked; save(); }; $('#wkClean').onchange = e => { p.clean = e.target.checked; save(); };
  if ($('#ccF')) $('#ccF').onsubmit = async e => { e.preventDefault(); const c = $('#ccC').value.trim(), er = $('#ccE');
    if (Cloud.setup && c !== $('#ccC2').value.trim()) { er.textContent = '✗ The two codes are different.'; return; }
    er.textContent = 'Connecting…'; try { await Cloud.auth(c, Cloud.setup ? 'setup' : 'login'); await Cloud.load(); await cloudStart(); toast('☁️ Connected — drawings and learning records now sync'); route(); } catch (x) { er.textContent = '✗ ' + x.message; $('#ccC').focus(); } };
  if ($('#ccUp')) $('#ccUp').onclick = uploadLocal;
  if ($('#ccOut')) $('#ccOut').onclick = async () => { if (!confirm('Disconnect this device from the family cloud? Drawings and records stay safe in the cloud.')) return; await Cloud.signout(); paintTop(); route(); };
  if (!n) return;
  $$('[data-wp]', el).forEach(b => b.onclick = () => { p[b.dataset.wp] = b.dataset.v; save(); route(); });
  $$('[data-wf]', el).forEach(b => b.onclick = () => { p.f = b.dataset.wf; save(); route(); });
  let tq; $('#wkQ').oninput = e => { clearTimeout(tq); tq = setTimeout(() => { p.q = e.target.value; save(); const pos = e.target.selectionStart; route(); const q = $('#wkQ'); q.focus(); q.setSelectionRange(pos, pos); }, 250); };
  $$('[data-open]', el).forEach(b => b.onclick = () => openViewer(b.dataset.open, list.map(w => w.id)));
  $$('[data-fav]', el).forEach(b => b.onclick = () => { const w = WL().find(x => x.id === b.dataset.fav); w.fav = !w.fav; persistMeta(w, { fav: w.fav }); b.classList.toggle('on', w.fav); b.setAttribute('aria-pressed', w.fav); b.firstChild.textContent = w.fav ? '★' : '☆'; if (w.fav) toast('★ Added to favorites'); });
  $('#wkRand').onclick = () => { const w = pick(WL()); openViewer(w.id, WL().map(x => x.id)); };
  $('#wkShow').onclick = () => openViewer(list[0].id, list.map(w => w.id), true);
  $('#wkZip').onclick = downloadZip;
  $$('img[data-thumb]', el).forEach(async im => { im.src = await thumbURL(im.dataset.thumb); });
};
/* 끌어다 놓기·붙여넣기 (My Works 화면에서) */
let dragN = 0;
document.addEventListener('dragenter', e => { if (!location.hash.startsWith('#/works') || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; dragN++; document.body.classList.add('dragging'); });
document.addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; document.body.classList.remove('dragging'); } });
document.addEventListener('dragover', e => { if (location.hash.startsWith('#/works')) e.preventDefault(); });
document.addEventListener('drop', e => { if (!location.hash.startsWith('#/works')) return; e.preventDefault(); dragN = 0; document.body.classList.remove('dragging'); if (e.dataTransfer.files.length) addWorks(e.dataTransfer.files); });
document.addEventListener('paste', e => { if (!location.hash.startsWith('#/works') || e.target.closest('input,textarea')) return; const fs = [...(e.clipboardData || {}).files || []]; if (fs.length) { e.preventDefault(); addWorks(fs); } });

/* 전체화면 보기 */
function openViewer(id, ids, slideshow = false) {
  let i = Math.max(0, ids.indexOf(id)), timer = null, zoom = false;
  const d = document.createElement('dialog'); d.className = 'viewer'; d.setAttribute('aria-label', 'Drawing viewer');
  d.innerHTML = `<div class="vw-top"><p class="vw-title" id="vwT"></p><p class="count" id="vwN"></p><button type="button" class="iconbtn" data-x aria-label="Close"><span aria-hidden="true">✕</span></button></div>
  <div class="vw-stage" id="vwS"><img id="vwI" alt=""></div>
  <div class="vw-bar"><div class="ab-l"><button type="button" class="btn" id="vwP" aria-label="Previous drawing"><span aria-hidden="true">◀</span></button><button type="button" class="btn" id="vwPlay"></button></div>
    <div class="vw-mid"><button type="button" class="say" id="vwF"></button><button type="button" class="btn sm" id="vwE"><span aria-hidden="true">✂️</span> Fix photo</button><button type="button" class="btn sm" id="vwInfo"><span aria-hidden="true">✏️</span> Name & tags</button><button type="button" class="btn sm" id="vwD"><span aria-hidden="true">⬇️</span> Save</button><button type="button" class="btn sm" id="vwX"><span aria-hidden="true">🗑</span> Delete</button></div>
    <div class="ab-r"><button type="button" class="btn sun" id="vwNx" aria-label="Next drawing"><span aria-hidden="true">▶</span></button></div></div>`;
  document.body.append(d);
  const W = () => WL().find(w => w.id === ids[i]);
  const show = async () => { const w = W(); if (!w) return d.close(); zoom = false; d.classList.remove('zoom');
    $('#vwT', d).innerHTML = `<b>${esc(w.title)}</b> <span class="muted">${niceDate(w.date)}${w.tags.length ? ' · ' + w.tags.map(t => '#' + esc(t)).join(' ') : ''}</span>`; $('#vwN', d).textContent = `${i + 1} / ${ids.length}`;
    const img = $('#vwI', d); img.alt = `${w.title}, drawn ${niceDate(w.date)}`; img.classList.remove('in'); img.src = await thumbURL(w.id, true); requestAnimationFrame(() => img.classList.add('in'));
    const f = $('#vwF', d); f.innerHTML = `<span aria-hidden="true">${w.fav ? '★' : '☆'}</span>`; f.setAttribute('aria-pressed', w.fav); f.setAttribute('aria-label', 'Favorite'); f.classList.toggle('on', w.fav); };
  const go = k => { i = (i + k + ids.length) % ids.length; show(); };
  const play = on => { clearInterval(timer); timer = on ? setInterval(() => go(1), 4000) : null; d.classList.toggle('playing', !!on); $('#vwPlay', d).innerHTML = on ? '<span aria-hidden="true">⏸</span> Pause' : '<span aria-hidden="true">▶</span> Slideshow'; };
  $('#vwP', d).onclick = () => go(-1); $('#vwNx', d).onclick = () => go(1); $('#vwPlay', d).onclick = () => play(!timer);
  $('[data-x]', d).onclick = () => d.close();
  $('#vwF', d).onclick = () => { const w = W(); w.fav = !w.fav; persistMeta(w, { fav: w.fav }); show(); };
  $('#vwD', d).onclick = async () => { const w = W(); const a = document.createElement('a'); a.href = await thumbURL(w.id, true); a.download = `${w.date} ${w.title}.jpg`.replace(/[\\/:*?"<>|#]/g, ''); a.click(); };
  $('#vwX', d).onclick = async () => { const w = W(); if (!confirm(`Delete “${w.title}”? ${Cloud.on ? 'It will be removed from every device. ' : ''}This cannot be undone.`)) return;
    if (Cloud.on) { try { await Cloud.del(w.id); } catch (e) { return toast('Could not delete — check the internet'); } Cloud.list = Cloud.list.filter(x => x !== w); try { localStorage.setItem('charles-works-cache', JSON.stringify(Cloud.list)); } catch (e) {} }
    else { for (const k of ['work:', 'workt:', 'worko:']) await idb.del(k + w.id); S.works = S.works.filter(x => x !== w); save(); } dropThumb(w.id); ids.splice(i, 1); toast('Deleted'); if (!ids.length) return d.close(); i = i % ids.length; show(); };
  $('#vwInfo', d).onclick = () => editInfo(W(), show);
  $('#vwE', d).onclick = () => { play(false); fixPhoto(W(), () => { dropThumb(W().id); show(); }); };
  $('#vwS', d).onclick = () => { zoom = !zoom; d.classList.toggle('zoom', zoom); };
  d.addEventListener('keydown', e => { if (e.target.closest('input,textarea')) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); });
  let sx = null; $('#vwS', d).addEventListener('pointerdown', e => sx = e.clientX); $('#vwS', d).addEventListener('pointerup', e => { if (sx !== null && !zoom && Math.abs(e.clientX - sx) > 60) go(e.clientX < sx ? 1 : -1); sx = null; });
  d.addEventListener('close', () => { play(false); d.remove(); if (location.hash.startsWith('#/works')) route(); });
  d.showModal(); show(); play(slideshow);
}
function editInfo(w, done) {
  const dlg = openDialog('Name & tags', `<form id="eiF" class="form" style="padding:0">
    <div class="field"><label for="eiT">Title</label><input class="input" id="eiT" value="${esc(w.title)}" required></div>
    <div class="field"><label for="eiD">Date drawn</label><input class="input" id="eiD" type="date" value="${w.date}"></div>
    <div class="field"><label for="eiG">Tags <span class="muted">(comma between, e.g. school, dinosaur)</span></label><input class="input" id="eiG" value="${esc(w.tags.join(', '))}"></div>
    <div class="field"><label for="eiN">Story about this drawing</label><textarea class="input" id="eiN">${esc(w.note)}</textarea></div>
    <p class="muted">Main colors: ${(w.colors || []).map(c => `<span class="tag"><i class="sw" style="background:rgb(${(COLORS.find(x => x[0] === c) || COLORS[9])[1]})"></i>${c}</span>`).join(' ')}</p>
    <div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn sun">Save</button></div></form>`);
  $('#eiF', dlg).onsubmit = e => { e.preventDefault(); w.title = $('#eiT', dlg).value.trim() || w.title; w.date = $('#eiD', dlg).value || w.date; w.tags = $('#eiG', dlg).value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean); w.note = $('#eiN', dlg).value; persistMeta(w, { title: w.title, date: w.date, tags: w.tags, note: w.note }); dlg.close(); toast('Saved'); done && done(); };
}
/* 펴기·자르기 편집기: 네 모서리를 끌거나(또는 방향키) 자동 찾기 */
async function fixPhoto(w, done) {
  const ob = await getBlob(w.id, 'o'); if (!ob) return toast('Original photo not found');
  const im = await loadImg(ob); let rot = w.rot || 0, base = rotateCanvas(canvasOf(im, 2400), rot), q = (w.quad && w.quad.map(p => [...p])) || detectQuad(base) || fullQuad(base), clean = w.clean !== false;
  const dlg = openDialog('Fix photo', `<p class="muted">Drag the 4 corners to the paper edges. Arrow keys move a selected corner.</p>
    <div class="fx-stage" id="fxS"><canvas id="fxC"></canvas><svg id="fxV" aria-hidden="true"><polygon/></svg>${['Top-left', 'Top-right', 'Bottom-right', 'Bottom-left'].map((t, k) => `<button type="button" class="corner" data-k="${k}" aria-label="${t} corner"></button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button type="button" class="btn sm" id="fxAuto"><span aria-hidden="true">✨</span> Find paper</button><button type="button" class="btn sm" id="fxFull"><span aria-hidden="true">⬜</span> Whole photo</button><button type="button" class="btn sm" id="fxRot"><span aria-hidden="true">↻</span> Rotate</button><label class="toggle"><input type="checkbox" id="fxClean" ${clean ? 'checked' : ''}> <span>Clean colors</span></label></div>
    <div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn sun" id="fxOk">Apply <span aria-hidden="true">✓</span></button></div>`, 'fixdlg');
  const cv = $('#fxC', dlg), st = $('#fxS', dlg), poly = $('#fxV polygon', dlg), cs = $$('.corner', dlg);
  const disp = () => { const k = Math.min(1, 1100 / Math.max(base.width, base.height)); const c2 = canvasOf(base, 1100); cv.width = c2.width; cv.height = c2.height; cv.getContext('2d').drawImage(c2, 0, 0); st.style.aspectRatio = `${base.width}/${base.height}`; st.style.setProperty('--ar', base.width / base.height); place(); };
  const place = () => { const r = st.getBoundingClientRect(), sx = r.width / base.width, sy = r.height / base.height; $('#fxV', dlg).setAttribute('viewBox', `0 0 ${base.width} ${base.height}`); poly.setAttribute('points', q.map(p => p.join(',')).join(' '));
    cs.forEach((c, k) => { c.style.left = (q[k][0] / base.width * 100) + '%'; c.style.top = (q[k][1] / base.height * 100) + '%'; }); };
  cs.forEach((c, k) => {
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); c.classList.add('drag'); });
    c.addEventListener('pointermove', e => { if (!c.hasPointerCapture(e.pointerId)) return; const r = st.getBoundingClientRect(); q[k] = [Math.max(0, Math.min(base.width, (e.clientX - r.left) / r.width * base.width)), Math.max(0, Math.min(base.height, (e.clientY - r.top) / r.height * base.height))]; place(); });
    c.addEventListener('pointerup', () => c.classList.remove('drag'));
    c.addEventListener('keydown', e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return; e.preventDefault(); const s = (e.shiftKey ? .05 : .01) * Math.max(base.width, base.height); q[k] = [Math.max(0, Math.min(base.width, q[k][0] + m[0] * s)), Math.max(0, Math.min(base.height, q[k][1] + m[1] * s))]; place(); });
  });
  $('#fxAuto', dlg).onclick = () => { const a = detectQuad(base); if (a) { q = a; place(); toast('Found the paper ✨'); } else toast("Couldn't find the edges — drag the corners"); };
  $('#fxFull', dlg).onclick = () => { q = fullQuad(base); place(); };
  $('#fxRot', dlg).onclick = () => { rot = (rot + 1) % 4; base = rotateCanvas(canvasOf(im, 2400), rot); q = detectQuad(base) || fullQuad(base); disp(); };
  $('#fxOk', dlg).onclick = async () => { $('#fxOk', dlg).disabled = true; toast('Fixing…'); await new Promise(r => setTimeout(r, 30)); w.rot = rot; try { const bl = await processWork(w, ob, { quad: q.map(p => p.map(Math.round)), clean: $('#fxClean', dlg).checked }); await storeWork(w, bl, false); } catch (e) { $('#fxOk', dlg).disabled = false; return toast('Could not save — check the internet'); } dlg.close(); toast('Photo fixed ✓'); done && done(); };
  new ResizeObserver(place).observe(st); disp();
}
/* 모두 내려받기: 압축 없는 ZIP (사진 + works.json) */
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function downloadZip() {
  if (!WL().length) return; toast('Packing drawings…'); const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const files = []; const used = new Set();
  for (const w of WL()) { const b = await getBlob(w.id, 'f'); if (!b) continue; let nm = `${w.date} ${w.title}`.replace(/[\\/:*?"<>|#]/g, '').trim(); while (used.has(nm)) nm += '+'; used.add(nm); files.push([nm + '.jpg', new Uint8Array(await b.arrayBuffer())]); }
  files.push(['works.json', enc.encode(JSON.stringify(WL().map(metaOf), null, 1))]);
  for (const [name, data] of files) { const nb = enc.encode(name), crc = crc32(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(h, nb, data); const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(c, nb); off += 30 + nb.length + data.length; }
  const cs = central.reduce((s, x) => s + (x.byteLength || x.length), 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([...parts, ...central, e], { type: 'application/zip' })); a.download = `${S.name}-works-${today()}.zip`; a.click(); toast('Downloaded ✓');
}

/* ---------------- 시작 ---------------- */
applySettings(); route();
Cloud.status().then(() => { if (Cloud.on) cloudStart(); paintSync(); paintTop(); if (location.hash.startsWith('#/settings')) route(); });
const refresh = () => { if (Cloud.on && document.visibilityState === 'visible' && Date.now() - Sync.pulledAt > 15000) Sync.run(true); };
document.addEventListener('visibilitychange', refresh); window.addEventListener('focus', refresh); window.addEventListener('online', refresh);
setInterval(refresh, 60000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
