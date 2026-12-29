// صحنهٔ سه‌بعدی «انواع حرکت سیاره زمین در فضا»: شش نمای کامل و واقع‌گرایانه
// حرکت وضعی، انتقالی، تقدیمی، رقص محوری (نوسان)، گردش در کهکشان راه شیری و حرکت در خوشهٔ کهکشانی

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createSunGlow,
  createEarthMaterial,
  createCloudMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeMoonMaps,
  makeGalaxyTexture,
  makeGlowTexture,
  makeHaloTexture,
  makeSkyboxTexture,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { sounds } from '../../engine/audio.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, degToRad } from '../../utils/math.js';
import { makeLabelSprite, makeGlowSprite, makeSpiralGalaxy, makeStarsPoints } from '../../engine/lab3d.js';
import { AXIAL_TILT_DEG, MOTIONS, SEASONS, SEASON_BY_ID, seasonForOrbitDeg } from './earthMotionData.js';

const TAU = Math.PI * 2;
const TILT = degToRad(AXIAL_TILT_DEG);
const ORBIT_R = 13;

export function createEarthMotionScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(container.clientWidth / Math.max(1, container.clientHeight) < 0.92 ? 64 : 42, container.clientWidth / Math.max(1, container.clientHeight), 0.05, 700);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.52,
    radius: 0.5,
    threshold: 0.84,
    vignette: 0.32,
    grain: 0.02,
    chroma: 0.0009,
    contrast: 1.07,
    saturation: 1.14,
    sharpen: 0.34,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;
  const localTextures = [];

  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.55,
    phi: 1.02,
    radius: 10,
    target: [0, 0, 0],
    minPhi: 0.14,
    maxPhi: 1.52,
    minRadius: 3.2,
    maxRadius: 160,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const earthTex = makeEarthTextures();
  const moonMaps = makeMoonMaps();
  Object.values(earthTex).forEach((t) => localTextures.push(t));
  Object.values(moonMaps).forEach((t) => localTextures.push(t));
  const moonTex = moonMaps.map;

  /* ---------- پس‌زمینهٔ کیهانی ---------- */
  scene.add(new THREE.AmbientLight(0x5f73a8, 0.55));
  const skybox = createSkybox(makeSkyboxTexture(), 330);
  scene.add(skybox);
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const field = createStarfield({
    count: Math.round(1000 * Math.max(0.5, tier.stars)),
    rMin: 130,
    rMax: 260,
    size: 1.9,
    opacity: 0.85,
    seed: 27,
  });
  skyGroup.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(800 * Math.max(0.5, tier.stars)),
    rMin: 150,
    rMax: 270,
    size: 1.55,
    opacity: 0.32,
    seed: 29,
    tilt: [0.9, 0.45, 0.4],
  });
  skyGroup.add(milky.group);
  const keyLight = new THREE.DirectionalLight(0xfff3e0, 2.0);
  keyLight.position.set(9, 6, 8);
  scene.add(keyLight);
  const rimFill = new THREE.DirectionalLight(0x4f7dff, 0.85);
  rimFill.position.set(-5, -3, -6);
  scene.add(rimFill);
  const lensFlare = createLensFlare({ color: 0xffd8a8, intensity: 0.85, size: 1.0, ghosts: 4 });
  scene.add(lensFlare.group);
  const SUN_ROT_POS = new THREE.Vector3(-6.8, 1.5, 2.8);

  /* ---------- سازندهٔ زمین واقع‌گرایانه ---------- */
  function buildEarth(radius) {
    const group = new THREE.Group();
    const spin = new THREE.Group();
    group.add(spin);
    const sunDir = new THREE.Vector3(1, 0.1, 0).normalize();
    const earthMat = createEarthMaterial({
      dayMap: earthTex.dayMap,
      nightMap: earthTex.nightMap,
      specMap: earthTex.specMap,
      normalMap: earthTex.normalMap,
      normalScale: 0.8,
      sunDirection: [sunDir.x, sunDir.y, sunDir.z],
      nightBoost: 1.4,
    });
    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), earthMat);
    spin.add(earthMesh);
    const cloudMat = createCloudMaterial(earthTex.cloudMap, [sunDir.x, sunDir.y, sunDir.z], 0.86);
    const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, 80, 52), cloudMat);
    cloudMesh.material.depthWrite = false;
    spin.add(cloudMesh);
    const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.55);
    atmoMat.uniforms.uSunDir.value.copy(sunDir);
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.07, 48, 32), atmoMat);
    group.add(atmo);
    // محور چرخش
    const axisMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85 });
    const axis = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.012, radius * 0.012, radius * 3.1, 8), axisMat);
    axis.position.y = 0;
    group.add(axis);
    const capN = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.05, radius * 0.14, 10), axisMat);
    capN.position.y = radius * 1.62;
    const capS = capN.clone();
    capS.position.y = -radius * 1.62;
    capS.rotation.x = Math.PI;
    group.add(capN, capS);
    return { group, spin, earthMesh, earthMat, cloudMesh, cloudMat, atmoMat };
  }

  function buildSun(radius, intensity = 1.7) {
    const g = new THREE.Group();
    const mat = createSunMaterial({ intensity, speed: 0.8 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
    g.add(mesh);
    const glow = createSunGlow({ halo: haloTex, opacity: 0.62 });
    glow.scale.setScalar(radius * 0.34);
    g.add(glow);
    return { group: g, mat, glow, mesh, radius };
  }

  const _esd = new THREE.Vector3();
  function updateEarthSunDir(e, sunPos, earthPos) {
    const dir = _esd.copy(sunPos).sub(earthPos).normalize();
    e.earthMat.uniforms.uSunDir.value.copy(dir);
    e.cloudMat.uniforms.uSunDir.value.copy(dir);
    e.atmoMat.uniforms.uSunDir.value.copy(dir);
  }

  /* ============================================================
     ۱) حرکت وضعی
  ============================================================ */
  const rotationGroup = new THREE.Group();
  scene.add(rotationGroup);
  {
    const tilt = new THREE.Group();
    tilt.rotation.x = -TILT;
    rotationGroup.add(tilt);
    const earth = buildEarth(2.0);
    tilt.add(earth.group);
    // حلقهٔ استوا و نشانگر نصف‌النهار
    const eqMat = new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.5 });
    const eq = new THREE.Mesh(new THREE.TorusGeometry(2.03, 0.012, 6, 96), eqMat);
    eq.rotation.x = Math.PI / 2;
    tilt.add(eq);
    // کمان پیکان جهت چرخش
    const arcMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, toneMapped: false });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.016, 6, 40, Math.PI * 1.25), arcMat);
    arc.rotation.x = Math.PI / 2 + 0.18;
    arc.position.y = 0.15;
    tilt.add(arc);
    const arcTip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 10), arcMat);
    arcTip.position.set(Math.cos(Math.PI * 1.25) * 2.32, 0.2, -Math.sin(Math.PI * 1.25) * 2.32);
    arcTip.rotation.z = -0.9;
    tilt.add(arcTip);
    // نشانگر درخشان روی سطح برای دیدن چرخش
    const marker = makeGlowSprite(glowTex, 0xffe6a8, 0.9, 0.95);
    marker.position.set(0, 1.3, 1.55);
    earth.spin.add(marker);
    rotationGroup.userData = { tilt, earth, arc };
    const sun = buildSun(1.05, 1.0);
    sun.group.position.copy(SUN_ROT_POS);
    rotationGroup.add(sun.group);
    const sunLabel = makeLabelSprite('خورشید', { color: '#ffe2a0', worldHeight: 0.56 });
    sunLabel.position.set(SUN_ROT_POS.x, SUN_ROT_POS.y + 1.65, SUN_ROT_POS.z);
    rotationGroup.add(sunLabel);
    rotationGroup.userData.sun = sun;
    const axisLabel = makeLabelSprite('محور چرخش', { color: '#ffe2a0', worldHeight: 0.56 });
    axisLabel.position.set(0, 3.15, 0);
    rotationGroup.add(axisLabel);
    // حلقهٔ مدار کوچک نمادین برای نشان‌دادن پیشروی ۱ درجه‌ای زمین
    const orbitHint = new THREE.Mesh(
      new THREE.TorusGeometry(13.7, 0.018, 6, 128, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.28 })
    );
    orbitHint.rotation.x = Math.PI / 2;
    orbitHint.position.y = 0.4;
    rotationGroup.add(orbitHint);
  }

  /* ============================================================
     ۲) حرکت انتقالی
  ============================================================ */
  const revolutionGroup = new THREE.Group();
  scene.add(revolutionGroup);
  const rev = {};
  {
    rev.sun = buildSun(2.5, 1.05);
    revolutionGroup.add(rev.sun.group);
    const sunLabel = makeLabelSprite('خورشید', { color: '#ffe2a0', worldHeight: 0.9 });
    sunLabel.position.set(0, 3.8, 0);
    revolutionGroup.add(sunLabel);

    // مدار زمین
    const pts = [];
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * ORBIT_R, 0, Math.sin(a) * ORBIT_R));
    }
    const orbitLine = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x9fc2ff, transparent: true, opacity: 0.38, toneMapped: false })
    );
    revolutionGroup.add(orbitLine);
    // نشانگر چهار فصل روی مدار
    rev.markers = [];
    SEASONS.forEach((s) => {
      const ang = degToRad(s.orbitDeg);
      const x = Math.cos(ang) * ORBIT_R;
      const z = Math.sin(ang) * ORBIT_R;
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 10),
        new THREE.MeshBasicMaterial({ color: s.color, toneMapped: false })
      );
      dot.position.set(x, 0.02, z);
      revolutionGroup.add(dot);
      const lab = makeLabelSprite(`${s.fa} • ${s.event}`, {
        color: s.color,
        border: `${s.color}99`,
        worldHeight: 0.78,
      });
      lab.position.set(x * 1.14, 1.5, z * 1.14);
      revolutionGroup.add(lab);
      rev.markers.push(dot);
    });

    // زمین روی مدار
    const holder = new THREE.Group();
    revolutionGroup.add(holder);
    const tilt = new THREE.Group();
    tilt.rotation.x = -TILT;
    holder.add(tilt);
    const earth = buildEarth(1.08);
    tilt.add(earth.group);
    // حلقهٔ تابش عمود (مدار عرضی زیر خورشید)
    const subRingGeo = new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 65 }, (_, i) => {
        const a = (i / 64) * TAU;
        return new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      })
    );
    const subRing = new THREE.LineLoop(
      subRingGeo,
      new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, toneMapped: false })
    );
    tilt.add(subRing);
    // حلقهٔ ضخیم‌تر برای خوانایی
    const subTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.012, 6, 72),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.75, toneMapped: false })
    );
    subTorus.rotation.x = Math.PI / 2;
    tilt.add(subTorus);
    const subPoint = makeGlowSprite(glowTex, 0xfff1b8, 0.95, 0.95);
    revolutionGroup.add(subPoint);
    // پرتو از خورشید به نقطهٔ تابش عمود
    const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const rayLine = new THREE.Line(
      rayGeo,
      new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.42, toneMapped: false })
    );
    revolutionGroup.add(rayLine);

    rev.holder = holder;
    rev.tilt = tilt;
    rev.earth = earth;
    rev.subRing = subRing;
    rev.subTorus = subTorus;
    rev.subPoint = subPoint;
    rev.rayLine = rayLine;
    rev.orbitDeg = 90;

    rev.apply = (deg) => {
      const a = degToRad(deg);
      const ex = Math.cos(a) * ORBIT_R;
      const ez = Math.sin(a) * ORBIT_R;
      holder.position.set(ex, 0, ez);
      updateEarthSunDir(earth, new THREE.Vector3(0, 0, 0), new THREE.Vector3(ex, 0, ez));
      const latDeg = AXIAL_TILT_DEG * Math.sin(a);
      const lat = degToRad(latDeg);
      const rad = Math.cos(lat) * 1.08;
      const y = Math.sin(lat) * 1.08;
      subRing.scale.set(rad, 1, rad);
      subRing.position.y = y;
      subTorus.scale.set(rad, rad, 1);
      subTorus.position.y = y;
      // نقطهٔ تابش عمود: نزدیک‌ترین نقطه به خورشید در مدار عرضی یا خودِ جهت خورشید
      const dir = new THREE.Vector3(-ex, 0, -ez).normalize();
      const sp = new THREE.Vector3(ex, 0, ez).addScaledVector(dir, 1.08);
      subPoint.position.copy(sp);
      subPoint.position.y = y * 0.2 + 0.1;
      const pos = rayGeo.attributes.position;
      pos.setXYZ(0, 0, 0, 0);
      pos.setXYZ(1, sp.x, sp.y, sp.z);
      pos.needsUpdate = true;
    };
    rev.apply(90);
  }

  /* ============================================================
     ۳) حرکت تقدیمی
  ============================================================ */
  const precessionGroup = new THREE.Group();
  scene.add(precessionGroup);
  const prec = {};
  {
    const L = 5.4;
    // قطب دایرةالبروج (خط عمود مرجع)
    const refLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, L + 0.7, 0)]),
      new THREE.LineDashedMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.4, dashSize: 0.25, gapSize: 0.18 })
    );
    refLine.computeLineDistances();
    precessionGroup.add(refLine);
    const refLabel = makeLabelSprite('قطب دایرةالبروج', { color: '#bfd4ff', worldHeight: 0.62 });
    refLabel.position.set(0, L + 1.25, 0);
    precessionGroup.add(refLabel);

    const precGroup = new THREE.Group();
    precessionGroup.add(precGroup);
    const tilt = new THREE.Group();
    tilt.rotation.x = -TILT;
    precGroup.add(tilt);
    const earth = buildEarth(1.5);
    tilt.add(earth.group);
    // امتداد محور تا نوک مخروط
    const axis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, L * 2, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95, toneMapped: false })
    );
    tilt.add(axis);
    const tip = makeGlowSprite(glowTex, 0xffe6a8, 1.35, 0.95);
    tip.position.y = L;
    tilt.add(tip);
    const tipCore = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c8, toneMapped: false }));
    tipCore.position.y = L;
    tilt.add(tipCore);

    // دایرهٔ تقدیمی نوک محور (مخروط)
    const Rc = L * Math.sin(TILT);
    const Hc = L * Math.cos(TILT);
    const circlePts = Array.from({ length: 97 }, (_, i) => {
      const a = (i / 96) * TAU;
      return new THREE.Vector3(Math.cos(a) * Rc, Hc, Math.sin(a) * Rc);
    });
    const circle = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(circlePts),
      new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.85, toneMapped: false })
    );
    precessionGroup.add(circle);
    const conePts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      conePts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * Rc, Hc, Math.sin(a) * Rc));
    }
    const cone = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(conePts),
      new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.16 })
    );
    precessionGroup.add(cone);

    // ستارهٔ قطبی امروز و وگا (۱۲ هزار سال بعد)
    const polaris = makeGlowSprite(glowTex, 0xeaf2ff, 1.3, 0.95);
    polaris.position.set(Rc, Hc, 0);
    precessionGroup.add(polaris);
    const pLabel = makeLabelSprite('ستارهٔ قطبی (امروز)', { color: '#eaf2ff', worldHeight: 0.62 });
    pLabel.position.set(Rc * 1.12 + 0.2, Hc + 0.65, 0);
    precessionGroup.add(pLabel);
    const vega = makeGlowSprite(glowTex, 0xbfe0ff, 1.2, 0.9);
    vega.position.set(-Rc, Hc, 0);
    precessionGroup.add(vega);
    const vLabel = makeLabelSprite('نسر واقع (وگا) — ≈۱۲٬۰۰۰ سال بعد', { color: '#bfe0ff', worldHeight: 0.62 });
    vLabel.position.set(-Rc * 1.12 - 0.3, Hc + 0.65, 0);
    precessionGroup.add(vLabel);
    const axisLabel = makeLabelSprite('محور زمین', { color: '#ffe2a0', worldHeight: 0.56 });
    axisLabel.position.set(0.8, -1.6, 0);
    precessionGroup.add(axisLabel);

    prec.precGroup = precGroup;
    prec.earth = earth;
    prec.tip = tip;
    prec.angle = 0;
  }

  /* ============================================================
     ۴) رقص محوری (نوسان)
  ============================================================ */
  const nutationGroup = new THREE.Group();
  scene.add(nutationGroup);
  const nut = {};
  {
    const L = 4.9;
    const AMP_VIS = 0.085; // نمایش اغراق‌شده
    const precGroup = new THREE.Group();
    nutationGroup.add(precGroup);
    const tilt = new THREE.Group();
    tilt.rotation.x = -TILT;
    precGroup.add(tilt);
    const earth = buildEarth(1.4);
    tilt.add(earth.group);
    const axis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, L * 2, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8fd0, transparent: true, opacity: 0.95, toneMapped: false })
    );
    tilt.add(axis);
    const tip = makeGlowSprite(glowTex, 0xffd0ee, 1.25, 0.95);
    tip.position.y = L;
    tilt.add(tip);
    // دایرهٔ کوچک نوسان حول محور میانگین (در قاب شیب‌خورده)
    const wobbleR = L * Math.sin(AMP_VIS);
    const wobblePts = Array.from({ length: 49 }, (_, i) => {
      const a = (i / 48) * TAU;
      return new THREE.Vector3(Math.cos(a) * wobbleR, L * Math.cos(AMP_VIS), Math.sin(a) * wobbleR);
    });
    const wobbleCircle = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(wobblePts),
      new THREE.LineBasicMaterial({ color: 0xff8fd0, transparent: true, opacity: 0.65, toneMapped: false })
    );
    // این دایره در قاب محور میانگین (قاب tilt) ساخته می‌شود و همراه tilt نمی‌چرخد
    const wobbleHolder = new THREE.Group();
    wobbleHolder.add(wobbleCircle);
    tilt.add(wobbleHolder);

    // ماه (علت اصلی نوسان) دور زمین
    const moonOrbit = new THREE.Group();
    moonOrbit.rotation.x = degToRad(5.14);
    precGroup.add(moonOrbit);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 36, 26),
      new THREE.MeshStandardMaterial({ map: moonTex, bumpMap: moonMaps.bumpMap, bumpScale: 0.25, roughness: 0.95, emissive: 0x1a2038, emissiveIntensity: 0.35 })
    );
    moon.position.set(3.7, 0, 0);
    moonOrbit.add(moon);
    const moonLabel = makeLabelSprite('ماه', { color: '#e6efff', worldHeight: 0.52 });
    moonLabel.position.set(0, 0.55, 0);
    moon.add(moonLabel);
    const moonRingPts = Array.from({ length: 73 }, (_, i) => {
      const a = (i / 72) * TAU;
      return new THREE.Vector3(Math.cos(a) * 3.7, 0, Math.sin(a) * 3.7);
    });
    const moonRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(moonRingPts),
      new THREE.LineBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.28 })
    );
    moonOrbit.add(moonRing);

    const axisLabel = makeLabelSprite('محور زمین (نوسان بزرگ‌نمایی‌شده)', { color: '#ffc4ea', worldHeight: 0.56 });
    axisLabel.position.set(0, L + 1.2, 0);
    nutationGroup.add(axisLabel);

    nut.precGroup = precGroup;
    nut.tilt = tilt;
    nut.earth = earth;
    nut.moonOrbit = moonOrbit;
    nut.phase = 0;
    nut.precAngle = 0;
    nut.amp = AMP_VIS;
  }

  /* ============================================================
     ۵) حرکت در کهکشان راه شیری
  ============================================================ */
  const galaxyGroup = new THREE.Group();
  scene.add(galaxyGroup);
  const gal = {};
  {
    const galaxy = makeSpiralGalaxy({
      count: Math.round(15000 * Math.max(0.45, tier.stars)),
      radius: 30,
      arms: 4,
      spin: 2.5,
      thickness: 0.075,
      seed: 33,
      coreSize: 1.9,
    });
    galaxy.points.material.opacity = 0.55;
    galaxy.core.material.opacity = 0.35;
    galaxyGroup.add(galaxy.group);
    // صفحهٔ بافت‌دار کهکشان (بازوهای مارپیچی، رگه‌های غبار و مناطق HII)
    const galTex = makeGalaxyTexture({ size: 768, seed: 33, arms: 4, spin: 2.45, coreColor: '#ffe8c2', armColor: '#8fb8ff', accentColor: '#ff9ad0', tilt: 0.92 });
    localTextures.push(galTex);
    const galPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 78),
      new THREE.MeshBasicMaterial({ map: galTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    galPlane.rotation.x = -Math.PI / 2;
    galPlane.position.y = 0.05;
    galaxyGroup.add(galPlane);
    gal.plane = galPlane;
    const coreGlow = makeGlowSprite(haloTex, 0xffe2b0, 11, 0.38);
    galaxyGroup.add(coreGlow);
    const coreLabel = makeLabelSprite('مرکز کهکشان', { color: '#ffe2a0', worldHeight: 2.1 });
    coreLabel.position.set(0, 3.1, 0);
    galaxyGroup.add(coreLabel);
    const bandLabel = makeLabelSprite('کهکشان راه شیری', { color: '#bfd4ff', worldHeight: 2.3 });
    bandLabel.position.set(0, 6.5, -22);
    galaxyGroup.add(bandLabel);

    const SUN_R = 16.2;
    const ringPts = Array.from({ length: 161 }, (_, i) => {
      const a = (i / 160) * TAU;
      return new THREE.Vector3(Math.cos(a) * SUN_R, 0.1, Math.sin(a) * SUN_R);
    });
    const sunOrbit = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.55, toneMapped: false })
    );
    galaxyGroup.add(sunOrbit);
    // نشانگر خورشید
    const sunMarker = new THREE.Group();
    const sunDot = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false }));
    sunMarker.add(sunDot);
    sunMarker.add(makeGlowSprite(glowTex, 0xffe6a8, 3.6, 0.95));
    const sunLabel = makeLabelSprite('خورشید (منظومهٔ شمسی)', { color: '#ffe2a0', worldHeight: 2.0 });
    sunLabel.position.set(0, 1.6, 0);
    sunMarker.add(sunLabel);
    galaxyGroup.add(sunMarker);
    // دنبالهٔ حرکت خورشید
    const TRAIL = 46;
    const trailArr = new Float32Array(TRAIL * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailArr, 3));
    const trail = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.34, toneMapped: false })
    );
    trail.frustumCulled = false;
    galaxyGroup.add(trail);

    gal.sunR = SUN_R;
    gal.sunMarker = sunMarker;
    gal.trail = trail;
    gal.trailArr = trailArr;
    gal.trailLen = TRAIL;
    gal.angle = 0.4;
    gal.galaxy = galaxy;
  }

  /* ============================================================
     ۶) حرکت در خوشهٔ کهکشانی (گروه محلی و خوشهٔ سنبله)
  ============================================================ */
  const clusterGroup = new THREE.Group();
  scene.add(clusterGroup);
  const clus = {};
  {
    const local = new THREE.Group();
    clusterGroup.add(local);
    function galaxySprite(tex, size, seedRot = 0.4) {
      const grp = new THREE.Group();
      const mat = new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: seedRot });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(size * 2.1, size * 2.1, 1);
      grp.add(sp);
      return { group: grp, sprite: sp };
    }
    const mwTex = makeGalaxyTexture({ size: 512, seed: 3, arms: 4, spin: 2.4, coreColor: '#ffe8c2', armColor: '#9fc0ff', accentColor: '#ff9ad0', tilt: 0.55 });
    const andTex = makeGalaxyTexture({ size: 512, seed: 11, arms: 2, spin: 3.0, coreColor: '#ffe4c4', armColor: '#ffd0a8', accentColor: '#ff9ad0', tilt: 0.5 });
    const triTex = makeGalaxyTexture({ size: 384, seed: 7, arms: 2, spin: 2.7, coreColor: '#fff0d0', armColor: '#9fd8ff', accentColor: '#c9b8ff', tilt: 0.62 });
    const dwarfTexA = makeGalaxyTexture({ size: 256, seed: 21, arms: 2, spin: 2.2, coreColor: '#fff0d8', armColor: '#c9b8ff', accentColor: '#8fd0ff', tilt: 0.7 });
    const dwarfTexB = makeGalaxyTexture({ size: 256, seed: 27, arms: 3, spin: 2.0, coreColor: '#ffecd0', armColor: '#9fd8ff', accentColor: '#ffb0d0', tilt: 0.7 });
    const virgoTex = makeGalaxyTexture({ size: 256, seed: 41, arms: 3, spin: 2.2, coreColor: '#fff0d0', armColor: '#c8d6ff', accentColor: '#ffc0a0', tilt: 0.8 });
    [mwTex, andTex, triTex, dwarfTexA, dwarfTexB, virgoTex].forEach((t) => localTextures.push(t));

    const mw = galaxySprite(mwTex, 9.5, 0.3);
    mw.group.position.set(-6.8, 0, 2.2);
    mw.group.rotation.x = 0.32;
    mw.group.rotation.z = 0.14;
    local.add(mw.group);
    const mwLabel = makeLabelSprite('کهکشان راه شیری', { color: '#bfd4ff', worldHeight: 2.3 });
    mwLabel.position.set(-6.8, 9.2, 2.2);
    local.add(mwLabel);

    const andromeda = galaxySprite(andTex, 11.0, 1.1);
    andromeda.group.position.set(8.0, 0.5, -3.4);
    andromeda.group.rotation.set(0.9, 0.3, 0.35);
    local.add(andromeda.group);
    const andLabel = makeLabelSprite('کهکشان آندرومدا (M31)', { color: '#ffd9c4', worldHeight: 2.3 });
    andLabel.position.set(8.8, 9.6, -3.4);
    local.add(andLabel);

    const tri = galaxySprite(triTex, 4.4, 0.7);
    tri.group.position.set(1.4, 2.6, -9.5);
    tri.group.rotation.x = 0.7;
    local.add(tri.group);
    const triLabel = makeLabelSprite('کهکشان سه‌گانه (M33)', { color: '#bfe0ff', worldHeight: 1.9 });
    triLabel.position.set(1.4, 9.6, -9.5);
    local.add(triLabel);

    // کهکشان‌های کوتولهٔ گروه محلی
    const dwarfSeeds = [
      [-12, -1.5, 8, 2.0], [10, -2, 9, 1.9], [-2, 1.5, 11, 1.7], [13, 2.4, 4, 1.6],
      [-14, 2.2, -4, 1.9], [4, -1.4, 9.5, 1.8], [-9, -2.6, -6, 1.9], [12, -1.2, -9, 2.0],
    ];
    dwarfSeeds.forEach(([x, y, z, s], i) => {
      const d = galaxySprite(i % 2 ? dwarfTexA : dwarfTexB, s, i * 0.6);
      d.group.position.set(x, y, z);
      d.group.rotation.x = 0.5 + i * 0.2;
      local.add(d.group);
    });
    const localLabel = makeLabelSprite('گروه محلی (بیش از ۸۰ کهکشان)', { color: '#eaf2ff', worldHeight: 2.4 });
    localLabel.position.set(-10, 17.5, -1);
    local.add(localLabel);

    // خوشهٔ سنبله در دوردست
    const virgo = new THREE.Group();
    virgo.position.set(-24, 7, -27);
    clusterGroup.add(virgo);
    const vRand = (() => { let s = 91; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
    // هالهٔ کم‌رنگ خوشه
    const virgoHalo = makeGlowSprite(haloTex, 0x9fb4ff, 30, 0.16);
    virgo.add(virgoHalo);
    const vCount = 46;
    for (let i = 0; i < vCount; i++) {
      const r = Math.pow(vRand(), 0.7) * 10.5;
      const th = vRand() * TAU;
      const ph = Math.acos(2 * vRand() - 1);
      const gx = r * Math.sin(ph) * Math.cos(th) * 1.2;
      const gy = r * Math.cos(ph) * 0.7;
      const gz = r * Math.sin(ph) * Math.sin(th) * 1.1;
      const gm = new THREE.SpriteMaterial({
        map: virgoTex,
        color: i % 4 === 0 ? 0xffe2c0 : i % 3 === 0 ? 0xbcd4ff : 0xffffff,
        transparent: true,
        opacity: 0.55 + vRand() * 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        rotation: vRand() * Math.PI * 2,
      });
      const sp = new THREE.Sprite(gm);
      const sz = 1.6 + Math.pow(vRand(), 1.6) * 4.2;
      sp.scale.set(sz * 1.5, sz, 1);
      sp.position.set(gx, gy, gz);
      virgo.add(sp);
    }
    const virgoLabel = makeLabelSprite('خوشهٔ کهکشانی سنبله — ≈۵۴ میلیون سال نوری', { color: '#ffe2a0', worldHeight: 2.5 });
    virgoLabel.position.set(0, 16, 0);
    virgo.add(virgoLabel);

    // پیکان حرکت گروه محلی به سوی خوشهٔ سنبله
    const dirToCluster = new THREE.Vector3(-24, 7, -27).sub(new THREE.Vector3(-4, 0, 0)).normalize();
    const arrow = new THREE.ArrowHelper(dirToCluster, new THREE.Vector3(-14, 2.5, -6), 9, 0xffb347, 1.8, 1.0);
    clusterGroup.add(arrow);
    const driftLabel = makeLabelSprite('حرکت گروه محلی به سوی خوشهٔ سنبله (≈ ۶۰۰ کیلومتر بر ثانیه)', { color: '#ffcf8a', worldHeight: 2.1 });
    driftLabel.position.set(-8, 6.0, -14);
    clusterGroup.add(driftLabel);

    // پیکان نزدیک‌شدن آندرومدا
    const approachArrow = new THREE.ArrowHelper(new THREE.Vector3(-1, -0.05, 0.65).normalize(), new THREE.Vector3(9.5, 0.3, -3.2), 4.2, 0xff8a6b, 1.1, 0.7);
    local.add(approachArrow);
    const approachLabel = makeLabelSprite('نزدیک‌شدن آندرومدا (≈ ۱۱۰ کیلومتر بر ثانیه)', { color: '#ffbe9c', worldHeight: 1.9 });
    approachLabel.position.set(9.0, -10.5, -2.6);
    local.add(approachLabel);

    clus.local = local;
    clus.mw = mw;
    clus.andromeda = andromeda;
    clus.tri = tri;
    clus.cluster = clusterGroup;
    clus.t = 0;
    clus.andStart = new THREE.Vector3(8.0, 0.5, -3.4);
    clus.andEnd = new THREE.Vector3(-0.6, 0.25, 0.8);
  }

  /* ============================================================
     مدیریت نماها
  ============================================================ */
  const groups = {
    rotation: rotationGroup,
    revolution: revolutionGroup,
    precession: precessionGroup,
    nutation: nutationGroup,
    galaxy: galaxyGroup,
    cluster: clusterGroup,
  };

  function viewFor(mode) {
    const a = Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
    const p = a >= 1.25 ? 1 : clamp(0.92 / a, 1.05, 2.25);
    switch (mode) {
      case 'rotation':
        return { target: [0, 0.35, 0], theta: 0.58, phi: 1.14, radius: 11.4 * p, min: 4.6, max: 40 };
      case 'revolution':
        return { target: [0, 0, -0.5], theta: 0.6, phi: 0.98, radius: 34 * p, min: 9, max: 120 };
      case 'precession':
        return { target: [0, 1.9, 0], theta: 0.55, phi: 1.08, radius: 15.5 * p, min: 5, max: 64 };
      case 'nutation':
        return { target: [0, 1.7, 0], theta: 0.5, phi: 1.05, radius: 14.2 * p, min: 4.5, max: 60 };
      case 'galaxy':
        return { target: [0, 0, 0], theta: 0.55, phi: 0.86, radius: 56 * p, min: 22, max: 170 };
      case 'cluster':
        return { target: [-10, 5, -13], theta: 0.35, phi: 0.95, radius: 72 * p, min: 20, max: 190 };
      default:
        return { target: [0, 0, 0], theta: 0.55, phi: 1.0, radius: 12, min: 4, max: 60 };
    }
  }

  const state = {
    mode: 'rotation',
    playing: true,
    speed: 1,
    time: 0,
    spin: 0,
    revDeg: 90,
    lastSeason: 'summer',
    precAngle: 0,
    nutPhase: 0,
    nutPrec: 0,
    galaxyAngle: 1.15,
    clusterT: 0,
  };

  function applyMode(mode, immediate = false) {
    const next = groups[mode] ? mode : 'rotation';
    state.mode = next;
    Object.entries(groups).forEach(([id, g]) => {
      g.visible = id === next;
    });
    const spaceMode = next === 'galaxy' || next === 'cluster';
    milky.group.visible = !spaceMode;
    skyGroup.visible = next !== 'galaxy';
    skybox.visible = next !== 'galaxy';
    if (next === 'cluster') skybox.visible = true;
    const v = viewFor(next);
    orbit.minRadius = v.min;
    orbit.maxRadius = v.max;
    orbit.set({ theta: v.theta, phi: v.phi, radius: v.radius, target: v.target, immediate });
    if (next === 'cluster') {
      state.clusterT = 0;
      clusterGroup.position.set(0, 0, 0);
    }
    if (callbacks.onViewChange) callbacks.onViewChange();
    if (!immediate && sounds.modeSwitch) sounds.modeSwitch();
  }

  // اعمال اولیهٔ مدار انتقالی
  rev.apply(state.revDeg);

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const sp = state.playing ? state.speed : 0;
    const ds = dt * sp;
    state.time += ds;

    if (state.mode === 'rotation') {
      state.spin += ds * 0.52;
      const ud = rotationGroup.userData;
      ud.earth.spin.rotation.y = state.spin;
      ud.earth.cloudMesh.rotation.y = state.spin * 0.08;
      // خورشید ثابت است و زمین روشن/تاریک می‌چرخد
      updateEarthSunDir(ud.earth, SUN_ROT_POS, new THREE.Vector3(0, 0, 0));
      ud.arc.rotation.z = Math.sin(state.time * 1.6) * 0.03;
      ud.sun.mat.uniforms.uTime.value = state.time;
    } else if (state.mode === 'revolution') {
      if (state.playing) {
        state.revDeg = (state.revDeg + dt * state.speed * 20) % 360;
        rev.apply(state.revDeg);
        const near = seasonForOrbitDeg(state.revDeg);
        if (near.id !== state.lastSeason) {
          state.lastSeason = near.id;
          if (callbacks.onSeason) callbacks.onSeason(near.id);
        }
      }
      state.spin += ds * 0.9;
      rev.earth.spin.rotation.y = state.spin;
      rev.earth.cloudMesh.rotation.y = state.spin * 0.08;
      rev.sun.mat.uniforms.uTime.value = state.time;
    } else if (state.mode === 'precession') {
      state.precAngle += ds * 0.28;
      prec.precGroup.rotation.y = state.precAngle;
      state.spin += ds * 0.55;
      prec.earth.spin.rotation.y = state.spin;
      prec.earth.cloudMesh.rotation.y = state.spin * 0.08;
      const pulse = 1 + Math.sin(state.time * 3) * 0.08;
      prec.tip.scale.setScalar(1.35 * pulse);
      updateEarthSunDir(prec.earth, new THREE.Vector3(10, 2, 4), new THREE.Vector3(0, 0, 0));
    } else if (state.mode === 'nutation') {
      state.nutPrec += ds * 0.12;
      state.nutPhase += ds * 1.45;
      state.spin += ds * 0.5;
      nut.precGroup.rotation.y = state.nutPrec;
      nut.tilt.rotation.x = -(TILT + nut.amp * Math.sin(state.nutPhase));
      nut.earth.spin.rotation.y = state.spin;
      nut.earth.cloudMesh.rotation.y = state.spin * 0.08;
      nut.moonOrbit.rotation.y = state.nutPhase * 0.8;
      updateEarthSunDir(nut.earth, new THREE.Vector3(9, 1.5, 5), new THREE.Vector3(0, 0, 0));
    } else if (state.mode === 'galaxy') {
      state.galaxyAngle += ds * 0.26;
      const a = state.galaxyAngle;
      const sx = Math.cos(a) * gal.sunR;
      const sz = Math.sin(a) * gal.sunR;
      gal.sunMarker.position.set(sx, 0.16, sz);
      const arr = gal.trailArr;
      for (let i = 0; i < gal.trailLen; i++) {
        const aa = a - (i / (gal.trailLen - 1)) * 0.55;
        arr[i * 3] = Math.cos(aa) * gal.sunR;
        arr[i * 3 + 1] = 0.14;
        arr[i * 3 + 2] = Math.sin(aa) * gal.sunR;
      }
      gal.trail.geometry.attributes.position.needsUpdate = true;
      gal.galaxy.group.rotation.y += dt * sp * 0.012;
      if (gal.plane) gal.plane.rotation.z += dt * sp * 0.012;
      gal.sunMarker.children[1].material.opacity = 0.85 + Math.sin(state.time * 3.2) * 0.1;
      gal.trail.material.opacity = 0.3 + Math.sin(state.time * 1.5) * 0.05;
    } else if (state.mode === 'cluster') {
      state.clusterT += ds;
      const k = 1 - Math.exp(-state.clusterT * 0.022);
      clus.andromeda.group.position.lerpVectors(clus.andStart, clus.andEnd, k);
      clus.andromeda.group.rotation.z += dt * sp * 0.02;
      clus.mw.sprite.material.rotation += dt * sp * 0.025;
      clus.tri.sprite.material.rotation += dt * sp * 0.04;
      clus.andromeda.sprite.material.rotation += dt * sp * 0.018;
      // کشیده‌شدن آرام گروه محلی به سوی خوشهٔ سنبله
      const driftK = 1 - Math.exp(-state.clusterT * 0.007);
      clus.local.position.set(-0.1 * driftK * 12, 0.02 * driftK * 12, -0.065 * driftK * 12);
    }

    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    if (fxPass) fxPass.uniforms.uTime.value = state.time;
    if (state.mode === 'rotation') {
      lensFlare.update(camera, SUN_ROT_POS, 0.62 + Math.sin(state.time * 1.1) * 0.04);
    } else if (state.mode === 'revolution') {
      lensFlare.update(camera, new THREE.Vector3(0, 0, 0), 0.72 + Math.sin(state.time * 1.1) * 0.04);
    } else {
      lensFlare.update(camera, new THREE.Vector3(0, 0, 0), 0);
    }
    if (state.mode !== 'galaxy') skybox.rotation.y += dt * 0.002;
    orbit.update(dt);
    composer.render();
    raf = requestAnimationFrame(animate);
    hudClock += dt;
    if (hudClock > 0.25) {
      hudClock = 0;
      if (callbacks.onViewChange) callbacks.onViewChange();
    }
  }
  raf = requestAnimationFrame(animate);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    const fov = camera.aspect < 0.92 ? 64 : 42;
    if (Math.abs(camera.fov - fov) > 0.1) camera.fov = fov;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const v = viewFor(state.mode);
    const near = Math.abs(orbit.desired.radius - v.radius) < v.radius * 0.35;
    orbit.minRadius = v.min;
    orbit.maxRadius = v.max;
    if (near) orbit.set({ radius: v.radius });
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  applyMode('rotation', true);
  // زمان لازم برای ظاهر شدن صحنه پس از اولین فریم
  updateEarthSunDir(rotationGroup.userData.earth, new THREE.Vector3(-7.6, 1.15, -1.4), new THREE.Vector3(0, 0, 0));

  return {
    setMode(mode) {
      if (!groups[mode] || mode === state.mode) return;
      applyMode(mode, false);
    },
    setPlaying(v) {
      state.playing = !!v;
    },
    setSpeed(v) {
      state.speed = clamp(Number(v) || 1, 0.25, 3);
    },
    setSeason(id) {
      const s = SEASON_BY_ID[id];
      if (!s) return;
      state.revDeg = s.orbitDeg;
      state.lastSeason = s.id;
      rev.apply(state.revDeg);
    },
    resetView() {
      const v = viewFor(state.mode);
      orbit.set({ theta: v.theta, phi: v.phi, radius: v.radius, target: v.target });
    },
    getState() {
      return {
        mode: state.mode,
        playing: state.playing,
        speed: state.speed,
        revDeg: state.revDeg,
        season: state.lastSeason,
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      orbit.dispose();
      localTextures.forEach((t) => t && t.dispose && t.dispose());
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
