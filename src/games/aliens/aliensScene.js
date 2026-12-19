// صحنهٔ سه‌بعدی «نبرد بیگانگان»: میدان باز در سیاره‌ای بیگانه با سه کندو، نگهبانان غول‌سنگی،
// ملکهٔ کندو و سالار بیگانگان؛ دوربین سوم‌شخص نزدیک، رادار، شلیک سریع، دَش و گرافیک سینمایی

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
import { makeGlowTexture, makeHaloTexture } from '../../engine/textures.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { HIVES, BOSSES, BATTLE_PLANETS } from './aliensData.js';

const TAU = Math.PI * 2;
const DAY_LENGTH = 120;
const ARENA_R = 84;
const BULLET_SPEED = 74;
const PLAYER_SPEED = 9.6;
const MAX_CHAIN = 8;
const DASH_CD = 1.6;
const DASH_TIME = 0.2;

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
function angleLerp(a, b, k) {
  const d = ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return a + d * k;
}

/* ============================================================
   زمین سیارهٔ بیگانه: تپه‌های ملایم در میدان و کوهستان پیرامون
============================================================ */
export function alienTerrainHeight(x, z) {
  let h =
    Math.sin(x * 0.05 + 0.4) * 0.72 +
    Math.cos(z * 0.046) * 0.62 +
    Math.sin((x + z) * 0.03) * 0.95 +
    Math.sin(x * 0.12 + 1.2) * Math.cos(z * 0.1) * 0.32 +
    Math.sin(x * 0.22 + z * 0.07) * 0.14;
  const r = Math.hypot(x, z);
  if (r > 90) {
    const k = clamp((r - 90) / 52, 0, 1);
    const prof = k * k * (3 - 2 * k);
    const a = Math.atan2(z, x);
    const ridge = 18 + Math.abs(Math.sin(a * 3 + 0.6)) * 9 + Math.sin(a * 7 + 1.4) * 4 + Math.sin(a * 17 + 0.3) * 2;
    h += prof * ridge + k * 2;
  }
  return h;
}

/* ============================================================
   نویز و بافت‌های رویه‌ای
============================================================ */
function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm2(x, y, oct = 3) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise2(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

function makeAlienPlanetTexture(warm = false) {
  const W = 768;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const pal = warm
    ? [
        [240, 222, 190],
        [208, 178, 136],
        [170, 138, 100],
        [248, 234, 206],
        [196, 164, 124],
        [156, 126, 92],
      ]
    : [
        [232, 200, 158],
        [186, 134, 200],
        [112, 96, 188],
        [238, 214, 182],
        [112, 172, 198],
        [160, 106, 172],
      ];
  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const turb = fbm2(u * 6 + 1.2, v * 11, 3) - 0.5;
      const bandC = v + turb * 0.09;
      const band = 0.5 + 0.25 * Math.sin(bandC * Math.PI * 18 + Math.sin(bandC * 23) * 1.3) + 0.18 * Math.sin(bandC * Math.PI * 41 + 0.8);
      const idx = Math.max(0, Math.min(pal.length - 1, Math.floor(band * pal.length)));
      const cc = pal[idx];
      const streak = 0.9 + 0.2 * (fbm2(u * 22 + bandC * 18, v * 70, 2) - 0.5) + turb * 0.35;
      const o = (y * W + x) * 4;
      img.data[o] = clamp(cc[0] * streak, 0, 255);
      img.data[o + 1] = clamp(cc[1] * streak, 0, 255);
      img.data[o + 2] = clamp(cc[2] * streak, 0, 255);
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const rr = mulberry32(555);
  for (let i = 0; i < 10; i++) {
    const x = rr() * W;
    const y = 70 + rr() * (H - 140);
    const rx = 14 + rr() * 34;
    const ry = 4 + rr() * 9;
    for (const ox of [0, -W, W]) {
      g.save();
      g.translate(x + ox, y);
      g.scale(1, ry / rx);
      const gr = g.createRadialGradient(0, 0, 1, 0, 0, rx);
      gr.addColorStop(0, i % 2 ? 'rgba(255,240,210,0.5)' : warm ? 'rgba(180,130,90,0.34)' : 'rgba(255,170,210,0.34)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rx, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeGroundTextures(G) {
  const S = 512;
  const cAlbedo = document.createElement('canvas');
  cAlbedo.width = S;
  cAlbedo.height = S;
  const ga = cAlbedo.getContext('2d');
  const cEmis = document.createElement('canvas');
  cEmis.width = S;
  cEmis.height = S;
  const ge = cEmis.getContext('2d');
  const rr = mulberry32(4411);
  // سنگ بستر بر پایهٔ رنگ سطح دنیای انتخاب‌شده
  ga.fillStyle = G.base;
  ga.fillRect(0, 0, S, S);
  for (let i = 0; i < 4200; i++) {
    const x = rr() * S;
    const y = rr() * S;
    const r = 1 + rr() * 7;
    const v = rr();
    ga.fillStyle = v > 0.55 ? G.light : G.dark;
    ga.beginPath();
    ga.arc(x, y, r, 0, TAU);
    ga.fill();
  }
  // شکاف‌ها و رگه‌های نورانی
  ge.fillStyle = '#000000';
  ge.fillRect(0, 0, S, S);
  const drawCrack = (ctx, color, width, glow, seedShift, count = 16) => {
    const r2 = mulberry32(9000 + seedShift);
    for (let k = 0; k < count; k++) {
      let x = r2() * S;
      let y = r2() * S;
      let ang = r2() * TAU;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.shadowColor = glow;
      ctx.shadowBlur = glow ? 12 : 0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        ang += (r2() - 0.5) * 1.1;
        const len = 16 + r2() * 38;
        x += Math.cos(ang) * len;
        y += Math.sin(ang) * len;
        ctx.lineTo(x, y);
        if (r2() < 0.45) {
          const bx = x + Math.cos(ang + 1.2) * (10 + r2() * 20);
          const by = y + Math.sin(ang + 1.2) * (10 + r2() * 20);
          ctx.moveTo(x, y);
          ctx.lineTo(bx, by);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  };
  drawCrack(ga, G.crack, 2.8, '', 7, 18);
  drawCrack(ge, G.veinA, 1.35, G.glowA, 7, 7);
  drawCrack(ge, G.veinB, 1.0, G.glowB, 23, 4);
  const albedo = new THREE.CanvasTexture(cAlbedo);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(6, 6);
  albedo.anisotropy = 8;
  albedo.colorSpace = THREE.SRGBColorSpace;
  const emissive = new THREE.CanvasTexture(cEmis);
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  emissive.repeat.set(6, 6);
  emissive.anisotropy = 4;
  emissive.colorSpace = THREE.SRGBColorSpace;
  return { albedo, emissive };
}

function makeBumpTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  const rr = mulberry32(1234);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    const v = Math.round(80 + rr() * 100);
    g.fillStyle = `rgba(${v},${v},${v},${0.3 + rr() * 0.3})`;
    g.beginPath();
    g.arc(rr() * S, rr() * S, 1 + rr() * 5, 0, TAU);
    g.fill();
  }
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(18, 18);
  return tx;
}

/* ============================================================
   ساخت صحنه
============================================================ */
export function createAliensScene(container, callbacks = {}) {
  const planetData = BATTLE_PLANETS.find((p) => p.id === callbacks.planetId) || BATTLE_PLANETS[0];
  const E = planetData.env;
  const CR = planetData.creature || null;
  const PAL = (CR && CR.palette) || {
    body: 0x7a44c8, dark: 0x2a2440, accent: 0x2aa6a0, accentGlow: 0x18c8bc, rock: 0x443b62, magma: 0x5a1a06,
    glow: 0xff7a2a, eye: 0xb6ff5a, eyeGlow: 0x8dff2a, emissive: 0.5, accentEmissive: 0.45,
  };
  const AMB = (CR && CR.ambient) || { kind: 'ember', color: 0xff9a5a, gravity: -0.6, rise: 0.5, drift: 1.6, rate: 0.06 };
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, E.fogDensity);

  const camera = new THREE.PerspectiveCamera(E.fov, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 2800);
  const renderer = createRenderer(container);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const { composer, bloom, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.5,
    radius: 0.52,
    threshold: 0.83,
    vignette: 0.28,
    grain: 0.022,
    chroma: 0.001,
  });

  /* ---------- بافت‌ها و محیط ---------- */
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const env = makeEnvironment(renderer, {
    top: E.envMapTop,
    horizon: E.envMapHorizon,
    bottom: E.envMapBottom,
    sun: E.envMapSun,
  });
  const rand0 = mulberry32(202607);

  /* ---------- آسمان و سیارهٔ حلقه‌دار ---------- */
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uDayK: { value: 1 },
    uTwilight: { value: 0 },
    uDayZ: { value: new THREE.Color(E.skyDayZ) },
    uDayH: { value: new THREE.Color(E.skyDayH) },
    uNightZ: { value: new THREE.Color(E.skyNightZ) },
    uNightH: { value: new THREE.Color(E.skyNightH) },
    uTwilightCol: { value: new THREE.Color(E.twilightCol) },
    uHazeDay: { value: new THREE.Color(E.hazeDay) },
    uHazeNight: { value: new THREE.Color(E.hazeNight) },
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
      uniform vec3 uDayZ;
      uniform vec3 uDayH;
      uniform vec3 uNightZ;
      uniform vec3 uNightH;
      uniform vec3 uTwilightCol;
      uniform vec3 uHazeDay;
      uniform vec3 uHazeNight;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, -0.2, 1.0);
        vec3 zc = mix(uNightZ, uDayZ, uDayK);
        vec3 hc = mix(uNightH, uDayH, uDayK);
        vec3 col = mix(hc, zc, pow(smoothstep(0.0, 0.85, h), 0.55));
        float sd = max(dot(dir, uSunDir), 0.0);
        col += uTwilightCol * pow(sd, 2.4) * (0.46 * uTwilight) * (1.0 - smoothstep(0.0, 0.55, h));
        col += vec3(1.0, 0.8, 0.55) * pow(sd, 40.0) * (0.6 * uDayK + 0.2);
        col += uHazeDay * exp(-pow(h / 0.08, 2.0)) * (0.25 + 0.3 * uDayK);
        col += uHazeNight * exp(-pow((h - 0.04) / 0.12, 2.0)) * (1.0 - uDayK) * 0.7;
        if (dir.y < 0.0) {
          vec3 below = uNightZ * 1.5 + hc * 0.22 * uDayK;
          col = mix(col, below, smoothstep(0.0, -0.16, dir.y));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1400, 40, 24), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const field = createStarfield({ count: 2600, rMin: 620, rMax: 1200, size: 2.5, opacity: 1, seed: 88 });
  field.material.fog = false;
  scene.add(field.points);
  const milky = createMilkyWay({ count: 2600, rMin: 700, rMax: 1220, size: 2.1, opacity: 0.62, seed: 93, tilt: [0.95, 0.6, 0.3] });
  milky.material.fog = false;
  scene.add(milky.group);
  const nebula = createNebula({
    textures: { halo: haloTex },
    seed: 41,
    radius: 1000,
    configs: [
      { color: 0x8a3fd8, scale: 720, opacity: 0.13, pos: [560, 300, -740] },
      { color: 0x1f9fc8, scale: 640, opacity: 0.11, pos: [-600, 240, -640] },
      { color: 0xd83f8a, scale: 560, opacity: 0.09, pos: [-180, 460, 760] },
    ],
  });
  nebula.traverse((o) => {
    if (o.material) o.material.fog = false;
  });
  scene.add(nebula);

  const sunDir = new THREE.Vector3(0, 1, 0);
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6c0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunDisc.material.color.set(E.sunGlow);
  sunDisc.scale.setScalar(160 * E.sunScale);
  scene.add(sunDisc);
  const sunCore = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: E.sunCore, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunCore.scale.setScalar(50 * E.sunScale);
  scene.add(sunCore);

  // سیارهٔ حلقه‌دار غول‌آسا روی افق
  const planetDir = new THREE.Vector3(0.16, 0.125, 0.95).normalize();
  const planetTex = makeAlienPlanetTexture(!!E.showRingedPlanet);
  const planetTint = new THREE.Color(E.planetTint || '#ffffff');
  const planetMat = new THREE.MeshStandardMaterial({
    map: planetTex,
    color: planetTint,
    roughness: 1,
    metalness: 0,
    emissive: planetTint.clone().multiplyScalar(0.28),
    emissiveMap: planetTex,
    emissiveIntensity: 0.55,
    fog: false,
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(102, 48, 32), planetMat);
  planet.position.copy(planetDir).multiplyScalar(840);
  planet.rotation.z = 0.3;
  planet.rotation.y = 1.1;
  scene.add(planet);
  const planetRingMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0.82 },
      uColA: { value: new THREE.Color(E.ringColA || '#f5d1a4') },
      uColB: { value: new THREE.Color(E.ringColB || '#b390c8') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying vec3 vPos;
      void main() {
        float r = length(vPos.xy);
        float bands = 0.42 + 0.24 * sin(r * 0.42) + 0.18 * sin(r * 0.93 + 1.2) + 0.12 * sin(r * 2.1 + 0.4);
        float gap = smoothstep(168.0, 175.0, r) * (1.0 - smoothstep(184.0, 192.0, r));
        float alpha = smoothstep(120.0, 128.0, r) * (1.0 - smoothstep(206.0, 222.0, r)) * clamp(bands, 0.1, 1.0) * (1.0 - gap * 0.92);
        vec3 col = mix(uColA, uColB, 0.5 + 0.5 * sin(r * 0.3));
        gl_FragColor = vec4(col, alpha * uOpacity);
      }
    `,
  });
  const planetRing = new THREE.Mesh(new THREE.RingGeometry(120, 222, 128, 1), planetRingMat);
  planetRing.position.copy(planet.position);
  planetRing.rotation.x = -1.05;
  planetRing.rotation.y = 0.12;
  planetRing.rotation.z = 0.32;
  scene.add(planetRing);
  const planetGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: E.planetGlowColor || '#9a6bff', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  planetGlow.position.copy(planet.position);
  planetGlow.scale.setScalar(520);
  scene.add(planetGlow);
  const moonA = new THREE.Mesh(new THREE.SphereGeometry(17, 28, 20), new THREE.MeshStandardMaterial({ color: 0xc9d2f2, roughness: 0.95, metalness: 0.02 }));
  moonA.position.set(-0.42, 0.26, 0.87).normalize().multiplyScalar(900);
  scene.add(moonA);
  const moonB = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14), new THREE.MeshStandardMaterial({ color: 0xe7b9a8, roughness: 0.95 }));
  moonB.position.set(0.42, 0.48, 0.76).normalize().multiplyScalar(920);
  scene.add(moonB);
  planet.visible = !!E.showRingedPlanet;
  planetRing.visible = !!E.showRingedPlanet;
  planetGlow.visible = !!E.showRingedPlanet;
  moonA.visible = !!E.showMoons;
  moonB.visible = !!E.showMoons;
  if (nebula) nebula.visible = !!E.showNebula;

  /* ---------- نورها ---------- */
  const sunLight = new THREE.DirectionalLight(new THREE.Color(E.sunColor), E.sunIntensity);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -34;
  sunLight.shadow.camera.right = 34;
  sunLight.shadow.camera.top = 34;
  sunLight.shadow.camera.bottom = -34;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 240;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(E.hemiSkyDay), new THREE.Color(E.hemiGndDay), 0.72);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0x9a86ff, 0);
  scene.add(moonLight);
  scene.add(moonLight.target);
  const rimLight = new THREE.DirectionalLight(0x7a5cff, 0.55);
  rimLight.position.set(-60, 50, -80);
  scene.add(rimLight);

  /* ---------- زمین ---------- */
  const TERRAIN_SIZE = 330;
  const SEG = 160;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, SEG, SEG);
  terrainGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rr = mulberry32(909);
    const TB = E.terrainBase;
    const TA = E.terrainAccent;
    const TR = E.terrainRim;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = alienTerrainHeight(x, z);
      pos.setY(i, y);
      const r = Math.hypot(x, z);
      let shade = 0.52 + 0.08 * Math.sin(x * 0.09 + 1) * Math.cos(z * 0.08) + (rr() - 0.5) * 0.06 + y * 0.009;
      const teal = smoothstep(0.6, 0.92, 0.5 + 0.5 * Math.sin(x * 0.07 + z * 0.05) * Math.cos(x * 0.04 - z * 0.07));
      const rim = smoothstep(78, 118, r);
      shade = clamp(shade, 0.28, 0.85);
      const lin = Math.pow(shade, 2.0);
      colors[i * 3] = Math.min(1, lin * TB[0] + teal * TA[0] + rim * TR[0]);
      colors[i * 3 + 1] = Math.min(1, lin * TB[1] + teal * TA[1] + rim * TR[1]);
      colors[i * 3 + 2] = Math.min(1, lin * TB[2] + teal * TA[2] + rim * TR[2]);
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
  }
  const groundTex = makeGroundTextures(E.ground);
  const bumpTex = makeBumpTexture();
  const terrain = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: groundTex.albedo,
      emissiveMap: groundTex.emissive,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.52,
      bumpMap: bumpTex,
      bumpScale: 0.7,
      roughness: 0.9,
      metalness: 0.06,
      envMap: env,
      envMapIntensity: 0.22,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // صخره‌ها
  {
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.06, flatShading: true, envMap: env, envMapIntensity: 0.3 });
    const count = 280;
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
    while (placed < count && guard < 4000) {
      guard++;
      const a = rand0() * TAU;
      const r = 10 + Math.sqrt(rand0()) * 86;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x, z) < 8) continue;
      if (HIVES.some((h) => Math.hypot(x - h.x, z - h.z) < 9)) continue;
      const size = 0.26 + Math.pow(rand0(), 2.4) * 1.35;
      pp.set(x, alienTerrainHeight(x, z) + size * 0.22, z);
      eul.set(rand0() * TAU, rand0() * TAU, rand0() * TAU);
      q.setFromEuler(eul);
      sc.set(size * (0.8 + rand0() * 0.5), size * (0.55 + rand0() * 0.5), size * (0.8 + rand0() * 0.5));
      m4.compose(pp, q, sc);
      rocks.setMatrixAt(placed, m4);
      const kR = (0.62 + rand0() * 0.55) * 1.55;
      col.setRGB(E.rock[0] * kR, E.rock[1] * kR, E.rock[2] * kR);
      rocks.setColorAt(placed, col);
      placed++;
    }
    rocks.count = placed;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    scene.add(rocks);
  }

  // بلورهای بیگانه و ستون‌های سنگی
  const crystalMatA = new THREE.MeshStandardMaterial({
    color: 0x1c7a7c, emissive: 0x2fe6d0, emissiveIntensity: 1.4, roughness: 0.22, metalness: 0.3, envMap: env, envMapIntensity: 0.8,
  });
  const crystalMatB = new THREE.MeshStandardMaterial({
    color: 0x5a2c8c, emissive: 0xc06bff, emissiveIntensity: 1.4, roughness: 0.22, metalness: 0.3, envMap: env, envMapIntensity: 0.8,
  });
  {
    const rrc = mulberry32(7711);
    const clusters = 26;
    for (let i = 0; i < clusters; i++) {
      const a = (i / clusters) * TAU + rrc() * 0.2;
      const r = 50 + rrc() * 34;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      if (HIVES.some((h) => Math.hypot(cx - h.x, cz - h.z) < 10)) continue;
      const gy = alienTerrainHeight(cx, cz);
      const grp = new THREE.Group();
      grp.position.set(cx, gy, cz);
      const n = 2 + Math.floor(rrc() * 3);
      const useB = rrc() > 0.5;
      for (let k = 0; k < n; k++) {
        const h = 3.2 + rrc() * 7.2;
        const rad = 0.4 + rrc() * 0.5;
        const shard = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), useB ? crystalMatB : crystalMatA);
        const ang = rrc() * TAU;
        const off = rrc() * 1.4;
        shard.position.set(Math.cos(ang) * off, h * 0.42, Math.sin(ang) * off);
        shard.rotation.set((rrc() - 0.5) * 0.45, rrc() * TAU, (rrc() - 0.5) * 0.45);
        shard.castShadow = true;
        grp.add(shard);
      }
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: useB ? 0xb06bff : 0x55f0dd, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.position.y = 2.8;
      halo.scale.setScalar(8);
      grp.add(halo);
      scene.add(grp);
    }
  }

  // حصار انرژی و دکل‌های پیرامون میدان
  const fenceMats = [];
  {
    const pylonCount = 16;
    const pylonRadius = 89;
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
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 0.8, 6), pylonMat);
      base.position.y = 0.32;
      grp.add(base);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.15, 6.4, 6), pylonMat);
      pillar.position.y = 3.6;
      pillar.castShadow = true;
      grp.add(pillar);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), i % 2 ? pylonGlowA : pylonGlowB);
      tip.scale.set(1, 1.7, 1);
      tip.position.y = 7.7;
      grp.add(tip);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: i % 2 ? 0xff6ad5 : 0x5cf0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.position.y = 7.7;
      halo.scale.setScalar(6.5);
      grp.add(halo);
      scene.add(grp);
    }
    [1.4, 4.2, 7.0].forEach((y) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xc06bff, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false });
      fenceMats.push(mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(pylonRadius, 0.08, 6, 160), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      scene.add(ring);
    });
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x8a4bff, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    fenceMats.push(wallMat);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(pylonRadius, pylonRadius, 8, 72, 1, true), wallMat);
    wall.position.y = 4;
    scene.add(wall);
  }

  // سکوی فرود مرکزی
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    [5.4, 6.4].forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + (i ? 0.14 : 0.24), 64), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      scene.add(ring);
    });
  }

  /* ---------- بازیکن: مکانیکال جنگی شناور ---------- */
  const player = new THREE.Group();
  scene.add(player);
  const playerInner = new THREE.Group();
  player.add(playerInner);
  // بافت پنل بدنهٔ سفینهٔ بازیکن
  const playerHullTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const rr = mulberry32(515);
    g.fillStyle = '#e9edf5';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      const v = 206 + Math.floor(rr() * 38);
      g.fillStyle = `rgba(${v},${v + 2},${Math.min(255, v + 8)},${0.16 + rr() * 0.22})`;
      g.fillRect(rr() * 256, rr() * 256, 8 + rr() * 24, 1 + rr() * 2);
    }
    g.strokeStyle = 'rgba(92,104,132,0.6)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const q = i * 64 + 0.5;
      g.beginPath(); g.moveTo(0, q); g.lineTo(256, q); g.stroke();
      g.beginPath(); g.moveTo(q, 0); g.lineTo(q, 256); g.stroke();
    }
    g.fillStyle = 'rgba(191,141,52,0.85)';
    g.fillRect(0, 192, 256, 8);
    g.fillStyle = 'rgba(54,200,255,0.7)';
    g.fillRect(36, 24, 24, 9);
    g.fillRect(152, 214, 42, 8);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  })();
  const pHull = new THREE.MeshStandardMaterial({ color: 0xffffff, map: playerHullTex, bumpMap: playerHullTex, bumpScale: 0.05, roughness: 0.32, metalness: 0.62, envMap: env, envMapIntensity: 1.1 });
  const pDark = new THREE.MeshStandardMaterial({ color: 0x1b2236, roughness: 0.42, metalness: 0.66, envMap: env, envMapIntensity: 0.85 });
  const pGold = new THREE.MeshStandardMaterial({ color: 0xbf8d34, roughness: 0.32, metalness: 0.85, envMap: env, envMapIntensity: 1.15 });
  const pGlow = new THREE.MeshStandardMaterial({ color: 0x7fe8ff, emissive: 0x36c8ff, emissiveIntensity: 1.9, roughness: 0.2 });
  const pRed = new THREE.MeshStandardMaterial({ color: 0x3a0a10, emissive: 0xff4a5a, emissiveIntensity: 1.3, roughness: 0.4 });
  const pFlameMat = new THREE.MeshBasicMaterial({ color: 0x7fe4ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  const pp = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = playerInner, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  const prb = (w, h, d, r = 0.08, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) * 0.45));
  // بدنهٔ اصلی
  pp(prb(1.75, 0.62, 2.45, 0.16, 4), pHull, 0, 0, 0);
  pp(prb(1.28, 0.4, 1.1, 0.12), pHull, 0, -0.06, 1.5, 0.3, 0, 0);
  pp(prb(1.42, 0.5, 0.72, 0.12), pDark, 0, 0.04, -1.42);
  pp(prb(2.08, 0.24, 1.95, 0.1), pGold, 0, 0.34, -0.12);
  pp(prb(1.15, 0.1, 0.3, 0.04), pGlow, 0, 0.02, 2.02, 0, 0, 0, playerInner, false);
  // شانه‌ها و کابین
  [-1, 1].forEach((sgn) => {
    pp(prb(0.46, 0.42, 1.18, 0.12), pDark, sgn * 1.05, 0.5, 0.05, 0, 0, sgn * -0.12);
    pp(prb(0.5, 0.12, 0.86, 0.05), pGold, sgn * 1.08, 0.73, 0.05, 0, 0, sgn * -0.12, playerInner, false);
  });
  pp(prb(1.0, 0.58, 0.95, 0.16, 4), pHull, 0, 0.8, 0.08);
  pp(prb(0.78, 0.18, 0.1, 0.04), pGlow, 0, 0.86, 0.57, 0, 0, 0, playerInner, false);
  pp(prb(0.12, 0.38, 0.74, 0.04), pDark, 0, 1.22, -0.16);
  pp(prb(0.16, 0.08, 0.92, 0.03), pGold, 0, 1.44, -0.18, 0, 0, 0, playerInner, false);
  pp(new THREE.SphereGeometry(0.075, 10, 8), pRed, 0, 1.55, -0.42, 0, 0, 0, playerInner, false);
  // توپ‌های پلاسما
  const muzzleSprites = [];
  [-1, 1].forEach((sgn) => {
    const g = new THREE.Group();
    g.position.set(sgn * 0.86, 0.62, 0.14);
    playerInner.add(g);
    pp(prb(0.44, 0.44, 1.5, 0.1), pDark, 0, 0, 0.3, 0, 0, 0, g);
    pp(new THREE.CylinderGeometry(0.15, 0.17, 1.15, 12), pHull, 0, 0, 1.35, Math.PI / 2, 0, 0, g);
    pp(new THREE.TorusGeometry(0.18, 0.048, 8, 16), pGold, 0, 0, 1.86, 0, 0, 0, g, false);
    pp(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), pGlow, 0, 0, 1.93, Math.PI / 2, 0, 0, g, false);
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xa8f4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flash.position.set(0, 0, 2.18);
    flash.scale.setScalar(2.1);
    g.add(flash);
    muzzleSprites.push(flash);
  });
  // پادهای شناوری و شعله‌ها
  const hoverFlames = [];
  [-1, 1].forEach((sgn) => {
    pp(new THREE.CylinderGeometry(0.34, 0.42, 2.3, 14), pDark, sgn * 1.1, -0.22, -0.12, Math.PI / 2, 0, 0);
    pp(new THREE.TorusGeometry(0.38, 0.06, 8, 18), pGold, sgn * 1.1, -0.22, 0.86, 0, 0, 0, playerInner, false);
    const fl = pp(new THREE.ConeGeometry(0.28, 1.4, 12, 1, true), pFlameMat, sgn * 1.1, -0.42, -1.58, -Math.PI / 2, 0, 0, playerInner, false);
    hoverFlames.push(fl);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x66dcff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(sgn * 1.1, -0.35, -1.42);
    glow.scale.setScalar(1.7);
    playerInner.add(glow);
  });
  [-0.42, 0.42].forEach((x) => {
    pp(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 10), pDark, x, 0.28, -1.84, Math.PI / 2, 0, 0);
    pp(new THREE.ConeGeometry(0.24, 1.5, 10, 1, true), pFlameMat, x, 0.28, -2.72, -Math.PI / 2, 0, 0, playerInner, false);
  });
  [-1.02, 1.02].forEach((x) => pp(prb(0.12, 0.52, 1.36, 0.04), pGold, x, 0.22, 0.12, 0, 0, 0, playerInner, false));
  pp(new THREE.CylinderGeometry(0.02, 0.03, 1.55, 6), pDark, -0.62, 1.66, -0.6, 0.2, 0, -0.15, playerInner, false);
  const playerLight = new THREE.PointLight(0x66d8ff, 6.2, 15, 1.8);
  playerLight.position.set(0, 1.7, 0.4);
  player.add(playerLight);
  player.scale.setScalar(1.08);

  /* ---------- ذرات ---------- */
  const pPlasma = makeParticleSystem(scene, { count: 220, color: 0x8fe8ff, additive: true, gravity: 1.0, pointScale: 150 });
  const pGoo = makeParticleSystem(scene, { count: 240, color: 0x9dff4a, additive: true, gravity: 5.5, pointScale: 150 });
  const pBoom = makeParticleSystem(scene, { count: 240, color: 0xffb15a, additive: true, gravity: 5.0, pointScale: 150 });
  const pVoid = makeParticleSystem(scene, { count: 220, color: 0xff7ad8, additive: true, gravity: 1.4, pointScale: 150 });
  // ذرات محیطی وابسته به دنیای نبرد (اخگر مریخ، پلاسمای ناهید، جرقهٔ عطارد، بلور یخ تیتان)
  const pAmbient = makeParticleSystem(scene, { count: 120, color: AMB.color || 0xffb060, additive: true, gravity: AMB.gravity ?? -0.5, pointScale: 95 });
  let ambientTimer = 0;

  /* ---------- کندوها ---------- */
  const hives = [];
  {
    const hiveMoundMat = new THREE.MeshStandardMaterial({ color: 0x3a2a5e, roughness: 0.78, metalness: 0.15, flatShading: true, envMap: env, envMapIntensity: 0.4 });
    const hiveBodyMat = new THREE.MeshStandardMaterial({ color: 0x7a44c8, roughness: 0.4, metalness: 0.35, emissive: 0x6a1cc0, emissiveIntensity: 0.6, envMap: env, envMapIntensity: 0.7 });
    const hiveTendrilMat = new THREE.MeshStandardMaterial({ color: 0x2a9a94, roughness: 0.45, emissive: 0x16b8ac, emissiveIntensity: 0.4, envMap: env, envMapIntensity: 0.5 });
    const hiveCoreMat = () => new THREE.MeshStandardMaterial({ color: 0xffb0e8, emissive: 0xff36c0, emissiveIntensity: 2.2, roughness: 0.25 });
    HIVES.forEach((spec, index) => {
      const y = alienTerrainHeight(spec.x, spec.z);
      const grp = new THREE.Group();
      grp.position.set(spec.x, y, spec.z);
      const mound = new THREE.Mesh(new THREE.SphereGeometry(4.1, 20, 14), hiveMoundMat);
      mound.scale.set(1.18, 0.5, 1.18);
      mound.position.y = 0.5;
      mound.castShadow = true;
      mound.receiveShadow = true;
      grp.add(mound);
      const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), hiveBodyMat);
      bulb.scale.set(1.05, 0.95, 1.05);
      bulb.position.y = 2.35;
      bulb.castShadow = true;
      grp.add(bulb);
      const coreMat = hiveCoreMat();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.86, 18, 14), coreMat);
      core.position.y = 2.62;
      core.scale.set(1, 1.25, 1);
      grp.add(core);
      const tendrils = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.25;
        const h = 3.6 + (i % 2) * 1.2;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, h, 8), i % 2 ? hiveBodyMat : hiveTendrilMat);
        cone.position.set(Math.cos(a) * 1.7, 1.9 + h * 0.22, Math.sin(a) * 1.7);
        cone.rotation.set(Math.sin(a) * 0.42, 0, Math.cos(a) * -0.42);
        cone.castShadow = true;
        grp.add(cone);
        tendrils.push(cone);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.6;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.3, 7), hiveCoreMat());
        spike.material.emissiveIntensity = 1.6;
        spike.position.set(Math.cos(a) * 1.1, 3.4, Math.sin(a) * 1.1);
        spike.rotation.set(Math.sin(a) * -0.35, 0, Math.cos(a) * 0.35);
        grp.add(spike);
      }
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: 0xff4ad0, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.position.y = 2.7;
      halo.scale.setScalar(13);
      grp.add(halo);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xff4ad0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.16, 8, 48), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.5;
      grp.add(ring);
      scene.add(grp);
      hives.push({
        index,
        id: spec.id,
        name: spec.name,
        x: spec.x,
        y,
        z: spec.z,
        hp: spec.hp,
        maxHp: spec.hp,
        radius: 3.5,
        group: grp,
        core,
        bulb,
        halo,
        ring,
        ringMat,
        coreMat,
        tendrils,
        alive: true,
        hitPunch: 0,
        spawnCd: 1.4 + index * 0.7,
        phase: index * 2.1,
      });
    });
  }

  /* ---------- گلوله‌ها و موج‌ها ---------- */
  const pbGeo = new THREE.SphereGeometry(0.19, 8, 6);
  const pbMat = new THREE.MeshBasicMaterial({ color: 0xc8fbff });
  const ebGeo = new THREE.SphereGeometry(0.29, 10, 8);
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
      pool.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 0, dmg: 0, grp, glow, core, trail: 0 });
    }
    return pool;
  }
  const pbPool = makeBulletPool(46, pbMat, 2.8, 0x5fe4ff, 1.85);
  const acidPool = makeBulletPool(84, acidMat, 1, 0xa8ff4a, 2.3);
  const voidPool = makeBulletPool(52, voidMat, 1, 0xff6ad5, 2.5);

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

  const shockwaves = [];
  {
    const shockGeo = new THREE.RingGeometry(0.9, 1.0, 56);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      shockwaves.push({ active: false, mesh, mat, x: 0, z: 0, radius: 4, t: 0, dur: 0.55 });
    }
  }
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

  /* ---------- مواد و هندسهٔ دشمنان ---------- */
  // بافت پوست ارگانیک مشترک برای دشمنان (رفع ظاهر تک‌رنگ و ماکتی)
  const alienSkinTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const rr = mulberry32(616);
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      const x = rr() * 256;
      const y = rr() * 256;
      const r = 2 + Math.pow(rr(), 1.8) * 16;
      const v = rr() > 0.5 ? 232 : 92;
      const gr = g.createRadialGradient(x, y, 0.5, x, y, r);
      gr.addColorStop(0, `rgba(${v},${v},${v},${0.22 + rr() * 0.25})`);
      gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 26; i++) {
      let x = rr() * 256;
      let y = rr() * 256;
      g.strokeStyle = `rgba(40,36,52,${0.25 + rr() * 0.25})`;
      g.lineWidth = 1 + rr() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rr() - 0.5) * 42;
        y += (rr() - 0.5) * 42;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    return tx;
  })();
  const plasmaLike = (PAL.emissive || 0.5) > 0.9;
  const matPurple = new THREE.MeshStandardMaterial({ color: PAL.body, map: alienSkinTex, bumpMap: alienSkinTex, bumpScale: plasmaLike ? 0.12 : 0.22, roughness: plasmaLike ? 0.28 : 0.42, metalness: 0.3, emissive: PAL.glow, emissiveIntensity: PAL.emissive ?? 0.5, envMap: env, envMapIntensity: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: PAL.dark, map: alienSkinTex, bumpMap: alienSkinTex, bumpScale: 0.18, roughness: 0.62, metalness: 0.28, envMap: env, envMapIntensity: 0.45 });
  const matTeal = new THREE.MeshStandardMaterial({ color: PAL.accent, map: alienSkinTex, bumpMap: alienSkinTex, bumpScale: 0.2, roughness: 0.4, metalness: 0.34, emissive: PAL.accentGlow, emissiveIntensity: PAL.accentEmissive ?? 0.45, envMap: env, envMapIntensity: 0.6 });
  const matRock = new THREE.MeshStandardMaterial({ color: PAL.rock, roughness: 0.86, metalness: 0.1, flatShading: true, envMap: env, envMapIntensity: 0.3, emissive: PAL.rockGlow || 0x000000, emissiveIntensity: PAL.rockEmissive || 0 });
  const matMagma = new THREE.MeshStandardMaterial({ color: PAL.magma, emissive: PAL.glow, emissiveIntensity: 1.7 + (PAL.emissive || 0.5) * 0.8, roughness: 0.4 });
  const matEyeGreen = new THREE.MeshStandardMaterial({ color: PAL.eye, emissive: PAL.eyeGlow, emissiveIntensity: 2.4, roughness: 0.3 });
  const matEyeOrange = new THREE.MeshStandardMaterial({ color: PAL.eye, emissive: PAL.glow, emissiveIntensity: 2.5, roughness: 0.3 });
  const matEyePink = new THREE.MeshStandardMaterial({ color: PAL.eye, emissive: PAL.accentGlow, emissiveIntensity: 2.6, roughness: 0.3 });
  const creatureGlowColor = new THREE.Color(PAL.glow);
  const makeCreatureHalo = (scale, opacity) => {
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: creatureGlowColor, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(scale);
    return halo;
  };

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
    [-0.32, 0, 0.32].forEach((z, i) => em(G.coneS, matMagma, inner, 0, 0.52, z - 0.1, 0.1, 0, 0, false).scale.setScalar(0.72 - i * 0.12));
    em(G.coreS, matMagma, inner, 0, 0.34, -0.45, 0, 0, 0, false).scale.setScalar(0.42);
    const legs = [];
    [[-1, 0.42], [1, 0.42], [-1, -0.42], [1, -0.42]].forEach(([sx, z], i) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.6, -0.05, z);
      em(G.leg, matDark, pivot, sx * 0.34, -0.18, 0, 0, 0, sx * -0.75);
      inner.add(pivot);
      legs.push({ pivot, phase: i * 1.7 });
    });
    const crawlerHalo = makeCreatureHalo(2.9, plasmaLike ? 0.42 : 0.26);
    crawlerHalo.position.y = 0.8;
    inner.add(crawlerHalo);
    return { root, inner, legs, glowSprite: crawlerHalo, glowBase: 2.9 };
  }

  function buildSpitter() {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);
    const dome = em(G.spitterDome, matTeal, inner);
    dome.scale.set(1.05, 0.88, 1.05);
    em(G.coneM, matPurple, inner, 0, 0.72, 0, 0, 0, 0);
    em(G.eyeS, matEyeGreen, inner, 0, 0.02, 0.56, 0, 0, 0, false).scale.setScalar(1.85);
    em(G.torus, matMagma, inner, 0, -0.12, 0, 1.25, 0, 0.15, false);
    const core = em(G.coreS, matEyeGreen, inner, 0, 0.22, -0.1, 0, 0, 0, false);
    core.scale.setScalar(0.75);
    const tentacles = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const tb = em(G.tentacle, matPurple, inner, Math.cos(a) * 0.34, -0.72, Math.sin(a) * 0.34, Math.PI + Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, false);
      tb.userData.phase = i * 1.3;
      tentacles.push(tb);
    }
    const halo = makeCreatureHalo(4.2, 0.46);
    halo.position.copy(dome.position);
    inner.add(halo);
    return { root, inner, tentacles, glowSprite: halo, glowBase: 4.2 };
  }

  function buildBrute() {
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
    em(G.coreS, matMagma, inner, 0, 0.1, 0.98, 0, 0, 0, false).scale.setScalar(0.82);
    const bruteHalo = makeCreatureHalo(5.0, plasmaLike ? 0.4 : 0.24);
    inner.add(bruteHalo);
    return { root, inner, glowSprite: bruteHalo, glowBase: 5.0 };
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
    em(G.coreS, matEyePink, inner, 0, 0.35, -0.2, 0, 0, 0, false).scale.setScalar(1.5);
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
    const halo = makeCreatureHalo(9.5, 0.5);
    inner.add(halo);
    return { root, inner, tentacles, glowSprite: halo, glowBase: 9.5 };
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
    em(G.coreS, matMagma, inner, 0, 0.1, 1.42, 0, 0, 0, false).scale.setScalar(1.25);
    em(new THREE.BoxGeometry(0.72, 0.2, 0.12), matMagma, inner, 0, -0.42, 1.48, 0, 0, 0, false);
    const halo = makeCreatureHalo(11.5, 0.48);
    inner.add(halo);
    return { root, inner, glowSprite: halo, glowBase: 11.5 };
  }

  /* ---------- وضعیت بازی ---------- */
  const state = {
    time: 0,
    dayTime: 0.14,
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
    overcharge: 0,
    hivesDestroyed: 0,
    hivesTotal: hives.length,
    queenSpawned: false,
    queenDefeated: false,
    overlordSpawned: false,
    overlordDefeated: false,
    overlordDelay: 0,
    raidTimer: 2.6,
    god: false,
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
  let lastHitSound = -1;

  const cam = {
    pos: new THREE.Vector3(0, 7.6, -11),
    look: new THREE.Vector3(0, 1.8, 4),
    shake: 0,
    yaw: 0,
    wantYaw: 0,
    pitch: 0,
    wantPitch: 0,
    lookInput: 0,
    dragging: false,
    touchId: null,
    lastX: 0,
    lastY: 0,
  };
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const fogDay = new THREE.Color(E.fogDay);
  const fogNight = new THREE.Color(E.fogNight);
  const fogCol = new THREE.Color();
  const sunColDay = new THREE.Color(E.sunColor);
  const sunColWarm = new THREE.Color(E.sunWarm);
  const hemiSkyDay = new THREE.Color(E.hemiSkyDay);
  const hemiSkyNight = new THREE.Color(E.hemiSkyNight);
  const hemiGndDay = new THREE.Color(E.hemiGndDay);
  const hemiGndNight = new THREE.Color(E.hemiGndNight);

  /* ---------- توابع کمکی دشمنان ---------- */
  function aliveEnemyCount() {
    let n = 0;
    for (let i = 0; i < enemies.length; i++) if (!enemies[i].dead) n++;
    return n;
  }

  function nearestEnemy(px, pz, maxDist, includeHives = false) {
    let best = null;
    let bd = maxDist * maxDist;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.spawnT < 0.4) continue;
      const d = (e.x - px) * (e.x - px) + (e.z - pz) * (e.z - pz);
      if (d < bd) {
        bd = d;
        best = { kind: 'enemy', e, x: e.x, z: e.z, radius: e.radius, dist: Math.sqrt(d) };
      }
    }
    if (includeHives) {
      for (let i = 0; i < hives.length; i++) {
        const h = hives[i];
        if (!h.alive) continue;
        const d = (h.x - px) * (h.x - px) + (h.z - pz) * (h.z - pz);
        if (d < bd) {
          bd = d;
          best = { kind: 'hive', h, x: h.x, z: h.z, radius: h.radius, dist: Math.sqrt(d) };
        }
      }
    }
    return best;
  }

  function enemyBaseStats(type, tier) {
    if (type === 'crawler') return { hp: 34 + tier * 8, speed: 5.0 + tier * 0.14, radius: 1.1, damage: 8, hoverH: 0, score: 100, baseScale: 1.22 + Math.min(0.26, tier * 0.05) };
    if (type === 'spitter') return { hp: 28 + tier * 7, speed: 3.4 + tier * 0.06, radius: 1.05, damage: 8, hoverH: 2.6, score: 150, baseScale: 1.22 };
    if (type === 'brute') return { hp: 210 + tier * 25, speed: 2.8, radius: 1.9, damage: 14, hoverH: 0, score: 350, baseScale: 1.12 };
    if (type === 'queen') return { hp: BOSSES.queen.hp, speed: 3.3, radius: 2.15, damage: 12, hoverH: 4.8, score: 1000, baseScale: 1.15 };
    return { hp: BOSSES.overlord.hp, speed: 3.0, radius: 2.7, damage: 16, hoverH: 0, score: 1800, baseScale: 1.3 };
  }

  function pickSpawnPoint(minPlayerDist = 24) {
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 16; tries++) {
      const a = Math.random() * TAU;
      const r = 58 + Math.random() * 20;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (Math.hypot(x - state.px, z - state.pz) > minPlayerDist) break;
    }
    return { x, z };
  }

  function spawnEnemy(type, { boss = false, name = '', x: fx, z: fz } = {}) {
    const tier = state.hivesDestroyed;
    const st = enemyBaseStats(type, tier);
    let x = fx;
    let z = fz;
    if (typeof x !== 'number' || typeof z !== 'number') {
      const p = pickSpawnPoint(24);
      x = p.x;
      z = p.z;
    }
    let built;
    if (type === 'crawler') built = buildCrawler();
    else if (type === 'spitter') built = buildSpitter();
    else if (type === 'brute') built = buildBrute();
    else if (type === 'queen') built = buildQueen();
    else built = buildOverlord();
    const root = built.root;
    root.scale.setScalar(st.baseScale * 0.05);
    root.position.set(x, alienTerrainHeight(x, z), z);
    enemyRoot.add(root);
    const e = {
      type,
      boss: !!boss,
      name: name || '',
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
      atkCd: 0.7,
      shootCd: 0.9 + Math.random() * 0.8,
      burstCd: 1.8 + Math.random() * 1.0,
      summonCd: 4.5,
      chargeCd: 3.6,
      chargeState: null,
      chargeT: 0,
      chargeDirX: 0,
      chargeDirZ: 0,
      slamT: 0,
      phase: Math.random() * 6.28,
      dead: false,
    };
    enemies.push(e);
    pVoid.burst({ x, y: alienTerrainHeight(x, z) + 1.2, z, n: boss ? 46 : 16, speed: boss ? 8 : 5, life: 0.7, size: 1.0, grow: 0.9, up: 2.2, spread: 1.2, drag: 1.2 });
    return e;
  }

  function spawnQueen() {
    if (state.queenSpawned) return;
    state.queenSpawned = true;
    spawnEnemy('queen', { boss: true, name: BOSSES.queen.name, x: 0, z: -66 });
    sounds.bossRoar();
    cam.shake = Math.max(cam.shake, 0.45);
    if (callbacks.onBossSpawn) callbacks.onBossSpawn({ kind: 'queen', name: BOSSES.queen.name });
  }

  function spawnOverlord() {
    if (state.overlordSpawned) return;
    state.overlordSpawned = true;
    spawnEnemy('overlord', { boss: true, name: BOSSES.overlord.name, x: 0, z: 68 });
    sounds.bossRoar();
    cam.shake = Math.max(cam.shake, 0.55);
    if (callbacks.onBossSpawn) callbacks.onBossSpawn({ kind: 'overlord', name: BOSSES.overlord.name });
  }

  function dropPickup(x, z, type) {
    const color = type === 'health' ? 0x6effa8 : type === 'overcharge' ? 0x6fe8ff : 0xffd166;
    const grp = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshBasicMaterial({ color }));
    gem.scale.set(0.8, 1.4, 0.8);
    grp.add(gem);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.scale.setScalar(2.6);
    grp.add(glow);
    scene.add(grp);
    pickups.push({ x, z, type, life: 18, grp, gem, phase: Math.random() * 6.28 });
  }

  function bumpChain() {
    if (state.comboTimer > 0) state.chain = Math.min(MAX_CHAIN, state.chain + 1);
    else state.chain = 1;
    state.comboTimer = 4.6;
    if (state.chain > state.maxChain) state.maxChain = state.chain;
  }

  function victoryPayload() {
    return {
      score: state.score,
      kills: state.kills,
      maxChain: state.maxChain,
      hp: state.hp,
      time: state.time,
      hivesDestroyed: state.hivesDestroyed,
    };
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    enemyRoot.remove(e.root);
    const gy = alienTerrainHeight(e.x, e.z);
    const cy = gy + (e.hoverH || 0) + (e.boss ? 1.9 : 1.1);
    const n = e.boss ? 80 : e.type === 'brute' ? 34 : 20;
    pBoom.burst({ x: e.x, y: cy, z: e.z, n, speed: e.boss ? 14 : 8, life: 0.95, size: 1.15, grow: 1.0, up: 2.6, spread: 1.3, drag: 1.1 });
    pGoo.burst({ x: e.x, y: cy, z: e.z, n: Math.round(n * 0.6), speed: e.boss ? 10 : 6.5, life: 0.8, size: 1.0, grow: 0.8, up: 2.4, spread: 1.2, drag: 0.9 });
    cam.shake = Math.max(cam.shake, e.boss ? 0.7 : 0.2);
    state.kills += 1;
    bumpChain();
    const gained = e.score * state.chain;
    state.score += gained;
    if (e.boss) {
      sounds.bossDie();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.4;
        dropPickup(e.x + Math.cos(a) * 2.4, e.z + Math.sin(a) * 2.4, i < 2 ? 'health' : 'score');
      }
      dropPickup(e.x, e.z, 'overcharge');
    } else {
      sounds.enemyDie();
      const r = Math.random();
      if (r < 0.14) dropPickup(e.x, e.z, 'health');
      else if (r < 0.25) dropPickup(e.x, e.z, 'score');
      else if (r < 0.29) dropPickup(e.x, e.z, 'overcharge');
    }
    if (e.type === 'queen') {
      state.queenDefeated = true;
      if (state.hivesDestroyed >= state.hivesTotal) state.overlordDelay = 1.4;
    }
    if (e.type === 'overlord') {
      state.overlordDefeated = true;
      state.won = true;
      if (!victorySent) {
        victorySent = true;
        sounds.missionWin();
        if (callbacks.onVictory) callbacks.onVictory(victoryPayload());
      }
    }
    if (callbacks.onKill) callbacks.onKill({ gained, chain: state.chain, type: e.type, boss: e.boss, name: e.name });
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

  function damageHive(h, dmg) {
    if (!h.alive) return;
    h.hp -= dmg;
    h.hitPunch = 1;
    if (state.time - lastHitSound > 0.055) {
      lastHitSound = state.time;
      sounds.enemyHit();
    }
    if (h.hp <= 0) destroyHive(h);
  }

  function destroyHive(h) {
    if (!h.alive) return;
    h.alive = false;
    h.core.visible = false;
    h.halo.visible = false;
    h.ring.visible = false;
    h.tendrils.forEach((t) => {
      t.scale.y *= 0.62;
      t.rotation.z += 0.4;
    });
    h.bulb.visible = false;
    const gy = h.y;
    pBoom.burst({ x: h.x, y: gy + 2.6, z: h.z, n: 80, speed: 14, life: 1.1, size: 1.25, grow: 1.1, up: 3.4, spread: 1.3, drag: 1 });
    pVoid.burst({ x: h.x, y: gy + 2.4, z: h.z, n: 60, speed: 11, life: 1.0, size: 1.15, grow: 1.0, up: 3, spread: 1.3, drag: 1 });
    spawnShockwave(h.x, h.z, 13, 0xff5ad0, 0.8);
    cam.shake = Math.max(cam.shake, 0.75);
    sounds.bossDie();
    state.hivesDestroyed += 1;
    state.kills += 1;
    state.chain = Math.min(MAX_CHAIN, state.chain + 2);
    state.comboTimer = Math.max(state.comboTimer, 6);
    if (state.chain > state.maxChain) state.maxChain = state.chain;
    const gained = 800 * state.chain;
    state.score += gained;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      dropPickup(h.x + Math.cos(a) * 3.6, h.z + Math.sin(a) * 3.6, i === 0 ? 'health' : i === 1 ? 'score' : 'overcharge');
    }
    dropPickup(h.x - 2.2, h.z + 2.6, 'health');
    if (callbacks.onHiveDestroyed) {
      callbacks.onHiveDestroyed({
        index: h.index,
        name: h.name,
        bonus: gained,
        remaining: hives.filter((q) => q.alive).length,
      });
    }
    if (state.hivesDestroyed >= 2 && !state.queenSpawned) {
      state.queenSpawnDelay = 1.5;
    }
    if (state.hivesDestroyed >= state.hivesTotal && state.queenDefeated && !state.overlordSpawned) {
      state.overlordDelay = 1.4;
    }
  }

  /* ---------- شلیک بازیکن ---------- */
  function fireEnemyBullet(e, ux, uz, speed, dmg, isVoid) {
    const gy = e.groundY ?? alienTerrainHeight(e.x, e.z);
    const oy = e.hoverH ? gy + e.hoverH : gy + (e.type === 'brute' ? 2.2 : 1.0);
    const ox = e.x + ux * e.radius * 0.8;
    const oz = e.z + uz * e.radius * 0.8;
    fireFromPool(isVoid ? voidPool : acidPool, ox, oy, oz, ux * speed, uz * speed, 4.4, dmg);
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
    if (aliveEnemyCount() >= 22) return;
    types.forEach((t, i) => {
      if (enemies.length >= 28) return;
      const a = Math.random() * TAU;
      const r = 4.5 + i * 1.4;
      const sx = clamp(e.x + Math.cos(a) * r, -78, 78);
      const sz = clamp(e.z + Math.sin(a) * r, -78, 78);
      const m = spawnEnemy(t, { x: sx, z: sz });
      m.atkCd = 1.0;
    });
    pVoid.burst({ x: e.x, y: (e.groundY ?? 0) + 1.5, z: e.z, n: 26, speed: 7, life: 0.7, size: 1.0, grow: 0.9, up: 2, spread: 1.2, drag: 1 });
    sounds.alienShoot();
  }

  function computeAim() {
    const s = state;
    if (!autoAim && pointerActive) {
      raycaster.setFromCamera(pointerNdc, camera);
      aimPlane.constant = -(s.py + 1.45);
      const hit = raycaster.ray.intersectPlane(aimPlane, tmpV);
      if (hit) {
        const dx = hit.x - s.px;
        const dz = hit.z - s.pz;
        const d = Math.hypot(dx, dz);
        if (d > 0.4) {
          const cl = Math.min(d, 56);
          s.aimX = s.px + (dx / d) * cl;
          s.aimZ = s.pz + (dz / d) * cl;
          s.aimDist = cl;
          // کمک نشانه‌گیری روی دشمنان و کندوها
          let best = null;
          let bestAng = 0.36;
          let bx = 0;
          let bz = 0;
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
            if (ang < Math.min(tol, 0.36) && ang < bestAng) {
              bestAng = ang;
              best = 'enemy';
              bx = e.x;
              bz = e.z;
            }
          }
          for (let i = 0; i < hives.length; i++) {
            const h = hives[i];
            if (!h.alive) continue;
            const hx = h.x - s.px;
            const hz = h.z - s.pz;
            const hd = Math.hypot(hx, hz);
            if (hd > 48) continue;
            const dot = (hx * dx + hz * dz) / (hd * d);
            const ang = Math.acos(clamp(dot, -1, 1));
            const tol = Math.max(0.22, Math.atan2(h.radius + 1.2, Math.max(3, hd)));
            if (ang < Math.min(tol, 0.36) && ang < bestAng) {
              bestAng = ang;
              best = 'hive';
              bx = h.x;
              bz = h.z;
            }
          }
          if (best) {
            s.aimX = bx;
            s.aimZ = bz;
          }
          s.aimYaw = Math.atan2(s.aimX - s.px, s.aimZ - s.pz);
          return;
        }
      }
    }
    const near = nearestEnemy(s.px, s.pz, 46, true);
    if (near) {
      s.aimX = near.x;
      s.aimZ = near.z;
      s.aimYaw = Math.atan2(near.x - s.px, near.z - s.pz);
      s.aimDist = near.dist;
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
    const bx = s.px + dx * 2.1 + rx * side * 0.96;
    const bz = s.pz + dz * 2.1 + rz * side * 0.96;
    const by = s.py + 1.72;
    const boosted = s.overcharge > 0;
    fireFromPool(pbPool, bx, by, bz, dx * BULLET_SPEED, dz * BULLET_SPEED, 1.25, boosted ? 17 : 15);
    s.recoil = 1;
    const flash = muzzleSprites[side < 0 ? 0 : 1];
    flash.material.opacity = 0.95;
    flash.scale.setScalar(1.8 + Math.random() * 0.7);
    pPlasma.spawn({
      x: bx, y: by, z: bz,
      vx: dx * 6 + (Math.random() - 0.5) * 2, vy: 0.8, vz: dz * 6 + (Math.random() - 0.5) * 2,
      life: 0.16, size: 0.9, grow: 0.8,
    });
    sounds.laser();
    cam.shake = Math.min(0.14, cam.shake + 0.03);
  }

  function hitPlayer(dmg, sx, sz) {
    const s = state;
    if (s.dead || s.god) return false;
    if (s.invuln > 0 || s.dashTimer > 0) return false;
    s.hp = Math.max(0, s.hp - dmg);
    s.invuln = 0.78;
    cam.shake = Math.max(cam.shake, 0.45);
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
      mouseFire = false;
      pBoom.burst({ x: s.px, y: s.py + 1.4, z: s.pz, n: 95, speed: 14, life: 1.2, size: 1.3, grow: 1.1, up: 3.4, spread: 1.3, drag: 1 });
      pVoid.burst({ x: s.px, y: s.py + 1.4, z: s.pz, n: 55, speed: 10, life: 1.0, size: 1.1, grow: 1.0, up: 2.6, spread: 1.3, drag: 1 });
      cam.shake = 0.85;
      sounds.shieldDown();
      if (callbacks.onDeath) {
        callbacks.onDeath({ ...victoryPayload(), reason: 'death' });
      }
    }
    return true;
  }

  /* ---------- به‌روزرسانی بازیکن ---------- */
  function updatePlayer(dt) {
    const s = state;
    s.invuln = Math.max(0, s.invuln - dt);
    s.dashCd = Math.max(0, s.dashCd - dt);
    if (s.overcharge > 0) s.overcharge = Math.max(0, s.overcharge - dt);
    computeAim();
    s.yaw = angleLerp(s.yaw, s.aimYaw, 1 - Math.exp(-11 * dt));

    // حرکت نسبت به جهت دید دوربین: W رو به جلو، D به راستِ صفحه
    const camFwdX = Math.sin(cam.yaw);
    const camFwdZ = Math.cos(cam.yaw);
    const camRightX = -Math.cos(cam.yaw);
    const camRightZ = Math.sin(cam.yaw);
    let mvx = camRightX * input.mx + camFwdX * input.my;
    let mvz = camRightZ * input.mx + camFwdZ * input.my;
    const mlen = Math.hypot(mvx, mvz);
    if (mlen > 1) {
      mvx /= mlen;
      mvz /= mlen;
    }
    const moving = mlen > 0.08;

    if (s.dashTimer > 0) {
      s.dashTimer -= dt;
      s.vx = s.dashDx * 36;
      s.vz = s.dashDz * 36;
      if (Math.random() < 0.92) {
        pPlasma.spawn({
          x: s.px + (Math.random() - 0.5) * 1.3,
          y: s.py + 0.9 + Math.random() * 1.3,
          z: s.pz + (Math.random() - 0.5) * 1.3,
          vx: -s.dashDx * 5 + (Math.random() - 0.5) * 2,
          vy: 0.4 + Math.random(),
          vz: -s.dashDz * 5 + (Math.random() - 0.5) * 2,
          life: 0.36,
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
    // برخورد نرم با کندوها
    for (let i = 0; i < hives.length; i++) {
      const h = hives[i];
      if (!h.alive) continue;
      const dx = s.px - h.x;
      const dz = s.pz - h.z;
      const d = Math.hypot(dx, dz);
      const minD = h.radius + 1.3;
      if (d < minD && d > 0.001) {
        s.px = h.x + (dx / d) * minD;
        s.pz = h.z + (dz / d) * minD;
      }
    }
    const pr = Math.hypot(s.px, s.pz);
    if (pr > ARENA_R) {
      const k = ARENA_R / pr;
      s.px *= k;
      s.pz *= k;
    }
    s.py = alienTerrainHeight(s.px, s.pz);

    // مدل بازیکن
    const bob = Math.sin(s.time * 3.1) * 0.07;
    player.position.set(s.px, s.py + 1.3 + bob, s.pz);
    player.rotation.y = s.yaw;
    const fx = Math.sin(s.yaw);
    const fz = Math.cos(s.yaw);
    const lateral = mvx * fz - mvz * fx;
    player.rotation.z = damp(player.rotation.z, -lateral * 0.15, 8, dt);
    player.rotation.x = damp(player.rotation.x, (moving ? -0.035 : 0) + (s.dashTimer > 0 ? 0.11 : 0), 8, dt);
    s.recoil = damp(s.recoil, 0, 12, dt);
    playerInner.position.z = -s.recoil * 0.22;
    playerInner.rotation.x = -s.recoil * 0.03;
    hoverFlames.forEach((fl) => {
      const k = 0.85 + Math.random() * 0.3 + (s.dashTimer > 0 ? 0.75 : 0);
      fl.scale.set(1, k, 1);
      fl.material.opacity = 0.75 + Math.random() * 0.2;
    });
    muzzleSprites.forEach((sp) => {
      sp.material.opacity = damp(sp.material.opacity, 0, 22, dt);
    });
    const blink = s.invuln > 0 && s.dashTimer <= 0 && Math.floor(s.time * 22) % 2 === 0;
    playerInner.visible = !blink;
    playerLight.intensity = 5.6 + Math.sin(s.time * 4) * 1.1 + (s.overcharge > 0 ? 3 : 0);

    // شلیک
    const rate = s.overcharge > 0 ? 0.072 : 0.135;
    s.fireCd -= dt;
    const wantFire = (input.fire || mouseFire) && !s.dead;
    if (wantFire) {
      let guard = 0;
      while (s.fireCd <= 0 && guard < 4) {
        shoot();
        s.fireCd += rate;
        guard++;
      }
    }
    if (s.fireCd < 0) s.fireCd = 0;

    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.chain = 1;
    }
  }

  /* ---------- به‌روزرسانی کندوها و رویدادها ---------- */
  function updateHivesAndFlow(dt) {
    const s = state;
    const t = s.time;
    const tier = s.hivesDestroyed;
    const hiveCap = 11 + tier * 3;
    const alive = aliveEnemyCount();
    if (s.queenSpawnDelay > 0) {
      s.queenSpawnDelay -= dt;
      if (s.queenSpawnDelay <= 0 && !s.queenSpawned) spawnQueen();
    }
    if (s.overlordDelay > 0) {
      s.overlordDelay -= dt;
      if (s.overlordDelay <= 0 && !s.overlordSpawned && s.hivesDestroyed >= s.hivesTotal && s.queenDefeated) spawnOverlord();
    }
    // حمله‌های دوره‌ای گروه‌های گشتی
    s.raidTimer -= dt;
    if (s.raidTimer <= 0 && !s.won) {
      s.raidTimer = 6.8 - Math.min(2.6, tier * 0.6) + Math.random() * 2;
      if (alive < 17) {
        const p = pickSpawnPoint(30);
        const n = 2 + tier;
        for (let i = 0; i < n; i++) {
          const type = i === 0 ? 'spitter' : 'crawler';
          const e = spawnEnemy(type, { x: p.x + (Math.random() - 0.5) * 8, z: p.z + (Math.random() - 0.5) * 8 });
          e.atkCd = 1.1;
        }
      }
    }
    for (let i = 0; i < hives.length; i++) {
      const h = hives[i];
      if (!h.alive) continue;
      h.hitPunch = damp(h.hitPunch, 0, 10, dt);
      const pulse = 1 + Math.sin(t * 2.4 + h.phase) * 0.08;
      h.core.scale.set(pulse, 1.25 * pulse, pulse);
      h.coreMat.emissiveIntensity = 2.0 + Math.sin(t * 3 + h.phase) * 0.5;
      h.halo.scale.setScalar(12 + Math.sin(t * 2 + h.phase) * 1.5 + h.hitPunch * 3);
      h.ring.scale.setScalar(1 + Math.sin(t * 1.8 + h.phase) * 0.05 + h.hitPunch * 0.06);
      h.ringMat.opacity = 0.34 + Math.sin(t * 2.2 + h.phase) * 0.1;
      h.group.scale.setScalar(1 + h.hitPunch * 0.04);
      h.spawnCd -= dt;
      if (h.spawnCd <= 0 && alive < hiveCap && !s.dead) {
        h.spawnCd = 3.6 - tier * 0.35 + Math.random() * 1.3;
        const a = Math.random() * TAU;
        const sx = h.x + Math.cos(a) * (h.radius + 1.8);
        const sz = h.z + Math.sin(a) * (h.radius + 1.8);
        const type = Math.random() < 0.68 ? 'crawler' : 'spitter';
        spawnEnemy(type, { x: sx, z: sz });
      }
    }
    // سایه‌های زمانی (buff)
    if (s.queenSpawnDelay === undefined) s.queenSpawnDelay = 0;
  }

  /* ---------- به‌روزرسانی دشمنان ---------- */
  function updateEnemies(dt) {
    const s = state;
    const t = s.time;
    const count = enemies.length;
    for (let i = count - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.dead) {
        enemies.splice(i, 1);
        continue;
      }
      if (e.spawnT < 1) e.spawnT = Math.min(1, e.spawnT + dt / 0.42);
      const grow = e.spawnT < 1 ? 0.12 + 0.88 * (1 - Math.pow(1 - e.spawnT, 3)) : 1;
      e.hitPunch = damp(e.hitPunch, 0, 12, dt);
      e.root.scale.setScalar(e.baseScale * grow * (1 + e.hitPunch * 0.075));
      const active = e.spawnT > 0.5 && !s.dead && !s.won;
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
          if (e.shootCd <= 0 && dist < 48) {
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
              const rad = 4.4;
              spawnShockwave(e.x, e.z, rad, 0xffa04a, 0.55);
              cam.shake = Math.max(cam.shake, 0.32);
              sounds.land();
              pBoom.burst({ x: e.x, y: (e.groundY ?? 0) + 0.6, z: e.z, n: 26, speed: 9, life: 0.7, size: 1.05, grow: 0.85, up: 2, spread: 0.6, drag: 1 });
              if (dist < rad + 0.9) hitPlayer(e.damage, e.x, e.z);
              e.inner.scale.setScalar(1);
            }
          } else if (dist < e.radius + 2.1 && e.atkCd <= 0) {
            e.atkCd = 2.2;
            e.slamT = 0.55;
          } else if (dist > e.radius + 0.7) {
            moveX = ux * e.speed;
            moveZ = uz * e.speed;
          }
        } else if (e.type === 'queen') {
          if (dist < 11) {
            moveX = -ux * e.speed;
            moveZ = -uz * e.speed;
          } else if (dist > 21) {
            moveX = ux * e.speed;
            moveZ = uz * e.speed;
          } else {
            const dir = e.phase % 2 < 1 ? 1 : -1;
            moveX = -uz * e.speed * 0.65 * dir;
            moveZ = ux * e.speed * 0.65 * dir;
          }
          if (e.burstCd <= 0) {
            e.burstCd = 3.3;
            radialBurst(e, 12, 12.5, 8);
            sounds.alienShoot();
          }
          if (e.summonCd <= 0) {
            e.summonCd = 8.2;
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
            if (Math.random() < 0.85) {
              pBoom.spawn({
                x: e.x + (Math.random() - 0.5) * 2.2,
                y: (e.groundY ?? 0) + 1 + Math.random() * 2.2,
                z: e.z + (Math.random() - 0.5) * 2.2,
                vx: (Math.random() - 0.5) * 2, vy: 0.8, vz: (Math.random() - 0.5) * 2,
                life: 0.36, size: 1.1, grow: 0.9,
              });
            }
            if (dist < e.radius + 1.7 && e.atkCd <= 0) {
              if (hitPlayer(24, e.x - e.chargeDirX * 2, e.z - e.chargeDirZ * 2)) e.atkCd = 0.6;
            }
            if (e.chargeT <= 0) {
              e.chargeState = null;
              e.chargeCd = 5.0;
              e.inner.rotation.z = 0;
            }
          } else {
            e.inner.rotation.z = 0;
            if (dist > e.radius + 1.2) {
              moveX = ux * e.speed;
              moveZ = uz * e.speed;
            }
            if (e.burstCd <= 0) {
              e.burstCd = 4.3;
              radialBurst(e, 14, 11.5, 10);
              sounds.alienShoot();
            }
            if (e.chargeCd <= 0 && dist > 7) {
              e.chargeCd = 5.8;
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
      if (e.hoverH) ry = gy + e.hoverH + Math.sin(t * 2.1 + e.phase) * 0.32;
      e.root.position.set(e.x, ry, e.z);
      e.root.rotation.y = e.yaw;
      if (e.type === 'queen') e.root.rotation.z = Math.sin(t * 1.3 + e.phase) * 0.05;
      if (e.glowSprite) {
        const k = 1 + Math.sin(t * 3 + e.phase) * 0.12;
        e.glowSprite.scale.setScalar(e.glowBase * k);
      }
      if (e.boss && Math.random() < 0.4) {
        pVoid.spawn({
          x: e.x + (Math.random() - 0.5) * e.radius * 2,
          y: gy + (e.hoverH || 1.6) + Math.random() * 1.5,
          z: e.z + (Math.random() - 0.5) * e.radius * 2,
          vx: 0, vy: 0.8 + Math.random(), vz: 0,
          life: 0.6, size: 0.9, grow: 0.5,
        });
      }
    }
  }

  /* ---------- گلوله‌ها، برداشت‌ها و موج‌ها ---------- */
  function updateBullets(dt) {
    const s = state;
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
      // دنبالهٔ کوتاه پلاسما
      if (Math.random() < 0.3) {
        pPlasma.spawn({ x: b.x, y: b.y, z: b.z, vx: -b.vx * 0.06, vy: 0.2, vz: -b.vz * 0.06, life: 0.18, size: 0.7, grow: 0.5 });
      }
      if (b.x * b.x + b.z * b.z > 92 * 92) {
        b.active = false;
        b.grp.visible = false;
        continue;
      }
      let hit = false;
      for (let j = 0; j < enemies.length; j++) {
        const e = enemies[j];
        if (e.dead || e.spawnT < 0.3) continue;
        const dx = e.x - b.x;
        const dz = e.z - b.z;
        const hr = e.radius + 0.55;
        if (dx * dx + dz * dz < hr * hr) {
          pGoo.burst({ x: b.x, y: b.y, z: b.z, n: 7, speed: 5.5, life: 0.4, size: 0.85, grow: 0.7, up: 0.6, spread: 1.2, drag: 1 });
          pPlasma.burst({ x: b.x, y: b.y, z: b.z, n: 4, speed: 4.5, life: 0.28, size: 0.85, grow: 0.6, up: 0.4, spread: 1.2, drag: 1 });
          damageEnemy(e, b.dmg);
          hit = true;
          break;
        }
      }
      if (!hit) {
        for (let j = 0; j < hives.length; j++) {
          const h = hives[j];
          if (!h.alive) continue;
          const dx = h.x - b.x;
          const dz = h.z - b.z;
          const hr = h.radius + 0.6;
          if (dx * dx + dz * dz < hr * hr) {
            pGoo.burst({ x: b.x, y: b.y, z: b.z, n: 8, speed: 6, life: 0.45, size: 0.9, grow: 0.7, up: 0.8, spread: 1.2, drag: 1 });
            pVoid.burst({ x: b.x, y: b.y, z: b.z, n: 5, speed: 5, life: 0.35, size: 0.9, grow: 0.6, up: 0.6, spread: 1.2, drag: 1 });
            damageHive(h, b.dmg);
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        b.active = false;
        b.grp.visible = false;
      }
    }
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
        if (b.x * b.x + b.z * b.z > 98 * 98) {
          b.active = false;
          b.grp.visible = false;
          continue;
        }
        if (!s.dead) {
          const dx = b.x - s.px;
          const dz = b.z - s.pz;
          if (dx * dx + dz * dz < 1.35 * 1.35) {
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
      p.grp.position.set(p.x, gy + 1.2 + Math.sin(s.time * 2.6 + p.phase) * 0.2, p.z);
      p.gem.rotation.y += dt * 2.2;
      const dx = s.px - p.x;
      const dz = s.pz - p.z;
      const d = Math.hypot(dx, dz);
      if (!s.dead && !s.won) {
        if (d < 5.6) {
          p.x += (dx / Math.max(0.2, d)) * 12 * dt;
          p.z += (dz / Math.max(0.2, d)) * 12 * dt;
        }
        if (d < 1.7) {
          if (p.type === 'health') {
            s.hp = Math.min(s.maxHp, s.hp + 16);
            sounds.heal();
            pGoo.burst({ x: p.x, y: gy + 1.2, z: p.z, n: 12, speed: 5, life: 0.6, size: 0.9, grow: 0.8, up: 1.6, spread: 1.2, drag: 1 });
          } else if (p.type === 'overcharge') {
            s.overcharge = Math.min(14, s.overcharge + 9);
            sounds.starSparkle();
            pPlasma.burst({ x: p.x, y: gy + 1.2, z: p.z, n: 16, speed: 6, life: 0.6, size: 0.95, grow: 0.8, up: 1.6, spread: 1.2, drag: 1 });
          } else {
            const gained = 150 * s.chain;
            s.score += gained;
            sounds.pickup();
            pPlasma.burst({ x: p.x, y: gy + 1.2, z: p.z, n: 10, speed: 5, life: 0.5, size: 0.9, grow: 0.8, up: 1.4, spread: 1.2, drag: 1 });
            if (callbacks.onPickup) callbacks.onPickup({ type: 'score', gained });
          }
          if (p.type !== 'score' && callbacks.onPickup) callbacks.onPickup({ type: p.type, hp: s.hp });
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
      w.mesh.position.set(w.x, alienTerrainHeight(w.x, w.z) + 0.45, w.z);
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

    sunDisc.position.copy(sunDir).multiplyScalar(1000);
    sunCore.position.copy(sunDisc.position);
    const sunVis = smoothstep(-0.14, 0.04, elev);
    sunDisc.material.opacity = sunVis * 0.92;
    sunCore.material.opacity = sunVis;
    sunDisc.visible = sunVis > 0.01;
    sunCore.visible = sunVis > 0.01;

    if (E.starMode === 'always') {
      field.material.uniforms.uOpacity.value = 0.95;
      milky.material.uniforms.uOpacity.value = 0.55;
      field.points.visible = true;
      milky.group.visible = true;
    } else if (E.starMode === 'never') {
      field.material.uniforms.uOpacity.value = 0;
      milky.material.uniforms.uOpacity.value = 0;
      field.points.visible = false;
      milky.group.visible = false;
    } else {
      field.material.uniforms.uOpacity.value = 1 - dayK * 0.92;
      milky.material.uniforms.uOpacity.value = 0.62 * (1 - dayK * 0.9);
      field.points.visible = dayK < 0.99;
      milky.group.visible = dayK < 0.99;
    }

    sunLight.position.set(s.px + sunDir.x * 95, s.py + sunDir.y * 95 + 8, s.pz + sunDir.z * 95);
    sunLight.target.position.set(s.px, s.py, s.pz);
    sunLight.intensity = 0.04 + E.sunIntensity * dayK;
    sunLight.color.copy(sunColDay).lerp(sunColWarm, (1 - smoothstep(0, 0.45, elev)) * 0.85);
    sunLight.visible = dayK > 0.01;

    moonLight.position.set(s.px + planetDir.x * 90, s.py + 40, s.pz + planetDir.z * 90);
    moonLight.target.position.set(s.px, s.py, s.pz);
    moonLight.intensity = 0.15 + dark * 0.9;

    hemi.intensity = 0.2 + 0.26 * dayK;
    hemi.color.copy(hemiSkyNight).lerp(hemiSkyDay, dayK);
    hemi.groundColor.copy(hemiGndNight).lerp(hemiGndDay, dayK);

    fogCol.copy(fogNight).lerp(fogDay, dayK);
    if (scene.fog) {
      scene.fog.color.copy(fogCol);
      scene.fog.density = E.fogDensity;
    }

    planetGlow.material.opacity = E.showRingedPlanet ? 0.22 + dark * 0.2 : 0;
    planetRingMat.uniforms.uOpacity.value = E.showRingedPlanet ? 0.68 + dark * 0.24 : 0;
    crystalMatA.emissiveIntensity = 1.25 + dark * 1.5;
    crystalMatB.emissiveIntensity = 1.25 + dark * 1.6;
    terrain.material.emissiveIntensity = E.emissiveBase + dark * E.emissiveDark;
    fenceMats.forEach((m, i) => {
      m.opacity = (i === fenceMats.length - 1 ? 0.035 : 0.22) + dark * 0.15 + Math.sin(s.time * 2.2 + i) * 0.035;
    });
    bloom.strength = 0.48 + dark * 0.16;
    renderer.toneMappingExposure = 0.98 + dark * 0.09;
  }

  /* ---------- دوربین ---------- */
  function updateCamera(dt) {
    const s = state;
    const wide = camera.aspect < 0.85;
    // چرخش دوربین با Q/E، کشیدن دکمهٔ راست ماوس، کشیدن انگشت یا نزدیک‌بردن نشانه به لبه‌های صفحه
    if (state.running && !s.dead && !cam.dragging && cam.touchId === null) {
      if (Math.abs(cam.lookInput) > 0.01) cam.wantYaw -= cam.lookInput * 1.9 * dt;
      if (!autoAim && pointerActive) {
        const edge = 0.68;
        if (pointerNdc.x > edge) cam.wantYaw -= ((pointerNdc.x - edge) / (1 - edge)) * 1.65 * dt;
        else if (pointerNdc.x < -edge) cam.wantYaw += ((-pointerNdc.x - edge) / (1 - edge)) * 1.65 * dt;
      }
    }
    cam.yaw = angleLerp(cam.yaw, cam.wantYaw, 1 - Math.exp(-11 * dt));
    cam.pitch = damp(cam.pitch, cam.wantPitch, 9, dt);

    const fwdX = Math.sin(cam.yaw);
    const fwdZ = Math.cos(cam.yaw);
    const back = (wide ? 17.2 : 13.0) + Math.abs(cam.pitch) * 1.4;
    const up = (wide ? 10.8 : 7.6) + cam.pitch * 5.4;
    const ahead = wide ? 5.8 : 6.8;
    // لنگر دوربین کمی به سمت نقطهٔ نشانه‌گیری می‌چرخد تا نشانه‌گیری روان‌تر حس شود
    let aimX = s.aimX - s.px;
    let aimZ = s.aimZ - s.pz;
    const aimLen = Math.hypot(aimX, aimZ) || 1;
    const shift = Math.min(3.0, aimLen * 0.14) * (autoAim ? 0.4 : 1);
    aimX = (aimX / aimLen) * shift;
    aimZ = (aimZ / aimLen) * shift;
    tmpV.set(s.px - fwdX * back + aimX * 0.25, s.py + up, s.pz - fwdZ * back + aimZ * 0.25);
    tmpV2.set(s.px + fwdX * ahead + aimX, s.py + 2.0 - cam.pitch * 1.2, s.pz + fwdZ * ahead + aimZ);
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
    const baseFov = E.fov + (wide ? 9 : 0);
    const targetFov = s.dashTimer > 0 ? baseFov + 7 : baseFov;
    camera.fov = damp(camera.fov, targetFov, 8, dt);
    camera.updateProjectionMatrix();
  }

  /* ---------- ورودی اشاره‌گر ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  function updatePointerFromEvent(e) {
    const rect = dom.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  }
  function onPointerMove(e) {
    if (e.pointerType === 'touch') {
      if (cam.touchId !== e.pointerId) return;
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      cam.wantYaw -= dx * 0.0052;
      cam.wantPitch = clamp(cam.wantPitch + dy * 0.003, -0.5, 0.62);
      return;
    }
    if (cam.dragging) {
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      cam.wantYaw -= dx * 0.0045;
      cam.wantPitch = clamp(cam.wantPitch + dy * 0.0025, -0.5, 0.62);
    }
    updatePointerFromEvent(e);
    pointerActive = true;
  }
  function onPointerDown(e) {
    if (e.pointerType === 'touch') {
      cam.touchId = e.pointerId;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      return;
    }
    if (e.button === 2) {
      cam.dragging = true;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      return;
    }
    if (e.button !== 0) return;
    updatePointerFromEvent(e);
    pointerActive = true;
    if (state.running && !state.dead && !state.won) mouseFire = true;
  }
  function onPointerUp(e) {
    if (e.pointerType === 'touch') {
      if (cam.touchId === e.pointerId) cam.touchId = null;
      return;
    }
    if (e.button === 2) cam.dragging = false;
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

  /* ---------- ریست ---------- */
  function resetAll() {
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
    pAmbient.clear();
    ambientTimer = 0;
    // بازسازی کندوها
    hives.forEach((h) => {
      h.alive = true;
      h.hp = h.maxHp;
      h.hitPunch = 0;
      h.core.visible = true;
      h.bulb.visible = true;
      h.halo.visible = true;
      h.ring.visible = true;
      h.spawnCd = 1.6 + h.index * 0.8;
      h.group.scale.setScalar(1);
      h.tendrils.forEach((t) => {
        t.scale.y = 1;
        t.rotation.z = 0;
      });
    });
    deathSent = false;
    victorySent = false;
    const s = state;
    s.time = 0;
    s.dayTime = 0.14;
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
    s.overcharge = 0;
    s.hivesDestroyed = 0;
    s.queenSpawned = false;
    s.queenDefeated = false;
    s.overlordSpawned = false;
    s.overlordDefeated = false;
    s.overlordDelay = 0;
    s.queenSpawnDelay = 0;
    s.raidTimer = 2.8;
    s.god = false;
    input.mx = 0;
    input.my = 0;
    input.fire = false;
    mouseFire = false;
    pointerActive = false;
    cam.pos.set(0, s.py + 7.6, -13.0);
    cam.look.set(0, s.py + 2.0, 6.8);
    cam.shake = 0;
    cam.yaw = 0;
    cam.wantYaw = 0;
    cam.pitch = 0;
    cam.wantPitch = 0;
    cam.lookInput = 0;
    cam.dragging = false;
    cam.touchId = null;
    player.position.set(0, s.py + 1.3, 0);
    player.rotation.set(0, 0, 0);
    playerInner.visible = true;
    updateDayNight(0.001);
    // نگهبانان غول‌سنگی هر کندو
    hives.forEach((h) => {
      const gx = clamp(h.x + (h.index === 0 ? 6 : h.index === 1 ? -6 : 3), -76, 76);
      const gz = clamp(h.z + (h.index === 2 ? -8 : 7), -76, 76);
      const g = spawnEnemy('brute', { x: gx, z: gz });
      g.spawnT = 0.6;
      g.atkCd = 1.4;
    });
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function bossInfo() {
    let queen = null;
    let overlord = null;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.boss && !e.dead && e.spawnT > 0.15) {
        const info = { name: e.name || 'غول بیگانگان', hp: Math.max(0, Math.ceil(e.hp)), maxHp: Math.ceil(e.maxHp), ratio: clamp(e.hp / e.maxHp, 0, 1), type: e.type };
        if (e.type === 'overlord') overlord = info;
        else queen = info;
      }
    }
    return overlord || queen;
  }

  function buildRadar() {
    const range = 74;
    const out = { range, hives: [], enemies: [] };
    // رادار نسبت به جهت دید دوربین می‌چرخد: بالا = جلو، راست = راست صفحه
    const fX = Math.sin(cam.yaw);
    const fZ = Math.cos(cam.yaw);
    const rX = -Math.cos(cam.yaw);
    const rZ = Math.sin(cam.yaw);
    const toLocal = (wx, wz) => {
      const dx = wx - state.px;
      const dz = wz - state.pz;
      return { dx: (dx * rX + dz * rZ) / range, dz: (dx * fX + dz * fZ) / range };
    };
    for (let i = 0; i < hives.length; i++) {
      const h = hives[i];
      if (!h.alive) continue;
      const p = toLocal(h.x, h.z);
      out.hives.push({ dx: p.dx, dz: p.dz, hp: clamp(h.hp / h.maxHp, 0, 1) });
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      const p = toLocal(e.x, e.z);
      if (Math.abs(p.dx) > 1.08 || Math.abs(p.dz) > 1.08) continue;
      out.enemies.push({ dx: p.dx, dz: p.dz, k: e.boss ? 'boss' : e.type });
    }
    return out;
  }

  function buildSnapshot() {
    const s = state;
    return {
      hp: s.hp,
      maxHp: s.maxHp,
      score: s.score,
      chain: s.chain,
      comboTimer: Math.max(0, s.comboTimer),
      overcharge: s.overcharge,
      dashCd: s.dashCd,
      dashRatio: clamp(1 - s.dashCd / DASH_CD, 0, 1),
      kills: s.kills,
      dayK: s.dayK,
      dayPhase: s.dayTime,
      time: s.time,
      dead: s.dead,
      won: s.won,
      maxChain: s.maxChain,
      hivesDestroyed: s.hivesDestroyed,
      hivesTotal: s.hivesTotal,
      hives: hives.map((h) => ({
        name: h.name,
        alive: h.alive,
        ratio: clamp(h.hp / h.maxHp, 0, 1),
        dist: Math.round(Math.hypot(h.x - s.px, h.z - s.pz)),
      })),
      boss: bossInfo(),
      alive: aliveEnemyCount(),
      radar: buildRadar(),
      queenDefeated: s.queenDefeated,
      overlordSpawned: s.overlordSpawned,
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
        playerInner.visible = Math.floor(state.time * 8) % 2 === 0;
      }
      if (!state.won) updateHivesAndFlow(dt);
      updateEnemies(dt);
      updateBullets(dt);
      updatePickups(dt);
      updateDayNight(dt);
      if (callbacks.onTick) callbacks.onTick(dt);
    } else {
      for (const sp of muzzleSprites) sp.material.opacity = 0;
    }
    pPlasma.update(dt);
    pGoo.update(dt);
    pBoom.update(dt);
    pVoid.update(dt);
    pAmbient.update(dt);
    // ذرات محیطی وابسته به دنیای نبرد
    if (state.running && !state.won && !state.dead) {
      ambientTimer -= dt;
      if (ambientTimer <= 0) {
        ambientTimer = (AMB.rate || 0.06) * (0.7 + Math.random() * 0.6);
        const kind = AMB.kind || 'ember';
        const a = Math.random() * TAU;
        const r = 3 + Math.random() * 30;
        const x = state.px + Math.cos(a) * r;
        const z = state.pz + Math.sin(a) * r;
        const gy = alienTerrainHeight(x, z);
        const y = gy + (kind === 'plasma' ? 0.5 + Math.random() * 3.4 : kind === 'cryo' ? 2 + Math.random() * 4.2 : 0.3 + Math.random() * 2.8);
        const drift = AMB.drift || 1.5;
        const vx = (Math.random() - 0.5) * drift;
        const vz = (Math.random() - 0.5) * drift;
        const vy = kind === 'plasma' ? 1.1 + Math.random() * 1.6 : kind === 'cryo' ? -(0.25 + Math.random() * 0.45) : (AMB.rise ?? 0.5) * (0.4 + Math.random() * 1.0);
        pAmbient.spawn({
          x, y, z, vx, vy, vz,
          life: 2 + Math.random() * 2.6,
          size: kind === 'spark' ? 0.55 + Math.random() * 0.8 : 0.85 + Math.random() * 1.1,
          grow: kind === 'plasma' ? 0.9 : kind === 'cryo' ? 0.15 : 0.3,
          drag: 0.5,
        });
      }
    }
    updateShockwaves(dt);
    updateCamera(dt);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    if (fxPass) fxPass.uniforms.uTime.value = state.time;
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
    setAutoAim(v) {
      autoAim = !!v;
    },
    setLookInput(v) {
      cam.lookInput = clamp(v || 0, -1, 1);
    },
    setDayTime(t) {
      state.dayTime = ((t % 1) + 1) % 1;
      updateDayNight(0.0001);
    },
    requestDash() {
      const s = state;
      if (!s.running || s.dead || s.won || s.dashCd > 0) return false;
      let dx = -Math.cos(cam.yaw) * input.mx + Math.sin(cam.yaw) * input.my;
      let dz = Math.sin(cam.yaw) * input.mx + Math.cos(cam.yaw) * input.my;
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
      s.dashTimer = DASH_TIME;
      s.dashCd = DASH_CD;
      s.invuln = Math.max(s.invuln, 0.3);
      sounds.dash();
      pPlasma.burst({ x: s.px, y: s.py + 1.2, z: s.pz, n: 16, speed: 7, life: 0.42, size: 0.95, grow: 0.8, up: 0.8, spread: 1.1, drag: 1.2 });
      return true;
    },
    // ابزار آزمون خودکار (فقط DEV)
    devGod(v = true) {
      state.god = !!v;
      return state.god;
    },
    devDestroyHive() {
      const h = hives.find((q) => q.alive);
      if (!h) return null;
      h.hp = 1;
      damageHive(h, 999);
      return { destroyed: h.name, hivesDestroyed: state.hivesDestroyed };
    },
    devKillEnemies() {
      for (const e of [...enemies]) {
        if (!e.dead) {
          e.hp = 1;
          damageEnemy(e, 9999);
        }
      }
      return { alive: aliveEnemyCount() };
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
      return { ...buildSnapshot(), px: state.px, pz: state.pz, py: state.py, yaw: state.yaw, aimYaw: state.aimYaw, aimX: state.aimX, aimZ: state.aimZ, camYaw: cam.yaw, camPitch: cam.pitch, planetId: planetData.id };
    },
    getCameraBasis() {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      return {
        pos: [e[12], e[13], e[14]],
        right: [e[0], e[1], e[2]],
        up: [e[4], e[5], e[6]],
        forward: [-e[8], -e[9], -e[10]],
      };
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
