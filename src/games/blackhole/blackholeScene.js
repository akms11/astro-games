// صحنهٔ سه‌بعدی «لبهٔ افق»: شبیه‌سازی سیاه‌چاله با رهگیری پرتوهای خمیده (همگرایی گرانشی شوارتزشیلد)
// در شیدر GLSL + قرص برافزایشی چرخان با دوپلر نسبیتی، سایهٔ سیاه‌چاله، حلقهٔ فوتونی و کاوشگر بازی

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  disposeScene,
  disposeRenderer,
} from '../../engine/three.js';
import { makeParticleSystem, makeEnvironment } from '../../engine/particles.js';
import { makeGlowTexture, makeHaloTexture } from '../../engine/textures.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';

const TAU = Math.PI * 2;
const RS_WORLD = 9.0; // شعاع افق رویداد (واحد صحنه)
const SHIP_Y = 5.5;
const START_R = 62;
const GRAV = 2600;
const THRUST = 27;
const PULSE_IMPULSE = 20;
const PULSE_COST = 0.28;
const PULSE_CD = 1.8;
const COLLECT_R = 5.0;
const BEACON_TOTAL = 16;
const ORBIT_K = 11.5;
const CAPTURE_R3 = RS_WORLD * 1.06;
const DANGER_R3 = RS_WORLD * 1.95;

export const BLACKHOLE_FACTS = [
  'افق رویداد مرزی است که هیچ چیز — حتی نور — نمی‌تواند از آن بگریزد؛ شعاع آن برای یک سیاه‌چالهٔ ۱۰ میلیون خورشیدی حدود ۳۰ میلیون کیلومتر است.',
  'کرهٔ فوتونی در ۱٫۵ برابر شعاع افق رویداد قرار دارد؛ نور آنجا آن‌قدر خم می‌شود که می‌تواند چند بار دور سیاه‌چاله بچرخد و حلقهٔ روشن دور سایه را بسازد.',
  'قرص برافزایشی از گاز و غبار داغی ساخته شده که با سرعتی نزدیک به سرعت نور می‌چرخد؛ گاز نزدیک سیاه‌چاله آن‌قدر داغ است که پرتو ایکس می‌تابد.',
  'اثر دوپلر نسبیتی: سمتی از قرص که به سوی ناظر می‌آید درخشان‌تر و آبی‌تر و سمت دورشونده کم‌نورتر و سرخ‌تر دیده می‌شود؛ در تصویر این بازی هم همین اختلاف روشنایی قرص را می‌بینی.',
  'نزدیک سیاه‌چاله زمان کندتر می‌گذرد؛ برای ناظری در فاصلهٔ دور، ساعتِ کاوشگر نزدیک افق رویداد کندتر کار می‌کند (اتساع زمان گرانشی). در فیلم میان‌ستاره‌ای هم اختلاف ساعت میان سیارهٔ میلر و کشتی از همین اثر بود.',
  'اگر خورشید ما به سیاه‌چاله‌ای با همان جرم تبدیل می‌شد، شعاع افق رویدادش تنها حدود ۳ کیلومتر بود؛ سیاه‌چاله‌ها لزوماً غول‌آسا نیستند، فقط فوق‌العاده چگال‌اند.',
  'شعاع شوارتزشیلد (Rs) با جرم سیاه‌چاله خطی بزرگ می‌شود: Rs ≈ ۲٫۹۵ کیلومتر به ازای هر جرم خورشیدی. اگر زمین به سیاه‌چاله تبدیل می‌شد، Rs آن کمتر از یک سانتی‌متر (حدود ۹ میلی‌متر) بود!',
  'در مدل سادهٔ شوارتزشیلد، درونی‌ترین مدار دایره‌ای پایدار («حد ایزو» یا ISCO) در ۳ برابر Rs قرار دارد؛ داخل آن هیچ مدار پایداری نیست و ماده به سرعت به درون می‌افتد.',
  '«کشیده‌شدن اسپاگتی»: نزدیک سیاه‌چالهٔ کوچک، اختلاف کشش گرانشی میان سر و پا آن‌قدر زیاد است که جسم را به رشته‌های باریک می‌کشد؛ اما در افق رویداد یک سیاه‌چالهٔ فوق‌سنگین این اختلاف کم است و فضانورد سالم از آن عبور می‌کند.',
  'تابش هاوکینگ: با ترکیب مکانیک کوانتومی و گرانش، استیون هاوکینگ نشان داد سیاه‌چاله‌ها به‌آرامی انرژی تابش می‌کنند و به‌مرور تبخیر می‌شوند؛ این تابش برای سیاه‌چاله‌های ستاره‌ای فوق‌العاده ضعیف است.',
  'جت‌های نسبیتی: وقتی سیاه‌چاله ماده و گاز اطراف خود را می‌بلعد، بخشی از آن را در دو جت باریک و پرانرژی از دو قطب خود به فضا پرتاب می‌کند. برخی اختروش‌ها و هسته‌های کهکشانی فعال چنین جت‌هایی دارند.',
  'چرا قرص تخت است؟ مادهٔ در حال بلعیده‌شدن به دلیل پایستگی تکانهٔ زاویه‌ای دور سیاه‌چاله صفحه‌های چرخانی می‌سازد و به شکل دیسکی تخت و چرخان درمی‌آید، نه توپی از گاز.',
  'سیاه‌چالهٔ سرخوش (Gargantua) در فیلم میان‌ستاره‌ای: همگرایی گرانشی نور پشت قرص را بالا و پایین سایه خم می‌کند و تصویری حلقه‌وار می‌سازد؛ سازندگان فیلم برای صحنه‌های آن با فیزیک‌دانان و شیدرهای نسبیتی مشورت کردند.',
  'تلسکوپ افق رویداد (EHT) با به هم دوختن دادهٔ تلسکوپ‌های سراسر زمین، نخستین تصویر سایهٔ سیاه‌چالهٔ M87* را در ۲۰۱۹ و سپس کمان A* در مرکز راه شیری را در ۲۰۲۲ منتشر کرد.',
  'M87* در کهکشان سنبله حدود ۶٫۵ میلیارد برابر خورشید جرم دارد و سایه‌اش از کل منظومهٔ شمسی بزرگ‌تر است؛ کمان A* حدود ۴ میلیون برابر خورشید جرم دارد و حدود ۲۷ هزار سال نوری با ما فاصله دارد.',
  'چگونه سیاه‌چاله ساخته می‌شود؟ سنگین‌ترین ستاره‌ها در پایان عمر در انفجار ابرنواختری فرو می‌پاشند؛ اگر هستهٔ باقی‌مانده از حدود ۲ تا ۳ جرم خورشیدی سنگین‌تر باشد، به سیاه‌چاله تبدیل می‌شود. نخستین سیاه‌چالهٔ شناسایی‌شده، Cygnus X-1 در حدود ۷ هزار سال نوری ماست.',
];

const VS_BG = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

const FS_BG = /* glsl */ `
  precision highp float;
  uniform vec3 uCamPos;
  uniform mat3 uCamRot;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform float uTime;
  uniform float uDiskInner;
  uniform float uDiskOuter;
  uniform float uQuality;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm2(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vnoise2(p);
      p = p * 2.03 + vec2(11.7, 5.3);
      a *= 0.5;
    }
    return s;
  }
  vec3 starLayer(vec3 d, vec2 scale, float thresh) {
    vec2 uv = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0)));
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash21(id + 17.0);
    if (h < thresh) return vec3(0.0);
    vec2 off = (vec2(hash21(id + 1.3), hash21(id + 5.7)) - 0.5) * 0.72;
    float dist = length(f - off);
    float b = smoothstep(0.075, 0.0, dist) * (0.45 + 0.55 * hash21(id + 9.1));
    vec3 tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.72), hash21(id + 3.3));
    return tint * b;
  }
  vec3 background(vec3 d) {
    vec3 col = vec3(0.0);
    col += starLayer(d, vec2(44.0, 22.0), 0.86) * 1.05;
    col += starLayer(d, vec2(88.0, 44.0), 0.93) * 0.42;
    // نوار کهکشان راه شیری
    vec3 n = normalize(vec3(0.45, 0.72, 0.52));
    float band = exp(-pow(dot(d, n) / 0.26, 2.0));
    float lon = atan(d.z, d.x);
    float cloud = fbm2(vec2(lon * 2.2, d.y * 4.0) + 3.0);
    float dust = fbm2(vec2(lon * 5.0 + 1.7, d.y * 9.0));
    col += band * (vec3(0.075, 0.06, 0.19) * (0.3 + cloud) + vec3(0.15, 0.09, 0.22) * smoothstep(0.45, 0.82, cloud) * 0.5);
    col *= 1.0 - 0.32 * band * smoothstep(0.48, 0.85, dust);
    float neb = fbm2(vec2(lon * 1.3 + 4.2, d.y * 2.6) + 7.0);
    col += vec3(0.035, 0.12, 0.2) * smoothstep(0.56, 0.9, neb) * 0.24;
    float neb2 = fbm2(vec2(lon * 1.7 - 2.0, d.y * 3.1) + 1.3);
    col += vec3(0.12, 0.04, 0.17) * smoothstep(0.6, 0.92, neb2) * 0.22;
    return col;
  }
  vec3 diskColor(float r, float phi, vec3 p) {
    float t = clamp((r - uDiskInner) / (uDiskOuter - uDiskInner), 0.0, 1.0);
    float omega = 4.2 / pow(r, 1.5);
    float swirl = phi - uTime * omega * 1.1;
    vec2 q = vec2(cos(swirl), sin(swirl)) * (1.7 * r) + vec2(r * 2.2, r * 0.8);
    float turb = fbm2(q * 1.05 + vec2(0.0, uTime * 0.05));
    float fine = fbm2(q * 2.9 - vec2(uTime * 0.07, 0.0));
    float radial = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.7, 1.0, t));
    float rings = 0.72 + 0.2 * sin(r * 9.5 + turb * 3.2) + 0.09 * sin(r * 21.0);
    float dens = radial * rings * (0.42 + 0.95 * turb) * (0.68 + 0.42 * fine);
    vec3 hot = vec3(1.75, 1.45, 1.12);
    vec3 mid = vec3(1.5, 0.7, 0.25);
    vec3 cool = vec3(0.62, 0.17, 0.06);
    vec3 col = mix(hot, mid, smoothstep(0.0, 0.42, t));
    col = mix(col, cool, smoothstep(0.42, 1.0, t));
    // دوپلر نسبیتی: سمت نزدیک‌شونده درخشان‌تر و آبی‌تر
    vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
    vec3 toCam = normalize(uCamPos - p);
    float beta = min(0.6, 0.47 * sqrt(uDiskInner / max(r, 0.1)));
    float g = inversesqrt(max(1.0 - beta * beta, 0.05));
    float cosT = dot(vdir, toCam);
    float D = 1.0 / max(0.2, g * (1.0 - beta * cosT));
    col *= clamp(pow(D, 3.0), 0.16, 3.6);
    col = mix(col, col * vec3(0.78, 0.94, 1.4), clamp((D - 1.02) * 2.2, 0.0, 1.0));
    col = mix(col, col * vec3(1.34, 0.74, 0.46), clamp((0.98 - D) * 2.2, 0.0, 1.0));
    col += vec3(1.0, 0.82, 0.56) * pow(1.0 - smoothstep(0.0, 0.14, t), 2.0) * 1.4;
    return col * dens;
  }
  void main() {
    vec2 ndc = vUv * 2.0 - 1.0;
    vec3 dirCam = normalize(vec3(ndc.x * uAspect * uTanHalfFov, ndc.y * uTanHalfFov, -1.0));
    vec3 rd = normalize(uCamRot * dirCam);
    vec3 p = uCamPos;
    vec3 v = rd;
    vec3 hvec = cross(p, v);
    float h2 = dot(hvec, hvec);
    vec3 col = vec3(0.0);
    float trans = 1.0;
    bool captured = false;
    int maxSteps = int(118.0 * uQuality);
    for (int i = 0; i < 118; i++) {
      if (i >= maxSteps) break;
      float r2 = dot(p, p);
      float r = sqrt(r2);
      if (r < 1.0) { captured = true; break; }
      if (r > 21.0 && dot(p, v) > 0.0) break;
      float dt = clamp(0.06 * r, 0.02, 0.95);
      if (r < 3.6) dt = min(dt, 0.045 + 0.035 * r);
      if (r > 9.0) dt = max(dt, 0.55);
      vec3 pPrev = p;
      // شتاب ژئودزیک نور در شوارتزشیلد (Rs=1)
      vec3 acc = -1.5 * h2 * p / (r2 * r2 * r);
      vec3 vMid = v + acc * (dt * 0.5);
      vec3 pNew = p + vMid * dt;
      float rn2 = dot(pNew, pNew);
      float rn = sqrt(rn2);
      vec3 accNew = -1.5 * h2 * pNew / (rn2 * rn2 * rn);
      v = v + accNew * dt;
      p = pNew;
      // برخورد با صفحهٔ قرص برافزایشی
      if (pPrev.y * p.y < 0.0) {
        float f = pPrev.y / (pPrev.y - p.y);
        vec3 hit = mix(pPrev, p, f);
        float rr = length(hit.xz);
        if (rr > uDiskInner && rr < uDiskOuter) {
          float phi = atan(hit.z, hit.x);
          vec3 dc = diskColor(rr, phi, hit);
          float lum = dot(dc, vec3(0.3, 0.5, 0.2));
          col += dc * trans * 0.55;
          trans *= 1.0 - clamp(lum * 0.6, 0.0, 0.85);
          if (trans < 0.025) break;
        }
      }
    }
    if (!captured) {
      col += background(normalize(v)) * trans;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const VS_BG_GLSL = null;

/* ============================================================
   ساخت صحنه
============================================================ */
export function createBlackholeScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const isNarrowView = () => container.clientWidth / Math.max(1, container.clientHeight) < 0.85;
  const camera = new THREE.PerspectiveCamera(isNarrowView() ? 58 : 48, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 900);
  const renderer = createRenderer(container);
  renderer.shadowMap.enabled = false;
  const { composer, bloom, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.44,
    radius: 0.56,
    threshold: 0.86,
    vignette: 0.34,
    grain: 0.02,
    chroma: 0.0009,
  });
  const isCoarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const lowPower = isCoarse || (container.clientWidth || 1) < 700;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.2 : 1.5));

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const env = makeEnvironment(renderer, {
    top: '#05060f',
    horizon: '#ff9a4a',
    bottom: '#1a0a08',
    sun: '#fff0d0',
  });

  /* ---------- پس‌زمینهٔ سیاه‌چاله (شیدر رهگیری پرتو) ---------- */
  const bgUniforms = {
    uCamPos: { value: new THREE.Vector3(0, 3, -12) },
    uCamRot: { value: new THREE.Matrix3() },
    uTanHalfFov: { value: Math.tan((48 * Math.PI) / 360) },
    uAspect: { value: camera.aspect },
    uTime: { value: 0 },
    uDiskInner: { value: 2.3 },
    uDiskOuter: { value: 6.4 },
    uQuality: { value: lowPower ? 0.72 : 1.0 },
  };
  const bgMat = new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    vertexShader: VS_BG,
    fragmentShader: FS_BG,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bgMesh.frustumCulled = false;
  bgMesh.renderOrder = -100;
  scene.add(bgMesh);

  /* ---------- نورها ---------- */
  const diskLight = new THREE.PointLight(0xffa050, 950, 300, 2);
  scene.add(diskLight);
  const hemi = new THREE.HemisphereLight(0x8fa8ff, 0x2a1010, 0.9);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xbfd4ff, 1.5);
  keyLight.position.set(-40, 70, -60);
  scene.add(keyLight);

  /* ---------- حلقهٔ راهنمای مرز خطر (هم‌صفحهٔ کاوشگر) ---------- */
  {
    const dangerR = Math.sqrt(Math.max(1, (DANGER_R3 * RS_WORLD) ** 2 - SHIP_Y * SHIP_Y));
    const pts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * TAU;
      pts.push(new THREE.Vector3(Math.cos(a) * dangerR, SHIP_Y - 0.35, Math.sin(a) * dangerR));
    }
    const ring = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineDashedMaterial({ color: 0xff6b7a, transparent: true, opacity: 0.42, dashSize: 1.1, gapSize: 0.8, depthWrite: false })
    );
    ring.computeLineDistances();
    scene.add(ring);
  }

  /* ---------- کاوشگر ---------- */
  const ship = new THREE.Group();
  scene.add(ship);
  const shipInner = new THREE.Group();
  ship.add(shipInner);
  // بافت پنل و خطوط بدنهٔ کاوشگر
  const hullPanelTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const rr = mulberry32(404);
    g.fillStyle = '#e9edf5';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const v = 205 + Math.floor(rr() * 40);
      g.fillStyle = `rgba(${v},${v + 2},${Math.min(255, v + 8)},${0.18 + rr() * 0.25})`;
      g.fillRect(rr() * 256, rr() * 256, 8 + rr() * 26, 1 + rr() * 2);
    }
    g.strokeStyle = 'rgba(92,104,132,0.6)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const q = i * 64 + 0.5;
      g.beginPath(); g.moveTo(0, q); g.lineTo(256, q); g.stroke();
      g.beginPath(); g.moveTo(q, 0); g.lineTo(q, 256); g.stroke();
    }
    g.fillStyle = 'rgba(214,162,60,0.85)';
    g.fillRect(0, 186, 256, 8);
    g.fillStyle = 'rgba(70,150,220,0.7)';
    g.fillRect(40, 26, 26, 10);
    g.fillRect(150, 210, 46, 8);
    for (let i = 0; i < 28; i++) {
      g.fillStyle = 'rgba(48,58,82,0.6)';
      g.fillRect(8 + rr() * 236, 8 + Math.floor(rr() * 4) * 64, 3, 3);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  })();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hullPanelTex, bumpMap: hullPanelTex, bumpScale: 0.04, roughness: 0.32, metalness: 0.62, envMap: env, envMapIntensity: 1.05 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c2234, roughness: 0.42, metalness: 0.68, envMap: env, envMapIntensity: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd6a23c, roughness: 0.28, metalness: 0.88, envMap: env, envMapIntensity: 1.3 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x9ff0ff, emissive: 0x4fd8ff, emissiveIntensity: 2.0, roughness: 0.2 });
  const emberMat = new THREE.MeshStandardMaterial({ color: 0xffb070, emissive: 0xff7a2a, emissiveIntensity: 2.0, roughness: 0.3 });
  const sp = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = shipInner) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };
  // بدنهٔ اصلی کاوشگر (رو به +z)
  sp(new THREE.CapsuleGeometry(0.62, 1.7, 8, 16), hullMat, 0, 0, 0, Math.PI / 2, 0, 0);
  sp(new THREE.ConeGeometry(0.6, 1.5, 16), hullMat, 0, 0, 2.15, Math.PI / 2, 0, 0);
  sp(new THREE.CylinderGeometry(0.58, 0.68, 0.5, 20), darkMat, 0, 0, -1.55, Math.PI / 2, 0, 0);
  sp(new THREE.TorusGeometry(0.68, 0.07, 8, 24), goldMat, 0, 0, -1.25);
  sp(new THREE.TorusGeometry(0.66, 0.055, 8, 24), goldMat, 0, 0, 0.85);
  // کابین شیشه‌ای
  sp(new THREE.SphereGeometry(0.44, 16, 12), glowMat, 0, 0.42, 0.45, 0, 0, 0, shipInner).scale.set(0.85, 0.62, 1.5);
  sp(new THREE.CylinderGeometry(0.035, 0.045, 1.1, 6), darkMat, -0.32, 0.62, 0.2, 0.15, 0, 0.12);
  sp(new THREE.SphereGeometry(0.075, 8, 8), emberMat, -0.3, 1.18, 0.12);
  // بالک‌ها و رادیاتورها
  [-1, 1].forEach((sgn) => {
    const wing = sp(new THREE.BoxGeometry(1.9, 0.1, 0.85), hullMat, sgn * 1.32, -0.05, -0.55);
    wing.rotation.y = sgn * 0.28;
    wing.rotation.z = sgn * 0.1;
    const radiator = sp(new THREE.BoxGeometry(1.3, 0.04, 0.55), goldMat, sgn * 1.38, 0.02, -0.52);
    radiator.rotation.y = sgn * 0.28;
    radiator.rotation.z = sgn * 0.1;
    const tip = sp(new THREE.BoxGeometry(0.09, 0.5, 0.55), darkMat, sgn * 2.22, 0.14, -0.86);
    tip.rotation.z = sgn * -0.24;
    const lamp = sp(new THREE.SphereGeometry(0.08, 8, 8), sgn < 0 ? emberMat : glowMat, sgn * 2.3, 0.38, -0.86);
    void lamp;
    // موتورهای پشتی
    sp(new THREE.CylinderGeometry(0.25, 0.32, 0.75, 12), darkMat, sgn * 0.5, 0, -1.95, Math.PI / 2, 0, 0);
    sp(new THREE.TorusGeometry(0.3, 0.055, 8, 16), goldMat, sgn * 0.5, 0, -2.3);
  });
  // شعله‌های موتور
  const flames = [];
  [-0.5, 0.5].forEach((x) => {
    const flame = sp(
      new THREE.ConeGeometry(0.24, 2.6, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      x,
      0,
      -3.65,
      -Math.PI / 2
    );
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x7fe0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(x, 0, -2.5);
    glow.scale.setScalar(2.6);
    shipInner.add(glow);
    flames.push({ flame, glow });
  });
  // سپر/حلقهٔ کمکی جلوی کاوشگر
  const sensorRing = sp(new THREE.TorusGeometry(0.5, 0.035, 8, 24), glowMat, 0, 0, 1.85);
  void sensorRing;
  ship.scale.setScalar(2.5);

  /* ---------- بسته‌های داده (۱۶ مهرهٔ مداری) ---------- */
  const beaconGeo = new THREE.OctahedronGeometry(1.15, 0);
  const beaconRingGeo = new THREE.TorusGeometry(2.15, 0.085, 8, 30);
  const beaconCoreGeo = new THREE.SphereGeometry(0.52, 14, 10);
  const beacons = [];
  {
    const rings = [
      { n: 6, r0: 22, r1: 30, mult: 3, color: 0x8ff2ff },
      { n: 5, r0: 35, r1: 46, mult: 2, color: 0xffd166 },
      { n: 5, r0: 52, r1: 68, mult: 1, color: 0xc8a8ff },
    ];
    const rr = mulberry32(4242);
    rings.forEach((ring) => {
      for (let i = 0; i < ring.n; i++) {
        const r = ring.r0 + rr() * (ring.r1 - ring.r0);
        let ang = rr() * TAU;
        // دور از نقطهٔ شروع کاوشگر نگه دار
        for (let k = 0; k < 6; k++) {
          const bx = Math.cos(ang) * r;
          const bz = Math.sin(ang) * r;
          if (Math.hypot(bx - 0, bz + START_R) > 17) break;
          ang += 0.55;
        }
        const grp = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: ring.color });
        const gem = new THREE.Mesh(beaconGeo, mat);
        gem.scale.set(0.85, 1.55, 0.85);
        grp.add(gem);
        const core = new THREE.Mesh(beaconCoreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
        grp.add(core);
        const ringMesh = new THREE.Mesh(beaconRingGeo, mat);
        ringMesh.rotation.set(rr() * 3, rr() * 3, 0);
        grp.add(ringMesh);
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: glowTex, color: ring.color, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        glow.scale.setScalar(8.5);
        grp.add(glow);
        scene.add(grp);
        beacons.push({
          index: beacons.length,
          r,
          ang,
          omega: (ORBIT_K / Math.pow(r, 1.5)) * (0.85 + rr() * 0.3),
          dir: 1,
          mult: ring.mult,
          color: ring.color,
          grp,
          gem,
          ringMesh,
          glow,
          phase: rr() * TAU,
          x: Math.cos(ang) * r,
          z: Math.sin(ang) * r,
          collected: false,
        });
      }
    });
  }

  /* ---------- ذرات ---------- */
  const sparkCyan = makeParticleSystem(scene, { count: 220, color: 0x8fe8ff, additive: true, alphaScale: 1, pointScale: 140, gravity: 0 });
  const sparkGold = makeParticleSystem(scene, { count: 200, color: 0xffd166, additive: true, alphaScale: 1, pointScale: 140, gravity: 0 });
  const sparkEmber = makeParticleSystem(scene, { count: 220, color: 0xff9a4a, additive: true, alphaScale: 1, pointScale: 140, gravity: 0 });

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    running: false,
    dead: false,
    won: false,
    px: 0,
    pz: -START_R,
    vx: 0,
    vz: 0,
    yaw: 0,
    energy: 1,
    pulseCd: 0,
    pulseAnim: 0,
    score: 0,
    chain: 1,
    comboTimer: 0,
    maxChain: 1,
    collected: 0,
    total: BEACON_TOTAL,
    factIdx: 0,
    thrusting: 0,
    r3d: Math.hypot(START_R, SHIP_Y),
    clockFactor: 1,
    danger: false,
    directHit: false,
  };
  const input = { mx: 0, my: 0 };

  const ZOOM_MIN = 58;
  const ZOOM_MAX = 380;
  function defaultDist() {
    return isNarrowView() ? 248 : 102;
  }
  const cam = {
    yaw: Math.PI,
    wantYaw: Math.PI,
    el: 0.29,
    wantEl: 0.29,
    dist: defaultDist(),
    wantDist: defaultDist(),
    target: new THREE.Vector3(0, 2.5, 0),
    shake: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    pointerId: null,
    pinchDist: 0,
  };
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const basisM = new THREE.Matrix3();

  function updateBeaconPositions(dt) {
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      if (b.collected) continue;
      b.ang += b.omega * b.dir * dt;
      b.x = Math.cos(b.ang) * b.r;
      b.z = Math.sin(b.ang) * b.r;
      b.grp.position.set(b.x, SHIP_Y + Math.sin(state.time * 1.3 + b.phase) * 0.7, b.z);
      b.gem.rotation.y = state.time * 1.4 + b.phase;
      b.gem.rotation.x = Math.sin(state.time * 1.1 + b.phase) * 0.35;
      b.ringMesh.rotation.z = state.time * 0.9 + b.phase;
      b.ringMesh.rotation.x += dt * 0.4;
      const k = 1 + Math.sin(state.time * 3 + b.phase) * 0.1;
      b.gem.scale.set(0.85 * k, 1.55 * k, 0.85 * k);
      b.glow.scale.setScalar(8.5 + Math.sin(state.time * 2.4 + b.phase) * 1.1);
    }
  }

  function bumpChain() {
    if (state.comboTimer > 0) state.chain = Math.min(6, state.chain + 1);
    else state.chain = 1;
    state.comboTimer = 7.5;
    if (state.chain > state.maxChain) state.maxChain = state.chain;
  }

  function collectBeacon(b) {
    if (!b || b.collected) return;
    b.collected = true;
    b.grp.visible = false;
    state.collected += 1;
    bumpChain();
    const gained = 100 * b.mult * state.chain;
    state.score += gained;
    state.energy = Math.min(1, state.energy + 0.3);
    const py = SHIP_Y + Math.sin(state.time * 1.3 + b.phase) * 0.7;
    sparkGold.burst({ x: b.x, y: py, z: b.z, n: 26, speed: 7, life: 0.8, size: 1.05, grow: 0.9, up: 0.5, spread: 1.4, drag: 1.3 });
    sparkCyan.burst({ x: b.x, y: py, z: b.z, n: 20, speed: 5.5, life: 0.7, size: 0.95, grow: 0.8, up: 0.3, spread: 1.4, drag: 1.3 });
    cam.shake = Math.max(cam.shake, 0.16);
    sounds.pickup();
    if (state.chain >= 3) sounds.starSparkle();
    if (callbacks.onCollect) {
      callbacks.onCollect({
        gained,
        chain: state.chain,
        mult: b.mult,
        collected: state.collected,
        total: state.total,
      });
    }
    // هر چند بسته، یک نکتهٔ علمی از سیاه‌چاله
    if (state.collected === 1 || state.collected % 4 === 0) {
      const fact = BLACKHOLE_FACTS[state.factIdx % BLACKHOLE_FACTS.length];
      state.factIdx += 1;
      if (callbacks.onFact) callbacks.onFact({ fact, title: 'نکتهٔ اخترفیزیکی' });
    }
    if (state.collected >= state.total && !state.won) {
      state.won = true;
      sounds.missionWin();
      if (callbacks.onVictory) {
        callbacks.onVictory({ score: state.score, maxChain: state.maxChain, time: state.time, collected: state.collected, total: state.total });
      }
    }
  }

  function dieAtHorizon() {
    if (state.dead || state.won) return;
    state.dead = true;
    sparkEmber.burst({ x: state.px, y: SHIP_Y, z: state.pz, n: 90, speed: 16, life: 1.3, size: 1.3, grow: 1.1, up: 0, spread: 1.4, drag: 0.9 });
    sparkCyan.burst({ x: state.px, y: SHIP_Y, z: state.pz, n: 50, speed: 11, life: 1.0, size: 1.15, grow: 0.9, up: 0, spread: 1.4, drag: 0.9 });
    cam.shake = 0.9;
    sounds.shieldDown();
    if (callbacks.onDeath) callbacks.onDeath({ score: state.score, maxChain: state.maxChain, time: state.time, collected: state.collected, total: state.total });
  }

  function requestPulse() {
    const s = state;
    if (!s.running || s.dead || s.won || s.pulseCd > 0 || s.energy < PULSE_COST) return false;
    let dx = s.vx;
    let dz = s.vz;
    let len = Math.hypot(dx, dz);
    if (len > 1.5) {
      dx /= len;
      dz /= len;
    } else {
      const f = cameraForward();
      const r = cameraRight(f.x, f.z);
      dx = r.x * input.mx + f.x * input.my;
      dz = r.z * input.mx + f.z * input.my;
      len = Math.hypot(dx, dz);
      if (len > 0.1) {
        dx /= len;
        dz /= len;
      } else {
        const rr0 = Math.max(1, Math.hypot(s.px, s.pz));
        dx = s.pz / rr0;
        dz = -s.px / rr0;
      }
    }
    s.vx += dx * PULSE_IMPULSE;
    s.vz += dz * PULSE_IMPULSE;
    s.energy = Math.max(0, s.energy - PULSE_COST);
    s.pulseCd = PULSE_CD;
    s.pulseAnim = 1;
    sparkEmber.burst({ x: s.px, y: SHIP_Y, z: s.pz, n: 26, speed: 8, life: 0.55, size: 1.05, grow: 0.8, up: 0.5, spread: 1.4, drag: 1.2 });
    sounds.dash();
    cam.shake = Math.max(cam.shake, 0.22);
    return true;
  }

  function cameraForward() {
    // جهت «جلو» روی صفحهٔ حرکت (در جهت دید دوربین به سمت مرکز)
    const y = cam.yaw;
    return { x: -Math.sin(y), z: -Math.cos(y) };
  }
  function cameraRight(fx, fz) {
    // راستِ صفحه برای دوربین رو به مرکز (lookAt) برابر است با (−fz, fx)
    return { x: -fz, z: fx };
  }

  function updateShip(dt) {
    const s = state;
    s.pulseCd = Math.max(0, s.pulseCd - dt);
    s.energy = Math.min(1, s.energy + dt * 0.18);
    s.pulseAnim = damp(s.pulseAnim, 0, 4, dt);
    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) s.chain = 1;
    }
    let ax = 0;
    let az = 0;
    if (!s.dead && !s.won) {
      const f = cameraForward();
      const r = cameraRight(f.x, f.z);
      let mx = input.mx;
      let my = input.my;
      const ml = Math.hypot(mx, my);
      if (ml > 1) {
        mx /= ml;
        my /= ml;
      }
      ax = (r.x * mx + f.x * my) * THRUST;
      az = (r.z * mx + f.z * my) * THRUST;
      s.thrusting = damp(s.thrusting, ml > 0.08 ? 1 : 0, 8, dt);
    } else {
      s.thrusting = damp(s.thrusting, 0, 6, dt);
    }
    // گرانش نیوتنی-نسبیتی ساده به سمت سیاه‌چاله
    const r2 = s.px * s.px + s.pz * s.pz;
    const rr = Math.sqrt(r2) || 0.001;
    const gmag = GRAV / (r2 + 9);
    if (!s.won) {
      ax -= (s.px / rr) * gmag;
      az -= (s.pz / rr) * gmag;
    }
    s.vx += ax * dt;
    s.vz += az * dt;
    // میرایی فضایی ملایم برای کنترل آرکید
    const drag = Math.exp(-0.34 * dt);
    s.vx *= drag;
    s.vz *= drag;
    s.px += s.vx * dt;
    s.pz += s.vz * dt;

    // جهت‌گیری کاوشگر
    const sp = Math.hypot(s.vx, s.vz);
    if (sp > 1.2) s.yaw = Math.atan2(s.vx, s.vz);
    else if (Math.hypot(input.mx, input.my) > 0.1) {
      const f = cameraForward();
      const r = cameraRight(f.x, f.z);
      const dx = r.x * input.mx + f.x * input.my;
      const dz = r.z * input.mx + f.z * input.my;
      if (Math.hypot(dx, dz) > 0.01) s.yaw = Math.atan2(dx, dz);
    }

    // برخورد با بسته‌ها
    if (!s.dead && !s.won) {
      for (let i = 0; i < beacons.length; i++) {
        const b = beacons[i];
        if (b.collected) continue;
        const dx = b.x - s.px;
        const dz = b.z - s.pz;
        if (dx * dx + dz * dz < COLLECT_R * COLLECT_R) collectBeacon(b);
      }
    }

    // افق رویداد
    s.r3d = Math.sqrt(s.px * s.px + s.pz * s.pz + SHIP_Y * SHIP_Y);
    s.clockFactor = Math.sqrt(Math.max(0.03, 1 - RS_WORLD / Math.max(RS_WORLD * 1.02, s.r3d)));
    s.danger = s.r3d < DANGER_R3;
    if (!s.won && !s.dead && s.r3d < CAPTURE_R3) dieAtHorizon();

    // مدل کاوشگر
    const bob = Math.sin(s.time * 2.2) * 0.14;
    ship.position.set(s.px, SHIP_Y + bob, s.pz);
    ship.rotation.y = s.yaw;
    const turn = clamp((s.vx * Math.cos(s.yaw) - s.vz * Math.sin(s.yaw)) / 24, -1, 1);
    ship.rotation.z = damp(ship.rotation.z, -turn * 0.5, 6, dt);
    ship.rotation.x = damp(ship.rotation.x, s.thrusting * -0.06 + s.pulseAnim * 0.08, 6, dt);
    ship.visible = !s.dead || Math.floor(s.time * 12) % 2 === 0;
    flames.forEach(({ flame, glow }, i) => {
      const k = 0.7 + s.thrusting * 0.8 + s.pulseAnim * 0.9 + Math.sin(s.time * 30 + i * 2) * 0.08;
      flame.scale.set(1, k, 1);
      flame.material.opacity = 0.55 + Math.random() * 0.35;
      glow.scale.setScalar((1.9 + s.thrusting * 0.7 + s.pulseAnim * 0.8) * (0.95 + Math.random() * 0.1));
    });
    if (s.pulseAnim > 0.2) {
      const ring = tmpV2.set(s.pulseAnim * 14, 0.1, s.pulseAnim * 14);
      void ring;
    }

    // دنبالهٔ ذرات موتور هنگام رانش
    if (dt > 0 && s.running && !s.dead && (s.thrusting > 0.2 || s.pulseAnim > 0.15)) {
      const fxv = Math.sin(s.yaw);
      const fzv = Math.cos(s.yaw);
      if (Math.random() < 0.75) {
        sparkCyan.spawn({
          x: s.px - fxv * 3.6 * 1.2 + (Math.random() - 0.5) * 1.4,
          y: SHIP_Y + bob + (Math.random() - 0.5) * 0.9,
          z: s.pz - fzv * 3.6 * 1.2 + (Math.random() - 0.5) * 1.4,
          vx: -fxv * 6 + s.vx * 0.3 + (Math.random() - 0.5) * 1.8,
          vy: (Math.random() - 0.5) * 1.2,
          vz: -fzv * 6 + s.vz * 0.3 + (Math.random() - 0.5) * 1.8,
          life: 0.45 + Math.random() * 0.2,
          size: 0.95 + Math.random() * 0.4,
          grow: -0.4,
          drag: 1.2,
        });
      }
    }
  }

  function updateCamera(dt) {
    cam.yaw = damp(cam.yaw, cam.wantYaw, 6, dt);
    cam.el = damp(cam.el, cam.wantEl, 6, dt);
    cam.dist = damp(cam.dist, cam.wantDist, 5, dt);
    // در نمایشگرهای باریک، هدف دوربین پایین‌تر می‌رود تا سیاه‌چاله و کاوشگر بالای HUD بمانند
    cam.target.y = camera.aspect < 0.85 ? -12.5 : -4.5;
    const ce = Math.cos(cam.el);
    const px = cam.target.x + Math.sin(cam.yaw) * ce * cam.dist;
    const py = cam.target.y + Math.sin(cam.el) * cam.dist;
    const pz = cam.target.z + Math.cos(cam.yaw) * ce * cam.dist;
    camera.position.set(px, py, pz);
    if (cam.shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * cam.shake;
      camera.position.y += (Math.random() - 0.5) * cam.shake;
      camera.position.z += (Math.random() - 0.5) * cam.shake * 0.5;
      cam.shake = damp(cam.shake, 0, 5, dt);
    }
    camera.lookAt(cam.target);
    camera.updateMatrixWorld();
  }

  function updateBackgroundUniforms() {
    const e = camera.matrixWorld.elements;
    basisM.set(e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]);
    bgUniforms.uCamRot.value.copy(basisM);
    tmpV.copy(camera.position).multiplyScalar(1 / RS_WORLD);
    bgUniforms.uCamPos.value.copy(tmpV);
    bgUniforms.uTanHalfFov.value = Math.tan((camera.fov * Math.PI) / 360);
    bgUniforms.uAspect.value = camera.aspect;
    bgUniforms.uTime.value = state.time;
  }

  /* ---------- ورودی دوربین ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  dom.style.cursor = 'grab';
  const activePointers = new Map();
  function pinchSpread() {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      cam.dragging = true;
      cam.pointerId = e.pointerId;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    } else if (activePointers.size === 2) {
      cam.dragging = false;
      cam.pinchDist = pinchSpread();
    }
    try {
      dom.setPointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
  }
  function onPointerMove(e) {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size >= 2) {
      // دو انگشت: نزدیک/دور کردن برای زوم (در موبایل خیلی مفید است)
      const spread = pinchSpread();
      if (cam.pinchDist > 0 && spread > 0) {
        cam.wantDist = clamp((cam.wantDist * cam.pinchDist) / spread, ZOOM_MIN, ZOOM_MAX);
      }
      cam.pinchDist = spread;
      return;
    }
    if (!cam.dragging || e.pointerId !== cam.pointerId) return;
    const dx = e.clientX - cam.lastX;
    const dy = e.clientY - cam.lastY;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.wantYaw = clamp(cam.wantYaw - dx * 0.006, Math.PI - 2.3, Math.PI + 2.3);
    cam.wantEl = clamp(cam.wantEl + dy * 0.0045, 0.06, 1.2);
  }
  function onPointerUp(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) cam.pinchDist = 0;
    if (activePointers.size === 0) {
      cam.dragging = false;
      cam.pointerId = null;
      dom.style.cursor = 'grab';
    } else if (activePointers.size === 1 && e.pointerId === cam.pointerId) {
      const [id, pt] = [...activePointers.entries()][0];
      cam.pointerId = id;
      cam.lastX = pt.x;
      cam.lastY = pt.y;
      cam.dragging = true;
    }
  }
  function onWheel(e) {
    e.preventDefault();
    cam.wantDist = clamp(cam.wantDist + clamp(e.deltaY, -120, 120) * 0.08, ZOOM_MIN, ZOOM_MAX);
  }
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- ریست ---------- */
  function resetAll() {
    sparkCyan.clear();
    sparkGold.clear();
    sparkEmber.clear();
    beacons.forEach((b) => {
      b.collected = false;
      b.grp.visible = true;
    });
    const s = state;
    s.time = 0;
    s.dead = false;
    s.won = false;
    s.px = 0;
    s.pz = -START_R;
    s.vx = 0;
    s.vz = 0;
    s.yaw = 0;
    s.energy = 1;
    s.pulseCd = 0;
    s.pulseAnim = 0;
    s.score = 0;
    s.chain = 1;
    s.comboTimer = 0;
    s.maxChain = 1;
    s.collected = 0;
    s.factIdx = 0;
    s.thrusting = 0;
    s.r3d = Math.hypot(START_R, SHIP_Y);
    s.clockFactor = Math.sqrt(1 - RS_WORLD / s.r3d);
    s.danger = false;
    input.mx = 0;
    input.my = 0;
    cam.yaw = Math.PI;
    cam.wantYaw = Math.PI;
    cam.el = 0.29;
    cam.wantEl = 0.29;
    cam.dist = defaultDist();
    cam.wantDist = defaultDist();
    cam.wantYaw = Math.PI;
    cam.wantEl = 0.29;
    activePointers.clear();
    cam.dragging = false;
    cam.pinchDist = 0;
    cam.shake = 0;
    cam.dragging = false;
    ship.position.set(0, SHIP_Y, -START_R);
    ship.rotation.set(0, 0, 0);
    updateBeaconPositions(0);
    updateCamera(0.016);
  }

  /* ---------- خروجی HUD ---------- */
  function projectBeacon(b) {
    if (!b || b.collected) return null;
    tmpV.set(b.x, SHIP_Y + Math.sin(state.time * 1.3 + b.phase) * 0.7, b.z);
    tmpV2.copy(tmpV).sub(camera.position);
    camera.getWorldDirection(camDir);
    const inFront = tmpV2.dot(camDir) > 2;
    tmpV.project(camera);
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    return {
      sx: Math.round((tmpV.x * 0.5 + 0.5) * w),
      sy: Math.round((-tmpV.y * 0.5 + 0.5) * h),
      visible: inFront && tmpV.z > -1 && tmpV.z < 1,
      dist: Math.round(Math.hypot(b.x - state.px, b.z - state.pz)),
    };
  }

  function nearestBeacon() {
    let best = null;
    let bd = Infinity;
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      if (b.collected) continue;
      const d = (b.x - state.px) * (b.x - state.px) + (b.z - state.pz) * (b.z - state.pz);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  function buildSnapshot() {
    const s = state;
    const nb = nearestBeacon();
    return {
      score: s.score,
      chain: s.chain,
      comboTimer: Math.max(0, s.comboTimer),
      maxChain: s.maxChain,
      collected: s.collected,
      total: s.total,
      energy: s.energy,
      pulseCd: s.pulseCd,
      pulseReady: s.pulseCd <= 0.02 && s.energy >= PULSE_COST,
      pulseRatio: clamp(1 - s.pulseCd / PULSE_CD, 0, 1),
      r3d: s.r3d,
      rRs: s.r3d / RS_WORLD,
      clockFactor: s.clockFactor,
      danger: s.danger,
      dead: s.dead,
      won: s.won,
      time: s.time,
      nearest: nb ? projectBeacon(nb) : null,
      nearestMul: nb ? nb.mult : 1,
    };
  }

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (state.running) state.time += dt;
    updateBeaconPositions(state.running ? dt : 0);
    if (state.running) updateShip(dt);
    sparkCyan.update(dt);
    sparkGold.update(dt);
    sparkEmber.update(dt);
    updateCamera(dt);
    updateBackgroundUniforms();
    diskLight.position.set(state.px * 0.2, 8, state.pz * 0.2);
    if (fxPass) fxPass.uniforms.uTime.value = state.time;
    if (state.running) updateEngine(clamp(Math.hypot(state.vx, state.vz) / 40, 0, 1), state.thrusting * 0.5);
    hudClock += dt;
    if (hudClock > 0.07) {
      hudClock = 0;
      if (callbacks.onSnapshot) callbacks.onSnapshot(buildSnapshot());
    }
    composer.render();
    raf = requestAnimationFrame(animate);
  }

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    const prevDefault = defaultDist();
    camera.aspect = w / Math.max(1, h);
    camera.fov = isNarrowView() ? 58 : 48;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const nextDefault = defaultDist();
    if (nextDefault !== prevDefault && Math.abs(cam.wantDist - prevDefault) < prevDefault * 0.08) {
      cam.wantDist = nextDefault;
      cam.dist = nextDefault;
    }
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  resetAll();
  updateBackgroundUniforms();
  raf = requestAnimationFrame(animate);

  return {
    startMission() {
      stopEngine();
      resetAll();
      state.running = true;
      startEngine({ base: 36, range: 34, gain: 0.014 });
      if (callbacks.onSnapshot) callbacks.onSnapshot(buildSnapshot());
    },
    setRunning(v) {
      state.running = !!v;
      if (!state.running) updateEngine(0, 0);
    },
    setInput(mx, my) {
      input.mx = clamp(mx || 0, -1, 1);
      input.my = clamp(my || 0, -1, 1);
    },
    requestPulse() {
      return requestPulse();
    },
    zoomBy(factor) {
      const f = Number(factor) || 1;
      cam.wantDist = clamp(cam.wantDist * f, ZOOM_MIN, ZOOM_MAX);
      return cam.wantDist;
    },
    stopEngine() {
      stopEngine();
    },
    // ابزار آزمون خودکار (فقط DEV)
    devCollectNearest() {
      const b = nearestBeacon();
      if (b) collectBeacon(b);
      return { collected: state.collected, score: state.score };
    },
    devPlace(x, z) {
      state.px = x;
      state.pz = z;
      state.vx = 0;
      state.vz = 0;
      return { r3d: Math.sqrt(x * x + z * z + SHIP_Y * SHIP_Y) };
    },
    getState() {
      return { ...buildSnapshot(), px: state.px, pz: state.pz, vx: state.vx, vz: state.vz, yaw: state.yaw, camYaw: cam.yaw };
    },
    getCameraBasis() {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      return {
        pos: [e[12], e[13], e[14]],
        right: [e[0], e[1], e[2]],
        up: [e[4], e[5], e[6]],
        forward: [-e[8], -e[9], -e[10]],
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      stopEngine();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      env.dispose?.();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };
}

// جلوگیری از هشدار متغیرهای استفاده‌نشده
void VS_BG_GLSL;
