// صحنهٔ سه‌بعدی بازی «سپر زمین» (Tower Defense فضایی):
// زمین واقع‌گرایانه، سکوهای دفاعی مداری، چهار نوع برج، سیارک‌ها و دنباله‌دارهای سه‌بعدی و امواج پی‌درپی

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
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeMoonTexture,
  makeGlowTexture,
  makeHaloTexture,
  makeDotTexture,
} from '../../engine/textures.js';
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

function makeRockTexture(kind) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const base = kind === 'metal' ? '#5a4d3e' : kind === 'comet' ? '#bfe4f6' : '#8d8274';
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const rand = mulberry32(kind === 'metal' ? 71 : kind === 'comet' ? 37 : 19);
  const n = kind === 'comet' ? 46 : 90;
  for (let i = 0; i < n; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * (kind === 'comet' ? 36 : 26);
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    if (kind === 'metal') {
      grad.addColorStop(0, rand() > 0.6 ? 'rgba(230,190,110,0.38)' : 'rgba(30,24,18,0.5)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (kind === 'comet') {
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(90,160,210,0.4)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(60,50,40,0.55)' : 'rgba(200,185,165,0.4)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  if (kind === 'metal') {
    g.strokeStyle = 'rgba(255,205,130,0.22)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(rand() * size, rand() * size);
      g.lineTo(rand() * size, rand() * size);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeAsteroidGeometry(radius, seed, bump = 0.24, detail = 2) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const rand = mulberry32(seed);
  const a = rand() * 5;
  const b = rand() * 5;
  const c = rand() * 5;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const k = 1 + Math.sin(nx * 4.1 + a) * bump * 0.5 + Math.sin(ny * 5.3 + b) * bump * 0.4 + Math.sin(nz * 3.7 + c) * bump * 0.55;
    pos.setXYZ(i, nx * radius * k, ny * radius * k * 0.92, nz * radius * k);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createDefenseScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(46, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 700);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.68,
    radius: 0.56,
    threshold: 0.76,
    vignette: 0.28,
    grain: 0.022,
    chroma: 0.0009,
  });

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
    radius: 58 * narrowFactor(),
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
  const moonTex = makeMoonTexture();

  /* ---------- نورپردازی و پس‌زمینه ---------- */
  scene.add(new THREE.AmbientLight(0x7f93cc, 0.58));
  const sunDir = new THREE.Vector3(-0.62, 0.34, -0.7).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 2.3);
  sunLight.position.copy(sunDir).multiplyScalar(90);
  scene.add(sunLight);
  const rim = new THREE.DirectionalLight(0x4f7dff, 0.65);
  rim.position.set(7, -3, 8);
  scene.add(rim);
  const sunSprite = makeGlowSprite(haloTex, 0xffe2a8, 34, 0.85);
  sunSprite.position.copy(sunDir).multiplyScalar(150);
  scene.add(sunSprite);

  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(2100 * Math.max(0.5, tier.stars)),
    rMin: 150,
    rMax: 300,
    size: 2.0,
    opacity: 0.9,
    seed: 151,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(1500 * Math.max(0.5, tier.stars)),
    rMin: 170,
    rMax: 310,
    size: 1.6,
    opacity: 0.42,
    seed: 153,
    tilt: [0.95, 0.4, 0.55],
  });
  sky.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 210, seed: 59 });
  scene.add(nebula);
  // کمربند سیارک‌های دوردست (پس‌زمینه)
  {
    const N = Math.round(700 * Math.max(0.5, tier.stars));
    const pos = new Float32Array(N * 3);
    const rand = mulberry32(991);
    for (let i = 0; i < N; i++) {
      const a = rand() * TAU;
      const r = 80 + rand() * 30;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (rand() - 0.5) * 10;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const belt = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, color: 0x9b8f7e, size: 0.8, transparent: true, opacity: 0.5, depthWrite: false }));
    scene.add(belt);
  }

  /* ---------- زمین ---------- */
  const earthGroup = new THREE.Group();
  scene.add(earthGroup);
  const earthTilt = new THREE.Group();
  earthTilt.rotation.z = degToRad(23.44);
  earthGroup.add(earthTilt);
  const earthSpin = new THREE.Group();
  earthTilt.add(earthSpin);
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    sunDirection: [sunDir.x, sunDir.y, sunDir.z],
    nightBoost: 1.55,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 72, 52), earthMat);
  earthSpin.add(earthMesh);
  const cloudMat = createCloudMaterial(earthTex.cloudMap, [sunDir.x, sunDir.y, sunDir.z], 0.9);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.012, 64, 44), cloudMat);
  cloudMesh.material.depthWrite = false;
  earthSpin.add(cloudMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.9);
  atmoMat.uniforms.uSunDir.value.copy(sunDir);
  earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.055, 56, 36), atmoMat));
  const earthGlow = makeGlowSprite(haloTex, 0x3f8cff, EARTH_RADIUS * 4.2, 0.22);
  earthGroup.add(earthGlow);
  // سپر انرژی دفاعی زمین (نمایشی)
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(EARTH_RADIUS * 1.28, 2),
    new THREE.MeshBasicMaterial({ color: 0x6fd6ff, wireframe: true, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  scene.add(shieldMesh);

  // ماه
  const moonPivot = new THREE.Group();
  moonPivot.rotation.x = degToRad(18);
  scene.add(moonPivot);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 32, 24),
    new THREE.MeshStandardMaterial({ map: moonTex, roughness: 0.96, metalness: 0, emissive: 0x0e1424, emissiveIntensity: 0.35 })
  );
  moon.position.set(44, 0, 0);
  moonPivot.add(moon);

  /* ---------- ذرات انفجار ---------- */
  const sparkGold = makeParticleSystem(scene, { count: 200, color: 0xffc46a, additive: true, pointScale: 260 });
  const sparkCyan = makeParticleSystem(scene, { count: 200, color: 0x8fe6ff, additive: true, pointScale: 260 });
  const sparkEmber = makeParticleSystem(scene, { count: 160, color: 0xff7a4a, additive: true, pointScale: 240 });

  /* ---------- سکوهای دفاعی و برج‌ها ---------- */
  const slotRoot = new THREE.Group();
  scene.add(slotRoot);
  const slotObjs = [];
  const hitMeshes = [];
  const ringGeo = new THREE.TorusGeometry(2.45, 0.085, 8, 40);
  const padGeo = new THREE.CylinderGeometry(2.25, 2.6, 0.5, 6);
  const strutGeo = new THREE.BoxGeometry(0.16, 1.5, 0.16);
  SLOTS.forEach((slot) => {
    const p = slotPosition(slot);
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = -slot.angle;
    const pad = new THREE.Mesh(
      padGeo,
      new THREE.MeshStandardMaterial({ color: 0x1b2746, roughness: 0.42, metalness: 0.72, emissive: 0x0a1428, emissiveIntensity: 0.4 })
    );
    pad.rotation.y = Math.PI / 6;
    g.add(pad);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.36;
    g.add(ring);
    // پایه و دیش کوچک
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0x2a3a60, roughness: 0.4, metalness: 0.8 }));
    core.position.y = 0.55;
    g.add(core);
    [-1, 1].forEach((sx) => {
      const strut = new THREE.Mesh(strutGeo, new THREE.MeshStandardMaterial({ color: 0x33405f, roughness: 0.5, metalness: 0.7 }));
      strut.position.set(sx * 1.15, -1.05, 0);
      strut.rotation.z = sx * 0.35;
      g.add(strut);
    });
    // نقطهٔ برخورد نامرئی برای کلیک
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(3.6, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    hit.position.y = 0.7;
    hit.userData.slotId = slot.id;
    g.add(hit);
    hitMeshes.push(hit);
    slotRoot.add(g);
    slotObjs.push({ slot, group: g, ring, ringMat, pad, core, baseY: p.y, phase: slot.id * 1.7, tower: null });
  });

  // نشانگر انتخاب سکو (حلقهٔ طلایی)
  const selectRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.9, 0.1, 8, 44),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  selectRing.rotation.x = Math.PI / 2;
  selectRing.visible = false;
  scene.add(selectRing);
  // نشانگر محدودهٔ برد برج انتخاب‌شده
  const rangeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.985, 1, 72),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  rangeRing.rotation.x = -Math.PI / 2;
  rangeRing.visible = false;
  scene.add(rangeRing);

  /* ---------- ساخت مدل برج‌ها ---------- */
  const metalDark = new THREE.MeshStandardMaterial({ color: 0x2b3654, roughness: 0.34, metalness: 0.85 });
  const metalMid = new THREE.MeshStandardMaterial({ color: 0x4b5a80, roughness: 0.38, metalness: 0.8 });
  function buildTowerMesh(type, level = 1) {
    const t = TOWER_TYPES[type];
    const accent = new THREE.MeshStandardMaterial({
      color: new THREE.Color(t.color),
      emissive: new THREE.Color(t.color),
      emissiveIntensity: 1.15 + (level - 1) * 0.35,
      roughness: 0.3,
      metalness: 0.4,
    });
    const g = new THREE.Group();
    g.position.y = 0.82;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.62, 12), metalDark);
    g.add(base);
    const turret = new THREE.Group();
    turret.position.y = 0.6;
    g.add(turret);
    const muzzle = new THREE.Object3D();
    if (type === 'laser') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 1.5), metalMid);
      body.position.y = 0.35;
      turret.add(body);
      [-0.38, 0.38].forEach((x) => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.9, 10), accent);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(x, 0.42, 1.35);
        turret.add(barrel);
        const tip = makeGlowSprite(glowTex, t.color, 1.1, 0.8);
        tip.position.set(x, 0.42, 2.32);
        turret.add(tip);
      });
      const scope = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), accent);
      scope.position.set(0, 0.9, -0.2);
      turret.add(scope);
      muzzle.position.set(0, 0.42, 2.4);
      turret.add(muzzle);
    } else if (type === 'railgun') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 1.6), metalMid);
      body.position.y = 0.34;
      turret.add(body);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 3.4), metalDark);
      barrel.position.set(0, 0.46, 2.05);
      turret.add(barrel);
      [-0.26, 0.26].forEach((x) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 3.2), accent);
        rail.position.set(x, 0.46, 2.0);
        turret.add(rail);
      });
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 6, 18), accent);
        coil.position.set(0, 0.46, 1.0 + i * 0.85);
        turret.add(coil);
      }
      muzzle.position.set(0, 0.46, 3.8);
      turret.add(muzzle);
    } else if (type === 'missile') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.55), metalMid);
      body.position.y = 0.45;
      turret.add(body);
      for (let ix = -1; ix <= 1; ix += 2) {
        for (let iy = 0; iy < 2; iy++) {
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.2, 12, 1, true), metalDark);
          tube.rotation.x = Math.PI / 2;
          tube.position.set(ix * 0.42, 0.24 + iy * 0.44, 0.35);
          turret.add(tube);
          const cap = new THREE.Mesh(new THREE.CircleGeometry(0.21, 12), accent);
          cap.position.set(ix * 0.42, 0.24 + iy * 0.44, 0.94);
          turret.add(cap);
        }
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), metalDark);
      mast.position.set(0.72, 1.25, -0.45);
      turret.add(mast);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10, 0, TAU, 0, Math.PI / 2), accent);
      dish.position.set(0.72, 1.75, -0.45);
      dish.rotation.x = 0.9;
      turret.add(dish);
      muzzle.position.set(0, 0.46, 1.05);
      turret.add(muzzle);
    } else {
      // تلهٔ گرانشی
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 16), accent);
      core.position.y = 0.7;
      turret.add(core);
      [1.15, 1.75].forEach((r, i) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.075, 8, 40), accent);
        ring.position.y = 0.7;
        ring.rotation.x = Math.PI / 2 + (i ? 0.5 : 0.15);
        ring.rotation.z = i ? 0.3 : 0;
        ring.userData.spin = i ? -1.2 : 1.6;
        turret.add(ring);
      });
      const gr = makeGlowSprite(glowTex, t.color, 3.4, 0.5);
      gr.position.y = 0.7;
      turret.add(gr);
      muzzle.position.set(0, 0.8, 0);
      turret.add(muzzle);
    }
    // نشانگر سطح ارتقا: حلقه‌های دور پایه
    for (let i = 0; i < level - 1; i++) {
      const lvRing = new THREE.Mesh(new THREE.TorusGeometry(1.3 + i * 0.18, 0.055, 6, 28), accent);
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

  // هندسه و متریال مشترک دشمنان
  const enemyAssets = {};
  ['rock', 'comet', 'metal', 'giant'].forEach((type) => {
    const et = ENEMY_TYPES[type];
    const tex = makeRockTexture(type);
    if (type !== 'comet') {
      tex.repeat.set(2, 2);
    }
    const mat =
      type === 'metal'
        ? new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.42, metalness: 0.72, emissive: 0x1a1408, emissiveIntensity: 0.5, flatShading: true })
        : type === 'comet'
          ? new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.28, metalness: 0.1, emissive: 0x2a6d94, emissiveIntensity: 0.85, flatShading: true })
          : new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.95, metalness: 0.02, emissive: 0x0a0806, emissiveIntensity: 0.3, flatShading: true });
    const geos = [
      makeAsteroidGeometry(et.radius, 11 + type.length * 7, 0.26, type === 'giant' ? 3 : 2),
      makeAsteroidGeometry(et.radius, 23 + type.length * 5, 0.3, type === 'giant' ? 3 : 2),
      makeAsteroidGeometry(et.radius, 37 + type.length * 3, 0.22, type === 'giant' ? 3 : 2),
    ];
    enemyAssets[type] = { mat, geos, barBg: null };
  });

  /* ---------- استخر پرتوها، موشک‌ها و موج گرانشی ---------- */
  const beams = [];
  const beamGeoCyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(beamGeoCyl, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    beams.push({ mesh, mat, life: 0, maxLife: 0.12 });
  }
  function fireBeam(from, to, color, thickness = 0.07, life = 0.12) {
    let b = beams.find((x) => x.life <= 0) || beams[0];
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len < 0.01) return;
    b.mesh.position.copy(from).addScaledVector(dir, 0.5);
    b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    b.mesh.scale.set(thickness, len, thickness);
    b.mesh.visible = true;
    b.mat.color.set(color);
    b.mat.opacity = 0.95;
    b.life = life;
    b.maxLife = life;
  }

  const missiles = [];
  const missileGeo = new THREE.ConeGeometry(0.22, 0.9, 8);
  missileGeo.rotateX(Math.PI / 2);
  const missileMat = new THREE.MeshBasicMaterial({ color: 0xffc48a, toneMapped: false });
  for (let i = 0; i < 16; i++) {
    const mesh = new THREE.Mesh(missileGeo, missileMat);
    const glow = makeGlowSprite(glowTex, 0xff9a5c, 1.7, 0.7);
    mesh.add(glow);
    mesh.visible = false;
    scene.add(mesh);
    missiles.push({ mesh, active: false, target: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 44, damage: 0, splash: 0, life: 0 });
  }

  const pulses = [];
  const pulseGeo = new THREE.RingGeometry(0.9, 1, 64);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(pulseGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    pulses.push({ mesh, mat, life: 0, maxLife: 0.6, maxR: 30 });
  }
  function firePulse(pos, range) {
    let p = pulses.find((x) => x.life <= 0) || pulses[0];
    p.mesh.position.copy(pos);
    p.mesh.position.y -= 0.6;
    p.mesh.scale.setScalar(1);
    p.mesh.visible = true;
    p.mat.color.set(0xa78bfa);
    p.mat.opacity = 0.55;
    p.life = p.maxLife;
    p.maxR = range;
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
    };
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
    sparkCyan.burst({ x: p.x, y: p.y + 1, z: p.z, n: 18, speed: 5, life: 0.5, size: 0.8, grow: 0.6, up: 0.5, spread: 1.2, drag: 1.5 });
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
    refreshTowerStats(tw);
    const p = new THREE.Vector3().copy(so.group.position);
    sparkGold.burst({ x: p.x, y: p.y + 1.2, z: p.z, n: 20, speed: 5.5, life: 0.55, size: 0.85, grow: 0.7, up: 0.4, spread: 1.2, drag: 1.4 });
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
    sparkCyan.burst({ x: p.x, y: p.y + 1, z: p.z, n: 14, speed: 4, life: 0.45, size: 0.75, grow: 0.5, up: 0.3, spread: 1.2, drag: 1.4 });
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
        sparkCyan.burst({ x: p.x, y: p.y, z: p.z, n: 24, speed: 9, life: 0.7, size: 1.0, grow: 0.9, up: 0, spread: 1.4, drag: 1.1 });
      } else {
        sparkGold.burst({ x: p.x, y: p.y, z: p.z, n: 26, speed: 10, life: 0.75, size: 1.1, grow: 0.95, up: 0, spread: 1.4, drag: 1.1 });
        if (e.type === 'giant') sparkEmber.burst({ x: p.x, y: p.y, z: p.z, n: 60, speed: 16, life: 1.2, size: 1.5, grow: 1.1, up: 0, spread: 1.5, drag: 0.9 });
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
    if (e.type === 'comet') sparkCyan.burst({ x: hitPos.x, y: hitPos.y, z: hitPos.z, n: 5, speed: 5, life: 0.35, size: 0.7, grow: 0.5, up: 0.2, spread: 1.2, drag: 1.4 });
    else sparkGold.burst({ x: hitPos.x, y: hitPos.y, z: hitPos.z, n: 6, speed: 5, life: 0.4, size: 0.75, grow: 0.5, up: 0.2, spread: 1.2, drag: 1.4 });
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
    sparkEmber.burst({ x: n.x, y: n.y, z: n.z, n: 34, speed: 10, life: 0.85, size: 1.25, grow: 0.9, up: 0, spread: 1.5, drag: 1.0 });
    sparkGold.burst({ x: n.x, y: n.y, z: n.z, n: 20, speed: 7, life: 0.7, size: 1.0, grow: 0.8, up: 0, spread: 1.4, drag: 1.1 });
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
    beams.forEach((b) => { b.life = 0; b.mesh.visible = false; });
    pulses.forEach((p) => { p.life = 0; p.mesh.visible = false; });
    sparkGold.clear();
    sparkCyan.clear();
    sparkEmber.clear();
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
          fireBeam(muzzle, targetPos, color, tw.type === 'laser' ? 0.075 : 0.17, tw.type === 'laser' ? 0.11 : 0.2);
          if (tw.type === 'railgun') {
            sparkGold.burst({ x: targetPos.x, y: targetPos.y, z: targetPos.z, n: 14, speed: 8, life: 0.5, size: 1.0, grow: 0.8, up: 0, spread: 1.3, drag: 1.2 });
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
        }
      } else if (tw.type === 'gravity') {
        firePulse(towerPos, s.range);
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
        // انفجار موشک
        tmpV.set(m.x, m.y, m.z);
        sparkGold.burst({ x: m.x, y: m.y, z: m.z, n: 24, speed: 10, life: 0.65, size: 1.1, grow: 0.9, up: 0, spread: 1.5, drag: 1.1 });
        sparkCyan.burst({ x: m.x, y: m.y, z: m.z, n: 12, speed: 7, life: 0.55, size: 0.9, grow: 0.8, up: 0, spread: 1.4, drag: 1.2 });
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
    earthSpin.rotation.y += dt * 0.045;
    cloudMesh.rotation.y += dt * 0.006;
    moonPivot.rotation.y += dt * 0.035;
    shieldMesh.rotation.y -= dt * 0.02;
    shieldMesh.material.opacity = 0.055 + Math.sin(state.time * 1.3) * 0.02 + hitFlash * 0.22;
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
        b.mat.opacity = Math.max(0, (b.life / b.maxLife) * 0.95);
        if (b.life <= 0) b.mesh.visible = false;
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
    sparkGold.update(dt * (state.speed > 1 && running ? 1.4 : 1));
    sparkCyan.update(dt * (state.speed > 1 && running ? 1.4 : 1));
    sparkEmber.update(dt * (state.speed > 1 && running ? 1.4 : 1));

    updateVisuals(dt, simDt);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    if (fxPass) fxPass.uniforms.uTime.value = state.time;
    orbit.update(dt);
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
      disposeRenderer(renderer);
    },
  };
}
