// صحنهٔ سه‌بعدی «ساختار اجرام منظومه شمسی»: کرهٔ واقع‌گرایانه با برش سه‌بعدی و لایه‌های کلیک‌پذیر

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeMoonMaps,
  makePlanetTexture,
  makePlanetBump,
  makeRingTexture,
  makeGlowTexture,
  makeHaloTexture,
  makeSkyboxTexture,
} from '../../engine/textures.js';
import { sounds } from '../../engine/audio.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { mulberry32 } from '../../utils/noise.js';
import { makeLabelSprite, makeGlowSprite, disposeObjectTree } from '../../engine/lab3d.js';
import { WORKSHOP_BY_ID } from './workshopData.js';

const TAU = Math.PI * 2;
const BODY_R = 2.0;
const PHI_START = 0;
const PHI_LEN = Math.PI * 1.5;

/** لایه‌ای که بافت واقعی سطح روی آن قرار می‌گیرد */
const TEXTURE_LAYER = {
  sun: 'photosphere',
  moon: 'regolith',
  mercury: 'crust',
  venus: 'clouds',
  earth: 'crust',
  mars: 'crust',
  jupiter: 'atmosphere',
  saturn: 'atmosphere',
  uranus: 'atmosphere',
  neptune: 'atmosphere',
};

/** لایه‌های شفاف/هاله‌ای که با متریال نیمه‌شفاف ساخته می‌شوند */
const HAZE_LAYERS = {
  sun: ['corona', 'chromosphere'],
  mercury: ['exosphere'],
  venus: ['atmosphere'],
  earth: ['atmosphere'],
  mars: ['atmosphere'],
};

export function createWorkshopScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 400);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.52,
    radius: 0.5,
    threshold: 0.84,
    vignette: 0.32,
    grain: 0.02,
    chroma: 0.0008,
    contrast: 1.07,
    saturation: 1.12,
    sharpen: 0.34,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;
  const localTextures = [];

  const aspectOf = () => container.clientWidth / Math.max(1, container.clientHeight);
  function fitRadius() {
    const a = Math.max(0.45, aspectOf());
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const need = a < 0.95 ? 3.7 : 3.45;
    return Math.min(17, Math.max(6.6, need / (tanHalf * Math.min(a, 1))));
  }
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.42,
    phi: 0.98,
    radius: fitRadius(),
    target: [0, 0, 0],
    minPhi: 0.22,
    maxPhi: 1.48,
    minRadius: 4.2,
    maxRadius: 18,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });

  /* ---------- پس‌زمینهٔ کیهانی ---------- */
  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const skybox = createSkybox(makeSkyboxTexture(), 330);
  scene.add(skybox);
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1200 * Math.max(0.5, tier.stars)),
    rMin: 55,
    rMax: 140,
    size: 1.9,
    opacity: 0.85,
    seed: 41,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(900 * Math.max(0.5, tier.stars)),
    rMin: 70,
    rMax: 150,
    size: 1.5,
    opacity: 0.3,
    seed: 43,
    tilt: [0.95, 0.4, 0.5],
  });
  sky.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 120, seed: 17 });
  sky.add(nebula);

  /* ---------- نورپردازی ---------- */
  scene.add(new THREE.AmbientLight(0x7f93c8, 0.5));
  const keyLight = new THREE.DirectionalLight(0xfff3e2, 3.0);
  keyLight.position.set(6, 8, 5);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x5f7fff, 0.85);
  fillLight.position.set(-7, -2, -5);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0x9fc4ff, 0.6);
  rimLight.position.set(-2, 5, -8);
  scene.add(rimLight);
  const bodyLight = new THREE.PointLight(0xfff0d0, 10, 30, 1.7);
  bodyLight.position.set(3.5, 2.5, 3.5);
  scene.add(bodyLight);

  /* ---------- بافت‌ها (کش مشترک) ---------- */
  const texCache = {};
  const earthTex = makeEarthTextures();
  const moonMaps = makeMoonMaps();
  Object.values(earthTex).forEach((t) => localTextures.push(t));
  Object.values(moonMaps).forEach((t) => localTextures.push(t));
  function textureFor(id) {
    if (texCache[id]) return texCache[id];
    let tex;
    if (id === 'sun') tex = null;
    else if (id === 'moon') tex = moonMaps.map;
    else if (id === 'earth') tex = earthTex.dayMap;
    else tex = makePlanetTexture(id);
    if (id !== 'sun' && id !== 'moon' && id !== 'earth') localTextures.push(tex);
    texCache[id] = tex;
    return tex;
  }
  const bumpCache = {};
  function bumpFor(id) {
    if (bumpCache[id]) return bumpCache[id];
    let tex = null;
    if (id === 'mercury' || id === 'mars') {
      tex = makePlanetBump(id);
      localTextures.push(tex);
    } else if (id === 'moon') {
      tex = moonMaps.bumpMap;
    }
    bumpCache[id] = tex;
    return tex;
  }
  const ringTex = makeRingTexture({ inner: 0.62, outer: 1.0 });
  localTextures.push(ringTex);

  /* ---------- ساخت بدنهٔ برش‌خورده ---------- */
  const root = new THREE.Group();
  scene.add(root);
  let currentBody = null;
  let currentGroup = null;
  let pickables = [];
  let layerMeshes = new Map(); // layerId → { meshes, mats, baseEmissive }
  let selectedId = null;
  let hoveredId = null;
  let labelSprite = null;
  let selHighlight = null;
  let bodySpin = 0;
  let animMats = [];
  // ذرات پلاسما داخل برش خورشید
  const plasmaCount = 220;
  const plasmaGeo = new THREE.BufferGeometry();
  const plasmaPos = new Float32Array(plasmaCount * 3);
  const plasmaSeed = mulberry32(88);
  const plasmaData = [];
  for (let i = 0; i < plasmaCount; i++) {
    plasmaData.push({
      r: 0.12 + Math.pow(plasmaSeed(), 0.7) * 1.55,
      th: plasmaSeed() * TAU,
      ph: Math.acos(2 * plasmaSeed() - 1),
      sp: 0.35 + plasmaSeed() * 1.1,
      sw: (plasmaSeed() - 0.5) * 0.7,
      size: 0.05 + plasmaSeed() * 0.12,
    });
  }
  plasmaGeo.setAttribute('position', new THREE.BufferAttribute(plasmaPos, 3));
  const plasmaMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffc060,
    size: 0.24,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const plasmaPoints = new THREE.Points(plasmaGeo, plasmaMat);
  plasmaPoints.frustumCulled = false;
  plasmaPoints.visible = false;
  scene.add(plasmaPoints);
  function updatePlasma(t) {
    if (!plasmaPoints.visible) return;
    for (let i = 0; i < plasmaCount; i++) {
      const p = plasmaData[i];
      const th = p.th + t * p.sp * 0.22;
      const ph = p.ph + Math.sin(t * 0.4 * p.sw + i) * 0.2;
      const r = p.r * (0.92 + 0.08 * Math.sin(t * 0.8 + i));
      plasmaPos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
      plasmaPos[i * 3 + 1] = Math.cos(ph) * r * 0.95;
      plasmaPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    plasmaGeo.attributes.position.needsUpdate = true;
  }
  function resetPlasma() {
    plasmaMat.opacity = 0.85;
    plasmaPoints.visible = currentBody && currentBody.id === 'sun';
    plasmaPoints.position.set(0, 0, 0);
    plasmaPoints.rotation.set(0, 0, 0);
    updatePlasma(0);
  }

  function ringSector(rIn, rOut, planeIndex, mat) {
    // نیم‌حلقهٔ کامل (از قطب جنوب تا قطب شمال) برای صفحهٔ برش:
    // plane 0 پیش از چرخش گروه: z=0، x≤0 ؛ plane 1: x=0، z≤0 — پس از چرخش π گروه، هر دو رو به دوربین می‌شوند
    const geo =
      planeIndex === 0
        ? new THREE.RingGeometry(rIn, rOut, 48, 1, Math.PI / 2, Math.PI)
        : new THREE.RingGeometry(rIn, rOut, 48, 1, -Math.PI / 2, Math.PI);
    if (planeIndex === 1) geo.rotateY(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.plane = planeIndex;
    return mesh;
  }

  function buildBody(id) {
    const body = WORKSHOP_BY_ID[id];
    if (!body) return;
    currentBody = body;
    animMats = [];
    currentGroup = new THREE.Group();
    // ربع برش‌خوردهٔ کره (x<0, z<0) را رو به دوربین پیش‌فرض (+x, +y, +z) می‌چرخانیم تا لایه‌های درون دیده شوند
    currentGroup.rotation.y = Math.PI;
    layerMeshes = new Map();
    pickables = [];
    root.add(currentGroup);
    const maxSpan = body.layers[0].span[0];
    const texLayer = TEXTURE_LAYER[id];
    const hazeList = HAZE_LAYERS[id] || [];

    body.layers.forEach((layer, layerIdx) => {
      const rOut = BODY_R * layer.span[0];
      const rIn = BODY_R * layer.span[1];
      const isTex = layer.id === texLayer;
      const isHaze = hazeList.includes(layer.id);
      const mats = [];
      const meshes = [];
      const col = new THREE.Color(layer.color);
      const depth = 1 - layerIdx / Math.max(1, body.layers.length - 1); // ۰ بیرون تا ۱ درون

      let shellMat;
      if (isTex && id === 'sun') {
        shellMat = createSunMaterial({ intensity: 0.66, speed: 0.75 });
        animMats.push(shellMat);
      } else if (isHaze) {
        const hazeOpacity = id === 'sun' ? (layer.id === 'corona' ? 0.05 : 0.08) : layer.id === 'exosphere' ? 0.08 : 0.11;
        shellMat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: hazeOpacity,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
        shellMat.userData.baseOpacity = hazeOpacity;
      } else if (isTex) {
        const std = {
          map: textureFor(id),
          roughness: 0.82,
          metalness: 0.02,
          envMapIntensity: 0.85,
          emissive: new THREE.Color(0x0a1224),
          emissiveIntensity: 0.16,
        };
        if (id === 'earth') {
          std.normalMap = earthTex.normalMap;
          std.normalScale = new THREE.Vector2(0.7, 0.7);
        } else if (id === 'moon' || id === 'mercury' || id === 'mars') {
          std.bumpMap = bumpFor(id);
          std.bumpScale = id === 'moon' ? 0.5 : 0.32;
          std.roughness = 0.9;
        } else if (id === 'jupiter' || id === 'saturn' || id === 'uranus' || id === 'neptune') {
          std.roughness = 0.62;
          std.envMapIntensity = 0.6;
          std.emissiveIntensity = 0.22;
        }
        shellMat = new THREE.MeshStandardMaterial(std);
        shellMat.userData.baseEmissive = shellMat.emissiveIntensity;
      } else {
        const metal = (id === 'jupiter' || id === 'saturn') && (layer.id === 'metallic-hydrogen' || layer.id === 'liquid-hydrogen');
        shellMat = new THREE.MeshStandardMaterial({
          color: col,
          roughness: metal ? 0.32 : 0.62,
          metalness: metal ? 0.72 : 0.06,
          envMapIntensity: metal ? 1.2 : 0.7,
          emissive: col.clone(),
          emissiveIntensity: (id === 'sun' ? 0.34 : 0.16) + depth * (id === 'sun' ? 0.36 : 0.28),
        });
        shellMat.userData.baseEmissive = shellMat.emissiveIntensity;
      }
      mats.push(shellMat);

      // پوستهٔ برش‌خورده: سه‌چهارم کره
      const shellGeo = new THREE.SphereGeometry(rOut, 96, 64, PHI_START, PHI_LEN);
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.userData.layerId = layer.id;
      currentGroup.add(shell);
      meshes.push(shell);
      pickables.push(shell);

      // دو صفحهٔ برش (نیم‌حلقهٔ کامل) با رنگ لایه و درخشش گرم درونی
      const heat = (id === 'sun' ? 0.34 : 0.3) + depth * (id === 'sun' ? 0.52 : 0.8);
      const cutMat = new THREE.MeshStandardMaterial({
        color: isTex && id === 'sun' ? new THREE.Color('#ffc247') : id === 'earth' && layer.id === 'atmosphere' ? new THREE.Color('#4f9bff') : col.clone().multiplyScalar(0.92),
        roughness: 0.72,
        metalness: 0.04,
        emissive: isHaze ? col.clone().multiplyScalar(0.5) : col.clone(),
        emissiveIntensity: isHaze ? 0.12 : heat,
        side: THREE.DoubleSide,
      });
      cutMat.userData.baseEmissive = cutMat.emissiveIntensity;
      mats.push(cutMat);
      const c0 = ringSector(rIn, rOut, 0, cutMat);
      const c1 = ringSector(rIn, rOut, 1, cutMat);
      [c0, c1].forEach((c) => {
        c.userData.layerId = layer.id;
        currentGroup.add(c);
        meshes.push(c);
        pickables.push(c);
      });

      layerMeshes.set(layer.id, { meshes, mats, layer });
    });

    // هاله/درخشش دور جسم
    if (id === 'sun') {
      const glow = makeGlowSprite(haloTex, 0xffb85c, BODY_R * maxSpan * 2.5, 0.18);
      currentGroup.add(glow);
    } else if (id === 'earth' || id === 'venus') {
      const glow = makeGlowSprite(haloTex, id === 'earth' ? 0x4b9bff : 0xffcf8a, BODY_R * 3.1, 0.3);
      currentGroup.add(glow);
    } else if (id === 'jupiter' || id === 'saturn' || id === 'uranus' || id === 'neptune') {
      const glow = makeGlowSprite(haloTex, new THREE.Color(body.color).getHex(), BODY_R * 3.0, 0.22);
      currentGroup.add(glow);
    }

    // حلقه‌های کیوان
    if (id === 'saturn') {
      const ringGeo = new THREE.RingGeometry(BODY_R * 1.35, BODY_R * 2.35, 110);
      // بافت شعاعی روی RingGeometry
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const r = Math.hypot(x, y);
        const t = (r - BODY_R * 1.35) / (BODY_R * 1.0);
        uv.setXY(i, t, (Math.atan2(y, x) / (Math.PI * 2) + 0.5) * 1.0);
      }
      const ringMat = new THREE.MeshBasicMaterial({
        map: ringTex,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2 - 0.46;
      ring.rotation.z = 0.18;
      currentGroup.add(ring);
    }

    // نشانگر لایهٔ انتخاب‌شده (کمان طلایی روی مرز بیرونی لایه)
    selHighlight = new THREE.Group();
    currentGroup.add(selHighlight);

    // برچسب شناور لایه
    labelSprite = null;

    bodySpin = 0;
    resetPlasma();
    setSelectedLayer(callbacks.getSelectedLayer ? callbacks.getSelectedLayer(id) : callbacks.selectedLayer || body.layers[0].id);
  }

  function updateLabel() {
    if (!currentBody) return;
    const layer = currentBody.layers.find((l) => l.id === selectedId) || currentBody.layers[0];
    if (labelSprite) {
      root.remove(labelSprite);
      disposeObjectTree(labelSprite);
    }
    labelSprite = makeLabelSprite(layer.fa, {
      color: '#ffe2a0',
      border: 'rgba(255,209,102,0.6)',
      worldHeight: 0.46,
      fontSize: 34,
    });
    labelSprite.position.set(0, 2.9, 0);
    root.add(labelSprite);
  }

  function setSelectedLayer(id) {
    if (!currentBody) return;
    const layer = currentBody.layers.find((l) => l.id === id) || currentBody.layers[0];
    selectedId = layer.id;
    // برجسته‌سازی لایهٔ انتخابی
    layerMeshes.forEach((entry, lid) => {
      const sel = lid === selectedId;
      const hov = lid === hoveredId;
      entry.mats.forEach((m) => {
        if (m.isMeshStandardMaterial) {
          const base = m.userData.baseEmissive ?? 0.2;
          m.emissiveIntensity = base * (sel ? 2.3 : hov ? 1.7 : 1.0);
        } else if (m.isMeshBasicMaterial) {
          const base = m.userData.baseOpacity ?? 0.2;
          m.opacity = base * (sel ? 1.7 : hov ? 1.35 : 1.0);
        }
      });
    });
    // ساخت کمان درخشان دور لایهٔ انتخاب‌شده
    if (selHighlight) {
      while (selHighlight.children.length) {
        const c = selHighlight.children[0];
        selHighlight.remove(c);
        c.geometry?.dispose();
        c.material?.dispose();
      }
      const rOut = BODY_R * layer.span[0] + 0.015;
      const rIn = Math.max(0.02, rOut - 0.06);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const arc0 = ringSector(rIn, rOut, 0, mat);
      const arc1 = ringSector(rIn, rOut, 1, mat);
      // کمان کوچک روی مرز بیرونی در نمای بیرونی
      const rimGeo = new THREE.TorusGeometry(rOut, 0.018, 6, 48, PHI_LEN);
      rimGeo.rotateX(Math.PI / 2);
      const rim = new THREE.Mesh(rimGeo, mat);
      selHighlight.add(arc0, arc1, rim);
    }
    updateLabel();
  }

  function setHovered(id) {
    if (hoveredId === id) return;
    hoveredId = id;
    if (!currentBody) return;
    layerMeshes.forEach((entry, lid) => {
      if (lid === selectedId) return;
      const hov = lid === hoveredId;
      entry.mats.forEach((m) => {
        if (m.isMeshStandardMaterial) {
          const base = m.userData.baseEmissive ?? 0.2;
          m.emissiveIntensity = base * (hov ? 1.7 : 1.0);
        }
      });
    });
    renderer.domElement.style.cursor = id ? 'pointer' : 'default';
  }

  /* ---------- انتخاب با کلیک (Raycaster) ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downPos = null;
  function eventNdc(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
  }
  function pickAt(e) {
    eventNdc(e);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (!hits.length) return null;
    return hits[0].object.userData.layerId || null;
  }
  function onPointerDown(e) {
    downPos = { x: e.clientX, y: e.clientY };
  }
  let lastHover = 0;
  function onPointerMove(e) {
    const now = performance.now();
    if (now - lastHover < 45) return;
    lastHover = now;
    if (e.pointerType === 'touch') return;
    setHovered(pickAt(e));
  }
  function onPointerUp(e) {
    if (!downPos) return;
    const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (moved > 6) return;
    const id = pickAt(e);
    if (id) {
      setSelectedLayer(id);
      if (callbacks.onPickLayer) callbacks.onPickLayer(id);
    }
  }
  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointerleave', () => setHovered(null));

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
    if (currentGroup) {
      // چرخش آرام نوسانی تا ربع برش‌خورده همیشه رو به بیننده بماند
      bodySpin = Math.sin(tAcc * 0.32) * 0.14;
      currentGroup.rotation.y = Math.PI + bodySpin;
    }
    animMats.forEach((m) => { if (m.uniforms && m.uniforms.uTime) m.uniforms.uTime.value = tAcc; });
    updatePlasma(tAcc);
    if (plasmaPoints.visible) {
      plasmaMat.opacity = 0.68 + Math.sin(tAcc * 2.1) * 0.16;
    }
    skybox.rotation.y += dt * 0.003;
    field.material.uniforms.uTime.value = tAcc;
    milky.material.uniforms.uTime.value = tAcc;
    if (fxPass) fxPass.uniforms.uTime.value = tAcc;
    // تپش ملایم کمان انتخاب
    if (selHighlight) selHighlight.scale.setScalar(1 + Math.sin(tAcc * 3.2) * 0.004);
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
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const near = Math.abs(orbit.desired.radius - fitRadius()) < 2.2;
    if (near) orbit.set({ radius: fitRadius() });
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  /* ---------- مقداردهی اولیه ---------- */
  buildBody('sun');
  orbit.set({ radius: fitRadius(), immediate: true });

  return {
    setBody(id) {
      if (!WORKSHOP_BY_ID[id] || (currentBody && currentBody.id === id)) return;
      if (currentGroup) {
        root.remove(currentGroup);
        disposeObjectTree(currentGroup);
      }
      if (labelSprite) {
        root.remove(labelSprite);
        disposeObjectTree(labelSprite);
        labelSprite = null;
      }
      buildBody(id);
    },
    selectLayer(id) {
      setSelectedLayer(id);
    },
    resetView() {
      orbit.set({ theta: 0.42, phi: 0.98, radius: fitRadius(), target: [0, 0, 0] });
    },
    getState() {
      return { body: currentBody && currentBody.id, layer: selectedId };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      orbit.dispose();
      localTextures.forEach((t) => t && t.dispose && t.dispose());
      plasmaGeo.dispose();
      plasmaMat.dispose();
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
