import { THREE, rng, Dyn, Kit, signMesh } from './engine.js';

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
    W, idx, cx, cy, cz, r, R, lobes: [], kit: new Kit(), rivers: [], pools: [], roads: [], paths: [], decks: [], feet: [],
    rand: (a, b) => a + R() * (b - a),
    pick: (a) => a[Math.floor(R() * a.length)],
    chance: (p) => R() < p,
    q: (p) => R() < p * W.Q,
    add(type, x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0) { I.kit.add(type, cx + x, cy + y, cz + z, sx, sy, sz, color, ry, rx, rz); },
    inside(x, z, m = 2) { return x * x + z * z < (r - m) * (r - m); },
    frame(x, z, ry = 0, y0 = 0) {
      const c = Math.cos(ry), s = Math.sin(ry);
      return {
        add: (type, ox, oy, oz, sx, sy, sz, color, rry = 0, rx = 0, rz = 0) => I.add(type, x + ox * c + oz * s, y0 + oy, z - ox * s + oz * c, sx, sy, sz, color, ry + rry, rx, rz),
        pt: (ox, oz) => [x + ox * c + oz * s, z - ox * s + oz * c],
      };
    },
    agent(f) { W.agents.push({ isle: idx, f }); },
    sign(text, x, y, z, ry, opts = {}) {
      const m = signMesh(text, opts); m.position.set(cx + x, cy + y, cz + z); m.rotation.y = ry; W.scene.add(m); W.signs.push({ isle: idx, m });
      if (opts.stand) {
        // free-standing sign: two posts down to the ground and a small foot each
        const w = opts.w || 4, h = opts.h || 1.2, c = Math.cos(ry), sn = Math.sin(ry), bottom = y - h / 2, col = opts.post || '#3a2a22';
        for (const sd of [-1, 1]) { const px = x + sd * (w / 2 - .25) * c - .12 * sn, pz = z - sd * (w / 2 - .25) * sn - .12 * c; I.add('cyl', px, (y + h / 2) / 2, pz, .16, y + h / 2, .16, col); I.add('cyl', px, .08, pz, .5, .16, .5, col); }
        I.add('box', x - .1 * sn, bottom - .05, z - .1 * c, w + .1, .1, .12, col, ry);
        I.add('box', x - .06 * sn, y, z - .06 * c, w + .1, h + .1, .08, col, ry);
      }
      return m;
    },
    /* sign on a Blender model: v is the board's front centre in the model's own coordinates */
    signOn(p, v, text, opts) { const q = W.models.local(p, v); return I.sign(text, q.x - cx, q.y - cy, q.z - cz, p.ry, opts); },
    group(x, y, z) { const g = new THREE.Group(); g.position.set(cx + x, cy + y, cz + z); W.scene.add(g); return g; },
    mesh(geo, color, glow = false) { return new THREE.Mesh(W.geos[geo], glow ? W.mats.lit(color) : W.mats.solid(color)); },
    water(x, z, w, d, ry, color, walkable) { W.waters.rect(cx + x, cy, cz + z, w, d, ry, color); if (!walkable && w * d > 6) I.pools.push({ x, z, hw: w / 2, hd: d / 2, ry }); },
    /* walking rules: water and buildings are blocked unless a bridge or pier deck covers the spot */
    inRect(R2, x, z, m = 0) { const c = Math.cos(R2.ry || 0), sn = Math.sin(R2.ry || 0), dx = x - R2.x, dz = z - R2.z, u = dx * c - dz * sn, v = dx * sn + dz * c; return Math.abs(u) <= R2.hw + m && Math.abs(v) <= R2.hd + m; },
    deckY(x, z) { let y = 0; for (const d of I.decks) if (I.inRect(d, x, z)) y = Math.max(y, d.y); return y; },
    inWater(x, z) { for (const rv of I.rivers) for (let i = 0; i < rv.pts.length - 1; i++) if (distSeg(x, z, rv.pts[i], rv.pts[i + 1]) < rv.w / 2 + .5) return true; for (const p of I.pools) if (I.inRect(p, x, z, .4)) return true; return false; },
    blocked(x, z) { if (I.deckY(x, z) > 0) return false; if (I.inWater(x, z)) return true; for (const f of I.feet) if (I.inRect(f, x, z, .2)) return true; return !I.inside(x, z, 1.2); },
    foot(x, z, w, d, ry = 0) { I.feet.push({ x, z, hw: w / 2, hd: d / 2, ry }); },
    fall(a, w, color, h = 70) { W.waters.fall(cx + Math.cos(a) * (r + .16), cy + .17, cz + Math.sin(a) * (r + .16), w, h, -a - Math.PI / 2, color); },
    dyn(name, color) { return W.dyn.alloc(name, color); },
  };
  return I;
}

/* ---------- shared builders ---------- */
function base(I, o) {
  const { r } = I;
  I.add('cyl', 0, -2.45, 0, 2 * r, 4.4, 2 * r, o.dirt);
  I.add('cyl', 0, -.2, 0, 2 * r + .3, .4, 2 * r + .3, o.ground);
  I.add('rock', 0, -4.4 - r * .7, 0, 2 * r * 1.02, r * 1.4, 2 * r * 1.02, o.rock, I.R() * 6);
  for (let k = 0; k < 7; k++) {
    const a = I.rand(0, 6.28), d = r * I.rand(.25, .7), s = r * I.rand(.22, .45);
    I.add('rock', Math.cos(a) * d, -4.4 - s * .5 - I.rand(0, r * .4), Math.sin(a) * d, s * 1.6, s * 1.5, s * 1.6, o.rock2 || o.rock, I.rand(0, 6));
  }
  for (let k = 0; k < (o.lobes || 4); k++) {
    let a = (k / (o.lobes || 4)) * 6.28 + I.rand(-.4, .4); const d = r * I.rand(.82, .98), lr = r * I.rand(.22, .34);
    // keep lobes away from where rivers pour off the edge
    const near = (b) => (o.exits || []).some((e) => Math.abs(Math.atan2(Math.sin(b - e), Math.cos(b - e))) < lr / r + .2);
    for (let t = 0; t < 12 && near(a); t++) a += .25;
    if (near(a)) continue;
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

function road(I, a, b, w, color, y = .1) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  I.roads.push([a, b, w]);
  // a tiny unique height step per strip, so crossing or overlapping strips never flicker (z-fighting)
  I.layerK = ((I.layerK || 0) + 1) % 14; y += I.layerK * .007;
  I.add('box', (a[0] + b[0]) / 2, y / 2, (a[1] + b[1]) / 2, len + w * .5, y, w, color, Math.atan2(-dz, dx));
}

function river(I, pts, w, color, bank, o = {}) {
  // ends that reach the rim are snapped to the edge and pour off it as a waterfall of the same width
  pts = pts.map((p) => p.slice());
  const ends = [];
  for (const i of [0, pts.length - 1]) { const p = pts[i], d = Math.hypot(p[0], p[1]); if (d > I.r - 3) { const a = Math.atan2(p[1], p[0]); p[0] = Math.cos(a) * (I.r - .1); p[1] = Math.sin(a) * (I.r - .1); ends.push(a); } }
  I.rivers.push({ pts, w });
  const edge = bank || '#b8aa90';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const ry = Math.atan2(-dz, dx), first = i === 0, last = i === pts.length - 2;
    const ext = (first && ends.length && Math.hypot(a[0], a[1]) > I.r - .5 ? 0 : w * .3) + (last && Math.hypot(b[0], b[1]) > I.r - .5 ? 0 : w * .3);
    const shift = ((last && Math.hypot(b[0], b[1]) > I.r - .5 ? 0 : w * .15) - (first && Math.hypot(a[0], a[1]) > I.r - .5 ? 0 : w * .15)) * 0;
    I.water((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len + ext + shift, w, ry, color, true);
    // dark channel bed under the water, stone banks either side
    const F = I.frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ry);
    F.add('box', 0, .04, 0, len + ext, .08, w + .1, o.bed || '#2f5f73');
    F.add('box', 0, .2, w / 2 + .28, len + w * .2, .36, .56, edge);
    F.add('box', 0, .2, -w / 2 - .28, len + w * .2, .36, .56, edge);
  }
  for (const a of ends) I.fall(a, w, o.fall || '#9adcf0');
}

/* bridges wherever a road or a walking path crosses a river */
function autoBridges(I) {
  const lines = [...I.roads.map(([a, b, w]) => [a, b, Math.max(2.6, w)]).sort((p, q) => q[2] - p[2]), ...I.paths.map((p) => p.map((q, i) => [q, p[i + 1], 2.6]).slice(0, -1)).flat()];
  const made = [];
  for (const rv of I.rivers) for (let i = 0; i < rv.pts.length - 1; i++) {
    const A = rv.pts[i], B = rv.pts[i + 1];
    for (const [P, Q, bw] of lines) {
      const hit = segHit(A, B, P, Q); if (!hit) continue;
      if (Math.hypot(hit[0], hit[1]) > I.r - 1.8 || made.some((m) => Math.hypot(m[0] - hit[0], m[1] - hit[1]) < 4)) continue;
      made.push(hit);
      const dx = Q[0] - P[0], dz = Q[1] - P[1], ry = Math.atan2(-dz, dx), L = rv.w + 2.4, col = I.bridgeColor || '#a0764e';
      const F = I.frame(hit[0], hit[1], ry);
      F.add('box', 0, .5, 0, L, .24, bw, col);
      for (const sd of [-1, 1]) {
        F.add('box', sd * (L / 2 + .5), .3, 0, 1.2, .2, bw, col, 0, 0, sd * .35);
        F.add('box', 0, 1.15, sd * (bw / 2 - .08), L, .12, .12, col);
        for (let k = -1; k <= 1; k++) F.add('box', k * L / 2.4, .85, sd * (bw / 2 - .08), .14, .6, .14, col);
      }
      I.decks.push({ x: hit[0], z: hit[1], hw: L / 2 + 1, hd: bw / 2, ry, y: .62 });
    }
  }
}
function rectsOverlap(I, a, b, m = 0) {
  const corners = (q) => { const c = Math.cos(q.ry || 0), sn = Math.sin(q.ry || 0); return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([u, v]) => [q.x + u * q.hw * c + v * q.hd * sn, q.z - u * q.hw * sn + v * q.hd * c]); };
  return corners(a).some(([x, z]) => I.inRect(b, x, z, m)) || corners(b).some(([x, z]) => I.inRect(a, x, z, m));
}
function segHit(a, b, c, d) {
  const r1x = b[0] - a[0], r1z = b[1] - a[1], r2x = d[0] - c[0], r2z = d[1] - c[1], den = r1x * r2z - r1z * r2x;
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c[0] - a[0]) * r2z - (c[1] - a[1]) * r2x) / den, u = ((c[0] - a[0]) * r1z - (c[1] - a[1]) * r1x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return [a[0] + r1x * t, a[1] + r1z * t];
}

/* a pole from the ground up to a hanging point, unless the point is on a building */
function anchor(I, p, col = '#3a2a22', lamp = null) {
  const x = p[0] - I.cx, y = p[1] - I.cy, z = p[2] - I.cz;
  if (I.feet.some((f) => I.inRect(f, x, z, .6))) return;
  I.add('cyl', x, y / 2, z, .2, y + .1, .2, col);
  I.add('cyl', x, .12, z, .55, .24, .55, col);
  if (lamp) { I.add('box', x, y + .35, z, .5, .6, .5, col); I.add('g:box', x, y + .35, z, .42, .5, .42, lamp); I.add('pyr', x, y + .8, z, .7, .35, .7, col); }
  else I.add('sphere', x, y + .1, z, .32, .32, .32, col);
}

function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
}
function nearPath(pts, x, z, d) { for (let i = 0; i < pts.length - 1; i++) if (distSeg(x, z, pts[i], pts[i + 1]) < d) return true; return false; }

const KITS = {
  fantasy: ['Cottage_A', 'Cottage_B', 'Cottage_C', 'Cottage_D'],
  japan: ['Machiya_A', 'Machiya_B', 'Machiya_C'],
  cyber: ['CyberTower_A', 'CyberTower_B', 'CyberTower_C'],
  shop: ['Shophouse_A', 'Shophouse_B', 'Shophouse_C', 'Shophouse_D'],
  gothic: ['Gothic_A', 'Gothic_B', 'Gothic_C'],
  medieval: ['GuildHouse_A', 'GuildHouse_B', 'GuildHouse_C', 'GuildHouse_D'],
  suburb: ['Suburb_A', 'Suburb_B', 'Suburb_C', 'Suburb_A', 'Suburb_B', 'Apartment'],
  coast: ['Coast_A', 'Coast_B', 'Coast_C'],
};
const HAS = (I, n) => { const M = MOD(I); return !!(M && M.has && M.has(n)); };
function bldg(I, x, z, w, d, h, o = {}) {
  const K = o.kit && KITS[o.kit], M = MOD(I);
  if (!(K && M && M.has && M.has(K[0]))) I.foot(x, z, w, d, o.ry || 0);
  if (K && M && M.has && M.has(K[0])) {
    // Blender-made building for this world, fitted to the plot
    const name = I.pick(K), ry = o.ry || 0, y0 = o.y0 || 0, F = I.frame(x, z, ry, y0), dm = M.dims(name);
    I.foot(x, z, w, d, ry);
    let H;
    if (o.kit === 'cyber') { H = h + (o.upper ? o.upper.h : 0); M.add(name, I.cx + x, I.cy + y0, I.cz + z, 1, ry, { box: [w * 1.05, H * 1.15, d * 1.05] }); H *= 1.15 * .8; }
    else { const size = Math.min(w, d) * ({ japan: 1.25, gothic: 1.2, medieval: 1.15, suburb: 1.15, coast: 1.2 }[o.kit] || 1.12); M.add(name, I.cx + x, I.cy + y0, I.cz + z, size, ry, { fit: 'w' }); H = dm.y * size / Math.max(dm.x, dm.z) * .72; }
    return { F, H, w, d, ry };
  }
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

function treeProc(I, x, z, s = 1, kind = 'round', y = 0) {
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

function bench(I, x, z, ry) { const M = MOD(I); if (M) { M.add('bench', I.cx + x, I.cy, I.cz + z, 1.9, ry + Math.PI, { fit: 'w', fb: () => benchProc(I, x, z, ry) }); return; } benchProc(I, x, z, ry); }
function benchProc(I, x, z, ry) { const F = I.frame(x, z, ry); F.add('box', 0, .5, 0, 1.6, .12, .5, '#8a5a3a'); F.add('box', 0, .85, -.22, 1.6, .5, .08, '#8a5a3a'); F.add('box', -.6, .25, 0, .1, .5, .4, '#3d3a45'); F.add('box', .6, .25, 0, .1, .5, .4, '#3d3a45'); }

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
    I.kit.add('box', (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, len + .02, t, t, color, Math.atan2(-dz, dx), 0, Math.atan2(dy, h));
  }
  return pts;
}

function lanterns(I, a, b, sag, n, pal = ['#ffc46b', '#ff7a5c', '#ffd98a']) {
  const pts = cable(I, a, b, sag, '#3a2a22', .05, 8);
  anchor(I, a, '#4a3a32', pal[0]); anchor(I, b, '#4a3a32', pal[0]);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), z = a[2] + (b[2] - a[2]) * u;
    I.kit.add('g:sphere', x, y - .3, z, .38, .45, .38, I.pick(pal));
  }
  return pts;
}

function laundry(I, a, b) {
  cable(I, a, b, .4, '#e8e8e8', .04, 4);
  anchor(I, a, '#8a8a8a'); anchor(I, b, '#8a8a8a');
  for (let i = 1; i < 5; i++) {
    const u = i / 5;
    I.kit.add('box', a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - .4 * 4 * u * (1 - u) - .35, a[2] + (b[2] - a[2]) * u, .5, .6, .05, I.pick(['#ffffff', '#9fd3e6', '#f7c6d3', '#f5d38a', '#c4563d']), Math.atan2(-(b[2] - a[2]), b[0] - a[0]));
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

/* ---------- CC0 model placements (KayKit, Quaternius) with procedural fallbacks ---------- */
const MOD = (I) => I.W.models;
const TREES = { round: ['CommonTree_3', 'CommonTree_5'], sakura: ['CommonTree_3', 'CommonTree_5'], autumn: ['CommonTree_5', 'CommonTree_3'], pine: ['Pine_1'] };
const TINTS = { round: ['#a8e070', '#96d65e', '#b5e87a', '#8fd468'], sakura: ['#ffc2d4', '#ffb0c8', '#ffd0de', '#ffb8cc'], autumn: ['#ffb84a', '#f59a45', '#ffc85a'], pine: ['#6fb57a', '#7cc287'] };
const GREENS = ['#b2e47a', '#a3dc6c', '#c0ec86', '#98d468'];
function tree(I, x, z, s = 1, kind = 'round', y = 0) {
  const M = MOD(I);
  if (!M || !TREES[kind]) return treeProc(I, x, z, s, kind, y);
  M.add(I.pick(TREES[kind]), I.cx + x, I.cy + y, I.cz + z, (kind === 'pine' ? 7.6 : 6.6) * s, I.rand(0, 6.28), { tint: I.pick(TINTS[kind]), fb: () => treeProc(I, x, z, s, kind, y) });
}
const FLORA = {
  green: [['Bush_Common', 1.6, 2.4], ['Bush_Common_Flowers', 1.5, 2.2], ['Flower_3_Group', .7, 1.1], ['Flower_4_Group', .7, 1.1], ['Grass_Common_Short', .5, .9], ['Grass_Wispy_Tall', .8, 1.3], ['Fern_1', .9, 1.4], ['Plant_1', .9, 1.4], ['Clover_1', .3, .5], ['Rock_Medium_1', .8, 1.6], ['Rock_Medium_2', .8, 1.6], ['Mushroom_Common', .4, .7]],
  edge: [['Grass_Common_Short', .5, .9], ['Grass_Wispy_Tall', .8, 1.3], ['Flower_3_Group', .6, 1], ['Flower_4_Group', .6, 1], ['Rock_Medium_3', .6, 1.2], ['Pebble_Round_1', .3, .5], ['Clover_1', .3, .5]],
  neon: [['Prop_Crate', .9, 1.3], ['Prop_Barrel1', 1, 1.4], ['trash_A', .8, 1.1], ['dumpster', 1.2, 1.5], ['box_A', .6, .9]],
};
function flora(I, x, z, y = 0, n = 6, rad = 2.5, set = 'green') {
  const M = MOD(I); if (!M) return;
  const list = FLORA[set];
  for (let k = 0; k < Math.max(1, Math.round(n * I.W.Q)); k++) {
    const [nm, a, b] = I.pick(list), ang = I.rand(0, 6.28), d = Math.sqrt(I.rand(0, 1)) * rad;
    // plants never go on roads, in water, inside plots or over the main edge
    const px = x + Math.cos(ang) * d, pz = z + Math.sin(ang) * d;
    if (I.feet.some((f) => I.inRect(f, px, pz, .3)) || I.inWater(px, pz) || I.roads.some(([p, q, rw]) => distSeg(px, pz, p, q) < rw / 2 + .3) || (I.plazas || []).some((p2) => I.inRect(p2, px, pz, .3)) || I.paths.some((p2) => nearPath(p2, px, pz, 1.6)) || (y > -.1 && !I.inside(px, pz, 1.2)) || (y < -.1 && I.inside(px, pz, -.3))) continue;
    const pl = M.add(nm, I.cx + x + Math.cos(ang) * d, I.cy + y, I.cz + z + Math.sin(ang) * d, I.rand(a, b), I.rand(0, 6.28), { tint: I.pick(GREENS) });
    // now that its real size is known, drop it if its spread reaches a road, plaza or plot
    if (M.parts[nm]) { const rr = Math.max(...M.half(pl)); if (I.roads.some(([p, q, rw]) => distSeg(px, pz, p, q) < rw / 2 + rr) || I.rivers.some((rv) => rv.pts.some((q0, i) => i < rv.pts.length - 1 && distSeg(px, pz, q0, rv.pts[i + 1]) < rv.w / 2 + .5 + rr)) || I.pools.some((p2) => I.inRect(p2, px, pz, rr)) || (I.plazas || []).some((p2) => I.inRect(p2, px, pz, rr)) || I.feet.some((f) => I.inRect(f, px, pz, rr * .6))) M.list.pop(); }
  }
}
function prop(I, nm, x, z, size, ry = 0, y = 0, fit = 'h') { const M = MOD(I); if (M) M.add(nm, I.cx + x, I.cy + y, I.cz + z, size, ry, { fit }); }
function streetProps(I, lines, names, per, off = 1.9) {
  for (const [a, b] of lines) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    for (let k = 0; k < Math.round(per * I.W.Q); k++) {
      const u = I.rand(.1, .9), s = I.chance(.5) ? 1 : -1, x = a[0] + dx * u - dz / l * off * s, z = a[1] + dz * u + dx / l * off * s;
      if (!I.inside(x, z, 2.5)) continue;
      const [nm, sz] = I.pick(names); prop(I, nm, x, z, sz, Math.atan2(dx, dz) + (s > 0 ? 0 : Math.PI));
    }
  }
}
function sampler(pts) {
  const segs = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push([pts[i], pts[i + 1], L, l]); L += l; }
  return { L, at(d) { d = ((d % L) + L) % L; let s = segs[0]; for (const g of segs) if (d >= g[2] && d <= g[2] + g[3]) { s = g; break; } const u = (d - s[2]) / (s[3] || 1); return [s[0][0] + (s[1][0] - s[0][0]) * u, s[0][1] + (s[1][1] - s[0][1]) * u, s[1][0] - s[0][0], s[1][1] - s[0][1]]; } };
}
/* animated KayKit adventurers */
function adventurer(I, file, o = {}) {
  const M = MOD(I); if (!M) return;
  if (I.W.Q < 1 && I.chance(.5)) return;
  const anims = o.anims || ['Walking_A', 'Idle_A'];
  const a = M.actor(file, { isle: I.idx, size: o.size || 2.5, anims });
  const y = o.y || 0;
  if (o.path) {
    const S = sampler(o.path), d0 = I.rand(0, S.L), sp = (o.speed || 1.3) * (o.dir || (I.chance(.5) ? 1 : -1));
    I.paths.push(o.path);
    a.update = (obj, t, dt, play) => { const [x, z, dx, dz] = S.at(d0 + sp * t), sg = Math.sign(sp); obj.position.set(I.cx + x, I.cy + y + I.deckY(x, z), I.cz + z); obj.rotation.y = Math.atan2(dx * sg, dz * sg); play(anims[0]); };
  } else if (o.rect) {
    const r = o.rect, ok0 = o.ok || (() => true), ok = (x, z) => ok0(x, z) && !I.blocked(x, z);
    const rp = () => { for (let i = 0; i < 20; i++) { const x = I.rand(r[0], r[2]), z = I.rand(r[1], r[3]); if (ok(x, z)) return [x, z]; } return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };
    let p = rp(), tg = rp(), wait = I.rand(0, 4), face = 0; const sp = o.speed || 1.1;
    a.update = (obj, t, dt, play) => {
      const dx = tg[0] - p[0], dz = tg[1] - p[1], d = Math.hypot(dx, dz);
      if (wait > 0) { wait -= dt; play(anims[1] || anims[0]); }
      else if (d < .2) { tg = rp(); wait = I.rand(1, 5); }
      else { const m = Math.min(d, sp * dt), nx = p[0] + dx / d * m, nz = p[1] + dz / d * m; if (I.blocked(nx, nz) && !I.blocked(p[0], p[1])) { tg = rp(); wait = I.rand(.5, 2); } else { p[0] = nx; p[1] = nz; face = Math.atan2(dx, dz); play(anims[0]); } }
      obj.position.set(I.cx + p[0], I.cy + y + I.deckY(p[0], p[1]), I.cz + p[1]); obj.rotation.y = face;
    };
  } else {
    a.update = (obj, t, dt, play) => { obj.position.set(I.cx + o.at[0], I.cy + y, I.cz + o.at[1]); obj.rotation.y = o.face || 0; play(anims[0]); };
  }
}
const HEROES = ['Knight.glb', 'Barbarian.glb', 'Mage.glb', 'Ranger.glb', 'Rogue.glb', 'Rogue_Hooded.glb'];

/* ---------- moving things ---------- */
function person(I, colors = {}) {
  const G = I.W.geos;
  if (G.toyBody) {
    // rounded toy figure: peg body, big head, hair or cap, dot eyes
    const body = I.dyn('toyBody', colors.body || (colors.outfit === 'police' ? '#26365e' : colors.outfit === 'detective' ? I.pick(['#9a7a52', '#8a6a48', '#7a6a5a']) : colors.outfit === 'citizen' ? I.pick(['#3a3f4a', '#4a3a3a', '#2f3a40', '#5a4a3a', '#4a4458']) : I.pick(CLOTHES)));
    const head = I.dyn('toyHead', I.pick(SKIN));
    const style = I.R();
    const fit = colors.outfit;
    const hair = fit === 'police' ? I.dyn('toyCap', '#1c2848') : fit === 'detective' ? I.dyn('toyHair', '#2b2320') : I.dyn(style < .45 ? 'toyHair' : style < .8 ? 'toyBun' : 'toyCap', style < .8 ? (colors.hair || I.pick(HAIR)) : I.pick(CLOTHES));
    // a detective wears a long trench coat and a hat; police wear navy
    const coat = fit === 'detective' ? I.dyn('cyl', '#8a6a48') : null, brim = fit === 'detective' ? I.dyn('cyl', '#2f2925') : null, crown = fit === 'detective' ? I.dyn('cyl', '#2f2925') : null, band = fit === 'detective' ? I.dyn('cyl', '#6b2a2a') : null;
    const eyes = I.dyn('toyEyes', '#2b2320');
    const um = colors.umbrella ? I.dyn('cone', colors.umbrella) : null;
    const S = I.rand(1.75, 2.05), me = { isle: I.idx, x: 0, y: 0, z: 0, static: !!colors.static, boat: !!colors.boat };
    (I.W.people = I.W.people || []).push(me);
    return (x, y, z, bob, ry = 0) => {
      me.x = x; me.y = y; me.z = z;
      const r = ry + Math.PI / 2, sway = bob * .9;
      Dyn.set(body, x, y + bob, z, S, S, S, r, 0, sway);
      Dyn.set(head, x, y + bob, z, S, S, S, r, 0, sway);
      Dyn.set(hair, x, y + bob, z, S, S, S, r, 0, sway);
      Dyn.set(eyes, x, y + bob, z, S, S, S, r, 0, sway);
      if (um) Dyn.set(um, x, y + S * 1.25 + bob, z, 1.5 * S, .45 * S, 1.5 * S);
      if (coat) { Dyn.set(coat, x, y + bob + .2 * S, z, .52 * S, .4 * S, .4 * S, r); Dyn.set(brim, x, y + bob + .9 * S, z, .62 * S, .03 * S, .62 * S); Dyn.set(crown, x, y + bob + .99 * S, z, .36 * S, .17 * S, .36 * S); Dyn.set(band, x, y + bob + .935 * S, z, .37 * S, .04 * S, .37 * S); }
    };
  }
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
  I.paths.push(pts);
  n = Math.max(1, Math.round(n * I.W.Q));
  for (let k = 0; k < n; k++) {
    const d0 = I.rand(0, L), sp = I.rand(.7, 1.4) * (o.speed || 1) * (I.chance(.5) ? 1 : -1), lat = o.lane ? (I.chance(.5) ? 1 : -1) * I.rand(o.lane[0], o.lane[1]) : I.rand(-(o.spread || 1), o.spread || 1), ph = I.rand(0, 6);
    const draw = o.kind === 'dog' ? dog(I) : person(I, { outfit: typeof o.outfit === 'function' ? o.outfit() : o.outfit, umbrella: o.umbrella && I.chance(.6) ? I.pick(['#ff5c8a', '#2ec4b6', '#ffd166', '#f6e4c6', '#5e7ea0']) : null });
    const yb = o.y || 0;
    I.agent((t) => {
      let d = ((d0 + sp * t) % L + L) % L;
      let s = segs[0];
      for (const g of segs) { if (d >= g[2] && d <= g[2] + g[3]) { s = g; break; } }
      const u = (d - s[2]) / (s[3] || 1), a = s[0], b = s[1];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = s[3] || 1;
      let x = a[0] + dx * u - dz / l * lat, z = a[1] + dz * u + dx / l * lat;
      // step back onto the path line if the side offset would put them in water or a wall
      if (I.blocked(x, z)) { x = a[0] + dx * u; z = a[1] + dz * u; }
      const heading = Math.atan2(-dz * Math.sign(sp), dx * Math.sign(sp));
      draw(I.cx + x, I.cy + yb + I.deckY(x, z), I.cz + z, Math.abs(Math.sin(t * 7 * Math.abs(sp) + ph)) * .1, heading);
    });
  }
}

function wanderers(I, rect, n, o = {}) {
  n = Math.max(1, Math.round(n * I.W.Q));
  for (let k = 0; k < n; k++) {
    const draw = o.kind === 'slime' ? slime(I) : o.kind === 'pigeon' ? pigeon(I) : person(I, { outfit: typeof o.outfit === 'function' ? o.outfit() : o.outfit, umbrella: o.umbrella && I.chance(.5) ? I.pick(['#ff5c8a', '#2ec4b6', '#ffd166', '#7cf0ff']) : null });
    const ok0 = o.ok || (() => true), ok = (x, z) => ok0(x, z) && (o.y || o.free || !I.blocked(x, z));
    const rp = () => { for (let i = 0; i < 20; i++) { const x = I.rand(rect[0], rect[2]), z = I.rand(rect[1], rect[3]); if (ok(x, z)) return [x, z]; } return [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2]; };
    let p = rp(), tg = rp(), wait = I.rand(0, 3), ph = I.rand(0, 6); const sp = I.rand(.6, 1.2) * (o.speed || 1);
    let walking = 0;
    I.agent((t, dt) => {
      const dx = tg[0] - p[0], dz = tg[1] - p[1], d = Math.hypot(dx, dz);
      if (wait > 0) { wait -= dt; walking = 0; }
      else if (d < .2) { tg = rp(); wait = I.rand(.5, 4); }
      else {
        const m = Math.min(d, sp * dt), nx = p[0] + dx / d * m, nz = p[1] + dz / d * m;
        if (!o.y && !o.free && I.blocked(nx, nz) && !I.blocked(p[0], p[1])) { tg = rp(); wait = I.rand(.3, 1.5); }
        else { p[0] = nx; p[1] = nz; walking = 1; }
      }
      draw(I.cx + p[0], I.cy + (o.y || 0) + (o.y ? 0 : I.deckY(p[0], p[1])), I.cz + p[1], walking * Math.abs(Math.sin(t * 8 + ph)) * .1, Math.atan2(-dz, dx), t + ph, walking);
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
  I.W.__lastLines = lines;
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


/* ================= town toolkit: street-first layout with built-in rules ================= */
// a model placed with its footprint recorded, so nothing else lands on it
function placeM(I, name, x, z, size, ry, o = {}) {
  if (!HAS(I, name)) return null;
  const M = MOD(I), p = M.add(name, I.cx + x, I.cy + (o.y || 0), I.cz + z, size, ry, o);
  if (o.foot !== false) { const [hw, hd] = M.half(p); I.foot(x, z, hw * 2 + (o.pad || 0), hd * 2 + (o.pad || 0), ry); }
  return p;
}
// a street: pavement first, the carriageway on top
function streetW(I, a, b, w, pave, top) { road(I, a, b, w + 3, pave, .1); if (top) road(I, a, b, w, top, .2); }
function ringPts(rr, n = 36, a0 = 0, a1 = 6.2832) { const p = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return p; }
function streetPath(I, pts, w, pave, top) { for (let k = 0; k < pts.length - 1; k++) streetW(I, pts[k], pts[k + 1], w, pave, top); }
// is a point on any street, path or open plaza (with a margin)
function onStreet(I, x, z, m = 0) {
  if (I.roads.some(([a, b, w]) => distSeg(x, z, a, b) < w / 2 + m)) return true;
  return (I.plazas || []).some((p) => I.inRect(p, x, z, m));
}
function plaza(I, x, z, w, d, color, ry = 0) { I.plazaK = ((I.plazaK || 0) + 1) % 6; const h = .12 + I.plazaK * .009; I.add('box', x, h / 2, z, w, h, d, color, ry); (I.plazas = I.plazas || []).push({ x, z, hw: w / 2, hd: d / 2, ry }); }
// a house from a kit, only if its whole plot is free: no overlap, no street, no water, inside the island
function houseAt(I, kit, x, z, ry, size, o = {}) {
  const half = o.half || size / 2, hw = o.hw || half, hd = o.hd || half;
  if (!I.inside(x, z, Math.max(hw, hd) + (o.edge || 1.5))) return null;
  const cand = { x, z, hw, hd, ry };
  if (I.feet.some((f) => rectsOverlap(I, f, cand, -.15))) return null;
  const c = Math.cos(ry), sn = Math.sin(ry);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const px = x + u * hw * c + v * hd * sn, pz = z - u * hw * sn + v * hd * c;
    if (onStreet(I, px, pz, .2) || I.inWater(px, pz)) return null;
  }
  const p = o.place ? o.place(x, z, ry) : placeM(I, I.pick(KITS[kit]), x, z, size, ry, { fit: 'w' });
  if (!p) return null;
  if (o.front) o.front(I.frame(x, z, ry), hd);
  return p;
}
// a row of houses along a straight street side, facing the street
function rowAlong(I, kit, a, b, off, step, size, o = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const ry = Math.atan2(-nx * Math.sign(off), -nz * Math.sign(off));
  const out = [];
  // slide along the street: place where the plot fits, otherwise try a little further
  const half = o.hw || o.half || size / 2;
  for (let t = half; t < L - half * .5;) { const x = a[0] + ux * t + nx * off, z = a[1] + uz * t + nz * off, p = houseAt(I, kit, x, z, ry, size, o); if (p) { out.push(p); t += step; } else t += .5; }
  return out;
}
function rowRing(I, kit, rr, step, size, facingIn, o = {}) {
  const out = [];
  for (let a = o.a0 || 0; a < (o.a1 || 6.283);) { const x = Math.cos(a) * rr, z = Math.sin(a) * rr, p = houseAt(I, kit, x, z, facingIn ? Math.atan2(-x, -z) : Math.atan2(x, z), size, o); if (p) { out.push(p); a += step / rr; } else a += .5 / rr; }
  return out;
}
// may a decoration go here: on the island, off streets and walking routes, out of water and plots
function freeSpot(I, x, z, m = .8, pathGap = 3.2) {
  return I.inside(x, z, 2.2) && !onStreet(I, x, z, m) && !I.inWater(x, z) && !I.feet.some((f) => I.inRect(f, x, z, m)) && !I.paths.some((p) => nearPath(p, x, z, pathGap));
}
function greenery(I, n, kinds, rIn, rOut, scale = [.85, 1.15], m = 2.2) {
  for (let k = 0; k < n; k++) { const a = I.rand(0, 6.28), d = I.rand(rIn, rOut), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, m)) { tree(I, x, z, I.rand(scale[0], scale[1]), I.pick(kinds)); I.foot(x, z, 1.4, 1.4, 0); } }
}
function edgePlants(I, n, rIn) {
  for (let k = 0; k < n; k++) { const a = I.rand(0, 6.28), d = I.rand(rIn, I.r - 1.5), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, .6)) { flora(I, x, z, 0, 1, .2, 'edge'); I.foot(x, z, .8, .8, 0); } }
}
function shoreline(I, exits = [], cols = ['#a89c90', '#9c9086', '#b4aa9e']) {
  for (let a = 0; a < 6.283; a += .09) {
    if (exits.some((e) => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e))) < .12)) continue;
    const rr = I.r - I.rand(.2, 1.1), x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (onStreet(I, x, z, .5)) continue;
    I.add('rock', x, .25, z, I.rand(.9, 1.6), I.rand(.6, 1.1), I.rand(.9, 1.5), I.pick(cols), I.rand(0, 6), Math.PI);
  }
}
function lobeTrees(I, kind = 'round') { for (const l of I.lobes) if (!I.feet.some((f) => I.inRect(f, l.x, l.z, 1.5))) tree(I, l.x, l.z, 1.0, kind, l.y); }

/* =================== ISLANDS =================== */

/* 0. Departure: a fantasy town that grew around a sky station. Laid out street-first:
   plaza with a fountain in front of the station, a main street running south, a cross street,
   terraced rows of cottages facing the streets, a raised garden, a stream with bridges, and a rocky shore. */
function isleStation(W, I) {
  const M = MOD(I), has = (n) => HAS(I, n);
  const R = I.r;
  base(I, { ground: '#93c56e', ground2: '#a3d17a', dirt: '#b98a5e', rock: '#9c7462', rock2: '#8a6a5a', lobes: 6, exits: [Math.atan2(-35, -10), Math.atan2(35, -13)] });
  I.bridgeColor = '#a0764e';
  const PAVE = '#d9cdb6', COBBLE = '#c2ad8c', STONE = '#b9b2a6';
  const place = (name, x, z, size, ry, o = {}) => { if (!has(name)) return null; const p = M.add(name, I.cx + x, I.cy + (o.y || 0), I.cz + z, size, ry, o); if (o.foot !== false) { const [hw, hd] = M.half(p); I.foot(x, z, hw * 2, hd * 2, ry); } return p; };

  // ---- stream (west side), ends pour off the edge ----
  const stream = [[-10, -35], [-12, -22], [-16, -10], [-14, 4], [-17, 18], [-13, 35]];
  river(I, stream, 3, '#4fa8c8', '#c9b9a0');
  const nearStream = (x, z, d) => nearPath(stream, x, z, d);

  // ---- plaza and streets (pavement first, cobbles on top) ----
  const PX0 = -10, PX1 = 15, PZ0 = -7.4, PZ1 = 7;
  I.add('box', (PX0 + PX1) / 2, .06, (PZ0 + PZ1) / 2, PX1 - PX0, .12, PZ1 - PZ0, PAVE);
  I.pools.length; // plaza is walkable
  const street = (a, b, w) => { road(I, a, b, w + 3, PAVE, .1); road(I, a, b, w, COBBLE, .14); };
  street([2, PZ1], [2, R - 1.5], 4);           // main street, south
  const CX = Math.sqrt(25 * 25 - 18 * 18);
  street([-R + 6, -2], [PX0, -2], 3);          // lane from the plaza west to the gondola
  const RR = 25, ring = []; for (let k = 0; k <= 36; k++) { const a = k / 36 * 6.283; ring.push([Math.cos(a) * RR, Math.sin(a) * RR]); }
  for (let k = 0; k < 36; k++) street(ring[k], ring[k + 1], 3.5);   // ring road around the town
  const onStreet = (x, z, m = 0) => Math.abs(Math.hypot(x, z) - RR) < 3.25 + m || (Math.abs(x - 2) < 3.5 + m && z > PZ1 - 1 && z < R) ||  (Math.abs(z + 2) < 3 + m && x < PX0 + 1 && x > -R + 5) || (x > PX0 - m && x < PX1 + m && z > PZ0 - m && z < PZ1 + m);

  // ---- sky station on the north side of the plaza ----
  const st = place('SkyStation', 2, -14.2, 24, 0, { fit: 'w' });
  if (st) I.signOn(st, [0, 5.45, 4.83], 'DEPARTURES', { w: 5.5, h: .8, bg: '#2b2f3a', fg: '#ffd98a' });
  place('Fountain', 2, -.5, 5.6, 0, { fit: 'w' });
  for (const [x, z, ry] of [[-6.5, -.5, Math.PI / 2], [10.5, -.5, -Math.PI / 2], [2, 5.6, Math.PI], [-6.5, 4.5, Math.PI / 2], [10.5, 4.5, -Math.PI / 2]]) place('Bench', x, z, 1.9, ry, { fit: 'w' });
  for (const [x, z] of [[PX0 + 1.2, PZ0 + 1], [PX1 - 1.2, PZ0 + 1], [PX0 + 1.2, PZ1 - 1], [PX1 - 1.2, PZ1 - 1]]) place('Planter', x, z, 1.8, 0, { fit: 'w' });
  for (const [x, nm] of [[-6.2, 'Stall_Red'], [10.2, 'Stall_Teal']]) place(nm, x, PZ1 - 1.3, 3.4, Math.PI, { fit: 'w' });
  for (const [x, z] of [[-7.5, -4.5], [11.5, -4.5]]) { I.add('cyl', x, .35, z, 2.2, .7, 2.2, STONE); tree(I, x, z, .9, 'round', .7); I.foot(x, z, 2.2, 2.2, 0); }
  place('Signpost', 5.9, 10.5, 2.8, .4);
  for (let k = -3; k <= 3; k++) place('Fence', 2 + k * 2, R - 1.4, 2, 0, { fit: 'w' });

  // ---- gondola tower west of the stream, cable leaving towards the far peaks ----
  const gt = place('GondolaTower', -31.2, -8.6, 15, Math.PI / 2);
  if (gt) {
    const top = M.local(gt, [0, 9.5, 1.0]), A = [top.x - I.cx, top.y - I.cy, top.z - I.cz], B = [-160, 66, -110];
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], h = Math.hypot(dx, dz), L = Math.hypot(h, dy);
    I.add('box', (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, L, .12, .12, '#3a2a22', Math.atan2(-dz, dx), 0, Math.atan2(dy, h));
    const cabs = [0, 1].map(() => M.add('GondolaCabin', 0, -999, 0, 3.4, 0, { dyn: true })), yaw = Math.atan2(-dz, dx) + Math.PI / 2;
    I.agent((t) => cabs.forEach((p, k) => { const u = .5 - .5 * Math.cos(t * .05 + k * Math.PI), f = .04 + u * .9; M.move(p, I.cx + A[0] + dx * f, I.cy + A[1] + dy * f - 3.4, I.cz + A[2] + dz * f, yaw); }));
    adventurer(I, 'Mage.glb', { at: [-29.2, -4.6], face: Math.PI, anims: ['Idle_B'] });
    adventurer(I, 'Knight.glb', { at: [-30.8, -4.6], face: Math.PI, anims: ['Idle_A'] });
  }

  // ---- raised garden terrace (east) with a well, trees and benches, stairs down to the plaza ----
  const TX = 32.2, TZ = -3, TR = 3.6, TH = .6;
  I.add('cyl', TX, TH / 2, TZ, TR * 2, TH, TR * 2, '#a8a196');
  I.add('cyl', TX, TH + .05, TZ, TR * 2 - .5, .1, TR * 2 - .5, '#9fd07a');
  for (let k = 0; k < 2; k++) I.add('box', TX - TR - .3 + k * .45, .15 + k * .15, TZ, .5, .3 + k * .3, 2.2, STONE);
  I.decks.push({ x: TX, z: TZ, hw: TR - .6, hd: TR - .6, ry: 0, y: TH + .1 });
  I.foot(TX, TZ, TR * 2, TR * 2, 0);
  place('Well', TX, TZ, 2.4, .5, { fit: 'w', y: TH + .1 });
  for (const [a, d] of [[.6, 2.6], [5.6, 2.6]]) tree(I, TX + Math.cos(a) * d, TZ + Math.sin(a) * d, 1.0, a > 3 ? 'sakura' : 'round', TH + .1);
  place('Bench', TX + 1.4, TZ + 2.4, 1.9, Math.PI + .5, { fit: 'w', y: TH + .1 });
  wanderers(I, [TX - 3, TZ - 3, TX + 3, TZ + 3], 2, { y: TH + .1, ok: (x, z) => Math.hypot(x - TX, z - TZ) < TR - .9 && Math.hypot(x - TX, z - TZ) > 1.7 });

  // ---- cottages in rows facing the streets, each with a step and a small hedge garden ----
  const COT = KITS.fantasy, CW = 5.2;
  const cottage = (x, z, ry) => {
    if (!I.inside(x, z, 4.5) || nearStream(x, z, 5.6) || onStreet(x, z, 1.2)) return false;
    const cand = { x, z, hw: 2.6, hd: 2.6, ry };
    if (I.feet.some((f) => rectsOverlap(I, f, cand, -.15))) return false;
    const p = place(I.pick(COT), x, z, 5.0, ry, { fit: 'w' }); if (!p) return false;
    const F = I.frame(x, z, ry);
    F.add('box', 0, .12, 2.95, 1.5, .24, .7, STONE);                                  // front step
    for (const sd of [-1, 1]) F.add('box', sd * 1.6, .32, 3.05, 1.5, .64, .45, '#5f9a4a'); // hedge either side of the path
    if (I.chance(.35)) F.add('box', sd2(I) * 1.6, .78, 3.05, .3, .3, .3, I.pick(['#ff8fb0', '#ffd166', '#f2a541']));
    return true;
  };
  const sd2 = (I2) => (I2.chance(.5) ? 1 : -1);
  // outer ring row (faces in) and inner ring row (faces out), then the two streets inside the ring
  for (let a = 0; a < 6.283; a += CW / 30.6) { const x = Math.cos(a) * 30.6, z = Math.sin(a) * 30.6; cottage(x, z, Math.atan2(-x, -z)); }
  for (let a = 0; a < 6.283; a += CW / 19.4) { const x = Math.cos(a) * 19.4, z = Math.sin(a) * 19.4; cottage(x, z, Math.atan2(x, z)); }
  for (let z = PZ1 + 3.5; z < RR; z += CW) { cottage(2 - 7.2, z, Math.PI / 2); cottage(2 + 7.2, z, -Math.PI / 2); }

  // north-west lane row and a few cottages beside the station
  for (let x = -24; x < -10; x += CW) cottage(x, -9.2, 0);

  // ---- street lamps along the pavements ----
  for (let z = PZ1 + 3; z < R - 3; z += 8) for (const sd of [-1, 1]) if (Math.abs(Math.hypot(2 + sd * 3.4, z) - 25) > 4) place('LampPost', 2 + sd * 3.4, z, 4.4, 0);
  
  for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283 + .09, x = Math.cos(a) * (RR + 3.2), z = Math.sin(a) * (RR + 3.2); if (!nearStream(x, z, 3.5) && !I.feet.some((f) => I.inRect(f, x, z, .3))) place('LampPost', x, z, 4.4, 0); }
  for (const [x, z] of [[PX0 + .6, PZ1 - .6], [PX1 - .6, PZ1 - .6], [PX0 + .6, PZ0 + 2.5], [PX1 - .6, PZ0 + 2.5]]) place('LampPost', x, z, 4.4, 0);

  // ---- rocky shoreline and edge plants, never on streets, water or plots ----
  for (let a = 0; a < 6.283; a += .09) {
    if ((I.lobes.length && false) || [Math.atan2(-35, -10), Math.atan2(35, -13)].some((e) => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e))) < .12)) continue;
    const rr = R - I.rand(.2, 1.1), x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (onStreet(x, z, .5)) continue;
    I.add('rock', x, .25, z, I.rand(.9, 1.6), I.rand(.6, 1.1), I.rand(.9, 1.5), I.pick(['#a89c90', '#9c9086', '#b4aa9e']), I.rand(0, 6), Math.PI);
  }
  const free = (x, z, m = .8) => I.inside(x, z, 2.2) && !I.paths.some((p) => nearPath(p, x, z, 3.6)) && !onStreet(x, z, m) && !I.inWater(x, z) && !nearStream(x, z, 3) && !I.feet.some((f) => I.inRect(f, x, z, m)) && Math.hypot(x - TX, z - TZ) > TR + .8;
  // trees in the backyards behind the rows and around the station
  for (let k = 0; k < 140; k++) { const a = I.rand(0, 6.28), d = I.rand(8, R - 3), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, 2.2)) { tree(I, x, z, I.rand(.85, 1.15), I.chance(.25) ? 'pine' : I.chance(.2) ? 'sakura' : 'round'); I.foot(x, z, 1.4, 1.4, 0); } }
  for (let k = 0; k < 90; k++) { const a = I.rand(0, 6.28), d = I.rand(R - 6, R - 1.5), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, .6)) { flora(I, x, z, 0, 1, .2, 'edge'); I.foot(x, z, .8, .8, 0); } }
  for (const l of I.lobes) { if (!I.feet.some((f) => I.inRect(f, l.x, l.z, 1.5))) tree(I, l.x, l.z, 1.0, 'round', l.y); }

  // ---- people: on pavements, around the plaza, through the garden; adventurers set off ----
  pathWalkers(I, [[2, PZ1 + .5], [2, R - 3]], 9, { lane: [2.2, 2.9] });
  pathWalkers(I, ring, 14, { lane: [1.95, 2.7] });
  pathWalkers(I, [[-R + 8, -2], [PX0 + .5, -2]], 3, { lane: [.4, 1.2] });
  wanderers(I, [PX0 + 1, PZ0 + 1, PX1 - 1, PZ1 - 1], 16, { ok: (x, z) => Math.hypot(x - 2, z + .5) > 3.6 });
  pathWalkers(I, [[PX0 + 2, PZ1 - .5], [PX1 - 2, PZ1 - .5]], 2, { kind: 'dog', lane: [0, .3] });
  wanderers(I, [PX0 + 1, PZ0 + 1, PX1 - 1, PZ0 + 4], 6, { kind: 'pigeon', speed: .6, free: true });
  for (let k = 0; k < 4; k++) adventurer(I, HEROES[k], { path: [[2 + (k % 2 ? 2.7 : -2.7), R - 4], [2 + (k % 2 ? 2.7 : -2.7), PZ1 + 1]], speed: 1.2, dir: 1 });
  cat(I, 5.5, .1, 9.5, 1); cat(I, -4, .7, -8.6, 2);
  birds(I, 12, 34, 16);
}

/* 1. Training ground: a Japanese mountain training town. Dojo on a stone platform, an approach
   path through a torii, a shopping street of machiya, training yard and boxing ring, a football
   pitch, koi pond with a red bridge, a hill with a summit path, and a jogging loop. */
function isleDojo(W, I) {
  const R = I.r, M = MOD(I);
  const EXIT = .05;
  base(I, { ground: '#8fbf62', ground2: '#9ccb6c', dirt: '#a8805a', rock: '#8c7262', lobes: 6, exits: [EXIT] });
  I.bridgeColor = '#d8483a';
  const GRAVEL = '#d9d0bf', STONE = '#c9c2b4', DIRT = '#cbb38f';
  // jogging loop near the edge, laid first so nothing is built on it
  const LOOP = ringPts(R - 2.9, 56);
  streetPath(I, LOOP, 1.6, DIRT, null);

  // ---- hill with a stone path to the summit flag (north-east) ----
  const HX = 15.5, HZ = -21, HR = 7, HH = 7;
  I.add('cone', HX, HH / 2, HZ, HR * 2, HH, HR * 1.8, '#7fae55');
  I.add('cone', HX, HH * .78, HZ, HR * .8, HH * .44, HR * .72, '#a3b5a0');
  I.add('cyl', HX, HH + .9, HZ, .12, 3, .12, '#3d3a45'); I.add('box', HX + .7, HH + 1.9, HZ, 1.4, .8, .05, '#c4563d');
  for (let k = 0; k < 22; k++) {
    const u = k / 21, a = 2.2 + u * 4.4, rho = .97 - u * .8, dx = Math.cos(a) * rho * HR, dz = Math.sin(a) * rho * HR * .9;
    I.add('cyl', HX + dx, HH * (1 - rho) - .05, HZ + dz, 1.4, .34, 1.1, k % 2 ? '#d6ccb8' : '#c9bea8', -a);
  }
  I.foot(HX, HZ, HR * 1.6, HR * 1.45, 0);

  // ---- koi pond with a red bridge, stream to the east edge ----
  const PX = 16, PZ = -4;
  I.water(PX, PZ, 8, 6, 0, '#4fa8c4');
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; I.add('sphere', PX + Math.cos(a) * 4.4, .2, PZ + Math.sin(a) * 3.4, 1, .5, .9, '#b8b0a2'); }
  fishPond(I, PX, PZ, 2.8, 9, ['#f2a541', '#ffffff', '#e86f4a', '#f6e4c6']);
  river(I, [[PX + 4, PZ + .5], [R, Math.tan(EXIT) * R]], 2.2, '#4fa8c4', '#b8b0a2');
  { const B = I.frame(PX, PZ, Math.PI / 2); B.add('box', 0, .7, 0, 1.6, .2, 6.6, '#d8483a'); B.add('box', .75, 1.2, 0, .1, .7, 6.6, '#d8483a'); B.add('box', -.75, 1.2, 0, .1, .7, 6.6, '#d8483a'); I.decks.push({ x: PX, z: PZ, hw: .8, hd: 3.3, ry: Math.PI / 2, y: .8 }); }
  for (let k = 0; k < 4; k++) { const a = k * 1.57 + .8, x = PX + Math.cos(a) * 5.6, z = PZ + Math.sin(a) * 4.4; I.add('box', x, .5, z, .8, 1, .8, '#a8a29a'); I.add('g:box', x, 1.25, z, .6, .5, .6, '#ffd98a'); I.add('pyr', x, 1.8, z, 1.2, .6, 1.2, '#8a8a8a'); I.foot(x, z, 1, 1, 0); }
  for (let k = 0; k < 4; k++) { const d = I.dyn('sphere', '#ffffff'), hd = I.dyn('sphere', '#3f7d5a'), ph = k * 1.5; I.agent((t) => { const a = ph + t * .25, x = PX + Math.cos(a) * 2.4, z = PZ + Math.sin(a) * 1.6; Dyn.set(d, I.cx + x, I.cy + .25, I.cz + z, .6, .4, .45); Dyn.set(hd, I.cx + x + Math.cos(a + 1.6) * .3, I.cy + .55, I.cz + z + Math.sin(a + 1.6) * .3, .3, .3, .3); }); }
  I.foot(PX, PZ, 10, 8, 0);

  // ---- dojo on its stone platform, gravel yard in front, approach path south through the torii ----
  plaza(I, 0, -5, 22, 7, GRAVEL);
  const dj = placeM(I, 'Dojo', 0, -14.5, 17, 0, { fit: 'w' });
  if (dj) I.signOn(dj, [0, 5.0, 4.33], 'DOJO', { w: 3.1, h: .8, bg: '#c9a06a', fg: '#3a2418', glow: false });
  streetW(I, [0, -1.5], [0, R - 1.5], 3.2, STONE, null);
  placeM(I, 'Torii', 0, 27, 6.3, 0, { foot: false });
  for (const sx of [-4.5, 4.5]) { I.add('box', sx, .6, -2.2, .8, 1.2, .8, '#a8a29a'); I.add('g:box', sx, 1.45, -2.2, .6, .5, .6, '#ffd98a'); I.add('pyr', sx, 2.05, -2.2, 1.3, .7, 1.3, '#8a8a8a'); I.foot(sx, -2.2, 1, 1, 0); }

  // ---- training yard and boxing ring (west), football pitch (south-west) ----
  const TYX = -17, TYZ = -21;
  plaza(I, TYX, TYZ, 13, 9, DIRT);
  const ring = placeM(I, 'BoxingRing', TYX - 2.5, TYZ - 1.5, 6.4, 0, { fit: 'w' });
  for (let k = 0; k < 3; k++) { const x = TYX + 2 + k * 2.2, z = TYZ + 3.2; I.add('cyl', x, 1.2, z, .5, 2.4, .5, '#a0764e'); I.add('box', x, 1.7, z, 1.6, .2, .2, '#a0764e'); I.add('sphere', x, 2.6, z, .7, .7, .7, '#a0764e'); I.foot(x, z, 1.8, 1, 0); }
  I.add('box', TYX + 3.5, 3.4, TYZ - 2.5, 5, .3, .3, '#6b4a35'); for (const x of [TYX + 1, TYX + 6]) { I.add('cyl', x, 1.7, TYZ - 2.5, .3, 3.4, .3, '#6b4a35'); I.foot(x, TYZ - 2.5, .6, .6, 0); }
  for (const x of [TYX + 2.4, TYX + 4.6]) { I.add('cyl', x, 2.6, TYZ - 2.5, .04, 1.4, .04, '#2b2320'); I.add('cyl', x, 1.6, TYZ - 2.5, .8, 1.6, .8, '#c4563d'); I.foot(x, TYZ - 2.5, 1, 1, 0); }
  if (ring) for (const sd of [-1, 1]) { const p = person(I, { body: sd > 0 ? '#c4563d' : '#2e8c86' }); I.agent((t) => p(I.cx + TYX - 2.5 + sd * (1 + Math.sin(t * 2) * .4), I.cy + 1.16 * 1.07, I.cz + TYZ - 1.5 + Math.cos(t * 1.3) * .5, Math.abs(Math.sin(t * 6 + sd)) * .12, sd > 0 ? Math.PI : 0)); }
  const FX = -22, FZ = -6.5, FW = 9, FL = 13;
  I.add('box', FX, .08, FZ, FW, .16, FL, '#6fbf4e', 0);
  { const F = I.frame(FX, FZ, 0); F.add('box', 0, .17, 0, FW - .6, .02, .12, '#ffffff'); F.add('cyl', 0, .17, 0, 2.4, .02, 2.4, '#ffffff'); for (const sd of [-1, 1]) { F.add('box', 0, .17, sd * (FL / 2 - .3), FW - .6, .02, .12, '#ffffff'); F.add('box', 0, 1.2, sd * (FL / 2 - .2), 3, .12, .12, '#ffffff'); for (const gx of [-1.5, 1.5]) F.add('box', gx, .6, sd * (FL / 2 - .2), .12, 1.2, .12, '#ffffff'); } }
  (I.plazas = I.plazas || []).push({ x: FX, z: FZ, hw: FW / 2, hd: FL / 2, ry: 0 });
  { const ball = I.dyn('sphere', '#ffffff'), F = I.frame(FX, FZ, 0);
    wanderers(I, [FX - 6, FZ - 6, FX + 6, FZ + 6], 8, { speed: 1.8, ok: (x, z) => I.inRect({ x: FX, z: FZ, hw: FW / 2 - .6, hd: FL / 2 - .6, ry: 0 }, x, z) });
    I.agent((t) => { const [x, z] = F.pt(Math.sin(t * .9) * 3, Math.cos(t * .7) * 5); Dyn.set(ball, I.cx + x, I.cy + .3 + Math.abs(Math.sin(t * 3)) * .5, I.cz + z, .4, .4, .4); }); }


  // ---- shopping street of machiya, east-west, lanterns strung between the rows ----
  const SZ = 12, SX = Math.sqrt((R - 7) * (R - 7) - SZ * SZ);
  streetW(I, [-SX, SZ], [SX, SZ], 3.2, STONE, '#b9b09f');
  const LANES = [-14, 14].map((lx) => [lx, SZ + 3.1, Math.sqrt((R - 4.5) ** 2 - lx * lx)]);
  for (const [lx, z0, z1] of LANES) streetW(I, [lx, z0], [lx, z1], 2.6, STONE, null);
  const step = (I2, F, half) => { F.add('box', 0, .12, half + .35, 1.3, .24, .6, '#a8a29a'); };
  const north = rowAlong(I, 'japan', [-SX, SZ], [SX, SZ], -6.1, 5.0, 5.4, { half: 2.42, front: (F, half) => step(I, F, half) });
  const south = rowAlong(I, 'japan', [-SX, SZ], [SX, SZ], 6.1, 5.0, 5.4, { half: 2.42, front: (F, half) => step(I, F, half) });
  for (const [lx, z0, z1] of LANES) {
    rowAlong(I, 'japan', [lx, z0], [lx, z1], -5.5, 5.0, 5.4, { half: 2.42, front: (F, half) => step(I, F, half) });
    rowAlong(I, 'japan', [lx, z0], [lx, z1], 5.5, 5.0, 5.4, { half: 2.42, front: (F, half) => step(I, F, half) });
    pathWalkers(I, [[lx, z0], [lx, z1]], 2, { lane: [1.6, 2.2] });
  }
  // a ring of houses facing the village path round the edge
  rowRing(I, 'japan', R - 2.9 - 2.3 - 3.3, 5.0, 5.4, false, { half: 2.42, front: (F, half) => step(I, F, half) });
  for (let k = 0; k < Math.min(north.length, south.length); k += 2) {
    const a = north[k], b = south[k];
    lanterns(I, [a.x, I.cy + 4.0, a.z + 2.8], [b.x, I.cy + 4.0, b.z - 2.8], .5, 5, ['#ffc46b', '#ff7a5c', '#ffffff']);
  }

  // ---- greenery: sakura round the dojo and pond, pines up the hill, trees in back gardens ----
  for (const [x, z] of [[-10, -9], [10, -9], [-12, -18], [11, -21], [10, 4], [20, 5], [-5, 20], [5, 20]]) if (freeSpot(I, x, z, 1.6, 2.4)) { tree(I, x, z, 1.15, 'sakura'); petals(I, x, z, 3, 8); I.foot(x, z, 1.4, 1.4, 0); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28, x = HX + Math.cos(a) * (HR + 1.2), z = HZ + Math.sin(a) * (HR + 1); if (freeSpot(I, x, z, 1.2, 2.4)) { tree(I, x, z, 1, 'pine'); I.foot(x, z, 1.4, 1.4, 0); } }
  greenery(I, 320, ['round', 'pine', 'sakura'], 6, R - 3);
  edgePlants(I, 80, R - 7);
  lobeTrees(I, 'pine');
  shoreline(I, [EXIT]);

  // ---- people: the shopping street, the approach, the dojo yard, joggers on the loop ----
  pathWalkers(I, [[-SX, SZ], [SX, SZ]], 8, { lane: [1.9, 2.6] });
  pathWalkers(I, [[0, -1], [0, R - 3]], 4, { lane: [1.9, 2.5] });
  wanderers(I, [-10, -8, 10, -2.5], 6);
  pathWalkers(I, LOOP, 5, { speed: 2.2, lane: [0, .5] });
  for (const f of ['Barbarian.glb', 'Knight.glb', 'Rogue.glb']) adventurer(I, f, { path: LOOP, speed: 3.2, dir: 1, anims: ['Running_A'] });
  wanderers(I, [TYX - 5, TYZ - 3, TYX + 5, TYZ + 3], 3, { kind: 'pigeon', free: true });
  wanderers(I, [TYX + 1, TYZ - 1, TYX + 6, TYZ + 2], 3);
  cat(I, 3, .1, 6, 1); birds(I, 10, 34, 18);
}

/* 2. Pasar malam: a canal town at dusk. Shophouse street to the north, the canal with promenades and
   boats, and the night market south of it: stall aisles under lantern strings, the Snapsi booth,
   a Ferris wheel and a food court. */
function isleMarket(W, I) {
  const R = I.r, M = MOD(I);
  const canal = [[-R, -2], [-14, -1], [0, -3], [14, -1], [R, -2]];
  const EX = [Math.atan2(-2, -R), Math.atan2(-2, R)];
  base(I, { ground: '#a9c47a', ground2: '#9ccb6c', dirt: '#b98a5e', rock: '#9c7462', lobes: 6, exits: EX });
  I.bridgeColor = '#c4563d';
  const PAVE = '#cdb89c', TILE = '#bda58a', ASPH = '#8f8478';

  // ---- canal with promenades on both banks ----
  river(I, canal, 4, '#3f8fb0', '#b8a88f');
  for (let i = 0; i < canal.length - 1; i++) for (const sd of [-1, 1]) {
    const [a, b] = [canal[i], canal[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L * sd * 4.2, nz = dx / L * sd * 4.2;
    const A = [a[0] + nx, a[1] + nz], B = [b[0] + nx, b[1] + nz]; if (Math.hypot(...A) > R - 2 || Math.hypot(...B) > R - 2) { const cut = (P) => { const d = Math.hypot(...P); return d > R - 2.5 ? [P[0] * (R - 2.5) / d, P[1] * (R - 2.5) / d] : P; }; road(I, cut(A), cut(B), 2.6, PAVE, .1); }
    else road(I, A, B, 2.6, PAVE, .1);
  }
  // ---- streets: main street north-south over the canal, two footbridge lanes, the shophouse street ----
  streetW(I, [0, -R + 3], [0, 8], 4, PAVE, ASPH);
  for (const x of [-17, 17]) road(I, [x, -9], [x, 5], 2.6, PAVE, .1);
  const NZ = -20, NX = Math.sqrt((R - 3) ** 2 - NZ * NZ);
  streetW(I, [-NX, NZ], [NX, NZ], 4, PAVE, ASPH);

  // ---- the night market square (south) ----
  // a round market square south of the canal
  const MX = 4, MZ = 21, MR = 14;
  I.add('cyl', MX, .06, MZ, MR * 2, .12, MR * 2, TILE);
  for (const [ox, oz, w, d2] of [[0, 0, MR * 1.42, MR * 1.42], [0, 0, MR * 1.9, MR * .9], [0, 0, MR * .9, MR * 1.9]]) (I.plazas = I.plazas || []).push({ x: MX + ox, z: MZ + oz, hw: w / 2, hd: d2 / 2, ry: 0 });
  // Ferris wheel (west of the square)
  const fx = -21, fz = 17, k = 1.05;
  const fb = placeM(I, 'Ferris_Base', fx, fz, 10 * k, 0, { pad: 1.2 });
  if (fb) {
    const hub = M.local(fb, [0, 9, 0]), wheel = M.spawn('Ferris_Wheel', k);
    if (wheel) { const g = I.group(hub.x - I.cx, hub.y - I.cy, hub.z - I.cz); g.add(wheel); spin(I, wheel, 'z', .12); }
    const cabs = []; for (let c = 0; c < 12; c++) cabs.push(M.add('Ferris_Cabin', I.cx + fx, I.cy + 9, I.cz + fz, 1.85 * k, 0, { dyn: true }));
    I.agent((t) => cabs.forEach((p, c) => { const a = t * .12 + c / 12 * 6.283; M.move(p, hub.x + Math.cos(a) * 8 * k, hub.y + Math.sin(a) * 8 * k - 1.85 * k, hub.z, 0); }));
  }
  // Snapsi booth at the front of the square, with its queue
  const bx = 5, bz = 31.4, bs = 4.2 / 3.85;
  const pb = placeM(I, 'PhotoBooth', bx, bz, 4.2, 0, { pad: .6 });
  if (pb) {
    I.signOn(pb, [0, 3.35, 1.28], 'SNAPSI', { w: 2.3 * bs, h: .7 * bs, bg: '#fff4e0', fg: '#e2573a', glow: false });
    const strip = I.dyn('box', '#ffffff');
    I.agent((t) => { const u = (t * .22) % 1, q = M.local(pb, [1.75, 1.2 - u * .23, .66 + u * .45]); Dyn.set(strip, q.x, q.y, q.z, .32 * bs, .02, .1 + u * .7); });
    for (let j = 0; j < 4; j++) { const qx = bx - .3 + Math.max(0, j - 1) * 1.1, qz = bz - 3.2 - Math.min(j, 1) * 1.1, p = person(I, { static: true }), ph = j; I.agent((t) => p(I.cx + qx + Math.sin(t * .3 + ph) * .1, I.cy, I.cz + qz, Math.abs(Math.sin(t * 2 + ph)) * .04, Math.PI / 2)); I.foot(qx, qz, .8, .8, 0); }
  }
  // entrance gate from the main street
  I.sign('PASAR MALAM', 0, 5.6, 8.2, 0, { w: 7.5, h: 1.4, bg: '#c4563d', fg: '#fff4e0', glow: true, stand: true, post: '#5a3a2a' });
  // stall aisles: stalls face each other across an aisle, lanterns strung along it
  const kinds = ['Stall_Red', 'Stall_Teal', 'Stall_Yellow'], AISLES = [16, 25], aisleLines = [];
  for (const az of AISLES) {
    const xs = [];
    for (let x = MX - 11.7; x <= MX + 2; x += 3.9) {
      if (Math.hypot(x - MX, az - MZ) > MR - 2.4) continue;
      for (const sd of [-1, 1]) {
        const z = az + sd * 3.1, ry = sd < 0 ? 0 : Math.PI;
        if (I.feet.some((f) => I.inRect(f, x, z, 1.8))) continue;
        if (I.q(.16)) { placeM(I, 'SatayCart', x, z, 2.7, ry, { fit: 'w' }); smoke(I, x - .3, 2.2, z, 3, '#efe6dc', 2.6); }
        else placeM(I, I.pick(kinds), x, z, 3.4, ry, { fit: 'w' });
        xs.push(x);
      }
    }
    const x0 = Math.min(...xs) - 2.2, x1 = Math.max(...xs) + 2.2;
    for (const sd of [-1, 1]) lanterns(I, [I.cx + x0, I.cy + 3.7, I.cz + az + sd * 1.7], [I.cx + x1, I.cy + 3.7, I.cz + az + sd * 1.7], .7, Math.round((x1 - x0) / 1.3));
    aisleLines.push([[x0, az], [x1, az]]);
  }
  // food court (east): tables with umbrellas
  for (let tx = MX + 5.5; tx <= MX + 12; tx += 4.2) for (let tz = MZ - 9; tz <= MZ + 9; tz += 4.2) {
    if (Math.hypot(tx - MX, tz - MZ) > MR - 2 || I.feet.some((f) => I.inRect(f, tx, tz, 2))) continue;
    I.add('cyl', tx, .5, tz, 1.4, .1, 1.4, '#f6e4c6'); I.add('cyl', tx, .25, tz, .15, .5, .15, '#5a4a40');
    I.add('cyl', tx, 1.4, tz, .08, 2, .08, '#5a4a40'); I.add('cone', tx, 2.5, tz, 2.6, .7, 2.6, I.pick(['#c4563d', '#2e8c86', '#f2a541', '#ff7d9c']));
    for (const a of [0, 2.1, 4.2]) I.add('cyl', tx + Math.cos(a) * 1.1, .25, tz + Math.sin(a) * 1.1, .5, .5, .5, '#8a5a3a');
    I.foot(tx, tz, 3, 3, 0);
  }

  // ---- shophouses: both sides of the north street, and facing the square from the south edge ----
  const SHW = 2.45, SHD = 4.15, shopFront = (F, hd) => { F.add('box', 0, .1, hd + .25, 4.6, .2, .5, '#b8a88f'); };
  const shops = [
    ...rowAlong(I, 'shop', [-NX, NZ], [NX, NZ], -(3.5 + SHD + .2), 4.95, 8.3, { hw: SHW, hd: SHD, front: shopFront }),
    ...rowAlong(I, 'shop', [-NX, NZ], [NX, NZ], 3.5 + SHD + .2, 4.95, 8.3, { hw: SHW, hd: SHD, front: shopFront }),
  ];
  const txt = ['SATE', 'TEH TARIK', 'KOPI', 'NASI LEMAK', 'ROTI', 'CENDOL', 'KUEH', 'AIS KACANG'];
  shops.forEach((sh, j) => { if (j % 2 === 0) I.signOn(sh, [0, 3.18, 5.12], txt[(j / 2) % txt.length], { w: 3.3, h: .5, bg: '#2a2448', fg: I.pick(NEON) }); });
  // lantern strings across the north street, tied to the shophouse fronts
  const nS = shops.filter((p) => p.z - I.cz < NZ), sS = shops.filter((p) => Math.abs(p.z - I.cz - NZ) < 9 && p.z - I.cz > NZ);
  for (let j = 0; j < Math.min(nS.length, sS.length); j += 2) lanterns(I, [nS[j].x, I.cy + 5.2, nS[j].z + 4.4], [sS[j].x, I.cy + 5.2, sS[j].z - 4.4], .6, 6);

  // ---- lamps along the promenades and the main street ----
  for (let x = -26; x <= 26; x += 8) for (const sd of [-1, 1]) { const z = -2 + sd * 5.7; if (I.inside(x, z, 3) && !onStreet(I, x, z, -.5) && !I.feet.some((f) => I.inRect(f, x, z, .4))) placeM(I, 'LampPost', x, z, 4.4, 0); }
  for (let z = -R + 6; z < -6; z += 7) for (const sd of [-1, 1]) if (Math.abs(z - NZ) > 4) placeM(I, 'LampPost', sd * 3.4, z, 4.4, 0);

  // ---- boats on the canal turn round before the ends ----
  for (let j = 0; j < 3; j++) {
    const b = I.dyn('box', '#8a5a3a'), l = I.dyn('g:sphere', '#ffc46b'), p = person(I, { static: true, boat: true }), ph = j * 2.1;
    I.agent((t) => {
      const u = Math.sin(t * .05 + ph) * (R - 9), sgn = Math.cos(t * .05 + ph) > 0 ? 1 : -1; let z = -2;
      for (let i = 0; i < canal.length - 1; i++) if (u >= canal[i][0] && u <= canal[i + 1][0]) { const f = (u - canal[i][0]) / (canal[i + 1][0] - canal[i][0]); z = canal[i][1] + (canal[i + 1][1] - canal[i][1]) * f; }
      const bob = Math.sin(t * 2 + j) * .06, zz = z + (j - 1) * .9;
      Dyn.set(b, I.cx + u, I.cy + .3 + bob, I.cz + zz, 3, .4, 1.2); Dyn.set(l, I.cx + u + 1.1 * sgn, I.cy + 1.2 + bob, I.cz + zz, .4, .5, .4); p(I.cx + u - .4 * sgn, I.cy + .5, I.cz + zz, bob, sgn > 0 ? 0 : Math.PI);
    });
  }

  // ---- greenery: a tree belt round the south edge, plus fill ----
  for (let a = .2; a < 2.95; a += .13) { const d = R - 4.2 + (I.q(.5) ? 1.4 : 0), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, 1.3)) { tree(I, x, z, I.rand(.9, 1.2), I.pick(['round', 'round', 'pine'])); I.foot(x, z, 1.4, 1.4, 0); } }
  greenery(I, 120, ['round', 'round', 'pine'], 10, R - 3);
  edgePlants(I, 60, R - 6);
  lobeTrees(I);
  shoreline(I, EX);

  // ---- people ----
  pathWalkers(I, [[-NX, NZ], [NX, NZ]], 10, { lane: [2.2, 3.1] });
  pathWalkers(I, [[0, -R + 4], [0, 7]], 5, { lane: [2.2, 3.1] });
  for (const sd of [-1, 1]) pathWalkers(I, [[-R + 5, -2 + sd * 4.2], [R - 5, -2 + sd * 4.2]], 4, { lane: [0, .8] });
  for (const L of aisleLines) pathWalkers(I, L, 9, { lane: [0, 1.1], speed: .7 });
  for (const x of [-17, 17]) pathWalkers(I, [[x, -8], [x, 4]], 2, { lane: [0, .6] });
  wanderers(I, [MX - MR, MZ - MR, MX + MR, MZ + MR], 18, { ok: (x, z) => Math.hypot(x - MX, z - MZ) < MR - 1 });
  cat(I, 8, .1, -10, 1, '#f2a541');
  birds(I, 8, 34, 22);
}

/* 3. Neon district: AI. A street grid round the GPU tower plaza, tower rows facing the streets, cars on the ring, hover cars above the streets */
function isleNeon(W, I) {
  const R = I.r, M = MOD(I);
  base(I, { ground: '#55607f', ground2: '#5f6c8c', dirt: '#6f6a7a', rock: '#7a6a7a', rock2: '#6b5a6e', lobes: 6, vine: '#3f5a6e' });
  // underside pipes and vents (cyberpunk underbelly)
  for (let k = 0; k < 16; k++) { const a = I.rand(0, 6.28), d = I.rand(5, R - 3); I.add('cyl', Math.cos(a) * d, -6 - I.rand(0, 6), Math.sin(a) * d, .7, I.rand(4, 12), .7, '#8a8aa0'); if (I.chance(.5)) I.add('g:sphere', Math.cos(a) * d, -12 - I.rand(0, 3), Math.sin(a) * d, .8, .8, .8, I.pick(NEON)); }
  const PAVE = '#4c5778', ASPH = '#2b3248', TILE = '#3a4668';

  // ---- streets first: a ring of four streets round the plaza, and boulevards out to the edge ----
  const G = 17, PL = 12, edge = (c) => Math.sqrt((R - 2.5) ** 2 - c * c);
  for (const c of [-G, G]) { const e = edge(c); streetW(I, [c, -e], [c, e], 4, PAVE, ASPH); streetW(I, [-e, c], [e, c], 4, PAVE, ASPH); }
  for (const s of [-1, 1]) { streetW(I, [0, s * PL], [0, s * (R - 2.5)], 4, PAVE, ASPH); streetW(I, [s * PL, 0], [s * (R - 2.5), 0], 4, PAVE, ASPH); }
  // zebra crossings next to every junction of the ring
  const zebra = (x, z, alongX) => { for (let k = -3; k <= 3; k++) I.add('box', x + (alongX ? 0 : k * .55), .15, z + (alongX ? k * .55 : 0), alongX ? 1.3 : .3, .02, alongX ? .3 : 1.3, '#e8ecf4'); };
  for (const jx of [-G, 0, G]) for (const jz of [-G, 0, G]) {
    if (jx === 0 && jz === 0) continue;
    for (const s of [-1, 1]) { if (jx !== 0 || Math.abs(jz) === G) zebra(jx + s * 3.2, jz, true); if (jz !== 0 || Math.abs(jx) === G) zebra(jx, jz + s * 3.2, false); }
  }

  // ---- the plaza with the GPU tower ----
  plaza(I, 0, 0, PL * 2 + 3, PL * 2 + 3, TILE);
  for (let k = -3; k <= 3; k++) { I.add('g:box', k * 4, .13, 0, .08, .02, PL * 2 + 2, '#3fd8e8'); I.add('g:box', 0, .13, k * 4, PL * 2 + 2, .02, .08, '#3fd8e8'); }
  if (HAS(I, 'GPUTower')) {
    const gt = M.add('GPUTower', I.cx, I.cy, I.cz, 30.35, 0); I.foot(0, 0, 11, 11, 0);
    for (const cz of [15, 9]) for (const fx of [-1.6, 1.6]) {
      const q = M.local(gt, [fx, cz, 4.3]); const outer = I.group(q.x - I.cx, q.y - I.cy, q.z - I.cz);
      const fan = M.spawn('GPU_Fan'); if (fan) { outer.add(fan); spin(I, fan, 'z', cz > 10 ? 6 : 7); }
    }
    I.signOn(gt, [0, 4, 3.72], 'GPU 16 GB', { w: 5, h: .95, bg: '#1c2140', fg: '#7cf0ff' });
    I.signOn(gt, [0, 20, 3.72], 'LOCAL AI', { w: 5.2, h: 1.0, bg: '#1c2140', fg: '#2ec4b6' });
    I.sign('OLLAMA', 3.62, 12, 0, Math.PI / 2, { w: 1.4, h: 6, bg: '#1c2140', fg: '#ff5c8a', vertical: true });
    I.sign('16K', -3.62, 12, 0, -Math.PI / 2, { w: 1.4, h: 3.6, bg: '#1c2140', fg: '#ffd166', vertical: true });
  }
  const holo = I.group(0, 33, 0);
  for (let k = 0; k < 3; k++) { const h = I.mesh('ring', ['#7cf0ff', '#b388ff', '#2ec4b6'][k], true); h.scale.set(8 - k * 2, 8 - k * 2, 8 - k * 2); h.rotation.x = k * .7; holo.add(h); }
  I.agent((t) => { holo.rotation.y = t * .4; holo.rotation.z = Math.sin(t * .3) * .3; });
  // plaza furniture: vending machines on the north edge, ramen stall, benches, planters, lamps
  for (const x of [-9.6, -8.4, 8.4, 9.6]) { vending(I, x, -11.4, 0, I.pick(['#e8e8e8', '#c4563d', '#5e7ea0'])); I.foot(x, -11.4, 1.1, .9, 0); }
  stall(I, -9.2, 9.6, -Math.PI / 4, true); smoke(I, -9.2, 2.8, 9.6, 4); I.foot(-9.2, 9.6, 3, 3, -Math.PI / 4);
  for (const [x, z, ry] of [[-8.2, 0, Math.PI / 2], [8.2, 0, -Math.PI / 2], [0, 8.6, Math.PI], [0, -8.6, 0]]) placeM(I, 'Bench', x, z, 1.9, ry, { fit: 'w', pad: .3 });
  for (const [x, z] of [[9.8, 9.8], [9.8, -9.8], [-9.8, -9.8]]) { const p = placeM(I, 'Planter', x, z, 2.2, 0, { fit: 'w', pad: .3 }); if (p) tree(I, x, z, .7, 'round', .7); }
  for (const [x, z] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]) { lamp(I, x, z, (x > 0) === (z > 0) ? '#7cf0ff' : '#ff9ec0', 4); I.foot(x, z, .5, .5, 0); }

  // ---- tower rows facing every street (taller behind the plaza, lower toward the camera) ----
  const HW = 2.3, OFF = 2 + 1.5 + HW + .3, vtxt = ['RAMEN', 'GPU', 'NEMO', 'KAFE', 'BYTE', 'NODE', 'DATA', 'CHAT', 'BOT', 'VRAM', 'CUDA', 'TOKEN'];
  let sgn = 0;
  const tower = (x, z, ry) => {
    const d = Math.hypot(x, z), front = z > 6 ? .28 : z > -6 ? .6 : 1;
    const hmax = Math.max(8, (32 - (d - 14) * .55) * front), h = I.rand(hmax * .55, hmax);
    const up = I.chance(.4) ? { h: I.rand(2, 5), s: I.rand(.55, .8), color: I.pick(WALL_NEON) } : null;
    const w = HW * 2 - .1, dd = HW * 2 - .1;
    const b = bldg(I, x, z, w, dd, h, { kit: 'cyber', ry, pal: WALL_NEON, strips: true, litPal: ['#ffd98a', '#7cf0ff', '#ff9ec0', '#ffe9b0', '#b9a8ff'], upper: up, roof: 'flat', rim: '#3d4660', ac: true });
    // shop front glow and an awning high enough to walk under
    b.F.add('g:box', 0, 1.1, dd / 2 + .08, w * .6, 1, .05, I.pick(['#ffd98a', '#ff9ec0', '#7cf0ff']));
    b.F.add('box', 0, 2.7, dd / 2 + .4, w * .9, .08, .8, '#2b2f3a'); b.F.add('g:box', 0, 2.64, dd / 2 + .78, w * .9, .06, .04, I.pick(NEON));
    // blade sign beside the door, above head height
    if (sgn < vtxt.length && h > 9 && I.chance(.5)) { const [px, pz] = b.F.pt(w / 2 - .4, dd / 2 + .75); I.sign(vtxt[sgn++], px, I.rand(5, Math.min(h - 2, 10)), pz, ry + Math.PI / 2, { w: 1.1, h: 3.6, bg: '#1c2140', fg: I.pick(NEON), vertical: true }); }
    if (I.q(.3)) b.F.add('g:box', 0, I.rand(4, Math.max(5, h - 2)), dd / 2 + .06, w * .75, .45, .06, I.pick(NEON));
    if (I.q(.14)) prop(I, 'Prop_SatelliteDish', x, z, 2, I.rand(0, 6), b.H + .24);
    else if (I.q(.22)) { b.F.add('box', 0, b.H + 2.2, 0, w * .9, 3, .2, '#2b2f3a'); b.F.add('g:box', 0, b.H + 2.2, .12, w * .8, 2.6, .05, I.pick(NEON)); b.F.add('box', 0, b.H + .5, 0, .2, 1, .2, '#2b2f3a'); }
    return b;
  };
  const opt = { hw: HW, hd: HW, place: tower, edge: 1.2 };
  const lines = [];
  for (const c of [-G, G]) { const e = edge(c); lines.push([[c, -e], [c, e]], [[-e, c], [e, c]]); }
  for (const s of [-1, 1]) lines.push([[0, s * PL], [0, s * (R - 2.5)]], [[s * PL, 0], [s * (R - 2.5), 0]]);
  for (const [a, b] of lines) for (const sd of [-1, 1]) rowAlong(I, 'cyber', a, b, sd * OFF, HW * 2 + .5, HW * 2, opt);
  for (const l of I.lobes) if (!onStreet(I, l.x, l.z, 2.2) && !I.feet.some((f) => I.inRect(f, l.x, l.z, 2))) bldg(I, l.x, l.z, 3, 3, I.rand(4, 8), { kit: 'cyber', pal: WALL_NEON, strips: true, y0: l.y });

  // ---- street lamps on the kerb, clear of the walking lane ----
  for (const [a, b] of lines) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
    for (let t = 4; t < L - 3; t += 9) for (const sd of [-1, 1]) {
      const x = a[0] + dx / L * t + nx * sd * 2.35, z = a[1] + dz / L * t + nz * sd * 2.35;
      if (!I.inside(x, z, 2) || I.roads.some(([p, q, w]) => w < 5 && distSeg(x, z, p, q) < 2.25) || Math.min(...[-G, 0, G].map((v) => Math.abs((Math.abs(nx) > .5 ? z : x) - v))) < 4.2 || I.feet.some((f) => I.inRect(f, x, z, .5))) continue;
      lamp(I, x, z, sd > 0 ? '#7cf0ff' : '#ff9ec0', 4.2); I.foot(x, z, .4, .4, 0);
    }
  }
  for (let k = 0; k < 6; k++) { const L = I.pick(lines), u = I.rand(.2, .8); smoke(I, L[0][0] + (L[1][0] - L[0][0]) * u, .2, L[0][1] + (L[1][1] - L[0][1]) * u, 3, '#c9d2e8', 4); }

  // ---- people: pavement walkers block by block (never across a carriageway), plaza crowd ----
  const cuts = [-G, 0, G];
  for (const [a, b] of lines) {
    const vert = a[0] === b[0], c = vert ? a[0] : a[1], lo = vert ? a[1] : a[0], hi = vert ? b[1] : b[0];
    const stops = [lo + 1, ...cuts.filter((v) => v !== c && v > lo && v < hi).flatMap((v) => [v - 4, v + 4]), hi - 1].sort((p, q) => p - q);
    for (let i = 0; i < stops.length - 1; i += 2) {
      const s0 = stops[i], s1 = stops[i + 1]; if (s1 - s0 < 3) continue;
      const P = (v) => (vert ? [c, v] : [v, c]);
      pathWalkers(I, [P(s0), P(s1), P(s0)], Math.max(1, Math.round((s1 - s0) / 6)), { lane: [2.85, 3.15] });
    }
  }
  wanderers(I, [-PL, -PL, PL, PL], 22, { ok: (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 6.4 && Math.max(Math.abs(x), Math.abs(z)) < PL - .5 });

  // ---- cars on the ring road, keeping their lane ----
  const ringLen = G * 8, ringAt = (s, lane) => {
    s = ((s % ringLen) + ringLen) % ringLen; const side = Math.floor(s / (G * 2)), u = s % (G * 2) - G;
    const P = [[u, -G, 1, 0], [G, u, 0, 1], [-u, G, -1, 0], [-G, -u, 0, -1]][side];
    return [P[0] - P[3] * lane, P[1] + P[2] * lane, P[2], P[3]];
  };
  const carNames = ['car_taxi', 'car_sedan', 'car_hatchback', 'car_police', 'car_stationwagon'];
  for (const [dir, lane, n] of [[1, 1, 4], [-1, -1, 4]]) for (let k = 0; k < Math.round(n * W.Q); k++) {
    const car = M && M.has && M.has('car_taxi') ? M.add(I.pick(carNames), 0, -999, 0, 2.6, 0, { fit: 'w', dyn: true }) : null; if (!car) break;
    const s0 = k / n * ringLen + (dir > 0 ? 0 : 7), sp = 3.2;
    I.agent((t) => { const [x, z, dx, dz] = ringAt(s0 + dir * sp * t, lane); const ry = Math.atan2(-dz * dir, dx * dir); M.move(car, I.cx + x, I.cy + .15, I.cz + z, ry + Math.PI / 2); });
  }
  // hover cars fly above the ring streets, between the tower rows
  for (const [y, sp, n, lane] of [[11, .9, 6, .9], [17, -1.1, 6, -.9]]) for (let k = 0; k < Math.round(n * W.Q); k++) {
    const tl = I.dyn('g:box', '#ff3d5c'), hl = I.dyn('g:box', '#fff4c0'), glo = I.dyn('g:box', I.pick(['#7cf0ff', '#ff5c8a', '#b388ff']));
    const car = M ? M.add(I.pick(carNames), 0, -999, 0, 2.6, 0, { fit: 'w', dyn: true }) : null; if (!car) break;
    const s0 = k / n * ringLen + 3;
    I.agent((t) => {
      const [x, z, dx, dz] = ringAt(s0 + sp * 4 * t, lane), dir = Math.sign(sp), ry = Math.atan2(-dz * dir, dx * dir), yy = y + Math.sin(t + k) * .3, c = Math.cos(ry), s = Math.sin(ry);
      M.move(car, I.cx + x, I.cy + yy - .5, I.cz + z, ry + Math.PI / 2); Dyn.set(glo, I.cx + x, I.cy + yy - .62, I.cz + z, 2, .06, .9, ry);
      Dyn.set(tl, I.cx + x - c * 1.12, I.cy + yy, I.cz + z + s * 1.12, .06, .25, .9, ry); Dyn.set(hl, I.cx + x + c * 1.12, I.cy + yy, I.cz + z - s * 1.12, .06, .2, .9, ry);
    });
  }
  // drones circle the GPU tower inside the plaza airspace
  for (let k = 0; k < 6; k++) { if (!M || (W.Q < 1 && k % 2)) continue; const rad = I.rand(8.6, 10.5), y0 = I.rand(9, 24), ph = k / 6 * 6.28, sp = I.rand(.15, .25); const a = M.actor('drone', { isle: I.idx, size: 1.6, anims: ['Idle'] }); a.update = (obj, t) => { const an = ph + t * sp; obj.position.set(I.cx + Math.cos(an) * rad, I.cy + y0 + Math.sin(t * 1.1 + ph), I.cz + Math.sin(an) * rad); obj.rotation.y = -an; }; }
  shoreline(I, [], ['#6b6a80', '#5f5e74', '#77768c']);
  birds(I, 6, 30, 40, { color: '#3a3a3a' });
}

/* 4. Investigator's alley: security and networks. Gothic old town on a canal, the Case Files office on the square, network poles carrying packets to the radio mast */
function isleInvestigate(W, I) {
  const R = I.r, M = MOD(I);
  const can = [[-R, 12], [-14, 10], [4, 14], [R, 11]];
  const EX = [Math.atan2(12, -R), Math.atan2(11, R)];
  base(I, { ground: '#93ad6e', ground2: '#a3b87a', dirt: '#9a8576', rock: '#8a7a72', lobes: 5, exits: EX });
  I.bridgeColor = '#8f8678';
  const PAVE = '#b3aa9c', COB = '#8c857c', SQ = '#a59c8e';

  // ---- canal with stone banks and promenades ----
  river(I, can, 3.5, '#4f8a9c', '#8f8678');
  const prom = [];
  for (let i = 0; i < can.length - 1; i++) for (const sd of [-1, 1]) {
    const [a, b] = [can[i], can[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L * sd * 4, nz = dx / L * sd * 4;
    // pull an end back along the promenade (not toward the centre) until it is inside the rim
    const cut = (P, Q) => { let u = 1; while (u > 0 && Math.hypot(Q[0] + (P[0] - Q[0]) * u, Q[1] + (P[1] - Q[1]) * u) > R - 2.5) u -= .02; return [Q[0] + (P[0] - Q[0]) * u, Q[1] + (P[1] - Q[1]) * u]; };
    const A0 = [a[0] + nx, a[1] + nz], B0 = [b[0] + nx, b[1] + nz], A = cut(A0, B0), B = cut(B0, A0); road(I, A, B, 2.6, PAVE, .1); prom.push([A, B, sd]);
  }
  // ---- streets: main street over the canal, the north street, a west lane, the south street, the network lane ----
  const NZ = -26, NX = Math.sqrt((R - 2.5) ** 2 - NZ * NZ), SZ = 28, SX = Math.sqrt((R - 2.5) ** 2 - SZ * SZ);
  streetW(I, [0, -R + 2.5], [0, R - 2.5], 3.2, PAVE, COB);
  streetW(I, [-NX, NZ], [NX, NZ], 3.2, PAVE, COB);
  streetW(I, [-SX, SZ], [SX, SZ], 3.2, PAVE, COB);
  road(I, [-22, NZ], [-22, 6.5], 2.8, PAVE, .1);
  road(I, [0, -3], [11.5, -3], 3, PAVE, .1);

  // ---- the square: Case Files office, clock tower, fountain ----
  plaza(I, -10.25, -6, 13.5, 18, SQ);
  const off = placeM(I, 'Gothic_A', -10, -18.6, 6.5, 0, { fit: 'w' });
  if (off) {
    I.signOn(off, [0, 3.3, 2.44], 'CASE FILES', { w: 4.4, h: .8, bg: '#2b2320', fg: '#ffd98a' });
    const F = I.frame(-10, -18.6, 0), fz = 4.74 * 6.5 / 5.13 / 2;
    F.add('box', 2.2, 5.3, fz + .55, .1, .1, 1.1, '#3a2a22');
    F.add('torus', 2.2, 4.4, fz + 1.05, 1.1, 1.1, 1.1, '#c9a24a'); F.add('g:cyl', 2.2, 4.4, fz + 1.05, .78, .04, .78, '#e8f4ff', 0, Math.PI / 2);
    F.add('box', 2.62, 3.75, fz + 1.05, .16, .8, .16, '#5a3e33', 0, 0, .65);
    F.add('cyl', 2.2, 4.95, fz + 1.05, .03, .5, .03, '#3a2a22');
    F.add('g:sphere', -2.3, 2.6, fz + .25, .32, .32, .32, '#ffd98a');
  }
  const ct = placeM(I, 'ClockTower', -14.6, -12, 20, 0);
  if (ct) { const q = M.local(ct, [0, 12.5, 2.56]); const hand = I.dyn('box', '#2b2320'); I.agent((t) => Dyn.set(hand, q.x, q.y, q.z, .1, .8, .05, 0, 0, -t * .2)); }
  placeM(I, 'Fountain', -9.5, -5.5, 4.2, 0, { fit: 'w', pad: .4 });
  for (const [x, z, ry] of [[-9.5, -.8, Math.PI], [-9.5, -10.2, 0], [-4.8, -5.5, -Math.PI / 2]]) placeM(I, 'Bench', x, z, 1.9, ry, { fit: 'w', pad: .3 });
  for (const [x, z] of [[-16.2, 2.2], [-4.3, 2.2], [-4.3, -14.2]]) placeM(I, 'LampPost', x, z, 4.4, 0, { pad: .2 });
  cat(I, -16, .1, -1, 1.2, '#2b2320'); I.foot(-16, -1, .8, .8, 0);

  // ---- the radio mast yard at the end of the network lane ----
  const mast = placeM(I, 'RadioMast', 17, -5, 30, 0, { pad: .6 });
  I.add('box', 16.25, .05, -4.25, 9.5, .1, 9.5, '#9a958c');
  { const H = I.frame(14.4, -1.4, -Math.PI / 2); H.add('box', 0, 1.3, 0, 3, 2.6, 2.5, '#d8d0c0'); H.add('box', 0, 2.75, 0, 3.3, .3, 2.8, '#5a4a4a'); H.add('box', .7, 1.05, 1.27, .9, 2.1, .05, '#3a2a22'); H.add('g:box', -.8, 1.6, 1.27, .8, .6, .05, '#bfefff'); I.foot(14.4, -1.4, 3, 2.6, -Math.PI / 2); I.sign('NETWORK', 14.4 - 1.3, 3.5, -1.4, -Math.PI / 2, { w: 2.8, h: .6, bg: '#1c2140', fg: '#2ec4b6' }); }
  for (let x = 12.6; x <= 20.6; x += 2) placeM(I, 'Fence', x, -9.2, 2, 0, { fit: 'w' });
  for (let z = -8.2; z <= -.2; z += 2) placeM(I, 'Fence', 21.2, z, 2, Math.PI / 2, { fit: 'w' });
  for (let x = 17; x <= 20.6; x += 2) placeM(I, 'Fence', x, .7, 2, 0, { fit: 'w' });
  const blink = []; for (let k = 0; k < 4; k++) blink.push(I.dyn('g:sphere', '#ff3d3d'));
  if (mast) { const tops = [6, 12, 18, 24].map((y) => M.local(mast, [1.3, y, 0])); I.agent((t) => blink.forEach((b, k) => { const on = Math.sin(t * 3 + k * 1.2) > .2, s = on ? .45 : .01; Dyn.set(b, tops[k].x, tops[k].y, tops[k].z, s, s, s); })); }
  // a pocket garden at the lane corner keeps the cable clear of rooftops
  I.foot(5.6, -6.8, 4.4, 4.2, 0); I.add('box', 5.6, .08, -6.8, 4.4, .16, 4.2, '#7f9a5c');
  placeM(I, 'Bench', 5.6, -5.4, 1.9, Math.PI, { fit: 'w', foot: false }); placeM(I, 'Planter', 4.4, -8, 1.8, 0, { fit: 'w', foot: false }); placeM(I, 'Planter', 6.8, -8, 1.8, 0, { fit: 'w', foot: false });

  // ---- gothic townhouses in rows facing the streets (fronts toward the camera where possible) ----
  const HW = 2.35, HD = 2.2, SZE = 4.6, ST = HW * 2 + .25, opt = { hw: HW, hd: HD, edge: 1.2 }, OFF = 3.1 + .3 + HD, LOFF = 1.4 + .3 + HD;
  const houses = [
    ...rowAlong(I, 'gothic', [-NX, NZ], [NX, NZ], -OFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [-NX, NZ], [NX, NZ], OFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [0, -R + 2.5], [0, 7], -OFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [0, -R + 2.5], [0, 7], OFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [-22, NZ], [-22, 6.5], -LOFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [-22, NZ], [-22, 6.5], LOFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [-SX, SZ], [SX, SZ], -OFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [0, 17], [0, SZ], -OFF, ST, SZE, opt),
    ...rowAlong(I, 'gothic', [0, 17], [0, SZ], OFF, ST, SZE, opt),
  ];
  for (const [A, B, sd] of prom) if (sd < 0) houses.push(...rowAlong(I, 'gothic', A, B, -(1.3 + .3 + HD), ST, SZE, opt));

  // ---- network poles along the main street, into the network lane, then up to the mast ----
  const poles = [[1.85, -24], [1.85, -17], [1.85, -10.6], [4.5, -4.3], [9.6, -4.3]];
  const top = (p) => [I.cx + p[0], I.cy + 7.2, I.cz + p[1]];
  for (const [x, z] of poles) { I.add('cyl', x, 3.8, z, .24, 7.6, .24, '#5a4636'); I.add('box', x, 7.25, z, .12, .1, 1.2, '#5a4636'); I.add('g:sphere', x, 7.35, z, .14, .14, .14, '#bfefff'); I.foot(x, z, .45, .45, 0); }
  const links = [];
  for (let k = 0; k < poles.length - 1; k++) links.push(cable(I, top(poles[k]), top(poles[k + 1]), .6, '#2b2320', .06));
  if (mast) { const q = M.local(mast, [0, 10.5, 0]); links.push(cable(I, top(poles[poles.length - 1]), [q.x, q.y, q.z], .4, '#2b2320', .06)); }
  for (const pts of links) for (let j = 0; j < 2; j++) {
    const p = I.dyn('g:sphere', I.pick(['#7cf0ff', '#ffd166', '#2ec4b6'])), ph = I.rand(0, 1), sp = I.rand(.25, .45);
    I.agent((t) => { const u = (t * sp + ph) % 1, f = u * (pts.length - 1), i = Math.floor(f), w = f - i, a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)]; Dyn.set(p, a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w + .1, a[2] + (b[2] - a[2]) * w, .3, .3, .3); });
  }
  for (let k = 0; k < 6; k++) { const pts = links[k % links.length], p = pts[2 + (k % 3)]; I.kit.add('sphere', p[0], p[1] + .22, p[2], .36, .36, .28, '#2b2320'); }

  // ---- lamps: west kerb of the main street, the north street, the promenades ----
  for (let z = -R + 6; z < R - 4; z += 8) { if ([NZ, SZ].some((v) => Math.abs(z - v) < 4) || (z > 5 && z < 20)) continue; const x = -1.85; if (I.inside(x, z, 2) && !I.feet.some((f) => I.inRect(f, x, z, .5))) placeM(I, 'LampPost', x, z, 4.4, 0); }
  for (let x = -NX + 4; x < NX - 3; x += 8) { if ([0, -22].some((v) => Math.abs(x - v) < 4)) continue; const z = NZ - 1.85; if (I.inside(x, z, 2) && !I.feet.some((f) => I.inRect(f, x, z, .5))) placeM(I, 'LampPost', x, z, 4.4, 0); }
  for (const [A, B, sd] of prom) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); for (let t = 3; t < L - 2; t += 8) { const u = t / L, x = A[0] + (B[0] - A[0]) * u, z = A[1] + (B[1] - A[1]) * u + sd * 1.1; if (Math.abs(x) < 4 || Math.abs(x + 22) < 3 || !I.inside(x, z, 2) || I.feet.some((f) => I.inRect(f, x, z, .5))) continue; placeM(I, 'LampPost', x, z, 4.4, 0); } }

  // ---- a rowing boat that turns before the canal ends ----
  for (let j = 0; j < 2; j++) {
    const b = I.dyn('box', '#7a5236'), p = person(I, { static: true, boat: true }), ph = j * 2.6;
    I.agent((t) => {
      const u = Math.sin(t * .05 + ph) * (R - 9), sgn = Math.cos(t * .05 + ph) > 0 ? 1 : -1; let z = 12;
      for (let i = 0; i < can.length - 1; i++) if (u >= can[i][0] && u <= can[i + 1][0]) { const f = (u - can[i][0]) / (can[i + 1][0] - can[i][0]); z = can[i][1] + (can[i + 1][1] - can[i][1]) * f; }
      const bob = Math.sin(t * 2 + j) * .05, zz = z + (j - .5) * .8;
      Dyn.set(b, I.cx + u, I.cy + .3 + bob, I.cz + zz, 2.6, .35, 1); p(I.cx + u - .3 * sgn, I.cy + .45, I.cz + zz, bob, sgn > 0 ? 0 : Math.PI);
    });
  }

  // ---- greenery: a garden belt at the south edge, then fill ----
  for (let a = .25; a < 2.9; a += .14) { const d = R - 4 + (I.q(.5) ? 1.3 : 0), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, 1.3)) { tree(I, x, z, I.rand(.9, 1.15), I.pick(['autumn', 'autumn', 'round', 'pine'])); I.foot(x, z, 1.4, 1.4, 0); } }
  greenery(I, 110, ['autumn', 'round', 'pine'], 6, R - 3);
  edgePlants(I, 50, R - 6);
  lobeTrees(I, 'autumn');
  shoreline(I, EX);

  // ---- a crime scene on the square: tape, evidence markers, a detective and an officer, a police car with its lights going ----
  { const cx = -6.5, cz = -.3, hw = 1.6, hd = 1.5, Y = '#f2c230';
    for (const [x, z] of [[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]]) { I.add('cyl', x, .5, z, .1, 1, .1, '#2b2320'); I.add('cone', x, 1.02, z, .16, .08, .16, '#2b2320'); }
    for (const [x, z, w, d] of [[cx, cz - hd, hw * 2, .03], [cx, cz + hd, hw * 2, .03], [cx - hw, cz, .03, hd * 2], [cx + hw, cz, .03, hd * 2]]) { I.add('box', x, .9, z, w || .03, .09, d || .03, Y); I.add('box', x, .7, z, w || .03, .07, d || .03, Y); }
    for (const [x, z, k] of [[cx - .7, cz - .5, 0], [cx + .5, cz + .6, 1], [cx + .9, cz - .7, 2]]) { I.add('prism', x, .14, z, .28, .28, .22, Y, k); I.add('box', x, .16, z + .12, .1, .1, .01, '#2b2320', k); }
    I.foot(cx, cz, hw * 2 + .6, hd * 2 + .6, 0);
    const det = person(I, { static: true, outfit: 'detective' }), cop = person(I, { static: true, outfit: 'police' }), mag = I.dyn('torus', '#c9a24a');
    I.agent((t) => { det(I.cx + cx + .3, I.cy, I.cz + cz - .2, Math.abs(Math.sin(t * .8)) * .03, -2.4); cop(I.cx + cx + hw + .9, I.cy, I.cz + cz + .4, 0, -Math.PI / 2 + Math.sin(t * .3) * .4); Dyn.set(mag, I.cx + cx + .05, I.cy + 1.05, I.cz + cz - .45, .35, .35, .35, -2.4 + Math.PI / 2, 0, 0); });
    I.foot(cx + hw + .9, cz + .4, .8, .8, 0);
    const car = M && M.has && M.has('car_police') ? M.add('car_police', I.cx - .85, I.cy + .2, I.cz - 4.4, 3.2, Math.PI, { fit: 'w' }) : null;
    if (car) {
      const d = M.dims('car_police'), red = I.dyn('g:sphere', '#ff2a3a'), blue = I.dyn('g:sphere', '#2a6bff');
      const qr = M.local(car, [d.x * .2, d.y + .02, 0]), qb = M.local(car, [-d.x * .2, d.y + .02, 0]);
      const glow = new THREE.PointLight('#ff2a3a', 0, 16, 1.6); glow.position.set(qr.x, qr.y + .8, qr.z); I.W.scene.add(glow);
      I.agent((t) => { const on = Math.floor(t * 4) % 2 === 0, s1 = on ? .42 : .14, s2 = on ? .14 : .42; Dyn.set(red, qr.x, qr.y, qr.z, s1, s1 * .7, s1); Dyn.set(blue, qb.x, qb.y, qb.z, s2, s2 * .7, s2); glow.color.set(on ? '#ff2a3a' : '#2a6bff'); glow.intensity = 260; });
    }
  }
  // ---- a searchlight sweeps the clouds from the mast yard ----
  { const sx = 19.6, sz = -1.6; I.add('cyl', sx, .4, sz, 1.1, .8, 1.1, '#3a3a40'); I.foot(sx, sz, 1.4, 1.4, 0);
    const sl = I.group(sx, 1.1, sz), head = I.mesh('cyl', '#5a5a62'); head.scale.set(1.1, .9, 1.1); sl.add(head);
    const beam = new THREE.Mesh(I.W.geos.cone, new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: .16, depthWrite: false, toneMapped: false }));
    beam.scale.set(7, 70, 7); beam.rotation.x = Math.PI; beam.position.y = 35; const arm = new THREE.Group(); arm.add(beam); arm.rotation.x = .38; sl.add(arm);
    I.agent((t) => { sl.rotation.y = Math.sin(t * .18) * 1.3 + .4; });
  }

  // ---- people: detectives, police and night owls on the pavements, promenades, lanes and the square ----
  const who = () => I.pick(['detective', 'detective', 'police', 'citizen', 'citizen']);
  const seg = (a, b, n, lane) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) pathWalkers(I, [a, b, a], n, { lane, outfit: who }); };
  const PL = [2.4, 2.8];
  seg([0, -R + 4], [0, NZ - 4], 2, PL); seg([0, NZ + 4], [0, SZ - 4], 7, PL); seg([0, SZ + 4], [0, R - 4], 2, PL);
  seg([-NX + 1.5, NZ], [-26, NZ], 2, PL); seg([-18, NZ], [-4, NZ], 3, PL); seg([4, NZ], [NX - 1.5, NZ], 4, PL);
  seg([-SX + 1.5, SZ], [-4, SZ], 3, PL); seg([4, SZ], [SX - 1.5, SZ], 3, PL);
  seg([-22, NZ + 4], [-22, 5], 3, [0, .7]); seg([4, -3], [11, -3], 2, [0, .6]);
  for (const [A, B] of prom) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L > 6) seg(A, B, 2, [0, .7]); }
  wanderers(I, [-16.5, -14.5, -4, 2.5], 12, { outfit: who });
  wanderers(I, [-16, -14, -5, 2], 6, { kind: 'pigeon' });
  birds(I, 8, 30, 30, { color: '#2b2320' });
}
/* 5. Guild hall: projects as quests. Fantasy market town on a river: guild hall on the square, quest board, forge, mill with water wheel, windmill and fields, horse cart on the ring road */
function isleGuild(W, I) {
  const R = I.r, M = MOD(I);
  const rv = [[-14, -R], [-12, -16], [-17, -2], [-13, 12], [-18, R]];
  const EX = [Math.atan2(-R, -14), Math.atan2(R, -18)];
  base(I, { ground: '#9ccb6c', ground2: '#a8d47a', dirt: '#a8805a', rock: '#8c7262', lobes: 6, exits: EX });
  I.bridgeColor = '#8a5a3a';
  const PAVE = '#d6c6a6', COB = '#b39a7a', SQ = '#cdb894';
  river(I, rv, 3.2, '#4fa8c4', '#c9b9a0');

  // ---- streets: the ring road (north street, two side streets, the cross street), the main street south ----
  const NZ = -26, CZ = 20, WX = -8, EXx = 23, NX = Math.sqrt((R - 2.5) ** 2 - NZ * NZ), CX = Math.sqrt((R - 2.5) ** 2 - CZ * CZ);
  streetW(I, [-NX, NZ], [NX, NZ], 3.2, PAVE, COB);
  streetW(I, [-CX, CZ], [CX, CZ], 3.2, PAVE, COB);
  streetW(I, [WX, NZ], [WX, CZ], 3.2, PAVE, COB);
  streetW(I, [EXx, NZ], [EXx, CZ], 3.2, PAVE, COB);
  streetW(I, [7, 10], [7, R - 2.5], 3.2, PAVE, COB);

  // ---- the square with the guild hall ----
  plaza(I, 7, 3, 24, 14, SQ);
  if (HAS(I, 'GuildHall')) {
    const gh = M.add('GuildHall', I.cx + 7, I.cy, I.cz - 10.6, 16, 0, { fit: 'w' }); I.foot(7, -10.6, 16, 10, 0);
    I.signOn(gh, [0, 8.85, 4.53], 'GUILD', { w: 3.9, h: .72, bg: '#c9a06a', fg: '#3a2418', glow: false });
  }
  // quest board on the west half, its readers in front, the well on the east half
  const QX = 0, QZ = 2.4, qb = placeM(I, 'QuestBoard', QX, QZ, 5.4, 0, { fit: 'w', pad: .4 });
  [[-1.6, 2.6], [0, 2.9], [1.6, 2.6]].forEach(([dx, dz], k) => { adventurer(I, HEROES[(k + 2) % 6], { at: [QX + dx, QZ + dz], face: Math.PI, anims: [k === 1 ? 'Interact' : 'Idle_A'] }); I.foot(QX + dx, QZ + dz, .9, .9, 0); });
  placeM(I, 'Well', 14.5, 3.5, 2.6, 0, { fit: 'w', pad: .4 });
  for (const [x, z, ry] of [[10.5, 8.6, Math.PI], [18, 3.5, -Math.PI / 2], [-4, 6.5, Math.PI / 2]]) placeM(I, 'Bench', x, z, 1.9, ry, { fit: 'w', pad: .3 });
  for (const [x, z] of [[-4.3, -3.3], [18.3, -3.3], [-4.3, 9.3], [18.3, 9.3]]) placeM(I, 'LampPost', x, z, 4.4, 0, { pad: .2 });
  // banner poles either side of the hall door
  for (const sx of [-4.2, 4.2]) { const x = 7 + sx, z = -4.6; I.add('cyl', x, 3, z, .16, 6, .16, '#5a3e33'); I.add('box', x + (sx < 0 ? .55 : -.55), 4.6, z, 1, 2.6, .05, sx < 0 ? '#c4563d' : '#3f7d74'); I.add('g:sphere', x, 6.1, z, .25, .25, .25, '#ffd166'); I.foot(x, z, .5, .5, 0); }
  // floating crystal over the square
  const cr = I.group(7, 22, 3); const cm = I.mesh('pyr', '#7cf0ff', true); cm.scale.set(2, 3, 2); cr.add(cm); const cm2 = I.mesh('pyr', '#7cf0ff', true); cm2.scale.set(2, 3, 2); cm2.rotation.x = Math.PI; cm2.position.y = -3; cr.add(cm2);
  I.agent((t) => { cr.rotation.y = t * .6; cr.position.y = I.cy + 22 + Math.sin(t) * .8; });

  // ---- the forge on the cross street, west of the main street ----
  { const fx = -1, fz = CZ - 3.1 - .3 - 2.2, Fg = I.frame(fx, fz, 0);
    Fg.add('box', 0, .15, 0, 5.4, .3, 4.6, '#9a8a78'); Fg.add('box', 0, 2.15, 0, 5, 3.7, 4, '#a77b6b'); Fg.add('prism', 0, 5, 0, 5.6, 2, 4.6, '#5a4a4a'); Fg.add('box', 1.4, 5.6, -.8, 1, 4, 1, '#6b5a5a');
    Fg.add('g:box', -.6, 1.3, 2.03, 2.2, 1.6, .05, '#ff8a3d'); Fg.add('box', 1.5, 1.2, 2.03, 1, 2.1, .05, '#3a2a22');
    smoke(I, fx + 1.4, 8, fz - .8, 4, '#d9d4cc', 4);
    I.foot(fx, fz, 5.4, 4.6, 0); I.sign('FORGE', fx - .6, 3.4, fz + 2.1, 0, { w: 2.2, h: .6, bg: '#3a2a22', fg: '#ff8a3d' });
    for (const [x, nm] of [[fx - 3.4, 'Prop_Barrel1'], [fx + 3.4, 'Prop_Crate']]) { prop(I, nm, x, fz - .6, 1.1, I.rand(0, 6)); I.foot(x, fz - .6, 1.2, 1.2, 0); } }

  // ---- the mill and its water wheel on the river's east bank ----
  { const mx = -12.6, mz = -3.2; I.add('box', mx, .15, mz, 4.4, .3, 4.4, '#9a8a78'); I.add('box', mx, 2.6, mz, 4, 4.6, 4, '#e8d4b0'); I.add('prism', mx, 6.1, mz, 4.6, 2.2, 4.6, '#3f7d74'); I.add('box', mx + 2.02, 1.2, mz, .05, 2.1, 1, '#5a3e33'); I.foot(mx, mz, 4.4, 4.4, 0);
    const ww = I.group(mx - 2.6, 1.8, mz);
    for (let k = 0; k < 10; k++) { const pv = new THREE.Group(); pv.rotation.x = k / 10 * 6.283; const b = I.mesh('box', '#8a5a3a'); b.scale.set(1, .1, .8); b.position.y = 2.1; pv.add(b); ww.add(pv); }
    const ring = I.mesh('torus', '#6b4a35'); ring.scale.set(4.2, 4.2, 4.2); ring.rotation.y = Math.PI / 2; ww.add(ring); spin(I, ww, 'x', -1.2);
    I.add('cyl', mx - 2.6, 1.8, mz, .4, 1.4, .4, '#5a3e33', 0, 0, Math.PI / 2); }

  // ---- the windmill and its fields east of the ring road ----
  if (HAS(I, 'Windmill')) {
    const ws = 11.5 / 11.7, wm = M.add('Windmill', I.cx + 31, I.cy, I.cz - 6, 11.5, -Math.PI / 2); I.foot(31, -6, 4.8, 4.8, 0);
    const hb = M.local(wm, [0, 8.6, 2.45]);
    const sails = M.spawn('WindmillSails', ws); if (sails) { const g = I.group(hb.x - I.cx, hb.y - I.cy, hb.z - I.cz); g.rotation.y = -Math.PI / 2; g.add(sails); spin(I, sails, 'z', .8); }
  }
  for (const [x0, z0, c] of [[29.5, 4, '#e8c65a'], [29.5, 11.5, '#7fbf5e']]) {
    I.add('box', x0, .1, z0, 7, .2, 6, '#9a7a4e');
    for (let k = 0; k < 6; k++) I.add('box', x0, .35, z0 - 2.5 + k, 6.4, .35, .5, c);
    I.foot(x0, z0, 7.4, 6.4, 0);
  }
  for (let z = .4; z <= 15; z += 2) placeM(I, 'Fence', 33.3, z, 2, Math.PI / 2, { fit: 'w', foot: false });

  // ---- timber houses in rows facing the streets ----
  const HW = 2.4, HD = 2.55, SZE = 5, ST = HW * 2 + .3, opt = { hw: HW, hd: HD, edge: 1.2 }, OFF = 3.1 + .3 + HD;
  for (const sd of [-1, 1]) {
    rowAlong(I, 'medieval', [-NX, NZ], [NX, NZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'medieval', [-CX, CZ], [CX, CZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'medieval', [WX, NZ], [WX, CZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'medieval', [EXx, NZ], [EXx, CZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'medieval', [7, CZ], [7, R - 2.5], sd * OFF, ST, SZE, opt);
  }

  // ---- greenery ----
  for (let a = .3; a < 2.85; a += .15) { const d = R - 5 + (I.q(.5) ? 1.1 : 0), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, 1.3)) { tree(I, x, z, I.rand(.9, 1.15), I.pick(['round', 'round', 'pine'])); I.foot(x, z, 1.4, 1.4, 0); } }
  greenery(I, 110, ['round', 'pine', 'round'], 6, R - 3);
  edgePlants(I, 50, R - 6);
  shoreline(I, EX);
  for (const l of I.lobes.slice(0, 3)) wanderers(I, [l.x - l.r * .6, l.z - l.r * .6, l.x + l.r * .6, l.z + l.r * .6], 4, { kind: 'slime', y: l.y, speed: .6 });
  for (const l of I.lobes.slice(3)) if (!I.feet.some((f) => I.inRect(f, l.x, l.z, 2)) && !onStreet(I, l.x, l.z, 1.5)) tree(I, l.x, l.z, 1.1, 'pine', l.y);

  // ---- the horse cart drives the ring road on the left of the carriageway ----
  { const hc = I.dyn('box', '#8a5a3a'), hb = I.dyn('box', '#c98d66'), hh = I.dyn('box', '#c98d66'), w1 = I.dyn('cyl', '#3a2a22'), p = person(I, { body: '#3f7d74', static: true });
    const loop = [[WX + .8, CZ - .8], [EXx - .8, CZ - .8], [EXx - .8, NZ + .8], [WX + .8, NZ + .8]]; let L = 0; const segs = loop.map((a, i) => { const b = loop[(i + 1) % loop.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); const s = [a, b, L, l]; L += l; return s; });
    I.agent((t) => { const d = (t * 1.6) % L; const s = segs.find((g) => d >= g[2] && d <= g[2] + g[3]) || segs[0]; const u = (d - s[2]) / s[3], x = s[0][0] + (s[1][0] - s[0][0]) * u, z = s[0][1] + (s[1][1] - s[0][1]) * u; const ry = Math.atan2(-(s[1][1] - s[0][1]), s[1][0] - s[0][0]); const c = Math.cos(ry), sn = Math.sin(ry);
      const bx = x - c * 1.2, bz = z + sn * 1.2;
      Dyn.set(hc, I.cx + bx, I.cy + 1, I.cz + bz, 2.4, 1, 1.5, ry); Dyn.set(w1, I.cx + bx, I.cy + .55, I.cz + bz, 1.1, 1.8, 1.1, ry, Math.PI / 2);
      const hx = bx + c * 2.4, hz = bz - sn * 2.4, bob = Math.abs(Math.sin(t * 6)) * .1; Dyn.set(hb, I.cx + hx, I.cy + 1.3 + bob, I.cz + hz, 1.8, .8, .7, ry); Dyn.set(hh, I.cx + hx + c * 1.1, I.cy + 1.9 + bob, I.cz + hz - sn * 1.1, .7, .9, .5, ry, 0, -.4); p(I.cx + bx, I.cy + 1.3, I.cz + bz, 0, ry); }); }

  // ---- people: pavements block by block, adventurers on the square, a dog ----
  const seg = (a, b, n) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) pathWalkers(I, [a, b, a], n, { lane: [2.4, 2.8] }); };
  seg([-NX + 1.5, NZ], [WX - 4, NZ], 2); seg([WX + 4, NZ], [EXx - 4, NZ], 5); seg([EXx + 4, NZ], [NX - 1.5, NZ], 1);
  seg([-CX + 1.5, CZ], [WX - 4, CZ], 2); seg([WX + 4, CZ], [3, CZ], 2); seg([11, CZ], [EXx - 4, CZ], 2); seg([EXx + 4, CZ], [CX - 1.5, CZ], 1);
  seg([WX, NZ + 4], [WX, CZ - 4], 6); seg([EXx, NZ + 4], [EXx, CZ - 4], 6); seg([7, CZ + 4], [7, R - 4], 3);
  for (let k = 0; k < 8; k++) adventurer(I, HEROES[k % 6], { rect: [-4.5, -3.5, 18.5, 9.5] });
  wanderers(I, [-4.5, -3.5, 18.5, 9.5], 8);
  pathWalkers(I, [[WX + 4, CZ], [EXx - 4, CZ]], 1, { kind: 'dog', lane: [2.5, 2.7] });

  // ---- the wyvern circles high above ----
  const wy = I.group(0, 34, 0); const wb = I.mesh('sphere', '#6a4f8f'); wb.scale.set(4, 1.4, 1.4); wy.add(wb); const wh = I.mesh('sphere', '#6a4f8f'); wh.scale.set(1.2, 1, 1); wh.position.x = 2.6; wh.position.y = .6; wy.add(wh);
  const wl = I.mesh('wing', '#8c6ab0'); wl.scale.set(4, 2, 3); wl.rotation.y = Math.PI / 2; wy.add(wl); const tail = I.mesh('cone', '#6a4f8f'); tail.scale.set(.6, 3, .6); tail.rotation.z = Math.PI / 2; tail.position.x = -3.5; wy.add(tail);
  I.agent((t) => { const a = t * .12; wy.position.set(I.cx + Math.cos(a) * 44, I.cy + 34 + Math.sin(t * .5) * 3, I.cz + Math.sin(a) * 40); wy.rotation.y = -a - Math.PI / 2 + Math.PI; wl.scale.y = Math.sin(t * 4) * 2.4; });
  birds(I, 8, 34, 22);
}

/* 6. Academy + first-job office: education, internship, certificates. Campus avenue between the school and the sports track, dorm rows on the side streets, a loop road with cars and the campus bus */
function isleAcademy(W, I) {
  const R = I.r, M = MOD(I);
  base(I, { ground: '#93c56e', ground2: '#a3d17a', dirt: '#b98a5e', rock: '#9c7462', lobes: 5 });
  const PAVE = '#d8d2c6', ASPH = '#8d8a84', FORE = '#cbbfae';

  // ---- streets: the campus avenue and the loop road, a south street and a lane down to it ----
  const AZ = 6, NZ = -22, SX = 26, SZ = 30, NX = Math.sqrt((R - 2.5) ** 2 - NZ * NZ), AX = Math.sqrt((R - 2.5) ** 2 - AZ * AZ), BX = Math.sqrt((R - 2.5) ** 2 - SZ * SZ);
  streetW(I, [-AX, AZ], [AX, AZ], 3.4, PAVE, ASPH);
  streetW(I, [-NX, NZ], [NX, NZ], 3.4, PAVE, ASPH);
  for (const x of [-SX, SX]) streetW(I, [x, NZ], [x, AZ], 3.4, PAVE, ASPH);
  streetW(I, [-BX, SZ], [BX, SZ], 3, PAVE, ASPH);
  road(I, [-10, AZ], [-10, SZ], 3, PAVE, .1);

  // ---- the school and its forecourt ----
  plaza(I, -8, -.7, 24, 7, FORE);
  const ss = 20.5 / 22, sc = placeM(I, 'School', -8, -8, 20.5, 0, { fit: 'w', foot: false }); I.foot(-8, -8, 20.5, 7.5, 0);
  if (sc) I.signOn(sc, [0, 4.0, 3.62], 'ACADEMY', { w: 4.6 * ss, h: .65 * ss, bg: '#2c7fd6', fg: '#ffffff', glow: false });
  // flag pole, bike racks, planters with cherry trees
  I.add('cyl', -8, 4, -2.4, .14, 8, .14, '#c9c9c9'); I.add('box', -7.3, 7.3, -2.4, 1.3, .8, .04, '#c4563d'); I.add('box', -7.3, 6.9, -2.4, 1.3, .4, .05, '#ffffff'); I.foot(-8, -2.4, .5, .5, 0);
  for (let k = 0; k < 7; k++) { const x = -18.4 + k * 1.1; I.add('torus', x, .5, -3.3, 1, 1, 1, I.pick(['#c4563d', '#2e8c86', '#f2a541', '#5e7ea0']), Math.PI / 2); }
  I.add('box', -15.1, .3, -3.3, 7.6, .08, .12, '#9a9a9a'); I.foot(-15.1, -3.3, 8, 1.2, 0);
  for (const x of [-18.6, 2.6]) { const p = placeM(I, 'Planter', x, 1.4, 2.2, 0, { fit: 'w', pad: .3 }); if (p) { tree(I, x, 1.4, .7, 'sakura', .7); petals(I, x, 1.4, 1.5, 4); } }
  for (const [x, z] of [[-19.4, -3.6], [3.4, -3.6]]) placeM(I, 'LampPost', x, z, 4.4, 0, { pad: .2 });
  placeM(I, 'Bench', -1.5, 1.6, 1.9, Math.PI, { fit: 'w', pad: .3 }); placeM(I, 'Bench', -14.5, 1.6, 1.9, Math.PI, { fit: 'w', pad: .3 });

  // ---- the internship office (IT support) and the konbini on the avenue ----
  const off = placeM(I, 'Apartment', 9, -1.6, 6.3, 0, { fit: 'w' });
  if (off) I.signOn(off, [0, 11.6, 3.06], 'IT SUPPORT', { w: 4.8, h: .8, bg: '#3d5a80', fg: '#ffffff', glow: false });
  const kb = placeM(I, 'Konbini', 16.4, -.6, 6.6, 0, { fit: 'w' });
  if (kb) I.signOn(kb, [0, 3.22, 2.62], '24 JAM', { w: 2.6, h: .55, bg: '#ffffff', fg: '#2e7cc4', glow: false });
  for (const x of [20.4, 21.5]) { vending(I, x, 1.6, 0); I.foot(x, 1.6, 1.1, .9, 0); }
  cat(I, 21, .1, -.6, 2, '#ffffff'); I.foot(21, -.6, .8, .8, 0);

  // ---- the sports track and pitch south of the avenue ----
  const TX = 10, TZ = 19;
  I.add('cyl', TX, .03, TZ, 16.6, .06, 11.6, '#d9734e'); I.add('cyl', TX, .05, TZ, 12.6, .06, 7.6, '#8fcf6a');
  for (let k = 0; k < 4; k++) I.add('box', TX, .07, TZ - 1.4 + k * .9, .02, .01, .02, '#ffffff');
  (I.plazas = I.plazas || []).push({ x: TX, z: TZ, hw: 8.5, hd: 6, ry: 0 });
  for (const sx of [-5.3, 5.3]) { I.add('box', TX + sx, 1.2, TZ, .12, 2.4, 3, '#ffffff'); I.foot(TX + sx, TZ, .4, 3.2, 0); }
  for (let k = 0; k < Math.round(8 * W.Q); k++) { const p = person(I, { body: I.pick(['#ffffff', '#2e8c86', '#c4563d']) }), ph = k / 8 * 6.28, sp = I.rand(.35, .5); I.agent((t) => { const a = ph + t * sp; p(I.cx + TX + Math.cos(a) * 7.2, I.cy + .05, I.cz + TZ + Math.sin(a) * 4.6, Math.abs(Math.sin(t * 9 + ph)) * .18, Math.atan2(-Math.cos(a) * 4.6, -Math.sin(a) * 7.2)); }); }
  { const ball = I.dyn('sphere', '#ffffff'); wanderers(I, [TX - 4.5, TZ - 2.6, TX + 4.5, TZ + 2.6], 8, { speed: 1.6, ok: (x, z) => ((x - TX) / 5.6) ** 2 + ((z - TZ) / 3.4) ** 2 < 1 }); I.agent((t) => Dyn.set(ball, I.cx + TX + Math.sin(t * .9) * 4, I.cy + .3 + Math.abs(Math.sin(t * 3)) * .6, I.cz + TZ + Math.cos(t * 1.3) * 1.5, .4, .4, .4)); }

  // ---- dorm and apartment rows facing the streets ----
  const HW = 2.75, HD = 2.75, SZE = 5.4, ST = HW * 2 + .4, opt = { hw: HW, hd: HD, edge: 1.2 }, OFF = 3.2 + .3 + HD, LOFF = 1.5 + .3 + HD;
  for (const sd of [-1, 1]) {
    rowAlong(I, 'suburb', [-NX, NZ], [NX, NZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'suburb', [-AX, AZ], [AX, AZ], sd * OFF, ST, SZE, opt);
    for (const x of [-SX, SX]) rowAlong(I, 'suburb', [x, NZ], [x, AZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'suburb', [-10, AZ], [-10, SZ], sd * LOFF, ST, SZE, opt);
  }
  rowAlong(I, 'suburb', [-BX, SZ], [BX, SZ], -(3 + 3) / 2 - .3 - HD, ST, SZE, opt);

  // ---- street lamps on the kerbs ----
  const kerbLamps = (a, b, off) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L; for (let t = 4; t < L - 3; t += 9) { const x = a[0] + dx / L * t + nx * off, z = a[1] + dz / L * t + nz * off; if (!I.inside(x, z, 2) || I.roads.some(([p, q, w]) => w < 5 && distSeg(x, z, p, q) < 1.95) || I.feet.some((f) => I.inRect(f, x, z, .5)) || [-SX, -10, SX].some((v) => Math.abs(x - v) < 4.5 && Math.abs(nz) > .5) || [NZ, AZ, SZ].some((v) => Math.abs(z - v) < 4.5 && Math.abs(nx) > .5)) continue; placeM(I, 'LampPost', x, z, 4.4, 0); } };
  kerbLamps([-AX, AZ], [AX, AZ], 2.05); kerbLamps([-NX, NZ], [NX, NZ], -2.05); kerbLamps([-SX, NZ], [-SX, AZ], 2.05); kerbLamps([SX, NZ], [SX, AZ], -2.05);

  // ---- greenery: trees round the track, cherry trees and a garden belt toward the camera ----
  for (let a = 0; a < 6.28; a += .38) { const x = TX + Math.cos(a) * 10.6, z = TZ + Math.sin(a) * 7.8; if (freeSpot(I, x, z, 1.2)) { tree(I, x, z, I.rand(.85, 1.05), I.q(.5) ? 'sakura' : 'round'); I.foot(x, z, 1.4, 1.4, 0); } }
  for (let a = .35; a < 2.8; a += .16) { const d = R - 5 + (I.q(.5) ? 1.1 : 0), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, 1.3)) { tree(I, x, z, I.rand(.9, 1.15), I.pick(['sakura', 'round', 'round'])); I.foot(x, z, 1.4, 1.4, 0); } }
  for (let k = 0; k < 60; k++) { const a = I.rand(0, 6.28), d = I.rand(6, R - 3), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, 2)) { const sak = I.q(.4); tree(I, x, z, I.rand(.9, 1.15), sak ? 'sakura' : 'round'); if (sak) petals(I, x, z, 3, 5); I.foot(x, z, 1.4, 1.4, 0); } }
  edgePlants(I, 50, R - 6);
  lobeTrees(I);
  shoreline(I, []);

  // ---- cars and the campus bus on the loop road, each keeping its lane ----
  const LW = SX * 2, LH = AZ - NZ, LL = 2 * (LW + LH), loopAt = (s, lane) => {
    s = ((s % LL) + LL) % LL; let x, z, dx, dz;
    if (s < LW) { x = -SX + s; z = AZ; dx = 1; dz = 0; } else if (s < LW + LH) { x = SX; z = AZ - (s - LW); dx = 0; dz = -1; } else if (s < 2 * LW + LH) { x = SX - (s - LW - LH); z = NZ; dx = -1; dz = 0; } else { x = -SX; z = NZ + (s - 2 * LW - LH); dx = 0; dz = 1; }
    return [x - dz * lane, z + dx * lane, dx, dz];
  };
  const names = ['car_taxi', 'car_sedan', 'car_hatchback', 'car_stationwagon'];
  if (M) for (const [dir, lane, n] of [[1, .95, 3], [-1, -.95, 2]]) for (let k = 0; k < n; k++) {
    const car = M.add(names[(k + (dir > 0 ? 0 : 2)) % 4], 0, -999, 0, 3, 0, { fit: 'w', dyn: true }), s0 = k / n * LL + (dir > 0 ? 0 : 11);
    I.agent((t) => { const [x, z, dx, dz] = loopAt(s0 + dir * 3 * t, lane); M.move(car, I.cx + x, I.cy + .15, I.cz + z, Math.atan2(-dz * dir, dx * dir) + Math.PI / 2); });
  }
  { const bus = I.dyn('box', '#f2a541'), bw = I.dyn('g:box', '#ffe9b0'), s0 = LL * .55;
    I.agent((t) => { const [x, z, dx, dz] = loopAt(s0 + 2.4 * t, .95), ry = Math.atan2(-dz, dx); Dyn.set(bus, I.cx + x, I.cy + 1.1, I.cz + z, 5, 2, 1.7, ry); Dyn.set(bw, I.cx + x, I.cy + 1.5, I.cz + z, 4.6, .7, 1.75, ry); }); }

  // ---- people: pavements block by block, students in the forecourt ----
  const seg = (a, b, n, lane = [2.5, 2.9]) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) pathWalkers(I, [a, b, a], n, { lane }); };
  seg([-SX + 4.5, AZ], [-14.5, AZ], 2); seg([-5.5, AZ], [SX - 4.5, AZ], 5); if (AX - 1.5 > SX + 7.5) { seg([-AX + 1.5, AZ], [-SX - 4.5, AZ], 1); seg([SX + 4.5, AZ], [AX - 1.5, AZ], 1); }
  seg([-SX + 4.5, NZ], [SX - 4.5, NZ], 6); if (NX - 1.5 > SX + 7.5) { seg([-NX + 1.5, NZ], [-SX - 4.5, NZ], 1); seg([SX + 4.5, NZ], [NX - 1.5, NZ], 1); }
  for (const x of [-SX, SX]) seg([x, NZ + 4.5], [x, AZ - 4.5], 3);
  seg([-BX + 1.5, SZ], [-14, SZ], 1, [2.2, 2.6]); seg([-6, SZ], [BX - 1.5, SZ], 3, [2.2, 2.6]); seg([-10, AZ + 4.5], [-10, SZ - 4], 3, [0, .7]);
  wanderers(I, [-19.5, -3.8, 3.5, 2.6], 14);
  birds(I, 10, 30, 20);
}

/* 7. Post office harbour at sunset: contact. A quay round a harbour basin, piers with moored sailboats, the post office square, the lighthouse point, the lookout hill */
function islePost(W, I) {
  const R = I.r, M = MOD(I);
  const CHA = .36, EX = [CHA];
  base(I, { ground: '#a3d17a', ground2: '#b5dc8a', dirt: '#c9a070', rock: '#a07a62', lobes: 5, exits: EX });
  const PAVE = '#dccbb0', ASPH = '#a89a88', QUAY = '#c9b9a0', WATER = '#3f9fc4';
  I.bridgeColor = '#8a5a3a';

  // ---- the harbour basin with stone quay walls, and its channel out to the sea ----
  const BX = 9, BZ = 11, BW = 22, BD = 14;
  I.water(BX, BZ, BW, BD, 0, WATER);
  river(I, [[BX + BW / 2 - .5, BZ], [Math.cos(CHA) * R, Math.sin(CHA) * R]], 3.4, WATER, QUAY);
  for (const [x, z, w, d] of [[BX, BZ - BD / 2 - .2, BW + .8, .4], [BX - BW / 2 - .2, BZ, .4, BD], [BX, BZ + BD / 2 + .2, BW + .8, .4]]) I.add('box', x, .18, z, w, .36, d, '#b0a28c');
  for (const [x, z, w, d] of [[BX + BW / 2 + .2, BZ - 4.6, .4, 4.8], [BX + BW / 2 + .2, BZ + 4.6, .4, 4.8]]) I.add('box', x, .18, z, w, .36, d, '#b0a28c');

  // ---- streets: the quay street, the west street, the south street, the north street ----
  const QZ = 1, WXs = -5.2, SZ = 24.5, NZ = -21;
  const QX0 = -Math.sqrt((R - 2.5) ** 2 - QZ * QZ), SX0 = -Math.sqrt((R - 2.5) ** 2 - SZ * SZ), NX = Math.sqrt((R - 2.5) ** 2 - NZ * NZ);
  streetW(I, [QX0, QZ], [24, QZ], 3, PAVE, ASPH);
  streetW(I, [WXs, QZ], [WXs, SZ], 3, PAVE, ASPH);
  streetW(I, [SX0, SZ], [-SX0, SZ], 3, PAVE, ASPH);
  streetW(I, [-NX, NZ], [NX, NZ], 3, PAVE, ASPH);
  road(I, [-12.2, -6.6], [-12.2, NZ + 3], 2.4, PAVE, .1);
  road(I, [24, QZ], [27.5, -5], 2.4, PAVE, .1);
  // bollards along the quay edge
  for (let x = BX - BW / 2 + 1; x < BX + BW / 2; x += 3) { I.add('cyl', x, .4, BZ - BD / 2 - .55, .3, .5, .3, '#3a3a40'); }

  // ---- piers into the basin, sailboats moored between them ----
  const PIERS = [1.5, 8.5, 15.5], PL = 8.5;
  for (const px of PIERS) {
    const z0 = BZ - BD / 2, zc = z0 + PL / 2;
    I.add('box', px, .5, zc - .4, 1.8, .2, PL + .8, '#b88a5e');
    for (let z = z0 + 1; z <= z0 + PL; z += 2.2) for (const s of [-1, 1]) I.add('cyl', px + s * .85, .05, z, .22, 1.1, .22, '#6b4a35');
    I.decks.push({ x: px, z: zc - .4, hw: .9, hd: PL / 2 + .4, ry: 0, y: .6 });
  }
  const boat = (sail) => {
    const h = I.dyn('hull', I.pick(['#fbf6ec', '#c4563d', '#5e7ea0', '#2e8c86'])), dk = I.dyn('box', '#c9a77a'), m = I.dyn('cyl', '#6b4a35'), bm = I.dyn('cyl', '#6b4a35');
    const s1 = sail ? I.dyn('sail', '#fff8ec') : null, s2 = sail ? I.dyn('sail', I.pick(['#fff8ec', '#ffd9c0', '#e8f4ff'])) : null;
    return (x, z, ry, t, ph) => {
      const bob = Math.sin(t * 1.5 + ph) * .07, roll = Math.sin(t * 1.2 + ph) * .05, c = Math.cos(ry), s = Math.sin(ry), mx = x + c * .25, mz = z - s * .25, y = I.cy + .28 + bob;
      Dyn.set(h, I.cx + x, y, I.cz + z, 2.8, .6, 1.15, ry, roll); Dyn.set(dk, I.cx + x - c * .3, y + .31, I.cz + z + s * .3, 1.2, .04, .7, ry, roll);
      Dyn.set(m, I.cx + mx, y + 1.7, I.cz + mz, .1, 3.2, .1, ry, roll);
      Dyn.set(bm, I.cx + mx - c * .7, y + .75, I.cz + mz + s * .7, .08, 1.4, .08, ry, 0, Math.PI / 2);
      if (s1) { Dyn.set(s1, I.cx + mx, y + .8, I.cz + mz, 1.4, 2.4, 1, ry + Math.PI, -roll); Dyn.set(s2, I.cx + mx + c * .05, y + .6, I.cz + mz - s * .05, 1.15, 2.2, 1, ry, roll); }
    };
  };
  // moored: between the piers, bow toward the quay
  for (const [x, z, sail] of [[5, 12.6, false], [5, 7.6, true], [12, 10, true], [-1.6, 9, false], [19, 8, false]]) { const b = boat(sail), ph = I.rand(0, 6); I.agent((t) => b(x, z, Math.PI / 2, t, ph)); }
  // sailing: two boats run along the open south half of the basin and come about before the walls
  for (let j = 0; j < 2; j++) {
    const b = boat(true), ph = j * 2.4, zz = BZ + BD / 2 - 2 - j * 1.4, half = BW / 2 - 2.4;
    I.agent((t) => { const u = Math.sin(t * .09 + ph), v = Math.cos(t * .09 + ph); b(BX + u * half, zz, v > 0 ? 0 : Math.PI, t, ph); });
  }

  // ---- the post office square on the quay ----
  plaza(I, -4, -4.3, 17, 4.6, QUAY);
  const po = placeM(I, 'PostOffice', -4, -11, 11.5, 0, { fit: 'w', pad: .3 });
  if (po) I.signOn(po, [0, 4.55, 3.68], 'POS · POST', { w: 3.8 * 11.5 / 11, h: .62 * 11.5 / 11, bg: '#fff4e0', fg: '#c4563d', glow: false });
  for (const sx of [-6.8, 5.8]) { const x = -4 + sx, z = -5.4; I.add('cyl', x, .8, z, .9, 1.6, .9, '#d8483a'); I.add('sphere', x, 1.6, z, .9, .6, .9, '#d8483a'); I.add('box', x, 1.2, z + .46, .5, .08, .05, '#2b2320'); I.foot(x, z, 1.1, 1.1, 0); }
  for (const x of [-10.4, 3.6]) placeM(I, 'LampPost', x, -3, 4.4, 0, { pad: .2 });
  placeM(I, 'Bench', -8.5, -2.7, 1.9, Math.PI, { fit: 'w', pad: .3 }); placeM(I, 'Bench', .5, -2.7, 1.9, Math.PI, { fit: 'w', pad: .3 });

  // ---- the lighthouse on its rocky point ----
  const lx = 29, lz = -7.5;
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; I.add('rock', lx + Math.cos(a) * 3.4, .3, lz + Math.sin(a) * 3.4, 1.8, 1.2, 1.6, I.pick(['#a89c90', '#9c9086']), a, Math.PI); }
  const LH = placeM(I, 'Lighthouse', lx, lz, 19.5, 0, { pad: 4 });
  const beam = I.group(lx, 16.6, lz);
  const bmm = new THREE.Mesh(W.geos.cone, new THREE.MeshBasicMaterial({ color: '#fff1c0', transparent: true, opacity: .22, depthWrite: false, toneMapped: false }));
  bmm.scale.set(5, 30, 5); bmm.rotation.z = Math.PI / 2; bmm.position.x = 15; beam.add(bmm); spin(I, beam, 'y', .5);

  // ---- the lookout hill with its lone tree, a bench and the couple watching the sunset ----
  const HX = -22, HZ = 10, HA = 7, HB = 3.5, HC = 6, hy = (x, z) => { const q = 1 - ((x - HX) / HA) ** 2 - ((z - HZ) / HC) ** 2; return q > 0 ? HB * Math.sqrt(q) : 0; };
  I.add('sphere', HX, 0, HZ, HA * 2, HB * 2, HC * 2, '#9ccb6c'); I.foot(HX, HZ, HA * 1.7, HC * 1.7, 0);
  tree(I, HX, HZ - .6, 1.4, 'round', hy(HX, HZ - .6) - .25);
  { const bx = HX + 1.6, bz = HZ + 1.9, by = hy(bx, bz); I.frame(bx, bz, 0, by - .1).add('box', 0, .5, 0, 1.6, .12, .5, '#8a5a3a'); I.frame(bx, bz, 0, by - .1).add('box', 0, .85, -.22, 1.6, .5, .08, '#8a5a3a'); for (const s of [-.6, .6]) I.frame(bx, bz, 0, by - .1).add('box', s, .25, 0, .1, .5, .4, '#3d3a45');
    const a = person(I, { body: '#2b3a5c', static: true }), b = person(I, { body: '#c4563d', static: true }); I.agent((t) => { a(I.cx + bx - .4, I.cy + by + .1, I.cz + bz, 0, -Math.PI / 2); b(I.cx + bx + .4, I.cy + by + .1, I.cz + bz, 0, -Math.PI / 2); }); }

  // ---- coastal houses in rows facing the streets ----
  const HW = 2.5, HD = 2.5, SZE = 5, ST = HW * 2 + .4, opt = { hw: HW, hd: HD, edge: 1.2 }, OFF = 3 + .3 + HD;
  for (const sd of [-1, 1]) {
    rowAlong(I, 'coast', [-NX, NZ], [NX, NZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'coast', [SX0, SZ], [-SX0, SZ], sd * OFF, ST, SZE, opt);
    rowAlong(I, 'coast', [WXs, QZ], [WXs, SZ], sd * OFF, ST, SZE, opt);
  }
  rowAlong(I, 'coast', [QX0, QZ], [24, QZ], -OFF, ST, SZE, opt);
  rowAlong(I, 'coast', [-12.2, -6.6], [-12.2, NZ + 3], -(1.2 + .3 + HD), ST, SZE, opt);
  rowAlong(I, 'coast', [-12.2, -6.6], [-12.2, NZ + 3], 1.2 + .3 + HD, ST, SZE, opt);

  // ---- street lamps: only on land, on the kerbs ----
  const lampOK = (x, z) => I.inside(x, z, 2) && !I.inWater(x, z) && !I.pools.some((p) => I.inRect(p, x, z, 1)) && !I.feet.some((f) => I.inRect(f, x, z, .5)) && !I.decks.some((d) => I.inRect(d, x, z, .8));
  for (let x = QX0 + 4; x < 23; x += 8) { const z = QZ - 1.75; if (Math.abs(x - WXs) > 4 && Math.abs(x + 4) > 2 && lampOK(x, z)) placeM(I, 'LampPost', x, z, 4.4, 0); }
  for (let z = QZ + 5; z < SZ - 4; z += 8) { const x = WXs - 1.75; if (lampOK(x, z)) placeM(I, 'LampPost', x, z, 4.4, 0); }
  for (let x = SX0 + 4; x < -SX0 - 3; x += 9) { const z = SZ - 1.75; if (Math.abs(x - WXs) > 4 && lampOK(x, z)) placeM(I, 'LampPost', x, z, 4.4, 0); }

  // ---- greenery ----
  for (let a = .7; a < 2.9; a += .15) { const d = R - 5 + (I.q(.5) ? 1.1 : 0), x = Math.cos(a) * d, z = Math.sin(a) * d; if (freeSpot(I, x, z, 1.3)) { tree(I, x, z, I.rand(.9, 1.15), I.pick(['palm', 'round', 'palm'])); I.foot(x, z, 1.4, 1.4, 0); } }
  greenery(I, 90, ['palm', 'round', 'round'], 6, R - 3);
  edgePlants(I, 50, R - 6);
  lobeTrees(I, 'palm');
  shoreline(I, EX);

  // ---- paper planes and letters fly out over the roofs ----
  for (let k = 0; k < Math.round(10 * W.Q); k++) {
    const env = k % 3 === 0 && W.geos.envelope, pp = W.geos.paperPlane;
    const pl = I.dyn(env ? 'envelope' : pp ? 'paperPlane' : 'pyr', env ? '#fbf6ec' : '#ffffff'), ph = I.rand(0, 6), rr = I.rand(7, 24), h = I.rand(11, 19), sp = I.rand(.15, .3);
    I.agent((t) => {
      const a = ph + t * sp, x = -4 + Math.cos(a) * rr, z = -6 + Math.sin(a) * rr * .7, y = h + Math.sin(t * .8 + ph) * 1.5;
      const vx = -Math.sin(a), vz = Math.cos(a) * .7, ry = Math.atan2(vx, vz);
      if (env) Dyn.set(pl, I.cx + x, I.cy + y, I.cz + z, 1.1, 1.1, 1.1, ry + Math.sin(t * 1.3 + ph) * .6, Math.sin(t * .9 + ph) * .4, Math.cos(t + ph) * .3);
      else Dyn.set(pl, I.cx + x, I.cy + y, I.cz + z, 1.5, 1.5, 1.5, ry, Math.sin(t * .8 + ph) * .12, -.35 + Math.sin(t + ph) * .15);
    });
  }

  // ---- people: the quay, the piers, the streets, the post office square ----
  const seg = (a, b, n, lane = [2.2, 2.6]) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) pathWalkers(I, [a, b, a], n, { lane }); };
  seg([QX0 + 1.5, QZ], [WXs - 4, QZ], 2); seg([WXs + 4, QZ], [23, QZ], 6);
  seg([WXs, QZ + 4], [WXs, SZ - 4], 4); seg([SX0 + 1.5, SZ], [WXs - 4, SZ], 2); seg([WXs + 4, SZ], [-SX0 - 1.5, SZ], 4);
  seg([-NX + 1.5, NZ], [-8, NZ], 3); seg([0, NZ], [NX - 1.5, NZ], 3); seg([-12.2, -7], [-12.2, NZ + 4], 2, [0, .6]);
  for (const px of PIERS) pathWalkers(I, [[px, BZ - BD / 2 - 1.2], [px, BZ - BD / 2 + PL - .8], [px, BZ - BD / 2 - 1.2]], 1, { lane: [0, .3], speed: .6 });
  { const f = person(I, { body: '#2e8c86', static: true }), fx = PIERS[2], fz = BZ - BD / 2 + PL - .6, rod = I.dyn('cyl', '#3a2a22'); I.foot(fx, fz, .8, .8, 0); I.agent((t) => { f(I.cx + fx, I.cy + .6, I.cz + fz, 0, -Math.PI / 2); Dyn.set(rod, I.cx + fx + .2, I.cy + 1.8, I.cz + fz + 1.1, .05, 2.6, .05, 0, -.9 + Math.sin(t * .7) * .05); }); }
  wanderers(I, [-12, -5.2, 4, -2.2], 8);
  pathWalkers(I, [[WXs + 4, QZ], [20, QZ]], 1, { kind: 'dog', lane: [2.3, 2.5] });
  birds(I, 14, 30, 14, { color: '#ffffff', size: 1.2 });
}

/* =================== WORLD =================== */
export const ISLES = [
  { key: 'hero', name: 'Departure', fn: isleStation, p: [0, 0, 0], r: 36, shot: { a: .45, d: 104, h: 52 } },
  { key: 'about', name: 'Training ground', fn: isleDojo, p: [2000, 0, 0], r: 37, shot: { a: -.25, d: 106, h: 54 } },
  { key: 'snapsi', name: 'Pasar malam', fn: isleMarket, p: [4000, 0, 0], r: 40, shot: { a: .3, d: 108, h: 54 } },
  { key: 'ai', name: 'Neon district', fn: isleNeon, p: [6000, 0, 0], r: 38, shot: { a: -.3, d: 118, h: 62 } },
  { key: 'security', name: "Investigator's alley", fn: isleInvestigate, p: [8000, 0, 0], r: 38, shot: { a: .35, d: 110, h: 56 } },
  { key: 'quests', name: 'Guild hall', fn: isleGuild, p: [10000, 0, 0], r: 40, shot: { a: -.3, d: 112, h: 56 } },
  { key: 'academy', name: 'Academy', fn: isleAcademy, p: [12000, 0, 0], r: 38, shot: { a: .3, d: 110, h: 56 } },
  { key: 'contact', name: 'Harbour post office', fn: islePost, p: [14000, 0, 0], r: 38, shot: { a: -.2, d: 108, h: 50 } },
];

export const SPACING = 2000;

/* Builds every world. Each world sits far from the others, so only one is ever on screen. */
export function buildWorld(W, decorate) {
  W.isles = [];
  ISLES.forEach((d, i) => {
    const I = mkIsle(W, i, d.p[0], d.p[1], d.p[2], d.r, 1000 + i * 77);
    W.isles.push(I);
    W.kit = I.kit;
    d.fn(W, I);
    const neon = d.key === 'ai';
    for (const l of I.lobes) flora(I, l.x, l.z, l.y, neon ? 3 : 8, l.r * .75, neon ? 'neon' : 'green');
    for (let a = 0; a < 6.283; a += .2) { const rr = I.r - .8; flora(I, Math.cos(a) * rr, Math.sin(a) * rr, 0, 1, .4, neon ? 'neon' : 'edge'); }
    autoBridges(I);
    if (decorate) decorate(I, i);
  });
  W.kit = null;
}
