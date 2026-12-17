// صحنهٔ سه‌بعدی «بال‌های کیوان»: پرواز سوم‌شخص مداری دور کیوان با حلقه‌ها، دروازه‌های نورانی،
// غبار ستاره‌ای، شهاب‌سنگ‌ها و چرخهٔ روز و شب هنگام عبور از سایهٔ کیوان

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createStarfield,
  createMilkyWay,
  createNebula,
  createAtmosphereMaterial,
  disposeScene,
  disposeRenderer,
} from '../../engine/three.js';
import { makeParticleSystem, makeEnvironment } from '../../engine/particles.js';
import {
  makePlanetTexture,
  makeRingTexture,
  makeGlowTexture,
  makeHaloTexture,
  makeDotTexture,
} from '../../engine/textures.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32, gaussian } from '../../utils/noise.js';

const TAU = Math.PI * 2;
const R_ORBIT = 140;
const BASE_Y = 7;
const LIM_X = 15;
const LIM_Y_MIN = -8;
const LIM_Y_MAX = 7;
const GATE_RADIUS = 4.3;
const PASS_RADIUS = 3.85;
const UP = new THREE.Vector3(0, 1, 0);

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** حلقه با UV شعاعی (u از ۰ لبهٔ داخلی تا ۱ لبهٔ بیرونی) در صفحهٔ XZ */
function makeRadialRingGeometry(inner, outer, segments = 160) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
    uv.push(0, (i / segments) * 6, 1, (i / segments) * 6);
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

/* ============================================================
   ساخت صحنه
============================================================ */
export function createSaturnScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 2600);
  const renderer = createRenderer(container);
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.48,
    radius: 0.5,
    threshold: 0.82,
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const dotTex = makeDotTexture(32);
  const env = makeEnvironment(renderer, {
    top: '#070c24',
    horizon: '#c8a878',
    bottom: '#1a1420',
    sun: '#fff0d0',
  });

  /* ---------- جهت خورشید (ثابت در فضا) ---------- */
  const sunDir = new THREE.Vector3(0.8, 0.32, 0.5).normalize();
  const sunAz = Math.atan2(sunDir.z, sunDir.x);

  /* ---------- آسمان ---------- */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir },
      uDayK: { value: 1 },
    },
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
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 nightCol = vec3(0.002, 0.003, 0.011);
        vec3 dayCol = vec3(0.008, 0.013, 0.04);
        vec3 col = mix(nightCol, dayCol, uDayK);
        float sd = max(dot(dir, uSunDir), 0.0);
        // درخشش آفتابی اطراف خورشید
        col += vec3(1.0, 0.62, 0.3) * pow(sd, 6.0) * (0.08 + 0.12 * uDayK);
        col += vec3(0.9, 0.5, 0.35) * pow(sd, 24.0) * 0.28;
        // ته‌رنگ بنفش-آبی کهکشان
        col += vec3(0.016, 0.014, 0.045) * smoothstep(0.2, 0.9, dir.y) * (1.0 - 0.4 * uDayK);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const field = createStarfield({ count: 2400, rMin: 720, rMax: 1120, size: 2.3, opacity: 0.95, seed: 71 });
  scene.add(field.points);
  const milky = createMilkyWay({ count: 2600, rMin: 780, rMax: 1200, size: 1.9, opacity: 0.55, seed: 79, tilt: [1.05, 0.3, 0.5] });
  scene.add(milky.group);
  const nebula = createNebula({
    textures: { halo: haloTex },
    seed: 41,
    radius: 1000,
    configs: [
      { color: 0x4b4fd6, scale: 660, opacity: 0.07, pos: [-520, 300, -700] },
      { color: 0x1f8cc4, scale: 580, opacity: 0.06, pos: [620, 160, -600] },
      { color: 0xa03d8f, scale: 480, opacity: 0.045, pos: [120, 520, 720] },
    ],
  });
  scene.add(nebula);

  // خورشید دور (درخشش و قرص)
  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0xffd9a0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunGlow.scale.setScalar(120);
  sunGlow.position.copy(sunDir).multiplyScalar(1150);
  scene.add(sunGlow);
  const sunCore = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6df, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunCore.scale.setScalar(40);
  sunCore.position.copy(sunDir).multiplyScalar(1140);
  scene.add(sunCore);

  /* ---------- نورها ---------- */
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 3.0);
  sunLight.position.copy(sunDir).multiplyScalar(320);
  scene.add(sunLight);
  const hemi = new THREE.HemisphereLight(0x8fb0ff, 0x1a1420, 0.55);
  scene.add(hemi);
  const shipLight = new THREE.PointLight(0xffe0b0, 2.0, 26, 1.6);
  scene.add(shipLight);

  /* ---------- کیوان و حلقه‌ها ---------- */
  const saturnGroup = new THREE.Group();
  saturnGroup.rotation.x = 0.07;
  saturnGroup.rotation.z = 0.2;
  scene.add(saturnGroup);

  const saturnTex = makePlanetTexture('saturn');
  const SATURN_R = 36;
  const saturnMesh = new THREE.Mesh(
    new THREE.SphereGeometry(SATURN_R, 72, 48),
    new THREE.MeshStandardMaterial({ map: saturnTex, roughness: 0.96, metalness: 0.0, emissive: 0x1a1206, emissiveIntensity: 0.35 })
  );
  saturnGroup.add(saturnMesh);
  // هالهٔ جوی دور کیوان
  const saturnAtmo = new THREE.Mesh(
    new THREE.SphereGeometry(SATURN_R * 1.045, 48, 32),
    createAtmosphereMaterial(0xf0d2a0, 3.2, 0.65)
  );
  saturnAtmo.material.uniforms.uSunDir.value.copy(sunDir);
  saturnGroup.add(saturnAtmo);
  // هالهٔ جوی ملایم دور کیوان
  const saturnHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0xffd9a0, transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  saturnHalo.scale.setScalar(104);
  saturnGroup.add(saturnHalo);

  const ringTex = makeRingTexture();
  ringTex.wrapS = THREE.ClampToEdgeWrapping;
  ringTex.wrapT = THREE.RepeatWrapping;
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    color: 0xf0e0bd,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(makeRadialRingGeometry(52, 112, 200), ringMat);
  ringMesh.renderOrder = 1;
  saturnGroup.add(ringMesh);
  const ringMatOuter = new THREE.MeshBasicMaterial({
    map: ringTex,
    color: 0xcdb68e,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringOuter = new THREE.Mesh(makeRadialRingGeometry(112, 138, 200), ringMatOuter);
  ringOuter.renderOrder = 0;
  saturnGroup.add(ringOuter);

  // قمرهای کوچک کیوان
  const moons = [
    { r: 0.9, dist: 66, speed: 0.19, color: 0xd9b27a, phase: 0.8, tilt: 0.3 },
    { r: 0.65, dist: 88, speed: 0.13, color: 0xdfe8f2, phase: 2.6, tilt: -0.22 },
    { r: 1.25, dist: 122, speed: 0.085, color: 0xc7d2de, phase: 4.4, tilt: 0.12 },
  ].map((m) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(m.r, 20, 14),
      new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.9, metalness: 0.05 })
    );
    saturnGroup.add(mesh);
    return { ...m, mesh };
  });

  /* ---------- ذرات و یخ‌های حلقه ---------- */
  {
    const count = 6200;
    const rand = mulberry32(555);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const outerDust = i >= count * 0.72;
      let r;
      if (outerDust) {
        r = 112 + Math.pow(rand(), 0.8) * 44;
      } else {
        r = 52 + Math.pow(rand(), 0.85) * 60;
        // شکاف کاسینی
        if (r > 88 && r < 94) r += 6;
      }
      const a = rand() * TAU;
      const y = gaussian(rand) * (outerDust ? 2.6 : 0.55);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
      const tone = 0.62 + rand() * 0.38;
      const warm = rand();
      col[i * 3] = tone * (warm > 0.4 ? 1.0 : 0.82);
      col[i * 3 + 1] = tone * 0.94;
      col[i * 3 + 2] = tone * (warm > 0.7 ? 0.82 : 1.0);
      sizes[i] = outerDust ? 0.25 + Math.pow(rand(), 2) * 0.7 : 0.16 + Math.pow(rand(), 2.2) * 0.55;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.36,
      map: dotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      sizeAttenuation: true,
      alphaTest: 0.03,
      blending: THREE.AdditiveBlending,
    });
    const ringDust = new THREE.Points(geo, mat);
    ringDust.frustumCulled = false;
    saturnGroup.add(ringDust);
  }
  // تکه‌های یخ بزرگ‌تر در حلقه‌ها
  {
    const rand = mulberry32(808);
    const n = 90;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.55, metalness: 0.1, flatShading: true });
    const chunks = new THREE.InstancedMesh(geo, mat, n);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const r = 56 + rand() * 86;
      const a = rand() * TAU;
      const size = 0.25 + Math.pow(rand(), 2.2) * 1.6;
      p.set(Math.cos(a) * r, gaussian(rand) * 1.4, Math.sin(a) * r);
      e.set(rand() * 6, rand() * 6, rand() * 6);
      q.setFromEuler(e);
      s.set(size, size * (0.6 + rand() * 0.5), size);
      m4.compose(p, q, s);
      chunks.setMatrixAt(i, m4);
    }
    chunks.instanceMatrix.needsUpdate = true;
    saturnGroup.add(chunks);
  }

  /* ---------- سفینه ---------- */
  const ship = new THREE.Group();
  scene.add(ship);
  const wingLights = [];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.26, metalness: 0.68, envMap: env, envMapIntensity: 1.15 });
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x1a2133, roughness: 0.42, metalness: 0.62, envMap: env, envMapIntensity: 0.75 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: 0xe0aa3a, roughness: 0.28, metalness: 0.88, emissive: 0x5a3c08, emissiveIntensity: 0.4, envMap: env, envMapIntensity: 1.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a2030, roughness: 0.08, metalness: 0.7, emissive: 0x2f9fd0, emissiveIntensity: 0.55, envMap: env, envMapIntensity: 1.5 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.38, metalness: 0.72, envMap: env, envMapIntensity: 0.75 });

  {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.3, 14), hullMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0, 1.55);
    ship.add(nose);
    const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), hullMat);
    fuse.scale.set(0.92, 0.62, 2.0);
    fuse.position.set(0, 0, 0.1);
    ship.add(fuse);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12), glassMat);
    glass.scale.set(0.82, 0.62, 1.5);
    glass.position.set(0, 0.32, 0.55);
    ship.add(glass);
    // بال‌ها
    [-1, 1].forEach((sgn) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 1.05), hullMat);
      wing.position.set(sgn * 1.28, -0.02, -0.5);
      wing.rotation.y = sgn * 0.34;
      wing.rotation.z = sgn * 0.08;
      ship.add(wing);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.035, 0.18), goldTrim);
      stripe.position.set(sgn * 1.3, 0.045, -0.42);
      stripe.rotation.y = sgn * 0.34;
      stripe.rotation.z = sgn * 0.08;
      ship.add(stripe);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.62), hullDark);
      tip.position.set(sgn * 2.32, 0.16, -0.72);
      tip.rotation.z = sgn * -0.25;
      ship.add(tip);
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 1.0, 14), engineMat);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(sgn * 0.58, -0.05, -1.35);
      ship.add(engine);
      const nozzleGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 16),
        new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
      );
      nozzleGlow.position.set(sgn * 0.58, -0.05, -1.86);
      nozzleGlow.rotation.y = Math.PI;
      ship.add(nozzleGlow);
    });
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.85), hullDark);
    fin.position.set(0, 0.55, -0.75);
    fin.rotation.x = 0.32;
    ship.add(fin);
    const finTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.7), goldTrim);
    finTrim.position.set(0, 0.96, -0.86);
    finTrim.rotation.x = 0.32;
    ship.add(finTrim);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 1.0), hullDark);
    canopy.position.set(0, -0.26, 0.1);
    ship.add(canopy);
    // کپسول‌های ورودی کنار بال‌ها و آنتن دماغه
    [-1, 1].forEach((sgn) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.1), hullDark);
      pod.position.set(sgn * 1.46, -0.17, -0.22);
      pod.rotation.y = sgn * 0.2;
      ship.add(pod);
      const podRing = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.14), goldTrim);
      podRing.position.set(sgn * 1.52, -0.17, 0.12);
      podRing.rotation.y = sgn * 0.2;
      ship.add(podRing);
      const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: sgn < 0 ? 0xff5a6a : 0x6dff9a }));
      tipLight.position.set(sgn * 2.36, 0.24, -0.76);
      ship.add(tipLight);
      wingLights.push(tipLight);
    });
    const noseAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.72, 6), hullDark);
    noseAntenna.position.set(0, 0.3, 2.0);
    noseAntenna.rotation.x = -0.55;
    ship.add(noseAntenna);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldTrim);
    antennaTip.position.set(0, 0.49, 2.3);
    ship.add(antennaTip);
  }
  ship.scale.setScalar(1.36);

  // شعله‌های موتور
  const flames = [];
  [-0.58, 0.58].forEach((x) => {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.27, 2.6, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, -0.05, -3.15);
    ship.add(flame);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x7fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(x, -0.05, -2.1);
    glow.scale.setScalar(2.2);
    ship.add(glow);
    flames.push({ flame, glow });
  });

  /* ---------- ذرات دنبالهٔ موتور و برخوردها ---------- */
  const trailCyan = makeParticleSystem(scene, { count: 220, color: 0x7fe8ff, additive: true, alphaScale: 0.85, pointScale: 120, gravity: 0 });
  const trailGold = makeParticleSystem(scene, { count: 150, color: 0xffc46b, additive: true, alphaScale: 0.9, pointScale: 120, gravity: 0 });
  const sparksGold = makeParticleSystem(scene, { count: 170, color: 0xffd166, additive: true, alphaScale: 1, pointScale: 140, gravity: 2.6 });
  const iceSparks = makeParticleSystem(scene, { count: 170, color: 0xbfe8ff, additive: true, alphaScale: 1, pointScale: 140, gravity: 3.4 });

  /* ---------- اجسام مأموریت: دروازه‌ها، غبار ستاره‌ای، شهاب‌سنگ‌ها ---------- */
  const gateGeo = new THREE.TorusGeometry(GATE_RADIUS, 0.34, 10, 56);
  const orbGeo = new THREE.OctahedronGeometry(0.54, 0);
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x6a4408, emissive: 0xffc14d, emissiveIntensity: 1.85, roughness: 0.3, metalness: 0.25 });
  const astGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const rand = mulberry32(4242);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.82 + rand() * 0.36;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  })();
  const astMat = new THREE.MeshStandardMaterial({ color: 0x9a9088, roughness: 0.92, metalness: 0.05, flatShading: true, envMap: env, envMapIntensity: 0.35 });

  let gates = [];
  let orbs = [];
  let asteroids = [];
  let orbMesh = null;
  let astMesh = null;
  let gateGroup = null;
  let missionGoal = 1800;

  function pathPoint(s, ox, oy, out = new THREE.Vector3()) {
    const th = s / R_ORBIT;
    const c = Math.cos(th);
    const sn = Math.sin(th);
    const rr = R_ORBIT - ox;
    return out.set(c * rr, BASE_Y + oy, sn * rr);
  }
  function pathBasis(s, uOut, fOut) {
    const th = s / R_ORBIT;
    const c = Math.cos(th);
    const sn = Math.sin(th);
    uOut.set(c, 0, sn);
    fOut.set(-sn, 0, c);
  }

  function buildEntities(goal, seed) {
    // پاک‌سازی قبلی
    if (gateGroup) {
      scene.remove(gateGroup);
      gateGroup.traverse((o) => {
        if (o.geometry && o.geometry !== gateGeo) o.geometry.dispose();
        if (o.material && o.material !== orbMat && o.material !== astMat) o.material.dispose();
      });
    }
    if (orbMesh) {
      scene.remove(orbMesh);
      orbMesh.dispose();
    }
    if (astMesh) {
      scene.remove(astMesh);
      astMesh.dispose();
    }
    const rand = mulberry32(seed);
    gates = [];
    orbs = [];
    asteroids = [];

    // دروازه‌ها
    let sCur = 165;
    while (sCur < goal - 40) {
      const ox = (rand() * 2 - 1) * 10.8;
      const oy = clamp((rand() * 2 - 1) * 5.4, -6.4, 5.8);
      gates.push({ s: sCur, ox, oy, state: 0 });
      sCur += 52 + rand() * 24;
    }

    // غبار ستاره‌ای پیرامون مسیر ورودی هر دروازه
    gates.forEach((g) => {
      const n = 5;
      const startA = rand() * TAU;
      for (let k = 0; k < n; k++) {
        const phi = startA + k * 1.25;
        const os = g.s - 7 - k * 5.6;
        if (os < 70) continue;
        const ox = clamp(g.ox + Math.cos(phi) * 2.4, -15.2, 15.2);
        const oy = clamp(g.oy + Math.sin(phi) * 1.8, -7.6, 6.6);
        orbs.push({ s: os, ox, oy, taken: false });
      }
    });

    // شهاب‌سنگ‌ها (با حفظ یک مسیر امن نسبی میان مرکز دروازه‌ها)
    const gatePathAt = (s) => {
      let prev = { s: 0, ox: 0, oy: 0 };
      let next = null;
      for (let i = 0; i < gates.length; i++) {
        if (gates[i].s <= s) prev = gates[i];
        else { next = gates[i]; break; }
      }
      if (!next) return { ox: prev.ox, oy: prev.oy };
      const f = (s - prev.s) / Math.max(0.001, next.s - prev.s);
      return { ox: prev.ox + (next.ox - prev.ox) * f, oy: prev.oy + (next.oy - prev.oy) * f };
    };
    const astCount = Math.round((goal - 120) / 30);
    let guard = 0;
    while (asteroids.length < astCount && guard < astCount * 14) {
      guard++;
      const s = 85 + rand() * (goal - 130);
      const ox = (rand() * 2 - 1) * 17.5;
      const oy = -8.5 + rand() * 16.5;
      const r = 1.15 + Math.pow(rand(), 2) * 2.2;
      // مسیر امن میان دروازه‌ها را باز بگذار
      const gp = gatePathAt(s);
      if (Math.hypot(gp.ox - ox, gp.oy - oy) < r + 2.9) continue;
      if (asteroids.some((a) => Math.abs(a.s - s) < 7 && Math.hypot(a.ox - ox, a.oy - oy) < 5)) continue;
      asteroids.push({ s, ox, oy, r, taken: false, rot: [rand() * 6, rand() * 6, rand() * 6] });
    }

    // دروازه‌ها: مش‌ها
    gateGroup = new THREE.Group();
    gates.forEach((g) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0c3348,
        emissive: 0x2fd4ff,
        emissiveIntensity: 1.8,
        roughness: 0.35,
        metalness: 0.3,
      });
      const mesh = new THREE.Mesh(gateGeo, mat);
      const pos = pathPoint(g.s, g.ox, g.oy);
      const uTmp = new THREE.Vector3();
      const fTmp = new THREE.Vector3();
      pathBasis(g.s, uTmp, fTmp);
      mesh.position.copy(pos);
      mesh.lookAt(pos.x + fTmp.x, pos.y + fTmp.y, pos.z + fTmp.z);
      gateGroup.add(mesh);
      g.mesh = mesh;
      g.mat = mat;
      g.baseColor = new THREE.Color(0x2fd4ff);
    });
    scene.add(gateGroup);

    // غبار: InstancedMesh
    orbMesh = new THREE.InstancedMesh(orbGeo, orbMat, Math.max(1, orbs.length));
    {
      const m4 = new THREE.Matrix4();
      orbs.forEach((o, i) => {
        const p = pathPoint(o.s, o.ox, o.oy);
        m4.makeTranslation(p.x, p.y, p.z);
        orbMesh.setMatrixAt(i, m4);
      });
      orbMesh.instanceMatrix.needsUpdate = true;
      orbMesh.frustumCulled = false;
      scene.add(orbMesh);
    }
    // شهاب‌سنگ‌ها: InstancedMesh
    astMesh = new THREE.InstancedMesh(astGeo, astMat, Math.max(1, asteroids.length));
    {
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const sc = new THREE.Vector3();
      const col = new THREE.Color();
      const rr = mulberry32(seed + 5);
      asteroids.forEach((a, i) => {
        const p = pathPoint(a.s, a.ox, a.oy);
        e.set(a.rot[0], a.rot[1], a.rot[2]);
        q.setFromEuler(e);
        sc.set(a.r * (0.85 + rr() * 0.3), a.r * (0.75 + rr() * 0.35), a.r * (0.85 + rr() * 0.3));
        m4.compose(p, q, sc);
        astMesh.setMatrixAt(i, m4);
        const v = 0.52 + rr() * 0.22;
        col.setRGB(v * 1.02, v * 0.95, v * 0.88);
        astMesh.setColorAt(i, col);
      });
      astMesh.instanceMatrix.needsUpdate = true;
      if (astMesh.instanceColor) astMesh.instanceColor.needsUpdate = true;
      astMesh.frustumCulled = false;
      scene.add(astMesh);
    }
  }

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    running: false,
    s: 0,
    prevS: 0,
    speed: 34,
    ox: 0,
    oy: 0,
    vx: 0,
    vy: 0,
    energy: 1,
    boosting: false,
    shields: 3,
    chain: 1,
    invuln: 0,
    dayK: 1,
    gatesPassed: 0,
    gatesMissed: 0,
    orbsTaken: 0,
    shake: 0,
    hitFlash: 0,
    engineLevel: 0,
  };
  const input = { lateral: 0, vertical: 0, boost: false };

  const camPos = new THREE.Vector3(133, 14, 22);
  const camLook = new THREE.Vector3(140, 9, 0);
  const uTmp = new THREE.Vector3();
  const fTmp = new THREE.Vector3();
  const shipPos = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();
  const qBank = new THREE.Quaternion();
  const eulerTmp = new THREE.Euler();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const X_AXIS = new THREE.Vector3(1, 0, 0);

  function resetMission() {
    state.s = 0;
    state.prevS = 0;
    state.speed = 34;
    state.ox = 0;
    state.oy = 0;
    state.vx = 0;
    state.vy = 0;
    state.energy = 1;
    state.boosting = false;
    state.shields = 3;
    state.chain = 1;
    state.invuln = 0;
    state.gatesPassed = 0;
    state.gatesMissed = 0;
    state.orbsTaken = 0;
    state.shake = 0;
    state.hitFlash = 0;
    state.engineLevel = 0;
  }

  function updateShip(dt) {
    const st = state;
    const lat = clamp(input.lateral, -1, 1);
    const vert = clamp(input.vertical, -1, 1);
    // سرعت افقی/عمودی نرم
    st.vx = damp(st.vx, lat * 18.5, 9, dt);
    st.vy = damp(st.vy, vert * 12, 9, dt);
    st.ox = clamp(st.ox + st.vx * dt, -LIM_X, LIM_X);
    st.oy = clamp(st.oy + st.vy * dt, LIM_Y_MIN, LIM_Y_MAX);
    if (st.ox <= -LIM_X && st.vx < 0) st.vx = 0;
    if (st.ox >= LIM_X && st.vx > 0) st.vx = 0;
    if (st.oy <= LIM_Y_MIN && st.vy < 0) st.vy = 0;
    if (st.oy >= LIM_Y_MAX && st.vy > 0) st.vy = 0;

    const wantBoost = input.boost && st.energy > 0.02;
    if (wantBoost) st.energy = Math.max(0, st.energy - dt * 0.3);
    else st.energy = Math.min(1, st.energy + dt * 0.085);
    if (wantBoost && !st.boosting) sounds.boost();
    st.boosting = wantBoost;

    const targetSpeed = wantBoost ? 55 : 34;
    st.speed = damp(st.speed, targetSpeed, 2.6, dt);
    if (st.s >= missionGoal) {
      st.speed *= 0.9;
    } else {
      st.prevS = st.s;
      st.s = Math.min(missionGoal, st.s + st.speed * dt);
    }
    if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
    if (st.shake > 0.002) st.shake = damp(st.shake, 0, 7, dt);
  }

  function updateWorld(dt) {
    const st = state;
    const th = st.s / R_ORBIT;
    pathBasis(st.s, uTmp, fTmp);
    const rr = R_ORBIT - st.ox;
    shipPos.set(uTmp.x * rr, BASE_Y + st.oy, uTmp.z * rr);

    ship.position.copy(shipPos);
    // جهت سفینه: دماغه رو به جلو، کج‌شدن هنگام فرمان
    const bank = clamp(-st.vx * 0.026, -0.55, 0.55);
    const pitch = clamp(-st.vy * 0.028, -0.32, 0.32);
    qYaw.setFromAxisAngle(UP, -th);
    qPitch.setFromAxisAngle(X_AXIS, pitch);
    qBank.setFromAxisAngle(Z_AXIS, bank);
    ship.quaternion.copy(qYaw).multiply(qPitch).multiply(qBank);

    // شعله‌ها
    const throttleK = 0.75 + clamp((st.speed - 34) / 21, 0, 1) * 0.8;
    flames.forEach(({ flame, glow }, i) => {
      const flick = 0.85 + Math.sin(st.time * 40 + i * 2) * 0.1 + Math.random() * 0.08;
      flame.scale.set(1, 1, throttleK * flick * (st.boosting ? 1.55 : 1));
      flame.material.opacity = 0.7 + Math.random() * 0.25;
      flame.material.color.setHex(st.boosting ? 0xffc56b : 0x6fd6ff);
      glow.material.color.setHex(st.boosting ? 0xffc56b : 0x7fdcff);
      glow.scale.setScalar((1.9 + throttleK * 0.6) * (st.boosting ? 1.35 : 1));
      glow.material.opacity = 0.65 + Math.random() * 0.2;
    });

    // دنبالهٔ ذره‌ای موتور (فقط هنگام پرواز)
    if (dt > 0 && st.running) {
      for (let side = -1; side <= 1; side += 2) {
        tmpV.set(side * 0.79, -0.07, -2.66).applyQuaternion(ship.quaternion).add(shipPos);
        trailCyan.spawn({
          x: tmpV.x,
          y: tmpV.y,
          z: tmpV.z,
          vx: -fTmp.x * st.speed * 0.18 + (Math.random() - 0.5) * 1.4,
          vy: (Math.random() - 0.5) * 1.3,
          vz: -fTmp.z * st.speed * 0.18 + (Math.random() - 0.5) * 1.4,
          life: 0.4 + Math.random() * 0.25,
          size: (st.boosting ? 1.4 : 0.95) + Math.random() * 0.45,
          grow: st.boosting ? -0.6 : -0.5,
          drag: 0.8,
        });
        if (st.boosting) {
          trailGold.spawn({
            x: tmpV.x,
            y: tmpV.y,
            z: tmpV.z,
            vx: -fTmp.x * st.speed * 0.24 + (Math.random() - 0.5) * 2.2,
            vy: (Math.random() - 0.5) * 2.0,
            vz: -fTmp.z * st.speed * 0.24 + (Math.random() - 0.5) * 2.2,
            life: 0.3 + Math.random() * 0.2,
            size: 0.9 + Math.random() * 0.4,
            grow: -0.45,
            drag: 1.0,
          });
        }
      }
      // چشمک چراغ نوک بال‌ها
      for (let i = 0; i < wingLights.length; i++) {
        const k = 0.7 + 0.5 * Math.abs(Math.sin(st.time * 3.4 + i * Math.PI));
        wingLights[i].scale.setScalar(k);
      }
    }

    // چرخهٔ روز و شب بر اساس جایگاه سفینه دور کیوان
    const rel = ((th - sunAz) % TAU + TAU) % TAU;
    const sunDot = Math.cos(rel); // ۱ در سمت روز، −۱ پشت کیوان
    const dayK = smoothstep(-0.16, 0.26, sunDot);
    st.dayK = dayK;

    skyMat.uniforms.uDayK.value = dayK;
    sunLight.intensity = 3.0;
    hemi.intensity = 0.08 + 0.2 * dayK;
    hemi.color.setHex(0x8fb0ff).lerp(new THREE.Color(0x2a3c78), 1 - dayK);
    shipLight.intensity = 1.2 + (1 - dayK) * 2.2;
    shipLight.position.copy(shipPos).add(tmpV.copy(fTmp).multiplyScalar(-2.6)).add(tmpV2.set(0, 1.2, 0));
    renderer.toneMappingExposure = 0.8 + 0.2 * dayK;
    field.material.uniforms.uOpacity.value = 0.5 + 0.45 * (1 - dayK);
    milky.material.uniforms.uOpacity.value = 0.34 + 0.3 * (1 - dayK);
    ringMat.color.setScalar(0.62 + 0.38 * dayK);
    ringMat.color.multiply(new THREE.Color(0xf0e0bd));
    ringMatOuter.opacity = 0.16 + 0.12 * dayK;
    sunGlow.material.opacity = 0.3 + 0.16 * dayK;
    // کیوان آرام می‌چرخد و قمرها دور آن می‌گردند
    saturnMesh.rotation.y += dt * 0.012;
    moons.forEach((m) => {
      const a = m.phase + st.time * m.speed;
      m.mesh.position.set(Math.cos(a) * m.dist, Math.sin(a * 1.3) * 0.8, Math.sin(a) * m.dist);
    });

    // پالس دروازه‌ها
    gates.forEach((g) => {
      const near = Math.abs(g.s - st.s) < 140;
      if (!near) return;
      const pulse = 1.85 + Math.sin(st.time * 4 + g.s * 0.1) * 0.45;
      if (g.state === 0) {
        g.mat.emissiveIntensity = pulse;
      } else if (g.state === 1) {
        g.mat.emissive.setHex(0x4fe0a8);
        g.mat.color.setHex(0x0c3a2a);
        g.mat.emissiveIntensity = 2.4;
      } else {
        g.mat.emissive.setHex(0xff5a6b);
        g.mat.color.setHex(0x3a1018);
        g.mat.emissiveIntensity = 1.6;
      }
    });

    // ستاره‌های نورانی (غبار) کمی بچرخند
    orbMat.emissiveIntensity = 1.75 + Math.sin(st.time * 5) * 0.4;

    // برخورد و عبور
    if (st.running) checkEntities();
  }

  function checkEntities() {
    const st = state;
    const prev = st.prevS;
    const cur = st.s;

    // دروازه‌ها
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.state !== 0) continue;
      if (prev < g.s && cur >= g.s) {
        // جایگاه لحظهٔ عبور را تقریب می‌زنیم
        const f = (g.s - prev) / Math.max(0.0001, cur - prev);
        const oxAt = st.ox - st.vx * (1 - f) * 0.016;
        const oyAt = st.oy - st.vy * (1 - f) * 0.016;
        const d = Math.hypot(oxAt - g.ox, oyAt - g.oy);
        if (d <= PASS_RADIUS) {
          g.state = 1;
          if (g.mesh) {
            sparksGold.burst({ x: g.mesh.position.x, y: g.mesh.position.y, z: g.mesh.position.z, n: 30, speed: 9, life: 0.75, size: 1.05, grow: 0.9, up: 0, spread: 1.4, drag: 1.5 });
          }
          st.gatesPassed += 1;
          st.chain = Math.min(8, st.chain + 1);
          const gained = 100 * st.chain;
          sounds.gate(st.chain);
          if (callbacks.onGate) callbacks.onGate({ passed: true, chain: st.chain, gained, rings: d });
        } else {
          g.state = 2;
          st.gatesMissed += 1;
          st.chain = 1;
          sounds.missGate();
          if (callbacks.onGate) callbacks.onGate({ passed: false, chain: st.chain, gained: 0, rings: d });
        }
      }
    }

    // غبار ستاره‌ای
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (o.taken) continue;
      if (Math.abs(o.s - cur) > 9) continue;
      pathPoint(o.s, o.ox, o.oy, tmpV);
      if (tmpV.distanceToSquared(shipPos) < 2.9 * 2.9) {
        o.taken = true;
        st.orbsTaken += 1;
        sparksGold.burst({ x: tmpV.x, y: tmpV.y, z: tmpV.z, n: 14, speed: 5.5, life: 0.55, size: 0.95, grow: 0.8, up: 0.5, spread: 1.4, drag: 1.4 });
        if (orbMesh) {
          tmpV2.set(0, 0, 0);
          const m4 = new THREE.Matrix4().makeScale(0, 0, 0);
          orbMesh.setMatrixAt(i, m4);
          orbMesh.instanceMatrix.needsUpdate = true;
        }
        const gained = 20 * st.chain;
        sounds.orb(st.chain);
        if (callbacks.onOrb) callbacks.onOrb({ gained, chain: st.chain });
      }
    }

    // شهاب‌سنگ‌ها
    if (st.invuln <= 0) {
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        if (a.taken) continue;
        if (Math.abs(a.s - cur) > 12) continue;
        pathPoint(a.s, a.ox, a.oy, tmpV);
        const hitR = a.r + 1.55;
        if (tmpV.distanceToSquared(shipPos) < hitR * hitR) {
          a.taken = true;
          iceSparks.burst({ x: tmpV.x, y: tmpV.y, z: tmpV.z, n: 34, speed: 11, life: 0.85, size: 1.15, grow: 0.9, up: 0, spread: 1.4, drag: 1.2 });
          if (astMesh) {
            astMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
            astMesh.instanceMatrix.needsUpdate = true;
          }
          st.shields = Math.max(0, st.shields - 1);
          st.chain = 1;
          st.invuln = 1.8;
          st.shake = 1.3;
          st.hitFlash = 1;
          st.speed *= 0.55;
          sounds.hit();
          if (st.shields <= 0) {
            sounds.shieldDown();
            if (callbacks.onDestroyed) callbacks.onDestroyed();
          } else if (callbacks.onHit) {
            callbacks.onHit({ shieldsLeft: st.shields });
          }
          break;
        }
      }
    }
    if (st.s >= missionGoal && !st.goalReached) {
      st.goalReached = true;
      if (callbacks.onGoal) callbacks.onGoal();
    }
  }

  function updateCamera(dt) {
    const st = state;
    pathBasis(st.s, uTmp, fTmp);
    const dist = 15.6 + clamp((st.speed - 34) / 21, 0, 1) * 2.4;
    const desired = tmpV.copy(shipPos).addScaledVector(fTmp, -dist).addScaledVector(uTmp, 3.2);
    desired.y += 4.2 - st.oy * 0.22;
    const k = 1 - Math.exp(-6.2 * dt);
    camPos.x += (desired.x - camPos.x) * k;
    camPos.y += (desired.y - camPos.y) * k;
    camPos.z += (desired.z - camPos.z) * k;

    const lookTarget = tmpV2.copy(shipPos).addScaledVector(fTmp, 10.5).addScaledVector(uTmp, -2.4);
    lookTarget.y += 1.15;
    const k2 = 1 - Math.exp(-9 * dt);
    camLook.x += (lookTarget.x - camLook.x) * k2;
    camLook.y += (lookTarget.y - camLook.y) * k2;
    camLook.z += (lookTarget.z - camLook.z) * k2;

    camera.position.copy(camPos);
    if (st.shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * st.shake;
      camera.position.y += (Math.random() - 0.5) * st.shake;
    }
    camera.lookAt(camLook);
    // کجی ملایم دوربین هنگام فرمان
    camera.rotateZ(clamp(-st.vx * 0.011, -0.2, 0.2));

    const targetFov = st.boosting ? 73 : 62;
    camera.fov = damp(camera.fov, targetFov, 4.5, dt);
    camera.updateProjectionMatrix();
  }

  function nextGateInfo() {
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.state === 0 && g.s > state.s + 0.4) {
        return { dx: g.ox - state.ox, dy: g.oy - state.oy, dist: g.s - state.s };
      }
    }
    return null;
  }

  function emitSnapshot() {
    if (!callbacks.onSnapshot) return;
    const rel = ((state.s / R_ORBIT - sunAz) % TAU + TAU) % TAU;
    callbacks.onSnapshot({
      speed: state.speed,
      energy: state.energy,
      boosting: state.boosting,
      dayK: state.dayK,
      dayPhase: rel / TAU,
      progress: clamp(state.s / Math.max(1, missionGoal), 0, 1),
      gatesPassed: state.gatesPassed,
      gatesTotal: gates.length,
      gatesMissed: state.gatesMissed,
      orbsTaken: state.orbsTaken,
      orbsTotal: orbs.length,
      shields: state.shields,
      chain: state.chain,
      invuln: state.invuln,
      nextGate: nextGateInfo(),
    });
  }

  /* ---------- حلقه انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;
    if (state.running) {
      updateShip(dt);
      updateWorld(dt);
      updateEngine(clamp((state.speed - 20) / 36, 0, 1), state.boosting ? 1 : 0);
      if (callbacks.onTick) callbacks.onTick(dt);
    } else {
      // نمایش آرام صحنه در پس‌زمینهٔ مودال‌ها
      updateWorld(0);
    }
    if (state.invuln > 0) {
      ship.visible = Math.floor(state.time * 14) % 2 === 0;
    } else {
      ship.visible = true;
    }
    trailCyan.update(dt);
    trailGold.update(dt);
    sparksGold.update(dt);
    iceSparks.update(dt);
    updateCamera(dt);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    nebula.rotation.y += dt * 0.002;

    hudClock += dt;
    if (hudClock > 0.08) {
      hudClock = 0;
      emitSnapshot();
    }
    composer.render();
    raf = requestAnimationFrame(animate);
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

  buildEntities(1800, 101);
  resetMission();
  // جایگاه اولیهٔ سفینه و دوربین
  ship.position.set(R_ORBIT, BASE_Y, 0);
  ship.lookAt(R_ORBIT, BASE_Y, 10);
  camPos.set(R_ORBIT - 14, BASE_Y + 4.5, -2);
  camLook.set(R_ORBIT - 2, BASE_Y + 1, 8);
  updateWorld(0);
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    startMission({ goal = 1800, seed = 101 } = {}) {
      stopEngine();
      missionGoal = goal;
      buildEntities(goal, seed);
      state.goalReached = false;
      resetMission();
      state.running = true;
      const th0 = 0;
      pathBasis(0, uTmp, fTmp);
      shipPos.set(R_ORBIT, BASE_Y, 0);
      camPos.copy(shipPos).addScaledVector(fTmp, -15.6).addScaledVector(uTmp, 3.2);
      camPos.y += 4.2;
      camLook.copy(shipPos).addScaledVector(fTmp, 10.5).addScaledVector(uTmp, -2.4);
      camLook.y += 1.15;
      updateWorld(0.016);
      updateCamera(0.016);
      startEngine({ base: 70, range: 80, gain: 0.024 });
      emitSnapshot();
    },
    setRunning(v) {
      state.running = !!v;
      if (!state.running) updateEngine(0, 0);
    },
    setInput(next) {
      if (next.lateral !== undefined) input.lateral = next.lateral;
      if (next.vertical !== undefined) input.vertical = next.vertical;
      if (next.boost !== undefined) input.boost = next.boost;
    },
    stopEngine() {
      stopEngine();
    },
    getNextGate() {
      const n = nextGateInfo();
      return n ? { dx: n.dx, dy: n.dy, dist: n.dist, s: state.s + n.dist, ox: state.ox + n.dx, oy: state.oy + n.dy } : null;
    },
    getState() {
      return {
        s: state.s,
        speed: state.speed,
        ox: state.ox,
        oy: state.oy,
        shields: state.shields,
        chain: state.chain,
        gatesPassed: state.gatesPassed,
        gatesMissed: state.gatesMissed,
        orbsTaken: state.orbsTaken,
        goal: missionGoal,
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      stopEngine();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      env.dispose?.();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}

// جلوگیری از هشدار استفاده‌نشده
