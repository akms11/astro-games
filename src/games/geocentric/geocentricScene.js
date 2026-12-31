// صحنهٔ سه‌بعدی «مدل زمین مرکزی»: مدل بطلمیوسی با فلک‌های حامل و تدویرِ سه‌بعدی،
// به‌همراه نمای «مقایسهٔ چرخش محوری» هشت سیاره روی یک صفحه با نسبت سرعت واقعی.

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createEarthMaterial,
  createAtmosphereMaterial,
  createSunMaterial,
  createStarfield,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  projectToScreen,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makePlanetTexture,
  makePlanetBump,
  makeGlowTexture,
  makeHaloTexture,
  makeSkyboxTexture,
} from '../../engine/textures.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, degToRad } from '../../utils/math.js';
import {
  GEO_PLANETS,
  GEO_BODIES,
  GEO_BODY_BY_ID,
  AXIAL_ROTATIONS,
  epicyclePosition,
  epicycleState,
  tracePoints,
  relativeRotationSpeed,
  rotationDirection,
  rotationDisplayRadius,
  orbitVisible,
} from './geocentricData.js';

const TAU = Math.PI * 2;

/* ---------- مقیاس‌های نمایشی مدل بطلمیوسی ---------- */
const MODEL_SCALE = 2.05;
const EARTH_R = 0.62;
const PLANET_MODEL_R = { sun: 0.42, mercury: 0.15, venus: 0.22, mars: 0.18, jupiter: 0.36, saturn: 0.32 };
const SYSTEM_TILTS = {
  sun: [0, 0],
  mercury: [0.11, 0.06],
  venus: [-0.08, 0.1],
  mars: [0.06, -0.08],
  jupiter: [-0.05, 0.04],
  saturn: [0.08, -0.06],
};

/* ---------- مقیاس‌های نمایشی مقایسهٔ چرخش ---------- */
const SPIN_PLANET_Y = 0.86;
const FLOOR_Y = -0.52;
const EARTH_SPIN_SECONDS = 6; // زمین در ۶ ثانیه یک دور؛ نسبت بقیه واقعی است

function makeRadialRingGeometry(inner, outer, segments = 96) {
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

function circlePointsXZ(radius, y = 0, segments = 128) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  return pts;
}

/** فلش جهت چرخش دور محور Y (بالای قطب از +Y دیده می‌شود: مستقیم پادساعتگرد) */
function makeSpinArrow(radius, retro, color) {
  const g = new THREE.Group();
  const span = Math.PI * 1.42;
  const s = retro ? -1 : 1;
  const pts = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const a = -0.4 + (i / N) * span * s;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeo = new THREE.TubeGeometry(curve, 44, Math.max(0.022, radius * 0.035), 6, false);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88, depthWrite: false });
  g.add(new THREE.Mesh(tubeGeo, mat));
  const end = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const tangent = end.clone().sub(prev).normalize();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.1, radius * 0.28, 12), new THREE.MeshBasicMaterial({ color }));
  cone.position.copy(end);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  g.add(cone);
  return g;
}

/* ============================================================
   صحنه
   ============================================================ */
export function createGeocentricScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050f);
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 300);
  const renderer = createRenderer(container);
  const { composer } = createComposer(renderer, scene, camera, {
    strength: 0.42,
    radius: 0.48,
    threshold: 0.82,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  const aspectOf = () => container.clientWidth / Math.max(1, container.clientHeight);
  const isNarrow = () => aspectOf() < 0.92;

  function fitModelRadius() {
    const a = Math.max(0.45, aspectOf());
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const halfW = a < 0.92 ? 7.2 : 8.4;
    return clamp(halfW / (tanHalf * a), 7, 34);
  }
  function fitRotationRadius() {
    const a = Math.max(0.45, aspectOf());
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    if (isNarrow()) {
      // شبکهٔ ۲×۴ روی صفحه
      return clamp(6.4 / (tanHalf * Math.min(a * 1.05, 0.85)), 9, 30);
    }
    // شبکهٔ ۴×۲ روی صفحه
    return clamp(5.6 / (tanHalf * a), 8.2, 26);
  }

  function initialFov() {
    return isNarrow() ? 54 : 42;
  }
  camera.fov = initialFov();
  camera.updateProjectionMatrix();

  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.5,
    phi: 0.95,
    radius: fitModelRadius(),
    target: [0, -0.1, 0],
    minPhi: 0.16,
    maxPhi: 1.5,
    minRadius: 4.2,
    maxRadius: 38,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  /* ---------- بافت‌ها و آسمان ---------- */
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const earthTex = makeEarthTextures();

  const skybox = createSkybox(makeSkyboxTexture(), 140);
  scene.add(skybox);
  const skyStars = createStarfield({
    count: Math.round(1500 * Math.max(0.5, tier.stars)),
    rMin: 36,
    rMax: 82,
    size: 2.1,
    opacity: 0.86,
    seed: 83,
  });
  scene.add(skyStars.points);

  // نورپردازی
  scene.add(new THREE.AmbientLight(0x7f93cc, 0.62));
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
  keyLight.position.set(6, 8, 5);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x5f7fff, 0.55);
  fillLight.position.set(-6, -2, -4);
  scene.add(fillLight);

  /* ============================================================
     گروه ۱: مدل زمین‌مرکزی بطلمیوسی
     ============================================================ */
  const modelGroup = new THREE.Group();
  scene.add(modelGroup);

  const sunDirModel = new THREE.Vector3(0.72, 0.28, 0.63).normalize();
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.75,
    sunDirection: [sunDirModel.x, sunDirModel.y, sunDirModel.z],
    nightBoost: 1.15,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 56, 40), earthMat);
  modelGroup.add(earthMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 2.7, 1.9);
  atmoMat.uniforms.uSunDir.value.copy(sunDirModel);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.09, 40, 30), atmoMat);
  modelGroup.add(atmoMesh);
  const earthHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0x5fb6ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  earthHalo.scale.setScalar(4.2);
  modelGroup.add(earthHalo);

  // محور شمال–جنوب کرهٔ آسمان (دوایر تزئینی رنگی حذف شدند)
  {
    const axisGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -8, 0), new THREE.Vector3(0, 8, 0)]);
    modelGroup.add(
      new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.14, depthWrite: false }))
    );
  }

  const systems = {};
  GEO_BODIES.forEach((p) => {
    const sys = new THREE.Group();
    const tilt = SYSTEM_TILTS[p.id] || [0.05, 0.05];
    sys.rotation.set(tilt[0], 0, tilt[1]);
    modelGroup.add(sys);

    const R = p.deferentR * MODEL_SCALE;
    const er = p.epicycleR * MODEL_SCALE;

    const orbitParts = [];
    // فلک حامل (دایرهٔ بزرگ)
    const deferentMat = new THREE.LineBasicMaterial({ color: new THREE.Color(p.color), transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending });
    const deferent = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePointsXZ(R, 0, 144)), deferentMat);
    sys.add(deferent);
    orbitParts.push(deferent);

    // حلقهٔ کم‌نور بیرونی برای عمق
    const deferentHalo = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(circlePointsXZ(R * 1.012, 0, 144)),
      new THREE.LineBasicMaterial({ color: new THREE.Color(p.color), transparent: true, opacity: 0.12, depthWrite: false })
    );
    sys.add(deferentHalo);

    const hasEpicycle = er > 0.001;

    // مرکز فلک تدویر
    const epiCenter = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8 })
    );
    epiCenter.visible = hasEpicycle;
    sys.add(epiCenter);

    // فلک تدویر (دایرهٔ کوچک مایل) — خورشید فلک تدویر ندارد
    const epiGroup = new THREE.Group();
    const epiMat = new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.42, depthWrite: false });
    if (hasEpicycle) {
      epiGroup.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePointsXZ(er, 0, 72)), epiMat));
      epiGroup.rotation.x = 0.22;
    }
    epiGroup.visible = hasEpicycle;
    sys.add(epiGroup);
    orbitParts.push(deferentHalo, epiCenter, epiGroup);

    // مسیر کامل (کم‌رنگ) و مسیر پیموده‌شده (درخشان برای سیارهٔ انتخاب‌شده)
    const trace = tracePoints(p, 360);
    const fullPts = trace.map(([x, y]) => new THREE.Vector3(x * MODEL_SCALE, 0, y * MODEL_SCALE));
    const fullMat = new THREE.LineBasicMaterial({ color: new THREE.Color(p.color), transparent: true, opacity: 0.2, depthWrite: false });
    const fullLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fullPts), fullMat);
    sys.add(fullLine);
    const brightGeo = new THREE.BufferGeometry().setFromPoints(fullPts);
    const brightMat = new THREE.LineBasicMaterial({ color: new THREE.Color(p.color), transparent: true, opacity: 0.15, depthWrite: false, blending: THREE.AdditiveBlending });
    const brightLine = new THREE.Line(brightGeo, brightMat);
    brightLine.frustumCulled = false;
    sys.add(brightLine);
    orbitParts.push(fullLine, brightLine);

    // سیاره (خورشید با شیدر درخشان خودش)
    const planetR = PLANET_MODEL_R[p.id] || 0.2;
    let planetMat;
    if (p.isSun) {
      planetMat = createSunMaterial({ intensity: 1.35, speed: 0.8 });
    } else {
      const tex = makePlanetTexture(p.id);
      const rocky = ['mercury', 'mars'].includes(p.id);
      planetMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: rocky ? makePlanetBump(p.id) : null, bumpScale: rocky ? 0.2 : 0, roughness: 0.86, metalness: 0.0 });
    }
    const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(planetR, 34, 24), planetMat);
    sys.add(planetMesh);
    const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(p.color), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(planetR * 7.5);
    planetMesh.add(glow);

    if (p.id === 'saturn') {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf2dfb4,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(makeRadialRingGeometry(planetR * 1.4, planetR * 2.25, 72), ringMat);
      ring.rotation.x = 0.42;
      ring.rotation.z = 0.2;
      planetMesh.add(ring);
    }

    // خط دید از زمین تا سیاره
    const sightGeo = new THREE.BufferGeometry();
    sightGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const sightMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(p.color),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const sightLine = new THREE.Line(sightGeo, sightMat);
    sightLine.frustumCulled = false;
    modelGroup.add(sightLine);

    systems[p.id] = {
      data: p,
      sys,
      R,
      er,
      deferentMat,
      deferentHalo,
      epiGroup,
      epiMat,
      epiCenter,
      fullMat,
      brightGeo,
      brightLine,
      brightMat,
      brightFull: fullPts,
      fullLine,
      planetMesh,
      planetMat,
      glowMat,
      glow,
      isSun: !!p.isSun,
      orbitParts,
      sightGeo,
      sightMat,
      sightLine,
      planetR,
      screenPos: new THREE.Vector3(),
    };
  });

  /* ============================================================
     گروه ۲: مقایسهٔ چرخش محوری هشت سیاره روی یک صفحه
     ============================================================ */
  const rotationGroup = new THREE.Group();
  rotationGroup.visible = false;
  scene.add(rotationGroup);

  // صفحهٔ شیشه‌ای زیر سیارات
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x0b1638, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = FLOOR_Y;
  rotationGroup.add(floorMesh);
  const floorEdgeMat = new THREE.LineBasicMaterial({ color: 0x6f9cff, transparent: true, opacity: 0.35, depthWrite: false });
  const floorEdge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), floorEdgeMat);
  floorEdge.position.y = FLOOR_Y + 0.005;
  rotationGroup.add(floorEdge);
  // خط‌های شبکهٔ ظریف روی صفحه
  const gridMat = new THREE.LineBasicMaterial({ color: 0x6f9cff, transparent: true, opacity: 0.16, depthWrite: false });
  const gridLines = new THREE.LineSegments(new THREE.BufferGeometry(), gridMat);
  gridLines.position.y = FLOOR_Y + 0.004;
  rotationGroup.add(gridLines);

  const rotPlanets = {};
  AXIAL_ROTATIONS.forEach((p) => {
    const holder = new THREE.Group();
    const tiltGroup = new THREE.Group();
    const tiltRad = degToRad(p.tiltDeg);
    // کجی محور: برای ناهید (۱۷۷°) و اورانوس (۹۷°) چرخش محور دیده می‌شود
    tiltGroup.rotation.z = clamp(tiltRad, -Math.PI, Math.PI) * 0.72;
    holder.add(tiltGroup);
    rotationGroup.add(holder);

    const R = rotationDisplayRadius(p);
    const spinGroup = new THREE.Group();
    spinGroup.position.y = SPIN_PLANET_Y;
    tiltGroup.add(spinGroup);

    const map = p.id === 'earth' ? earthTex.dayMap : makePlanetTexture(p.texture);
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0.0, emissive: 0x0a1024, emissiveIntensity: 0.35 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), mat);
    spinGroup.add(mesh);

    // نشانگر سطحی برای دیده‌شدن چرخش حتی روی سیارات کم‌جزئیات
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.034, R * 0.085), 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff3cf })
    );
    marker.position.set(R * 0.985, 0, 0);
    spinGroup.add(marker);
    const marker2 = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.026, R * 0.06), 10, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color) })
    );
    marker2.position.set(-R * 0.6, 0, R * 0.78);
    spinGroup.add(marker2);

    // محور چرخش (میله + نوک پیکان رو به قطب شمال)
    const retro = rotationDirection(p) === 'retrograde';
    const axisColor = retro ? 0xff8a7a : 0xffd166;
    const axisLen = R * 1.72;
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, SPIN_PLANET_Y - axisLen, 0),
      new THREE.Vector3(0, SPIN_PLANET_Y + axisLen, 0),
    ]);
    tiltGroup.add(new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: axisColor, transparent: true, opacity: 0.72 })));
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(0.055, R * 0.14), Math.max(0.16, R * 0.34), 12),
      new THREE.MeshBasicMaterial({ color: axisColor })
    );
    cap.position.set(0, SPIN_PLANET_Y + axisLen + 0.09, 0);
    tiltGroup.add(cap);

    // فلش جهت چرخش (حلقهٔ پیکان‌دار دور استوا، هم‌صفحه با محور)
    const arrow = makeSpinArrow(R * 1.38, retro, axisColor);
    arrow.position.y = SPIN_PLANET_Y;
    tiltGroup.add(arrow);

    // هالهٔ رنگی زیر سیاره روی صفحه
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(R * 1.8, 40),
      new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(p.color), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = FLOOR_Y + 0.012;
    holder.add(disc);

    // هالهٔ درخشان دور سیاره برای انتخاب
    const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(p.color), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(R * 4.6);
    halo.position.y = SPIN_PLANET_Y;
    holder.add(halo);

    rotPlanets[p.id] = {
      data: p,
      holder,
      tiltGroup,
      spinGroup,
      mesh,
      mat,
      R,
      disc,
      halo,
      haloMat,
      arrow,
      angle: 0,
      scale: 1,
      rel: relativeRotationSpeed(p),
      retro,
    };
  });

  function rebuildGrid(w, d) {
    const pts = [];
    const nx = Math.max(4, Math.round(w / 1.4));
    const nz = Math.max(3, Math.round(d / 1.4));
    for (let i = 0; i <= nx; i++) {
      const x = -w / 2 + (i / nx) * w;
      pts.push(new THREE.Vector3(x, 0, -d / 2), new THREE.Vector3(x, 0, d / 2));
    }
    for (let j = 0; j <= nz; j++) {
      const z = -d / 2 + (j / nz) * d;
      pts.push(new THREE.Vector3(-w / 2, 0, z), new THREE.Vector3(w / 2, 0, z));
    }
    gridLines.geometry.dispose();
    gridLines.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    const corners = [
      new THREE.Vector3(-w / 2, 0, -d / 2),
      new THREE.Vector3(w / 2, 0, -d / 2),
      new THREE.Vector3(w / 2, 0, d / 2),
      new THREE.Vector3(-w / 2, 0, d / 2),
    ];
    floorEdge.geometry.dispose();
    floorEdge.geometry = new THREE.BufferGeometry().setFromPoints(corners);
  }

  /** چیدمان سیارات روی یک صفحه بر اساس نسبت ابعاد (شبکهٔ ۴×۲ یا ۲×۴) */
  function layoutRotation() {
    const narrow = isNarrow();
    if (!narrow) {
      const sx = 2.58;
      const sz = 3.05;
      AXIAL_ROTATIONS.forEach((p, i) => {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const x = (1.5 - col) * sx;
        const z = -1.55 + row * sz;
        rotPlanets[p.id].holder.position.set(x, 0, z);
      });
      const w = sx * 4 + 0.9;
      const d = 7.4;
      floorMesh.scale.set(w, d, 1);
      rebuildGrid(w, d);
    } else {
      const sx = 1.42;
      const sz = 1.86;
      AXIAL_ROTATIONS.forEach((p, i) => {
        const row = Math.floor(i / 2);
        const col = i % 2; // ۰ = ستون راست (اول در خوانش راست‌به‌چپ)
        const x = col === 0 ? sx : -sx;
        const z = -2.78 + row * sz;
        rotPlanets[p.id].holder.position.set(x, 0, z);
      });
      floorMesh.scale.set(5.5, 9.6, 1);
      rebuildGrid(5.5, 9.6);
    }
  }

  /* ---------- وضعیت ---------- */
  const state = {
    mode: 'model', // model | rotation
    selectedPlanet: 'mercury',
    orbitFocus: 'mercury', // all | planet id → فقط مدار همان سیاره (پیش‌فرض: عطارد)
    selectedRotation: 'earth',
    phaseT: 0,
    spinT: 0,
    running: false,
    speed: 1,
    time: 0,
    spinDirection: 1,
    modelDefaultR: fitModelRadius(),
    rotDefaultR: fitRotationRadius(),
  };
  let disposed = false;

  function applyOrbitFocus() {
    GEO_BODIES.forEach((p) => {
      const s = systems[p.id];
      if (p.isSun) {
        // خورشید همیشه به‌عنوان جسم مرکزی دیده می‌شود، اما مدار/فلک و خط دید آن هرگز رسم نمی‌شود
        s.sys.visible = true;
        s.sightLine.visible = false;
        s.orbitParts.forEach((o) => { o.visible = false; });
        return;
      }
      const vis = orbitVisible(state.orbitFocus, p.id);
      s.sys.visible = vis;
      s.sightLine.visible = vis;
    });
  }

  function applySelection() {
    GEO_BODIES.forEach((p) => {
      const s = systems[p.id];
      const sel = p.id === state.selectedPlanet;
      s.deferentMat.opacity = sel ? 0.78 : 0.3;
      s.deferentHalo.opacity = sel ? 0.3 : 0.1;
      s.epiMat.opacity = sel ? 0.85 : 0.34;
      s.fullMat.opacity = sel ? 0.36 : 0.13;
      s.glowMat.opacity = sel ? 0.7 : 0.3;
      s.glow.scale.setScalar(s.planetR * (sel ? (s.isSun ? 13 : 10.5) : s.isSun ? 8.5 : 6.5));
      s.brightMat.opacity = sel ? 0.95 : 0.14;
      s.sightMat.opacity = sel ? 0.5 : 0.09;
      s.epiCenter.material.opacity = sel ? 0.95 : 0.44;
    });
    AXIAL_ROTATIONS.forEach((p) => {
      const r = rotPlanets[p.id];
      const sel = p.id === state.selectedRotation;
      r.haloMat.opacity = sel ? 0.34 : 0.12;
      r.halo.scale.setScalar(r.R * (sel ? 5.0 : 4.2));
    });
  }

  function updateModelPositions(motionT, traceT) {
    const frac = clamp(traceT / TAU, 0, 1);
    const count = Math.max(1, Math.round(frac * 360));
    GEO_BODIES.forEach((p) => {
      const s = systems[p.id];
      const pos = epicyclePosition(p, motionT);
      const cx = pos.cx * MODEL_SCALE;
      const cz = pos.cy * MODEL_SCALE;
      const px = pos.x * MODEL_SCALE;
      const pz = pos.y * MODEL_SCALE;
      s.epiCenter.position.set(cx, 0, cz);
      s.epiGroup.position.set(cx, 0, cz);
      s.planetMesh.position.set(px, 0, pz);
      if (!s.isSun) s.planetMesh.rotation.y = state.time * 0.15 + cx;

      // مسیر پیموده‌شده تا لحظهٔ جاری
      s.brightGeo.setDrawRange(0, count + 1);

      // خط دید زمین تا سیاره (در فضای جهانی)
      s.sys.updateWorldMatrix(true, false);
      s.planetMesh.getWorldPosition(s.screenPos);
      const sa = s.sightGeo.attributes.position.array;
      sa[0] = 0;
      sa[1] = 0.05;
      sa[2] = 0;
      sa[3] = s.screenPos.x;
      sa[4] = s.screenPos.y;
      sa[5] = s.screenPos.z;
      s.sightGeo.attributes.position.needsUpdate = true;
    });
  }

  function updateRotation(dt) {
    if (state.running) state.spinT += dt * state.speed;
    AXIAL_ROTATIONS.forEach((p) => {
      const r = rotPlanets[p.id];
      // سرعت زاویه‌ای متناسب با سرعت واقعی نسبی؛ جهت منفی برای رجعی
      const omega = ((TAU / EARTH_SPIN_SECONDS) * r.rel * (r.retro ? -1 : 1)) / 1;
      r.angle = state.spinT * omega;
      r.spinGroup.rotation.y = r.angle;
      const targetScale = p.id === state.selectedRotation ? 1.1 : 1;
      r.scale += (targetScale - r.scale) * Math.min(1, dt * 8);
      r.holder.scale.setScalar(r.scale);
    });
  }

  /* ---------- دوربین ---------- */
  function defaultViewFor(mode) {
    if (mode === 'rotation') {
      if (isNarrow()) {
        return { theta: 0, phi: 0.7, radius: fitRotationRadius(), target: [0, 0.3, 0.2] };
      }
      return { theta: 0, phi: 1.07, radius: fitRotationRadius(), target: [0, 0.32, 0.1] };
    }
    return { theta: 0.52, phi: 0.95, radius: fitModelRadius(), target: [0, -0.1, 0] };
  }

  function applyModeView(immediate = false) {
    const v = defaultViewFor(state.mode);
    state.modelDefaultR = fitModelRadius();
    state.rotDefaultR = fitRotationRadius();
    if (immediate) orbit.set({ ...v, immediate: true });
    else orbit.set(v);
  }

  /* ---------- تعامل ---------- */
  const dom = renderer.domElement;
  let lastTick = 0;
  let last = performance.now();
  let raf = 0;
  let hudClock = 0;
  let frame = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;

    if (state.mode === 'model') {
      if (state.running) {
        state.phaseT += dt * state.speed * (TAU / 16);
      }
      const motionT = state.phaseT % TAU;
      const traceT = Math.min(state.phaseT, TAU);
      updateModelPositions(motionT, traceT);
      earthMesh.rotation.y += dt * 0.12;
      if (systems.sun && systems.sun.planetMat.uniforms) systems.sun.planetMat.uniforms.uTime.value = state.time;
      skyStars.material.uniforms.uTime.value = state.time;
      if (callbacks.onTick && now - lastTick > 110) {
        lastTick = now;
        const p = GEO_BODY_BY_ID[state.selectedPlanet];
        if (p) {
          const st = epicycleState(p, motionT);
          callbacks.onTick({ retrograde: st.retrograde, progress: clamp(traceT / TAU, 0, 1) });
        }
      }
    } else {
      updateRotation(dt);
      skyStars.material.uniforms.uTime.value = state.time;
    }

    skybox.rotation.y += dt * 0.0012;
    orbit.update(dt);
    composer.render();
    frame += 1;
    hudClock += dt;
    if (hudClock > 0.08) {
      hudClock = 0;
      if (callbacks.onViewChange && (frame % 4 === 0 || orbit.dragged)) callbacks.onViewChange();
    }
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    const fov = initialFov();
    let fovChanged = false;
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov = fov;
      fovChanged = true;
    }
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const prevNarrow = state.narrow;
    state.narrow = isNarrow();
    layoutRotation();
    const defR = state.mode === 'rotation' ? state.rotDefaultR : state.modelDefaultR;
    const nearDefault = Math.abs(orbit.desired.radius - defR) < defR * 0.08;
    if (prevNarrow !== state.narrow || fovChanged || nearDefault) {
      applyModeView(false);
    }
    if (callbacks.onViewChange) callbacks.onViewChange();
  }
  state.narrow = isNarrow();
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  /* ---------- مقداردهی اولیه ---------- */
  layoutRotation();
  applyOrbitFocus();
  applySelection();
  updateModelPositions(0, 0);
  orbit.set({ target: [0, -0.1, 0], theta: 0.52, phi: 0.95, radius: fitModelRadius(), immediate: true });

  function project(vec) {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const s = projectToScreen(vec, camera, w, h);
    return { x: s.x, y: s.y, visible: s.visible && s.x > -30 && s.x < w + 30 && s.y > -30 && s.y < h + 40 };
  }

  const tmpV = new THREE.Vector3();

  return {
    setMode(mode) {
      const next = mode === 'rotation' ? 'rotation' : 'model';
      if (next === state.mode) return;
      state.mode = next;
      modelGroup.visible = next === 'model';
      rotationGroup.visible = next === 'rotation';
      applyModeView(false);
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setPlanet(id) {
      if (!GEO_BODY_BY_ID[id]) return;
      if (state.selectedPlanet === id) return;
      state.selectedPlanet = id;
      state.phaseT = 0;
      applySelection();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setOrbitFocus(id) {
      const next = id === 'all' || GEO_BODY_BY_ID[id] ? id : 'all';
      if (state.orbitFocus === next) return;
      state.orbitFocus = next;
      applyOrbitFocus();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setRotationPlanet(id) {
      if (!rotPlanets[id]) return;
      state.selectedRotation = id;
      applySelection();
      if (callbacks.onViewChange) callbacks.onViewChange();
    },
    setRunning(v) {
      state.running = !!v;
    },
    setSpeed(v) {
      state.speed = clamp(Number(v) || 1, 0.25, 3);
    },
    replay() {
      if (state.mode === 'model') state.phaseT = 0;
      else state.spinT = 0;
      state.running = true;
    },
    resetView() {
      applyModeView(false);
    },
    getLabels() {
      camera.updateMatrixWorld();
      scene.updateMatrixWorld(true);
      if (state.mode === 'model') {
        const labels = [];
        const e = project(tmpV.set(0, -EARTH_R - 0.35, 0));
        if (e.visible) labels.push({ id: 'earth', fa: 'زمین', x: e.x, y: e.y, visible: true });
        GEO_BODIES.forEach((p) => {
          const s = systems[p.id];
          if (!s.sys.visible) return;
          s.planetMesh.getWorldPosition(tmpV);
          tmpV.y += s.planetR + 0.3;
          const pr = project(tmpV);
          if (pr.visible) {
            labels.push({
              id: p.id,
              fa: p.fa,
              color: p.color,
              x: pr.x,
              y: pr.y,
              visible: true,
              selected: p.id === state.selectedPlanet,
            });
          }
        });
        return labels;
      }
      const narrow = isNarrow();
      return AXIAL_ROTATIONS.map((p) => {
        const r = rotPlanets[p.id];
        const farRow = !narrow && r.holder.position.z < 0;
        if (farRow) {
          // ردیف دور (بالایی): برچسب بالای سیاره و پیکان محور
          tmpV.set(r.holder.position.x, 2.16, r.holder.position.z);
        } else {
          tmpV.set(r.holder.position.x, 0.02, r.holder.position.z);
        }
        const pr = project(tmpV);
        return {
          id: p.id,
          fa: p.fa,
          en: p.en,
          color: p.color,
          x: pr.x,
          y: pr.y,
          visible: pr.visible,
          selected: p.id === state.selectedRotation,
          direction: relationDir(p),
          rel: r.rel,
          placement: farRow ? 'above' : 'below',
        };
      });
    },
    getState() {
      return {
        mode: state.mode,
        selectedPlanet: state.selectedPlanet,
        orbitFocus: state.orbitFocus,
        visiblePlanets: GEO_BODIES.filter((p) => systems[p.id].sys.visible).map((p) => p.id),
        selectedRotation: state.selectedRotation,
        phaseT: state.phaseT,
        running: state.running,
        speed: state.speed,
        fps: renderer.userData && renderer.userData.performance ? renderer.userData.performance.fps : 60,
        pixelRatio: renderer.getPixelRatio(),
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      orbit.dispose();
      env.dispose();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}

function relationDir(p) {
  return rotationDirection(p);
}
