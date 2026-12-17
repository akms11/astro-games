// صحنهٔ سه‌بعدی «ماه‌نورد»: سطح ماه با دهانه‌ها و تپه‌ها، ماه‌نورد سوم‌شخص، کریستال‌های یخی،
// چرخهٔ شب و روز با خورشید متحرک، زمین در آسمان، چراغ‌های جلوی خودرو در شب و افکت‌های ذره‌ای

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createEarthMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  disposeScene,
  disposeRenderer,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeGlowTexture,
  makeHaloTexture,
} from '../../engine/textures.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32, gaussian } from '../../utils/noise.js';

const TAU = Math.PI * 2;
const DAY_LENGTH = 110; // ثانیه برای یک چرخهٔ کامل شبانه‌روز
const TOTAL_CRYSTALS = 24;
const BOUND_R = 101;
const UP = new THREE.Vector3(0, 1, 0);

/* ============================================================
   ارتفاع‌سنج رویه‌ای سطح ماه
============================================================ */
const CRATERS = [
  { x: 26, z: -18, r: 10, d: 2.3 },
  { x: -34, z: 22, r: 14, d: 3.0 },
  { x: 12, z: 44, r: 8, d: 1.8 },
  { x: -18, z: -46, r: 11, d: 2.5 },
  { x: 58, z: 30, r: 16, d: 3.3 },
  { x: -64, z: -24, r: 13, d: 2.7 },
  { x: 44, z: -62, r: 9, d: 2.0 },
  { x: -44, z: 66, r: 12, d: 2.4 },
  { x: 0, z: -10, r: 4.6, d: 0.85 },
  { x: 78, z: -30, r: 10, d: 2.1 },
  { x: -82, z: 44, r: 11, d: 2.3 },
  { x: 30, z: 84, r: 9, d: 1.9 },
  { x: -20, z: -86, r: 10, d: 2.2 },
  { x: 86, z: 62, r: 8, d: 1.7 },
];

export function terrainHeight(x, z) {
  let h =
    Math.sin(x * 0.045) * 1.25 +
    Math.cos(z * 0.05) * 1.1 +
    Math.sin((x + z) * 0.028) * 1.9 +
    Math.cos((x - z) * 0.037) * 0.9;
  h += Math.sin(x * 0.11 + 1.3) * 0.45 + Math.cos(z * 0.13 + 0.4) * 0.4;
  h += Math.sin(x * 0.23) * Math.cos(z * 0.19) * 0.12;
  for (let i = 0; i < CRATERS.length; i++) {
    const c = CRATERS[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < c.r * 1.4) {
      const t = d / c.r;
      const bowl = t < 1 ? -c.d * Math.pow(1 - t * t, 1.6) : 0;
      const rim = c.d * 0.34 * Math.exp(-Math.pow((t - 1) / 0.22, 2));
      h += bowl + rim;
    }
  }
  const r = Math.hypot(x, z);
  if (r > 96) {
    // حلقهٔ کوه‌های پیرامونی با ارتفاع محدود (بدون قله‌های غول‌آسا در گوشه‌ها)
    const k = clamp((r - 96) / 26, 0, 1);
    const prof = k * k * (3 - 2 * k);
    const az = Math.atan2(z, x);
    const vary = 14 + Math.sin(az * 5 + 0.7) * 3.2 + Math.sin(az * 11 + 2.1) * 1.6 + Math.sin(az * 23 + 0.3) * 0.7;
    h += prof * vary + k * 1.2;
  }
  return h;
}

function terrainNormal(x, z, out) {
  const e = 0.85;
  const hx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const hz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return out.set(-hx, 1, -hz).normalize();
}

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ============================================================
   ساخت صحنه
============================================================ */
export function createRoverScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a1020, 0.0034);

  const camera = new THREE.PerspectiveCamera(55, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 1400);
  const renderer = createRenderer(container);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.42,
    radius: 0.5,
    threshold: 0.86,
  });

  /* ---------- بافت‌ها ---------- */
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const earthTex = makeEarthTextures();

  /* ---------- آسمان ---------- */
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uDayK: { value: 1 },
    uTwilight: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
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
        float h = clamp(dir.y, -0.25, 1.0);
        vec3 dayZ = vec3(0.022, 0.055, 0.17);
        vec3 dayH = vec3(0.2, 0.3, 0.54);
        vec3 nightZ = vec3(0.003, 0.005, 0.018);
        vec3 nightH = vec3(0.012, 0.02, 0.055);
        vec3 zc = mix(nightZ, dayZ, uDayK);
        vec3 hc = mix(nightH, dayH, uDayK);
        vec3 col = mix(hc, zc, pow(smoothstep(0.0, 0.8, h), 0.55));
        float sd = max(dot(dir, uSunDir), 0.0);
        // درخشش نارنجی غروب و طلوع نزدیک افق و سمت خورشید
        col += vec3(1.0, 0.4, 0.16) * pow(sd, 3.0) * (0.32 * uTwilight) * (1.0 - smoothstep(0.0, 0.5, h));
        // هالهٔ خورشید
        col += vec3(1.0, 0.78, 0.5) * pow(sd, 48.0) * (0.62 * uDayK + 0.22);
        // مه افق
        col += vec3(0.12, 0.19, 0.34) * exp(-pow(h / 0.06, 2.0)) * (0.14 + 0.34 * uDayK);
        if (dir.y < 0.0) {
          vec3 below = vec3(0.016, 0.02, 0.036) + hc * 0.22 * uDayK;
          col = mix(col, below, smoothstep(0.0, -0.16, dir.y));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(650, 40, 24), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const field = createStarfield({ count: 2100, rMin: 320, rMax: 560, size: 2.2, opacity: 1, seed: 61 });
  field.material.fog = false;
  scene.add(field.points);
  const milky = createMilkyWay({ count: 2300, rMin: 360, rMax: 580, size: 1.8, opacity: 0.55, seed: 67, tilt: [1.02, 0.4, 0.42] });
  milky.material.fog = false;
  scene.add(milky.group);
  const nebula = createNebula({
    textures: { halo: haloTex },
    seed: 23,
    radius: 430,
    configs: [
      { color: 0x4f56d8, scale: 360, opacity: 0.1, pos: [-260, 160, -380] },
      { color: 0x1f86c0, scale: 320, opacity: 0.09, pos: [300, 100, -330] },
      { color: 0x9a3f96, scale: 260, opacity: 0.06, pos: [80, 260, 360] },
    ],
  });
  nebula.traverse((o) => {
    if (o.material) o.material.fog = false;
  });
  scene.add(nebula);

  // خورشید در آسمان
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2cc, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunDisc.scale.setScalar(95);
  scene.add(sunDisc);
  const sunCore = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunCore.scale.setScalar(34);
  scene.add(sunCore);

  // زمین در آسمان ماه
  const earthDir = new THREE.Vector3(0.58, 0.44, -0.68).normalize();
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    sunDirection: [1, 1, 0],
    nightBoost: 1.6,
  });
  const earthSky = new THREE.Mesh(new THREE.SphereGeometry(19, 48, 36), earthMat);
  earthSky.position.copy(earthDir).multiplyScalar(430);
  scene.add(earthSky);
  const earthGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0x4a9cff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  earthGlow.position.copy(earthSky.position);
  earthGlow.scale.setScalar(84);
  scene.add(earthGlow);

  /* ---------- نورها ---------- */
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 2.6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -26;
  sunLight.shadow.camera.right = 26;
  sunLight.shadow.camera.top = 26;
  sunLight.shadow.camera.bottom = -26;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 180;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);
  scene.add(sunLight.target);
  const hemi = new THREE.HemisphereLight(0x9fb8e8, 0x3c414c, 0.75);
  scene.add(hemi);
  // روشنایی کم‌رنگ شبانه از سمت زمین (بازتاب زمین‌تاب)
  const nightFill = new THREE.DirectionalLight(0x6f8fff, 0);
  nightFill.position.copy(earthDir).multiplyScalar(100);
  scene.add(nightFill);

  /* ---------- سطح ماه ---------- */
  const TERRAIN_SIZE = 260;
  const SEG = 190;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rand = mulberry32(777);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z);
      pos.setY(i, y);
      // رنگ‌آمیزی بر پایهٔ ارتفاع و دهانه‌ها
      let shade = 0.5 + 0.075 * Math.sin(x * 0.21) * Math.cos(z * 0.17) + Math.sin(x * 0.55 + z * 0.4) * 0.03 + (rand() - 0.5) * 0.06 + y * 0.013;
      let tintB = 0.02;
      for (let c = 0; c < CRATERS.length; c++) {
        const cr = CRATERS[c];
        const d = Math.hypot(x - cr.x, z - cr.z);
        const t = d / cr.r;
        if (t < 1.05) {
          shade -= 0.1 * (1 - t * t);
          tintB += 0.015 * (1 - t * t);
        } else if (t < 1.5) {
          shade += 0.09 * Math.exp(-Math.pow((t - 1) / 0.2, 2));
        }
      }
      shade = clamp(shade, 0.26, 0.8);
      // تبدیل تقریبی به فضای خطی رنگ تا سطح ماه واقعی‌تر و کنتراست‌دارتر باشد
      const lin = Math.pow(shade, 2.15) * 0.95;
      colors[i * 3] = Math.min(1, lin * 0.97);
      colors[i * 3 + 1] = Math.min(1, lin * 0.99);
      colors[i * 3 + 2] = Math.min(1, lin * 1.06 + tintB * 0.22);
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
  }
  // بافت ریز سنگ‌ریزه برای سطح
  const regolith = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const rr = mulberry32(99);
    g.fillStyle = '#d0d0d0';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 520; i++) {
      const x = rr() * 256, y = rr() * 256, r = 1 + rr() * 5;
      const v = Math.round(175 + rr() * 80);
      g.fillStyle = `rgba(${v},${v},${v},${0.18 + rr() * 0.25})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = rr() * 256, y = rr() * 256, r = 5 + rr() * 11;
      g.strokeStyle = `rgba(132,134,142,${0.1 + rr() * 0.12})`;
      g.lineWidth = 1.1;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(96,100,110,0.07)';
      g.beginPath(); g.arc(x, y, r * 0.85, 0, Math.PI * 2); g.fill();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(34, 34);
    tx.anisotropy = 4;
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  })();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, map: regolith, roughness: 0.97, metalness: 0.02 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // سنگ‌های پراکنده روی سطح ماه
  {
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d9199, roughness: 0.95, metalness: 0.02, flatShading: true });
    const rockCount = 90;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    const rr = mulberry32(31337);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const sc = new THREE.Vector3();
    const pp = new THREE.Vector3();
    const col = new THREE.Color();
    let placed = 0, guard = 0;
    while (placed < rockCount && guard < 1500) {
      guard++;
      const r = 12 + Math.sqrt(rr()) * 86;
      const a = rr() * TAU;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const size = 0.22 + Math.pow(rr(), 2.4) * 1.15;
      if (Math.hypot(x - 0, z - 6) < 8) continue;
      pp.set(x, terrainHeight(x, z) + size * 0.25, z);
      eul.set(rr() * TAU, rr() * TAU, rr() * TAU);
      q.setFromEuler(eul);
      sc.set(size * (0.8 + rr() * 0.5), size * (0.55 + rr() * 0.45), size * (0.8 + rr() * 0.5));
      m4.compose(pp, q, sc);
      rocks.setMatrixAt(placed, m4);
      const v = 0.42 + rr() * 0.2;
      col.setRGB(v, v * 1.01, v * 1.06);
      rocks.setColorAt(placed, col);
      placed++;
    }
    rocks.count = placed;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    scene.add(rocks);
  }

  /* ---------- ماه‌نورد ---------- */
  const rover = new THREE.Group();
  scene.add(rover);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe9edf4, roughness: 0.38, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a2130, roughness: 0.6, metalness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a43a, roughness: 0.36, metalness: 0.8 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.9, metalness: 0.2 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xb9c2d0, roughness: 0.35, metalness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe6b0, emissiveIntensity: 0.5, roughness: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0xff3b3b, emissiveIntensity: 0.35, roughness: 0.5 });

  // شاسی اصلی
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 3.8), bodyMat);
  chassis.position.y = 0.86;
  chassis.castShadow = true;
  rover.add(chassis);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 3.2), darkMat);
  belly.position.y = 0.62;
  belly.castShadow = true;
  rover.add(belly);
  // سپر جلو و عقب
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.32), goldMat);
  bumperF.position.set(0, 0.78, 1.98);
  bumperF.castShadow = true;
  rover.add(bumperF);
  const bumperB = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.3), darkMat);
  bumperB.position.set(0, 0.78, -1.98);
  bumperB.castShadow = true;
  rover.add(bumperB);

  // کابین و پنل خورشیدی
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 2.0), bodyMat);
  deck.position.set(0, 1.22, -0.15);
  deck.castShadow = true;
  rover.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.5, 1.0), bodyMat);
  cabin.position.set(0, 1.56, 0.42);
  cabin.castShadow = true;
  rover.add(cabin);
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.24, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0b1a2c, emissive: 0x2a7fc0, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.6 })
  );
  visor.position.set(0, 1.6, 0.94);
  rover.add(visor);
  // پنل خورشیدی تیره روی سقف
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.06, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x10265a, roughness: 0.25, metalness: 0.7, emissive: 0x0a1b40, emissiveIntensity: 0.3 })
  );
  panel.position.set(0, 1.44, -0.72);
  panel.rotation.x = -0.1;
  rover.add(panel);

  // دکل دوربین و بشقاب ارتباطی
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.25, 8), darkMat);
  mast.position.set(0.52, 2.0, 0.86);
  rover.add(mast);
  const camHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.34), bodyMat);
  camHead.position.set(0.52, 2.66, 0.9);
  camHead.castShadow = true;
  rover.add(camHead);
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12),
    new THREE.MeshStandardMaterial({ color: 0x06101c, emissive: 0x35c8ff, emissiveIntensity: 0.8, roughness: 0.1 })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0.52, 2.66, 1.08);
  rover.add(lens);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 10, 0, TAU, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide })
  );
  dish.position.set(-0.55, 1.95, -0.9);
  dish.rotation.x = 0.9;
  dish.rotation.z = 0.4;
  rover.add(dish);
  const dishPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.7, 8), darkMat);
  dishPole.position.set(-0.55, 1.58, -0.9);
  rover.add(dishPole);

  // چراغ خطر چشمک‌زن روی دکل
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a3c, emissive: 0xff8a2a, emissiveIntensity: 1.6, roughness: 0.4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), beaconMat);
  beacon.position.set(0.52, 2.86, 0.82);
  rover.add(beacon);

  // چراغ‌های جلو و عقب
  const headlights = [];
  [-0.72, 0.72].forEach((x) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), headMat);
    lamp.position.set(x, 0.92, 1.97);
    rover.add(lamp);
    const light = new THREE.SpotLight(0xfff0d0, 0, 42, 0.52, 0.55, 1.1);
    light.position.set(x, 0.95, 2.0);
    const target = new THREE.Object3D();
    target.position.set(x * 1.2, 0.1, 13);
    rover.add(target);
    light.target = target;
    rover.add(light);
    headlights.push(light);
  });
  [-0.78, 0.78].forEach((x) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.06), tailMat);
    lamp.position.set(x, 0.92, -1.97);
    rover.add(lamp);
  });

  // چرخ‌ها: شش چرخ
  const WHEEL_R = 0.56;
  const wheelGeo = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.44, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.47, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  const wheelDefs = [
    [-1.24, 1.32, true],
    [1.24, 1.32, true],
    [-1.24, -0.05, false],
    [1.24, -0.05, false],
    [-1.24, -1.36, false],
    [1.24, -1.36, false],
  ];
  wheelDefs.forEach(([x, z, steerable]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, WHEEL_R, z);
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    wheel.add(hub);
    pivot.add(wheel);
    // گل‌گیر
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 1.15), bodyMat);
    fender.position.set(0, 0.42, 0);
    pivot.add(fender);
    rover.add(pivot);
    wheels.push({ pivot, wheel, steerable });
  });

  // شعلهٔ بوست پشت ماه‌نورد
  const boostFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 2.2, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x7fdcff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  boostFlame.rotation.x = -Math.PI / 2;
  boostFlame.position.set(0, 0.86, -3.05);
  boostFlame.visible = false;
  rover.add(boostFlame);
  const boostGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0x6fd6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  boostGlow.scale.setScalar(2.2);
  boostGlow.position.set(0, 0.86, -2.2);
  boostGlow.visible = false;
  rover.add(boostGlow);

  /* ---------- کریستال‌های یخی ---------- */
  const crystalRand = mulberry32(2026);
  const crystalDefs = [];
  let attempts = 0;
  while (crystalDefs.length < TOTAL_CRYSTALS && attempts < 900) {
    attempts++;
    const r = 14 + Math.sqrt(crystalRand()) * 82;
    const a = crystalRand() * TAU;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.hypot(x, z) < 13) continue;
    if (crystalDefs.some((c) => Math.hypot(c.x - x, c.z - z) < 13)) continue;
    crystalDefs.push({ x, z });
  }

  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xa8ecff,
    emissive: 0x36cfff,
    emissiveIntensity: 1.7,
    roughness: 0.2,
    metalness: 0.15,
    transparent: true,
    opacity: 0.94,
    flatShading: true,
  });
  const crystalShardMat = new THREE.MeshStandardMaterial({
    color: 0xd8f6ff,
    emissive: 0x63dcff,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9,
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

  const crystals = crystalDefs.map((def, i) => {
    const y = terrainHeight(def.x, def.z);
    const group = new THREE.Group();
    group.position.set(def.x, y, def.z);

    const spin = new THREE.Group();
    spin.position.y = 1.45;
    group.add(spin);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), crystalMat.clone());
    gem.scale.set(0.78, 1.55, 0.78);
    gem.castShadow = false;
    spin.add(gem);
    const shard1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), crystalShardMat.clone());
    shard1.scale.set(0.8, 1.6, 0.8);
    shard1.position.set(0.62, -0.35, 0.25);
    shard1.rotation.z = 0.5;
    spin.add(shard1);
    const shard2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalShardMat.clone());
    shard2.scale.set(0.8, 1.5, 0.8);
    shard2.position.set(-0.55, -0.45, -0.3);
    shard2.rotation.z = -0.45;
    spin.add(shard2);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x5fd4ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(4.2);
    spin.add(halo);

    const beamMat = beamMatBase.clone();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.44, 10, 12, 1, true), beamMat);
    beam.position.y = 5.8;
    group.add(beam);

    const ringMat = ringMatBase.clone();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.14, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    group.add(ring);

    scene.add(group);
    return {
      def,
      y,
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
      collected: false,
      phase: crystalRand() * TAU,
      index: i,
    };
  });

  /* ---------- ذرات: گرد و غبار چرخ‌ها و جرقه‌ها ---------- */
  function makeParticleSystem(count, colorHex, { additive = false, gravity = 0, alphaScale = 1 } = {}) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const alphas = new Float32Array(count);
    const sizes = new Float32Array(count);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uAlpha: { value: alphaScale },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        attribute float aSize;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPixelRatio * (220.0 / max(6.0, -mv.z));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uAlpha;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          float a = smoothstep(1.0, 0.0, d) * vAlpha * uAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    const list = Array.from({ length: count }, () => ({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1, grow: 0 }));
    return {
      points,
      mat,
      geo,
      list,
      gravity,
      spawn(x, y, z, vx, vy, vz, life, size, grow = 0) {
        const p = list.find((q) => !q.active);
        if (!p) return;
        Object.assign(p, { active: true, x, y, z, vx, vy, vz, life, maxLife: life, size, grow });
      },
      update(dt) {
        const pos = geo.attributes.position.array;
        const al = geo.attributes.aAlpha.array;
        const sz = geo.attributes.aSize.array;
        let any = false;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (!p.active) {
            al[i] = 0;
            continue;
          }
          any = true;
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            al[i] = 0;
            continue;
          }
          p.vy -= gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const k = p.life / p.maxLife;
          pos[i * 3] = p.x;
          pos[i * 3 + 1] = p.y;
          pos[i * 3 + 2] = p.z;
          al[i] = k * 0.9;
          sz[i] = p.size + (1 - k) * p.grow;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
        geo.attributes.aSize.needsUpdate = true;
        points.visible = any;
      },
    };
  }
  const dust = makeParticleSystem(90, 0x8b93a8, { additive: false, alphaScale: 0.42 });
  const sparks = makeParticleSystem(110, 0x9fe8ff, { additive: true, gravity: 2.2 });

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    dayTime: 0.12,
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
    chain: 1,
    comboTimer: 0,
    dayK: 1,
    darkness: 0,
    dustTimer: 0,
    boundaryWarned: 0,
  };
  const input = { throttle: 0, steer: 0, boost: false };

  // دوربین
  const cam = {
    yaw: 0,
    pitch: 0.2,
    dist: 11.5,
    wantYaw: 0,
    wantPitch: 0.2,
    wantDist: 11.5,
    pos: new THREE.Vector3(0, 6, -12),
    look: new THREE.Vector3(0, 1.4, 2),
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
  const fogDay = new THREE.Color('#516895');
  const fogNight = new THREE.Color('#080d1c');
  const fogCol = new THREE.Color();
  const sunColNoon = new THREE.Color('#fff3dd');
  const sunColWarm = new THREE.Color('#ff9a5e');
  const hemiSkyDay = new THREE.Color('#a3bce8');
  const hemiSkyNight = new THREE.Color('#2a4086');
  const hemiGndDay = new THREE.Color('#565b66');
  const hemiGndNight = new THREE.Color('#111a2e');
  const lightDir = new THREE.Vector3();
  const targetPos = new THREE.Vector3();

  function resetRover() {
    state.px = 0;
    state.pz = 0;
    state.py = terrainHeight(0, 0);
    state.vy = 0;
    state.yaw = 0;
    state.speed = 0;
    state.grounded = true;
    state.steerSmooth = 0;
    state.boostEnergy = 1;
    state.jumpingBoost = false;
    state.collected = 0;
    state.chain = 1;
    state.comboTimer = 0;
    state.dayTime = 0.12;
    state.dustTimer = 0;
    state.boundaryWarned = 0;
    crystals.forEach((c) => {
      c.collected = false;
      c.group.visible = true;
    });
    cam.yaw = 0;
    cam.wantYaw = 0;
    cam.pitch = 0.2;
    cam.wantPitch = 0.2;
    cam.dist = 11.5;
    cam.wantDist = 11.5;
    cam.shake = 0;
  }

  /* ---------- به‌روزرسانی هر فریم ---------- */
  function updatePhysics(dt) {
    const s = state;
    const steerIn = clamp(input.steer, -1, 1);
    const throttle = clamp(input.throttle, -1, 1);
    s.steerSmooth = damp(s.steerSmooth, steerIn, 10, dt);

    const wantBoost = input.boost && s.boostEnergy > 0.02 && throttle > 0;
    if (wantBoost) {
      s.boostEnergy = Math.max(0, s.boostEnergy - dt * 0.26);
    } else {
      s.boostEnergy = Math.min(1, s.boostEnergy + dt * 0.055);
    }
    if (wantBoost && !s.boosting) sounds.boost();
    s.boosting = wantBoost;

    const MAX_F = 10.2;
    const MAX_BOOST = 14.6;
    const MAX_R = -4.4;
    if (throttle > 0.05) {
      const cap = wantBoost ? MAX_BOOST : MAX_F;
      const acc = wantBoost ? 19 : 11;
      if (s.speed < cap) s.speed = Math.min(cap, s.speed + acc * throttle * dt);
      else s.speed = Math.max(cap, s.speed - 14 * dt);
    } else if (throttle < -0.05) {
      if (s.speed > 0.2) s.speed = Math.max(0, s.speed - 18 * dt);
      else s.speed = Math.max(MAX_R, s.speed + 7 * throttle * dt);
    } else {
      const dec = (1.8 + Math.abs(s.speed) * 0.35) * dt;
      if (Math.abs(s.speed) <= dec) s.speed = 0;
      else s.speed -= Math.sign(s.speed) * dec;
    }

    if (s.grounded) {
      const speedFactor = clamp(Math.abs(s.speed) / 2.2, 0, 1) * (1 - 0.34 * clamp(Math.abs(s.speed) / 15, 0, 1));
      const dirSign = s.speed >= 0 ? 1 : -1;
      s.yaw -= s.steerSmooth * 2.05 * speedFactor * dirSign * dt;
    }

    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    s.px += fx * s.speed * dt;
    s.pz += fz * s.speed * dt;

    // مرز منطقهٔ کاوش
    const r = Math.hypot(s.px, s.pz);
    if (r > BOUND_R) {
      const k = BOUND_R / r;
      s.px *= k;
      s.pz *= k;
      s.speed *= 0.86;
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
        s.vy = 8.8;
        s.grounded = false;
        sounds.jump();
      }
    } else {
      s.vy -= 20.5 * dt;
      s.py += s.vy * dt;
      if (s.py <= groundY) {
        s.py = groundY;
        s.grounded = true;
        if (s.vy < -3.5) sounds.land();
        s.vy = 0;
      }
    }
    s.jumpQueued = false;

    // چرخش و شیب ماه‌نورد
    terrainNormal(s.px, s.pz, normalV);
    qTilt.setFromUnitVectors(UP, normalV);
    qYaw.setFromAxisAngle(UP, s.yaw);
    tmpQ.copy(qTilt).multiply(qYaw);
    const smooth = 1 - Math.exp(-9 * dt);
    rover.quaternion.slerp(tmpQ, smooth);
    rover.position.set(s.px, s.py, s.pz);

    // چرخ‌ها
    const roll = (s.speed / WHEEL_R) * dt;
    wheels.forEach((w) => {
      w.wheel.rotation.x += roll;
      if (w.steerable) w.pivot.rotation.y = damp(w.pivot.rotation.y, -s.steerSmooth * 0.48, 10, dt);
    });

    // ذرات گرد و غبار
    s.dustTimer -= dt;
    if (s.grounded && Math.abs(s.speed) > 2 && s.dustTimer <= 0) {
      s.dustTimer = 0.045;
      const back = s.speed > 0 ? -1.9 : 1.9;
      const ox = (Math.random() - 0.5) * 1.6;
      const dx = s.px + fx * back + fz * ox;
      const dz = s.pz + fz * back - fx * ox;
      dust.spawn(
        dx,
        terrainHeight(dx, dz) + 0.25,
        dz,
        -fx * s.speed * 0.18 + (Math.random() - 0.5) * 1.2,
        0.8 + Math.random() * 1.4,
        -fz * s.speed * 0.18 + (Math.random() - 0.5) * 1.2,
        0.45 + Math.random() * 0.4,
        0.85 + Math.random() * 0.7,
        1.7
      );
    }
    if (s.boosting && s.grounded && Math.random() < 0.6) {
      const bx = s.px - fx * 2.2;
      const bz = s.pz - fz * 2.2;
      sparks.spawn(bx, s.py + 0.9, bz, -fx * 3 + (Math.random() - 0.5) * 2, 0.6 + Math.random(), -fz * 3 + (Math.random() - 0.5) * 2, 0.35, 2.2, 2.4);
    }

    // برخورد با کریستال‌ها
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      const dx = s.px - c.def.x;
      const dz = s.pz - c.def.z;
      if (dx * dx + dz * dz < 3.0 * 3.0 && Math.abs(s.py - c.y) < 4.5) {
        c.collected = true;
        c.group.visible = false;
        s.collected += 1;
        if (s.comboTimer > 0) s.chain = Math.min(5, s.chain + 1);
        else s.chain = 1;
        s.comboTimer = 6.0;
        const gained = 100 * s.chain;
        s.boostEnergy = Math.min(1, s.boostEnergy + 0.22);
        sounds.crystal(s.chain);
        for (let k = 0; k < 18; k++) {
          const a = Math.random() * TAU;
          const sp = 1.5 + Math.random() * 4.5;
          sparks.spawn(
            c.def.x,
            c.y + 1.4,
            c.def.z,
            Math.cos(a) * sp,
            1.5 + Math.random() * 4,
            Math.sin(a) * sp,
            0.5 + Math.random() * 0.35,
            2.4 + Math.random() * 1.5,
            2.5
          );
        }
        if (callbacks.onCollect) callbacks.onCollect({ gained, chain: s.chain, collected: s.collected, total: TOTAL_CRYSTALS });
        if (s.collected >= TOTAL_CRYSTALS && callbacks.onAllCollected) callbacks.onAllCollected();
      }
    }
    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.chain = 1;
    }
  }

  function updateDayNight(dt) {
    const s = state;
    s.dayTime = (s.dayTime + dt / DAY_LENGTH) % 1;
    const a = s.dayTime * TAU;
    // خورشید: نیم‌دایره بالای افق برای نیمهٔ اول چرخه
    sunDir.set(Math.cos(a) * 0.85, Math.sin(a), 0.3 + Math.cos(a) * 0.16).normalize();
    const elev = sunDir.y;
    const dayK = smoothstep(-0.1, 0.24, elev);
    const twilight = Math.exp(-Math.pow(elev / 0.2, 2));
    s.dayK = dayK;
    s.darkness = 1 - dayK;

    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uDayK.value = dayK;
    skyUniforms.uTwilight.value = twilight;

    // خورشید در آسمان
    sunDisc.position.copy(sunDir).multiplyScalar(520);
    sunCore.position.copy(sunDisc.position);
    const sunVis = smoothstep(-0.12, 0.04, elev);
    sunDisc.material.opacity = sunVis * 0.9;
    sunCore.material.opacity = sunVis;
    sunDisc.visible = sunVis > 0.01;
    sunCore.visible = sunVis > 0.01;

    // ستاره‌ها و کهکشان
    field.material.uniforms.uOpacity.value = 1 - dayK * 0.94;
    milky.material.uniforms.uOpacity.value = 0.62 * (1 - dayK * 0.92);
    field.points.visible = dayK < 0.99;
    milky.group.visible = dayK < 0.99;

    // نور خورشید
    sunLight.position.set(s.px + sunDir.x * 75, s.py + sunDir.y * 75 + 8, s.pz + sunDir.z * 75);
    targetPos.set(s.px, s.py, s.pz);
    sunLight.target.position.copy(targetPos);
    sunLight.intensity = 0.04 + 2.15 * dayK;
    const warmth = 1 - smoothstep(0.0, 0.42, elev);
    sunLight.color.copy(sunColNoon).lerp(sunColWarm, warmth * 0.85);
    sunLight.visible = dayK > 0.01;

    nightFill.intensity = (1 - dayK) * 0.62;
    hemi.intensity = 0.16 + 0.24 * dayK;
    hemi.color.copy(hemiSkyNight).lerp(hemiSkyDay, dayK);
    hemi.groundColor.copy(hemiGndNight).lerp(hemiGndDay, dayK);

    // مه و رنگ آسمان
    fogCol.copy(fogNight).lerp(fogDay, dayK);
    if (scene.fog) scene.fog.color.copy(fogCol);

    // زمین در آسمان: سمت روشن آن باید رو به خورشید باشد
    earthMat.uniforms.uSunDir.value.copy(sunDir);
    earthGlow.material.opacity = 0.22 + 0.18 * (1 - dayK);

    // چراغ‌های جلو
    const dark = 1 - dayK;
    headlights.forEach((l) => {
      l.intensity = dark * 34;
      l.visible = dark > 0.03;
    });
    headMat.emissiveIntensity = 0.35 + dark * 2.6;
    tailMat.emissiveIntensity = 0.3 + dark * 1.6 + (input.throttle < -0.05 ? 1.4 : 0);
    beaconMat.emissiveIntensity = (1.2 + dark * 1.2) * (0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(s.time * 4.2)), 6));
    boostFlame.visible = s.boosting;
    boostGlow.visible = s.boosting;
    if (s.boosting) {
      const k = 0.85 + Math.random() * 0.3;
      boostFlame.scale.set(k, 1 + Math.random() * 0.35, k);
      boostFlame.material.opacity = 0.8 + Math.random() * 0.2;
      boostGlow.scale.setScalar(2 + Math.random() * 0.7);
    }

    // کریستال‌ها
    const cBoost = 0.75 + dark * 0.95;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      c.spin.rotation.y += dt * 1.1;
      c.spin.position.y = 1.45 + Math.sin(s.time * 1.8 + c.phase) * 0.18;
      c.gem.material.emissiveIntensity = (1.5 + Math.sin(s.time * 3 + c.phase) * 0.35) * cBoost;
      c.shard1.material.emissiveIntensity = 1.3 * cBoost;
      c.shard2.material.emissiveIntensity = 1.3 * cBoost;
      c.halo.material.opacity = (0.42 + 0.16 * Math.sin(s.time * 2.4 + c.phase)) * (0.8 + dark * 0.5);
      c.beamMat.opacity = 0.13 + dark * 0.24 + Math.sin(s.time * 2 + c.phase) * 0.03;
      c.ringMat.opacity = 0.4 + Math.sin(s.time * 2.2 + c.phase) * 0.14 + dark * 0.15;
      c.ring.scale.setScalar(1 + Math.sin(s.time * 1.6 + c.phase) * 0.06);
    }
  }

  function updateCamera(dt) {
    const s = state;
    if (!cam.dragging) {
      // بازگشت آرام دوربین پشت سر ماه‌نورد هنگام حرکت
      if (Math.abs(s.speed) > 1.2) cam.wantYaw = damp(cam.wantYaw, 0, 1.6, dt);
    }
    cam.yaw = damp(cam.yaw, cam.wantYaw, 7, dt);
    cam.pitch = damp(cam.pitch, cam.wantPitch, 7, dt);
    cam.dist = damp(cam.dist, cam.wantDist, 6, dt);

    const totalYaw = s.yaw + Math.PI + cam.yaw;
    const distEff = cam.dist * (camera.aspect < 0.8 ? 1.17 : 1);
    const horiz = Math.cos(cam.pitch) * distEff;
    const px = s.px + Math.sin(totalYaw) * horiz;
    const pz = s.pz + Math.cos(totalYaw) * horiz;
    const pyRaw = s.py + 1.6 + Math.sin(cam.pitch) * distEff + (camera.aspect < 0.8 ? 0.5 : 0);
    const minY = terrainHeight(px, pz) + 1.3;
    const py = Math.max(pyRaw, minY);

    const k = 1 - Math.exp(-8.5 * dt);
    cam.pos.x += (px - cam.pos.x) * k;
    cam.pos.y += (py - cam.pos.y) * k;
    cam.pos.z += (pz - cam.pos.z) * k;

    targetPos.set(s.px + Math.sin(s.yaw) * 2.2, s.py + 2.05, s.pz + Math.cos(s.yaw) * 2.2);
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

    const targetFov = s.boosting ? 63 : 55;
    camera.fov = damp(camera.fov, targetFov, 5, dt);
    camera.updateProjectionMatrix();
  }

  /* ---------- تعامل دوربین با ماوس/لمس ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cam.dragging = true;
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
    try {
      dom.releasePointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
  }
  function onWheel(e) {
    e.preventDefault();
    cam.wantDist = clamp(cam.wantDist + clamp(e.deltaY, -120, 120) * 0.012, 6.5, 19);
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  dom.addEventListener('wheel', onWheel, { passive: false });

  /* ---------- حلقه انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function nearestCrystalInfo() {
    let best = null;
    let bd = Infinity;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      const dx = c.def.x - state.px;
      const dz = c.def.z - state.pz;
      const d = dx * dx + dz * dz;
      if (d < bd) {
        bd = d;
        best = { dx, dz, dist: Math.sqrt(d) };
      }
    }
    if (!best) return null;
    const fx = Math.sin(state.yaw);
    const fz = Math.cos(state.yaw);
    const rx = -Math.cos(state.yaw);
    const rz = Math.sin(state.yaw);
    const forward = best.dx * fx + best.dz * fz;
    const right = best.dx * rx + best.dz * rz;
    return { dist: best.dist, angle: Math.atan2(right, forward) };
  }

  function emitSnapshot() {
    if (!callbacks.onSnapshot) return;
    const nearest = nearestCrystalInfo();
    callbacks.onSnapshot({
      speed: Math.abs(state.speed),
      boost: state.boostEnergy,
      boosting: state.boosting,
      dayTime: state.dayTime,
      dayK: state.dayK,
      collected: state.collected,
      chain: state.chain,
      comboTimer: Math.max(0, state.comboTimer),
      grounded: state.grounded,
      nearest,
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
      // هنگام توقف هم آسمان و کریستال‌ها زنده بمانند اما زمان جلو نرود
      updateDayNightVisualOnly(dt);
    }
    dust.update(dt);
    sparks.update(dt);
    updateCamera(dt);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;

    // صدای موتور
    if (state.running) {
      updateEngine(clamp(Math.abs(state.speed) / 14.6, 0, 1), state.boosting ? 1 : 0);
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
    // بدون جلو بردن زمان، فقط ستاره‌ها و کریستال‌ها آرام نفس بکشند
    const s = state;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected) continue;
      c.spin.rotation.y += dt * 0.7;
      c.spin.position.y = 1.45 + Math.sin(s.time * 1.8 + c.phase) * 0.18;
    }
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
  resetRover();
  rover.position.set(0, state.py, 0);
  updateDayNight(0.001);
  cam.pos.set(0, 5.2, -11.5);
  cam.look.set(0, 2.05, 2.2);
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    startMission() {
      stopEngine();
      resetRover();
      state.running = true;
      cam.pos.set(0, state.py + 5.2, -11.5);
      cam.look.set(0, state.py + 2.05, 2.2);
      updateDayNight(0.001);
      updateCamera(0.016);
      startEngine({ base: 52, range: 70, gain: 0.025 });
      emitSnapshot();
    },
    setRunning(v) {
      state.running = !!v;
      if (!state.running) {
        updateEngine(0, 0);
      }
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
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}

export const ROVER_TOTAL_CRYSTALS = TOTAL_CRYSTALS;
