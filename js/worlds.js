import { THREE, rng, Dyn } from './engine.js';

/* One entry per chapter. Everything that makes a world feel different lives here:
   sky, fog, light rig, colour grade, bloom, particles, backdrop and the transition used to enter it. */
const v = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const ENV = [
  { // 1 Departure: dawn over a sea of clouds
    accent: '#d9822b', trans: 'iris',
    sky: { top: '#6fa9dc', mid: '#ffd6a8', bot: '#f3c3a2', sun: '#ffc477', dir: v(-.65, .1, -.75), stars: 0, disc: 1 },
    fog: { c: '#f6d6b8', near: 150, far: 640 },
    light: { sun: '#ffd29c', si: 2.7, sky: '#cfe3ff', ground: '#d49c78', hi: 1.05 },
    grade: { exp: 1.0, tint: [1.04, 1.0, .95], sat: 1.08, con: 1.04, lift: [.012, .006, 0] }, bloom: .55,
    pt: { mode: 0, c: '#ffd58a', n: 260, size: 1.2, speed: 1.2, add: true },
  },
  { // 2 Training ground: crisp morning in misty mountains
    accent: '#2f86b8', trans: 'falls',
    sky: { top: '#5ea9e6', mid: '#dbeef7', bot: '#bcd4de', sun: '#fff1d2', dir: v(.45, .5, -.75), stars: 0, disc: 1 },
    fog: { c: '#d3e5ee', near: 140, far: 620 },
    light: { sun: '#fff3dc', si: 2.9, sky: '#d6ecff', ground: '#9fae8a', hi: 1.2 },
    grade: { exp: 1.0, tint: [.99, 1.01, 1.03], sat: 1.06, con: 1.05, lift: [0, .004, .01] }, bloom: .35,
    pt: { mode: 1, c: '#ffb7cb', n: 320, size: 1.5, speed: 2.2, add: false },
  },
  { // 3 Pasar malam: dusk turning purple, lanterns and fireworks
    accent: '#e2573a', trans: 'steam',
    sky: { top: '#2f2f72', mid: '#f08660', bot: '#6c3f78', sun: '#ff9256', dir: v(-.2, .05, -1), stars: .25, disc: 1 },
    fog: { c: '#a8628c', near: 200, far: 780 },
    light: { sun: '#ffb07a', si: 2.1, sky: '#9a8ae0', ground: '#d88a70', hi: 1.25 },
    grade: { exp: 1.12, tint: [1.05, .98, 1.0], sat: 1.12, con: 1.06, lift: [.015, .0, .02] }, bloom: 1.0,
    pt: { mode: 0, c: '#ffb45a', n: 140, size: 2.6, speed: 1.6, add: true },
  },
  { // 4 Neon district: midnight rain
    accent: '#ff3f97', trans: 'rain',
    sky: { top: '#0b0d2c', mid: '#3a2268', bot: '#140a28', sun: '#ff4fa3', dir: v(0, .05, -1), stars: 0, disc: 0 },
    fog: { c: '#2a1a4c', near: 120, far: 560 },
    light: { sun: '#a8b4ff', si: 1.1, sky: '#7a6ae0', ground: '#d85a9a', hi: .85 },
    grade: { exp: 1.0, tint: [.97, .96, 1.06], sat: 1.08, con: 1.12, lift: [.008, 0, .02] }, bloom: .55, bloomT: 1.5,
    pt: { mode: 0, c: '#b9a8ff', n: 140, size: 1.1, speed: .9, add: true },
  },
  { // 5 Case-file alley: moonlit fog
    accent: '#7d6fc0', trans: 'fog',
    sky: { top: '#141c30', mid: '#4f5a74', bot: '#262b38', sun: '#eaf0ff', dir: v(.5, .35, -.8), stars: .55, disc: 1 },
    fog: { c: '#5d6780', near: 70, far: 440 },
    light: { sun: '#c4d2f6', si: 1.9, sky: '#8a98c0', ground: '#4a4452', hi: 1.15 },
    grade: { exp: 1.3, tint: [.95, 1.0, 1.08], sat: .78, con: 1.08, lift: [0, .008, .02] }, bloom: .8,
    pt: { mode: 3, c: '#c9d2e8', n: 160, size: 4, speed: 3, add: false },
  },
  { // 6 Guild town: bright sunrise, castle and crystals
    accent: '#6d55c8', trans: 'burst',
    sky: { top: '#4aa6ee', mid: '#ffe4b4', bot: '#ffcf9e', sun: '#ffdf98', dir: v(.7, .22, -.6), stars: 0, disc: 1 },
    fog: { c: '#ffe6c6', near: 170, far: 720 },
    light: { sun: '#fff0cc', si: 2.9, sky: '#c2e0ff', ground: '#b88a5a', hi: 1.2 },
    grade: { exp: 1.0, tint: [1.03, 1.0, .97], sat: 1.12, con: 1.04, lift: [.01, .006, 0] }, bloom: .6,
    pt: { mode: 0, c: '#8ff0ff', n: 160, size: 1.6, speed: 1.4, add: true },
  },
  { // 7 Academy: clear summer afternoon
    accent: '#2c7fd6', trans: 'train',
    sky: { top: '#3488e4', mid: '#cfe6fb', bot: '#deedf8', sun: '#fff6dc', dir: v(.3, .75, -.5), stars: 0, disc: 1 },
    fog: { c: '#d6eaf9', near: 190, far: 780 },
    light: { sun: '#fff6e2', si: 3.1, sky: '#d0e8ff', ground: '#a8b08e', hi: 1.3 },
    grade: { exp: 1.0, tint: [1.0, 1.0, 1.02], sat: 1.08, con: 1.05, lift: [0, 0, .006] }, bloom: .3,
    pt: { mode: 0, c: '#ffffff', n: 60, size: 1.0, speed: .8, add: true },
  },
  { // 8 Harbour: sunset into the first stars
    accent: '#e0673f', trans: 'sunset',
    sky: { top: '#2c3a80', mid: '#ffa070', bot: '#ffc09a', sun: '#ffb070', dir: v(-.3, .035, -1), stars: .7, disc: 1 },
    fog: { c: '#eda283', near: 190, far: 760 },
    light: { sun: '#ffb07a', si: 1.9, sky: '#7a7ac8', ground: '#ffae88', hi: .95 },
    grade: { exp: 1.04, tint: [1.04, 1.0, .98], sat: 1.04, con: 1.05, lift: [.01, .004, .02] }, bloom: .8,
    pt: { mode: 0, c: '#e8ff8a', n: 200, size: 1.8, speed: .7, add: true },
  },
];

/* ---------- backdrops: what surrounds each island ---------- */
function cloudSea(I, R, col, y = -55, rIn = 70, rOut = 520, n = 220) {
  for (let k = 0; k < n * I.W.Q + 40; k++) {
    const a = R() * 6.283, d = rIn + Math.sqrt(R()) * (rOut - rIn), s = 22 + R() * 34;
    I.add('cloud', Math.cos(a) * d, y - R() * 10, Math.sin(a) * d, s * 1.7, s * .5, s, col[k % col.length]);
  }
}
function cumulus(I, R, n, col, rIn, rOut, yMin, yMax) {
  for (let k = 0; k < n; k++) {
    const a = R() * 6.283, d = rIn + R() * (rOut - rIn), y = yMin + R() * (yMax - yMin), m = 4 + Math.floor(R() * 4);
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
    for (let j = 0; j < m; j++) { const s = 10 + R() * 16; I.add('cloud', cx + (j - m / 2) * s * .7 * -Math.sin(a), y + R() * s * .4, cz + (j - m / 2) * s * .7 * Math.cos(a), s * 1.4, s, s * 1.2, col); }
  }
}
function ring(R, rIn, rOut, arc = [0, 6.283]) { const a = arc[0] + R() * (arc[1] - arc[0]), d = rIn + R() * (rOut - rIn); return [Math.cos(a) * d, Math.sin(a) * d, a]; }

const BACK = [
  // 1 Departure: cloud sea, floating peaks with little houses and waterfalls
  (I, R) => {
    cloudSea(I, R, ['#fff4e6', '#ffe6cc', '#ffffff']);
    for (let k = 0; k < 16; k++) {
      const [x, z] = ring(R, 200, 420), s = 6 + R() * 12, y = -20 + R() * 50;
      I.add('rock', x, y - s * .7, z, s * 1.6, s * 1.8, s * 1.6, '#a37a66', R() * 6);
      I.add('cyl', x, y, z, s * 1.6, 1.4, s * 1.6, '#9cc96e');
      if (R() < .6) { I.add('sphere', x + s * .2, y + s * .35, z, s * .5, s * .6, s * .5, '#7fbf5e'); }
      if (R() < .4) { I.add('box', x - s * .2, y + s * .2, z + s * .1, s * .3, s * .3, s * .3, '#f6e4c6'); I.add('pyr', x - s * .2, y + s * .5, z + s * .1, s * .38, s * .22, s * .38, '#c4563d'); }
      if (R() < .35) I.W.waters.fall(I.cx + x + s * .8, I.cy + y, I.cz + z, 1.5, 50, -Math.atan2(z, x), '#bfe8f6');
    }
    cumulus(I, R, 10, '#ffffff', 240, 420, 30, 90);
  },
  // 2 Training ground: mountain ranges with snow caps and tall waterfalls
  (I, R) => {
    cloudSea(I, R, ['#e8f2f6', '#dbe9ef'], -60, 80, 500, 120);
    for (let k = 0; k < 34; k++) {
      const [x, z, a] = ring(R, 280, 500), h = 80 + R() * 130, w = h * (.8 + R() * .5);
      const c = ['#7f9fb8', '#8aa9c0', '#6f90aa', '#93afc4'][k % 4];
      I.add('cone', x, -50 + h / 2, z, w, h, w, c, R() * 6);
      I.add('cone', x, -50 + h * .86, z, w * .3, h * .3, w * .3, '#f4f8fb', 0);
      if (R() < .25) I.W.waters.fall(I.cx + x * .93, I.cy - 50 + h * .55, I.cz + z * .93, 3, h * .5, -a - Math.PI / 2, '#e6f6ff');
    }
    for (let k = 0; k < 26; k++) { const [x, z] = ring(R, 90, 200); const s = 5 + R() * 6; I.add('cone', x, -40 + s, z, s, s * 2.4, s, '#5f8f6a'); }
  },
  // 3 Pasar malam: city lights below the horizon, warm clouds
  (I, R) => {
    I.add('cyl', 0, -31, 0, 1400, 1, 1400, '#3b2c52');
    for (let k = 0; k < 160 * I.W.Q + 40; k++) { const [x, z] = ring(R, 60, 160); const w = 5 + R() * 7, h = 4 + R() * 8; I.add('box', x, -30 + h / 2, z, w, h, w, ['#4a3560', '#563a66'][k % 2], R()); if (R() < .5) I.add('g:box', x, -30 + h * .6, z, w * .3, .6, w + .05, ['#ffcf7a', '#ffb45a'][k % 2]); }
    for (let k = 0; k < 120; k++) {
      const [x, z] = ring(R, 170, 360, [-2.6, -.4]), w = 6 + R() * 10, h = 10 + R() * 34;
      I.add('box', x, -30 + h / 2, z, w, h, w, ['#4a3560', '#563a66', '#3e3058'][k % 3], R());
      const n = Math.floor(h / 5);
      for (let j = 0; j < n; j++) if (R() < .55) I.add('g:box', x + (R() - .5) * w * .7, -30 + 3 + j * 5, z + w * .51 * (R() < .5 ? 1 : -1), 1.2, .9, .1, ['#ffcf7a', '#ffb45a', '#ffe9b0'][j % 3]);
    }
    cumulus(I, R, 8, '#f2a48c', 250, 420, 40, 100);
  },
  // 4 Neon district: endless towers with neon strips
  (I, R) => {
    for (let k = 0; k < 240; k++) {
      // near towers only on the far side of the island, so none stands between the camera and the island
      let [x, z, a] = ring(R, 70, 420); const cam = Math.atan2(107, -33);
      if (Math.hypot(x, z) < 185 && Math.cos(a - cam) > -.35) { const d = 185 + R() * 235; x = Math.cos(a) * d; z = Math.sin(a) * d; }
      const w = 8 + R() * 14, h = 40 + R() * 160 * (1 - Math.hypot(x, z) / 700);
      I.add('box', x, -60 + h / 2, z, w, h, w, ['#221d40', '#2a2450', '#1c1836', '#302a5a'][k % 4]);
      const nc = ['#ff3f97', '#2ee6d6', '#ffd166', '#8f7bff', '#ff8a3d'][k % 5];
      if (R() < .7) I.add('g:box', x, -60 + h * (.3 + R() * .6), z, w + .3, .6, w + .3, nc);
      if (R() < .35) I.add('g:box', x + w * .51, -60 + h * .6, z, .3, h * .3, w * .4, nc);
      for (let j = 0; j < 4; j++) if (R() < .5) I.add('g:box', x, -60 + R() * h, z + w * .51, w * .6, .5, .1, '#bfe9ff');
    }
  },
  // 5 Case-file alley: crooked old town silhouettes and a radio mast
  (I, R) => {
    for (let k = 0; k < 140; k++) {
      const [x, z] = ring(R, 80, 330), w = 6 + R() * 8, h = 12 + R() * 26;
      const c = ['#2e3344', '#363a4c', '#2a2e3c'][k % 3];
      I.add('box', x, -40 + h / 2, z, w, h, w * .8, c, R() * 6, 0, (R() - .5) * .08);
      I.add('prism', x, -40 + h + w * .3, z, w * 1.05, w * .6, w * .85, '#232634', R() * 6);
      if (R() < .4) I.add('box', x + w * .3, -40 + h + w * .5, z, 1.2, w * .7, 1.2, '#232634');
      if (R() < .3) I.add('g:box', x, -40 + h * (.4 + R() * .4), z + w * .41, 1.3, 1.6, .1, '#ffd98a');
    }
    for (let k = 0; k < 3; k++) {
      const [x, z] = ring(R, 120, 200);
      I.add('cyl', x, 10, z, 1.6, 100, 1.6, '#3a3e50'); I.add('g:sphere', x, 61, z, 2, 2, 2, '#ff4040');
    }
    cloudSea(I, R, ['#59627a', '#4c5468'], -60, 60, 450, 140);
  },
  // 6 Guild town: green hills, a castle, floating crystals
  (I, R) => {
    for (let k = 0; k < 40; k++) { const [x, z] = ring(R, 130, 420), s = 40 + R() * 70; I.add('sphere', x, -55, z, s * 2, s * .9, s * 1.6, ['#8fc96a', '#7dbb5c', '#9fd277'][k % 3]); }
    for (let k = 0; k < 70; k++) { const [x, z] = ring(R, 120, 380); const s = 4 + R() * 5; I.add('sphere', x, -30 + R() * 10, z, s, s * 1.2, s, '#5f9a4a'); }
    const cx = -150, cz = -210, cy = -12;
    I.add('sphere', cx, cy - 30, cz, 120, 60, 100, '#86c263');
    const T = [[0, 0, 9, 40], [-22, 8, 6, 28], [22, 8, 6, 30], [-10, -16, 5, 24], [14, -14, 5, 26]];
    for (const [ox, oz, r, h] of T) { I.add('cyl', cx + ox, cy + h / 2, cz + oz, r, h, r, '#efe6d2'); I.add('cone', cx + ox, cy + h + r * .7, cz + oz, r * 1.3, r * 1.5, r * 1.3, '#4f6bd0'); }
    I.add('box', cx, cy + 8, cz, 40, 16, 20, '#e6dcc4');
    for (let k = 0; k < 9; k++) { const [x, z] = ring(R, 60, 140), s = 2 + R() * 3; I.add('g:pyr', x, 20 + R() * 30, z, s, s * 2.4, s, '#7fe8ff', R() * 3); }
    cumulus(I, R, 10, '#ffffff', 250, 440, 50, 110);
  },
  // 7 Academy: suburbs on the ground far below with fields and lanes, a railway, summer clouds
  (I, R) => {
    I.add('cyl', 0, -62, 0, 1300, 2, 1300, '#86b964');
    // field patches and lanes so the town far below reads as standing on the ground
    for (let k = 0; k < 90; k++) { const [x, z] = ring(R, 70, 480), w = 30 + R() * 40, d = 20 + R() * 30; I.add('box', x, -60.95, z, w, .1, d, ['#9fcf72', '#7fb35a', '#c9c26a', '#8fc06a', '#a8b85e'][k % 5], Math.round(R() * 2) * Math.PI / 2); }
    for (let k = -6; k <= 6; k++) { I.add('box', k * 70, -60.85, 0, 5, .1, 1000, '#b9b2a4'); I.add('box', 0, -60.85, k * 70 + 35, 1000, .1, 5, '#b9b2a4'); }
    for (let k = 0; k < 220; k++) {
      const [x, z] = ring(R, 80, 420), w = 6 + R() * 6, h = 5 + R() * 6, ry = Math.round(R() * 4) * Math.PI / 2;
      if (Math.abs(z - 150) < 12) continue;
      I.add('box', x, -61 + h / 2, z, w, h, w * .8, ['#f4efe4', '#e8e2d6', '#f6e7d0', '#e2e8ee'][k % 4], ry);
      I.add('prism', x, -61 + h + w * .25, z, w * 1.1, w * .5, w * .85, ['#5a7a9a', '#b85a4a', '#6a6a72', '#3f6f6a'][k % 4], ry);
      if (R() < .5) I.add('sphere', x + w * .9, -59, z, 3.4, 4, 3.4, '#5f9a4a');
    }
    I.add('box', 0, -60.7, 150, 900, .3, 10, '#a09482');
    I.add('box', 0, -60.4, 150, 900, .6, 6, '#7a7068');
    cumulus(I, R, 16, '#ffffff', 220, 460, 40, 120);
  },
  // 8 Harbour: open ocean, far islands
  (I, R) => {
    I.add('cyl', 0, -46, 0, 1600, 1, 1600, '#5a86b0');
    for (let k = 0; k < 14; k++) {
      const [x, z] = ring(R, 170, 460), s = 12 + R() * 26;
      I.add('sphere', x, -46, z, s * 2.4, s, s * 1.8, ['#6a5a7a', '#7a6080', '#5e5070'][k % 3]);
      if (R() < .5) I.add('g:box', x + s * .3, -40 + s * .3, z, 1, 1, 1, '#ffd98a');
    }
    cumulus(I, R, 9, '#f7a888', 260, 460, 20, 70);
  },
];

/* ---------- moving things in the backdrop ---------- */
const LIFE = {
  // fireworks over the pasar malam
  2(I) {
    const W = I.W, R = rng(31), bursts = [];
    for (let b = 0; b < 4; b++) {
      const sparks = []; const col = ['#ff7a5c', '#ffd166', '#7cf0ff', '#ff5c8a'][b];
      for (let k = 0; k < 22; k++) sparks.push(W.dyn.alloc('g:sphere', col));
      bursts.push({ sparks, ph: b * 1.7, x: 0, y: 0, z: 0 });
    }
    I.agent((t) => {
      for (const B of bursts) {
        const T = 6.5, u = ((t + B.ph) % T) / T, cyc = Math.floor((t + B.ph) / T);
        const r2 = rng(cyc * 13 + B.ph * 100);
        const a = -2.4 + r2() * 1.6, d = 130 + r2() * 90;
        B.x = I.cx + Math.cos(a) * d; B.z = I.cz + Math.sin(a) * d; B.y = I.cy + 50 + r2() * 40;
        const k = Math.min(1, u * 4), fade = u < .7 ? 1 : Math.max(0, 1 - (u - .7) / .3);
        B.sparks.forEach((s, i) => {
          const th = i / B.sparks.length * 6.283, ph = (i % 3) * .5;
          const rr = 14 * Math.sqrt(k), sz = 1.3 * fade;
          Dyn.set(s, B.x + Math.cos(th) * rr * Math.cos(ph), B.y + Math.sin(th) * rr - u * u * 10, B.z + Math.sin(ph) * rr * .5, sz, sz, sz);
        });
      }
    });
  },
  // hover traffic in the neon district
  3(I) {
    const W = I.W, cars = [];
    for (let k = 0; k < 28; k++) cars.push({ b: W.dyn.alloc('box', '#2a2a40'), l: W.dyn.alloc('g:box', ['#ff3f97', '#2ee6d6', '#ffd166'][k % 3]), r: 60 + (k % 4) * 22, h: 22 + (k % 5) * 9, sp: (k % 2 ? 1 : -1) * (.12 + (k % 3) * .04), ph: k * .9 });
    I.agent((t) => {
      for (const c of cars) {
        const a = c.ph + t * c.sp, x = I.cx + Math.cos(a) * c.r, z = I.cz + Math.sin(a) * c.r, ry = -a + (c.sp > 0 ? 0 : Math.PI);
        Dyn.set(c.b, x, I.cy + c.h, z, 1.6, .7, 3.4, ry);
        Dyn.set(c.l, x, I.cy + c.h - .35, z, 1.7, .15, 3.5, ry);
      }
    });
  },
  // a friendly dragon circling the guild town
  5(I) {
    const W = I.W, body = W.dyn.alloc('sphere', '#8a5ad0'), head = W.dyn.alloc('sphere', '#9a6ae0'), tail = W.dyn.alloc('cone', '#7a4ac0'), w1 = W.dyn.alloc('wing', '#c9a6ff'), w2 = W.dyn.alloc('wing', '#c9a6ff');
    I.agent((t) => {
      const a = t * .12, r = 90, x = I.cx + Math.cos(a) * r, z = I.cz + Math.sin(a) * r - 40, y = I.cy + 46 + Math.sin(t * .7) * 5, ry = -a;
      const fx = -Math.sin(a), fz = Math.cos(a), flap = Math.sin(t * 5) * .6;
      Dyn.set(body, x, y, z, 5, 3.4, 3.4, ry + Math.PI / 2);
      Dyn.set(head, x + fx * 4, y + 1.4, z + fz * 4, 2.4, 2.2, 2.4, ry);
      Dyn.set(tail, x - fx * 5, y - .3, z - fz * 5, 1.6, 6, 1.6, ry, -Math.PI / 2 * Math.sign(1));
      Dyn.set(w1, x, y + 1, z, 7, 4, 7, ry, 0, flap);
      Dyn.set(w2, x, y + 1, z, 7, 4, 7, ry + Math.PI, 0, flap);
    });
  },
  // commuter train crossing the suburbs below the academy
  6(I) {
    const W = I.W, cars = [];
    for (let k = 0; k < 6; k++) cars.push([W.dyn.alloc('box', k ? '#e8ecef' : '#d8e0e6'), W.dyn.alloc('g:box', '#fff2c8'), W.dyn.alloc('box', '#2f9a6a')]);
    I.agent((t) => {
      const head = ((t * 40) % 1100) - 550;
      cars.forEach(([b, w, s], k) => { const x = I.cx + head - k * 12.5; Dyn.set(b, x, I.cy - 57.5, I.cz + 150, 12, 4, 4); Dyn.set(w, x, I.cy - 57, I.cz + 152.05, 10, 1.2, .1); Dyn.set(s, x, I.cy - 58.8, I.cz + 152.05, 12, .5, .12); });
    });
  },
  // comet and paper planes over the harbour
  7(I) {
    const W = I.W, head = W.dyn.alloc('g:sphere', '#fff4dc'), tail = [];
    for (let k = 0; k < 14; k++) tail.push(W.dyn.alloc('g:sphere', k < 5 ? '#ffe6c0' : '#bcd4ff'));
    const pname = W.geos.paperPlane ? 'paperPlane' : 'prism', planes = []; for (let k = 0; k < 7; k++) planes.push(W.dyn.alloc(pname, '#ffffff'));
    I.agent((t) => {
      const u = (t * .018) % 1, x = I.cx - 380 + u * 760, y = I.cy + 210 - u * 50, z = I.cz - 420;
      Dyn.set(head, x, y, z, 4, 4, 4);
      tail.forEach((s, k) => { const s2 = 3.4 * (1 - k / 14); Dyn.set(s, x - (k + 1) * 4.5, y + (k + 1) * .3, z, s2, s2, s2); });
      planes.forEach((p, k) => {
        const a = t * (.18 + k * .02) + k * .9, r = 18 + k * 4, px = I.cx + Math.cos(a) * r, pz = I.cz + Math.sin(a) * r;
        if (pname === 'paperPlane') Dyn.set(p, px, I.cy + 14 + k * 2 + Math.sin(t + k) * 2, pz, 1.5, 1.5, 1.5, Math.atan2(-Math.sin(a), Math.cos(a)), 0, -.3 + Math.sin(t * 2 + k) * .15);
        else Dyn.set(p, px, I.cy + 14 + k * 2 + Math.sin(t + k) * 2, pz, .9, .5, 1.8, -a, Math.PI / 2, Math.sin(t * 2 + k) * .3);
      });
    });
  },
};

export function decorate(I, i) {
  const R = rng(7000 + i * 31);
  BACK[i](I, R);
  if (LIFE[i]) LIFE[i](I);
}

/* ---------- particles: one shared system, reconfigured per world ---------- */
export function makeParticles(scene) {
  const N = 1000;
  const g = new THREE.BufferGeometry();
  const seed = new Float32Array(N * 4); const R = rng(99);
  for (let i = 0; i < N * 4; i++) seed[i] = R();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 4));
  g.setDrawRange(0, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { center: { value: new THREE.Vector3() }, time: { value: 0 }, mode: { value: 0 }, col: { value: new THREE.Color() }, size: { value: 1 }, speed: { value: 1 }, px: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform vec3 center; uniform float time, mode, size, speed, px; varying float vA; varying float vM;
      void main(){
        float R=70.0, H=60.0; vec3 p;
        float s=speed*(.6+.8*seed.w);
        if (mode<.5) { p=vec3((seed.x-.5)*2.0*R, mod(seed.y*H+time*s, H)-8.0, (seed.z-.5)*2.0*R); p.xz+=vec2(sin(time*.6+seed.w*20.0), cos(time*.5+seed.x*20.0))*2.0; }
        else if (mode<1.5) { p=vec3((seed.x-.5)*2.0*R, H-8.0-mod(seed.y*H+time*s, H), (seed.z-.5)*2.0*R); p.x+=sin(time*1.3+seed.w*30.0)*2.5+time*1.2; p.x=mod(p.x+R,2.0*R)-R; }
        else if (mode<2.5) { p=vec3((seed.x-.5)*2.0*R, H-8.0-mod(seed.y*H+time*s, H), (seed.z-.5)*2.0*R); }
        else { p=vec3(mod(seed.x*2.0*R+time*s,2.0*R)-R, seed.y*14.0-2.0, (seed.z-.5)*2.0*R); }
        float y01=(p.y+8.0)/H; vA=smoothstep(0.,.12,y01)*(1.0-smoothstep(.8,1.,y01)); vM=mode;
        if (mode>2.5) vA=.22;
        vec4 mv=modelViewMatrix*vec4(p+center,1.0);
        gl_Position=projectionMatrix*mv;
        float tw = mode<.5 ? .6+.4*sin(time*3.0+seed.w*40.0) : 1.0;
        gl_PointSize=size*px*(220.0/-mv.z)*tw*(mode>2.5?1.0:(.7+.6*seed.x));
      }`,
    fragmentShader: `uniform vec3 col; varying float vA; varying float vM;
      void main(){ vec2 q=gl_PointCoord-.5; float a;
        if (vM>1.5 && vM<2.5) a=(1.0-smoothstep(.02,.07,abs(q.x)))*(1.0-smoothstep(.3,.5,abs(q.y)));
        else a=1.0-smoothstep(.15,.5,length(q));
        float boost = vM<.5 ? 2.2 : 1.0;
        gl_FragColor=vec4(col*boost, a*vA*(vM>1.5&&vM<2.5?.55:.95)); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  return {
    set(env, center) {
      const p = env.pt; mat.uniforms.mode.value = p.mode; mat.uniforms.col.value.set(p.c); mat.uniforms.size.value = p.size; mat.uniforms.speed.value = p.speed;
      mat.blending = p.add ? THREE.AdditiveBlending : THREE.NormalBlending; mat.needsUpdate = true;
      mat.uniforms.center.value.copy(center); g.setDrawRange(0, p.n);
    },
    tick(t, px) { mat.uniforms.time.value = t; mat.uniforms.px.value = px; },
  };
}
