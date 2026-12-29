// صحنهٔ سه‌بعدی «ساختار اجرام منظومه شمسی»: کرهٔ واقع‌گرایانه با برش سه‌بعدی و لایه‌های کلیک‌پذیر

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  createStarfield,
  createMilkyWay,
  createNebula,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import {
  makeEarthTextures,
  makeMoonTexture,
  makePlanetTexture,
  makeRingTexture,
  makeGlowTexture,
  makeHaloTexture,
} from '../../engine/textures.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { makeLabelSprite, makeGlowSprite, disposeObjectTree } from '../../engine/lab3d.js';
import { WORKSHOP_BY_ID } from './workshopData.js';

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
    strength: 0.5,
    radius: 0.5,
    threshold: 0.82,
    vignette: 0.26,
    grain: 0.02,
    chroma: 0.0008,
  });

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
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1900 * Math.max(0.5, tier.stars)),
    rMin: 55,
    rMax: 140,
    size: 1.9,
    opacity: 0.9,
    seed: 41,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(1500 * Math.max(0.5, tier.stars)),
    rMin: 70,
    rMax: 150,
    size: 1.55,
    opacity: 0.42,
    seed: 43,
    tilt: [0.95, 0.4, 0.5],
  });
  sky.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 120, seed: 17 });
  sky.add(nebula);

  /* ---------- نورپردازی ---------- */
  scene.add(new THREE.AmbientLight(0x8fa4d8, 0.72));
  const keyLight = new THREE.DirectionalLight(0xfff2dc, 2.0);
  keyLight.position.set(6, 8, 5);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x5f7fff, 0.7);
  fillLight.position.set(-7, -2, -5);
  scene.add(fillLight);
  const bodyLight = new THREE.PointLight(0xfff0d0, 18, 30, 1.6);
  bodyLight.position.set(3.5, 2.5, 3.5);
  scene.add(bodyLight);

  /* ---------- بافت‌ها (کش مشترک) ---------- */
  const texCache = {};
  const earthTex = makeEarthTextures();
  function textureFor(id) {
    if (texCache[id]) return texCache[id];
    let tex;
    if (id === 'sun') tex = null;
    else if (id === 'moon') tex = makeMoonTexture();
    else if (id === 'earth') tex = earthTex.dayMap;
    else tex = makePlanetTexture(id);
    texCache[id] = tex;
    return tex;
  }
  const ringTex = makeRingTexture({ inner: 0.62, outer: 1.0 });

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
    currentGroup = new THREE.Group();
    // ربع برش‌خوردهٔ کره (x<0, z<0) را رو به دوربین پیش‌فرض (+x, +y, +z) می‌چرخانیم تا لایه‌های درون دیده شوند
    currentGroup.rotation.y = Math.PI;
    layerMeshes = new Map();
    pickables = [];
    root.add(currentGroup);
    const maxSpan = body.layers[0].span[0];
    const texLayer = TEXTURE_LAYER[id];
    const hazeList = HAZE_LAYERS[id] || [];

    body.layers.forEach((layer) => {
      const rOut = BODY_R * layer.span[0];
      const rIn = BODY_R * layer.span[1];
      const isTex = layer.id === texLayer;
      const isHaze = hazeList.includes(layer.id);
      const mats = [];
      const meshes = [];
      const col = new THREE.Color(layer.color);

      let shellMat;
      if (isTex && id === 'sun') {
        shellMat = createSunMaterial({ intensity: 0.78, speed: 0.75 });
      } else if (isHaze) {
        const hazeOpacity = id === 'sun' ? (layer.id === 'corona' ? 0.06 : 0.1) : layer.id === 'exosphere' ? 0.09 : 0.15;
        shellMat = new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: hazeOpacity,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        });
      } else if (isTex) {
        shellMat = new THREE.MeshStandardMaterial({
          map: textureFor(id),
          roughness: 0.86,
          metalness: 0.02,
          emissive: new THREE.Color(0x111a33),
          emissiveIntensity: 0.35,
        });
      } else {
        shellMat = new THREE.MeshStandardMaterial({
          color: col,
          roughness: 0.62,
          metalness: 0.06,
          emissive: col.clone(),
          emissiveIntensity: 0.16,
        });
      }
      mats.push(shellMat);

      // پوستهٔ برش‌خورده: سه‌چهارم کره
      const shellGeo = new THREE.SphereGeometry(rOut, 64, 44, PHI_START, PHI_LEN);
      const shell = new THREE.Mesh(shellGeo, shellMat);
      shell.userData.layerId = layer.id;
      currentGroup.add(shell);
      meshes.push(shell);
      pickables.push(shell);

      // دو صفحهٔ برش (ربع حلقوی) با رنگ لایه
      const cutMat = new THREE.MeshStandardMaterial({
        color: isTex && id === 'sun' ? new THREE.Color('#ffd166') : col.clone().multiplyScalar(0.94),
        roughness: 0.8,
        metalness: 0.0,
        emissive: col.clone(),
        emissiveIntensity: isHaze ? 0.08 : 0.2,
        side: THREE.DoubleSide,
      });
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
          m.emissiveIntensity = sel ? 0.62 : hov ? 0.42 : entry.layer.id === 'core' ? 0.25 : 0.14;
        } else if (m.isMeshBasicMaterial) {
          m.opacity = sel ? 0.5 : hov ? 0.38 : currentBody.layers.find((l) => l.id === lid).id === 'corona' ? 0.22 : 0.26;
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
        if (m.isMeshStandardMaterial) m.emissiveIntensity = hov ? 0.42 : 0.14;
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
      Object.values(texCache).forEach((t) => t && t.dispose && t.dispose());
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
