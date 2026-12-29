// صحنهٔ سه‌بعدی «چرخ آسمان»: گنبد پرستاره، راه شیری، خورشید، ماه و سیارات روی دایرةالبروج
// که با چرخش زمین از شرق طلوع و در غرب غروب می‌کنند. آسمان در دستگاه استوایی ساخته می‌شود و
// با ساعت نجومی محلی دور محور قطبی می‌چرخد؛ بنابراین حرکت اجرام از نظر نجومی درست است.

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  disposeScene,
  disposeRenderer,
  projectToScreen,
  createStarPointsMaterial,
  buildStarGeometry,
  randomStarTint,
  getDeviceTier,
} from '../../engine/three.js';
import { makeGlowTexture, makeStarTexture, makeHaloTexture } from '../../engine/textures.js';
import { mulberry32 } from '../../utils/noise.js';
import { BRIGHT_STARS } from '../meteor/meteorData.js';
import {
  SKY_LAT,
  SKY_RADIUS,
  SKY_BODIES,
  SKY_BODY_BY_ID,
  SKY_PRESET_BY_ID,
  SKY_PRESETS,
  SKY_CONSTELLATIONS,
  SKY_CONSTELLATION_BY_ID,
  constellationsForSeason,
  ZODIAC_CONSTELLATION_IDS,
  bodyRaDec,
  sunRiseSet,
  lstHoursFor,
  eclipticToEquatorial,
  hourAngleToHoriz,
  altAzToVec,
} from './skyDomeData.js';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const R = SKY_RADIUS;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shortestDelta = (from, to) => {
  let d = (((to - from) % TAU) + TAU) % TAU;
  if (d > Math.PI) d -= TAU;
  return d;
};

/** تبدیل کهکشانی → استوایی برای نوار راه شیری */
function eqFromGalactic(lDeg, bDeg) {
  const raGP = 192.85948 * DEG;
  const decGP = 27.12825 * DEG;
  const lNCP = 122.93192 * DEG;
  const b = bDeg * DEG;
  const l = lDeg * DEG;
  const sinDec = Math.sin(decGP) * Math.sin(b) + Math.cos(decGP) * Math.cos(b) * Math.cos(lNCP - l);
  const dec = Math.asin(clamp(sinDec, -1, 1));
  const y = Math.cos(b) * Math.sin(lNCP - l);
  const x = Math.cos(decGP) * Math.sin(b) - Math.sin(decGP) * Math.cos(b) * Math.cos(lNCP - l);
  let ra = Math.atan2(y, x) + raGP;
  ra = ((ra % TAU) + TAU) % TAU;
  return { raH: ra / DEG / 15, decD: dec / DEG };
}

function eqPos(raH, decDeg, r = R) {
  const ra = raH * 15 * DEG;
  const dec = decDeg * DEG;
  return [r * Math.cos(dec) * Math.sin(ra), r * Math.sin(dec), r * Math.cos(dec) * Math.cos(ra)];
}

function makeCardinalTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 112);
  g.fillStyle = 'rgba(8, 14, 36, 0.72)';
  g.strokeStyle = 'rgba(111, 214, 255, 0.55)';
  g.lineWidth = 3;
  const r = 26;
  g.beginPath();
  g.moveTo(18 + r, 16);
  g.arcTo(238, 16, 238, 96, r);
  g.arcTo(238, 96, 18, 96, r);
  g.arcTo(18, 96, 18, 16, r);
  g.arcTo(18, 16, 238, 16, r);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#e9f2ff';
  g.font = '700 50px "Vazirmatn Variable", "Vazirmatn", Tahoma, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.fillText(text, 128, 59);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** برچسب متنی شفاف (قرص تیره + متن فارسی) برای صحنه */
function makeTextSprite(text, { color = '#e9f2ff', border = 'rgba(150,178,255,0.3)', bg = 'rgba(7,12,30,0.72)', fontSize = 42, worldHeight = 24 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `700 ${fontSize}px "Vazirmatn Variable", "Vazirmatn", Tahoma, sans-serif`;
  g.font = font;
  const tw = Math.ceil(g.measureText(text).width);
  const padX = 34;
  const w = Math.max(96, tw + padX * 2);
  const h = fontSize + 38;
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  x.fillStyle = bg;
  x.strokeStyle = border;
  x.lineWidth = 3;
  const r = h / 2 - 2;
  x.beginPath();
  x.moveTo(r + 2, 2);
  x.arcTo(w - 2, 2, w - 2, h - 2, r);
  x.arcTo(w - 2, h - 2, 2, h - 2, r);
  x.arcTo(2, h - 2, 2, 2, r);
  x.arcTo(2, 2, w - 2, 2, r);
  x.closePath();
  x.fill();
  x.stroke();
  x.font = font;
  x.fillStyle = color;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.direction = 'rtl';
  x.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: true, fog: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set((worldHeight * w) / h, worldHeight, 1);
  sp.renderOrder = 6;
  sp.userData = { label: true };
  return sp;
}

function makeMoonDiscTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s * 0.38, s * 0.36, 4, s * 0.5, s * 0.5, s * 0.5);
  grd.addColorStop(0, '#fffef9');
  grd.addColorStop(0.55, '#e8e6df');
  grd.addColorStop(1, '#b9b7b0');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.47, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(120, 124, 138, 0.28)';
  [[46, 42, 13], [80, 60, 17], [58, 84, 11], [92, 34, 8], [34, 70, 8], [74, 96, 9]].forEach(([x, y, r]) => {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeRingedPlanetTexture(colorHex) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  g.clearRect(0, 0, s, s);
  // حلقه‌ها
  g.save();
  g.translate(s / 2, s / 2);
  g.rotate(-0.35);
  g.strokeStyle = 'rgba(255, 232, 190, 0.85)';
  g.lineWidth = 7;
  g.beginPath();
  g.ellipse(0, 0, 52, 15, 0, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(210, 170, 120, 0.55)';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(0, 0, 44, 12, 0, 0, TAU);
  g.stroke();
  g.restore();
  // سیاره
  const grd = g.createRadialGradient(s * 0.42, s * 0.38, 3, s * 0.5, s * 0.5, s * 0.3);
  grd.addColorStop(0, '#fff3d6');
  grd.addColorStop(0.6, colorHex || '#f0c887');
  grd.addColorStop(1, '#9c7648');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.24, 0, TAU);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSkyDomeScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const aspect0 = container.clientWidth / Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(aspect0 < 0.8 ? 90 : 76, aspect0, 0.1, 3200);
  camera.position.set(0, 2.4, 0);
  const renderer = createRenderer(container);
  renderer.setClearColor(0x02040c, 1);
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.58,
    radius: 0.52,
    threshold: 0.68,
  });

  // گنبد پس‌زمینه: گرادیان آبی تیرهٔ آسمان شب تا افق
  {
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, -0.1, 1.0);
          vec3 zenith = vec3(0.003, 0.006, 0.024);
          vec3 mid = vec3(0.01, 0.02, 0.062);
          vec3 horizon = vec3(0.032, 0.062, 0.145);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
          col = mix(col, zenith, smoothstep(0.16, 0.85, h));
          col += vec3(0.035, 0.075, 0.16) * exp(-pow(h / 0.06, 2.0)) * 0.45;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 40, 24), domeMat);
    dome.renderOrder = -10;
    scene.add(dome);
  }

  const glowTex = makeGlowTexture(128);
  const starTex = makeStarTexture(128);
  const haloTex = makeHaloTexture(256);

  /* ---------- آسمان استوایی ---------- */
  const latRad = SKY_LAT * DEG;
  const skyRig = new THREE.Group();
  {
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, Math.sin(latRad), -Math.cos(latRad)),
      new THREE.Vector3(0, Math.cos(latRad), Math.sin(latRad))
    );
    skyRig.quaternion.setFromRotationMatrix(basis);
    scene.add(skyRig);
  }
  const sky = new THREE.Group();
  skyRig.add(sky);

  /* ---------- ستاره‌های پس‌زمینه ---------- */
  const tier = getDeviceTier();
  const bgRand = mulberry32(20261219);
  const BG = Math.round(4200 * Math.max(0.5, tier.stars));
  const bgData = [];
  for (let i = 0; i < BG; i++) {
    const raH = bgRand() * 24;
    const decD = (Math.asin(bgRand() * 2 - 1) * 180) / Math.PI;
    bgData.push({ raH, decD, color: randomStarTint(bgRand), size: 0.75 + Math.pow(bgRand(), 2.4) * 2.1, bright: 0.6 + Math.pow(bgRand(), 2.0) * 1.0, phase: (i * 1.618) % TAU });
  }
  const bgGeo = buildStarGeometry(
    BG,
    (_, i) => {
      const d = bgData[i];
      return { pos: eqPos(d.raH, d.decD), color: d.color, bright: d.bright, size: d.size, phase: d.phase };
    },
    5
  );
  const bgMat = createStarPointsMaterial({ size: 2.7, opacity: 1, twinkle: 0.34 });
  const bgPoints = new THREE.Points(bgGeo, bgMat);
  bgPoints.frustumCulled = false;
  sky.add(bgPoints);

  /* ---------- راه شیری ---------- */
  const MW = Math.round(6800 * Math.max(0.5, tier.stars));
  const mwRand = mulberry32(1400);
  const mwData = [];
  for (let i = 0; i < MW; i++) {
    const l = mwRand() * 360;
    const spread = mwRand() > 0.88 ? 10.5 : 4.0;
    const b = gaussianFrom(mwRand) * spread;
    const dCenter = Math.min(Math.abs(l), 360 - Math.abs(l));
    const core = 0.3 + Math.exp(-Math.pow(dCenter / 55, 2)) * 0.68;
    const eq = eqFromGalactic(l, b);
    const tint = mwRand() > 0.55 ? [0.72, 0.82, 1.0] : mwRand() > 0.4 ? [1.0, 0.94, 0.84] : [0.86, 0.8, 1.0];
    mwData.push({ raH: eq.raH, decD: eq.decD, color: tint, bright: (0.34 + Math.pow(mwRand(), 2.0) * 0.72) * core, size: 0.7 + Math.pow(mwRand(), 2.4) * 1.55, phase: (i * 0.713) % TAU });
  }
  const mwGeo = buildStarGeometry(
    MW,
    (_, i) => {
      const d = mwData[i];
      return { pos: eqPos(d.raH, d.decD, R * 0.995), color: d.color, bright: d.bright, size: d.size, phase: d.phase };
    },
    9
  );
  const mwMat = createStarPointsMaterial({ size: 2.35, opacity: 0.92, twinkle: 0.12 });
  const mwPoints = new THREE.Points(mwGeo, mwMat);
  mwPoints.frustumCulled = false;
  sky.add(mwPoints);
  // هالهٔ نرم نواری شکل برای خوانایی بیشتر راه شیری
  for (let i = 0; i < 18; i++) {
    const eq = eqFromGalactic(i * 20 + 6, 0);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haloTex, color: 0xa9bcff, transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    sp.position.set(...eqPos(eq.raH, eq.decD, R * 0.97));
    sp.scale.set(230, 110, 1);
    sp.material.rotation = 0.6;
    sky.add(sp);
  }

  /* ---------- ستاره‌های پرنور نام‌دار ---------- */
  BRIGHT_STARS.forEach((s) => {
    const mat = new THREE.SpriteMaterial({ map: starTex, color: s.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(...eqPos(s.ra, s.dec));
    sp.scale.setScalar(clamp(12 - s.mag * 2.4, 4.2, 14));
    sky.add(sp);
  });

  /* ---------- اجرام منظومه ---------- */
  const bodyObjs = {};
  SKY_BODIES.forEach((b) => {
    const grp = new THREE.Group();
    let core;
    if (b.id === 'sun') {
      core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      core.scale.setScalar(54);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffb85a, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.setScalar(250);
      grp.add(halo, core);
    } else if (b.id === 'moon') {
      core = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeMoonDiscTexture(), color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, fog: false }));
      core.scale.setScalar(34);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xb9c8ff, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.setScalar(120);
      grp.add(halo, core);
    } else if (b.id === 'saturn') {
      core = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRingedPlanetTexture('#f0c887'), color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, fog: false }));
      core.scale.setScalar(42);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: b.glow, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.setScalar(92);
      grp.add(halo, core);
    } else {
      core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: b.color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      core.scale.setScalar(16 + b.size * 22);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: b.glow, transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      halo.scale.setScalar(46 + b.size * 62);
      grp.add(halo, core);
    }
    grp.userData = { bodyId: b.id };
    sky.add(grp);
    bodyObjs[b.id] = { grp, core };
  });

  /* ---------- صورت‌های فلکی، ستارهٔ قطبی، دایرةالبروج و مسیرهای روزانه ---------- */
  const constellationGroups = {};
  SKY_CONSTELLATIONS.forEach((c) => {
    const grp = new THREE.Group();
    const col = new THREE.Color(c.color);
    const starGeo = buildStarGeometry(
      c.stars.length,
      (rand, i) => {
        const [raH, decD] = c.stars[i];
        return {
          pos: eqPos(raH, decD, R * 0.992),
          color: [col.r, col.g, col.b],
          bright: 1.0,
          size: 1.5 + (i % 3) * 0.35,
          phase: (i * 1.7) % TAU,
        };
      },
      101
    );
    const starMat = createStarPointsMaterial({ size: 4.6, opacity: 0.95, twinkle: 0.16 });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    grp.add(stars);

    const linePts = [];
    c.lines.forEach(([a, b]) => {
      const sa = c.stars[a];
      const sb = c.stars[b];
      linePts.push(new THREE.Vector3(...eqPos(sa[0], sa[1], R * 0.991)), new THREE.Vector3(...eqPos(sb[0], sb[1], R * 0.991)));
    });
    const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const lineMat = new THREE.LineBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.frustumCulled = false;
    grp.add(lines);

    const label = makeTextSprite(c.fa, {
      color: c.color,
      border: 'rgba(150,178,255,0.24)',
      bg: 'rgba(6,10,26,0.56)',
      fontSize: 40,
      worldHeight: 25,
    });
    const la = c.labelAt || c.stars[0];
    label.position.set(...eqPos(la[0], la[1], R * 0.978));
    label.material.opacity = 0.88;
    grp.add(label);

    grp.visible = false;
    sky.add(grp);
    constellationGroups[c.id] = grp;
  });

  // ستارهٔ قطبی: نشانگر همیشه‌روشن (قطب شمال آسمان)
  const polarisGroup = new THREE.Group();
  {
    const pos = eqPos(2.53, 89.264, R * 0.994);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xffd166, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    halo.position.set(...pos);
    halo.scale.setScalar(70);
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: starTex, color: 0xfff4d6, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    core.position.set(...pos);
    core.scale.setScalar(20);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(17, 20, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ring.position.set(...pos);
    const label = makeTextSprite('ستارهٔ قطبی', {
      color: '#ffe2a0',
      border: 'rgba(255,209,102,0.42)',
      bg: 'rgba(24,18,6,0.58)',
      fontSize: 40,
      worldHeight: 23,
    });
    label.position.set(...eqPos(2.53, 84.6, R * 0.982));
    polarisGroup.add(halo, core, ring, label);
    polarisGroup.userData = { core, halo, ring };
    sky.add(polarisGroup);
  }

  // دایرةالبروج: مسیر سالانهٔ خورشید در میان ستارگان (در دستگاه استوایی، همراه آسمان می‌چرخد)
  const eclipticGroup = new THREE.Group();
  {
    const pts = [];
    for (let i = 0; i <= 360; i++) {
      const eq = eclipticToEquatorial(i, 0);
      pts.push(new THREE.Vector3(...eqPos(eq.raH, eq.decDeg, R * 0.982)));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(
      geo,
      new THREE.LineDashedMaterial({
        color: 0xb9a4ff,
        transparent: true,
        opacity: 0.68,
        dashSize: 20,
        gapSize: 11,
        depthWrite: false,
      })
    );
    line.computeLineDistances();
    line.frustumCulled = false;
    eclipticGroup.add(line);
    // دو هلال مرزی برای خوانایی نوار دایرةالبروج
    [-3.2, 3.2].forEach((lat) => {
      const edge = [];
      for (let i = 0; i <= 180; i++) {
        const eq = eclipticToEquatorial(i * 2, lat);
        edge.push(new THREE.Vector3(...eqPos(eq.raH, eq.decDeg, R * 0.981)));
      }
      const eg = new THREE.BufferGeometry().setFromPoints(edge);
      eclipticGroup.add(
        new THREE.Line(
          eg,
          new THREE.LineBasicMaterial({ color: 0x9b8cff, transparent: true, opacity: 0.16, depthWrite: false })
        )
      );
    });
    // نقطه‌های نشانهٔ هر ۳۰ درجه (دوازده برج)
    const tickPts = [];
    for (let lon = 0; lon < 360; lon += 30) {
      const eq = eclipticToEquatorial(lon, 0);
      tickPts.push(...eqPos(eq.raH, eq.decDeg, R * 0.984));
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
    const ticks = new THREE.Points(
      tickGeo,
      new THREE.PointsMaterial({ color: 0xffe2a0, size: 5.5, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ticks.frustumCulled = false;
    eclipticGroup.add(ticks);
    const label = makeTextSprite('دایرةالبروج · مسیر سالانهٔ خورشید', {
      color: '#d4c8ff',
      border: 'rgba(185,164,255,0.4)',
      bg: 'rgba(12,10,34,0.62)',
      fontSize: 40,
      worldHeight: 25,
    });
    const leq = eclipticToEquatorial(58, 0);
    label.position.set(...eqPos(leq.raH, leq.decDeg, R * 0.962));
    eclipticGroup.add(label);
    sky.add(eclipticGroup);
  }

  // مسیرهای روزانه (افق‌مبنا): خورشید، ماه و سیارات — با تغییر فصل بازسازی می‌شوند
  const pathGroups = {
    sun: new THREE.Group(),
    moon: new THREE.Group(),
    planets: new THREE.Group(),
  };
  Object.values(pathGroups).forEach((g) => scene.add(g));

  function disposeGroupChildren(group) {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const ch = group.children[i];
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (ch.material.map) ch.material.map.dispose();
        ch.material.dispose();
      }
      group.remove(ch);
    }
  }

  /** کمان روزانهٔ یک میل مشخص در بالای افق (با نقطه‌های درشت‌تر هر ~۴۸ دقیقه) */
  function addDiurnalArc(group, decDeg, colorHex, { opacity = 0.8, label = null } = {}) {
    const segs = [];
    let cur = [];
    const SEG = 240;
    const rArc = R * 0.965;
    let noonVec = null;
    for (let i = 0; i <= SEG; i++) {
      const H = -12 + (i / SEG) * 24; // ساعت از -۱۲ تا +۱۲ حول نیم‌روز
      const h = hourAngleToHoriz(0, decDeg, H, SKY_LAT); // H = lst − ra → ra=0
      if (h.altDeg > 0.4) {
        const v = altAzToVec(h.altDeg, h.azDeg, rArc);
        cur.push(v[0], v[1], v[2]);
        if (i === Math.round(SEG * 0.5)) noonVec = altAzToVec(h.altDeg, h.azDeg, R * 0.935);
      } else if (cur.length) {
        segs.push(cur);
        cur = [];
      }
    }
    if (cur.length) segs.push(cur);
    const color = new THREE.Color(colorHex);
    segs.forEach((arr) => {
      const n = arr.length / 3;
      if (n < 2) return;
      const pts = [];
      const dots = [];
      for (let i = 0; i < n; i++) {
        pts.push(new THREE.Vector3(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]));
        if (i % 9 === 0 || i === n - 1) dots.push(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]);
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      line.frustumCulled = false;
      group.add(line);
      const dotGeo = new THREE.BufferGeometry();
      dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
      const dotMat = new THREE.PointsMaterial({
        color,
        size: 5.2,
        sizeAttenuation: false,
        map: glowTex,
        transparent: true,
        opacity: Math.min(1, opacity + 0.15),
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const dotPts = new THREE.Points(dotGeo, dotMat);
      dotPts.frustumCulled = false;
      group.add(dotPts);
    });
    if (label && noonVec) {
      const sp = makeTextSprite(label, {
        color: `#${color.getHexString()}`,
        border: 'rgba(150,178,255,0.24)',
        bg: 'rgba(6,10,26,0.54)',
        fontSize: 38,
        worldHeight: 22,
      });
      sp.position.set(noonVec[0] * 0.96, noonVec[1] * 0.96 + 16, noonVec[2] * 0.96);
      group.add(sp);
    }
  }

  function rebuildPaths(seasonId) {
    Object.values(pathGroups).forEach(disposeGroupChildren);
    const sunDec = bodyRaDec('sun', seasonId).decDeg;
    const moonDec = bodyRaDec('moon', seasonId).decDeg;
    addDiurnalArc(pathGroups.sun, sunDec, 0xffd166, { opacity: 0.85, label: 'مسیر روزانهٔ خورشید' });
    addDiurnalArc(pathGroups.moon, moonDec, 0xcfe0ff, { opacity: 0.62, label: 'مسیر روزانهٔ ماه' });
    ['mercury', 'venus', 'mars', 'jupiter', 'saturn'].forEach((id) => {
      const b = SKY_BODY_BY_ID[id];
      const dec = bodyRaDec(id, seasonId).decDeg;
      addDiurnalArc(pathGroups.planets, dec, new THREE.Color(b.color).getHex(), { opacity: 0.5 });
    });
  }

  /* ---------- افق، زمین و جهت‌های اصلی ---------- */
  {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(2400, 72), new THREE.MeshBasicMaterial({ color: 0x030611 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    scene.add(ground);

    const ringPts = [];
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * TAU;
      ringPts.push(new THREE.Vector3(Math.sin(a) * 705, 0.35, -Math.cos(a) * 705));
    }
    const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending }));
    scene.add(ring);

    // خط‌های نشانهٔ افق هر ۱۰ درجه
    const tickPts = [];
    for (let deg = 0; deg < 360; deg += 10) {
      const a = deg * DEG;
      const r1 = deg % 90 === 0 ? 676 : 690;
      const r2 = 705;
      tickPts.push(new THREE.Vector3(Math.sin(a) * r1, 0.32, -Math.cos(a) * r1), new THREE.Vector3(Math.sin(a) * r2, 0.32, -Math.cos(a) * r2));
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPts), new THREE.LineBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.28 })));

    // برچسب جهت‌های اصلی
    const cardinals = [
      ['شرق', 90, 0x6fd6ff],
      ['جنوب', 180, 0xffd166],
      ['غرب', 270, 0xff9a6b],
      ['شمال', 0, 0xa78bfa],
    ];
    cardinals.forEach(([text, azDeg, color]) => {
      const tex = makeCardinalTexture(text);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false, depthTest: true }));
      const a = azDeg * DEG;
      sp.position.set(Math.sin(a) * 660, 16, -Math.cos(a) * 660);
      sp.scale.set(86, 38, 1);
      scene.add(sp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.set(Math.sin(a) * 700, 0.8, -Math.cos(a) * 700);
      glow.scale.set(150, 44, 1);
      scene.add(glow);
    });
  }

  /* ---------- وضعیت ---------- */
  const state = {
    time: 6.05, // ساعت خورشیدی محلی
    seasonId: 'spring',
    playing: false,
    selectedId: null,
    speed: 0.55, // ساعت در ثانیه
    yaw: 0.87,
    wantYaw: 0.87,
    pitch: 0.36,
    wantPitch: 0.36,
    fov: aspect0 < 0.8 ? 90 : 76,
    wantFov: aspect0 < 0.8 ? 90 : 76,
    dragging: false,
    lastX: 0,
    lastY: 0,
    layers: {
      constellations: true,
      zodiac: false,
      sun: true,
      moon: true,
      planets: true,
      ecliptic: true,
    },
  };

  const tmpV = new THREE.Vector3();
  const camDir = new THREE.Vector3();

  function placeBodies(seasonId) {
    SKY_BODIES.forEach((b) => {
      const rd = bodyRaDec(b.id, seasonId);
      const p = eqPos(rd.raH, rd.decDeg, R);
      bodyObjs[b.id].grp.position.set(p[0], p[1], p[2]);
    });
  }

  function applyLayerVisibility() {
    const ids = constellationsForSeason(state.seasonId);
    SKY_CONSTELLATIONS.forEach((c) => {
      const g = constellationGroups[c.id];
      if (!g) return;
      const seasonalOn = state.layers.constellations && ids.includes(c.id);
      const zodiacOn = state.layers.zodiac && ZODIAC_CONSTELLATION_IDS.includes(c.id);
      g.visible = !!(seasonalOn || zodiacOn);
    });
    eclipticGroup.visible = !!state.layers.ecliptic;
    pathGroups.sun.visible = !!state.layers.sun;
    pathGroups.moon.visible = !!state.layers.moon;
    pathGroups.planets.visible = !!state.layers.planets;
  }

  function applySky() {
    const sun = bodyRaDec('sun', state.seasonId);
    const lstH = lstHoursFor(state.time, sun.raH);
    sky.rotation.y = -lstH * 15 * DEG;
  }

  function applyCamera(dt = 1) {
    const k = dt >= 1 ? 1 : 1 - Math.exp(-10 * dt);
    state.yaw += shortestDelta(state.yaw, state.wantYaw) * k;
    state.pitch += (state.wantPitch - state.pitch) * k;
    state.fov += (state.wantFov - state.fov) * k;
    if (Math.abs(camera.fov - state.fov) > 0.01) {
      camera.fov = state.fov;
      camera.updateProjectionMatrix();
    }
    const cp = Math.cos(state.pitch);
    camDir.set(Math.sin(state.yaw) * cp, Math.sin(state.pitch), Math.cos(state.yaw) * cp).normalize();
    camera.lookAt(camera.position.x + camDir.x * 10, camera.position.y + camDir.y * 10, camera.position.z + camDir.z * 10);
    camera.updateMatrixWorld();
  }

  function bodyScreen(b) {
    const obj = bodyObjs[b.id];
    obj.grp.getWorldPosition(tmpV);
    const len = tmpV.length() || 1;
    const altDeg = (Math.asin(clamp(tmpV.y / len, -1, 1)) * 180) / Math.PI;
    let azDeg = (Math.atan2(tmpV.x, -tmpV.z) * 180) / Math.PI;
    if (azDeg < 0) azDeg += 360;
    camera.getWorldDirection(cameraDirTmp);
    const front = tmpV.clone().normalize().dot(cameraDirTmp) > 0.05;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const p = projectToScreen(tmpV, camera, w, h);
    return {
      id: b.id,
      x: p.x,
      y: p.y,
      visible: front && p.visible && p.x > -40 && p.x < w + 40 && p.y > -40 && p.y < h + 40,
      above: altDeg > 0,
      altDeg,
      azDeg,
    };
  }
  const cameraDirTmp = new THREE.Vector3();

  /* ---------- تعامل دوربین ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  dom.style.cursor = 'grab';
  let pointerId = null;
  let pinch = null;
  const pointers = new Map();
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), fov: state.wantFov };
      pointerId = null;
      return;
    }
    pointerId = e.pointerId;
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    dom.style.cursor = 'grabbing';
    try {
      dom.setPointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
  }
  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      state.wantFov = clamp(pinch.fov * (pinch.dist / Math.max(1, d)), 34, 94);
      return;
    }
    if (e.pointerId !== pointerId || !state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.wantYaw -= dx * 0.0045; // کشیدن به راست = چرخش نگاه به راست
    state.wantPitch = clamp(state.wantPitch + dy * 0.0032, -0.2, 1.25);
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (e.pointerId === pointerId) {
      pointerId = null;
      state.dragging = false;
      dom.style.cursor = 'grab';
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        /* بی‌صدا */
      }
    }
  }
  function onWheel(e) {
    e.preventDefault();
    state.wantFov = clamp(state.wantFov + clamp(e.deltaY, -120, 120) * 0.035, 34, 94);
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  dom.addEventListener('wheel', onWheel, { passive: false });

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let lastTime = state.time;
  let hudClock = 0;
  let frame = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const t = now / 1000;
    if (state.playing) {
      state.time = (state.time + dt * state.speed) % 24;
      applySky();
    }
    applyCamera(dt);
    const timeMoved = state.time !== lastTime;
    lastTime = state.time;
    bgMat.uniforms.uTime.value = t;
    mwMat.uniforms.uTime.value = t;
    // چشمک ملایم خورشید
    const sunObj = bodyObjs.sun;
    sunObj.core.material.opacity = 0.95 + 0.05 * Math.sin(t * 2.2);
    // نشانگر ستارهٔ قطبی رو به دوربین
    const pg = polarisGroup.userData;
    pg.ring.lookAt(camera.position);
    pg.halo.material.opacity = 0.62 + 0.14 * Math.sin(t * 1.6);
    composer.render();
    frame += 1;
    hudClock += dt;
    if (hudClock > 0.07) {
      hudClock = 0;
      if (callbacks.onViewChange && (timeMoved || state.playing || state.dragging || frame % 6 === 0)) callbacks.onViewChange();
    }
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

  placeBodies(state.seasonId);
  rebuildPaths(state.seasonId);
  applyLayerVisibility();
  applySky();
  applyCamera(1);
  raf = requestAnimationFrame(animate);

  return {
    setTime(h) {
      state.time = ((Number(h) || 0) % 24 + 24) % 24;
      applySky();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setPlaying(v) {
      state.playing = !!v;
    },
    setPreset(id) {
      if (!SKY_PRESET_BY_ID[id]) return;
      state.seasonId = id;
      placeBodies(id);
      rebuildPaths(id);
      applyLayerVisibility();
      applySky();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setLayers(partial = {}) {
      state.layers = { ...state.layers, ...partial };
      applyLayerVisibility();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setSelected(id) {
      state.selectedId = id && SKY_BODY_BY_ID[id] ? id : null;
    },
    focusBody(id) {
      if (!SKY_BODY_BY_ID[id]) return;
      const scr = bodyScreen(SKY_BODY_BY_ID[id]);
      // مرکز دید در آزیموت azDeg برابر است با yaw = π − az
      const targetYaw = Math.PI - scr.azDeg * DEG;
      state.wantYaw = state.wantYaw + shortestDelta(state.wantYaw, targetYaw);
      state.wantPitch = clamp(scr.altDeg * DEG + 0.12, -0.12, 1.15);
    },
    resetView() {
      const wide = container.clientWidth / Math.max(1, container.clientHeight) < 0.8;
      state.wantYaw = 0.87;
      state.wantPitch = 0.36;
      state.wantFov = wide ? 90 : 76;
    },
    getState() {
      const sun = bodyRaDec('sun', state.seasonId);
      const rs = sunRiseSet(state.seasonId);
      return {
        time: state.time,
        seasonId: state.seasonId,
        playing: state.playing,
        selectedId: state.selectedId,
        fov: state.fov,
        yaw: state.yaw,
        pitch: state.pitch,
        sunRaH: sun.raH,
        sunDec: sun.decDeg,
        riseH: rs.riseH,
        setH: rs.setH,
        dayLength: rs.dayLength,
        layers: { ...state.layers },
        constellations: constellationsForSeason(state.seasonId),
        zodiacConstellations: ZODIAC_CONSTELLATION_IDS,
      };
    },
    getBodyScreens() {
      camera.updateMatrixWorld();
      sky.updateMatrixWorld(true);
      return SKY_BODIES.map((b) => bodyScreen(b));
    },
    getSeasonPresets() {
      return SKY_PRESETS.map((p) => ({ ...p }));
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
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

/** توزیع نرمال استاندارد برای پهنای نوار راه شیری */
function gaussianFrom(rand) {
  const u = Math.max(1e-6, rand());
  const v = Math.max(1e-6, rand());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}
