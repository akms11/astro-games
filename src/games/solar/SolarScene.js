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
import { BODIES, BODY_BY_ID } from './solarData.js';
import { clamp, shortestAngleDelta } from '../../utils/math.js';
import { gaussian, mulberry32 } from '../../utils/noise.js';

const TAU = Math.PI * 2;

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
    maxRadius: 95,
    damping: 5.5,
    rotateSpeed: 0.005,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  /* ---------- بافت‌ها و آسمان ---------- */
  const halo = makeHaloTexture(256);
  const glow = makeGlowTexture(128);
  const earthTex = makeEarthTextures();
  const ringTex = makeRingTexture();

  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const field = createStarfield({ count: 1700, rMin: 170, rMax: 320, size: 2.1, opacity: 0.9, seed: 31 });
  skyGroup.add(field.points);
  const milky = createMilkyWay({ count: 2200, rMin: 200, rMax: 330, size: 1.7, opacity: 0.48, seed: 37, tilt: [0.95, 0.2, 0.62] });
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

    const map = b.texture === 'earth' ? earthTex.dayMap : makePlanetTexture(b.texture);
    const mat = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.94,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(b.radius, 48, 32), mat);
    mesh.rotation.z = b.tilt || 0;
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

    // مدار
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * b.orbit, 0, Math.sin(a) * b.orbit));
    }
    const orbitMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(b.color),
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const orbitLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
    scene.add(orbitLine);
    orbitLines.push(orbitLine);

    // کره شفاف برای کلیک راحت‌تر
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(1.05, b.radius * 1.9), 12, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.userData.bodyId = b.id;
    scene.add(hit);
    hitMeshes.push(hit);

    const seed = b.startAngle !== undefined ? b.startAngle : (b.orbit * 13.7) % TAU;
    bodies[b.id] = { data: b, mesh, hit, orbitMat, orbitLine, ringMesh, angle0: seed };
  });

  /* ---------- کمربند سیارک‌ها ---------- */
  const beltCount = 950;
  const beltRand = mulberry32(77);
  const beltPos = new Float32Array(beltCount * 3);
  const beltCol = new Float32Array(beltCount * 3);
  for (let i = 0; i < beltCount; i++) {
    const r = 8.7 + beltRand() * 1.3;
    const a = beltRand() * TAU;
    beltPos[i * 3] = Math.cos(a) * r;
    beltPos[i * 3 + 1] = gaussian(beltRand) * 0.13;
    beltPos[i * 3 + 2] = Math.sin(a) * r;
    const c = 0.45 + beltRand() * 0.5;
    beltCol[i * 3] = c * 0.95;
    beltCol[i * 3 + 1] = c * 0.82;
    beltCol[i * 3 + 2] = c * 0.68;
  }
  const beltGeo = new THREE.BufferGeometry();
  beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPos, 3));
  beltGeo.setAttribute('color', new THREE.BufferAttribute(beltCol, 3));
  const beltMat = new THREE.PointsMaterial({
    size: 0.085,
    map: makeDotTexture(32),
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
    depthWrite: false,
    alphaTest: 0.04,
  });
  const belt = new THREE.Points(beltGeo, beltMat);
  scene.add(belt);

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

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    focusId: null,
    hoverId: null,
    selectedId: null,
    answer: null, // { id, ok }
  };
  const tmpV = new THREE.Vector3();
  const bodyPos = {};

  function focusRadiusFor(b) {
    if (b.id === 'sun') return Math.max(9.5, b.radius * 4.2);
    const ext = b.ring ? b.ring.outer * b.radius : b.radius;
    return Math.max(4.4, ext * 3.3 + 2.1);
  }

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
    // اگر خورشید پشت یک سیاره است، نزدیک‌ترین برخورد انتخاب شود (raycaster مرتب‌شده است)
    if (hits.length) return hits[0].object.userData.bodyId;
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

    // حرکت سیاره‌ها
    for (const id of Object.keys(bodies)) {
      const bd = bodies[id];
      const b = bd.data;
      if (b.orbit > 0) {
        const ang = bd.angle0 + t * b.speed * 0.8;
        const x = Math.cos(ang) * b.orbit;
        const z = Math.sin(ang) * b.orbit;
        bd.mesh.position.set(x, 0, z);
        bd.hit.position.set(x, 0, z);
        bd.mesh.rotation.y += dt * (b.spin || 0.2);
      } else {
        bd.mesh.rotation.y += dt * 0.04;
        bd.hit.position.set(0, 0, 0);
      }
      bodyPos[id] = bodyPos[id] || new THREE.Vector3();
      bodyPos[id].copy(bd.mesh.position);
      if (bd.orbitMat) {
        const active = id === state.focusId || id === state.selectedId || (state.answer && state.answer.id === id);
        const target = active ? 0.62 : 0.18;
        bd.orbitMat.opacity += (target - bd.orbitMat.opacity) * Math.min(1, dt * 6);
      }
    }

    // دنبال‌کردن جسم انتخاب‌شده
    if (state.focusId && bodyPos[state.focusId]) {
      orbit.setTarget(bodyPos[state.focusId]);
    }

    // نشانگرها
    const camQuat = camera.quaternion;
    const placeMarker = (marker, bodyId, color, mult, pad, speed, phase) => {
      if (!bodyId || !bodies[bodyId] || !bodyPos[bodyId]) {
        marker.visible = false;
        return;
      }
      const b = bodies[bodyId].data;
      const ext = b.ring ? b.ring.outer * b.radius : b.radius;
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
    belt.rotation.y += dt * 0.018;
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
      const b = BODY_BY_ID[id];
      if (!b) return;
      state.focusId = id;
      orbit.set({ radius: focusRadiusFor(b) });
    },
    focusOverview() {
      state.focusId = null;
      orbit.set({ radius: defaultRadius, target: VIEW_TARGET });
    },
    resetView() {
      state.focusId = null;
      orbit.set({ theta: orbit.theta + shortestAngleDelta(orbit.theta, DEFAULT_THETA), phi: DEFAULT_PHI, radius: defaultRadius, target: VIEW_TARGET });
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
      return BODIES.map((b) => {
        const p = bodyPos[b.id] || new THREE.Vector3();
        const s = projectToScreen(p, camera, w, h);
        return { id: b.id, x: s.x, y: s.y, visible: s.visible, z: s.z };
      });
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
