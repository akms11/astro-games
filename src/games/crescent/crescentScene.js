// صحنهٔ سه‌بعدی «رصد هلال ماه نو»: گنبد کامل آسمان، افق کوهستانی، خورشید و هلال ماه در جایگاه واقعی
// کاربر می‌تواند دور خود بچرخد و افق غربی (غروب) یا افق شرقی (طلوع) و سایر جهت‌ها را ببیند.

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createSunMaterial,
  disposeScene,
  disposeRenderer,
  getDeviceTier,
} from '../../engine/three.js';
import { makeMoonTexture, makeGlowTexture, makeHaloTexture } from '../../engine/textures.js';
import { clamp, degToRad } from '../../utils/math.js';
import { makeLabelSprite, makeGlowSprite, makeStarsPoints } from '../../engine/lab3d.js';
import { skySnapshot } from './crescentData.js';

const SKY_R = 320;
const OBJECT_R = 210;
const HORIZON_R = 132;
const DEG = Math.PI / 180;

function dirFromAltAz(altDeg, azDeg) {
  const alt = altDeg * DEG;
  const az = azDeg * DEG;
  return new THREE.Vector3(Math.cos(alt) * Math.sin(az), Math.sin(alt), -Math.cos(alt) * Math.cos(az));
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.2, 1.0);
    float sunH = normalize(uSunDir).y;
    float dayK = clamp((sunH + 0.05) / 0.14, 0.0, 1.0);
    float duskK = clamp(1.0 - abs(sunH + 0.025) / 0.13, 0.0, 1.0);
    vec3 topC = mix(vec3(0.006, 0.012, 0.05), vec3(0.045, 0.11, 0.32), dayK);
    topC = mix(topC, vec3(0.05, 0.06, 0.18), duskK * 0.3);
    vec3 midC = mix(vec3(0.02, 0.035, 0.11), vec3(0.16, 0.32, 0.6), dayK);
    midC = mix(midC, vec3(0.36, 0.22, 0.36), duskK * 0.42);
    vec3 horC = mix(vec3(0.05, 0.08, 0.17), vec3(0.55, 0.65, 0.78), dayK);
    horC = mix(horC, vec3(1.0, 0.5, 0.2), duskK * 0.92);
    float t = pow(clamp(h, 0.0, 1.0), 0.55);
    vec3 col = h < 0.18 ? mix(horC, midC, smoothstep(0.0, 0.18, h)) : mix(midC, topC, smoothstep(0.16, 0.72, h));
    col = mix(horC, col, smoothstep(0.0, 0.16, t));
    vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
    vec3 dirFlat = normalize(vec3(dir.x, 0.02, dir.z));
    float azGlow = pow(max(dot(dirFlat, sunFlat), 0.0), 6.0);
    float lowH = exp(-max(h, 0.0) * 6.5);
    col += vec3(1.0, 0.5, 0.16) * azGlow * lowH * duskK * 0.55;
    col += vec3(0.9, 0.42, 0.2) * azGlow * dayK * lowH * 0.2;
    col += vec3(0.14, 0.18, 0.24) * dayK * (1.0 - smoothstep(0.0, 0.3, h)) * 0.4;
    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;

function buildHorizonRing(radius, baseH, rough, seed, colorHex) {
  const segs = 220;
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const indices = [];
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const phase1 = rnd() * 6.28;
  const phase2 = rnd() * 6.28;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const h =
      baseH +
      Math.sin(a * 3 + phase1) * rough * 0.55 +
      Math.sin(a * 7 + phase2) * rough * 0.32 +
      Math.abs(Math.sin(a * 13 + phase1 * 2)) * rough * 0.26 +
      Math.sin(a * 29 + phase2 * 3) * rough * 0.08;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    // لبهٔ بالا (قله)
    positions[i * 6] = x;
    positions[i * 6 + 1] = h;
    positions[i * 6 + 2] = z;
    // لبهٔ پایین
    positions[i * 6 + 3] = x;
    positions[i * 6 + 4] = -4;
    positions[i * 6 + 5] = z;
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 2, b + 1, b + 2, b + 3, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

export function createCrescentScene(container, callbacks = {}) {
  const tier = getDeviceTier();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040c);
  const camera = new THREE.PerspectiveCamera(56, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 800);
  camera.position.set(0, 1.7, 0);
  const renderer = createRenderer(container);
  const { composer } = createComposer(renderer, scene, camera, {
    strength: 0.5,
    radius: 0.5,
    threshold: 0.78,
    vignette: 0.24,
    grain: 0.018,
    chroma: 0.0007,
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const moonTex = makeMoonTexture();

  /* ---------- گنبد آسمان ---------- */
  const skyUniforms = {
    uSunDir: { value: new THREE.Vector3(0, -0.1, -1).normalize() },
    uTime: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 48, 32), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  /* ---------- ستارگان و نوار راه شیری ---------- */
  const starGroup = new THREE.Group();
  scene.add(starGroup);
  const stars = makeStarsPoints(Math.round(1700 * Math.max(0.55, tier.stars)), SKY_R * 0.94, haloTex, {
    size: 2.0,
    opacity: 0.95,
    seed: 71,
  });
  starGroup.add(stars);
  // نوار کهکشان راه شیری: ستارگان متمرکز حول یک دایرهٔ مایل
  {
    let s = 311;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const n = Math.round(950 * Math.max(0.5, tier.stars));
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.02, 0.35, 0.55));
    for (let i = 0; i < n; i++) {
      const lon = rnd() * Math.PI * 2;
      const lat = (rnd() + rnd() + rnd() - 1.5) * 0.16;
      const r = SKY_R * 0.93;
      const cl = Math.cos(lat);
      const v = new THREE.Vector3(Math.cos(lon) * cl * r, Math.sin(lat) * r, Math.sin(lon) * cl * r).applyMatrix4(tilt);
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
      const k = 0.25 + rnd() * 0.55;
      col[i * 3] = 0.72 * k;
      col[i * 3 + 1] = 0.8 * k;
      col[i * 3 + 2] = 1.0 * k;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      map: haloTex,
      size: 5.2,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      toneMapped: false,
    });
    const band = new THREE.Points(geo, mat);
    band.frustumCulled = false;
    starGroup.add(band);
  }

  /* ---------- زمین و کوه‌های افق ---------- */
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(HORIZON_R + 30, 96),
    new THREE.MeshBasicMaterial({ color: 0x03050c })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.6;
  scene.add(ground);
  scene.add(buildHorizonRing(HORIZON_R, 0.6, 2.2, 17, 0x060b18));
  scene.add(buildHorizonRing(HORIZON_R - 22, 0.2, 1.4, 53, 0x03060f));

  /* ---------- نشانه‌های جهت‌های افق ---------- */
  const dirs = [
    [0, 'شمال'],
    [90, 'شرق'],
    [180, 'جنوب'],
    [270, 'غرب'],
  ];
  dirs.forEach(([az, name]) => {
    const sp = makeLabelSprite(name, {
      color: az === 90 ? '#ffd9a8' : '#cfe0ff',
      worldHeight: 7.4,
      fontSize: 40,
      bg: 'rgba(6,10,26,0.55)',
    });
    const p = dirFromAltAz(1.2, az).multiplyScalar(HORIZON_R * 0.82);
    sp.position.set(p.x, 5.6, p.z);
    scene.add(sp);
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 4, 0.8),
      new THREE.MeshBasicMaterial({ color: az === 90 ? 0xffd9a8 : 0x9fb8ff, transparent: true, opacity: 0.6 })
    );
    tick.position.set(Math.sin(az * DEG) * (HORIZON_R - 10), 2, -Math.cos(az * DEG) * (HORIZON_R - 10));
    scene.add(tick);
  });

  /* ---------- خورشید ---------- */
  const sunGroup = new THREE.Group();
  scene.add(sunGroup);
  const sunMat = createSunMaterial({ intensity: 1.8, speed: 0.7 });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 40, 28), sunMat);
  sunGroup.add(sunMesh);
  const sunGlow1 = makeGlowSprite(haloTex, 0xffd27a, 26, 0.7);
  const sunGlow2 = makeGlowSprite(haloTex, 0xff9a4a, 64, 0.32);
  sunGroup.add(sunGlow1, sunGlow2);
  const sunLabel = makeLabelSprite('خورشید', { color: '#ffe2a0', border: 'rgba(255,209,102,0.5)', worldHeight: 10.5 });
  sunLabel.position.set(0, 12.5, 0);
  sunGroup.add(sunLabel);

  /* ---------- ماه با فاز واقعی ---------- */
  const moonGroup = new THREE.Group();
  scene.add(moonGroup);
  const moonMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: moonTex },
      uSunDir: { value: new THREE.Vector3(1, 0, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        float ndl = dot(N, L);
        // آستانهٔ روشنایی کمی بازتر از واقعیت است تا هلال بسیار باریک ۲-۳ روزه هم در صحنه واضح دیده شود
        float lit = smoothstep(-0.3, 0.05, ndl);
        vec3 albedo = texture2D(uMap, vUv).rgb;
        vec3 col = albedo * (0.024 + lit * 4.2);
        // کمی نور خاکستری زمین (earthshine) در بخش تاریک
        col += albedo * vec3(0.16, 0.22, 0.36) * 0.055;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(12.5, 48, 32), moonMat);
  moonGroup.add(moonMesh);
  const moonGlow = makeGlowSprite(glowTex, 0xd8e6ff, 70, 0.34);
  moonGroup.add(moonGlow);
  const moonLabel = makeLabelSprite('هلال ماه', { color: '#e6efff', border: 'rgba(191,233,255,0.45)', worldHeight: 10.5 });
  moonLabel.position.set(0, 23.5, 0);
  moonGroup.add(moonLabel);

  /* ---------- وضعیت دید (چرخش دور خود) ---------- */
  const view = { az: 270, pitch: 5, fov: 56, targetAz: 270, targetPitch: 5, targetFov: 56 };
  function applyCamera() {
    const dir = dirFromAltAz(view.pitch, view.az);
    camera.position.set(0, 1.7, 0);
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(camera.position.x + dir.x, camera.position.y + dir.y, camera.position.z + dir.z);
  }
  applyCamera();

  /* ---------- تعامل: چرخش دید و زوم ---------- */
  const dom = renderer.domElement;
  const pointers = new Map();
  let pinch = null;
  let lastNotify = 0;
  function notifyView(force = false) {
    const now = performance.now();
    if (!force && now - lastNotify < 70) return;
    lastNotify = now;
    if (callbacks.onView) callbacks.onView({ az: view.az, pitch: view.pitch });
  }
  function onDown(e) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      pinch = null;
      dom.style.cursor = 'grabbing';
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinch = { dist: Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)), fov: view.targetFov };
    }
    try { dom.setPointerCapture(e.pointerId); } catch { /* بی‌صدا */ }
  }
  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2 && pinch) {
      const pts = [...pointers.values()];
      const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      view.targetFov = clamp((pinch.fov * pinch.dist) / dist, 24, 82);
      return;
    }
    view.targetAz -= dx * 0.14;
    view.targetPitch = clamp(view.targetPitch - dy * 0.1, -6, 78);
    notifyView();
  }
  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) dom.style.cursor = 'grab';
  }
  function onWheel(e) {
    e.preventDefault();
    view.targetFov = clamp(view.targetFov + clamp(e.deltaY, -120, 120) * 0.04, 24, 82);
  }
  dom.addEventListener('pointerdown', onDown);
  dom.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.style.cursor = 'grab';
  dom.style.touchAction = 'none';

  /* ---------- به‌روزرسانی آسمان برای زمان/شهر داده‌شده ---------- */
  let skyMeta = { sunAlt: -10, moonAlt: 6, night: 0 };
  let sunsetAz = 270;
  let viewInitialized = false;
  function circularMeanDeg(a, b) {
    const x = Math.cos(a * DEG) + Math.cos(b * DEG);
    const y = Math.sin(a * DEG) + Math.sin(b * DEG);
    return ((Math.atan2(y, x) / DEG) + 360) % 360;
  }
  function setSky(city, sunsetJD, offsetMin) {
    if (!city || !Number.isFinite(sunsetJD)) return;
    const jd = sunsetJD + offsetMin / 60;
    const snap = skySnapshot(jd, city);
    const sunDir = dirFromAltAz(snap.sunAlt, snap.sunAz);
    const moonDir = dirFromAltAz(snap.moonAlt, snap.moonAz);
    skyUniforms.uSunDir.value.copy(sunDir).normalize();
    sunsetAz = circularMeanDeg(snap.sunAz, snap.moonAz);
    if (!viewInitialized) {
      viewInitialized = true;
      view.az = sunsetAz;
      view.targetAz = sunsetAz;
    }
    // خورشید نمایشی کمی بالاتر از افق (به‌اندازهٔ شکست جو و لبهٔ بالایی قرص) تا غروبش دیده شود
    const sunAltDisp = snap.sunAlt + 0.9;
    const sunDirDisp = dirFromAltAz(sunAltDisp, snap.sunAz);
    sunGroup.position.copy(sunDirDisp).multiplyScalar(OBJECT_R);
    sunGroup.visible = snap.sunAlt > -12;
    moonGroup.position.copy(moonDir).multiplyScalar(OBJECT_R);
    // جهت نور خورشید روی ماه: خورشید بسیار دورتر از ماه است، پس راستای نور از ماه به خورشید
    // عملاً همان راستای زمین→خورشید است (نه اختلاف دو بردار هم‌فاصله که فاز را اشتباه نشان می‌دهد)
    moonMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    moonGroup.visible = snap.moonAlt > -8;
    moonLabel.visible = snap.moonAlt > -1;
    sunLabel.visible = snap.sunAlt > -2.5;
    const night = clamp((-snap.sunAlt - 4.5) / 9, 0, 1);
    skyMeta = { sunAlt: snap.sunAlt, moonAlt: snap.moonAlt, night, sunAz: snap.sunAz, moonAz: snap.moonAz };
    stars.material.opacity = 0.92 * night;
    starGroup.visible = night > 0.02;
    const dusk = clamp(1 - Math.abs(snap.sunAlt + 3) / 9, 0, 1);
    sunGlow1.material.opacity = 0.45 + dusk * 0.35;
    sunGlow2.material.opacity = 0.22 + dusk * 0.26;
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
    // گردی نرم دید و زوم
    const k = 1 - Math.exp(-9 * dt);
    view.az += (view.targetAz - view.az) * k;
    view.pitch += (view.targetPitch - view.pitch) * k;
    view.fov += (view.targetFov - view.fov) * k;
    applyCamera();
    skyUniforms.uTime.value = tAcc;
    sunMat.uniforms.uTime.value = tAcc;
    if (callbacks.onFrame) callbacks.onFrame({ sunAlt: skyMeta.sunAlt, moonAlt: skyMeta.moonAlt });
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
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  return {
    setSky,
    setView(az, pitch, fov) {
      // «غرب» به سمت نقطهٔ غروب واقعی خورشید و هلال (نه غرب جغرافیایی) می‌چرخد
      if (az !== undefined) view.targetAz = az === 270 ? sunsetAz : az;
      if (pitch !== undefined) view.targetPitch = clamp(pitch, -6, 78);
      if (fov !== undefined) view.targetFov = clamp(fov, 24, 82);
      notifyView(true);
    },
    getView() {
      return { az: view.targetAz, pitch: view.targetPitch };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('wheel', onWheel);
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}
