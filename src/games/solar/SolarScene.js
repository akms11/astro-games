// صحنه سه‌بعدی منظومه شمسی: خورشید زنده، هشت سیاره با بافت رویه‌ای، حلقه‌های کیوان،
// کمربند سیارک‌ها، مدارها و دوربین متحرک با قابلیت دنبال‌کردن هر جسم

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createSunGlow,
  createStarfield,
  createMilkyWay,
  createNebula,
  disposeScene,
  disposeRenderer,
  projectToScreen,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makePlanetTexture,
  makeEarthTextures,
  makeRingTexture,
  makeHaloTexture,
  makeGlowTexture,
  makeDotTexture,
} from '../../engine/textures.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import {
  BODIES,
  BODY_BY_ID,
  COMETS,
  COMET_BY_ID,
  INFO_BY_ID,
  displayRadiusForAu,
  cometHeliocentricAu,
  cometScenePosition,
  julianDayFromGregorian,
} from './solarData.js';
import { clamp, shortestAngleDelta } from '../../utils/math.js';
import { gaussian, mulberry32 } from '../../utils/noise.js';

const TAU = Math.PI * 2;
const OORT_INNER = 46;
const OORT_OUTER = 72;

/** حلقه با UV شعاعی: u از ۰ (لبه داخلی) تا ۱ (لبه بیرونی) */
function makeRadialRingGeometry(inner, outer, segments = 128) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
    uv.push(0, (i / segments) * 4, 1, (i / segments) * 4);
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

/** هندسهٔ صخره‌ای نامنظم سیارک با رنگ‌آمیزی رأس‌ها */
function makeAsteroidGeometry(radius, seed) {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const ph = (seed % 17) * 0.61;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / radius;
    const ny = y / radius;
    const nz = z / radius;
    // برجستگی‌ها و گودی‌های شبه‌تصادفی روی سطح (تابعی از جهت، بدون درز)
    const bump =
      0.17 * Math.sin(nx * 5.3 + ph) * Math.sin(ny * 4.1 + 1.2) +
      0.13 * Math.sin(nz * 6.7 + ph * 0.7) +
      0.09 * Math.sin((nx + ny) * 8.3 + 0.4) +
      0.07 * Math.sin((ny - nz) * 11.1 + 2.1);
    const k = 1 + bump;
    x *= k;
    y *= k;
    z *= k;
    pos.setXYZ(i, x, y, z);
    const shade = clamp(0.76 + bump * 1.3 + 0.08 * Math.sin((nx * 3.1 + nz * 4.2) * 4.0 + ph), 0.48, 1.0);
    colors[i * 3] = shade * 1.0;
    colors[i * 3 + 1] = shade * 0.94;
    colors[i * 3 + 2] = shade * 0.86;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createSolarScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 900);
  const renderer = createRenderer(container);
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.5,
    radius: 0.48,
    threshold: 0.8,
  });

  function fitRadius(aspect) {
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const a = Math.max(0.4, aspect || 1);
    return Math.max(49, 25.5 / (tanHalf * a));
  }
  const initialRadius = fitRadius(container.clientWidth / Math.max(1, container.clientHeight));
  let defaultRadius = initialRadius;
  const DEFAULT_THETA = 0.42;
  const DEFAULT_PHI = 0.66;
  const VIEW_TARGET = [0, -1.2, 0];

  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: initialRadius,
    minPhi: 0.1,
    maxPhi: 1.5,
    target: VIEW_TARGET,
    minRadius: 2.6,
    maxRadius: 320,
    damping: 5.5,
    rotateSpeed: 0.005,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  /* ---------- بافت‌ها و آسمان ---------- */
  const tier = getDeviceTier();
  const starFactor = Math.max(0.5, tier.stars);
  const halo = makeHaloTexture(256);
  const glow = makeGlowTexture(128);
  const earthTex = makeEarthTextures();
  const ringTex = makeRingTexture();

  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const field = createStarfield({ count: Math.round(1700 * starFactor), rMin: 170, rMax: 320, size: 2.1, opacity: 0.9, seed: 31 });
  skyGroup.add(field.points);
  const milky = createMilkyWay({ count: Math.round(2200 * starFactor), rMin: 200, rMax: 330, size: 1.7, opacity: 0.48, seed: 37, tilt: [0.95, 0.2, 0.62] });
  skyGroup.add(milky.group);
  const nebula = createNebula({ textures: { halo }, radius: 280, seed: 11 });
  skyGroup.add(nebula);

  /* ---------- نورها ---------- */
  scene.add(new THREE.AmbientLight(0x8ea4d8, 0.52));
  const sunLight = new THREE.PointLight(0xfff2dc, 3.3, 0, 0);
  scene.add(sunLight);

  /* ---------- خورشید ---------- */
  const sunMat = createSunMaterial({ intensity: 1.65, speed: 1 });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(BODY_BY_ID.sun.radius, 56, 40), sunMat);
  scene.add(sunMesh);
  const sunGlow = createSunGlow({ halo, opacity: 0.72 });
  sunGlow.scale.setScalar(0.72);
  scene.add(sunGlow);

  /* ---------- سیاره‌ها ---------- */
  const bodies = {}; // id → { data, mesh, hit, orbitMat, orbitLine, angle0, ringMesh? }
  const hitMeshes = [];
  const orbitLines = [];

  BODIES.forEach((b) => {
    if (b.id === 'sun') {
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(b.radius * 1.25, 12, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hit.userData.bodyId = 'sun';
      scene.add(hit);
      hitMeshes.push(hit);
      bodies.sun = { data: b, mesh: sunMesh, hit, angle0: 0, orbitMat: null, orbitLine: null };
      return;
    }

    let mesh;
    if (b.shape === 'asteroid' || b.shape === 'kuiper') {
      // سیارک/سیارهٔ کوتوله/جسم کویپر: صخرهٔ نامنظم با بافت رأس‌رنگ
      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.94,
        metalness: 0.04,
        flatShading: true,
        color: b.shape === 'kuiper' ? new THREE.Color(b.color) : 0xffffff,
      });
      const geo = makeAsteroidGeometry(b.radius, b.seed || 1);
      mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(0.4, b.startAngle || 0, b.tilt || 0);
      if (b.id === 'haumea') mesh.scale.set(1.45, 0.82, 0.95);
    } else {
      const map = b.texture === 'earth' ? earthTex.dayMap : makePlanetTexture(b.texture);
      const mat = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.94,
        metalness: 0.0,
      });
      mesh = new THREE.Mesh(new THREE.SphereGeometry(b.radius, 48, 32), mat);
      mesh.rotation.z = b.tilt || 0;
    }
    scene.add(mesh);

    let ringMesh = null;
    if (b.ring) {
      const tex = ringTex.clone();
      tex.needsUpdate = true;
      const ringMat = new THREE.MeshBasicMaterial({
        map: tex,
        color: b.id === 'saturn' ? 0xf2dfb4 : 0x9fd8e6,
        transparent: true,
        opacity: b.ring.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      ringMesh = new THREE.Mesh(
        makeRadialRingGeometry(b.radius * b.ring.inner, b.radius * b.ring.outer, 128),
        ringMat
      );
      mesh.add(ringMesh);
    }

    // مدار (اجرام کویپر می‌توانند مدار مایل داشته باشند)
    const orbitTilt = b.orbitTilt || 0;
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * b.orbit, Math.sin(a) * b.orbit * Math.sin(orbitTilt), Math.sin(a) * b.orbit * Math.cos(orbitTilt)));
    }
    const orbitMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(b.color),
      transparent: true,
      opacity: b.shape === 'asteroid' || b.shape === 'kuiper' ? 0.14 : 0.2,
      depthWrite: false,
    });
    const orbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
    scene.add(orbitLine);
    orbitLines.push(orbitLine);

    // کره شفاف برای کلیک راحت‌تر
    const hitR =
      b.shape === 'asteroid' || b.shape === 'kuiper'
        ? Math.max(0.46, b.radius * 1.65)
        : Math.max(1.05, b.radius * 1.9);
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(hitR, 12, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.userData.bodyId = b.id;
    scene.add(hit);
    hitMeshes.push(hit);

    const seed = b.startAngle !== undefined ? b.startAngle : (b.orbit * 13.7) % TAU;
    bodies[b.id] = { data: b, mesh, hit, orbitMat, orbitLine, ringMesh, angle0: seed, orbitTilt };
  });

  /* ---------- کمربند سیارک‌ها: ذرات ریز + صخره‌های سه‌بعدی ---------- */
  const beltGroup = new THREE.Group();
  scene.add(beltGroup);
  {
    const beltCount = 2600;
    const beltRand = mulberry32(77);
    const beltPos = new Float32Array(beltCount * 3);
    const beltCol = new Float32Array(beltCount * 3);
    for (let i = 0; i < beltCount; i++) {
      const r = 8.55 + Math.pow(beltRand(), 0.85) * 2.35;
      const a = beltRand() * TAU;
      beltPos[i * 3] = Math.cos(a) * r;
      beltPos[i * 3 + 1] = gaussian(beltRand) * 0.3;
      beltPos[i * 3 + 2] = Math.sin(a) * r;
      const c = 0.42 + beltRand() * 0.55;
      beltCol[i * 3] = c * 0.96;
      beltCol[i * 3 + 1] = c * 0.85;
      beltCol[i * 3 + 2] = c * 0.72;
    }
    const beltGeo = new THREE.BufferGeometry();
    beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPos, 3));
    beltGeo.setAttribute('color', new THREE.BufferAttribute(beltCol, 3));
    const beltMat = new THREE.PointsMaterial({
      size: 0.078,
      map: makeDotTexture(32),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      sizeAttenuation: true,
      depthWrite: false,
      alphaTest: 0.04,
    });
    beltGroup.add(new THREE.Points(beltGeo, beltMat));

    // صخره‌های سه‌بعدی کمربند
    const rockCount = 210;
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.03, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const rr = mulberry32(1977);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const sc = new THREE.Vector3();
    const pp = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < rockCount; i++) {
      const r = 8.5 + Math.pow(rr(), 0.82) * 2.5;
      const a = rr() * TAU;
      const size = 0.055 + Math.pow(rr(), 2.1) * 0.24;
      pp.set(Math.cos(a) * r, gaussian(rr) * 0.28, Math.sin(a) * r);
      eul.set(rr() * TAU, rr() * TAU, rr() * TAU);
      q.setFromEuler(eul);
      sc.set(size * (0.75 + rr() * 0.6), size * (0.55 + rr() * 0.5), size * (0.75 + rr() * 0.6));
      m4.compose(pp, q, sc);
      rocks.setMatrixAt(i, m4);
      const v = 0.5 + rr() * 0.35;
      col.setRGB(v, v * 0.9, v * 0.78);
      rocks.setColorAt(i, col);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    beltGroup.add(rocks);
  }

  const bodyPos = {};

  /* ---------- کمربند کویپر: ابر ذرات یخی (۳۰ تا ۵۰ واحد نجومی، فشرده‌شده) ---------- */
  const kuiperGroup = new THREE.Group();
  scene.add(kuiperGroup);
  {
    const kCount = Math.round(2400 * starFactor);
    const kRand = mulberry32(311);
    const kPos = new Float32Array(kCount * 3);
    const kCol = new Float32Array(kCount * 3);
    for (let i = 0; i < kCount; i++) {
      const rAu = 30.5 + Math.pow(kRand(), 0.85) * 19.5;
      const r = displayRadiusForAu(rAu);
      const a = kRand() * TAU;
      const y = gaussian(kRand) * (rAu > 40 ? 0.45 : 0.3);
      kPos[i * 3] = Math.cos(a) * r;
      kPos[i * 3 + 1] = y;
      kPos[i * 3 + 2] = Math.sin(a) * r;
      const c = 0.42 + kRand() * 0.5;
      kCol[i * 3] = c * 0.72;
      kCol[i * 3 + 1] = c * 0.86;
      kCol[i * 3 + 2] = c * 0.98;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(kCol, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.062,
      map: makeDotTexture(32),
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      alphaTest: 0.03,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    kuiperGroup.add(pts);
  }

  /* ---------- ابر اورت: پوستهٔ کروی یخی (نمایش فشرده‌شده) ---------- */
  const oortGroup = new THREE.Group();
  scene.add(oortGroup);
  {
    const oCount = Math.round(3000 * starFactor);
    const oRand = mulberry32(619);
    const pos = new Float32Array(oCount * 3);
    const col = new Float32Array(oCount * 3);
    for (let i = 0; i < oCount; i++) {
      const r = OORT_INNER + Math.pow(oRand(), 0.72) * (OORT_OUTER - OORT_INNER);
      const u = oRand() * 2 - 1;
      const a = oRand() * TAU;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = r * s * Math.cos(a);
      pos[i * 3 + 1] = r * u;
      pos[i * 3 + 2] = r * s * Math.sin(a);
      const c = 0.34 + oRand() * 0.42;
      col[i * 3] = c * 0.72;
      col[i * 3 + 1] = c * 0.82;
      col[i * 3 + 2] = c;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.6,
      map: makeDotTexture(32),
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      sizeAttenuation: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      alphaTest: 0.02,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    oortGroup.add(pts);
    // سه حلقهٔ مرجع برای دیده‌شدن ساختار کروی
    const ringSpecs = [
      { r: OORT_INNER, rx: Math.PI / 2, rz: 0, op: 0.24 },
      { r: (OORT_INNER + OORT_OUTER) / 2, rx: Math.PI / 2, rz: 0.55, op: 0.18 },
      { r: OORT_OUTER, rx: Math.PI / 2, rz: 0, op: 0.24 },
    ];
    ringSpecs.forEach((rs) => {
      const ringPts = [];
      for (let i = 0; i <= 160; i++) {
        const a = (i / 160) * TAU;
        ringPts.push(new THREE.Vector3(Math.cos(a) * rs.r, 0, Math.sin(a) * rs.r));
      }
      const ring = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(ringPts),
        new THREE.LineBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: rs.op, depthWrite: false })
      );
      ring.rotation.set(rs.rx, 0, rs.rz);
      oortGroup.add(ring);
    });
    // محور قطبی مرجع
    oortGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -OORT_OUTER, 0), new THREE.Vector3(0, OORT_OUTER, 0)]),
        new THREE.LineBasicMaterial({ color: 0x8fa8ff, transparent: true, opacity: 0.1, depthWrite: false })
      )
    );
  }

  /* ---------- دنباله‌دارهای نامدار با مدارهای واقعی (عناصر کپلری) ---------- */
  const cometLayerGroup = new THREE.Group();
  scene.add(cometLayerGroup);
  const cometObjs = {};
  const TAIL_VERT = /* glsl */ `
    varying float vY;
    void main() {
      vY = position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const TAIL_FRAG = /* glsl */ `
    uniform vec3 uColor;
    uniform float uOpacity;
    varying float vY;
    void main() {
      float t = clamp(vY, 0.0, 1.0);
      float a = pow(1.0 - t, 1.7) * uOpacity;
      if (a < 0.004) discard;
      gl_FragColor = vec4(uColor * (0.72 + 0.5 * (1.0 - t)), a);
    }
  `;
  const tailGeo = new THREE.CylinderGeometry(1, 0.07, 1, 20, 1, true);
  tailGeo.translate(0, 0.5, 0);
  function cometOrbitPoint(c, E) {
    const n = TAU / (c.periodYears * 365.25);
    const M = E - c.e * Math.sin(E);
    const h = cometHeliocentricAu(c, c.tpJd + M / n);
    const k = displayRadiusForAu(h.rAu) / Math.max(1e-6, h.rAu);
    return new THREE.Vector3(h.xAu * k, h.zAu * k, -h.yAu * k);
  }
  COMETS.forEach((c) => {
    const orbitPts = [];
    for (let i = 0; i <= 360; i++) orbitPts.push(cometOrbitPoint(c, (i / 360) * TAU));
    const orbitMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(c.color),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const orbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(orbitPts), orbitMat);
    orbitLine.frustumCulled = false;
    cometLayerGroup.add(orbitLine);

    const group = new THREE.Group();
    cometLayerGroup.add(group);
    const nucleus = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.1, 1),
      new THREE.MeshStandardMaterial({ color: 0xd7e4f4, roughness: 0.9, metalness: 0.05, emissive: 0x24365e, emissiveIntensity: 0.55, flatShading: true })
    );
    group.add(nucleus);
    const comaMat = new THREE.SpriteMaterial({
      map: glow,
      color: new THREE.Color(c.tailColor),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coma = new THREE.Sprite(comaMat);
    coma.scale.setScalar(0.9);
    group.add(coma);

    const makeTail = (color, opacity) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
        vertexShader: TAIL_VERT,
        fragmentShader: TAIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      return new THREE.Mesh(tailGeo, mat);
    };
    const ionTail = makeTail(c.tailColor, 0.8);
    const dustTail = makeTail(0xffd9a0, 0.34);
    group.add(ionTail, dustTail);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 10, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.userData.bodyId = c.id;
    scene.add(hit);
    hitMeshes.push(hit);

    cometObjs[c.id] = {
      data: c,
      group,
      nucleus,
      coma,
      ionTail,
      dustTail,
      ionMat: ionTail.material,
      dustMat: dustTail.material,
      orbitMat,
      orbitLine,
      hit,
      pos: new THREE.Vector3(),
    };
  });

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    focusId: null,
    hoverId: null,
    selectedId: null,
    answer: null, // { id, ok }
    layers: { kuiper: true, oort: true, comets: true },
    cometJD: Math.floor(Date.now() / 86400000) + 2440587.5,
    cometPlaying: false,
    cometDaysPerSec: 45,
    lastCometNotify: 0,
    cometGeoDirty: true,
    region: 'inner',
  };
  const tmpV = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const qTail = new THREE.Quaternion();
  const cometIds = COMETS.map((c) => c.id);
  const kuiperIds = BODIES.filter((b) => b.shape === 'kuiper').map((b) => b.id);

  function updateComets() {
    COMETS.forEach((c) => {
      const com = cometObjs[c.id];
      const p = cometScenePosition(c, state.cometJD);
      com.group.position.set(p.x, p.y, p.z);
      com.pos.copy(com.group.position);
      const rAu = Math.max(0.25, p.rAu);
      const dir = tmpV.copy(com.group.position).normalize();
      qTail.setFromUnitVectors(UP, dir);
      const lenIon = clamp(9.5 / Math.pow(rAu, 0.72), 0.55, 11) * 0.9;
      const vis = clamp(1.3 / Math.pow(rAu, 0.9), 0.025, 0.95);
      com.ionTail.quaternion.copy(qTail);
      com.ionTail.scale.set(0.1 + lenIon * 0.07, lenIon, 0.1 + lenIon * 0.07);
      com.dustTail.quaternion.copy(qTail);
      const lenDust = lenIon * 0.62;
      com.dustTail.scale.set(0.18 + lenIon * 0.13, lenDust, 0.18 + lenIon * 0.13);
      com.ionMat.uniforms.uOpacity.value = 0.86 * vis;
      com.dustMat.uniforms.uOpacity.value = 0.42 * vis;
      com.coma.scale.setScalar(0.5 + lenIon * 0.17);
      com.coma.material.opacity = 0.18 + 0.72 * vis;
      com.nucleus.scale.setScalar(0.78 + 0.45 * vis);
      com.hit.position.copy(com.group.position);
      if (!bodyPos[c.id]) bodyPos[c.id] = new THREE.Vector3();
      bodyPos[c.id].copy(com.group.position);
    });
  }

  function applyLayers() {
    const L = state.layers;
    kuiperGroup.visible = !!L.kuiper;
    oortGroup.visible = !!L.oort;
    cometLayerGroup.visible = !!L.comets;
    kuiperIds.forEach((id) => {
      const bd = bodies[id];
      if (!bd) return;
      bd.mesh.visible = !!L.kuiper;
      bd.orbitLine.visible = !!L.kuiper;
      bd.hit.visible = !!L.kuiper;
    });
    cometIds.forEach((id) => {
      const com = cometObjs[id];
      com.hit.visible = !!L.comets;
      if (!L.comets) com.orbitLine.visible = false;
      else com.orbitLine.visible = true;
    });
  }

  function focusRegion(region) {
    state.focusId = null;
    state.region = region || 'inner';
    if (region === 'kuiper') {
      orbit.set({ radius: 37, target: [0, 0, 0], phi: 0.72, theta: 0.4 });
    } else if (region === 'oort') {
      const a = container.clientWidth / Math.max(1, container.clientHeight);
      orbit.set({ radius: a < 0.85 ? 280 : 178, target: [0, 0, 0], phi: 0.85, theta: 0.35 });
    } else if (region === 'comets') {
      orbit.set({ radius: 46, target: [0, 0, 0], phi: 0.82, theta: 0.45 });
    } else {
      orbit.set({ radius: defaultRadius, target: VIEW_TARGET, phi: DEFAULT_PHI, theta: DEFAULT_THETA });
    }
  }

  /* ---------- نشانگرهای حلقه‌ای ---------- */
  function makeMarker(color) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.945, 1.0, 72), mat);
    mesh.visible = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    return mesh;
  }
  const hoverMarker = makeMarker(0xbfefff);
  const selectMarker = makeMarker(0x6fd6ff);
  const answerMarker = makeMarker(0x4fe0a8);

  /* ---------- تمرکز روی اجرام ---------- */
  function focusRadiusFor(b) {
    if (COMET_BY_ID[b.id]) return 6.8;
    if (b.id === 'sun') return Math.max(9.5, b.radius * 4.2);
    if (b.shape === 'asteroid') return Math.max(2.3, b.radius * 9 + 1.5);
    if (b.shape === 'kuiper') return Math.max(2.1, b.radius * 8 + 1.2);
    const ext = b.ring ? b.ring.outer * b.radius : b.radius;
    return Math.max(4.4, ext * 3.3 + 2.1);
  }

  // شروع اولیه: اجرام کویپر، ابر اورت و دنباله‌دارها
  applyLayers();
  updateComets();

  /* ---------- تعامل‌ها ---------- */
  const dom = renderer.domElement;
  dom.style.cursor = 'grab';
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function pickAt(clientX, clientY) {
    const rect = dom.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    // اگر خورشید پشت یک سیاره است، نزدیک‌ترین برخورد قابل‌دیدن انتخاب شود (raycaster مرتب‌شده است)
    for (const hit of hits) {
      if (hit.object.visible) return hit.object.userData.bodyId;
    }
    return null;
  }

  function onPointerUp(e) {
    if (orbit.dragged) return;
    const id = pickAt(e.clientX, e.clientY);
    if (id) {
      if (callbacks.onBodyClick) callbacks.onBodyClick(id);
    } else if (callbacks.onBackgroundClick) {
      callbacks.onBackgroundClick();
    }
  }

  let hoverPending = false;
  let lastHover = null;
  function onPointerMove(e) {
    if (orbit._pointers.size > 0) return;
    if (hoverPending) return;
    hoverPending = true;
    const ev = e;
    requestAnimationFrame(() => {
      hoverPending = false;
      const id = pickAt(ev.clientX, ev.clientY);
      dom.style.cursor = id ? 'pointer' : 'grab';
      if (id !== lastHover) {
        lastHover = id;
        if (callbacks.onBodyHover) callbacks.onBodyHover(id);
      }
    });
  }
  function onPointerLeave() {
    if (lastHover !== null) {
      lastHover = null;
      if (callbacks.onBodyHover) callbacks.onBodyHover(null);
    }
  }
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerleave', onPointerLeave);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const nearDefault = Math.abs(orbit.desired.radius - defaultRadius) < defaultRadius * 0.06 && !state.focusId;
    const next = fitRadius(camera.aspect);
    if (nearDefault && Math.abs(next - defaultRadius) > 0.2) {
      orbit.set({ radius: next });
      defaultRadius = next;
    } else if (!state.focusId) {
      defaultRadius = next;
    }
    if (callbacks.onViewChange) callbacks.onViewChange();
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  /* ---------- حلقه انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;
    const t = state.time;

    // زمان دنباله‌دارها (می‌تواند با دکمهٔ پخش جلو برود)
    if (state.cometPlaying) {
      state.cometJD += dt * state.cometDaysPerSec;
      if (callbacks.onCometDate && now - state.lastCometNotify > 120) {
        state.lastCometNotify = now;
        callbacks.onCometDate(state.cometJD);
      }
    }
    updateComets();

    // حرکت سیاره‌ها و اجرام کویپر
    for (const id of Object.keys(bodies)) {
      const bd = bodies[id];
      const b = bd.data;
      if (b.orbit > 0) {
        const ang = bd.angle0 + t * b.speed * 0.8;
        const s = Math.sin(ang) * b.orbit;
        const tilt = bd.orbitTilt || 0;
        const x = Math.cos(ang) * b.orbit;
        const y = s * Math.sin(tilt);
        const z = s * Math.cos(tilt);
        bd.mesh.position.set(x, y, z);
        bd.hit.position.set(x, y, z);
        bd.mesh.rotation.y += dt * (b.spin || 0.2);
        if (b.shape === 'asteroid' || b.shape === 'kuiper') {
          bd.mesh.rotation.x += dt * 0.13;
          bd.mesh.rotation.z += dt * 0.05;
        }
      } else {
        bd.mesh.rotation.y += dt * 0.04;
        bd.hit.position.set(0, 0, 0);
      }
      bodyPos[id] = bodyPos[id] || new THREE.Vector3();
      bodyPos[id].copy(bd.mesh.position);
      if (bd.orbitMat) {
        const active = id === state.focusId || id === state.selectedId || (state.answer && state.answer.id === id);
        const small = b.shape === 'asteroid' || b.shape === 'kuiper';
        const target = active ? (small ? 0.55 : 0.62) : b.shape === 'asteroid' ? 0.1 : b.shape === 'kuiper' ? 0.16 : 0.18;
        bd.orbitMat.opacity += (target - bd.orbitMat.opacity) * Math.min(1, dt * 6);
      }
    }

    // مدار دنباله‌دارها: برجسته‌سازی انتخاب‌شده
    for (const id of cometIds) {
      const com = cometObjs[id];
      const active = id === state.focusId || id === state.selectedId || (state.answer && state.answer.id === id);
      const target = active ? 0.82 : 0.22;
      com.orbitMat.opacity += (target - com.orbitMat.opacity) * Math.min(1, dt * 6);
    }

    // دنبال‌کردن جسم انتخاب‌شده
    if (state.focusId && bodyPos[state.focusId]) {
      orbit.setTarget(bodyPos[state.focusId]);
    }

    // نشانگرها
    const camQuat = camera.quaternion;
    const placeMarker = (marker, bodyId, color, mult, pad, speed, phase) => {
      const b = bodyId ? INFO_BY_ID[bodyId] : null;
      if (!bodyId || !b || !bodyPos[bodyId]) {
        marker.visible = false;
        return;
      }
      const ext =
        b.kind === 'comet'
          ? 0.34
          : b.shape === 'asteroid'
            ? Math.max(b.radius, 0.46)
            : b.shape === 'kuiper'
              ? Math.max(b.radius * 1.6, 0.5)
              : b.ring
                ? b.ring.outer * b.radius
                : b.radius;
      marker.visible = true;
      marker.position.copy(bodyPos[bodyId]);
      marker.quaternion.copy(camQuat);
      marker.scale.setScalar((ext * mult + pad) * (1 + Math.sin(t * speed + phase) * 0.04));
      if (color !== undefined) marker.material.color.setHex(color);
    };
    const hoverId = state.hoverId && state.hoverId !== state.selectedId && !(state.answer && state.answer.id === state.hoverId) ? state.hoverId : null;
    placeMarker(hoverMarker, hoverId, 0xbfefff, 1.14, 0.26, 3, 0);
    hoverMarker.material.opacity = 0.62;
    placeMarker(selectMarker, state.selectedId, 0x6fd6ff, 1.3, 0.3, 2.6, 0.8);
    selectMarker.material.opacity = 0.5;
    if (state.answer) {
      placeMarker(answerMarker, state.answer.id, state.answer.ok ? 0x4fe0a8 : 0xff6b7a, 1.36, 0.32, 4.2, 0.4);
      answerMarker.material.opacity = 0.85;
    } else {
      answerMarker.visible = false;
    }

    // شیدرها و چرخش‌ها
    sunMat.uniforms.uTime.value = t;
    field.material.uniforms.uTime.value = t;
    milky.material.uniforms.uTime.value = t;
    skyGroup.rotation.y += dt * 0.002;
    beltGroup.rotation.y += dt * 0.016;
    kuiperGroup.rotation.y += dt * 0.007;
    oortGroup.rotation.y += dt * 0.0012;
    const gl = sunGlow.children;
    gl[0].material.opacity = 0.58 + Math.sin(t * 1.5) * 0.05;
    gl[1].material.opacity = 0.22 + Math.sin(t * 1.1 + 0.7) * 0.04;
    gl[2].material.opacity = 0.08 + Math.sin(t * 0.8 + 1.3) * 0.02;

    orbit.update(dt);
    composer.render();
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    focusBody(id) {
      const b = INFO_BY_ID[id];
      if (!b) return;
      state.focusId = id;
      state.region = null;
      orbit.set({ radius: focusRadiusFor(b) });
    },
    focusRegion(region) {
      focusRegion(region);
    },
    focusOverview() {
      state.focusId = null;
      state.region = 'inner';
      orbit.set({ radius: defaultRadius, target: VIEW_TARGET, phi: DEFAULT_PHI, theta: DEFAULT_THETA });
    },
    resetView() {
      state.focusId = null;
      state.region = 'inner';
      orbit.set({ theta: orbit.theta + shortestAngleDelta(orbit.theta, DEFAULT_THETA), phi: DEFAULT_PHI, radius: defaultRadius, target: VIEW_TARGET });
    },
    setLayers(partial = {}) {
      state.layers = { ...state.layers, ...partial };
      applyLayers();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setCometJD(jd, opts = {}) {
      state.cometJD = Number(jd) || state.cometJD;
      if (opts.playing !== undefined) state.cometPlaying = !!opts.playing;
      if (opts.daysPerSec !== undefined) state.cometDaysPerSec = Number(opts.daysPerSec) || state.cometDaysPerSec;
      updateComets();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setCometPlaying(v) {
      state.cometPlaying = !!v;
    },
    setCometSpeed(dps) {
      state.cometDaysPerSec = Math.max(1, Number(dps) || state.cometDaysPerSec);
    },
    getCometJD() {
      return state.cometJD;
    },
    getState() {
      return {
        layers: { ...state.layers },
        cometJD: state.cometJD,
        cometPlaying: state.cometPlaying,
        cometDaysPerSec: state.cometDaysPerSec,
        focusId: state.focusId,
        region: state.region,
        fps: renderer.userData && renderer.userData.performance ? renderer.userData.performance.fps : 60,
        pixelRatio: renderer.getPixelRatio(),
      };
    },
    setHover(id) {
      state.hoverId = id;
    },
    setSelected(id) {
      state.selectedId = id;
    },
    setAnswer(id, ok) {
      state.answer = id ? { id, ok: !!ok } : null;
    },
    clearAnswer() {
      state.answer = null;
    },
    getFocus() {
      return state.focusId;
    },
    getBodyScreens() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const L = state.layers;
      const out = BODIES.map((b) => {
        const p = bodyPos[b.id] || new THREE.Vector3();
        const s = projectToScreen(p, camera, w, h);
        const hidden = b.shape === 'kuiper' && !L.kuiper;
        return { id: b.id, x: s.x, y: s.y, visible: s.visible && !hidden, z: s.z, kind: b.shape === 'kuiper' ? 'kuiper' : b.shape === 'asteroid' ? 'asteroid' : 'planet' };
      });
      if (L.comets) {
        COMETS.forEach((c) => {
          const p = bodyPos[c.id] || new THREE.Vector3();
          const s = projectToScreen(p, camera, w, h);
          out.push({ id: c.id, x: s.x, y: s.y, visible: s.visible, z: s.z, kind: 'comet' });
        });
      }
      return out;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      orbit.dispose();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
