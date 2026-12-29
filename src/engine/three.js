// ابزارهای مشترک Three.js: رندرر، بلوم، شیدرها، ستاره‌ها و سحابی‌ها

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mulberry32, gaussian } from '../utils/noise.js';

export { THREE };

/* ============================================================
   شیدرهای مشترک
============================================================ */

export const GLSL_NOISE = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}
float fbm3(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return s;
}
`;

/* ============================================================
   رندرر و افکت‌ها
============================================================ */

let _deviceTier = null;

/** سطح توان دستگاه (برای کاهش بار گرافیکی روی موبایل و دستگاه‌های ضعیف) */
export function getDeviceTier() {
  if (_deviceTier) return _deviceTier;
  let mobile = false;
  let cores = 8;
  let memory = 8;
  try {
    mobile = window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
    cores = navigator.hardwareConcurrency || 8;
    memory = navigator.deviceMemory || 8;
  } catch {
    /* بی‌صدا */
  }
  const low = cores <= 4 || memory <= 4 || (mobile && Math.min(window.innerWidth || 1000, window.innerHeight || 1000) <= 400);
  const tier = low ? 'low' : mobile ? 'mid' : 'high';
  _deviceTier = {
    tier,
    low,
    mobile,
    isHigh: tier === 'high',
    maxPixelRatio: low ? 1.25 : mobile ? 1.5 : 2,
    stars: low ? 0.5 : mobile ? 0.68 : 1,
  };
  return _deviceTier;
}

/**
 * فرمان‌گر کیفیت تطبیقی: اگر میانگین زمان فریم از ۳۰ms بیشتر شد،
 * نسبت پیکسل را پله‌ای کم می‌کند و اگر دوباره روان شد، برمی‌گرداند.
 */
function attachAdaptiveQuality(renderer, baseRatio) {
  if (!renderer.userData) renderer.userData = {};
  let ratio = baseRatio;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let count = 0;
  let settle = 0;
  const stats = { ratio, fps: 60 };
  renderer.userData.performance = stats;
  const tick = (now) => {
    if (renderer.userData.__disposed) return;
    raf = requestAnimationFrame(tick);
    renderer.userData.__qualityRaf = raf;
    if (!last) {
      last = now;
      return;
    }
    const dt = now - last;
    last = now;
    if (dt > 250 || dt <= 0) return;
    acc += dt;
    count += 1;
    if (count < 40) return;
    const avg = acc / count;
    acc = 0;
    count = 0;
    stats.fps = 1000 / avg;
    if (settle > 0) {
      settle -= 1;
      return;
    }
    let next = ratio;
    if (avg > 30 && ratio > 0.7) {
      next = Math.max(0.7, +(ratio - 0.2).toFixed(2));
    } else if (avg > 22 && ratio > 0.85) {
      next = Math.max(0.75, +(ratio - 0.1).toFixed(2));
    } else if (avg < 18.5 && ratio < baseRatio - 0.01) {
      next = Math.min(baseRatio, +(ratio + 0.1).toFixed(2));
    }
    if (next !== ratio) {
      ratio = next;
      stats.ratio = ratio;
      settle = 2;
      renderer.setPixelRatio(ratio);
      const cb = renderer.userData.onPixelRatioChange;
      if (cb) cb(ratio);
    }
  };
  raf = requestAnimationFrame(tick);
  renderer.userData.__qualityRaf = raf;
}

export function createRenderer(container, { alpha = true, preserveDrawingBuffer = false, adaptive = true, pixelRatioCap = null } = {}) {
  const tier = getDeviceTier();
  const renderer = new THREE.WebGLRenderer({
    antialias: tier.tier !== 'low',
    alpha,
    powerPreference: 'high-performance',
    preserveDrawingBuffer,
  });
  const w = Math.max(1, container.clientWidth);
  const h = Math.max(1, container.clientHeight);
  const basePixelRatio = Math.min(window.devicePixelRatio || 1, pixelRatioCap || tier.maxPixelRatio);
  renderer.setPixelRatio(basePixelRatio);
  renderer.setSize(w, h);
  renderer.setClearColor(0x000000, alpha ? 0 : 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.classList.add('scene-canvas');
  container.appendChild(renderer.domElement);
  if (adaptive) attachAdaptiveQuality(renderer, basePixelRatio);
  return renderer;
}

const FINISH_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.028 },
    uChroma: { value: 0.0011 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.1 },
    uSharpen: { value: 0.32 },
    uTexel: { value: new THREE.Vector2(1 / 1440, 1 / 900) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uChroma;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uSharpen;
    uniform vec2 uTexel;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    void main() {
      vec2 q = vUv - 0.5;
      float r2 = dot(q, q);
      // انحراف رنگی بسیار ملایم در لبه‌ها
      vec2 off = q * (uChroma * (0.35 + r2 * 2.6));
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      // جزئیات را با یک فیلتر شارپ ملایم تیزتر می‌کنیم (حس دوربین سینمایی)
      vec3 nb = (
        texture2D(tDiffuse, vUv + vec2(uTexel.x * 1.4, 0.0)).rgb +
        texture2D(tDiffuse, vUv - vec2(uTexel.x * 1.4, 0.0)).rgb +
        texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y * 1.4)).rgb +
        texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y * 1.4)).rgb
      ) * 0.25;
      col += (col - nb) * uSharpen;
      // کنتراست فیلمی (منحنی ملایم S)
      vec3 c2 = clamp(col, 0.0, 1.0);
      c2 = c2 * c2 * (3.0 - 2.0 * c2);
      col = mix(col, c2, clamp((uContrast - 1.0) * 3.2, 0.0, 1.0));
      // اشباع رنگ
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSaturation);
      // رنگ‌بندی ظریف: سایه‌های سرد، هایلایت‌های گرم
      col += vec3(-0.010, 0.0, 0.020) * (1.0 - smoothstep(0.0, 0.45, l));
      col += vec3(0.018, 0.006, -0.012) * smoothstep(0.5, 1.0, l);
      // وینیت سینمایی
      float vig = smoothstep(0.9, 0.18, r2);
      col *= mix(1.0, vig, uVignette);
      // دانهٔ فیلم ظریف
      float g = (hash(gl_FragCoord.xy + fract(uTime) * 173.0) - 0.5) * uGrain;
      col += g * (0.35 + 0.65 * (1.0 - smoothstep(0.0, 0.7, dot(col, vec3(0.333)))));
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function createComposer(
  renderer,
  scene,
  camera,
  { strength = 0.8, radius = 0.55, threshold = 0.55, vignette = 0, grain = 0, chroma = 0, contrast = 1.06, saturation = 1.1, sharpen = 0.32, samples = 0 } = {}
) {
  const size = renderer.getSize(new THREE.Vector2());
  // samples > 0: هدف رندر چندنمونه‌ای (MSAA) برای لبه‌های تمیز در صحنه‌های دارای کمپوزر (WebGL2)
  const composer = samples > 0
    ? new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples }))
    : new EffectComposer(renderer);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let fxPass = null;
  if (vignette || grain || chroma) {
    fxPass = new ShaderPass(FINISH_SHADER);
    fxPass.uniforms.uVignette.value = vignette;
    fxPass.uniforms.uGrain.value = grain;
    fxPass.uniforms.uChroma.value = chroma;
    fxPass.uniforms.uContrast.value = contrast;
    fxPass.uniforms.uSaturation.value = saturation;
    fxPass.uniforms.uSharpen.value = sharpen;
    fxPass.uniforms.uTexel.value.set(1 / Math.max(1, size.x), 1 / Math.max(1, size.y));
    composer.addPass(fxPass);
  }
  // هم‌گام‌کردن اندازهٔ کمپوزر با فرمان‌گر کیفیت تطبیقی رندرر
  if (!renderer.userData) renderer.userData = {};
  renderer.userData.onPixelRatioChange = (pr) => {
    composer.setPixelRatio(pr);
    const el = renderer.domElement;
    const w = (el && el.clientWidth) || size.x;
    const h = (el && el.clientHeight) || size.y;
    if (w > 0 && h > 0) composer.setSize(w, h);
    if (fxPass) fxPass.uniforms.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  };
  const origSetSize = composer.setSize.bind(composer);
  composer.setSize = (w, h) => {
    origSetSize(w, h);
    if (fxPass) fxPass.uniforms.uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  };
  return { composer, bloom, fxPass };
}

export function disposeScene(scene) {
  const kill = (v) => {
    if (v && v.isTexture) v.dispose();
    else if (v && v.isRenderTarget) v.dispose();
  };
  scene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    mats.forEach((m) => {
      Object.values(m).forEach(kill);
      if (m.uniforms) {
        Object.values(m.uniforms).forEach((u) => {
          if (u) kill(u.value);
        });
      }
      m.dispose();
    });
  });
}

export function disposeRenderer(renderer) {
  try {
    if (renderer.userData) {
      renderer.userData.__disposed = true;
      if (renderer.userData.__qualityRaf) cancelAnimationFrame(renderer.userData.__qualityRaf);
    }
    renderer.dispose();
    renderer.forceContextLoss();
  } catch {
    /* بی‌صدا */
  }
  const el = renderer.domElement;
  if (el && el.parentNode) el.parentNode.removeChild(el);
}

/* ============================================================
   شیدرهای خورشید، زمین، ابر و جو
============================================================ */

export function createSunMaterial({ intensity = 1.9, speed = 1, rich = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uSpeed: { value: speed },
      uRich: { value: rich ? 1 : 0 },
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
      uniform float uRich;
      varying vec3 vPos;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      ${GLSL_NOISE}
      void main() {
        vec3 p = vPos * 4.4;
        float t = uTime * 0.06 * uSpeed;
        float warp = fbm3(p * 1.25 + vec3(0.0, t, 0.0));
        float warp2 = fbm3(p * 2.2 - vec3(t * 0.6, 0.0, warp));
        float n = fbm3(p * 1.7 + vec3(warp * 2.1, t * 1.4, warp2));
        // دانه‌های ریز سطح (گرانول‌ها) در دو مقیاس
        float g1 = vnoise(vPos * 42.0 + vec3(t * 3.4));
        float g2 = vnoise(vPos * 86.0 - vec3(t * 4.6));
        float cells = smoothstep(0.38, 0.68, g1 * 0.6 + g2 * 0.4);
        float heat = clamp(n * 1.02 + cells * 0.34 + 0.06, 0.0, 1.0);
        vec3 cool = mix(vec3(0.95, 0.26, 0.02), vec3(0.72, 0.1, 0.004), uRich);
        vec3 mid = mix(vec3(1.0, 0.6, 0.11), vec3(1.0, 0.4, 0.045), uRich);
        vec3 hot = mix(vec3(1.0, 0.88, 0.58), vec3(1.0, 0.72, 0.32), uRich);
        vec3 col = mix(cool, mid, smoothstep(0.14, 0.54, heat));
        col = mix(col, hot, smoothstep(0.5, 0.9, heat));
        // تیره‌شدن لبه (limb darkening) + روشنای شعله‌های لبه
        float mu = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
        float limb = mix(0.46 + 0.54 * pow(mu, 0.58), 0.3 + 0.7 * pow(mu, 0.62), uRich);
        col *= limb;
        col += vec3(1.0, 0.46, 0.14) * pow(1.0 - mu, 2.6) * mix(0.45, 0.62, uRich);
        gl_FragColor = vec4(col * uIntensity * mix(1.12, 1.02, uRich), 1.0);
      }
    `,
  });
}

let _neutralNormal = null;
function neutralNormalTexture() {
  if (_neutralNormal) return _neutralNormal;
  const data = new Uint8Array([128, 128, 255, 255]);
  _neutralNormal = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  _neutralNormal.needsUpdate = true;
  return _neutralNormal;
}

export function createEarthMaterial({
  dayMap,
  nightMap,
  specMap,
  normalMap = null,
  sunDirection = [1, 0, 0],
  nightBoost = 1.4,
  normalScale = 0.9,
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: dayMap },
      uNight: { value: nightMap },
      uSpec: { value: specMap },
      uNormal: { value: normalMap || neutralNormalTexture() },
      uNormalScale: { value: normalMap ? normalScale : 0.0 },
      uSunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
      uNightBoost: { value: nightBoost },
      uAmbient: { value: 0.09 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vTangentW;
      varying vec3 vPosW;
      void main() {
        vUv = uv;
        vec3 n = normalize(mat3(modelMatrix) * normal);
        vNormalW = n;
        vec3 up = vec3(0.0, 1.0, 0.0);
        vec3 t = cross(up, n);
        float tl = length(t);
        vTangentW = tl > 0.0001 ? t / tl : vec3(1.0, 0.0, 0.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDay;
      uniform sampler2D uNight;
      uniform sampler2D uSpec;
      uniform sampler2D uNormal;
      uniform float uNormalScale;
      uniform vec3 uSunDir;
      uniform float uNightBoost;
      uniform float uAmbient;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vTangentW;
      varying vec3 vPosW;
      void main() {
        vec3 Ng = normalize(vNormalW);
        vec3 T = normalize(vTangentW - Ng * dot(Ng, vTangentW));
        vec3 B = normalize(cross(Ng, T));
        vec3 nm = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
        vec3 N = normalize(Ng + (T * nm.x + B * nm.y) * uNormalScale);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vPosW);
        float ndl = dot(N, L);
        float ndlGeo = dot(Ng, L);
        float day = smoothstep(-0.14, 0.22, ndlGeo);
        vec3 dayCol = texture2D(uDay, vUv).rgb;
        vec3 nightCol = texture2D(uNight, vUv).rgb;
        float specMask = texture2D(uSpec, vUv).r;
        // نور خورشید: آفتاب گرم در مرز شب و روز
        vec3 sunTint = mix(vec3(1.0, 0.5, 0.26), vec3(1.0, 0.985, 0.95), smoothstep(0.0, 0.38, ndlGeo));
        float diff = max(ndl, 0.0);
        vec3 col = dayCol * (uAmbient + day * (0.14 + 1.06 * diff)) * sunTint;
        // هالهٔ گرگ‌ومیش در نوار پایانی
        float twilight = smoothstep(-0.24, 0.0, ndlGeo) * (1.0 - smoothstep(0.0, 0.3, ndlGeo));
        col += dayCol * vec3(0.55, 0.24, 0.08) * twilight * 0.5;
        // بازتاب براق اقیانوس
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(Ng, H), 0.0), 110.0) * specMask * day;
        float fres = pow(1.0 - max(dot(Ng, V), 0.0), 4.0);
        col += vec3(1.0, 0.93, 0.82) * spec * (1.1 + fres * 1.7);
        col += vec3(0.32, 0.52, 0.86) * specMask * fres * day * 0.28;
        // شب: چراغ شهرها با هالهٔ نرم
        float nightMask = 1.0 - smoothstep(-0.2, 0.06, ndlGeo);
        vec3 glow = texture2D(uNight, vUv + vec2(0.0018, 0.0)).rgb
          + texture2D(uNight, vUv - vec2(0.0018, 0.0)).rgb
          + texture2D(uNight, vUv + vec2(0.0, 0.002)).rgb
          + texture2D(uNight, vUv - vec2(0.0, 0.002)).rgb;
        float peak = max(max(nightCol.r, nightCol.g), nightCol.b);
        vec3 lights = (nightCol * 0.95 + glow * 0.16) * uNightBoost * nightMask;
        col += lights * (0.35 + 1.15 * peak);
        // پراکندگی جو در لبه
        float rim = pow(1.0 - max(dot(Ng, V), 0.0), 3.2);
        float lit = smoothstep(-0.4, 0.5, ndlGeo);
        vec3 atmoCol = mix(vec3(0.3, 0.56, 1.0), vec3(1.0, 0.52, 0.3), twilight * 1.2);
        col += atmoCol * rim * (0.16 + lit * 1.02);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createCloudMaterial(cloudMap, sunDirection = [1, 0, 0], opacity = 0.9) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: cloudMap },
      uSunDir: { value: new THREE.Vector3(...sunDirection).normalize() },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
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
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.012) discard;
        // برجستگی ابر از گرادیان چگالی (حس حجمی)
        float ax = texture2D(uMap, vUv + vec2(0.0022, 0.0)).a - texture2D(uMap, vUv - vec2(0.0022, 0.0)).a;
        float ay = texture2D(uMap, vUv + vec2(0.0, 0.0024)).a - texture2D(uMap, vUv - vec2(0.0, 0.0024)).a;
        vec3 Ng = normalize(vNormalW);
        vec3 N = normalize(Ng + vec3(ax, ay, 0.0) * 2.4);
        vec3 L = normalize(uSunDir);
        float ndl = dot(N, L);
        float ndlGeo = dot(Ng, L);
        float day = smoothstep(-0.2, 0.26, ndlGeo);
        float lit = smoothstep(-0.34, 0.48, ndl);
        vec3 dayCol = vec3(1.0, 0.985, 0.96) * (0.04 + lit * 0.88);
        vec3 duskCol = vec3(1.0, 0.6, 0.34) * (0.14 + lit * 0.62);
        vec3 col = mix(duskCol, dayCol, smoothstep(-0.08, 0.32, ndlGeo));
        col += vec3(0.04, 0.07, 0.14) * (1.0 - day) * (0.3 + c.a * 0.7);
        gl_FragColor = vec4(col, c.a * uOpacity);
      }
    `,
  });
}

export function createAtmosphereMaterial(color = 0x3f8cff, power = 3.0, intensity = 1.25) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uIntensity: { value: intensity },
      uSunDir: { value: new THREE.Vector3(1, 0, 0) },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      uniform vec3 uSunDir;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 V = normalize(cameraPosition - vPosW);
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), uPower);
        float sunSide = smoothstep(-0.5, 0.55, dot(N, L));
        float term = smoothstep(-0.35, 0.04, dot(N, L)) * (1.0 - smoothstep(0.04, 0.42, dot(N, L)));
        vec3 col = mix(uColor, vec3(0.62, 0.84, 1.0), smoothstep(0.08, 0.72, sunSide));
        col = mix(col, vec3(1.0, 0.5, 0.26), term * 0.6);
        float a = rim * uIntensity * (0.14 + sunSide * 1.05);
        gl_FragColor = vec4(col * a, a);
      }
    `,
  });
}

/* ============================================================
   محیط بازتابی کیهانی (برای متریال‌های PBR)
============================================================ */

export function createSpaceEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, '#05070f');
  base.addColorStop(0.45, '#0a1124');
  base.addColorStop(0.55, '#090d1c');
  base.addColorStop(1, '#03050b');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 256);
  // هاله‌های سحابی برای بازتاب‌های رنگی روی فلزها
  const blobs = [
    [0.18, 0.42, 110, 'rgba(70, 90, 220, 0.35)'],
    [0.62, 0.6, 130, 'rgba(150, 80, 210, 0.22)'],
    [0.85, 0.35, 100, 'rgba(255, 150, 80, 0.16)'],
    [0.36, 0.72, 90, 'rgba(60, 160, 220, 0.18)'],
  ];
  blobs.forEach(([x, y, r, col]) => {
    const gr = g.createRadialGradient(x * 512, y * 256, 0, x * 512, y * 256, r);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 256);
  });
  // خورشید درخشان
  const sx = 380;
  const sy = 92;
  const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 90);
  sg.addColorStop(0, 'rgba(255, 250, 235, 1)');
  sg.addColorStop(0.08, 'rgba(255, 236, 190, 0.95)');
  sg.addColorStop(0.28, 'rgba(255, 190, 100, 0.4)');
  sg.addColorStop(1, 'rgba(255, 160, 70, 0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, 512, 256);
  // ستارگان ریز
  const rnd = mulberry32(4711);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(220,230,255,${0.25 + rnd() * 0.5})`;
    g.fillRect(rnd() * 512, rnd() * 256, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();
  return { texture: rt.texture, dispose: () => rt.dispose() };
}

/* ============================================================
   ستاره‌ها و کهکشان
============================================================ */

const STAR_TINTS = [
  [0.66, 0.79, 1.0],
  [0.85, 0.9, 1.0],
  [1.0, 0.98, 0.95],
  [1.0, 0.94, 0.84],
  [1.0, 0.84, 0.66],
  [1.0, 0.72, 0.52],
];

export function randomStarTint(rand) {
  const r = rand();
  if (r < 0.1) return STAR_TINTS[0];
  if (r < 0.32) return STAR_TINTS[1];
  if (r < 0.66) return STAR_TINTS[2];
  if (r < 0.86) return STAR_TINTS[3];
  if (r < 0.95) return STAR_TINTS[4];
  return STAR_TINTS[5];
}

/** متریال نقطه‌ای ستاره‌ها با چشمک ملایم */
export function createStarPointsMaterial({ size = 2.2, opacity = 1, twinkle = 0.3 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uTwinkle: { value: twinkle },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSize;
      uniform float uTwinkle;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        vColor = aColor;
        vTw = 1.0 - uTwinkle * 0.5 + uTwinkle * 0.5 * sin(uTime * (0.5 + fract(aPhase * 7.31) * 1.6) + aPhase * 31.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * aSize * uPixelRatio * vTw;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = smoothstep(0.42, 0.0, d);
        float halo = exp(-d * d * 3.2) * 0.5;
        float a = (core * core + halo) * uOpacity * clamp(vTw, 0.2, 1.25);
        gl_FragColor = vec4(vColor * (0.75 + 1.5 * core), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * ساخت هندسه ستاره‌های نقطه‌ای.
 * generate(rand, i) باید { pos:[x,y,z], color:[r,g,b], size, phase } برگرداند.
 */
export function buildStarGeometry(count, generate, seed = 1) {
  const rand = mulberry32(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const s = generate(rand, i);
    pos[i * 3] = s.pos[0];
    pos[i * 3 + 1] = s.pos[1];
    pos[i * 3 + 2] = s.pos[2];
    col[i * 3] = s.color[0] * (s.bright ?? 1);
    col[i * 3 + 1] = s.color[1] * (s.bright ?? 1);
    col[i * 3 + 2] = s.color[2] * (s.bright ?? 1);
    sizes[i] = s.size ?? 1;
    phases[i] = s.phase ?? rand() * 6.283;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  return geo;
}

/** آسمان پرستاره کروی (برای صحنه‌های سه‌بعدی) */
export function createStarfield({
  count = 1800,
  rMin = 120,
  rMax = 260,
  size = 2.0,
  opacity = 0.95,
  twinkle = 0.35,
  seed = 11,
  flatten = 1,
} = {}) {
  const geo = buildStarGeometry(
    count,
    (rand) => {
      const r = rMin + rand() * (rMax - rMin);
      const u = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const tint = randomStarTint(rand);
      return {
        pos: [r * s * Math.cos(a), r * u * flatten, r * s * Math.sin(a)],
        color: tint,
        bright: 0.55 + Math.pow(rand(), 2.2) * 0.85,
        size: 0.65 + Math.pow(rand(), 2.6) * 1.5,
      };
    },
    seed
  );
  const material = createStarPointsMaterial({ size, opacity, twinkle });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return { points, material };
}

/** نوار کهکشان راه شیری: نقطه‌های متمرکز حول یک صفحه مایل */
export function createMilkyWay({
  count = 2600,
  rMin = 150,
  rMax = 280,
  size = 1.7,
  opacity = 0.62,
  seed = 21,
  tilt = [1.02, 0.35, 0.55],
} = {}) {
  const geo = buildStarGeometry(
    count,
    (rand) => {
      const r = rMin + rand() * (rMax - rMin);
      const lon = rand() * Math.PI * 2;
      // عرض کهکشانی با پراکندگی گاوسی، گاهی دورتر برای هاله
      const lat = gaussian(rand) * (rand() > 0.86 ? 0.26 : 0.115);
      const cl = Math.cos(lat);
      const px = Math.cos(lon) * cl * r;
      const py = Math.sin(lat) * r;
      const pz = Math.sin(lon) * cl * r;
      const tint = rand() > 0.55 ? [0.78, 0.86, 1.0] : rand() > 0.4 ? [1.0, 0.95, 0.86] : [0.9, 0.82, 1.0];
      const core = 0.75 + 0.5 * Math.exp(-Math.pow((lon - 0.9) / 1.1, 2));
      return {
        pos: [px, py, pz],
        color: tint,
        bright: (0.28 + Math.pow(rand(), 2.4) * 0.55) * core,
        size: 0.55 + Math.pow(rand(), 3) * 1.1,
      };
    },
    seed
  );
  const material = createStarPointsMaterial({ size, opacity, twinkle: 0.15 });
  const group = new THREE.Group();
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.rotation.set(tilt[0], tilt[1], tilt[2]);
  group.add(points);
  return { group, points, material };
}

/** سحابی‌های نرم و کم‌رنگ در دوردست */
export function createNebula({ textures, seed = 5, radius = 230, configs } = {}) {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  const list = configs || [
    { color: 0x5347d6, scale: 200, opacity: 0.1, pos: [-120, 70, -190] },
    { color: 0x1f7fb8, scale: 170, opacity: 0.09, pos: [160, -60, -170] },
    { color: 0xa03d8f, scale: 140, opacity: 0.06, pos: [60, 120, 180] },
  ];
  list.forEach((cfg) => {
    const mat = new THREE.SpriteMaterial({
      map: textures.halo,
      color: cfg.color,
      transparent: true,
      opacity: cfg.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(...cfg.pos);
    sp.scale.setScalar(cfg.scale);
    group.add(sp);
  });
  // چند ذره رقیق اضافه برای بافت
  if (radius) {
    const dustGeo = buildStarGeometry(
      420,
      (r) => {
        const a = r() * Math.PI * 2;
        const u = r() * 2 - 1;
        const s = Math.sqrt(1 - u * u);
        return {
          pos: [radius * s * Math.cos(a), radius * u * 0.6, radius * s * Math.sin(a)],
          color: [0.5, 0.46, 0.95],
          bright: 0.25 + r() * 0.4,
          size: 0.6 + r() * 1.3,
        };
      },
      seed + 3
    );
    const dust = new THREE.Points(dustGeo, createStarPointsMaterial({ size: 1.6, opacity: 0.4, twinkle: 0.2 }));
    dust.frustumCulled = false;
    group.add(dust);
  }
  return group;
}

/** درخشش خورشید: چند اسپرایت هم‌مرکز */
export function createSunGlow({ halo, color = 0xffd27a, opacity = 0.95 } = {}) {
  const group = new THREE.Group();
  const layers = [
    { scale: 3.6, opacity: opacity, color: 0xffe6a8 },
    { scale: 7.2, opacity: opacity * 0.42, color: 0xffb24d },
    { scale: 12.5, opacity: opacity * 0.17, color: 0xff8a3c },
  ];
  layers.forEach((l) => {
    const mat = new THREE.SpriteMaterial({
      map: halo,
      color: l.color,
      transparent: true,
      opacity: l.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(l.scale);
    group.add(sp);
  });
  return group;
}

/* ============================================================
   تصویرسازی روی صفحه
============================================================ */

const _projV = new THREE.Vector3();
/** تصویر یک نقطه سه‌بعدی روی صفحه (مختصات محلی نسبت به کانتینر) */
export function projectToScreen(vec, camera, width, height) {
  _projV.copy(vec).project(camera);
  return {
    x: (_projV.x * 0.5 + 0.5) * width,
    y: (-_projV.y * 0.5 + 0.5) * height,
    visible: _projV.z > -1 && _projV.z < 1,
    z: _projV.z,
  };
}


/* ============================================================
   اسکای‌باکس کیهانی (پس‌زمینهٔ واقع‌گرایانه برای صحنه‌های فضایی)
============================================================ */

export function createSkybox(tex, radius = 340) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), mat);
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  mesh.rotation.y = 0.8;
  return mesh;
}
