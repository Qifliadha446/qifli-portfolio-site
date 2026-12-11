import { ID, NAMES } from './i18n.js';

/* ---------- language ---------- */
const EN = {};
const els = [...document.querySelectorAll('[data-i18n]')];
els.forEach((e) => { EN[e.dataset.i18n] = e.innerHTML; });
let lang = 'en';
const T = (k) => (lang === 'id' && ID[k] !== undefined ? ID[k] : EN[k]);
function setLang(l) {
  lang = l;
  const dict = l === 'id' ? ID : EN;
  els.forEach((e) => { const v = dict[e.dataset.i18n]; if (v !== undefined) e.innerHTML = v; });
  document.documentElement.lang = l;
  document.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  try { localStorage.setItem('qa-lang', l); } catch (e) { /* storage unavailable */ }
  if (typeof updateWhere === 'function' && sectionsReady) { updateWhere(); relayout(); }
}
let sectionsReady = false;
document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

/* ---------- small UI ---------- */
const copyBtn = document.getElementById('copyMail');
copyBtn.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('blybye0@gmail.com'); copyBtn.textContent = lang === 'id' ? ID['ct.copied'] : 'Copied'; }
  catch (e) { copyBtn.textContent = 'blybye0@gmail.com'; }
  setTimeout(() => { copyBtn.textContent = T('ct.copy'); }, 1800);
});

/* Quick view: the whole CV as one plain page, no 3D */
const quick = document.getElementById('quick'), quickBody = document.getElementById('quickBody');
document.getElementById('quickBtn').addEventListener('click', () => {
  quickBody.innerHTML = '';
  document.querySelectorAll('main .panel').forEach((p) => {
    const c = p.cloneNode(true);
    c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    c.querySelectorAll('.hint, .kicker, .tabs, .pager').forEach((n) => n.remove());
    c.querySelectorAll('.pane[hidden]').forEach((n) => n.removeAttribute('hidden'));
    c.querySelectorAll('.pg-hide').forEach((n) => n.classList.remove('pg-hide'));
    // the card's fixed height and paging belong to the island page, not to this plain view
    c.querySelectorAll('.panes, .pane').forEach((n) => { n.removeAttribute('style'); n.removeAttribute('data-h'); });
    c.querySelectorAll('button, a[href^="#"]').forEach((n) => n.remove());
    c.className = 'qsec'; c.removeAttribute('style');
    quickBody.appendChild(c);
  });
  quick.showModal();
  quickBody.scrollTop = 0;
});
document.getElementById('quickClose').addEventListener('click', () => quick.close());
quick.addEventListener('click', (e) => { if (e.target === quick) quick.close(); });

/* ---------- island pages: one fixed page per island; one scroll travels one island ---------- */
const sections = [...document.querySelectorAll('.isle')];
const N_ISLES = sections.length;
const ACC = ['#d9822b', '#2f86b8', '#e2573a', '#d6307f', '#6f62b4', '#6d55c8', '#2c7fd6', '#e0673f'];
const BAR = ['#d9822b', '#2f86b8', '#e2573a', '#ff3f97', '#7d6fc0', '#6d55c8', '#2c7fd6', '#e0673f'];
const LIGHT_INK = [false, false, true, true, true, false, false, true];
const GLOW = ['rgba(255, 214, 140, .9)', 'rgba(140, 200, 255, .8)', 'rgba(255, 170, 90, .9)', 'rgba(255, 63, 151, .9)', 'rgba(200, 210, 255, .8)', 'rgba(124, 240, 255, .8)', 'rgba(255, 255, 255, .8)', 'rgba(255, 160, 110, .9)'];
sections.forEach((s, i) => s.style.setProperty('--sec', ACC[i]));
const navLinks = [...document.querySelectorAll('.top nav a')];
const whereNum = document.getElementById('whereNum'), whereName = document.getElementById('whereName');
const wPrev = document.getElementById('wPrev'), wNext = document.getElementById('wNext');
const idOf = (id) => sections.findIndex((s) => s.id === id);
let cur = Math.max(0, idOf(location.hash.slice(1)));

function paintBar(i) {
  const b = document.body.style;
  document.body.dataset.world = i;
  b.setProperty('--acc', BAR[i]); b.setProperty('--glow', GLOW[i]);
  b.setProperty('--barInk', LIGHT_INK[i] ? '#ffffff' : '#1f2430');
  b.setProperty('--barShadow', LIGHT_INK[i] ? '0 1px 8px rgba(0, 0, 0, .45)' : 'none');
}
function updateWhere() {
  whereNum.textContent = String(cur + 1).padStart(2, '0');
  whereName.textContent = NAMES[lang][cur];
  navLinks.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + sections[cur].id));
  wPrev.disabled = cur === 0; wNext.disabled = cur === N_ISLES - 1;
}

/* ---------- cards: tabs, and pages inside a tab when it doesn't fit ---------- */
const state = new Map();
function st(panel) { if (!state.has(panel)) state.set(panel, { tab: 0, page: 0, pages: [] }); return state.get(panel); }
const panesOf = (panel) => [...panel.querySelectorAll('.pane')];
const LISTY = (el) => /^(UL|OL|DL)$/.test(el.tagName) || el.classList.contains('side') || el.classList.contains('certs');
function layout(panel) {
  const s = st(panel), boxes = panel.querySelector('.panes'), pager = panel.querySelector('.pager'), panes = panesOf(panel);
  panel.querySelectorAll('.pg-hide').forEach((e) => e.classList.remove('pg-hide'));
  // fix the card height to the tallest tab, so switching tabs doesn't make the card jump
  boxes.style.height = ''; pager.hidden = true;
  let tallest = 0;
  panes.forEach((p, k) => { p.hidden = false; tallest = Math.max(tallest, p.scrollHeight); p.hidden = k !== s.tab; });
  boxes.style.transition = 'none'; boxes.style.height = tallest + 'px';
  const pane = panes[s.tab], roomMax = boxes.clientHeight;
  let room = roomMax;
  const fit = (h) => { const from = boxes.dataset.h; boxes.style.height = (from || h) + 'px'; void boxes.offsetHeight; boxes.style.transition = ''; boxes.style.height = h + 'px'; boxes.dataset.h = h; };
  if (pane.scrollHeight <= room + 2) { s.pages = []; s.page = 0; fit(Math.min(pane.scrollHeight, roomMax)); verify(panel); return; }
  pager.hidden = false; room = boxes.clientHeight; boxes.dataset.h = room;
  // split the tab at element boundaries (list items count as their own pieces)
  const units = [];
  for (const el of pane.children) { if (LISTY(el) && el.offsetHeight > room * .3) units.push(...el.children); else units.push(el); }
  const top0 = pane.getBoundingClientRect().top;
  const pages = []; let page = [], start = 0;
  for (const u of units) {
    const r = u.getBoundingClientRect(), t = r.top - top0, bt = r.bottom - top0;
    if (page.length && bt - start > room) { pages.push(page); page = []; start = t; }
    if (!page.length) start = t;
    page.push(u);
  }
  if (page.length) pages.push(page);
  // never leave a heading alone at the bottom of a page
  for (let k = 0; k < pages.length - 1; k++) { const pg = pages[k], last = pg[pg.length - 1]; if (pg.length > 1 && (/^H[2-4]$/.test(last.tagName) || last.classList.contains('meta'))) pages[k + 1].unshift(pg.pop()); }
  s.pages = pages; s.page = Math.min(s.page, pages.length - 1);
  showPage(panel);
}
// safety net: once the height animation settles, nothing may be cut off; if it is, lay the card out again
function verify(panel) {
  clearTimeout(panel._vt);
  panel._vt = setTimeout(() => {
    const s = st(panel), boxes = panel.querySelector('.panes'), pane = panesOf(panel)[s.tab];
    if (!pane || pane.hidden) return;
    if (boxes.getAnimations && boxes.getAnimations().some((a) => a.playState === 'running')) { verify(panel); return; }
    const over = pane.scrollHeight - boxes.clientHeight;
    if (over > 2 && !s.pages.length) { if (!panel._retry) { panel._retry = 1; boxes.dataset.h = ''; layout(panel); } else boxes.style.overflowY = 'auto'; }
    else { panel._retry = 0; boxes.style.overflowY = ''; }
  }, 520);
}
function showPage(panel) {
  const s = st(panel), pane = panesOf(panel)[s.tab], pager = panel.querySelector('.pager');
  pane.querySelectorAll('.pg-hide').forEach((e) => e.classList.remove('pg-hide'));
  if (!s.pages.length) return;
  s.pages.forEach((pg, k) => { if (k !== s.page) pg.forEach((u) => u.classList.add('pg-hide')); });
  for (const el of pane.children) if (LISTY(el) && el.children.length && [...el.children].every((c) => c.classList.contains('pg-hide'))) el.classList.add('pg-hide');
  pager.querySelector('.pgn').textContent = `${s.page + 1} / ${s.pages.length}`;
  pager.querySelector('.prev').disabled = s.page === 0;
  pager.querySelector('.next').disabled = s.page === s.pages.length - 1;
  pane.style.animation = 'none'; void pane.offsetWidth; pane.style.animation = '';
}
function setTab(panel, k, page = 0) {
  const s = st(panel), panes = panesOf(panel), tabs = [...panel.querySelectorAll('.tab')];
  if (k < 0 || k >= panes.length) return;
  s.tab = k; s.page = 0;
  panes.forEach((p, j) => { p.hidden = j !== k; });
  tabs.forEach((t, j) => t.setAttribute('aria-selected', String(j === k)));
  layout(panel);
  if (page === 'last') { s.page = Math.max(0, s.pages.length - 1); showPage(panel); }
}
function nudge(panel) { panel.classList.remove('nudge'); void panel.offsetWidth; panel.classList.add('nudge'); }
// one scroll step over the card: next page, then next tab; never leaves the island
function cardStep(panel, dir) {
  const s = st(panel), n = panesOf(panel).length;
  if (dir > 0) {
    if (s.page < s.pages.length - 1) { s.page++; showPage(panel); }
    else if (s.tab < n - 1) setTab(panel, s.tab + 1);
    else nudge(panel);
  } else {
    if (s.page > 0) { s.page--; showPage(panel); }
    else if (s.tab > 0) setTab(panel, s.tab - 1, 'last');
    else nudge(panel);
  }
}
document.querySelectorAll('main .panel').forEach((panel) => {
  panel.querySelectorAll('.tab').forEach((t, k) => t.addEventListener('click', () => setTab(panel, k)));
  panel.querySelector('.pg.prev').addEventListener('click', () => cardStep(panel, -1));
  panel.querySelector('.pg.next').addEventListener('click', () => cardStep(panel, 1));
});
const curPanel = () => sections[cur].querySelector('.panel');
function relayout() { layout(curPanel()); }
window.addEventListener('resize', () => requestAnimationFrame(relayout));
if (window.ResizeObserver) { let rw = 0, rh = 0; new ResizeObserver((en) => { const r = en[0].contentRect; if (Math.abs(r.width - rw) > 1 || Math.abs(r.height - rh) > 1) { rw = r.width; rh = r.height; requestAnimationFrame(relayout); } }).observe(document.querySelector('main')); }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

function showCard(i) {
  sections.forEach((s, k) => { if (k !== i) s.classList.remove('cur', 'shown'); });
  const s = sections[i]; s.classList.remove('leaving'); s.classList.add('cur');
  layout(s.querySelector('.panel'));
  requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('shown')));
}
function hideCard(i) {
  const s = sections[i]; s.classList.add('leaving'); s.classList.remove('shown');
  setTimeout(() => s.classList.remove('leaving', 'cur'), 520);
}

/* ---------- music: one calm lo-fi track (Holizna, CC0) for the whole visit; on by default, the visitor can turn it off ---------- */
const music = (() => {
  // one track for the whole visit, picked fresh on every page load (never the same as last time)
  const ALL = ['first-snow', 'laundry-on-the-wire', 'windows-down', 'keeping-cool', 'snow-drift', '2-hour-delay', 'everything-you-ever-dreamed'];
  let last = null; try { last = localStorage.getItem('qa-track'); } catch (e) { /* ignore */ }
  const pool = ALL.filter((n) => n !== last), SONG = pool[Math.floor(Math.random() * pool.length)];
  try { localStorage.setItem('qa-track', SONG); } catch (e) { /* ignore */ }
  const TRACK = new Array(8).fill(SONG);
  const VOL = .32, FADE_IN = 2600, FADE_OUT = 1800, LOOP_X = 3.5;
  const btn = document.getElementById('musicBtn');
  let on = true, pending = false, isle = 0, cur = null, hidden = false, resume = null;
  try { on = localStorage.getItem('qa-music') !== '0'; } catch (e) { /* ignore */ }
  const fade = (a, to, ms, done) => {
    cancelAnimationFrame(a._f); const from = a.volume, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms); a.volume = Math.max(0, Math.min(1, from + (to - from) * k * k * (3 - 2 * k))); if (k < 1) a._f = requestAnimationFrame(step); else if (done) done(); };
    a._f = requestAnimationFrame(step);
  };
  const stop = (a, ms = FADE_OUT) => { if (!a) return; a._dead = true; fade(a, 0, ms, () => { a.pause(); a.removeAttribute('src'); a.load(); }); };
  const show = () => { btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('pending', on && pending); };
  // browsers only allow sound after the visitor's first click or key press; until then the music waits and starts right then
  function blocked(a) { if (a === cur) cur = null; pending = true; show(); }
  function start(name, at = 0) {
    const a = new Audio('assets/music/' + name + '.mp3'); a.preload = 'auto'; a.volume = 0; a._name = name; a.loop = true;
    a.addEventListener('timeupdate', () => { if (!a._dead && a === cur && a.duration && a.duration - a.currentTime < LOOP_X) { const old = cur; cur = start(name); stop(old, LOOP_X * 1000); } });
    a.addEventListener('loadedmetadata', () => { if (at && a.duration) a.currentTime = at % a.duration; }, { once: true });
    a.play().then(() => { pending = false; show(); fade(a, VOL, FADE_IN); }).catch((e) => { if (e && e.name === 'NotAllowedError') blocked(a); });
    return a;
  }
  function play() { if (on && !hidden && !cur) cur = start(TRACK[isle], resume && resume.name === TRACK[isle] ? resume.t : 0); }
  function setOn(v) {
    on = v; pending = false;
    try { localStorage.setItem('qa-music', v ? '1' : '0'); } catch (e) { /* ignore */ }
    if (v) play(); else { stop(cur, 700); cur = null; }
    show();
  }
  btn.addEventListener('click', () => { if (on && pending) { pending = false; cur = null; play(); show(); } else setOn(!on); });
  const kick = (e) => { if (!on || !pending || (e.target && e.target.closest && e.target.closest('#musicBtn'))) return; pending = false; cur = null; play(); show(); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, kick, { capture: true });
  // safety net: if the song ever stops on its own (the end of a file some hosts can't seek in, a network hiccup), start it again
  setInterval(() => {
    if (!on || pending || hidden) return;
    if (!cur || cur.ended || (cur.paused && !cur._dead)) { const old = cur; cur = null; if (old) stop(old, 200); play(); }
  }, 2000);
  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (!on) return;
    if (hidden) { if (cur) resume = { name: cur._name, t: cur.currentTime }; const old = cur; cur = null; stop(old, 500); }
    else play();
  });
  return {
    island(i) { isle = i; resume = null; if (!on || hidden || pending) return; if (cur && cur._name === TRACK[i]) return; const old = cur; cur = start(TRACK[i]); stop(old); },
    init(i) { isle = i; show(); play(); },
    now() { return (cur ? cur._name + ' vol ' + cur.volume.toFixed(2) + ' t ' + cur.currentTime.toFixed(1) + (cur.paused ? ' paused' : ' playing') : (on ? (pending ? 'on, waiting for first click' : 'on, idle') : 'off')); },
  };
})();
music.init(cur);

/* ---------- travel between islands ---------- */
let stage = { travel(from, to, cb) { cb.swap(); setTimeout(cb.done, 200); } };
let busy = false, queued = null;
function goTo(i) {
  i = Math.max(0, Math.min(N_ISLES - 1, i));
  if (busy) { queued = i; return; }
  if (i === cur) { nudge(curPanel()); return; }
  busy = true; document.body.classList.add('travel');
  const from = cur; hideCard(from);
  cur = i; updateWhere();
  try { history.replaceState(null, '', '#' + sections[i].id); } catch (e) { /* ignore */ }
  stage.travel(from, i, {
    swap() { paintBar(i); music.island(i); },
    done() {
      document.body.classList.remove('travel'); showCard(i);
      setTimeout(() => { busy = false; const q = queued; queued = null; if (q !== null && q !== cur) goTo(q); }, 300);
    },
  });
}
navLinks.forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); goTo(idOf(a.getAttribute('href').slice(1))); }));
document.querySelectorAll('a.brand, main a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const k = idOf(a.getAttribute('href').slice(1)); if (k >= 0) { e.preventDefault(); goTo(k); } }));
wPrev.addEventListener('click', () => goTo(cur - 1));
wNext.addEventListener('click', () => goTo(cur + 1));

// one gesture = one step: a burst of wheel events (trackpad inertia, a fast spin) counts once
let wAcc = 0, wLast = 0, wLock = false;
window.addEventListener('wheel', (e) => {
  if (quick.open) return;
  e.preventDefault();
  const now = performance.now(), gap = now - wLast; wLast = now;
  if (gap > 240) { wAcc = 0; wLock = false; }
  if (wLock || busy) return;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  wAcc += e.deltaMode ? e.deltaY * 32 : e.deltaY;
  if (Math.abs(wAcc) < 36) return;
  const dir = Math.sign(wAcc); wAcc = 0; wLock = true;
  const panel = e.target.closest && e.target.closest('main .panel');
  if (panel) cardStep(panel, dir); else goTo(cur + dir);
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if (quick.open || e.altKey || e.ctrlKey || e.metaKey) return;
  const onButton = e.target.closest && e.target.closest('button, a, input, textarea');
  const k = e.key;
  if (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !onButton)) { e.preventDefault(); goTo(cur + 1); }
  else if (k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); goTo(cur - 1); }
  else if (k === 'Home') { e.preventDefault(); goTo(0); }
  else if (k === 'End') { e.preventDefault(); goTo(N_ISLES - 1); }
  else if (k === 'ArrowRight') { const p = curPanel(); if (p.querySelector('.tab')) { e.preventDefault(); setTab(p, st(p).tab + 1); } }
  else if (k === 'ArrowLeft') { const p = curPanel(); if (p.querySelector('.tab')) { e.preventDefault(); setTab(p, st(p).tab - 1); } }
});
window.addEventListener('hashchange', () => { const k = idOf(location.hash.slice(1)); if (k >= 0 && k !== cur) goTo(k); });

let saved = null;
try { saved = localStorage.getItem('qa-lang'); } catch (e) { /* ignore */ }
sectionsReady = true; paintBar(cur); updateWhere(); showCard(cur);
if (saved === 'id') setLang('id');
window.__nav = { music: () => music.now(), goTo, get cur() { return cur; }, get busy() { return busy; }, setTab: (k) => setTab(curPanel(), k), cardStep: (d) => cardStep(curPanel(), d), layout: relayout };

/* ---------- loading screen ---------- */
const loader = document.getElementById('loader'), bar = document.getElementById('loadBar');
function progress(p) { bar.style.transform = `scaleX(${p})`; }
function doneLoading() { progress(1); setTimeout(() => loader.classList.add('gone'), 250); }

/* ---------- world switch overlay and chapter card ---------- */
const warp = document.getElementById('warp'), chapter = document.getElementById('chapter');
const chNum = document.getElementById('chNum'), chName = document.getElementById('chName');
function showChapter(i) {
  chNum.textContent = `${T('ui.chapter') || 'Chapter'} ${String(i + 1).padStart(2, '0')}`;
  chName.textContent = NAMES[lang][i];
  chapter.classList.remove('show'); void chapter.offsetWidth; chapter.classList.add('show');
}

/* ---------- 3D worlds ---------- */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch (e) { return false; } }

async function start() {
  if (!hasGL()) { document.body.classList.add('no3d'); doneLoading(); return; }
  progress(.08);
  const E = await import('./engine.js');
  const { buildWorld, ISLES } = await import('./islands.js');
  const { Models } = await import('./models.js');
  const { ENV, decorate, makeParticles } = await import('./worlds.js');
  const { makeComposer } = await import('./post.js');
  progress(.22);
  const THREE = E.THREE;
  const N = ISLES.length;

  const canvas = document.getElementById('world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
  let dpr = Math.min(window.devicePixelRatio || 1, weak ? 1 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 150, 640);
  const camera = new THREE.PerspectiveCamera(40, 1, 2, 1100);
  const geos = E.makeGeos(), mats = E.makeMats();
  const W = { scene, geos, mats, kit: null, dyn: new E.Dyn(scene, geos, mats), waters: new E.Waters(), agents: [], signs: [], Q: weak ? .6 : 1 };
  const sky = E.makeSky(); scene.add(sky);
  const hemi = new THREE.HemisphereLight('#ffffff', '#c98d66', 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.4); scene.add(sun); scene.add(sun.target);
  sun.castShadow = true;
  const glowLight = new THREE.PointLight('#ffffff', 900, 120, 1.6); scene.add(glowLight);
  sun.shadow.mapSize.set(weak ? 1024 : 2048, weak ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 420 });
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 3;
  sun.shadow.camera.updateProjectionMatrix();

  W.models = new Models(W);
  const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('models timeout')), ms));
  try { await Promise.race([W.models.prefetch('assets/models/'), timeout(25000)]); }
  catch (e) { console.warn('3D models unavailable, using drawn fallbacks', e); W.models.cancelled = true; }
  // toy-figure crowd parts become shared geometry for the moving batches
  for (const [k, n] of [['toyBody', 'Toy_Body'], ['toyHead', 'Toy_Head'], ['toyHair', 'Toy_HairShort'], ['toyBun', 'Toy_HairBun'], ['toyCap', 'Toy_Cap'], ['toyEyes', 'Toy_Eyes'], ['paperPlane', 'PaperPlane'], ['envelope', 'Envelope']]) {
    const g = W.models.fetched && W.models.geometry(n); if (g) geos[k] = g;
  }
  progress(.55);
  buildWorld(W, decorate);
  progress(.7);
  try { if (!W.models.cancelled) await Promise.race([W.models.finish(), timeout(20000)]); else throw new Error('no models'); }
  catch (e) {
    console.warn(e);
    if (!W.models.ready) for (const p of W.models.list) if (p.fb && !p.idx.length) p.fb();
  }
  progress(.85);
  for (const I of W.isles) I.kit.build(scene, geos, mats);
  W.waters.build(scene);
  const parts = makeParticles(scene);
  const post = makeComposer(renderer, scene, camera, { quality: weak ? 'low' : 'high' });

  const centers = ISLES.map((d) => new THREE.Vector3(d.p[0], d.p[1] + 2, d.p[2]));
  const sunCol = new THREE.Color();
  let world = -1;
  function setWorld(i) {
    world = i;
    const e = ENV[i], c = centers[i], u = sky.material.uniforms;
    u.top.value.set(e.sky.top); u.mid.value.set(e.sky.mid); u.bot.value.set(e.sky.bot); u.sunCol.value.set(e.sky.sun);
    u.sunDir.value.copy(e.sky.dir); u.stars.value = e.sky.stars; u.disc.value = e.sky.disc;
    scene.fog.color.set(e.fog.c); scene.fog.near = e.fog.near; scene.fog.far = e.fog.far;
    // a bit brighter and more vivid than the raw world settings, so each island pops against its backdrop
    sun.color.set(e.light.sun); sun.intensity = e.light.si * 1.25;
    sun.position.copy(c).addScaledVector(e.sky.dir.clone().setY(Math.max(.35, e.sky.dir.y)).normalize(), 200);
    sun.target.position.copy(c);
    hemi.color.set(e.light.sky); hemi.groundColor.set(e.light.ground); hemi.intensity = e.light.hi * 1.25;
    glowLight.position.copy(c).add(new THREE.Vector3(0, 22, 18)); glowLight.color.set(e.light.sun).lerp(new THREE.Color('#ffffff'), .35);
    glowLight.intensity = 800 * (e.light.si < 1.5 ? 1.3 : 1);
    parts.set(e, c);
    post.setEnv(e);
    document.body.style.setProperty('--acc', e.accent);
    sunCol.set(e.sky.sun);
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (window.__noOffset) camera.clearViewOffset(); else camera.setViewOffset(w, h, -w * .2, 0, w, h);
    camera.updateProjectionMatrix();
    post.setSize(w, h);
  }
  resize();
  window.addEventListener('resize', resize);

  /* camera: each world holds a calm, slow orbit while you read */
  let first = true, last = performance.now(), t = 0, frames = 0, slow = 0;
  const vp = new THREE.Vector3(), vt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function shot(i, time, P = vp, T = vt) {
    const s = ISLES[i].shot, c = centers[i];
    const a = s.a + (reduce ? 0 : Math.sin(time * .045) * .16);
    const d = s.d * 1.01, h = s.h * .955;
    P.set(c.x + Math.sin(a) * d, c.y + h, c.z + Math.cos(a) * d);
    T.copy(c).add(new THREE.Vector3(0, .25, 0));
  }

  /* cinematic travel: lift off into the sky, the new world's transition covers the cut, then dive into the next island */
  const T_COVER = 620, T_SWAP = 1180, T_END = 2750;
  let tr = null;
  const ease = { in: (u) => u * u * u, out: (u) => 1 - (1 - u) ** 3, io: (u) => (u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2) };
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpT = new THREE.Vector3();
  stage = {
    travel(from, to, cb) {
      if (reduce || world < 0) { setWorld(to); cb.swap(); showChapter(to); cb.done(); return; }
      const P0 = camera.position.clone(), T0 = vt.clone(), out = P0.clone().sub(centers[from]).setY(0).normalize();
      tr = { t0: performance.now(), to, cb, P0, T0, L: P0.clone().addScaledVector(out, 30).addScaledVector(up, 46), cov: false, swapped: false, rev: false, chap: false };
    },
  };
  function travelFrame(now) {
    const e = now - tr.t0;
    if (!tr.cov && e >= T_COVER) { tr.cov = true; warp.dataset.t = ENV[tr.to].trans; warp.style.setProperty('--wc', ENV[tr.to].accent); warp.className = 'cover'; }
    if (!tr.swapped && e >= T_SWAP) {
      tr.swapped = true; setWorld(tr.to); tr.cb.swap(); warp.className = 'reveal';
      shot(tr.to, t, tmpB, tmpT);
      const out = tmpB.clone().sub(centers[tr.to]).setY(0).normalize();
      tr.D = tmpB.clone().addScaledVector(out, 38).addScaledVector(up, 52);
    }
    if (tr.swapped && !tr.chap && e >= T_SWAP + 420) { tr.chap = true; showChapter(tr.to); }
    if (tr.swapped && !tr.rev && e >= T_SWAP + 820) { tr.rev = true; warp.className = ''; }
    if (!tr.swapped) {
      const k = ease.in(Math.min(1, e / T_SWAP));
      vp.lerpVectors(tr.P0, tr.L, k); vt.copy(tr.T0).addScaledVector(up, k * 6);
    } else {
      const k = ease.out(Math.min(1, (e - T_SWAP) / (T_END - T_SWAP)));
      shot(tr.to, t, tmpB, tmpT);
      vp.lerpVectors(tr.D, tmpB, k); vt.copy(tmpT).addScaledVector(up, (1 - k) * 4);
    }
    if (e >= T_END) { const cb = tr.cb; tr = null; cb.done(); }
  }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!reduce) t += dt;
    if (window.__forceWorld !== undefined && window.__forceWorld !== world && !tr) setWorld(window.__forceWorld);
    if (tr) travelFrame(now); else shot(world, t);
    first = false;
    if (window.__cam) { vp.fromArray(window.__cam[0]); vt.fromArray(window.__cam[1]); }
    camera.position.copy(vp); camera.lookAt(vt);
    post.setFocus(Math.max(20, vp.distanceTo(centers[world])));
    sky.position.copy(camera.position);
    sky.material.uniforms.time.value = t;
    for (const a of W.agents) if (a.isle === world) a.f(t, reduce ? 0 : dt);
    W.dyn.flush(); W.waters.tick(t);
    for (const s of W.signs) if (s.isle === 3) s.m.visible = !(Math.sin(t * 13 + s.m.id) > .985);
    parts.tick(t, dpr);
    post.render(dt);
    frames++; if (dt > 1 / 40) slow++;
    if (frames === 120) { if (slow > 70 && dpr > .75) { dpr = Math.max(.75, dpr * .8); renderer.setPixelRatio(dpr); resize(); } frames = 0; slow = 0; }
    if (!canvas.classList.contains('on')) { canvas.classList.add('on'); doneLoading(); }
    if (!reduce) requestAnimationFrame(frame);
  }
  setWorld(cur); showChapter(world);
  if (reduce) {
    const once = () => frame(performance.now());
    stage.travel = (from, to, cb) => { setWorld(to); cb.swap(); showChapter(to); once(); cb.done(); };
    window.addEventListener('resize', () => requestAnimationFrame(once));
    once();
  } else requestAnimationFrame(frame);
  window.__world = { W, renderer, camera, scene, setWorld, post };
}

setTimeout(() => { start().catch((e) => { console.error(e); document.body.classList.add('no3d'); doneLoading(); }); }, 30);
