// صحنهٔ سه‌بعدی «نبرد بیگانگان»: نبرد سوم‌شخص در میدان یک سیارهٔ بیگانه با چرخهٔ شب و روز،
// ۱۲ موج دشمن، سه غول، سلاح پلاسما، دَش، ذرات، پرتال‌های احضار و سیارهٔ حلقه‌دار در آسمان

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createStarfield,
  createMilkyWay,
  createNebula,
  disposeScene,
  disposeRenderer,
} from '../../engine/three.js';
import { makeParticleSystem, makeEnvironment } from '../../engine/particles.js';
import { makeGlowTexture, makeHaloTexture } from '../../engine/textures.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { WAVES } from './aliensData.js';

const TAU = Math.PI * 2;
const DAY_LENGTH = 110;
const ARENA_R = 73;
const FIRE_RATE = 0.135;
const BULLET_DMG = 15;
const BULLET_SPEED = 70;
const PLAYER_SPEED = 9.4;

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function angleLerp(a, b, k) {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + d * k;
}

/* ============================================================
   زمین میدان نبرد بیگانه
============================================================ */
export function alienTerrainHeight(x, z) {
  let h =
    Math.sin(x * 0.05 + 0.4) * 0.42 +
    Math.cos(z * 0.046) * 0.4 +
    Math.sin((x + z) * 0.03) * 0.46 +
    Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.16;
  const r = Math.hypot(x, z);
  if (r > 80) {
    const k = clamp((r - 80) / 52, 0, 1);
    const prof = k * k * (3 - 2 * k);
    const a = Math.atan2(z, x);
    h += prof * (17 + Math.sin(a * 5 + 0.8) * 4.2 + Math.sin(a * 11 + 2) * 2.1 + Math.sin(a * 19 + 0.3) * 1.1);
  }
  return h;
}

/* ============================================================
   بافت سیارهٔ حلقه‌دار بیگانه
============================================================ */
function makeAlienPlanetTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const rand = mulberry32(555);
  const pal = [
    [224, 190, 140],
    [168, 120, 196],
    [98, 82, 172],
    [232, 208, 174],
    [104, 162, 190],
    [140, 92, 158],
  ];
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const band =
      0.5 +
      0.22 * Math.sin(t * 34 + Math.sin(t * 9) * 1.6) +
      0.18 * Math.sin(t * 71 + 1.3) +
      0.12 * Math.sin(t * 15 + 0.4);
    const idx = Math.floor(((band + 1) * 0.5 * pal.length) % pal.length);
    const col = pal[Math.max(0, Math.min(pal.length - 1, idx))];
    const shade = 0.82 + 0.22 * Math.sin(t * 22 + 2);
    g.fillStyle = `rgb(${Math.round(col[0] * shade)},${Math.round(col[1] * shade)},${Math.round(col[2] * shade)})`;
    g.fillRect(0, y, w, 1);
  }
  // طوفان‌ها و گردابه‌ها
  for (let i = 0; i < 14; i++) {
    const x = rand() * w;
    const y = 50 + rand() * (h - 100);
    const rx = 18 + rand() * 44;
    const ry = 5 + rand() * 11;
    const palC = i % 3 === 0 ? 'rgba(255,190,150,0.4)' : i % 3 === 1 ? 'rgba(120,230,220,0.28)' : 'rgba(255,150,210,0.28)';
    [0, -w, w].forEach((ox) => {
      const gr = g.createRadialGradient(x + ox, y, 1, x + ox, y, rx);
      gr.addColorStop(0, palC);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.translate(x + ox, y);
      g.scale(1, ry / rx);
      g.translate(-(x + ox), -y);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x + ox, y, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    });
  }
  // نوار تیرهٔ استوایی
  g.fillStyle = 'rgba(30,20,70,0.16)';
  g.fillRect(0, h * 0.48, w, h * 0.06);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeRingShader() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uOpacity: { value: 0.85 } },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vPos;
      void main() {
        float r = length(vPos.xy);
        float bands = 0.42 + 0.26 * sin(r * 0.42) + 0.2 * sin(r * 0.93 + 1.2) + 0.12 * sin(r * 2.1 + 0.4);
        float alpha = smoothstep(132.0, 140.0, r) * (1.0 - smoothstep(214.0, 226.0, r)) * clamp(bands, 0.12, 1.0);
        vec3 col = mix(vec3(0.95, 0.8, 0.62), vec3(0.72, 0.55, 0.98), 0.5 + 0.5 * sin(r * 0.31));
        gl_FragColor = vec4(col, alpha * uOpacity);
      }
    `,
  });
}

/* ============================================================
   ساخت صحنه
============================================================ */
export function createAliensScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b0a20, 0.0072);

  const camera = new THREE.PerspectiveCamera(54, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 2600);
  const renderer = createRenderer(container);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.6,
    radius: 0.55,
    threshold: 0.78,
  });

  /* ---------- بافت‌ها و محیط ---------- */
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const env = makeEnvironment(renderer, {
    top: '#0a1030',
    horizon: '#8a6ad0',
    bottom: '#151024',
    sun: '#ffe2b0',
  });
  const rand0 = mulberry32(202607);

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
        float h = clamp(dir.y, -0.2, 1.0);
        vec3 dayZ = vec3(0.04, 0.055, 0.22);
        vec3 dayH = vec3(0.44, 0.26, 0.52);
        vec3 nightZ = vec3(0.005, 0.006, 0.022);
        vec3 nightH = vec3(0.075, 0.045, 0.16);
        vec3 zc = mix(nightZ, dayZ, uDayK);
        vec3 hc = mix(nightH, dayH, uDayK);
        vec3 col = mix(hc, zc, pow(smoothstep(0.0, 0.85, h), 0.55));
        float sd = max(dot(dir, uSunDir), 0.0);
        col += vec3(1.0, 0.42, 0.35) * pow(sd, 2.4) * (0.42 * uTwilight) * (1.0 - smoothstep(0.0, 0.55, h));
        col += vec3(1.0, 0.8, 0.55) * pow(sd, 40.0) * (0.6 * uDayK + 0.2);
        col += vec3(0.35, 0.22, 0.55) * exp(-pow(h / 0.08, 2.0)) * (0.25 + 0.3 * uDayK);
        // درخشش بنفش شبانه نزدیک افق
        col += vec3(0.16, 0.1, 0.32) * exp(-pow((h - 0.04) / 0.12, 2.0)) * (1.0 - uDayK) * 0.7;
        if (dir.y < 0.0) {
          vec3 below = vec3(0.012, 0.012, 0.03) + hc * 0.22 * uDayK;
          col = mix(col, below, smoothstep(0.0, -0.16, dir.y));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1200, 40, 24), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const field = createStarfield({ count: 2400, rMin: 520, rMax: 1000, size: 2.4, opacity: 1, seed: 88 });
  field.material.fog = false;
  scene.add(field.points);
  const milky = createMilkyWay({ count: 2400, rMin: 600, rMax: 1030, size: 2.0, opacity: 0.6, seed: 93, tilt: [0.95, 0.6, 0.3] });
  milky.material.fog = false;
  scene.add(milky.group);
  const nebula = createNebula({
    textures: { halo: haloTex },
    seed: 41,
    radius: 850,
    configs: [
      { color: 0x8a3fd8, scale: 640, opacity: 0.13, pos: [520, 260, 700] },
      { color: 0x1f9fc8, scale: 560, opacity: 0.1, pos: [-540, 180, 620] },
      { color: 0xd83f8a, scale: 520, opacity: 0.1, pos: [-200, 420, -680] },
    ],
  });
  nebula.traverse((o) => {
    if (o.material) o.material.fog = false;
  });
  scene.add(nebula);

  // خورشید
  const sunDir = new THREE.Vector3(0, 1, 0);
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6c0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunDisc.scale.setScalar(150);
  scene.add(sunDisc);
  const sunCore = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunCore.scale.setScalar(46);
  scene.add(sunCore);

  // سیارهٔ حلقه‌دار غول‌آسا در آسمان
  const planetDir = new THREE.Vector3(0.14, 0.115, 0.955).normalize();
  const planetTex = makeAlienPlanetTexture();
  const planetMat = new THREE.MeshBasicMaterial({ map: planetTex, fog: false });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(112, 48, 32), planetMat);
  planet.position.copy(planetDir).multiplyScalar(780);
  planet.rotation.z = 0.32;
  planet.rotation.y = 1.2;
  scene.add(planet);
  const planetRingMat = makeRingShader();
  const planetRing = new THREE.Mesh(new THREE.RingGeometry(132, 226, 128, 1), planetRingMat);
  planetRing.position.copy(planet.position);
  planetRing.rotation.x = -1.08;
  planetRing.rotation.y = 0.1;
  planetRing.rotation.z = 0.3;
  scene.add(planetRing);
  const planetGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0x9a6bff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  planetGlow.position.copy(planet.position);
  planetGlow.scale.setScalar(520);
  scene.add(planetGlow);
  // دو قمر کوچک
  const moonMatA = new THREE.MeshStandardMaterial({ color: 0xc9d2f2, roughness: 0.95, metalness: 0.02 });
  const moonA = new THREE.Mesh(new THREE.SphereGeometry(19, 28, 20), moonMatA);
  moonA.position.set(-0.52, 0.3, 0.8).normalize().multiplyScalar(860);
  scene.add(moonA);
  const moonB = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe7b9a8, roughness: 0.95 }));
  moonB.position.set(-0.2, 0.42, 0.88).normalize().multiplyScalar(880);
  scene.add(moonB);

  /* ---------- نورها ---------- */
  const sunLight = new THREE.DirectionalLight(0xffe8cf, 2.2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -30;
  sunLight.shadow.camera.right = 30;
  sunLight.shadow.camera.top = 30;
  sunLight.shadow.camera.bottom = -30;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);
  const hemi = new THREE.HemisphereLight(0x9f8fe8, 0x24203a, 0.7);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0x9a86ff, 0);
  scene.add(moonLight);
  scene.add(moonLight.target);

  /* ---------- زمین ---------- */
  const TERRAIN_SIZE = 300;
  const SEG = 150;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rr = mulberry32(909);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = alienTerrainHeight(x, z);
      pos.setY(i, y);
      const r = Math.hypot(x, z);
      let shade = 0.4 + 0.07 * Math.sin(x * 0.09 + 1) * Math.cos(z * 0.08) + (rr() - 0.5) * 0.05 + y * 0.01;
      const teal = smoothstep(0.58, 0.92, 0.5 + 0.5 * Math.sin(x * 0.075 + z * 0.05) * Math.cos(x * 0.04 - z * 0.07));
      const craterGlow = Math.exp(-Math.pow((r - 78) / 16, 2)) * 0.22;
      shade = clamp(shade, 0.2, 0.78);
      const lin = Math.pow(shade, 2.0) * 0.95;
      let cr = lin * 0.62;
      let cg = lin * 0.56;
      let cb = lin * 0.86 + 0.03;
      cr += teal * 0.06 + craterGlow * 0.42;
      cg += teal * 0.22 + craterGlow * 0.18;
      cb += teal * 0.2 + craterGlow * 0.6;
      colors[i * 3] = Math.min(1, cr);
      colors[i * 3 + 1] = Math.min(1, cg);
      colors[i * 3 + 2] = Math.min(1, cb);
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
  }
  const regolith = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    const rr = mulberry32(321);
    g.fillStyle = '#d2d2d2';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2400; i++) {
      const x = rr() * 512;
      const y = rr() * 512;
      const r = 0.8 + rr() * 4.6;
      const v = Math.round(160 + rr() * 95);
      g.fillStyle = `rgba(${v},${v},${v},${0.14 + rr() * 0.24})`;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 50; i++) {
      const x = rr() * 512;
      const y = rr() * 512;
      const r = 8 + rr() * 24;
      g.strokeStyle = `rgba(110,104,140,${0.12 + rr() * 0.12})`;
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(70,64,110,0.08)';
      g.beginPath();
      g.arc(x, y, r * 0.85, 0, Math.PI * 2);
      g.fill();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(22, 22);
    tx.anisotropy = 8;
    tx.colorSpace = THREE.SRGBColorSpace;
    return tx;
  })();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, map: regolith, bumpMap: regolith, bumpScale: 0.5, roughness: 0.94, metalness: 0.04 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // صخره‌های پراکنده
  {
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4a4266, roughness: 0.92, metalness: 0.05, flatShading: true });
    const count = 150;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const sc = new THREE.Vector3();
    const pp = new THREE.Vector3();
    const col = new THREE.Color();
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 2000) {
      guard++;
      const a = rand0() * TAU;
      const r = 11 + Math.sqrt(rand0()) * 64;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const size = 0.28 + Math.pow(rand0(), 2.4) * 1.1;
      pp.set(x, alienTerrainHeight(x, z) + size * 0.25, z);
      eul.set(rand0() * TAU, rand0() * TAU, rand0() * TAU);
      q.setFromEuler(eul);
      sc.set(size * (0.8 + rand0() * 0.5), size * (0.55 + rand0() * 0.5), size * (0.8 + rand0() * 0.5));
      m4.compose(pp, q, sc);
      rocks.setMatrixAt(placed, m4);
      const v = 0.34 + rand0() * 0.22;
      col.setRGB(v * 1.05, v * 0.92, v * 1.3);
      rocks.setColorAt(placed, col);
      placed++;
    }
    rocks.count = placed;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    scene.add(rocks);
  }

  // بلورهای بیگانه
  const crystalMatA = new THREE.MeshStandardMaterial({
    color: 0x1c7a7c,
    emissive: 0x2fe6d0,
    emissiveIntensity: 1.5,
    roughness: 0.22,
    metalness: 0.3,
    envMap: env,
    envMapIntensity: 0.8,
  });
  const crystalMatB = new THREE.MeshStandardMaterial({
    color: 0x5a2c8c,
    emissive: 0xc06bff,
    emissiveIntensity: 1.5,
    roughness: 0.22,
    metalness: 0.3,
    envMap: env,
    envMapIntensity: 0.8,
  });
  {
    const rrc = mulberry32(7711);
    const clusters = 22;
    for (let i = 0; i < clusters; i++) {
      const a = (i / clusters) * TAU + rrc() * 0.2;
      const r = 56 + rrc() * 18;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      const gy = alienTerrainHeight(cx, cz);
      const grp = new THREE.Group();
      grp.position.set(cx, gy, cz);
      const n = 2 + Math.floor(rrc() * 3);
      const useB = rrc() > 0.5;
      for (let k = 0; k < n; k++) {
        const h = 2.6 + rrc() * 4.8;
        const rad = 0.34 + rrc() * 0.4;
        const shard = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), useB ? crystalMatB : crystalMatA);
        const ang = rrc() * TAU;
        const off = rrc() * 1.3;
        shard.position.set(Math.cos(ang) * off, h * 0.42, Math.sin(ang) * off);
        shard.rotation.set((rrc() - 0.5) * 0.5, rrc() * TAU, (rrc() - 0.5) * 0.5);
        shard.castShadow = true;
        grp.add(shard);
      }
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: useB ? 0xb06bff : 0x55f0dd,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 2.4;
      halo.scale.setScalar(7.5);
      grp.add(halo);
      scene.add(grp);
    }
  }

  // حصار انرژی و دکل‌های پیرامون میدان
  const fenceMats = [];
  {
    const pylonCount = 14;
    const pylonRadius = 76;
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x2a2848, roughness: 0.45, metalness: 0.75, envMap: env, envMapIntensity: 0.8 });
    const pylonGlowA = new THREE.MeshBasicMaterial({ color: 0xff6ad5 });
    const pylonGlowB = new THREE.MeshBasicMaterial({ color: 0x5cf0ff });
    for (let i = 0; i < pylonCount; i++) {
      const a = (i / pylonCount) * TAU + 0.12;
      const x = Math.cos(a) * pylonRadius;
      const z = Math.sin(a) * pylonRadius;
      const y = alienTerrainHeight(x, z);
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.lookAt(0, y, 0);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 0.7, 6), pylonMat);
      base.position.y = 0.3;
      grp.add(base);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.0, 5.6, 6), pylonMat);
      pillar.position.y = 3.2;
      pillar.castShadow = true;
      grp.add(pillar);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), i % 2 ? pylonGlowA : pylonGlowB);
      tip.scale.set(1, 1.7, 1);
      tip.position.y = 6.8;
      grp.add(tip);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: i % 2 ? 0xff6ad5 : 0x5cf0ff,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 6.8;
      halo.scale.setScalar(6);
      grp.add(halo);
      scene.add(grp);
    }
    [1.3, 3.7, 6.2].forEach((y) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xc06bff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
      fenceMats.push(mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(pylonRadius, 0.07, 6, 160), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      scene.add(ring);
    });
    const wallMat = new THREE.MeshBasicMaterial({
      color: 0x8a4bff,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    fenceMats.push(wallMat);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(pylonRadius, pylonRadius, 7, 72, 1, true), wallMat);
    wall.position.y = 3.4;
    scene.add(wall);
  }

  // سکوی فرود در مرکز میدان
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    [5.0, 5.9].forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + (i ? 0.14 : 0.22), 64), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.07;
      scene.add(ring);
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: 0x5fe6ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      sp.position.set(Math.cos(a) * 5.5, 0.25, Math.sin(a) * 5.5);
      sp.scale.setScalar(1.1);
      scene.add(sp);
    }
  }

  /* ---------- بازیکن: مکانیکال جنگی شناور ---------- */
  const player = new THREE.Group();
  scene.add(player);
  const playerInner = new THREE.Group();
  player.add(playerInner);
  const pHull = new THREE.MeshStandardMaterial({ color: 0xe6ebf6, roughness: 0.26, metalness: 0.72, envMap: env, envMapIntensity: 1.15 });
  const pDark = new THREE.MeshStandardMaterial({ color: 0x1b2236, roughness: 0.45, metalness: 0.65, envMap: env, envMapIntensity: 0.8 });
  const pGold = new THREE.MeshStandardMaterial({ color: 0xd9a43a, roughness: 0.28, metalness: 0.85, envMap: env, envMapIntensity: 1.3 });
  const pGlow = new THREE.MeshStandardMaterial({ color: 0x7fe8ff, emissive: 0x36c8ff, emissiveIntensity: 1.8, roughness: 0.22 });
  const pRed = new THREE.MeshStandardMaterial({ color: 0x3a0a10, emissive: 0xff4a5a, emissiveIntensity: 1.2, roughness: 0.4 });
  const pFlameMat = new THREE.MeshBasicMaterial({ color: 0x7fe4ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  const pp = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = playerInner, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  // بدنهٔ اصلی
  pp(new THREE.BoxGeometry(1.7, 0.6, 2.5), pHull, 0, 0, 0);
  pp(new THREE.BoxGeometry(1.25, 0.38, 1.05), pHull, 0, -0.06, 1.52, 0.32, 0, 0);
  pp(new THREE.BoxGeometry(1.4, 0.5, 0.7), pDark, 0, 0.04, -1.45);
  pp(new THREE.BoxGeometry(2.05, 0.26, 2.0), pGold, 0, 0.34, -0.15);
  pp(new THREE.BoxGeometry(1.1, 0.12, 0.3), pGlow, 0, -0.02, 2.06);
  // کابین و سر
  pp(new THREE.BoxGeometry(0.98, 0.56, 0.95), pHull, 0, 0.78, 0.05);
  pp(new THREE.BoxGeometry(0.76, 0.17, 0.09), pGlow, 0, 0.84, 0.53, 0, 0, 0, playerInner, false);
  pp(new THREE.BoxGeometry(0.1, 0.36, 0.72), pDark, 0, 1.18, -0.18);
  pp(new THREE.BoxGeometry(0.14, 0.08, 0.9), pGold, 0, 1.39, -0.2, 0, 0, 0, playerInner, false);
  pp(new THREE.SphereGeometry(0.07, 8, 8), pRed, 0, 1.5, -0.42, 0, 0, 0, playerInner, false);
  // توپ‌های شانه‌ای
  const muzzleSprites = [];
  [-1, 1].forEach((sgn) => {
    const g = new THREE.Group();
    g.position.set(sgn * 0.84, 0.6, 0.12);
    playerInner.add(g);
    pp(new THREE.BoxGeometry(0.4, 0.4, 1.5), pDark, 0, 0, 0.3, 0, 0, 0, g);
    pp(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 10), pHull, 0, 0, 1.35, Math.PI / 2, 0, 0, g);
    pp(new THREE.TorusGeometry(0.17, 0.045, 6, 14), pGold, 0, 0, 1.86, 0, 0, 0, g, false);
    pp(new THREE.BoxGeometry(0.46, 0.1, 0.9), pGold, 0, 0.24, 0.35, 0, 0, 0, g, false);
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xa8f4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flash.position.set(0, 0, 2.15);
    flash.scale.setScalar(2.0);
    g.add(flash);
    muzzleSprites.push(flash);
  });
  // پادهای شناوری کناری و شعله‌ها
  const hoverFlames = [];
  [-1, 1].forEach((sgn) => {
    pp(new THREE.CylinderGeometry(0.34, 0.4, 2.2, 12), pDark, sgn * 1.08, -0.2, -0.1, Math.PI / 2, 0, 0);
    pp(new THREE.TorusGeometry(0.37, 0.055, 8, 16), pGold, sgn * 1.08, -0.2, 0.85, 0, 0, 0, playerInner, false);
    const fl = pp(new THREE.ConeGeometry(0.27, 1.35, 10, 1, true), pFlameMat, sgn * 1.08, -0.42, -1.55, -Math.PI / 2, 0, 0, playerInner, false);
    hoverFlames.push(fl);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x66dcff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(sgn * 1.08, -0.35, -1.4);
    glow.scale.setScalar(1.6);
    playerInner.add(glow);
  });
  // موتورهای پشتی
  [-0.42, 0.42].forEach((x) => {
    pp(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 10), pDark, x, 0.28, -1.86, Math.PI / 2, 0, 0);
    pp(new THREE.ConeGeometry(0.24, 1.5, 10, 1, true), pFlameMat, x, 0.28, -2.75, -Math.PI / 2, 0, 0, playerInner, false);
  });
  // سپرهای طلایی کناری و آنتن
  [-0.99, 0.99].forEach((x) => pp(new THREE.BoxGeometry(0.12, 0.5, 1.4), pGold, x, 0.22, 0.15, 0, 0, 0, playerInner, false));
  pp(new THREE.CylinderGeometry(0.02, 0.03, 1.5, 6), pDark, -0.62, 1.6, -0.6, 0.2, 0, -0.15, playerInner, false);
  const playerLight = new THREE.PointLight(0x66d8ff, 9, 15, 1.8);
  playerLight.position.set(0, 1.7, 0.4);
  player.add(playerLight);

  /* ---------- ذرات ---------- */
  const pPlasma = makeParticleSystem(scene, { count: 170, color: 0x8fe8ff, additive: true, gravity: 1.2, pointScale: 150 });
  const pGoo = makeParticleSystem(scene, { count: 200, color: 0x9dff4a, additive: true, gravity: 5.5, pointScale: 150 });
  const pBoom = makeParticleSystem(scene, { count: 200, color: 0xffb15a, additive: true, gravity: 5.0, pointScale: 150 });
  const pVoid = makeParticleSystem(scene, { count: 170, color: 0xff7ad8, additive: true, gravity: 1.4, pointScale: 150 });

  /* ---------- گلوله‌ها ---------- */
  const pbGeo = new THREE.SphereGeometry(0.17, 8, 6);
  const pbMat = new THREE.MeshBasicMaterial({ color: 0xc8fbff });
  const ebGeo = new THREE.SphereGeometry(0.27, 10, 8);
  const acidMat = new THREE.MeshBasicMaterial({ color: 0xb8ff5a });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0xff8ae0 });

  function makeBulletPool(n, mat, scaleZ, glowColor, glowSize) {
    const pool = [];
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(ebGeo, mat);
      core.scale.set(1, 1, scaleZ);
      grp.add(core);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: glowColor, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      glow.scale.setScalar(glowSize);
      grp.add(glow);
      grp.visible = false;
      scene.add(grp);
      pool.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 0, dmg: 0, grp, glow, core });
    }
    return pool;
  }
  const pbPool = makeBulletPool(40, pbMat, 2.6, 0x5fe4ff, 1.7);
  const acidPool = makeBulletPool(70, acidMat, 1, 0xa8ff4a, 2.2);
  const voidPool = makeBulletPool(44, voidMat, 1, 0xff6ad5, 2.4);

  function fireFromPool(pool, x, y, z, vx, vz, life, dmg) {
    let b = pool.find((q) => !q.active);
    if (!b) b = pool[0];
    b.active = true;
    b.x = x;
    b.y = y;
    b.z = z;
    b.vx = vx;
    b.vz = vz;
    b.life = life;
    b.dmg = dmg;
    b.grp.position.set(x, y, z);
    b.grp.rotation.y = Math.atan2(vx, vz);
    b.grp.visible = true;
    return b;
  }

  /* ---------- موج انفجار ---------- */
  const shockGeo = new THREE.RingGeometry(0.9, 1.0, 56);
  const shockwaves = Array.from({ length: 8 }, () => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(shockGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return { active: false, mesh, mat, x: 0, z: 0, radius: 4, t: 0, dur: 0.5 };
  });
  function spawnShockwave(x, z, radius, colorHex, dur) {
    let s = shockwaves.find((q) => !q.active) || shockwaves[0];
    s.active = true;
    s.x = x;
    s.z = z;
    s.radius = radius;
    s.t = 0;
    s.dur = dur;
    s.mat.color.setHex(colorHex);
    s.mesh.visible = true;
  }

  /* ---------- مواد مشترک دشمنان ---------- */
  const matPurple = new THREE.MeshStandardMaterial({ color: 0x7a44c8, roughness: 0.42, metalness: 0.3, emissive: 0x5a1ca8, emissiveIntensity: 0.5, envMap: env, envMapIntensity: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.66, metalness: 0.25, envMap: env, envMapIntensity: 0.4 });
  const matTeal = new THREE.MeshStandardMaterial({ color: 0x2aa6a0, roughness: 0.4, metalness: 0.35, emissive: 0x18c8bc, emissiveIntensity: 0.45, envMap: env, envMapIntensity: 0.6 });
  const matRock = new THREE.MeshStandardMaterial({ color: 0x40385c, roughness: 0.9, metalness: 0.08, flatShading: true });
  const matMagma = new THREE.MeshStandardMaterial({ color: 0x5a1a06, emissive: 0xff7a2a, emissiveIntensity: 1.8, roughness: 0.4 });
  const matEyeGreen = new THREE.MeshStandardMaterial({ color: 0xb6ff5a, emissive: 0x8dff2a, emissiveIntensity: 2.2, roughness: 0.3 });
  const matEyeOrange = new THREE.MeshStandardMaterial({ color: 0xffb15a, emissive: 0xff7a1a, emissiveIntensity: 2.2, roughness: 0.3 });
  const matEyePink = new THREE.MeshStandardMaterial({ color: 0xff8ad8, emissive: 0xff3fb0, emissiveIntensity: 2.4, roughness: 0.3 });

  const enemyRoot = new THREE.Group();
  scene.add(enemyRoot);
  const em = (geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };

  const G = {
    crawlerBody: new THREE.IcosahedronGeometry(0.7, 1),
    crawlerShell: new THREE.SphereGeometry(0.6, 10, 8, 0, TAU, 0, Math.PI * 0.55),
    eyeS: new THREE.SphereGeometry(0.13, 8, 8),
    coneS: new THREE.ConeGeometry(0.11, 0.5, 6),
    coneM: new THREE.ConeGeometry(0.2, 0.9, 7),
    coneL: new THREE.ConeGeometry(0.3, 1.7, 8),
    leg: new THREE.BoxGeometry(0.16, 0.14, 0.95),
    spitterDome: new THREE.SphereGeometry(0.62, 16, 12),
    tentacle: new THREE.ConeGeometry(0.08, 1.0, 6),
    torus: new THREE.TorusGeometry(0.74, 0.055, 8, 24),
    bruteBody: new THREE.IcosahedronGeometry(1.22, 1),
    bruteArm: new THREE.BoxGeometry(0.54, 0.95, 1.25),
    bruteLeg: new THREE.BoxGeometry(0.55, 0.9, 0.65),
    queenBody: new THREE.SphereGeometry(1.45, 22, 16),
    queenTent: new THREE.ConeGeometry(0.16, 2.3, 8),
    queenEye: new THREE.SphereGeometry(0.46, 16, 12),
    overlordBody: new THREE.IcosahedronGeometry(1.65, 1),
    overlordArm: new THREE.BoxGeometry(0.72, 1.25, 1.7),
    overlordSpike: new THREE.ConeGeometry(0.26, 1.9, 8),
    coreS: new THREE.SphereGeometry(0.46, 14, 10),
  };

  /* ---------- کارخانه‌های دشمن ---------- */
  function buildCrawler() {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.y = 0.78;
    root.add(inner);
    const body = em(G.crawlerBody, matPurple, inner);
    body.scale.set(1.0, 0.72, 1.26);
    const shell = em(G.crawlerShell, matDark, inner, 0, 0.2, -0.05, 0, 0, 0);
    shell.scale.set(1.12, 0.8, 1.28);
    em(G.eyeS, matEyeGreen, inner, -0.27, 0.16, 0.68, 0, 0, 0, false);
    em(G.eyeS, matEyeGreen, inner, 0.27, 0.16, 0.68, 0, 0, 0, false);
    em(G.coneS, matDark, inner, -0.24, -0.14, 1.0, 1.35, 0, 0.3);
    em(G.coneS, matDark, inner, 0.24, -0.14, 1.0, 1.35, 0, -0.3);
    [-0.32, 0, 0.32].forEach((z, i) => em(G.coneS, matMagma, inner, 0, 0.52, z - 0.1, 0.1, 0, 0, false).scale.setScalar(0.7 - i * 0.12));
    const legs = [];
    [[-1, 0.42], [1, 0.42], [-1, -0.42], [1, -0.42]].forEach(([sx, z], i) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.6, -0.05, z);
      const leg = em(G.leg, matDark, pivot, sx * 0.34, -0.18, 0, 0, 0, sx * -0.75);
      void leg;
      inner.add(pivot);
      legs.push({ pivot, phase: i * 1.7 });
    });
    return { root, inner, legs };
  }

  function buildSpitter() {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    const dome = em(G.spitterDome, matTeal, inner);
    dome.scale.set(1.05, 0.88, 1.05);
    em(G.coneM, matPurple, inner, 0, 0.72, 0, 0, 0, 0);
    em(G.eyeS, matEyeGreen, inner, 0, 0.02, 0.56, 0, 0, 0, false).scale.setScalar(1.85);
    const ring = em(G.torus, matMagma, inner, 0, -0.12, 0, 1.25, 0, 0.15, false);
    ring.scale.set(1.05, 1.05, 1.05);
    const tentacles = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const tb = em(G.tentacle, matPurple, inner, Math.cos(a) * 0.34, -0.72, Math.sin(a) * 0.34, Math.PI + Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, false);
      tb.userData.phase = i * 1.3;
      tentacles.push(tb);
    }
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x4ff0e0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(4.2);
    inner.add(halo);
    return { root, inner, tentacles, glowSprite: halo, glowBase: 4.2 };
  }

  function buildBrute(isBoss) {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.y = 1.3;
    root.add(inner);
    const body = em(G.bruteBody, matRock, inner);
    body.scale.set(1.15, 1.0, 1.22);
    em(G.bruteBody, matDark, inner, 0, 0.32, -0.15, 0, 0, 0).scale.set(1.02, 0.66, 1.08);
    [-1, 1].forEach((sx) => {
      em(G.bruteArm, matRock, inner, sx * 1.52, 0.05, 0.12, 0.1, 0, sx * 0.22);
      em(G.crawlerBody, matDark, inner, sx * 1.62, -0.42, 0.62).scale.setScalar(0.55);
      em(G.coneM, matMagma, inner, sx * 0.72, 0.88, -0.1, 0, 0, sx * -0.35);
      em(G.coneM, matMagma, inner, sx * 1.15, 0.55, -0.45, 0.3, 0, sx * -0.7, false).scale.setScalar(0.75);
      em(G.eyeS, matEyeOrange, inner, sx * 0.34, 0.18, 1.18, 0, 0, 0, false).scale.setScalar(1.25);
      em(G.bruteLeg, matDark, inner, sx * 0.6, -0.9, 0.1, 0, 0, 0);
    });
    em(new THREE.BoxGeometry(0.5, 0.16, 0.1), matMagma, inner, 0, -0.22, 1.24, 0, 0, 0, false);
    const core = em(G.coreS, matMagma, inner, 0, 0.1, 0.98, 0, 0, 0, false);
    core.scale.setScalar(isBoss ? 1.1 : 0.7);
    return { root, inner };
  }

  function buildQueen() {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    const body = em(G.queenBody, matPurple, inner);
    body.scale.set(1.0, 0.84, 1.0);
    em(G.queenBody, matTeal, inner, 0, -0.55, 0.1, 0, 0, 0).scale.set(0.78, 0.62, 0.78);
    em(G.queenEye, matEyePink, inner, 0, 0.1, 1.16, 0, 0, 0, false);
    em(G.queenEye, matDark, inner, 0, 0.1, 1.26, 0, 0, 0, false).scale.setScalar(0.36);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      em(G.coneM, matMagma, inner, Math.cos(a) * 0.95, 1.05, Math.sin(a) * 0.95, Math.sin(a) * -0.55, 0, Math.cos(a) * 0.55, false).scale.set(1.25, 1.25, 1.25);
    }
    const tentacles = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      const tb = em(G.queenTent, matTeal, inner, Math.cos(a) * 0.85, -1.85, Math.sin(a) * 0.85, Math.PI, 0, 0, false);
      tb.userData.phase = i * 1.1;
      tentacles.push(tb);
    }
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xff5ad0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(9);
    inner.add(halo);
    return { root, inner, tentacles, glowSprite: halo, glowBase: 9 };
  }

  function buildOverlord() {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.y = 1.75;
    root.add(inner);
    const body = em(G.overlordBody, matDark, inner);
    body.scale.set(1.2, 1.08, 1.26);
    em(G.bruteBody, matRock, inner, 0, 0.25, -0.2, 0, 0, 0).scale.set(1.15, 0.8, 1.12);
    [-1, 1].forEach((sx) => {
      em(G.overlordArm, matRock, inner, sx * 2.15, 0.05, 0.18, 0.12, 0, sx * 0.24);
      em(G.crawlerBody, matDark, inner, sx * 2.32, -0.55, 0.85).scale.setScalar(0.7);
      em(G.overlordSpike, matRock, inner, sx * 1.1, 1.15, -0.55, -0.35, 0, sx * -0.55);
      em(G.overlordSpike, matMagma, inner, sx * 0.62, 1.4, 0.1, -0.15, 0, sx * -0.28, false).scale.setScalar(0.75);
      em(G.eyeS, matEyePink, inner, sx * 0.38, 0.32, 1.42, 0, 0, 0, false).scale.setScalar(1.5);
      em(G.eyeS, matEyeOrange, inner, sx * 0.78, 0.05, 1.25, 0, 0, 0, false).scale.setScalar(0.95);
      em(G.bruteLeg, matDark, inner, sx * 0.72, -1.15, 0.1, 0, 0, 0);
    });
    const core = em(G.coreS, matMagma, inner, 0, 0.1, 1.42, 0, 0, 0, false);
    core.scale.setScalar(1.25);
    em(new THREE.BoxGeometry(0.72, 0.2, 0.12), matMagma, inner, 0, -0.42, 1.48, 0, 0, 0, false);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a4a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(11);
    inner.add(halo);
    return { root, inner, glowSprite: halo, glowBase: 11 };
  }

  /* ---------- وضعیت بازی ---------- */
  const state = {
    time: 0,
    dayTime: 0.16,
    dayK: 1,
    running: false,
    dead: false,
    won: false,
    px: 0,
    pz: 0,
    py: 0,
    vx: 0,
    vz: 0,
    knockVx: 0,
    knockVz: 0,
    yaw: 0,
    aimYaw: 0,
    aimX: 0,
    aimZ: 8,
    aimDist: 8,
    hp: 100,
    maxHp: 100,
    invuln: 0,
    dashTimer: 0,
    dashCd: 0,
    dashDx: 0,
    dashDz: 1,
    fireCd: 0,
    cannonIdx: 0,
    recoil: 0,
    score: 0,
    chain: 1,
    comboTimer: 0,
    maxChain: 1,
    kills: 0,
    waveIndex: -1,
    waveState: 'idle',
    waveCfg: null,
    queue: [],
    cursor: 0,
    spawnTimer: 0,
    clearTimer: 0,
    roarTimer: 0,
    god: false,
    devFast: false,
    aimPoint: new THREE.Vector3(),
  };
  const input = { mx: 0, my: 0, fire: false };
  let mouseFire = false;
  let autoAim = false;
  let pointerActive = false;
  const pointerNdc = new THREE.Vector2(0, 0);

  const enemies = [];
  const pickups = [];
  let deathSent = false;
  let victorySent = false;
  let bossRoarPlayed = false;
  let lastHitSound = -1;

  // دوربین
  const cam = {
    pos: new THREE.Vector3(0, 16, -18),
    look: new THREE.Vector3(0, 1.4, 4.6),
    shake: 0,
  };
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const fogDay = new THREE.Color('#3a2a66');
  const fogNight = new THREE.Color('#090818');
  const fogCol = new THREE.Color();
  const sunColDay = new THREE.Color('#ffe8cf');
  const sunColWarm = new THREE.Color('#ff9a6a');
  const hemiSkyDay = new THREE.Color('#a592f0');
  const hemiSkyNight = new THREE.Color('#3a2f7a');
  const hemiGndDay = new THREE.Color('#3c3458');
  const hemiGndNight = new THREE.Color('#120f24');

  /* ---------- کار با دشمنان ---------- */
  function nearestEnemy(px, pz, maxDist) {
    let best = null;
    let bd = maxDist * maxDist;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.spawnT < 0.4) continue;
      const d = (e.x - px) * (e.x - px) + (e.z - pz) * (e.z - pz);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  function enemyBaseStats(type, boss, wave) {
    const w = wave;
    if (type === 'crawler') return { hp: 30 + w * 3, speed: 4.9 + w * 0.11, radius: 1.1, damage: 8, hoverH: 0, score: 100, baseScale: 1.22 + Math.min(0.26, w * 0.018) };
    if (type === 'spitter') return { hp: 24 + w * 2.5, speed: 3.3 + w * 0.05, radius: 1.05, damage: 8, hoverH: 2.5, score: 150, baseScale: 1.22 };
    if (type === 'brute') {
      if (boss) return { hp: 460 + w * 10, speed: 2.8, radius: 2.4, damage: 22, hoverH: 0, score: 400, baseScale: 1.52 };
      return { hp: 170 + w * 7, speed: 2.75, radius: 1.9, damage: 14, hoverH: 0, score: 400, baseScale: 1.12 };
    }
    if (type === 'queen') return { hp: 800, speed: 3.2, radius: 2.1, damage: 12, hoverH: 4.8, score: 900, baseScale: 1.12 };
    return { hp: 1200, speed: 2.9, radius: 2.7, damage: 16, hoverH: 0, score: 1600, baseScale: 1.3 };
  }

  function spawnEnemy(type, { boss = false, name = '', x: fx, z: fz } = {}) {
    const cfg = WAVES[Math.max(0, state.waveIndex)] || WAVES[0];
    void cfg;
    const wave = Math.max(0, state.waveIndex);
    const st = enemyBaseStats(type, boss, wave);
    let x = fx;
    let z = fz;
    if (typeof x !== 'number' || typeof z !== 'number') {
      let tries = 0;
      do {
        const a = Math.random() * TAU;
        const r = 54 + Math.random() * 15;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        tries++;
      } while (Math.hypot(x - state.px, z - state.pz) < 20 && tries < 14);
    }
    let built;
    if (type === 'crawler') built = buildCrawler();
    else if (type === 'spitter') built = buildSpitter();
    else if (type === 'brute') built = buildBrute(boss);
    else if (type === 'queen') built = buildQueen();
    else built = buildOverlord();
    const root = built.root;
    root.scale.setScalar(st.baseScale * 0.05);
    root.position.set(x, alienTerrainHeight(x, z), z);
    enemyRoot.add(root);
    const e = {
      type,
      boss: !!boss,
      name: name || (boss ? 'غول بیگانگان' : ''),
      root,
      inner: built.inner,
      legs: built.legs || [],
      tentacles: built.tentacles || [],
      glowSprite: built.glowSprite || null,
      glowBase: built.glowBase || 0,
      baseScale: st.baseScale,
      radius: st.radius,
      hp: st.hp,
      maxHp: st.hp,
      speed: st.speed,
      damage: st.damage,
      hoverH: st.hoverH,
      score: st.score,
      x,
      z,
      yaw: Math.atan2(state.px - x, state.pz - z),
      spawnT: 0,
      hitPunch: 0,
      atkCd: 0.6,
      shootCd: 0.8 + Math.random() * 0.8,
      burstCd: 1.6 + Math.random() * 1.0,
      summonCd: 4.5,
      chargeCd: 3.5,
      chargeState: null,
      chargeT: 0,
      chargeDirX: 0,
      chargeDirZ: 0,
      slamT: 0,
      phase: Math.random() * 6.28,
      dead: false,
    };
    enemies.push(e);
    // جلوهٔ ظهور
    pVoid.burst({ x, y: alienTerrainHeight(x, z) + 1.2, z, n: boss ? 40 : 16, speed: boss ? 8 : 5, life: 0.7, size: 1.0, grow: 0.9, up: 2.2, spread: 1.2, drag: 1.2 });
    return e;
  }

  function dropPickup(x, z, type) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: type === 'health' ? 0x6effa8 : 0xffd166 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), mat);
    gem.scale.set(0.8, 1.35, 0.8);
    grp.add(gem);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: type === 'health' ? 0x5cffa0 : 0xffc75a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.scale.setScalar(2.4);
    grp.add(glow);
    scene.add(grp);
    pickups.push({ x, z, type, life: 16, grp, gem, phase: Math.random() * 6.28 });
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    enemyRoot.remove(e.root);
    const gy = alienTerrainHeight(e.x, e.z);
    const cy = gy + (e.hoverH || 0) + (e.boss ? 1.9 : 1.1);
    const n = e.boss ? 70 : e.type === 'brute' ? 32 : 20;
    pBoom.burst({ x: e.x, y: cy, z: e.z, n, speed: e.boss ? 13 : 8, life: 0.95, size: 1.15, grow: 1.0, up: 2.6, spread: 1.3, drag: 1.1 });
    pGoo.burst({ x: e.x, y: cy, z: e.z, n: Math.round(n * 0.6), speed: e.boss ? 10 : 6.5, life: 0.8, size: 1.0, grow: 0.8, up: 2.4, spread: 1.2, drag: 0.9 });
    cam.shake = Math.max(cam.shake, e.boss ? 0.65 : 0.18);
    state.kills += 1;
    if (state.comboTimer > 0) state.chain = Math.min(8, state.chain + 1);
    else state.chain = 1;
    state.comboTimer = 4.6;
    if (state.chain > state.maxChain) state.maxChain = state.chain;
    const gained = e.score * state.chain;
    state.score += gained;
    if (e.boss) {
      sounds.bossDie();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + 0.4;
        dropPickup(e.x + Math.cos(a) * 2.2, e.z + Math.sin(a) * 2.2, 'health');
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 1.1;
        dropPickup(e.x + Math.cos(a) * 3.0, e.z + Math.sin(a) * 3.0, 'score');
      }
    } else {
      sounds.enemyDie();
      const r = Math.random();
      if (r < 0.14) dropPickup(e.x, e.z, 'health');
      else if (r < 0.27) dropPickup(e.x, e.z, 'score');
    }
    if (callbacks.onKill) callbacks.onKill({ gained, chain: state.chain, type: e.type, boss: e.boss, x: e.x, z: e.z, name: e.name });
  }

  function damageEnemy(e, dmg) {
    if (e.dead) return;
    e.hp -= dmg;
    e.hitPunch = 1;
    if (state.time - lastHitSound > 0.055) {
      lastHitSound = state.time;
      sounds.enemyHit();
    }
    if (e.hp <= 0) killEnemy(e);
  }

  /* ---------- شلیک بازیکن ---------- */
  function fireEnemyBullet(e, ux, uz, speed, dmg, isVoid) {
    const gy = e.groundY ?? alienTerrainHeight(e.x, e.z);
    const oy = e.hoverH ? gy + e.hoverH : gy + (e.type === 'brute' ? 2.2 : 1.0);
    const ox = e.x + ux * e.radius * 0.8;
    const oz = e.z + uz * e.radius * 0.8;
    fireFromPool(isVoid ? voidPool : acidPool, ox, oy, oz, ux * speed, uz * speed, 4.2, dmg);
  }

  function radialBurst(e, n, speed, dmg) {
    const isVoid = e.type === 'queen' || e.type === 'overlord';
    const off = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU;
      fireEnemyBullet(e, Math.sin(a), Math.cos(a), speed, dmg, isVoid);
    }
    pVoid.burst({ x: e.x, y: (e.groundY ?? 0) + (e.hoverH || 2), z: e.z, n: 14, speed: 6, life: 0.55, size: 0.9, grow: 0.8, up: 1, spread: 1.2, drag: 1 });
  }

  function summonMinions(e, types) {
    if (enemies.filter((q) => !q.dead).length >= 20) return;
    types.forEach((t, i) => {
      if (enemies.length >= 24) return;
      const a = Math.random() * TAU;
      const r = 4.5 + i * 1.4;
      const sx = clamp(e.x + Math.cos(a) * r, -68, 68);
      const sz = clamp(e.z + Math.sin(a) * r, -68, 68);
      const m = spawnEnemy(t, { x: sx, z: sz });
      m.atkCd = 1.0;
    });
    pVoid.burst({ x: e.x, y: (e.groundY ?? 0) + 1.5, z: e.z, n: 26, speed: 7, life: 0.7, size: 1.0, grow: 0.9, up: 2, spread: 1.2, drag: 1 });
    sounds.alienShoot();
  }

  function computeAim() {
    const s = state;
    if (!autoAim) {
      if (pointerActive) {
        raycaster.setFromCamera(pointerNdc, camera);
        aimPlane.constant = -(s.py + 1.35);
        const hit = raycaster.ray.intersectPlane(aimPlane, tmpV);
        if (hit) {
          let dx = hit.x - s.px;
          let dz = hit.z - s.pz;
          const d = Math.hypot(dx, dz);
          if (d > 0.4) {
            const cl = Math.min(d, 55);
            s.aimX = s.px + (dx / d) * cl;
            s.aimZ = s.pz + (dz / d) * cl;
            s.aimDist = cl;
            // کمک نشانه‌گیری: اگر نشانه نزدیک دشمن است، روی او قفل شو
            let best = null;
            let bestScore = 0.34;
            for (let i = 0; i < enemies.length; i++) {
              const e = enemies[i];
              if (e.dead || e.spawnT < 0.35) continue;
              const ex = e.x - s.px;
              const ez = e.z - s.pz;
              const ed = Math.hypot(ex, ez);
              if (ed > 42) continue;
              const dot = (ex * dx + ez * dz) / (ed * d);
              const ang = Math.acos(clamp(dot, -1, 1));
              const tol = Math.max(0.2, Math.atan2(e.radius + 1.1, Math.max(3, ed)));
              if (ang < Math.min(tol, 0.36) && ang < bestScore) {
                bestScore = ang;
                best = e;
              }
            }
            if (best) {
              s.aimX = best.x;
              s.aimZ = best.z;
            }
            s.aimYaw = Math.atan2(s.aimX - s.px, s.aimZ - s.pz);
            return;
          }
        }
      }
    }
    const near = nearestEnemy(s.px, s.pz, 46);
    if (near) {
      s.aimX = near.x;
      s.aimZ = near.z;
      s.aimYaw = Math.atan2(near.x - s.px, near.z - s.pz);
      s.aimDist = Math.hypot(near.x - s.px, near.z - s.pz);
    } else {
      s.aimYaw = s.yaw;
      s.aimDist = 8;
    }
  }

  function shoot() {
    const s = state;
    let dx = s.aimX - s.px;
    let dz = s.aimZ - s.pz;
    let d = Math.hypot(dx, dz);
    if (d < 0.05) {
      dx = Math.sin(s.yaw);
      dz = Math.cos(s.yaw);
      d = 1;
    }
    dx /= d;
    dz /= d;
    const side = s.cannonIdx % 2 === 0 ? -1 : 1;
    s.cannonIdx += 1;
    const rx = dz;
    const rz = -dx;
    const bx = s.px + dx * 2.0 + rx * side * 0.84;
    const bz = s.pz + dz * 2.0 + rz * side * 0.84;
    const by = s.py + 1.62;
    fireFromPool(pbPool, bx, by, bz, dx * BULLET_SPEED, dz * BULLET_SPEED, 1.3, BULLET_DMG);
    s.recoil = 1;
    const flash = muzzleSprites[side < 0 ? 0 : 1];
    flash.material.opacity = 0.95;
    flash.scale.setScalar(1.7 + Math.random() * 0.7);
    pPlasma.spawn({ x: bx, y: by, z: bz, vx: dx * 6 + (Math.random() - 0.5) * 2, vy: 0.8, vz: dz * 6 + (Math.random() - 0.5) * 2, life: 0.16, size: 0.9, grow: 0.8 });
    sounds.laser();
    cam.shake = Math.min(0.14, cam.shake + 0.03);
  }

  function hitPlayer(dmg, sx, sz) {
    const s = state;
    if (s.dead || s.god) return false;
    if (s.invuln > 0 || s.dashTimer > 0) return false;
    s.hp = Math.max(0, s.hp - dmg);
    s.invuln = 0.78;
    cam.shake = Math.max(cam.shake, 0.42);
    let kx = s.px - sx;
    let kz = s.pz - sz;
    const kl = Math.hypot(kx, kz) || 1;
    kx /= kl;
    kz /= kl;
    s.knockVx = kx * 15;
    s.knockVz = kz * 15;
    sounds.hurt();
    pBoom.burst({ x: s.px, y: s.py + 1.5, z: s.pz, n: 14, speed: 6, life: 0.55, size: 0.95, grow: 0.8, up: 1.6, spread: 1.2, drag: 1 });
    if (callbacks.onPlayerHit) callbacks.onPlayerHit({ hp: s.hp, dmg });
    if (s.hp <= 0 && !deathSent) {
      deathSent = true;
      s.dead = true;
      s.fireCd = 0;
      mouseFire = false;
      pBoom.burst({ x: s.px, y: s.py + 1.4, z: s.pz, n: 90, speed: 14, life: 1.2, size: 1.3, grow: 1.1, up: 3.4, spread: 1.3, drag: 1 });
      pVoid.burst({ x: s.px, y: s.py + 1.4, z: s.pz, n: 50, speed: 10, life: 1.0, size: 1.1, grow: 1.0, up: 2.6, spread: 1.3, drag: 1 });
      cam.shake = 0.8;
      sounds.shieldDown();
      if (callbacks.onDeath) {
        callbacks.onDeath({
          score: s.score,
          kills: s.kills,
          maxChain: s.maxChain,
          waveIndex: s.waveIndex,
          time: s.time,
          chain: s.chain,
        });
      }
    }
    return true;
  }

  /* ---------- موج‌ها ---------- */
  function buildQueue(waveCfg) {
    const bosses = [];
    const regular = [];
    waveCfg.spawns.forEach((sp) => {
      for (let i = 0; i < sp.count; i++) {
        const item = { type: sp.type, boss: !!sp.boss, name: sp.name || '' };
        if (sp.boss) bosses.push(item);
        else regular.push(item);
      }
    });
    // ترتیب: غول‌ها اول، سپس بقیه
    const out = [...bosses, ...regular];
    return out;
  }

  function beginWave(i) {
    const s = state;
    s.waveIndex = i;
    s.waveCfg = WAVES[i];
    s.queue = buildQueue(WAVES[i]);
    s.cursor = 0;
    s.waveState = 'spawning';
    s.spawnTimer = 0.85;
    s.clearTimer = 0;
    bossRoarPlayed = false;
    sounds.waveStart();
    if (callbacks.onWaveStart) callbacks.onWaveStart({ index: i, total: WAVES.length, wave: WAVES[i] });
  }

  function updateWave(dt) {
    const s = state;
    const cfg = s.waveCfg;
    if (!cfg) return;
    if (s.waveState === 'spawning') {
      s.spawnTimer -= dt;
      if (s.roarTimer > 0) {
        s.roarTimer -= dt;
        if (s.roarTimer <= 0 && !bossRoarPlayed) {
          bossRoarPlayed = true;
          sounds.bossRoar();
        }
      }
      if (s.cursor < s.queue.length && enemies.length < cfg.maxAlive && s.spawnTimer <= 0) {
        const item = s.queue[s.cursor++];
        spawnEnemy(item.type, { boss: item.boss, name: item.name });
        if (item.boss) {
          s.spawnTimer = 1.15;
          s.roarTimer = 0.5;
          cam.shake = Math.max(cam.shake, 0.3);
        } else {
          s.spawnTimer = cfg.spawnGap * (0.8 + Math.random() * 0.5);
        }
      }
      if (s.cursor >= s.queue.length && enemies.length === 0) {
        const last = s.waveIndex >= WAVES.length - 1;
        const bonus = 120 + (s.waveIndex + 1) * 40;
        s.score += bonus;
        if (callbacks.onWaveClear) callbacks.onWaveClear({ index: s.waveIndex, bonus, last });
        if (last) {
          s.waveState = 'won';
          s.won = true;
          if (!victorySent) {
            victorySent = true;
            sounds.missionWin();
            if (callbacks.onVictory) {
              callbacks.onVictory({
                score: s.score,
                kills: s.kills,
                maxChain: s.maxChain,
                hp: s.hp,
                time: s.time,
                waveIndex: s.waveIndex,
              });
            }
          }
        } else {
          s.waveState = 'cleared';
          s.clearTimer = s.devFast ? 0.16 : 2.8;
          sounds.stageClear();
        }
      }
    } else if (s.waveState === 'cleared') {
      s.clearTimer -= dt;
      if (s.clearTimer <= 0) beginWave(s.waveIndex + 1);
    }
  }

  /* ---------- به‌روزرسانی بازیکن ---------- */
  function updatePlayer(dt) {
    const s = state;
    s.invuln = Math.max(0, s.invuln - dt);
    s.dashCd = Math.max(0, s.dashCd - dt);
    computeAim();
    s.yaw = angleLerp(s.yaw, s.aimYaw, 1 - Math.exp(-18 * dt));

    let mvx = input.mx;
    let mvz = input.my;
    const mlen = Math.hypot(mvx, mvz);
    if (mlen > 1) {
      mvx /= mlen;
      mvz /= mlen;
    }
    const moving = mlen > 0.08;

    if (s.dashTimer > 0) {
      s.dashTimer -= dt;
      s.vx = s.dashDx * 34;
      s.vz = s.dashDz * 34;
      if (Math.random() < 0.9) {
        pPlasma.spawn({
          x: s.px + (Math.random() - 0.5) * 1.2,
          y: s.py + 0.9 + Math.random() * 1.2,
          z: s.pz + (Math.random() - 0.5) * 1.2,
          vx: -s.dashDx * 5 + (Math.random() - 0.5) * 2,
          vy: 0.4 + Math.random(),
          vz: -s.dashDz * 5 + (Math.random() - 0.5) * 2,
          life: 0.34,
          size: 1.0,
          grow: 0.8,
        });
      }
    } else {
      const targetVx = (moving ? mvx * PLAYER_SPEED : 0) + s.knockVx;
      const targetVz = (moving ? mvz * PLAYER_SPEED : 0) + s.knockVz;
      s.knockVx = damp(s.knockVx, 0, 6, dt);
      s.knockVz = damp(s.knockVz, 0, 6, dt);
      s.vx = damp(s.vx, targetVx, 12, dt);
      s.vz = damp(s.vz, targetVz, 12, dt);
    }
    s.px += s.vx * dt;
    s.pz += s.vz * dt;
    const pr = Math.hypot(s.px, s.pz);
    if (pr > ARENA_R - 1.5) {
      const k = (ARENA_R - 1.5) / pr;
      s.px *= k;
      s.pz *= k;
    }
    s.py = alienTerrainHeight(s.px, s.pz);

    // مدل بازیکن
    const bob = Math.sin(s.time * 3.1) * 0.06;
    player.position.set(s.px, s.py + 1.25 + bob, s.pz);
    player.rotation.y = s.yaw;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    const lateral = mvx * fz - mvz * fx;
    player.rotation.z = damp(player.rotation.z, -lateral * 0.14, 8, dt);
    player.rotation.x = damp(player.rotation.x, (moving ? -0.03 : 0) + (s.dashTimer > 0 ? 0.1 : 0), 8, dt);
    s.recoil = damp(s.recoil, 0, 12, dt);
    playerInner.position.z = -s.recoil * 0.22;
    playerInner.rotation.x = -s.recoil * 0.03;
    hoverFlames.forEach((fl, i) => {
      const k = 0.85 + Math.random() * 0.3 + (s.dashTimer > 0 ? 0.7 : 0);
      fl.scale.set(1, k, 1);
      fl.material.opacity = 0.75 + Math.random() * 0.2;
      void i;
    });
    muzzleSprites.forEach((sp) => {
      sp.material.opacity = damp(sp.material.opacity, 0, 22, dt);
    });
    // چشمک‌زدن هنگام مصونیت
    const blink = s.invuln > 0 && s.dashTimer <= 0 && Math.floor(s.time * 22) % 2 === 0;
    playerInner.visible = !blink;
    playerLight.intensity = 8 + Math.sin(s.time * 4) * 1.5;

    // شلیک
    s.fireCd -= dt;
    const wantFire = (input.fire || mouseFire) && !s.dead;
    if (wantFire) {
      let guard = 0;
      while (s.fireCd <= 0 && guard < 3) {
        shoot();
        s.fireCd += FIRE_RATE;
        guard++;
      }
    }
    if (s.fireCd < 0) s.fireCd = 0;

    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.chain = 1;
    }
  }

  /* ---------- به‌روزرسانی دشمنان ---------- */
  function updateEnemies(dt) {
    const s = state;
    const t = s.time;
    const activeEnemies = enemies.length;
    for (let i = activeEnemies - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) {
        enemies.splice(i, 1);
        continue;
      }
      if (e.spawnT < 1) e.spawnT = Math.min(1, e.spawnT + dt / 0.42);
      const grow = e.spawnT < 1 ? 0.12 + 0.88 * (1 - Math.pow(1 - e.spawnT, 3)) : 1;
      e.hitPunch = damp(e.hitPunch, 0, 12, dt);
      e.root.scale.setScalar(e.baseScale * grow * (1 + e.hitPunch * 0.075));
      const active = e.spawnT > 0.5 && !s.dead;
      const dx = s.px - e.x;
      const dz = s.pz - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      const ux = dx / dist;
      const uz = dz / dist;
      let moveX = 0;
      let moveZ = 0;
      let faceYaw = Math.atan2(dx, dz);
      e.atkCd = Math.max(0, e.atkCd - dt);
      e.shootCd = Math.max(0, e.shootCd - dt);
      e.burstCd = Math.max(0, e.burstCd - dt);
      e.summonCd = Math.max(0, e.summonCd - dt);
      e.chargeCd = Math.max(0, e.chargeCd - dt);

      if (active) {
        if (e.type === 'crawler') {
          const weave = Math.sin(t * 2.6 + e.phase) * 0.28;
          moveX = (ux - uz * weave) * e.speed;
          moveZ = (uz + ux * weave) * e.speed;
          if (dist < e.radius + 1.35 && e.atkCd <= 0) {
            e.atkCd = 1.0;
            if (hitPlayer(e.damage, e.x, e.z)) e.hitPunch = 1;
          }
          const legAmp = e.spawnT >= 1 ? 0.45 : 0;
          for (const l of e.legs) l.pivot.rotation.x = Math.sin(t * 11 + l.phase) * legAmp;
        } else if (e.type === 'spitter') {
          if (dist < 13) {
            moveX = -ux * e.speed;
            moveZ = -uz * e.speed;
          } else if (dist > 23) {
            moveX = ux * e.speed;
            moveZ = uz * e.speed;
          } else {
            const dir = e.phase % 2 < 1 ? 1 : -1;
            moveX = -uz * e.speed * 0.85 * dir;
            moveZ = ux * e.speed * 0.85 * dir;
          }
          if (e.shootCd <= 0 && dist < 46) {
            e.shootCd = 2.3 + (e.phase % 1) * 0.6;
            fireEnemyBullet(e, ux, uz, 15.5, e.damage, false);
            sounds.alienShoot();
            pGoo.spawn({ x: e.x, y: (e.groundY ?? 0) + e.hoverH, z: e.z, vx: 0, vy: 0.5, vz: 0, life: 0.2, size: 1.0, grow: 0.6 });
          }
          for (const tb of e.tentacles) tb.rotation.x = Math.PI + Math.sin(t * 3 + tb.userData.phase) * 0.25;
        } else if (e.type === 'brute') {
          if (e.slamT > 0) {
            e.slamT -= dt;
            e.inner.scale.setScalar(1 + Math.sin((0.55 - e.slamT) * 26) * 0.045);
            if (e.slamT <= 0) {
              const rad = e.boss ? 5.4 : 4.2;
              spawnShockwave(e.x, e.z, rad, e.boss ? 0xff7a2a : 0xffa04a, 0.55);
              cam.shake = Math.max(cam.shake, e.boss ? 0.5 : 0.3);
              sounds.land();
              pBoom.burst({ x: e.x, y: (e.groundY ?? 0) + 0.6, z: e.z, n: 26, speed: 9, life: 0.7, size: 1.05, grow: 0.85, up: 2, spread: 0.6, drag: 1 });
              if (dist < rad + 0.9) hitPlayer(e.damage, e.x, e.z);
              e.inner.scale.setScalar(1);
            }
          } else if (dist < e.radius + 2.1 && e.atkCd <= 0) {
            e.atkCd = e.boss ? 2.5 : 2.2;
            e.slamT = 0.55;
          } else if (dist > e.radius + 0.7) {
            moveX = ux * e.speed;
            moveZ = uz * e.speed;
          }
        } else if (e.type === 'queen') {
          if (dist < 11) {
            moveX = -ux * e.speed;
            moveZ = -uz * e.speed;
          } else if (dist > 20) {
            moveX = ux * e.speed;
            moveZ = uz * e.speed;
          } else {
            const dir = e.phase % 2 < 1 ? 1 : -1;
            moveX = -uz * e.speed * 0.65 * dir;
            moveZ = ux * e.speed * 0.65 * dir;
          }
          if (e.burstCd <= 0) {
            e.burstCd = 3.4;
            radialBurst(e, 12, 12.5, 8);
            sounds.alienShoot();
          }
          if (e.summonCd <= 0) {
            e.summonCd = 8.5;
            summonMinions(e, ['crawler', 'crawler']);
          }
          if (dist < e.radius + 2.2 && e.atkCd <= 0) {
            e.atkCd = 1.2;
            hitPlayer(e.damage, e.x, e.z);
          }
          for (const tb of e.tentacles) tb.rotation.x = Math.PI + Math.sin(t * 2.2 + tb.userData.phase) * 0.3;
        } else if (e.type === 'overlord') {
          if (e.chargeState === 'windup') {
            e.chargeT -= dt;
            e.inner.rotation.z = Math.sin(t * 44) * 0.045;
            if (e.chargeT <= 0) {
              e.chargeState = 'dash';
              e.chargeT = 0.72;
              e.chargeDirX = ux;
              e.chargeDirZ = uz;
              sounds.dash();
            }
          } else if (e.chargeState === 'dash') {
            e.chargeT -= dt;
            moveX = e.chargeDirX * 24;
            moveZ = e.chargeDirZ * 24;
            faceYaw = Math.atan2(e.chargeDirX, e.chargeDirZ);
            if (Math.random() < 0.8) {
              pBoom.spawn({
                x: e.x + (Math.random() - 0.5) * 2,
                y: (e.groundY ?? 0) + 1 + Math.random() * 2,
                z: e.z + (Math.random() - 0.5) * 2,
                vx: (Math.random() - 0.5) * 2,
                vy: 0.8,
                vz: (Math.random() - 0.5) * 2,
                life: 0.35,
                size: 1.1,
                grow: 0.9,
              });
            }
            if (dist < e.radius + 1.7 && e.atkCd <= 0) {
              if (hitPlayer(24, e.x - e.chargeDirX * 2, e.z - e.chargeDirZ * 2)) e.atkCd = 0.6;
            }
            if (e.chargeT <= 0) {
              e.chargeState = null;
              e.chargeCd = 5.2;
              e.inner.rotation.z = 0;
            }
          } else {
            e.inner.rotation.z = 0;
            if (dist > e.radius + 1.2) {
              moveX = ux * e.speed;
              moveZ = uz * e.speed;
            }
            if (e.burstCd <= 0) {
              e.burstCd = 4.4;
              radialBurst(e, 14, 11.5, 10);
              sounds.alienShoot();
            }
            if (e.chargeCd <= 0 && dist > 7) {
              e.chargeCd = 6.0;
              e.chargeState = 'windup';
              e.chargeT = 0.75;
              sounds.bossRoar();
            }
            if (e.summonCd <= 0) {
              e.summonCd = 8.0;
              summonMinions(e, ['crawler', 'crawler', 'spitter']);
            }
            if (dist < e.radius + 2.2 && e.atkCd <= 0) {
              e.atkCd = 1.3;
              hitPlayer(e.damage, e.x, e.z);
            }
          }
        }
      }

      // فاصله‌گذاری از دیگر دشمنان
      for (let j = 0; j < enemies.length; j++) {
        if (j === i) continue;
        const o = enemies[j];
        if (o.dead) continue;
        const ddx = e.x - o.x;
        const ddz = e.z - o.z;
        const dd = Math.hypot(ddx, ddz);
        const minD = e.radius + o.radius + 0.35;
        if (dd > 0.001 && dd < minD) {
          const push = (minD - dd) * (o.boss ? 1.5 : 0.85);
          e.x += (ddx / dd) * push;
          e.z += (ddz / dd) * push;
        }
      }
      e.x += moveX * dt;
      e.z += moveZ * dt;
      const er = Math.hypot(e.x, e.z);
      const lim = ARENA_R - 1.5;
      if (er > lim) {
        e.x *= lim / er;
        e.z *= lim / er;
      }
      e.yaw = angleLerp(e.yaw, faceYaw, 1 - Math.exp(-8 * dt));
      const gy = alienTerrainHeight(e.x, e.z);
      e.groundY = gy;
      let ry = gy;
      if (e.hoverH) ry = gy + e.hoverH + Math.sin(t * 2.1 + e.phase) * 0.3;
      e.root.position.set(e.x, ry, e.z);
      e.root.rotation.y = e.yaw;
      if (e.type === 'queen') e.root.rotation.z = Math.sin(t * 1.3 + e.phase) * 0.05;
      if (e.glowSprite) {
        const k = 1 + Math.sin(t * 3 + e.phase) * 0.12;
        e.glowSprite.scale.setScalar(e.glowBase * k);
      }
      // ذرات آزاردهنده دور غول‌ها
      if (e.boss && Math.random() < 0.35) {
        pVoid.spawn({
          x: e.x + (Math.random() - 0.5) * e.radius * 2,
          y: gy + (e.hoverH || 1.6) + Math.random() * 1.5,
          z: e.z + (Math.random() - 0.5) * e.radius * 2,
          vx: 0,
          vy: 0.8 + Math.random(),
          vz: 0,
          life: 0.6,
          size: 0.9,
          grow: 0.5,
        });
      }
    }
  }

  /* ---------- به‌روزرسانی گلوله‌ها و برداشت‌ها ---------- */
  function updateBullets(dt) {
    const s = state;
    // گلوله‌های بازیکن
    for (let i = 0; i < pbPool.length; i++) {
      const b = pbPool[i];
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.grp.visible = false;
        continue;
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.grp.position.set(b.x, b.y, b.z);
      if (b.x * b.x + b.z * b.z > 84 * 84) {
        b.active = false;
        b.grp.visible = false;
        continue;
      }
      // برخورد با دشمن‌ها
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (e.dead || e.spawnT < 0.3) continue;
        const dx = e.x - b.x;
        const dz = e.z - b.z;
        const hr = e.radius + 0.55;
        if (dx * dx + dz * dz < hr * hr) {
          b.active = false;
          b.grp.visible = false;
          const ey = (e.groundY ?? 0) + (e.hoverH || 1.1);
          pGoo.burst({ x: b.x, y: b.y, z: b.z, n: 7, speed: 5.5, life: 0.4, size: 0.85, grow: 0.7, up: 0.6, spread: 1.2, drag: 1 });
          pPlasma.burst({ x: b.x, y: b.y, z: b.z, n: 4, speed: 4.5, life: 0.28, size: 0.85, grow: 0.6, up: 0.4, spread: 1.2, drag: 1 });
          void ey;
          damageEnemy(e, b.dmg);
          break;
        }
      }
    }
    // گلوله‌های دشمن
    const updateEb = (pool) => {
      for (let i = 0; i < pool.length; i++) {
        const b = pool[i];
        if (!b.active) continue;
        b.life -= dt;
        if (b.life <= 0) {
          b.active = false;
          b.grp.visible = false;
          continue;
        }
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.grp.position.set(b.x, b.y, b.z);
        b.glow.material.opacity = 0.75 + Math.sin(s.time * 16 + i) * 0.15;
        if (b.x * b.x + b.z * b.z > 90 * 90) {
          b.active = false;
          b.grp.visible = false;
          continue;
        }
        if (!s.dead) {
          const dx = b.x - s.px;
          const dz = b.z - s.pz;
          if (dx * dx + dz * dz < 1.3 * 1.3) {
            if (s.invuln <= 0 && s.dashTimer <= 0) {
              if (hitPlayer(b.dmg, b.x - b.vx * 0.05, b.z - b.vz * 0.05)) {
                b.active = false;
                b.grp.visible = false;
              }
            }
          }
        }
      }
    };
    updateEb(acidPool);
    updateEb(voidPool);
  }

  function updatePickups(dt) {
    const s = state;
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.grp);
        pickups.splice(i, 1);
        continue;
      }
      const gy = alienTerrainHeight(p.x, p.z);
      p.grp.position.set(p.x, gy + 1.15 + Math.sin(s.time * 2.6 + p.phase) * 0.18, p.z);
      p.gem.rotation.y += dt * 2.2;
      const dx = s.px - p.x;
      const dz = s.pz - p.z;
      const d = Math.hypot(dx, dz);
      if (!s.dead) {
        if (d < 5.2) {
          p.x += (dx / Math.max(0.2, d)) * 11 * dt;
          p.z += (dz / Math.max(0.2, d)) * 11 * dt;
        }
        if (d < 1.7) {
          if (p.type === 'health') {
            s.hp = Math.min(s.maxHp, s.hp + 16);
            sounds.heal();
            pGoo.burst({ x: p.x, y: gy + 1.2, z: p.z, n: 12, speed: 5, life: 0.6, size: 0.9, grow: 0.8, up: 1.6, spread: 1.2, drag: 1 });
          } else {
            const gained = 150 * s.chain;
            s.score += gained;
            sounds.pickup();
            pPlasma.burst({ x: p.x, y: gy + 1.2, z: p.z, n: 10, speed: 5, life: 0.5, size: 0.9, grow: 0.8, up: 1.4, spread: 1.2, drag: 1 });
            if (callbacks.onPickup) callbacks.onPickup({ type: 'score', gained, x: p.x, z: p.z });
          }
          if (p.type === 'health' && callbacks.onPickup) callbacks.onPickup({ type: 'health', hp: s.hp });
          scene.remove(p.grp);
          pickups.splice(i, 1);
        }
      }
    }
  }

  function updateShockwaves(dt) {
    for (let i = 0; i < shockwaves.length; i++) {
      const w = shockwaves[i];
      if (!w.active) continue;
      w.t += dt;
      const k = clamp(w.t / w.dur, 0, 1);
      const scale = w.radius * (1 - Math.pow(1 - k, 2.4));
      w.mesh.scale.setScalar(Math.max(0.01, scale));
      w.mesh.position.set(w.x, alienTerrainHeight(w.x, w.z) + 0.4, w.z);
      w.mat.opacity = (1 - k) * 0.85;
      if (k >= 1) {
        w.active = false;
        w.mesh.visible = false;
      }
    }
  }

  /* ---------- شب و روز ---------- */
  function updateDayNight(dt) {
    const s = state;
    s.dayTime = (s.dayTime + dt / DAY_LENGTH) % 1;
    const a = s.dayTime * TAU;
    sunDir.set(Math.cos(a) * 0.82, Math.sin(a), 0.26 + Math.cos(a) * 0.18).normalize();
    const elev = sunDir.y;
    const dayK = smoothstep(-0.12, 0.3, elev);
    const twilight = Math.exp(-Math.pow((elev - 0.03) / 0.22, 2));
    const dark = 1 - dayK;
    s.dayK = dayK;

    skyUniforms.uSunDir.value.copy(sunDir);
    skyUniforms.uDayK.value = dayK;
    skyUniforms.uTwilight.value = twilight;

    sunDisc.position.copy(sunDir).multiplyScalar(920);
    sunCore.position.copy(sunDisc.position);
    const sunVis = smoothstep(-0.14, 0.04, elev);
    sunDisc.material.opacity = sunVis * 0.92;
    sunCore.material.opacity = sunVis;
    sunDisc.visible = sunVis > 0.01;
    sunCore.visible = sunVis > 0.01;

    field.material.uniforms.uOpacity.value = 1 - dayK * 0.92;
    milky.material.uniforms.uOpacity.value = 0.62 * (1 - dayK * 0.9);
    field.points.visible = dayK < 0.99;
    milky.group.visible = dayK < 0.99;

    sunLight.position.set(s.px + sunDir.x * 90, s.py + sunDir.y * 90 + 8, s.pz + sunDir.z * 90);
    sunLight.target.position.set(s.px, s.py, s.pz);
    sunLight.intensity = 0.04 + 2.25 * dayK;
    sunLight.color.copy(sunColDay).lerp(sunColWarm, (1 - smoothstep(0, 0.45, elev)) * 0.85);
    sunLight.visible = dayK > 0.01;

    moonLight.position.set(s.px + planetDir.x * 85, s.py + 40, s.pz + planetDir.z * 85);
    moonLight.target.position.set(s.px, s.py, s.pz);
    moonLight.intensity = 0.15 + dark * 0.85;

    hemi.intensity = 0.2 + 0.26 * dayK;
    hemi.color.copy(hemiSkyNight).lerp(hemiSkyDay, dayK);
    hemi.groundColor.copy(hemiGndNight).lerp(hemiGndDay, dayK);

    fogCol.copy(fogNight).lerp(fogDay, dayK);
    if (scene.fog) scene.fog.color.copy(fogCol);

    planetGlow.material.opacity = 0.22 + dark * 0.2;
    planetRingMat.uniforms.uOpacity.value = 0.72 + dark * 0.24;
    crystalMatA.emissiveIntensity = 1.25 + dark * 1.5;
    crystalMatB.emissiveIntensity = 1.25 + dark * 1.6;
    fenceMats.forEach((m, i) => {
      m.opacity = (i === fenceMats.length - 1 ? 0.035 : 0.24) + dark * 0.16 + Math.sin(s.time * 2.2 + i) * 0.04;
    });
    bloom.strength = 0.56 + dark * 0.16;
    renderer.toneMappingExposure = 0.98 + dark * 0.1;
  }

  /* ---------- دوربین ---------- */
  function updateCamera(dt) {
    const s = state;
    const wide = camera.aspect < 0.85;
    const back = wide ? 25.0 : 19.0;
    const up = wide ? 10.5 : 7.6;
    const ahead = 9.5;
    tmpV.set(s.px, s.py + up, s.pz - back);
    tmpV2.set(s.px, s.py + (wide ? 2.2 : 2.3), s.pz + ahead);
    const k = 1 - Math.exp(-9 * dt);
    cam.pos.x += (tmpV.x - cam.pos.x) * k;
    cam.pos.y += (tmpV.y - cam.pos.y) * k;
    cam.pos.z += (tmpV.z - cam.pos.z) * k;
    cam.look.x += (tmpV2.x - cam.look.x) * k;
    cam.look.y += (tmpV2.y - cam.look.y) * k;
    cam.look.z += (tmpV2.z - cam.look.z) * k;
    camera.position.copy(cam.pos);
    if (cam.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * cam.shake;
      camera.position.y += (Math.random() - 0.5) * cam.shake;
      camera.position.z += (Math.random() - 0.5) * cam.shake * 0.5;
      cam.shake = damp(cam.shake, 0, 6.5, dt);
    }
    camera.lookAt(cam.look);
    const targetFov = s.dashTimer > 0 ? 61 : 54;
    camera.fov = damp(camera.fov, targetFov, 8, dt);
    camera.updateProjectionMatrix();
  }

  /* ---------- ورودی نشانه‌گیری ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  function updatePointerFromEvent(e) {
    const rect = dom.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  }
  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    updatePointerFromEvent(e);
    pointerActive = true;
  }
  function onPointerDown(e) {
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    updatePointerFromEvent(e);
    pointerActive = true;
    if (state.running && !state.dead) mouseFire = true;
  }
  function onPointerUp(e) {
    if (e.pointerType === 'touch') return;
    mouseFire = false;
  }
  function onContextMenu(e) {
    e.preventDefault();
  }
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('contextmenu', onContextMenu);

  /* ---------- API عمومی ---------- */
  function resetAll() {
    // حذف دشمنان
    enemies.forEach((e) => enemyRoot.remove(e.root));
    enemies.length = 0;
    pbPool.forEach((b) => { b.active = false; b.grp.visible = false; });
    acidPool.forEach((b) => { b.active = false; b.grp.visible = false; });
    voidPool.forEach((b) => { b.active = false; b.grp.visible = false; });
    shockwaves.forEach((w) => { w.active = false; w.mesh.visible = false; });
    pickups.forEach((p) => scene.remove(p.grp));
    pickups.length = 0;
    pPlasma.clear();
    pGoo.clear();
    pBoom.clear();
    pVoid.clear();
    deathSent = false;
    victorySent = false;
    bossRoarPlayed = false;
    const s = state;
    s.time = 0;
    s.dayTime = 0.16;
    s.dead = false;
    s.won = false;
    s.px = 0;
    s.pz = 0;
    s.py = alienTerrainHeight(0, 0);
    s.vx = 0;
    s.vz = 0;
    s.knockVx = 0;
    s.knockVz = 0;
    s.yaw = 0;
    s.aimYaw = 0;
    s.aimX = 0;
    s.aimZ = 10;
    s.aimDist = 10;
    s.hp = s.maxHp;
    s.invuln = 0;
    s.dashTimer = 0;
    s.dashCd = 0;
    s.fireCd = 0;
    s.cannonIdx = 0;
    s.recoil = 0;
    s.score = 0;
    s.chain = 1;
    s.comboTimer = 0;
    s.maxChain = 1;
    s.kills = 0;
    s.waveIndex = -1;
    s.waveState = 'idle';
    s.waveCfg = null;
    s.queue = [];
    s.cursor = 0;
    s.spawnTimer = 0;
    s.clearTimer = 0;
    s.roarTimer = 0;
    s.god = false;
    s.devFast = false;
    input.mx = 0;
    input.my = 0;
    input.fire = false;
    mouseFire = false;
    pointerActive = false;
    cam.pos.set(0, s.py + 7.6, -19.0);
    cam.look.set(0, s.py + 2.3, 9.5);
    cam.shake = 0;
    player.position.set(0, s.py + 1.25, 0);
    player.rotation.set(0, 0, 0);
    playerInner.visible = true;
    updateDayNight(0.001);
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function bossInfo() {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.boss && !e.dead && e.spawnT > 0.15) {
        return { name: e.name || 'غول بیگانگان', hp: Math.max(0, Math.ceil(e.hp)), maxHp: Math.ceil(e.maxHp), ratio: clamp(e.hp / e.maxHp, 0, 1), type: e.type };
      }
    }
    return null;
  }

  function buildSnapshot() {
    const s = state;
    return {
      hp: s.hp,
      maxHp: s.maxHp,
      score: s.score,
      chain: s.chain,
      comboTimer: Math.max(0, s.comboTimer),
      waveIndex: s.waveIndex,
      waveTotal: WAVES.length,
      waveTitle: s.waveCfg ? s.waveCfg.title : '',
      waveHint: s.waveCfg ? s.waveCfg.hint : '',
      waveState: s.waveState,
      alive: enemies.length,
      remaining: Math.max(0, s.queue.length - s.cursor) + enemies.length,
      boss: bossInfo(),
      dashCd: s.dashCd,
      dashRatio: clamp(1 - s.dashCd / 1.8, 0, 1),
      kills: s.kills,
      dayK: s.dayK,
      dayPhase: s.dayTime,
      time: s.time,
      dead: s.dead,
      won: s.won,
      maxChain: s.maxChain,
    };
  }

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;

    if (state.running) {
      if (!state.dead) updatePlayer(dt);
      else {
        state.invuln = Math.max(0, state.invuln - dt);
        for (const sp of muzzleSprites) sp.material.opacity = damp(sp.material.opacity, 0, 22, dt);
        playerInner.visible = Math.floor(state.time * 8) % 2 === 0 ? false : true;
      }
      if (!state.won) updateWave(dt);
      updateEnemies(dt);
      updateBullets(dt);
      updatePickups(dt);
      updateDayNight(dt);
      if (callbacks.onTick) callbacks.onTick(dt);
    } else {
      // ذرات و جلوه‌ها آرام تمام شوند
      for (const sp of muzzleSprites) sp.material.opacity = 0;
      updateDayNightVisualOnly(dt);
    }
    pPlasma.update(dt);
    pGoo.update(dt);
    pBoom.update(dt);
    pVoid.update(dt);
    updateShockwaves(dt);
    updateCamera(dt);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;

    if (state.running) {
      updateEngine(clamp(Math.hypot(state.vx, state.vz) / PLAYER_SPEED, 0, 1), state.dashTimer > 0 ? 1 : 0);
    }

    hudClock += dt;
    if (hudClock > 0.08) {
      hudClock = 0;
      if (callbacks.onSnapshot) callbacks.onSnapshot(buildSnapshot());
    }

    composer.render();
    raf = requestAnimationFrame(animate);
  }

  function updateDayNightVisualOnly() {
    // بدون جلو بردن زمان اصلی، فقط نور و ذرات ثابت بمانند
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

  resetAll();
  raf = requestAnimationFrame(animate);

  return {
    startMission() {
      stopEngine();
      resetAll();
      state.running = true;
      startEngine({ base: 42, range: 42, gain: 0.018 });
      beginWave(0);
      if (callbacks.onSnapshot) callbacks.onSnapshot(buildSnapshot());
    },
    setRunning(v) {
      state.running = !!v;
      if (!state.running) {
        mouseFire = false;
        updateEngine(0, 0);
      }
    },
    stopEngine() {
      stopEngine();
    },
    setMove(mx, my) {
      input.mx = clamp(mx || 0, -1, 1);
      input.my = clamp(my || 0, -1, 1);
    },
    setFire(v) {
      input.fire = !!v;
    },
    requestDash() {
      const s = state;
      if (!s.running || s.dead || s.dashCd > 0) return false;
      let dx = input.mx;
      let dz = input.my;
      const len = Math.hypot(dx, dz);
      if (len > 0.15) {
        dx /= len;
        dz /= len;
      } else {
        dx = Math.sin(s.yaw);
        dz = Math.cos(s.yaw);
      }
      s.dashDx = dx;
      s.dashDz = dz;
      s.dashTimer = 0.17;
      s.dashCd = 1.8;
      s.invuln = Math.max(s.invuln, 0.3);
      sounds.dash();
      pPlasma.burst({ x: s.px, y: s.py + 1.2, z: s.pz, n: 16, speed: 7, life: 0.42, size: 0.95, grow: 0.8, up: 0.8, spread: 1.1, drag: 1.2 });
      return true;
    },
    setAutoAim(v) {
      autoAim = !!v;
    },
    setDayTime(t) {
      state.dayTime = ((t % 1) + 1) % 1;
      updateDayNight(0.0001);
    },
    // ابزار آزمون خودکار (در رابط کاربری استفاده نمی‌شود)
    devSkipWave() {
      state.devFast = true;
      state.god = true;
      state.queue.length = 0;
      state.cursor = 0;
      for (const e of [...enemies]) {
        if (!e.dead) {
          e.hp = 1;
          killEnemy(e);
        }
      }
      return { waveIndex: state.waveIndex, waveState: state.waveState };
    },
    devEnemyPositions() {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      const out = [];
      const v = new THREE.Vector3();
      for (const e of enemies) {
        if (e.dead || e.spawnT < 0.35) continue;
        v.set(e.x, (e.groundY ?? alienTerrainHeight(e.x, e.z)) + (e.hoverH || 1.1), e.z).project(camera);
        out.push({
          type: e.type,
          boss: e.boss,
          hp: Math.round(e.hp),
          sx: Math.round((v.x * 0.5 + 0.5) * w),
          sy: Math.round((-v.y * 0.5 + 0.5) * h),
          inView: v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98,
          dist: Math.round(Math.hypot(e.x - state.px, e.z - state.pz)),
        });
      }
      return out;
    },
    getState() {
      return { ...buildSnapshot(), px: state.px, pz: state.pz, py: state.py, yaw: state.yaw, aimYaw: state.aimYaw };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      stopEngine();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('contextmenu', onContextMenu);
      env.dispose?.();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
