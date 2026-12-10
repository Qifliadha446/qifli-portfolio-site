import { THREE, rng, Dyn, signMesh } from './engine.js';

const WALL_WARM = ['#f6e4c6', '#f2d3b3', '#e9c6a5', '#f5ead8', '#ecd9bd', '#f0c9a8'];
const WALL_PASTEL = ['#f4d6cc', '#cfe3d8', '#f6e7b8', '#d9dcf0', '#f3cfd9', '#e6f0d0', '#fbe2c4'];
const WALL_SHOP = ['#f2b8a0', '#a8d5c9', '#f5d38a', '#b7b3e8', '#f7c6d3', '#c9e3a8', '#f6e4c6', '#9fd3e6'];
const WALL_NEON = ['#6a7fa6', '#7a92b8', '#6577a0', '#8a86b8', '#7090ae', '#957fb0', '#7d8fb4'];
const WALL_OLD = ['#b98a72', '#a77b6b', '#c9a58a', '#8f7a72', '#d1b59a', '#9b8576'];
const WALL_FANTASY = ['#f1e2c4', '#e8d4b0', '#efe6d2', '#dcc7a2'];
const WALL_COAST = ['#fbf6ec', '#f4efe4', '#e8f1f4', '#fff4e0', '#eef4fb'];
const ROOF = ['#c4563d', '#b84a3a', '#8c5a7a', '#4f6b8a', '#3f7d74', '#d07a3a'];
const CLOTHES = ['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0', '#ff7d9c', '#7aa65a', '#f6e4c6', '#4a3b6b', '#e86f4a', '#3d5a80', '#f0d36a', '#9c6ade', '#ffffff'];
const SKIN = ['#f3d2b3', '#e0b48f', '#c98d66', '#a86f4b', '#7d4f35', '#f6dcc4'];
const HAIR = ['#2b2320', '#3a2a22', '#5a3a25', '#1d1d2b', '#8a5a3a', '#d9b26a', '#c44f3d', '#e9e4dc'];
const LIT = ['#ffd98a', '#ffc46b', '#ffe9b0', '#ffcf7a'];
const NEON = ['#ff5c8a', '#2ec4b6', '#ffd166', '#7cf0ff', '#b388ff', '#ff8a3d'];
const GREEN = ['#7fbf5e', '#6aa84f', '#8fcf6a', '#5d9a4a'];
const SAKURA = ['#f7b6c8', '#f3a0b8', '#fbd0dc', '#f9c2d1'];

function mkIsle(W, idx, cx, cy, cz, r, seed) {
  const R = rng(seed);
  const I = {
    W, idx, cx, cy, cz, r, R, lobes: [],
    rand: (a, b) => a + R() * (b - a),
    pick: (a) => a[Math.floor(R() * a.length)],
    chance: (p) => R() < p,
    q: (p) => R() < p * W.Q,
    add(type, x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0) { W.kit.add(type, cx + x, cy + y, cz + z, sx, sy, sz, color, ry, rx, rz); },
    inside(x, z, m = 2) { return x * x + z * z < (r - m) * (r - m); },
    frame(x, z, ry = 0, y0 = 0) {
      const c = Math.cos(ry), s = Math.sin(ry);
      return {
        add: (type, ox, oy, oz, sx, sy, sz, color, rry = 0, rx = 0, rz = 0) => I.add(type, x + ox * c + oz * s, y0 + oy, z - ox * s + oz * c, sx, sy, sz, color, ry + rry, rx, rz),
        pt: (ox, oz) => [x + ox * c + oz * s, z - ox * s + oz * c],
      };
    },
    agent(f) { W.agents.push({ isle: idx, f }); },
    sign(text, x, y, z, ry, opts) { const m = signMesh(text, opts); m.position.set(cx + x, cy + y, cz + z); m.rotation.y = ry; W.scene.add(m); W.signs.push({ isle: idx, m }); return m; },
    group(x, y, z) { const g = new THREE.Group(); g.position.set(cx + x, cy + y, cz + z); W.scene.add(g); return g; },
    mesh(geo, color, glow = false) { return new THREE.Mesh(W.geos[geo], glow ? W.mats.lit(color) : W.mats.solid(color)); },
    water(x, z, w, d, ry, color) { W.waters.rect(cx + x, cy, cz + z, w, d, ry, color); },
    fall(a, w, color, h = 70) { W.waters.fall(cx + Math.cos(a) * (r + .15), cy + .05, cz + Math.sin(a) * (r + .15), w, h, -a - Math.PI / 2, color); },
    dyn(name, color) { return W.dyn.alloc(name, color); },
  };
  return I;
}

/* ---------- shared builders ---------- */
function base(I, o) {
  const { r } = I;
  I.add('cyl', 0, -2.2, 0, 2 * r, 4.4, 2 * r, o.dirt);
  I.add('cyl', 0, -.2, 0, 2 * r + .3, .4, 2 * r + .3, o.ground);
  I.add('rock', 0, -4.4 - r * .7, 0, 2 * r * 1.02, r * 1.4, 2 * r * 1.02, o.rock, I.R() * 6);
  for (let k = 0; k < 7; k++) {
    const a = I.rand(0, 6.28), d = r * I.rand(.25, .7), s = r * I.rand(.22, .45);
    I.add('rock', Math.cos(a) * d, -4.4 - s * .5 - I.rand(0, r * .4), Math.sin(a) * d, s * 1.6, s * 1.5, s * 1.6, o.rock2 || o.rock, I.rand(0, 6));
  }
  for (let k = 0; k < (o.lobes || 4); k++) {
    const a = (k / (o.lobes || 4)) * 6.28 + I.rand(-.4, .4), d = r * I.rand(.82, .98), lr = r * I.rand(.22, .34);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, top = -I.rand(.2, 1.2);
    I.add('cyl', x, top - 2.4, z, 2 * lr, 4.4, 2 * lr, o.dirt);
    I.add('cyl', x, top - .2, z, 2 * lr + .3, .4, 2 * lr + .3, o.ground2 || o.ground);
    I.add('rock', x, top - 4.4 - lr * .6, z, 2 * lr, lr * 1.6, 2 * lr, o.rock, I.rand(0, 6));
    I.lobes.push({ x, z, r: lr, y: top, a });
  }
  for (let k = 0; k < 26; k++) {
    const a = I.rand(0, 6.28), d = r * I.rand(.5, 1.0);
    I.add('cyl', Math.cos(a) * d, -5 - I.rand(0, 7), Math.sin(a) * d, .25, I.rand(3, 9), .25, o.vine || '#5d8a4a');
  }
}

function road(I, a, b, w, color, y = .05) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  I.add('box', (a[0] + b[0]) / 2, y / 2, (a[1] + b[1]) / 2, len + w * .5, y, w, color, Math.atan2(-dz, dx));
}

function river(I, pts, w, color, bank) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const ry = Math.atan2(-dz, dx);
    I.water((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len + w * .6, w, ry, color);
    if (bank) {
      const F = I.frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ry);
      F.add('box', 0, .12, w / 2 + .25, len + w * .3, .24, .5, bank);
      F.add('box', 0, .12, -w / 2 - .25, len + w * .3, .24, .5, bank);
    }
  }
}

function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}
function nearPath(pts, x, z, d) { for (let i = 0; i < pts.length - 1; i++) if (distSeg(x, z, pts[i], pts[i + 1]) < d) return true; return false; }

function bldg(I, x, z, w, d, h, o = {}) {
  const ry = o.ry || 0, F = I.frame(x, z, ry, o.y0 || 0);
  const body = o.color || I.pick(o.pal || WALL_WARM);
  F.add('box', 0, h / 2, 0, w, h, d, body);
  if (o.upper) F.add('box', 0, h + o.upper.h / 2, 0, w * o.upper.s, o.upper.h, d * o.upper.s, o.upper.color || body);
  const H = o.upper ? h + o.upper.h : h;
  F.add('box', 0, .9, d / 2 + .03, Math.min(1.1, w * .3), 1.8, .06, o.door || '#5a3e33');
  const floors = Math.max(1, Math.floor((h - .4) / 1.9));
  if (o.strips) {
    for (let f = 0; f < floors; f++) {
      const y = 1.3 + f * 1.9;
      for (const [sx, sz, len] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) {
        if (!I.chance(.7)) continue;
        const L = len * I.rand(.35, .9), off = I.rand(-(len - L) / 2, (len - L) / 2);
        const lit = I.chance(.75);
        if (sz) F.add(lit ? 'g:box' : 'box', off, y, sz * (d / 2 + .04), L, .55, .06, lit ? I.pick(o.litPal || LIT) : '#2e3550');
        else F.add(lit ? 'g:box' : 'box', sx * (w / 2 + .04), y, off, .06, .55, L, lit ? I.pick(o.litPal || LIT) : '#2e3550');
      }
    }
  } else if (o.win !== 'none') {
    const nx = Math.max(1, Math.floor(w / 1.6)), nz = Math.max(1, Math.floor(d / 1.6));
    for (let f = o.shop ? 1 : 0; f < floors; f++) {
      const y = 1.3 + f * 1.9;
      for (let i = 0; i < nx; i++) for (const s of [1, -1]) {
        const ox = (i - (nx - 1) / 2) * (w / nx);
        if (Math.abs(ox) < .7 && f === 0 && s === 1) continue;
        const lit = o.night ? I.chance(.6) : I.chance(.12);
        F.add(lit ? 'g:box' : 'box', ox, y, s * (d / 2 + .03), .7, .8, .06, lit ? I.pick(LIT) : (o.glass || '#5d7c99'));
      }
      for (let i = 0; i < nz; i++) for (const s of [1, -1]) {
        const oz = (i - (nz - 1) / 2) * (d / nz);
        const lit = o.night ? I.chance(.6) : I.chance(.1);
        F.add(lit ? 'g:box' : 'box', s * (w / 2 + .03), y, oz, .06, .8, .7, lit ? I.pick(LIT) : (o.glass || '#5d7c99'));
      }
    }
  }
  const rc = o.roofColor || I.pick(o.roofPal || ROOF);
  const roof = o.roof || 'flat';
  if (roof === 'flat') {
    F.add('box', 0, H + .12, 0, w + .2, .24, d + .2, o.rim || '#cbb49a');
    if (I.q(.75)) {
      const t = I.rand(0, 1);
      if (t < .3) { F.add('cyl', w * .2, H + 1, d * .15, 1.1, 1.4, 1.1, '#9aa6b2'); F.add('cone', w * .2, H + 1.95, d * .15, 1.2, .5, 1.2, '#7c8794'); for (const sx of [-.3, .3]) F.add('cyl', w * .2 + sx, H + .4, d * .15, .1, .8, .1, '#5a5a5a'); }
      else if (t < .55) { for (let k = 0; k < 3; k++) F.add('box', I.rand(-w / 3, w / 3), H + .5, I.rand(-d / 3, d / 3), .9, .6, .7, '#c9ced6'); }
      else if (t < .75) { for (let k = 0; k < 4; k++) F.add('sphere', I.rand(-w / 3, w / 3), H + .6, I.rand(-d / 3, d / 3), 1, .8, 1, I.pick(GREEN)); }
      else { F.add('cyl', 0, H + 2, 0, .08, 4, .08, '#6b6b6b'); F.add('cyl', w * .25, H + .55, 0, .9, .12, .9, '#e8e8e8', 0, .6); }
    }
  } else if (roof === 'gable') {
    const rh = o.rh || Math.min(w, d) * .55;
    F.add('prism', 0, H + rh / 2, 0, w + .6, rh, d + .6, rc, o.ridgeX ? Math.PI / 2 : 0);
    if (o.chimney && I.chance(.6)) F.add('box', w * .25, H + rh * .8, d * .1, .6, rh, .6, '#8a6a5a');
  } else if (roof === 'hip') {
    const rh = o.rh || Math.min(w, d) * .5;
    F.add('pyr', 0, H + rh / 2, 0, w + .6, rh, d + .6, rc);
  } else if (roof === 'cone') {
    F.add('cone', 0, H + (o.rh || 3) / 2, 0, w * 1.15, o.rh || 3, d * 1.15, rc);
  } else if (roof === 'pagoda') {
    const rh = o.rh || 1.6;
    F.add('box', 0, H + .1, 0, w + 1.6, .2, d + 1.6, rc);
    F.add('prism', 0, H + .2 + rh / 2, 0, w + .8, rh, d + .8, rc);
  }
  if (o.shop) {
    F.add('box', 0, 2.25, d / 2 + .55, w * .9, .1, 1.1, o.awning || I.pick(['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0', '#e86f4a']), 0, -.28);
    F.add(o.night ? 'g:box' : 'box', 0, 1.05, d / 2 + .04, w * .7, 1.3, .05, o.night ? I.pick(LIT) : '#a9c6d8');
  }
  if (o.ac) for (let k = 0; k < 3; k++) if (I.chance(.6)) F.add('box', w / 2 + .3, I.rand(2, Math.max(2.2, h - 1)), I.rand(-d / 3, d / 3), .5, .5, .8, '#d9dde2');
  if (o.balcony) for (let f = 1; f < floors; f++) if (I.chance(.5)) F.add('box', 0, .6 + f * 1.9, d / 2 + .4, w * .6, .12, .8, '#cbb49a');
  return { F, H, w, d, ry };
}

function tree(I, x, z, s = 1, kind = 'round', y = 0) {
  if (kind === 'pine') {
    I.add('cyl', x, y + .7 * s, z, .3 * s, 1.4 * s, .3 * s, '#6b4a35');
    for (let k = 0; k < 3; k++) I.add('cone', x, y + (1.6 + k * 1.1) * s, z, (2.4 - k * .6) * s, 1.8 * s, (2.4 - k * .6) * s, k % 2 ? '#3f7d5a' : '#4f8f62');
    return;
  }
  if (kind === 'palm') {
    I.add('cyl', x, y + 2 * s, z, .3 * s, 4 * s, .3 * s, '#8a6a4a', 0, .1);
    for (let k = 0; k < 6; k++) I.add('box', x + Math.cos(k) * s, y + 4 * s, z + Math.sin(k) * s, 2.2 * s, .12, .6 * s, '#5d9a4a', -k, 0, -.35);
    return;
  }
  const pal = kind === 'sakura' ? SAKURA : kind === 'autumn' ? ['#e8873a', '#d9653a', '#f2a541'] : GREEN;
  I.add('cyl', x, y + 1.1 * s, z, .35 * s, 2.2 * s, .35 * s, '#7a5238');
  I.add('sphere', x, y + 3 * s, z, 2.8 * s, 2.4 * s, 2.8 * s, I.pick(pal));
  I.add('sphere', x + .8 * s, y + 2.5 * s, z + .4 * s, 1.9 * s, 1.7 * s, 1.9 * s, I.pick(pal));
  I.add('sphere', x - .7 * s, y + 2.6 * s, z - .3 * s, 2 * s, 1.8 * s, 2 * s, I.pick(pal));
}

function lamp(I, x, z, c = '#ffd98a', h = 3.2) {
  I.add('cyl', x, h / 2, z, .14, h, .14, '#3d3a45');
  I.add('g:sphere', x, h + .15, z, .5, .5, .5, c);
}

function bench(I, x, z, ry) { const F = I.frame(x, z, ry); F.add('box', 0, .5, 0, 1.6, .12, .5, '#8a5a3a'); F.add('box', 0, .85, -.22, 1.6, .5, .08, '#8a5a3a'); F.add('box', -.6, .25, 0, .1, .5, .4, '#3d3a45'); F.add('box', .6, .25, 0, .1, .5, .4, '#3d3a45'); }

function vending(I, x, z, ry, c) { const F = I.frame(x, z, ry); F.add('box', 0, 1, 0, 1, 2, .8, c || I.pick(['#e8e8e8', '#c4563d', '#5e7ea0'])); F.add('g:box', 0, 1.2, .41, .8, 1.1, .04, I.pick(['#bfefff', '#ffe9b0', '#ffd0e0'])); }

function stall(I, x, z, ry, night) {
  const F = I.frame(x, z, ry);
  const c1 = I.pick(['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0', '#e86f4a', '#9c6ade']);
  F.add('box', 0, .5, 0, 2.4, 1, 1.3, '#8a5a3a');
  F.add('box', 0, 1.05, 0, 2.4, .1, 1.4, '#e9d8bd');
  for (const [sx, sz] of [[-1.1, -.6], [1.1, -.6], [-1.1, .6], [1.1, .6]]) F.add('cyl', sx, 1.3, sz, .08, 2.6, .08, '#5a4a40');
  for (let k = 0; k < 4; k++) F.add('box', -.9 + k * .6, 2.65, 0, .6, .12, 1.8, k % 2 ? c1 : '#fff4e0', 0, 0, 0);
  for (let k = 0; k < 3; k++) F.add('sphere', I.rand(-.8, .8), 1.25, I.rand(-.3, .3), .35, .3, .35, I.pick(['#f2a541', '#c4563d', '#7fbf5e', '#f6e4c6']));
  if (night) F.add('g:sphere', 0, 2.3, .8, .35, .35, .35, '#ffc46b');
}

function cable(I, a, b, sag, color = '#2b2320', t = .07, seg = 6) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
  }
  for (let i = 0; i < seg; i++) {
    const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2];
    const h = Math.hypot(dx, dz), len = Math.hypot(h, dy);
    I.add('box', (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, len + .02, t, t, color, Math.atan2(-dz, dx), 0, Math.atan2(dy, h));
  }
  return pts;
}

function lanterns(I, a, b, sag, n, pal = ['#ffc46b', '#ff7a5c', '#ffd98a']) {
  const pts = cable(I, a, b, sag, '#3a2a22', .05, 8);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), z = a[2] + (b[2] - a[2]) * u;
    I.add('g:sphere', x, y - .3, z, .38, .45, .38, I.pick(pal));
  }
  return pts;
}

function laundry(I, a, b) {
  cable(I, a, b, .4, '#e8e8e8', .04, 4);
  for (let i = 1; i < 5; i++) {
    const u = i / 5;
    I.add('box', a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - .4 * 4 * u * (1 - u) - .35, a[2] + (b[2] - a[2]) * u, .5, .6, .05, I.pick(['#ffffff', '#9fd3e6', '#f7c6d3', '#f5d38a', '#c4563d']), Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
  }
}

function cat(I, x, y, z, ry, c) {
  const F = I.frame(x, z, ry, y); c = c || I.pick(['#f2a541', '#2b2320', '#ffffff', '#9a8a7a', '#e8d4b0']);
  F.add('sphere', 0, .25, 0, .7, .42, .4, c); F.add('sphere', .38, .5, 0, .36, .34, .34, c);
  F.add('cone', .4, .72, .09, .1, .16, .1, c); F.add('cone', .4, .72, -.09, .1, .16, .1, c);
  F.add('box', -.45, .45, 0, .08, .5, .08, c, 0, 0, .5);
}


function rimRing(I, rr, n, o, avoid) {
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.283 + I.rand(-.03, .03), x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (avoid(x, z)) continue;
    const front = (x * (o.cx || 0) + z * (o.cz || 1)) / rr > .4;
    const b = bldg(I, x, z, o.w || 3.4, o.d || 3.6, front ? I.rand(2.6, 3.6) : I.rand(o.h0 || 3.5, o.h1 || 6), { ...o.style, ry: -a - Math.PI / 2 });
    if (o.after) o.after(b, x, z, a);
  }
}

/* ---------- moving things ---------- */
function person(I, colors = {}) {
  const body = I.dyn('cyl', colors.body || I.pick(CLOTHES));
  const head = I.dyn('sphere', I.pick(SKIN));
  const hair = I.dyn('sphere', colors.hair || I.pick(HAIR));
  const um = colors.umbrella ? I.dyn('cone', colors.umbrella) : null;
  const tall = I.rand(.9, 1.1) * 1.3, S = 1.3;
  return (x, y, z, bob, ry = 0) => {
    Dyn.set(body, x, y + .5 * tall + bob, z, .58 * S, 1 * tall, .5 * S, ry);
    Dyn.set(head, x, y + 1.25 * tall + bob, z, .5 * S, .5 * S, .5 * S);
    Dyn.set(hair, x, y + 1.42 * tall + bob, z, .52 * S, .3 * S, .52 * S);
    if (um) Dyn.set(um, x, y + 2.1 * S + bob, z, 1.7 * S, .55 * S, 1.7 * S);
  };
}

function pathWalkers(I, pts, n, o = {}) {
  const segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push([pts[i], pts[i + 1], L, l]); L += l; }
  if (L < 1) return;
  n = Math.max(1, Math.round(n * I.W.Q));
  for (let k = 0; k < n; k++) {
    const d0 = I.rand(0, L), sp = I.rand(.7, 1.4) * (o.speed || 1) * (I.chance(.5) ? 1 : -1), lat = I.rand(-(o.spread || 1), o.spread || 1), ph = I.rand(0, 6);
    const draw = o.kind === 'dog' ? dog(I) : person(I, { umbrella: o.umbrella && I.chance(.6) ? I.pick(['#ff5c8a', '#2ec4b6', '#ffd166', '#f6e4c6', '#5e7ea0']) : null });
    const yb = o.y || 0;
    I.agent((t) => {
      let d = ((d0 + sp * t) % L + L) % L;
      let s = segs[0];
      for (const g of segs) { if (d >= g[2] && d <= g[2] + g[3]) { s = g; break; } }
      const u = (d - s[2]) / (s[3] || 1), a = s[0], b = s[1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = s[3] || 1;
      const x = a[0] + dx * u - dz / l * lat, z = a[1] + dz * u + dx / l * lat;
      const heading = Math.atan2(-dz * Math.sign(sp), dx * Math.sign(sp));
      draw(I.cx + x, I.cy + yb, I.cz + z, Math.abs(Math.sin(t * 7 * Math.abs(sp) + ph)) * .1, heading);
    });
  }
}

function wanderers(I, rect, n, o = {}) {
  n = Math.max(1, Math.round(n * I.W.Q));
  for (let k = 0; k < n; k++) {
    const draw = o.kind === 'slime' ? slime(I) : o.kind === 'pigeon' ? pigeon(I) : person(I, { umbrella: o.umbrella && I.chance(.5) ? I.pick(['#ff5c8a', '#2ec4b6', '#ffd166', '#7cf0ff']) : null });
    const ok = o.ok || (() => true);
    const rp = () => { for (let i = 0; i < 20; i++) { const x = I.rand(rect[0], rect[2]), z = I.rand(rect[1], rect[3]); if (ok(x, z)) return [x, z]; } return [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2]; };
    let p = rp(), tg = rp(), wait = I.rand(0, 3), ph = I.rand(0, 6); const sp = I.rand(.6, 1.2) * (o.speed || 1);
    let walking = 0;
    I.agent((t, dt) => {
      const dx = tg[0] - p[0], dz = tg[1] - p[1], d = Math.hypot(dx, dz);
      if (wait > 0) { wait -= dt; walking = 0; }
      else if (d < .2) { tg = rp(); wait = I.rand(.5, 4); }
      else { const m = Math.min(d, sp * dt); p[0] += dx / d * m; p[1] += dz / d * m; walking = 1; }
      draw(I.cx + p[0], I.cy + (o.y || 0), I.cz + p[1], walking * Math.abs(Math.sin(t * 8 + ph)) * .1, Math.atan2(-dz, dx), t + ph, walking);
    });
  }
}

function dog(I) {
  const c = I.pick(['#c98d66', '#f6e4c6', '#2b2320', '#e8d4b0', '#8a5a3a']);
  const b = I.dyn('box', c), h = I.dyn('sphere', c), t = I.dyn('box', c);
  return (x, y, z, bob, ry) => {
    const c2 = Math.cos(ry), s2 = Math.sin(ry);
    Dyn.set(b, x, y + .45 + bob, z, .9, .38, .36, ry);
    Dyn.set(h, x + c2 * .55, y + .75 + bob, z - s2 * .55, .42, .4, .38, ry);
    Dyn.set(t, x - c2 * .5, y + .7 + bob, z + s2 * .5, .3, .07, .07, ry, 0, .8);
  };
}

function slime(I) {
  const s = I.dyn('sphere', I.pick(['#7cd5a0', '#7cc4f0', '#f0a0c8', '#f5d38a']));
  return (x, y, z, bob, ry, t) => { const q = Math.abs(Math.sin(t * 3)); Dyn.set(s, x, y + .35 + q * .8, z, 1 + (1 - q) * .3, .7 + q * .3, 1 + (1 - q) * .3); };
}

function pigeon(I) {
  const s = I.dyn('sphere', I.pick(['#9aa0a8', '#b8bcc2', '#7d8288', '#f0f0f0']));
  return (x, y, z, bob, ry, t, w) => { const peck = w ? 0 : Math.max(0, Math.sin(t * 6)) * .15; Dyn.set(s, x, y + .2 - peck, z, .45, .35, .32, ry, 0, peck * 2); };
}

function birds(I, n, rad, h, o = {}) {
  n = Math.max(1, Math.round(n * I.W.Q));
  for (let k = 0; k < n; k++) {
    const w = I.dyn('wing', o.color || I.pick(['#ffffff', '#f4efe4', '#3a3a3a']));
    const R0 = rad * I.rand(.7, 1.2), sp = I.rand(.15, .3) * (o.dir || 1), ph = I.rand(0, 6.28), hh = h + I.rand(-3, 3), s = I.rand(.6, 1) * (o.size || 1);
    I.agent((t) => {
      const a = ph + t * sp, x = Math.cos(a) * R0, z = Math.sin(a) * R0, dx = -Math.sin(a) * sp, dz = Math.cos(a) * sp;
      Dyn.set(w, I.cx + x, I.cy + hh + Math.sin(t + ph) * 1.5, I.cz + z, s, Math.sin(t * 9 + ph) * s * 1.2, s, Math.atan2(-dz, dx) + Math.PI / 2);
    });
  }
}

function fishPond(I, x, z, rad, n, colors, y = .1) {
  for (let k = 0; k < Math.max(1, Math.round(n * I.W.Q)); k++) {
    const f = I.dyn('sphere', I.pick(colors)), R0 = rad * I.rand(.3, .85), sp = I.rand(.3, .7) * (I.chance(.5) ? 1 : -1), ph = I.rand(0, 6.28);
    I.agent((t) => { const a = ph + t * sp; Dyn.set(f, I.cx + x + Math.cos(a) * R0, I.cy + y, I.cz + z + Math.sin(a) * R0, .9, .22, .35, Math.atan2(-Math.cos(a) * sp, -Math.sin(a) * sp)); });
  }
}

function smoke(I, x, y, z, n = 4, c = '#f4efe4', rise = 3) {
  for (let k = 0; k < Math.max(1, Math.round(n * I.W.Q)); k++) {
    const s = I.dyn('sphere', c), ph = k / n;
    I.agent((t) => { const u = ((t * .35 + ph) % 1); Dyn.set(s, I.cx + x + Math.sin(u * 6 + k) * .3, I.cy + y + u * rise, I.cz + z, .4 + u * 1.1, .4 + u * 1.1, .4 + u * 1.1); });
  }
}

function petals(I, cxl, czl, rad, n, colors = SAKURA) {
  for (let k = 0; k < Math.max(1, Math.round(n * I.W.Q)); k++) {
    const p = I.dyn('box', I.pick(colors)), x0 = I.rand(-rad, rad), z0 = I.rand(-rad, rad), ph = I.rand(0, 1), sp = I.rand(.08, .16);
    I.agent((t) => { const u = (t * sp + ph) % 1; Dyn.set(p, I.cx + cxl + x0 + Math.sin(t + k) * 1.5 + u * 3, I.cy + 6 - u * 6.2, I.cz + czl + z0 + Math.cos(t * .7 + k), .22, .04, .18, t * 2 + k, t * 3, k); });
  }
}

function spin(I, group, axis, speed) { I.agent((t) => { group.rotation[axis] = t * speed; }); }

/* ---------- packed city grid ---------- */
function packCity(I, o) {
  const { cell = 5, every = 3, rot = 0, margin = 2.5 } = o;
  const c = Math.cos(rot), s = Math.sin(rot);
  const T = (u, v) => [u * c + v * s, -u * s + v * c];
  const n = Math.ceil(I.r / cell) + 1, lines = [];
  const off = Math.floor(every / 2);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const si = ((i + off) % every + every) % every === 0, sj = ((j + off) % every + every) % every === 0;
    if (si || sj) continue;
    const [x, z] = T(i * cell, j * cell);
    if (!I.inside(x, z, margin + cell * .4)) continue;
    if (o.skip && o.skip(x, z)) continue;
    o.build(x, z, cell, rot, i, j);
  }
  for (let i = -n; i <= n; i++) {
    if (((i + off) % every + every) % every !== 0) continue;
    const u = i * cell, rr = I.r - margin;
    if (Math.abs(u) > rr - 3) continue;
    const half = Math.sqrt(rr * rr - u * u);
    for (const dir of [0, 1]) {
      const a = dir ? T(-half, u) : T(u, -half), b = dir ? T(half, u) : T(u, half);
      if (o.roadColor) road(I, a, b, o.roadW || 2.4, o.roadColor);
      lines.push([a, b]);
    }
  }
  return lines;
}

/* ---------- gondola between islands ---------- */
function gondola(W, A, B, color) {
  const I = W.isles[A.idx];
  const a = [A.cx + A.gx, A.cy + 9, A.cz + A.gz], b = [B.cx + B.gx2, B.cy + 9, B.cz + B.gz2];
  for (const [p, isl] of [[a, A], [b, B]]) {
    W.kit.add('box', p[0], p[1] - 4.5, p[2], .8, 9, .8, '#6b5a6e');
    W.kit.add('box', p[0], p[1] + .3, p[2], 2.6, .6, 1, '#4a3b45');
  }
  const sag = 7;
  const P = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
  const pts = []; for (let i = 0; i <= 14; i++) pts.push(P(i / 14));
  for (let i = 0; i < 14; i++) {
    const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], h = Math.hypot(dx, dz);
    W.kit.add('box', (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.hypot(h, dy) + .05, .09, .09, '#3a2a22', Math.atan2(-dz, dx), 0, Math.atan2(dy, h));
  }
  const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  for (let k = 0; k < 2; k++) {
    const cab = W.dyn.alloc('box', k ? color : '#f6e4c6'), roof = W.dyn.alloc('box', '#c4563d'), win = W.dyn.alloc('g:box', '#ffe9b0'), arm = W.dyn.alloc('box', '#3a2a22');
    const ph = k * Math.PI;
    W.agents.push({
      isle: A.idx, near: B.idx, f: (t) => {
        const u = .5 + .5 * Math.sin(t * .06 + ph), p = P(.04 + u * .92);
        Dyn.set(arm, p[0], p[1] - .7, p[2], .1, 1.4, .1);
        Dyn.set(cab, p[0], p[1] - 2.2, p[2], 2.2, 1.8, 1.6, yaw);
        Dyn.set(win, p[0], p[1] - 2, p[2], 2.25, .6, 1.3, yaw);
        Dyn.set(roof, p[0], p[1] - 1.2, p[2], 2.5, .25, 1.9, yaw);
      },
    });
  }
}

/* =================== ISLANDS =================== */

/* 0. Departure platform: sky station, gondola, cafes, creek, trees */
function isleStation(W, I) {
  base(I, { ground: '#93c56e', ground2: '#a3d17a', dirt: '#b98a5e', rock: '#9c7462', rock2: '#8a6a5a', lobes: 5 });
  const streamPts = [[-6, -24], [-4, -14], [-8, -6], [-5, 2], [-9, 10], [-6, 24]];
  river(I, streamPts, 2.4, '#5fb7d4', '#c9b9a0');
  I.fall(Math.atan2(24, -6), 2.6, '#7fd0ea'); I.fall(Math.atan2(-24, -6), 2.4, '#7fd0ea');
  for (const z of [-11, 6]) { const F = I.frame(-5.6, z, 0); F.add('box', 0, .5, 0, 4.2, .25, 2.4, '#b06a4a'); F.add('box', 0, .8, 1.1, 4.2, .5, .15, '#8a4a3a'); F.add('box', 0, .8, -1.1, 4.2, .5, .15, '#8a4a3a'); }
  // station hall
  const S = I.frame(6, -2, -.2);
  S.add('box', 0, 2.4, 0, 16, 4.8, 9, '#f6e4c6');
  S.add('cyl', 0, 5.4, 0, 3.4, 16.6, 9.6, '#4f6b8a', 0, 0, Math.PI / 2);
  S.add('box', 0, 4.8, 0, 16.8, .3, 9.8, '#3d5a80');
  for (let k = -3; k <= 3; k++) S.add('g:box', k * 2.1, 2.8, 4.53, 1.4, 1.8, .06, '#ffe9b0');
  for (let k = -3; k <= 3; k++) S.add('box', k * 2.1, 2.8, -4.53, 1.4, 1.8, .06, '#7fa8c4');
  S.add('box', 0, 1.3, 4.6, 2.6, 2.6, .1, '#5a3e33');
  S.add('box', 0, 6.4, 3.2, 2.6, 2.6, .5, '#fbf6ec'); S.add('cyl', 0, 6.4, 3.5, 2.1, .1, 2.1, '#2b2320', 0, Math.PI / 2);
  S.add('box', 0, 6.7, 3.55, .1, .9, .08, '#fbf6ec'); S.add('box', .25, 6.4, 3.55, .6, .1, .08, '#fbf6ec');
  const [sx, sz] = S.pt(0, 4.8);
  I.sign('DEPARTURES', sx, 4.25, sz + .2, -.2, { w: 6, h: 1, bg: '#fff4e0', fg: '#2b2320', glow: false });
  // platforms + tracks to gondola pylon
  S.add('box', 0, .25, 8, 20, .5, 3.4, '#d9c7aa');
  for (let k = -4; k <= 4; k++) { bench(I, ...S.pt(k * 2.2, 8.5), -.2); }
  for (let k = -2; k <= 2; k++) { const [x, z] = S.pt(k * 4.6, 6.6); lamp(I, x, z, '#ffd98a', 3.6); }
  // packed town: rim of shophouses plus inner blocks
  const avoid = (x, z) => nearPath(streamPts, x, z, 3.6) || (Math.abs(x - 6) < 11.5 && Math.abs(z + 2) < 8) || Math.hypot(x + 14, z - 1) < 3.5 || (Math.abs(x - 7) < 10 && Math.abs(z - 12) < 3.4);
  rimRing(I, I.r - 3, 30, { cx: .43, cz: .9, w: 3.6, d: 3.8, h0: 4.5, h1: 8, style: { pal: WALL_PASTEL, roof: 'gable', rh: 1.8, shop: true, balcony: true, chimney: true },
    after: (b, x, z) => { if (I.q(.25)) cat(I, x, b.H + .9, z, I.rand(0, 6)); if (I.q(.3)) laundry(I, [I.cx + x - 1.4, I.cy + 3.6, I.cz + z], [I.cx + x * .8 - 1.4, I.cy + 3.6, I.cz + z * .8]); } }, avoid);
  packCity(I, {
    cell: 4.2, every: 3, rot: -.2, margin: 7.5, roadColor: '#d9c7aa',
    skip: (x, z) => avoid(x, z) || Math.hypot(x - 8, z - 10) < 7,
    build: (x, z, cell, rot) => { bldg(I, x, z, cell - 1, cell - 1, I.rand(3.5, 6.5), { ry: rot, pal: WALL_PASTEL, roof: I.pick(['gable', 'hip', 'flat']), shop: true, balcony: true, chimney: true }); },
  }).forEach(([a, b]) => pathWalkers(I, [a, b, a], 4, { spread: .8 }));
  { const p = []; for (let k = 0; k <= 30; k++) { const a = k / 30 * 6.283; p.push([Math.cos(a) * (I.r - 6.3), Math.sin(a) * (I.r - 6.3)]); } pathWalkers(I, p, 20, { spread: 1 }); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; const x = Math.cos(a) * (I.r - 6.3), z = Math.sin(a) * (I.r - 6.3); if (!avoid(x, z)) lamp(I, x, z); }
  // plaza details
  for (let k = 0; k < 10; k++) { const a = k * .628, x = 8 + Math.cos(a) * 8, z = 10 + Math.sin(a) * 4; if (I.inside(x, z, 3) && !nearPath(streamPts, x, z, 3)) tree(I, x, z, I.rand(.8, 1.1), I.chance(.3) ? 'sakura' : 'round'); }
  for (const l of I.lobes) { tree(I, l.x, l.z, 1.1, 'round', l.y); tree(I, l.x + 2, l.z - 1.5, .8, 'pine', l.y); }
  for (let k = 0; k < 5; k++) vending(I, -1 + k * 1.1, -9.5, 0);
  for (let k = 0; k < 6; k++) { const x = I.rand(-14, 16), z = I.rand(-16, 16); if (I.inside(x, z, 3) && !nearPath(streamPts, x, z, 2.5)) { const F = I.frame(x, z, I.rand(0, 6)); F.add('cyl', 0, .5, 0, 1.4, 1, 1.4, '#c9a58a'); F.add('sphere', 0, 1.2, 0, 1.4, .9, 1.4, I.pick(['#f3a0b8', '#f2a541', '#c4563d', '#9c6ade'])); } }
  // gondola departure tower
  I.add('box', -14, 4, 1, 3, 8, 3, '#8a7a8c'); I.add('pyr', -14, 9, 1, 4, 2, 4, '#c4563d');
  // people
  pathWalkers(I, [[-2, 7], [14, 3], [16, -8], [0, -12], [-2, 7]], 22, { spread: 1.5 });
  pathWalkers(I, [[-12, -14], [-12, 14]], 8, { spread: .8 });
  wanderers(I, [-2, 6, 16, 12], 18);
  wanderers(I, [-3, -14, 4, -8], 10, { kind: 'pigeon', speed: .6 });
  pathWalkers(I, [[2, 14], [12, 12], [2, 14]], 3, { kind: 'dog' });
  cat(I, 15, 7.4, 10, 1); cat(I, -16, .1, 0, 2);
  birds(I, 12, 26, 14);
}

/* 1. Training dojo: About. Dojo, torii, koi pond, sakura, mountain path, alleys */
function isleDojo(W, I) {
  base(I, { ground: '#8fbf62', ground2: '#9ccb6c', dirt: '#a8805a', rock: '#8c7262', lobes: 5 });
  // hill with climbing path and flag
  I.add('cone', 12, 4, -12, 16, 8, 14, '#7fae55'); I.add('cone', 12, 7.5, -12, 7, 4, 6, '#a3b5a0'); I.add('cone', 12, 9.8, -12, 3.2, 1.6, 2.8, '#ffffff');
  I.add('cyl', 12, 12, -12, .12, 3, .12, '#3d3a45'); I.add('box', 12.7, 13, -12, 1.4, .8, .05, '#c4563d');
  for (let k = 0; k < 10; k++) { const a = k * .6, rr = 7 - k * .55; I.add('box', 12 + Math.cos(a) * rr, .3 + k * .85, -12 + Math.sin(a) * rr * .85, 1.4, .25, .8, '#c9b9a0', -a); }
  // dojo
  const D = I.frame(-3, -5, .15);
  D.add('box', 0, .4, 0, 14, .8, 10, '#c9b9a0');
  D.add('box', 0, 3, 0, 12, 4.4, 8, '#f4ead8');
  for (let k = -5; k <= 5; k += 2) { D.add('box', k, 3, 4.05, .3, 4.4, .1, '#5a3e33'); D.add('box', k, 3, -4.05, .3, 4.4, .1, '#5a3e33'); }
  D.add('box', 0, 2.6, 4.06, 3, 3, .05, '#6b4a3e');
  D.add('box', 0, 5.4, 0, 15, .35, 11, '#3d4a5c');
  D.add('prism', 0, 7, 0, 9, 3.2, 13, '#3d4a5c', Math.PI / 2);
  D.add('box', 0, 8.65, 0, 9.4, .4, .5, '#2b2320');
  const [dx, dz] = D.pt(0, 4.6); I.sign('DOJO', dx, 4.9, dz, .15, { w: 3, h: 1.1, bg: '#fff4e0', fg: '#c4563d', glow: false, vertical: false });
  // torii and stone path
  const T = I.frame(-1.5, 9, .15);
  T.add('cyl', -2.2, 2.6, 0, .45, 5.2, .45, '#d8483a'); T.add('cyl', 2.2, 2.6, 0, .45, 5.2, .45, '#d8483a');
  T.add('box', 0, 5.3, 0, 6.6, .45, .6, '#2b2320'); T.add('box', 0, 4.4, 0, 5.4, .35, .4, '#d8483a');
  for (let k = 0; k < 8; k++) { const [x, z] = D.pt(I.rand(-.3, .3), 5.5 + k * 1.6); I.add('cyl', x, .06, z, 1.3, .12, 1.1, '#c9c2b4'); }
  // training yard: dummies, sandbags, ring
  for (let k = 0; k < 4; k++) { const x = -15 + k * 2.4, z = 2; I.add('cyl', x, 1.2, z, .5, 2.4, .5, '#a0764e'); I.add('box', x, 1.7, z, 1.6, .2, .2, '#a0764e'); I.add('sphere', x, 2.6, z, .7, .7, .7, '#a0764e'); }
  I.add('box', -12, 3.4, -4, 6, .3, .3, '#6b4a35'); I.add('cyl', -15, 1.7, -4, .3, 3.4, .3, '#6b4a35'); I.add('cyl', -9, 1.7, -4, .3, 3.4, .3, '#6b4a35');
  for (const x of [-13.5, -10.5]) { I.add('cyl', x, 2.6, -4, .04, 1.4, .04, '#2b2320'); I.add('cyl', x, 1.6, -4, .8, 1.6, .8, '#c4563d'); }
  const RG = I.frame(-11, 9, 0);
  RG.add('box', 0, .6, 0, 6, 1.2, 6, '#e8e2d4'); RG.add('box', 0, 1.25, 0, 5.6, .1, 5.6, '#5e7ea0');
  for (const [px, pz] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]]) RG.add('cyl', px, 2, pz, .2, 2, .2, '#c4563d');
  for (const y of [1.7, 2.2, 2.7]) { RG.add('box', 0, y, 2.8, 5.6, .06, .06, '#f6e4c6'); RG.add('box', 0, y, -2.8, 5.6, .06, .06, '#f6e4c6'); RG.add('box', 2.8, y, 0, .06, .06, 5.6, '#f6e4c6'); RG.add('box', -2.8, y, 0, .06, .06, 5.6, '#f6e4c6'); }
  // two sparring people in the ring
  for (const s of [-1, 1]) { const p = person(I, { body: s > 0 ? '#c4563d' : '#2e8c86' }); I.agent((t) => p(I.cx - 11 + s * (1 + Math.sin(t * 2) * .4), I.cy + 1.3, I.cz + 9 + Math.cos(t * 1.3) * .5, Math.abs(Math.sin(t * 6 + s)) * .15)); }
  // koi pond + bridge
  I.water(7, 7, 9, 6, .3, '#4fa8c4'); I.water(9, 4, 5, 4, -.2, '#4fa8c4');
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.28; I.add('sphere', 7.5 + Math.cos(a) * 5, .2, 6 + Math.sin(a) * 3.6, 1, .5, .9, '#b8b0a2'); }
  fishPond(I, 7.5, 6.5, 3.2, 9, ['#f2a541', '#ffffff', '#e86f4a', '#f6e4c6']);
  { const B = I.frame(7.5, 6.5, .3); B.add('box', 0, .9, 0, 1.6, .2, 7, '#d8483a', 0, 0, 0); B.add('box', .75, 1.4, 0, .1, .8, 7, '#d8483a'); B.add('box', -.75, 1.4, 0, .1, .8, 7, '#d8483a'); }
  for (let k = 0; k < 4; k++) { const a = k * 1.6; const x = 7.5 + Math.cos(a) * 6.6, z = 6.5 + Math.sin(a) * 4.6; I.add('box', x, .5, z, .8, 1, .8, '#a8a29a'); I.add('g:box', x, 1.25, z, .6, .5, .6, '#ffd98a'); I.add('pyr', x, 1.8, z, 1.2, .6, 1.2, '#8a8a8a'); }
  // sakura
  const sak = [[2, 14], [12, 2], [-6, 14], [15, 9], [-17, -9], [4, -15], [-9, -15]];
  for (const [x, z] of sak) if (I.inside(x, z, 2)) tree(I, x, z, I.rand(1, 1.3), 'sakura');
  for (const [x, z] of sak.slice(0, 4)) petals(I, x, z, 3, 10);
  // packed old neighbourhood behind the dojo
  packCity(I, {
    cell: 4.2, every: 3, rot: .15, margin: 2.5, roadColor: '#cbbca3',
    skip: (x, z) => (x > 3 && z < -2) || (x > -9 && x < 6 && z > -12 && z < 15) || (x < -6 && z > -7 && z < 14) || (x > 2 && z > 0 && z < 12),
    build: (x, z, cell, rot) => {
      const h = I.rand(3, 6.5);
      const b = bldg(I, x + I.rand(-.3, .3), z + I.rand(-.3, .3), cell - I.rand(.6, 1.2), cell - I.rand(.6, 1.2), h, { ry: rot, pal: ['#f4ead8', '#e9dcc2', '#d9c7aa', '#c9b49a'], roof: 'gable', roofPal: ['#3d4a5c', '#4f5d6e', '#8a4a3a', '#6b4a3e'], rh: 1.8, door: '#5a3e33', glass: '#6f8299' });
      if (I.q(.25)) cat(I, x, b.H + .9, z, I.rand(0, 6));
      if (I.q(.3)) laundry(I, [I.cx + x - 1.5, I.cy + h - .6, I.cz + z + 2.3], [I.cx + x + 1.5, I.cy + h - .6, I.cz + z + 2.3]);
    },
  }).forEach(([a, b]) => pathWalkers(I, [a, b, a], 3, { spread: .8 }));
  for (const l of I.lobes) { tree(I, l.x, l.z, 1, I.chance(.5) ? 'pine' : 'sakura', l.y); }
  // ring of townhouses along the rim
  rimRing(I, I.r - 3, 34, { cx: -.25, cz: .97, style: { pal: ['#f4ead8', '#e9dcc2', '#d9c7aa', '#c9b49a', '#f2d3b3'], roof: 'gable', roofPal: ['#3d4a5c', '#4f5d6e', '#8a4a3a', '#6b4a3e'], rh: 1.6, glass: '#6f8299', shop: true, awning: '#3d4a5c' },
    after: (b, x, z) => { if (I.q(.3)) cat(I, x, b.H + .7, z, I.rand(0, 6)); if (I.q(.35)) I.add('g:sphere', x * .86, 2.3, z * .86, .4, .5, .4, '#ffc46b'); } },
    (x, z) => Math.hypot(x - 12, z + 12) < 9 || Math.hypot(x - 7.5, z - 6.5) < 6.5 || (Math.abs(x + 1.5) < 4 && z > 6) || Math.hypot(x - 15, z - 6) < 3);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + .3; lanterns(I, [I.cx + Math.cos(a) * 18, I.cy + 4.2, I.cz + Math.sin(a) * 18], [I.cx + Math.cos(a + .9) * 18, I.cy + 4.2, I.cz + Math.sin(a + .9) * 18], 1, 7, ['#ffc46b', '#ff7a5c', '#ffffff']); }
  pathWalkers(I, (() => { const p = []; for (let k = 0; k <= 30; k++) { const a = k / 30 * 6.283; p.push([Math.cos(a) * (I.r - 6.5), Math.sin(a) * (I.r - 6.5)]); } return p; })(), 22, { spread: 1 });
  wanderers(I, [-4, 6, 1, 20], 10);
  // joggers around the dojo
  pathWalkers(I, [[-10, -12], [5, -12], [6, 4], [-10, 4], [-10, -12]], 10, { speed: 2.2 });
  wanderers(I, [-6, 4, 4, 14], 8);
  wanderers(I, [-14, -2, -6, 6], 3, { kind: 'pigeon' });
  // ducks
  for (let k = 0; k < 4; k++) { const d = I.dyn('sphere', '#ffffff'), hd = I.dyn('sphere', '#3f7d5a'), ph = k * 1.5; I.agent((t) => { const a = ph + t * .25, x = 7.5 + Math.cos(a) * 2.2, z = 6.5 + Math.sin(a) * 1.4; Dyn.set(d, I.cx + x, I.cy + .25, I.cz + z, .6, .4, .45); Dyn.set(hd, I.cx + x + Math.cos(a + 1.6) * .3, I.cy + .55, I.cz + z + Math.sin(a + 1.6) * .3, .3, .3, .3); }); }
  I.fall(.4, 2.2, '#7fd0ea');
  river(I, [[11, 6], [18, 8], [I.r * Math.cos(.4) - .5, I.r * Math.sin(.4)]], 1.8, '#4fa8c4');
  birds(I, 10, 28, 16);
}

/* 2. Pasar malam: Snapsi. Night market, photo booth, ferris wheel, canal, shophouses */
function isleMarket(W, I) {
  base(I, { ground: '#d9c7aa', ground2: '#9ccb6c', dirt: '#b98a5e', rock: '#9c7462', lobes: 5 });
  I.add('cyl', 0, .02, 0, 2 * I.r - 2, .04, 2 * I.r - 2, '#cdb89a');
  // canal through the island
  const canal = [[-I.r, -4], [-12, -3], [-2, -6], [8, -3], [18, -5], [I.r, -6]];
  river(I, canal, 3.6, '#3f8fb0', '#b8a88f');
  I.fall(Math.PI + .14, 3.4, '#7fd0ea'); I.fall(-.2, 3.4, '#7fd0ea');
  for (const x of [-7, 5]) { const F = I.frame(x, -4.6, 0); F.add('box', 0, .6, 0, 2.4, .3, 5, '#c4563d'); F.add('box', 1.1, 1.1, 0, .1, .6, 5, '#8a3a2a'); F.add('box', -1.1, 1.1, 0, .1, .6, 5, '#8a3a2a'); }
  // lantern boats
  for (let k = 0; k < 4; k++) {
    const b = I.dyn('box', '#8a5a3a'), l = I.dyn('g:sphere', '#ffc46b'), p = person(I), ph = k * 7;
    I.agent((t) => {
      const L = 2 * I.r, u = ((t * .8 + ph * 3) % L) - I.r; let z = -4;
      for (let i = 0; i < canal.length - 1; i++) if (u >= canal[i][0] && u <= canal[i + 1][0]) { const f = (u - canal[i][0]) / (canal[i + 1][0] - canal[i][0]); z = canal[i][1] + (canal[i + 1][1] - canal[i][1]) * f; }
      const bob = Math.sin(t * 2 + k) * .06;
      Dyn.set(b, I.cx + u, I.cy + .25 + bob, I.cz + z, 3, .4, 1.2); Dyn.set(l, I.cx + u + 1.1, I.cy + 1.2 + bob, I.cz + z, .4, .5, .4); p(I.cx + u - .4, I.cy + .4, I.cz + z, bob);
    });
  }
  // Snapsi photo booth kiosk (hero object)
  const K = I.frame(2, 6, 0);
  K.add('box', 0, .15, 0, 7, .3, 5.5, '#e9d8bd');
  K.add('box', 0, 2, 0, 4, 3.8, 3, '#fff4e0'); K.add('box', 0, 4.1, 0, 4.6, .4, 3.6, '#2e8c86');
  K.add('g:box', -.6, 2.4, 1.53, 1.6, 2.2, .05, '#bfefff'); K.add('box', -.6, 2.4, 1.56, 1.2, 1.7, .04, '#2b2320');
  K.add('g:box', -.6, 2.4, 1.6, 1.0, 1.5, .03, '#ffd0e0');
  K.add('box', 1.2, 1.2, 1.7, 1, .9, .7, '#f6e4c6'); K.add('box', 1.2, 1.7, 1.7, .8, .1, .5, '#2b2320');
  K.add('box', 1.2, 1.9, 2.1, .5, .9, .02, '#ffffff', 0, -.3);
  K.add('box', 2.6, 1, 1.2, .7, 2, .6, '#3d4a5c'); K.add('g:box', 2.6, 1.6, 1.52, .5, .5, .02, '#7cf0ff');
  const [kx, kz] = K.pt(0, 1.85); I.sign('SNAPSI', kx, 4.95, kz, 0, { w: 4.6, h: 1.3, bg: '#1c2140', fg: '#ffd166' });
  const strip = I.dyn('box', '#ffffff');
  I.agent((t) => { const u = (t * .25) % 1; const [x, z] = K.pt(1.2, 2.05 + u * .5); Dyn.set(strip, I.cx + x, I.cy + 1.95 - u * .2, I.cz + z, .4, .03, .2 + u * .6); });
  // queue of guests
  for (let k = 0; k < 5; k++) { const p = person(I), ph = k; I.agent((t) => { const [x, z] = K.pt(-.6 + Math.sin(t * .3 + ph) * .1, 3 + k * 1.1); p(I.cx + x, I.cy, I.cz + z, Math.abs(Math.sin(t * 2 + ph)) * .04); }); }
  // ferris wheel
  const FW = I.group(-14, 0, 9);
  I.add('box', -14 - 2, 5.5, 9, .4, 11, .4, '#5a4a60', 0, 0, .25); I.add('box', -14 + 2, 5.5, 9, .4, 11, .4, '#5a4a60', 0, 0, -.25);
  I.add('box', -14, .3, 9, 7, .6, 3, '#8a7a8c');
  const wheel = new THREE.Group(); wheel.position.y = 10.5; FW.add(wheel);
  const ring = I.mesh('ring', '#f6e4c6'); ring.scale.set(16.5, 16.5, 16.5); wheel.add(ring);
  const ring2 = I.mesh('ring', '#ff5c8a', true); ring2.scale.set(12, 12, 12); wheel.add(ring2);
  const ring3 = I.mesh('ring', '#ffd166', true); ring3.scale.set(16, 16, 16); ring3.position.z = .6; wheel.add(ring3);
  for (let k = 0; k < 12; k++) { const sp = I.mesh('box', '#f6e4c6'); sp.scale.set(.15, 8, .15); sp.rotation.z = k * Math.PI / 12; wheel.add(sp); }
  spin(I, wheel, 'z', .15);
  for (let k = 0; k < 12; k++) {
    const cab = I.dyn('box', I.pick(['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0', '#ff7d9c', '#9c6ade'])), lit = I.dyn('g:box', '#ffe9b0');
    I.agent((t) => { const a = t * .15 + k / 12 * 6.283; const x = I.cx - 14 + Math.cos(a + Math.PI / 2) * 8, y = I.cy + 10.5 + Math.sin(a + Math.PI / 2) * 8 - 1; Dyn.set(cab, x, y, I.cz + 9, 1.3, 1.2, 1.3); Dyn.set(lit, x, y + .1, I.cz + 9, 1.35, .4, 1.1); });
  }
  // market stall rows with lantern strings
  const rows = [[-20, 2, 14, 0], [-20, 15, 20, 0], [10, 10, 22, 0], [-6, -14, 22, 0], [-2, -20, 20, 0]];
  for (const [x0, z0, len] of rows) {
    for (let k = 0; k * 3 < len; k++) { const x = x0 + k * 3, z = z0; if (I.inside(x, z, 3) && !nearPath(canal, x, z, 3.5)) { stall(I, x, z, 0, true); if (I.q(.35)) smoke(I, x, 2.8, z, 3); } }
    lanterns(I, [I.cx + x0, I.cy + 3.6, I.cz + z0 + 2], [I.cx + x0 + len, I.cy + 3.6, I.cz + z0 + 2], .8, Math.round(len / 1.2));
  }
  // shophouses ring (five-foot way arcades)
  for (let k = 0; k < 28; k++) {
    const a = k / 28 * 6.283, rr = I.r - 4.2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (nearPath(canal, x, z, 4)) continue;
    if (Math.hypot(x + 14, z - 9) < 7) continue;
    const ry = -a - Math.PI / 2;
    const front = (x * .3 + z * .95) / rr > .35;
    const b = bldg(I, x, z, 4.4, 4.2, front ? I.rand(3.6, 5) : I.rand(6, 10), { ry, pal: WALL_SHOP, roof: I.chance(.5) ? 'flat' : 'hip', roofPal: ['#c4563d', '#d07a3a', '#b84a3a'], shop: true, night: true, ac: true, balcony: true });
    for (let c = -1; c <= 1; c += 2) b.F.add('cyl', c * 1.9, 1.3, 2.6, .25, 2.6, .25, '#fff4e0');
    b.F.add('box', 0, 2.65, 2.4, 4.4, .25, 1.6, '#e9d8bd');
    if (I.q(.45)) b.F.add('g:box', 1.6, 4.4, 2.3, .25, 2.4, .9, I.pick(NEON));
  }
  const txt = ['SATE', 'TEH TARIK', 'KOPI', 'NASI LEMAK', 'ROTI', 'CENDOL'];
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + .3, rr = I.r - 1.6; I.sign(txt[k], Math.cos(a) * rr, 6.5 + (k % 2), Math.sin(a) * rr, -a + Math.PI / 2, { w: 3.6, h: 1, bg: '#2a2448', fg: I.pick(NEON) }); }
  I.sign('PASAR MALAM', 0, 7.5, -12, 0, { w: 8, h: 1.6, bg: '#c4563d', fg: '#fff4e0', glow: true });
  I.add('box', -4.2, 3.7, -12, .3, 7.4, .3, '#3a2a22'); I.add('box', 4.2, 3.7, -12, .3, 7.4, .3, '#3a2a22');
  // food court: tables with umbrellas, extra stalls, string lights over the plaza
  for (let k = 0; k < 16; k++) {
    const x = I.rand(-12, 14), z = I.rand(-1, 13);
    if (Math.hypot(x - 2, z - 6) < 5 || Math.hypot(x + 14, z - 9) < 6 || nearPath(canal, x, z, 3)) continue;
    I.add('cyl', x, .5, z, 1.4, .1, 1.4, '#f6e4c6'); I.add('cyl', x, .25, z, .15, .5, .15, '#5a4a40');
    I.add('cyl', x, 1.4, z, .08, 2, .08, '#5a4a40'); I.add('cone', x, 2.5, z, 2.6, .7, 2.6, I.pick(['#c4563d', '#2e8c86', '#f2a541', '#ff7d9c']));
    for (const a of [0, 2.1, 4.2]) I.add('cyl', x + Math.cos(a) * 1.1, .25, z + Math.sin(a) * 1.1, .5, .5, .5, '#8a5a3a');
  }
  for (const [x, z] of [[-9, 7], [-4, 11], [9, 3], [12, 8], [-2, -9], [10, -9], [-13, -9]]) if (!nearPath(canal, x, z, 3)) { stall(I, x, z, I.rand(0, 3), true); if (I.q(.5)) smoke(I, x, 2.8, z, 3); }
  for (let k = 0; k < 4; k++) { const a = k / 4 * 6.28, b = a + 2.2; lanterns(I, [I.cx + Math.cos(a) * 20, I.cy + 7, I.cz + Math.sin(a) * 20], [I.cx + Math.cos(b) * 20, I.cy + 7, I.cz + Math.sin(b) * 20], 2.5, 16); }
  // crowds
  for (const [x0, z0, len] of rows) { pathWalkers(I, [[x0, z0 + 2.6], [x0 + len, z0 + 2.6], [x0, z0 + 2.6]], Math.round(len / 2.2), { spread: 1 }); }
  wanderers(I, [-10, 0, 16, 14], 26, { ok: (x, z) => Math.hypot(x - 2, z - 6) > 4 });
  wanderers(I, [-18, -18, 18, -9], 18, { ok: (x, z) => !nearPath(canal, x, z, 3) });
  pathWalkers(I, [[-16, 18], [16, 18], [-16, 18]], 2, { kind: 'dog' });
  cat(I, 8, .1, -9, 1, '#f2a541'); cat(I, -3, .1, 14, 3, '#2b2320');
  wanderers(I, [-4, -12, 6, -8], 5, { kind: 'pigeon' });
  birds(I, 8, 30, 20);
}

/* 3. Neon district: AI. Dense towers, server tower with GPUs, hover cars, rain, puddles */
function isleNeon(W, I) {
  base(I, { ground: '#5a6582', ground2: '#6b7a5e', dirt: '#6f6a7a', rock: '#7a6a7a', rock2: '#6b5a6e', lobes: 6, vine: '#3f5a6e' });
  I.add('cyl', 0, .02, 0, 2 * I.r - 1.5, .04, 2 * I.r - 1.5, '#3d4660');
  // underside pipes and vents (cyberpunk underbelly)
  for (let k = 0; k < 14; k++) { const a = I.rand(0, 6.28), d = I.rand(5, I.r - 3); I.add('cyl', Math.cos(a) * d, -6 - I.rand(0, 6), Math.sin(a) * d, .7, I.rand(4, 12), .7, '#8a8aa0'); if (I.chance(.5)) I.add('g:sphere', Math.cos(a) * d, -12 - I.rand(0, 3), Math.sin(a) * d, .8, .8, .8, I.pick(NEON)); }
  // server tower with two GPUs
  const C = I.frame(0, 0, .3);
  C.add('box', 0, .4, 0, 11, .8, 11, '#2f3b52');
  C.add('box', 0, 11, 0, 7, 21, 7, '#46597a');
  C.add('box', 0, 22.5, 0, 5, 2.5, 5, '#5e7ea0');
  for (let f = 0; f < 10; f++) for (const s of [1, -1]) { C.add('g:box', 0, 2 + f * 2, s * 3.53, 5.6, .25, .06, f % 3 ? '#2ec4b6' : '#7cf0ff'); C.add('g:box', s * 3.53, 2 + f * 2, 0, .06, .25, 5.6, f % 2 ? '#2ec4b6' : '#b388ff'); }
  C.add('cyl', 0, 27, 0, .2, 6, .2, '#8a8aa0'); C.add('g:sphere', 0, 30.2, 0, .7, .7, .7, '#ff5c8a');
  const [gx, gz] = C.pt(0, 3.8);
  for (const [i, oy] of [[0, 15], [1, 9]]) {
    const card = I.frame(gx, gz, .3); card.add('box', 0, oy, .35, 6.4, 2.6, .7, '#2b2f3a'); card.add('g:box', 0, oy - 1.25, .72, 6, .12, .05, '#ff5c8a');
    for (const fx of [-1.6, 1.6]) {
      const [fx2, fz2] = card.pt(fx, .75); const fan = I.group(fx2, oy, fz2); fan.rotation.y = .3;
      const hub = I.mesh('cyl', '#5e6678'); hub.scale.set(.6, .3, .6); hub.rotation.x = Math.PI / 2; fan.add(hub);
      const blades = new THREE.Group(); fan.add(blades);
      for (let b = 0; b < 7; b++) { const bl = I.mesh('box', '#9aa6b2'); bl.scale.set(.25, 1, .05); bl.position.y = .55; const pv = new THREE.Group(); pv.rotation.z = b / 7 * 6.283; pv.add(bl); blades.add(pv); }
      const rim = I.mesh('ring', '#7cf0ff', true); rim.scale.set(2.3, 2.3, 2.3); fan.add(rim);
      spin(I, blades, 'z', 6 + i);
    }
  }
  I.sign('LOCAL AI', ...C.pt(0, 3.6).flatMap((v, i) => i === 0 ? [v, 20] : [v]), .3, { w: 5.2, h: 1.4, bg: '#1c2140', fg: '#2ec4b6' });
  const [sx, sz] = C.pt(3.62, 0); I.sign('OLLAMA', sx, 12, sz, .3 + Math.PI / 2, { w: 1.4, h: 6, bg: '#1c2140', fg: '#ff5c8a', vertical: true });
  const [s2x, s2z] = C.pt(-3.62, 0); I.sign('16K', s2x, 12, s2z, .3 - Math.PI / 2, { w: 1.4, h: 3.6, bg: '#1c2140', fg: '#ffd166', vertical: true });
  // hologram rings above the plaza
  const holo = I.group(0, 33, 0);
  for (let k = 0; k < 3; k++) { const h = I.mesh('ring', I.pick(['#7cf0ff', '#b388ff', '#2ec4b6']), true); h.scale.set(8 - k * 2, 8 - k * 2, 8 - k * 2); h.rotation.x = k * .7; holo.add(h); }
  I.agent((t) => { holo.rotation.y = t * .4; holo.rotation.z = Math.sin(t * .3) * .3; });
  // dense towers
  const vtxt = ['RAMEN', 'GPU', 'NEMO', 'KAFE', 'BYTE', 'NODE', 'DATA', 'CHAT', 'BOT', 'VRAM'];
  let sgn = 0;
  packCity(I, {
    cell: 4.6, every: 3, rot: .3, margin: 2.2, roadColor: '#2f3850', roadW: 2.6,
    skip: (x, z) => { if (Math.hypot(x, z) < 8.5) return true; const dx = -.34, dz = .94, along = x * dx + z * dz, side = Math.abs(x * dz - z * dx); return along > 0 && side < 5.2; },
    build: (x, z, cell, rot) => {
      const d = Math.hypot(x, z), hmax = 34 - d * .7;
      const h = I.rand(Math.max(5, hmax * .35), Math.max(7, hmax));
      const w = cell - I.rand(.5, 1.1), dd = cell - I.rand(.5, 1.1);
      const up = I.chance(.45) ? { h: I.rand(2, 7), s: I.rand(.55, .8), color: I.pick(WALL_NEON) } : null;
      const b = bldg(I, x, z, w, dd, h, { ry: rot, pal: WALL_NEON, strips: true, litPal: ['#ffd98a', '#7cf0ff', '#ff9ec0', '#ffe9b0', '#b9a8ff'], upper: up, roof: 'flat', rim: '#3d4660', ac: true });
      if (I.q(.55)) b.F.add('g:box', w / 2 + .15, I.rand(4, h - 2), I.rand(-dd / 3, dd / 3), .2, I.rand(2, 5), .9, I.pick(NEON));
      if (I.q(.4)) b.F.add('g:box', 0, I.rand(3, h - 1), dd / 2 + .12, w * .8, .5, .1, I.pick(NEON));
      if (I.q(.25)) { b.F.add('box', 0, b.H + 2.2, 0, w * .9, 3, .2, '#2b2f3a'); b.F.add('g:box', 0, b.H + 2.2, .12, w * .8, 2.6, .05, I.pick(NEON)); b.F.add('box', 0, b.H + .5, 0, .2, 1, .2, '#2b2f3a'); }
      if (sgn < vtxt.length && I.chance(.3) && h > 10) { const [px, pz] = b.F.pt(w / 2 + .25, 0); I.sign(vtxt[sgn++], px, I.rand(4, Math.min(h - 3, 12)), pz, rot + Math.PI / 2, { w: 1.2, h: 4.2, bg: '#1c2140', fg: I.pick(NEON), vertical: true }); }
      b.F.add('box', 0, 1.2, dd / 2 + .45, w * .9, .08, .9, '#2b2f3a');
      if (I.q(.4)) b.F.add('g:box', 0, 1.1, dd / 2 + .05, w * .6, 1, .05, I.pick(['#ffd98a', '#ff9ec0', '#7cf0ff']));
    },
  }).forEach(([a, b], i) => {
    pathWalkers(I, [a, b, a], 7, { spread: 1, umbrella: true });
    if (i % 2 === 0) for (let k = 0; k < 4; k++) { const u = I.rand(.15, .85); I.water(a[0] + (b[0] - a[0]) * u + I.rand(-.6, .6), a[1] + (b[1] - a[1]) * u + I.rand(-.6, .6), I.rand(1.2, 2.6), I.rand(.8, 1.6), I.rand(0, 3), I.pick(['#4a5f8f', '#6a4f8f', '#3f6f80'])); }
  });
  // cables between towers
  for (let k = 0; k < 22; k++) { const a = I.rand(0, 6.28), b = a + I.rand(.3, 1.2), r1 = I.rand(9, I.r - 4), r2 = I.rand(9, I.r - 4), y = I.rand(6, 16); cable(I, [I.cx + Math.cos(a) * r1, I.cy + y, I.cz + Math.sin(a) * r1], [I.cx + Math.cos(b) * r2, I.cy + y + I.rand(-2, 2), I.cz + Math.sin(b) * r2], I.rand(.5, 2), '#2b2320', .06); }
  // plaza crowd and ramen stall
  wanderers(I, [-8, -8, 8, 8], 26, { umbrella: true, ok: (x, z) => Math.hypot(x, z) > 5.5 });
  stall(I, -6.5, 5.5, .8, true); smoke(I, -6.5, 2.8, 5.5, 4);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; vending(I, Math.cos(a) * 7.6, Math.sin(a) * 7.6, -a + Math.PI / 2, '#2f3b52'); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28 + .2; lamp(I, Math.cos(a) * 8.2, Math.sin(a) * 8.2, I.pick(['#7cf0ff', '#ff9ec0']), 4); }
  for (let k = 0; k < 5; k++) smoke(I, I.rand(-20, 20), .2, I.rand(-20, 20), 3, '#c9d2e8', 4);
  // hover cars on two elevated rings + drones
  for (const [rad, y, sp, n] of [[20, 14, .12, 12], [13, 25, -.16, 8], [26, 8, .09, 12]]) {
    for (let k = 0; k < Math.round(n * W.Q); k++) {
      const body = I.dyn('box', I.pick(['#f6e4c6', '#c4563d', '#2e8c86', '#ffd166', '#5e7ea0', '#ff7d9c'])), tl = I.dyn('g:box', '#ff3d5c'), hl = I.dyn('g:box', '#fff4c0');
      const ph = k / n * 6.28, ry0 = .3;
      I.agent((t) => {
        const a = ph + t * sp, x = Math.cos(a) * rad, z = Math.sin(a) * rad * .9, dx = -Math.sin(a) * sp, dz = Math.cos(a) * sp * .9, ry = Math.atan2(-dz, dx);
        const yy = y + Math.sin(t + k) * .4, c = Math.cos(ry), s = Math.sin(ry);
        Dyn.set(body, I.cx + x, I.cy + yy, I.cz + z, 2.2, .7, 1.1, ry);
        Dyn.set(tl, I.cx + x - c * 1.12, I.cy + yy, I.cz + z + s * 1.12, .06, .25, .9, ry);
        Dyn.set(hl, I.cx + x + c * 1.12, I.cy + yy, I.cz + z - s * 1.12, .06, .2, .9, ry);
      });
    }
  }
  for (let k = 0; k < Math.round(14 * W.Q); k++) { const d = I.dyn('g:sphere', I.pick(NEON)), b = I.dyn('box', '#3d4660'); const x0 = I.rand(-22, 22), z0 = I.rand(-22, 22), y0 = I.rand(10, 30), ph = I.rand(0, 6); I.agent((t) => { const x = x0 + Math.sin(t * .3 + ph) * 4, z = z0 + Math.cos(t * .25 + ph) * 4, y = y0 + Math.sin(t * 1.3 + ph); Dyn.set(b, I.cx + x, I.cy + y, I.cz + z, .9, .2, .9); Dyn.set(d, I.cx + x, I.cy + y - .25, I.cz + z, .3, .3, .3); }); }
  // rain over the island
  const N = Math.round(600 * W.Q), pos = new Float32Array(N * 6), seeds = [];
  for (let i = 0; i < N; i++) seeds.push([I.rand(-I.r, I.r), I.rand(0, 40), I.rand(-I.r, I.r), I.rand(18, 26)]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#e6eeff', transparent: true, opacity: .55 }));
  rain.frustumCulled = false; W.scene.add(rain);
  I.agent((t) => {
    for (let i = 0; i < N; i++) { const s = seeds[i]; const y = 40 - ((s[1] + t * s[3]) % 40); pos.set([I.cx + s[0], I.cy + y, I.cz + s[2], I.cx + s[0] + .1, I.cy + y + .9, I.cz + s[2]], i * 6); }
    geo.attributes.position.needsUpdate = true;
  });
  for (const l of I.lobes) { bldg(I, l.x, l.z, 3, 3, I.rand(4, 9), { pal: WALL_NEON, strips: true, y0: l.y }); }
  birds(I, 6, 30, 34, { color: '#3a3a3a' });
}

/* 4. Investigator's alley + radio tower: security and networks */
function isleInvestigate(W, I) {
  base(I, { ground: '#a8a59a', ground2: '#8fae6a', dirt: '#9a8576', rock: '#8a7a72', lobes: 5 });
  I.add('cyl', 0, .02, 0, 2 * I.r - 2, .04, 2 * I.r - 2, '#b8b2a4');
  // canal with stone banks
  const can = [[-I.r, 10], [-8, 8], [4, 12], [I.r, 9]];
  river(I, can, 3, '#56899a', '#8f8678');
  I.fall(Math.PI - .38, 3, '#7fc0d0'); I.fall(.33, 3, '#7fc0d0');
  for (const x of [-12, 8]) { const F = I.frame(x, 9.5, 0); F.add('box', 0, .7, 0, 2.6, .35, 5, '#9a8576'); F.add('box', 0, .35, 0, 1.4, .7, 3, '#8a7566'); }
  // detective office with sign
  const O = I.frame(-4, -2, .4);
  O.add('box', 0, 4, 0, 7, 8, 6, '#a77b6b'); O.add('prism', 0, 9.6, 0, 7.6, 3.2, 6.6, '#4f5d6e');
  O.add('g:box', -1.5, 5, 3.03, 1.6, 1.6, .05, '#ffd98a'); O.add('g:box', 1.5, 5, 3.03, 1.6, 1.6, .05, '#ffd98a'); O.add('box', 0, 1.3, 3.03, 1.6, 2.6, .05, '#3a2a22');
  O.add('box', 0, 2.9, 3.6, 5, .12, 1.2, '#2e5f6e', 0, -.25);
  const [ox, oz] = O.pt(0, 3.1); I.sign('CASE FILES', ox, 7.1, oz, .4, { w: 5, h: 1, bg: '#2b2320', fg: '#ffd98a' });
  // magnifier landmark on roof
  O.add('torus', 0, 13.2, 0, 3, 3, 3, '#c9a24a'); O.add('box', 1.8, 11.4, 0, .4, 2.6, .4, '#5a3e33', 0, 0, .7);
  // radio / network tower with dishes and blinking lights
  const Tw = I.frame(10, -8, 0);
  for (let k = 0; k < 4; k++) { const h = 6; Tw.add('box', 0, h / 2 + k * h, 0, 3 - k * .55, h, 3 - k * .55, k % 2 ? '#e8e2d4' : '#c4563d'); }
  Tw.add('cyl', 0, 27, 0, .2, 6, .2, '#8a8aa0');
  const blink = []; for (let k = 0; k < 5; k++) { blink.push(I.dyn('g:sphere', '#ff3d3d')); }
  I.agent((t) => blink.forEach((b, k) => { const on = Math.sin(t * 3 + k * 1.2) > .2; Dyn.set(b, I.cx + 10, I.cy + 6 + k * 5.5, I.cz - 8 + (k % 2 ? 1.6 : -1.6), on ? .5 : .01, on ? .5 : .01, on ? .5 : .01); }));
  const dish = I.group(10, 18, -8);
  const dm = I.mesh('cone', '#f4efe4'); dm.scale.set(4, 1, 4); dm.rotation.z = Math.PI / 2; dm.position.x = 2; dish.add(dm);
  spin(I, dish, 'y', .4);
  I.sign('NETWORK', 10 + 1.55, 9, -8, Math.PI / 2, { w: 1.2, h: 5, bg: '#1c2140', fg: '#2ec4b6', vertical: true });
  // packets travelling along network cables between rooftop routers
  const routers = [];
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + .3, d = I.rand(8, I.r - 5), x = Math.cos(a) * d, z = Math.sin(a) * d; if (nearPath(can, x, z, 4)) continue; routers.push([x, z]); }
  // old town houses (packed, steep gables)
  packCity(I, {
    cell: 3.8, every: 4, rot: -.4, margin: 2.2, roadColor: '#9a938a',
    skip: (x, z) => nearPath(can, x, z, 3.2) || Math.hypot(x + 4, z + 2) < 6 || Math.hypot(x - 10, z + 8) < 3.5,
    build: (x, z, cell, rot) => {
      const h = I.rand(5, 11);
      const b = bldg(I, x, z, cell - I.rand(.3, .8), cell - I.rand(.3, .8), h, { ry: rot, pal: WALL_OLD, roof: 'gable', rh: I.rand(2.4, 3.6), roofPal: ['#4f5d6e', '#5a4a4a', '#6b5a5a', '#3f4a5a'], chimney: true, glass: '#8aa0b0', balcony: true, night: I.chance(.3) });
      if (I.q(.2)) cat(I, x, b.H + .2, z + 1, I.rand(0, 6), '#2b2320');
    },
  }).forEach(([a, b]) => pathWalkers(I, [a, b, a], 4, { spread: .7, speed: .8 }));
  routers.forEach(([x, z]) => { I.add('box', x, 12.5, z, 1.2, .6, .8, '#2f3b52'); I.add('g:box', x, 12.85, z, 1, .1, .6, '#2ec4b6'); I.add('cyl', x, 6.2, z, .15, 12.4, .15, '#6b6b6b'); });
  const links = [];
  for (let k = 0; k < routers.length; k++) { const a = routers[k], b = routers[(k + 1) % routers.length]; links.push(cable(I, [I.cx + a[0], I.cy + 12.6, I.cz + a[1]], [I.cx + b[0], I.cy + 12.6, I.cz + b[1]], 1.2, '#2b2320', .06)); links.push(cable(I, [I.cx + a[0], I.cy + 12.6, I.cz + a[1]], [I.cx + 10, I.cy + 14, I.cz - 8], 1.5, '#2b2320', .05)); }
  for (const pts of links) {
    for (let j = 0; j < 2; j++) {
      const p = I.dyn('g:sphere', I.pick(['#7cf0ff', '#ffd166', '#2ec4b6'])), ph = I.rand(0, 1), sp = I.rand(.15, .35);
      I.agent((t) => { const u = (t * sp + ph) % 1, f = u * (pts.length - 1), i = Math.floor(f), w = f - i, a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)]; Dyn.set(p, a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w, .35, .35, .35); });
    }
  }
  // crows on wires, lamps, scattered paper
  for (let k = 0; k < 14; k++) { const pts = I.pick(links), p = pts[Math.floor(I.rand(1, pts.length - 1))]; W.kit.add('sphere', p[0], p[1] + .25, p[2], .4, .4, .3, '#2b2320'); }
  for (let k = 0; k < 12; k++) { const x = I.rand(-I.r, I.r), z = I.rand(-I.r, I.r); if (I.inside(x, z, 3) && !nearPath(can, x, z, 2.5)) lamp(I, x, z, '#ffe9b0', 3.4); }
  // clock tower
  const CT = I.frame(-14, -10, 0); CT.add('box', 0, 7, 0, 3.6, 14, 3.6, '#c9a58a'); CT.add('pyr', 0, 16, 0, 4.4, 4, 4.4, '#4f5d6e'); CT.add('cyl', 0, 11.5, 1.85, 2.4, .1, 2.4, '#fbf6ec', 0, Math.PI / 2);
  const hand = I.dyn('box', '#2b2320'); I.agent((t) => Dyn.set(hand, I.cx - 14, I.cy + 11.5, I.cz - 10 + 1.95, .12, 1, .05, 0, 0, -t * .2));
  wanderers(I, [-10, -10, 4, 6], 14, { ok: (x, z) => !nearPath(can, x, z, 2) && Math.hypot(x + 4, z + 2) > 5 });
  wanderers(I, [-8, -14, 2, -6], 6, { kind: 'pigeon' });
  pathWalkers(I, [[-I.r + 4, 13], [I.r - 4, 13], [-I.r + 4, 13]], 2, { kind: 'dog' });
  for (const l of I.lobes) tree(I, l.x, l.z, .9, 'autumn', l.y);
  // light mist puffs
  for (let k = 0; k < 6; k++) smoke(I, I.rand(-15, 15), .2, I.rand(-15, 15), 2, '#e8e8ec', 2.5);
  birds(I, 8, 28, 22, { color: '#2b2320' });
}

/* 5. Guild hall: projects as quests. Fantasy town, windmill, water wheel, quest board, slimes, wyvern */
function isleGuild(W, I) {
  base(I, { ground: '#9ccb6c', ground2: '#a8d47a', dirt: '#a8805a', rock: '#8c7262', lobes: 6 });
  // river with water wheel
  const rv = [[-6, -I.r], [-4, -12], [-9, -2], [-6, 8], [-12, I.r]];
  river(I, rv, 2.8, '#4fa8c4', '#c9b9a0');
  I.fall(-Math.PI / 2 - .2, 2.8, '#7fd0ea'); I.fall(Math.PI / 2 + .45, 2.8, '#7fd0ea');
  // guild hall
  const G = I.frame(5, -2, -.2);
  G.add('box', 0, .5, 0, 15, 1, 11, '#b8a88f');
  G.add('box', 0, 4.5, 0, 13, 7, 9, '#f1e2c4');
  for (let k = -6; k <= 6; k += 2) { G.add('box', k, 4.5, 4.55, .35, 7, .15, '#6b4a35'); }
  G.add('box', 0, 4.5, 4.56, 13, .35, .15, '#6b4a35'); G.add('box', 0, 7.8, 4.56, 13, .35, .15, '#6b4a35');
  G.add('prism', 0, 10.5, 0, 10, 6, 14, '#3f7d74', Math.PI / 2);
  G.add('box', 0, 2.2, 4.6, 2.6, 3.4, .1, '#5a3e33');
  for (const s of [-1, 1]) { G.add('cyl', s * 7.6, 7, 4, 2.4, 14, 2.4, '#e8d4b0'); G.add('cone', s * 7.6, 16, 4, 3.2, 4, 3.2, '#c4563d'); G.add('box', s * 7.6, 18.6, 4, .06, 1.6, .06, '#3a2a22'); G.add('box', s * 7.6 + .5, 19, 4, 1, .6, .04, '#ffd166'); }
  for (const s of [-4, 4]) G.add('box', s, 5.6, 4.7, 1.4, 3, .05, s < 0 ? '#c4563d' : '#5e7ea0');
  const [gx, gz] = G.pt(0, 4.7); I.sign('GUILD', gx, 9.3, gz, -.2, { w: 4.4, h: 1.2, bg: '#f1e2c4', fg: '#3f7d74', glow: false });
  // quest board
  const Q = I.frame(3, 9, -.2);
  Q.add('box', 0, 2.2, 0, 5, 3, .3, '#8a5a3a'); Q.add('prism', 0, 4.1, 0, 5.6, .9, 1, '#c4563d', Math.PI / 2);
  for (const s of [-2.3, 2.3]) Q.add('cyl', s, 1.6, 0, .25, 3.2, .25, '#6b4a35');
  for (let k = 0; k < 10; k++) Q.add('box', -1.9 + (k % 5) * .95, 1.5 + Math.floor(k / 5) * 1.2, .17, .7, .85, .02, I.pick(['#fff4e0', '#f6e7b8', '#fbd0dc', '#cfe3d8']), 0, 0, I.rand(-.15, .15));
  const [qx, qz] = Q.pt(0, .2); I.sign('QUESTS', qx, 3.45, qz + .05, -.2, { w: 2.6, h: .5, bg: '#8a5a3a', fg: '#fff4e0', glow: false });
  for (let k = 0; k < 6; k++) { const p = person(I, { body: I.pick(['#3f7d74', '#c4563d', '#5e7ea0', '#9c6ade', '#a0764e']) }), ph = I.rand(0, 6), a = -1.2 + k * .5; I.agent((t) => { const [x, z] = Q.pt(Math.sin(a) * 3.5, 2.4 + Math.cos(a) * .8 + Math.sin(t * .4 + ph) * .2); p(I.cx + x, I.cy, I.cz + z, Math.abs(Math.sin(t + ph)) * .03); }); }
  // forge with glow and smoke
  const Fg = I.frame(-15, 2, .5); Fg.add('box', 0, 2, 0, 5, 4, 4, '#a77b6b'); Fg.add('prism', 0, 5, 0, 5.6, 2, 4.6, '#5a4a4a'); Fg.add('box', 1.4, 5.5, .8, 1, 4, 1, '#6b5a5a'); Fg.add('g:box', 0, 1.2, 2.03, 2.4, 1.6, .05, '#ff8a3d');
  Fg.add('box', 0, .5, 3, 1.2, .8, .7, '#3d3a45');
  const [fx, fz] = Fg.pt(1.4, .8); smoke(I, fx, 7.5, fz, 5, '#d9d4cc', 5);
  const [fx2, fz2] = Fg.pt(0, 2.5); I.sign('FORGE', fx2, 4.3, fz2, .5, { w: 2.2, h: .7, bg: '#3a2a22', fg: '#ff8a3d' });
  // windmill
  const Wm = I.frame(14, 11, 0); Wm.add('cyl', 0, 4.5, 0, 4, 9, 4, '#efe6d2'); Wm.add('cone', 0, 10.5, 0, 4.8, 3, 4.8, '#c4563d');
  const blades = I.group(14, 9.5, 13.3);
  for (let k = 0; k < 4; k++) { const pv = new THREE.Group(); pv.rotation.z = k * Math.PI / 2; const b = I.mesh('box', '#f6e4c6'); b.scale.set(1.3, 6, .15); b.position.y = 3.2; pv.add(b); const sp = I.mesh('box', '#6b4a35'); sp.scale.set(.18, 6.6, .2); sp.position.y = 3.3; pv.add(sp); blades.add(pv); }
  spin(I, blades, 'z', .8);
  // water wheel on the river
  const wwx = -8.4, wwz = -4;
  I.add('box', wwx - 3.4, 2.6, wwz, 4, 5.2, 4, '#e8d4b0'); I.add('prism', wwx - 3.4, 6.2, wwz, 4.6, 2, 4.6, '#3f7d74');
  const ww = I.group(wwx - .4, 1.8, wwz);
  for (let k = 0; k < 10; k++) { const pv = new THREE.Group(); pv.rotation.x = k / 10 * 6.283; const b = I.mesh('box', '#8a5a3a'); b.scale.set(1.2, .1, .8); b.position.y = 2.1; pv.add(b); ww.add(pv); }
  const ring = I.mesh('torus', '#6b4a35'); ring.scale.set(4.2, 4.2, 4.2); ring.rotation.y = Math.PI / 2; ww.add(ring);
  spin(I, ww, 'x', -1.2);
  // timber houses packed around
  packCity(I, {
    cell: 4, every: 3, rot: .5, margin: 2.4, roadColor: '#c9b9a0',
    skip: (x, z) => nearPath(rv, x, z, 3) || (x > -4 && x < 15 && z > -10 && z < 12) || Math.hypot(x + 15, z - 2) < 4.5 || Math.hypot(x - 14, z - 11) < 4,
    build: (x, z, cell, rot) => {
      const h = I.rand(3.5, 7);
      const t = I.chance(.12);
      const b = bldg(I, x, z, cell - I.rand(.4, 1), cell - I.rand(.4, 1), t ? h + 4 : h, { ry: rot, pal: WALL_FANTASY, roof: t ? 'cone' : 'gable', rh: t ? 4 : I.rand(2.2, 3.4), roofPal: ['#c4563d', '#3f7d74', '#5e7ea0', '#8c5a7a', '#d07a3a'], chimney: true, balcony: I.chance(.4), glass: '#7a9ab0' });
      if (!t) { b.F.add('box', 0, h * .55, b.d / 2 + .05, b.w, .25, .05, '#6b4a35'); b.F.add('box', -b.w / 2 + .1, h / 2, b.d / 2 + .05, .25, h, .05, '#6b4a35'); b.F.add('box', b.w / 2 - .1, h / 2, b.d / 2 + .05, .25, h, .05, '#6b4a35'); }
      if (I.q(.2)) { b.F.add('cyl', b.w / 2 + .5, 2.5, b.d / 2, .06, 1.6, .06, '#3a2a22'); b.F.add('box', b.w / 2 + .5, 2.2, b.d / 2 + .4, .05, 1, .7, I.pick(['#c4563d', '#3f7d74', '#ffd166'])); }
    },
  }).forEach(([a, b]) => pathWalkers(I, [a, b, a], 3, { spread: .8 }));
  // horse cart
  { const hc = I.dyn('box', '#8a5a3a'), hb = I.dyn('box', '#c98d66'), hh = I.dyn('box', '#c98d66'), w1 = I.dyn('cyl', '#3a2a22'), p = person(I, { body: '#3f7d74' });
    const loop = [[-2, 14], [14, 4], [16, -10], [-2, -14]]; let L = 0; const segs = loop.map((a, i) => { const b = loop[(i + 1) % loop.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = [a, b, L, l]; L += l; return s; });
    I.agent((t) => { const d = (t * 1.4) % L; const s = segs.find((g) => d >= g[2] && d <= g[2] + g[3]) || segs[0]; const u = (d - s[2]) / s[3], x = s[0][0] + (s[1][0] - s[0][0]) * u, z = s[0][1] + (s[1][1] - s[0][1]) * u; const ry = Math.atan2(-(s[1][1] - s[0][1]), s[1][0] - s[0][0]); const c = Math.cos(ry), sn = Math.sin(ry);
      Dyn.set(hc, I.cx + x, I.cy + 1, I.cz + z, 2.4, 1, 1.5, ry); Dyn.set(w1, I.cx + x, I.cy + .55, I.cz + z, 1.1, 1.8, 1.1, ry, Math.PI / 2);
      const hx = x + c * 2.4, hz = z - sn * 2.4, bob = Math.abs(Math.sin(t * 6)) * .1; Dyn.set(hb, I.cx + hx, I.cy + 1.3 + bob, I.cz + hz, 1.8, .8, .7, ry); Dyn.set(hh, I.cx + hx + c * 1.1, I.cy + 1.9 + bob, I.cz + hz - sn * 1.1, .7, .9, .5, ry, 0, -.4); p(I.cx + x, I.cy + 1.3, I.cz + z, 0); });
  }
  // slimes in a training meadow, adventurers, dogs, sheep
  for (const l of I.lobes.slice(0, 3)) wanderers(I, [l.x - l.r * .6, l.z - l.r * .6, l.x + l.r * .6, l.z + l.r * .6], 4, { kind: 'slime', y: l.y, speed: .6 });
  for (const l of I.lobes.slice(3)) { tree(I, l.x, l.z, 1.1, 'pine', l.y); tree(I, l.x + 2.4, l.z + 1, .8, 'round', l.y); }
  wanderers(I, [-2, 6, 12, 14], 14);
  wanderers(I, [-2, -14, 14, -9], 10);
  pathWalkers(I, [[-3, 12], [10, 13], [-3, 12]], 2, { kind: 'dog' });
  // floating crystal and wyvern
  const cr = I.group(-3, 22, -6); const cm = I.mesh('pyr', '#7cf0ff', true); cm.scale.set(2, 3, 2); cr.add(cm); const cm2 = I.mesh('pyr', '#7cf0ff', true); cm2.scale.set(2, 3, 2); cm2.rotation.x = Math.PI; cm2.position.y = -3; cr.add(cm2);
  I.agent((t) => { cr.rotation.y = t * .6; cr.position.y = I.cy + 22 + Math.sin(t) * .8; });
  const wy = I.group(0, 30, 0); const wb = I.mesh('sphere', '#6a4f8f'); wb.scale.set(4, 1.4, 1.4); wy.add(wb); const wh = I.mesh('sphere', '#6a4f8f'); wh.scale.set(1.2, 1, 1); wh.position.x = 2.6; wh.position.y = .6; wy.add(wh);
  const wl = I.mesh('wing', '#8c6ab0'); wl.scale.set(4, 2, 3); wl.rotation.y = Math.PI / 2; wy.add(wl); const tail = I.mesh('cone', '#6a4f8f'); tail.scale.set(.6, 3, .6); tail.rotation.z = Math.PI / 2; tail.position.x = -3.5; wy.add(tail);
  I.agent((t) => { const a = t * .12; wy.position.set(I.cx + Math.cos(a) * 34, I.cy + 30 + Math.sin(t * .5) * 3, I.cz + Math.sin(a) * 30); wy.rotation.y = -a - Math.PI / 2 + Math.PI; wl.scale.y = Math.sin(t * 4) * 2.4; });
  birds(I, 8, 30, 18);
}

/* 6. Academy + first-job office: education, internship, certificates */
function isleAcademy(W, I) {
  base(I, { ground: '#93c56e', ground2: '#a3d17a', dirt: '#b98a5e', rock: '#9c7462', lobes: 5 });
  // school building
  const S = I.frame(-4, -8, .1);
  S.add('box', 0, 4.4, 0, 20, 8.8, 6, '#f5ead8'); S.add('box', 0, 8.95, 0, 20.4, .3, 6.4, '#c9b49a');
  for (let f = 0; f < 4; f++) for (let k = -8; k <= 8; k += 2) { S.add('box', k, 1.4 + f * 2.1, 3.03, 1.4, 1.2, .06, '#7fa8c4'); S.add('box', k, 1.4 + f * 2.1, -3.03, 1.4, 1.2, .06, '#7fa8c4'); }
  S.add('box', 0, 11, 1, 4, 4, 3.6, '#f5ead8'); S.add('cyl', 0, 11.6, 2.85, 2.6, .1, 2.6, '#fbf6ec', 0, Math.PI / 2); S.add('cyl', 0, 11.6, 2.9, 2.2, .1, 2.2, '#2e8c86', 0, Math.PI / 2);
  for (let k = -10; k <= 10; k += .8) S.add('box', k, 9.7, 3.1, .06, 1.2, .06, '#5e7ea0'); S.add('box', 0, 10.25, 3.1, 20, .08, .08, '#5e7ea0');
  const [sx, sz] = S.pt(0, 3.1); I.sign('ACADEMY', sx, 1.9 + 6, sz + .02, .1, { w: 4.4, h: .9, bg: '#2e8c86', fg: '#fff4e0', glow: false });
  for (let k = 0; k < 6; k++) { const p = person(I, { body: '#2b3a5c' }), ph = k; I.agent((t) => { const [x, z] = S.pt(-8 + k * 3 + Math.sin(t * .3 + ph), 2); p(I.cx + x, I.cy + 8.95, I.cz + z, Math.abs(Math.sin(t + ph)) * .03); }); }
  // running track + field
  const Tk = I.frame(8, 8, .1);
  Tk.add('cyl', 0, .03, 0, 16, .06, 11, '#d9734e'); Tk.add('cyl', 0, .05, 0, 12.6, .06, 7.6, '#8fcf6a');
  Tk.add('box', -5.3, 1.2, 0, .12, 2.4, 3, '#ffffff'); Tk.add('box', 5.3, 1.2, 0, .12, 2.4, 3, '#ffffff');
  for (let k = 0; k < Math.round(8 * W.Q); k++) { const p = person(I, { body: I.pick(['#ffffff', '#2e8c86', '#c4563d']) }), ph = k / 8 * 6.28, sp = I.rand(.35, .5); I.agent((t) => { const a = ph + t * sp, [x, z] = Tk.pt(Math.cos(a) * 7.2, Math.sin(a) * 4.6); p(I.cx + x, I.cy + .05, I.cz + z, Math.abs(Math.sin(t * 9 + ph)) * .18); }); }
  { const ball = I.dyn('sphere', '#ffffff'); wanderers(I, [4, 6, 12, 10], 8, { speed: 1.6 }); I.agent((t) => { const [x, z] = Tk.pt(Math.sin(t * .9) * 4, Math.cos(t * 1.3) * 1.5); Dyn.set(ball, I.cx + x, I.cy + .3 + Math.abs(Math.sin(t * 3)) * .6, I.cz + z, .4, .4, .4); }); }
  // internship office (IT support) and konbini
  const O = bldg(I, -14, 8, 7, 6, 12, { ry: .9, pal: ['#d9dcf0'], glass: '#7fa8c4', roof: 'flat', ac: true });
  const [ox, oz] = O.F.pt(0, 3.05); I.sign('IT SUPPORT', ox, 13.2, oz, .9, { w: 5.2, h: 1, bg: '#3d5a80', fg: '#ffffff', glow: false });
  const Kb = bldg(I, 14, -8, 6, 4, 4, { ry: -.6, color: '#ffffff', roof: 'flat', shop: true, awning: '#2e8c86', win: 'none' });
  const [kx, kz] = Kb.F.pt(0, 2.05); I.sign('24 JAM', kx, 3.3, kz, -.6, { w: 3, h: .7, bg: '#2e8c86', fg: '#ffffff', glow: false });
  vending(I, ...Kb.F.pt(3.6, 1), -.6); vending(I, ...Kb.F.pt(3.6, -.2), -.6);
  // bike racks, cherry trees, bus loop
  for (let k = 0; k < 8; k++) { const [x, z] = S.pt(-9 + k * 1.2, 5.5); I.add('torus', x, .5, z, 1, 1, 1, I.pick(['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0']), .1 + Math.PI / 2); }
  for (const [x, z] of [[-16, -2], [-12, 15], [2, 16], [18, 2], [16, 14], [-18, -12], [6, -16]]) if (I.inside(x, z, 2)) { tree(I, x, z, 1.1, 'sakura'); petals(I, x, z, 3, 6); }
  const loop = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * 6.283; loop.push([Math.cos(a) * (I.r - 3.5), Math.sin(a) * (I.r - 3.5)]); }
  for (let k = 0; k < 24; k++) road(I, loop[k], loop[k + 1], 2.6, '#a8a298');
  { const bus = I.dyn('box', '#f2a541'), bw = I.dyn('g:box', '#ffe9b0'); I.agent((t) => { const a = t * .06, rr = I.r - 3.5, x = Math.cos(a) * rr, z = Math.sin(a) * rr, ry = Math.atan2(-Math.cos(a), -Math.sin(a)); Dyn.set(bus, I.cx + x, I.cy + 1.1, I.cz + z, 5, 2, 1.8, ry); Dyn.set(bw, I.cx + x, I.cy + 1.5, I.cz + z, 4.6, .7, 1.85, ry); }); }
  // dorms and apartments
  packCity(I, {
    cell: 4.4, every: 3, rot: .1, margin: 5.5,
    skip: (x, z) => (x > -15 && x < 7 && z > -13 && z < -2) || Math.hypot(x - 8, z - 8) < 9.5 || Math.hypot(x + 14, z - 8) < 5.5 || Math.hypot(x - 14, z + 8) < 4.5,
    build: (x, z, cell, rot) => { bldg(I, x, z, cell - .8, cell - .8, I.rand(5, 10), { ry: rot, pal: WALL_PASTEL, roof: I.chance(.4) ? 'hip' : 'flat', balcony: true, ac: true }); if (I.q(.2)) laundry(I, [I.cx + x - 1.5, I.cy + 4, I.cz + z + 2.2], [I.cx + x + 1.5, I.cy + 4, I.cz + z + 2.2]); },
  });
  pathWalkers(I, loop, 18, { spread: 2.2 });
  wanderers(I, [-12, -2, 4, 4], 14);
  cat(I, 14.5, 4.2, -8, 2, '#ffffff'); cat(I, -4, .1, 0, 1, '#f2a541');
  for (const l of I.lobes) tree(I, l.x, l.z, 1, 'round', l.y);
  I.fall(2.2, 2.2, '#7fd0ea');
  birds(I, 10, 28, 16);
}

/* 7. Post office harbour at sunset: contact */
function islePost(W, I) {
  base(I, { ground: '#a3d17a', ground2: '#b5dc8a', dirt: '#c9a070', rock: '#a07a62', lobes: 5 });
  // lagoon harbour
  I.water(8, 6, 18, 14, .2, '#3f9fc4'); I.water(14, 12, 10, 8, -.3, '#3f9fc4');
  I.fall(.75, 4, '#8fd8f0', 80);
  for (let k = 0; k < 8; k++) { const F = I.frame(2 + k * .1, 2 + k * 1.6, .2); F.add('box', 0, .5, 0, 7, .2, 1.4, '#b88a5e'); F.add('cyl', -3, .2, .6, .3, 1.2, .3, '#6b4a35'); }
  for (let k = 0; k < 6; k++) {
    const b = I.dyn('box', I.pick(['#fbf6ec', '#c4563d', '#5e7ea0', '#f2a541'])), m = I.dyn('cyl', '#6b4a35'), s = I.dyn('prism', '#fff4e0'), x0 = I.rand(7, 16), z0 = I.rand(2, 14), ph = I.rand(0, 6), ry = I.rand(0, 3);
    I.agent((t) => { const bob = Math.sin(t * 1.5 + ph) * .1, roll = Math.sin(t * 1.2 + ph) * .06; Dyn.set(b, I.cx + x0, I.cy + .3 + bob, I.cz + z0, 2.6, .6, 1.1, ry, roll); Dyn.set(m, I.cx + x0, I.cy + 2 + bob, I.cz + z0, .12, 3, .12, ry, roll); Dyn.set(s, I.cx + x0 + .2, I.cy + 2.2 + bob, I.cz + z0, .1, 2.4, 1.4, ry + Math.PI / 2, roll); });
  }
  // lighthouse with rotating beam
  const lx = 18, lz = -8;
  for (let k = 0; k < 5; k++) I.add('cyl', lx, 1.6 + k * 3.2, lz, 3.4 - k * .3, 3.2, 3.4 - k * .3, k % 2 ? '#c4563d' : '#fbf6ec');
  I.add('g:cyl', lx, 17.4, lz, 2, 1.8, 2, '#ffe9b0'); I.add('cone', lx, 19.2, lz, 2.8, 1.8, 2.8, '#c4563d');
  const beam = I.group(lx, 17.4, lz);
  const bm = new THREE.Mesh(W.geos.cone, new THREE.MeshBasicMaterial({ color: '#fff1c0', transparent: true, opacity: .22, depthWrite: false, toneMapped: false }));
  bm.scale.set(5, 30, 5); bm.rotation.z = Math.PI / 2; bm.position.x = 15; beam.add(bm);
  spin(I, beam, 'y', .5);
  // post office
  const P = I.frame(-6, -4, -.3);
  P.add('box', 0, 3.5, 0, 11, 7, 7, '#fbf6ec');
  P.add('pyr', 0, 8.5, 0, 12, 3, 8, '#c4563d');
  P.add('box', 0, 1.6, 3.53, 2.2, 3.2, .06, '#5a3e33');
  for (const s of [-3.5, 3.5]) { P.add('g:box', s, 2, 3.53, 2, 1.6, .05, '#ffe9b0'); P.add('box', s, 5, 3.53, 2, 1.6, .05, '#7fa8c4'); }
  P.add('box', 0, 6.6, 3.7, 5, .9, .2, '#c4563d');
  const [px, pz] = P.pt(0, 3.85); I.sign('POS · POST', px, 6.6, pz, -.3, { w: 4.6, h: .85, bg: '#c4563d', fg: '#fff4e0', glow: false });
  for (const s of [-5, 5.6]) { const [mx, mz] = P.pt(s, 5); I.add('cyl', mx, .8, mz, .9, 1.6, .9, '#d8483a'); I.add('sphere', mx, 1.6, mz, .9, .6, .9, '#d8483a'); I.add('box', mx, 1.2, mz + .46, .5, .08, .05, '#2b2320'); }
  // paper planes and letters flying out
  for (let k = 0; k < Math.round(10 * W.Q); k++) {
    const pl = I.dyn('pyr', '#ffffff'), ph = I.rand(0, 6), rr = I.rand(6, 22), h = I.rand(6, 16), sp = I.rand(.15, .3);
    I.agent((t) => { const a = ph + t * sp, x = -6 + Math.cos(a) * rr, z = -4 + Math.sin(a) * rr * .7, y = h + Math.sin(t * .8 + ph) * 2; Dyn.set(pl, I.cx + x, I.cy + y, I.cz + z, .6, .15, 1.2, -a, 0, Math.sin(t + ph) * .3); });
  }
  // hill with lone tree and bench (dusk view)
  I.add('sphere', -12, 0, 12, 14, 7, 12, '#9ccb6c'); tree(I, -12, 12, 1.4, 'round', 3.2); bench(I, -10, 13.5, -.5);
  { const a = person(I, { body: '#2b3a5c' }), b = person(I, { body: '#c4563d' }); I.agent((t) => { a(I.cx - 10.4, I.cy + 3.1, I.cz + 13.7, 0); b(I.cx - 9.6, I.cy + 3.1, I.cz + 13.3, 0); }); }
  // coastal houses stepping up
  packCity(I, {
    cell: 4, every: 3, rot: -.3, margin: 2.4, roadColor: '#d9c7aa',
    skip: (x, z) => (x > -1 && z > -3 && x < 22 && z < 20) || Math.hypot(x + 6, z + 4) < 7 || Math.hypot(x - lx, z - lz) < 3.5 || Math.hypot(x + 12, z - 12) < 7,
    build: (x, z, cell, rot) => { const b = bldg(I, x, z, cell - .8, cell - .8, I.rand(3.5, 7.5), { ry: rot, pal: WALL_COAST, roof: I.chance(.6) ? 'hip' : 'flat', roofPal: ['#c4563d', '#d07a3a', '#3d7ea6'], glass: '#3d7ea6', night: I.chance(.4), balcony: true }); if (I.q(.3)) b.F.add('sphere', b.w / 2, .6, b.d / 2 + .5, 1, .9, 1, I.pick(['#f3a0b8', '#9c6ade', '#c4563d'])); if (I.q(.15)) cat(I, x, b.H + .2, z, I.rand(0, 6)); },
  }).forEach(([a, b]) => pathWalkers(I, [a, b, a], 3, { spread: .7 }));
  for (let k = 0; k < 10; k++) { const a = k / 10 * 4 - 1, x = 6 + Math.cos(a) * 12, z = 6 + Math.sin(a) * 10; if (I.inside(x, z, 2)) lamp(I, x, z, '#ffd98a', 3); }
  pathWalkers(I, [[0, -2], [2, 16], [0, -2]], 8, { spread: 1 });
  wanderers(I, [-12, -12, 0, 2], 10);
  pathWalkers(I, [[-16, -4], [-2, -12], [-16, -4]], 2, { kind: 'dog' });
  for (const l of I.lobes) tree(I, l.x, l.z, 1, 'palm', l.y);
  birds(I, 14, 24, 12, { color: '#ffffff', size: 1.2 });
}

/* =================== WORLD =================== */
export const ISLES = [
  { key: 'hero', name: 'Departure platform', fn: isleStation, p: [0, 0, 0], r: 24, shot: { a: .45, d: 84, h: 40 } },
  { key: 'about', name: 'Training dojo', fn: isleDojo, p: [105, 8, -34], r: 25, shot: { a: -.25, d: 82, h: 42 } },
  { key: 'snapsi', name: 'Pasar malam', fn: isleMarket, p: [205, -4, 6], r: 27, shot: { a: .3, d: 86, h: 48 } },
  { key: 'ai', name: 'Neon district', fn: isleNeon, p: [310, 10, -30], r: 31, shot: { a: -.35, d: 104, h: 50 } },
  { key: 'security', name: "Investigator's alley", fn: isleInvestigate, p: [415, 0, 10], r: 26, shot: { a: .35, d: 84, h: 44 } },
  { key: 'quests', name: 'Guild hall', fn: isleGuild, p: [520, 10, -26], r: 28, shot: { a: -.3, d: 88, h: 46 } },
  { key: 'academy', name: 'Academy', fn: isleAcademy, p: [625, -2, 8], r: 26, shot: { a: .3, d: 84, h: 44 } },
  { key: 'contact', name: 'Harbour post office', fn: islePost, p: [728, 4, -20], r: 25, shot: { a: -.2, d: 82, h: 36 } },
];

export function buildWorld(W) {
  W.isles = [];
  ISLES.forEach((d, i) => {
    const I = mkIsle(W, i, d.p[0], d.p[1], d.p[2], d.r, 1000 + i * 77);
    W.isles.push(I);
    d.fn(W, I);
  });
  // gondolas linking each island to the next
  for (let i = 0; i < ISLES.length - 1; i++) {
    const A = W.isles[i], B = W.isles[i + 1];
    const dx = B.cx - A.cx, dz = B.cz - A.cz, l = Math.hypot(dx, dz);
    const ux = dx / l, uz = dz / l;
    A.gx = ux * (A.r - 2.5) - uz * 6; A.gz = uz * (A.r - 2.5) + ux * 6;
    B.gx2 = -ux * (B.r - 2.5) - uz * 6; B.gz2 = -uz * (B.r - 2.5) + ux * 6;
    A.idx = i; B.idx = i + 1;
    gondola(W, A, B, ['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0', '#9c6ade', '#ff7d9c', '#3f7d74'][i]);
  }
  // little floating islets with a hut or a tree, between and around
  const R = rng(4242);
  for (let k = 0; k < 34; k++) {
    const x = R() * 820 - 60, z = (R() - .5) * 220, y = (R() - .5) * 50 - 5, r = 3 + R() * 5;
    if (ISLES.some((d) => Math.hypot(d.p[0] - x, d.p[2] - z) < d.r + r + 12)) continue;
    const I = mkIsle(W, Math.min(7, Math.max(0, Math.round(x / 105))), x, y, z, r, 9000 + k);
    base(I, { ground: I.pick(['#93c56e', '#a3d17a', '#9ccb6c']), dirt: '#b98a5e', rock: '#9c7462', lobes: 2 });
    const t = R();
    if (t < .4) tree(I, 0, 0, r / 4, I.pick(['round', 'pine', 'sakura']));
    else if (t < .7) bldg(I, 0, 0, r * .8, r * .7, r * .8, { pal: WALL_PASTEL, roof: 'gable', rh: r * .4 });
    else { I.add('cyl', 0, 2.5, 0, 1.4, 5, 1.4, '#c9ced6'); I.add('cone', 0, 5.6, 0, 1.8, 1.2, 1.8, '#c4563d'); }
    if (R() < .4) I.fall(R() * 6.28, 1.2, '#7fd0ea', 30);
  }
  // airship carrying a banner and a blimp
  const ship = new THREE.Group(); W.scene.add(ship);
  const hull = new THREE.Mesh(W.geos.sphere, W.mats.solid('#f6e4c6')); hull.scale.set(26, 8, 8); ship.add(hull);
  const fin = new THREE.Mesh(W.geos.prism, W.mats.solid('#c4563d')); fin.scale.set(6, 5, .4); fin.position.set(-12, 3, 0); ship.add(fin);
  const gnd = new THREE.Mesh(W.geos.box, W.mats.solid('#8a5a3a')); gnd.scale.set(7, 2, 3); gnd.position.y = -5; ship.add(gnd);
  const banner = signMesh('OPEN TO WORK', { w: 14, h: 2.6, bg: '#fff4e0', fg: '#c4563d', glow: false }); banner.position.set(0, 0, 4.2); ship.add(banner);
  const banner2 = signMesh('OPEN TO WORK', { w: 14, h: 2.6, bg: '#fff4e0', fg: '#c4563d', glow: false }); banner2.position.set(0, 0, -4.2); banner2.rotation.y = Math.PI; ship.add(banner2);
  const prop = new THREE.Group(); prop.position.x = -14; ship.add(prop);
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(W.geos.box, W.mats.solid('#6b4a35')); b.scale.set(.3, 5, .6); b.rotation.x = k * 2.09; prop.add(b); }
  W.agents.push({ isle: -1, f: (t) => { const u = (t * 3.2) % 1000; ship.position.set(-100 + u, 48 + Math.sin(t * .2) * 3, -70 + Math.sin(t * .05) * 20); prop.rotation.x = t * 8; } });
}
