// صحنهٔ سه‌بعدی «گذر عطارد و ناهید»: خورشید واقع‌گرایانه، زمین، مدارهای مایل عطارد و ناهید با گره‌ها
// و دو نمای مداری (مدارها) و تلسکوپی (عبور سیاره از مقابل قرص خورشید)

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
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import { makeEarthTextures, makePlanetTexture, makeHaloTexture, makeGlowTexture } from '../../engine/textures.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp, degToRad } from '../../utils/math.js';
import { makeLabelSprite, makeGlowSprite } from '../../engine/lab3d.js';
import { SUN_ANGULAR_RADIUS_DEG, TRANSIT_PLANETS, transitGeometry, transitPosition } from './transitData.js';

const DEG = Math.PI / 180;
const SUN_R = 6.5;
const EARTH_X = 54;
const AU_SCENE = 52;
const SUN_POS = new THREE.Vector3(0, 0, 0);
const EARTH_POS = new THREE.Vector3(EARTH_X, 0, 0);

export function createTransitScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(44, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 700);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.45,
    radius: 0.5,
    threshold: 0.84,
    vignette: 0.26,
    grain: 0.02,
    chroma: 0.0008,
  });

  const aspectOf = () => Math.max(0.42, container.clientWidth / Math.max(1, container.clientHeight));
  function narrowP() {
    const a = aspectOf();
    return a >= 1.25 ? 1 : clamp(0.95 / a, 1.05, 2.2);
  }
  function updateFov() {
    const a = aspectOf();
    camera.fov = state.view === 'telescope' ? 24 : a < 0.92 ? 62 : 44;
    camera.updateProjectionMatrix();
  }
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.8,
    phi: 1.05,
    radius: 74,
    target: [22, 0, 0],
    minPhi: 0.14,
    maxPhi: 1.54,
    minRadius: 16,
    maxRadius: 200,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const earthTex = makeEarthTextures();

  /* ---------- پس‌زمینه ---------- */
  scene.add(new THREE.AmbientLight(0x7f93cc, 0.55));
  const sunLight = new THREE.PointLight(0xfff1d8, 90, 300, 1.3);
  sunLight.position.copy(SUN_POS);
  scene.add(sunLight);
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1900 * Math.max(0.5, tier.stars)),
    rMin: 140,
    rMax: 280,
    size: 1.95,
    opacity: 0.9,
    seed: 131,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(1300 * Math.max(0.5, tier.stars)),
    rMin: 160,
    rMax: 290,
    size: 1.55,
    opacity: 0.38,
    seed: 133,
    tilt: [0.95, 0.4, 0.55],
  });
  sky.add(milky.group);

  /* ---------- خورشید ---------- */
  const sunMat = createSunMaterial({ intensity: 0.92, speed: 0.85 });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 44), sunMat);
  scene.add(sunMesh);
  const sunGlow = createSunGlow({ halo: haloTex, opacity: 0.64 });
  sunGlow.scale.setScalar(SUN_R * 0.34);
  scene.add(sunGlow);
  const sunLabel = makeLabelSprite('خورشید', { color: '#ffe2a0', border: 'rgba(255,209,102,0.5)', worldHeight: 2.6 });
  sunLabel.position.set(0, SUN_R + 3.2, 0);
  scene.add(sunLabel);

  /* ---------- زمین ---------- */
  const earthGroup = new THREE.Group();
  earthGroup.position.copy(EARTH_POS);
  scene.add(earthGroup);
  const sunDirEarth = new THREE.Vector3(-1, 0, 0);
  const earthMat = createEarthMaterial({
    dayMap: earthTex.dayMap,
    nightMap: earthTex.nightMap,
    specMap: earthTex.specMap,
    sunDirection: [-1, 0, 0],
    nightBoost: 1.4,
  });
  const EARTH_R = 1.8;
  const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 48, 36), earthMat);
  earthGroup.add(earthMesh);
  const cloudMat = createCloudMaterial(earthTex.cloudMap, [-1, 0, 0], 0.86);
  const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.012, 40, 28), cloudMat);
  cloudMesh.material.depthWrite = false;
  earthGroup.add(cloudMesh);
  const atmoMat = createAtmosphereMaterial(0x4b9bff, 3.0, 1.7);
  atmoMat.uniforms.uSunDir.value.copy(sunDirEarth);
  earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.07, 36, 24), atmoMat));
  const earthLabel = makeLabelSprite('زمین', { color: '#bfe9ff', border: 'rgba(111,214,255,0.5)', worldHeight: 2.2 });
  earthLabel.position.set(EARTH_X, -EARTH_R - 2.4, 0);
  scene.add(earthLabel);
  // مدار زمین
  const earthOrbit = (() => {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * AU_SCENE, 0, Math.sin(a) * AU_SCENE));
    }
    return new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x6f9cff, transparent: true, opacity: 0.22, depthWrite: false })
    );
  })();
  scene.add(earthOrbit);
  const earthOrbitLabel = makeLabelSprite('مدار زمین', { color: '#9fc2ff', worldHeight: 2.0 });
  earthOrbitLabel.position.set(30, 0.4, 44);
  scene.add(earthOrbitLabel);

  /* ---------- سیارات درونی و مدارهای مایل (نمای مداری) ---------- */
  const orbitRoot = new THREE.Group();
  scene.add(orbitRoot);
  const planetObjs = {};
  const planColors = { mercury: 0xcfc6b8, venus: 0xf4d998 };
  ['mercury', 'venus'].forEach((id) => {
    const p = TRANSIT_PLANETS[id];
    const rAu = p.orbitAu;
    const r = rAu * AU_SCENE;
    const inc = degToRad(p.inclinationDeg);
    // مدار مایل: صفحهٔ XZ حول محور X به اندازهٔ inc چرخیده (گره‌ها روی محور X)
    const pts = [];
    for (let i = 0; i <= 180; i++) {
      const u = (i / 180) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(u) * r, -Math.sin(u) * Math.sin(inc) * r, Math.sin(u) * Math.cos(inc) * r));
    }
    const orbitLine = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: planColors[id], transparent: true, opacity: id === 'mercury' ? 0.5 : 0.45, depthWrite: false, toneMapped: false })
    );
    orbitRoot.add(orbitLine);
    // گره‌های مداری
    const nodeMat = new THREE.MeshBasicMaterial({ color: id === 'mercury' ? 0x5fe3a8 : 0xff8fd0, toneMapped: false });
    const n1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), nodeMat);
    n1.position.set(r, 0, 0);
    const n2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), nodeMat);
    n2.position.set(-r, 0, 0);
    orbitRoot.add(n1, n2);
    // سیاره
    const map = makePlanetTexture(id);
    const pr = id === 'mercury' ? 0.55 : 0.95;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(pr, 36, 26),
      new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.0, emissive: 0x0a1024, emissiveIntensity: 0.25 })
    );
    orbitRoot.add(mesh);
    const glow = makeGlowSprite(glowTex, planColors[id], pr * 5.5, 0.35);
    mesh.add(glow);
    const label = makeLabelSprite(p.fa, { color: id === 'mercury' ? '#e8e0d2' : '#ffe2a0', border: `${'#' + planColors[id].toString(16).padStart(6, '0')}88`, worldHeight: 2.0 });
    label.position.set(0, pr + 2.2, 0);
    mesh.add(label);
    planetObjs[id] = { orbitLine, mesh, label, rAu, r, inc, pr, glow };
  });
  const nodeLabel = makeLabelSprite('گرهٔ مداری', { color: '#8ff0c8', worldHeight: 1.9 });
  nodeLabel.position.set(planetObjs.mercury.r + 1.5, 1.4, 0);
  orbitRoot.add(nodeLabel);

  /* ---------- سیارهٔ نمای تلسکوپی (سیلوئت روی قرص خورشید) ---------- */
  const teleGroup = new THREE.Group();
  scene.add(teleGroup);
  const telePlanets = {};
  ['mercury', 'venus'].forEach((id) => {
    const p = TRANSIT_PLANETS[id];
    const visR = id === 'mercury' ? 0.3 : 0.62; // بزرگ‌نمایی‌شده برای دیده‌شدن
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(visR, 24, 18), new THREE.MeshBasicMaterial({ color: 0x03040a }));
    teleGroup.add(mesh);
    telePlanets[id] = { mesh, visR };
  });

  /* ---------- وضعیت ---------- */
  const state = {
    planetId: 'mercury',
    nodeOffset: 0,
    view: 'orbit',
    phase: 0.5,
    time: 0,
  };
  let geom = transitGeometry('mercury', 0);

  function applyView(immediate = false) {
    camera.fov = state.view === 'telescope' ? 24 : aspectOf() < 0.92 ? 62 : 44;
    camera.updateProjectionMatrix();
    if (state.view === 'telescope') {
      orbit.enabled = false;
      orbit.set({ target: [0, 0, 0], theta: Math.PI / 2, phi: Math.PI / 2 - 0.015, radius: EARTH_X, immediate: true });
    } else {
      orbit.enabled = true;
      const p = narrowP();
      const a = aspectOf();
      const fovTan = Math.tan((camera.fov * Math.PI) / 360);
      const need = a < 0.92 ? 50 : 46;
      const rad = clamp(need / (fovTan * Math.min(a, 1.15)), 54, 150);
      orbit.minRadius = 18;
      orbit.maxRadius = 220;
      orbit.set({ target: [22, 0, 0], theta: 0.8, phi: 1.04, radius: rad * (a < 0.92 ? 1.02 : 1), immediate });
    }
    // نمایش/پنهان‌سازی اجزای هر نما
    const tele = state.view === 'telescope';
    orbitRoot.visible = !tele;
    earthGroup.visible = !tele;
    earthOrbit.visible = !tele;
    earthLabel.visible = !tele;
    earthOrbitLabel.visible = !tele;
    sunLabel.visible = !tele;
    teleGroup.visible = tele;
    nodeLabel.visible = !tele;
    Object.values(planetObjs).forEach((o) => {
      o.mesh.visible = !tele;
      o.label.visible = !tele;
    });
    Object.entries(telePlanets).forEach(([id, o]) => {
      o.mesh.visible = tele && id === state.planetId;
    });
    if (callbacks.onViewChange) callbacks.onViewChange();
  }

  function updatePositions() {
    // نمای مداری: هر دو سیاره روی مدار مایل خودشان؛ سیارهٔ انتخاب‌شده روی لحظهٔ مقابله/گره
    const t = state.time;
    ['mercury', 'venus'].forEach((id) => {
      const o = planetObjs[id];
      const sel = id === state.planetId;
      const delta = degToRad(state.nodeOffset + (sel ? Math.sin(t * 0.45) * 5.5 : 0));
      const r = o.r;
      const x = Math.cos(delta) * r;
      const y = -Math.sin(delta) * Math.sin(o.inc) * r;
      const z = Math.sin(delta) * Math.cos(o.inc) * r;
      o.mesh.position.set(x, y, z);
      o.mesh.rotation.y = t * 0.3;
      o.orbitLine.material.opacity = sel ? 0.78 : 0.3;
      o.label.visible = state.view === 'orbit' && (sel || true);
    });
    // نمای تلسکوپی: سیاره روی قرص خورشید در جایگاه ظاهری (بر حسب شعاع خورشید)
    const tp = telePlanets[state.planetId];
    const o = planetObjs[state.planetId];
    if (tp) {
      const dist = EARTH_X - 24;
      const scale = (dist / EARTH_X) * SUN_R; // تبدیل انحراف ظاهری روی قرص به جابه‌جایی سه‌بعدی
      let ax = 0;
      let ay = 0;
      if (geom.transit) {
        const pos = transitPosition(geom, state.phase);
        if (pos) {
          ax = pos.x;
          ay = pos.y;
        }
      } else {
        const sign = geom.signedB >= 0 ? 1 : -1;
        ay = sign * (1 + o.pr / SUN_R) * (geom.bSolar > 1 ? geom.bSolar : 1.1) * (1 + (geom.bSolar > 1.4 ? 0.15 : 0));
        ax = -0.6;
      }
      // موقعیت در فاصلهٔ 24 واحد از خورشید (بین دوربین 54 و خورشید)
      tp.mesh.position.set(24, ay * scale, ax * scale);
      tp.mesh.visible = state.view === 'telescope' && state.planetId === Object.keys(telePlanets).find((k) => telePlanets[k] === tp);
    }
  }

  function refreshGeometry() {
    geom = transitGeometry(state.planetId, state.nodeOffset);
    Object.entries(telePlanets).forEach(([id, o]) => { o.mesh.visible = state.view === 'telescope' && id === state.planetId; });
    updatePositions();
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let tAcc = 0;
  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    tAcc += dt;
    state.time += dt;
    sunMat.uniforms.uTime.value = tAcc;
    sunMesh.rotation.y += dt * 0.03;
    earthMesh.rotation.y += dt * 0.12;
    cloudMesh.rotation.y += dt * 0.014;
    field.material.uniforms.uTime.value = tAcc;
    milky.material.uniforms.uTime.value = tAcc;
    if (fxPass) fxPass.uniforms.uTime.value = tAcc;
    if (state.view === 'orbit') updatePositions();
    orbit.update(dt);
    composer.render();
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    updateFov();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    applyView(false);
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  refreshGeometry();
  applyView(true);

  return {
    setPlanet(id) {
      if (!TRANSIT_PLANETS[id] || id === state.planetId) return;
      state.planetId = id;
      refreshGeometry();
    },
    setNodeOffset(deg) {
      state.nodeOffset = Math.max(0, Number(deg) || 0);
      refreshGeometry();
    },
    setViewMode(mode) {
      const next = mode === 'telescope' ? 'telescope' : 'orbit';
      if (next === state.view) return;
      state.view = next;
      applyView(false);
    },
    setPhase(t) {
      state.phase = clamp(Number(t) || 0, 0, 1);
      if (state.view === 'telescope') updatePositions();
    },
    resetView() {
      applyView(false);
    },
    getGeometry() {
      return geom;
    },
    getState() {
      return { planet: state.planetId, nodeOffset: state.nodeOffset, view: state.view, phase: state.phase };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      orbit.dispose();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
