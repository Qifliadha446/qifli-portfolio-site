import { ID, NAMES } from './i18n.js';

/* Add Snapsi screenshots here, e.g. ['assets/snapsi/home.png', 'assets/snapsi/print.png'] */
const SNAPSI_SHOTS = ['assets/snapsi/01-idle.jpg', 'assets/snapsi/02-layout.jpg', 'assets/snapsi/03-package.jpg', 'assets/snapsi/06-printing.jpg', 'assets/snapsi/07-download-qr.jpg', 'assets/snapsi/08-play-again.jpg'];

/* ---------- language ---------- */
const EN = {};
const els = [...document.querySelectorAll('[data-i18n]')];
els.forEach((e) => { EN[e.dataset.i18n] = e.innerHTML; });
let lang = 'en';
function setLang(l) {
  lang = l;
  const dict = l === 'id' ? ID : EN;
  els.forEach((e) => { const v = dict[e.dataset.i18n]; if (v !== undefined) e.innerHTML = v; });
  document.documentElement.lang = l;
  document.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
  try { localStorage.setItem('qa-lang', l); } catch (e) { /* storage unavailable */ }
  updateWhere(true);
}
document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

/* ---------- small UI ---------- */
const copyBtn = document.getElementById('copyMail');
copyBtn.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('blybye0@gmail.com'); copyBtn.textContent = lang === 'id' ? ID['ct.copied'] : 'Copied'; }
  catch (e) { copyBtn.textContent = 'blybye0@gmail.com'; }
  setTimeout(() => { copyBtn.textContent = lang === 'id' ? ID['ct.copy'] : EN['ct.copy']; }, 1800);
});
if (SNAPSI_SHOTS.length) {
  const box = document.getElementById('snapsiShots');
  SNAPSI_SHOTS.forEach((src, i) => { const im = new Image(); im.src = src; im.alt = `Snapsi screen ${i + 1}`; im.loading = 'lazy'; box.appendChild(im); });
  box.hidden = false;
}

const sections = [...document.querySelectorAll('.isle')];
const navLinks = [...document.querySelectorAll('.top nav a')];
const whereNum = document.getElementById('whereNum'), whereName = document.getElementById('whereName');
let curIdx = -1;
function updateWhere(force) {
  const mid = window.innerHeight * .5;
  let idx = 0;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= mid) idx = i; });
  if (idx === curIdx && !force) return;
  curIdx = idx;
  whereNum.textContent = `${idx + 1}/8`;
  whereName.textContent = NAMES[lang][idx];
  navLinks.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + sections[idx].id));
}

/* scroll position as a float: island index + progress through that island's section */
function scrollU() {
  const c = window.scrollY + window.innerHeight * .5;
  for (let i = sections.length - 1; i >= 0; i--) {
    const s = sections[i], top = s.offsetTop, h = s.offsetHeight;
    if (c >= top || i === 0) {
      const f = Math.max(0, Math.min(1, (c - top) / h));
      return { i, f };
    }
  }
  return { i: 0, f: 0 };
}

let saved = null;
try { saved = localStorage.getItem('qa-lang'); } catch (e) { /* ignore */ }
if (saved === 'id') setLang('id'); else updateWhere(true);
window.addEventListener('scroll', () => updateWhere(false), { passive: true });

/* ---------- 3D world ---------- */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 900px)').matches;
const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;

function hasGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2')); } catch (e) { return false; } }

async function start() {
  if (!hasGL()) { document.body.classList.add('no3d'); return; }
  const E = await import('./engine.js');
  const { buildWorld, ISLES } = await import('./islands.js');
  const THREE = E.THREE;
  if (document.fonts && document.fonts.load) { try { await Promise.race([document.fonts.load('400 40px "Dela Gothic One"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* ignore */ } }

  const canvas = document.getElementById('world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const dprCap = small || weak ? 1.25 : 1.6;
  let dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#fce7c4', 170, 560);
  const camera = new THREE.PerspectiveCamera(42, 1, .5, 2000);
  const geos = E.makeGeos(), mats = E.makeMats();
  const W = {
    scene, geos, mats, kit: new E.Kit(), dyn: new E.Dyn(scene, geos, mats), waters: new E.Waters(), agents: [], signs: [],
    Q: small || weak ? .55 : 1,
  };
  const sky = E.makeSky(); scene.add(sky);
  const hemi = new THREE.HemisphereLight('#ffffff', '#c98d66', 1.3); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2b8', 2.2); sun.position.set(-60, 90, 70); scene.add(sun); scene.add(sun.target);

  buildWorld(W);
  W.kit.build(scene, geos, mats);
  W.waters.build(scene);

  // cloud sea and cumulus
  const ck = new E.Kit(), R = E.rng(55);
  for (let k = 0; k < (W.Q < 1 ? 160 : 260); k++) { const x = R() * 1000 - 150, z = (R() - .5) * 420, s = 18 + R() * 30; ck.add('cloud', x, -62 - R() * 8, z, s * 1.6, s * .5, s, R() < .5 ? '#ffffff' : '#fdf1e2'); }
  for (let k = 0; k < 40; k++) {
    const x = R() * 950 - 120, z = -120 - R() * 200, y = 10 + R() * 70, n = 4 + Math.floor(R() * 4);
    for (let j = 0; j < n; j++) { const s = 8 + R() * 14; ck.add('cloud', x + (j - n / 2) * s * .7, y + R() * s * .4, z + R() * 6, s * 1.4, s, s, '#ffffff'); }
  }
  ck.build(scene, geos, mats);

  const post = E.makePost(renderer);

  // camera path through every island
  const N = ISLES.length;
  const shots = ISLES.map((d) => {
    const c = new THREE.Vector3(d.p[0], d.p[1] + 2, d.p[2]);
    const pos = c.clone().add(new THREE.Vector3(Math.sin(d.shot.a) * d.shot.d, d.shot.h, Math.cos(d.shot.a) * d.shot.d));
    return { c, pos, tgt: c.clone().add(new THREE.Vector3(0, 1, 0)) };
  });
  const P = [], T = [];
  for (let i = 0; i < N; i++) {
    P.push(shots[i].pos); T.push(shots[i].tgt);
    if (i < N - 1) {
      P.push(shots[i].pos.clone().lerp(shots[i + 1].pos, .5).add(new THREE.Vector3(0, 16, 22)));
      T.push(shots[i].tgt.clone().lerp(shots[i + 1].tgt, .5).add(new THREE.Vector3(0, 2, 0)));
    }
  }
  const pCurve = new THREE.CatmullRomCurve3(P, false, 'centripetal'), tCurve = new THREE.CatmullRomCurve3(T, false, 'centripetal');

  // time of day per island
  const K = [
    ['#9fd3e6', '#fce7c4', '#f4be9c', '#ffd9a0', 2.2, 1.3],
    ['#a8d8ea', '#fdebc8', '#f6c6a2', '#fff0c8', 2.4, 1.4],
    ['#8aa6d6', '#f9c9a0', '#e89a8a', '#ffb07a', 1.9, 1.15],
    ['#4a5a9a', '#b08ac4', '#e09aac', '#ffb0cc', 1.35, 1.05],
    ['#b5c6d6', '#ecdccb', '#d6b8a8', '#fff0d8', 1.9, 1.35],
    ['#8ccbf0', '#f6efd6', '#f2c9a2', '#fff4d0', 2.5, 1.4],
    ['#9cc9e8', '#fde2bc', '#f4b89a', '#ffd9a0', 2.3, 1.35],
    ['#7383c2', '#ffb88f', '#f08a7a', '#ff9a5c', 1.9, 1.1],
  ].map((k) => ({ top: new THREE.Color(k[0]), mid: new THREE.Color(k[1]), bot: new THREE.Color(k[2]), sun: new THREE.Color(k[3]), si: k[4], hi: k[5] }));
  const tmp = { top: new THREE.Color(), mid: new THREE.Color(), bot: new THREE.Color(), sun: new THREE.Color() };
  function applySky(u) {
    const i = Math.max(0, Math.min(N - 1, Math.floor(u))), j = Math.min(N - 1, i + 1), f = u - i;
    for (const k of ['top', 'mid', 'bot', 'sun']) tmp[k].copy(K[i][k]).lerp(K[j][k], f);
    sky.material.uniforms.top.value.copy(tmp.top); sky.material.uniforms.mid.value.copy(tmp.mid); sky.material.uniforms.bot.value.copy(tmp.bot);
    sky.material.uniforms.sunCol.value.copy(tmp.sun);
    scene.fog.color.copy(tmp.mid);
    sun.color.copy(tmp.sun).lerp(new THREE.Color('#ffffff'), .35); sun.intensity = K[i].si + (K[j].si - K[i].si) * f;
    hemi.intensity = K[i].hi + (K[j].hi - K[i].hi) * f; hemi.color.copy(tmp.top).lerp(new THREE.Color('#ffffff'), .5); hemi.groundColor.copy(tmp.bot);
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const wide = w > 900;
    camera.fov = wide ? 42 : 52;
    if (wide) camera.setViewOffset(w, h, -w * .2, 0, w, h); else camera.setViewOffset(w, h, 0, h * .16, w, h);
    camera.updateProjectionMatrix();
    post.setSize(w, h, dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  const linesEl = document.getElementById('lines');
  let u = 0, uT = 0, first = true, last = performance.now(), t = 0, frames = 0, slowFrames = 0;
  const ease = (x) => x * x * (3 - 2 * x);
  const vp = new THREE.Vector3(), vt = new THREE.Vector3();
  function targetU() { const { i, f } = scrollU(); const fl = Math.max(0, Math.min(1, (f - .62) / .38)); return { u: Math.min(N - 1, i + ease(fl)), hold: f }; }

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!reduce) t += dt;
    const tg = targetU(); uT = tg.u;
    const prev = u;
    u = first || reduce ? uT : u + (uT - u) * (1 - Math.exp(-dt * 4.5));
    first = false;
    const vel = Math.abs(u - prev) / Math.max(dt, .001);
    if (!reduce) linesEl.style.opacity = String(Math.min(.5, Math.max(0, vel * .9 - .12)));
    const ct = u / (N - 1);
    pCurve.getPoint(ct, vp); tCurve.getPoint(ct, vt);
    const near = Math.round(u);
    const drift = (Math.abs(u - near) < .02 ? (tg.hold - .3) : 0) * .22;
    if (drift && !reduce) { const c = shots[near].c; const dx = vp.x - c.x, dz = vp.z - c.z, ca = Math.cos(drift), sa = Math.sin(drift); vp.x = c.x + dx * ca - dz * sa; vp.z = c.z + dx * sa + dz * ca; }
    camera.position.copy(vp); camera.lookAt(vt);
    sky.position.copy(camera.position);
    applySky(u);
    for (const a of W.agents) { if (a.isle < 0 || Math.abs(a.isle - u) < 1.6 || (a.near !== undefined && Math.abs(a.near - u) < 1.6)) a.f(t, reduce ? 0 : dt); }
    W.dyn.flush(); W.waters.tick(t);
    for (const s of W.signs) if (s.isle === 3) s.m.visible = !(Math.sin(t * 13 + s.m.id) > .985);
    post.render(renderer, scene, camera, t);
    // adapt resolution if the device struggles
    frames++; if (dt > 1 / 40) slowFrames++;
    if (frames === 90) { if (slowFrames > 45 && dpr > .8) { dpr = Math.max(.75, dpr * .75); renderer.setPixelRatio(dpr); resize(); } frames = 0; slowFrames = 0; }
    if (!canvas.classList.contains('on')) canvas.classList.add('on');
    if (!reduce) requestAnimationFrame(frame);
  }
  if (reduce) {
    const once = () => frame(performance.now());
    window.addEventListener('scroll', () => requestAnimationFrame(once), { passive: true });
    window.addEventListener('resize', () => requestAnimationFrame(once));
    once();
  } else requestAnimationFrame(frame);
  window.__world = { W, renderer, camera, scene };
}

setTimeout(() => { start().catch((e) => { console.error(e); document.body.classList.add('no3d'); }); }, 30);
