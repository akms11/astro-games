// صحنه سه‌بعدی «راز فازهای ماه»: خورشید، زمین، ماه روی مدار با نورپردازی واقعی،
// جایگاه‌های هشت‌گانه و کشیدن ماه با ماوس یا انگشت روی مدار

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createSunGlow,
  createEarthMaterial,
  createAtmosphereMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  projectToScreen,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeMoonTexture,
  makeHaloTexture,
  makeGlowTexture,
  makeSkyboxTexture,
} from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, shortestAngleDelta, degToRad } from '../../utils/math.js';
import {
  ORBIT_R,
  MOON_RADIUS,
  EARTH_RADIUS,
  SUN_POS,
  SUN_RADIUS,
  PHASES,
  normDeg,
} from './moonData.js';

const TAU = Math.PI * 2;

export function createMoonScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 900);
  const renderer = createRenderer(container);
  const { composer, bloom } = createComposer(renderer, scene, camera, {
    strength: 0.46,
    radius: 0.5,
    threshold: 0.86,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  function fitRadius(aspect) {
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const a = Math.max(0.45, aspect || 1);
    // عرض صحنه از خورشید تا لبهٔ راست مدار ماه حدود ۱۳ واحد است
    return Math.max(14.2, 13.2 / (tanHalf * a));
  }
  const initialRadius = fitRadius(container.clientWidth / Math.max(1, container.clientHeight));
  let defaultRadius = initialRadius;
  const DEFAULT_THETA = 0;
  const DEFAULT_PHI = 0.72;
  const VIEW_TARGET = [-1.75, 0, -0.1];

  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: DEFAULT_THETA,
    phi: DEFAULT_PHI,
    radius: initialRadius,
    target: VIEW_TARGET,
    minPhi: 0.14,
    maxPhi: 1.3,
    minRadius: 7,
    maxRadius: 30,
    damping: 7,
    rotateSpeed: 0.005,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  /* ---------- بافت‌ها و آسمان ---------- */
  const halo = makeHaloTexture(256);
  const glow = makeGlowTexture(128);
  const earthTex = makeEarthTextures();
  const moonTex = makeMoonTexture();

  const skybox = createSkybox(makeSkyboxTexture(), 430);
  scene.add(skybox);
  const lensFlare = createLensFlare({ color: 0xffe2b4, intensity: 1, size: 0.84, ghosts: 4 });
  scene.add(lensFlare.group);
  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const field = createStarfield({ count: 1800, rMin: 150, rMax: 300, size: 2.0, opacity: 0.9, seed: 43 });
  skyGroup.add(field.points);
  const milky = createMilkyWay({ count: 2200, rMin: 180, rMax: 320, size: 1.6, opacity: 0.45, seed: 47, tilt: [0.9, 0.25, 0.6] });
  skyGroup.add(milky.group);
  const nebula = createNebula({ textures: { halo }, radius: 260, seed: 13 });
  skyGroup.add(nebula);

  /* ---------- نورها ---------- */
  scene.add(new THREE.AmbientLight(0x6f84c4, 0.17));
  const sunPos = new THREE.Vector3(...SUN_POS);
  const sunLight = new THREE.PointLight(0xfff2dc, 3.1, 0, 0);
  sunLight.position.copy(sunPos);
  scene.add(sunLight);

  /* ---------- خورشید ---------- */
  const sunMat = createSunMaterial({ intensity: 1.15, speed: 0.8 });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(SUN_RADIUS, 48, 36), sunMat);
  sunMesh.position.copy(sunPos);
  scene.add(sunMesh);
  const sunGlow = createSunGlow({ halo, opacity: 0.72 });
  sunGlow.scale.setScalar(0.62);
  sunGlow.position.copy(sunPos);
  scene.add(sunGlow);

  /* ---------- زمین ---------- */
  const sunDirection = sunPos.clone().normalize();
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    normalMap: earthTex.normalMap,
    normalScale: 0.75,
    sunDirection: [sunDirection.x, sunDirection.y, sunDirection.z],
    nightBoost: 1.3,
  });
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS, 64, 64), earthMat);
  scene.add(earthMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.8);
  atmoMat.uniforms.uSunDir.value.copy(sunDirection);
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_RADIUS * 1.2, 40, 40), atmoMat);
  scene.add(atmoMesh);

  /* ---------- ماه ---------- */
  const moonMat = new THREE.MeshStandardMaterial({
    map: moonTex,
    roughness: 0.96,
    metalness: 0,
    emissive: 0x05070f,
    emissiveIntensity: 0.5,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(MOON_RADIUS, 48, 32), moonMat);
  scene.add(moonMesh);

  // حلقه راهنمای دور ماه
  const handleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.51, 48),
    new THREE.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  handleRing.rotation.x = -Math.PI / 2;
  scene.add(handleRing);

  /* ---------- مدار و جایگاه‌های هشت‌گانه ---------- */
  const orbitPts = [];
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * TAU;
    orbitPts.push(new THREE.Vector3(Math.cos(a) * ORBIT_R, 0.01, -Math.sin(a) * ORBIT_R));
  }
  scene.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(orbitPts),
      new THREE.LineBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0.34 })
    )
  );

  function phiToPos(phiDeg, y = 0.02, out = new THREE.Vector3()) {
    const a = degToRad(phiDeg);
    return out.set(Math.cos(a) * ORBIT_R, y, -Math.sin(a) * ORBIT_R);
  }

  const slotGroups = PHASES.map((p) => {
    const g = new THREE.Group();
    phiToPos(p.phi, 0.02, g.position);
    const isMain = p.phi % 90 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: isMain ? 0xffd27a : 0x88a8ff,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.4, 36), mat);
    ring.rotation.x = -Math.PI / 2;
    g.add(ring);
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xdfe9ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.005;
    g.add(dot);
    scene.add(g);
    return { group: g, mat, dotMat, k: 1 };
  });

  // حلقه‌های پاسخ (سبز/قرمز) و نمایش پاسخ درست
  function makeSlotRing(color, rIn, rOut) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 56), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.04;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }
  const answerRing = makeSlotRing(0x4fe0a8, 0.56, 0.68);
  const revealRing = makeSlotRing(0x4fe0a8, 0.74, 0.82);

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    curDeg: 45,
    desiredDeg: 45,
    lastEmit: 0,
    lastEmitted: 45,
    lastEmitTime: 0,
  };
  const moonPos = new THREE.Vector3();
  const hoverShadow = new THREE.Vector3();
  const slotTmp = new THREE.Vector3();

  function updateMoon(dt) {
    const k = 1 - Math.exp(-14 * Math.min(0.1, dt));
    state.curDeg += (state.desiredDeg - state.curDeg) * k;
    const a = degToRad(state.curDeg);
    moonPos.set(Math.cos(a) * ORBIT_R, 0.02, -Math.sin(a) * ORBIT_R);
    moonMesh.position.copy(moonPos);
    handleRing.position.copy(moonPos);
    handleRing.position.y = 0.025;
    moonMesh.rotation.y += dt * 0.08;
    // گزارش زاویه به رابط کاربری
    const now = performance.now();
    const norm = normDeg(state.curDeg);
    let d = Math.abs(norm - state.lastEmitted);
    if (d > 180) d = 360 - d;
    if (d > 0.08 && now - state.lastEmitTime > 45) {
      state.lastEmitted = norm;
      state.lastEmitTime = now;
      if (callbacks.onMoonAngle) callbacks.onMoonAngle(norm);
    }
  }

  /* ---------- تعامل: کشیدن ماه و کلیک روی مدار ---------- */
  const dom = renderer.domElement;
  dom.style.cursor = 'grab';
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();
  let drag = null;

  function pointerOnPlane(clientX, clientY) {
    const rect = dom.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray.intersectPlane(groundPlane, hitPoint) ? hitPoint : null;
  }

  function moonScreenDist(clientX, clientY) {
    const rect = dom.getBoundingClientRect();
    const w = container.clientWidth;
    const h = container.clientHeight;
    const p = projectToScreen(moonPos, camera, w, h);
    return Math.hypot(rect.left + p.x - clientX, rect.top + p.y - clientY);
  }

  function angleOfPoint(p) {
    return normDeg(Math.atan2(-p.z, p.x) / degToRad(1));
  }

  function setDesiredAngle(targetNorm) {
    state.desiredDeg = state.curDeg + shortestAngleDelta(state.curDeg, targetNorm);
    if (callbacks.onUserInteract) callbacks.onUserInteract();
  }

  function onPointerDownCapture(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = pointerOnPlane(e.clientX, e.clientY);
    if (!p) return;
    const r = Math.hypot(p.x, p.z);
    const nearMoon = moonScreenDist(e.clientX, e.clientY) < 52;
    const onRing = r > ORBIT_R - 1.75 && r < ORBIT_R + 1.65;
    if (!nearMoon && !onRing) return; // دوربین می‌چرخد
    orbit.enabled = false;
    drag = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
    setDesiredAngle(angleOfPoint(p));
    dom.style.cursor = 'grabbing';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) drag.moved = true;
    const p = pointerOnPlane(e.clientX, e.clientY);
    if (p) setDesiredAngle(angleOfPoint(p));
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    drag = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    dom.style.cursor = 'grab';
    orbit.enabled = true;
    // در حالت چالش، ماه روی نزدیک‌ترین جایگاه ۴۵ درجه‌ای می‌نشیند
    if (callbacks.shouldSnap && callbacks.shouldSnap()) {
      const snapped = (Math.round(normDeg(state.desiredDeg) / 45) * 45) % 360;
      state.desiredDeg = state.curDeg + shortestAngleDelta(state.curDeg, snapped);
      if (callbacks.onSnap) callbacks.onSnap(snapped);
    }
    if (!d.moved && callbacks.onMoonTap) callbacks.onMoonTap();
  }

  dom.addEventListener('pointerdown', onPointerDownCapture, true);

  // هاور: نشانگر دست روی ماه یا حلقه
  let hoverPending = false;
  function onHoverMove(e) {
    if (drag) return;
    if (hoverPending) return;
    hoverPending = true;
    const ev = e;
    requestAnimationFrame(() => {
      hoverPending = false;
      if (drag) return;
      const p = pointerOnPlane(ev.clientX, ev.clientY);
      if (!p) return;
      const r = Math.hypot(p.x, p.z);
      const near = moonScreenDist(ev.clientX, ev.clientY) < 52 || (r > ORBIT_R - 1.75 && r < ORBIT_R + 1.65);
      dom.style.cursor = near ? 'pointer' : 'grab';
    });
  }
  dom.addEventListener('pointermove', onHoverMove);

  /* ---------- تغییر اندازه ---------- */
  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const nearDefault = Math.abs(orbit.desired.radius - defaultRadius) < defaultRadius * 0.06;
    const next = fitRadius(camera.aspect);
    if (nearDefault && Math.abs(next - defaultRadius) > 0.15) {
      orbit.set({ radius: next });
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

    updateMoon(dt);
    earthMesh.rotation.y += dt * 0.1;

    // جایگاه فعال (نزدیک‌ترین به ماه)
    const k = Math.round(normDeg(state.curDeg) / 45) % 8;
    slotGroups.forEach((s, i) => {
      const active = i === k;
      const targetScale = active ? 1.22 : 1;
      s.k += (targetScale - s.k) * Math.min(1, dt * 8);
      s.group.scale.setScalar(s.k);
      const pulse = active ? 0.65 + 0.25 * Math.sin(t * 3.4) : 0.32;
      s.mat.opacity += (pulse - s.mat.opacity) * Math.min(1, dt * 8);
    });

    // حلقه‌های پاسخ
    if (answerRing.visible) {
      answerRing.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
      answerRing.material.opacity = 0.75 + Math.sin(t * 4) * 0.2;
    }
    if (revealRing.visible) {
      revealRing.scale.setScalar(1 + Math.sin(t * 3.2 + 1) * 0.08);
      revealRing.material.opacity = 0.6 + Math.sin(t * 3.2 + 1) * 0.25;
    }

    const pulse = 1 + 0.06 * Math.sin(t * 3.2);
    handleRing.scale.setScalar(pulse);
    handleRing.material.opacity = 0.55 + 0.2 * Math.sin(t * 3.2);

    // شیدرها
    sunMat.uniforms.uTime.value = t;
    field.material.uniforms.uTime.value = t;
    milky.material.uniforms.uTime.value = t;
    skyGroup.rotation.y += dt * 0.002;
    const gl = sunGlow.children;
    gl[0].material.opacity = 0.62 + Math.sin(t * 1.5) * 0.05;
    gl[1].material.opacity = 0.24 + Math.sin(t * 1.1 + 0.7) * 0.04;
    gl[2].material.opacity = 0.09 + Math.sin(t * 0.8 + 1.3) * 0.02;

    skybox.rotation.y += dt * 0.0012;
    orbit.update(dt);
    lensFlare.update(camera, sunPos, 0.54);
    composer.render();
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    setMoonAngle(deg, { immediate = false } = {}) {
      const target = normDeg(deg);
      if (immediate) {
        state.curDeg = target;
        state.desiredDeg = target;
        updateMoon(0.016);
      } else {
        state.desiredDeg = state.curDeg + shortestAngleDelta(state.curDeg, target);
      }
    },
    getMoonAngle() {
      return state.curDeg;
    },
    setAnswer({ slot, ok, correctSlot }) {
      if (slot !== undefined && slot !== null) {
        phiToPos(slot, 0.04, answerRing.position);
        answerRing.material.color.setHex(ok ? 0x4fe0a8 : 0xff6b7a);
        answerRing.visible = true;
      } else {
        answerRing.visible = false;
      }
      if (correctSlot !== undefined && correctSlot !== null) {
        phiToPos(correctSlot, 0.045, revealRing.position);
        revealRing.visible = true;
      } else {
        revealRing.visible = false;
      }
    },
    clearAnswer() {
      answerRing.visible = false;
      revealRing.visible = false;
    },
    getSlotScreens() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      return PHASES.map((p) => {
        phiToPos(p.phi, 0.02, slotTmp);
        const s = projectToScreen(slotTmp, camera, w, h);
        return { phi: p.phi, index: p.index, x: s.x, y: s.y, visible: s.visible };
      });
    },
    getBodyScreens() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      moonMesh.getWorldPosition(hoverShadow);
      const s = projectToScreen(sunPos, camera, w, h);
      const e = projectToScreen(new THREE.Vector3(0, 0, 0), camera, w, h);
      const m = projectToScreen(moonPos, camera, w, h);
      return [
        { id: 'sun', x: s.x, y: s.y, visible: s.visible },
        { id: 'earth', x: e.x, y: e.y, visible: e.visible },
        { id: 'moon', x: m.x, y: m.y, visible: m.visible },
      ];
    },
    resetView() {
      orbit.set({
        theta: orbit.theta + shortestAngleDelta(orbit.theta, DEFAULT_THETA),
        phi: DEFAULT_PHI,
        radius: defaultRadius,
        target: VIEW_TARGET,
      });
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDownCapture, true);
      dom.removeEventListener('pointermove', onHoverMove);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      orbit.dispose();
      env.dispose();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
