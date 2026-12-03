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
    days: [], stars: 0,
    settings: { theme: 'day', size: 'm', rate: 0.85, motion: 'on', picFirst: false, korean: false }
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (S && S.name === '철수') S.name = 'Charles';
if (S && S.settings && S.settings.korean === undefined) S.settings.korean = false;
if (!S || !S.sets) { S = fresh(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Not enough storage space'); } };
const set = () => S.sets.find(x => x.id === S.active) || S.sets[0];
const words = () => set().words;
const W = id => words().find(w => w.id === id);
const st = id => { const m = (S.stats[set().id] ||= {}); return (m[id] ||= { right: 0, wrong: 0, known: false, review: false }); };
const weak = id => { const s = st(id); return s.review || s.wrong > s.right; };
const sentKey = id => `${set().id}:${id}`;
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
function addStars(n) { S.stars += n; save(); paintTop(); }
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
  for (const el of $$('[data-pic]', root)) { const url = await idb.get('word:' + el.dataset.pic).catch(() => null); if (url) el.innerHTML = `<img class="photo" src="${url}" alt="Picture hint">`; }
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
  ['write', '✏️', 'Sentences'], ['review', '📒', 'Review'], ['materials', '📥', 'Add Materials'], ['record', '📈', 'My Progress']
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
  $('#verLabel').textContent = `v${window.APP_VERSION} · saved in this browser`;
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
  let tm; ta.oninput = () => { paint(); clearTimeout(tm); tm = setTimeout(() => { S.sentences[sentKey(w.id)] = ta.value; save(); }, 400); };
  ta.onblur = () => { const before = (val || '').trim(); S.sentences[sentKey(w.id)] = ta.value; save(); const c = paint(); if (!before && ta.value.trim() && c.hasWord) { addStars(c.stars); studied(); if (c.stars === 3) toast('3-star sentence! ⭐⭐⭐'); } };
  $('#sayMine').onclick = () => ta.value.trim() ? speak(ta.value) : toast('Write your sentence first');
  const go = d => { S.sentences[sentKey(w.id)] = ta.value; save(); location.hash = '#/write/' + order[(n + d + order.length) % order.length]; };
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
  $$('[data-delset]', el).forEach(b => b.onclick = () => { if (!confirm('Delete this unit? Its words and records will be gone.')) return; S.sets = S.sets.filter(x => x.id !== b.dataset.delset); if (S.active === b.dataset.delset) S.active = S.sets[0].id; save(); route(); });

  const paintMats = async () => {
    const box = $('#matList'); if (!box) return;
    box.innerHTML = S.materials.map(m => `<article class="card item-card"><div class="ic-head"><h3>${esc(m.title)}</h3><span class="sp"></span><span class="tag sky">${esc(m.kind)}</span></div>
      <p class="muted">${esc(m.date)}${m.score ? ' · Score ' + esc(m.score) : ''}${m.missed && m.missed.length ? ' · Missed ' + m.missed.map(esc).join(', ') : ''}</p>${m.memo ? `<p>${esc(m.memo)}</p>` : ''}
      <div class="photo-grid" data-mid="${m.id}"></div>${m.id !== 'm-seed' ? `<div class="ic-foot"><span class="sp"></span><button class="btn sm" data-delm="${m.id}">Delete</button></div>` : ''}</article>`).join('');
    for (const m of S.materials) { const g = $(`[data-mid="${m.id}"]`, box); for (let i = 0; i < (m.photos || 0); i++) { const u = await idb.get(`mat:${m.id}:${i}`).catch(() => null); if (u) { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'thumb'; bt.setAttribute('aria-label', `${m.title} photo ${i + 1}, open large`); bt.innerHTML = `<img src="${u}" alt="">`; bt.onclick = () => openDialog(esc(m.title), `<img class="big-photo" src="${u}" alt="${esc(m.title)} photo ${i + 1}">`, 'picdlg'); g.append(bt); } } }
    $$('[data-delm]', box).forEach(b => b.onclick = async () => { if (!confirm('Delete this item?')) return; const m = S.materials.find(x => x.id === b.dataset.delm); for (let i = 0; i < (m.photos || 0); i++) await idb.del(`mat:${m.id}:${i}`); S.materials = S.materials.filter(x => x !== m); save(); paintMats(); });
  };
  paintMats();
  $('#matF').onsubmit = async e => {
    e.preventDefault(); const id = 'm' + Date.now(); const files = [...$('#mP').files];
    const missed = $$('#mW input:checked').map(i => i.value);
    toast('Saving…');
    for (let i = 0; i < files.length; i++) await idb.put(`mat:${id}:${i}`, await shrink(files[i]));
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
  $('#picF').onsubmit = async e => { e.preventDefault(); const f = $('#pF').files[0]; if (!f) return; const k = `${set().id}:${$('#pW').value}`; await idb.put('word:' + k, await shrink(f, 1200)); S.customPic[k] = 1; save(); toast('Picture changed'); };
  $('#pReset').onclick = async () => { const k = `${set().id}:${$('#pW').value}`; await idb.del('word:' + k); delete S.customPic[k]; save(); toast('Back to the original picture'); };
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
  el.innerHTML = `${pageHead('Settings', 'Changes are saved right away in this browser.')}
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
  <section class="sec" aria-labelledby="stBk">${secHead('stBk', '💾 Backup')}
    <div class="card sec-card">${row('Move or back up records', 'Records stay in this browser. Export a file and import it on the other device (photos not included).', `<div class="row"><button class="btn sun" id="exp"><span aria-hidden="true">⬇️</span> Export</button><label class="btn"><span aria-hidden="true">⬆️</span> Import<input type="file" id="imp" accept="application/json" class="sr"></label></div>`)}
    ${row('Start over', 'Erase all records on this device.', '<button class="btn coral" id="rst">Start over</button>')}</div></section>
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
  $('#imp').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.sets) throw 0; S = d; save(); applySettings(); toast('Imported'); route(); } catch (er) { toast('Could not read the file'); } };
  $('#rst').onclick = () => { if (confirm('Erase all records and start over?')) { S = fresh(); save(); applySettings(); route(); } };
};

/* ---------------- 시작 ---------------- */
applySettings(); route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
