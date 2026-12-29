// صحنهٔ سه‌بعدی بازی «سپر زمین» (Tower Defense فضایی):
// زمین واقع‌گرایانه (PBR + بافت‌های روز/شب/نرمال/ابر)، سکوهای مداری، چهار برج، سیارک‌ها با بافت و برجستگی،
// افکت‌های سینمایی (لنزفلر، موج ضربه، لرزش دوربین، بلوم) و صداهای زندهٔ نبرد

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createEarthMaterial,
  createCloudMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeMoonMaps,
  makeGlowTexture,
  makeHaloTexture,
  makeDotTexture,
  makeSkyboxTexture,
  makeRockMaps,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { sounds } from '../../engine/audio.js';
import { makeParticleSystem } from '../../engine/particles.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, degToRad } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { makeGlowSprite, disposeObjectTree } from '../../engine/lab3d.js';
import {
  EARTH_RADIUS,
  EARTH_MAX_HP,
  START_CREDITS,
  TOTAL_WAVES,
  TOWER_TYPES,
  TOWER_MAX_LEVEL,
  ENEMY_TYPES,
  WAVES,
  SLOTS,
  slotPosition,
  towerStats,
  upgradeCost,
  sellValue,
  buildWaveQueue,
  waveHasGiant,
  makeEnemyPath,
  pathPoint,
  pathSpeedRate,
  damageAfterArmor,
  killScore,
  waveClearBonus,
} from './defenseData.js';

const TAU = Math.PI * 2;

function makeAsteroidGeometry(radius, seed, bump = 0.24, detail = 3) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const rand = mulberry32(seed);
  const a = rand() * 5;
  const b = rand() * 5;
  const c = rand() * 5;
  const f1 = 2.3 + rand() * 1.6;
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
      Math.sin((nx + ny) * f1 * 3.6 + a * 2) * bump * 0.16 +
      Math.sin((ny - nz) * f1 * 4.4 + b * 2) * bump * 0.12;
    pos.setXYZ(i, nx * radius * k, ny * radius * k * 0.92, nz * radius * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createDefenseScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010207);
  const camera = new THREE.PerspectiveCamera(46, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 900);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.56,
    radius: 0.55,
    threshold: 0.82,
    vignette: 0.34,
    grain: 0.022,
    chroma: 0.001,
    contrast: 1.08,
    saturation: 1.14,
    sharpen: 0.36,
  });

  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  const aspectOf = () => Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
  function narrowFactor() {
    const a = aspectOf();
    return a >= 1.25 ? 1 : clamp(0.95 / a, 1.05, 2.15);
  }
  function applyFov() {
    camera.fov = aspectOf() < 0.92 ? 62 : 46;
    camera.updateProjectionMatrix();
  }
  applyFov();
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.62,
    phi: 1.06,
    radius: 62 * narrowFactor(),
    target: [0, 0, 0],
    minPhi: 0.14,
    maxPhi: 1.55,
    minRadius: 22,
    maxRadius: 180,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const dotTex = makeDotTexture(32);
  const earthTex = makeEarthTextures();
  const moonMaps = makeMoonMaps();

  /* ---------- نورپردازی و پس‌زمینه ---------- */
  scene.add(new THREE.AmbientLight(0x4a5c92, 0.62));
  const sunDir = new THREE.Vector3(0.82, 0.26, -0.3).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff1dc, 3.1);
  sunLight.position.copy(sunDir).multiplyScalar(120);
  scene.add(sunLight);
  const rim = new THREE.DirectionalLight(0x4f7dff, 0.95);
  rim.position.set(7, -3, 8);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xa8c6ff, 0.42);
  fill.position.set(11, 9, 13);
  scene.add(fill);

  // اسکای‌باکس واقع‌گرایانه + ستارگان چشمک‌زن
  const skybox = createSkybox(makeSkyboxTexture(), 430);
  scene.add(skybox);
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1100 * Math.max(0.5, tier.stars)),
    rMin: 160,
    rMax: 300,
    size: 2.0,
    opacity: 0.85,
    seed: 151,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(800 * Math.max(0.5, tier.stars)),
    rMin: 180,
    rMax: 320,
    size: 1.5,
    opacity: 0.3,
    seed: 153,
    tilt: [0.95, 0.4, 0.55],
  });
  sky.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 250, seed: 59 });
  scene.add(nebula);

  // خورشید دوردست + لنزفلر
  const sunPos = sunDir.clone().multiplyScalar(280);
  const sunCore = makeGlowSprite(glowTex, 0xfff4dc, 26, 0.95);
  sunCore.position.copy(sunPos);
  scene.add(sunCore);
  const sunHalo = makeGlowSprite(haloTex, 0xffcf8a, 110, 0.5);
  sunHalo.position.copy(sunPos);
  scene.add(sunHalo);
  const lensFlare = createLensFlare({ color: 0xffd6a0, intensity: 0.95, size: 1.0, ghosts: 4 });
  scene.add(lensFlare.group);

  // کمربند سیارک‌های دوردست (پس‌زمینه)
  {
    const N = Math.round(900 * Math.max(0.5, tier.stars));
    const pos = new Float32Array(N * 3);
    const rand = mulberry32(991);
    for (let i = 0; i < N; i++) {
      const a = rand() * TAU;
      const r = 78 + rand() * 34;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * 11;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const belt = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, color: 0x9b8f7e, size: 0.85, transparent: true, opacity: 0.55, depthWrite: false }));
    scene.add(belt);
  }
  // غبار فضایی معلق برای حس عمق
  {
    const N = 260;
    const pos = new Float32Array(N * 3);
    const rand = mulberry32(3771);
    for (let i = 0; i < N; i++) {
      const a = rand() * TAU;
      const r = 12 + rand() * 48;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * 30;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, color: 0x9fb8ff, size: 0.22, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(dust);
  }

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
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 128, 90), earthMat);
  earthSpin.add(earthMesh);
  const cloudMat = createCloudMaterial(earthTex.cloudMap, [sunDir.x, sunDir.y, sunDir.z], 0.86);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.012, 96, 64), cloudMat);
  cloudMesh.material.depthWrite = false;
  earthSpin.add(cloudMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.8);
  atmoMat.uniforms.uSunDir.value.copy(sunDir);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.06, 72, 48), atmoMat);
  earthGroup.add(atmoMesh);
  const earthGlow = makeGlowSprite(haloTex, 0x3f8cff, EARTH_RADIUS * 2.9, 0.14);
  earthGroup.add(earthGlow);

  // سپر انرژی دفاعی زمین: شیدر فرنل و شبکهٔ انرژی
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHit: { value: 0 } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vP;
      void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uHit;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vP;
      void main() {
        vec3 V = normalize(cameraPosition - vP);
        float rim = pow(1.0 - abs(dot(normalize(vN), V)), 2.3);
        vec2 g = vec2(vUv.x * 54.0, vUv.y * 27.0);
        vec2 f = abs(fract(g) - 0.5);
        float line = smoothstep(0.46, 0.5, max(f.x, f.y));
        float lat = smoothstep(0.47, 0.5, abs(fract(vUv.y * 7.0 + 0.5) - 0.5));
        float sweep = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * 1.5);
        float a = (line * 0.38 + lat * 0.16) * (0.3 + rim * 0.95) * (0.5 + 0.5 * sweep);
        vec3 col = mix(vec3(0.24, 0.68, 1.0), vec3(1.0, 0.42, 0.3), uHit);
        a += rim * 0.16 + uHit * (0.28 + rim * 0.9);
        gl_FragColor = vec4(col * (0.9 + uHit * 2.4), a * 0.62);
      }
    `,
  });
  const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.24, 72, 48), shieldMat);
  scene.add(shieldMesh);

  // ماه با بافت و برجستگی واقع‌گرایانه
  const moonPivot = new THREE.Group();
  moonPivot.rotation.x = degToRad(18);
  scene.add(moonPivot);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 48, 32),
    new THREE.MeshStandardMaterial({
      map: moonMaps.map,
      bumpMap: moonMaps.bumpMap,
      bumpScale: 0.6,
      roughness: 0.96,
      metalness: 0.0,
      emissive: 0x1c2233,
      emissiveIntensity: 0.28,
    })
  );
  moon.position.set(46, 0, 0);
  moonPivot.add(moon);

  /* ---------- ذرات انفجار ---------- */
  const sparkGold = makeParticleSystem(scene, { count: 240, color: 0xffc46a, additive: true, pointScale: 260 });
  const sparkCyan = makeParticleSystem(scene, { count: 220, color: 0x8fe6ff, additive: true, pointScale: 260 });
  const sparkEmber = makeParticleSystem(scene, { count: 200, color: 0xff7a4a, additive: true, pointScale: 240 });
  const sparkSmoke = makeParticleSystem(scene, { count: 160, color: 0xffcf9a, additive: true, pointScale: 140 });

  /* ---------- سکوهای دفاعی و برج‌ها ---------- */
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x141b2e, roughness: 0.36, metalness: 0.93, envMapIntensity: 1.25 });
  const hullMid = new THREE.MeshStandardMaterial({ color: 0x2b3552, roughness: 0.4, metalness: 0.88, envMapIntensity: 1.15 });
  const hullLight = new THREE.MeshStandardMaterial({ color: 0x6d7a9c, roughness: 0.28, metalness: 0.96, envMapIntensity: 1.45 });
  const slotRoot = new THREE.Group();
  scene.add(slotRoot);
  const slotObjs = [];
  const hitMeshes = [];
  const ringGeo = new THREE.TorusGeometry(2.5, 0.06, 8, 48);
  const ring2Geo = new THREE.TorusGeometry(1.62, 0.04, 8, 40);
  const padGeo = new THREE.CylinderGeometry(2.15, 2.58, 0.44, 8);
  const padTopGeo = new THREE.CylinderGeometry(1.66, 1.92, 0.3, 8);
  const strutGeo = new THREE.BoxGeometry(0.14, 1.3, 0.14);
  const coreGeo = new THREE.CylinderGeometry(0.52, 0.7, 0.44, 12);
  const beaconGeo = new THREE.SphereGeometry(0.11, 8, 6);
  SLOTS.forEach((slot) => {
    const p = slotPosition(slot);
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = -slot.angle;
    const pad = new THREE.Mesh(padGeo, hullMid);
    pad.rotation.y = Math.PI / 8;
    g.add(pad);
    const padTop = new THREE.Mesh(padTopGeo, hullDark);
    padTop.position.y = 0.3;
    padTop.rotation.y = Math.PI / 8;
    g.add(padTop);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.4;
    g.add(ring);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.55;
    g.add(ring2);
    // پایه و دیش کوچک
    const core = new THREE.Mesh(coreGeo, hullLight);
    core.position.y = 0.62;
    g.add(core);
    [-1, 1].forEach((sx) => {
      const strut = new THREE.Mesh(strutGeo, hullDark);
      strut.position.set(sx * 1.15, -1.05, 0);
      strut.rotation.z = sx * 0.35;
      g.add(strut);
    });
    // چراغ‌های چشمک‌زن لبهٔ سکو
    const beacons = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      const bm = new THREE.MeshBasicMaterial({ color: 0x7fe4ff, toneMapped: false });
      const beacon = new THREE.Mesh(beaconGeo, bm);
      beacon.position.set(Math.cos(a) * 2.05, 0.42, Math.sin(a) * 2.05);
      g.add(beacon);
      beacons.push(bm);
    }
    // نقطهٔ برخورد نامرئی برای کلیک
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(3.7, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    hit.position.y = 0.7;
    hit.userData.slotId = slot.id;
    g.add(hit);
    hitMeshes.push(hit);
    slotRoot.add(g);
    slotObjs.push({ slot, group: g, ring, ringMat, ring2, ring2Mat, pad, padTop, core, beacons, baseY: p.y, phase: slot.id * 1.7, tower: null });
  });

  // نشانگر انتخاب سکو (حلقهٔ طلایی)
  const selectRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.85, 0.09, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  selectRing.rotation.x = Math.PI / 2;
  selectRing.visible = false;
  scene.add(selectRing);
  // نشانگر محدودهٔ برد برج انتخاب‌شده
  const rangeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.992, 1, 96),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.3, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.visible = false;
  scene.add(rangeRing);

  /* ---------- ساخت مدل برج‌ها ---------- */
  const metalDark = hullDark;
  const metalMid = hullMid;
  const metalLight = hullLight;
  function buildTowerMesh(type, level = 1) {
    const t = TOWER_TYPES[type];
    const accentColor = new THREE.Color(t.color);
    const accent = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.25 + (level - 1) * 0.4,
      roughness: 0.28,
      metalness: 0.45,
      envMapIntensity: 1.2,
    });
    const darkAccent = new THREE.MeshStandardMaterial({
      color: accentColor.clone().multiplyScalar(0.45),
      emissive: accentColor,
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.7,
    });
    const g = new THREE.Group();
    g.position.y = 0.86;
    // پایهٔ هشت‌ضلعی چندلایه
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.3, 0.58, 8), metalDark);
    g.add(base);
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.055, 8, 32), darkAccent);
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = 0.24;
    g.add(baseRing);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, 0.32, 12), metalMid);
    neck.position.y = 0.42;
    g.add(neck);
    const turret = new THREE.Group();
    turret.position.y = 0.72;
    g.add(turret);
    const muzzle = new THREE.Object3D();
    if (type === 'laser') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.68, 1.5), metalMid);
      body.position.y = 0.32;
      turret.add(body);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 1.0), metalLight);
      top.position.set(0, 0.72, -0.1);
      turret.add(top);
      [-0.4, 0.4].forEach((x) => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 2.05, 12), metalDark);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(x, 0.42, 1.35);
        turret.add(barrel);
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 16), accent);
        coil.position.set(x, 0.42, 1.9);
        turret.add(coil);
        const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 16), accent);
        coil2.position.set(x, 0.42, 1.45);
        turret.add(coil2);
        const tip = makeGlowSprite(glowTex, t.color, 1.15, 0.85);
        tip.position.set(x, 0.42, 2.4);
        turret.add(tip);
      });
      const scope = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), accent);
      scope.position.set(0, 0.86, -0.25);
      turret.add(scope);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.9), darkAccent);
      fin.position.set(0.68, 0.42, -0.2);
      turret.add(fin);
      muzzle.position.set(0, 0.42, 2.5);
      turret.add(muzzle);
    } else if (type === 'railgun') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.82, 1.7), metalMid);
      body.position.y = 0.34;
      turret.add(body);
      const armor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.15), metalLight);
      armor.position.set(0, 0.76, -0.15);
      turret.add(armor);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 3.6), metalDark);
      barrel.position.set(0, 0.46, 2.15);
      turret.add(barrel);
      [-0.3, 0.3].forEach((x) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 3.5), accent);
        rail.position.set(x, 0.46, 2.1);
        turret.add(rail);
      });
      for (let i = 0; i < 4; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 6, 20), accent);
        coil.position.set(0, 0.46, 0.95 + i * 0.82);
        turret.add(coil);
      }
      [-0.62, 0.62].forEach((x) => {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.85, 10), darkAccent);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(x, 0.42, -0.35);
        turret.add(cap);
      });
      const flashTip = makeGlowSprite(glowTex, t.color, 1.5, 0.85);
      flashTip.position.set(0, 0.46, 3.98);
      turret.add(flashTip);
      muzzle.position.set(0, 0.46, 4.02);
      turret.add(muzzle);
    } else if (type === 'missile') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.96, 1.6), metalMid);
      body.position.y = 0.45;
      turret.add(body);
      const shieldPlate = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 0.55), metalLight);
      shieldPlate.position.set(0, 0.5, 0.55);
      turret.add(shieldPlate);
      for (let ix = -1; ix <= 1; ix += 2) {
        for (let iy = 0; iy < 2; iy++) {
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.3, 14, 1, true), metalDark);
          tube.rotation.x = Math.PI / 2;
          tube.position.set(ix * 0.43, 0.24 + iy * 0.45, 0.38);
          turret.add(tube);
          const cap = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14), accent);
          cap.position.set(ix * 0.43, 0.24 + iy * 0.45, 1.04);
          turret.add(cap);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 6, 18), metalLight);
          rim.position.set(ix * 0.43, 0.24 + iy * 0.45, 1.02);
          turret.add(rim);
        }
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), metalDark);
      mast.position.set(0.74, 1.25, -0.45);
      turret.add(mast);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, TAU, 0, Math.PI / 2), accent);
      dish.position.set(0.74, 1.78, -0.45);
      dish.rotation.x = 0.9;
      turret.add(dish);
      const db = makeGlowSprite(glowTex, t.color, 0.9, 0.7);
      db.position.set(0.74, 1.9, -0.45);
      turret.add(db);
      muzzle.position.set(0, 0.46, 1.12);
      turret.add(muzzle);
    } else {
      // تلهٔ گرانشی: هستهٔ شناور و سه حلقهٔ چرخان
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.56, 28, 20), accent);
      core.position.y = 1.05;
      turret.add(core);
      [1.1, 1.65, 2.1].forEach((r, i) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 44), accent);
        ring.position.y = 1.05;
        ring.rotation.x = Math.PI / 2 + (i ? 0.42 + i * 0.2 : 0.12);
        ring.rotation.z = i * 0.3;
        ring.userData.spin = i % 2 ? -1.3 : 1.7;
        turret.add(ring);
      });
      [-1, 1].forEach((sx) => {
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8), metalDark);
        prong.position.set(sx * 0.75, 0.7, 0);
        prong.rotation.z = -sx * 0.28;
        turret.add(prong);
      });
      const gr = makeGlowSprite(glowTex, t.color, 3.6, 0.55);
      gr.position.y = 1.05;
      turret.add(gr);
      muzzle.position.set(0, 1.05, 0);
      turret.add(muzzle);
    }
    // نشانگر سطح ارتقا: حلقه‌های طلایی/رنگی دور پایه
    for (let i = 0; i < level - 1; i++) {
      const lvRing = new THREE.Mesh(new THREE.TorusGeometry(1.32 + i * 0.17, 0.055, 6, 32), accent);
      lvRing.rotation.x = Math.PI / 2;
      lvRing.position.y = 0.12 + i * 0.1;
      g.add(lvRing);
    }
    return { group: g, turret, muzzle };
  }

  /* ---------- ذخیره‌سازی برج‌ها ---------- */
  const towers = new Map(); // slotId -> tower runtime
  const enemies = [];
  const enemyRoot = new THREE.Group();
  scene.add(enemyRoot);

  // هندسه و متریال مشترک دشمنان (بافت + برجستگی واقع‌گرایانه)
  const enemyAssets = {};
  ['rock', 'comet', 'metal', 'giant'].forEach((type) => {
    const et = ENEMY_TYPES[type];
    const maps = makeRockMaps(type);
    let mat;
    if (type === 'metal') {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.4, roughness: 0.36, metalness: 0.82, envMapIntensity: 1.5, emissive: 0x2a1c0a, emissiveIntensity: 0.35 });
    } else if (type === 'comet') {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.28, roughness: 0.22, metalness: 0.08, envMapIntensity: 1.15, emissive: 0x1c4a66, emissiveIntensity: 0.62 });
    } else if (type === 'giant') {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.55, roughness: 0.82, metalness: 0.06, emissive: 0xff6a20, emissiveMap: maps.map, emissiveIntensity: 0.55 });
    } else {
      mat = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bumpMap, bumpScale: 0.45, roughness: 0.96, metalness: 0.02, envMapIntensity: 0.55 });
    }
    const det = type === 'giant' ? 4 : 3;
    const geos = [
      makeAsteroidGeometry(et.radius, 11 + type.length * 7, 0.26, det),
      makeAsteroidGeometry(et.radius, 23 + type.length * 5, 0.3, det),
      makeAsteroidGeometry(et.radius, 37 + type.length * 3, 0.22, det),
    ];
    enemyAssets[type] = { mat, geos };
  });

  /* ---------- استخر پرتوها، فلاش‌ها، موشک‌ها، موج‌ها و شوک‌ویوها ---------- */
  const beams = [];
  const beamGeoCyl = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  for (let i = 0; i < 22; i++) {
    const outerMat = new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const outer = new THREE.Mesh(beamGeoCyl, outerMat);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const core = new THREE.Mesh(beamGeoCyl, coreMat);
    outer.visible = false;
    core.visible = false;
    outer.frustumCulled = false;
    core.frustumCulled = false;
    scene.add(outer, core);
    beams.push({ outer, outerMat, core, coreMat, life: 0, maxLife: 0.12 });
  }
  const _bDir = new THREE.Vector3();
  const _bUp = new THREE.Vector3(0, 1, 0);
  function fireBeam(from, to, color, thickness = 0.07, life = 0.12) {
    let b = beams.find((x) => x.life <= 0) || beams[0];
    _bDir.copy(to).sub(from);
    const len = _bDir.length();
    if (len < 0.01) return;
    const q = new THREE.Quaternion().setFromUnitVectors(_bUp, _bDir.clone().normalize());
    const mid = from.clone().addScaledVector(_bDir, 0.5);
    b.outer.position.copy(mid);
    b.outer.quaternion.copy(q);
    b.outer.scale.set(thickness * 2.4, len, thickness * 2.4);
    b.core.position.copy(mid);
    b.core.quaternion.copy(q);
    b.core.scale.set(thickness * 0.7, len, thickness * 0.7);
    b.outer.visible = true;
    b.core.visible = true;
    b.outerMat.color.set(color);
    b.outerMat.opacity = 0.62;
    b.coreMat.color.set(color).lerp(new THREE.Color(0xffffff), 0.72);
    b.coreMat.opacity = 0.95;
    b.life = life;
    b.maxLife = life;
  }

  // فلاش‌های نور (دهانهٔ شلیک، برخورد، انفجار)
  const flashes = [];
  for (let i = 0; i < 26; i++) {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    scene.add(sp);
    flashes.push({ sp, mat, life: 0, max: 0.2, size: 2 });
  }
  function spawnFlash(pos, color, size = 2.2, life = 0.18) {
    let f = flashes.find((x) => x.life <= 0) || flashes[0];
    f.sp.position.copy(pos);
    f.mat.color.set(color);
    f.sp.scale.setScalar(size * 0.6);
    f.sp.visible = true;
    f.life = life;
    f.max = life;
    f.size = size;
    f.mat.opacity = 0.95;
  }

  // موج‌های ضربه (شوک‌ویو) روبه‌دوربین
  const shockwaves = [];
  const shockGeo = new THREE.RingGeometry(0.78, 1, 64);
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    shockwaves.push({ mesh, mat, life: 0, maxLife: 0.5, maxR: 8 });
  }
  function spawnShock(pos, color, maxR = 7, life = 0.5) {
    let w = shockwaves.find((x) => x.life <= 0) || shockwaves[0];
    w.mesh.position.copy(pos);
    w.mesh.scale.setScalar(0.4);
    w.mesh.visible = true;
    w.mat.color.set(color);
    w.mat.opacity = 0.8;
    w.life = life;
    w.maxLife = life;
    w.maxR = maxR;
  }

  const missiles = [];
  const missileGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.95, 10);
  missileGeo.rotateX(Math.PI / 2);
  const missileBodyMat = new THREE.MeshStandardMaterial({ color: 0xd8deea, roughness: 0.3, metalness: 0.8, emissive: 0x331408, emissiveIntensity: 0.4 });
  for (let i = 0; i < 16; i++) {
    const mesh = new THREE.Mesh(missileGeo, missileBodyMat);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0xff8a5c, emissive: 0xff6a30, emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.4 }));
    nose.position.z = 0.6;
    nose.rotation.x = Math.PI / 2;
    mesh.add(nose);
    const glow = makeGlowSprite(glowTex, 0xffa060, 2.1, 0.85);
    glow.position.z = -0.6;
    mesh.add(glow);
    mesh.visible = false;
    scene.add(mesh);
    missiles.push({ mesh, active: false, target: null, x: 0, y: 0, z: 0, speed: 44, damage: 0, splash: 0, life: 0 });
  }

  const pulses = [];
  const pulseGeo = new THREE.RingGeometry(0.9, 1, 72);
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(pulseGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    pulses.push({ mesh, mat, life: 0, maxLife: 0.65, maxR: 30 });
  }
  function firePulse(pos, range) {
    let p = pulses.find((x) => x.life <= 0) || pulses[0];
    p.mesh.position.copy(pos);
    p.mesh.position.y -= 0.5;
    p.mesh.scale.setScalar(1);
    p.mesh.visible = true;
    p.mat.color.set(0xa78bfa);
    p.mat.opacity = 0.6;
    p.life = p.maxLife;
    p.maxR = range;
    spawnFlash(new THREE.Vector3(pos.x, pos.y + 1.2, pos.z), 0xb79cff, 4.5, 0.4);
  }

  let shake = 0;
  let userTouched = false;
  function addShake(amount) {
    shake = Math.min(1.3, shake + amount);
  }

  /* ---------- وضعیت بازی ---------- */
  const state = {
    started: false,
    credits: START_CREDITS,
    earthHp: EARTH_MAX_HP,
    waveNumber: 1,
    waveState: 'ready', // ready | active | won | lost
    waveQueue: [],
    waveClock: 0,
    spawnCursor: 0,
    score: 0,
    kills: 0,
    speed: 1,
    simTime: 0,
    elapsed: 0,
    selectedSlot: null,
    waveTotal: 0,
    bossAlive: false,
    paused: false,
    time: 0,
  };
  let hitFlash = 0;
  let snapshotClock = 0;

  function towerWorldMuzzle(tw) {
    const v = new THREE.Vector3();
    tw.muzzle.getWorldPosition(v);
    return v;
  }

  function snapshot() {
    const towerList = {};
    towers.forEach((tw, slotId) => {
      towerList[slotId] = { type: tw.type, level: tw.level };
    });
    return {
      started: state.started,
      credits: Math.round(state.credits),
      earthHp: Math.max(0, Math.round(state.earthHp)),
      earthMaxHp: EARTH_MAX_HP,
      waveNumber: state.waveNumber,
      totalWaves: TOTAL_WAVES,
      waveState: state.waveState,
      waveTotal: state.waveTotal,
      enemiesAlive: enemies.length,
      score: Math.round(state.score),
      kills: state.kills,
      speed: state.speed,
      paused: state.paused,
      selectedSlot: state.selectedSlot,
      towers: towerList,
      enemyCount: enemies.length,
      bossAlive: state.bossAlive,
      canStartWave: state.started && state.waveState === 'ready' && state.waveNumber <= TOTAL_WAVES,
    };
  }
  function emitSnapshot() {
    if (callbacks.onSnapshot) callbacks.onSnapshot(snapshot());
  }
  function emitEvent(ev) {
    if (callbacks.onEvent) callbacks.onEvent(ev);
  }

  /* ---------- برج‌ها ---------- */
  function makeTower(slotId, type, level = 1) {
    const so = slotObjs[slotId];
    const model = buildTowerMesh(type, level);
    so.group.add(model.group);
    const tw = {
      slotId,
      type,
      level,
      model: model.group,
      turret: model.turret,
      muzzle: model.muzzle,
      stats: towerStats(type, level),
      cooldown: 0,
      spin: Math.random() * 6,
      recoil: 0,
      appear: 0,
    };
    model.group.scale.setScalar(0.01);
    so.tower = tw;
    towers.set(slotId, tw);
    return tw;
  }
  function removeTower(slotId) {
    const so = slotObjs[slotId];
    const tw = towers.get(slotId);
    if (!tw) return;
    so.group.remove(tw.model);
    disposeObjectTree(tw.model);
    so.tower = null;
    towers.delete(slotId);
  }
  function refreshTowerStats(tw) {
    tw.stats = towerStats(tw.type, tw.level);
  }

  function buildTower(slotId, type) {
    if (!state.started || state.waveState === 'lost' || state.waveState === 'won') return { ok: false, reason: 'inactive' };
    const so = slotObjs[slotId];
    if (!so || so.tower) return { ok: false, reason: 'occupied' };
    const t = TOWER_TYPES[type];
    if (!t) return { ok: false, reason: 'type' };
    if (state.credits < t.cost) return { ok: false, reason: 'credits' };
    state.credits -= t.cost;
    makeTower(slotId, type, 1);
    // جلوهٔ ساخت
    const p = new THREE.Vector3().copy(so.group.position);
    sparkCyan.burst({ x: p.x, y: p.y + 1, z: p.z, n: 24, speed: 5.5, life: 0.55, size: 0.85, grow: 0.6, up: 0.5, spread: 1.2, drag: 1.5 });
    spawnFlash(new THREE.Vector3(p.x, p.y + 1.5, p.z), 0x9fe8ff, 5, 0.35);
    spawnShock(new THREE.Vector3(p.x, p.y + 0.6, p.z), 0x6fd6ff, 4.5, 0.45);
    if (sounds.defenseBuild) sounds.defenseBuild();
    state.selectedSlot = slotId;
    updateSelectionVisual();
    emitSnapshot();
    return { ok: true };
  }
  function upgradeTower(slotId) {
    const tw = towers.get(slotId);
    if (!tw) return { ok: false, reason: 'empty' };
    if (tw.level >= TOWER_MAX_LEVEL) return { ok: false, reason: 'max' };
    const cost = upgradeCost(tw.type, tw.level);
    if (state.credits < cost) return { ok: false, reason: 'credits' };
    state.credits -= cost;
    tw.level += 1;
    // بازسازی مدل با نشانگر سطح تازه
    const so = slotObjs[slotId];
    so.group.remove(tw.model);
    disposeObjectTree(tw.model);
    const model = buildTowerMesh(tw.type, tw.level);
    so.group.add(model.group);
    tw.model = model.group;
    tw.turret = model.turret;
    tw.muzzle = model.muzzle;
    tw.appear = 0;
    model.group.scale.setScalar(0.01);
    refreshTowerStats(tw);
    const p = new THREE.Vector3().copy(so.group.position);
    sparkGold.burst({ x: p.x, y: p.y + 1.2, z: p.z, n: 26, speed: 6, life: 0.6, size: 0.9, grow: 0.7, up: 0.4, spread: 1.2, drag: 1.4 });
    spawnFlash(new THREE.Vector3(p.x, p.y + 1.6, p.z), 0xffd166, 5.5, 0.4);
    spawnShock(new THREE.Vector3(p.x, p.y + 0.6, p.z), 0xffd166, 5.5, 0.5);
    if (sounds.defenseUpgrade) sounds.defenseUpgrade();
    updateSelectionVisual();
    emitSnapshot();
    return { ok: true, level: tw.level };
  }
  function sellTower(slotId) {
    const tw = towers.get(slotId);
    if (!tw) return { ok: false, reason: 'empty' };
    const refund = sellValue(tw.type, tw.level);
    state.credits += refund;
    const so = slotObjs[slotId];
    const p = new THREE.Vector3().copy(so.group.position);
    sparkCyan.burst({ x: p.x, y: p.y + 1, z: p.z, n: 16, speed: 4.5, life: 0.5, size: 0.8, grow: 0.5, up: 0.3, spread: 1.2, drag: 1.4 });
    spawnFlash(new THREE.Vector3(p.x, p.y + 1.3, p.z), 0x8fe6ff, 3.6, 0.3);
    if (sounds.defenseSell) sounds.defenseSell();
    removeTower(slotId);
    updateSelectionVisual();
    emitSnapshot();
    return { ok: true, refund };
  }

  function updateSelectionVisual() {
    const sid = state.selectedSlot;
    if (sid == null || !slotObjs[sid]) {
      selectRing.visible = false;
      rangeRing.visible = false;
      return;
    }
    const so = slotObjs[sid];
    selectRing.visible = true;
    selectRing.position.copy(so.group.position);
    selectRing.position.y += 0.55;
    const tw = towers.get(sid);
    if (tw) {
      rangeRing.visible = true;
      rangeRing.position.copy(so.group.position);
      rangeRing.scale.setScalar(tw.stats.range);
    } else {
      rangeRing.visible = false;
    }
  }

  /* ---------- دشمنان ---------- */
  function spawnEnemy(type, spawnIndex) {
    const et = ENEMY_TYPES[type];
    const wave = WAVES[Math.max(0, Math.min(TOTAL_WAVES - 1, state.waveNumber - 1))];
    const maxHp = Math.round(et.hp * wave.hpMul);
    const assets = enemyAssets[type];
    const group = new THREE.Group();
    const geo = assets.geos[spawnIndex % assets.geos.length];
    const mesh = new THREE.Mesh(geo, assets.mat);
    mesh.rotation.set(spawnIndex * 1.3, spawnIndex * 2.1, spawnIndex * 0.7);
    if (type === 'comet') mesh.scale.set(1, 1, 1.35);
    group.add(mesh);

    // هالهٔ درخشان
    let glow = null;
    if (type === 'comet') {
      glow = makeGlowSprite(glowTex, 0x8fe6ff, et.radius * 6.5, 0.5);
      group.add(glow);
      // دنبالهٔ دنباله‌دار
      const tail = makeGlowSprite(haloTex, 0x9fe6ff, et.radius * 10, 0.35);
      tail.position.set(0, 0, -et.radius * 3.4);
      tail.scale.set(et.radius * 3.2, et.radius * 6.5, 1);
      group.add(tail);
      glow.userData.tail = tail;
    } else if (type === 'giant') {
      glow = makeGlowSprite(glowTex, 0xff9a5c, et.radius * 5.5, 0.45);
      group.add(glow);
    } else if (type === 'metal') {
      glow = makeGlowSprite(glowTex, 0xffcf8a, et.radius * 4.2, 0.25);
      group.add(glow);
    }

    // نوار سلامت
    const bar = new THREE.Group();
    const barBg = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.26), new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false, toneMapped: false }));
    const barFill = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.16), new THREE.MeshBasicMaterial({ color: 0x5fe3a8, depthTest: false, depthWrite: false, toneMapped: false }));
    barFill.position.z = 0.01;
    bar.add(barBg, barFill);
    bar.position.y = et.radius * 1.3 + 1.0;
    bar.renderOrder = 20;
    group.add(bar);

    enemyRoot.add(group);
    const path = makeEnemyPath(state.waveNumber, spawnIndex);
    const p0 = pathPoint(path, 0);
    group.position.set(p0.x, p0.y, p0.z);
    const enemy = {
      type,
      group,
      mesh,
      glow,
      bar,
      barFill,
      barBg,
      hp: maxHp,
      maxHp,
      speed: et.speed,
      rate: pathSpeedRate(path, et.speed),
      reward: et.reward,
      damage: et.damage,
      radius: et.radius,
      path,
      u: 0,
      slowUntil: 0,
      slowFactor: 1,
      phase: spawnIndex * 1.4,
    };
    enemies.push(enemy);
    if (type === 'giant') {
      state.bossAlive = true;
      emitEvent({ type: 'boss' });
    }
    return enemy;
  }

  function removeEnemyAt(index) {
    const e = enemies[index];
    if (!e) return;
    enemyRoot.remove(e.group);
    disposeObjectTree(e.group);
    enemies.splice(index, 1);
  }

  function killEnemyAt(index, silent = false) {
    const e = enemies[index];
    if (!e) return;
    const p = e.group.position;
    if (!silent) {
      if (e.type === 'comet') {
        sparkCyan.burst({ x: p.x, y: p.y + 0.3, z: p.z, n: 34, speed: 10, life: 0.8, size: 1.05, grow: 0.9, up: 0, spread: 1.4, drag: 1.1 });
        sparkSmoke.burst({ x: p.x, y: p.y, z: p.z, n: 14, speed: 6, life: 0.6, size: 0.8, grow: 0.8, up: 0, spread: 1.3, drag: 1.2 });
        spawnFlash(p, 0x9fe6ff, e.radius * 5.5, 0.24);
        spawnShock(p, 0x8fe6ff, e.radius * 5.5, 0.38);
        if (sounds.defenseExplosion) sounds.defenseExplosion(0.6);
      } else {
        sparkGold.burst({ x: p.x, y: p.y, z: p.z, n: 30, speed: 11, life: 0.8, size: 1.15, grow: 0.95, up: 0, spread: 1.4, drag: 1.1 });
        spawnFlash(p, e.type === 'giant' ? 0xffb060 : 0xffd490, e.radius * 5.2, 0.26);
        spawnShock(p, e.type === 'giant' ? 0xff9a5c : 0xffc46a, e.radius * 5.8, 0.42);
        if (e.type === 'giant') {
          sparkEmber.burst({ x: p.x, y: p.y, z: p.z, n: 80, speed: 17, life: 1.3, size: 1.6, grow: 1.1, up: 0, spread: 1.5, drag: 0.9 });
          sparkSmoke.burst({ x: p.x, y: p.y, z: p.z, n: 40, speed: 9, life: 1.0, size: 1.2, grow: 1.2, up: 0, spread: 1.4, drag: 1.0 });
          spawnShock(p, 0xffe2a0, e.radius * 9, 0.7);
          spawnFlash(p, 0xfff0d0, e.radius * 8, 0.42);
          addShake(0.5);
          if (sounds.defenseExplosion) sounds.defenseExplosion(1.7);
        } else {
          sparkSmoke.burst({ x: p.x, y: p.y, z: p.z, n: 8, speed: 5, life: 0.5, size: 0.7, grow: 0.6, up: 0, spread: 1.3, drag: 1.2 });
          addShake(0.06);
          if (sounds.defenseExplosion) sounds.defenseExplosion(0.75);
        }
      }
    }
    state.credits += e.reward;
    state.score += killScore(e.type);
    state.kills += 1;
    if (e.type === 'giant') state.bossAlive = enemies.some((en, i) => i !== index && en.type === 'giant');
    removeEnemyAt(index);
  }

  function damageEnemyAt(index, rawDamage, hitPos, color = 0xffd166) {
    const e = enemies[index];
    if (!e) return;
    const dealt = damageAfterArmor(e.type, rawDamage);
    e.hp -= dealt;
    if (e.type === 'comet') {
      sparkCyan.burst({ x: hitPos.x, y: hitPos.y, z: hitPos.z, n: 5, speed: 5, life: 0.35, size: 0.7, grow: 0.5, up: 0.2, spread: 1.2, drag: 1.4 });
      spawnFlash(hitPos, 0x9fe6ff, 1.6, 0.12);
    } else {
      sparkGold.burst({ x: hitPos.x, y: hitPos.y, z: hitPos.z, n: 6, speed: 5, life: 0.4, size: 0.75, grow: 0.5, up: 0.2, spread: 1.2, drag: 1.4 });
      spawnFlash(hitPos, 0xffd490, 1.6, 0.12);
    }
    if (e.hp <= 0) killEnemyAt(index);
    void color;
  }

  function damageArea(center, radius, rawDamage) {
    let killed = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.group.position.distanceTo(center) <= radius + e.radius) {
        const before = enemies.length;
        damageEnemyAt(i, rawDamage, e.group.position);
        if (enemies.length < before) killed++;
      }
    }
    return killed;
  }

  /* ---------- موج‌ها ---------- */
  function startWave() {
    if (!state.started || state.waveState !== 'ready' || state.waveNumber > TOTAL_WAVES) return { ok: false };
    const queue = buildWaveQueue(state.waveNumber);
    state.waveQueue = queue;
    state.waveClock = 0;
    state.spawnCursor = 0;
    state.waveState = 'active';
    state.waveTotal = queue.length;
    state.bossAlive = queue.some((q) => q.type === 'giant');
    emitEvent({ type: 'wave-start', wave: state.waveNumber, total: queue.length, boss: state.bossAlive });
    emitSnapshot();
    return { ok: true };
  }

  function finishWave() {
    const waveNum = state.waveNumber;
    const wave = WAVES[waveNum - 1];
    state.credits += wave.reward;
    state.score += waveClearBonus(waveNum);
    if (waveNum >= TOTAL_WAVES) {
      state.waveState = 'won';
      state.score += state.earthHp * 40;
      emitEvent({ type: 'victory', wave: waveNum, score: Math.round(state.score), earthHp: state.earthHp, kills: state.kills });
    } else {
      state.waveState = 'ready';
      state.waveNumber = waveNum + 1;
      state.waveQueue = [];
      state.spawnCursor = 0;
      state.bossAlive = false;
      emitEvent({ type: 'wave-cleared', wave: waveNum, reward: wave.reward, nextWave: state.waveNumber });
    }
    emitSnapshot();
  }

  function earthHit(damage, pos) {
    state.earthHp -= damage;
    hitFlash = 1;
    const n = new THREE.Vector3().copy(pos).normalize().multiplyScalar(EARTH_RADIUS * 1.02);
    sparkEmber.burst({ x: n.x, y: n.y, z: n.z, n: 40, speed: 11, life: 0.9, size: 1.3, grow: 0.9, up: 0, spread: 1.5, drag: 1.0 });
    sparkGold.burst({ x: n.x, y: n.y, z: n.z, n: 24, speed: 8, life: 0.75, size: 1.05, grow: 0.8, up: 0, spread: 1.4, drag: 1.1 });
    spawnFlash(n, 0xff7a5c, 6.5, 0.4);
    spawnShock(n, 0xff8a6b, 8, 0.55);
    addShake(0.55);
    if (sounds.defenseHit) sounds.defenseHit();
    emitEvent({ type: 'earth-hit', damage, hp: Math.max(0, state.earthHp) });
    if (state.earthHp <= 0) {
      state.earthHp = 0;
      state.waveState = 'lost';
      emitEvent({ type: 'defeat', wave: state.waveNumber, score: Math.round(state.score), kills: state.kills });
    }
    emitSnapshot();
  }

  function resetGame() {
    // پاک‌سازی دشمنان، برج‌ها، موشک‌ها
    for (let i = enemies.length - 1; i >= 0; i--) removeEnemyAt(i);
    Array.from(towers.keys()).forEach((sid) => removeTower(sid));
    missiles.forEach((m) => { m.active = false; m.mesh.visible = false; });
    beams.forEach((b) => { b.life = 0; b.outer.visible = false; b.core.visible = false; });
    pulses.forEach((p) => { p.life = 0; p.mesh.visible = false; });
    flashes.forEach((f) => { f.life = 0; f.sp.visible = false; });
    shockwaves.forEach((w) => { w.life = 0; w.mesh.visible = false; });
    sparkGold.clear();
    sparkCyan.clear();
    sparkEmber.clear();
    sparkSmoke.clear();
    shake = 0;
    state.started = true;
    state.credits = START_CREDITS;
    state.earthHp = EARTH_MAX_HP;
    state.waveNumber = 1;
    state.waveState = 'ready';
    state.waveQueue = [];
    state.waveClock = 0;
    state.spawnCursor = 0;
    state.score = 0;
    state.kills = 0;
    state.speed = 1;
    state.simTime = 0;
    state.elapsed = 0;
    state.selectedSlot = null;
    state.waveTotal = 0;
    state.bossAlive = false;
    state.paused = false;
    hitFlash = 0;
    updateSelectionVisual();
    emitSnapshot();
  }

  /* ---------- انتخاب سکو با کلیک ---------- */
  const dom = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downPos = null;
  function onPointerDown(e) {
    downPos = { x: e.clientX, y: e.clientY };
    userTouched = true;
  }
  function onPointerUp(e) {
    if (!downPos) return;
    const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (moved > 6) return; // کشیدن دوربین
    const r = dom.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length) {
      const sid = hits[0].object.userData.slotId;
      state.selectedSlot = sid;
      updateSelectionVisual();
      emitEvent({ type: 'select-slot', slot: sid });
      emitSnapshot();
    } else if (state.selectedSlot != null) {
      state.selectedSlot = null;
      updateSelectionVisual();
      emitEvent({ type: 'select-slot', slot: null });
      emitSnapshot();
    }
  }
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointerup', onPointerUp);

  /* ---------- به‌روزرسانی برج‌ها ---------- */
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  function updateTowers(simDt) {
    for (const tw of towers.values()) {
      const so = slotObjs[tw.slotId];
      const towerPos = so.group.position;
      const s = tw.stats;
      tw.cooldown -= simDt;
      // چرخش برج گرانشی
      if (tw.type === 'gravity') {
        tw.turret.children.forEach((c) => {
          if (c.userData.spin) c.rotation.z += simDt * c.userData.spin;
        });
        tw.turret.rotation.y += simDt * 0.6;
      }
      if (tw.cooldown > 0) continue;
      // انتخاب هدف: دشمنی که نزدیک‌ترین به زمین (بیشترین u) در برد است
      let best = null;
      let bestScore = -1;
      for (const e of enemies) {
        const d = e.group.position.distanceTo(towerPos);
        if (d <= s.range + e.radius * 0.5) {
          const sc = e.u * 10 - d * 0.01 + (e.type === 'giant' ? 1.5 : 0);
          if (sc > bestScore) {
            bestScore = sc;
            best = e;
          }
        }
      }
      if (!best) continue;
      tw.cooldown = 1 / s.fireRate;
      const targetPos = best.group.position;
      // چرخش تورت به سمت هدف
      if (tw.type !== 'gravity') {
        const dx = targetPos.x - towerPos.x;
        const dz = targetPos.z - towerPos.z;
        tw.turret.rotation.y = Math.atan2(dx, dz);
        const dy = targetPos.y - (towerPos.y + 1.4);
        tw.turret.rotation.x = clamp(-Math.atan2(dy, Math.hypot(dx, dz)), -0.7, 0.7);
      }
      const muzzle = towerWorldMuzzle(tw);
      if (tw.type === 'laser' || tw.type === 'railgun') {
        const color = tw.type === 'laser' ? 0x6fd6ff : 0xffd166;
        const idx = enemies.indexOf(best);
        if (idx >= 0) {
          fireBeam(muzzle, targetPos, color, tw.type === 'laser' ? 0.065 : 0.16, tw.type === 'laser' ? 0.1 : 0.19);
          tw.recoil = 1;
          if (tw.type === 'railgun') {
            sparkGold.burst({ x: targetPos.x, y: targetPos.y, z: targetPos.z, n: 18, speed: 9, life: 0.55, size: 1.05, grow: 0.85, up: 0, spread: 1.3, drag: 1.2 });
            spawnFlash(muzzle, 0xffe2a0, 3.4, 0.2);
            spawnFlash(targetPos, 0xffd166, 3.2, 0.22);
            spawnShock(targetPos, 0xffd166, 4.8, 0.32);
            addShake(0.1);
            if (sounds.defenseRailgun) sounds.defenseRailgun();
          } else {
            spawnFlash(muzzle, 0x9fe8ff, 1.3, 0.1);
            if (sounds.defenseLaser) sounds.defenseLaser();
          }
          damageEnemyAt(idx, s.damage, targetPos);
        }
      } else if (tw.type === 'missile') {
        const m = missiles.find((x) => !x.active);
        if (m) {
          m.active = true;
          m.target = best;
          m.x = muzzle.x;
          m.y = muzzle.y;
          m.z = muzzle.z;
          m.speed = 42;
          m.damage = s.damage;
          m.splash = s.splash;
          m.life = 3.2;
          m.mesh.visible = true;
          m.mesh.position.set(m.x, m.y, m.z);
          spawnFlash(muzzle, 0xffb070, 2.2, 0.18);
          if (sounds.defenseMissile) sounds.defenseMissile();
        }
      } else if (tw.type === 'gravity') {
        firePulse(towerPos, s.range);
        if (sounds.defenseGravity) sounds.defenseGravity();
        // کندکردن و آسیب کم به همهٔ دشمنان در شعاع
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (e.group.position.distanceTo(towerPos) <= s.range + e.radius) {
            e.slowFactor = Math.min(e.slowUntil > state.simTime ? e.slowFactor : 1, s.slow);
            e.slowUntil = state.simTime + s.slowDur;
            damageEnemyAt(i, s.damage, e.group.position);
          }
        }
      }
    }
  }

  function updateMissiles(simDt) {
    for (const m of missiles) {
      if (!m.active) continue;
      m.life -= simDt;
      let tx;
      let ty;
      let tz;
      if (m.target && enemies.includes(m.target)) {
        tx = m.target.group.position.x;
        ty = m.target.group.position.y;
        tz = m.target.group.position.z;
      } else {
        // هدف منقرض شده: نزدیک‌ترین دشمن را بگیر، وگرنه مستقیم برو
        let near = null;
        let nd = 34;
        for (const e of enemies) {
          const d = Math.hypot(e.group.position.x - m.x, e.group.position.y - m.y, e.group.position.z - m.z);
          if (d < nd) { nd = d; near = e; }
        }
        if (near) {
          m.target = near;
        } else {
          m.active = false;
          m.mesh.visible = false;
          continue;
        }
        tx = m.target.group.position.x;
        ty = m.target.group.position.y;
        tz = m.target.group.position.z;
      }
      const dx = tx - m.x;
      const dy = ty - m.y;
      const dz = tz - m.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      if (dist < 1.6 || m.life <= 0) {
        // انفجار موشک: فلاش، شوک‌ویو، جرقه و دود
        tmpV.set(m.x, m.y, m.z);
        sparkGold.burst({ x: m.x, y: m.y, z: m.z, n: 30, speed: 11, life: 0.7, size: 1.15, grow: 0.9, up: 0, spread: 1.5, drag: 1.1 });
        sparkCyan.burst({ x: m.x, y: m.y, z: m.z, n: 14, speed: 7.5, life: 0.6, size: 0.9, grow: 0.8, up: 0, spread: 1.4, drag: 1.2 });
        sparkSmoke.burst({ x: m.x, y: m.y, z: m.z, n: 18, speed: 6, life: 0.7, size: 0.95, grow: 0.9, up: 0, spread: 1.4, drag: 1.2 });
        spawnFlash(tmpV, 0xffb060, 5.6, 0.28);
        spawnShock(tmpV, 0xff9a5c, Math.max(4, m.splash * 0.75), 0.45);
        addShake(0.14);
        if (sounds.defenseExplosion) sounds.defenseExplosion(1.0);
        damageArea(tmpV, m.splash, m.damage);
        m.active = false;
        m.mesh.visible = false;
        continue;
      }
      const v = m.speed * simDt;
      m.x += (dx / dist) * v;
      m.y += (dy / dist) * v;
      m.z += (dz / dist) * v;
      m.mesh.position.set(m.x, m.y, m.z);
      tmpV2.set(dx, dy, dz);
      m.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmpV2.clone().normalize());
      if (simDt > 0) {
        sparkSmoke.spawn({ x: m.x - (dx / dist) * 0.7, y: m.y - (dy / dist) * 0.7, z: m.z - (dz / dist) * 0.7, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 1.2, vz: (Math.random() - 0.5) * 1.2, life: 0.35, size: 0.75, grow: 0.8, drag: 1.5 });
      }
    }
  }

  function updateEnemies(simDt) {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const slowed = e.slowUntil > state.simTime ? e.slowFactor : 1;
      e.u += e.rate * simDt * slowed;
      e.phase += simDt;
      const p = pathPoint(e.path, e.u);
      e.group.position.set(p.x, p.y, p.z);
      e.mesh.rotation.x += simDt * 0.6;
      e.mesh.rotation.y += simDt * 0.85;
      if (e.type === 'comet') {
        e.mesh.rotation.z += simDt * 0.4;
        if (e.glow && e.glow.userData.tail) {
          // دنباله در جهت دورشدن از زمین (مخالف حرکت)
          const away = tmpV.set(p.x, p.y, p.z).normalize();
          e.glow.userData.tail.position.set(away.x * e.radius * 3.0, away.y * e.radius * 3.0, away.z * e.radius * 3.0);
        }
      }
      // نوار سلامت
      e.bar.quaternion.copy(camera.quaternion);
      const ratio = clamp(e.hp / e.maxHp, 0, 1);
      e.barFill.scale.x = Math.max(0.001, ratio);
      e.barFill.position.x = -0.95 * (1 - ratio);
      e.barFill.material.color.setHex(ratio > 0.55 ? 0x5fe3a8 : ratio > 0.25 ? 0xffd166 : 0xff6b7a);
      // برخورد با زمین
      if (e.u >= 1) {
        earthHit(e.damage, p);
        removeEnemyAt(i);
        if (state.waveState === 'lost') return;
      }
    }
  }

  function updateVisuals(dt, simDt) {
    state.time += dt;
    // زمین و ماه و سپر
    earthSpin.rotation.y += dt * 0.05;
    cloudMesh.rotation.y += dt * 0.007;
    moonPivot.rotation.y += dt * 0.035;
    moon.rotation.y += dt * 0.04;
    shieldMesh.rotation.y -= dt * 0.018;
    shieldMat.uniforms.uTime.value = state.time;
    shieldMat.uniforms.uHit.value = hitFlash;
    shieldMesh.scale.setScalar(1 + hitFlash * 0.025 + Math.sin(state.time * 1.1) * 0.004);
    // چشمک‌زدن حلقه‌های سکو
    slotObjs.forEach((so) => {
      const selected = state.selectedSlot === so.slot.id;
      const t = so.tower ? TOWER_TYPES[so.tower.type] : null;
      if (selected) {
        so.ringMat.color.setHex(0xffd166);
        so.ringMat.opacity = 0.95;
      } else if (t) {
        so.ringMat.color.set(t.color);
        so.ringMat.opacity = 0.65;
      } else {
        so.ringMat.color.setHex(0x6fd6ff);
        so.ringMat.opacity = 0.42 + Math.sin(state.time * 2 + so.phase) * 0.16;
      }
      so.group.position.y = so.baseY + Math.sin(state.time * 0.9 + so.phase) * 0.12;
      so.ring.rotation.z += dt * 0.15;
      so.ring2.rotation.z -= dt * 0.22;
      if (selected) {
        so.ring2Mat.color.setHex(0xffd166);
        so.ring2Mat.opacity = 0.7;
      } else {
        so.ring2Mat.color.set(t ? new THREE.Color(t.color) : new THREE.Color(0x6fd6ff));
        so.ring2Mat.opacity = 0.26 + Math.sin(state.time * 2.4 + so.phase) * 0.12;
      }
      for (let k = 0; k < so.beacons.length; k++) {
        const blink = 0.35 + 0.65 * Math.max(0, Math.sin(state.time * 2.6 + so.phase + k * 1.6));
        so.beacons[k].color.setHex(selected ? 0xffd166 : so.tower ? new THREE.Color(TOWER_TYPES[so.tower.type].color).getHex() : 0x7fe4ff);
        so.beacons[k].color.multiplyScalar(0.4 + blink);
      }
    });
    // انیمیشن ظهور و پس‌زنی برج‌ها
    towers.forEach((tw) => {
      if (tw.appear < 1) {
        tw.appear = Math.min(1, tw.appear + dt * 3.2);
        const e = 1 - Math.pow(1 - tw.appear, 3);
        const back = 1 + Math.sin(tw.appear * Math.PI) * 0.12;
        tw.model.scale.setScalar(Math.max(0.01, e * back));
      }
      if (tw.recoil > 0) {
        tw.recoil = Math.max(0, tw.recoil - dt * 6.5);
        const k = tw.recoil;
        if (tw.type === 'railgun') tw.turret.position.z = -0.42 * k;
        else if (tw.type === 'laser') tw.turret.position.z = -0.12 * k;
        else if (tw.type === 'missile') tw.turret.position.z = -0.16 * k;
      } else if (tw.turret.position.z !== 0) {
        tw.turret.position.z = 0;
      }
    });
    if (state.selectedSlot != null && slotObjs[state.selectedSlot]) {
      const so = slotObjs[state.selectedSlot];
      selectRing.position.copy(so.group.position);
      selectRing.position.y += 0.55;
      selectRing.scale.setScalar(1 + Math.sin(state.time * 3.4) * 0.05);
      selectRing.rotation.z += dt * 0.6;
      if (rangeRing.visible) {
        rangeRing.position.copy(so.group.position);
        rangeRing.position.y = so.group.position.y - 0.3;
        rangeRing.material.opacity = 0.28 + Math.sin(state.time * 2) * 0.07;
      }
    }
    hitFlash = Math.max(0, hitFlash - dt * 1.6);
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const running = state.started && !state.paused && state.waveState !== 'lost' && state.waveState !== 'won';
    const simDt = running ? dt * state.speed : 0;
    state.elapsed += simDt;
    state.simTime += simDt;

    if (running) {
      if (state.waveState === 'active') {
        state.waveClock += simDt;
        while (state.spawnCursor < state.waveQueue.length && state.waveQueue[state.spawnCursor].time <= state.waveClock) {
          const item = state.waveQueue[state.spawnCursor];
          spawnEnemy(item.type, state.spawnCursor);
          state.spawnCursor += 1;
        }
      }
      updateEnemies(simDt);
      if (state.waveState !== 'lost') {
        updateTowers(simDt);
        updateMissiles(simDt);
        if (state.waveState === 'active' && state.spawnCursor >= state.waveQueue.length && enemies.length === 0) {
          finishWave();
        }
      }
    } else {
      // انیمیشن پرواز موشک‌ها و پرتوها حتی در توقف
      updateMissiles(0);
    }

    // پرتوها
    for (const b of beams) {
      if (b.life > 0) {
        b.life -= dt;
        const k = Math.max(0, b.life / b.maxLife);
        b.outerMat.opacity = k * 0.62;
        b.coreMat.opacity = k * 0.95;
        if (b.life <= 0) {
          b.outer.visible = false;
          b.core.visible = false;
        }
      }
    }
    // موج‌های گرانشی
    for (const p of pulses) {
      if (p.life > 0) {
        p.life -= dt;
        const k = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(1 + k * p.maxR);
        p.mat.opacity = Math.max(0, (1 - k) * 0.55);
        if (p.life <= 0) p.mesh.visible = false;
      }
    }
    // فلاش‌ها
    for (const f of flashes) {
      if (f.life > 0) {
        f.life -= dt;
        const k = clamp(f.life / f.max, 0, 1);
        f.mat.opacity = k * 0.95;
        f.sp.scale.setScalar(f.size * (1.35 - k * 0.45));
        if (f.life <= 0) f.sp.visible = false;
      }
    }
    // شوک‌ویوها (روبه‌دوربین)
    for (const w of shockwaves) {
      if (w.life > 0) {
        w.life -= dt;
        const k = 1 - clamp(w.life / w.maxLife, 0, 1);
        w.mesh.quaternion.copy(camera.quaternion);
        w.mesh.scale.setScalar(0.4 + k * w.maxR);
        w.mat.opacity = Math.max(0, (1 - k) * (1 - k) * 0.85);
        if (w.life <= 0) w.mesh.visible = false;
      }
    }
    const pdt = dt * (state.speed > 1 && running ? 1.4 : 1);
    sparkGold.update(pdt);
    sparkCyan.update(pdt);
    sparkEmber.update(pdt);
    sparkSmoke.update(pdt);

    updateVisuals(dt, simDt);
    // چرخش آرام پس‌زمینه در حالت پیش از شروع
    if (!state.started && !userTouched) orbit.desired.theta += dt * 0.05;
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    if (fxPass) fxPass.uniforms.uTime.value = state.time;
    orbit.update(dt);
    // لرزش دوربین
    if (shake > 0.002) {
      const sAmp = shake * 0.55;
      camera.position.x += (Math.random() - 0.5) * sAmp;
      camera.position.y += (Math.random() - 0.5) * sAmp;
      camera.position.z += (Math.random() - 0.5) * sAmp;
      shake = Math.max(0, shake - dt * 2.6);
    }
    lensFlare.update(camera, sunPos, 0.92 + Math.sin(state.time * 0.8) * 0.06);
    skybox.rotation.y += dt * 0.0015;
    composer.render();
    raf = requestAnimationFrame(animate);

    snapshotClock += dt;
    if (snapshotClock > 0.12) {
      snapshotClock = 0;
      if (state.started) emitSnapshot();
    }
  }
  raf = requestAnimationFrame(animate);

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    applyFov();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const baseR = 58 * narrowFactor();
    if (Math.abs(orbit.desired.radius - baseR) < baseR * 0.5) orbit.set({ radius: baseR });
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  emitSnapshot();

  return {
    startGame() {
      resetGame();
      emitEvent({ type: 'started' });
    },
    startWave,
    buildTower,
    upgradeTower,
    sellTower,
    selectSlot(slotId) {
      state.selectedSlot = slotId != null && slotObjs[slotId] ? slotId : null;
      updateSelectionVisual();
      emitSnapshot();
    },
    setSpeed(v) {
      state.speed = v >= 2 ? 2 : 1;
      emitSnapshot();
    },
    setPaused(v) {
      state.paused = !!v;
      emitSnapshot();
    },
    resetView() {
      orbit.set({ theta: 0.62, phi: 1.06, radius: 58 * narrowFactor(), target: [0, 0, 0] });
    },
    getState() {
      return {
        ...snapshot(),
        enemies: enemies.map((e) => ({ type: e.type, hp: e.hp, maxHp: e.maxHp, u: e.u, x: e.group.position.x, y: e.group.position.y, z: e.group.position.z })),
        queueLeft: state.waveQueue.length - state.spawnCursor,
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      orbit.dispose();
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
