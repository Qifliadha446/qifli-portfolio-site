import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, Effect, EffectAttribute, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect,
} from 'postprocessing';
import { N8AOPostPass } from './vendor/N8AO.js';

/* Exposure before tone mapping. */
class ExposureEffect extends Effect {
  constructor() {
    super('Exposure', `uniform float exposure;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){ outputColor=vec4(inputColor.rgb*exposure, inputColor.a); }`,
    { uniforms: new Map([['exposure', new THREE.Uniform(1)]]) });
  }
}

/* Per-world colour grade and a soft vignette, after tone mapping. */
class GradeEffect extends Effect {
  constructor() {
    super('Grade', `uniform vec3 tint; uniform vec3 lift; uniform float sat; uniform float con;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c=inputColor.rgb;
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,sat);
        c=(c-.18)*con+.18;
        c=c*tint+lift;
        vec2 q=uv-.5; c*=1.0-dot(q,q)*.42;
        outputColor=vec4(max(c,0.0),inputColor.a);
      }`,
    { uniforms: new Map([['tint', new THREE.Uniform(new THREE.Vector3(1, 1, 1))], ['lift', new THREE.Uniform(new THREE.Vector3())], ['sat', new THREE.Uniform(1)], ['con', new THREE.Uniform(1)]]) });
  }
}

/* Soft blur that only starts well behind the island, so the island itself is always sharp. */
class BackBlurEffect extends Effect {
  constructor() {
    super('BackBlur', `uniform float startD; uniform float endD; uniform float radius;
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor){
        float vz = -getViewZ(depth);
        float k = smoothstep(startD, endD, vz);
        if (k < .01) { outputColor = inputColor; return; }
        vec3 acc = inputColor.rgb; float n = 1.0;
        for (int i = 0; i < 16; i++) {
          float a = float(i) * 2.39996, r = sqrt(float(i) + .5) / 4.0;
          acc += texture2D(inputBuffer, uv + vec2(cos(a), sin(a)) * r * radius * k * texelSize).rgb; n += 1.0;
        }
        outputColor = vec4(acc / n, inputColor.a);
      }`,
    { attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION, uniforms: new Map([['startD', new THREE.Uniform(150)], ['endD', new THREE.Uniform(400)], ['radius', new THREE.Uniform(7)]]) });
  }
}

export function makeComposer(renderer, scene, camera, { quality = 'high' } = {}) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  const size = renderer.getSize(new THREE.Vector2());
  let ao = null;
  composer.addPass(new RenderPass(scene, camera));
  const noAO = /[?&]noao/.test(location.search);
  if (!noAO) try {
    ao = new N8AOPostPass(scene, camera, size.x, size.y);
    ao.configuration.aoRadius = 3.2;
    ao.configuration.distanceFalloff = 1.2;
    ao.configuration.intensity = 2.4;
    ao.configuration.gammaCorrection = false;
    ao.configuration.halfRes = quality !== 'high';
    ao.setQualityMode(quality === 'high' ? 'Medium' : 'Low');
    composer.addPass(ao);
  } catch (e) {
    console.warn('AO unavailable', e);
  }
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: .25, intensity: .8, radius: .72 });
  const exposure = new ExposureEffect();
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
  const grade = new GradeEffect();
  composer.addPass(new EffectPass(camera, bloom, exposure, tone, grade));
  // blur only far behind the island: the whole island stays sharp, the distant backdrop softens
  const back = new BackBlurEffect();
  composer.addPass(new EffectPass(camera, back));
  composer.addPass(new EffectPass(camera, new SMAAEffect()));

  return {
    composer, ao,
    setSize(w, h) { composer.setSize(w, h, false); },
    setEnv(env) {
      const g = env.grade;
      bloom.intensity = env.bloom * 1.25 + .15;
      bloom.luminanceMaterial.threshold = env.bloomT || 1.0;
      exposure.uniforms.get('exposure').value = g.exp * 1.1;
      grade.uniforms.get('tint').value.set(...g.tint);
      grade.uniforms.get('lift').value.set(...g.lift);
      grade.uniforms.get('sat').value = g.sat * 1.12;
      grade.uniforms.get('con').value = g.con;
      if (ao) ao.configuration.color = new THREE.Color(env.sky.bot).multiplyScalar(.15);
    },
    setFocus(d) { back.uniforms.get('startD').value = d + 60; back.uniforms.get('endD').value = d + 320; },
    render(dt) { composer.render(dt); },
  };
}
