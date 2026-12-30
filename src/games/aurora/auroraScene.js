// صحنهٔ سه‌بعدی «خورشید و شفق‌های قطبی»: خورشید واقع‌گرایانه، باد خورشیدی، مغناطیس‌سپهر سه‌بعدی زمین،
// کمربندهای وان‌آلن و شفق‌های قطبی به‌صورت پرده‌های نورانی — کاملاً قابل چرخش و زوم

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
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import { makeEarthTextures, makeGlowTexture, makeHaloTexture, makeSkyboxTexture, makeNebulaTexture } from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, degToRad } from '../../utils/math.js';
import { makeLabelSprite, makeGlowSprite } from '../../engine/lab3d.js';

const SUN_X = -46;
const EARTH_X = 48;
const EARTH_R = 4.2;
const SHIELD_R = EARTH_R * 4.4;
const DEG = Math.PI / 180;

function buildFieldLine(L, phi, compression = 0.64, tailStretch = 1.55) {
  const pts = [];
  const N = 72;
  for (let i = 0; i <= N; i++) {
    const th = 0.16 + (i / N) * (Math.PI - 0.32);
    const r = L * Math.sin(th) * Math.sin(th);
    const sx = r * Math.sin(th) * Math.cos(phi);
    const sy = r * Math.cos(th);
    const sz = r * Math.sin(th) * Math.sin(phi);
    // سمت رو به خورشید (x منفی) فشرده و سمت شب (x مثبت) کشیده
    const x = sx < 0 ? sx * compression : sx * tailStretch;
    pts.push(new THREE.Vector3(x, sy, sz));
  }
  return pts;
}

export function createAuroraScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(44, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 700);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.54,
    radius: 0.55,
    threshold: 0.82,
    vignette: 0.32,
    grain: 0.02,
    chroma: 0.0009,
    contrast: 1.07,
    saturation: 1.14,
    sharpen: 0.34,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;
  const localTextures = [];

  function narrowFactor() {
    const a = Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
    return a >= 1.25 ? 1 : clamp(0.95 / a, 1.05, 2.2);
  }
  camera.fov = container.clientWidth / Math.max(1, container.clientHeight) < 0.92 ? 62 : 44;
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.42,
    phi: 1.05,
    radius: 96 * narrowFactor(),
    target: [0, 0, 0],
    minPhi: 0.16,
    maxPhi: 1.54,
    minRadius: 16,
    maxRadius: 240,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const earthTex = makeEarthTextures();
  Object.values(earthTex).forEach((t) => localTextures.push(t));
  const skybox = createSkybox(makeSkyboxTexture(), 360);
  scene.add(skybox);

  /* ---------- پس‌زمینه ---------- */
  scene.add(new THREE.AmbientLight(0x6376ad, 0.55));
  const sunLight = new THREE.PointLight(0xfff0d0, 70, 230, 1.4);
  sunLight.position.set(SUN_X, 0, 0);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x9fc4ff, 0.55);
  fillLight.position.set(60, 40, 70);
  scene.add(fillLight);
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1000 * Math.max(0.5, tier.stars)),
    rMin: 160,
    rMax: 310,
    size: 2.0,
    opacity: 0.85,
    seed: 91,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(750 * Math.max(0.5, tier.stars)),
    rMin: 180,
    rMax: 320,
    size: 1.55,
    opacity: 0.3,
    seed: 93,
    tilt: [0.95, 0.3, 0.5],
  });
  sky.add(milky.group);
  const lensFlare = createLensFlare({ color: 0xffd8a8, intensity: 1.0, size: 1.0, ghosts: 4 });
  scene.add(lensFlare.group);

  /* ---------- خورشید ---------- */
  const sunGroup = new THREE.Group();
  sunGroup.position.set(SUN_X, 0, 0);
  scene.add(sunGroup);
  const sunMat = createSunMaterial({ intensity: 1.05, speed: 0.85 });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(7.2, 96, 64), sunMat);
  sunGroup.add(sunMesh);
  const sunGlow = createSunGlow({ halo: haloTex, opacity: 0.42 });
  sunGlow.scale.setScalar(7.2 * 0.34);
  sunGroup.add(sunGlow);
  // لکه‌های خورشیدی
  const spots = [];
  const spotDefs = [
    [0.3, 0.3, 0.92], [-0.26, 0.34, 0.9], [0.4, -0.32, 0.86], [-0.36, -0.28, 0.88], [0.05, 0.52, 0.85], [-0.1, -0.5, 0.86],
  ];
  spotDefs.forEach(([dx, dy, dz], i) => {
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    const spot = new THREE.Mesh(
      new THREE.CircleGeometry(0.55 + (i % 3) * 0.25, 18),
      new THREE.MeshBasicMaterial({ color: 0x3a1204, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
    );
    spot.position.copy(dir).multiplyScalar(7.28);
    spot.lookAt(dir.clone().multiplyScalar(20).add(sunGroup.position));
    sunGroup.add(spot);
    spots.push(spot);
  });
  // شراره‌ها (قوس‌های درخشان)
  const flares = [];
  for (let i = 0; i < 3; i++) {
    const g = makeGlowSprite(glowTex, 0xffd48a, 5.5, 0);
    const a = 0.5 + i * 1.8;
    g.position.set(Math.cos(a) * 6.2, 2.5 + (i % 2) * 1.4, Math.sin(a) * 5.6);
    sunGroup.add(g);
    flares.push(g);
  }

  /* ---------- زمین ---------- */
  const earthGroup = new THREE.Group();
  earthGroup.position.set(EARTH_X, 0, 0);
  earthGroup.rotation.z = degToRad(23.44);
  scene.add(earthGroup);
  const earthSpin = new THREE.Group();
  earthGroup.add(earthSpin);
  const sunDirEarth = new THREE.Vector3(-1, 0, 0);
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.8,
    sunDirection: [sunDirEarth.x, sunDirEarth.y, sunDirEarth.z],
    nightBoost: 1.45,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 112, 80), earthMat);
  earthSpin.add(earthMesh);
  const cloudMat = createCloudMaterial(earthTex.cloudMap, [sunDirEarth.x, sunDirEarth.y, sunDirEarth.z], 0.86);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.012, 96, 64), cloudMat);
  cloudMesh.material.depthWrite = false;
  earthSpin.add(cloudMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.8);
  atmoMat.uniforms.uSunDir.value.copy(sunDirEarth);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.06, 48, 32), atmoMat);
  earthGroup.add(atmoMesh);

  /* ---------- مغناطیس‌سپهر و کمربندها (در قاب محور مغناطیسی) ---------- */
  const magGroup = new THREE.Group();
  magGroup.position.set(EARTH_X, 0, 0);
  magGroup.rotation.z = degToRad(23.44 + 11);
  scene.add(magGroup);

  const magField = new THREE.Group();
  magGroup.add(magField);
  const fieldMatA = new THREE.LineBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const fieldMatB = new THREE.LineBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  [2.4, 3.5, 4.9].forEach((Lk, li) => {
    const L = EARTH_R * Lk;
    for (let m = 0; m < 6; m++) {
      const phi = (m / 6) * Math.PI * 2;
      const pts = buildFieldLine(L, phi);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), li === 2 ? fieldMatB : fieldMatA);
      line.frustumCulled = false;
      magField.add(line);
    }
  });
  // خطوط دُم مغناطیسی
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rr = 2.6 + (i % 2) * 1.4;
    const pts = [
      new THREE.Vector3(EARTH_R * 1.2, Math.cos(a) * rr, Math.sin(a) * rr),
      new THREE.Vector3(EARTH_R * 4.5, Math.cos(a) * rr * 1.15, Math.sin(a) * rr * 1.15),
      new THREE.Vector3(EARTH_R * 8.5, Math.cos(a) * rr * 1.5, Math.sin(a) * rr * 1.5),
    ];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fieldMatB);
    magField.add(line);
  }
  // کمان ضربه‌ای (خطوط مرزی مغناطیس‌سپهر)
  const shockPoints = [];
  for (let i = 0; i <= 48; i++) {
    const a = degToRad(116 + (i / 48) * 128);
    shockPoints.push(new THREE.Vector3(Math.cos(a) * SHIELD_R * 1.14, Math.sin(a) * SHIELD_R * 1.14, 0));
  }
  const shockLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(shockPoints),
    new THREE.LineBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  magGroup.add(shockLine);
  const shockPoints2 = shockPoints.map((p) => p.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  const shockLine2 = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(shockPoints2),
    new THREE.LineBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  magGroup.add(shockLine2);

  /* ---------- کمربندهای وان‌آلن ---------- */
  const beltsGroup = new THREE.Group();
  magGroup.add(beltsGroup);
  const beltMats = [];
  const belts = [
    { r: EARTH_R * 1.85, tube: 0.6, color: 0xffb347, opacity: 0.2, n: 140 },
    { r: EARTH_R * 2.95, tube: 0.9, color: 0xa78bfa, opacity: 0.15, n: 200 },
  ];
  belts.forEach((b, bi) => {
    const mat = new THREE.MeshBasicMaterial({
      color: b.color,
      transparent: true,
      opacity: b.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(b.r, b.tube, 14, 72), mat);
    torus.rotation.x = Math.PI / 2;
    torus.scale.set(1, 1, 0.48);
    beltsGroup.add(torus);
    beltMats.push(mat);
    // ذرات به‌دام‌افتاده روی کمربند
    const pos = new Float32Array(b.n * 3);
    const arr = [];
    for (let i = 0; i < b.n; i++) arr.push({ a: Math.random() * Math.PI * 2, sp: 0.25 + Math.random() * 0.5, off: (Math.random() - 0.5) * 1.5 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ map: glowTex, color: b.color, size: 0.36, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false })
    );
    pts.frustumCulled = false;
    pts.userData = { arr, r: b.r, ring: bi };
    beltsGroup.add(pts);
  });

  /* ---------- شفق‌های قطبی: پرده‌های نورانی دور قطب‌های مغناطیسی ---------- */
  const auroraGroup = new THREE.Group();
  magGroup.add(auroraGroup);
  const auroraUniforms = { uTime: { value: 0 }, uStrength: { value: 0.7 } };
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float ang = uv.x * 6.28318;
        float wave = sin(ang * 7.0 + uTime * 0.8) * 0.35 + sin(ang * 13.0 - uTime * 1.25) * 0.18 + sin(ang * 23.0 + uTime * 0.6) * 0.08;
        p.xz *= 1.0 + wave * 0.14 * (0.35 + uv.y);
        p.y += sin(ang * 9.0 + uTime * 1.05) * 0.45 * uv.y;
        vWave = wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        float rays = 0.5 + 0.5 * sin(vUv.x * 263.0 + uTime * 2.1) * sin(vUv.x * 103.0 - uTime * 1.4) * sin(vUv.x * 41.0 + uTime * 0.7);
        float rays2 = 0.65 + 0.35 * sin(vUv.x * 67.0 - uTime * 0.9);
        float fade = pow(1.0 - vUv.y, 1.25) * smoothstep(0.0, 0.15, vUv.y);
        float topFade = smoothstep(1.0, 0.86, vUv.y);
        vec3 green = vec3(0.14, 0.95, 0.52);
        vec3 teal = vec3(0.25, 0.9, 0.78);
        vec3 red = vec3(1.0, 0.24, 0.32);
        vec3 violet = vec3(0.58, 0.36, 1.0);
        vec3 col = mix(teal, green, smoothstep(0.12, 0.45, vUv.y));
        col = mix(col, red, smoothstep(0.35, 0.74, vUv.y));
        col = mix(col, violet, smoothstep(0.7, 0.98, vUv.y) * 0.6);
        float a = fade * topFade * (0.28 + 0.72 * rays * rays2) * (0.85 + vWave * 0.3) * uStrength * 0.95;
        if (a < 0.008) discard;
        gl_FragColor = vec4(col * (1.15 + 0.55 * rays), a);
      }
    `,
  });
  const auroraRings = [];
  for (const sign of [1, -1]) {
    const R_AUR = EARTH_R * 0.44;
    const yAur = sign * EARTH_R * 0.9;
    // دو پردهٔ هم‌مرکز برای عمق و حجم بیشتر
    const curtainA = new THREE.Mesh(new THREE.CylinderGeometry(R_AUR * 1.5, R_AUR, EARTH_R * 0.66, 96, 10, true), auroraMat);
    curtainA.position.y = yAur + sign * EARTH_R * 0.36;
    if (sign < 0) curtainA.rotation.z = Math.PI;
    auroraGroup.add(curtainA);
    const curtainB = new THREE.Mesh(new THREE.CylinderGeometry(R_AUR * 1.18, R_AUR * 0.82, EARTH_R * 0.5, 96, 8, true), auroraMat);
    curtainB.position.y = yAur + sign * EARTH_R * 0.28;
    curtainB.rotation.y = 1.3;
    if (sign < 0) curtainB.rotation.z = Math.PI;
    auroraGroup.add(curtainB);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5fe3a8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R_AUR, 0.14, 8, 64), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = yAur;
    auroraGroup.add(ring);
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(R_AUR * 1.32, 0.09, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xff6b7a, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = yAur + sign * 0.5;
    auroraGroup.add(ring2);
    auroraRings.push(ring, ring2);
  }

  /* ---------- باد خورشیدی (ذرات سه‌بعدی) ---------- */
  const MAXP = 900;
  const pPos = new Float32Array(MAXP * 3);
  const pCol = new Float32Array(MAXP * 3);
  const pState = [];
  for (let i = 0; i < MAXP; i++) {
    pState.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, mode: 0, pole: 1, life: 0 });
    pPos[i * 3 + 1] = 9999;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({
    map: glowTex,
    size: 0.95,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.92,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const windPoints = new THREE.Points(pGeo, pMat);
  windPoints.frustumCulled = false;
  scene.add(windPoints);
  let spawnAcc = 0;
  let pCursor = 0;
  let auroraEnergy = 0.55;
  let cmePhase = 0;

  const cmeTex = makeNebulaTexture({ size: 192, seed: 3, palette: ['#ffb86b', '#ff8a5a', '#ffd08a'], density: 0.58 });
  localTextures.push(cmeTex);
  const cmeGroup = new THREE.Group();
  scene.add(cmeGroup);
  const cmeSprites = [];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.SpriteMaterial({ map: cmeTex, color: 0xffffff, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: i * 0.7 });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(16 + (i % 3) * 6);
    cmeGroup.add(sp);
    cmeSprites.push(sp);
  }
  const cmeLabel = prepLabel(makeLabelSprite('فوران تاجی (CME)', { color: '#ffbe9c', worldHeight: 4.6 }), 4.6);
  cmeGroup.add(cmeLabel);

  /* ---------- برچسب‌های سه‌بعدی ---------- */
  function prepLabel(sp, worldHeight) {
    sp.userData.labelH = worldHeight;
    sp.userData.labelAspect = sp.scale.x / Math.max(0.0001, sp.scale.y);
    return sp;
  }
  const labelSun = prepLabel(makeLabelSprite('خورشید', { color: '#ffe2a0', border: 'rgba(255,209,102,0.5)', worldHeight: 5.2 }), 5.2);
  labelSun.position.set(SUN_X, -12.6, 0);
  scene.add(labelSun);
  const labelEarth = prepLabel(makeLabelSprite('زمین', { color: '#bfe9ff', border: 'rgba(111,214,255,0.5)', worldHeight: 5.0 }), 5.0);
  labelEarth.position.set(EARTH_X, -9.8, 0);
  scene.add(labelEarth);
  const labelWind = prepLabel(makeLabelSprite('باد خورشیدی', { color: '#ffd166', worldHeight: 5.0 }), 5.0);
  labelWind.position.set((SUN_X + EARTH_X) * 0.5, -11.5, 0);
  scene.add(labelWind);

  /* ---------- نشانگر مرحلهٔ انتخاب‌شده ---------- */
  const stepMarker = makeGlowSprite(haloTex, 0xffd166, 26, 0.4);
  scene.add(stepMarker);

  /* ---------- وضعیت ---------- */
  const state = {
    stepId: 'sunspots',
    activity: 'active',
    magOn: true,
    beltsOn: true,
    playing: true,
    view: 'overview',
    time: 0,
  };
  const VIEWS = {
    overview: { target: [7, 0, 0], theta: 0.42, phi: 1.05, radius: 132 },
    earth: { target: [EARTH_X, 0, 0], theta: 0.6, phi: 1.15, radius: 40 },
    sun: { target: [SUN_X, 0, 0], theta: 0.5, phi: 1.1, radius: 27 },
  };
  function applyView(name = state.view, immediate = false) {
    const v = VIEWS[name] || VIEWS.overview;
    state.view = name;
    orbit.set({ target: v.target, theta: v.theta, phi: v.phi, radius: v.radius * narrowFactor(), immediate });
  }

  const STEP_MARKERS = {
    sunspots: { pos: [SUN_X + 3.5, 4.5, 5], color: 0xffd166, size: 24 },
    flare: { pos: [SUN_X + 3, 8.5, 2], color: 0xff9a5c, size: 28 },
    solarwind: { pos: [(SUN_X + EARTH_X) * 0.5, 1, 0], color: 0xffd166, size: 26 },
    magnetosphere: { pos: [EARTH_X - SHIELD_R * 0.85, 0, 0], color: 0x6fd6ff, size: 32 },
    vanallen: { pos: [EARTH_X, 0, 0], color: 0xa78bfa, size: 38 },
    aurora: { pos: [EARTH_X + 1, 12, 0], color: 0x5fe3a8, size: 22 },
  };
  function setStepMarker() {
    const m = STEP_MARKERS[state.stepId] || STEP_MARKERS.sunspots;
    stepMarker.position.set(...m.pos);
    stepMarker.material.color.setHex(m.color);
    stepMarker.scale.setScalar(m.size);
  }
  setStepMarker();
  applyView('overview', true);
  const stepLabel = makeLabelSprite('', { color: '#ffe2a0', worldHeight: 4.6 });
  prepLabel(stepLabel, 4.6);
  scene.add(stepLabel);
  const STEP_LABELS = {
    sunspots: 'لکه‌های خورشیدی',
    flare: 'شراره و فوران تاجی',
    solarwind: 'باد خورشیدی',
    magnetosphere: 'سپر مغناطیسی زمین',
    vanallen: 'کمربندهای وان‌آلن',
    aurora: 'شفق قطبی',
  };
  function setStep(id) {
    state.stepId = id;
    setStepMarker();
    const m = STEP_MARKERS[id] || STEP_MARKERS.sunspots;
    // فقط یک برچسب ثابت در صحنه می‌ماند و بافت/متریال آن با تغییر مرحله عوض می‌شود
    const sp = makeLabelSprite(STEP_LABELS[id] || '', { color: '#ffe2a0', border: 'rgba(255,209,102,0.45)', worldHeight: 4.6 });
    if (stepLabel.material.map) stepLabel.material.map.dispose();
    stepLabel.material.dispose();
    stepLabel.material = sp.material;
    stepLabel.userData.labelH = 4.6;
    stepLabel.userData.labelAspect = sp.scale.x / Math.max(0.0001, sp.scale.y);
    stepLabel.scale.copy(sp.scale);
    stepLabel.position.set(m.pos[0], m.pos[1] + 7.6, m.pos[2]);
    stepLabel.visible = true;
  }
  setStep('sunspots');

  /* ---------- به‌روزرسانی ذرات ---------- */
  const SUN_POS = new THREE.Vector3(SUN_X, 0, 0);
  const EARTH_POS = new THREE.Vector3(EARTH_X, 0, 0);
  const NORTH_POLE = new THREE.Vector3(EARTH_X, EARTH_R * 0.98, 0);
  const SOUTH_POLE = new THREE.Vector3(EARTH_X, -EARTH_R * 0.98, 0);
  const tmp = new THREE.Vector3();

  function spawnParticle() {
    let p = null;
    for (let i = 0; i < MAXP; i++) {
      const idx = (pCursor + i) % MAXP;
      if (!pState[idx].active) { p = pState[idx]; pCursor = (idx + 1) % MAXP; p._idx = idx; break; }
    }
    if (!p) return;
    // نقطهٔ شروع روی سطح خورشید (سمت زمین)
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const q = Math.sqrt(1 - u * u);
    const r0 = 7.4;
    p.x = SUN_X + q * Math.cos(a) * r0 * 0.55 + 4.2;
    p.y = u * r0 * 0.72;
    p.z = q * Math.sin(a) * r0 * 0.8;
    const r = Math.random();
    p.pole = Math.random() > 0.5 ? 1 : -1;
    let target;
    if (r < 0.36) target = new THREE.Vector3(EARTH_X, (Math.random() - 0.5) * EARTH_R * 1.6, (Math.random() - 0.5) * EARTH_R * 1.6);
    else {
      tmp.copy(p.pole > 0 ? NORTH_POLE : SOUTH_POLE);
      target = tmp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3));
    }
    const speed = (state.activity === 'calm' ? 18 : state.activity === 'active' ? 26 : 34) * (0.8 + Math.random() * 0.4);
    tmp.set(target.x - p.x, target.y - p.y, target.z - p.z).normalize();
    p.vx = tmp.x * speed;
    p.vy = tmp.y * speed;
    p.vz = tmp.z * speed;
    p.mode = r < 0.36 ? 0 : p.pole > 0 ? 1 : 2;
    p.life = 0;
    p.active = true;
    const idx = p._idx;
    const warm = Math.random() > 0.4;
    pCol[idx * 3] = warm ? 1.0 : 0.65;
    pCol[idx * 3 + 1] = warm ? 0.78 : 0.86;
    pCol[idx * 3 + 2] = warm ? 0.35 : 1.0;
  }

  function resetParticle(p) {
    p.active = false;
    if (p._idx !== undefined) pPos[p._idx * 3 + 1] = 9999;
  }

  function updateWind(dt) {
    if (state.playing) {
      const rate = state.activity === 'calm' ? 32 : state.activity === 'active' ? 52 : 78;
      spawnAcc += dt * rate;
      while (spawnAcc >= 1) { spawnAcc -= 1; spawnParticle(); }
    }
    const step = dt * (state.playing ? 1 : 0);
    for (let i = 0; i < MAXP; i++) {
      const p = pState[i];
      if (!p.active) continue;
      p.life += dt;
      if (step > 0) {
        if (state.magOn) {
          tmp.set(p.x - EARTH_X, p.y, p.z);
          const dist = tmp.length();
          if (p.mode === 1 || p.mode === 2) {
            // هدایت در قیف قطبی به سمت قطب مغناطیسی
            if (dist < SHIELD_R * 1.15) {
              const pole = p.mode === 1 ? NORTH_POLE : SOUTH_POLE;
              const dx = pole.x - p.x;
              const dy = pole.y - p.y;
              const dz = pole.z - p.z;
              const pd = Math.hypot(dx, dy, dz) || 1;
              const sp = 22;
              p.vx = (dx / pd) * sp;
              p.vy = (dy / pd) * sp;
              p.vz = (dz / pd) * sp;
              if (pd < 2.2) {
                auroraEnergy = Math.min(1, auroraEnergy + 0.03);
                resetParticle(p);
                continue;
              }
            }
          } else if (dist < SHIELD_R) {
            // انحراف از روی مغناطوپاز
            const sign = p.y >= 0 ? 1 : -1;
            const push = (1 - dist / SHIELD_R) * 42 * step;
            p.vy += sign * push;
          }
        } else {
          // میدان خاموش: برخورد مستقیم با زمین
          const dx = p.x - EARTH_X;
          const dy = p.y;
          const dz = p.z;
          if (Math.hypot(dx, dy, dz) < EARTH_R) {
            resetParticle(p);
            continue;
          }
        }
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.z += p.vz * step;
        if (p.life > 7 || p.x > 72) {
          resetParticle(p);
          continue;
        }
      }
      const idx = p._idx;
      pPos[idx * 3] = p.x;
      pPos[idx * 3 + 1] = p.y;
      pPos[idx * 3 + 2] = p.z;
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let tAcc = 0;
  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const sim = state.playing ? dt : 0;
    state.time += sim;
    tAcc += dt;
    const activityStrength = state.activity === 'calm' ? 0.42 : state.activity === 'active' ? 0.78 : 1;
    // خورشید
    sunMat.uniforms.uTime.value = tAcc;
    sunGroup.rotation.y += sim * 0.06;
    flares.forEach((f, i) => {
      const active = state.activity !== 'calm';
      f.material.opacity = active ? Math.max(0, Math.sin(tAcc * (1.6 + i * 0.4) + i * 2.1)) * (state.activity === 'storm' ? 0.8 : 0.55) : 0;
      f.scale.setScalar((5 + i) * (1 + Math.sin(tAcc * 3 + i) * 0.16));
    });
    spots.forEach((s, i) => { s.material.opacity = state.activity === 'calm' ? (i % 2 ? 0.35 : 0.55) : 0.85; });
    // زمین
    earthSpin.rotation.y += sim * 0.08;
    cloudMesh.rotation.y += sim * 0.011;
    // مغناطیس‌سپهر
    magField.visible = state.magOn;
    shockLine.visible = state.magOn;
    shockLine2.visible = state.magOn;
    beltsGroup.visible = state.magOn && state.beltsOn;
    auroraGroup.visible = state.magOn;
    if (state.magOn && state.beltsOn) {
      beltsGroup.children.forEach((c) => {
        if (c.isPoints) {
          const d = c.userData;
          const arr = c.geometry.attributes.position.array;
          d.arr.forEach((st, i) => {
            st.a += sim * st.sp;
            arr[i * 3] = Math.cos(st.a) * d.r;
            arr[i * 3 + 1] = st.off;
            arr[i * 3 + 2] = Math.sin(st.a) * d.r * 0.48;
          });
          c.geometry.attributes.position.needsUpdate = true;
        }
      });
      beltMats.forEach((m, i) => { m.opacity = (i === 0 ? 0.2 : 0.15) + Math.sin(tAcc * 1.5 + i) * 0.04; });
    }
    // شفق قطبی
    if (state.magOn) {
      auroraEnergy += (activityStrength - auroraEnergy) * Math.min(1, dt * 0.9);
      const s = clamp(auroraEnergy * (0.78 + 0.22 * Math.sin(tAcc * 2.2)), 0, 1);
      auroraUniforms.uTime.value = tAcc;
      auroraUniforms.uStrength.value = s;
      auroraRings.forEach((r, i) => { r.material.opacity = (i % 2 === 0 ? 0.85 : 0.4) * (0.45 + s * 0.6); });
    }
    // فوران تاجی
    const cmeActive = state.activity !== 'calm';
    cmeGroup.visible = cmeActive;
    if (cmeActive) {
      cmePhase = (cmePhase + sim * (state.activity === 'storm' ? 0.16 : 0.11)) % 1;
      const startX = SUN_X + 8;
      const endX = EARTH_X - SHIELD_R * 1.08;
      const cx = startX + (endX - startX) * cmePhase;
      cmeSprites.forEach((sp, i) => {
        const a = i * 2.1;
        const rad = 5 + cmePhase * 9;
        sp.position.set(cx - Math.sin(a) * 2.4, Math.cos(a) * rad * 0.42, Math.sin(a * 1.3) * rad * 0.55);
        sp.scale.setScalar(14 + cmePhase * 16 + (i % 3) * 5);
        sp.material.opacity = (0.22 + 0.1 * Math.sin(tAcc * 1.5 + i)) * (1 - cmePhase * 0.45);
      });
      cmeLabel.position.set(cx, 15.5, 0);
    }
    // ذرات باد خورشیدی
    updateWind(dt);
    // نشانگر مرحله
    stepMarker.material.opacity = 0.32 + Math.sin(tAcc * 3.2) * 0.12;
    stepMarker.scale.setScalar((STEP_MARKERS[state.stepId]?.size || 24) * (1 + Math.sin(tAcc * 3.2) * 0.06));
    field.material.uniforms.uTime.value = tAcc;
    milky.material.uniforms.uTime.value = tAcc;
    if (fxPass) fxPass.uniforms.uTime.value = tAcc;
    // اندازهٔ برچسب‌ها را با فاصلهٔ دوربین متعادل نگه دار (در نمای نزدیک زمین کوچک‌تر نشوند)
    const labelK = clamp(orbit.radius / 132, 0.42, 1.25);
    [labelSun, labelEarth, labelWind, stepLabel, cmeLabel].forEach((sp) => {
      const h = sp.userData.labelH;
      const asp = sp.userData.labelAspect;
      if (h && asp) sp.scale.set(h * asp * labelK, h * labelK, 1);
    });
    skybox.rotation.y += dt * 0.002;
    orbit.update(dt);
    lensFlare.update(camera, sunGroup.position, 0.82 + Math.sin(tAcc * 1.2) * 0.05);
    composer.render();
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    const fov = camera.aspect < 0.92 ? 62 : 44;
    if (Math.abs(camera.fov - fov) > 0.1) camera.fov = fov;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  return {
    setStep(id) { if (id && id !== state.stepId) setStep(id); },
    setActivity(id) {
      if (!id) return;
      state.activity = id;
      if (id !== 'calm') cmePhase = 0;
    },
    setMagnet(v) { state.magOn = !!v; },
    setBelts(v) { state.beltsOn = !!v; },
    setPlaying(v) { state.playing = !!v; },
    setView(name) { if (VIEWS[name]) applyView(name, false); },
    resetView() { applyView(state.view, false); },
    getState() {
      return { step: state.stepId, activity: state.activity, magOn: state.magOn, beltsOn: state.beltsOn, playing: state.playing, view: state.view };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      orbit.dispose();
      localTextures.forEach((t) => t && t.dispose && t.dispose());
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
