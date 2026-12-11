import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MAP } from './assetmap.js';

/* Loads the CC0 model packs, turns them into matte instanced meshes, and runs animated characters. */
const dummy = new THREE.Object3D();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _c = new THREE.Color();

export class Models {
  constructor(W) {
    this.W = W; this.list = []; this.actors = []; this.parts = {}; this.ready = false;
  }
  /* static or movable placement; fit: 'h' (height) or 'w' (widest footprint side) */
  add(name, x, y, z, size, ry = 0, o = {}) {
    const p = { name, x, y, z, size, ry, tint: o.tint || null, body: o.body || null, fit: o.fit || 'h', fb: o.fb || null, dyn: !!o.dyn, box: o.box || null, idx: [] };
    this.list.push(p);
    return p;
  }
  actor(file, o) { const a = { file, ...o }; this.actors.push(a); return a; }

  toon(src, cache) {
    if (cache.has(src.uuid)) return cache.get(src.uuid);
    const map = src.map || null;
    const mask = src.alphaTest > 0 || src.transparent;
    const tinted = !!(map && map.name && map.name.startsWith('TINT_'));
    const m = new THREE.MeshStandardMaterial({
      color: map ? 0xffffff : src.color, map, roughness: map ? .85 : Math.max(.45, src.roughness ?? .85), metalness: 0, vertexColors: false,
      alphaTest: mask ? .45 : 0, side: mask ? THREE.DoubleSide : THREE.FrontSide,
    });
    // lit windows, bulbs and embers keep their glow (bright enough for bloom)
    if (src.emissive && src.emissive.getHex() !== 0) { m.emissive.copy(src.emissive); m.emissiveIntensity = Math.min(4, Math.max(1, src.emissiveIntensity || 1)) * 1.1;
      // the cyber towers have a lot of lit surface: keep windows soft and neon crisp so the city doesn't wash out
      if (src.name.startsWith('cy_win')) m.emissiveIntensity = .55; else if (src.name.startsWith('neon_')) m.emissiveIntensity = Math.min(m.emissiveIntensity, 2.2); }
    if (tinted) m.color.setScalar(1.25);
    m.userData.tint = tinted;
    cache.set(src.uuid, m);
    return m;
  }

  /* step 1, before the worlds are built: fetch the packs and describe every model */
  async prefetch(base) {
    const loader = new GLTFLoader();
    this.loader = loader; this.base = base;
    const get = (f) => loader.loadAsync(MAP[f] || base + f);
    const packs = await Promise.all(['nature.glb', 'city.glb', 'scifi.glb', 'pasar.glb', 'kit2.glb', 'kit3.glb', 'kit4.glb', 'kit5.glb', 'kit6.glb'].map(get));
    if (this.cancelled) return;
    const cache = this.cache = new Map();
    const roots = {};
    for (const g of packs) {
      g.scene.updateMatrixWorld(true);
      for (const r of g.scene.children) roots[r.name] = { root: r, anims: g.animations };
    }
    // describe every model: sub-meshes with matrices relative to its root, plus its bounds
    for (const [name, { root }] of Object.entries(roots)) {
      const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
      const box = new THREE.Box3();
      const subs = [];
      root.traverse((o) => {
        if (!o.isMesh || o.isSkinnedMesh) return;
        const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
        box.union(g.boundingBox.clone().applyMatrix4(rel));
        subs.push({ geo: g, mat: this.toon(o.material, cache), rel });
      });
      if (subs.length) this.parts[name] = { subs, box };
    }
    this.roots = roots;
    this.fetched = true;
  }
  /* step 2, after the worlds are built: instance every placement and start the characters */
  async finish() {
    if (!this.fetched) throw new Error('models not fetched');
    this.buildInstances();
    await this.loadActors(this.loader, this.base, this.cache);
    this.ready = true;
  }
  has(name) { return !!this.parts[name]; }
  /* world position of a point given in the model's own coordinates (y up, front +z) for a placement */
  local(p, v) { return new THREE.Vector3(v[0], v[1], v[2]).applyMatrix4(this.matrixFor(p)); }
  /* half extents of a placement on the ground, before its rotation */
  half(p) {
    const P = this.parts[p.name], sz = P.box.getSize(new THREE.Vector3());
    if (p.box) return [p.box[0] / 2, p.box[2] / 2];
    const s = p.fit === 'w' ? p.size / Math.max(sz.x, sz.z) : p.size / sz.y;
    return [sz.x * s / 2, sz.z * s / 2];
  }
  dims(name) { const P = this.parts[name]; return P ? P.box.getSize(new THREE.Vector3()) : null; }
  /* plain float geometry of a single-mesh model, in its own coordinates (for the moving crowds) */
  geometry(name) {
    const P = this.parts[name]; if (!P) return null;
    const { geo, rel } = P.subs[0];
    const out = new THREE.BufferGeometry(), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(rel);
    const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
    const fp = new Float32Array(n * 3), fn = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(rel); fp.set([v.x, v.y, v.z], i * 3);
      if (nor) { v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); fn.set([v.x, v.y, v.z], i * 3); }
    }
    out.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    if (nor) out.setAttribute('normal', new THREE.BufferAttribute(fn, 3)); else out.computeVertexNormals();
    if (geo.index) out.setIndex(Array.from(geo.index.array));
    return out;
  }
  /* a separate copy of a model (for big moving pieces like the Ferris wheel), origin at the model's own origin */
  spawn(name, scale = 1) {
    const P = this.parts[name]; if (!P) return null;
    const g = new THREE.Group();
    for (const sub of P.subs) {
      const m = new THREE.Mesh(sub.geo, sub.mat); m.matrixAutoUpdate = false; m.matrix.copy(sub.rel); m.castShadow = true; m.receiveShadow = true; g.add(m);
    }
    g.scale.setScalar(scale);
    return g;
  }

  matrixFor(p) {
    const P = this.parts[p.name], b = P.box, sz = b.getSize(new THREE.Vector3());
    const s = p.fit === 'w' ? p.size / Math.max(sz.x, sz.z) : p.size / sz.y;
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.ry, 0);
    if (p.box) dummy.scale.set(p.box[0] / sz.x, p.box[1] / sz.y, p.box[2] / sz.z); else dummy.scale.setScalar(s);
    dummy.updateMatrix();
    return _m.copy(dummy.matrix).multiply(_m2.makeTranslation(-cx, -b.min.y, -cz));
  }

  buildInstances() {
    const groups = {};
    for (const p of this.list) { if (!this.parts[p.name]) { if (p.fb) p.fb(); continue; } (groups[p.name] = groups[p.name] || []).push(p); }
    this.meshes = [];
    for (const [name, ps] of Object.entries(groups)) {
      this.parts[name].subs.forEach((sub, si) => {
        const im = new THREE.InstancedMesh(sub.geo, sub.mat, ps.length);
        ps.forEach((p, i) => {
          im.setMatrixAt(i, _m2.copy(this.matrixFor(p)).multiply(sub.rel));
          const tint = sub.mat.userData.tint ? (p.tint || '#8fcf6a') : (p.body || '#ffffff');
          im.setColorAt(i, _c.set(tint));
          p.idx.push([im, i, sub.rel]);
        });
        if (ps.some((p) => p.dyn)) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; }
        else im.computeBoundingSphere();
        im.castShadow = true; im.receiveShadow = true;
        this.W.scene.add(im); this.meshes.push(im);
      });
    }
  }

  /* move a dynamic placement */
  move(p, x, y, z, ry) {
    if (!p.idx.length) return;
    p.x = x; p.y = y; p.z = z; p.ry = ry;
    const M = this.matrixFor(p).clone();
    for (const [im, i, rel] of p.idx) { im.setMatrixAt(i, _m2.copy(M).multiply(rel)); im.instanceMatrix.needsUpdate = true; }
  }

  async loadActors(loader, base, cache) {
    if (!this.actors.length) return;
    const files = [...new Set(this.actors.map((a) => a.file))];
    const chars = {};
    const [gen, mov] = await Promise.all([loader.loadAsync(MAP['chars/Rig_Medium_General.glb'] || base + 'chars/Rig_Medium_General.glb'), loader.loadAsync(MAP['chars/Rig_Medium_MovementBasic.glb'] || base + 'chars/Rig_Medium_MovementBasic.glb')]);
    const clips = {}; for (const c of [...gen.animations, ...mov.animations]) clips[c.name] = c;
    await Promise.all(files.filter((f) => f.endsWith('.glb')).map(async (f) => { chars[f] = await loader.loadAsync(MAP['chars/' + f] || base + 'chars/' + f); }));
    const drone = this.roots && this.roots.Enemy_EyeDrone;
    for (const a of this.actors) {
      let src, animSet;
      if (a.file === 'drone' && drone) { src = drone.root; animSet = Object.fromEntries(drone.anims.map((c) => [c.name, c])); }
      else if (chars[a.file]) { src = chars[a.file].scene; animSet = clips; }
      else continue;
      const obj = SkeletonUtils.clone(src);
      obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0);
      obj.traverse((o) => { if (o.isMesh) { o.material = this.toon(o.material, cache); o.frustumCulled = false; o.castShadow = true; } });
      const box = new THREE.Box3().setFromObject(obj), h = box.max.y - box.min.y || 1;
      const inner = new THREE.Group(); obj.scale.setScalar((a.size || 2.3) / h); obj.position.y = -box.min.y * obj.scale.y; inner.add(obj);
      this.W.scene.add(inner);
      const mixer = new THREE.AnimationMixer(obj);
      const acts = {};
      for (const n of a.anims || ['Idle_A']) if (animSet[n]) { acts[n] = mixer.clipAction(animSet[n]); }
      let cur = null;
      const play = (n) => { if (cur === n || !acts[n]) return; const prev = cur && acts[cur]; const nx = acts[n].reset().play(); if (prev) nx.crossFadeFrom(prev, .25, false); cur = n; };
      play((a.anims || ['Idle_A'])[0]);
      mixer.update(Math.random() * 3);
      a.obj = inner; a.mixer = mixer; a.play = play;
      this.W.agents.push({ isle: a.isle, f: (t, dt) => { a.update(inner, t, dt, play); mixer.update(dt); } });
    }
  }
}
