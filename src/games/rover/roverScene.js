// صحنهٔ سه‌بعدی «ماه‌نورد»: پهنهٔ بزرگ ماه با ۳۰ دهانهٔ نام‌دار، ۱۰ مأموریت نمونه‌برداری،
// ماه‌نورد سوم‌شخص، کریستال‌های یخی، چرخهٔ شب و روز، زمین در آسمان و برچسب‌های سه‌بعدی دهانه‌ها

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  createRenderer,
  createComposer,
  createAtmosphereMaterial,
  createEarthMaterial,
  createCloudMaterial,
  createStarfield,
  createMilkyWay,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
} from '../../engine/three.js';
import { makeParticleSystem } from '../../engine/particles.js';
import { makeEarthTextures, makeGlowTexture, makeHaloTexture, makeNebulaTexture, makeRockMaps } from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32, valueNoise2D } from '../../utils/noise.js';
import { CRATERS, CRATER_BY_ID, MARIA, ROVER_MISSIONS, WORLD_HALF, WORLD_BOUND } from './roverData.js';

const TAU = Math.PI * 2;
const DAY_LENGTH = 150; // ثانیه برای یک چرخهٔ کامل شبانه‌روز
const MAX_CRYSTALS = 24;
const MAX_PODS = 4;
const EDGE_START = 236;
const EDGE_SPAN = 42;
const BOUND = WORLD_BOUND - 5;
const UP = new THREE.Vector3(0, 1, 0);

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ============================================================
   دهانه‌های کوچک تصادفی (فقط برای بافت طبیعی‌تر سطح)
============================================================ */
const SMALL_CRATERS = (() => {
  const rand = mulberry32(4242);
  const out = [];
  let guard = 0;
  while (out.length < 64 && guard < 2200) {
    guard++;
    const x = (rand() * 2 - 1) * 262;
    const z = (rand() * 2 - 1) * 262;
    if (Math.hypot(x, z) < 16) continue;
    if (CRATERS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r * 1.3 + 5)) continue;
    if (out.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 7)) continue;
    out.push({ x, z, r: 2.4 + rand() * 5.4, d: 0.4 + rand() * 0.95 });
  }
  return out;
})();

/* ============================================================
   ارتفاع‌سنج رویه‌ای پهنهٔ ماه
============================================================ */
export function terrainHeight(x, z) {
  let h =
    Math.sin(x * 0.019) * 1.7 +
    Math.cos(z * 0.023) * 1.5 +
    Math.sin((x + z) * 0.012 + 1.2) * 2.2 +
    Math.cos((x - z) * 0.015) * 1.3 +
    Math.sin(x * 0.058 + 1.3) * 0.62 +
    Math.cos(z * 0.066 + 0.4) * 0.55 +
    Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.26 +
    Math.sin(x * 0.31 + Math.sin(z * 0.21) * 1.3) * Math.cos(z * 0.27 + Math.sin(x * 0.17)) * 0.12 +
    (Math.abs(Math.sin(x * 0.085 + Math.cos(z * 0.075) * 2.0)) - 0.5) * 0.5;

  for (let i = 0; i < CRATERS.length; i++) {
    const c = CRATERS[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const rMax = c.r * 1.45;
    if (dx > rMax || dx < -rMax || dz > rMax || dz < -rMax) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < rMax) {
      const t = d / c.r;
      const depth = c.d * 1.18;
      const bowl = t < 1 ? -depth * Math.pow(1 - t * t, 1.55) : 0;
      const rim = depth * 0.4 * Math.exp(-Math.pow((t - 1) / 0.2, 2));
      // قلهٔ مرکزی دهانه‌های بزرگ
      const peak = c.r > 12 ? depth * 0.22 * Math.exp(-Math.pow(t / 0.17, 2)) : 0;
      h += bowl + rim + peak;
    }
  }
  for (let i = 0; i < SMALL_CRATERS.length; i++) {
    const c = SMALL_CRATERS[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const rMax = c.r * 1.3;
    if (dx > rMax || dx < -rMax || dz > rMax || dz < -rMax) continue;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < rMax) {
      const t = d / c.r;
      const bowl = t < 1 ? -c.d * Math.pow(1 - t * t, 1.5) : 0;
      const rim = c.d * 0.32 * Math.exp(-Math.pow((t - 1) / 0.24, 2));
      h += bowl + rim;
    }
  }
  // رشته‌کوه‌های پیرامونی در لبه‌های مربع پهنه
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > EDGE_START) {
    const k = clamp((edge - EDGE_START) / EDGE_SPAN, 0, 1);
    const prof = k * k * (3 - 2 * k);
    const along = Math.abs(x) > Math.abs(z) ? z : x;
    const vary =
      15 +
      Math.sin(along * 0.042 + 0.7) * 3.6 +
      Math.sin(along * 0.12 + 2.1) * 1.9 +
      Math.sin(along * 0.29 + 0.5) * 0.8 +
      Math.sin(along * 0.066 + (x + z) * 0.01) * 2.2;
    h += prof * vary + k * 2.2;
  }
  return h;
}

function terrainNormal(x, z, out) {
  const e = 0.95;
  const hx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const hz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return out.set(-hx, 1, -hz).normalize();
}

/* ============================================================
   ساخت صحنه
============================================================ */
/** بافت سایهٔ نرم تماسی زیر جسم */
function makeBlobTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 3, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.62)');
  gr.addColorStop(0.5, 'rgba(0,0,0,0.34)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/* ============================================================
   بافت‌های واقع‌گرایانهٔ سنگ‌ریزهٔ ماه (آلبدو + نرمال) — با کش بوم
============================================================ */
function tileHash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function tileValue(x, y, period, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wrap = (v) => ((v % period) + period) % period;
  const xa = wrap(x0);
  const xb = wrap(x0 + 1);
  const ya = wrap(y0);
  const yb = wrap(y0 + 1);
  const v00 = tileHash(xa, ya, seed);
  const v10 = tileHash(xb, ya, seed);
  const v01 = tileHash(xa, yb, seed);
  const v11 = tileHash(xb, yb, seed);
  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}
function tileFbm(u, v, basePeriod, octaves, seed) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const p = basePeriod * freq;
    sum += amp * tileValue(u * p, v * p, p, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

let _regolithCanvases = null;
function buildRegolithCanvases() {
  if (_regolithCanvases) return _regolithCanvases;
  const S = 512;
  const hgt = new Float32Array(S * S);
  const rr = mulberry32(90210);
  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const n = tileFbm(u, v, 6, 4, 11);
      const ridged = 1 - Math.abs(tileFbm(u, v, 12, 2, 29) * 2 - 1);
      hgt[y * S + x] = 0.5 + (n - 0.5) * 0.62 + (ridged - 0.5) * 0.14;
    }
  }
  const stamp = (cxp, cyp, radPx, depth, rimK) => {
    const r = Math.ceil(radPx * 1.45);
    const cx = Math.round(cxp);
    const cy = Math.round(cyp);
    for (let dy = -r; dy <= r; dy++) {
      const yy = ((cy + dy) % S + S) % S;
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.hypot(dx, dy) / radPx;
        if (d > 1.45) continue;
        const xx = ((cx + dx) % S + S) % S;
        const bowl = d < 1 ? -depth * Math.pow(1 - d * d, 1.5) : 0;
        const rim = depth * rimK * Math.exp(-Math.pow((d - 1) / 0.22, 2));
        hgt[yy * S + xx] += bowl + rim;
      }
    }
  };
  for (let i = 0; i < 30; i++) {
    const rad = 3 + Math.pow(rr(), 2.6) * 21;
    stamp(rr() * S, rr() * S, rad, 0.04 + rr() * 0.075, 0.3 - rad * 0.003);
  }
  for (let i = 0; i < 190; i++) {
    stamp(rr() * S, rr() * S, 1.2 + rr() * 2.4, 0.02 + rr() * 0.03, 0.28);
  }
  for (let i = 0; i < 480; i++) {
    const px = Math.floor(rr() * S);
    const py = Math.floor(rr() * S);
    const rad = 0.8 + rr() * 2.0;
    const k = 0.028 + rr() * 0.045;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy) / rad;
        if (d > 1.2) continue;
        const yy = (py + dy + S) % S;
        const xx = (px + dx + S) % S;
        hgt[yy * S + xx] += k * Math.exp(-d * d * 2.2);
      }
    }
  }
  const mapC = document.createElement('canvas');
  mapC.width = mapC.height = S;
  const mctx = mapC.getContext('2d');
  const mimg = mctx.createImageData(S, S);
  const md = mimg.data;
  const nrmC = document.createElement('canvas');
  nrmC.width = nrmC.height = S;
  const nctx = nrmC.getContext('2d');
  const nimg = nctx.createImageData(S, S);
  const nd = nimg.data;
  const hAt = (x, y) => hgt[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const h = hgt[i];
      const tint = tileFbm(x / S, y / S, 4, 3, 71);
      const grain = tileValue(x * 0.31, y * 0.31, 100000, 5) - 0.5;
      let lum = 0.62 + (h - 0.5) * 0.68 + (tint - 0.5) * 0.16 + grain * 0.085;
      lum = clamp(lum, 0.22, 0.95);
      md[i * 4] = Math.min(255, Math.round(255 * Math.pow(lum * 0.985, 1.05)));
      md[i * 4 + 1] = Math.min(255, Math.round(255 * Math.pow(lum * 0.99, 1.05)));
      md[i * 4 + 2] = Math.min(255, Math.round(255 * Math.pow(lum * 1.04, 1.05)));
      md[i * 4 + 3] = 255;
      const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 5.2;
      const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 5.2;
      let nx = -dx;
      let ny = -dy;
      const inv = 1 / Math.hypot(nx, ny, 1);
      nx *= inv;
      ny *= inv;
      nd[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
      nd[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nd[i * 4 + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nd[i * 4 + 3] = 255;
    }
  }
  mctx.putImageData(mimg, 0, 0);
  nctx.putImageData(nimg, 0, 0);
  _regolithCanvases = { mapC, nrmC };
  return _regolithCanvases;
}
function makeRegolithMaps() {
  const { mapC, nrmC } = buildRegolithCanvases();
  const map = new THREE.CanvasTexture(mapC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(30, 30);
  map.anisotropy = 8;
  const normalMap = new THREE.CanvasTexture(nrmC);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(30, 30);
  normalMap.anisotropy = 8;
  return { map, normalMap };
}

/** سنگ ماه با فرم نامنظم و نرمال‌های هموار (سه گونهٔ متفاوت برای تنوع) */
function makeBoulderGeo(seed) {
  const geo = new THREE.SphereGeometry(1, 18, 13);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n1 = valueNoise2D(v.x * 2.1 + seed * 3.17, v.z * 2.1 + v.y * 1.8, seed, 0);
    const n2 = valueNoise2D(v.x * 4.6 - seed * 1.31, v.z * 4.6 + v.y * 3.0, seed + 13, 0);
    const n3 = valueNoise2D(v.x * 9.2 + seed, v.z * 9.2 - v.y * 6.0, seed + 29, 0);
    const k = 0.62 + n1 * 0.5 + (n2 - 0.5) * 0.22 + (n3 - 0.5) * 0.08;
    v.multiplyScalar(k);
    // کمی پهن‌تر و تخت‌تر در پایه
    v.y *= 0.9;
    if (v.y < -0.42) v.y = -0.42 - (v.y + 0.42) * 0.08;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function createRoverScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070b16, 0.0009);

  const camera = new THREE.PerspectiveCamera(54, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 2600);
  const renderer = createRenderer(container);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const { composer, bloom, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.42,
    radius: 0.52,
    threshold: 0.86,
    vignette: 0.3,
    grain: 0.018,
    chroma: 0.0009,
    contrast: 1.07,
    saturation: 1.13,
    sharpen: 0.36,
  });

  /* ---------- بافت‌ها و محیط ---------- */
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const earthTex = makeEarthTextures();
  const env = createSpaceEnvironment(renderer);
  const envTex = env.texture;
  scene.environment = envTex;

  /* ---------- آسمان: میدان ستارگان عمیق، راه شیری و سحابی‌های نرم + هالهٔ افق ---------- */
  scene.background = new THREE.Color(0x01020a);
  const skyNebulaTexA = makeNebulaTexture({ size: 256, seed: 41, palette: ['#3b4fd8', '#7a5cff', '#1f8fc8'], density: 0.5 });
  const skyNebulaTexB = makeNebulaTexture({ size: 256, seed: 57, palette: ['#2a6fd0', '#8a4fd0', '#2fb0c8'], density: 0.46 });
  const skyNebulas = [];
  (
    [
      [skyNebulaTexA, [-0.62, 0.36, -0.7], 560, 0.2, 0.5],
      [skyNebulaTexB, [0.7, 0.3, -0.62], 480, 0.16, 2.1],
      [skyNebulaTexA, [0.22, 0.52, 0.82], 430, 0.13, 4.0],
      [skyNebulaTexB, [-0.8, 0.42, 0.4], 400, 0.11, 1.1],
    ]
  ).forEach(([tex, dir, scale, op, rot]) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        opacity: op,
        rotation: rot,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const d = new THREE.Vector3(...dir).normalize();
    sp.position.copy(d).multiplyScalar(920);
    sp.scale.set(scale, scale * 0.74, 1);
    sp.userData.baseOpacity = op;
    scene.add(sp);
    skyNebulas.push(sp);
  });
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uDayK: { value: 1 },
    uTwilight: { value: 0 },
    uTime: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uDayK;
      uniform float uTwilight;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        float horizon = exp(-pow(max(h, 0.0) / 0.085, 2.0));
        float sd = max(dot(dir, uSunDir), 0.0);
        vec3 col = vec3(0.0);
        // تاج و هالهٔ نرم خورشید در آسمان بی‌هوای ماه
        col += vec3(0.95, 0.82, 0.62) * pow(sd, 190.0) * (0.42 * uDayK + 0.2);
        col += vec3(0.62, 0.55, 0.46) * pow(sd, 16.0) * (0.1 * uDayK + 0.03);
        vec3 dayHaze = vec3(0.1, 0.15, 0.24);
        vec3 duskHaze = vec3(0.9, 0.42, 0.18);
        vec3 nightHaze = vec3(0.03, 0.05, 0.11);
        vec3 hazeCol = mix(nightHaze, dayHaze, uDayK) + duskHaze * (uTwilight * (0.3 + 0.7 * pow(sd, 2.0)));
        col += hazeCol * horizon * (0.24 + 0.5 * uDayK + 0.35 * uTwilight * pow(sd, 1.5));
        // زمین‌تاب بسیار ملایم روی افق
        col += vec3(0.06, 0.12, 0.24) * horizon * (1.0 - uDayK) * 0.5;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1050, 48, 28), skyMat);
  skyDome.renderOrder = 2;
  scene.add(skyDome);

  const field = createStarfield({ count: 2600, rMin: 520, rMax: 1000, size: 2.15, opacity: 1, seed: 61 });
  field.material.fog = false;
  scene.add(field.points);
  const milky = createMilkyWay({ count: 2400, rMin: 600, rMax: 1040, size: 1.95, opacity: 0.5, seed: 67, tilt: [1.02, 0.4, 0.42] });
  milky.material.fog = false;
  scene.add(milky.group);

  // خورشید در آسمان
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sunDisc.scale.setScalar(150);
  scene.add(sunDisc);
  const sunCore = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  sunCore.scale.setScalar(46);
  scene.add(sunCore);
  const lensFlare = createLensFlare({ color: 0xfff0d4, intensity: 1, size: 0.9, ghosts: 4 });
  scene.add(lensFlare.group);

  // زمین در آسمان ماه با ابر، جو و چراغ‌های شب
  const earthDir = new THREE.Vector3(0.58, 0.44, -0.66).normalize();
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.85,
    sunDirection: [1, 1, 0],
    nightBoost: 1.25,
  });
  const earthSky = new THREE.Mesh(new THREE.SphereGeometry(36, 96, 64), earthMat);
  earthSky.position.copy(earthDir).multiplyScalar(820);
  earthSky.rotation.z = 0.41;
  scene.add(earthSky);
  const earthCloudMat = createCloudMaterial(earthTex.cloudMap, [1, 1, 0], 0.84);
  const earthClouds = new THREE.Mesh(new THREE.SphereGeometry(36 * 1.012, 72, 48), earthCloudMat);
  earthClouds.position.copy(earthSky.position);
  earthClouds.rotation.z = 0.41;
  scene.add(earthClouds);
  const earthGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      color: 0x4a9cff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  earthGlow.position.copy(earthSky.position);
  earthGlow.scale.setScalar(150);
  scene.add(earthGlow);
  const earthAtmo = new THREE.Mesh(new THREE.SphereGeometry(36 * 1.055, 56, 40), createAtmosphereMaterial(0x4fa8ff, 3.0, 1.3));
  earthAtmo.position.copy(earthSky.position);
  scene.add(earthAtmo);
  /* ---------- نورها ---------- */
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 3.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  const shadowCam = sunLight.shadow.camera;
  shadowCam.left = -30;
  shadowCam.right = 30;
  shadowCam.top = 30;
  shadowCam.bottom = -30;
  shadowCam.near = 1;
  shadowCam.far = 260;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);
  const hemi = new THREE.HemisphereLight(0x9fb8e8, 0x3c414c, 0.7);
  scene.add(hemi);
  const nightFill = new THREE.DirectionalLight(0x7fa8ff, 0);
  nightFill.position.copy(earthDir).multiplyScalar(120);
  scene.add(nightFill);
  const rimLight = new THREE.DirectionalLight(0x8fb4ff, 0.12);
  rimLight.position.set(-60, 40, 80);
  scene.add(rimLight);

  /* ---------- سطح ماه ---------- */
  const TERRAIN_SIZE = 580;
  const SEG = 300;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rand = mulberry32(777);
    const tycho = CRATERS.find((c) => c.id === 'tycho');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z);
      pos.setY(i, y);
      let shade =
        0.5 +
        0.075 * Math.sin(x * 0.09) * Math.cos(z * 0.075) +
        Math.sin(x * 0.24 + z * 0.18) * 0.028 +
        Math.sin(x * 0.62 + Math.cos(z * 0.53) * 2.0) * 0.018 +
        (rand() - 0.5) * 0.075 +
        y * 0.005;
      let tintB = 0.012;
      // دریاها: دشت‌های بازالتی تیره‌تر با ته‌رنگ آبی
      for (let m = 0; m < MARIA.length; m++) {
        const ma = MARIA[m];
        const md = Math.hypot(x - ma.x, z - ma.z) / ma.radius;
        if (md < 1.12) {
          const k = smoothstep(1.12, 0.72, md);
          shade -= 0.11 * k;
          tintB += 0.04 * k;
        }
      }
      for (let c = 0; c < CRATERS.length; c++) {
        const cr = CRATERS[c];
        const d = Math.hypot(x - cr.x, z - cr.z);
        const t = d / cr.r;
        if (t < 1.08) {
          shade -= 0.12 * (1 - t * t);
          tintB += 0.016 * (1 - t * t);
          if (t < 0.24 && cr.r > 12) shade += 0.055 * (1 - t / 0.24);
        } else if (t < 1.55) {
          shade += 0.105 * Math.exp(-Math.pow((t - 1) / 0.2, 2));
        }
      }
      for (let c = 0; c < SMALL_CRATERS.length; c++) {
        const cr = SMALL_CRATERS[c];
        const d = Math.hypot(x - cr.x, z - cr.z);
        const t = d / cr.r;
        if (t < 1.05) shade -= 0.06 * (1 - t * t);
        else if (t < 1.5) shade += 0.05 * Math.exp(-Math.pow((t - 1) / 0.22, 2));
      }
      // پرتوهای روشن دهانهٔ تیکو
      if (tycho) {
        const tdx = x - tycho.x;
        const tdz = z - tycho.z;
        const td = Math.hypot(tdx, tdz);
        if (td > 8 && td < 190) {
          const ang = Math.atan2(tdz, tdx);
          const ray =
            Math.pow(Math.max(0, Math.sin(ang * 17 + Math.sin(ang * 5) * 2.2)), 14) +
            Math.pow(Math.max(0, Math.sin(ang * 9 + 1.3)), 22) * 0.6;
          shade += ray * Math.exp(-td / 95) * 0.12;
        }
      }
      shade = clamp(shade, 0.26, 0.88);
      const lin = Math.pow(shade, 2.05) * 1.42;
      colors[i * 3] = Math.min(1, lin * 0.97);
      colors[i * 3 + 1] = Math.min(1, lin * 0.99);
      colors[i * 3 + 2] = Math.min(1, lin * 1.06 + tintB * 0.24);
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
  }
  // بافت واقع‌گرایانهٔ سنگ‌ریزه: آلبدوی ریزدانه + نقشهٔ نرمال برای برجستگی
  const regolith = makeRegolithMaps();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: regolith.map,
      normalMap: regolith.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughness: 0.95,
      metalness: 0.02,
      envMap: envTex,
      envMapIntensity: 0.22,
      dithering: true,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // سنگ‌ها و صخره‌های پراکنده روی سطح ماه: سه گونهٔ مدل با بافت صخره و توزیع طبیعی
  {
    const rockMaps = makeRockMaps('rock');
    const rockAlbedo = rockMaps.map.clone();
    rockAlbedo.needsUpdate = true;
    const rockBump = rockMaps.bumpMap.clone();
    rockBump.needsUpdate = true;
    const rockMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.76, 0.87, 1.06),
      map: rockAlbedo,
      bumpMap: rockBump,
      bumpScale: 1.15,
      roughness: 0.92,
      metalness: 0.02,
      envMap: envTex,
      envMapIntensity: 0.32,
    });
    const rockGeos = [makeBoulderGeo(11), makeBoulderGeo(29), makeBoulderGeo(53)];
    const rockCounts = [330, 300, 190];
    const sizeRanges = [
      [0.16, 0.62],
      [0.42, 1.15],
      [0.9, 2.4],
    ];
    const rr = mulberry32(31337);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const scv = new THREE.Vector3();
    const pp = new THREE.Vector3();
    const col = new THREE.Color();
    rockGeos.forEach((geo, gi) => {
      const rocks = new THREE.InstancedMesh(geo, rockMat, rockCounts[gi]);
      rocks.castShadow = true;
      rocks.receiveShadow = true;
      const [sMin, sMax] = sizeRanges[gi];
      let placed = 0;
      let guard = 0;
      while (placed < rockCounts[gi] && guard < rockCounts[gi] * 26) {
        guard++;
        const x = (rr() * 2 - 1) * (WORLD_HALF - 12);
        const z = (rr() * 2 - 1) * (WORLD_HALF - 12);
        if (Math.hypot(x, z) < 9) continue;
        if (CRATERS.some((c) => Math.hypot(x - c.x, z - c.z) < c.r * (gi === 2 ? 0.82 : 0.48))) continue;
        const size = sMin + Math.pow(rr(), 1.7) * (sMax - sMin);
        pp.set(x, terrainHeight(x, z) + size * 0.2, z);
        eul.set((rr() - 0.5) * 0.6, rr() * TAU, (rr() - 0.5) * 0.6);
        q.setFromEuler(eul);
        scv.set(size * (0.82 + rr() * 0.42), size * (0.62 + rr() * 0.46), size * (0.82 + rr() * 0.42));
        m4.compose(pp, q, scv);
        rocks.setMatrixAt(placed, m4);
        const v = 1.02 + rr() * 0.26;
        col.setRGB(v * 0.97, v, v * 1.04);
        rocks.setColorAt(placed, col);
        placed++;
      }
      rocks.count = placed;
      rocks.instanceMatrix.needsUpdate = true;
      if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
      if (rocks.computeBoundingSphere) rocks.computeBoundingSphere();
      scene.add(rocks);
    });
  }

  /* ---------- ماه‌نورد ---------- */
  // بافت‌های رویه‌ای بدنه، فویل طلایی و پنل خورشیدی
  const makeHullTexture = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const rr = mulberry32(41);
    g.fillStyle = '#e6eaf1';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 800; i++) {
      const x = rr() * 512;
      const y = rr() * 512;
      const w = 12 + rr() * 60;
      g.fillStyle = `rgba(${rr() > 0.5 ? 255 : 120},${rr() > 0.5 ? 255 : 132},${rr() > 0.5 ? 255 : 152},${0.03 + rr() * 0.04})`;
      g.fillRect(x, y, w, 1 + rr() * 2);
    }
    g.strokeStyle = 'rgba(88,98,120,0.5)';
    g.lineWidth = 2.4;
    for (let i = 0; i <= 4; i++) {
      const p = i * 128;
      g.beginPath();
      g.moveTo(0, p);
      g.lineTo(512, p);
      g.moveTo(p, 0);
      g.lineTo(p, 512);
      g.stroke();
    }
    g.fillStyle = 'rgba(70,80,100,0.52)';
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        [[12, 12], [116, 12], [12, 116], [116, 116]].forEach(([dx, dy]) => {
          g.beginPath();
          g.arc(i * 128 + dx, j * 128 + dy, 2.6, 0, TAU);
          g.fill();
        });
      }
    }
    g.fillStyle = 'rgba(224,150,40,0.8)';
    g.fillRect(0, 246, 512, 18);
    g.fillStyle = 'rgba(20,26,38,0.72)';
    for (let x = -16; x < 530; x += 36) {
      g.beginPath();
      g.moveTo(x, 264);
      g.lineTo(x + 16, 246);
      g.lineTo(x + 28, 246);
      g.lineTo(x + 12, 264);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(42,54,78,0.7)';
    g.fillRect(392, 332, 66, 24);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    return tx;
  };
  const makeFoilTexture = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const rr = mulberry32(57);
    g.fillStyle = '#b8862c';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 540; i++) {
      const x = rr() * 256;
      const y = rr() * 256;
      const w = 8 + rr() * 26;
      const h = 5 + rr() * 16;
      const l = 0.45 + rr() * 0.55;
      g.save();
      g.translate(x, y);
      g.rotate(rr() * TAU);
      g.fillStyle = `rgba(${Math.round(240 * l + 30)},${Math.round(190 * l + 20)},${Math.round(80 * l)},${0.35 + rr() * 0.35})`;
      g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = `rgba(255,240,190,${0.25 * l})`;
      g.fillRect(-w / 2, -h / 2, w, 1.4);
      g.restore();
    }
    g.strokeStyle = 'rgba(70,45,10,0.32)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 60; i++) {
      const x = rr() * 256;
      const y = rr() * 256;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rr() - 0.5) * 50, y + (rr() - 0.5) * 40);
      g.stroke();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    return tx;
  };
  const makeSolarTexture = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const rr = mulberry32(63);
    g.fillStyle = '#0a1838';
    g.fillRect(0, 0, 512, 512);
    const cell = 64;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const x = i * cell + 4;
        const y = j * cell + 4;
        const grd = g.createLinearGradient(x, y, x + cell - 8, y + cell - 8);
        grd.addColorStop(0, `rgb(${Math.round(14 + rr() * 14)},${Math.round(40 + rr() * 26)},${Math.round(96 + rr() * 40)})`);
        grd.addColorStop(1, `rgb(${Math.round(6 + rr() * 8)},${Math.round(20 + rr() * 14)},${Math.round(58 + rr() * 28)})`);
        g.fillStyle = grd;
        g.fillRect(x, y, cell - 8, cell - 8);
        g.strokeStyle = 'rgba(214,192,140,0.55)';
        g.lineWidth = 1;
        g.strokeRect(x, y, cell - 8, cell - 8);
        g.strokeStyle = 'rgba(214,192,140,0.26)';
        g.beginPath();
        g.moveTo(x + cell / 2 - 4, y);
        g.lineTo(x + cell / 2 - 4, y + cell - 8);
        g.stroke();
      }
    }
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    return tx;
  };
  const makeTireTexture = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, '#23262d');
    grd.addColorStop(0.5, '#353a44');
    grd.addColorStop(1, '#1f2229');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 128);
    // آج‌های شورون دور چرخ
    g.strokeStyle = 'rgba(150,160,176,0.55)';
    g.lineWidth = 5;
    for (let i = -2; i < 18; i++) {
      const x = i * 20;
      g.beginPath();
      g.moveTo(x, 10);
      g.lineTo(x + 15, 64);
      g.lineTo(x, 118);
      g.stroke();
    }
    g.fillStyle = 'rgba(6,8,12,0.5)';
    for (let i = 0; i < 18; i++) g.fillRect(i * 20 + 5, 0, 7, 128);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, 256, 8);
    g.fillRect(0, 120, 256, 8);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 1);
    tx.anisotropy = 8;
    return tx;
  };
  const hullTex = makeHullTexture();
  const foilTex = makeFoilTexture();
  const solarTex = makeSolarTexture();
  const tireTex = makeTireTexture();

  const rover = new THREE.Group();
  scene.add(rover);
  const roverBlob = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 6.4),
    new THREE.MeshBasicMaterial({ map: makeBlobTexture(), transparent: true, opacity: 0.5, depthWrite: false })
  );
  roverBlob.rotation.x = -Math.PI / 2;
  roverBlob.renderOrder = 1;
  scene.add(roverBlob);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hullTex, roughness: 0.44, metalness: 0.42, envMap: envTex, envMapIntensity: 0.95 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x232b3c, roughness: 0.42, metalness: 0.66, envMap: envTex, envMapIntensity: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe0aa3a, roughness: 0.28, metalness: 0.88, envMap: envTex, envMapIntensity: 1.4 });
  const foilMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: foilTex, bumpMap: foilTex, bumpScale: 0.4, roughness: 0.38, metalness: 0.78, envMap: envTex, envMapIntensity: 1.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tireTex, bumpMap: tireTex, bumpScale: 0.85, roughness: 0.86, metalness: 0.22, envMap: envTex, envMapIntensity: 0.4 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xc4ccd8, roughness: 0.26, metalness: 0.85, envMap: envTex, envMapIntensity: 1.35 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe6b0, emissiveIntensity: 0.5, roughness: 0.25 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0xff3b3b, emissiveIntensity: 0.35, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x061420, emissive: 0x1f6fb0, emissiveIntensity: 0.4, roughness: 0.06, metalness: 0.9, envMap: envTex, envMapIntensity: 1.8 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: solarTex, roughness: 0.18, metalness: 0.72, emissive: 0x0a1b40, emissiveIntensity: 0.2, envMap: envTex, envMapIntensity: 1.4 });

  const part = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = rover, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  const rb = (w, h, d, r = 0.07, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) * 0.45));

  // شاسی و سکوهای اصلی
  part(rb(2.2, 0.46, 3.7, 0.1, 4), bodyMat, 0, 0.86, 0);
  part(rb(1.94, 0.3, 3.1, 0.07), darkMat, 0, 0.6, 0);
  part(new THREE.CylinderGeometry(0.13, 0.13, 2.1, 10), darkMat, 0, 0.55, 0, 0, 0, Math.PI / 2);
  part(rb(2.42, 0.26, 0.34, 0.06), goldMat, 0, 0.78, 1.96);
  part(rb(2.42, 0.26, 0.32, 0.06), darkMat, 0, 0.78, -1.96);
  // عرشه و کابین
  part(rb(1.7, 0.34, 2.05, 0.09), bodyMat, 0, 1.22, -0.12);
  part(rb(1.14, 0.52, 1.02, 0.12, 4), bodyMat, 0, 1.56, 0.42);
  part(rb(0.98, 0.22, 0.08, 0.03), glassMat, 0, 1.6, 0.94, 0, 0, 0, rover, false);
  part(rb(1.06, 0.05, 0.1, 0.02), goldMat, 0, 1.75, 0.94, 0, 0, 0, rover, false);
  [-0.58, 0.58].forEach((x) => part(rb(0.05, 0.18, 0.56, 0.02), glassMat, x, 1.62, 0.42, 0, 0, 0, rover, false));
  // پنل خورشیدی سقف با قاب طلایی
  part(rb(1.58, 0.07, 1.54, 0.025), solarMat, 0, 1.45, -0.72, -0.1, 0, 0);
  [-0.8, 0.8].forEach((x) => part(rb(0.05, 0.085, 1.58, 0.02), goldMat, x, 1.448, -0.72, -0.1, 0, 0, rover, false));
  [-1.49, 0.03].forEach((z) => part(rb(1.62, 0.085, 0.05, 0.02), goldMat, 0, 1.448 + (z + 0.72) * 0.1, z, -0.1, 0, 0, rover, false));
  // دکل دوربین با دو حسگر
  part(new THREE.CylinderGeometry(0.055, 0.08, 1.25, 10), darkMat, 0.52, 2.0, 0.86);
  part(rb(0.44, 0.28, 0.36, 0.07), bodyMat, 0.52, 2.66, 0.9);
  part(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x06101c, emissive: 0x35c8ff, emissiveIntensity: 0.9, roughness: 0.08 }), 0.52, 2.66, 1.09, Math.PI / 2, 0, 0, rover, false);
  part(new THREE.TorusGeometry(0.112, 0.024, 8, 20), goldMat, 0.52, 2.66, 1.1, 0, 0, 0, rover, false);
  part(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 10), glassMat, 0.29, 2.7, 1.04, Math.PI / 2, 0, 0, rover, false);
  // بشقاب ارتباطی با سه‌پایه
  part(new THREE.SphereGeometry(0.35, 20, 12, 0, TAU, 0, Math.PI / 2), bodyMat, -0.55, 1.98, -0.9, 0.9, 0, 0.4);
  part(new THREE.TorusGeometry(0.35, 0.028, 8, 24), goldMat, -0.55, 2.0, -0.895, 0.9, 0, 0.4, rover, false);
  part(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 8), darkMat, -0.55, 1.58, -0.9);
  part(new THREE.SphereGeometry(0.06, 10, 8), goldMat, -0.55, 2.12, -0.6, 0, 0, 0, rover, false);
  // چراغ خطر چشمک‌زن
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a3c, emissive: 0xff8a2a, emissiveIntensity: 1.6, roughness: 0.4 });
  part(new THREE.SphereGeometry(0.085, 12, 10), beaconMat, 0.52, 2.86, 0.82, 0, 0, 0, rover, false);
  // جعبهٔ نمونه‌ها با فویل طلایی و سه محفظه
  part(rb(1.32, 0.26, 0.54, 0.05), foilMat, 0, 1.54, -1.36);
  [-0.38, 0, 0.38].forEach((x) => {
    part(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 12), hubMat, x, 1.73, -1.36, 0, 0, 0, rover, false);
    part(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: 0x8fe6ff, emissive: 0x4fcfff, emissiveIntensity: 1.2 }), x, 1.91, -1.36, 0, 0, 0, rover, false);
  });
  // مولد گرمای RTG با پره‌های خنک‌کننده
  part(new THREE.CylinderGeometry(0.2, 0.2, 0.88, 16), foilMat, -1.0, 1.56, -1.22, 0, 0, Math.PI / 2);
  part(rb(0.76, 0.06, 0.74, 0.02), hubMat, -1.0, 1.56, -1.22, 0, 0, 0, rover, false);
  part(rb(0.76, 0.74, 0.06, 0.02), hubMat, -1.0, 1.56, -1.22, 0, 0, 0, rover, false);
  // پرچم و آنتن شلاقی
  part(new THREE.CylinderGeometry(0.024, 0.032, 2.15, 8), hubMat, -1.04, 2.22, -1.78);
  part(
    new THREE.PlaneGeometry(0.64, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x7fd4ff, emissive: 0x2f7fd0, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.5 }),
    -0.71,
    3.0,
    -1.78,
    0,
    Math.PI / 2,
    0,
    rover,
    false
  );
  part(new THREE.CylinderGeometry(0.014, 0.022, 1.95, 6), darkMat, 0.96, 2.52, -1.2, 0.12, 0, -0.08, rover, false);
  part(new THREE.SphereGeometry(0.042, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff6b7a, emissive: 0xff6b7a, emissiveIntensity: 1.2 }), 0.92, 3.49, -1.32, 0, 0, 0, rover, false);

  // چراغ‌های جلو و عقب
  const headlights = [];
  const headGlows = [];
  [-0.72, 0.72].forEach((x) => {
    part(rb(0.52, 0.28, 0.12, 0.045), darkMat, x, 0.92, 1.93, 0, 0, 0, rover, false);
    part(rb(0.42, 0.2, 0.09, 0.05), headMat, x, 0.92, 2.0, 0, 0, 0, rover, false);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0cc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(x, 0.92, 2.14);
    glow.scale.setScalar(1.5);
    rover.add(glow);
    headGlows.push(glow);
    const light = new THREE.SpotLight(0xfff0d0, 0, 66, 0.55, 0.55, 1.05);
    light.position.set(x, 0.95, 2.0);
    const target = new THREE.Object3D();
    target.position.set(x * 1.25, 0.1, 15);
    rover.add(target);
    light.target = target;
    rover.add(light);
    headlights.push(light);
  });
  [-0.78, 0.78].forEach((x) => {
    part(rb(0.4, 0.14, 0.08, 0.03), tailMat, x, 0.92, -1.98, 0, 0, 0, rover, false);
  });

  // شش چرخ با آج، توپی و تعلیق
  const WHEEL_R = 0.58;
  const wheelGeo = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.46, 26);
  wheelGeo.rotateZ(Math.PI / 2);
  const treadGeo = new THREE.TorusGeometry(WHEEL_R, 0.048, 6, 26);
  treadGeo.rotateY(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.49, 18);
  hubGeo.rotateZ(Math.PI / 2);
  const hubCapGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.52, 10);
  hubCapGeo.rotateZ(Math.PI / 2);
  const boltGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.5, 6);
  boltGeo.rotateZ(Math.PI / 2);
  const armGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.68, 8);
  const fenderGeo = rb(0.56, 0.1, 1.3, 0.045);
  const wheels = [];
  const wheelDefs = [
    [-1.24, 1.32, true],
    [1.24, 1.32, true],
    [-1.24, -0.02, false],
    [1.24, -0.02, false],
    [-1.24, -1.36, false],
    [1.24, -1.36, false],
  ];
  wheelDefs.forEach(([x, z, steerable]) => {
    const sgn = Math.sign(x);
    // بازوی تعلیق
    part(armGeo, darkMat, sgn * 1.06, 0.69, z, 0, 0, -sgn * 2.04);
    const pivot = new THREE.Group();
    pivot.position.set(x, WHEEL_R, z);
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.castShadow = true;
    wheel.add(new THREE.Mesh(hubGeo, hubMat));
    wheel.add(new THREE.Mesh(hubCapGeo, goldMat));
    [-0.17, 0.17].forEach((ox) => {
      const tr = new THREE.Mesh(treadGeo, tireMat);
      tr.position.x = ox;
      tr.scale.set(1, 1.06, 1.06);
      wheel.add(tr);
    });
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * TAU;
      const bolt = new THREE.Mesh(boltGeo, darkMat);
      bolt.position.set(0, Math.cos(ang) * 0.165, Math.sin(ang) * 0.165);
      wheel.add(bolt);
    }
    pivot.add(wheel);
    const fender = new THREE.Mesh(fenderGeo, bodyMat);
    fender.position.set(0, 0.52, 0);
    fender.castShadow = true;
    pivot.add(fender);
    rover.add(pivot);
    wheels.push({ pivot, wheel, steerable });
  });

  // شاسی راکر-بوگی، دستگیره‌ها و جزئیات بدنه
  [-1, 1].forEach((sgn) => {
    // تیر طولی کنار بدنه و بازوهای اتصال به چرخ‌ها
    part(new THREE.CylinderGeometry(0.05, 0.05, 2.68, 8), hubMat, sgn * 1.13, 0.9, 0, Math.PI / 2, 0, 0);
    part(new THREE.CylinderGeometry(0.043, 0.043, 0.98, 8), hubMat, sgn * 1.155, 0.78, 0.86, 0.46, 0, 0);
    part(new THREE.CylinderGeometry(0.043, 0.043, 0.98, 8), hubMat, sgn * 1.155, 0.78, -0.92, -0.46, 0, 0);
    part(new THREE.SphereGeometry(0.085, 12, 10), darkMat, sgn * 1.13, 0.9, 0.35);
    part(new THREE.SphereGeometry(0.085, 12, 10), darkMat, sgn * 1.13, 0.9, -0.42);
    // پوستهٔ رادیاتور کناری با فویل طلایی
    part(rb(0.055, 0.3, 1.2, 0.02), foilMat, sgn * 1.115, 1.04, 0.12);
    // نوار چراغ وضعیت کناری
    part(
      rb(0.03, 0.045, 0.62, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x0a2030, emissive: 0x4fcfff, emissiveIntensity: 0.65, roughness: 0.3 }),
      sgn * 1.128,
      1.19,
      1.15,
      0,
      0,
      0,
      rover,
      false
    );
    // نردهٔ بالای عرشه
    part(new THREE.CylinderGeometry(0.022, 0.022, 1.62, 8), hubMat, sgn * 0.76, 1.5, -0.16, Math.PI / 2, 0, 0);
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), hubMat, sgn * 0.76, 1.4, 0.6);
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), hubMat, sgn * 0.76, 1.4, -0.91);
  });
  // وینچ و قلاب جلویی
  part(rb(0.5, 0.16, 0.16, 0.04), darkMat, 0, 0.7, 2.02);
  part(new THREE.TorusGeometry(0.075, 0.022, 8, 16), goldMat, 0, 0.66, 2.13, 0, 0, 0, rover, false);
  // جعبهٔ باتری و کانکتورهای عقب
  part(rb(0.86, 0.24, 0.26, 0.04), darkMat, 0, 0.98, -1.86);
  part(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshStandardMaterial({ color: 0x0a2a18, emissive: 0x4fe0a8, emissiveIntensity: 1.1 }), 0.3, 1.02, -1.96, 0, 0, 0, rover, false);

  // شعلهٔ بوست پشت ماه‌نورد
  const boostFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 3.0, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  boostFlame.rotation.x = -Math.PI / 2;
  boostFlame.position.set(0, 0.8, -3.5);
  boostFlame.visible = false;
  rover.add(boostFlame);
  const boostGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0x6fd6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  boostGlow.scale.setScalar(2.8);
  boostGlow.position.set(0, 0.8, -2.45);
  boostGlow.visible = false;
  rover.add(boostGlow);
  const boostLight = new THREE.PointLight(0x6fd6ff, 0, 18, 1.6);
  boostLight.position.set(0, 1.0, -3.0);
  rover.add(boostLight);

  /* ---------- کریستال‌های یخی (استخر ثابت ۲۴تایی) ---------- */
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xa8ecff,
    emissive: 0x36cfff,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.2,
    transparent: true,
    opacity: 0.95,
    flatShading: true,
    envMap: envTex,
    envMapIntensity: 0.8,
  });
  const crystalShardMat = new THREE.MeshStandardMaterial({
    color: 0xd8f6ff,
    emissive: 0x63dcff,
    emissiveIntensity: 1.0,
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.92,
    flatShading: true,
  });
  const beamMatBase = new THREE.MeshBasicMaterial({
    color: 0x66dcff,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringMatBase = new THREE.MeshBasicMaterial({
    color: 0x7fe4ff,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const gemGeo = new THREE.OctahedronGeometry(0.64, 0);
  const shardGeoA = new THREE.OctahedronGeometry(0.32, 0);
  const shardGeoB = new THREE.OctahedronGeometry(0.25, 0);
  const beamGeo = new THREE.CylinderGeometry(0.11, 0.42, 16, 12, 1, true);
  const ringGeo = new THREE.RingGeometry(1.0, 1.24, 36);

  const crystals = Array.from({ length: MAX_CRYSTALS }, (_, i) => {
    const group = new THREE.Group();
    group.visible = false;
    const spin = new THREE.Group();
    spin.position.y = 1.45;
    group.add(spin);

    const gem = new THREE.Mesh(gemGeo, crystalMat.clone());
    gem.scale.set(0.8, 1.6, 0.8);
    spin.add(gem);
    const shard1 = new THREE.Mesh(shardGeoA, crystalShardMat.clone());
    shard1.scale.set(0.8, 1.7, 0.8);
    shard1.position.set(0.66, -0.36, 0.26);
    shard1.rotation.z = 0.5;
    spin.add(shard1);
    const shard2 = new THREE.Mesh(shardGeoB, crystalShardMat.clone());
    shard2.scale.set(0.8, 1.6, 0.8);
    shard2.position.set(-0.58, -0.46, -0.32);
    shard2.rotation.z = -0.45;
    spin.add(shard2);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x5fd4ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(3.6);
    spin.add(halo);

    const beamMat = beamMatBase.clone();
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 8.2;
    group.add(beam);

    const ringMat = ringMatBase.clone();
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.14;
    group.add(ring);

    scene.add(group);
    return {
      index: i,
      x: 0,
      z: 0,
      y: 0,
      group,
      spin,
      gem,
      shard1,
      shard2,
      halo,
      beam,
      beamMat,
      ring,
      ringMat,
      collected: true,
      phase: i * 1.37,
    };
  });

  /* ---------- جایگاه‌های نمونه‌برداری دهانه‌های هدف ---------- */
  function makePod(index) {
    const group = new THREE.Group();
    group.visible = false;
    const metal = new THREE.MeshStandardMaterial({ color: 0x2b3346, roughness: 0.4, metalness: 0.8, envMap: envTex, envMapIntensity: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b148, emissive: 0x9a5f0c, emissiveIntensity: 0.32, roughness: 0.28, metalness: 0.85, envMap: envTex, envMapIntensity: 1.2 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc14d, emissiveIntensity: 1.25, roughness: 0.2, metalness: 0.2 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffcf6a, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const doneMat = new THREE.MeshBasicMaterial({ color: 0x4fe0a8, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.4, 0.34, 28), metal);
    base.position.y = 0.12;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.1, 8, 40), gold);
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.32;
    group.add(padRing);

    const spin = new THREE.Group();
    spin.position.y = 2.6;
    group.add(spin);
    const capsule = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), gold.clone());
    capsule.scale.set(0.85, 1.5, 0.85);
    spin.add(capsule);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), coreMat);
    spin.add(core);
    const orbit1 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 8, 36), ringMat);
    orbit1.rotation.x = 1.1;
    spin.add(orbit1);
    const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 8, 32), ringMat);
    orbit2.rotation.x = -0.6;
    orbit2.rotation.y = 0.8;
    spin.add(orbit2);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xffc861, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(4.2);
    spin.add(halo);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.72, 46, 16, 1, true), beamMat);
    beam.position.y = 23;
    group.add(beam);
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(2.5, 3.05, 44), ringMat.clone());
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.36;
    group.add(groundRing);

    scene.add(group);
    return {
      index,
      group,
      base,
      padRing,
      spin,
      capsule,
      core,
      orbit1,
      orbit2,
      halo,
      beam,
      beamMat,
      ringMat,
      groundRing,
      doneMat,
      x: 0,
      z: 0,
      y: 0,
      craterId: null,
      sampled: true,
      phase: index * 1.9,
    };
  }
  const pods = Array.from({ length: MAX_PODS }, (_, i) => makePod(i));
  const podByCraterId = {};

  /* ---------- ذرات ---------- */
  const dust = makeParticleSystem(scene, { count: 190, color: 0x9a9da6, additive: false, alphaScale: 0.24, pointScale: 100 });
  const sparks = makeParticleSystem(scene, { count: 150, color: 0x9fe8ff, additive: true, gravity: 3.2, pointScale: 140 });
  const goldSparks = makeParticleSystem(scene, { count: 140, color: 0xffd166, additive: true, gravity: 2.6, pointScale: 140 });

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    dayTime: 0.1,
    running: false,
    px: 0,
    pz: 0,
    py: terrainHeight(0, 0),
    vy: 0,
    yaw: 0,
    speed: 0,
    grounded: true,
    steerSmooth: 0,
    boostEnergy: 1,
    boosting: false,
    jumpQueued: false,
    collected: 0,
    crystalsTotal: 12,
    samples: 0,
    samplesTotal: 0,
    chain: 1,
    comboTimer: 0,
    maxChain: 1,
    dayK: 1,
    darkness: 0,
    dustTimer: 0,
    boundaryWarned: 0,
    missionId: 'm1',
    missionIndex: 0,
  };
  const input = { throttle: 0, steer: 0, boost: false };
  let sunVisNow = 0;
  let boostVis = 0;

  // دوربین
  const cam = {
    yaw: 0,
    pitch: 0.15,
    dist: 11.0,
    wantYaw: 0,
    wantPitch: 0.15,
    wantDist: 11.0,
    pos: new THREE.Vector3(0, 8, -14),
    look: new THREE.Vector3(0, 2, 2),
    shake: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    dragMoved: 0,
  };

  const tmpQ = new THREE.Quaternion();
  const qYaw = new THREE.Quaternion();
  const qTilt = new THREE.Quaternion();
  const normalV = new THREE.Vector3();
  const sunDir = new THREE.Vector3();
  const fogDay = new THREE.Color('#131c33');
  const fogNight = new THREE.Color('#070c1a');
  const fogCol = new THREE.Color();
  const sunColNoon = new THREE.Color('#fff3dd');
  const sunColWarm = new THREE.Color('#ff9a5e');
  const hemiSkyDay = new THREE.Color('#a3bce8');
  const hemiSkyNight = new THREE.Color('#2a4086');
  const hemiGndDay = new THREE.Color('#565b66');
  const hemiGndNight = new THREE.Color('#111a2e');
  const lightDir = new THREE.Vector3();
  const targetPos = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const projV = new THREE.Vector3();
  const toP = new THREE.Vector3();

  const homeYaw = () => Math.atan2(0 - state.px, 0 - state.pz);

  function resetCamera() {
    const totalYaw = state.yaw + Math.PI + cam.yaw;
    const horiz = Math.cos(cam.pitch) * cam.dist;
    const px = state.px + Math.sin(totalYaw) * horiz;
    const pz = state.pz + Math.cos(totalYaw) * horiz;
    const py = Math.max(state.py + 1.55 + Math.sin(cam.pitch) * cam.dist, terrainHeight(px, pz) + 1.3);
    cam.pos.set(px, py, pz);
    cam.look.set(state.px + Math.sin(state.yaw) * 3.4, state.py + 1.95, state.pz + Math.cos(state.yaw) * 3.4);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
  }

  /* ---------- تولید کریستال‌های هر مأموریت ---------- */
  function generateCrystals(mission, index) {
    const rand = mulberry32(9100 + index * 131);
    const way = [{ x: mission.start[0], z: mission.start[1] }];
    mission.targets.forEach((id) => {
      const c = CRATER_BY_ID[id];
      if (c) way.push({ x: c.x, z: c.z });
    });
    const pts = [];
    let guard = 0;
    while (pts.length < mission.crystals && guard < 6000) {
      guard++;
      let x;
      let z;
      if (rand() < 0.68 && way.length > 1) {
        const seg = Math.floor(rand() * (way.length - 1));
        const f = rand();
        const a = way[seg];
        const b = way[seg + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const lat = (rand() * 2 - 1) * 20;
        x = a.x + dx * f + (-dz / len) * lat;
        z = a.z + dz * f + (dx / len) * lat;
      } else {
        const ang = rand() * TAU;
        const rad = 22 + rand() * 70;
        x = way[0].x + Math.cos(ang) * rad;
        z = way[0].z + Math.sin(ang) * rad;
      }
      x = clamp(x, -234, 234);
      z = clamp(z, -234, 234);
      if (Math.hypot(x - way[0].x, z - way[0].z) < 10) continue;
      if (Math.hypot(x, z) < 8) continue;
      if (pts.some((p) => Math.hypot(p.x - x, p.z - z) < 11)) continue;
      if (mission.targets.some((id) => {
        const c = CRATER_BY_ID[id];
        return c && Math.hypot(c.x - x, c.z - z) < 8;
      })) continue;
      pts.push({ x, z });
    }
    return pts;
  }

  function resetMission(mission, missionIndex) {
    const m = mission || ROVER_MISSIONS[0];
    const idx = typeof missionIndex === 'number' ? missionIndex : 0;
    let resolvedIdx = idx;
    if (!mission) {
      const found = ROVER_MISSIONS.findIndex((x) => x.id === m.id);
      resolvedIdx = found >= 0 ? found : 0;
    }
    state.missionId = m.id;
    state.missionIndex = resolvedIdx;
    state.crystalsTotal = m.crystals;

    state.px = m.start[0];
    state.pz = m.start[1];
    state.py = terrainHeight(state.px, state.pz);
    state.vy = 0;
    state.yaw = m.start[2] || 0;
    state.speed = 0;
    state.grounded = true;
    state.steerSmooth = 0;
    state.boostEnergy = 1;
    state.jumpQueued = false;
    state.boosting = false;
    state.collected = 0;
    state.samples = 0;
    state.chain = 1;
    state.comboTimer = 0;
    state.maxChain = 1;
    state.dayTime = 0.09;
    state.dustTimer = 0;
    state.boundaryWarned = 0;
    state.lastActiveCrater = null;
    state.time = 0;

    // کریستال‌ها
    const pts = generateCrystals(m, resolvedIdx);
    crystals.forEach((c, i) => {
      if (i < pts.length) {
        const p = pts[i];
        c.x = p.x;
        c.z = p.z;
        c.y = terrainHeight(p.x, p.z);
        c.group.position.set(p.x, c.y, p.z);
        c.group.visible = true;
        c.collected = false;
        c.spin.visible = true;
        c.beam.visible = true;
        c.ring.visible = true;
      } else {
        c.collected = true;
        c.group.visible = false;
      }
    });

    // جایگاه‌های نمونه‌برداری
    for (const key of Object.keys(podByCraterId)) delete podByCraterId[key];
    pods.forEach((p, i) => {
      const craterId = m.targets[i];
      const crater = craterId ? CRATER_BY_ID[craterId] : null;
      if (crater) {
        p.craterId = craterId;
        p.x = crater.x;
        p.z = crater.z;
        p.y = terrainHeight(crater.x, crater.z);
        p.sampled = false;
        p.group.position.set(p.x, p.y, p.z);
        p.group.visible = true;
        p.spin.visible = true;
        p.beam.visible = true;
        p.beamMat.opacity = 0.08;
        p.groundRing.material.color.setHex(0xffd166);
        podByCraterId[craterId] = p;
      } else {
        p.craterId = null;
        p.sampled = true;
        p.group.visible = false;
      }
    });
    state.samplesTotal = m.targets.length;

    dust.clear();
    sparks.clear();
    goldSparks.clear();

    cam.yaw = 0;
    cam.wantYaw = 0;
    cam.pitch = 0.15;
    cam.wantPitch = 0.15;
    cam.dist = 11.0;
    cam.wantDist = 11.0;
    cam.shake = 0;
    cam.dragging = false;
    cam.dragMoved = 0;
    cam.releaseAt = 0;

    const fx = Math.sin(state.yaw);
    const fz = Math.cos(state.yaw);
    rover.position.set(state.px, state.py, state.pz);
    terrainNormal(state.px, state.pz, normalV);
    qTilt.setFromUnitVectors(UP, normalV);
    qYaw.setFromAxisAngle(UP, state.yaw);
    rover.quaternion.copy(qTilt).multiply(qYaw);
    wheels.forEach((w) => {
      w.pivot.rotation.y = 0;
    });
    void fx;
    void fz;
    resetCamera();
    updateDayNight(0.001);
  }

  /* ---------- فیزیک و حرکت ---------- */
  function updatePhysics(dt) {
    const s = state;
    const steerIn = clamp(input.steer, -1, 1);
    const throttle = clamp(input.throttle, -1, 1);
    s.steerSmooth = damp(s.steerSmooth, steerIn, 10, dt);

    const wantBoost = input.boost && s.boostEnergy > 0.02 && throttle > 0;
    if (wantBoost) {
      s.boostEnergy = Math.max(0, s.boostEnergy - dt * 0.2);
    } else {
      s.boostEnergy = Math.min(1, s.boostEnergy + dt * 0.06);
    }
    if (wantBoost && !s.boosting) sounds.boost();
    s.boosting = wantBoost;
    if (wantBoost && s.grounded) cam.shake = Math.max(cam.shake, 0.022);

    const MAX_F = 12.4;
    const MAX_BOOST = 18.2;
    const MAX_R = -5.4;
    if (throttle > 0.05) {
      const cap = wantBoost ? MAX_BOOST : MAX_F;
      const acc = wantBoost ? 22 : 13;
      if (s.speed < cap) s.speed = Math.min(cap, s.speed + acc * throttle * dt);
      else s.speed = Math.max(cap, s.speed - 16 * dt);
    } else if (throttle < -0.05) {
      if (s.speed > 0.2) s.speed = Math.max(0, s.speed - 21 * dt);
      else s.speed = Math.max(MAX_R, s.speed + 8 * throttle * dt);
    } else {
      const dec = (1.15 + Math.abs(s.speed) * 0.2) * dt;
      if (Math.abs(s.speed) <= dec) s.speed = 0;
      else s.speed -= Math.sign(s.speed) * dec;
    }

    if (s.grounded) {
      const speedFactor = clamp(Math.abs(s.speed) / 1.6, 0.28, 1) * (1 - 0.36 * clamp(Math.abs(s.speed) / 18, 0, 1));
      // چرخش به راستِ صفحه (دوربین پشت خودرو): yaw منفی = چرخش دماغه به راست
      s.yaw -= s.steerSmooth * 2.25 * speedFactor * dt;
    }

    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    s.px += fx * s.speed * dt;
    s.pz += fz * s.speed * dt;

    // مرز مربعی پهنهٔ کاوش
    if (Math.abs(s.px) > BOUND || Math.abs(s.pz) > BOUND) {
      s.px = clamp(s.px, -BOUND, BOUND);
      s.pz = clamp(s.pz, -BOUND, BOUND);
      s.speed *= 0.84;
      if (s.time - s.boundaryWarned > 4) {
        s.boundaryWarned = s.time;
        if (callbacks.onBoundary) callbacks.onBoundary();
      }
    }

    const groundY = terrainHeight(s.px, s.pz);
    if (s.grounded) {
      s.py = groundY;
      s.vy = 0;
      if (s.jumpQueued) {
        s.vy = 9.6;
        s.grounded = false;
        sounds.jump();
      }
    } else {
      s.vy -= 21.5 * dt;
      s.py += s.vy * dt;
      if (s.py <= groundY) {
        s.py = groundY;
        s.grounded = true;
        if (s.vy < -3.5) {
          sounds.land();
          cam.shake = Math.min(0.3, Math.abs(s.vy) * 0.025);
        }
        s.vy = 0;
      }
    }
    s.jumpQueued = false;

    // چرخش و شیب ماه‌نورد روی سطح
    terrainNormal(s.px, s.pz, normalV);
    qTilt.setFromUnitVectors(UP, normalV);
    qYaw.setFromAxisAngle(UP, s.yaw);
    tmpQ.copy(qTilt).multiply(qYaw);
    const smooth = 1 - Math.exp(-9 * dt);
    rover.quaternion.slerp(tmpQ, smooth);
    rover.position.set(s.px, s.py, s.pz);
    roverBlob.position.set(s.px, terrainHeight(s.px, s.pz) + 0.07, s.pz);

    // چرخ‌ها
    const roll = (s.speed / WHEEL_R) * dt;
    wheels.forEach((w) => {
      w.wheel.rotation.x += roll;
      if (w.steerable) w.pivot.rotation.y = damp(w.pivot.rotation.y, -s.steerSmooth * 0.48, 10, dt);
    });

    // گرد و غبار چرخ‌ها و جرقه‌های بوست
    s.dustTimer -= dt;
    if (s.grounded && Math.abs(s.speed) > 2.4 && s.dustTimer <= 0) {
      s.dustTimer = 0.04;
      const back = s.speed > 0 ? -2.0 : 2.0;
      const ox = (Math.random() - 0.5) * 1.8;
      const dxp = s.px + fx * back + fz * ox;
      const dzp = s.pz + fz * back - fx * ox;
      dust.spawn({
        x: dxp,
        y: terrainHeight(dxp, dzp) + 0.28,
        z: dzp,
        vx: -fx * s.speed * 0.16 + (Math.random() - 0.5) * 1.3,
        vy: 0.9 + Math.random() * 1.5,
        vz: -fz * s.speed * 0.16 + (Math.random() - 0.5) * 1.3,
        life: 0.5 + Math.random() * 0.45,
        size: 0.5 + Math.random() * 0.5,
        grow: 1.7,
      });
    }
    if (s.boosting && s.grounded && Math.random() < 0.75) {
      const bx = s.px - fx * 2.3;
      const bz = s.pz - fz * 2.3;
      sparks.spawn({
        x: bx,
        y: s.py + 0.95,
        z: bz,
        vx: -fx * 4 + (Math.random() - 0.5) * 2.4,
        vy: 0.6 + Math.random() * 1.4,
        vz: -fz * 4 + (Math.random() - 0.5) * 2.4,
        life: 0.36,
        size: 0.95,
        grow: 0.9,
      });
    }

    // برخورد با کریستال‌ها
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      const dx = s.px - c.x;
      const dz = s.pz - c.z;
      if (dx * dx + dz * dz < 4.4 * 4.4 && Math.abs(s.py - c.y) < 5.5) {
        c.collected = true;
        c.group.visible = false;
        s.collected += 1;
        bumpChain();
        const gained = 100 * s.chain;
        s.boostEnergy = Math.min(1, s.boostEnergy + 0.2);
        sounds.crystal(s.chain);
        goldSparks.burst({ x: c.x, y: c.y + 1.5, z: c.z, n: 22, speed: 5.5, life: 0.8, size: 0.95, grow: 0.9, up: 2.2, spread: 1.2, drag: 1.2 });
        if (callbacks.onCollect) callbacks.onCollect({ gained, chain: s.chain, collected: s.collected, total: s.crystalsTotal });
      }
    }

    // نمونه‌برداری از دهانه‌های هدف
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      if (p.sampled || !p.craterId) continue;
      const dx = s.px - p.x;
      const dz = s.pz - p.z;
      if (dx * dx + dz * dz < 5.6 * 5.6 && Math.abs(s.py - p.y) < 6.5) {
        p.sampled = true;
        p.spin.visible = false;
        p.beam.visible = false;
        p.groundRing.material.color.setHex(0x4fe0a8);
        p.beamMat.opacity = 0;
        s.samples += 1;
        bumpChain();
        const gained = 400 * s.chain;
        s.boostEnergy = Math.min(1, s.boostEnergy + 0.3);
        s.comboTimer = Math.max(s.comboTimer, 8);
        sounds.sample();
        goldSparks.burst({ x: p.x, y: p.y + 2.6, z: p.z, n: 46, speed: 9, life: 1.1, size: 1.15, grow: 1.1, up: 3.4, spread: 1.3, drag: 1.1 });
        sparks.burst({ x: p.x, y: p.y + 2.2, z: p.z, n: 26, speed: 7, life: 0.85, size: 0.95, grow: 0.8, up: 2.8, spread: 1.2, drag: 1 });
        cam.shake = Math.max(cam.shake, 0.28);
        const crater = CRATER_BY_ID[p.craterId];
        if (callbacks.onSample) {
          callbacks.onSample({
            craterId: p.craterId,
            crater,
            gained,
            chain: s.chain,
            collected: s.samples,
            total: s.samplesTotal,
          });
        }
      }
    }

    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.chain = 1;
    }
  }

  function bumpChain() {
    const s = state;
    if (s.comboTimer > 0) s.chain = Math.min(5, s.chain + 1);
    else s.chain = 1;
    s.comboTimer = 6.0;
    if (s.chain > s.maxChain) s.maxChain = s.chain;
  }

  /* ---------- شب و روز ---------- */
  function updateDayNight(dt) {
    const s = state;
    s.dayTime = (s.dayTime + dt / DAY_LENGTH) % 1;
    const a = s.dayTime * TAU;
    sunDir.set(Math.cos(a) * 0.85, Math.sin(a), 0.3 + Math.cos(a) * 0.16).normalize();
    const elev = sunDir.y;
    const dayK = smoothstep(-0.1, 0.24, elev);
    const twilight = Math.exp(-Math.pow(elev / 0.2, 2));
    s.dayK = dayK;
    s.darkness = 1 - dayK;

    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uDayK.value = dayK;
    skyUniforms.uTwilight.value = twilight;

    sunDisc.position.copy(sunDir).multiplyScalar(920);
    sunCore.position.copy(sunDisc.position);
    const sunVis = smoothstep(-0.12, 0.04, elev);
    sunVisNow = sunVis;
    sunDisc.material.opacity = sunVis * 0.92;
    sunCore.material.opacity = sunVis;
    sunDisc.visible = sunVis > 0.01;
    sunCore.visible = sunVis > 0.01;
    lensFlare.group.visible = sunVis > 0.01;

    skyUniforms.uTime.value = s.time;
    // آسمان ماه هوا ندارد؛ ستاره‌ها حتی در روز دیده می‌شوند
    field.material.uniforms.uOpacity.value = 0.5 + 0.5 * (1 - dayK * 0.72);
    milky.material.uniforms.uOpacity.value = 0.2 + 0.36 * (1 - dayK * 0.7);
    for (let i = 0; i < skyNebulas.length; i++) {
      skyNebulas[i].material.opacity = skyNebulas[i].userData.baseOpacity * (0.36 + 0.68 * (1 - dayK * 0.65));
    }

    // نور خورشید همراه ماه‌نورد
    sunLight.position.set(s.px + sunDir.x * 95, s.py + sunDir.y * 95 + 10, s.pz + sunDir.z * 95);
    targetPos.set(s.px, s.py, s.pz);
    sunLight.target.position.copy(targetPos);
    sunLight.intensity = 0.04 + 2.9 * dayK;
    const warmth = 1 - smoothstep(0.0, 0.42, elev);
    sunLight.color.copy(sunColNoon).lerp(sunColWarm, warmth * 0.85);
    sunLight.visible = dayK > 0.01;

    nightFill.intensity = (1 - dayK) * 0.95;
    rimLight.intensity = 0.12 + dayK * 0.16;
    hemi.intensity = 0.14 + 0.34 * dayK;
    hemi.color.copy(hemiSkyNight).lerp(hemiSkyDay, dayK);
    hemi.groundColor.copy(hemiGndNight).lerp(hemiGndDay, dayK);

    fogCol.copy(fogNight).lerp(fogDay, dayK);
    if (scene.fog) scene.fog.color.copy(fogCol);

    earthMat.uniforms.uSunDir.value.copy(sunDir);
    earthCloudMat.uniforms.uSunDir.value.copy(sunDir);
    earthAtmo.material.uniforms.uSunDir.value.copy(sunDir);
    earthSky.rotation.y += dt * 0.014;
    earthClouds.rotation.y += dt * 0.019;
    earthGlow.material.opacity = 0.2 + 0.18 * (1 - dayK);
    dust.mat.uniforms.uColor.value.setRGB(0.5 + dayK * 0.17, 0.52 + dayK * 0.17, 0.58 + dayK * 0.18);

    const dark = 1 - dayK;
    headlights.forEach((l) => {
      l.intensity = dark * 58;
      l.visible = dark > 0.03;
    });
    headGlows.forEach((g) => {
      g.material.opacity = dark * 0.85;
      g.visible = dark > 0.03;
      if (g.visible) g.scale.setScalar(1.3 + dark * 0.35 + Math.sin(s.time * 6.5 + g.position.x * 3) * 0.045);
    });
    headMat.emissiveIntensity = 0.35 + dark * 2.8;
    tailMat.emissiveIntensity = 0.3 + dark * 1.6 + (input.throttle < -0.05 ? 1.4 : 0);
    beaconMat.emissiveIntensity = (1.2 + dark * 1.2) * (0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(s.time * 4.2)), 6));
    boostFlame.visible = s.boosting;
    boostGlow.visible = s.boosting;
    boostLight.intensity = s.boosting ? 13 + Math.random() * 7 : 0;
    if (s.boosting) {
      const k = 0.85 + Math.random() * 0.3;
      boostFlame.scale.set(k, 1 + Math.random() * 0.35, k);
      boostFlame.material.opacity = 0.8 + Math.random() * 0.2;
      boostGlow.scale.setScalar(2.4 + Math.random() * 0.8);
    }
    bloom.strength = 0.36 + dark * 0.1;
    renderer.toneMappingExposure = 0.98 + dark * 0.1;

    // کریستال‌ها
    const cBoost = 0.72 + dark * 0.6;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      c.spin.rotation.y += dt * 1.1;
      c.spin.position.y = 1.45 + Math.sin(s.time * 1.8 + c.phase) * 0.18;
      c.gem.material.emissiveIntensity = (1.1 + Math.sin(s.time * 3 + c.phase) * 0.28) * cBoost;
      c.shard1.material.emissiveIntensity = 0.95 * cBoost;
      c.shard2.material.emissiveIntensity = 0.95 * cBoost;
      c.halo.material.opacity = (0.3 + 0.12 * Math.sin(s.time * 2.4 + c.phase)) * (0.75 + dark * 0.35);
      c.beamMat.opacity = 0.07 + dark * 0.13 + Math.sin(s.time * 2 + c.phase) * 0.02;
      c.ringMat.opacity = 0.32 + Math.sin(s.time * 2.2 + c.phase) * 0.1 + dark * 0.1;
      c.ring.scale.setScalar(1 + Math.sin(s.time * 1.6 + c.phase) * 0.06);
    }

    // جایگاه‌های نمونه
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      if (!p.group.visible || p.sampled) continue;
      p.spin.rotation.y += dt * 0.9;
      p.spin.position.y = 2.6 + Math.sin(s.time * 1.7 + p.phase) * 0.22;
      p.orbit1.rotation.z += dt * 1.3;
      p.orbit2.rotation.x -= dt * 1.1;
      p.core.material.emissiveIntensity = 1.1 + Math.sin(s.time * 3.4 + p.phase) * 0.35;
      p.halo.scale.setScalar(3.9 + Math.sin(s.time * 2.2 + p.phase) * 0.35);
      p.ringMat.opacity = 0.46 + Math.sin(s.time * 2.6 + p.phase) * 0.14;
      p.beamMat.opacity = 0.06 + dark * 0.08 + Math.sin(s.time * 2 + p.phase) * 0.02;
      p.groundRing.scale.setScalar(1 + Math.sin(s.time * 2.1 + p.phase) * 0.05);
      p.padRing.material.emissiveIntensity = 0.4 + dark * 0.5;
    }
    void lightDir;
    void homeYaw;
  }

  function updateCamera(dt) {
    const s = state;
    if (!cam.dragging && s.time - (cam.releaseAt || 0) > 2.2) {
      if (Math.abs(s.speed) > 1.2) cam.wantYaw = damp(cam.wantYaw, 0, 0.85, dt);
    }
    cam.yaw = damp(cam.yaw, cam.wantYaw, 7, dt);
    cam.pitch = damp(cam.pitch, cam.wantPitch, 7, dt);
    cam.dist = damp(cam.dist, cam.wantDist, 6, dt);

    const totalYaw = s.yaw + Math.PI + cam.yaw;
    const distEff = cam.dist * (camera.aspect < 0.8 ? 1.24 : 1);
    const horiz = Math.cos(cam.pitch) * distEff;
    const px = s.px + Math.sin(totalYaw) * horiz;
    const pz = s.pz + Math.cos(totalYaw) * horiz;
    const pyRaw = s.py + 1.55 + Math.sin(cam.pitch) * distEff + (camera.aspect < 0.8 ? 0.35 : 0);
    const minY = terrainHeight(px, pz) + 1.3;
    const py = Math.max(pyRaw, minY);

    const k = 1 - Math.exp(-8.5 * dt);
    cam.pos.x += (px - cam.pos.x) * k;
    cam.pos.y += (py - cam.pos.y) * k;
    cam.pos.z += (pz - cam.pos.z) * k;

    const lookAhead = 3.4 + Math.abs(s.speed) * 0.04;
    targetPos.set(s.px + Math.sin(s.yaw) * lookAhead, s.py + 1.95, s.pz + Math.cos(s.yaw) * lookAhead);
    cam.look.x += (targetPos.x - cam.look.x) * (1 - Math.exp(-10 * dt));
    cam.look.y += (targetPos.y - cam.look.y) * (1 - Math.exp(-10 * dt));
    cam.look.z += (targetPos.z - cam.look.z) * (1 - Math.exp(-10 * dt));

    camera.position.copy(cam.pos);
    if (cam.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * cam.shake;
      camera.position.y += (Math.random() - 0.5) * cam.shake;
      cam.shake = damp(cam.shake, 0, 6, dt);
    }
    camera.lookAt(cam.look);

    const targetFov = s.boosting ? 64 : 54;
    camera.fov = damp(camera.fov, targetFov, 5, dt);
    camera.updateProjectionMatrix();
    boostVis = damp(boostVis, s.boosting ? 1 : 0, 5, dt);
    if (fxPass) {
      fxPass.uniforms.uChroma.value = 0.0009 + boostVis * 0.0024;
      fxPass.uniforms.uVignette.value = 0.3 + boostVis * 0.09;
    }
  }

  /* ---------- تعامل دوربین با ماوس/لمس ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cam.dragging = true;
    cam.releaseAt = state.time;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.dragMoved = 0;
    try {
      dom.setPointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
  }
  function onMove(e) {
    if (!cam.dragging) return;
    const dx = e.clientX - cam.lastX;
    const dy = e.clientY - cam.lastY;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.dragMoved += Math.abs(dx) + Math.abs(dy);
    cam.wantYaw -= dx * 0.006;
    cam.wantPitch = clamp(cam.wantPitch + dy * 0.004, 0.06, 0.88);
  }
  function onUp(e) {
    if (!cam.dragging) return;
    cam.dragging = false;
    cam.releaseAt = state.time;
    try {
      dom.releasePointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
  }
  function onWheel(e) {
    e.preventDefault();
    cam.wantDist = clamp(cam.wantDist + clamp(e.deltaY, -120, 120) * 0.012, 6.4, 18);
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  dom.addEventListener('wheel', onWheel, { passive: false });

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function relativeAngle(dx, dz) {
    const fx = Math.sin(state.yaw);
    const fz = Math.cos(state.yaw);
    const rx = -Math.cos(state.yaw);
    const rz = Math.sin(state.yaw);
    const forward = dx * fx + dz * fz;
    const right = dx * rx + dz * rz;
    return Math.atan2(right, forward);
  }

  function nearestCrystalInfo() {
    let best = null;
    let bd = Infinity;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      const dx = c.x - state.px;
      const dz = c.z - state.pz;
      const d = dx * dx + dz * dz;
      if (d < bd) {
        bd = d;
        best = { dx, dz, dist: Math.sqrt(d) };
      }
    }
    if (!best) return null;
    return { dist: best.dist, angle: relativeAngle(best.dx, best.dz) };
  }

  function nextObjective() {
    // نزدیک‌ترین دهانهٔ نمونه‌برداری‌نشده
    let best = null;
    let bd = Infinity;
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      if (p.sampled || !p.craterId) continue;
      const dx = p.x - state.px;
      const dz = p.z - state.pz;
      const d = Math.hypot(dx, dz);
      if (d < bd) {
        bd = d;
        best = { dx, dz, dist: d, craterId: p.craterId };
      }
    }
    if (best) {
      return { type: 'sample', craterId: best.craterId, dist: best.dist, angle: relativeAngle(best.dx, best.dz) };
    }
    const nc = nearestCrystalInfo();
    if (nc) return { type: 'crystal', craterId: null, dist: nc.dist, angle: nc.angle };
    return null;
  }

  function activeCraterInfo() {
    let best = null;
    let bestRatio = 1.05;
    for (let i = 0; i < CRATERS.length; i++) {
      const c = CRATERS[i];
      const d = Math.hypot(state.px - c.x, state.pz - c.z);
      const ratio = d / c.r;
      if (ratio < bestRatio) {
        bestRatio = ratio;
        best = c;
      }
    }
    return best ? { id: best.id, crater: best, dist: bestRatio * best.r } : null;
  }

  function buildLabels() {
    camera.getWorldDirection(camDir);
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const items = [];
    for (let i = 0; i < CRATERS.length; i++) {
      const c = CRATERS[i];
      const dx = state.px - c.x;
      const dz = state.pz - c.z;
      const d = Math.hypot(dx, dz);
      const pod = podByCraterId[c.id];
      const isTarget = !!pod && !pod.sampled;
      const sampled = !!pod && pod.sampled;
      if (!isTarget && d > 96) continue;
      projV.set(c.x, terrainHeight(c.x, c.z) + c.r * 0.25 + 6.2, c.z);
      toP.copy(projV).sub(camera.position);
      if (toP.dot(camDir) <= 2) continue;
      projV.project(camera);
      if (projV.z > 1 || projV.z < -1) continue;
      const rawX = (projV.x * 0.5 + 0.5) * w;
      const rawY = (-projV.y * 0.5 + 0.5) * h;
      if (rawX < -240 || rawX > w + 240 || rawY < -120 || rawY > h + 120) continue;
      const sx = clamp(rawX, 74, w - 74);
      const sy = clamp(rawY, 40, h - 110);
      items.push({
        id: c.id,
        x: Math.round(sx),
        y: Math.round(sy),
        dist: Math.round(d),
        target: isTarget,
        sampled,
        near: d < c.r * 1.12,
      });
    }
    items.sort((a, b) => Number(b.target) - Number(a.target) || a.dist - b.dist);
    return items.slice(0, 8);
  }

  function emitSnapshot() {
    if (!callbacks.onSnapshot) return;
    const nearest = nearestCrystalInfo();
    const labels = buildLabels();
    const objective = nextObjective();
    const active = activeCraterInfo();
    if (active && active.id !== state.lastActiveCrater) {
      state.lastActiveCrater = active.id;
      if (callbacks.onCraterEnter) callbacks.onCraterEnter(active.crater);
    } else if (!active) {
      state.lastActiveCrater = null;
    }
    callbacks.onSnapshot({
      speed: Math.abs(state.speed),
      boost: state.boostEnergy,
      boosting: state.boosting,
      dayTime: state.dayTime,
      dayK: state.dayK,
      collected: state.collected,
      crystalsTotal: state.crystalsTotal,
      samples: state.samples,
      samplesTotal: state.samplesTotal,
      chain: state.chain,
      comboTimer: Math.max(0, state.comboTimer),
      grounded: state.grounded,
      nearest,
      objective,
      labels,
      activeCrater: active ? active.id : null,
      px: state.px,
      pz: state.pz,
      yaw: state.yaw,
    });
  }

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;

    if (state.running) {
      updatePhysics(dt);
      updateDayNight(dt);
      if (callbacks.onTick) callbacks.onTick(dt);
    } else {
      updateDayNightVisualOnly(dt);
    }
    dust.update(dt);
    sparks.update(dt);
    goldSparks.update(dt);
    updateCamera(dt);
    if (sunVisNow > 0.01) lensFlare.update(camera, sunDisc.position, sunVisNow * 0.72);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    if (fxPass) fxPass.uniforms.uTime.value = state.time;

    if (state.running) {
      updateEngine(clamp(Math.abs(state.speed) / 18.2, 0, 1), state.boosting ? 1 : 0);
    }

    hudClock += dt;
    if (hudClock > 0.085) {
      hudClock = 0;
      emitSnapshot();
    }

    composer.render();
    raf = requestAnimationFrame(animate);
  }

  function updateDayNightVisualOnly(dt) {
    const s = state;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      c.spin.rotation.y += dt * 0.7;
      c.spin.position.y = 1.45 + Math.sin(s.time * 1.8 + c.phase) * 0.18;
    }
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      if (!p.group.visible || p.sampled) continue;
      p.spin.rotation.y += dt * 0.6;
    }
    earthSky.rotation.y += dt * 0.014;
    earthClouds.rotation.y += dt * 0.019;
    field.material.uniforms.uTime.value = s.time;
    milky.material.uniforms.uTime.value = s.time;
  }

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  // مقداردهی اولیه
  resetMission(ROVER_MISSIONS[0], 0);
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    startMission(config) {
      stopEngine();
      let mission = ROVER_MISSIONS[0];
      let index = 0;
      if (config && config.missionId) {
        const found = ROVER_MISSIONS.findIndex((m) => m.id === config.missionId);
        if (found >= 0) {
          mission = ROVER_MISSIONS[found];
          index = found;
        }
      }
      resetMission(mission, index);
      state.time = 0;
      state.running = true;
      startEngine({ base: 50, range: 78, gain: 0.025 });
      emitSnapshot();
    },
    setRunning(v) {
      state.running = !!v;
      if (!state.running) updateEngine(0, 0);
    },
    setInput(next) {
      if (next.throttle !== undefined) input.throttle = next.throttle;
      if (next.steer !== undefined) input.steer = next.steer;
      if (next.boost !== undefined) input.boost = next.boost;
    },
    requestJump() {
      if (state.grounded) state.jumpQueued = true;
    },
    setDayTime(t) {
      state.dayTime = ((t % 1) + 1) % 1;
      updateDayNight(0.0001);
    },
    // فقط برای آزمون‌های خودکار (در رابط کاربری استفاده نمی‌شود)
    teleport(x, z, yaw) {
      state.px = clamp(x, -BOUND, BOUND);
      state.pz = clamp(z, -BOUND, BOUND);
      state.py = terrainHeight(state.px, state.pz);
      if (typeof yaw === 'number') state.yaw = yaw;
      state.speed = 0;
      state.vy = 0;
      state.grounded = true;
      rover.position.set(state.px, state.py, state.pz);
      terrainNormal(state.px, state.pz, normalV);
      qTilt.setFromUnitVectors(UP, normalV);
      qYaw.setFromAxisAngle(UP, state.yaw);
      rover.quaternion.copy(qTilt).multiply(qYaw);
      // دوربین را هم فوراً جابه‌جا کن تا آزمون‌ها سریع‌تر پایدار شوند
      const totalYaw = state.yaw + Math.PI + cam.yaw;
      const horiz = Math.cos(cam.pitch) * cam.dist;
      cam.pos.set(state.px + Math.sin(totalYaw) * horiz, state.py + 1.6 + Math.sin(cam.pitch) * cam.dist, state.pz + Math.cos(totalYaw) * horiz);
      cam.look.set(state.px + Math.sin(state.yaw) * 2.2, state.py + 2.05, state.pz + Math.cos(state.yaw) * 2.2);
      emitSnapshot();
    },
    focusObjective() {
      return nextObjective();
    },
    stopEngine() {
      stopEngine();
    },
    getState() {
      return {
        px: state.px,
        pz: state.pz,
        py: state.py,
        yaw: state.yaw,
        speed: state.speed,
        dayTime: state.dayTime,
        collected: state.collected,
        crystalsTotal: state.crystalsTotal,
        samples: state.samples,
        samplesTotal: state.samplesTotal,
        missionId: state.missionId,
        activeCrater: state.lastActiveCrater,
      };
    },
    getCameraBasis() {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      return {
        pos: [e[12], e[13], e[14]],
        right: [e[0], e[1], e[2]],
        up: [e[4], e[5], e[6]],
        forward: [-e[8], -e[9], -e[10]],
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      stopEngine();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('wheel', onWheel);
      env.dispose?.();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
