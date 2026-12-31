// صحنهٔ سه‌بعدی «زندگی ستاره‌ها»: از سحابی و پیش‌ستاره تا غول سرخ، سحابی سیاره‌ای،
// کوتولهٔ سفید، ابرنواختر، کوتولهٔ نوترونی و سیاه‌چاله — با بافت‌های واقع‌گرایانه، آسمان عمیق، بلوم سینمایی و لنزفلر

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createStarfield,
  createMilkyWay,
  createNebula,
  createSkybox,
  createSpaceEnvironment,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
  GLSL_NOISE,
} from '../../engine/three.js';
import { makeGlowTexture, makeHaloTexture, makeStreakTexture, makeSkyboxTexture, makeNebulaTexture } from '../../engine/textures.js';
import { createLensFlare } from '../../engine/lensflare.js';
import { SmoothOrbit } from '../../engine/orbit.js';
import { clamp } from '../../utils/math.js';
import { makeLabelSprite, makeGlowSprite, disposeObjectTree } from '../../engine/lab3d.js';

const TAU = Math.PI * 2;

function createStarShader(c1, c2, c3, intensity = 1.6, speed = 0.6) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uSpeed: { value: speed },
      uC1: { value: new THREE.Color(c1) },
      uC2: { value: new THREE.Color(c2) },
      uC3: { value: new THREE.Color(c3) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vPos = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform vec3 uC1;
      uniform vec3 uC2;
      uniform vec3 uC3;
      varying vec3 vPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      ${GLSL_NOISE}
      void main() {
        vec3 p = vPos * 4.2;
        float t = uTime * 0.06 * uSpeed;
        float warp = fbm3(p * 1.25 + vec3(0.0, t, 0.0));
        float warp2 = fbm3(p * 2.1 - vec3(t * 0.6, 0.0, warp));
        float n = fbm3(p * 1.7 + vec3(warp * 2.0, t * 1.4, warp2));
        // گرانول‌های سطح در دو مقیاس
        float g1 = vnoise(vPos * 40.0 + vec3(t * 3.4));
        float g2 = vnoise(vPos * 84.0 - vec3(t * 4.6));
        float cells = smoothstep(0.38, 0.68, g1 * 0.6 + g2 * 0.4);
        float heat = clamp(n * 1.05 + cells * 0.32 + 0.05, 0.0, 1.0);
        vec3 col = mix(uC3, uC2, smoothstep(0.12, 0.56, heat));
        col = mix(col, uC1, smoothstep(0.52, 0.92, heat));
        float mu = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
        col *= 0.46 + 0.54 * pow(mu, 0.58);
        col += uC2 * pow(1.0 - mu, 2.6) * 0.55;
        gl_FragColor = vec4(col * uIntensity * 1.1, 1.0);
      }
    `,
  });
}

/** شیدر دیسک برافزایشی: تلاطم مارپیچی، دما بر پایهٔ شعاع و روشنایی دوپلری */
function createAccretionDiskMaterial({ inner = 0.85, outer = 2.4, speed = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: inner },
      uOuter: { value: outer },
      uSpeed: { value: speed },
    },
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uInner;
      uniform float uOuter;
      uniform float uSpeed;
      varying vec3 vPos;
      ${GLSL_NOISE}
      void main() {
        float r = length(vPos.xy);
        float a = atan(vPos.y, vPos.x);
        float t = uTime * 0.35 * uSpeed;
        // تلاطم مارپیچی (چرخش دیفرانسیلی: بخش درونی تندتر)
        float spiral = a - (2.6 / max(r, 0.3)) * 1.2 + t * (1.6 / max(r, 0.5));
        vec3 q = vec3(cos(spiral) * r * 1.1, sin(spiral) * r * 1.1, r * 2.4 + t * 0.4);
        float n = fbm3(q);
        float n2 = vnoise(q * 3.2 + 4.0);
        float mask = smoothstep(uInner - 0.12, uInner + 0.12, r) * (1.0 - smoothstep(uOuter - 0.4, uOuter, r));
        vec3 innerCol = vec3(1.0, 0.93, 0.8);
        vec3 midCol = vec3(1.0, 0.62, 0.2);
        vec3 outerCol = vec3(0.85, 0.2, 0.04);
        vec3 col = mix(outerCol, midCol, smoothstep(uOuter, uInner + 0.5, r));
        col = mix(col, innerCol, smoothstep(uInner + 0.62, uInner, r) * 0.85);
        // روشنایی دوپلری: سمت نزدیک‌شونده پرنورتر
        float doppler = 0.55 + 0.45 * sin(a + 0.5);
        float alpha = mask * (0.22 + 0.95 * n) * (0.35 + 0.75 * n2) * doppler;
        col *= 0.7 + 1.1 * n;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * alpha * 1.5, alpha);
      }
    `,
  });
}

export function createStarLifeScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010207);
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 700);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.55,
    radius: 0.55,
    threshold: 0.82,
    vignette: 0.34,
    grain: 0.022,
    chroma: 0.001,
    contrast: 1.08,
    saturation: 1.14,
    sharpen: 0.36,
  });
  const env = createSpaceEnvironment(renderer);
  scene.environment = env.texture;

  const aspectOf = () => container.clientWidth / Math.max(1, container.clientHeight);
  function fitRadius() {
    const a = Math.max(0.42, aspectOf());
    const p = a >= 1.25 ? 1 : clamp(0.95 / a, 1.05, 2.3);
    return 12.6 * p;
  }
  const orbit = new SmoothOrbit(camera, renderer.domElement, {
    theta: 0.5,
    phi: 1.08,
    radius: fitRadius(),
    target: [0, 0.4, 0],
    minPhi: 0.16,
    maxPhi: 1.55,
    minRadius: 4.2,
    maxRadius: 40,
    damping: 6.5,
    rotateSpeed: 0.0052,
    onChange: () => callbacks.onViewChange && callbacks.onViewChange(),
  });
  scene.add(new THREE.AmbientLight(0x6d80b8, 0.5));
  const keyLight = new THREE.DirectionalLight(0xfff2dc, 1.8);
  keyLight.position.set(5, 6, 6);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x5f8dff, 0.8);
  rimLight.position.set(-6, -2, -5);
  scene.add(rimLight);

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const streakTex = makeStreakTexture(256, 48);

  /* ---------- پس‌زمینهٔ کیهانی ---------- */
  const skybox = createSkybox(makeSkyboxTexture(), 340);
  scene.add(skybox);
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1050 * Math.max(0.5, tier.stars)),
    rMin: 70,
    rMax: 160,
    size: 1.9,
    opacity: 0.85,
    seed: 61,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(800 * Math.max(0.5, tier.stars)),
    rMin: 90,
    rMax: 170,
    size: 1.55,
    opacity: 0.3,
    seed: 63,
    tilt: [0.9, 0.5, 0.55],
  });
  sky.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 120, seed: 69 });
  sky.add(nebula);

  /* ---------- ریشهٔ مرحلهٔ جاری و گذار نرم میان مراحل ---------- */
  const stageRootWrap = new THREE.Group();
  scene.add(stageRootWrap);
  let stageUpdate = null;
  let currentStage = null;
  let activeFlare = null;
  let activeStage = null; // { group, update, kind, stage }
  let outgoing = null; // { group, update, kind }
  let trans = null; // { age, dur, fadeOut, fadeIn, spec }
  const transFxMat = new THREE.SpriteMaterial({ map: haloTex, color: 0xfff0d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const transFx = new THREE.Sprite(transFxMat);
  transFx.visible = false;
  scene.add(transFx);
  const transFx2Mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffe0a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const transFx2 = new THREE.Sprite(transFx2Mat);
  transFx2.visible = false;
  scene.add(transFx2);
  const localTextures = [];
  const localMaterials = [];

  function removeFlare() {
    if (!activeFlare) return;
    scene.remove(activeFlare.flare.group);
    disposeObjectTree(activeFlare.flare.group);
    activeFlare = null;
  }
  function addFlare(color = 0xffd6a0, strength = 0.6, size = 1.0) {
    removeFlare();
    const flare = createLensFlare({ color, intensity: 1, size, ghosts: 4 });
    scene.add(flare.group);
    activeFlare = { flare, strength };
  }

  /** آزادسازی گروه یک مرحله بدون دست‌زدن به بافت‌های مشترک (بافت‌ها در پایان صحنه آزاد می‌شوند) */
  function disposeStageGroup(group) {
    if (!group) return;
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => { if (m && m.dispose) m.dispose(); });
    });
    if (group.parent) group.parent.remove(group);
  }

  function clearStage() {
    if (outgoing) {
      disposeStageGroup(outgoing.group);
      outgoing = null;
    }
    if (activeStage) {
      disposeStageGroup(activeStage.group);
      activeStage = null;
    }
    while (stageRootWrap.children.length) {
      const c = stageRootWrap.children[0];
      stageRootWrap.remove(c);
      disposeStageGroup(c);
    }
    removeFlare();
    stageUpdate = null;
    trans = null;
    transFx.visible = false;
    transFx2.visible = false;
    transFxMat.opacity = 0;
    transFx2Mat.opacity = 0;
  }

  /** ثبت شفافیت اولیهٔ متریال‌ها برای محوشدن/ظاهرشدن نرم در گذار */
  function collectFade(group) {
    const list = [];
    const seen = new Set();
    group.traverse((o) => {
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => {
        if (!m || m.isShaderMaterial || seen.has(m)) return;
        seen.add(m);
        const base = m.opacity;
        const wasTransparent = m.transparent;
        m.transparent = true;
        m.needsUpdate = true;
        list.push({ m, base, wasTransparent });
      });
    });
    return list;
  }
  function applyFade(list, k) {
    for (const it of list) it.m.opacity = it.base * k;
  }
  function restoreFade(list) {
    for (const it of list) {
      it.m.opacity = it.base;
      if (!it.wasTransparent) {
        it.m.transparent = false;
        it.m.needsUpdate = true;
      }
    }
  }

  /** مشخصات گذار میان دو مرحله: مقیاس پایانی مرحلهٔ قبلی، مقیاس شروع مرحلهٔ جدید و شدت flash */
  function transitionSpec(fromKind, toKind) {
    const base = { dur: 1.7, outScale: 0.55, inScale: 0.55, flash: 0.7, color: 0xffe4b8, glow: 5.0 };
    if (toKind === 'supernova') return { dur: 2.3, outScale: 0.12, inScale: 0.22, flash: 2.0, color: 0xfff0c8, glow: 7.5 };
    if (fromKind === 'nebula' && toKind === 'protostar') return { dur: 2.4, outScale: 0.3, inScale: 0.35, flash: 0.8, color: 0xffcf9a, glow: 5.0 };
    if (fromKind === 'protostar' && toKind === 'main') return { dur: 2.2, outScale: 0.5, inScale: 0.4, flash: 1.1, color: 0xffe6b0, glow: 5.5 };
    if (fromKind === 'main' && (toKind === 'giant' || toKind === 'supergiant')) return { dur: 2.5, outScale: 0.5, inScale: 0.4, flash: 0.9, color: 0xffb070, glow: 6.0 };
    if ((fromKind === 'giant' || fromKind === 'supergiant') && toKind === 'planetary') return { dur: 2.7, outScale: 1.85, inScale: 0.45, flash: 0.85, color: 0xffb8e0, glow: 6.5 };
    if (fromKind === 'planetary' && (toKind === 'white-dwarf' || toKind === 'black-dwarf')) return { dur: 2.5, outScale: 1.5, inScale: 1.7, flash: 0.95, color: 0xcfe8ff, glow: 4.5 };
    if (fromKind === 'planetary' && (toKind === 'main' || toKind === 'giant' || toKind === 'supergiant')) return { dur: 2.2, outScale: 1.5, inScale: 0.6, flash: 0.75, color: 0xbfe4ff, glow: 5.0 };
    if (fromKind === 'supernova' && (toKind === 'neutron' || toKind === 'blackhole')) return { dur: 2.4, outScale: 1.7, inScale: 0.25, flash: 0.95, color: 0xbfe4ff, glow: 5.5 };
    if (fromKind === 'main' && (toKind === 'white-dwarf' || toKind === 'black-dwarf')) return { dur: 2.1, outScale: 0.5, inScale: 0.5, flash: 0.9, color: 0xcfe8ff, glow: 4.5 };
    return base;
  }

  function startTransition(prev, next) {
    const spec = transitionSpec(prev.kind, next.kind);
    const fadeOut = collectFade(prev.group);
    const fadeIn = collectFade(next.group);
    applyFade(fadeIn, 0);
    next.group.scale.setScalar(spec.inScale);
    outgoing = { group: prev.group, update: prev.update, kind: prev.kind };
    activeStage = next;
    trans = { age: 0, dur: spec.dur, fadeOut, fadeIn, spec };
    transFxMat.color.set(spec.color);
    transFx2Mat.color.set(spec.color);
    transFxMat.opacity = 0;
    transFx2Mat.opacity = 0;
    transFx.visible = true;
    transFx2.visible = true;
  }

  function trackTex(t) {
    localTextures.push(t);
    return t;
  }

  function addGlow(root, color, size, opacity, pos = [0, 0, 0]) {
    const g = makeGlowSprite(haloTex, color, size, opacity);
    g.position.set(...pos);
    root.add(g);
    return g;
  }

  /** ستارهٔ درخشان با تاج چندلایه و پرتوهای ملایم */
  function addCorona(root, r, color, secondary = 0xfff0d0, petals = 16) {
    addGlow(root, color, r * 7.0, 0.24);
    addGlow(root, color, r * 4.0, 0.34);
    addGlow(root, secondary, r * 2.1, 0.5);
    const sprites = [];
    for (let i = 0; i < petals; i++) {
      const sp = makeGlowSprite(haloTex, color, r * (1.6 + (i % 3) * 0.5), 0.14);
      const a = (i / petals) * TAU;
      sp.position.set(Math.cos(a) * r * 1.35, Math.sin(a * 1.7) * r * 0.62, Math.sin(a) * r * 1.35);
      root.add(sp);
      sprites.push(sp);
    }
    return sprites;
  }

  /* ---------- بافت‌های مشترک سحابی ---------- */
  const nebulaTexA = makeNebulaTexture({ size: 320, seed: 11, palette: ['#8f6bff', '#ff6aa8', '#4f9bff'], density: 0.56 });
  const nebulaTexB = makeNebulaTexture({ size: 320, seed: 23, palette: ['#5fa8ff', '#a78bfa', '#ffb46a'], density: 0.54 });
  const ringNebTexA = makeNebulaTexture({ size: 320, seed: 17, palette: ['#ff8fc8', '#9fd8ff', '#a78bfa'], density: 0.62, ring: true });
  const ringNebTexB = makeNebulaTexture({ size: 320, seed: 31, palette: ['#9fd8ff', '#ffb46a', '#ff8fc8'], density: 0.58, ring: true });
  [nebulaTexA, nebulaTexB, ringNebTexA, ringNebTexB].forEach((t) => localTextures.push(t));

  function buildStageGroup(stage, mass, trackId) {
    const kind = stage.visual;
    const stageRoot = new THREE.Group();
    stageRootWrap.add(stageRoot);

    if (kind === 'nebula') {
      // ابرهای مولکولی با بافت‌های سحابی رشته‌ای و ستارگان جوان
      const clouds = [];
      const defs = [
        [nebulaTexA, 16, 0xffffff, 0.75, [-2.6, 0.4, -1.5], 0.2],
        [nebulaTexB, 14, 0xffffff, 0.65, [2.4, -0.3, -1.8], 1.4],
        [nebulaTexA, 12, 0xffd0e8, 0.55, [0.2, 1.6, -2.4], 2.6],
        [nebulaTexB, 10, 0xcfe4ff, 0.5, [0.8, -1.5, 1.2], 3.4],
        [nebulaTexA, 11, 0xffffff, 0.42, [-1.0, 0.8, 2.4], 4.2],
      ];
      defs.forEach(([tex, sz, col, op, pos, rot]) => {
        const mat = new THREE.SpriteMaterial({
          map: tex,
          color: col,
          transparent: true,
          opacity: op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
          rotation: rot,
        });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(sz * 1.15, sz, 1);
        sp.position.set(...pos);
        sp.userData = { op, rot, px: pos[0], py: pos[1], pz: pos[2] };
        stageRoot.add(sp);
        clouds.push(sp);
      });
      addGlow(stageRoot, 0xffd8ec, 11, 0.16);
      // ستارگان جوان و درخشان داخل سحابی
      const cores = [];
      const rndSeed = (n) => {
        let s = n;
        return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
      };
      const prand = rndSeed(77);
      for (let i = 0; i < 12; i++) {
        const a = prand() * TAU;
        const r = 0.8 + prand() * 4.0;
        const x = Math.cos(a) * r;
        const y = (prand() - 0.5) * 3.4;
        const z = Math.sin(a) * r * 0.8 - 0.4;
        const big = i < 5;
        const col = i % 3 === 0 ? 0xbfd8ff : i % 3 === 1 ? 0xffe6c0 : 0xffc4e0;
        const glow = makeGlowSprite(glowTex, col, big ? 1.7 : 0.9, big ? 0.55 : 0.35);
        glow.position.set(x, y, z);
        stageRoot.add(glow);
        const core = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.07 : 0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffeecc, toneMapped: false }));
        core.position.set(x, y, z);
        stageRoot.add(core);
        cores.push({ core, glow, ph: prand() * 6 });
      }
      stageUpdate = (t) => {
        clouds.forEach((c, i) => {
          const d = c.userData;
          c.position.x = d.px + Math.sin(t * 0.16 + i * 1.4) * 0.35;
          c.position.y = d.py + Math.cos(t * 0.13 + i) * 0.25;
          c.material.rotation = d.rot + t * 0.028 * (i % 2 ? 1 : -1);
          c.material.opacity = d.op * (0.9 + Math.sin(t * 0.5 + i * 1.3) * 0.1);
        });
        cores.forEach((c, i) => {
          const k = 1 + Math.sin(t * 2.2 + c.ph) * 0.1;
          c.glow.scale.setScalar((i < 5 ? 1.7 : 0.9) * k);
          c.core.scale.setScalar(k);
          void i;
        });
      };
    } else if (kind === 'protostar') {
      const coreMat = createStarShader('#fff6da', '#ffb347', '#b84c12', 1.0, 1.3);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.74, 56, 40), coreMat);
      stageRoot.add(core);
      addCorona(stageRoot, 0.74, 0xffb45a, 0xfff0c8, 10);
      addFlare(0xffc27a, 0.5, 0.9);
      // دیسک پیش‌سیاره‌ای: حلقه‌های گاز + ذرات چرخان
      const disk = new THREE.Group();
      disk.rotation.x = 1.16;
      disk.rotation.z = 0.18;
      const diskMat = createAccretionDiskMaterial({ inner: 0.95, outer: 3.2, speed: 0.9 });
      localMaterials.push(diskMat);
      const diskPlane = new THREE.Mesh(new THREE.RingGeometry(0.95, 3.2, 128, 1), diskMat);
      disk.add(diskPlane);
      stageRoot.add(disk);
      const N = 360;
      const pos = new Float32Array(N * 3);
      const data = [];
      for (let i = 0; i < N; i++) {
        const r = 1.0 + Math.pow(Math.random(), 0.7) * 2.3;
        data.push({ r, a: Math.random() * TAU, sp: 0.5 + 0.5 / Math.sqrt(r), y: (Math.random() - 0.5) * 0.08 });
      }
      const pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pmat = new THREE.PointsMaterial({ map: glowTex, color: 0xffc27a, size: 0.16, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const dust = new THREE.Points(pgeo, pmat);
      dust.frustumCulled = false;
      disk.add(dust);
      // فواره‌های قطبی
      const jetMat = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const jetCoreMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      for (const dir of [1, -1]) {
        const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.22, 5.6, 16, 1, true), jetMat);
        jet.position.y = dir * 3.2;
        if (dir < 0) jet.rotation.x = Math.PI;
        stageRoot.add(jet);
        const jc = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.06, 5.8, 8, 1, true), jetCoreMat);
        jc.position.y = dir * 3.3;
        if (dir < 0) jc.rotation.x = Math.PI;
        stageRoot.add(jc);
      }
      const jetTip1 = addGlow(stageRoot, 0x9fe6ff, 2.2, 0.4, [0, 6.1, 0]);
      const jetTip2 = addGlow(stageRoot, 0x9fe6ff, 2.2, 0.4, [0, -6.1, 0]);
      stageUpdate = (t, dt) => {
        coreMat.uniforms.uTime.value = t;
        diskMat.uniforms.uTime.value = t;
        disk.rotation.y += dt * 0.18;
        core.rotation.y += dt * 0.12;
        const arr = pgeo.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const d = data[i];
          d.a += dt * d.sp * 0.55;
          arr[i * 3] = Math.cos(d.a) * d.r;
          arr[i * 3 + 1] = Math.sin(d.a) * d.r;
          arr[i * 3 + 2] = d.y;
        }
        pgeo.attributes.position.needsUpdate = true;
        jetMat.opacity = 0.18 + Math.sin(t * 2.2) * 0.06;
        jetTip1.material.opacity = 0.32 + Math.sin(t * 2.4) * 0.1;
        jetTip2.material.opacity = 0.32 + Math.sin(t * 2.4) * 0.1;
      };
    } else if (kind === 'main') {
      const low = mass < 0.5;
      const high = mass > 8;
      const colors = low ? ['#fff3e0', '#ff8a5c', '#7a1c08'] : high ? ['#f4fbff', '#8fd8ff', '#1a55b8'] : ['#fffbe2', '#ffd166', '#b86414'];
      const r = low ? 1.15 : high ? 1.9 : 1.55;
      const mat = createStarShader(colors[0], colors[1], colors[2], 1.05, 0.9);
      const star = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), mat);
      stageRoot.add(star);
      const petals = addCorona(stageRoot, r, low ? 0xff8a5c : high ? 0x8fd8ff : 0xffc46a, high ? 0xe6f6ff : 0xfff2d8, 18);
      addFlare(low ? 0xffb48a : high ? 0xbfe4ff : 0xffd8a0, 0.72, 1.0);
      stageUpdate = (t) => {
        mat.uniforms.uTime.value = t;
        star.rotation.y += 0.002;
        petals.forEach((sp, i) => {
          sp.material.opacity = 0.1 + Math.abs(Math.sin(t * 1.8 + i * 1.1)) * 0.12;
        });
      };
    } else if (kind === 'giant' || kind === 'supergiant') {
      const big = kind === 'supergiant';
      const r = big ? 3.0 : 2.6;
      const mat = createStarShader(big ? '#ffe4c8' : '#ffe8cc', big ? '#ff5a34' : '#ff7848', big ? '#5e0d04' : '#7e1e0a', 1.0, 0.32);
      const star = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), mat);
      stageRoot.add(star);
      const envelope = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.2, 64, 40),
        new THREE.MeshBasicMaterial({ color: big ? 0xff5a3a : 0xff7a4a, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, toneMapped: false })
      );
      stageRoot.add(envelope);
      // لکه‌های همرفت بزرگ روی سطح
      const spots = [];
      for (let i = 0; i < 5; i++) {
        const sp = makeGlowSprite(glowTex, 0x5a1206, r * (0.6 + (i % 2) * 0.25), 0.4);
        const a = i * 1.31;
        sp.position.set(Math.cos(a) * r * 0.72, Math.sin(a * 1.7) * r * 0.5, Math.sin(a) * r * 0.72);
        stageRoot.add(sp);
        spots.push(sp);
      }
      addCorona(stageRoot, r, big ? 0xff6240 : 0xff7a4c, 0xffc89a, 18);
      addFlare(0xffb488, 0.55, 1.0);
      stageUpdate = (t) => {
        mat.uniforms.uTime.value = t;
        const k = 1 + Math.sin(t * 0.8) * 0.014;
        star.scale.setScalar(k);
        envelope.scale.setScalar(1 + Math.sin(t * 0.55 + 1) * 0.022);
        envelope.material.opacity = 0.09 + Math.sin(t * 0.7) * 0.025;
        spots.forEach((sp, i) => {
          sp.material.opacity = 0.3 + Math.sin(t * 0.6 + i * 1.4) * 0.1;
        });
      };
    } else if (kind === 'planetary') {
      // پوسته‌های گازِ در حال گسترش: اسپرایت‌های حلقه‌ای واقع‌گرایانه
      const shells = [];
      [
        [ringNebTexA, 17.5, 0xffffff, 0.85, 0.15],
        [ringNebTexB, 23, 0xcfd8ff, 0.6, 1.25],
        [ringNebTexA, 29, 0xa9b0ff, 0.4, 2.35],
      ].forEach(([tex, sz, col, op, rot]) => {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex,
            color: col,
            transparent: true,
            opacity: op,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
            rotation: rot,
          })
        );
        sp.scale.set(sz * 1.22, sz, 1);
        sp.userData = { op, rot, sz };
        stageRoot.add(sp);
        shells.push(sp);
      });
      const rings = [];
      for (let i = 0; i < 2; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(3.4 + i * 1.2, 0.045, 8, 96),
          new THREE.MeshBasicMaterial({ color: i === 0 ? 0xc9b8ff : 0x8fd8ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        ring.rotation.x = 1.15;
        ring.rotation.y = i * 0.6;
        stageRoot.add(ring);
        rings.push(ring);
      }
      // کوتولهٔ سفید مرکزی
      const wd = new THREE.Mesh(new THREE.SphereGeometry(0.3, 36, 26), new THREE.MeshBasicMaterial({ color: 0xf4fcff, toneMapped: false }));
      stageRoot.add(wd);
      addGlow(stageRoot, 0xbfe4ff, 3.8, 0.42);
      addGlow(stageRoot, 0xffffff, 1.7, 0.7);
      addFlare(0xdcf0ff, 0.6, 0.9);
      // ذرات باد ستاره‌ای
      const N = 220;
      const pos = new Float32Array(N * 3);
      const vel = [];
      for (let i = 0; i < N; i++) {
        const a = Math.random() * TAU;
        const el = (Math.random() - 0.5) * 1.1;
        vel.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]);
      }
      const pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pmat = new THREE.PointsMaterial({ map: glowTex, color: 0xcfe6ff, size: 0.14, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const wind = new THREE.Points(pgeo, pmat);
      wind.frustumCulled = false;
      stageRoot.add(wind);
      stageUpdate = (t) => {
        shells.forEach((sh, i) => {
          const k = 0.97 + Math.sin(t * 0.55 + i * 1.1) * 0.03;
          const sz = sh.userData.sz;
          sh.scale.set(sz * 1.22 * k, sz * k, 1);
          sh.material.rotation = sh.userData.rot + Math.sin(t * 0.12 + i) * 0.25;
          sh.material.opacity = sh.userData.op * (0.86 + Math.sin(t * 0.8 + i * 1.4) * 0.14);
        });
        rings.forEach((r, i) => { r.rotation.z += 0.0015 * (i ? -1 : 1); });
        wd.scale.setScalar(1 + Math.sin(t * 5) * 0.07);
        const arr = pgeo.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const ph = (t * 0.22 + i / N) % 1;
          const r = 0.5 + ph * 8.5;
          arr[i * 3] = vel[i][0] * r;
          arr[i * 3 + 1] = vel[i][1] * r;
          arr[i * 3 + 2] = vel[i][2] * r;
        }
        pgeo.attributes.position.needsUpdate = true;
        pmat.opacity = 0.55 * (0.8 + Math.sin(t * 1.2) * 0.2);
      };
    } else if (kind === 'white-dwarf' || kind === 'black-dwarf') {
      const dark = kind === 'black-dwarf';
      if (!dark) {
        const wd = new THREE.Mesh(new THREE.SphereGeometry(0.34, 36, 26), new THREE.MeshBasicMaterial({ color: 0xf6fdff, toneMapped: false }));
        stageRoot.add(wd);
        addGlow(stageRoot, 0x8fd0ff, 5.0, 0.4);
        addGlow(stageRoot, 0xffffff, 2.2, 0.72);
        addFlare(0xd6ecff, 0.85, 1.0);
        // پرتوهای پراش
        const streaks = [];
        for (let i = 0; i < 2; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTex, color: 0xdff2ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: i === 0 ? Math.PI / 4 : -Math.PI / 4 }));
          sp.scale.set(8.5, 0.9, 1);
          stageRoot.add(sp);
          streaks.push(sp);
        }
        stageUpdate = (t) => {
          wd.scale.setScalar(1 + Math.sin(t * 3) * 0.04);
          streaks.forEach((s, i) => { s.material.opacity = 0.42 + Math.sin(t * 1.4 + i) * 0.1; });
        };
      } else {
        // کوتولهٔ سیاه: جسم سرد تیره با هالهٔ بسیار کم‌رنگ
        const bd = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 22), new THREE.MeshStandardMaterial({ color: 0x070a14, roughness: 0.85, metalness: 0.2, emissive: 0x0a1020, emissiveIntensity: 0.5 }));
        stageRoot.add(bd);
        const rim = new THREE.Mesh(
          new THREE.SphereGeometry(0.4, 32, 22),
          new THREE.MeshBasicMaterial({ color: 0x5f6f9f, transparent: true, opacity: 0.14, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        stageRoot.add(rim);
        addFlare(0x8fa6d8, 0.12, 0.6);
        stageUpdate = (t) => {
          bd.rotation.y = t * 0.05;
          rim.scale.setScalar(1 + Math.sin(t * 0.8) * 0.01);
        };
      }
    } else if (kind === 'supernova') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 22), new THREE.MeshBasicMaterial({ color: 0xfff6dc, toneMapped: false }));
      stageRoot.add(core);
      const coreGlow = addGlow(stageRoot, 0xffe7b0, 9, 0.4);
      addGlow(stageRoot, 0xff9a5c, 16, 0.2);
      addFlare(0xffe0b0, 0.9, 1.1);
      const shockA = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringNebTexB, color: 0xbfe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      const shockB = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringNebTexA, color: 0xffb46a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      stageRoot.add(shockA, shockB);
      const rays = [];
      for (let i = 0; i < 16; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTex, color: i % 2 ? 0xffdca8 : 0xbfe0ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: (i / 16) * TAU }));
        sp.scale.set(8, 0.5, 1);
        stageRoot.add(sp);
        rays.push(sp);
      }
      // خرده‌های انفجار
      const N = 520;
      const pos = new Float32Array(N * 3);
      const vel = new Float32Array(N * 3);
      let s = 771;
      const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < N; i++) {
        const u = rnd() * 2 - 1;
        const a = rnd() * TAU;
        const q = Math.sqrt(1 - u * u);
        const sp = 0.45 + rnd() * 1.7;
        vel[i * 3] = q * Math.cos(a) * sp;
        vel[i * 3 + 1] = u * sp;
        vel[i * 3 + 2] = q * Math.sin(a) * sp;
      }
      const pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pmat = new THREE.PointsMaterial({ map: glowTex, color: 0xffe4b0, size: 0.17, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const debris = new THREE.Points(pgeo, pmat);
      debris.frustumCulled = false;
      stageRoot.add(debris);
      let cycle = 0;
      stageUpdate = (t, dt) => {
        cycle += dt * 0.28;
        const ph = (cycle % 1 + 1) % 1;
        core.scale.setScalar(0.55 + (1 - ph) * 0.95 + Math.sin(t * 8) * 0.04);
        coreGlow.scale.setScalar(9 * (0.65 + (1 - ph) * 0.5));
        coreGlow.material.opacity = 0.22 + (1 - ph) * 0.3;
        const k = 1 - ph;
        const sa = 0.8 + ph * 16;
        shockA.scale.set(sa * 1.15, sa, 1);
        shockA.material.opacity = Math.max(0, 0.85 * k * k);
        shockB.scale.set(sa * 0.95, sa * 0.82, 1);
        shockB.material.opacity = Math.max(0, 0.7 * k * k);
        shockA.material.rotation += dt * 0.12;
        shockB.material.rotation -= dt * 0.09;
        rays.forEach((r, i) => {
          r.material.opacity = Math.max(0, k * 0.42);
          const L = 4.5 + ph * 7 * (0.7 + (i % 3) * 0.2);
          r.scale.set(L, 0.45 * (0.4 + k * 0.6), 1);
        });
        const arr = pgeo.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const life = ph * 6.4 * (0.55 + ((i * 7) % 10) / 18);
          arr[i * 3] = vel[i * 3] * life;
          arr[i * 3 + 1] = vel[i * 3 + 1] * life;
          arr[i * 3 + 2] = vel[i * 3 + 2] * life;
        }
        pgeo.attributes.position.needsUpdate = true;
        pmat.opacity = Math.max(0, 0.9 * k);
        if (activeFlare) activeFlare.dynamic = 0.5 + k * 0.6;
      };
    } else if (kind === 'neutron') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 20), new THREE.MeshBasicMaterial({ color: 0xf2fcff, toneMapped: false }));
      stageRoot.add(core);
      addGlow(stageRoot, 0x8fe0ff, 4.0, 0.45);
      addGlow(stageRoot, 0xffffff, 1.6, 0.7);
      addFlare(0xbfe8ff, 0.8, 0.95);
      const spin = new THREE.Group();
      stageRoot.add(spin);
      // پرتوهای قطبی چرخان (مخروط‌های محو + هستهٔ باریک)
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x8fe4ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      for (const dir of [1, -1]) {
        const beam = new THREE.Mesh(new THREE.ConeGeometry(0.4, 4.6, 24, 1, true), beamMat);
        beam.position.y = dir * 2.3;
        if (dir < 0) beam.rotation.x = Math.PI;
        spin.add(beam);
        const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.09, 4.4, 10, 1, true), beamCoreMat);
        bc.position.y = dir * 2.2;
        if (dir < 0) bc.rotation.x = Math.PI;
        spin.add(bc);
      }
      // خطوط میدان مغناطیسی دوقطبی
      for (let i = 1; i <= 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.62 * i, 0.012, 6, 80),
          new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.38 - i * 0.06, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(1, 2.0, 1);
        spin.add(ring);
      }
      stageUpdate = (t) => {
        spin.rotation.z = t * 1.6;
        spin.rotation.x = 0.38;
        core.scale.setScalar(1 + Math.sin(t * 6) * 0.07);
        beamCoreMat.opacity = 0.42 + Math.sin(t * 5.2) * 0.08;
      };
    } else if (kind === 'blackhole') {
      // سیاه‌چاله: افق رویداد، حلقهٔ فوتونی، دیسک برافزایشی متلاطم و هالهٔ عدسی‌گرانشی
      addGlow(stageRoot, 0xff9a4a, 11, 0.24);
      addGlow(stageRoot, 0xffc27a, 5.5, 0.2);
      const diskMat = createAccretionDiskMaterial({ inner: 0.9, outer: 2.9, speed: 1.1 });
      localMaterials.push(diskMat);
      const disk = new THREE.Mesh(new THREE.RingGeometry(0.9, 2.9, 160, 1), diskMat);
      disk.rotation.x = -1.18;
      disk.rotation.z = 0.16;
      stageRoot.add(disk);
      // دیسک دوم مایل برای عمق بیشتر
      const disk2 = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.2, 128, 1), diskMat);
      disk2.rotation.x = -1.02;
      disk2.rotation.y = 0.35;
      disk2.scale.setScalar(0.86);
      stageRoot.add(disk2);
      const photon = new THREE.Mesh(
        new THREE.TorusGeometry(0.7, 0.026, 10, 120),
        new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      photon.rotation.x = Math.PI / 2 - 0.16;
      stageRoot.add(photon);
      // کرهٔ فوتونی دوم (حلقهٔ عمودی عدسی‌شده)
      const photon2 = new THREE.Mesh(
        new THREE.TorusGeometry(0.78, 0.018, 8, 120),
        new THREE.MeshBasicMaterial({ color: 0xffc890, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      photon2.rotation.y = Math.PI / 2 - 0.2;
      stageRoot.add(photon2);
      const shadow = new THREE.Mesh(new THREE.SphereGeometry(0.68, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000103 }));
      stageRoot.add(shadow);
      stageUpdate = (t) => {
        diskMat.uniforms.uTime.value = t;
        const k = 1 + Math.sin(t * 2.2) * 0.025;
        disk.scale.set(k, k, 1);
        disk2.scale.setScalar(0.86 * k);
        photon.scale.setScalar(1 + Math.sin(t * 3) * 0.01);
      };
    } else {
      // پیش‌فرض: ستارهٔ ساده
      const mat = createStarShader('#fffbe2', '#ffd166', '#b86414', 1.05, 0.7);
      stageRoot.add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 64, 44), mat));
      addCorona(stageRoot, 1.4, 0xffc46a, 0xfff0d0, 12);
      addFlare(0xffd8a0, 0.6, 1.0);
      stageUpdate = (t) => { mat.uniforms.uTime.value = t; };
    }

    const labelText = stage.fa.replace(/\s*\(.*\)$/, '');
    const label = makeLabelSprite(labelText, {
      color: '#ffe2a0',
      border: 'rgba(255,209,102,0.45)',
      worldHeight: 0.62,
      fontSize: 32,
    });
    label.position.set(0, kind === 'giant' || kind === 'supergiant' ? 4.2 : kind === 'supernova' ? 4.4 : 3.5, 0);
    stageRoot.add(label);
    void trackId;
    const update = stageUpdate;
    stageUpdate = null;
    return { group: stageRoot, update, kind, stage };
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let tAcc = 0;
  const _flarePos = new THREE.Vector3(0, 0, 0);
  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    tAcc += dt;
    field.material.uniforms.uTime.value = tAcc;
    milky.material.uniforms.uTime.value = tAcc;
    if (fxPass) fxPass.uniforms.uTime.value = tAcc;
    if (activeStage && activeStage.update) activeStage.update(tAcc, dt);
    if (outgoing && outgoing.update) outgoing.update(tAcc, dt);
    if (trans) {
      trans.age += dt;
      const p = Math.min(1, trans.age / trans.dur);
      const eIn = 1 - Math.pow(1 - Math.min(1, p / 0.62), 3);
      const eOut = Math.min(1, p / 0.72);
      const spec = trans.spec;
      // مرحلهٔ قبلی به‌آرامی جمع/باز می‌شود و محو می‌گردد و مرحلهٔ تازه از دل آن بیرون می‌آید
      if (outgoing) outgoing.group.scale.setScalar(1 + (spec.outScale - 1) * (eOut * eOut * (3 - 2 * eOut)));
      // مرحلهٔ قبلی سریع‌تر محو می‌شود و مرحلهٔ تازه کمی بعدتر ظاهر می‌شود تا برچسب‌ها هم‌زمان روی هم نیفتند
      applyFade(trans.fadeOut, Math.max(0, 1 - Math.min(1, p / 0.4)));
      if (activeStage) activeStage.group.scale.setScalar(spec.inScale + (1 - spec.inScale) * eIn);
      applyFade(trans.fadeIn, Math.min(1, Math.max(0, (p - 0.16) / 0.52)));
      // هاله و فلاش گذار
      const fk = Math.sin(Math.min(1, p * 1.1) * Math.PI);
      transFxMat.opacity = fk * 0.5 * spec.flash;
      transFx2Mat.opacity = fk * 0.78 * spec.flash;
      const sc = 0.9 + p * spec.glow * 1.9;
      transFx.scale.set(sc * 1.45, sc, 1);
      transFx2.scale.setScalar(sc * 0.55);
      transFxMat.rotation += dt * 0.32;
      transFx2Mat.rotation -= dt * 0.46;
      if (p >= 1) {
        if (outgoing) {
          disposeStageGroup(outgoing.group);
          outgoing = null;
        }
        restoreFade(trans.fadeIn);
        if (activeStage) activeStage.group.scale.setScalar(1);
        trans = null;
        transFx.visible = false;
        transFx2.visible = false;
        transFxMat.opacity = 0;
        transFx2Mat.opacity = 0;
      }
    }
    stageRootWrap.rotation.y = Math.sin(tAcc * 0.07) * 0.1;
    skybox.rotation.y += dt * 0.002;
    orbit.update(dt);
    if (activeFlare) {
      const strength = (activeFlare.dynamic != null ? activeFlare.dynamic : activeFlare.strength) * (0.9 + Math.sin(tAcc * 1.3) * 0.08);
      activeFlare.flare.update(camera, _flarePos, strength);
    }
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
    const near = Math.abs(orbit.desired.radius - fitRadius()) < fitRadius() * 0.35;
    if (near) orbit.set({ radius: fitRadius() });
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  return {
    setStage(stage, mass = 1, trackId = 'solar') {
      if (!stage) return;
      if (outgoing) {
        disposeStageGroup(outgoing.group);
        outgoing = null;
      }
      // اگر گذاری در جریان بود، مرحلهٔ جاری را نهایی کن
      if (trans) {
        if (activeStage) {
          restoreFade(trans.fadeIn);
          activeStage.group.scale.setScalar(1);
        }
        trans = null;
        transFx.visible = false;
        transFx2.visible = false;
      }
      const prev = activeStage;
      const next = buildStageGroup(stage, mass, trackId);
      currentStage = stage;
      if (!prev || (prev.stage && prev.stage.id === stage.id)) {
        if (prev) disposeStageGroup(prev.group);
        activeStage = next;
        return;
      }
      startTransition(prev, next);
    },
    resetView() {
      orbit.set({ theta: 0.5, phi: 1.08, radius: fitRadius(), target: [0, 0.4, 0] });
    },
    getState() {
      return { stage: currentStage && currentStage.id };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      orbit.dispose();
      clearStage();
      localTextures.forEach((t) => t && t.dispose && t.dispose());
      disposeScene(scene);
      env.dispose();
      disposeRenderer(renderer);
    },
  };
}
