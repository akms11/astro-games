// صحنهٔ سه‌بعدی «سپر زمین» — گام ۳ (گری‌باکس): گیم‌پلی کامل با شکل‌های ساده و تمیز.
// در گام ۴ (هنر و صدا) مدل‌های واقعی ناسا، بافت‌های زمین و افکت‌های مفصل جایگزین می‌شوند.

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createEarthMaterial,
  createCloudMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createSkybox,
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
  makeSkyboxTexture,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { mulberry32 } from '../../utils/noise.js';
import { clamp, degToRad } from '../../utils/math.js';
import { makeGlowSprite } from '../../engine/lab3d.js';
import { rText } from './defenseData.js';

const TAU = Math.PI * 2;
const R_SCENE = 4.0; // شعاع زمین در صحنه
const FAR_DIST = 13.5; // فاصلهٔ نمایشی شروع سیارک (فشرده و خوانا)
const PLANE_Z = 0;

function makeAsteroidGeometry(radius, seed, bump = 0.26, detail = 2) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const rand = mulberry32(seed);
  const a = rand() * 5;
  const b = rand() * 5;
  const c = rand() * 5;
  const f1 = 2.1 + rand() * 1.4;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const k =
      1 +
      Math.sin(nx * f1 * 1.7 + a) * bump * 0.42 +
      Math.sin(ny * f1 * 2.2 + b) * bump * 0.34 +
      Math.sin(nz * f1 * 1.6 + c) * bump * 0.44 +
      Math.sin((nx + ny) * f1 * 3.6 + a * 2) * bump * 0.16;
    pos.setXYZ(i, nx * radius * k, ny * radius * k * 0.93, nz * radius * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeUnitCircle(segments = 96) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * TAU;
    pts.push(Math.cos(a), Math.sin(a), 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

function visualRadius(diameter, kind) {
  const base = 0.42 + 0.62 * clamp((diameter - 35) / 105, 0, 1);
  return base * (kind === 'fragment' ? 0.8 : 1);
}

const BODY_MATS = {
  stony: { color: 0xb8a894, roughness: 0.95, metalness: 0.06 },
  rubble: { color: 0x8d8478, roughness: 1, metalness: 0.02 },
  metal: { color: 0x9aa7b8, roughness: 0.32, metalness: 0.85 },
  icy: { color: 0xbfe4ff, roughness: 0.5, metalness: 0.1, emissive: 0x1b3f66, emissiveIntensity: 0.65 },
};

const STATUS_COLORS = {
  danger: 0xff6b5e,
  warn: 0xffb454,
  safe: 0x5ce0a8,
  hit: 0xff6b5e,
  resolved: 0x8a94ad,
};

export function createDefenseScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const reduceMotion = (() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  })();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050c);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 900);
  const renderer = createRenderer(container, { pixelRatioCap: 2 });
  const samples = tier.tier === 'high' ? 4 : tier.tier === 'mid' ? 2 : 0;
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: tier.tier === 'low' ? 0.36 : 0.58,
    radius: 0.5,
    threshold: 0.82,
    vignette: 0.32,
    grain: 0.02,
    chroma: 0.0007,
    contrast: 1.05,
    saturation: 1.08,
    sharpen: 0.3,
    samples,
  });

  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  /* ---------- قاب مرجع صحنه ---------- */
  // جهت‌های ثابت جهانی: صفحهٔ تاکتیکی از مرکز زمین می‌گذرد و رو به دوربین پیش‌فرض است.
  const DEFAULT_THETA = 0.03;
  const DEFAULT_PHI = 1.29;
  const DEFAULT_TARGET = [0, 0.25, 0];
  const refSp = Math.sin(DEFAULT_PHI);
  const refCp = Math.cos(DEFAULT_PHI);
  const planeN = new THREE.Vector3(refSp * Math.sin(DEFAULT_THETA), refCp, refSp * Math.cos(DEFAULT_THETA)).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const planeU = new THREE.Vector3().crossVectors(worldUp, planeN).normalize();
  const planeV = new THREE.Vector3().crossVectors(planeN, planeU).normalize();
  const pushDir = new THREE.Vector3().addScaledVector(planeU, -0.82).addScaledVector(planeV, 0.42).normalize();
  const sideDir = new THREE.Vector3().crossVectors(planeN, pushDir).normalize();
  const farDir = new THREE.Vector3().addScaledVector(planeU, 0.55).addScaledVector(planeV, 0.6).addScaledVector(planeN, 0.42).normalize();
  const sunDir = new THREE.Vector3(-0.55, 0.45, 0.7).normalize();
  const launchPoint = new THREE.Vector3().addScaledVector(planeU, 0.15).addScaledVector(planeV, 0.72).addScaledVector(planeN, 0.62).normalize().multiplyScalar(R_SCENE * 1.05);
  const zeroV = new THREE.Vector3();

  const PUSH_NORM = Math.hypot(0.82, 0.42);
  const PUSH_X = -0.82 / PUSH_NORM;
  const PUSH_Y = 0.42 / PUSH_NORM;
  const SIDE_X = -PUSH_Y;
  const SIDE_Y = PUSH_X;
  // نقطهٔ دنیای واقعی روی صفحهٔ تاکتیکی (برای خط‌ها، اجرام و برچسب‌ها)
  function overlayWorld(b, out = new THREE.Vector3()) {
    return out.copy(pushDir).multiplyScalar(b * R_SCENE);
  }
  // همان نقطه در مختصات محلی گروه لایهٔ تاکتیکی (محور x = U، محور y = V)
  function overlayLocal(b, out = new THREE.Vector3()) {
    return out.set(PUSH_X * b * R_SCENE, PUSH_Y * b * R_SCENE, 0);
  }

  // نقطهٔ برخورد روی سطح قابل‌دیدن زمین: از نقطهٔ صفحه در راستای دوربین تا سطح کره بالا می‌آید
  function surfacePoint(planePoint, out = new THREE.Vector3()) {
    const lat2 = planePoint.x * planePoint.x + planePoint.y * planePoint.y + planePoint.z * planePoint.z;
    const lift = Math.sqrt(Math.max(0.2, R_SCENE * R_SCENE - lat2)) + 0.15;
    return out.copy(planePoint).addScaledVector(planeN, lift);
  }

  /* ---------- دوربین و کنترل ---------- */
  const aspectOf = () => Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
  function baseRadius() {
    const a = aspectOf();
    if (a >= 1.25) return 30;
    if (a >= 0.85) return 34;
    return 43;
  }
  function applyFov() {
    const a = aspectOf();
    camera.fov = a < 0.9 ? 56 : 46;
    camera.updateProjectionMatrix();
  }
  applyFov();
  let defaultRadius = baseRadius();
  camera.aspect = aspectOf();
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: defaultRadius,
    target: DEFAULT_TARGET,
    minPhi: 0.35,
    maxPhi: 1.85,
    minRadius: 14,
    maxRadius: 90,
    damping: reduceMotion ? 30 : 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });
  orbit.set({ theta: DEFAULT_THETA, phi: DEFAULT_PHI, radius: defaultRadius, target: DEFAULT_TARGET, immediate: true });

  /* ---------- نور و پس‌زمینه ---------- */
  scene.add(new THREE.AmbientLight(0x54648c, 0.5));
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 2.7);
  sunLight.position.copy(sunDir).multiplyScalar(120);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x7fa5ff, 0.38);
  fillLight.position.set(8, -4, 12);
  scene.add(fillLight);

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const dotTex = makeDotTexture(32);
  const earthTex = makeEarthTextures();

  const skybox = createSkybox(makeSkyboxTexture(), 430);
  scene.add(skybox);
  const sky = new THREE.Group();
  scene.add(sky);
  const starCount = Math.round(1300 * Math.max(0.55, tier.stars));
  const field = createStarfield({ count: starCount, rMin: 160, rMax: 300, size: 2.0, opacity: 0.86, seed: 151 });
  sky.add(field.points);
  const milky = createMilkyWay({ count: Math.round(800 * Math.max(0.5, tier.stars)), rMin: 190, rMax: 320, size: 1.5, opacity: 0.28, seed: 153, tilt: [0.95, 0.4, 0.55] });
  sky.add(milky.group);

  const sunPos = sunDir.clone().multiplyScalar(280);
  const sunCore = makeGlowSprite(glowTex, 0xfff4dc, 24, 0.9);
  sunCore.position.copy(sunPos);
  scene.add(sunCore);
  const sunHalo = makeGlowSprite(haloTex, 0xffcf8a, 92, 0.42);
  sunHalo.position.copy(sunPos);
  scene.add(sunHalo);
  const lensFlare = createLensFlare({ color: 0xffd6a0, intensity: 0.72, size: 0.85, ghosts: 3 });
  scene.add(lensFlare.group);

  /* ---------- زمین ---------- */
  const earthGroup = new THREE.Group();
  scene.add(earthGroup);
  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = degToRad(23.44);
  earthGroup.add(earthTilt);
  const earthSpin = new THREE.Group();
  earthSpin.rotation.y = 2.1;
  earthTilt.add(earthSpin);
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.75,
    sunDirection: [sunDir.x, sunDir.y, sunDir.z],
    nightBoost: 1.5,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(R_SCENE, 96, 64), earthMat);
  earthSpin.add(earthMesh);
  const cloudMat = createCloudMaterial(earthTex.cloudMap, [sunDir.x, sunDir.y, sunDir.z], 0.84);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(R_SCENE * 1.012, 72, 48), cloudMat);
  cloudMesh.material.depthWrite = false;
  earthSpin.add(cloudMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.7);
  atmoMat.uniforms.uSunDir.value.copy(sunDir);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(R_SCENE * 1.06, 64, 40), atmoMat);
  earthGroup.add(atmoMesh);
  const earthGlow = makeGlowSprite(haloTex, 0x3f8cff, R_SCENE * 2.8, 0.12);
  earthGroup.add(earthGlow);
  // نور موضعی زمین (تأثیر کم برای روشن ماندن سمت شب اجسام نزدیک)
  const earthShine = new THREE.PointLight(0x4f86e8, 0.55, 34, 2);
  earthShine.position.set(0, 0, 0);
  scene.add(earthShine);

  /* ---------- لایهٔ تاکتیکی (روی صحنه، بدون تست عمق) ---------- */
  const overlay = new THREE.Group();
  overlay.position.z = PLANE_Z;
  overlay.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(planeU, planeV, planeN));
  scene.add(overlay);

  function overlayMat(color, opacity = 1) {
    return new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
  }

  const unitCircle = makeUnitCircle(96);
  const refRings = [];
  for (let k = 2; k <= 4; k++) {
    const m = overlayMat(0x6cb8ff, 0.1);
    const loop = new THREE.LineLoop(unitCircle, m);
    loop.scale.setScalar(k * R_SCENE);
    loop.renderOrder = 20;
    overlay.add(loop);
    refRings.push(loop);
  }
  // خط‌های مقیاس کنار محور هل دادن
  {
    const tickPts = [];
    for (let k = 1; k <= 4; k++) {
      const px = PUSH_X * k * R_SCENE;
      const py = PUSH_Y * k * R_SCENE;
      tickPts.push(px - SIDE_X * 0.28, py - SIDE_Y * 0.28, 0, px + SIDE_X * 0.28, py + SIDE_Y * 0.28, 0);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
    const ticks = new THREE.LineSegments(tickGeo, overlayMat(0x8a94ad, 0.32));
    ticks.renderOrder = 21;
    overlay.add(ticks);
  }

  // حلقهٔ خطر
  const dangerRingMat = overlayMat(0xff6b5e, 0.85);
  const dangerRing = new THREE.LineLoop(unitCircle, dangerRingMat);
  dangerRing.renderOrder = 24;
  overlay.add(dangerRing);
  // حلقهٔ پهن‌تر خطر (تأکید)
  const dangerTorusMat = new THREE.MeshBasicMaterial({ color: 0xff6b5e, transparent: true, opacity: 0.32, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const dangerTorus = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 128), dangerTorusMat);
  dangerTorus.renderOrder = 23;
  overlay.add(dangerTorus);

  // دایرهٔ خطا
  const sigmaMat = overlayMat(0xffb454, 0.9);
  const sigmaRing = new THREE.LineLoop(unitCircle, sigmaMat);
  sigmaRing.renderOrder = 26;
  overlay.add(sigmaRing);
  const sigmaFillMat = new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.075, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  const sigmaFill = new THREE.Mesh(new THREE.CircleGeometry(1, 64), sigmaFillMat);
  sigmaFill.renderOrder = 25;
  overlay.add(sigmaFill);

  // نشانگر عبور (crosshair)
  const reticle = new THREE.Group();
  const reticleMat = overlayMat(0xffb454, 1);
  const reticleRing = new THREE.LineLoop(unitCircle, reticleMat);
  reticleRing.scale.setScalar(0.55);
  reticle.add(reticleRing);
  {
    const armPts = [];
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // مختصات محلی نشانگر: محور x محلی = sideDir، محور y محلی = pushDir
      armPts.push(sx * 0.2, sy * 0.2, 0, sx * 0.52, sy * 0.52, 0);
    }
    const armGeo = new THREE.BufferGeometry();
    armGeo.setAttribute('position', new THREE.Float32BufferAttribute(armPts, 3));
    const arms = new THREE.LineSegments(armGeo, reticleMat);
    reticle.add(arms);
  }
  const reticleDotMat = new THREE.MeshBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const reticleDot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), reticleDotMat);
  reticle.add(reticleDot);
  reticle.renderOrder = 28;
  reticle.traverse((o) => (o.renderOrder = 28));
  reticle.rotation.z = Math.atan2(PUSH_Y, PUSH_X);
  overlay.add(reticle);

  // خط پیش‌بینی و مخروط عدم قطعیت
  function makeDynLine(color, opacity) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const mat = overlayMat(color, opacity);
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.renderOrder = 22;
    line.visible = false;
    scene.add(line);
    return line;
  }
  const predLine = makeDynLine(0x6cb8ff, 0.55);
  const corridorA = makeDynLine(0xffb454, 0.34);
  const corridorB = makeDynLine(0xffb454, 0.34);

  function setLine(line, a, b) {
    const arr = line.geometry.attributes.position.array;
    arr[0] = a.x;
    arr[1] = a.y;
    arr[2] = a.z;
    arr[3] = b.x;
    arr[4] = b.y;
    arr[5] = b.z;
    line.geometry.attributes.position.needsUpdate = true;
  }

  // نشانگرهای کوچک تهدیدهای دیگر و پاره‌سنگ‌ها
  function makeMarker(color = 0xffb454) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.renderOrder = 27;
    m.visible = false;
    overlay.add(m);
    return m;
  }
  const otherMarkers = [makeMarker(), makeMarker()];
  const fragMarkers = Array.from({ length: 6 }, () => makeMarker(0xff6b5e));

  /* ---------- استخر اجرام، کاوشگرها، تراکتورها و افکت‌ها ---------- */
  const visualBodies = new Map(); // id → { mesh, kind, ti, Tprev, T0, pos, arrival, ... }
  const pendingSpawns = new Map();
  const projectileMeshes = new Map();
  const tractorVisuals = new Map(); // bodyId → { group, tether }
  const pdDarts = [];
  const flashes = [];
  const rings = [];
  const meteors = [];

  const bodyMatCache = {};
  function bodyMaterial(type) {
    if (!bodyMatCache[type]) {
      const conf = BODY_MATS[type] || BODY_MATS.stony;
      bodyMatCache[type] = new THREE.MeshStandardMaterial({ ...conf, flatShading: true });
    }
    return bodyMatCache[type];
  }
  const asteroidGeoCache = new Map();
  function asteroidGeo(radius, seed) {
    const key = `${radius.toFixed(2)}:${seed}`;
    if (!asteroidGeoCache.has(key)) asteroidGeoCache.set(key, makeAsteroidGeometry(radius, seed));
    return asteroidGeoCache.get(key);
  }

  function makeImpactorMesh(kind) {
    const g = new THREE.Group();
    const heavy = kind === 'heavy';
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, heavy ? 0.7 : 0.52, 8),
      new THREE.MeshStandardMaterial({ color: heavy ? 0xffb454 : 0x6cb8ff, roughness: 0.4, metalness: 0.6, emissive: heavy ? 0x4a2a00 : 0x0b2740, emissiveIntensity: 0.7, flatShading: true })
    );
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x2a4a8a, roughness: 0.4, metalness: 0.5, emissive: 0x10264a, emissiveIntensity: 0.8 });
    for (const sx of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(heavy ? 0.7 : 0.5, 0.04, 0.26), panelMat);
      panel.position.x = sx * (heavy ? 0.5 : 0.4);
      g.add(panel);
    }
    const engine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: heavy ? 0xffc46b : 0x8fd4ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    engine.scale.setScalar(1.15);
    engine.position.z = 0.5;
    g.add(engine);
    return g;
  }

  function makeTractorMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), new THREE.MeshStandardMaterial({ color: 0xd9b44a, roughness: 0.45, metalness: 0.65, flatShading: true }));
    g.add(body);
    for (const sx of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.42), new THREE.MeshStandardMaterial({ color: 0x2c4f9c, roughness: 0.35, metalness: 0.5, emissive: 0x0e2547, emissiveIntensity: 0.7 }));
      panel.position.set(sx * 0.78, 0, 0);
      g.add(panel);
    }
    const plume = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7fb8ff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    plume.scale.setScalar(1.1);
    plume.position.set(0, -0.38, 0);
    g.add(plume);
    return g;
  }

  const satelliteMat = new THREE.MeshStandardMaterial({ color: 0xbfd6ff, roughness: 0.4, metalness: 0.7, emissive: 0x1b3c6e, emissiveIntensity: 0.7, flatShading: true });
  const satellites = [];
  for (let i = 0; i < 4; i++) {
    const sat = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), satelliteMat);
    sat.add(core);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.12), new THREE.MeshStandardMaterial({ color: 0x34569e, roughness: 0.4, metalness: 0.5, emissive: 0x102452, emissiveIntensity: 0.6 }));
    sat.add(wing);
    sat.visible = false;
    scene.add(sat);
    satellites.push(sat);
  }

  /* ---------- افکت‌ها ---------- */
  function spawnFlash(pos, color, size = 2.2, life = 0.45) {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(pos);
    sp.scale.setScalar(size * 0.4);
    sp.renderOrder = 60;
    scene.add(sp);
    flashes.push({ sp, mat, pos: pos.clone(), size, life, max: life });
  }

  function spawnRing(pos, color, size = 3.2, life = 0.55) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 59;
    scene.add(mesh);
    rings.push({ mesh, mat, life, max: life, size });
  }

  // ذرات ساده (Points)
  const MAX_PARTICLES = tier.tier === 'low' ? 160 : 320;
  const pPos = new Float32Array(MAX_PARTICLES * 3);
  const pCol = new Float32Array(MAX_PARTICLES * 3);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pPos[i * 3 + 1] = -999;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({ map: dotTex, size: 0.42, transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false });
  const pPoints = new THREE.Points(pGeo, pMat);
  pPoints.frustumCulled = false;
  scene.add(pPoints);
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1 }));
  let pCursor = 0;
  let pDirty = false;

  function spawnBurst(pos, colorHex, count = 22, speed = 4.2, life = 0.7) {
    const col = new THREE.Color(colorHex);
    const n = Math.min(count, MAX_PARTICLES);
    for (let i = 0; i < n; i++) {
      const p = particles[pCursor];
      pCursor = (pCursor + 1) % MAX_PARTICLES;
      const th = Math.random() * TAU;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = speed * (0.35 + Math.random() * 0.75);
      p.x = pos.x;
      p.y = pos.y;
      p.z = pos.z;
      p.vx = Math.sin(ph) * Math.cos(th) * sp;
      p.vy = Math.sin(ph) * Math.sin(th) * sp;
      p.vz = Math.cos(ph) * sp * 0.7;
      p.life = p.max = life * (0.6 + Math.random() * 0.7);
      p.r = col.r;
      p.g = col.g;
      p.b = col.b;
    }
  }

  function spawnMeteor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffb454, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    scene.add(line);
    const a = -0.6 + Math.random() * 1.2;
    const r0 = R_SCENE * 1.82;
    const dir = new THREE.Vector3().addScaledVector(planeV, 0.45 + Math.random() * 0.5).addScaledVector(planeU, Math.sin(a) * 0.7 + 0.1).addScaledVector(planeN, 0.25).normalize();
    const end = dir.clone().multiplyScalar(R_SCENE * 1.02);
    const start = end.clone().addScaledVector(dir, R_SCENE * 0.55).addScaledVector(new THREE.Vector3(-dir.y, dir.x, 0.15), (Math.random() - 0.5) * R_SCENE * 0.5);
    meteors.push({ line, geo, mat, start, end, t: 0, dur: 0.55 + Math.random() * 0.28 });
  }

  function spawnPdDart(from, to) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 6), new THREE.MeshBasicMaterial({ color: 0x9fe0ff, toneMapped: false }));
    mesh.position.copy(from);
    scene.add(mesh);
    pdDarts.push({ mesh, from: from.clone(), to: to.clone(), t: 0, dur: 0.42 });
    spawnFlash(from, 0x9fe0ff, 1.0, 0.22);
  }

  /* ---------- ساخت/حذف اجرام نمایشی ---------- */
  function arrivalOf(trueB, out = new THREE.Vector3()) {
    return overlayWorld(trueB, out);
  }

  function createVisualBody(b) {
    const radius = visualRadius(b.diameter, b.kind);
    const seed = Math.floor(b.id * 37 + b.diameter * 3 + (b.fragmentIndex || 0) * 11);
    const geo = asteroidGeo(radius, seed);
    const mesh = new THREE.Mesh(geo, bodyMaterial(b.type));
    mesh.rotation.set(seed * 0.7, seed * 0.3, seed * 0.5);
    const arrival = arrivalOf(b.trueB);
    let pos;
    const pending = pendingSpawns.get(b.id);
    if (pending) {
      pos = pending.clone();
      pendingSpawns.delete(b.id);
    } else if (b.kind === 'primary') {
      pos = arrival.clone().addScaledVector(farDir, FAR_DIST * clamp(b.T / Math.max(0.01, b.T0), 0, 1));
    } else {
      pos = arrival.clone().addScaledVector(farDir, FAR_DIST * clamp(b.T / Math.max(0.01, b.T0), 0, 1));
    }
    mesh.position.copy(pos);
    scene.add(mesh);

    // درخشش ملایم برای یخی
    let coma = null;
    if (b.type === 'icy') {
      coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0x9fd8ff, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));
      coma.scale.setScalar(radius * 4.2);
      mesh.add(coma);
    }

    // دنبالهٔ ساده برای یخی (خط نورانی پشت سر)
    visualBodies.set(b.id, {
      id: b.id,
      mesh,
      coma,
      kind: b.kind,
      ti: b.ti,
      type: b.type,
      diameter: b.diameter,
      radius,
      Tprev: b.T,
      T0: b.T0,
      pos,
      arrival,
      age: 0,
      selected: !!b.selected,
      resolved: b.resolved,
      outcome: b.outcome,
    });
  }

  function removeVisualBody(id) {
    const v = visualBodies.get(id);
    if (!v) return;
    scene.remove(v.mesh);
    visualBodies.delete(id);
    pendingSpawns.delete(id);
  }

  function clearEntities() {
    for (const id of [...visualBodies.keys()]) removeVisualBody(id);
    for (const [, m] of projectileMeshes) scene.remove(m);
    projectileMeshes.clear();
    for (const [, t] of tractorVisuals) {
      scene.remove(t.group);
      scene.remove(t.tether);
    }
    tractorVisuals.clear();
    pdDarts.forEach((d) => scene.remove(d.mesh));
    pdDarts.length = 0;
    for (const f of flashes) scene.remove(f.sp);
    flashes.length = 0;
    for (const r of rings) scene.remove(r.mesh);
    rings.length = 0;
    for (const m of meteors) scene.remove(m.line);
    meteors.length = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      particles[i].life = 0;
      pPos[i * 3 + 1] = -999;
    }
    pDirty = true;
    pendingSpawns.clear();
  }

  /* ---------- همگام‌سازی با شبیه‌سازی ---------- */
  let latest = null;
  const tmpV = new THREE.Vector3();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const tmpC = new THREE.Vector3();

  function sync(snapshot) {
    latest = snapshot || null;
    const activeBodies = snapshot && snapshot.bodies ? snapshot.bodies : [];
    const ids = new Set(activeBodies.map((b) => b.id));

    // حذف اجرامی که دیگر در صحنه نیستند
    for (const id of [...visualBodies.keys()]) {
      if (!ids.has(id)) removeVisualBody(id);
    }
    // ساخت اجرام تازه و به‌روزرسانی موقعیت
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
        // شروع موج تازه با همان شناسه (ری‌استارت) — موقعیت را از نو بساز
        v.pos.copy(v.arrival).addScaledVector(farDir, FAR_DIST * clamp(Tnow / Math.max(0.01, b.T0), 0, 1));
      }
      v.Tprev = Tnow;
      v.mesh.position.copy(v.pos);
      v.selected = !!b.selected;
      if (b.resolved && !v.resolved) {
        v.resolved = b.resolved;
        v.outcome = b.outcome;
      }
    }

    // کاوشگرهای در پرواز
    const projIds = new Set();
    for (const p of snapshot && snapshot.projectiles ? snapshot.projectiles : []) {
      projIds.add(p.id);
      let mesh = projectileMeshes.get(p.id);
      if (!mesh) {
        mesh = makeImpactorMesh(p.kind);
        scene.add(mesh);
        projectileMeshes.set(p.id, mesh);
      }
      const target = visualBodies.get(p.targetId);
      const end = target ? target.pos : launchPoint;
      const progress = 1 - clamp(p.eta / Math.max(0.01, p.travel), 0, 1);
      tmpA.copy(launchPoint);
      tmpB.copy(tmpC.copy(launchPoint).add(end).multiplyScalar(0.5)).normalize().multiplyScalar(6.5).add(tmpC.copy(launchPoint).add(end).multiplyScalar(0.5));
      const u = 1 - progress;
      mesh.position.set(
        u * u * tmpA.x + 2 * u * progress * tmpB.x + progress * progress * end.x,
        u * u * tmpA.y + 2 * u * progress * tmpB.y + progress * progress * end.y,
        u * u * tmpA.z + 2 * u * progress * tmpB.z + progress * progress * end.z
      );
      // جهت‌گیری تقریبی به سمت هدف
      mesh.lookAt(end);
      mesh.scale.setScalar(p.kind === 'heavy' ? 1.25 : 1.0);
    }
    for (const [id, mesh] of [...projectileMeshes]) {
      if (!projIds.has(id)) {
        scene.remove(mesh);
        projectileMeshes.delete(id);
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
        const tetherGeo = new THREE.BufferGeometry();
        tetherGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
        const tether = new THREE.Line(tetherGeo, new THREE.LineBasicMaterial({ color: 0x7fb8ff, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        tether.frustumCulled = false;
        scene.add(group);
        scene.add(tether);
        tv = { group, tether, tetherGeo, bodyId: b.id };
        tractorVisuals.set(b.id, tv);
      }
      const vb = visualBodies.get(b.id);
      const bodyPos = vb ? vb.pos : zeroV;
      const hold = tmpA.copy(bodyPos).addScaledVector(planeN, 1.25).addScaledVector(pushDir, 0.6);
      if (b.tractor.inbound > 0) {
        const pr = 1 - clamp(b.tractor.inbound / 6, 0, 1);
        tv.group.position.lerpVectors(launchPoint, hold, pr * pr * (3 - 2 * pr));
      } else {
        tv.group.position.lerp(hold, 0.12);
      }
      tv.group.rotation.y += 0.01;
      const arr = tv.tetherGeo.attributes.position.array;
      arr[0] = tv.group.position.x;
      arr[1] = tv.group.position.y;
      arr[2] = tv.group.position.z;
      arr[3] = bodyPos.x;
      arr[4] = bodyPos.y;
      arr[5] = bodyPos.z;
      tv.tetherGeo.attributes.position.needsUpdate = true;
      tv.tether.material.opacity = b.tractor.towing ? 0.55 + Math.sin((snapshot.time || 0) * 9) * 0.2 : 0.25;
    }
    for (const [id, tv] of [...tractorVisuals]) {
      if (!tractorIds.has(id)) {
        scene.remove(tv.group);
        scene.remove(tv.tether);
        tractorVisuals.delete(id);
      }
    }

    // لایهٔ تاکتیکی
    updateOverlay(snapshot);
  }

  const reticleWorld = new THREE.Vector3();

  function updateOverlay(snapshot) {
    const active = snapshot && snapshot.phase === 'active' && snapshot.threats && snapshot.threats.length;
    overlay.visible = !!active;
    otherMarkers.forEach((m) => (m.visible = false));
    fragMarkers.forEach((m) => (m.visible = false));
    if (!active) {
      predLine.visible = false;
      corridorA.visible = false;
      corridorB.visible = false;
      return;
    }

    const selectedView = snapshot.threats.find((t) => t.ti === snapshot.selectedTi) || snapshot.threats[0];
    const body = snapshot.bodies.find((b) => b.kind === 'primary' && b.ti === selectedView.ti);
    const vb = body ? visualBodies.get(body.id) : null;
    const colorHex = STATUS_COLORS[selectedView.status] || 0xffb454;
    const col = new THREE.Color(colorHex);

    const dangerWorld = selectedView.danger * R_SCENE;
    dangerRing.scale.setScalar(dangerWorld);
    dangerRingMat.color.copy(col).lerp(new THREE.Color(0xff6b5e), selectedView.status === 'safe' ? 0.15 : 0.5);
    dangerTorus.scale.setScalar(dangerWorld);
    dangerTorusMat.color.copy(col).lerp(new THREE.Color(0xff6b5e), selectedView.status === 'safe' ? 0.15 : 0.5);
    dangerRingMat.opacity = selectedView.resolved ? 0.25 : 0.8 + Math.sin((snapshot.time || 0) * 5) * 0.12;

    const sigmaWorld = Math.max(0.05, selectedView.sigma * R_SCENE);
    sigmaRing.scale.setScalar(sigmaWorld);
    sigmaFill.scale.setScalar(sigmaWorld);
    const sigmaColor = selectedView.status === 'safe' ? 0x5ce0a8 : selectedView.status === 'danger' ? 0xff8a5e : 0xffb454;
    sigmaMat.color.setHex(sigmaColor);
    sigmaFillMat.color.setHex(sigmaColor);
    sigmaFillMat.opacity = selectedView.resolved ? 0.03 : 0.085;
    sigmaMat.visible = selectedView.sigma * R_SCENE > 0.06 || selectedView.status !== 'safe';

    // موقعیت نشانگر روی صفحهٔ تاکتیکی؛ نشانگر با محور pushDir تراز است
    overlayWorld(selectedView.nominal, reticleWorld);
    overlayLocal(selectedView.nominal, reticle.position);
    reticleMat.color.copy(col);
    reticleDotMat.color.copy(col);
    reticleDot.material.opacity = 0.7 + Math.sin((snapshot.time || 0) * 6) * 0.25;
    reticle.visible = !selectedView.resolved || selectedView.status !== 'hit';

    // خط پیش‌بینی از سیارک تا نشانگر + مخروط خطا
    overlayWorld(selectedView.nominal, reticleWorld);
    const from = vb ? vb.pos : tmpB.copy(reticleWorld).addScaledVector(farDir, 10);
    setLine(predLine, from, reticleWorld);
    predLine.visible = !!vb && !vb.resolved;
    const center = reticleWorld;
    const dx = from.x - center.x;
    const dy = from.y - center.y;
    const xU = dx * sideDir.x + dy * sideDir.y;
    const xP = dx * pushDir.x + dy * pushDir.y;
    const dist = Math.hypot(xU, xP);
    if (vb && !vb.resolved && dist > sigmaWorld * 1.05 && sigmaWorld > 0.06) {
      const baseA = Math.atan2(xP, xU);
      const beta = Math.acos(clamp(sigmaWorld / dist, -1, 1));
      for (const [line, off] of [[corridorA, beta], [corridorB, -beta]]) {
        const a = baseA + off;
        tmpV.copy(center).addScaledVector(sideDir, Math.cos(a) * sigmaWorld).addScaledVector(pushDir, Math.sin(a) * sigmaWorld);
        setLine(line, from, tmpV);
        line.visible = true;
      }
    } else {
      corridorA.visible = false;
      corridorB.visible = false;
    }
    corridorA.material.color.setHex(sigmaColor);
    corridorB.material.color.setHex(sigmaColor);

    // تهدیدهای دیگر (غیر انتخاب‌شده)
    let oi = 0;
    for (const t of snapshot.threats) {
      if (t.ti === selectedView.ti || oi >= otherMarkers.length) continue;
      const m = otherMarkers[oi++];
      overlayLocal(t.nominal, m.position);
      m.material.color.setHex(STATUS_COLORS[t.status] || 0xffb454);
      m.visible = !t.resolved;
      m.scale.setScalar(0.42);
    }
    // پاره‌سنگ‌های تهدید انتخاب‌شده
    let fi = 0;
    for (const f of selectedView.children || []) {
      if (fi >= fragMarkers.length) break;
      const m = fragMarkers[fi++];
      overlayLocal(f.trueB, m.position);
      m.material.color.setHex(f.dangerous && !f.resolved ? 0xff6b5e : 0x5ce0a8);
      m.material.opacity = f.resolved ? 0.35 : 0.9;
      m.visible = true;
      m.scale.setScalar(f.dangerous && !f.resolved ? 0.34 : 0.24);
    }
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
          spawnFlash(launchPoint, e.tool === 'tractor' ? 0x8ab4ff : e.kind === 'heavy' ? 0xffc46b : 0x8fd4ff, 1.8, 0.32);
          spawnBurst(launchPoint, e.kind === 'heavy' ? 0xffc46b : 0x8fd4ff, 8, 2.2, 0.4);
          break;
        }
        case 'impactorHit': {
          const pos = bodyWorldPos(e.targetId);
          spawnFlash(pos, e.fracture ? 0xffd2a0 : 0xfff2d8, e.fracture ? 3.2 : 2.6, 0.42);
          spawnRing(pos, e.kind === 'heavy' ? 0xffc46b : 0x9fe0ff, e.fracture ? 4.6 : 3.2, 0.5);
          spawnBurst(pos, e.fracture ? 0xffb07a : 0xffd8a8, e.fracture ? 34 : 24, e.fracture ? 6 : 4.6, 0.75);
          addShake(e.fracture ? 0.55 : 0.28);
          break;
        }
        case 'fracture': {
          const parent = visualBodies.get(e.targetId);
          const basePos = parent ? parent.pos : null;
          if (basePos) {
            for (const f of e.fragments || []) {
              const off = new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.5);
              pendingSpawns.set(f.id, basePos.clone().add(off));
            }
          }
          break;
        }
        case 'tractorArrive': {
          const pos = bodyWorldPos(e.targetId);
          spawnFlash(pos, 0x8ab4ff, 1.6, 0.35);
          break;
        }
        case 'pdLaunch': {
          const target = visualBodies.get(e.targetId);
          const to = target ? target.pos.clone() : zeroV.clone();
          const dir = to.clone().normalize();
          // نزدیک‌ترین ماهواره به مسیر هدف
          let best = satellites[0];
          let bestD = Infinity;
          for (const s of satellites) {
            if (!s.visible) continue;
            const d = s.position.distanceToSquared(to);
            if (d < bestD) {
              bestD = d;
              best = s;
            }
          }
          const from = best ? best.position.clone() : dir.multiplyScalar(R_SCENE * 1.3);
          spawnPdDart(from, to);
          break;
        }
        case 'pdIntercept': {
          const pos = bodyWorldPos(e.targetId);
          spawnFlash(pos, 0xbff0ff, 2.4, 0.35);
          spawnBurst(pos, 0x9fe0ff, 16, 3.8, 0.55);
          addShake(0.12);
          break;
        }
        case 'impactEarth': {
          const vb = visualBodies.get(e.targetId);
          const planePos = vb ? vb.arrival.clone() : pushDir.clone().multiplyScalar(0.4 * R_SCENE);
          const surf = surfacePoint(planePos);
          spawnFlash(surf, e.primary ? 0xffa25e : 0xffc27a, e.primary ? 7 : 3.4, e.primary ? 0.95 : 0.6);
          spawnRing(surf, 0xff8a5e, e.primary ? 9 : 4.5, e.primary ? 0.9 : 0.6);
          spawnBurst(surf, 0xff9a5e, e.primary ? 46 : 20, e.primary ? 7 : 4, 0.9);
          addShake(e.primary ? 0.95 : 0.35);
          break;
        }
        case 'debrisBurn': {
          const count = Math.min(e.count || 4, 8);
          for (let i = 0; i < count; i++) spawnMeteor();
          break;
        }
        case 'safeLock': {
          const v = visualBodies.get(e.targetId);
          if (v) spawnRing(v.pos, 0x5ce0a8, 2.4, 0.6);
          break;
        }
        default:
          break;
      }
    }
  }

  /* ---------- نشانه‌های متنی روی صحنه ---------- */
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
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -140%)`;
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
  let disposed = false;
  let raf = 0;
  let lastNow = performance.now();
  let clock = 0;

  function animate(now) {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    clock += dt;

    // چرخش زمین و اجرام
    earthSpin.rotation.y += dt * 0.025;
    cloudMesh.rotation.y += dt * 0.008;
    for (const vb of visualBodies.values()) {
      if (!vb.resolved || vb.outcome === 'miss') {
        vb.mesh.rotation.y += dt * (vb.kind === 'fragment' ? 0.9 : 0.28);
        vb.mesh.rotation.x += dt * 0.08;
      }
      if (vb.coma) vb.coma.material.opacity = 0.26 + Math.sin(clock * 2.1 + vb.id) * 0.06;
      if (vb.outcome === 'miss' && vb.resolved) {
        // عبور از کنار زمین: دور شدن آرام در امتداد مسیر
        vb.pos.addScaledVector(farDir, dt * 2.4);
        vb.mesh.position.copy(vb.pos);
      }
    }

    // ماهواره‌های دفاع نقطه‌ای
    const snap = latest;
    const pdEnabled = !!(snap && snap.pd && snap.pd.enabled && snap.phase !== 'menu');
    const satCount = snap && snap.pd ? Math.max(1, snap.pd.maxCharges) : 0;
    for (let i = 0; i < satellites.length; i++) {
      const s = satellites[i];
      const show = pdEnabled && snap.phase === 'active' && i < satCount;
      s.visible = show;
      if (!show) continue;
      const a = clock * 0.45 + (i / Math.max(1, satCount)) * TAU;
      const r = R_SCENE * 1.24;
      s.position.copy(planeU).multiplyScalar(Math.cos(a) * r).addScaledVector(planeV, Math.sin(a) * r * 0.42).addScaledVector(planeN, Math.sin(a) * r * 0.25 + 0.5);
      s.rotation.y = a;
    }

    // ذرات
    if (pDirty || particles.some((p) => p.life > 0)) {
      let any = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = particles[i];
        if (p.life > 0) {
          p.life -= dt;
          const k = Math.max(0, p.life / p.max);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.vz *= 0.985;
          pPos[i * 3] = p.x;
          pPos[i * 3 + 1] = p.y;
          pPos[i * 3 + 2] = p.z;
          pCol[i * 3] = p.r * k;
          pCol[i * 3 + 1] = p.g * k;
          pCol[i * 3 + 2] = p.b * k;
          any = true;
        } else {
          pPos[i * 3 + 1] = -999;
          pCol[i * 3] = 0;
          pCol[i * 3 + 1] = 0;
          pCol[i * 3 + 2] = 0;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.color.needsUpdate = true;
      pDirty = any;
    }

    // فلاش‌ها
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        scene.remove(f.sp);
        f.mat.dispose();
        flashes.splice(i, 1);
        continue;
      }
      const k = 1 - f.life / f.max;
      f.sp.position.copy(f.pos);
      f.mat.opacity = Math.max(0, (1 - k) * (1 - k));
      f.sp.scale.setScalar(f.size * (0.35 + k * 1.15));
    }
    // حلقه‌ها
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        scene.remove(r.mesh);
        r.mat.dispose();
        r.mesh.geometry.dispose();
        rings.splice(i, 1);
        continue;
      }
      const k = 1 - r.life / r.max;
      r.mesh.quaternion.copy(camera.quaternion);
      r.mesh.scale.setScalar(0.3 + k * r.size);
      r.mat.opacity = Math.max(0, (1 - k) * (1 - k) * 0.85);
    }
    // شهاب‌ها
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.t += dt / m.dur;
      if (m.t >= 1) {
        spawnFlash(m.end, 0xffc27a, 1.6, 0.28);
        scene.remove(m.line);
        m.geo.dispose();
        m.mat.dispose();
        meteors.splice(i, 1);
        continue;
      }
      const head = tmpA.lerpVectors(m.start, m.end, m.t);
      const tailT = Math.max(0, m.t - 0.32);
      const tail = tmpB.lerpVectors(m.start, m.end, tailT);
      const arr = m.geo.attributes.position.array;
      arr[0] = head.x;
      arr[1] = head.y;
      arr[2] = head.z;
      arr[3] = tail.x;
      arr[4] = tail.y;
      arr[5] = tail.z;
      m.geo.attributes.position.needsUpdate = true;
      m.mat.opacity = 0.95 * (1 - m.t * 0.55);
    }
    // دارت‌های دفاع نقطه‌ای
    for (let i = pdDarts.length - 1; i >= 0; i--) {
      const d = pdDarts[i];
      d.t += dt / d.dur;
      if (d.t >= 1) {
        scene.remove(d.mesh);
        d.mesh.geometry.dispose();
        d.mesh.material.dispose();
        pdDarts.splice(i, 1);
        continue;
      }
      d.mesh.position.lerpVectors(d.from, d.to, d.t);
    }

    // دوربین و لرزش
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
    if (fxPass) fxPass.uniforms.uTime.value = clock;
    lensFlare.update(camera, sunPos, 0.7 + Math.sin(clock * 0.8) * 0.05);
    skybox.rotation.y += dt * 0.0012;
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

  /* ---------- تغییر اندازه ---------- */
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
      orbit.set({ radius: nextBase });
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
      orbit.set({ theta: DEFAULT_THETA, phi: DEFAULT_PHI, radius: defaultRadius, target: DEFAULT_TARGET });
    },
    getStats() {
      return { bodies: visualBodies.size, flashes: flashes.length, particles: particles.length };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      orbit.dispose();
      labels.remove();
      asteroidGeoCache.clear();
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
