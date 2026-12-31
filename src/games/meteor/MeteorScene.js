// صحنه سه‌بعدی گنبد آسمان شب: ستاره‌های واقعی، راه شیری، صورت‌های فلکی با مختصات حقیقی،
// کوه‌های افق، کانون بارش و شهاب‌های کشیده با دنباله نورانی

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
} from '../../engine/three.js';
import { makeGlowTexture, makeStarTexture, makeStreakTexture, makeHaloTexture } from '../../engine/textures.js';
import { CONSTELLATIONS, BRIGHT_STARS, OBSERVER_LAT } from './meteorData.js';
import { clamp, damp, shortestAngleDelta } from '../../utils/math.js';
import { mulberry32, gaussian } from '../../utils/noise.js';

const DEG = Math.PI / 180;
const R = 100;
const TAU = Math.PI * 2;

/* ============================================================
   تبدیل مختصات
============================================================ */
function eqToHoriz(raH, decD, lstH) {
  const ra = raH * 15 * DEG;
  const dec = decD * DEG;
  const lst = lstH * 15 * DEG;
  const lat = OBSERVER_LAT * DEG;
  const H = lst - ra;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const y = -Math.sin(H) * Math.cos(dec);
  const x = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
  let az = Math.atan2(y, x) / DEG;
  if (az < 0) az += 360;
  return { alt: alt / DEG, az };
}

function setVecFromAltAz(v, altD, azD, r = R) {
  const alt = altD * DEG;
  const az = azD * DEG;
  v.set(r * Math.cos(alt) * Math.sin(az), r * Math.sin(alt), -r * Math.cos(alt) * Math.cos(az));
  return v;
}

/** مختصات کهکشانی → استوایی (برای نوار راه شیری) */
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

/* ============================================================
   صحنه
============================================================ */
/** مرکز صورت فلکی روی کرهٔ آسمان از میانگین بردار ستاره‌های همان صورت (RA به ساعت، Dec به درجه) */
function constellationEqCenter(id) {
  const c = CONSTELLATIONS[id];
  if (!c) return null;
  let x = 0;
  let y = 0;
  let z = 0;
  Object.keys(c.pts).forEach((k) => {
    const ra = c.pts[k][0] * 15 * DEG;
    const dec = c.pts[k][1] * DEG;
    const cd = Math.cos(dec);
    x += cd * Math.cos(ra);
    y += cd * Math.sin(ra);
    z += Math.sin(dec);
  });
  const len = Math.hypot(x, y, z) || 1;
  const decD = Math.asin(clamp(z / len, -1, 1)) / DEG;
  let ra = Math.atan2(y, x);
  if (ra < 0) ra += TAU;
  return { raH: ra / DEG / 15, decD };
}

export function createMeteorScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 900);
  camera.position.set(0, 0, 0);

  const renderer = createRenderer(container);
  renderer.setClearColor(0x02040c, 0);
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.56,
    radius: 0.5,
    threshold: 0.72,
  });

  const glowTex = makeGlowTexture(128);
  const starTex = makeStarTexture(128);
  const streakTex = makeStreakTexture(256, 48);

  /* ---------- گنبد آسمان ---------- */
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {},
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
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 cHorizon = vec3(0.022, 0.075, 0.13);
        vec3 cMid = vec3(0.008, 0.026, 0.066);
        vec3 cZenith = vec3(0.004, 0.009, 0.032);
        vec3 col = mix(cHorizon, cMid, smoothstep(0.0, 0.24, h));
        col = mix(col, cZenith, smoothstep(0.16, 0.8, h));
        // درخشش نوار افق
        col += vec3(0.06, 0.2, 0.3) * exp(-pow((h - 0.015) / 0.05, 2.0)) * 0.42;
        // ته‌رنگ بنفش ملایم نزدیک اوج
        col += vec3(0.03, 0.025, 0.08) * smoothstep(0.45, 1.0, h);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), domeMat);
  dome.renderOrder = -10;
  scene.add(dome);

  /* ---------- ستاره‌های پس‌زمینه ---------- */
  const BG = 1900;
  const bgSeed = mulberry32(101);
  const bgData = [];
  for (let i = 0; i < BG; i++) {
    const ra = bgSeed() * 24;
    const dec = Math.asin(bgSeed() * 2 - 1) / DEG;
    bgData.push({ ra, dec, color: randomStarTint(bgSeed), size: 0.6 + Math.pow(bgSeed(), 2.6) * 1.45, bright: 0.5 + Math.pow(bgSeed(), 2.2) * 0.8 });
  }
  const bgGeo = buildStarGeometry(
    BG,
    (_, i) => {
      const d = bgData[i];
      return { pos: [0, -500, 0], color: d.color, bright: d.bright, size: d.size, phase: (i * 1.618) % 6.283 };
    },
    5
  );
  const bgMat = createStarPointsMaterial({ size: 2.3, opacity: 0.95, twinkle: 0.35 });
  const bgPoints = new THREE.Points(bgGeo, bgMat);
  bgPoints.frustumCulled = false;
  scene.add(bgPoints);

  /* ---------- نوار راه شیری ---------- */
  const MW = 2200;
  const mwRand = mulberry32(202);
  const mwData = [];
  for (let i = 0; i < MW; i++) {
    const l = mwRand() * 360;
    const spread = mwRand() > 0.86 ? 10.5 : 4.3;
    const b = gaussian(mwRand) * spread;
    // تراکم و روشنایی بیشتر نزدیک مرکز کهکشان (l ≈ 0)
    const dCenter = Math.min(Math.abs(l), 360 - Math.abs(l));
    const core = 0.32 + Math.exp(-Math.pow(dCenter / 55, 2)) * 0.6;
    const eq = eqFromGalactic(l, b);
    const tint = mwRand() > 0.55 ? [0.72, 0.82, 1.0] : mwRand() > 0.4 ? [1.0, 0.94, 0.84] : [0.86, 0.8, 1.0];
    mwData.push({
      ra: eq.raH,
      dec: eq.decD,
      color: tint,
      bright: (0.18 + Math.pow(mwRand(), 2.4) * 0.38) * core,
      size: 0.5 + Math.pow(mwRand(), 2.8) * 0.95,
    });
  }
  const mwGeo = buildStarGeometry(
    MW,
    (_, i) => {
      const d = mwData[i];
      return { pos: [0, -500, 0], color: d.color, bright: d.bright, size: d.size, phase: (i * 0.713) % 6.283 };
    },
    9
  );
  const mwMat = createStarPointsMaterial({ size: 1.5, opacity: 0.5, twinkle: 0.12 });
  const mwPoints = new THREE.Points(mwGeo, mwMat);
  mwPoints.frustumCulled = false;
  scene.add(mwPoints);

  /* ---------- ستاره‌های پرنور نام‌دار ---------- */
  const brightStars = BRIGHT_STARS.map((s) => {
    const mat = new THREE.SpriteMaterial({
      map: starTex,
      color: s.color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const scale = clamp(6.0 - s.mag * 1.4, 2.2, 8.2);
    sp.scale.setScalar(scale);
    sp.renderOrder = 2;
    scene.add(sp);
    return { ...s, sprite: sp, baseScale: scale, baseOpacity: 0.9 };
  });

  /* ---------- صورت‌های فلکی ---------- */
  const constGroups = {};
  const TIER_SCALES = [2.05, 2.8, 3.75];
  const DEFAULT_LINE_COLOR = new THREE.Color(0x78a8ff);
  const HOVER_LINE_COLOR = new THREE.Color(0xffd98a);
  const SELECT_LINE_COLOR = new THREE.Color(0xffd166);
  const CORRECT_LINE_COLOR = new THREE.Color(0x4fe0a8);
  const DEFAULT_STAR_COLOR = new THREE.Color(0xd4e2ff);
  const ACTIVE_STAR_COLOR = new THREE.Color(0xfff3d4);
  const CORRECT_STAR_COLOR = new THREE.Color(0xdffff2);

  Object.keys(CONSTELLATIONS).forEach((id) => {
    const c = CONSTELLATIONS[id];
    const group = new THREE.Group();

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.lines.length * 6), 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: DEFAULT_LINE_COLOR.clone(),
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineSeg = new THREE.LineSegments(lineGeo, lineMat);
    lineSeg.frustumCulled = false;
    group.add(lineSeg);

    const starMats = TIER_SCALES.map(
      (sc, i) =>
        new THREE.SpriteMaterial({
          map: glowTex,
          color: DEFAULT_STAR_COLOR.clone(),
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
    );

    const keyIndex = {};
    const stars = [];
    Object.keys(c.pts).forEach((k, i) => {
      keyIndex[k] = i;
      const isBright = c.bright && c.bright.includes(k);
      const tier = isBright ? 2 : i % 3 === 1 ? 1 : 0;
      const sp = new THREE.Sprite(starMats[tier]);
      sp.scale.setScalar(TIER_SCALES[tier]);
      sp.renderOrder = 2;
      group.add(sp);
      stars.push({ key: k, sprite: sp, ra: c.pts[k][0], dec: c.pts[k][1], world: new THREE.Vector3(), screen: new THREE.Vector3() });
    });

    scene.add(group);
    constGroups[id] = {
      id,
      data: c,
      group,
      lineGeo,
      lineMat,
      starMats,
      stars,
      keyIndex,
      centroid: new THREE.Vector3(0, 1, 0),
      centroidWorld: new THREE.Vector3(),
      altDeg: 0,
      azDeg: 0,
    };
  });

  /* ---------- کوه‌های افق ---------- */
  function mountainHeightDeg(azDeg, layer) {
    // از هارمونیک‌های صحیح استفاده می‌کنیم تا ارتفاع در آزیموت ۰ و ۳۶۰ درجه یکسان باشد
    const az = azDeg * DEG;
    if (layer === 1) {
      return 2.3 + Math.sin(az * 2 + 0.5) * 0.85 + Math.sin(az * 5 + 1.9) * 0.45 + Math.sin(az * 13 + 0.2) * 0.2;
    }
    if (layer === 2) {
      return 4.4 + Math.sin(az * 2 + 1.3) * 1.9 + Math.sin(az * 5 + 0.7) * 1.0 + Math.sin(az * 9 + 2.9) * 0.42 + Math.sin(az * 17) * 0.18;
    }
    return 6.6 + Math.sin(az + 2.4) * 2.8 + Math.sin(az * 3 + 0.2) * 1.5 + Math.sin(az * 7 + 1.1) * 0.75 + Math.sin(az * 15 + 0.5) * 0.28;
  }

  function buildMountainRing(radius, layer, color, rimColor, rimOpacity) {
    const N = 240;
    const positions = [];
    const rimPts = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU;
      const azDeg = (i / N) * 360;
      const hDeg = Math.min(mountainHeightDeg(azDeg, layer), 15);
      const h = Math.tan(hDeg * DEG) * radius;
      const x = Math.sin(a) * radius;
      const z = -Math.cos(a) * radius;
      positions.push(x, -4, z, x, h, z);
      rimPts.push(new THREE.Vector3(x, h, z));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    const idx = [];
    for (let i = 0; i < N; i++) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    geo.setIndex(idx);
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
    scene.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(rimPts),
        new THREE.LineBasicMaterial({ color: rimColor, transparent: true, opacity: rimOpacity, blending: THREE.AdditiveBlending })
      )
    );
  }
  buildMountainRing(108, 3, 0x0d1d38, 0x3fa8c8, 0.2);
  buildMountainRing(96, 2, 0x081329, 0x3cc2dd, 0.3);
  buildMountainRing(80, 1, 0x040913, 0x2b8ca8, 0.36);

  // زمین تیره
  const ground = new THREE.Mesh(new THREE.CircleGeometry(112, 48), new THREE.MeshBasicMaterial({ color: 0x02040a }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.2;
  scene.add(ground);

  // خط درخشان افق
  const horizonPts = [];
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * TAU;
    horizonPts.push(new THREE.Vector3(Math.sin(a) * 97, 0.35, -Math.cos(a) * 97));
  }
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(horizonPts),
      new THREE.LineBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending })
    )
  );

  /* ---------- کانون بارش ---------- */
  const radiantGroup = new THREE.Group();
  const radiantCore = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xffd166, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  radiantCore.scale.setScalar(16);
  const radRingMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.0, 48), radRingMat);
  const radRing2Mat = new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(6.0, 6.45, 48), radRing2Mat);
  const ring3 = new THREE.Mesh(new THREE.RingGeometry(9.3, 9.5, 48), radRing2Mat.clone());
  radiantGroup.add(radiantCore, ring1, ring2, ring3);
  radiantGroup.visible = false;
  scene.add(radiantGroup);

  /* ---------- شهاب‌ها (نوارهای نورانی رو به دوربین) ---------- */
  const METEOR_N = 42;
  const meteors = [];
  for (let i = 0; i < METEOR_N; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2));
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const mat = new THREE.MeshBasicMaterial({
      map: streakTex,
      color: 0xffe9bd,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    meteors.push({
      mesh,
      mat,
      geo,
      active: false,
      t: 0,
      dur: 1,
      travel: 0.6,
      len: 0.12,
      width: 0.4,
      startDir: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      baseOpacity: 1,
    });
  }

  /* ---------- وضعیت ---------- */
  const state = {
    lst: 6,
    az: 0,
    alt: 22,
    fov: 70,
    wantAz: 0,
    wantAlt: 22,
    wantFov: 70,
    hoverId: null,
    selectedId: null,
    correctId: null,
    radiantRa: 0,
    radiantDec: 0,
    radiantShown: false,
    meteorClock: 0,
    burstLeft: 0,
    ambientClock: 2.5,
    time: 0,
  };

  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const tmpV3 = new THREE.Vector3();
  const cameraDir = new THREE.Vector3();

  /* ---------- به‌روزرسانی آسمان ---------- */
  function updateSky() {
    // ستاره‌های پس‌زمینه
    const arr = bgGeo.attributes.position.array;
    for (let i = 0; i < BG; i++) {
      const d = bgData[i];
      const h = eqToHoriz(d.ra, d.dec, state.lst);
      setVecFromAltAz(tmpV, h.alt, h.az);
      arr[i * 3] = tmpV.x;
      arr[i * 3 + 1] = tmpV.y;
      arr[i * 3 + 2] = tmpV.z;
    }
    bgGeo.attributes.position.needsUpdate = true;

    // راه شیری
    const mwArr = mwGeo.attributes.position.array;
    for (let i = 0; i < MW; i++) {
      const d = mwData[i];
      const h = eqToHoriz(d.ra, d.dec, state.lst);
      setVecFromAltAz(tmpV, h.alt, h.az);
      mwArr[i * 3] = tmpV.x;
      mwArr[i * 3 + 1] = tmpV.y;
      mwArr[i * 3 + 2] = tmpV.z;
    }
    mwGeo.attributes.position.needsUpdate = true;

    // ستاره‌های پرنور
    for (const s of brightStars) {
      const h = eqToHoriz(s.ra, s.dec, state.lst);
      setVecFromAltAz(tmpV, h.alt, h.az, R);
      s.sprite.position.copy(tmpV);
    }

    // صورت‌های فلکی
    Object.values(constGroups).forEach((cg) => {
      const c = cg.data;
      cg.stars.forEach((st) => {
        const h = eqToHoriz(st.ra, st.dec, state.lst);
        setVecFromAltAz(st.world, h.alt, h.az);
        st.sprite.position.copy(st.world);
      });
      const lineArr = cg.lineGeo.attributes.position.array;
      let li = 0;
      c.lines.forEach(([a, b]) => {
        const pa = cg.stars[cg.keyIndex[a]].world;
        const pb = cg.stars[cg.keyIndex[b]].world;
        lineArr[li++] = pa.x; lineArr[li++] = pa.y; lineArr[li++] = pa.z;
        lineArr[li++] = pb.x; lineArr[li++] = pb.y; lineArr[li++] = pb.z;
      });
      cg.lineGeo.attributes.position.needsUpdate = true;

      cg.centroid.set(0, 0, 0);
      cg.stars.forEach((st) => cg.centroid.add(st.world));
      cg.centroid.normalize();
      cg.centroidWorld.copy(cg.centroid).multiplyScalar(R);
      cg.altDeg = Math.asin(clamp(cg.centroid.y, -1, 1)) / DEG;
      cg.azDeg = Math.atan2(cg.centroid.x, -cg.centroid.z) / DEG;
      if (cg.azDeg < 0) cg.azDeg += 360;
    });

    // کانون
    if (state.radiantShown) {
      const h = eqToHoriz(state.radiantRa, state.radiantDec, state.lst);
      setVecFromAltAz(tmpV, h.alt, h.az, R * 0.992);
      radiantGroup.position.copy(tmpV);
    }
  }

  /* ---------- دوربین ---------- */
  function applyCamera() {
    setVecFromAltAz(tmpV, state.alt, state.az, 10);
    camera.lookAt(tmpV);
  }
  applyCamera();

  function cameraMoved() {
    if (callbacks.onViewChange) callbacks.onViewChange();
  }

  /* ---------- تعامل‌ها ---------- */
  const dom = renderer.domElement;
  dom.style.cursor = 'grab';
  const pointers = new Map();
  let dragState = null; // { id, x, y, moved }
  let pinch = null;

  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragState = { id: e.pointerId, x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY, moved: false };
      pinch = null;
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinch = { dist: Math.max(1, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)), fov: state.wantFov };
      if (dragState) dragState.moved = true;
    }
  }

  function onPointerMove(e) {
    if (!pointers.has(e.pointerId)) {
      // فقط برای هاور
      if (e.pointerType === 'mouse') scheduleHover(e);
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      state.wantFov = clamp((pinch.fov * pinch.dist) / Math.max(1, dist), 36, 94);
      return;
    }
    if (!dragState || dragState.id !== e.pointerId) return;
    const dx = e.clientX - dragState.x;
    const dy = e.clientY - dragState.y;
    dragState.x = e.clientX;
    dragState.y = e.clientY;
    if (Math.abs(e.clientX - dragState.downX) + Math.abs(e.clientY - dragState.downY) > 6) dragState.moved = true;
    const k = state.wantFov / 820;
    state.wantAz -= dx * k;
    state.wantAlt = clamp(state.wantAlt + dy * k, -16, 86);
  }

  function onPointerUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    const ds = dragState;
    if (pointers.size === 0) {
      dragState = null;
      pinch = null;
      if (ds && ds.id === e.pointerId && !ds.moved && e.type !== 'pointercancel') {
        const id = pickConstellation(e.clientX, e.clientY);
        if (id && callbacks.onConstellationClick) callbacks.onConstellationClick(id);
      }
    } else if (pointers.size === 1) {
      pinch = null;
      const p = [...pointers.entries()][0];
      dragState = { id: p[0], x: p[1].x, y: p[1].y, downX: p[1].x, downY: p[1].y, moved: true };
    }
  }

  function onWheel(e) {
    e.preventDefault();
    state.wantFov = clamp(state.wantFov + clamp(e.deltaY, -120, 120) * 0.035, 36, 94);
    if (callbacks.onInteract) callbacks.onInteract();
  }

  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });

  /* ---------- انتخاب و هاور ---------- */
  function pickConstellation(clientX, clientY) {
    const rect = dom.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < -20 || y < -20 || x > container.clientWidth + 20 || y > container.clientHeight + 20) return null;
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.getWorldDirection(cameraDir);
    let best = null;
    let bd = 74;
    for (const cg of Object.values(constGroups)) {
      if (cg.altDeg < -7) continue;
      // فاصله تا مرکز
      if (cg.centroid.dot(cameraDir) > 0.05) {
        const p = projectToScreen(cg.centroidWorld, camera, w, h);
        if (p.visible) {
          const d = Math.hypot(p.x - x, p.y - y) * 0.82;
          if (d < bd) { bd = d; best = cg.id; }
        }
      }
      // فاصله تا ستاره‌ها و میانه خط‌ها
      const c = cg.data;
      for (const st of cg.stars) {
        if (st.world.dot(cameraDir) < 0.05) continue;
        const p = projectToScreen(st.world, camera, w, h);
        if (!p.visible) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = cg.id; }
      }
      for (const [a, b] of c.lines) {
        const wa = cg.stars[cg.keyIndex[a]].world;
        const wb = cg.stars[cg.keyIndex[b]].world;
        tmpV.copy(wa).add(wb).multiplyScalar(0.5);
        if (tmpV.dot(cameraDir) <= 0) continue;
        const p = projectToScreen(tmpV, camera, w, h);
        if (!p.visible) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = cg.id; }
      }
    }
    return best;
  }

  let hoverPending = false;
  function scheduleHover(e) {
    if (hoverPending) return;
    hoverPending = true;
    const ev = e;
    requestAnimationFrame(() => {
      hoverPending = false;
      if (dragState) return;
      const id = pickConstellation(ev.clientX, ev.clientY);
      dom.style.cursor = id ? 'pointer' : 'grab';
      if (id !== lastHoverSent) {
        lastHoverSent = id;
        if (callbacks.onHover) callbacks.onHover(id);
      }
    });
  }
  let lastHoverSent = null;
  function onPointerLeave() {
    if (lastHoverSent !== null) {
      lastHoverSent = null;
      if (callbacks.onHover) callbacks.onHover(null);
    }
  }
  dom.addEventListener('pointerleave', onPointerLeave);

  /* ---------- استایل صورت‌ها ---------- */
  function applyStyles() {
    Object.values(constGroups).forEach((cg) => {
      const isSel = cg.id === state.selectedId;
      const isHover = cg.id === state.hoverId;
      const isCorrect = cg.id === state.correctId;
      let lineColor = DEFAULT_LINE_COLOR;
      let lineOpacity = 0.52;
      let starColor = DEFAULT_STAR_COLOR;
      let starOpacity = 0.86;
      if (isCorrect) {
        lineColor = CORRECT_LINE_COLOR;
        lineOpacity = 1;
        starColor = CORRECT_STAR_COLOR;
        starOpacity = 1;
      } else if (isSel) {
        lineColor = SELECT_LINE_COLOR;
        lineOpacity = 0.95;
        starColor = ACTIVE_STAR_COLOR;
        starOpacity = 1;
      } else if (isHover) {
        lineColor = HOVER_LINE_COLOR;
        lineOpacity = 0.78;
        starColor = ACTIVE_STAR_COLOR;
        starOpacity = 0.98;
      }
      cg.lineMat.color.copy(lineColor);
      cg.lineMat.opacity = lineOpacity;
      cg.starMats.forEach((m) => {
        m.color.copy(starColor);
        m.opacity = starOpacity;
      });
    });
  }
  applyStyles();

  /* ---------- شهاب‌ها ---------- */
  const UP = new THREE.Vector3(0, 1, 0);
  const basis1 = new THREE.Vector3();
  const basis2 = new THREE.Vector3();
  const headV = new THREE.Vector3();
  const tailV = new THREE.Vector3();
  const sideV = new THREE.Vector3();
  const axisV = new THREE.Vector3();

  function findFreeMeteor() {
    return meteors.find((m) => !m.active) || null;
  }

  function spawnMeteor(fromRadiant) {
    const m = findFreeMeteor();
    if (!m) return;
    const rand = Math.random;
    if (fromRadiant && state.radiantShown) {
      const rd = radiantGroup.position.clone().normalize();
      // پایه عمود بر راستای کانون
      if (Math.abs(rd.y) < 0.92) basis1.crossVectors(rd, UP).normalize();
      else basis1.set(1, 0, 0);
      basis2.crossVectors(rd, basis1).normalize();
      const ang = rand() * TAU;
      const tangent = basis1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(basis2, Math.sin(ang));
      const offset = 0.02 + Math.pow(rand(), 1.5) * 0.46;
      const start = rd.clone().addScaledVector(tangent, offset).normalize();
      m.startDir.copy(start);
      m.dir.copy(start).addScaledVector(rd, -start.dot(rd)).normalize();
      m.travel = 0.5 + rand() * 0.85;
      m.len = 0.07 + rand() * 0.13;
      m.width = 0.34 + rand() * 0.5;
      m.dur = 0.55 + rand() * 0.75;
      const palette = [0xffe9bd, 0xfff4dc, 0xd8ecff, 0xffd7a6, 0xbfe6ff];
      m.mat.color.setHex(palette[Math.floor(rand() * palette.length)]);
      m.baseOpacity = 1;
    } else {
      // شهاب پراکنده (تصادفی) در آسمان
      const az = rand() * 360;
      const alt = 18 + rand() * 65;
      setVecFromAltAz(m.startDir, alt, az, 1);
      const t1 = new THREE.Vector3().crossVectors(m.startDir, UP);
      if (t1.lengthSq() < 0.01) t1.set(1, 0, 0);
      t1.normalize();
      const t2 = new THREE.Vector3().crossVectors(m.startDir, t1).normalize();
      const a = rand() * TAU;
      m.dir.copy(t1.multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a))).normalize();
      // کمی به سمت پایین تا شهاب‌ها طبیعی‌تر باشند
      m.dir.y -= 0.25;
      m.dir.normalize();
      m.travel = 0.3 + rand() * 0.35;
      m.len = 0.1 + rand() * 0.1;
      m.width = 0.2 + rand() * 0.2;
      m.dur = 0.5 + rand() * 0.5;
      m.mat.color.setHex(rand() > 0.5 ? 0xcfe2ff : 0xffe9bd);
      m.baseOpacity = 0.55;
    }
    m.t = 0;
    m.active = true;
    m.mesh.visible = true;
  }

  function updateMeteors(dt) {
    // تولید شهاب
    if (state.radiantShown) {
      state.meteorClock += dt;
      const interval = state.burstLeft > 0 ? 0.035 : 0.13;
      while (state.meteorClock > interval) {
        state.meteorClock -= interval;
        spawnMeteor(true);
        if (state.burstLeft > 0) state.burstLeft -= 1;
      }
    } else {
      state.ambientClock -= dt;
      if (state.ambientClock <= 0) {
        state.ambientClock = 3.2 + Math.random() * 4.2;
        spawnMeteor(false);
      }
    }

    for (const m of meteors) {
      if (!m.active) continue;
      m.t += dt / m.dur;
      if (m.t >= 1) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }
      const headT = m.t * m.travel;
      const tailT = Math.max(0, m.t - m.len) * m.travel;
      headV.copy(m.startDir).addScaledVector(m.dir, headT).normalize().multiplyScalar(R * 0.992);
      tailV.copy(m.startDir).addScaledVector(m.dir, tailT).normalize().multiplyScalar(R * 0.992);
      axisV.subVectors(headV, tailV);
      sideV.crossVectors(axisV, headV).normalize();
      const wTail = m.width * 0.1;
      const wHead = m.width;
      const pa = m.geo.attributes.position.array;
      // tail - side, tail + side, head - side, head + side
      pa[0] = tailV.x - sideV.x * wTail; pa[1] = tailV.y - sideV.y * wTail; pa[2] = tailV.z - sideV.z * wTail;
      pa[3] = tailV.x + sideV.x * wTail; pa[4] = tailV.y + sideV.y * wTail; pa[5] = tailV.z + sideV.z * wTail;
      pa[6] = headV.x - sideV.x * wHead; pa[7] = headV.y - sideV.y * wHead; pa[8] = headV.z - sideV.z * wHead;
      pa[9] = headV.x + sideV.x * wHead; pa[10] = headV.y + sideV.y * wHead; pa[11] = headV.z + sideV.z * wHead;
      m.geo.attributes.position.needsUpdate = true;
      const fade = Math.sin(Math.PI * clamp(m.t * 1.12, 0, 1));
      m.mat.opacity = fade * m.baseOpacity;
    }
  }

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    cameraMoved();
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

    // گردی دوربین
    const before = { az: state.az, alt: state.alt, fov: state.fov };
    state.az = damp(state.az, state.wantAz, 9, dt);
    state.alt = damp(state.alt, state.wantAlt, 9, dt);
    state.fov = damp(state.fov, state.wantFov, 9, dt);
    const moved =
      Math.abs(before.az - state.az) > 0.004 ||
      Math.abs(before.alt - state.alt) > 0.004 ||
      Math.abs(before.fov - state.fov) > 0.003;
    if (Math.abs(state.fov - camera.fov) > 0.002) {
      camera.fov = state.fov;
      camera.updateProjectionMatrix();
    }
    applyCamera();
    if (moved) cameraMoved();

    // چشمک ستاره‌ها
    bgMat.uniforms.uTime.value = t;
    mwMat.uniforms.uTime.value = t;
    brightStars.forEach((s, i) => {
      const tw = 0.86 + 0.14 * Math.sin(t * (1.2 + (i % 5) * 0.35) + i * 1.7);
      s.sprite.material.opacity = s.baseOpacity * tw;
      s.sprite.scale.setScalar(s.baseScale * (0.94 + 0.06 * tw));
    });

    // کانون بارش
    if (state.radiantShown) {
      const pulse = 1 + 0.16 * Math.sin(t * 4.2);
      ring1.scale.setScalar(pulse);
      ring2.scale.setScalar(1 + 0.1 * Math.sin(t * 3.1 + 1));
      ring3.scale.setScalar(1 + 0.07 * Math.sin(t * 2.4 + 2.2));
      ring1.quaternion.copy(camera.quaternion);
      ring2.quaternion.copy(camera.quaternion);
      ring3.quaternion.copy(camera.quaternion);
      ring1.rotation.z = 0;
      radiantCore.material.opacity = 0.8 + 0.18 * Math.sin(t * 5);
      radiantCore.scale.setScalar(16 * (1 + 0.08 * Math.sin(t * 3.4)));
    }

    updateMeteors(dt);
    composer.render();
    raf = requestAnimationFrame(animate);
  }
  updateSky();
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    setLST(h) {
      state.lst = ((h % 24) + 24) % 24;
      updateSky();
    },
    getLST() {
      return state.lst;
    },
    setFOV(v) {
      state.wantFov = clamp(v, 36, 94);
    },
    zoomIn() {
      state.wantFov = clamp(state.wantFov - 8, 36, 94);
    },
    zoomOut() {
      state.wantFov = clamp(state.wantFov + 8, 36, 94);
    },
    resetView() {
      state.wantAz = state.az + shortestAngleDelta(state.az, 0);
      state.wantAlt = 22;
      state.wantFov = 70;
    },
    gotoNorth() {
      state.wantAz = state.az + shortestAngleDelta(state.az, 0);
    },
    lookAtAltAz(az, alt) {
      state.wantAz = state.az + shortestAngleDelta(state.az, az);
      if (alt !== undefined) state.wantAlt = clamp(alt, -15, 86);
    },
    setHover(id) {
      state.hoverId = id;
      applyStyles();
    },
    setSelected(id) {
      state.selectedId = id;
      applyStyles();
    },
    setAnswerState(correctId) {
      state.correctId = correctId;
      applyStyles();
    },
    showRadiant(ra, dec, constId) {
      // کانون بارش دقیقاً روی مرکز صورت فلکی هدف نشان داده می‌شود تا با شکل رسم‌شدهٔ آن یکی باشد
      const center = constId ? constellationEqCenter(constId) : null;
      const useRa = center ? center.raH : ra;
      const useDec = center ? center.decD : dec;
      state.radiantRa = useRa;
      state.radiantDec = useDec;
      state.radiantShown = true;
      const h = eqToHoriz(useRa, useDec, state.lst);
      setVecFromAltAz(tmpV, h.alt, h.az, R * 0.992);
      radiantGroup.position.copy(tmpV);
      radiantGroup.visible = true;
      state.meteorClock = 0;
      state.burstLeft = 14;
      // چند شهاب اولیه برای انفجار فوری
      for (let i = 0; i < 10; i++) spawnMeteor(true);
    },
    hideRadiant() {
      state.radiantShown = false;
      radiantGroup.visible = false;
      state.burstLeft = 0;
      meteors.forEach((m) => {
        m.active = false;
        m.mesh.visible = false;
      });
    },
    getCamera() {
      const az = ((state.az % 360) + 360) % 360;
      return { az, alt: state.alt, fov: state.fov };
    },
    lookAtRadiant() {
      if (!state.radiantShown) return;
      const h = eqToHoriz(state.radiantRa, state.radiantDec, state.lst);
      state.wantAz = state.az + shortestAngleDelta(state.az, h.az);
      state.wantAlt = clamp(h.alt, 8, 62);
    },
    getRadiantScreen() {
      if (!state.radiantShown) return { x: 0, y: 0, visible: false };
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.getWorldDirection(cameraDir);
      const front = radiantGroup.position.dot(cameraDir) > 0.02;
      const p = projectToScreen(radiantGroup.position, camera, w, h);
      return { x: p.x, y: p.y, visible: p.visible && front };
    },
    getConstellationStarsScreen(id) {
      const cg = constGroups[id];
      if (!cg) return [];
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.getWorldDirection(cameraDir);
      const out = [];
      for (const st of cg.stars) {
        if (st.world.dot(cameraDir) < 0.08) continue;
        const p = projectToScreen(st.world, camera, w, h);
        if (p.visible && p.x > 0 && p.x < w && p.y > 0 && p.y < h) out.push({ key: st.key, x: p.x, y: p.y });
      }
      return out;
    },
    getConstellationScreens() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.getWorldDirection(cameraDir);
      return Object.values(constGroups).map((cg) => {
        const front = cg.centroid.dot(cameraDir) > 0.02;
        const p = projectToScreen(cg.centroidWorld, camera, w, h);
        return {
          id: cg.id,
          x: p.x,
          y: p.y,
          visible: p.visible && front,
          altDeg: cg.altDeg,
          azDeg: cg.azDeg,
          inFront: front,
        };
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('pointerleave', onPointerLeave);
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
