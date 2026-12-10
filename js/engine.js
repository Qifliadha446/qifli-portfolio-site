import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
export { THREE };

export function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _c = new THREE.Color();
export function col(c) { return _c.set(c).clone(); }

function prismGeo() {
  const A = [-.5, -.5, .5], B = [.5, -.5, .5], C = [0, .5, .5];
  const a = [-.5, -.5, -.5], b = [.5, -.5, -.5], c = [0, .5, -.5];
  const tris = [A, B, C, a, c, b, A, a, b, A, b, B, A, C, c, A, c, a, B, b, c, B, c, C];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

function rockGeo() {
  let g = new THREE.ConeGeometry(0.5, 1, 7, 3, false);
  const p = g.attributes.position, r = rng(7);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < 0.49) {
      const k = 1 + (r() - .5) * .35;
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (r() - .5) * .08);
    }
  }
  g.rotateX(Math.PI);
  g = g.toNonIndexed(); g.computeVertexNormals();
  return g;
}

function wingGeo() {
  const g = new THREE.BufferGeometry();
  const v = [0, 0, -.3, 0, 0, .3, -1, .45, 0, 0, 0, .3, 0, 0, -.3, 1, .45, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export function makeGeos() {
  const box = new THREE.BoxGeometry(1, 1, 1);
  return {
    box,
    cyl: new THREE.CylinderGeometry(.5, .5, 1, 10),
    cone: new THREE.ConeGeometry(.5, 1, 8),
    pyr: new THREE.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4),
    prism: prismGeo(),
    sphere: new THREE.IcosahedronGeometry(.5, 1),
    rock: rockGeo(),
    torus: new THREE.TorusGeometry(.5, .06, 6, 24),
    ring: new THREE.TorusGeometry(.5, .018, 6, 48),
    wing: wingGeo(),
  };
}

export function makeMats() {
  const data = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
  const grad = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const toon = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad });
  const toon2 = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, side: THREE.DoubleSide });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const cloud = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad, emissive: '#9c8678' });
  const cache = new Map();
  return {
    grad, toon, toon2, glow, cloud,
    solid(c) {
      const k = 'c' + c;
      if (!cache.has(k)) cache.set(k, new THREE.MeshToonMaterial({ color: c, gradientMap: grad }));
      return cache.get(k);
    },
    lit(c) {
      const k = 'g' + c;
      if (!cache.has(k)) cache.set(k, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      return cache.get(k);
    },
  };
}

const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';

/* Static instanced batches: one draw call per geometry type, toon or glowing. */
export class Kit {
  constructor() { this.items = {}; }
  add(type, x, y, z, sx, sy, sz, color, ry = 0, rx = 0, rz = 0) {
    (this.items[type] || (this.items[type] = [])).push([x, y, z, sx, sy, sz, color, rx, ry, rz]);
  }
  build(scene, geos, mats) {
    for (const key of Object.keys(this.items)) {
      const glow = key.startsWith('g:');
      const gname = glow ? key.slice(2) : key;
      const list = this.items[key];
      const mat = glow ? mats.glow : gname === 'cloud' ? mats.cloud : (gname === 'wing' ? mats.toon2 : mats.toon);
      const m = new THREE.InstancedMesh(geos[gname === 'cloud' ? 'sphere' : gname], mat, list.length);
      list.forEach((it, i) => {
        dummy.position.set(it[0], it[1], it[2]);
        dummy.rotation.set(it[7], it[8], it[9]);
        dummy.scale.set(it[3], it[4], it[5]);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        m.setColorAt(i, _c.set(it[6]));
      });
      m.computeBoundingSphere();
      scene.add(m);
    }
    this.items = {};
  }
}

/* Dynamic instanced batches for everything that moves. */
export class Dyn {
  constructor(scene, geos, mats) {
    this.scene = scene; this.geos = geos; this.mats = mats; this.b = {};
  }
  batch(name, cap = 2500) {
    if (!this.b[name]) {
      const glow = name.startsWith('g:');
      const g = this.geos[glow ? name.slice(2) : name];
      const mat = glow ? this.mats.glow : (name === 'wing' ? this.mats.toon2 : this.mats.toon);
      const m = new THREE.InstancedMesh(g, mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.count = 0;
      this.scene.add(m);
      this.b[name] = m;
    }
    return this.b[name];
  }
  alloc(name, color) {
    const m = this.batch(name);
    const i = m.count++;
    m.setColorAt(i, _c.set(color));
    dummy.position.set(0, -9999, 0); dummy.scale.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    return [m, i];
  }
  static set(h, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix(); h[0].setMatrixAt(h[1], dummy.matrix);
  }
  flush() {
    for (const m of Object.values(this.b)) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}

/* Water (flat, merged) and waterfalls. */
export class Waters {
  constructor() { this.flat = []; this.falls = []; }
  quad(p, color) { this.flat.push([p, color]); }
  rect(x, y, z, w, d, ry, color) {
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2;
    const pt = (ox, oz) => [x + ox * c + oz * s, y, z - ox * s + oz * c];
    this.quad([pt(-hw, -hd), pt(-hw, hd), pt(hw, hd), pt(hw, -hd)], color);
  }
  fall(x, y, z, w, h, ry, color) { this.falls.push([x, y, z, w, h, ry, color]); }
  build(scene) {
    const pos = [], cols = [];
    for (const [p, color] of this.flat) {
      _c.set(color);
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); cols.push(_c.r, _c.g, _c.b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 } }]),
      fog: true,
      vertexShader: `varying vec3 vW; varying vec3 vC;
        #include <fog_pars_vertex>
        void main(){ vC=color; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float time; varying vec3 vW; varying vec3 vC;
        #include <fog_pars_fragment>
        void main(){ float n=sin(vW.x*.55+time*1.1)*sin(vW.z*.6-time*.8);
          float s=smoothstep(.82,.97,sin(vW.x*.3+vW.z*.45+n*1.6+time*.7)*.5+.5);
          vec3 c=vC*(.92+.08*n)+s*.4;
          gl_FragColor=vec4(c,1.0);
          #include <fog_fragment>
        }`,
      vertexColors: true,
    });
    const m = new THREE.Mesh(g, this.mat); m.position.y = 0.06; scene.add(m);

    const fp = [], fu = [], fc = [];
    for (const [x, y, z, w, h, ry, color] of this.falls) {
      const c = Math.cos(ry), s = Math.sin(ry);
      const P = (ox, oy) => [x + ox * c, y - oy, z - ox * s];
      const v = [P(-w / 2, 0), P(w / 2, 0), P(w / 2, h), P(-w / 2, h)];
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      _c.set(color);
      for (const i of [0, 2, 1, 0, 3, 2]) { fp.push(...v[i]); fu.push(...uv[i]); fc.push(_c.r, _c.g, _c.b); }
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
    fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
    this.fmat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
      vertexShader: `varying vec2 vU; varying vec3 vC; void main(){ vU=uv; vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `uniform float time; varying vec2 vU; varying vec3 vC;
        void main(){ float s=fract(vU.y*5.0-time*1.6+sin(vU.x*20.0)*.15);
          float streak=smoothstep(.0,.15,s)*smoothstep(.5,.2,s);
          float edge=smoothstep(0.,.15,vU.x)*smoothstep(1.,.85,vU.x);
          vec3 c=mix(vC,vec3(1.0),streak*.55);
          float a=edge*(1.0-smoothstep(.35,1.0,vU.y))*.92;
          gl_FragColor=vec4(c,a); }`,
    });
    scene.add(new THREE.Mesh(fg, this.fmat));
  }
  tick(t) { if (this.mat) this.mat.uniforms.time.value = t; if (this.fmat) this.fmat.uniforms.time.value = t; }
}

/* Canvas text signs. */
export function signMesh(text, { w = 4, h = 1.2, bg = '#1c2140', fg = '#ff5c8a', glow = true, font = '800', vertical = false, border = '#2b2320' } = {}) {
  const S = 128, cw = Math.round(S * w), ch = Math.round(S * h);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
  g.lineWidth = 10; g.strokeStyle = border; g.strokeRect(5, 5, cw - 10, ch - 10);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (glow) { g.shadowColor = fg; g.shadowBlur = 18; }
  if (vertical) {
    const chars = [...text]; const step = (ch - 30) / chars.length;
    g.font = `${font} ${Math.min(step * .85, cw * .7)}px "Dela Gothic One", "Arial Black", sans-serif`;
    chars.forEach((c, i) => g.fillText(c, cw / 2, 15 + step * (i + .5)));
  } else {
    let fs = ch * .58; g.font = `${font} ${fs}px "Dela Gothic One", "Arial Black", sans-serif`;
    while (g.measureText(text).width > cw * .88 && fs > 10) { fs -= 2; g.font = `${font} ${fs}px "Dela Gothic One", "Arial Black", sans-serif`; }
    g.fillText(text, cw / 2, ch / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return m;
}

/* Sky dome with gradient, sun and soft glow. */
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() },
      sunCol: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, .2, -1).normalize() },
    },
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }`,
    fragmentShader: `uniform vec3 top,mid,bot,sunCol; uniform vec3 sunDir; varying vec3 vD;
      void main(){ float h=vD.y; vec3 c = h>0.0 ? mix(mid,top,pow(clamp(h,0.,1.),.55)) : mix(mid,bot,pow(clamp(-h,0.,1.),.45));
        float d=max(dot(normalize(vD),sunDir),0.0);
        c += sunCol*pow(d,40.0)*.35 + sunCol*pow(d,6.0)*.12;
        c = mix(c, sunCol*1.3, smoothstep(.9988,.9993,d));
        gl_FragColor=vec4(c,1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

/* Ink outline + screentone post pass. */
export function makePost(renderer) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  rt.depthTexture = new THREE.DepthTexture(4, 4);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, res: { value: new THREE.Vector2() },
      near: { value: .5 }, far: { value: 2000 }, px: { value: 1 }, ink: { value: new THREE.Color('#2b2320') },
      tone: { value: .2 }, time: { value: 0 }, warm: { value: new THREE.Color('#ffb98a') },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tColor, tDepth; uniform vec2 res; uniform float near, far, px, tone, time; uniform vec3 ink, warm; varying vec2 vUv;
      float lin(vec2 uv){ float d=texture2D(tDepth,uv).x; float z=d*2.0-1.0; return (2.0*near*far)/(far+near-z*(far-near)); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 o=px/res; float raw=texture2D(tDepth,vUv).x;
        vec3 c=texture2D(tColor,vUv).rgb;
        float d0=lin(vUv);
        float dl=lin(vUv-vec2(o.x,0.)), dr=lin(vUv+vec2(o.x,0.)), du=lin(vUv+vec2(0.,o.y)), dd=lin(vUv-vec2(0.,o.y));
        float lap=(abs(dl+dr-2.0*d0)+abs(du+dd-2.0*d0))/d0;
        float eD=smoothstep(.03,.09,lap);
        vec3 cl=texture2D(tColor,vUv-vec2(o.x,0.)).rgb, cr=texture2D(tColor,vUv+vec2(o.x,0.)).rgb, cu=texture2D(tColor,vUv+vec2(0.,o.y)).rgb, cd=texture2D(tColor,vUv-vec2(0.,o.y)).rgb;
        vec3 sc=sqrt(max(c,0.)); float cE=length(sqrt(max(cl,0.))-sqrt(max(cr,0.)))+length(sqrt(max(cu,0.))-sqrt(max(cd,0.)));
        float eC=smoothstep(.22,.5,cE);
        float fade=1.0-smoothstep(150.0,420.0,d0);
        float sky=step(.99999,raw);
        float e=max(eD,eC*.7)*fade*(1.0-sky*0.0);
        float L=dot(sc,vec3(.299,.587,.114));
        vec2 p=gl_FragCoord.xy/(px*4.5); p=mat2(.7071,-.7071,.7071,.7071)*p;
        float dd2=length(fract(p)-.5);
        float r=smoothstep(.62,.2,L)*.42;
        float dots=1.0-smoothstep(r-.06,r+.06,dd2);
        c*=1.0-tone*dots*(1.0-sky)*fade;
        c=mix(c,ink*.25,clamp(e,0.,1.)*.92);
        vec2 q=vUv-.5; c*=1.0-dot(q,q)*.35; c+=warm*.025*(1.0-vUv.y);
        c+=(h(gl_FragCoord.xy+fract(time))-.5)*.012;
        gl_FragColor=vec4(c,1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    rt, mat,
    setSize(w, h, dpr) {
      rt.setSize(Math.round(w * dpr), Math.round(h * dpr));
      mat.uniforms.res.value.set(Math.round(w * dpr), Math.round(h * dpr));
      mat.uniforms.px.value = Math.max(1, dpr * .85);
    },
    render(r, s, c, t) {
      mat.uniforms.near.value = c.near; mat.uniforms.far.value = c.far; mat.uniforms.time.value = t;
      r.setRenderTarget(rt); r.render(s, c); r.setRenderTarget(null); r.render(scene, cam);
    },
  };
}
