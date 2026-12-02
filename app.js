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
    v: 1, name: '철수', sets: [seed], active: seed.id,
    stats: { [seed.id]: stats }, log: [], sentences: {}, materials: [{
      id: 'm-seed', title: 'Vocabulary Study Guide', kind: '학습지', date: seed.date, setId: seed.id,
      memo: 'Section 1 뜻 맞추기 18/20 (precise↔exactly 바뀜), Section 2 빈칸 ★4·미채점2, Section 3 문장 만들기 아직 안 씀', photos: 0 }],
    days: [], stars: 0,
    settings: { theme: 'day', size: 'm', rate: 0.85, motion: 'on', picFirst: false }
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!S || !S.sets) { S = fresh(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('저장 공간이 부족해요'); } };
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
  if (!('speechSynthesis' in window)) return toast('이 기기는 읽어주기를 지원하지 않아요');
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
const posKo = p => ({ verb: '동사', noun: '명사', adjective: '형용사', adverb: '부사', 'noun · verb': '명사·동사' }[p] || p || '');
const hi = (sentence, w) => esc(sentence).replace('___', `<b>${esc(w)}</b>`);

/* 그림 장면 그리기 */
function sceneHTML(id, opts = {}) {
  const custom = S.customPic && S.customPic[`${set().id}:${id}`];
  const sc = window.SCENES[id];
  if (custom || !sc) {
    if (custom) return `<div class="scene ${opts.nocap ? 'nocap' : ''}" data-pic="${esc(set().id)}:${esc(id)}" role="img" aria-label="그림 힌트"><div class="bg-room" style="position:absolute;inset:0"></div></div>`;
    const w = W(id); return `<div class="scene bg-table" role="img" aria-label="그림 없음"><div class="it" style="left:50%;top:44%;font-size:14cqw"><span>🖼️</span></div><div class="cap">${esc(w ? w.ko : '')} — “자료 넣기”에서 그림을 올릴 수 있어요</div></div>`;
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
  return `<div class="scene bg-${sc.bg} ${opts.nocap ? 'nocap' : ''}" role="img" aria-label="${esc(sc.cap)}">${parts}<div class="cap">${esc(sc.cap)}</div></div>`;
}
function shape(it) {
  if (it.k === 'confetti') { let s = ''; const cs = ['#FFC93C', '#4FA8F7', '#2FC58E', '#FF6F61', '#8B6CF6']; for (let i = 0; i < 26; i++) s += `<i style="left:${Math.random() * 100}%;background:${cs[i % 5]};animation-delay:${(Math.random() * 3).toFixed(2)}s"></i>`; return `<div class="k-confetti">${s}</div>`; }
  if (it.k === 'splat') { let s = ''; const cs = ['#4FA8F7', '#4FA8F7', '#8B6CF6', '#FF6F61']; for (let i = 0; i < 22; i++) { const a = (-150 + Math.random() * 160) * Math.PI / 180, r = 6 + Math.random() * 30, z = 1 + Math.random() * 2.6; s += `<i style="left:${40}%;top:${70}%;width:${z}cqw;height:${z}cqw;background:${pick(cs)};--dx:${(Math.cos(a) * r + 14).toFixed(1)}cqw;--dy:${(Math.sin(a) * r * .5 + 4).toFixed(1)}cqw;animation-delay:${(Math.random() * .3).toFixed(2)}s"></i>`; } return `<div class="k-splat">${s}</div>`; }
  return `<div class="k-${it.k}"></div>`;
}
async function hydratePics(root = document) {
  for (const el of $$('[data-pic]', root)) { const url = await idb.get('word:' + el.dataset.pic).catch(() => null); if (url) el.innerHTML = `<img class="photo" src="${url}" alt="그림 힌트">`; }
}
function veiled(id, label = '그림 힌트 보기', opts = {}) {
  if (S.settings.picFirst && !opts.force) return sceneHTML(id, opts);
  return `<div class="cover-pic" data-veil="${esc(id)}">${sceneHTML(id, opts)}<button class="veil" type="button"><span><span class="q">🖼️</span><br>${esc(label)}</span></button></div>`;
}
document.addEventListener('click', e => {
  const v = e.target.closest('.veil'); if (v) { v.remove(); }
  const sp = e.target.closest('[data-say]'); if (sp) speak(sp.dataset.say);
});

/* ---------------- 메뉴 ---------------- */
const MENU = [
  ['home', '🏠', '처음 화면'], ['cards', '🃏', '단어 카드'], ['quiz', '🎯', '퀴즈'], ['pairs', '🔀', '헷갈리는 짝'],
  ['write', '✏️', '문장 쓰기'], ['review', '📒', '오답 노트'], ['materials', '📥', '자료 넣기'], ['record', '📈', '학습 기록']
];
function paintNav(cur) {
  $('#sideNav').innerHTML = MENU.map(([k, ic, t]) => `<a href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${ic}</span>${t}</a>`).join('') +
    `<a href="#/settings" ${cur === 'settings' ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">⚙️</span>설정</a>`;
  const tabs = ['home', 'cards', 'quiz', 'write'];
  $('#tabbar').innerHTML = tabs.map(k => { const m = MENU.find(x => x[0] === k); return `<a href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}><span class="ic" aria-hidden="true">${m[1]}</span>${m[2].replace('단어 ', '')}</a>`; }).join('') +
    `<button type="button" id="moreBtn"><span class="ic" aria-hidden="true">☰</span>더보기</button>`;
  $('#moreBtn').onclick = openMore;
}
function openMore() {
  const back = document.createElement('div'); back.className = 'drawer-back';
  const d = document.createElement('div'); d.className = 'drawer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', '전체 메뉴');
  d.innerHTML = `<div class="row" style="justify-content:space-between"><h2>전체 메뉴</h2><button class="iconbtn" data-close aria-label="닫기">✕</button></div>
    <nav class="nav">${MENU.map(([k, ic, t]) => `<a href="#/${k}"><span class="ic">${ic}</span>${t}</a>`).join('')}<a href="#/settings"><span class="ic">⚙️</span>설정</a></nav>`;
  const close = () => { back.remove(); d.remove(); };
  back.onclick = close; d.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target.closest('a')) close(); });
  document.body.append(back, d); $('[data-close]', d).focus();
}
function paintTop() {
  $('#starCount').textContent = S.stars; $('#streakCount').textContent = streak();
  $('#themeBtn').textContent = S.settings.theme === 'night' ? '☀️' : '🌙';
  $('#verLabel').textContent = `v${window.APP_VERSION} · 브라우저에 저장`;
}
function applySettings() {
  const h = document.documentElement; h.dataset.theme = S.settings.theme; h.dataset.size = S.settings.size; h.dataset.motion = S.settings.motion; paintTop();
}
$('#themeBtn').onclick = () => { S.settings.theme = S.settings.theme === 'night' ? 'day' : 'night'; save(); applySettings(); };
$('#linkBtn').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('#linkBtn').textContent = '✓'; setTimeout(() => $('#linkBtn').textContent = '🔗', 1400); } catch (e) { toast(location.href); } };
$('#setBtn').onclick = () => location.hash = '#/settings';

/* ---------------- 라우터 ---------------- */
const V = {};
function route() {
  const [, page = 'home', arg = ''] = (location.hash || '#/home').split('/');
  const fn = V[page] || V.home; paintNav(page);
  const m = MENU.find(x => x[0] === page); $('#pageTitle').textContent = m ? `${m[1]} ${m[2]}` : (page === 'settings' ? '⚙️ 설정' : '철수의 공부방');
  document.title = (m ? m[2] + ' · ' : '') + '철수의 공부방';
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const view = $('#view'); view.innerHTML = ''; fn(view, decodeURIComponent(arg)); hydratePics(view); window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ================= 처음 화면 ================= */
V.home = (el) => {
  const ws = words(), known = ws.filter(w => st(w.id).known).length, weakList = ws.filter(w => weak(w.id));
  const done = ws.filter(w => (S.sentences[sentKey(w.id)] || '').trim()).length;
  const r = set().sheetResult;
  const hour = new Date().getHours(); const hello = hour < 12 ? '좋은 아침' : hour < 18 ? '안녕' : '오늘도 수고했어';
  el.innerHTML = `
  <section class="card sun hero">
    <svg class="mascot" aria-hidden="true"><use href="#tori"/></svg>
    <div><h1>${hello}, ${esc(S.name)}야! 🌱</h1>
      <p>도토리 <b>토리</b>랑 오늘도 단어 쑥쑥 키워 볼까? 지금 단원은 <b class="en">${esc(set().title)}</b> (${ws.length}단어)</p>
      <div class="row"><a class="btn coral" href="#/quiz/today">🎯 오늘의 10문제</a><a class="btn" href="#/cards">🃏 단어 카드</a></div></div>
  </section>
  <div class="grid g4" style="margin-top:18px">
    <div class="card"><div class="muted">알게 된 단어</div><div class="stat">${known}<small style="font-size:.45em"> / ${ws.length}</small></div><div class="bar" style="margin-top:10px"><i style="width:${ws.length ? known / ws.length * 100 : 0}%"></i></div></div>
    <div class="card"><div class="muted">문장 쓰기</div><div class="stat">${done}<small style="font-size:.45em"> / ${ws.length}</small></div><div class="bar" style="margin-top:10px"><i style="width:${ws.length ? done / ws.length * 100 : 0}%;background:var(--sky)"></i></div></div>
    <div class="card"><div class="muted">복습할 단어</div><div class="stat" style="color:var(--coral)">${weakList.length}</div></div>
    <div class="card"><div class="muted">모은 별</div><div class="stat">⭐ ${S.stars}</div></div>
  </div>
  <div class="section-title"><h2>오늘 해 볼 것</h2></div>
  <div class="grid g3">
    <a class="card coral mode-card" href="#/pairs/precise-exactly"><span class="emo">🔀</span><h3>precise vs exactly</h3><p class="muted">학습지에서 서로 바꿔 쓴 짝이에요. 1분 만에 구분하기!</p></a>
    <a class="card sky mode-card" href="#/write"><span class="emo">✏️</span><h3>문장 만들기 ${done}/${ws.length}</h3><p class="muted">단어를 넣고, 뜻이 보이게 문장을 써요 (Section 3)</p></a>
    <a class="card mint mode-card" href="#/quiz/picture"><span class="emo">🖼️</span><h3>그림 보고 맞추기</h3><p class="muted">움직이는 그림을 보고 어떤 단어인지 골라요</p></a>
  </div>
  ${weakList.length ? `<div class="section-title"><h2>📒 복습 단어</h2><a class="btn sm" href="#/review">모두 보기</a></div>
  <div class="row">${weakList.map(w => `<a class="tag coral en" style="font-size:1em;padding:6px 14px;text-decoration:none;color:inherit" href="#/cards/${w.id}">${esc(w.w)}</a>`).join('')}</div>` : ''}
  ${r ? `<div class="section-title"><h2>📄 학습지 결과 (${esc(set().date)})</h2></div>
  <table class="t"><thead><tr><th>부분</th><th>결과</th><th>메모</th></tr></thead><tbody>
  ${r.summary.map(x => `<tr><td>${esc(x[0])}</td><td><b>${esc(x[1])}</b></td><td>${esc(x[2])}</td></tr>`).join('')}</tbody></table>
  <p class="muted" style="margin-top:8px">★ 표시가 “틀림”인지 “다시 볼 단어” 표시인지 확실하지 않아 복습 단어로 넣어 두었어요.</p>` : ''}`;
};

/* ================= 단어 카드 ================= */
let cardFilter = 'all', cardIdx = 0;
V.cards = (el, arg) => {
  const all = words();
  let list = cardFilter === 'weak' ? all.filter(w => weak(w.id)) : cardFilter === 'unknown' ? all.filter(w => !st(w.id).known) : all;
  if (!list.length) list = all;
  if (arg) { const i = list.findIndex(w => w.id === arg); if (i >= 0) cardIdx = i; else { cardFilter = 'all'; list = all; cardIdx = Math.max(0, all.findIndex(w => w.id === arg)); } }
  cardIdx = Math.min(Math.max(cardIdx, 0), list.length - 1);
  const w = list[cardIdx], s = st(w.id);
  const ex = pick([w.sheet, ...(w.more || [])].filter(Boolean));
  el.innerHTML = `
  <div class="row" style="justify-content:space-between;margin-bottom:14px">
    <div class="row" role="group" aria-label="보기 고르기">
      ${[['all', '전체'], ['weak', '복습만'], ['unknown', '아직 모름']].map(([k, t]) => `<button class="btn sm ${cardFilter === k ? 'sun' : ''}" data-f="${k}">${t}</button>`).join('')}
    </div>
    <span class="chip">${cardIdx + 1} / ${list.length}</span>
  </div>
  <article class="card" style="text-align:center">
    <div class="row" style="justify-content:center;gap:8px">${weak(w.id) ? '<span class="tag coral">복습</span>' : ''}${s.known ? '<span class="tag mint">알아요</span>' : ''}<span class="tag">${posKo(w.pos)}</span></div>
    <div class="bigword" style="margin:14px 0 6px">${esc(w.w)}</div>
    <div class="pos en">${esc(w.pos)}</div>
    <div class="row" style="justify-content:center;margin:14px 0"><button class="btn sm sky" data-say="${esc(w.w)}">🔊 듣기</button><button class="btn sm" data-slow>🐢 천천히</button></div>
    <div style="max-width:640px;margin:0 auto">${veiled(w.id, '그림 힌트 보기 — 무슨 뜻일까?')}</div>
    <div class="cover-pic" style="margin-top:16px">
      <div class="card sky" style="box-shadow:none;text-align:left">
        <div class="def en">${esc(w.def)} <button class="btn sm" data-say="${esc(w.def)}" aria-label="뜻 듣기">🔊</button></div>
        <div class="ko" style="margin:6px 0 12px">${esc(w.ko)}</div>
        ${ex ? `<div class="examp">${hi(ex, w.w)} <button class="btn sm" data-say="${esc(ex.replace('___', w.w))}" aria-label="예문 듣기">🔊</button></div>` : ''}
        ${w.spellNote ? `<p style="margin-top:10px">💡 ${esc(w.spellNote)}</p>` : ''}
      </div>
      <button class="veil" type="button"><span><span class="q">❓</span><br>뜻 보기</span></button>
    </div>
  </article>
  <div class="grid g4" style="margin-top:18px">
    <button class="btn" data-go="-1">◀ 이전</button>
    <button class="btn coral" data-mark="again">🔁 다시 볼래요</button>
    <button class="btn mint" data-mark="know">👍 알아요</button>
    <button class="btn" data-go="1">다음 ▶</button>
  </div>
  <div class="dots" style="margin-top:16px" aria-hidden="true">${list.map((x, i) => `<i class="${i === cardIdx ? 'on' : st(x.id).known ? 'know' : weak(x.id) ? 'again' : ''}"></i>`).join('')}</div>`;
  $$('[data-f]', el).forEach(b => b.onclick = () => { cardFilter = b.dataset.f; cardIdx = 0; location.hash = '#/cards'; route(); });
  $$('[data-go]', el).forEach(b => b.onclick = () => { cardIdx = (cardIdx + +b.dataset.go + list.length) % list.length; location.hash = '#/cards/' + list[cardIdx].id; });
  $('[data-slow]', el).onclick = () => speak(w.w, .5);
  $$('[data-mark]', el).forEach(b => b.onclick = () => {
    if (b.dataset.mark === 'know') { s.known = true; addStars(1); } else { s.known = false; s.review = true; }
    save(); studied(); const nxt = (cardIdx + 1) % list.length; cardIdx = nxt; location.hash = '#/cards/' + list[nxt].id;
  });
};

/* ================= 퀴즈 ================= */
const MODES = {
  today: ['🎯', '오늘의 10문제', '복습 단어를 더 많이 섞어서 여러 문제'],
  meaning: ['📖', '뜻 맞추기', '영어 뜻을 읽고 단어 고르기 (Section 1)'],
  blank: ['🧩', '빈칸 채우기', '문장에 맞는 단어 고르기 (Section 2)'],
  picture: ['🖼️', '그림 보고 맞추기', '움직이는 그림이 뜻하는 단어 고르기'],
  spell: ['🔤', '듣고 철자 쓰기', '소리를 듣고 단어를 직접 써요'],
  weak: ['📒', '복습 단어만', '틀렸거나 표시한 단어만']
};
let Q = null;
V.quiz = (el, mode) => {
  if (mode && MODES[mode]) return startQuiz(el, mode);
  el.innerHTML = `<h1>어떤 퀴즈를 할까?</h1><p class="muted">맞히면 ⭐ 별을 받아요. 틀린 단어는 오답 노트에 저절로 들어가요.</p>
  <div class="grid g3">${Object.entries(MODES).map(([k, [e, t, d]], i) => `<a class="card ${['coral', 'sun', 'sky', 'mint', 'grape', ''][i]} mode-card" href="#/quiz/${k}"><span class="emo">${e}</span><h3>${t}</h3><p class="muted">${d}</p></a>`).join('')}</div>`;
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
  if (mode === 'weak') { pool = ws.filter(w => weak(w.id)); if (!pool.length) { el.innerHTML = `<div class="card mint" style="text-align:center"><h2>복습할 단어가 없어요! 🎉</h2><a class="btn" href="#/quiz">다른 퀴즈</a></div>`; return; } }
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
  const q = Q.qs[Q.i], w = q.w;
  const head = `<div class="qhead"><a class="iconbtn" href="#/quiz" aria-label="퀴즈 그만하기">✕</a><div class="bar"><i style="width:${Q.i / Q.qs.length * 100}%"></i></div><span class="chip">${Q.i + 1} / ${Q.qs.length}</span></div>`;
  let body = '';
  if (q.kind === 'meaning') body = `<p class="muted">이 뜻을 가진 단어는?</p><div class="prompt">${esc(w.def)} <button class="btn sm" data-say="${esc(w.def)}" aria-label="뜻 듣기">🔊</button></div><details style="margin-top:8px"><summary class="muted">한국어 힌트</summary><p class="ko">${esc(w.ko)}</p></details><div style="max-width:420px;margin-top:12px">${veiled(w.id, '그림 힌트', { nocap: true, force: true })}</div>`;
  if (q.kind === 'blank') body = `<p class="muted">빈칸에 알맞은 단어는?</p><div class="prompt">${esc(q.sent).replace('___', '<span class="blank">?</span>')}</div>`;
  if (q.kind === 'picture') body = `<p class="muted">이 그림이 보여 주는 단어는?</p><div style="max-width:620px">${sceneHTML(w.id, { nocap: true })}</div>`;
  if (q.kind === 'spell') body = `<p class="muted">소리를 듣고 단어를 써 보세요</p><div class="row"><button class="btn sky" data-say="${esc(w.w)}">🔊 듣기</button><button class="btn" id="slowB">🐢 천천히</button><button class="btn" id="hintB">💡 첫 글자</button></div>
    <p class="def en" style="margin-top:14px">${esc(w.def)}</p><p class="ko">${esc(w.ko)}</p>
    <form id="spF" class="row" style="margin-top:10px" autocomplete="off"><input class="input spell-input" id="spI" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="단어 쓰기" style="flex:1;min-width:220px"><button class="btn sun">확인</button></form>`;
  const choices = q.type === 'choice' ? `<div class="choices">${q.choices.map(c => `<button class="choice" data-c="${esc(c.id)}">${esc(c.w)}</button>`).join('')}</div>` : '';
  el.innerHTML = `${head}<section class="card">${body}${choices}<div id="fb"></div></section>`; hydratePics(el);
  if (q.kind === 'spell') {
    setTimeout(() => speak(w.w), 300); const inp = $('#spI'); inp.focus();
    $('#slowB').onclick = () => speak(w.w, .45);
    let hintN = 0; $('#hintB').onclick = () => { hintN++; inp.value = w.w.slice(0, hintN); inp.focus(); };
    $('#spF').onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return; answer(el, inp.value.trim().toLowerCase() === w.w.toLowerCase(), inp.value.trim()); };
  } else {
    $$('.choice', el).forEach(b => b.onclick = () => {
      const ok = b.dataset.c === w.id;
      $$('.choice', el).forEach(x => { x.disabled = true; if (x.dataset.c === w.id) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); else x.classList.add('dim'); });
      answer(el, ok, b.textContent);
    });
  }
}
function answer(el, ok, given) {
  const q = Q.qs[Q.i], w = q.w, s = st(w.id);
  if (ok) { s.right++; Q.score++; addStars(1); if (s.right >= s.wrong + 2) s.review = false; } else { s.wrong++; s.review = true; s.known = false; Q.missed.push({ w, given, kind: q.kind }); }
  s.last = Date.now(); save();
  const full = q.sent ? q.sent.replace('___', w.w) : '';
  $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}" role="status">
    <h3>${ok ? pick(['딩동댕! 🎉', '정답! 최고야 ✨', '맞았어! 👏']) : '아쉬워요 — 정답은 <span class="en">' + esc(w.w) + '</span>'}</h3>
    ${!ok && q.kind === 'spell' ? `<p>내가 쓴 것: <span class="en">${esc(given)}</span> → <b class="en">${esc(w.w)}</b></p>` : ''}
    <p class="en"><b>${esc(w.w)}</b>: ${esc(w.def)}</p><p class="ko">${esc(w.ko)}</p>
    ${full ? `<p class="examp en">${hi(q.sent, w.w)} <button class="btn sm" data-say="${esc(full)}">🔊</button></p>` : ''}
    ${!ok && w.spellNote ? `<p>💡 ${esc(w.spellNote)}</p>` : ''}
    <div class="row" style="margin-top:12px"><button class="btn sun" id="nextB">${Q.i + 1 < Q.qs.length ? '다음 문제 ▶' : '결과 보기 🏁'}</button></div></div>`;
  $('#live').textContent = ok ? '정답' : '오답, 정답은 ' + w.w;
  const nb = $('#nextB'); nb.focus();
  nb.onclick = () => { Q.i++; if (Q.i < Q.qs.length) drawQ(el); else endQuiz(el); };
}
function endQuiz(el) {
  const pct = Math.round(Q.score / Q.qs.length * 100);
  S.log.unshift({ t: Date.now(), d: today(), mode: Q.mode, score: Q.score, total: Q.qs.length, set: set().id, missed: Q.missed.map(m => m.w.id) }); S.log = S.log.slice(0, 300);
  studied(); if (pct === 100) { addStars(3); burst(); }
  el.innerHTML = `<section class="card ${pct >= 80 ? 'mint' : pct >= 50 ? 'sun' : 'coral'}" style="text-align:center">
    <svg class="mascot" style="width:110px;height:110px" aria-hidden="true"><use href="#tori"/></svg>
    <div class="result-big">${Q.score} / ${Q.qs.length}</div>
    <h2 style="margin-top:10px">${pct === 100 ? '완벽해! 보너스 별 3개 ⭐⭐⭐' : pct >= 80 ? '정말 잘했어!' : pct >= 50 ? '좋아, 조금만 더!' : '괜찮아, 다시 해 보면 늘어!'}</h2>
    ${Q.missed.length ? `<p>다시 볼 단어: ${Q.missed.map(m => `<a class="tag coral en" href="#/cards/${m.w.id}">${esc(m.w.w)}</a>`).join(' ')}</p>` : ''}
    <div class="row" style="justify-content:center;margin-top:14px">
      ${Q.missed.length ? '<button class="btn coral" id="retryMiss">🔁 틀린 것만 다시</button>' : ''}
      <button class="btn sun" id="again">한 번 더</button><a class="btn" href="#/quiz">다른 퀴즈</a></div></section>`;
  const mode = Q.mode, missed = Q.missed;
  $('#again').onclick = () => startQuiz(el, mode);
  if ($('#retryMiss')) $('#retryMiss').onclick = () => { Q = { mode, qs: shuffle(missed.map(m => makeQ(m.kind === 'spell' ? 'spell' : 'meaning', m.w))), i: 0, score: 0, missed: [] }; drawQ(el); };
}

/* ================= 헷갈리는 짝 ================= */
V.pairs = (el, id) => {
  const ps = (window.PAIRS || []).filter(p => p.words.every(w => W(w)));
  if (!ps.length) { el.innerHTML = '<div class="card">이 단원에는 헷갈리는 짝이 아직 없어요.</div>'; return; }
  const p = ps.find(x => x.id === id);
  if (!p) {
    el.innerHTML = `<h1>헷갈리는 짝</h1><p class="muted">비슷하게 생겼거나 뜻이 가까운 단어들을 나란히 놓고 비교해요.</p>
    <div class="grid g2">${ps.map(x => `<a class="card ${x.hot ? 'coral' : ''} mode-card" href="#/pairs/${x.id}"><h3 class="en">${esc(x.title)}</h3><p class="muted">${esc(x.trick)}</p>${x.hot ? '<span class="tag coral">학습지에서 틀린 짝</span>' : ''}</a>`).join('')}</div>`;
    return;
  }
  el.innerHTML = `<a class="btn sm" href="#/pairs">◀ 목록</a>
  <h1 style="margin-top:14px" class="en">${esc(p.title)}</h1>
  <div class="grid ${p.words.length === 3 ? 'g3' : 'g2'}">${p.tip.map((t, i) => `<div class="card ${['sun', 'sky', 'mint'][i]}">
    <div class="bigword" style="font-size:2.2em">${esc(t[0])}</div><span class="tag">${esc(t[1])}</span>
    <p class="ko" style="margin-top:8px">${esc(t[2])}</p><p class="examp en">${esc(t[3])}</p>
    <div style="margin-top:10px">${veiled(t[0], '그림 보기')}</div>
    <button class="btn sm" data-say="${esc(t[0])}" style="margin-top:10px">🔊 ${esc(t[0])}</button></div>`).join('')}</div>
  <div class="card grape" style="margin-top:18px"><h3>🧠 외우는 요령</h3><p style="font-size:1.1em">${esc(p.trick)}</p></div>
  <div class="section-title"><h2>바로 확인!</h2><span class="chip" id="pscore">0 / ${p.qs.length}</span></div>
  <div class="grid" id="pq">${p.qs.map((q, i) => `<div class="card" data-i="${i}"><div class="prompt" style="font-size:1.25em">${esc(q[0]).replace('___', '<span class="blank">?</span>')}</div>
    <div class="row" style="margin-top:12px">${shuffle(p.words).map(w => `<button class="choice" style="min-height:60px;padding:0 22px;font-size:1.15em" data-a="${esc(w)}">${esc(w)}</button>`).join('')}</div><div class="fb"></div></div>`).join('')}</div>`;
  let sc = 0, n = 0;
  $$('#pq .card', el).forEach(c => $$('.choice', c).forEach(b => b.onclick = () => {
    const q = p.qs[+c.dataset.i]; const ok = b.dataset.a === q[1]; n++;
    $$('.choice', c).forEach(x => { x.disabled = true; x.classList.add(x.dataset.a === q[1] ? 'right' : x === b ? 'wrong' : 'dim'); });
    const s = st(q[1]); ok ? (s.right++, sc++, addStars(1)) : (s.wrong++, s.review = true); save();
    $('.fb', c).innerHTML = `<p style="margin-top:10px">${ok ? '⭕ 맞아요!' : '❌ 정답은 <b class="en">' + esc(q[1]) + '</b>'} — <span class="en">${esc(q[0].replace('___', q[1]))}</span></p>`;
    $('#pscore').textContent = `${sc} / ${p.qs.length}`;
    if (n === p.qs.length) { studied(); if (sc === n) { burst(); toast('짝 구분 완벽! ⭐'); } }
  }));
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
V.write = (el, id) => {
  const order = (set().sentenceOrder || words().map(w => w.id)).filter(x => W(x));
  if (id && W(id)) writeId = id; if (!writeId || !W(writeId)) writeId = order.find(x => !(S.sentences[sentKey(x)] || '').trim()) || order[0];
  const w = W(writeId); const n = order.indexOf(w.id);
  const val = S.sentences[sentKey(w.id)] || '';
  const doneN = order.filter(x => (S.sentences[sentKey(x)] || '').trim()).length;
  el.innerHTML = `
  <details class="card sun" ${doneN === 0 ? 'open' : ''}><summary><b>✏️ Section 3 — 이렇게 써요</b></summary>
    <p>단어를 <b>꼭 넣고</b>, 문장만 읽어도 <b>뜻이 짐작되게</b> 써요. (지시문: <span class="en">Make sure the reader can get the hint of the definition through the sentence.</span>)</p>
    <div class="grid g2"><div class="card coral" style="box-shadow:none"><b>❌ 약한 문장</b><p class="en">I saw a contraption.</p><p class="muted">단어는 있지만 무슨 뜻인지 안 보여요</p></div>
    <div class="card mint" style="box-shadow:none"><b>⭕ 좋은 문장</b><p class="en">Grandpa built a funny contraption out of boxes, tape, and a bucket to water the plants.</p><p class="muted">“이상하게 생긴 장치”라는 뜻이 보여요</p></div></div>
    <p>💡 요령: 뜻 속의 핵심 말(예: <i>slowly, quietly, low</i>)을 문장 속 장면으로 보여 주기!</p></details>
  <div class="grid" style="grid-template-columns:minmax(0,1fr) 260px;margin-top:18px" id="wgrid">
    <section class="card">
      <div class="row" style="justify-content:space-between"><span class="chip">${n + 1}번 / ${order.length}</span><span class="stars" id="stars" aria-label="별점"></span></div>
      <div class="row" style="align-items:baseline;margin-top:10px"><div class="bigword" style="font-size:2.6em">${esc(w.w)}</div><span class="tag">${posKo(w.pos)}</span><button class="btn sm sky" data-say="${esc(w.w)}">🔊</button></div>
      <p class="def en">${esc(w.def)}</p><p class="ko">${esc(w.ko)}</p>
      <div style="max-width:480px;margin:10px 0">${veiled(w.id, '그림 힌트 보기')}</div>
      <label for="sentT" style="font-family:var(--f-kr)">내 문장</label>
      <textarea class="input en" id="sentT" style="font-size:1.25em;min-height:130px" autocapitalize="sentences" spellcheck="true" placeholder="Write your sentence with “${esc(w.w)}” here...">${esc(val)}</textarea>
      <div class="checks" id="checks"></div>
      <details id="clueBox"><summary class="muted">💡 뜻 힌트가 되는 말 보기</summary><p class="en">${(w.clue || []).map(c => `<span class="tag sky">${esc(c)}</span>`).join(' ')}</p><p class="muted">이런 말을 함께 쓰면 읽는 사람이 뜻을 짐작하기 쉬워요.</p></details>
      <div class="row" style="margin-top:14px">
        <button class="btn sky" id="sayMine">🔊 내 문장 듣기</button>
        <button class="btn grape" id="exB">👀 예시 문장</button>
        <button class="btn" id="prevW">◀ 이전</button><button class="btn sun" id="nextW">다음 단어 ▶</button></div>
      <div id="exBox"></div>
    </section>
    <aside class="card sent-list" style="padding:12px;max-height:80vh;overflow:auto">
      <div class="row" style="justify-content:space-between;padding:4px 6px 10px"><b>${doneN} / ${order.length} 완료</b><button class="btn sm" id="printB">🖨 인쇄</button></div>
      ${order.map((x, i) => { const v = (S.sentences[sentKey(x)] || '').trim(); return `<a class="item ${x === w.id ? 'on' : ''} ${v ? 'done' : ''}" href="#/write/${x}"><span class="num">${v ? '✓' : i + 1}</span><span class="en">${esc(W(x).w)}</span></a>`; }).join('')}
    </aside>
  </div>
  <div id="printArea" style="display:none"></div>`;
  if (innerWidth < 900) $('#wgrid').style.gridTemplateColumns = '1fr';
  const ta = $('#sentT');
  const paint = () => {
    const c = checkSentence(w, ta.value);
    const it = (ok, t) => `<span class="check ${ok ? 'ok' : 'no'}">${ok ? '✅' : '⬜'} ${t}</span>`;
    $('#checks').innerHTML = it(c.hasWord, `단어 <span class="en">${esc(w.w)}</span> 넣기`) + it(c.cap, '대문자로 시작') + it(c.end, '. ! ? 로 끝내기') + it(c.count >= 7, `7단어 이상 (${c.count})`) + it(c.clue.length, '뜻 힌트 말' + (c.clue.length ? ` (${c.clue.join(', ')})` : ''));
    $('#stars').textContent = ta.value.trim() ? '⭐'.repeat(c.stars) + '☆'.repeat(3 - c.stars) : '☆☆☆';
    return c;
  };
  paint();
  let tm; ta.oninput = () => { paint(); clearTimeout(tm); tm = setTimeout(() => { S.sentences[sentKey(w.id)] = ta.value; save(); }, 400); };
  ta.onblur = () => { const before = (val || '').trim(); S.sentences[sentKey(w.id)] = ta.value; save(); const c = paint(); if (!before && ta.value.trim() && c.hasWord) { addStars(c.stars); studied(); if (c.stars === 3) toast('별 3개 문장! ⭐⭐⭐'); } };
  $('#sayMine').onclick = () => ta.value.trim() ? speak(ta.value) : toast('먼저 문장을 써 보세요');
  $('#exB').onclick = () => {
    if (!checkSentence(w, ta.value).hasWord) { toast(`먼저 ${w.w} 를 넣어 내 문장을 써 보세요 ✏️`); ta.focus(); return; }
    $('#exBox').innerHTML = `<div class="card grape" style="box-shadow:none;margin-top:14px"><b>예시 문장</b><p class="en" style="font-size:1.15em">${esc(w.ex)}</p><p class="muted">예시는 참고만! 학습지에는 철수만의 문장을 써요.</p><button class="btn sm" data-say="${esc(w.ex)}">🔊 듣기</button></div>`;
  };
  const go = d => { S.sentences[sentKey(w.id)] = ta.value; save(); location.hash = '#/write/' + order[(n + d + order.length) % order.length]; };
  $('#prevW').onclick = () => go(-1); $('#nextW').onclick = () => go(1);
  $('#printB').onclick = () => {
    const pa = $('#printArea');
    pa.innerHTML = `<h2>${esc(S.name)}의 문장 만들기 — ${esc(set().title)}</h2><ol>${order.map(x => `<li style="margin:10px 0"><b class="en">${esc(W(x).w)}</b>: <span class="en">${esc(S.sentences[sentKey(x)] || '')}</span></li>`).join('')}</ol>`;
    pa.style.display = 'block'; $$('#view > *').forEach(x => { if (x !== pa) x.classList.add('noprint'); });
    window.print(); pa.style.display = 'none'; $$('#view > *').forEach(x => x.classList.remove('noprint'));
  };
};

/* ================= 오답 노트 ================= */
V.review = (el) => {
  const ws = words(); const list = ws.filter(w => weak(w.id)).sort((a, b) => (st(b.id).wrong - st(b.id).right) - (st(a.id).wrong - st(a.id).right));
  el.innerHTML = `<div class="row" style="justify-content:space-between"><h1>오답 노트</h1>${list.length ? '<a class="btn coral" href="#/quiz/weak">📒 복습 퀴즈</a>' : ''}</div>
  <p class="muted">퀴즈에서 틀리거나, 학습지에서 표시된 단어가 모여요. 두 번 더 맞히면 저절로 빠져요.</p>
  ${list.length ? `<div class="grid g2">${list.map(w => { const s = st(w.id); return `<article class="card">
    <div class="row" style="justify-content:space-between"><div class="bigword" style="font-size:2em">${esc(w.w)}</div><span class="tag coral">틀림 ${s.wrong} · 맞힘 ${s.right}</span></div>
    <p class="def en">${esc(w.def)}</p><p class="ko">${esc(w.ko)}</p>${w.spellNote ? `<p>💡 ${esc(w.spellNote)}</p>` : ''}
    ${veiled(w.id, '그림 보기')}
    <div class="row" style="margin-top:12px"><button class="btn sm sky" data-say="${esc(w.w)}">🔊</button><a class="btn sm" href="#/cards/${w.id}">🃏 카드</a><button class="btn sm mint" data-ok="${w.id}">✓ 이제 알아요</button></div></article>`; }).join('')}</div>`
    : `<div class="card mint" style="text-align:center"><h2>복습할 단어가 없어요! 🎉</h2></div>`}`;
  $$('[data-ok]', el).forEach(b => b.onclick = () => { const s = st(b.dataset.ok); s.review = false; s.known = true; s.right = Math.max(s.right, s.wrong); save(); addStars(1); route(); });
};

/* ================= 자료 넣기 ================= */
V.materials = (el) => {
  el.innerHTML = `<h1>자료 넣기</h1><p class="muted">학교에서 가져온 시험지·학습지·알림장을 여기에 모아요. 사진과 점수는 이 기기 브라우저에만 저장돼요.</p>
  <div class="section-title"><h2>📚 단원 고르기</h2></div>
  <div class="grid g2">${S.sets.map(x => `<div class="card ${x.id === S.active ? 'sun' : ''}"><h3 class="en">${esc(x.title)}</h3><p class="muted">${esc(x.date || '')} · ${x.words.length}단어 · ${esc(x.source || '')}</p>
    <div class="row">${x.id === S.active ? '<span class="tag mint">지금 공부 중</span>' : `<button class="btn sm sun" data-use="${x.id}">이 단원 공부하기</button>`}${x.id !== window.SEED_SET.id ? `<button class="btn sm" data-delset="${x.id}">지우기</button>` : ''}</div></div>`).join('')}</div>

  <div class="section-title"><h2>📷 시험지·학습지 사진 보관</h2></div>
  <form class="card" id="matF">
    <div class="grid g3"><div class="field"><label for="mT">제목</label><input class="input" id="mT" required placeholder="예: 12월 단어 시험"></div>
    <div class="field"><label for="mK">종류</label><select class="input" id="mK"><option>시험지</option><option>학습지</option><option>교재</option><option>알림장</option><option>기타</option></select></div>
    <div class="field"><label for="mD">날짜</label><input class="input" id="mD" type="date" value="${today()}"></div></div>
    <div class="grid g2"><div class="field"><label for="mS">점수 (선택)</label><input class="input" id="mS" placeholder="예: 18 / 20"></div>
    <div class="field"><label for="mP">사진 (여러 장)</label><input class="input" id="mP" type="file" accept="image/*" multiple></div></div>
    <div class="field"><label>틀린 단어 (선택) — 누르면 오답 노트에 들어가요</label><div class="row" id="mW">${words().map(w => `<label class="tag en" style="cursor:pointer;font-size:1em;padding:6px 12px"><input type="checkbox" value="${w.id}" style="width:20px;height:20px;vertical-align:middle"> ${esc(w.w)}</label>`).join('')}</div></div>
    <div class="field"><label for="mM">메모</label><textarea class="input" id="mM" placeholder="선생님 말씀, 다음 시험 범위 등"></textarea></div>
    <button class="btn sun">＋ 자료 저장</button>
  </form>
  <div class="grid" id="matList" style="margin-top:18px"></div>

  <div class="section-title"><h2>🆕 새 단어 묶음 만들기</h2></div>
  <form class="card" id="setF">
    <p>한 줄에 단어 하나씩, <b>|</b> 로 나눠 붙여 넣어요. 영어 뜻과 예문은 있으면 퀴즈가 더 좋아져요.</p>
    <pre class="examp en" style="white-space:pre-wrap">단어 | 영어 뜻 | 한국어 뜻 | 예문 (단어 자리에 ___ 또는 단어 그대로)
brave | not afraid to do hard things | 용감한 | The brave girl climbed the tall tree.
gentle | soft and kind | 부드러운, 다정한 | Be ___ with the baby kitten.</pre>
    <div class="grid g2"><div class="field"><label for="sT">단원 이름</label><input class="input" id="sT" required placeholder="예: Unit 5 Vocabulary"></div><div class="field"><label for="sD">날짜</label><input class="input" id="sD" type="date" value="${today()}"></div></div>
    <div class="field"><label for="sL">단어 목록</label><textarea class="input en" id="sL" style="min-height:180px" required></textarea></div>
    <div id="sPrev"></div>
    <div class="row"><button type="button" class="btn" id="sPv">미리 보기</button><button class="btn sun">＋ 단원 만들기</button></div>
  </form>

  <div class="section-title"><h2>🖼️ 단어 그림 바꾸기</h2></div>
  <form class="card" id="picF"><p class="muted">움직이는 그림 대신 직접 찾은 그림·사진을 쓰고 싶을 때 올려요. (지금 단원)</p>
    <div class="grid g2"><div class="field"><label for="pW">단어</label><select class="input en" id="pW">${words().map(w => `<option value="${w.id}">${esc(w.w)}</option>`).join('')}</select></div>
    <div class="field"><label for="pF">그림 파일</label><input class="input" id="pF" type="file" accept="image/*" required></div></div>
    <div class="row"><button class="btn sun">그림 바꾸기</button><button type="button" class="btn" id="pReset">원래 그림으로</button></div></form>`;

  $$('[data-use]', el).forEach(b => b.onclick = () => { S.active = b.dataset.use; save(); toast('단원을 바꿨어요'); route(); });
  $$('[data-delset]', el).forEach(b => b.onclick = () => { if (!confirm('이 단원을 지울까요? 단어와 기록이 사라져요.')) return; S.sets = S.sets.filter(x => x.id !== b.dataset.delset); if (S.active === b.dataset.delset) S.active = S.sets[0].id; save(); route(); });

  const paintMats = async () => {
    const box = $('#matList'); if (!box) return;
    box.innerHTML = S.materials.map(m => `<article class="card"><div class="row" style="justify-content:space-between"><h3>${esc(m.title)}</h3><span class="tag sky">${esc(m.kind)}</span></div>
      <p class="muted">${esc(m.date)}${m.score ? ' · 점수 ' + esc(m.score) : ''}${m.missed && m.missed.length ? ' · 틀린 단어 ' + m.missed.map(esc).join(', ') : ''}</p>${m.memo ? `<p>${esc(m.memo)}</p>` : ''}
      <div class="photo-grid" data-mid="${m.id}"></div>${m.id !== 'm-seed' ? `<div class="row" style="margin-top:10px"><button class="btn sm" data-delm="${m.id}">지우기</button></div>` : ''}</article>`).join('');
    for (const m of S.materials) { const g = $(`[data-mid="${m.id}"]`, box); for (let i = 0; i < (m.photos || 0); i++) { const u = await idb.get(`mat:${m.id}:${i}`).catch(() => null); if (u) { const im = new Image(); im.src = u; im.alt = m.title + ' 사진'; im.onclick = () => lightbox(u); g.append(im); } } }
    $$('[data-delm]', box).forEach(b => b.onclick = async () => { if (!confirm('이 자료를 지울까요?')) return; const m = S.materials.find(x => x.id === b.dataset.delm); for (let i = 0; i < (m.photos || 0); i++) await idb.del(`mat:${m.id}:${i}`); S.materials = S.materials.filter(x => x !== m); save(); paintMats(); });
  };
  paintMats();
  $('#matF').onsubmit = async e => {
    e.preventDefault(); const id = 'm' + Date.now(); const files = [...$('#mP').files];
    const missed = $$('#mW input:checked').map(i => i.value);
    toast('저장하는 중…');
    for (let i = 0; i < files.length; i++) await idb.put(`mat:${id}:${i}`, await shrink(files[i]));
    S.materials.unshift({ id, title: $('#mT').value, kind: $('#mK').value, date: $('#mD').value, score: $('#mS').value, memo: $('#mM').value, missed: missed.map(x => W(x).w), setId: set().id, photos: files.length });
    missed.forEach(x => { const s = st(x); s.wrong++; s.review = true; s.known = false; });
    save(); toast('자료를 저장했어요 📥'); route();
  };
  const parse = () => $('#sL').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [w0, def = '', ko = '', sent = ''] = l.split(/\s*[|\t]\s*/); const w = (w0 || '').replace(/\(.*?\)/, '').trim(); const pos = ((w0 || '').match(/\((.*?)\)/) || [])[1] || '';
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\w*`, 'i');
    const sheet = sent ? (sent.includes('___') ? sent : (re.test(sent) ? sent.replace(re, '___') : '')) : '';
    return { id: w.toLowerCase().replace(/[^a-z0-9]+/g, '-'), w, pos: pos === 'v' ? 'verb' : pos === 'n' ? 'noun' : pos === 'adj' ? 'adjective' : pos, def, ko, sheet, more: [], ex: sent && !sent.includes('___') ? sent : '', clue: def.toLowerCase().split(/\W+/).filter(x => x.length > 3).slice(0, 6), forms: [w.toLowerCase(), w.toLowerCase() + 's', w.toLowerCase() + 'ed', w.toLowerCase() + 'ing', w.toLowerCase().replace(/e$/, '') + 'ing', w.toLowerCase() + 'd'] };
  }).filter(x => x.w);
  $('#sPv').onclick = () => { const ws = parse(); $('#sPrev').innerHTML = ws.length ? `<table class="t" style="margin-bottom:12px"><tr><th>단어</th><th>영어 뜻</th><th>한국어</th><th>빈칸 문장</th></tr>${ws.map(w => `<tr><td class="en">${esc(w.w)}</td><td class="en">${esc(w.def)}</td><td>${esc(w.ko)}</td><td class="en">${esc(w.sheet)}</td></tr>`).join('')}</table>` : '<p>단어를 찾지 못했어요.</p>'; };
  $('#setF').onsubmit = e => {
    e.preventDefault(); const ws = parse(); if (ws.length < 2) return toast('단어를 2개 이상 넣어 주세요');
    const id = 's' + Date.now(); S.sets.push({ id, title: $('#sT').value, date: $('#sD').value, source: '직접 입력', words: ws });
    S.active = id; save(); toast(`${ws.length}단어 단원을 만들었어요!`); location.hash = '#/cards';
  };
  S.customPic ||= {};
  $('#picF').onsubmit = async e => { e.preventDefault(); const f = $('#pF').files[0]; if (!f) return; const k = `${set().id}:${$('#pW').value}`; await idb.put('word:' + k, await shrink(f, 1200)); S.customPic[k] = 1; save(); toast('그림을 바꿨어요'); };
  $('#pReset').onclick = async () => { const k = `${set().id}:${$('#pW').value}`; await idb.del('word:' + k); delete S.customPic[k]; save(); toast('원래 그림으로 돌렸어요'); };
};
function lightbox(src) { const d = document.createElement('div'); d.className = 'lightbox'; d.innerHTML = `<img src="${src}" alt="크게 보기">`; d.onclick = () => d.remove(); document.body.append(d); }

/* ================= 학습 기록 ================= */
V.record = (el) => {
  const ws = words(); const days = new Set(S.days);
  const cal = []; const d = new Date(); d.setDate(d.getDate() - 27);
  for (let i = 0; i < 28; i++) { const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; cal.push([k, d.getDate(), days.has(k)]); d.setDate(d.getDate() + 1); }
  const MN = { today: '오늘의 10문제', meaning: '뜻 맞추기', blank: '빈칸', picture: '그림', spell: '철자', weak: '복습' };
  el.innerHTML = `<h1>학습 기록</h1>
  <div class="grid g3"><div class="card sun"><div class="muted">연속 공부</div><div class="stat">🔥 ${streak()}일</div></div><div class="card"><div class="muted">퀴즈 푼 횟수</div><div class="stat">${S.log.length}</div></div><div class="card"><div class="muted">모은 별</div><div class="stat">⭐ ${S.stars}</div></div></div>
  <div class="section-title"><h2>최근 4주</h2></div>
  <div class="card"><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px">${cal.map(c => `<div title="${c[0]}" style="aspect-ratio:1;border-radius:12px;border:2px solid var(--line);display:grid;place-items:center;font-family:var(--f-kr);background:${c[2] ? 'var(--mint)' : 'var(--paper-2)'};color:${c[2] ? '#fff' : 'inherit'}">${c[2] ? '🌱' : c[1]}</div>`).join('')}</div></div>
  <div class="section-title"><h2>단어별 맞힌 비율</h2></div>
  <div class="card"><table class="t" style="border:0"><tbody>${ws.map(w => { const s = st(w.id); const tot = s.right + s.wrong; const p = tot ? Math.round(s.right / tot * 100) : 0; return `<tr><td class="en" style="width:30%"><a href="#/cards/${w.id}">${esc(w.w)}</a> ${weak(w.id) ? '<span class="tag coral">복습</span>' : ''}</td><td><div class="bar"><i style="width:${p}%;background:${p >= 80 ? 'var(--mint)' : p >= 50 ? 'var(--sun)' : 'var(--coral)'}"></i></div></td><td style="width:90px;text-align:right">${tot ? p + '%' : '—'} <small class="muted">(${tot})</small></td></tr>`; }).join('')}</tbody></table></div>
  <div class="section-title"><h2>퀴즈 기록</h2></div>
  ${S.log.length ? `<table class="t"><thead><tr><th>날짜</th><th>퀴즈</th><th>점수</th><th>틀린 단어</th></tr></thead><tbody>${S.log.slice(0, 40).map(l => `<tr><td>${esc(l.d)}</td><td>${MN[l.mode] || esc(l.mode)}</td><td><b>${l.score}/${l.total}</b></td><td class="en">${(l.missed || []).map(esc).join(', ')}</td></tr>`).join('')}</tbody></table>` : '<div class="card">아직 퀴즈 기록이 없어요. <a href="#/quiz">퀴즈 하러 가기</a></div>'}`;
};

/* ================= 설정 ================= */
V.settings = (el) => {
  const s = S.settings;
  const seg = (key, opts) => `<div class="row" role="group">${opts.map(([v, t]) => `<button class="btn sm ${String(s[key]) === String(v) ? 'sun' : ''}" data-k="${key}" data-v="${v}">${t}</button>`).join('')}</div>`;
  el.innerHTML = `<h1>설정</h1>
  <div class="grid g2">
    <div class="card"><div class="field"><label for="nm">이름</label><input class="input" id="nm" value="${esc(S.name)}"></div></div>
    <div class="card"><h3>화면 밝기</h3>${seg('theme', [['day', '☀️ 낮'], ['night', '🌙 밤']])}</div>
    <div class="card"><h3>글자 크기</h3>${seg('size', [['s', '작게'], ['m', '보통'], ['l', '크게'], ['xl', '아주 크게']])}</div>
    <div class="card"><h3>그림 움직임</h3>${seg('motion', [['on', '움직이기'], ['off', '멈추기']])}</div>
    <div class="card"><h3>읽어주기 속도</h3>${seg('rate', [[0.6, '천천히'], [0.85, '보통'], [1, '빠르게']])}<button class="btn sm sky" style="margin-top:10px" data-say="The little mouse will creep quietly past the sleeping cat.">🔊 들어 보기</button></div>
    <div class="card"><h3>그림 힌트</h3>${seg('picFirst', [[false, '눌러야 보이기'], [true, '처음부터 보이기']])}</div>
  </div>
  <div class="section-title"><h2>💾 백업</h2></div>
  <div class="card"><p class="muted">기록은 이 기기의 브라우저에 저장돼요. 아이패드 ↔ PC로 옮기거나 백업하려면 파일로 내보내세요. (사진은 포함되지 않아요)</p>
    <div class="row"><button class="btn sun" id="exp">⬇️ 내보내기</button><label class="btn">⬆️ 가져오기<input type="file" id="imp" accept="application/json" hidden></label><button class="btn coral" id="rst">처음부터 다시</button></div></div>
  <div class="section-title"><h2>📝 버전 기록</h2></div>
  <table class="t"><thead><tr><th>버전</th><th>날짜</th><th>바뀐 점</th></tr></thead><tbody>${window.VERSIONS.map(v => `<tr><td>v${v[0]}</td><td>${v[1]}</td><td>${esc(v[2])}</td></tr>`).join('')}</tbody></table>
  <p class="muted" style="margin-top:14px">디자인 시스템: 말랑(Malang) v1 — 크림 종이 바탕, 크레용 5색, 스티커형 단추, Jua · Andika · Pretendard</p>`;
  $('#nm').onchange = e => { S.name = e.target.value.trim() || '철수'; save(); toast('이름을 바꿨어요'); };
  $$('[data-k]', el).forEach(b => b.onclick = () => { let v = b.dataset.v; if (b.dataset.k === 'rate') v = +v; if (b.dataset.k === 'picFirst') v = v === 'true'; s[b.dataset.k] = v; save(); applySettings(); route(); });
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = `chulsu-study-${today()}.json`; a.click(); };
  $('#imp').onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d.sets) throw 0; S = d; save(); applySettings(); toast('가져왔어요'); route(); } catch (er) { toast('파일을 읽지 못했어요'); } };
  $('#rst').onclick = () => { if (confirm('기록을 모두 지우고 처음으로 돌아갈까요?')) { S = fresh(); save(); applySettings(); route(); } };
};

/* ---------------- 시작 ---------------- */
applySettings(); route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
