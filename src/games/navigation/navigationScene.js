// صحنهٔ سه‌بعدی «قطب‌نمای آسمان»: گنبد زندهٔ آسمان با ماه فازیِ نورپردازی‌شده،
// خورشید، ناهید، ستارهٔ قطبی، صورت‌های فلکی، خوشهٔ پروین، صلیب جنوبی و مثلث تابستانی.
// جهت‌ها و موقعیت اجرام با مختصات استوایی واقعی و عرض جغرافیایی ناظر محاسبه می‌شوند.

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
import { makeGlowTexture, makeStarTexture, makeHaloTexture, makeMoonTexture } from '../../engine/textures.js';
import { mulberry32, gaussian } from '../../utils/noise.js';
import { clamp } from '../../utils/math.js';
import { BRIGHT_STARS } from '../meteor/meteorData.js';
import {
  SKY_LAT,
  SKY_RADIUS,
  SKY_PRESETS,
  SKY_PRESET_BY_ID,
  SKY_CONSTELLATIONS,
  eclipticToEquatorial,
  hourAngleToHoriz,
  altAzToVec,
} from '../skydome/skyDomeData.js';
import { getNavScene } from './navigationData.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const TAU = Math.PI * 2;
const R = SKY_RADIUS;

const clamp01 = (v) => clamp(v, 0, 1);

function eqPos(raH, decDeg, r = R) {
  const ra = raH * 15 * DEG;
  const dec = decDeg * DEG;
  return [r * Math.cos(dec) * Math.sin(ra), r * Math.sin(dec), r * Math.cos(dec) * Math.cos(ra)];
}

function shortestDelta(from, to) {
  let d = (((to - from) % TAU) + TAU) % TAU;
  if (d > Math.PI) d -= TAU;
  return d;
}

function slerpVec(a, b, t) {
  const dot = clamp(a.dot(b), -1, 1);
  const omega = Math.acos(dot);
  if (omega < 1e-4) return a.clone();
  const s = Math.sin(omega);
  return a
    .clone()
    .multiplyScalar(Math.sin((1 - t) * omega) / s)
    .add(b.clone().multiplyScalar(Math.sin(t * omega) / s));
}

function unitEq(raH, decDeg) {
  const p = eqPos(raH, decDeg, 1);
  return new THREE.Vector3(p[0], p[1], p[2]);
}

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

function makeTextSprite(text, { color = '#e9f2ff', border = 'rgba(150,178,255,0.3)', bg = 'rgba(7,12,30,0.72)', fontSize = 40, worldHeight = 24 } = {}) {
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  const font = `700 ${fontSize}px "Vazirmatn Variable", "Vazirmatn", Tahoma, sans-serif`;
  g.font = font;
  const tw = Math.ceil(g.measureText(text).width);
  const padX = 34;
  const w = Math.max(96, tw + padX * 2);
  const h = fontSize + 38;
  c.width = w;
  c.height = h;
  g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.fillStyle = bg;
  g.strokeStyle = border;
  g.lineWidth = 3;
  const r = h / 2 - 2;
  g.beginPath();
  g.moveTo(r + 2, 2);
  g.arcTo(w - 2, 2, w - 2, h - 2, r);
  g.arcTo(w - 2, h - 2, 2, h - 2, r);
  g.arcTo(2, h - 2, 2, 2, r);
  g.arcTo(2, 2, w - 2, 2, r);
  g.closePath();
  g.fill();
  g.stroke();
  g.font = font;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.direction = 'rtl';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: true, fog: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set((worldHeight * w) / h, worldHeight, 1);
  sp.renderOrder = 6;
  return sp;
}

/* ============================================================
   صحنه
   ============================================================ */
export function createNavigationScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const starFactor = Math.max(0.45, tier.stars);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const aspect0 = container.clientWidth / Math.max(1, container.clientHeight);
  const camera = new THREE.PerspectiveCamera(72, aspect0, 0.1, 2600);
  const CAM_POS = new THREE.Vector3(0, 2.4, 0);
  camera.position.copy(CAM_POS);
  const renderer = createRenderer(container);
  renderer.setClearColor(0x02040c, 1);
  const { composer } = createComposer(renderer, scene, camera, {
    strength: 0.56,
    radius: 0.5,
    threshold: 0.7,
  });

  const glowTex = makeGlowTexture(128);
  const starTex = makeStarTexture(128);
  const haloTex = makeHaloTexture(256);
  const moonTex = makeMoonTexture();

  /* ---------- گنبد آسمان ---------- */
  {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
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
          vec3 mid = vec3(0.011, 0.022, 0.066);
          vec3 horizon = vec3(0.038, 0.07, 0.16);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
          col = mix(col, zenith, smoothstep(0.16, 0.85, h));
          col += vec3(0.04, 0.085, 0.17) * exp(-pow(h / 0.06, 2.0)) * 0.5;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 40, 24), mat);
    dome.renderOrder = -10;
    scene.add(dome);
  }

  /* ---------- دستگاه استوایی و چرخش آسمان ---------- */
  const skyRig = new THREE.Group();
  scene.add(skyRig);
  const sky = new THREE.Group();
  skyRig.add(sky);

  function applyLat(latDeg) {
    const latRad = latDeg * DEG;
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, Math.sin(latRad), -Math.cos(latRad)),
      new THREE.Vector3(0, Math.cos(latRad), Math.sin(latRad))
    );
    skyRig.quaternion.setFromRotationMatrix(basis);
  }
  applyLat(SKY_LAT);

  /* ---------- ستاره‌های پس‌زمینه ---------- */
  {
    const rand = mulberry32(20261219);
    const count = Math.round(2800 * starFactor);
    const geo = buildStarGeometry(
      count,
      (r) => {
        const raH = r() * 24;
        const decD = Math.asin(r() * 2 - 1) * RAD;
        return {
          pos: eqPos(raH, decD, R),
          color: randomStarTint(r),
          bright: 0.6 + Math.pow(r(), 2.0) * 1.0,
          size: 0.75 + Math.pow(r(), 2.4) * 2.0,
          phase: r() * TAU,
        };
      },
      11
    );
    const mat = createStarPointsMaterial({ size: 2.6, opacity: 1, twinkle: 0.32 });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    sky.add(pts);
    sky.userData.bgMat = mat;
  }
  {
    const rand = mulberry32(1400);
    const count = Math.round(3600 * starFactor);
    const geo = buildStarGeometry(
      count,
      (r) => {
        const l = r() * 360;
        const spread = r() > 0.88 ? 10.5 : 4.0;
        const b = gaussian(r) * spread;
        const dCenter = Math.min(Math.abs(l), 360 - Math.abs(l));
        const core = 0.3 + Math.exp(-Math.pow(dCenter / 55, 2)) * 0.68;
        const eq = eqFromGalactic(l, b);
        const tint = r() > 0.55 ? [0.72, 0.82, 1.0] : r() > 0.4 ? [1.0, 0.94, 0.84] : [0.86, 0.8, 1.0];
        return {
          pos: eqPos(eq.raH, eq.decD, R * 0.996),
          color: tint,
          bright: (0.34 + Math.pow(r(), 2.0) * 0.72) * core,
          size: 0.7 + Math.pow(r(), 2.4) * 1.5,
          phase: r() * TAU,
        };
      },
      13
    );
    const mat = createStarPointsMaterial({ size: 2.3, opacity: 0.9, twinkle: 0.1 });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    sky.add(pts);
    sky.userData.mwMat = mat;
  }
  for (let i = 0; i < 14; i++) {
    const eq = eqFromGalactic((i / 14) * 360 + 5, 0);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: haloTex, color: 0xa9bcff, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    sp.position.set(...eqPos(eq.raH, eq.decD, R * 0.97));
    sp.scale.set(230, 110, 1);
    sp.material.rotation = 0.6;
    sky.add(sp);
  }

  /* ---------- ستاره‌های پرنور ---------- */
  BRIGHT_STARS.forEach((s) => {
    const mat = new THREE.SpriteMaterial({ map: starTex, color: s.color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(mat);
    sp.position.set(...eqPos(s.ra, s.dec, R * 0.995));
    sp.scale.setScalar(clamp(12 - s.mag * 2.4, 4.2, 14));
    sky.add(sp);
  });

  /* ---------- صورت‌های فلکی ---------- */
  const CONST_IDS = ['ursa-major', 'ursa-minor', 'cassiopeia', 'orion', 'taurus', 'canis-major', 'cygnus', 'lyra', 'aquila'];
  const constellationGroups = {};
  CONST_IDS.forEach((id, gi) => {
    const c = SKY_CONSTELLATIONS.find((x) => x.id === id);
    if (!c) return;
    const grp = new THREE.Group();
    const col = new THREE.Color(c.color);
    const starGeo = buildStarGeometry(
      c.stars.length,
      (r, i) => {
        const [raH, decD] = c.stars[i];
        return { pos: eqPos(raH, decD, R * 0.992), color: [col.r, col.g, col.b], bright: 1.0, size: 1.55 + (i % 3) * 0.32, phase: (i * 1.7) % TAU };
      },
      101 + gi
    );
    const stars = new THREE.Points(starGeo, createStarPointsMaterial({ size: 4.8, opacity: 0.96, twinkle: 0.15 }));
    stars.frustumCulled = false;
    grp.add(stars);
    const linePts = [];
    c.lines.forEach(([a, b]) => {
      const sa = c.stars[a];
      const sb = c.stars[b];
      linePts.push(new THREE.Vector3(...eqPos(sa[0], sa[1], R * 0.991)), new THREE.Vector3(...eqPos(sb[0], sb[1], R * 0.991)));
    });
    const lines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(linePts),
      new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    lines.frustumCulled = false;
    grp.add(lines);
    grp.visible = false;
    sky.add(grp);
    constellationGroups[id] = grp;
  });

  /* ---------- ستارهٔ قطبی (نشانگر) ---------- */
  const polarisGroup = new THREE.Group();
  {
    const pos = eqPos(2.53, 89.264, R * 0.994);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd166, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.set(...pos);
    halo.scale.setScalar(74);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: 0xfff4d6, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.position.set(...pos);
    core.scale.setScalar(22);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(18, 21, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ring.position.set(...pos);
    polarisGroup.add(halo, core, ring);
    polarisGroup.userData = { ring, halo };
    polarisGroup.visible = false;
    sky.add(polarisGroup);
  }

  /* ---------- ستارگان نام‌دار با برچسب درون‌صحنه‌ای (شباهنگ، دبران، مثلث تابستانی) ---------- */
  function makeNamedStar(raH, decDeg, color, size, labelFa = null, labelColor = '#eaf2ff') {
    const g = new THREE.Group();
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.position.set(...eqPos(raH, decDeg, R * 0.994));
    core.scale.setScalar(size);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.copy(core.position);
    halo.scale.setScalar(size * 3.2);
    g.add(core, halo);
    return g;
  }
  const siriusGroup = makeNamedStar(6.752, -16.716, 0xdbe8ff, 22);
  const aldebaranGroup = makeNamedStar(4.599, 16.51, 0xffbe85, 18);
  siriusGroup.visible = false;
  aldebaranGroup.visible = false;
  sky.add(siriusGroup, aldebaranGroup);

  /* ---------- خوشهٔ پروین ---------- */
  const pleiadesGroup = new THREE.Group();
  {
    const cRA = 3.79;
    const cDec = 24.1;
    const rel = [[0, 0, 1.25], [0.42, -0.3, 1.05], [-0.46, -0.18, 1.0], [0.78, 0.38, 1.1], [-0.68, 0.42, 1.05], [0.17, 0.72, 0.95], [-0.2, -0.72, 0.9], [1.06, -0.26, 0.85], [-1.1, 0.08, 0.8], [0.55, 0.94, 0.8], [-0.52, 0.98, 0.75], [0.34, -1.02, 0.78]];
    const geo = buildStarGeometry(
      rel.length,
      (r, i) => {
        const [dx, dy, mag] = rel[i];
        return {
          pos: eqPos(cRA + dx / (15 * Math.cos(cDec * DEG)), cDec + dy, R * 0.993),
          color: [0.76, 0.86, 1.0],
          bright: 1.0,
          size: mag * 1.5,
          phase: i,
        };
      },
      211
    );
    const pts = new THREE.Points(geo, createStarPointsMaterial({ size: 5.2, opacity: 1, twinkle: 0.25 }));
    pts.frustumCulled = false;
    pleiadesGroup.add(pts);
    // هالهٔ آبی کم‌رنگ خوشه
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0x7fb8ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sp.position.set(...eqPos(cRA + (i - 1) * 0.06, cDec + (i - 1) * 0.5, R * 0.99));
      sp.scale.set(90, 70, 1);
      pleiadesGroup.add(sp);
    }
    pleiadesGroup.visible = false;
    sky.add(pleiadesGroup);
  }

  /* ---------- صلیب جنوبی ---------- */
  const cruxGroup = new THREE.Group();
  const CRUX_STARS = [
    [12.443, -63.1], // آکروکس
    [12.52, -57.11], // گاکروکس
    [12.795, -59.69], // میموزا
    [12.253, -58.75], // دلتا
    [12.356, -60.4], // اپسیلون
  ];
  {
    const geo = buildStarGeometry(
      CRUX_STARS.length,
      (r, i) => ({ pos: eqPos(CRUX_STARS[i][0], CRUX_STARS[i][1], R * 0.993), color: [0.86, 0.92, 1.0], bright: 1, size: i < 3 ? 2.0 : 1.3, phase: i }),
      241
    );
    const pts = new THREE.Points(geo, createStarPointsMaterial({ size: 5.6, opacity: 1, twinkle: 0.18 }));
    pts.frustumCulled = false;
    cruxGroup.add(pts);
    const pts2 = [];
    [[0, 1], [2, 3]].forEach(([a, b]) => {
      pts2.push(new THREE.Vector3(...eqPos(CRUX_STARS[a][0], CRUX_STARS[a][1], R * 0.992)), new THREE.Vector3(...eqPos(CRUX_STARS[b][0], CRUX_STARS[b][1], R * 0.992)));
    });
    cruxGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts2), new THREE.LineBasicMaterial({ color: 0xdbe6ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })));
    cruxGroup.visible = false;
    sky.add(cruxGroup);
  }

  /* ---------- مثلث تابستانی ---------- */
  const TRI_STARS = {
    vega: [18.615, 38.78],
    deneb: [20.69, 45.28],
    altair: [19.846, 8.87],
  };
  const triangleGroup = new THREE.Group();
  {
    const entries = Object.values(TRI_STARS);
    const geo = buildStarGeometry(
      entries.length,
      (r, i) => ({ pos: eqPos(entries[i][0], entries[i][1], R * 0.994), color: [0.95, 0.97, 1.0], bright: 1, size: 2.0, phase: i }),
      251
    );
    const pts = new THREE.Points(geo, createStarPointsMaterial({ size: 6.0, opacity: 1, twinkle: 0.2 }));
    pts.frustumCulled = false;
    triangleGroup.add(pts);
    const linePts = [];
    [['vega', 'deneb'], ['deneb', 'altair'], ['altair', 'vega']].forEach(([a, b]) => {
      linePts.push(new THREE.Vector3(...eqPos(...TRI_STARS[a], R * 0.99)), new THREE.Vector3(...eqPos(...TRI_STARS[b], R * 0.99)));
    });
    triangleGroup.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(linePts),
        new THREE.LineDashedMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.5, dashSize: 22, gapSize: 14, depthWrite: false })
      )
    );
    triangleGroup.children[1].computeLineDistances();
    triangleGroup.visible = false;
    sky.add(triangleGroup);
  }

  /* ---------- مسیرهای چرخش ستارگان (دور قطبی) ---------- */
  const trailsGroup = new THREE.Group();
  {
    [5, 10, 17, 25, 34].forEach((rDeg, i) => {
      const rad = rDeg * DEG;
      const pts = [];
      for (let k = 0; k <= 96; k++) {
        const a = (k / 96) * TAU;
        pts.push(new THREE.Vector3(Math.sin(rad) * Math.sin(a) * R * 0.994, Math.cos(rad) * R * 0.994, Math.cos(a) * Math.sin(rad) * R * 0.994));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color: i % 2 ? 0x8fd0ff : 0xffd166, transparent: true, opacity: 0.34, dashSize: 22, gapSize: 14, depthWrite: false })
      );
      line.computeLineDistances();
      line.frustumCulled = false;
      trailsGroup.add(line);
    });
    const label = makeTextSprite('چرخش ستارگان دور ستارهٔ قطبی', { color: '#ffe2a0', border: 'rgba(255,209,102,0.32)', bg: 'rgba(18,14,6,0.58)', fontSize: 38, worldHeight: 22 });
    label.position.set(...eqPos(4.5, 68, R * 0.972));
    trailsGroup.add(label);
    trailsGroup.visible = false;
    sky.add(trailsGroup);
  }

  /* ---------- خطوط راهنما (اشاره‌گرها) ---------- */
  const pointerGroup = new THREE.Group();
  sky.add(pointerGroup);
  function buildPointer(mode) {
    while (pointerGroup.children.length) {
      const ch = pointerGroup.children.pop();
      ch.geometry?.dispose();
      ch.material?.dispose();
    }
    if (!mode) return;
    const addLine = (pts, color = 0xffd166, opacity = 0.72) => {
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: 18, gapSize: 10, depthWrite: false })
      );
      line.computeLineDistances();
      line.frustumCulled = false;
      pointerGroup.add(line);
    };
    const eqVec = (raH, decDeg) => {
      const p = eqPos(raH, decDeg, R * 0.992);
      return new THREE.Vector3(p[0], p[1], p[2]);
    };
    if (mode === 'dipper') {
      const merak = unitEq(11.031, 56.38);
      const dubhe = unitEq(11.062, 61.75);
      const pts = [];
      for (let i = 0; i <= 48; i++) {
        const t = (i / 48) * 5.05;
        const v = slerpVec(merak, dubhe, t).multiplyScalar(R * 0.991);
        pts.push(v);
      }
      addLine(pts, 0xffd166, 0.75);
      const lbl = makeTextSprite('۵ برابر فاصله', { color: '#ffe2a0', border: 'rgba(255,209,102,0.4)', bg: 'rgba(22,16,6,0.66)', fontSize: 38, worldHeight: 22 });
      const mid = slerpVec(merak, dubhe, 2.7).multiplyScalar(R * 0.975);
      lbl.position.copy(mid);
      pointerGroup.add(lbl);
    } else if (mode === 'orion') {
      const alde = unitEq(4.599, 16.51);
      const sirius = unitEq(6.752, -16.716);
      const pts = [];
      for (let i = 0; i <= 48; i++) pts.push(slerpVec(alde, sirius, i / 48).multiplyScalar(R * 0.989));
      addLine(pts, 0x8fd0ff, 0.45);
    } else if (mode === 'opposite') {
      const pol = unitEq(2.53, 89.264);
      const umaj = unitEq(12.0, 56.0);
      const cass = unitEq(0.9, 60.0);
      [umaj, cass].forEach((b) => {
        const pts = [];
        for (let i = 0; i <= 30; i++) pts.push(slerpVec(pol, b, (i / 30) * 0.92).multiplyScalar(R * 0.991));
        addLine(pts, 0xc9b8ff, 0.5);
      });
    } else if (mode === 'crux') {
      const gacrux = unitEq(12.52, -57.11);
      const acrux = unitEq(12.443, -63.1);
      const pts = [];
      for (let i = 0; i <= 48; i++) pts.push(slerpVec(gacrux, acrux, (i / 48) * 4.6).multiplyScalar(R * 0.991));
      addLine(pts, 0xffd166, 0.75);
      const end = slerpVec(gacrux, acrux, 4.6).multiplyScalar(R * 0.986);
      const marker = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd166, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      marker.position.copy(end);
      marker.scale.setScalar(90);
      pointerGroup.add(marker);
      const lbl = makeTextSprite('قطب جنوب آسمانی', { color: '#ffe2a0', border: 'rgba(255,209,102,0.4)', bg: 'rgba(22,16,6,0.66)', fontSize: 38, worldHeight: 22 });
      lbl.position.copy(slerpVec(gacrux, acrux, 4.2).multiplyScalar(R * 0.975));
      lbl.position.y -= 10;
      pointerGroup.add(lbl);
    }
  }

  /* ---------- خورشید، ماه و ناهید (در دستگاه استوایی) ---------- */
  const sunGroup = new THREE.Group();
  {
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.setScalar(58);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffb85a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.scale.setScalar(260);
    sunGroup.add(halo, core);
  }
  sky.add(sunGroup);

  const moonMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    roughness: 1,
    metalness: 0,
    emissive: 0x121a30,
    emissiveIntensity: 0.4,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(24, 44, 30), moonMat);
  moonMesh.visible = false;
  sky.add(moonMesh);

  const venusGroup = new THREE.Group();
  {
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff4d0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    core.scale.setScalar(34);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffe0a0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.scale.setScalar(110);
    venusGroup.add(halo, core);
    venusGroup.visible = false;
  }
  sky.add(venusGroup);

  // نور جهت‌دار خورشید برای فازهای ماه (در فضای جهانی)
  const sunLight = new THREE.DirectionalLight(0xfff4e0, 3.5);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x6677aa, 0.42));

  /* ---------- افق و جهت‌های اصلی ---------- */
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
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending })));
    const tickPts = [];
    for (let deg = 0; deg < 360; deg += 10) {
      const a = deg * DEG;
      const major = deg % 90 === 0;
      const r1 = major ? 668 : 686;
      tickPts.push(new THREE.Vector3(Math.sin(a) * r1, 0.34, -Math.cos(a) * r1), new THREE.Vector3(Math.sin(a) * 705, 0.34, -Math.cos(a) * 705));
    }
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPts), new THREE.LineBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.3 })));
    const cardinals = [
      ['شمال', 0, 0xa78bfa],
      ['شرق', 90, 0x6fd6ff],
      ['جنوب', 180, 0xffd166],
      ['غرب', 270, 0xff9a6b],
    ];
    cardinals.forEach(([fa, az, color]) => {
      const v = altAzToVec(0, az, 656);
      const c = new THREE.Color(color);
      const sp = makeTextSprite(fa, {
        color: `#${c.getHexString()}`,
        border: `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},0.55)`,
        bg: 'rgba(6,10,26,0.7)',
        fontSize: 44,
        worldHeight: 34,
      });
      sp.position.set(v[0], 18, v[2]);
      scene.add(sp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
      const g2 = altAzToVec(0, az, 700);
      glow.position.set(g2[0], 1, g2[2]);
      glow.scale.set(170, 50, 1);
      scene.add(glow);
    });
  }

  /* ---------- وضعیت ---------- */
  const state = {
    questionId: null,
    config: getNavScene('dipper-pointer'),
    lat: SKY_LAT,
    time: 21,
    playing: false,
    speed: 0.7,
    yaw: 0.1,
    wantYaw: 0.1,
    pitch: 0.7,
    wantPitch: 0.7,
    fov: 72,
    wantFov: 72,
    sunEq: { raH: 0, decDeg: 0 },
    moonEq: null,
    venusEq: null,
    labels: [],
    dragging: false,
    lastX: 0,
    lastY: 0,
    lastNotifyTime: 0,
    lastHud: 0,
  };
  const camDir = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  let disposed = false;

  const CONST_ANCHOR = {
    'ursa-major': [12.4, 60.8],
    'ursa-minor': [14.2, 81.5],
    cassiopeia: [1.0, 64.8],
    orion: [5.6, 14.8],
    taurus: [4.9, 24.2],
    'canis-major': [6.9, -12.5],
  };

  function applySkyRotation() {
    const lstH = state.sunEq.raH + (state.time - 12);
    sky.rotation.y = -lstH * 15 * DEG;
  }

  function setupQuestion(questionId) {
    const config = getNavScene(questionId);
    state.questionId = questionId;
    state.config = config;
    state.lat = config.lat ?? SKY_LAT;
    state.time = ((config.time % 24) + 24) % 24;
    state.playing = false;
    applyLat(state.lat);
    const preset = SKY_PRESET_BY_ID[config.season] || SKY_PRESETS[0];
    const sunEq = eclipticToEquatorial(preset.lambda, 0);
    state.sunEq = sunEq;
    sunGroup.position.set(...eqPos(sunEq.raH, sunEq.decDeg, R));
    sunGroup.visible = true;

    // ماه با فاز واقعی (نور جهت‌دار خورشید) در مختصات استوایی
    if (config.moonOffsetLon !== undefined) {
      const meq = eclipticToEquatorial(preset.lambda + config.moonOffsetLon, 0);
      state.moonEq = meq;
      moonMesh.position.set(...eqPos(meq.raH, meq.decDeg, R * 0.925));
      moonMesh.visible = true;
      moonMesh.userData.eq = meq;
    } else {
      state.moonEq = null;
      moonMesh.visible = false;
    }

    if (config.venusOffsetLon !== undefined) {
      const veq = eclipticToEquatorial(preset.lambda + config.venusOffsetLon, 0);
      state.venusEq = veq;
      venusGroup.position.set(...eqPos(veq.raH, veq.decDeg, R * 0.928));
      venusGroup.visible = true;
    } else {
      state.venusEq = null;
      venusGroup.visible = false;
    }

    Object.keys(constellationGroups).forEach((id) => {
      constellationGroups[id].visible = (config.constellations || []).includes(id);
    });
    polarisGroup.visible = !!config.polaris && state.lat > 0;
    pleiadesGroup.visible = !!config.pleiades;
    cruxGroup.visible = !!config.crux;
    triangleGroup.visible = !!config.triangle;
    trailsGroup.visible = !!config.trails;
    aldebaranGroup.visible = (config.labels || []).includes('aldebaran') || (config.constellations || []).includes('taurus');
    siriusGroup.visible = (config.labels || []).includes('sirius') || (config.constellations || []).includes('canis-major');
    buildPointer(config.pointer || null);

    // لنگرهای برچسب‌های DOM
    const labels = [];
    (config.labels || []).forEach((id) => {
      let local = null;
      let fa = '';
      let color = '#e9f2ff';
      if (id === 'moon' && state.moonEq) {
        local = moonMesh.position.clone();
        fa = 'ماه'; color = '#eef2ff';
      } else if (id === 'sun') {
        local = sunGroup.position.clone();
        fa = 'خورشید'; color = '#ffd166';
      } else if (id === 'venus' && state.venusEq) {
        local = venusGroup.position.clone();
        fa = 'ناهید'; color = '#ffe6ad';
      } else if (id === 'polaris') {
        local = new THREE.Vector3(...eqPos(2.53, 89.264, R * 0.993));
        fa = 'ستارهٔ قطبی'; color = '#ffe2a0';
      } else if (CONST_ANCHOR[id]) {
        const [ra, dec] = CONST_ANCHOR[id];
        local = new THREE.Vector3(...eqPos(ra, dec, R * 0.978));
        const found = SKY_CONSTELLATIONS.find((c) => c.id === id);
        fa = found ? found.fa : id;
        color = found ? found.color : '#cfe0ff';
      } else if (id === 'pleiades') {
        local = new THREE.Vector3(...eqPos(3.79, 24.1, R * 0.985));
        fa = 'خوشهٔ پروین'; color = '#bfe4ff';
      } else if (id === 'aldebaran') {
        local = new THREE.Vector3(...eqPos(4.599, 16.51, R * 0.988));
        fa = 'دبران'; color = '#ffbe85';
      } else if (id === 'sirius') {
        local = new THREE.Vector3(...eqPos(6.752, -16.716, R * 0.988));
        fa = 'شباهنگ'; color = '#dbe8ff';
      } else if (id === 'crux') {
        local = new THREE.Vector3(...eqPos(12.5, -59.5, R * 0.988));
        fa = 'صلیب جنوبی'; color = '#dbe6ff';
      } else if (id === 'vega') {
        local = new THREE.Vector3(...eqPos(18.615, 38.78, R * 0.988));
        fa = 'وگا'; color = '#eaf2ff';
      } else if (id === 'deneb') {
        local = new THREE.Vector3(...eqPos(20.69, 45.28, R * 0.988));
        fa = 'دِنَب'; color = '#fff4de';
      } else if (id === 'altair') {
        local = new THREE.Vector3(...eqPos(19.846, 8.87, R * 0.988));
        fa = 'نسر طایر'; color = '#eef3ff';
      } else if (id === 'triangle') {
        const sum = unitEq(...TRI_STARS.vega).add(unitEq(...TRI_STARS.deneb)).add(unitEq(...TRI_STARS.altair)).normalize();
        local = sum.multiplyScalar(R * 0.975);
        fa = 'مثلث تابستانی'; color = '#a9d8ff';
      }
      if (local) labels.push({ id, fa, color, local });
    });
    state.labels = labels;

    // چیدمان دوربین برای این پرسش
    let yawDeg = 0;
    let altDeg = 30;
    if (config.look) {
      yawDeg = config.look.az;
      altDeg = config.look.alt;
    } else {
      const ta = targetAzAlt(config.target);
      yawDeg = ta.azDeg;
      altDeg = ta.altDeg;
      if (config.target === 'moon') altDeg = clamp(altDeg, 4, 70);
      if (config.target === 'venus') altDeg = clamp(altDeg, 4, 60);
    }
    const yawTarget = yawDeg * DEG;
    state.wantYaw = state.yaw + shortestDelta(state.yaw, yawTarget);
    state.wantPitch = clamp(altDeg * DEG, -0.2, 1.44);
    state.wantFov = config.fov || 72;
    applySkyRotation();
    if (callbacks.onTimeChange) callbacks.onTimeChange(state.time);
    if (callbacks.onViewChange) callbacks.onViewChange();
  }

  function targetAzAlt(name) {
    const lstH = state.sunEq.raH + (state.time - 12);
    const calc = (raH, decDeg) => hourAngleToHoriz(raH, decDeg, lstH, state.lat);
    if (name === 'moon' && state.moonEq) return calc(state.moonEq.raH, state.moonEq.decDeg);
    if (name === 'venus' && state.venusEq) return calc(state.venusEq.raH, state.venusEq.decDeg);
    if (name === 'pleiades') return calc(3.79, 24.1);
    if (name === 'triangle') {
      const dirs = Object.values(TRI_STARS).map(([ra, dec]) => {
        const h = calc(ra, dec);
        return altAzToVec(h.altDeg, h.azDeg, 1);
      });
      const x = (dirs[0][0] + dirs[1][0] + dirs[2][0]) / 3;
      const y = (dirs[0][1] + dirs[1][1] + dirs[2][1]) / 3;
      const z = (dirs[0][2] + dirs[1][2] + dirs[2][2]) / 3;
      const len = Math.hypot(x, y, z) || 1;
      return { altDeg: Math.asin(clamp(y / len, -1, 1)) * RAD, azDeg: (Math.atan2(x, -z) * RAD + 360) % 360 };
    }
    return { azDeg: 0, altDeg: 35 };
  }

  /* ---------- تعامل دوربین ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  dom.style.cursor = 'grab';
  const pointers = new Map();
  let pinch = null;
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), fov: state.wantFov };
      state.dragging = false;
      return;
    }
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
      state.wantFov = clamp((pinch.fov * pinch.dist) / Math.max(1, d), 30, 100);
      return;
    }
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.wantYaw += dx * 0.0042;
    state.wantPitch = clamp(state.wantPitch + dy * 0.003, -0.24, 1.44);
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      state.dragging = false;
      dom.style.cursor = 'grab';
    }
  }
  function onWheel(e) {
    e.preventDefault();
    state.wantFov = clamp(state.wantFov + clamp(e.deltaY, -120, 120) * 0.04, 30, 100);
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  dom.addEventListener('wheel', onWheel, { passive: false });

  /* ---------- حلقهٔ انیمیشن ---------- */
  let raf = 0;
  let last = performance.now();
  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const t = now / 1000;
    if (state.playing) {
      state.time = (state.time + dt * state.speed) % 24;
      applySkyRotation();
      if (now - state.lastNotifyTime > 110) {
        state.lastNotifyTime = now;
        if (callbacks.onTimeChange) callbacks.onTimeChange(state.time);
      }
    }
    const k = 1 - Math.exp(-10 * dt);
    state.yaw += shortestDelta(state.yaw, state.wantYaw) * k;
    state.pitch += (state.wantPitch - state.pitch) * k;
    state.fov += (state.wantFov - state.fov) * k;
    if (Math.abs(camera.fov - state.fov) > 0.01) {
      camera.fov = state.fov;
      camera.updateProjectionMatrix();
    }
    const cp = Math.cos(state.pitch);
    camDir.set(Math.sin(state.yaw) * cp, Math.sin(state.pitch), -Math.cos(state.yaw) * cp).normalize();
    camera.lookAt(CAM_POS.x + camDir.x * 10, CAM_POS.y + camDir.y * 10, CAM_POS.z + camDir.z * 10);

    // نور خورشید از موقعیت واقعی خورشید در آسمان
    sunGroup.getWorldPosition(tmpV);
    sunLight.position.copy(tmpV);

    sky.userData.bgMat.uniforms.uTime.value = t;
    sky.userData.mwMat.uniforms.uTime.value = t;
    const pg = polarisGroup.userData;
    if (polarisGroup.visible) {
      pg.ring.lookAt(camera.position);
      pg.halo.material.opacity = 0.64 + 0.14 * Math.sin(t * 1.6);
    }
    composer.render();
    if (callbacks.onViewChange && now - state.lastHud > 85) {
      state.lastHud = now;
      callbacks.onViewChange();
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

  setupQuestion('dipper-pointer');
  raf = requestAnimationFrame(animate);

  return {
    setQuestion(questionId) {
      setupQuestion(questionId);
    },
    setTime(h) {
      state.time = ((Number(h) || 0) % 24 + 24) % 24;
      applySkyRotation();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setPlaying(v) {
      state.playing = !!v;
    },
    resetView() {
      const config = state.config;
      if (!config) return;
      let yawDeg = 0;
      let altDeg = 30;
      if (config.look) {
        yawDeg = config.look.az;
        altDeg = config.look.alt;
      } else {
        const ta = targetAzAlt(config.target);
        yawDeg = ta.azDeg;
        altDeg = config.target === 'moon' ? clamp(ta.altDeg, 4, 70) : ta.altDeg;
      }
      state.wantYaw = state.yaw + shortestDelta(state.yaw, yawDeg * DEG);
      state.wantPitch = clamp(altDeg * DEG, -0.2, 1.44);
      state.wantFov = config.fov || 72;
      state.time = ((config.time % 24) + 24) % 24;
      applySkyRotation();
      if (callbacks.onTimeChange) callbacks.onTimeChange(state.time);
    },
    getState() {
      return {
        questionId: state.questionId,
        time: state.time,
        playing: state.playing,
        yawDeg: ((state.yaw * RAD) % 360 + 360) % 360,
        pitchDeg: state.pitch * RAD,
        fov: state.fov,
        lat: state.lat,
        fps: renderer.userData && renderer.userData.performance ? renderer.userData.performance.fps : 60,
      };
    },
    getObjectScreens() {
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      const camDirOut = camera.getWorldDirection(tmpV2);
      const out = [];
      state.labels.forEach((l) => {
        tmpV.copy(l.local);
        sky.localToWorld(tmpV);
        const len = tmpV.length() || 1;
        const alt = Math.asin(clamp(tmpV.y / len, -1, 1)) * RAD;
        const dirDot = tmpV.clone().normalize().dot(camDirOut);
        const p = projectToScreen(tmpV, camera, w, h);
        const visible = alt > 0.6 && dirDot > 0.12 && p.visible && p.x > 24 && p.x < w - 24 && p.y > 24 && p.y < h - 24;
        out.push({ id: l.id, fa: l.fa, color: l.color, x: p.x, y: p.y, visible, altDeg: alt });
      });
      return out;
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
