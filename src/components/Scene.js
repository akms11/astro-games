// صحنه سه‌بعدی: خورشید در کانون بیضی، مدار زمین، حلقه دایرةالبروج
// و صورت‌های فلکی سه‌بعدی (نقطه و خط)

import * as THREE from 'three';
import {
  ORBIT_RADIUS, RING_RADIUS, AXIAL_TILT, degToRad,
  earthPosition, zodiacSlotPosition, SEASONAL_THETAS
} from '../utils/math.js';
import { CONSTELLATIONS } from '../data/constellations.js';
import { ZODIACS, SEASONAL_POINTS } from '../data/zodiacs.js';

const SLOT_FIGURE_SIZE = 1.9;

export function createScene(container, callbacks = {}) {
  // ====== پایه ======
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0e27, 0.008);

  const camera = new THREE.PerspectiveCamera(
    50,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.1, 1000
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);
  renderer.domElement.classList.add('scene-canvas');

  // ====== ستاره‌ها ======
  const starCount = 1600;
  const starsGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  const starColor = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 80 + Math.random() * 120;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) * 0.5;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c = 0.5 + Math.random() * 0.5;
    const tint = Math.random();
    starColor[i * 3] = tint > 0.85 ? c * 0.8 : c;
    starColor[i * 3 + 1] = c;
    starColor[i * 3 + 2] = tint < 0.15 ? c * 0.85 : c;
  }
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starsGeo.setAttribute('color', new THREE.BufferAttribute(starColor, 3));
  const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({
    size: 0.4, vertexColors: true, transparent: true, opacity: 0.9, sizeAttenuation: true
  }));
  scene.add(stars);

  // ====== نور ======
  scene.add(new THREE.AmbientLight(0x4f5a8f, 0.6));
  const sunLight = new THREE.PointLight(0xffd86b, 2.4, 80, 1.1);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x556699, 0.35);
  fillLight.position.set(-6, 10, 6);
  scene.add(fillLight);

  // ====== خورشید (در مبدأ = کانون بیضی) ======
  const glowTex = createGlowTexture();
  const sunGroup = new THREE.Group();
  scene.add(sunGroup);

  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 48, 48),
    new THREE.MeshBasicMaterial({ color: 0xffe27a })
  );
  sunGroup.add(sunCore);

  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffd86b, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  sunGlow.scale.set(4.6, 4.6, 1);
  sunGroup.add(sunGlow);

  const sunGlow2 = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffb347, transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  sunGlow2.scale.set(7.6, 7.6, 1);
  sunGroup.add(sunGlow2);

  // ====== مدار دایره‌ای زمین ======
  const orbitGroup = new THREE.Group();
  scene.add(orbitGroup);

  const orbitPoints = [];
  const segs = 256;
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    orbitPoints.push(new THREE.Vector3(
      ORBIT_RADIUS * Math.cos(t), 0, ORBIT_RADIUS * Math.sin(t)
    ));
  }
  const orbitLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(orbitPoints),
    new THREE.LineBasicMaterial({ color: 0x89cfff, transparent: true, opacity: 0.75 })
  );
  orbitGroup.add(orbitLine);

  // فلش‌های جهت حرکت (مماس دایره) - مخروط‌های سه‌بعدی برجسته‌تر
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x89cfff, transparent: true, opacity: 0.7 });
  const arrowGeo = new THREE.ConeGeometry(0.12, 0.36, 8);
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2 + 0.12;
    const x = ORBIT_RADIUS * Math.cos(t);
    const z = ORBIT_RADIUS * Math.sin(t);
    const tangent = new THREE.Vector3(-Math.sin(t), 0, Math.cos(t)).normalize();
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.position.set(x, 0.04, z);
    arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    orbitGroup.add(arrow);
  }

  // نقاط میانی مدار برای تاکید بر مسیر
  const midDotsGeo = [];
  for (let i = 0; i < 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    midDotsGeo.push(new THREE.Vector3(ORBIT_RADIUS * Math.cos(t), 0, ORBIT_RADIUS * Math.sin(t)));
  }
  const midDotsMat = new THREE.PointsMaterial({
    color: 0x89cfff, size: 0.06, transparent: true, opacity: 0.5, sizeAttenuation: true
  });
  orbitGroup.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(midDotsGeo), midDotsMat));

  // ====== حلقه دایرةالبروج (مرکز: خورشید) ======
  const ringGroup = new THREE.Group();
  scene.add(ringGroup);

  // توروس نازک برای حلقه (سه‌بعدی)
  const ringTorus = new THREE.Mesh(
    new THREE.TorusGeometry(RING_RADIUS, 0.05, 12, 96),
    new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.45 })
  );
  ringTorus.rotation.x = Math.PI / 2;
  ringGroup.add(ringTorus);

  // خط داخلی نازک‌تر
  const ringPts = [];
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(RING_RADIUS * Math.cos(a), 0, RING_RADIUS * Math.sin(a)));
  }
  const ringLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(ringPts),
    new THREE.LineBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.35 })
  );
  ringGroup.add(ringLine);

  // خطوط تقسیم ۱۲ بخش ۳۰ درجه‌ای
  for (let i = 0; i < 12; i++) {
    const a = degToRad(i * 30);
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3((RING_RADIUS - 0.55) * Math.cos(a), 0, (RING_RADIUS - 0.55) * Math.sin(a)),
      new THREE.Vector3((RING_RADIUS + 0.55) * Math.cos(a), 0, (RING_RADIUS + 0.55) * Math.sin(a))
    ]);
    ringGroup.add(new THREE.Line(g, new THREE.LineBasicMaterial({
      color: 0xffd86b, transparent: true, opacity: 0.4
    })));
  }

  // ====== جایگاه‌های دوازده‌گانه (سه‌بعدی) ======
  const slotGroups = [];
  const slotHitMeshes = [];

  function buildEmptySlotVisual() {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineDashedMaterial({
      color: 0x8b9ac4, dashSize: 0.1, gapSize: 0.08, transparent: true, opacity: 0.55
    });
    const line = new THREE.Line(geo, mat);
    line.computeLineDistances();
    return line;
  }

  // استوانه حجمی بین دو نقطه (خط سه‌بعدی صورت فلکی)
  function tubeBetween(p1, p2, radius, material) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1, true);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  // صورت فلکی سه‌بعدی: در صفحه دایرةالبروج، با خطوط حجمی و کره‌های ستاره
  function buildConstellation3D(zodiac) {
    const c = CONSTELLATIONS[zodiac.id];
    const group = new THREE.Group();
    const s = SLOT_FIGURE_SIZE;
    const color = new THREE.Color(zodiac.color);

    const lineMat = new THREE.MeshBasicMaterial({ color });
    const dotGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const toWorld = (p) => new THREE.Vector3(
      (p[0] - 0.5) * s,
      0.06,
      -(p[1] - 0.5) * s
    );

    c.lines.forEach(([a, b]) => {
      group.add(tubeBetween(toWorld(c.points[a]), toWorld(c.points[b]), 0.034, lineMat));
    });
    c.points.forEach((p) => {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.position.copy(toWorld(p));
      dot.position.y = 0.09;
      group.add(dot);
    });

    // هاله رنگی ملایم زیر شکل (روی صفحه دایرةالبروج)
    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 40),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.01;
    group.add(halo);

    return group;
  }

  ZODIACS.forEach((z) => {
    const lamRad = degToRad(z.startDeg);
    const pos = zodiacSlotPosition(z.startDeg);
    const g = new THREE.Group();
    g.position.set(pos.x, 0.02, pos.y);
    // «بالا»ی شکل صورت فلکی به سمت بیرون حلقه اشاره می‌کند
    g.rotation.y = -lamRad - Math.PI / 2;

    const emptyVisual = buildEmptySlotVisual();
    g.add(emptyVisual);

    const fillGroup = new THREE.Group();
    g.add(fillGroup);

    const hit = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 16),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    hit.rotation.x = -Math.PI / 2;
    hit.position.y = 0.05;
    g.add(hit);
    slotHitMeshes.push(hit);

    g.userData = {
      kind: 'slot',
      zodiacId: z.id,
      sunDeg: z.startDeg,
      color: z.color,
      emptyVisual,
      fillGroup,
      placedId: null
    };
    scene.add(g);
    slotGroups.push(g);
  });

  // ====== نشانگرهای چهار نقطه فصلی (ستاره چهارپر سه‌بعدی) ======
  const seasonalGroups = [];
  const seasonalHitMeshes = [];

  SEASONAL_POINTS.forEach((p) => {
    const theta = SEASONAL_THETAS[p.id];
    const ep = earthPosition(theta);
    const grp = new THREE.Group();
    grp.position.set(ep.x, 0, ep.y);

    // هسته مرکزی - کره درخشان
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    core.position.y = 0.18;
    grp.add(core);

    // ستاره چهارپر سه‌بعدی (دو هرم چسبیده)
    const starColor = new THREE.Color(p.color);
    const upperPyramid = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.42, 4),
      new THREE.MeshBasicMaterial({ color: starColor, transparent: true, opacity: 0.92 })
    );
    upperPyramid.position.y = 0.36;
    upperPyramid.rotation.y = Math.PI / 4;
    grp.add(upperPyramid);

    const lowerPyramid = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.42, 4),
      new THREE.MeshBasicMaterial({ color: starColor, transparent: true, opacity: 0.92 })
    );
    lowerPyramid.position.y = 0.0;
    lowerPyramid.rotation.x = Math.PI;
    lowerPyramid.rotation.y = Math.PI / 4;
    grp.add(lowerPyramid);

    // هاله رنگی
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: starColor, transparent: true,
      opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.set(1.5, 1.5, 1);
    halo.position.y = 0.18;
    grp.add(halo);

    // ستون نورانی از نشانگر به بالا
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.04, 1.8, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: starColor, transparent: true, opacity: 0.4,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    beam.position.y = 1.0;
    grp.add(beam);

    // حلقه پایه روی صفحه مدار
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: starColor, transparent: true, opacity: 0.7,
        side: THREE.DoubleSide, depthWrite: false
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.02;
    grp.add(baseRing);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 8, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 0.2;
    hit.userData = { kind: 'seasonal', id: p.id };
    grp.add(hit);
    seasonalHitMeshes.push(hit);

    grp.userData = { kind: 'seasonal', id: p.id, halo, upperPyramid, lowerPyramid, core, beam, baseRing };
    scene.add(grp);
    seasonalGroups.push(grp);
  });

  // ====== زمین ======
  const earthSystem = new THREE.Group();
  scene.add(earthSystem);

  // گروه شیب محور: جهت محور در فضا ثابت می‌ماند
  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.x = AXIAL_TILT;   // محور به سمت +Z (طول دایرةالبروجی ۹۰ درجه) متمایل است
  earthSystem.add(tiltGroup);

  const earthTexture = createEarthTexture();
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 48, 48),
    new THREE.MeshPhongMaterial({
      map: earthTexture,
      shininess: 22,
      specular: new THREE.Color(0x222244)
    })
  );
  tiltGroup.add(earthMesh);

  const axisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 1.55, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb066 })
  );
  tiltGroup.add(axisMesh);

  // هاله محور برای وضوح بیشتر
  const axisGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.55, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffa268, transparent: true, opacity: 0.25 })
  );
  tiltGroup.add(axisGlow);

  const northPole = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff5050 })
  );
  northPole.position.set(0, 0.78, 0);
  tiltGroup.add(northPole);

  // ====== خط تابش نور خورشید ======
  const sunRayGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)
  ]);
  const sunRay = new THREE.Line(sunRayGeo, new THREE.LineDashedMaterial({
    color: 0xffd86b, dashSize: 0.16, gapSize: 0.11, transparent: true, opacity: 0.65
  }));
  scene.add(sunRay);

  // ====== کنترل دوربین ======
  const state = {
    theta: 180,             // شروع از اعتدال بهاری (خورشید در پس‌زمینه برج حمل)
    paused: true,
    speed: 1,
    targetTheta: null,
    hoverSunDeg: null,
    zoom: 1,
    camTheta: 0,
    camPhi: 1.05            // زاویه دید کمی بالاتر برای دیده شدن برچسب‌های پایین
  };

  function updateCamera() {
    const aspect = camera.aspect;
    const aspectFactor = Math.max(1, 1.55 / Math.max(0.3, aspect));
    const radius = 24 * state.zoom * aspectFactor;
    camera.position.set(
      radius * Math.sin(state.camPhi) * Math.sin(state.camTheta),
      radius * Math.cos(state.camPhi),
      radius * Math.sin(state.camPhi) * Math.cos(state.camTheta)
    );
    camera.lookAt(0, 0, 0);
  }
  updateCamera();

  let isDragging = false;
  let lastPointer = { x: 0, y: 0 };
  let downPos = null;
  let movedFar = false;

  function onPointerDown(e) {
    if (e.target !== renderer.domElement) return;
    isDragging = true;
    movedFar = false;
    downPos = { x: e.clientX, y: e.clientY };
    lastPointer = { x: e.clientX, y: e.clientY };
  }
  function onPointerMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    if (Math.abs(e.clientX - downPos.x) + Math.abs(e.clientY - downPos.y) > 6) movedFar = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    state.camTheta -= dx * 0.005;
    state.camPhi -= dy * 0.005;
    state.camPhi = Math.max(0.15, Math.min(Math.PI - 0.15, state.camPhi));
    updateCamera();
    if (callbacks.onCameraChange) callbacks.onCameraChange();
  }
  function onPointerUp() { isDragging = false; }

  function onWheel(e) {
    e.preventDefault();
    state.zoom *= e.deltaY > 0 ? 1.08 : 0.92;
    state.zoom = Math.max(0.45, Math.min(2.6, state.zoom));
    updateCamera();
    if (callbacks.onCameraChange) callbacks.onCameraChange();
  }

  let lastTouchDist = null;
  function onTouchStart(e) {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      lastTouchDist = Math.hypot(dx, dy);
      isDragging = false;
    } else if (e.touches.length === 1 && e.target === renderer.domElement) {
      isDragging = true;
      movedFar = false;
      downPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  }
  function onTouchMove(e) {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (lastTouchDist) {
        state.zoom *= lastTouchDist / dist;
        state.zoom = Math.max(0.45, Math.min(2.6, state.zoom));
        updateCamera();
        if (callbacks.onCameraChange) callbacks.onCameraChange();
      }
      lastTouchDist = dist;
    } else if (e.touches.length === 1 && isDragging) {
      const dx = e.touches[0].clientX - lastPointer.x;
      const dy = e.touches[0].clientY - lastPointer.y;
      if (Math.abs(e.touches[0].clientX - downPos.x) + Math.abs(e.touches[0].clientY - downPos.y) > 6) movedFar = true;
      lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      state.camTheta -= dx * 0.005;
      state.camPhi -= dy * 0.005;
      state.camPhi = Math.max(0.15, Math.min(Math.PI - 0.15, state.camPhi));
      updateCamera();
      if (callbacks.onCameraChange) callbacks.onCameraChange();
    }
  }
  function onTouchEnd() { isDragging = false; lastTouchDist = null; }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
  renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: true });
  renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });
  renderer.domElement.addEventListener('touchend', onTouchEnd);

  // ====== کلیک روی اجزای سه‌بعدی ======
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function onClick(e) {
    if (e.target !== renderer.domElement) return;
    if (movedFar) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...slotHitMeshes, ...seasonalHitMeshes], false);
    if (hits.length === 0) return;
    const obj = hits[0].object;
    if (obj.userData.kind === 'seasonal') {
      if (callbacks.onSeasonalClick) callbacks.onSeasonalClick(obj.userData.id);
    } else {
      const ud = obj.parent.userData;
      if (ud.kind === 'slot' && ud.placedId && callbacks.onSlotClick) {
        callbacks.onSlotClick(ud.placedId);
      }
    }
  }
  renderer.domElement.addEventListener('click', onClick);

  // ====== تشخیص hover روی نشانگرهای فصلی ======
  let hoverPending = false;
  function onScenePointerMove(e) {
    if (hoverPending) return;
    hoverPending = true;
    const ev = e;
    requestAnimationFrame(() => {
      hoverPending = false;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(seasonalHitMeshes, false);
      if (callbacks.onSeasonalHover) {
        callbacks.onSeasonalHover(hits.length ? hits[0].object.userData.id : null);
      }
    });
  }
  renderer.domElement.addEventListener('pointermove', onScenePointerMove);
  renderer.domElement.addEventListener('pointerleave', () => {
    if (callbacks.onSeasonalHover) callbacks.onSeasonalHover(null);
  });

  // ====== projection ======
  const tempVec = new THREE.Vector3();
  function projectPoint(worldX, worldY, worldZ) {
    tempVec.set(worldX, worldY, worldZ).project(camera);
    const w = container.clientWidth;
    const h = container.clientHeight;
    return {
      x: (tempVec.x * 0.5 + 0.5) * w,
      y: (-tempVec.y * 0.5 + 0.5) * h,
      visible: tempVec.z < 1,
      depth: tempVec.z   // NDC z: -1 نزدیک، 1 دور
    };
  }

  // ====== resize ======
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    updateCamera();
    if (callbacks.onCameraChange) callbacks.onCameraChange();
  }
  window.addEventListener('resize', onResize);
  const ro = new ResizeObserver(onResize);
  ro.observe(container);

  // ====== حلقه انیمیشن ======
  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // حرکت مداری زمین
    if (!state.paused && state.targetTheta === null) {
      state.theta = (state.theta + dt * state.speed * 10) % 360;
    }
    // انیمیشن انتقال به نقطه هدف
    if (state.targetTheta !== null) {
      let diff = state.targetTheta - state.theta;
      while (diff > 180) diff -= 360;
      while (diff < -180) diff += 360;
      const step = diff * Math.min(1, dt * 4.5);
      state.theta = (state.theta + step + 360) % 360;
      if (Math.abs(diff) < 0.4) {
        state.theta = state.targetTheta;
        state.targetTheta = null;
      }
    }

    const ep = earthPosition(state.theta);
    earthSystem.position.set(ep.x, 0, ep.y);

    // چرخش وضعی زمین (محور ثابت می‌ماند)
    earthMesh.rotation.y += dt * (state.paused ? 0.35 : 0.35 + state.speed * 0.5);

    // خط نور خورشید
    const arr = sunRayGeo.attributes.position.array;
    arr[0] = 0; arr[1] = 0; arr[2] = 0;
    arr[3] = ep.x; arr[4] = 0; arr[5] = ep.y;
    sunRayGeo.attributes.position.needsUpdate = true;
    sunRay.computeLineDistances();

    // صورت‌های فلکی: شناور شدن ملایم و هایلایت جایگاه نزدیک کارت
    const t = now * 0.001;
    for (const g of slotGroups) {
      const isHover = state.hoverSunDeg === g.userData.sunDeg && !g.userData.placedId;
      const target = isHover ? 1.3 : 1;
      const s = g.scale.x + (target - g.scale.x) * Math.min(1, dt * 10);
      g.scale.setScalar(s);
      g.userData.emptyVisual.material.color.set(isHover ? 0xffd86b : 0x8b9ac4);
      g.userData.emptyVisual.material.opacity = isHover ? 1 : 0.55;
      if (g.userData.placedId) {
        g.userData.fillGroup.position.y = Math.sin(t * 1.3 + g.userData.sunDeg * 0.05) * 0.04;
      }
    }

    // پالس هاله‌ها و چرخش ستاره‌های فصلی
    sunGlow.material.opacity = 0.78 + Math.sin(t * 1.5) * 0.12;
    sunGlow2.material.opacity = 0.32 + Math.sin(t * 0.8 + 0.5) * 0.08;
    seasonalGroups.forEach((g, i) => {
      g.userData.halo.material.opacity = 0.55 + Math.sin(t * 1.2 + i * 1.4) * 0.15;
      g.userData.upperPyramid.rotation.y = t * 0.5 + i * 0.8;
      g.userData.lowerPyramid.rotation.y = -t * 0.5 + i * 0.8;
      g.userData.baseRing.scale.setScalar(1 + Math.sin(t * 1.5 + i) * 0.08);
      g.userData.beam.material.opacity = 0.3 + Math.sin(t * 2 + i) * 0.15;
    });

    stars.rotation.y += dt * 0.004;

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  // ====== API ======
  return {
    state,
    setPaused(v) { state.paused = !!v; },
    setSpeed(v) { state.speed = Math.max(0.1, Math.min(5, v)); },
    setEarthToTheta(deg) {
      state.targetTheta = ((deg % 360) + 360) % 360;
      state.paused = true;
    },
    getEarthTheta() { return state.theta; },
    getSunLongitude() {
      const p = earthPosition(state.theta);
      let lam = Math.atan2(-p.y, -p.x) * 180 / Math.PI;
      lam = lam % 360;
      return lam < 0 ? lam + 360 : lam;
    },
    setHoverSlot(deg) { state.hoverSunDeg = deg; },
    setPlacedZodiacs(map) {
      for (const g of slotGroups) {
        const ud = g.userData;
        let id = null;
        for (const k of Object.keys(map)) {
          if (map[k] === ud.sunDeg) { id = k; break; }
        }
        if (id !== ud.placedId) {
          // پاک‌سازی
          while (ud.fillGroup.children.length) {
            const ch = ud.fillGroup.children.pop();
            ud.fillGroup.remove(ch);
          }
          if (id) {
            const z = ZODIACS.find(zz => zz.id === id);
            if (z) ud.fillGroup.add(buildConstellation3D(z));
          }
          ud.placedId = id;
          ud.emptyVisual.visible = !id;
        }
      }
    },
    getSlotScreenPositions() {
      const camDirXZ = new THREE.Vector3(camera.position.x, 0, camera.position.z).normalize();
      return slotGroups.map(g => {
        const p = projectPoint(g.position.x, g.position.y, g.position.z);
        const slotDirXZ = new THREE.Vector3(g.position.x, 0, g.position.z).normalize();
        const facing = slotDirXZ.dot(camDirXZ); // +1 نزدیک، -1 دور
        return { sunDeg: g.userData.sunDeg, x: p.x, y: p.y, visible: p.visible, depth: facing };
      });
    },
    getSeasonalScreenPositions() {
      const camDirXZ = new THREE.Vector3(camera.position.x, 0, camera.position.z).normalize();
      return seasonalGroups.map(g => {
        const p = projectPoint(g.position.x, g.position.y, g.position.z);
        const sDirXZ = new THREE.Vector3(g.position.x, 0, g.position.z).normalize();
        const facing = sDirXZ.dot(camDirXZ);
        return { id: g.userData.id, x: p.x, y: p.y, visible: p.visible, depth: facing };
      });
    },
    dispose() {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      renderer.domElement.removeEventListener('touchmove', onTouchMove);
      renderer.domElement.removeEventListener('touchend', onTouchEnd);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  };
}

// ====== بافت زمین ======
function createEarthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0e3a72');
  grad.addColorStop(0.5, '#1e64a8');
  grad.addColorStop(1, '#0e3a72');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.fillStyle = '#3a7d44';
  drawBlob(ctx, 540, 140, 220, 80, 0.6);
  drawBlob(ctx, 560, 260, 110, 160, 0.55);
  drawBlob(ctx, 200, 150, 160, 100, 0.55);
  drawBlob(ctx, 280, 320, 90, 130, 0.55);
  drawBlob(ctx, 800, 340, 120, 60, 0.55);
  drawBlob(ctx, 380, 80, 60, 40, 0.4);

  ctx.fillStyle = 'rgba(150, 110, 70, 0.35)';
  drawBlob(ctx, 600, 220, 80, 30, 0.3);
  drawBlob(ctx, 250, 200, 70, 25, 0.3);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(0, 0, 1024, 25);
  ctx.fillRect(0, 487, 1024, 25);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    const r = 15 + Math.random() * 35;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawBlob(ctx, cx, cy, w, h) {
  ctx.beginPath();
  const points = 18;
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = 0.7 + Math.random() * 0.6;
    const x = cx + Math.cos(a) * w * r * 0.5;
    const y = cy + Math.sin(a) * h * r * 0.5;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(255, 220, 130, 0.85)');
  grad.addColorStop(0.45, 'rgba(255, 150, 60, 0.3)');
  grad.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}
