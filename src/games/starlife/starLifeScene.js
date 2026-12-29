// صحنهٔ سه‌بعدی «زندگی ستاره‌ها»: از سحابی و پیش‌ستاره تا غول سرخ، سحابی سیاره‌ای،
// کوتولهٔ سفید، ابرنواختر، کوتولهٔ نوترونی و سیاه‌چاله — همراه با ستاره‌های پس‌زمینه و بلوم سینمایی

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createStarfield,
  createMilkyWay,
  createNebula,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
  GLSL_NOISE,
} from '../../engine/three.js';
import { makeGlowTexture, makeHaloTexture, makeStreakTexture } from '../../engine/textures.js';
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
        vec3 p = vPos * 2.8;
        float t = uTime * 0.055 * uSpeed;
        float warp = fbm3(p * 1.3 + vec3(0.0, t, 0.0));
        float n = fbm3(p + vec3(warp * 1.8, t * 1.4, warp));
        float gran = vnoise(vPos * 19.0 + vec3(t * 3.0));
        float heat = clamp(n * 1.25 + gran * 0.18, 0.0, 1.0);
        vec3 col = mix(uC3, uC2, smoothstep(0.12, 0.58, heat));
        col = mix(col, uC1, smoothstep(0.55, 0.95, heat));
        float rim = pow(1.0 - max(dot(normalize(vNormalV), normalize(vViewDir)), 0.0), 2.3);
        col += uC2 * rim * 0.95;
        gl_FragColor = vec4(col * uIntensity, 1.0);
      }
    `,
  });
}


/** بافت حلقهٔ گازِ رشته‌ای برای سحابی سیاره‌ای (اسپرایت‌های نرم و واقع‌گرایانه) */
function makeNebulaRingTexture(seed = 7) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  let st = seed | 0 || 1;
  const rnd = () => ((st = (st * 1664525 + 1013904223) >>> 0) / 4294967296);
  // رشته‌های گاز روی حلقه
  for (let i = 0; i < 120; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = (0.34 + rnd() * 0.44) * size * 0.5;
    const x = size / 2 + Math.cos(a) * rr;
    const y = size / 2 + Math.sin(a) * rr;
    const rad = 6 + rnd() * 20;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    const alpha = 0.05 + rnd() * 0.12;
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // هالهٔ کم‌رنگ مرکزی
  const core = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.24);
  core.addColorStop(0, 'rgba(255,255,255,0.22)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarLifeScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 500);
  const renderer = createRenderer(container);
  const { composer, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.52,
    radius: 0.5,
    threshold: 0.82,
    vignette: 0.28,
    grain: 0.022,
    chroma: 0.0009,
  });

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
  scene.add(new THREE.AmbientLight(0x8fa4d8, 0.55));
  const keyLight = new THREE.DirectionalLight(0xfff2dc, 1.6);
  keyLight.position.set(5, 6, 6);
  scene.add(keyLight);

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const streakTex = makeStreakTexture(256, 48);

  /* ---------- پس‌زمینه ---------- */
  const sky = new THREE.Group();
  scene.add(sky);
  const field = createStarfield({
    count: Math.round(1900 * Math.max(0.5, tier.stars)),
    rMin: 60,
    rMax: 140,
    size: 1.9,
    opacity: 0.9,
    seed: 61,
  });
  sky.add(field.points);
  const milky = createMilkyWay({
    count: Math.round(1300 * Math.max(0.5, tier.stars)),
    rMin: 80,
    rMax: 150,
    size: 1.55,
    opacity: 0.4,
    seed: 63,
    tilt: [0.9, 0.5, 0.55],
  });
  sky.add(milky.group);
  const nebula = createNebula({ textures: { halo: haloTex }, radius: 110, seed: 69 });
  sky.add(nebula);

  /* ---------- ریشهٔ مرحلهٔ جاری ---------- */
  const stageRoot = new THREE.Group();
  scene.add(stageRoot);
  let stageUpdate = null;
  let currentStage = null;

  function clearStage() {
    while (stageRoot.children.length) {
      const c = stageRoot.children[0];
      stageRoot.remove(c);
      disposeObjectTree(c);
    }
    stageUpdate = null;
  }

  function addGlow(color, size, opacity, pos = [0, 0, 0]) {
    const g = makeGlowSprite(haloTex, color, size, opacity);
    g.position.set(...pos);
    stageRoot.add(g);
    return g;
  }

  function buildStage(stage, mass, trackId) {
    clearStage();
    currentStage = stage;
    const kind = stage.visual;
    const t0 = { root: stageRoot };

    if (kind === 'nebula') {
      const colors = ['rgba(150,110,255,0.34)', 'rgba(255,120,180,0.24)', 'rgba(90,170,255,0.28)', 'rgba(255,180,110,0.2)'];
      const cols = [0x9b6eff, 0xff78b4, 0x5aaaff, 0xffb46e];
      const clouds = [];
      cols.forEach((col, i) => {
        const sp = makeGlowSprite(haloTex, col, 11 + (i % 2) * 4, 0.3);
        sp.position.set(Math.cos(i * 1.9 + 0.4) * 3.0, Math.sin(i * 1.3) * 2.0, Math.sin(i * 1.9) * 2.6 - 1.2);
        stageRoot.add(sp);
        clouds.push(sp);
      });
      // ستارگان تازه‌متولدشده
      const cores = [];
      for (let i = 0; i < 7; i++) {
        const a = i * 1.7;
        const r = 1.4 + (i % 3) * 0.9;
        const x = Math.cos(a) * r;
        const y = Math.sin(a * 1.3) * r * 0.6;
        const z = Math.sin(a * 1.7) * r * 0.7;
        const glow = makeGlowSprite(glowTex, 0xffe4a8, 1.0 + (i % 2) * 0.35, 0.4);
        glow.position.set(x, y, z);
        stageRoot.add(glow);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.07 + (i % 3) * 0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b8, toneMapped: false }));
        core.position.set(x, y, z);
        stageRoot.add(core);
        cores.push(core);
      }
      void colors;
      stageUpdate = (t) => {
        clouds.forEach((c, i) => {
          c.position.x += Math.sin(t * 0.22 + i * 1.4) * 0.0025;
          c.position.y += Math.cos(t * 0.18 + i) * 0.002;
          c.material.opacity = 0.28 + Math.sin(t * 0.7 + i * 1.3) * 0.06;
        });
        cores.forEach((c, i) => c.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.12));
      };
    } else if (kind === 'protostar') {
      const coreMat = createStarShader('#fff6da', '#ffb347', '#b84c12', 1.05, 1.3);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 40, 28), coreMat);
      stageRoot.add(core);
      addGlow(0xffb45a, 7.2, 0.38);
      const disk = new THREE.Group();
      disk.rotation.x = 1.18;
      disk.rotation.z = 0.2;
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.5 + i * 0.38, 0.075, 8, 72),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color().setHSL(0.075 - i * 0.01, 0.9, 0.56 - i * 0.03),
            transparent: true,
            opacity: 0.42 - i * 0.07,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          })
        );
        disk.add(ring);
      }
      stageRoot.add(disk);
      // فواره‌های قطبی
      const jetMat = new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      for (const dir of [1, -1]) {
        const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.2, 5.4, 12, 1, true), jetMat);
        jet.position.y = dir * 3.1;
        jet.rotation.x = dir > 0 ? 0 : Math.PI;
        stageRoot.add(jet);
      }
      const jetTip1 = addGlow(0x9fe6ff, 2.2, 0.5, [0, 5.8, 0]);
      const jetTip2 = addGlow(0x9fe6ff, 2.2, 0.5, [0, -5.8, 0]);
      stageUpdate = (t, dt) => {
        coreMat.uniforms.uTime.value = t;
        disk.rotation.y += dt * 0.55;
        core.rotation.y += dt * 0.15;
        jetMat.opacity = 0.3 + Math.sin(t * 2.4) * 0.08;
        jetTip1.material.opacity = 0.4 + Math.sin(t * 2.4) * 0.12;
        jetTip2.material.opacity = 0.4 + Math.sin(t * 2.4) * 0.12;
      };
    } else if (kind === 'main') {
      const low = mass < 0.5;
      const high = mass > 8;
      const colors = low ? ['#fff0d8', '#ff7a4a', '#7a1c08'] : high ? ['#f2faff', '#8fd8ff', '#1a55b8'] : ['#fffbe2', '#ffd166', '#b86414'];
      const r = low ? 1.15 : high ? 1.9 : 1.55;
      const mat = createStarShader(colors[0], colors[1], colors[2], 1.08, 0.9);
      const star = new THREE.Mesh(new THREE.SphereGeometry(r, 56, 40), mat);
      stageRoot.add(star);
      addGlow(low ? 0xff8a5c : high ? 0x8fd8ff : 0xffc46a, r * 6.4, 0.32);
      addGlow(low ? 0xffb08a : high ? 0xcfeaff : 0xffe4a8, r * 3.5, 0.38);
      // تاج: چند اسپرایت باریک درخشان
      const rays = [];
      for (let i = 0; i < 14; i++) {
        const sp = makeGlowSprite(haloTex, high ? 0xbfe6ff : 0xffd48a, r * (1.5 + (i % 3) * 0.35), 0.16);
        const a = (i / 14) * TAU;
        sp.position.set(Math.cos(a) * r * 1.25, Math.sin(a * 1.7) * r * 0.7, Math.sin(a) * r * 1.25);
        stageRoot.add(sp);
        rays.push(sp);
      }
      stageUpdate = (t) => {
        mat.uniforms.uTime.value = t;
        star.rotation.y += 0.002;
        rays.forEach((sp, i) => {
          sp.material.opacity = 0.12 + Math.abs(Math.sin(t * 1.8 + i * 1.2)) * 0.1;
        });
      };
    } else if (kind === 'giant' || kind === 'supergiant') {
      const big = kind === 'supergiant';
      const r = big ? 3.1 : 2.7;
      const mat = createStarShader(big ? '#ffe0c0' : '#ffe6c8', big ? '#ff5a3a' : '#ff7848', big ? '#6a1006' : '#8a220c', 1.05, 0.35);
      const star = new THREE.Mesh(new THREE.SphereGeometry(r, 56, 40), mat);
      stageRoot.add(star);
      const envelope = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.16, 40, 28),
        new THREE.MeshBasicMaterial({ color: big ? 0xff5a3a : 0xff7a4a, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, toneMapped: false })
      );
      stageRoot.add(envelope);
      addGlow(big ? 0xff5c3c : 0xff7a4a, r * 4.4, 0.28);
      addGlow(0xffb27a, r * 2.7, 0.34);
      stageUpdate = (t) => {
        mat.uniforms.uTime.value = t;
        const k = 1 + Math.sin(t * 0.8) * 0.018;
        star.scale.setScalar(k);
        envelope.scale.setScalar(1 + Math.sin(t * 0.55 + 1) * 0.025);
        envelope.material.opacity = 0.1 + Math.sin(t * 0.7) * 0.03;
      };
    } else if (kind === 'planetary') {
      // پوسته‌های گازِ در حال گسترش به‌صورت حلقه‌های رشته‌ای نرم (اسپرایت)
      const ringTex = makeNebulaRingTexture(17);
      const shells = [];
      [
        [17.5, 0xff8fc8, 0.72, 0.15],
        [23, 0x9fd8ff, 0.5, 1.25],
        [29, 0xa78bfa, 0.34, 2.35],
      ].forEach(([sz, col, op, rot]) => {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: ringTex,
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
        sp.userData.op = op;
        sp.userData.rot = rot;
        stageRoot.add(sp);
        shells.push(sp);
      });
      const rings = [];
      for (let i = 0; i < 2; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(3.4 + i * 1.2, 0.05, 8, 96),
          new THREE.MeshBasicMaterial({ color: i === 0 ? 0xc9b8ff : 0x8fd8ff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        ring.rotation.x = 1.15;
        ring.rotation.y = i * 0.6;
        stageRoot.add(ring);
        rings.push(ring);
      }
      // کوتولهٔ سفید مرکزی
      const wd = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), new THREE.MeshBasicMaterial({ color: 0xf2fbff, toneMapped: false }));
      stageRoot.add(wd);
      const g1 = addGlow(0xbfe4ff, 3.4, 0.5);
      const g2 = addGlow(0xffffff, 1.6, 0.75);
      stageUpdate = (t) => {
        shells.forEach((sh, i) => {
          const k = 0.97 + Math.sin(t * 0.55 + i * 1.1) * 0.03;
          const sz = [17.5, 23, 29][i];
          sh.scale.set(sz * 1.22 * k, sz * k, 1);
          sh.material.rotation = sh.userData.rot + Math.sin(t * 0.12 + i) * 0.25;
          sh.material.opacity = sh.userData.op * (0.86 + Math.sin(t * 0.8 + i * 1.4) * 0.14);
        });
        rings.forEach((r, i) => { r.rotation.z += 0.0015 * (i ? -1 : 1); });
        wd.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
        g1.scale.setScalar(3.4 + Math.sin(t * 2) * 0.25);
        g2.scale.setScalar(1.6 + Math.sin(t * 2.4) * 0.12);
      };
    } else if (kind === 'white-dwarf' || kind === 'black-dwarf') {
      const dark = kind === 'black-dwarf';
      if (!dark) {
        const wd = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20), new THREE.MeshBasicMaterial({ color: 0xf4fcff, toneMapped: false }));
        stageRoot.add(wd);
        const g1 = addGlow(0x8fd0ff, 4.4, 0.46);
        const g2 = addGlow(0xffffff, 2.0, 0.72);
        // پرتوهای پراش
        const streaks = [];
        for (let i = 0; i < 2; i++) {
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTex, color: 0xdff2ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: i === 0 ? Math.PI / 4 : -Math.PI / 4 }));
          sp.scale.set(8.5, 0.9, 1);
          stageRoot.add(sp);
          streaks.push(sp);
        }
        stageUpdate = (t) => {
          wd.scale.setScalar(1 + Math.sin(t * 3) * 0.05);
          g1.scale.setScalar(4.4 + Math.sin(t * 1.8) * 0.3);
          streaks.forEach((s, i) => { s.material.opacity = 0.45 + Math.sin(t * 1.4 + i) * 0.1; });
        };
      } else {
        const bd = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20), new THREE.MeshBasicMaterial({ color: 0x0c1020 }));
        stageRoot.add(bd);
        const rim = new THREE.Mesh(
          new THREE.SphereGeometry(0.37, 28, 20),
          new THREE.MeshBasicMaterial({ color: 0x6f7fb0, transparent: true, opacity: 0.22, wireframe: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        stageRoot.add(rim);
        stageUpdate = () => {};
      }
    } else if (kind === 'supernova') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 18), new THREE.MeshBasicMaterial({ color: 0xfff6dc, toneMapped: false }));
      stageRoot.add(core);
      const coreGlow = addGlow(0xffe7b0, 8, 0.42);
      const shock1 = new THREE.Mesh(
        new THREE.SphereGeometry(1, 40, 28),
        new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      );
      stageRoot.add(shock1);
      const shock2 = new THREE.Mesh(
        new THREE.SphereGeometry(1, 32, 22),
        new THREE.MeshBasicMaterial({ color: 0xffb46a, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      );
      stageRoot.add(shock2);
      const rays = [];
      for (let i = 0; i < 14; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTex, color: i % 2 ? 0xffdca8 : 0xbfe0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, rotation: (i / 14) * TAU }));
        sp.scale.set(7.5, 0.5, 1);
        stageRoot.add(sp);
        rays.push(sp);
      }
      // خرده‌های انفجار
      const N = 420;
      const pos = new Float32Array(N * 3);
      const vel = new Float32Array(N * 3);
      let s = 771;
      const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < N; i++) {
        const u = rnd() * 2 - 1;
        const a = rnd() * TAU;
        const q = Math.sqrt(1 - u * u);
        const sp = 0.5 + rnd() * 1.6;
        vel[i * 3] = q * Math.cos(a) * sp;
        vel[i * 3 + 1] = u * sp;
        vel[i * 3 + 2] = q * Math.sin(a) * sp;
      }
      const pgeo = new THREE.BufferGeometry();
      pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pmat = new THREE.PointsMaterial({ map: glowTex, color: 0xffe4b0, size: 0.16, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const debris = new THREE.Points(pgeo, pmat);
      debris.frustumCulled = false;
      stageRoot.add(debris);
      let cycle = 0;
      stageUpdate = (t, dt) => {
        cycle += dt * 0.32;
        const ph = (cycle % 1 + 1) % 1;
        core.scale.setScalar(0.6 + (1 - ph) * 0.9 + Math.sin(t * 8) * 0.04);
        coreGlow.scale.setScalar(8 * (0.65 + (1 - ph) * 0.5));
        coreGlow.material.opacity = 0.26 + (1 - ph) * 0.32;
        const sr = 0.5 + ph * 5.6;
        shock1.scale.setScalar(sr);
        shock1.material.opacity = Math.max(0, 0.28 * (1 - ph));
        shock2.scale.setScalar(sr * 0.72);
        shock2.material.opacity = Math.max(0, 0.2 * (1 - ph));
        rays.forEach((r, i) => {
          r.material.opacity = Math.max(0, (1 - ph) * 0.42);
          const L = 4.5 + ph * 6.5 * (0.7 + (i % 3) * 0.2);
          r.scale.set(L, 0.45 * (1 - ph * 0.5), 1);
        });
        const arr = pgeo.attributes.position.array;
        for (let i = 0; i < N; i++) {
          const life = ph * 6.2 * (0.55 + ((i * 7) % 10) / 18);
          arr[i * 3] = vel[i * 3] * life;
          arr[i * 3 + 1] = vel[i * 3 + 1] * life;
          arr[i * 3 + 2] = vel[i * 3 + 2] * life;
        }
        pgeo.attributes.position.needsUpdate = true;
        pmat.opacity = Math.max(0, 0.9 * (1 - ph));
      };
    } else if (kind === 'neutron') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xf0fbff, toneMapped: false }));
      stageRoot.add(core);
      addGlow(0x8fe0ff, 3.6, 0.5);
      addGlow(0xffffff, 1.5, 0.7);
      const spin = new THREE.Group();
      stageRoot.add(spin);
      // پرتوهای قطبی چرخان
      for (const dir of [1, -1]) {
        const beam = new THREE.Mesh(
          new THREE.ConeGeometry(0.34, 3.6, 20, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
        );
        beam.position.y = dir * 1.8;
        if (dir < 0) beam.rotation.x = Math.PI;
        spin.add(beam);
      }
      // خطوط میدان مغناطیسی
      for (let i = 1; i <= 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.7 * i, 0.014, 6, 72),
          new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.4 - i * 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
        );
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(1, 1.8, 1);
        spin.add(ring);
      }
      stageUpdate = (t) => {
        spin.rotation.z = t * 1.8;
        spin.rotation.x = 0.35;
        core.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
      };
    } else if (kind === 'blackhole') {
      addGlow(0xff9a4a, 6.5, 0.26);
      const disk = new THREE.Group();
      disk.rotation.x = 1.2;
      disk.rotation.z = 0.15;
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.0 + i * 0.34, 0.09 + i * 0.015, 8, 80),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color().setHSL(0.075 - i * 0.008, 0.95, 0.62 - i * 0.06),
            transparent: true,
            opacity: 0.62 - i * 0.1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          })
        );
        disk.add(ring);
      }
      stageRoot.add(disk);
      const photon = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.028, 8, 80),
        new THREE.MeshBasicMaterial({ color: 0xffe6b0, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      photon.rotation.x = Math.PI / 2 - 0.18;
      stageRoot.add(photon);
      const shadow = new THREE.Mesh(new THREE.SphereGeometry(0.64, 32, 24), new THREE.MeshBasicMaterial({ color: 0x010207 }));
      stageRoot.add(shadow);
      stageUpdate = (t, dt) => {
        disk.rotation.y += dt * 0.55;
        photon.rotation.z += dt * 0.3;
        const k = 1 + Math.sin(t * 2.4) * 0.03;
        disk.scale.set(k, k, 1);
      };
    } else {
      // پیش‌فرض: ستارهٔ ساده
      const mat = createStarShader('#fffbe2', '#ffd166', '#b86414', 1.05, 0.7);
      stageRoot.add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 40, 28), mat));
      addGlow(0xffd48a, 6.2, 0.34);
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
    void t0;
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
    field.material.uniforms.uTime.value = tAcc;
    milky.material.uniforms.uTime.value = tAcc;
    if (fxPass) fxPass.uniforms.uTime.value = tAcc;
    if (stageUpdate) stageUpdate(tAcc, dt);
    stageRoot.rotation.y = Math.sin(tAcc * 0.07) * 0.12;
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
    const near = Math.abs(orbit.desired.radius - fitRadius()) < fitRadius() * 0.35;
    if (near) orbit.set({ radius: fitRadius() });
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  return {
    setStage(stage, mass = 1, trackId = 'solar') {
      if (!stage) return;
      buildStage(stage, mass, trackId);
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
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
