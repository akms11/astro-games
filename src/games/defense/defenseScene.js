// صحنهٔ سه‌بعدی «سپر زمین» — نسخهٔ ۲٫۱۵٫۰ (گام هنری و صوتی):
// زمین با بافت‌های واقعی (Solar System Scope، CC BY 4.0)، مدل‌های NASA 3D Resources
// (کاوشگر Deep Impact، تراکتور Deep Space 1، شکل سیارک بنو/RQ36)، لایهٔ تاکتیکی شیشه‌ای،
// افکت‌های سینمایی و آسمان تمیز. هیچ دانلود زمان‌اجرایی از بیرون انجام نمی‌شود.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  createRenderer,
  createComposer,
  createEarthMaterial,
  createCloudMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeGlowTexture,
  makeHaloTexture,
  makeDotTexture,
  makeRockMaps,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { mulberry32 } from '../../utils/noise.js';
import { clamp, degToRad } from '../../utils/math.js';
import { makeGlowSprite } from '../../engine/lab3d.js';
import { rText } from './defenseData.js';

const TAU = Math.PI * 2;
const R_SCENE = 4.0;
const FAR_DIST = 12.5;
const ASSET_BASE = import.meta.env.BASE_URL || './';
const SOLAR_TEX = `${ASSET_BASE}assets/solar/`;
const DEFENSE_ASSETS = `${ASSET_BASE}assets/defense/`;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function resolveQuality() {
  try {
    const fromSearch = new URLSearchParams(window.location.search).get('quality');
    const fromHash = (window.location.hash.match(/[?&]quality=(low|mid|high)/) || [])[1];
    const q = fromSearch || fromHash;
    if (q === 'low' || q === 'mid' || q === 'high') return q;
  } catch {
    /* بی‌صدا */
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* بافت‌های کوچک رویه‌ای (نشانگر، حلقه، دنبالهٔ دنباله‌دار)              */
/* ------------------------------------------------------------------ */

function canvasTexture(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return tex;
}

function makeReticleTexture() {
  return canvasTexture(256, 256, (ctx) => {
    ctx.translate(128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.shadowColor = 'rgba(255,255,255,0.85)';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    // چهار کمان با شکاف در محورها
    for (let k = 0; k < 4; k += 1) {
      const a0 = k * (Math.PI / 2) + 0.34;
      const a1 = (k + 1) * (Math.PI / 2) - 0.34;
      ctx.beginPath();
      ctx.arc(0, 0, 82, a0, a1);
      ctx.stroke();
    }
    // خط‌های کوتاه روی محورها
    ctx.lineWidth = 4;
    for (let k = 0; k < 4; k += 1) {
      const a = k * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 96, Math.sin(a) * 96);
      ctx.lineTo(Math.cos(a) * 116, Math.sin(a) * 116);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
      ctx.stroke();
    }
    // نقطهٔ مرکزی
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 124, 0, TAU);
    ctx.stroke();
  });
}

function makeRingSpriteTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.62, 'rgba(255,255,255,0)');
    g.addColorStop(0.74, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.9, 'rgba(255,255,255,0.22)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function makeMarkerTexture() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.translate(64, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 6;
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 5;
    for (let k = 0; k < 4; k += 1) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 46, Math.sin(a) * 46);
      ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
  });
}

function makeTailTexture() {
  return canvasTexture(128, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y += 1) {
      const v = y / (h - 1);
      for (let x = 0; x < w; x += 1) {
        const u = ((x / (w - 1)) * 2 - 1);
        const width = 0.16 + 0.62 * Math.pow(v, 0.85);
        const edge = clamp(1 - Math.pow(Math.abs(u) / width, 2.0), 0, 1);
        const streaks = 0.72 + 0.28 * Math.sin(x * 0.32 + Math.sin(y * 0.05) * 2.2);
        const fade = Math.pow(1 - v, 1.55) * (0.35 + 0.65 * Math.exp(-v * 5));
        const a = clamp(edge * fade * streaks + Math.exp(-v * 26) * Math.exp(-u * u * 8) * 0.6, 0, 1);
        const i = (y * w + x) * 4;
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

/* ------------------------------------------------------------------ */
/* هندسه‌های مشترک                                                     */
/* ------------------------------------------------------------------ */

function makeUnitRockGeometry(seed, bump = 0.28, detail = 3, flatten = 0.94) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const rand = mulberry32(seed);
  const a = rand() * 5;
  const b = rand() * 5;
  const c = rand() * 5;
  const f1 = 1.9 + rand() * 1.2;
  const f2 = 2.8 + rand() * 1.4;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const k =
      1 +
      Math.sin(nx * f1 * 1.7 + a) * bump * 0.4 +
      Math.sin(ny * f1 * 2.2 + b) * bump * 0.32 +
      Math.sin(nz * f1 * 1.6 + c) * bump * 0.42 +
      Math.sin((nx + ny + nz) * f2 * 2.3 + a * 2) * bump * 0.18;
    const rr = k * (1 + (rand() - 0.5) * 0.05);
    pos.setXYZ(i, nx * rr, ny * rr * flatten, nz * rr);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function makeDashedRingGeometry(inner = 0.973, outer = 1.027, dashes = 60, duty = 0.58, segs = 2) {
  const positions = [];
  const indices = [];
  let vi = 0;
  const span = TAU / dashes;
  for (let i = 0; i < dashes; i += 1) {
    const a0 = i * span;
    const a1 = a0 + span * duty;
    for (let s = 0; s <= segs; s += 1) {
      const a = a0 + ((a1 - a0) * s) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(ca * inner, sa * inner, 0, ca * outer, sa * outer, 0);
      if (s > 0) {
        const base = vi - 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
      vi += 2;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

function makeSigmaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffb454) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vP;
      void main() {
        float r = length(vP);
        if (r > 1.07) discard;
        float ang = atan(vP.y, vP.x);
        float ring = smoothstep(0.925, 0.955, r) * (1.0 - smoothstep(0.995, 1.025, r));
        float seg = fract((ang + uTime * 0.16) * 14.0);
        float dash = smoothstep(0.0, 0.07, seg) * (1.0 - smoothstep(0.56, 0.64, seg));
        float glow = exp(-pow((r - 0.965) / 0.05, 2.0));
        float fill = (1.0 - smoothstep(0.1, 1.0, r)) * 0.085 + (1.0 - smoothstep(0.82, 1.0, r)) * 0.08;
        float sweep = 0.5 + 0.5 * sin(ang * 2.0 - uTime * 1.2);
        float a = (ring * dash * 0.95 + glow * 0.24 + fill * (0.75 + 0.25 * sweep)) * uOpacity;
        vec3 col = uColor * (1.0 + ring * dash * 0.65);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
}

/* ------------------------------------------------------------------ */
/* صحنه                                                                */
/* ------------------------------------------------------------------ */

export function createDefenseScene(container, callbacks = {}) {
  const deviceTier = getDeviceTier();
  const qOverride = resolveQuality();
  const quality = qOverride || deviceTier.tier;
  const lowQ = quality === 'low';
  const highQ = quality === 'high';
  const midQ = quality === 'mid';
  const maxParticles = lowQ ? 180 : midQ ? 340 : 520;
  const rockDetail = lowQ ? 2 : 3;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050c);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 900);
  const renderer = createRenderer(container, { pixelRatioCap: lowQ ? 1.25 : highQ ? 2 : 1.75 });
  const samples = lowQ ? 0 : midQ ? 2 : 4;
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: lowQ ? 0.34 : midQ ? 0.5 : 0.58,
    radius: 0.48,
    threshold: 0.84,
    vignette: 0.36,
    grain: 0.018,
    chroma: 0.0006,
    contrast: 1.05,
    saturation: 1.08,
    sharpen: 0.34,
    samples,
  });

  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  let disposed = false;
  const reduceMotion = (() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  })();

  /* ---------- قاب مرجع جهانی ---------- */
  const DEFAULT_THETA = 0.03;
  const DEFAULT_PHI = 1.29;
  const DEFAULT_TARGET = [0, 0.25, 0];
  const refSp = Math.sin(DEFAULT_PHI);
  const refCp = Math.cos(DEFAULT_PHI);
  const planeN = new THREE.Vector3(refSp * Math.sin(DEFAULT_THETA), refCp, refSp * Math.cos(DEFAULT_THETA)).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const planeU = new THREE.Vector3().crossVectors(worldUp, planeN).normalize();
  const planeV = new THREE.Vector3().crossVectors(planeN, planeU).normalize();
  const PUSH_NORM = Math.hypot(0.82, 0.42);
  const PUSH_X = -0.82 / PUSH_NORM;
  const PUSH_Y = 0.42 / PUSH_NORM;
  const SIDE_X = -PUSH_Y;
  const SIDE_Y = PUSH_X;
  const pushDir = new THREE.Vector3().addScaledVector(planeU, PUSH_X).addScaledVector(planeV, PUSH_Y).normalize();
  const sideDir = new THREE.Vector3().crossVectors(planeN, pushDir).normalize();
  const farDir = new THREE.Vector3().addScaledVector(planeU, 0.58).addScaledVector(planeV, 0.5).addScaledVector(planeN, 0.42).normalize();
  const sunDir = new THREE.Vector3(-0.82, 0.42, 0.38).normalize();
  const launchPoint = new THREE.Vector3().addScaledVector(planeU, 0.15).addScaledVector(planeV, 0.72).addScaledVector(planeN, 0.62).normalize().multiplyScalar(R_SCENE * 1.05);
  const zeroV = new THREE.Vector3();

  function overlayWorld(b, out = new THREE.Vector3()) {
    return out.copy(pushDir).multiplyScalar(b * R_SCENE);
  }
  function overlayLocal(b, out = new THREE.Vector3()) {
    return out.set(PUSH_X * b * R_SCENE, PUSH_Y * b * R_SCENE, 0);
  }
  function surfacePoint(planePoint, out = new THREE.Vector3()) {
    const lat2 = planePoint.x * planePoint.x + planePoint.y * planePoint.y + planePoint.z * planePoint.z;
    const lift = Math.sqrt(Math.max(0.2, R_SCENE * R_SCENE - lat2)) + 0.15;
    return out.copy(planePoint).addScaledVector(planeN, lift);
  }

  /* ---------- دوربین ---------- */
  const aspectOf = () => Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
  function baseRadius() {
    const a = aspectOf();
    if (a >= 1.25) return 30;
    if (a >= 0.85) return 34;
    if (a >= 0.62) return 43;
    return 46;
  }
  // روی گوشی‌های باریک و کوتاه (مثل ۳۶۰×۶۴۰) هدف دوربین کمی پایین‌تر می‌رود تا زمین بالای کارت بماند
  function gameTarget() {
    return aspectOf() < 0.62 ? [0, -1.5, 0] : DEFAULT_TARGET;
  }
  function applyFov() {
    camera.fov = aspectOf() < 0.9 ? 56 : 46;
    camera.updateProjectionMatrix();
  }
  applyFov();
  camera.aspect = aspectOf();
  let defaultRadius = baseRadius();
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: defaultRadius,
    target: gameTarget(),
    minPhi: 0.35,
    maxPhi: 1.85,
    minRadius: 14,
    maxRadius: 90,
    damping: reduceMotion ? 30 : 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });
  orbit.set({ theta: DEFAULT_THETA, phi: DEFAULT_PHI, radius: defaultRadius, target: gameTarget(), immediate: true });
  let userTouched = false;
  const menuTarget = new THREE.Vector3().copy(planeU).multiplyScalar(8.2).addScaledVector(planeV, 0.4);
  const onOrbitDown = () => {
    userTouched = true;
  };
  renderer.domElement.addEventListener('pointerdown', onOrbitDown);

  /* ---------- نور و آسمان ---------- */
  scene.add(new THREE.AmbientLight(0x4c5e8c, 0.34));
  scene.add(new THREE.HemisphereLight(0x3a4f80, 0x05060c, 0.42));
  const sunLight = new THREE.DirectionalLight(0xfff2de, 2.55);
  sunLight.position.copy(sunDir).multiplyScalar(120);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x7fa5ff, 0.34);
  fillLight.position.set(8, -4, 12);
  scene.add(fillLight);

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const dotTex = makeDotTexture(32);
  const reticleTex = makeReticleTexture();
  const ringSpriteTex = makeRingSpriteTexture();
  const markerTex = makeMarkerTexture();
  const tailTex = makeTailTexture();

  const sky = new THREE.Group();
  scene.add(sky);
  const starFactor = lowQ ? 0.5 : midQ ? 0.72 : 1;
  const field = createStarfield({ count: Math.round(2400 * starFactor), rMin: 170, rMax: 330, size: 1.9, opacity: 0.9, seed: 151, twinkle: 0.28 });
  sky.add(field.points);
  const milky = createMilkyWay({ count: Math.round(1400 * starFactor), rMin: 200, rMax: 350, size: 1.3, opacity: 0.2, seed: 153, tilt: [0.95, 0.4, 0.55] });
  sky.add(milky.group);

  // خورشید دوردست (بیرون قاب پیش‌فرض) + لنزفلر ملایم
  const sunPos = sunDir.clone().multiplyScalar(280);
  const sunCore = makeGlowSprite(glowTex, 0xfff4dc, 22, 0.9);
  sunCore.position.copy(sunPos);
  scene.add(sunCore);
  const sunHalo = makeGlowSprite(haloTex, 0xffcf8a, 86, 0.34);
  sunHalo.position.copy(sunPos);
  scene.add(sunHalo);
  const lensFlare = createLensFlare({ color: 0xffd6a0, intensity: 0.28, size: 0.6, ghosts: 0 });
  scene.add(lensFlare.group);

  /* ---------- زمین با بافت‌های واقعی ---------- */
  const texLoader = new THREE.TextureLoader();
  const loadedTextures = [];
  const proceduralEarth = makeEarthTextures();
  function loadRealTexture(file, srgb, apply, keepList = loadedTextures) {
    texLoader.load(
      SOLAR_TEX + file,
      (tex) => {
        if (disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        keepList.push(tex);
        apply(tex);
      },
      undefined,
      () => {}
    );
  }

  const earthGroup = new THREE.Group();
  scene.add(earthGroup);
  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = degToRad(23.44);
  earthGroup.add(earthTilt);
  const earthSpin = new THREE.Group();
  earthSpin.rotation.y = 2.1;
  earthTilt.add(earthSpin);
  const earthMat = createEarthMaterial({
    dayMap: proceduralEarth.dayMap,
    nightMap: proceduralEarth.nightMap,
    specMap: proceduralEarth.specMap,
    normalMap: proceduralEarth.normalMap,
    normalScale: 0.85,
    sunDirection: [sunDir.x, sunDir.y, sunDir.z],
    nightBoost: 1.65,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(R_SCENE, highQ ? 128 : 96, highQ ? 90 : 64), earthMat);
  earthSpin.add(earthMesh);
  const cloudMat = createCloudMaterial(proceduralEarth.cloudMap, [sunDir.x, sunDir.y, sunDir.z], 0.86);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(R_SCENE * 1.012, highQ ? 96 : 72, highQ ? 64 : 48), cloudMat);
  cloudMesh.material.depthWrite = false;
  earthSpin.add(cloudMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.75);
  atmoMat.uniforms.uSunDir.value.copy(sunDir);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(R_SCENE * 1.058, 64, 40), atmoMat);
  earthGroup.add(atmoMesh);
  const earthGlow = makeGlowSprite(haloTex, 0x3f8cff, R_SCENE * 2.5, 0.07);
  earthGroup.add(earthGlow);
  const earthShine = new THREE.PointLight(0x4f86e8, 0.42, 34, 2);
  scene.add(earthShine);

  // بارگذاری بافت‌های واقعی زمین (Solar System Scope — CC BY 4.0)
  loadRealTexture('earth_day_1k.webp', true, (t) => {
    earthMat.uniforms.uDay.value = t;
  });
  loadRealTexture('earth_night_1k.webp', true, (t) => {
    earthMat.uniforms.uNight.value = t;
  });
  loadRealTexture('earth_clouds_1k.webp', true, (t) => {
    cloudMat.uniforms.uMap.value = t;
  });
  loadRealTexture('earth_spec_1k.webp', false, (t) => {
    earthMat.uniforms.uSpec.value = t;
  });
  loadRealTexture('earth_normal_1k.webp', false, (t) => {
    earthMat.uniforms.uNormal.value = t;
    earthMat.uniforms.uNormalScale.value = 0.9;
  });
  if (highQ) {
    loadRealTexture('earth_day_2k.webp', true, (t) => {
      earthMat.uniforms.uDay.value = t;
    });
    loadRealTexture('earth_night_2k.webp', true, (t) => {
      earthMat.uniforms.uNight.value = t;
    });
  }

  /* ---------- لایهٔ تاکتیکی شیشه‌ای ---------- */
  const overlay = new THREE.Group();
  overlay.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(planeU, planeV, planeN));
  scene.add(overlay);

  const refRingGeo = new THREE.RingGeometry(0.9965, 1.0035, 160);
  for (let k = 2; k <= 4; k += 1) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x6cb8ff, transparent: true, opacity: 0.11 - (k - 2) * 0.025, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(refRingGeo, mat);
    ring.scale.setScalar(k * R_SCENE);
    ring.renderOrder = 20;
    overlay.add(ring);
  }
  {
    const tickPts = [];
    for (let k = 1; k <= 4; k += 1) {
      const px = PUSH_X * k * R_SCENE;
      const py = PUSH_Y * k * R_SCENE;
      tickPts.push(px - SIDE_X * 0.3, py - SIDE_Y * 0.3, 0, px + SIDE_X * 0.3, py + SIDE_Y * 0.3, 0);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
    const ticks = new THREE.LineSegments(tickGeo, new THREE.LineBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    ticks.renderOrder = 21;
    overlay.add(ticks);
  }

  // حلقهٔ خطر (خط‌چین + هالهٔ نرم)
  const dangerRingGeo = makeDashedRingGeometry(0.972, 1.028, 64, 0.56, 2);
  const dangerRingMat = new THREE.MeshBasicMaterial({ color: 0xff6b5e, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  const dangerRing = new THREE.Mesh(dangerRingGeo, dangerRingMat);
  dangerRing.renderOrder = 24;
  overlay.add(dangerRing);
  const dangerGlowGeo = new THREE.RingGeometry(0.93, 1.07, 128);
  const dangerGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b5e, transparent: true, opacity: 0.1, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  const dangerGlow = new THREE.Mesh(dangerGlowGeo, dangerGlowMat);
  dangerGlow.renderOrder = 23;
  overlay.add(dangerGlow);

  // دایرهٔ خطا (شیدر خط‌چین چرخان + هالهٔ داخلی)
  const sigmaMat = makeSigmaMaterial();
  const sigmaPlane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sigmaMat);
  sigmaPlane.renderOrder = 26;
  overlay.add(sigmaPlane);

  // نشانگر عبور
  const reticleMat = new THREE.MeshBasicMaterial({ map: reticleTex, color: 0xffb454, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const reticle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), reticleMat);
  reticle.scale.setScalar(1.55);
  reticle.renderOrder = 28;
  overlay.add(reticle);
  reticle.rotation.z = Math.atan2(PUSH_Y, PUSH_X);
  const reticleBaseRot = reticle.rotation.z;

  function makeMarkerPlane() {
    const mat = new THREE.MeshBasicMaterial({ map: markerTex, color: 0xffb454, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.renderOrder = 27;
    m.visible = false;
    overlay.add(m);
    return m;
  }
  const otherMarkers = [makeMarkerPlane(), makeMarkerPlane()];
  const fragMarkers = Array.from({ length: 6 }, makeMarkerPlane);

  /* ---------- خط‌های نورانی (تیرک‌های سه‌بعدی) ---------- */
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  beamGeo.translate(0, 0.5, 0);
  function makeBeam(color, opacity) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 22;
    scene.add(mesh);
    return mesh;
  }
  function setBeam(mesh, a, b, radius) {
    tmpA.copy(b).sub(a);
    const len = tmpA.length();
    if (len < 0.02) {
      mesh.visible = false;
      return;
    }
    mesh.position.copy(a);
    mesh.scale.set(radius, len, radius);
    mesh.quaternion.setFromUnitVectors(Y_AXIS, tmpA.multiplyScalar(1 / len));
    mesh.visible = true;
  }
  const predBeam = makeBeam(0x6cb8ff, 0.5);
  const corridorBeamA = makeBeam(0xffb454, 0.32);
  const corridorBeamB = makeBeam(0xffb454, 0.32);
  const predPulse = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xbfe3ff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  predPulse.scale.setScalar(0.62);
  predPulse.visible = false;
  predPulse.renderOrder = 30;
  scene.add(predPulse);

  const STATUS_COLORS = { danger: 0xff6b5e, warn: 0xffb454, safe: 0x5ce0a8, hit: 0xff6b5e, resolved: 0x8a94ad };
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpC = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  /* ---------- مدل‌های NASA و دارایی‌های هندسی ---------- */
  const modelState = { ready: false, impactor: null, tractor: null, rubbleGeo: null };
  const gltfLoader = new GLTFLoader();

  function normalizeModel(root, targetMax, fixRot = [0, 0, 0]) {
    root.rotation.set(fixRot[0], fixRot[1], fixRot[2]);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    root.position.sub(center);
    root.traverse((o) => {
      if (o.isMesh && o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if ('envMapIntensity' in m) m.envMapIntensity = 0.8;
        }
      }
    });
    const holder = new THREE.Group();
    const pivot = new THREE.Group();
    pivot.add(root);
    pivot.scale.setScalar(targetMax / maxDim);
    holder.add(pivot);
    return holder;
  }

  function extractRubbleGeometry(gltf) {
    let geo = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (o.isMesh && o.geometry && !geo) geo = o.geometry;
    });
    if (!geo) return null;
    const g = geo.clone();
    g.center();
    g.computeBoundingBox();
    const box = g.boundingBox;
    const size = box.getSize(new THREE.Vector3());
    const s = 1 / (Math.max(size.x, size.y, size.z) || 1);
    g.scale(s, s, s);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    // مختصات UV کروی (مدل اصلی UV ندارد) برای بافت صخره‌ای
    const pos = g.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, y, z) || 1;
      const u = Math.atan2(z, x) / TAU + 0.5;
      const v = 1 - Math.acos(clamp(y / r, -1, 1)) / Math.PI;
      uv[i * 2] = u * 2;
      uv[i * 2 + 1] = v * 2;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }

  if (typeof window !== 'undefined') {
    const load = (name) =>
      new Promise((resolve) => {
        gltfLoader.load(
          DEFENSE_ASSETS + name,
          (g) => resolve(g),
          undefined,
          () => resolve(null)
        );
      });
    Promise.all([load('impactor.glb'), load('tractor.glb'), load('asteroid_rubble.glb')]).then(([imp, tr, ast]) => {
      if (disposed) return;
      if (imp && imp.scene) modelState.impactor = normalizeModel(imp.scene, 1.0, [0, 0, 0]);
      if (tr && tr.scene) modelState.tractor = normalizeModel(tr.scene, 2.7, [0, 0, 0]);
      if (ast && ast.scene) modelState.rubbleGeo = extractRubbleGeometry(ast);
      modelState.ready = !!(modelState.impactor || modelState.tractor || modelState.rubbleGeo);
    });
  }

  /* ---------- کش هندسه/متریال سیارک‌ها ---------- */
  const unitRockCache = new Map();
  function stonyGeo(variant) {
    const key = `stony${variant}`;
    if (!unitRockCache.has(key)) unitRockCache.set(key, makeUnitRockGeometry([11, 29, 47][variant % 3], 0.3, rockDetail, 0.94));
    return unitRockCache.get(key);
  }
  function metalGeo(variant) {
    const key = `metal${variant}`;
    if (!unitRockCache.has(key)) unitRockCache.set(key, makeUnitRockGeometry([71, 83][variant % 2], 0.38, rockDetail, 0.86));
    return unitRockCache.get(key);
  }
  function icyGeo(variant) {
    const key = `icy${variant}`;
    if (!unitRockCache.has(key)) unitRockCache.set(key, makeUnitRockGeometry([37, 53][variant % 2], 0.24, rockDetail, 0.9));
    return unitRockCache.get(key);
  }
  function fallbackRubbleGeo() {
    if (!unitRockCache.has('rubble')) unitRockCache.set('rubble', makeUnitRockGeometry(61, 0.22, rockDetail, 0.9));
    return unitRockCache.get('rubble');
  }

  const rockMatCache = {};
  function rockMaterial(type) {
    if (rockMatCache[type]) return rockMatCache[type];
    const kind = type === 'rubble' ? 'giant' : type === 'metal' ? 'metal' : type === 'icy' ? 'comet' : 'rock';
    const maps = makeRockMaps(kind);
    let mat;
    if (type === 'metal') {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.035, color: 0xb8c6da, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.15 });
    } else if (type === 'icy') {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.03, color: 0xd9f0ff, roughness: 0.42, metalness: 0.08, emissive: 0x14314f, emissiveIntensity: 0.42, envMapIntensity: 0.6 });
    } else if (type === 'rubble') {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.05, color: 0xb2a594, roughness: 1, metalness: 0.02, envMapIntensity: 0.35 });
    } else {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.045, color: 0xd2c4b0, roughness: 0.94, metalness: 0.04, envMapIntensity: 0.38 });
    }
    rockMatCache[type] = mat;
    return mat;
  }

  function visualRadius(diameter, kind) {
    const base = 0.48 + 0.68 * clamp((diameter - 35) / 105, 0, 1);
    return base * (kind === 'fragment' ? 0.8 : 1);
  }

  function asteroidVisualFor(b) {
    const v = Math.abs(Math.round(b.id * 7 + b.diameter * 3 + (b.fragmentIndex || 0) * 5));
    let geo;
    if (b.type === 'rubble') geo = modelState.rubbleGeo || fallbackRubbleGeo();
    else if (b.type === 'metal') geo = metalGeo(v);
    else if (b.type === 'icy') geo = icyGeo(v);
    else geo = stonyGeo(v);
    return { geo, mat: rockMaterial(b.type) };
  }

  /* ---------- ماهواره‌های دفاع نقطه‌ای، کاوشگر و تراکتور ---------- */
  function buildSatellite() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0xc9d8f0, roughness: 0.42, metalness: 0.62, emissive: 0x142c52, emissiveIntensity: 0.35, envMapIntensity: 0.5 }));
    core.scale.set(1, 1.3, 1);
    g.add(core);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x284690, roughness: 0.4, metalness: 0.45, emissive: 0x0a1a3c, emissiveIntensity: 0.4, envMapIntensity: 0.4 });
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.26), panelMat);
      wing.position.x = sx * 0.55;
      g.add(wing);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.045), core.material);
      strut.position.x = sx * 0.24;
      g.add(strut);
    }
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xe6eefc, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }));
    dish.position.y = 0.26;
    dish.rotation.x = Math.PI;
    g.add(dish);
    g.scale.setScalar(1.18);
    return g;
  }
  const satellites = Array.from({ length: 4 }, () => {
    const sat = buildSatellite();
    sat.visible = false;
    scene.add(sat);
    return sat;
  });

  // کاوشگر کوبشی (مدل Deep Impact یا جایگزین رویه‌ای)
  function makeImpactorMesh(kind) {
    const heavy = kind === 'heavy';
    const g = new THREE.Group();
    const scale = heavy ? 1.55 : 1.0;
    if (modelState.impactor) {
      const m = modelState.impactor.clone(true);
      m.scale.setScalar(scale);
      g.add(m);
    } else {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.26, heavy ? 0.72 : 0.52, 8),
        new THREE.MeshStandardMaterial({ color: heavy ? 0xd9a25a : 0x8fb8e8, roughness: 0.38, metalness: 0.7, emissive: heavy ? 0x4a2a00 : 0x0b2740, emissiveIntensity: 0.6, envMapIntensity: 0.9 })
      );
      body.rotation.x = Math.PI / 2;
      g.add(body);
      for (const sx of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.72 : 0.52, 0.04, 0.26), new THREE.MeshStandardMaterial({ color: 0x2a4a8a, roughness: 0.4, metalness: 0.5, emissive: 0x10264a, emissiveIntensity: 0.8 }));
        panel.position.x = sx * (heavy ? 0.5 : 0.4);
        g.add(panel);
      }
    }
    // دنبالهٔ موتور
    const plumeMat = new THREE.SpriteMaterial({ map: glowTex, color: heavy ? 0xffb454 : 0x7fc4ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    for (let i = 0; i < 3; i += 1) {
      const sp = new THREE.Sprite(plumeMat.clone());
      sp.position.z = -0.42 * scale - i * 0.28 * scale;
      sp.scale.setScalar((0.95 - i * 0.22) * scale);
      sp.material.opacity = 0.85 - i * 0.26;
      g.add(sp);
    }
    g.userData.plume = g.children.filter((c) => c.isSprite);
    return g;
  }

  function makeTractorMesh() {
    const g = new THREE.Group();
    if (modelState.tractor) {
      const m = modelState.tractor.clone(true);
      g.add(m);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.44), new THREE.MeshStandardMaterial({ color: 0xd9b44a, roughness: 0.42, metalness: 0.7, envMapIntensity: 1.0 }));
      g.add(body);
      for (const sx of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.035, 0.46), new THREE.MeshStandardMaterial({ color: 0x2c4f9c, roughness: 0.35, metalness: 0.55, emissive: 0x0e2547, emissiveIntensity: 0.7 }));
        panel.position.set(sx * 0.78, 0, 0);
        g.add(panel);
      }
    }
    // پلاسمای یونی
    for (let i = 0; i < 2; i += 1) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x6fb0ff, transparent: true, opacity: 0.75 - i * 0.28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      sp.position.set(0, -0.34 - i * 0.22, 0);
      sp.scale.setScalar(0.95 - i * 0.25);
      g.add(sp);
    }
    const light = new THREE.PointLight(0x5f9dff, 0, 7, 2);
    light.position.set(0, -0.2, 0);
    g.add(light);
    g.userData.ionLight = light;
    return g;
  }

  /* ---------- افکت‌ها ---------- */
  const visualBodies = new Map();
  const pendingSpawns = new Map();
  const projectileVisuals = new Map();
  const tractorVisuals = new Map();
  const pdDarts = [];
  const flashes = [];
  const rings = [];
  const meteors = [];

  function spawnFlash(pos, color, size = 2.2, life = 0.5) {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 1, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(pos);
    sp.scale.setScalar(size * 0.4);
    sp.renderOrder = 60;
    scene.add(sp);
    flashes.push({ sp, mat, pos: pos.clone(), size, life, max: life });
  }

  function spawnRing(pos, color, size = 3.2, life = 0.6) {
    const mat = new THREE.SpriteMaterial({ map: ringSpriteTex, color, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(pos);
    sp.scale.setScalar(size * 0.25);
    sp.renderOrder = 58;
    scene.add(sp);
    rings.push({ sp, mat, size, life, max: life });
  }

  // ذرات (Points با رنگ و اندازهٔ نرم)
  const pPos = new Float32Array(maxParticles * 3);
  const pCol = new Float32Array(maxParticles * 3);
  for (let i = 0; i < maxParticles; i += 1) pPos[i * 3 + 1] = -999;
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({ map: dotTex, size: 0.36, transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false });
  const pPoints = new THREE.Points(pGeo, pMat);
  pPoints.frustumCulled = false;
  scene.add(pPoints);
  const particles = Array.from({ length: maxParticles }, () => ({ life: 0, max: 1, x: 0, y: 0, z: -999, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, drag: 0.985 }));
  let pCursor = 0;
  let pDirty = false;

  function spawnParticle(x, y, z, vx, vy, vz, color, life, drag = 0.985) {
    const p = particles[pCursor];
    pCursor = (pCursor + 1) % maxParticles;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = p.max = life;
    p.r = color.r;
    p.g = color.g;
    p.b = color.b;
    p.drag = drag;
    pDirty = true;
  }

  const fxColor = new THREE.Color();
  function spawnBurst(pos, colorHex, count = 22, speed = 4.2, life = 0.7, biasDir = null, biasAmount = 0) {
    fxColor.setHex(colorHex);
    const n = Math.min(count, maxParticles);
    for (let i = 0; i < n; i += 1) {
      const th = Math.random() * TAU;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = speed * (0.3 + Math.random() * 0.8);
      let vx = Math.sin(ph) * Math.cos(th) * sp;
      let vy = Math.sin(ph) * Math.sin(th) * sp;
      let vz = Math.cos(ph) * sp * 0.7;
      if (biasDir && biasAmount > 0) {
        vx += biasDir.x * speed * biasAmount * (0.5 + Math.random());
        vy += biasDir.y * speed * biasAmount * (0.5 + Math.random());
        vz += biasDir.z * speed * biasAmount * (0.5 + Math.random());
      }
      const shimmer = 0.78 + Math.random() * 0.35;
      spawnParticle(pos.x, pos.y, pos.z, vx, vy, vz, { r: fxColor.r * shimmer, g: fxColor.g * shimmer, b: fxColor.b * shimmer }, life * (0.55 + Math.random() * 0.8));
    }
  }

  function spawnMeteor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.renderOrder = 45;
    scene.add(line);
    const headMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffd9a0, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const head = new THREE.Sprite(headMat);
    head.scale.setScalar(1.25);
    scene.add(head);
    const a = -0.7 + Math.random() * 1.4;
    const rim = new THREE.Vector3().addScaledVector(planeV, 0.15 + Math.random() * 0.5).addScaledVector(planeU, Math.sin(a) * 0.75 + 0.05).addScaledVector(planeN, 0.3 + Math.random() * 0.2).normalize();
    const end = rim.clone().multiplyScalar(R_SCENE * 1.02);
    const tangent = new THREE.Vector3().crossVectors(rim, planeN).normalize();
    const start = end.clone().addScaledVector(rim, R_SCENE * (0.5 + Math.random() * 0.22)).addScaledVector(tangent, (Math.random() - 0.5) * R_SCENE * 0.6);
    meteors.push({ line, geo, mat, head, headMat, start, end, t: 0, dur: 0.55 + Math.random() * 0.3 });
  }

  function spawnPdDart(from, to) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 6), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, toneMapped: false }));
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8fd8ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    glow.scale.setScalar(0.85);
    g.add(glow);
    g.position.copy(from);
    g.lookAt(to);
    scene.add(g);
    pdDarts.push({ mesh: g, from: from.clone(), to: to.clone(), t: 0, dur: 0.42 });
    spawnFlash(from, 0x9fe0ff, 1.1, 0.22);
  }

  /* ---------- مدیریت اجرام نمایشی ---------- */
  function arrivalOf(trueB, out = new THREE.Vector3()) {
    return overlayWorld(trueB, out);
  }

  function createVisualBody(b) {
    const radius = visualRadius(b.diameter, b.kind);
    const { geo, mat } = asteroidVisualFor(b);
    const mesh = new THREE.Mesh(geo, mat);
    const seed = Math.abs(Math.round(b.id * 37 + b.diameter * 3));
    mesh.scale.setScalar(radius);
    mesh.rotation.set((seed % 17) * 0.21, (seed % 13) * 0.37, (seed % 11) * 0.29);
    const arrival = arrivalOf(b.trueB);
    let pos;
    const pending = pendingSpawns.get(b.id);
    if (pending) {
      pos = pending.pos.clone();
      pendingSpawns.delete(b.id);
    } else {
      pos = arrival.clone().addScaledVector(farDir, FAR_DIST * clamp(b.T / Math.max(0.01, b.T0), 0, 1));
    }
    mesh.position.copy(pos);
    scene.add(mesh);

    const entry = {
      id: b.id,
      mesh,
      kind: b.kind,
      ti: b.ti,
      type: b.type,
      diameter: b.diameter,
      radius,
      Tprev: b.T,
      T0: b.T0,
      pos,
      arrival,
      spin: b.kind === 'fragment' ? 0.9 : 0.22 + (seed % 5) * 0.035,
      spinX: 0.05 + (seed % 3) * 0.02,
      resolved: b.resolved,
      outcome: b.outcome,
      kick: pending && pending.kick ? pending.kick : null,
      kickT: pending && pending.kick ? 0.55 : 0,
      tail: null,
      coma: null,
    };

    if (b.type === 'icy') {
      // هالهٔ تصعید
      for (let i = 0; i < 2; i += 1) {
        const coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: i === 0 ? glowTex : haloTex, color: 0x9fd8ff, transparent: true, opacity: i === 0 ? 0.34 : 0.16, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        coma.scale.setScalar(radius * (3.0 + i * 2.4));
        mesh.add(coma);
      }
      // دنبالهٔ یونی/غباری (دو صفحهٔ متقاطع، رو به دور از خورشید)
      const tailMat = new THREE.MeshBasicMaterial({ map: tailTex, color: 0x9fd4ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
      const planeGeo = new THREE.PlaneGeometry(1, 1);
      planeGeo.translate(0, -0.5, 0);
      const tail = new THREE.Group();
      const tailA = new THREE.Mesh(planeGeo, tailMat);
      const tailB = new THREE.Mesh(planeGeo, tailMat);
      tailB.rotation.y = Math.PI / 2;
      tail.add(tailA, tailB);
      tail.renderOrder = 18;
      scene.add(tail);
      entry.tail = { group: tail, mat: tailMat, baseOpacity: b.kind === 'primary' ? 0.5 : 0.32 };
    }
    visualBodies.set(b.id, entry);
  }

  function removeVisualBody(id) {
    const v = visualBodies.get(id);
    if (!v) return;
    scene.remove(v.mesh);
    if (v.tail) {
      scene.remove(v.tail.group);
      v.tail.mat.dispose();
    }
    visualBodies.delete(id);
    pendingSpawns.delete(id);
  }

  function clearEntities() {
    for (const id of [...visualBodies.keys()]) removeVisualBody(id);
    for (const [, pv] of projectileVisuals) {
      scene.remove(pv.mesh);
      scene.remove(pv.arc);
      pv.arc.geometry.dispose();
      pv.arc.material.dispose();
    }
    projectileVisuals.clear();
    for (const [, tv] of tractorVisuals) {
      scene.remove(tv.group);
      scene.remove(tv.tetherA);
      scene.remove(tv.tetherB);
    }
    tractorVisuals.clear();
    for (const d of pdDarts) scene.remove(d.mesh);
    pdDarts.length = 0;
    for (const f of flashes) {
      scene.remove(f.sp);
      f.mat.dispose();
    }
    flashes.length = 0;
    for (const r of rings) {
      scene.remove(r.sp);
      r.mat.dispose();
    }
    rings.length = 0;
    for (const m of meteors) {
      scene.remove(m.line);
      scene.remove(m.head);
      m.geo.dispose();
      m.mat.dispose();
      m.headMat.dispose();
    }
    meteors.length = 0;
    for (let i = 0; i < maxParticles; i += 1) {
      particles[i].life = 0;
      pPos[i * 3 + 1] = -999;
    }
    pDirty = true;
    pendingSpawns.clear();
    predPulse.visible = false;
  }

  /* ---------- همگام‌سازی با شبیه‌سازی ---------- */
  let latest = null;
  const predFrom = new THREE.Vector3();
  const predTo = new THREE.Vector3();
  let predVisible = false;

  function sync(snapshot) {
    latest = snapshot || null;
    const activeBodies = snapshot && snapshot.bodies ? snapshot.bodies : [];
    const ids = new Set(activeBodies.map((b) => b.id));

    for (const id of [...visualBodies.keys()]) {
      if (!ids.has(id)) removeVisualBody(id);
    }
    for (const b of activeBodies) {
      let v = visualBodies.get(b.id);
      if (!v) {
        createVisualBody(b);
        v = visualBodies.get(b.id);
      }
      if (!v) continue;
      arrivalOf(b.trueB, v.arrival);
      const Tnow = b.T;
      if (Tnow < v.Tprev - 1e-6 && v.Tprev > 1e-6 && !b.resolved) {
        const k = (v.Tprev - Tnow) / v.Tprev;
        v.pos.addScaledVector(tmpV.copy(v.arrival).sub(v.pos), k);
      } else if (Tnow > v.Tprev + 0.5) {
        v.pos.copy(v.arrival).addScaledVector(farDir, FAR_DIST * clamp(Tnow / Math.max(0.01, b.T0), 0, 1));
      }
      v.Tprev = Tnow;
      v.mesh.position.copy(v.pos);
      v.mesh.scale.setScalar(visualRadius(b.diameter, b.kind));
      if (b.resolved && !v.resolved) {
        v.resolved = b.resolved;
        v.outcome = b.outcome;
      }
    }

    // کاوشگرهای در پرواز
    const projIds = new Set();
    for (const p of snapshot && snapshot.projectiles ? snapshot.projectiles : []) {
      projIds.add(p.id);
      let pv = projectileVisuals.get(p.id);
      if (!pv) {
        const mesh = makeImpactorMesh(p.kind);
        scene.add(mesh);
        const arcGeo = new THREE.BufferGeometry();
        arcGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Array(30 * 3).fill(0), 3));
        const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: p.kind === 'heavy' ? 0xffb454 : 0x6cb8ff, transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        arc.frustumCulled = false;
        arc.renderOrder = 21;
        scene.add(arc);
        pv = { mesh, arc, arcGeo, kind: p.kind, emitT: 0 };
        projectileVisuals.set(p.id, pv);
      }
      const target = visualBodies.get(p.targetId);
      const end = target ? target.pos : launchPoint;
      const progress = 1 - clamp(p.eta / Math.max(0.01, p.travel), 0, 1);
      tmpA.copy(launchPoint);
      tmpB.copy(launchPoint).add(end).multiplyScalar(0.5);
      tmpC.copy(tmpB).normalize().multiplyScalar(6.2).add(tmpB);
      const u = 1 - progress;
      pv.mesh.position.set(
        u * u * tmpA.x + 2 * u * progress * tmpC.x + progress * progress * end.x,
        u * u * tmpA.y + 2 * u * progress * tmpC.y + progress * progress * end.y,
        u * u * tmpA.z + 2 * u * progress * tmpC.z + progress * progress * end.z
      );
      pv.mesh.lookAt(end);
      // قوس پرواز (بیزی ۳۰ نقطه‌ای)
      const arr = pv.arcGeo.attributes.position.array;
      for (let i = 0; i < 30; i += 1) {
        const t = i / 29;
        const w0 = (1 - t) * (1 - t);
        const w1 = 2 * (1 - t) * t;
        const w2 = t * t;
        arr[i * 3] = w0 * tmpA.x + w1 * tmpC.x + w2 * end.x;
        arr[i * 3 + 1] = w0 * tmpA.y + w1 * tmpC.y + w2 * end.y;
        arr[i * 3 + 2] = w0 * tmpA.z + w1 * tmpC.z + w2 * end.z;
      }
      pv.arcGeo.attributes.position.needsUpdate = true;
    }
    for (const [id, pv] of [...projectileVisuals]) {
      if (!projIds.has(id)) {
        scene.remove(pv.mesh);
        scene.remove(pv.arc);
        pv.arcGeo.dispose();
        pv.arc.material.dispose();
        projectileVisuals.delete(id);
      }
    }

    // تراکتورهای گرانشی
    const tractorIds = new Set();
    for (const b of activeBodies) {
      if (!b.tractor) continue;
      tractorIds.add(b.id);
      let tv = tractorVisuals.get(b.id);
      if (!tv) {
        const group = makeTractorMesh();
        scene.add(group);
        const tetherA = makeBeam(0x86b8ff, 0.55);
        const tetherB = makeBeam(0x86b8ff, 0.55);
        tetherA.renderOrder = 23;
        tetherB.renderOrder = 23;
        tv = { group, tetherA, tetherB, bodyId: b.id };
        tractorVisuals.set(b.id, tv);
      }
      const vb = visualBodies.get(b.id);
      const bodyPos = vb ? vb.pos : zeroV;
      tmpA.copy(bodyPos).addScaledVector(planeN, 1.3).addScaledVector(pushDir, 0.72).addScaledVector(sideDir, 0.15);
      if (b.tractor.inbound > 0) {
        const pr = 1 - clamp(b.tractor.inbound / 6, 0, 1);
        tv.group.position.lerpVectors(launchPoint, tmpA, pr * pr * (3 - 2 * pr));
      } else {
        tv.group.position.lerp(tmpA, 0.12);
      }
      tv.group.rotation.y += 0.012;
      tv.group.rotation.z = Math.sin(clock * 0.9 + b.id) * 0.05;
      if (tv.group.userData.ionLight) tv.group.userData.ionLight.intensity = b.tractor.towing ? 2.4 + Math.sin(clock * 9) * 0.4 : 0.6;
      // میدان کشش: دو تیرک کنار هم با ضربان آرام
      const pulse = 0.5 + 0.5 * Math.sin(clock * 7.5 + b.id);
      tmpB.copy(bodyPos).addScaledVector(sideDir, 0.16);
      tmpC.copy(tv.group.position).addScaledVector(sideDir, 0.16);
      setBeam(tv.tetherA, tmpC, tmpB, 0.016 + pulse * 0.006);
      tv.tetherA.material.opacity = b.tractor.towing ? 0.32 + pulse * 0.35 : 0.16;
      tmpB.copy(bodyPos).addScaledVector(sideDir, -0.16);
      tmpC.copy(tv.group.position).addScaledVector(sideDir, -0.16);
      setBeam(tv.tetherB, tmpC, tmpB, 0.016 + (1 - pulse) * 0.006);
      tv.tetherB.material.opacity = b.tractor.towing ? 0.32 + (1 - pulse) * 0.35 : 0.16;
    }
    for (const [id, tv] of [...tractorVisuals]) {
      if (!tractorIds.has(id)) {
        scene.remove(tv.group);
        scene.remove(tv.tetherA);
        scene.remove(tv.tetherB);
        tractorVisuals.delete(id);
      }
    }

    updateOverlay(snapshot);
  }

  function updateOverlay(snapshot) {
    const active = snapshot && snapshot.phase === 'active' && snapshot.threats && snapshot.threats.length;
    overlay.visible = !!active;
    otherMarkers.forEach((m) => (m.visible = false));
    fragMarkers.forEach((m) => (m.visible = false));
    beamHide(predBeam);
    beamHide(corridorBeamA);
    beamHide(corridorBeamB);
    if (!active) {
      predPulse.visible = false;
      predVisible = false;
      return;
    }
    const selectedView = snapshot.threats.find((t) => t.ti === snapshot.selectedTi) || snapshot.threats[0];
    const body = snapshot.bodies.find((b) => b.kind === 'primary' && b.ti === selectedView.ti);
    const vb = body ? visualBodies.get(body.id) : null;
    const col = new THREE.Color(STATUS_COLORS[selectedView.status] || 0xffb454);
    const dangerColor = col.clone().lerp(new THREE.Color(0xff6b5e), selectedView.status === 'safe' ? 0.1 : 0.55);

    const dangerWorld = selectedView.danger * R_SCENE;
    dangerRing.scale.setScalar(dangerWorld);
    dangerGlow.scale.setScalar(dangerWorld);
    dangerRingMat.color.copy(dangerColor);
    dangerGlowMat.color.copy(dangerColor);
    dangerRingMat.opacity = selectedView.resolved ? 0.22 : 0.82 + Math.sin((snapshot.time || 0) * 4.5) * 0.14;
    dangerGlowMat.opacity = selectedView.resolved ? 0.04 : 0.09 + Math.sin((snapshot.time || 0) * 4.5) * 0.03;

    const sigmaWorld = Math.max(0.05, selectedView.sigma * R_SCENE);
    sigmaPlane.scale.setScalar(sigmaWorld);
    const sigmaColor = selectedView.status === 'safe' ? 0x5ce0a8 : selectedView.status === 'danger' ? 0xff8a5e : 0xffb454;
    sigmaMat.uniforms.uColor.value.setHex(sigmaColor);
    sigmaMat.uniforms.uTime.value = snapshot.time || 0;
    sigmaMat.uniforms.uOpacity.value = selectedView.resolved ? 0.18 : selectedView.status === 'safe' ? 1.15 : 1.0;
    sigmaPlane.visible = selectedView.sigma * R_SCENE > 0.05 || selectedView.status !== 'safe';

    overlayLocal(selectedView.nominal, reticle.position);
    reticleMat.color.copy(col);
    reticleMat.opacity = selectedView.resolved ? 0.3 : 0.95;
    reticle.visible = !selectedView.resolved || selectedView.status !== 'hit';
    const pulse = reduceMotion ? 1 : 1 + Math.sin((snapshot.time || 0) * 3.2) * 0.035;
    reticle.scale.setScalar(1.55 * pulse);
    reticle.rotation.z = reticleBaseRot + (reduceMotion ? 0 : Math.sin((snapshot.time || 0) * 0.35) * 0.08);

    // خط پیش‌بینی و مخروط عدم قطعیت
    overlayWorld(selectedView.nominal, predTo);
    const hasBody = !!(vb && !vb.resolved);
    if (hasBody) predFrom.copy(vb.pos);
    else predFrom.copy(predTo).addScaledVector(farDir, 10);
    predVisible = hasBody;
    if (hasBody) {
      setBeam(predBeam, predFrom, predTo, 0.028);
      predBeam.material.opacity = 0.42 + Math.sin((snapshot.time || 0) * 2.2) * 0.08;
    }
    const dx = predFrom.x - predTo.x;
    const dy = predFrom.y - predTo.y;
    const dz = predFrom.z - predTo.z;
    const xU = dx * sideDir.x + dy * sideDir.y + dz * sideDir.z;
    const xP = dx * pushDir.x + dy * pushDir.y + dz * pushDir.z;
    const dist = Math.hypot(xU, xP);
    if (hasBody && dist > sigmaWorld * 1.08 && sigmaWorld > 0.06) {
      const baseA = Math.atan2(xP, xU);
      const beta = Math.acos(clamp(sigmaWorld / dist, -1, 1));
      for (const [beam, off] of [[corridorBeamA, beta], [corridorBeamB, -beta]]) {
        const a = baseA + off;
        tmpV.copy(predTo).addScaledVector(sideDir, Math.cos(a) * sigmaWorld).addScaledVector(pushDir, Math.sin(a) * sigmaWorld);
        setBeam(beam, predFrom, tmpV, 0.017);
        beam.material.color.setHex(sigmaColor);
        beam.material.opacity = 0.32;
      }
    }
    predPulse.visible = hasBody && !reduceMotion;

    let oi = 0;
    for (const t of snapshot.threats) {
      if (t.ti === selectedView.ti || oi >= otherMarkers.length) continue;
      const m = otherMarkers[oi];
      oi += 1;
      overlayLocal(t.nominal, m.position);
      m.material.color.setHex(STATUS_COLORS[t.status] || 0xffb454);
      m.material.opacity = t.resolved ? 0.25 : 0.8;
      m.visible = !t.resolved;
      m.scale.setScalar(0.62);
    }
    let fi = 0;
    for (const f of selectedView.children || []) {
      if (fi >= fragMarkers.length) break;
      const m = fragMarkers[fi];
      fi += 1;
      overlayLocal(f.trueB, m.position);
      m.material.color.setHex(f.dangerous && !f.resolved ? 0xff6b5e : 0x5ce0a8);
      m.material.opacity = f.resolved ? 0.32 : 0.9;
      m.visible = true;
      m.scale.setScalar(f.dangerous && !f.resolved ? 0.48 : 0.34);
    }
  }
  function beamHide(mesh) {
    mesh.visible = false;
  }

  /* ---------- رویدادها → افکت ---------- */
  function bodyWorldPos(id) {
    const vb = visualBodies.get(id);
    return vb ? vb.pos.clone() : new THREE.Vector3();
  }

  function handleEvents(events) {
    if (!events || !events.length) return;
    for (const e of events) {
      switch (e.type) {
        case 'launch': {
          spawnFlash(launchPoint, e.tool === 'tractor' ? 0x8ab4ff : e.kind === 'heavy' ? 0xffc46b : 0x8fd4ff, 2.0, 0.34);
          spawnRing(launchPoint, e.tool === 'tractor' ? 0x8ab4ff : 0x8fd4ff, 1.8, 0.5);
          spawnBurst(launchPoint, e.kind === 'heavy' ? 0xffc46b : 0x8fd4ff, 10, 2.4, 0.45);
          break;
        }
        case 'impactorHit': {
          const pos = bodyWorldPos(e.targetId);
          tmpA.copy(pos).sub(zeroV).normalize();
          if (e.fracture) {
            spawnFlash(pos, 0xffe2b8, 4.4, 0.55);
            spawnRing(pos, 0xffd08a, 6.0, 0.65);
            spawnRing(pos, 0xff9a5e, 3.6, 0.45);
            spawnBurst(pos, 0xffb07a, 42, 6.4, 0.9, tmpA, 0.25);
            spawnBurst(pos, 0x9fb4d8, 18, 4.2, 0.8);
          } else {
            spawnFlash(pos, 0xfff2d8, e.kind === 'heavy' ? 3.4 : 2.6, 0.48);
            spawnRing(pos, e.kind === 'heavy' ? 0xffc46b : 0x9fe0ff, e.kind === 'heavy' ? 4.6 : 3.2, 0.55);
            spawnBurst(pos, e.kind === 'heavy' ? 0xffd08a : 0xffe0b8, e.kind === 'heavy' ? 32 : 22, 5.2, 0.8, tmpA, 0.3);
            spawnBurst(pos, 0x8a94ad, 8, 2.2, 0.6);
          }
          addShake(e.fracture ? 0.62 : 0.3);
          break;
        }
        case 'fracture': {
          const parent = visualBodies.get(e.targetId);
          const basePos = parent ? parent.pos : null;
          if (basePos) {
            for (const f of e.fragments || []) {
              const off = new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.45);
              const kick = new THREE.Vector3(off.x * 2.4, off.y * 2.4, off.z * 2.4).multiplyScalar(1.2);
              pendingSpawns.set(f.id, { pos: basePos.clone().add(off), kick });
            }
          }
          break;
        }
        case 'tractorArrive': {
          const pos = bodyWorldPos(e.targetId);
          spawnFlash(pos, 0x8ab4ff, 1.8, 0.36);
          spawnRing(pos, 0x8ab4ff, 2.2, 0.5);
          break;
        }
        case 'pdLaunch': {
          const target = visualBodies.get(e.targetId);
          const to = target ? target.pos.clone() : zeroV.clone();
          let best = null;
          let bestD = Infinity;
          for (const s of satellites) {
            if (!s.visible) continue;
            const d = s.position.distanceToSquared(to);
            if (d < bestD) {
              bestD = d;
              best = s;
            }
          }
          const from = best ? best.position.clone() : to.clone().normalize().multiplyScalar(R_SCENE * 1.3);
          spawnPdDart(from, to);
          break;
        }
        case 'pdIntercept': {
          const pos = bodyWorldPos(e.targetId);
          spawnFlash(pos, 0xcff4ff, 2.8, 0.4);
          spawnRing(pos, 0x9fe0ff, 3.2, 0.45);
          spawnBurst(pos, 0x9fe0ff, 20, 4.4, 0.65);
          addShake(0.12);
          break;
        }
        case 'impactEarth': {
          const vb = visualBodies.get(e.targetId);
          const planePos = vb ? vb.arrival.clone() : pushDir.clone().multiplyScalar(0.45 * R_SCENE);
          const surf = surfacePoint(planePos);
          const big = e.primary || e.damage >= 50;
          spawnFlash(surf, big ? 0xffa25e : 0xffc27a, big ? 9.5 : 4.2, big ? 1.05 : 0.65);
          spawnRing(surf, 0xff8a5e, big ? 13 : 5.5, big ? 1.0 : 0.6);
          if (big) spawnRing(surf, 0xffd08a, 8, 0.7);
          spawnBurst(surf, 0xffa25e, big ? 64 : 26, big ? 8 : 4.6, 1.05, planeN, 0.35);
          spawnBurst(surf, 0x8a94ad, big ? 24 : 10, 3.4, 1.2);
          addShake(big ? 1.0 : 0.38);
          break;
        }
        case 'debrisBurn': {
          const count = Math.min(e.count || 4, 9);
          for (let i = 0; i < count; i += 1) spawnMeteor();
          break;
        }
        case 'safeLock': {
          const v = visualBodies.get(e.targetId);
          if (v) spawnFlash(v.pos, 0x9ff0d0, 1.5, 0.36);
          const tSnap = latest && latest.threats ? latest.threats.find((t) => t.ti === (latest.selectedTi ?? 0)) || latest.threats[0] : null;
          if (tSnap) {
            overlayWorld(tSnap.nominal, tmpA);
            spawnRing(tmpA, 0x5ce0a8, 2.6, 0.65);
          }
          break;
        }
        default:
          break;
      }
    }
  }

  /* ---------- برچسب‌های DOM ---------- */
  const labels = document.createElement('div');
  labels.className = 'defense-labels';
  const asteroidLabel = document.createElement('div');
  asteroidLabel.className = 'defense-3d-label defense-3d-label--asteroid';
  const reticleLabel = document.createElement('div');
  reticleLabel.className = 'defense-3d-label defense-3d-label--reticle';
  labels.appendChild(asteroidLabel);
  labels.appendChild(reticleLabel);
  container.appendChild(labels);

  function projectToDom(worldPos, el, width, height) {
    tmpV.copy(worldPos).project(camera);
    const visible = tmpV.z > -1 && tmpV.z < 1 && Math.abs(tmpV.x) <= 1.05 && Math.abs(tmpV.y) <= 1.1;
    if (!visible) {
      el.style.opacity = '0';
      return;
    }
    const x = (tmpV.x * 0.5 + 0.5) * width;
    const y = (-tmpV.y * 0.5 + 0.5) * height;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -150%)`;
    el.style.opacity = '1';
  }

  function updateLabels() {
    const snapshot = latest;
    if (!snapshot || snapshot.phase !== 'active' || !snapshot.threats || !snapshot.threats.length) {
      asteroidLabel.style.opacity = '0';
      reticleLabel.style.opacity = '0';
      return;
    }
    const w = container.clientWidth;
    const h = container.clientHeight;
    const t = snapshot.threats.find((x) => x.ti === snapshot.selectedTi) || snapshot.threats[0];
    const body = snapshot.bodies.find((b) => b.kind === 'primary' && b.ti === t.ti);
    const vb = body ? visualBodies.get(body.id) : null;
    if (vb && !t.resolved) {
      asteroidLabel.textContent = `${t.name} • ${rText(t.nominal, 1)} R⊕`;
      projectToDom(vb.pos, asteroidLabel, w, h);
    } else {
      asteroidLabel.style.opacity = '0';
    }
    overlayWorld(t.nominal, tmpA);
    reticleLabel.textContent = t.resolved ? '' : `عبور: ${rText(t.nominal, 2)} R⊕`;
    reticleLabel.dataset.status = t.status;
    if (!t.resolved) projectToDom(tmpA, reticleLabel, w, h);
    else reticleLabel.style.opacity = '0';
  }

  /* ---------- لرزش دوربین ---------- */
  let shake = 0;
  function addShake(amount) {
    if (reduceMotion) return;
    shake = Math.max(shake, amount);
  }

  /* ---------- حلقهٔ رندر ---------- */
  let raf = 0;
  let lastNow = performance.now();
  let clock = 0;

  function animate(now) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    if (document.hidden) return;
    clock += dt;

    // زمین
    earthSpin.rotation.y += dt * 0.021;
    cloudMesh.rotation.y += dt * 0.006;
    if (fxPass) fxPass.uniforms.uTime.value = clock;

    // اجرام: چرخش، دنبالهٔ دنباله‌دار، رانش اولیهٔ پاره‌سنگ‌ها
    const sunDirN = sunDir;
    for (const vb of visualBodies.values()) {
      if (!vb.resolved || vb.outcome === 'miss') {
        vb.mesh.rotation.y += dt * vb.spin;
        vb.mesh.rotation.x += dt * vb.spinX;
      }
      if (vb.outcome === 'miss' && vb.resolved) {
        vb.pos.addScaledVector(farDir, dt * 2.5);
        vb.mesh.position.copy(vb.pos);
      }
      if (vb.kickT > 0 && vb.kick) {
        vb.pos.addScaledVector(vb.kick, dt);
        vb.mesh.position.copy(vb.pos);
        vb.kick.multiplyScalar(1 - Math.min(1, dt * 4.5));
        vb.kickT -= dt;
      }
      if (vb.tail) {
        const g = vb.tail.group;
        g.position.copy(vb.mesh.position);
        // دنباله رو به دور از خورشید
        tmpA.copy(sunDirN).multiplyScalar(-1).addScaledVector(planeN, 0.25).addScaledVector(sideDir, 0.18).normalize();
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tmpA);
        const len = vb.radius * 9.5;
        const wid = vb.radius * 3.1;
        g.scale.set(wid, len, wid);
        vb.tail.mat.opacity = vb.tail.baseOpacity * (0.82 + Math.sin(clock * 2.1 + vb.id) * 0.12) * (vb.resolved ? 0.4 : 1);
      }
    }

    // ماهواره‌های دفاع نقطه‌ای
    const snap = latest;
    const pdEnabled = !!(snap && snap.pd && snap.pd.enabled && snap.phase !== 'menu');
    const satCount = snap && snap.pd ? Math.max(1, snap.pd.maxCharges) : 0;
    const act = !!(snap && snap.phase === 'active');
    for (let i = 0; i < satellites.length; i += 1) {
      const s = satellites[i];
      const show = pdEnabled && act && i < satCount;
      s.visible = show;
      if (!show) continue;
      const a = clock * 0.42 + (i / Math.max(1, satCount)) * TAU;
      const r = R_SCENE * 1.25;
      s.position.copy(planeU).multiplyScalar(Math.cos(a) * r).addScaledVector(planeV, Math.sin(a) * r * 0.42).addScaledVector(planeN, Math.sin(a) * r * 0.25 + 0.55);
      s.rotation.y = a + Math.PI / 2;
      s.rotation.z = Math.sin(clock * 0.7 + i) * 0.12;
    }

    // ذرات
    let anyAlive = false;
    for (let i = 0; i < maxParticles; i += 1) {
      const p = particles[i];
      if (p.life > 0) {
        p.life -= dt;
        const k = Math.max(0, p.life / p.max);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const d = Math.pow(p.drag, dt * 60);
        p.vx *= d;
        p.vy *= d;
        p.vz *= d;
        pPos[i * 3] = p.x;
        pPos[i * 3 + 1] = p.y;
        pPos[i * 3 + 2] = p.z;
        pCol[i * 3] = p.r * k * k;
        pCol[i * 3 + 1] = p.g * k * k;
        pCol[i * 3 + 2] = p.b * k * k;
        anyAlive = true;
      } else if (pDirty) {
        pPos[i * 3 + 1] = -999;
        pCol[i * 3] = 0;
        pCol[i * 3 + 1] = 0;
        pCol[i * 3 + 2] = 0;
      }
    }
    if (anyAlive || pDirty) {
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
      pDirty = anyAlive;
    }

    // فلاش‌ها
    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      const f = flashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        scene.remove(f.sp);
        f.mat.dispose();
        flashes.splice(i, 1);
        continue;
      }
      const k = 1 - f.life / f.max;
      f.mat.opacity = Math.max(0, (1 - k) * (1 - k));
      f.sp.scale.setScalar(f.size * (0.32 + k * 1.15));
    }
    // حلقه‌ها
    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        scene.remove(r.sp);
        r.mat.dispose();
        rings.splice(i, 1);
        continue;
      }
      const k = 1 - r.life / r.max;
      const ease = 1 - (1 - k) * (1 - k);
      r.sp.scale.setScalar(r.size * (0.22 + ease * 0.98));
      r.mat.opacity = Math.max(0, (1 - k) * (1 - k) * 0.95);
    }
    // شهاب‌ها
    for (let i = meteors.length - 1; i >= 0; i -= 1) {
      const m = meteors[i];
      m.t += dt / m.dur;
      if (m.t >= 1) {
        spawnFlash(m.end, 0xffc27a, 1.8, 0.3);
        scene.remove(m.line);
        scene.remove(m.head);
        m.geo.dispose();
        m.mat.dispose();
        m.headMat.dispose();
        meteors.splice(i, 1);
        continue;
      }
      const head = tmpA.lerpVectors(m.start, m.end, m.t);
      const tailT = Math.max(0, m.t - 0.34);
      const tail = tmpB.lerpVectors(m.start, m.end, tailT);
      const arr = m.geo.attributes.position.array;
      arr[0] = head.x;
      arr[1] = head.y;
      arr[2] = head.z;
      arr[3] = tail.x;
      arr[4] = tail.y;
      arr[5] = tail.z;
      m.geo.attributes.position.needsUpdate = true;
      m.mat.opacity = 0.95 * (1 - m.t * 0.5);
      m.head.position.copy(head);
      m.headMat.opacity = 0.9 * (1 - m.t * 0.4);
    }
    // دارت‌های دفاع نقطه‌ای
    for (let i = pdDarts.length - 1; i >= 0; i -= 1) {
      const d = pdDarts[i];
      d.t += dt / d.dur;
      if (d.t >= 1) {
        scene.remove(d.mesh);
        pdDarts.splice(i, 1);
        continue;
      }
      d.mesh.position.lerpVectors(d.from, d.to, d.t);
    }
    // نبض روی خط پیش‌بینی
    if (predVisible && snap && !reduceMotion) {
      const t = (clock * 0.55) % 1;
      predPulse.position.lerpVectors(predFrom, predTo, t);
      predPulse.material.opacity = Math.sin(Math.PI * t) * 0.85;
    }

    // دوربین: قاب‌بندی منو (زمین در سمت چپ، کارت مراحل در راست) + چرخش آرام + لرزش رویدادها
    const inMenu = !snap || snap.phase === 'menu';
    if (inMenu && container.clientWidth >= 1000 && aspectOf() >= 1.2) {
      const k = 1 - Math.exp(-dt * 2.2);
      orbit.desired.target.lerp(menuTarget, k);
      if (!userTouched && !reduceMotion) orbit.desired.theta += dt * 0.03;
    } else if (!userTouched && inMenu && !reduceMotion) {
      orbit.desired.theta += dt * 0.03;
    }
    orbit.update(dt);
    if (shake > 0.002) {
      const amp = shake * 0.42;
      camera.position.x += (Math.random() - 0.5) * amp;
      camera.position.y += (Math.random() - 0.5) * amp;
      camera.position.z += (Math.random() - 0.5) * amp;
      shake = Math.max(0, shake - dt * 2.4);
    }
    camera.updateMatrixWorld();

    field.material.uniforms.uTime.value = clock;
    if (milky.material && milky.material.uniforms && milky.material.uniforms.uTime) milky.material.uniforms.uTime.value = clock;
    lensFlare.update(camera, sunPos, 0.3 + Math.sin(clock * 0.8) * 0.03);
    updateLabels();
    composer.render();
  }
  raf = requestAnimationFrame(animate);

  /* ---------- انتخاب تهدید با کلیک روی سیارک ---------- */
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  function onPointerUp(ev) {
    if (orbit.dragged) return;
    if (!latest || latest.phase !== 'active' || !latest.threats || latest.threats.length < 2) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const meshes = [];
    for (const vb of visualBodies.values()) {
      if (vb.kind === 'primary' && !vb.resolved) meshes.push(vb.mesh);
    }
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length) {
      const hit = hits[0].object;
      for (const vb of visualBodies.values()) {
        if (vb.mesh === hit) {
          if (callbacks.onSelectTi) callbacks.onSelectTi(vb.ti);
          break;
        }
      }
    }
  }
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  /* ---------- تغییر اندازه و تب پنهان ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    applyFov();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const nextBase = baseRadius();
    if (Math.abs(orbit.desired.radius - defaultRadius) < defaultRadius * 0.45) {
      orbit.set({ radius: nextBase, target: gameTarget() });
    }
    defaultRadius = nextBase;
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  function onVisibility() {
    if (!document.hidden) lastNow = performance.now();
  }
  document.addEventListener('visibilitychange', onVisibility);

  return {
    sync,
    handleEvents,
    reset() {
      clearEntities();
      latest = null;
      updateOverlay(null);
      asteroidLabel.style.opacity = '0';
      reticleLabel.style.opacity = '0';
    },
    resetView() {
      userTouched = false;
      defaultRadius = baseRadius();
      orbit.set({ theta: DEFAULT_THETA, phi: DEFAULT_PHI, radius: defaultRadius, target: gameTarget() });
    },
    getStats() {
      return {
        bodies: visualBodies.size,
        flashes: flashes.length,
        particles: maxParticles,
        quality,
        models: { ready: modelState.ready, impactor: !!modelState.impactor, tractor: !!modelState.tractor, rubble: !!modelState.rubbleGeo },
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('pointerdown', onOrbitDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      orbit.dispose();
      labels.remove();
      for (const t of loadedTextures) t.dispose();
      unitRockCache.clear();
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
