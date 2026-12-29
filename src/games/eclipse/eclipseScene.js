// صحنهٔ سه‌بعدی «سایه‌های ماه و خورشید» (گرفتگی‌ها)
// هندسهٔ سایه‌ها از توابع علمی eclipseData می‌آید؛ ابعاد صحنه برای نمایش
// هم‌مقیاس‌نشده است (زمین = ۱ واحد، ماه = ۰٫۳، مدار ماه ≈ ۹ واحد) و کجی مدار
// برای دیده‌شدن بزرگ‌نمایی می‌شود، اما نسبت جابه‌جایی ماه از محور سایه و شعاع سایه‌ها
// در واحد شعاع زمین با واقعیت هم‌خوان است.

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createSunGlow,
  createEarthMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  projectToScreen,
  getDeviceTier,
} from '../../engine/three.js';
import { makeEarthTextures, makeMoonTexture, makeHaloTexture, makeGlowTexture, makeSkyboxTexture } from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, degToRad } from '../../utils/math.js';
import {
  EARTH_RADIUS_KM,
  MOON_INCLINATION_DEG,
  MOON_RADIUS_KM,
  moonDistanceKm,
  orbitDirection,
  solarGeometry,
  lunarGeometry,
} from './eclipseData.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/* ---------- مقیاس نمایشی ---------- */
const SUN_POS = new THREE.Vector3(-13.6, 0.55, -1.4);
const SUN_RADIUS = 1.85;
const EARTH_RADIUS = 1;
const MOON_RADIUS = 0.3;
const ORBIT_MIN = 8.3;
const ORBIT_MAX = 9.7;
const FOV = 44;

const orbitRadius = (u) => ORBIT_MIN + clamp(u, 0, 1) * (ORBIT_MAX - ORBIT_MIN);

/* ---------- هندسه‌های واحد مخروط‌ها (محور +X از ۰ تا ۱) ---------- */

function coneGeometry(kind) {
  let geo;
  if (kind === 'converge') geo = new THREE.CylinderGeometry(0, 1, 1, 44, 1, true);
  else if (kind === 'expand2') geo = new THREE.CylinderGeometry(2, 1, 1, 44, 1, true);
  else geo = new THREE.CylinderGeometry(1, 0.001, 1, 44, 1, true); // rise
  geo.translate(0, 0.5, 0);
  geo.rotateZ(-Math.PI / 2);
  return geo;
}

function coneLineGeometry(kind) {
  const top = kind === 'converge' ? 0 : kind === 'expand2' ? 2 : 1;
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pts.push(new THREE.Vector3(0, c, s), new THREE.Vector3(1, c * top, s * top));
  }
  const seg = 40;
  for (let i = 0; i < seg; i++) {
    const a1 = (i / seg) * TAU;
    const a2 = ((i + 1) / seg) * TAU;
    if (kind !== 'rise') {
      pts.push(new THREE.Vector3(0, Math.cos(a1), Math.sin(a1)), new THREE.Vector3(0, Math.cos(a2), Math.sin(a2)));
    }
    pts.push(
      new THREE.Vector3(1, Math.cos(a1) * top, Math.sin(a1) * top),
      new THREE.Vector3(1, Math.cos(a2) * top, Math.sin(a2) * top)
    );
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

const CONE_GEO = { converge: coneGeometry('converge'), expand2: coneGeometry('expand2'), rise: coneGeometry('rise') };
const CONE_LINES = { converge: coneLineGeometry('converge'), expand2: coneLineGeometry('expand2'), rise: coneLineGeometry('rise') };

function createShadowCone(kind, { fill, fillOpacity, lineColor, lineOpacity }) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    CONE_GEO[kind],
    new THREE.MeshBasicMaterial({
      color: fill,
      transparent: true,
      opacity: fillOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const lines = new THREE.LineSegments(
    CONE_LINES[kind],
    new THREE.LineBasicMaterial({ color: lineColor, transparent: true, opacity: lineOpacity, depthWrite: false })
  );
  mesh.renderOrder = 2;
  lines.renderOrder = 3;
  group.add(mesh, lines);
  return { group, mesh, lines };
}

/* ---------- بافت نشانگر لکهٔ سایه ---------- */
function makeSpotTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.62, 'rgba(255,255,255,0.12)');
  grd.addColorStop(0.72, 'rgba(255,255,255,0.85)');
  grd.addColorStop(0.84, 'rgba(255,255,255,0.25)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- سایه‌بان ماه (شیدر) ---------- */
function createEclipseMoonMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
      uShade: { value: 0 },
      uBlood: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform float uShade;
      uniform float uBlood;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vPosW);
        float lit = smoothstep(-0.14, 0.2, dot(N, L));
        vec3 albedo = texture2D(uMap, vUv).rgb;
        vec3 col = albedo * (0.028 + lit * 1.22 * (1.0 - 0.94 * uShade));
        // ماه خونین: نور سرخ شکسته‌شده در جو زمین
        vec3 blood = albedo * vec3(1.0, 0.3, 0.12) * (0.55 + 0.45 * clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0));
        col += blood * uBlood * 0.78;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        col += vec3(0.36, 0.42, 0.62) * rim * 0.12 * (1.0 - uShade);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/* ============================================================
   صحنه
   ============================================================ */
export function createEclipseScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 900);
  const renderer = createRenderer(container);
  const { composer } = createComposer(renderer, scene, camera, {
    strength: 0.34,
    radius: 0.48,
    threshold: 0.84,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  function fitRadius(aspect) {
    const tanHalf = Math.tan((FOV * Math.PI) / 360);
    const a = Math.max(0.42, aspect || 1);
    const halfWidth = a < 0.92 ? 11.4 : 13.4;
    return clamp(halfWidth / (tanHalf * a), 16, 82);
  }
  const initialRadius = fitRadius(container.clientWidth / Math.max(1, container.clientHeight));
  let defaultRadius = initialRadius;
  const DEFAULT_THETA = 0.26;
  const DEFAULT_PHI = 0.98;
  const TARGET_SOLAR = [-1.9, 0.15, 0];
  const TARGET_LUNAR = [0.7, 0.1, 0.2];

  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: initialRadius,
    target: TARGET_SOLAR,
    minPhi: 0.14,
    maxPhi: 1.48,
    minRadius: 6.5,
    maxRadius: 95,
    damping: 6.5,
    rotateSpeed: 0.005,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  /* ---------- بافت‌ها و آسمان ---------- */
  const haloTex = makeHaloTexture(256);
  const glowTex = makeGlowTexture(128);
  const spotTex = makeSpotTexture();
  const moonTex = makeMoonTexture();
  const earthTex = makeEarthTextures();

  const skybox = createSkybox(makeSkyboxTexture(), 430);
  scene.add(skybox);
  const lensFlare = createLensFlare({ color: 0xffe4b8, intensity: 1, size: 0.84, ghosts: 4 });
  scene.add(lensFlare.group);
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const starCount = Math.round(1700 * Math.max(0.5, tier.stars));
  const field = createStarfield({ count: starCount, rMin: 120, rMax: 280, size: 2.0, opacity: 0.88, seed: 71 });
  skyGroup.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(1800 * Math.max(0.5, tier.stars)),
    rMin: 160,
    rMax: 300,
    size: 1.6,
    opacity: 0.42,
    seed: 73,
    tilt: [0.96, 0.32, 0.55],
  });
  skyGroup.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 230, seed: 19 });
  skyGroup.add(nebula);

  /* ---------- خورشید ---------- */
  const sunMat = createSunMaterial({ intensity: 1.3, speed: 0.9 });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(SUN_RADIUS, 48, 32), sunMat);
  sunMesh.position.copy(SUN_POS);
  scene.add(sunMesh);
  const sunGlow = createSunGlow({ halo: haloTex, opacity: 0.44 });
  sunGlow.scale.setScalar(0.44);
  sunGlow.position.copy(SUN_POS);
  scene.add(sunGlow);

  // خط دید مرجع زمین–خورشید
  {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([SUN_POS.clone(), new THREE.Vector3(3.5, 0, 0)]),
      new THREE.LineBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0.14, depthWrite: false })
    );
    scene.add(line);
  }

  /* ---------- زمین ---------- */
  const sunDirWorld = SUN_POS.clone().normalize();
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.75,
    sunDirection: [sunDirWorld.x, sunDirWorld.y, sunDirWorld.z],
    nightBoost: 1.25,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 64, 48), earthMat);
  scene.add(earthMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.7);
  atmoMat.uniforms.uSunDir.value.copy(sunDirWorld);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.07, 40, 32), atmoMat);
  scene.add(atmoMesh);

  /* ---------- ماه ---------- */
  const moonMat = createEclipseMoonMaterial(moonTex);
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS, 40, 28), moonMat);
  scene.add(moonMesh);

  /* ---------- صفحهٔ دایرةالبروج، مدار ماه و گره‌ها ---------- */
  const eclipticRing = (() => {
    const pts = [];
    const r = ORBIT_MAX + 1.9;
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.LineLoop(
      geo,
      new THREE.LineBasicMaterial({ color: 0x6fa8ff, transparent: true, opacity: 0.22, depthWrite: false })
    );
    scene.add(line);
    return line;
  })();
  void eclipticRing;

  const ORBIT_SEG = 160;
  const orbitGeo = new THREE.BufferGeometry();
  const orbitArr = new Float32Array((ORBIT_SEG + 1) * 3);
  orbitGeo.setAttribute('position', new THREE.BufferAttribute(orbitArr, 3));
  const orbitLine = new THREE.LineLoop(
    orbitGeo,
    new THREE.LineBasicMaterial({ color: 0x9db8ff, transparent: true, opacity: 0.42, depthWrite: false })
  );
  orbitLine.frustumCulled = false;
  scene.add(orbitLine);

  const nodeGeo = new THREE.BufferGeometry();
  const nodeArr = new Float32Array(6);
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodeArr, 3));
  const nodeLine = new THREE.Line(
    nodeGeo,
    new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.62, depthWrite: false })
  );
  nodeLine.frustumCulled = false;
  scene.add(nodeLine);

  const nodeMarkers = [
    new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x5fe3a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    ),
    new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xff8fd0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    ),
  ];
  nodeMarkers.forEach((sp) => {
    sp.scale.setScalar(0.62);
    scene.add(sp);
  });

  /* ---------- مخروط‌های سایه ---------- */
  const solarShadowGroup = new THREE.Group();
  scene.add(solarShadowGroup);
  const solarUmbra = createShadowCone('converge', {
    fill: 0x1d2a66,
    fillOpacity: 0.4,
    lineColor: 0xffd166,
    lineOpacity: 0.62,
  });
  const solarPenumbra = createShadowCone('expand2', {
    fill: 0x4f6fe0,
    fillOpacity: 0.085,
    lineColor: 0x8fb6ff,
    lineOpacity: 0.32,
  });
  const solarAntumbra = createShadowCone('rise', {
    fill: 0xff9a3c,
    fillOpacity: 0.2,
    lineColor: 0xffb45c,
    lineOpacity: 0.68,
  });
  solarShadowGroup.add(solarPenumbra.group, solarUmbra.group, solarAntumbra.group);

  const lunarShadowGroup = new THREE.Group();
  scene.add(lunarShadowGroup);
  const earthUmbra = createShadowCone('converge', {
    fill: 0x2a1030,
    fillOpacity: 0.5,
    lineColor: 0xff8a7a,
    lineOpacity: 0.6,
  });
  const earthPenumbra = createShadowCone('expand2', {
    fill: 0x4a5ed8,
    fillOpacity: 0.055,
    lineColor: 0x839cff,
    lineOpacity: 0.26,
  });
  lunarShadowGroup.add(earthPenumbra.group, earthUmbra.group);

  const spotMat = new THREE.SpriteMaterial({
    map: spotTex,
    color: 0xffd166,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
  });
  const spotSprite = new THREE.Sprite(spotMat);
  spotSprite.scale.setScalar(0.62);
  spotSprite.renderOrder = 6;
  scene.add(spotSprite);

  /* ---------- وضعیت ---------- */
  const state = {
    mode: 'solar',
    nodeDeg: 0,
    distanceU: 0.05,
    curNode: 0,
    curDist: 0.05,
    geo: null,
    lastGeoKey: '',
    time: 0,
  };

  const moonPos = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const latDir = new THREE.Vector3();

  function effectiveInclination(dReal, rDisp) {
    const s = ((dReal / EARTH_RADIUS_KM) * Math.sin(MOON_INCLINATION_DEG * DEG)) / rDisp;
    return Math.asin(clamp(s, 0, 0.94)) / DEG;
  }

  function updateOrbitAndNodes(rDisp, dReal) {
    const inc = effectiveInclination(dReal, rDisp);
    for (let i = 0; i <= ORBIT_SEG; i++) {
      const th = (i / ORBIT_SEG) * 360;
      const dir = orbitDirection(th, state.curNode, inc);
      orbitArr[i * 3] = dir[0] * rDisp;
      orbitArr[i * 3 + 1] = dir[1] * rDisp;
      orbitArr[i * 3 + 2] = dir[2] * rDisp;
    }
    orbitGeo.attributes.position.needsUpdate = true;
    const om = state.curNode * DEG;
    // گرهٔ صعودی: e1 = (-cosΩ, 0, sinΩ)
    const ax = -Math.cos(om);
    const az = Math.sin(om);
    const ext = rDisp + 2.2;
    nodeArr[0] = ax * ext;
    nodeArr[1] = 0;
    nodeArr[2] = az * ext;
    nodeArr[3] = -ax * ext;
    nodeArr[4] = 0;
    nodeArr[5] = -az * ext;
    nodeGeo.attributes.position.needsUpdate = true;
    nodeMarkers[0].position.set(ax * rDisp, 0, az * rDisp);
    nodeMarkers[1].position.set(-ax * rDisp, 0, -az * rDisp);
  }

  function updateSceneGeometry() {
    const rDisp = orbitRadius(state.curDist);
    const dReal = moonDistanceKm(state.curDist);
    const key = `${state.mode}|${state.curNode.toFixed(2)}|${state.curDist.toFixed(4)}`;
    if (key === state.lastGeoKey) return;
    state.lastGeoKey = key;

    const geo = state.mode === 'lunar'
      ? lunarGeometry({ nodeDeg: state.curNode, distanceU: state.curDist })
      : solarGeometry({ nodeDeg: state.curNode, distanceU: state.curDist });
    state.geo = geo;
    const pos = geo.positionKm;
    const len = Math.hypot(pos[0], pos[1], pos[2]) || dReal;
    const phase = state.mode === 'lunar' ? 180 : 0;
    const inc = effectiveInclination(dReal, rDisp);
    const dir = orbitDirection(phase, state.curNode, inc);
    moonPos.set(dir[0] * rDisp, dir[1] * rDisp, dir[2] * rDisp);
    moonMesh.position.copy(moonPos);

    const sunDir = tmpV.copy(SUN_POS).sub(moonPos).normalize();
    moonMat.uniforms.uSunDir.value.copy(sunDir);

    if (state.mode === 'lunar') {
      solarShadowGroup.visible = false;
      lunarShadowGroup.visible = true;
      spotSprite.visible = false;
      const rU = geo.rUmbraKm / EARTH_RADIUS_KM;
      const rP = geo.rPenumbraKm / EARTH_RADIUS_KM;
      const L_u = rDisp / Math.max(0.08, 1 - rU);
      earthUmbra.group.scale.set(L_u, 1, 1);
      const L_p = rDisp / Math.max(0.06, rP - 1);
      earthPenumbra.group.scale.set(L_p, 1, 1);
      // شیدر ماه در سایهٔ زمین
      if (geo.type === 'total') {
        moonMat.uniforms.uShade.value = 1;
        moonMat.uniforms.uBlood.value = 1;
      } else if (geo.type === 'partial') {
        moonMat.uniforms.uShade.value = 0.55;
        moonMat.uniforms.uBlood.value = 0.42;
      } else if (geo.type === 'penumbral') {
        moonMat.uniforms.uShade.value = 0.24;
        moonMat.uniforms.uBlood.value = 0;
      } else {
        moonMat.uniforms.uShade.value = 0;
        moonMat.uniforms.uBlood.value = 0;
      }
    } else {
      solarShadowGroup.visible = true;
      lunarShadowGroup.visible = false;
      moonMat.uniforms.uShade.value = 0;
      moonMat.uniforms.uBlood.value = 0;
      solarShadowGroup.position.copy(moonPos);

      const rU = geo.rUmbraKm / EARTH_RADIUS_KM;
      const rP = geo.rPenumbraKm / EARTH_RADIUS_KM;
      // اُمبرا: از ماه تا نوک مخروط (پیش یا پس از زمین)
      const L_tip = (rDisp * MOON_RADIUS) / Math.max(0.02, MOON_RADIUS - rU);
      solarUmbra.group.scale.set(L_tip, MOON_RADIUS, MOON_RADIUS);
      // نیم‌سایه: تا صفحهٔ زمین شعاع rP می‌شود
      const L_p = (rDisp * MOON_RADIUS) / Math.max(0.03, rP - MOON_RADIUS);
      solarPenumbra.group.scale.set(L_p, MOON_RADIUS, MOON_RADIUS);
      // پادسایه پس از نوک اُمبرا (گرفتگی کمانی)
      const showAnti = rU < -0.0005 && L_tip < rDisp + 1.4;
      solarAntumbra.group.visible = showAnti;
      if (showAnti) {
        const L_ant = Math.max(0.25, rDisp + 1.6 - L_tip);
        const tipRadius = (Math.abs(rU) * L_ant) / Math.max(0.05, rDisp - L_tip);
        solarAntumbra.group.position.set(L_tip, 0, 0);
        solarAntumbra.group.scale.set(L_ant, Math.max(0.012, tipRadius), Math.max(0.012, tipRadius));
      }

      // نشانگر لکهٔ سایه روی نیم‌کرهٔ رو به ماهِ زمین
      if (geo.type !== 'none') {
        spotSprite.visible = true;
        const latY = pos[1];
        const latZ = pos[2];
        const latLen = Math.hypot(latY, latZ);
        latDir.set(0, latLen > 1e-6 ? latY / latLen : 0, latLen > 1e-6 ? latZ / latLen : 0);
        const bDisp = geo.bKm / EARTH_RADIUS_KM;
        const lat = Math.min(bDisp, 0.94);
        const px = -Math.sqrt(Math.max(0.02, 1 - lat * lat));
        spotSprite.position.set(px * 1.015, latDir.y * lat * 1.015, latDir.z * lat * 1.015);
        const info = { total: 0xffd166, annular: 0xff9a3c, hybrid: 0xb9a4ff, partial: 0x9fd0ff }[geo.type] || 0xffffff;
        spotMat.color.setHex(info);
        spotSprite.scale.setScalar(geo.type === 'partial' ? 0.52 : 0.68);
      } else {
        spotSprite.visible = false;
      }
    }
    updateOrbitAndNodes(rDisp, dReal);
  }

  /* ---------- وضعیت نمایشی اولیه ---------- */
  updateSceneGeometry();

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;
  let frame = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;
    const t = state.time;

    // گذار نرم به مقادیر هدف
    const k = 1 - Math.exp(-9 * dt);
    const dn = state.nodeDeg - state.curNode;
    const dd = state.distanceU - state.curDist;
    if (Math.abs(dn) > 0.005) state.curNode += dn * k;
    else state.curNode = state.nodeDeg;
    if (Math.abs(dd) > 0.0005) state.curDist += dd * k;
    else state.curDist = state.distanceU;

    updateSceneGeometry();

    earthMesh.rotation.y += dt * 0.045;
    moonMesh.rotation.y = 0.4 + Math.sin(t * 0.08) * 0.15;

    sunMat.uniforms.uTime.value = t;
    field.material.uniforms.uTime.value = t;
    milky.material.uniforms.uTime.value = t;
    skyGroup.rotation.y += dt * 0.0018;
    const gl = sunGlow.children;
    gl[0].material.opacity = 0.36 + Math.sin(t * 1.4) * 0.03;
    gl[1].material.opacity = 0.15 + Math.sin(t * 1.1 + 0.6) * 0.02;
    gl[2].material.opacity = 0.06 + Math.sin(t * 0.8 + 1.2) * 0.01;
    spotMat.opacity = 0.78 + Math.sin(t * 3.1) * 0.16;

    skybox.rotation.y += dt * 0.0012;
    orbit.update(dt);
    lensFlare.update(camera, SUN_POS, 0.58);
    composer.render();
    frame += 1;
    hudClock += dt;
    if (hudClock > 0.075) {
      hudClock = 0;
      if (callbacks.onViewChange && (frame % 6 === 0 || Math.abs(dn) > 0.05 || Math.abs(dd) > 0.002)) {
        callbacks.onViewChange();
      }
    }
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const nearDefault = Math.abs(orbit.desired.radius - defaultRadius) < defaultRadius * 0.06;
    const next = fitRadius(camera.aspect);
    if (nearDefault && Math.abs(next - defaultRadius) > 0.2) {
      orbit.set({ radius: next });
      defaultRadius = next;
    }
    if (callbacks.onViewChange) callbacks.onViewChange();
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  function projectPoint(vec) {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const s = projectToScreen(vec, camera, w, h);
    return { x: s.x, y: s.y, visible: s.visible && s.x > 46 && s.x < w - 46 && s.y > 24 && s.y < h - 28 };
  }

  return {
    setState({ mode, nodeDeg, distanceU } = {}) {
      if (mode && (mode === 'solar' || mode === 'lunar') && mode !== state.mode) {
        state.mode = mode;
        const target = mode === 'lunar' ? TARGET_LUNAR : TARGET_SOLAR;
        orbit.set({ target });
        state.lastGeoKey = '';
      }
      if (nodeDeg !== undefined) state.nodeDeg = clamp(Number(nodeDeg) || 0, 0, 90);
      if (distanceU !== undefined) state.distanceU = clamp(Number(distanceU) || 0, 0, 1);
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setImmediate({ mode, nodeDeg, distanceU } = {}) {
      if (mode) state.mode = mode;
      if (nodeDeg !== undefined) {
        state.nodeDeg = state.curNode = clamp(Number(nodeDeg) || 0, 0, 90);
      }
      if (distanceU !== undefined) {
        state.distanceU = state.curDist = clamp(Number(distanceU) || 0, 0, 1);
      }
      state.lastGeoKey = '';
      updateSceneGeometry();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    getState() {
      return {
        mode: state.mode,
        nodeDeg: state.nodeDeg,
        distanceU: state.distanceU,
        curNode: state.curNode,
        curDist: state.curDist,
        fps: renderer.userData.performance ? renderer.userData.performance.fps : 60,
        pixelRatio: renderer.getPixelRatio(),
      };
    },
    getLabels() {
      camera.updateMatrixWorld();
      const labels = [];
      const push = (id, fa, vec, tone) => {
        const p = projectPoint(vec);
        if (p.visible) labels.push({ id, fa, tone, x: p.x, y: p.y });
      };
      push('sun', 'خورشید', SUN_POS, 'sun');
      push('earth', 'زمین', tmpV2.set(0, -EARTH_RADIUS - 0.35, 0), 'earth');
      push('moon', 'ماه', tmpV2.copy(moonPos).add(new THREE.Vector3(0, MOON_RADIUS + 0.5, 0)), 'moon');
      const om = state.curNode * DEG;
      const rDisp = orbitRadius(state.curDist);
      const ext = rDisp + 0.4;
      push('node-asc', 'گرهٔ صعودی', tmpV2.set(-Math.cos(om) * ext, -0.95, Math.sin(om) * ext), 'node-asc');
      push('node-desc', 'گرهٔ نزولی', tmpV2.set(Math.cos(om) * ext, -0.95, -Math.sin(om) * ext), 'node-desc');
      return labels;
    },
    resetView() {
      const aspect = container.clientWidth / Math.max(1, container.clientHeight);
      const target = state.mode === 'lunar' ? TARGET_LUNAR : TARGET_SOLAR;
      defaultRadius = fitRadius(aspect);
      orbit.set({
        theta: orbit.theta + Math.atan2(Math.sin(DEFAULT_THETA - orbit.theta), Math.cos(DEFAULT_THETA - orbit.theta)),
        phi: DEFAULT_PHI,
        radius: defaultRadius,
        target,
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      orbit.dispose();
      spotMat.dispose();
      spotTex.dispose();
      env.dispose();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
