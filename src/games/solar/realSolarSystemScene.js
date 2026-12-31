// صحنهٔ سه‌بعدی «مدل واقعی منظومه شمسی»:
// خورشید در فضای میان‌ستاره‌ای در حرکت است؛ سیاره‌ها هم دور آن می‌چرخند، هم به دور خود
// می‌چرخند و هم همراه آن پیش می‌روند. ردّ مارپیچ هر سیاره در فضای ثابت محاسبه و رسم می‌شود.
// (اندازه‌ها، فاصله‌ها و سرعت‌ها برای خوانایی فشرده شده‌اند؛ اعداد واقعی در کارت اطلاعات است.)

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createSunGlow,
  createEarthMaterial,
  createCloudMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  projectToScreen,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makePlanetBump,
  makeRingTexture,
  makeHaloTexture,
  makeGlowTexture,
  makeDotTexture,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import {
  BODY_BY_ID,
  REAL_MODEL,
  REAL_PLANETS,
  realOrbitPosition,
  realHelixPoint,
  realSpinSpeed,
  realMotionVec,
  realPlanetDisplayRadius,
  realOrbitPath,
} from './solarData.js';
import { clamp } from '../../utils/math.js';

const TAU = Math.PI * 2;
const ASSET_BASE = import.meta.env.BASE_URL || './';
const SOLAR_TEX = `${ASSET_BASE}assets/solar/`;
const PLANET_IDS = REAL_PLANETS.map((p) => p.id);
const PLANET_TEX_KEYS = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const ROCKY = ['mercury', 'mars'];

function readQualityParam() {
  try {
    let q = new URLSearchParams(window.location.search).get('quality');
    if (!q) {
      const hash = window.location.hash || '';
      const qi = hash.indexOf('?');
      if (qi >= 0) q = new URLSearchParams(hash.slice(qi + 1)).get('quality');
    }
    return q === 'low' || q === 'mid' || q === 'high' ? q : null;
  } catch {
    return null;
  }
}

/** حلقه با UV شعاعی برای حلقهٔ کیوان/اورانوس */
function radialRingGeometry(inner, outer, segments = 128) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
    uv.push(0, 0.5, 1, 0.5);
    if (i < segments) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function createRealSolarSystemScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const qOverride = readQualityParam();
  const quality = qOverride || tier.tier;
  const highQ = quality === 'high';
  const lowQ = quality === 'low';
  const reduceMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  const camera = new THREE.PerspectiveCamera(46, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 1200);
  const renderer = createRenderer(container, { pixelRatioCap: 2 });
  renderer.toneMappingExposure = 1.0;
  const { composer } = createComposer(renderer, scene, camera, {
    strength: 0.36,
    radius: 0.56,
    threshold: 0.88,
    vignette: 0.26,
    grain: 0.014,
    chroma: 0.0006,
    contrast: 1.05,
    saturation: 1.07,
    sharpen: 0.28,
    samples: highQ ? 4 : lowQ ? 0 : 2,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  /* ---------- بافت‌های واقعی (خودمیزبان) ---------- */
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texLoader = new THREE.TextureLoader();
  const loadedTextures = [];
  const loadStats = { total: 0, done: 0, readyFired: false };
  function fireReady() {
    if (loadStats.readyFired) return;
    loadStats.readyFired = true;
    if (callbacks.onReady) callbacks.onReady();
  }
  function tickProgress() {
    if (callbacks.onProgress) callbacks.onProgress(loadStats.total ? loadStats.done / loadStats.total : 1);
    if (loadStats.done >= loadStats.total) fireReady();
  }
  function loadTex(file, { srgb = true, clampV = false } = {}) {
    loadStats.total += 1;
    const tex = texLoader.load(
      SOLAR_TEX + file,
      () => {
        loadStats.done += 1;
        tickProgress();
      },
      undefined,
      () => {
        loadStats.done += 1;
        tickProgress();
      }
    );
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    loadedTextures.push(tex);
    return tex;
  }
  const readyTimer = window.setTimeout(() => fireReady(), 9000);

  const texBase = {};
  for (const key of PLANET_TEX_KEYS) texBase[key] = loadTex(`${key}_1k.webp`);
  const earthMaps = {
    day: loadTex('earth_day_1k.webp'),
    night: loadTex('earth_night_1k.webp'),
    clouds: loadTex('earth_clouds_1k.webp'),
    spec: loadTex('earth_spec_1k.webp', { srgb: false }),
    normal: loadTex('earth_normal_1k.webp', { srgb: false }),
  };
  const saturnRingTex = loadTex('saturn_ring_1k.webp', { clampV: true });

  /* ---------- دستگاه حرکت و دوربین ---------- */
  const V = (() => {
    const d = realMotionVec();
    return new THREE.Vector3(d[0], d[1], d[2]);
  })();
  const sideE1 = new THREE.Vector3().crossVectors(V, new THREE.Vector3(0, 1, 0)).normalize();
  const sideE2 = new THREE.Vector3().crossVectors(V, sideE1).normalize();
  const DEFAULT_THETA = 0.62;
  const aspectOf = () => Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
  // مرکز دید کمی عقب‌تر از خورشید است تا خورشید جلوتر از مرکز (در جهت حرکت) دیده شود و ردّها پشتش کشیده شوند
  const overviewTarget = new THREE.Vector3();
  function overviewOffset() {
    const a = aspectOf();
    return a < 0.85 ? 1.5 : a < 1.5 ? 2.8 : 7.0;
  }
  function refreshOverviewTarget() {
    overviewTarget.copy(V).multiplyScalar(-overviewOffset());
  }
  refreshOverviewTarget();
  // در نمایشگرهای عمودی (موبایل) دوربین کمی از بالا‌تر نگاه می‌کند تا قرص منظومه از ارتفاع صفحه بهتر استفاده کند
  function defaultPhi() {
    const a = aspectOf();
    return a < 0.85 ? 0.75 : a < 1.15 ? 0.88 : 0.98;
  }
  function overviewRadius() {
    const a = aspectOf();
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const need = (31.5 + overviewOffset()) / (tanHalf * Math.min(a, 1.65));
    return clamp(Math.max(need, 52), 52, 210);
  }
  let defaultRadius = overviewRadius();
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: DEFAULT_THETA,
    phi: defaultPhi(),
    radius: defaultRadius,
    target: overviewTarget.toArray(),
    minPhi: 0.16,
    maxPhi: 1.53,
    minRadius: 2.6,
    maxRadius: 210,
    damping: reduceMotion ? 40 : 5.5,
    rotateSpeed: 0.005,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });
  orbit.set({ theta: DEFAULT_THETA, phi: defaultPhi(), radius: defaultRadius, target: overviewTarget.toArray(), immediate: true });

  /* ---------- آسمان، نور و خورشید ---------- */
  const starFactor = highQ ? 1 : quality === 'mid' ? 0.72 : 0.45;
  const halo = makeHaloTexture(256);
  const glow = makeGlowTexture(128);
  const dotTex = makeDotTexture(32);
  const ringTex = makeRingTexture();

  const lensFlare = createLensFlare({ color: 0xffe2be, intensity: 0.5, size: 0.52, ghosts: 1 });
  scene.add(lensFlare.group);
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  // آسمان بسیار دور و کم‌نور (پس‌زمینهٔ ثابت کهکشانی)؛ ستاره‌های نزدیک‌تر در لایه‌های جاری زیر آمده‌اند
  const field = createStarfield({ count: Math.round(1600 * starFactor), rMin: 330, rMax: 560, size: 1.45, opacity: 0.55, seed: 71 });
  skyGroup.add(field.points);
  const milky = createMilkyWay({ count: Math.round(1400 * starFactor), rMin: 350, rMax: 600, size: 1.2, opacity: 0.2, seed: 73, tilt: [0.9, 0.25, 0.6] });
  skyGroup.add(milky.group);

  scene.add(new THREE.AmbientLight(0x6f82ad, 0.1));
  scene.add(new THREE.HemisphereLight(0x223355, 0x04060c, 0.5));
  const sunLight = new THREE.PointLight(0xfff4e6, 3.15, 0, 0);
  scene.add(sunLight);

  const sunMat = createSunMaterial({ intensity: 0.92, speed: 0.9, rich: true });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(BODY_BY_ID.sun.radius, 96, 64), sunMat);
  scene.add(sunMesh);
  const sunGlow = createSunGlow({ halo, opacity: 0.42 });
  sunGlow.scale.setScalar(0.66);
  scene.add(sunGlow);

  /* ---------- دنبالهٔ حرکت خورشید (ردّ نورانی + جهت حرکت) ---------- */
  const wakeLen = REAL_MODEL.wakeLength;
  const wakeNode = new THREE.Group();
  scene.add(wakeNode);
  const wakeMats = [];
  {
    // دو نوار متقاطع رو به عقب (خلاف جهت حرکت) با محوشدگی نرم
    const N = 36;
    const mkWakeRibbon = (sideVec) => {
      const pos = new Float32Array((N + 1) * 2 * 3);
      const col = new Float32Array((N + 1) * 2 * 3);
      const idx = [];
      for (let k = 0; k < N; k++) {
        const a = k * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const center = V.clone().multiplyScalar(-u * wakeLen);
        const width = 0.5 + 1.35 * Math.pow(u, 1.05);
        const fade = Math.pow(1 - u, 1.6);
        for (let s = 0; s < 2; s++) {
          const sign = s === 0 ? -1 : 1;
          const p = center.clone().addScaledVector(sideVec, sign * width);
          pos.set([p.x, p.y, p.z], (k * 2 + s) * 3);
          const c = 0.5 * fade;
          col.set([1.0 * c, 0.74 * c, 0.42 * c], (k * 2 + s) * 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      wakeNode.add(mesh);
      wakeMats.push(mat);
    };
    mkWakeRibbon(sideE1);
    mkWakeRibbon(sideE2);
    // هاله‌های نورانی پشت سر خورشید
    const wakeSprites = [];
    for (let i = 0; i < 6; i++) {
      const d = 2.5 + i * 1.9;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glow, color: 0xffc27a, transparent: true, opacity: 0.3 - i * 0.042, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
      );
      sp.position.copy(V).multiplyScalar(-d);
      sp.scale.setScalar(2.7 - i * 0.36);
      wakeNode.add(sp);
      wakeSprites.push(sp);
    }
    wakeNode.userData.sprites = wakeSprites;
    wakeNode.userData.mats = wakeMats;
  }

  // فلش جهت حرکت خورشید (از کنار خورشید به جلو)
  const arrowNode = new THREE.Group();
  scene.add(arrowNode);
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), mat);
    shaft.quaternion.copy(q);
    shaft.position.copy(V).multiplyScalar(4.0);
    arrowNode.add(shaft);
    const headMesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.66, 10), mat);
    headMesh.quaternion.copy(q);
    headMesh.position.copy(V).multiplyScalar(5.5);
    arrowNode.add(headMesh);
    arrowNode.userData.mat = mat;
  }

  /* ---------- غبار و ستاره‌های میدان که از کنار منظومه می‌گذرند (حس حرکت) ---------- */
  // خط‌های کشیدهٔ غبار نزدیک: عبور سریع ذرات از کنار منظومه
  const streakCount = lowQ ? 34 : quality === 'mid' ? 72 : 124;
  const STREAK_MIN = -82;
  const STREAK_MAX = 58;
  const STREAK_SPAN = STREAK_MAX - STREAK_MIN;
  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(streakCount * 2 * 3);
  const streakCol = new Float32Array(streakCount * 2 * 3);
  const streaks = [];
  {
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < streakCount; i++) {
      const u = STREAK_MIN + rnd() * STREAK_SPAN;
      const ang = rnd() * TAU;
      const rad = 3.2 + Math.sqrt(rnd()) * 46;
      const lat1 = Math.cos(ang) * rad;
      const lat2 = Math.sin(ang) * rad;
      const len = 0.6 + rnd() * 1.9;
      const bright = 0.32 + rnd() * 0.5;
      const warm = rnd() < 0.22;
      streaks.push({
        u,
        lat1,
        lat2,
        len,
        bright,
        r: bright * (warm ? 1.0 : 0.72),
        g: bright * (warm ? 0.84 : 0.84),
        b: bright * (warm ? 0.62 : 1.0),
      });
    }
  }
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  streakGeo.setAttribute('color', new THREE.BufferAttribute(streakCol, 3));
  const streakMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  streakLines.frustumCulled = false;
  scene.add(streakLines);

  function updateStreaks(t) {
    // در دستگاه منظومه، غبار ثابت فضا با سرعت نمایشی به عقب می‌رود و از دو سر بازه محو و دوباره ظاهر می‌شود
    for (let i = 0; i < streakCount; i++) {
      const sData = streaks[i];
      let u = sData.u - REAL_MODEL.flowSpeed * t;
      u = ((((u - STREAK_MIN) % STREAK_SPAN) + STREAK_SPAN) % STREAK_SPAN) + STREAK_MIN;
      const uTail = Math.min(STREAK_MAX, u + sData.len);
      const fade = Math.max(0, Math.min(1, (u - STREAK_MIN) / 18, (STREAK_MAX - u) / 18));
      const bx = sideE1.x * sData.lat1 + sideE2.x * sData.lat2;
      const by = sideE1.y * sData.lat1 + sideE2.y * sData.lat2;
      const bz = sideE1.z * sData.lat1 + sideE2.z * sData.lat2;
      const head = i * 6;
      streakPos[head] = V.x * u + bx;
      streakPos[head + 1] = V.y * u + by;
      streakPos[head + 2] = V.z * u + bz;
      streakPos[head + 3] = V.x * uTail + bx;
      streakPos[head + 4] = V.y * uTail + by;
      streakPos[head + 5] = V.z * uTail + bz;
      streakCol[head] = sData.r * fade;
      streakCol[head + 1] = sData.g * fade;
      streakCol[head + 2] = sData.b * fade;
      streakCol[head + 3] = sData.r * fade * 0.04;
      streakCol[head + 4] = sData.g * fade * 0.04;
      streakCol[head + 5] = sData.b * fade * 0.04;
    }
    streakGeo.attributes.position.needsUpdate = true;
    streakGeo.attributes.color.needsUpdate = true;
  }
  updateStreaks(0);

  // ستاره‌های میدان در چند لایه: در قاب منظومه، ستاره‌های ثابت فضا با همان سرعت حرکت خورشید به عقب می‌روند
  function createStreamLayer({ count, uMin, uMax, rMin, rMax, size, opacity, seed, dim = 0.45 }) {
    const span = uMax - uMin;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const stars = [];
    let seedState = seed >>> 0;
    const rnd = () => {
      seedState = (seedState * 1664525 + 1013904223) >>> 0;
      return seedState / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const u = uMin + rnd() * span;
      const ang = rnd() * TAU;
      const rad = rMin + Math.sqrt(rnd()) * (rMax - rMin);
      const lat1 = Math.cos(ang) * rad;
      const lat2 = Math.sin(ang) * rad;
      const bright = dim + rnd() * (1 - dim);
      const tintRoll = rnd();
      const tint = tintRoll < 0.24 ? [0.78, 0.86, 1.0] : tintRoll < 0.62 ? [1.0, 0.96, 0.9] : [0.95, 0.85, 0.78];
      stars.push({
        u,
        lat1,
        lat2,
        r: bright * tint[0],
        g: bright * tint[1],
        b: bright * tint[2],
        tw: 0.6 + rnd() * 2.4,
        ph: rnd() * TAU,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      map: dotTex,
      size,
      vertexColors: true,
      transparent: true,
      opacity,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return {
      update(t, camPos) {
        for (let i = 0; i < count; i++) {
          const st = stars[i];
          let u = st.u - REAL_MODEL.fieldSpeed * t;
          u = ((((u - uMin) % span) + span) % span) + uMin;
          const edge = Math.max(0, Math.min(1, (u - uMin) / 26, (uMax - u) / 26));
          const px = V.x * u + sideE1.x * st.lat1 + sideE2.x * st.lat2;
          const py = V.y * u + sideE1.y * st.lat1 + sideE2.y * st.lat2;
          const pz = V.z * u + sideE1.z * st.lat1 + sideE2.z * st.lat2;
          positions[i * 3] = px;
          positions[i * 3 + 1] = py;
          positions[i * 3 + 2] = pz;
          // ستارگانی که از کنار دوربین می‌گذرند به‌جای لکهٔ بزرگ، نرم محو می‌شوند
          const dc = camPos ? Math.hypot(px - camPos.x, py - camPos.y, pz - camPos.z) : 30;
          const nearFade = Math.max(0, Math.min(1, (dc - 10) / 22));
          const tw = 0.78 + 0.22 * Math.sin(t * st.tw + st.ph);
          const k = edge * nearFade * tw;
          colors[i * 3] = st.r * k;
          colors[i * 3 + 1] = st.g * k;
          colors[i * 3 + 2] = st.b * k;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.color.needsUpdate = true;
      },
    };
  }
  const streamLayers = [
    // ستاره‌های نزدیک: سریع‌تر از کنار دوربین می‌گذرند و حس پرواز در فضا را می‌سازند
    createStreamLayer({
      count: lowQ ? 120 : quality === 'mid' ? 260 : 440,
      uMin: -82,
      uMax: 68,
      rMin: 6,
      rMax: 46,
      size: 0.5,
      opacity: 0.95,
      seed: 987654321,
      dim: 0.45,
    }),
    // ستاره‌های میانی و دور
    createStreamLayer({
      count: lowQ ? 280 : quality === 'mid' ? 560 : 980,
      uMin: -155,
      uMax: 125,
      rMin: 34,
      rMax: 198,
      size: 0.38,
      opacity: 0.75,
      seed: 424242,
      dim: 0.34,
    }),
  ];
  function updateStream(t, camPos = null) {
    for (const layer of streamLayers) layer.update(t, camPos);
  }
  updateStream(0);

  /* ---------- سیاره‌ها ---------- */
  const bodies = {};
  const hitMeshes = [];
  const orbitLines = [];
  let earthMat = null;
  let cloudMat = null;
  let earthCloud = null;
  let earthAtmo = null;

  REAL_PLANETS.forEach((rp) => {
    const b = BODY_BY_ID[rp.id];
    if (!b) return;
    const group = new THREE.Group();
    scene.add(group);
    const radius = realPlanetDisplayRadius(rp.id);
    let mesh;
    let planetMat = null;

    if (rp.id === 'earth') {
      planetMat = createEarthMaterial({
        dayMap: earthMaps.day,
        nightMap: earthMaps.night,
        specMap: earthMaps.spec,
        normalMap: earthMaps.normal,
        sunDirection: [0, 0, 1],
        nightBoost: 1.5,
        normalScale: 0.8,
      });
      mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, highQ ? 96 : 64, highQ ? 64 : 44), planetMat);
      earthMat = planetMat;
    } else {
      const rocky = ROCKY.includes(rp.id);
      planetMat = new THREE.MeshStandardMaterial({
        map: texBase[rp.id],
        bumpMap: rocky ? makePlanetBump(rp.id) : null,
        bumpScale: rocky ? 0.16 : 0,
        roughness: rocky ? 0.93 : rp.id === 'venus' ? 0.86 : 0.74,
        metalness: 0,
        envMapIntensity: 0.07,
      });
      mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, highQ ? 72 : 48, highQ ? 48 : 32), planetMat);
    }
    group.add(mesh);

    if (rp.id === 'earth') {
      cloudMat = createCloudMaterial(earthMaps.clouds, [0, 0, 1], 0.86);
      const cm = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, 72, 48), cloudMat);
      group.add(cm);
      earthCloud = { mesh: cm, mat: cloudMat };
      const atmoMat = createAtmosphereMaterial(0x4b9bff, 2.7, 1.2);
      const am = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.06, 64, 44), atmoMat);
      group.add(am);
      earthAtmo = { mesh: am, mat: atmoMat };
    }

    if (b.ring) {
      let ringMat;
      if (rp.id === 'saturn') {
        ringMat = new THREE.MeshStandardMaterial({
          map: saturnRingTex,
          emissiveMap: saturnRingTex,
          emissive: new THREE.Color(0xfff0d8),
          emissiveIntensity: 0.62,
          color: 0xffffff,
          transparent: true,
          opacity: 0.98,
          side: THREE.DoubleSide,
          depthWrite: false,
          roughness: 1,
          metalness: 0,
          envMapIntensity: 0.02,
          alphaTest: 0.02,
        });
      } else {
        const tex = ringTex.clone();
        tex.needsUpdate = true;
        ringMat = new THREE.MeshBasicMaterial({ map: tex, color: 0x9fd8e6, transparent: true, opacity: b.ring.opacity, side: THREE.DoubleSide, depthWrite: false });
      }
      const ringMesh = new THREE.Mesh(radialRingGeometry(radius * b.ring.inner, radius * b.ring.outer, 128), ringMat);
      mesh.add(ringMesh);
    }

    // کجی محوری واقعی
    group.rotation.z = (rp.tiltDeg * Math.PI) / 180;

    // کرهٔ نامرئی برای کلیک/لمس راحت‌تر
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.82, radius * 1.9), 12, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.userData.bodyId = rp.id;
    scene.add(hit);
    hitMeshes.push(hit);

    // مدار بیضوی واقعی دور خورشید (خورشید در کانون؛ صفحهٔ مایل واقعی)
    const pts = realOrbitPath(rp.id, 200).map((q) => new THREE.Vector3(q.x, q.y, q.z));
    const orbitMat = new THREE.LineBasicMaterial({ color: new THREE.Color(b.color), transparent: true, opacity: 0.17, depthWrite: false });
    const orbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
    scene.add(orbitLine);
    orbitLines.push(orbitLine);

    bodies[rp.id] = {
      data: b,
      real: rp,
      group,
      mesh,
      hit,
      orbitLine,
      displayRadius: radius,
      pos: new THREE.Vector3(),
      rgb: new THREE.Color(b.color),
      spin: realSpinSpeed(rp.id),
    };
  });

  /* ---------- ردّ مارپیچ سیاره‌ها (نوار نورانی رو به دوربین) ---------- */
  const TRAIL_N = lowQ ? 36 : highQ ? 72 : 56;
  const trails = {};
  function buildTrail(id) {
    const bd = bodies[id];
    const n = TRAIL_N;
    const count = (n + 1) * 2;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const idx = [];
    for (let k = 0; k < n; k++) {
      const a = k * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    trails[id] = {
      mesh,
      pos,
      col,
      geo,
      n,
      cx: new Float32Array(n + 1),
      cy: new Float32Array(n + 1),
      cz: new Float32Array(n + 1),
      baseColor: new THREE.Color(bd.data.color).lerp(new THREE.Color(0xffffff), 0.18),
    };
  }
  PLANET_IDS.forEach(buildTrail);

  const tmpObj = { x: 0, y: 0, z: 0 };
  function updateTrails(camPos) {
    for (const id of PLANET_IDS) {
      const tr = trails[id];
      if (!state.showTrails) {
        tr.mesh.visible = false;
        continue;
      }
      tr.mesh.visible = true;
      tr.mesh.material.opacity = state.focusId ? (state.focusId === id ? 0.95 : 0.25) : 0.9;
      const camDist = camPos.distanceTo(bodies[id].pos);
      const widthScale = clamp(camDist / 42, 0.16, 1);
      const n = tr.n;
      const { cx, cy, cz, pos, col } = tr;
      for (let k = 0; k <= n; k++) {
        const tau = (k / n) * REAL_MODEL.trailSeconds;
        const p = realHelixPoint(id, state.t, tau, tmpObj);
        cx[k] = p.x;
        cy[k] = p.y;
        cz[k] = p.z;
      }
      const br = bodies[id].displayRadius || bodies[id].data.radius;
      const c = tr.baseColor;
      for (let k = 0; k <= n; k++) {
        const k0 = Math.max(0, k - 1);
        const k1 = Math.min(n, k + 1);
        const tx = cx[k1] - cx[k0];
        const ty = cy[k1] - cy[k0];
        const tz = cz[k1] - cz[k0];
        const vx = camPos.x - cx[k];
        const vy = camPos.y - cy[k];
        const vz = camPos.z - cz[k];
        let sx = ty * vz - tz * vy;
        let sy = tz * vx - tx * vz;
        let sz = tx * vy - ty * vx;
        const sl = Math.hypot(sx, sy, sz) || 1;
        const age = k / n;
        const width = (0.018 + 0.036 * (1 - age)) * (0.85 + br * 0.3) * widthScale;
        sx = (sx / sl) * width;
        sy = (sy / sl) * width;
        sz = (sz / sl) * width;
        const base = (k * 2) * 3;
        pos[base] = cx[k] - sx;
        pos[base + 1] = cy[k] - sy;
        pos[base + 2] = cz[k] - sz;
        pos[base + 3] = cx[k] + sx;
        pos[base + 4] = cy[k] + sy;
        pos[base + 5] = cz[k] + sz;
        const fade = Math.pow(1 - age, 1.5) * 0.88;
        col[base] = c.r * fade;
        col[base + 1] = c.g * fade;
        col[base + 2] = c.b * fade;
        col[base + 3] = c.r * fade;
        col[base + 4] = c.g * fade;
        col[base + 5] = c.b * fade;
      }
      tr.geo.attributes.position.needsUpdate = true;
      tr.geo.attributes.color.needsUpdate = true;
    }
  }

  /* ---------- برچسب‌های روی صحنه ---------- */
  const labelsLayer = document.createElement('div');
  labelsLayer.className = 'real-labels';
  container.appendChild(labelsLayer);
  function makeLabel(cls, text, color) {
    const el = document.createElement('div');
    el.className = `real-label ${cls}`;
    if (color) el.style.setProperty('--lc', color);
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    const span = document.createElement('span');
    span.textContent = text;
    el.appendChild(dot);
    el.appendChild(span);
    labelsLayer.appendChild(el);
    return el;
  }
  const planetLabels = {};
  const sunLabel = makeLabel('real-label--sun', 'خورشید', '#ffd166');
  for (const id of PLANET_IDS) {
    const b = BODY_BY_ID[id];
    planetLabels[id] = makeLabel('real-label--planet', b.fa, b.color);
  }
  const motionLabel = makeLabel('real-label--motion', 'جهت حرکت خورشید', '#ffd58a');

  const zeroV = new THREE.Vector3(0, 0, 0);
  function updateLabels() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const sSun = projectToScreen(zeroV, camera, w, h);
    const place = (el, v, dx = 0, dy = 0) => {
      const s = projectToScreen(v, camera, w, h);
      if (!s.visible) {
        el.style.opacity = '0';
        return;
      }
      const rawX = s.x + dx;
      const rawY = s.y + dy;
      const inside = rawX > -20 && rawX < w + 20 && rawY > -20 && rawY < h + 20;
      if (!inside) {
        el.style.opacity = '0';
        return;
      }
      // برچسب‌ها در لبه‌های صحنه نگه داشته می‌شوند تا کامل بمانند
      const mx = w < 560 ? 46 : 62;
      const x = Math.min(w - mx, Math.max(mx, rawX));
      const y = Math.min(h - 66, Math.max(22, rawY));
      el.style.opacity = '1';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };
    const tv = new THREE.Vector3();
    if (state.focusId && state.focusId !== 'sun') {
      sunLabel.style.opacity = '0';
    } else {
      place(sunLabel, tv.set(0, BODY_BY_ID.sun.radius + 0.5, 0));
    }
    const off = w < 560 ? 25 : 32;
    for (const id of PLANET_IDS) {
      const bd = bodies[id];
      const el = planetLabels[id];
      const focused = state.focusId === id;
      el.classList.toggle('is-focus', focused);
      if (state.focusId && !focused) {
        el.style.opacity = '0';
        continue;
      }
      // برچسب هر سیاره در راستای شعاعی از خورشید به بیرون رانده می‌شود تا برچسب‌های نزدیک خورشید روی هم نیفتند
      let dx = 0;
      let dy = -off;
      const sp = projectToScreen(bd.pos, camera, w, h);
      if (sSun.visible && sp.visible) {
        const vx = sp.x - sSun.x;
        const vy = sp.y - sSun.y;
        const len = Math.hypot(vx, vy);
        if (len > 8) {
          dx = (vx / len) * off;
          dy = (vy / len) * off;
        }
      }
      place(el, bd.pos, dx, dy);
    }
    if (state.focusId || w < 640 || h < 420) {
      motionLabel.style.opacity = '0';
    } else {
      place(motionLabel, tv.copy(V).multiplyScalar(6.5));
    }
  }

  /* ---------- وضعیت و API ---------- */
  const state = {
    paused: false,
    speed: 1,
    showOrbits: true,
    showTrails: true,
    focusId: null,
    t: 0,
    time: 0,
  };

  function focusRadiusFor(b) {
    if (!b) return overviewRadius();
    if (b.id === 'sun') return 13.5;
    const dr = b.displayRadius || b.radius;
    const ext = b.ring ? b.ring.outer * dr : dr;
    return Math.max(3.9, ext * 3.3 + 1.5);
  }


  /* ---------- تعامل: انتخاب با کلیک روی سیاره ---------- */
  const dom = renderer.domElement;
  dom.style.cursor = 'grab';
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pickAt(clientX, clientY) {
    const rect = dom.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    for (const hit of hits) {
      if (hit.object.visible) return hit.object.userData.bodyId;
    }
    return null;
  }
  function onPointerUp(e) {
    if (orbit.dragged) return;
    const id = pickAt(e.clientX, e.clientY);
    if (callbacks.onPickBody) callbacks.onPickBody(id || null);
  }
  function onPointerMove(e) {
    if (orbit._pointers.size > 0) return;
    // تغییر نشانگر فقط گاهی برای صرفه‌جویی
    const now = performance.now();
    if (now - lastHoverCheck < 90) return;
    lastHoverCheck = now;
    dom.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
  }
  let lastHoverCheck = 0;
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointermove', onPointerMove);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const next = overviewRadius();
    refreshOverviewTarget();
    if (!state.focusId && Math.abs(orbit.desired.radius - defaultRadius) < defaultRadius * 0.12) {
      orbit.set({ radius: next, phi: defaultPhi(), target: overviewTarget.toArray() });
    }
    defaultRadius = next;
    if (callbacks.onViewChange) callbacks.onViewChange();
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  const camPos = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const sunPos = new THREE.Vector3(0, 0, 0);

  function animate(now) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (document.hidden) return;
    state.time += dt;
    const simDt = state.paused ? 0 : dt * state.speed;
    state.t += simDt;
    const t = state.t;

    // سیاره‌ها: گردش دور خورشید + چرخش محوری + همراهی با خورشید
    for (const id of PLANET_IDS) {
      const bd = bodies[id];
      realOrbitPosition(id, t, tmpObj);
      bd.pos.set(tmpObj.x, tmpObj.y, tmpObj.z);
      bd.group.position.copy(bd.pos);
      bd.hit.position.copy(bd.pos);
      bd.mesh.rotation.y += simDt * bd.spin;
      if (bd.orbitLine && state.showOrbits) {
        bd.orbitLine.material.opacity = state.focusId ? (state.focusId === id ? 0.3 : 0.06) : 0.17;
      }
    }
    // زمین: جهت نور، ابرها و جو
    if (earthMat && bodies.earth) {
      const ep = bodies.earth.pos;
      const sd = tmpV.copy(ep).multiplyScalar(-1).normalize();
      earthMat.uniforms.uSunDir.value.copy(sd);
      if (earthCloud) {
        earthCloud.mesh.rotation.y += simDt * 0.045;
        earthCloud.mat.uniforms.uSunDir.value.copy(sd);
      }
      if (earthAtmo) earthAtmo.mat.uniforms.uSunDir.value.copy(sd);
    }

    // خورشید و آسمان
    sunMat.uniforms.uTime.value = state.time * (state.paused ? 0.35 : 1) * (0.6 + state.speed * 0.4);
    sunMesh.rotation.y += simDt * 0.035;
    const gl = sunGlow.children;
    if (gl && gl.length >= 3) {
      gl[0].material.opacity = 0.3 + Math.sin(state.time * 1.5) * 0.03;
      gl[1].material.opacity = 0.11 + Math.sin(state.time * 1.1 + 0.7) * 0.02;
      gl[2].material.opacity = 0.04 + Math.sin(state.time * 0.8 + 1.3) * 0.012;
    }
    if (arrowNode.userData.mat) arrowNode.userData.mat.opacity = 0.42 + Math.sin(state.time * 2.4) * 0.12;
    // دنباله و فلش نزدیک خورشید وقتی دوربین به سیاره‌ای نزدیک شده محو می‌شوند تا نمای نزدیک تمیز بماند
    const camDistSun = camera.position.length();
    const wakeFade = state.focusId ? clamp((camDistSun - 6) / 14, 0, 1) : 1;
    wakeNode.visible = wakeFade > 0.02;
    arrowNode.visible = !state.focusId;
    for (const m of wakeNode.userData.mats || []) m.opacity = 0.55 * wakeFade;
    const wakeSprites = wakeNode.userData.sprites || [];
    for (let i = 0; i < wakeSprites.length; i++) {
      wakeSprites[i].material.opacity = (0.3 - i * 0.042) * (0.85 + Math.sin(state.time * 1.7 - i * 0.6) * 0.15) * wakeFade;
    }
    field.material.uniforms.uTime.value = state.time;
    if (milky.material && milky.material.uniforms && milky.material.uniforms.uTime) milky.material.uniforms.uTime.value = state.time;

    updateStreaks(t);

    // دوربین: دنبال‌کردن جسم انتخاب‌شده یا نمای کلی
    if (state.focusId && state.focusId !== 'sun' && bodies[state.focusId]) {
      orbit.setTarget(bodies[state.focusId].pos);
    } else if (state.focusId === 'sun') {
      orbit.setTarget(sunPos);
    } else {
      orbit.setTarget(overviewTarget);
    }
    orbit.update(dt);
    camera.getWorldPosition(camPos);
    updateStream(t, camPos);
    updateTrails(camPos);
    lensFlare.update(camera, sunPos, state.focusId === 'sun' ? 0.1 : 0.26);
    updateLabels();
    composer.render();
  }
  function startLoop() {
    if (disposed || raf) return;
    last = performance.now();
    raf = requestAnimationFrame(animate);
  }
  function stopLoop() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  function onVisibility() {
    if (document.hidden) stopLoop();
    else startLoop();
  }
  document.addEventListener('visibilitychange', onVisibility);
  if (!document.hidden) startLoop();

  function refreshOrbitVisibility() {
    for (const line of orbitLines) line.visible = state.showOrbits;
  }
  refreshOrbitVisibility();

  /* ---------- API ---------- */
  return {
    setPaused(v) {
      state.paused = !!v;
    },
    setSpeed(v) {
      state.speed = clamp(Number(v) || 1, 0.25, 8);
    },
    setShowOrbits(v) {
      state.showOrbits = !!v;
      refreshOrbitVisibility();
    },
    setShowTrails(v) {
      state.showTrails = !!v;
    },
    setFocus(id) {
      if (id && id !== 'sun' && !bodies[id]) id = null;
      state.focusId = id || null;
      if (!state.focusId) {
        refreshOverviewTarget();
        orbit.set({ radius: overviewRadius(), theta: DEFAULT_THETA, phi: defaultPhi(), target: overviewTarget.toArray() });
        return;
      }
      const b = id === 'sun' ? BODY_BY_ID.sun : BODY_BY_ID[id];
      if (id === 'sun') orbit.set({ radius: focusRadiusFor(BODY_BY_ID.sun), phi: 1.06, target: [0, 0, 0] });
      else orbit.set({ radius: focusRadiusFor(b), phi: 1.02 });
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    resetView() {
      state.focusId = null;
      defaultRadius = overviewRadius();
      refreshOverviewTarget();
      orbit.set({ radius: defaultRadius, theta: DEFAULT_THETA, phi: defaultPhi(), target: overviewTarget.toArray() });
    },
    /** مختصات صفحه‌ای یک جسم (برای آزمون کلیک و کاربردهای آینده) */
    getBodyScreen(id) {
      const p = id === 'sun' ? zeroV : bodies[id] ? bodies[id].pos : null;
      if (!p) return null;
      const s = projectToScreen(p, camera, container.clientWidth, container.clientHeight);
      const rect = dom.getBoundingClientRect();
      return { x: rect.left + s.x, y: rect.top + s.y, visible: s.visible };
    },
    getState() {
      return {
        paused: state.paused,
        speed: state.speed,
        showOrbits: state.showOrbits,
        showTrails: state.showTrails,
        focusId: state.focusId,
        t: state.t,
        bodies: PLANET_IDS.map((id) => ({ id, x: bodies[id].pos.x, y: bodies[id].pos.y, z: bodies[id].pos.z })),
        fps: renderer.userData && renderer.userData.performance ? renderer.userData.performance.fps : 60,
      };
    },
    dispose() {
      disposed = true;
      clearTimeout(readyTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      stopLoop();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointermove', onPointerMove);
      orbit.dispose();
      labelsLayer.remove();
      env.dispose();
      loadedTextures.forEach((t) => t && t.dispose && t.dispose());
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
