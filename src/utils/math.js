// ابزارهای ریاضی مشترک

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const AXIAL_TILT = (23.44 * Math.PI) / 180; // شیب محور زمین
export const degToRad = (deg) => deg * DEG;
export const radToDeg = (rad) => rad / DEG;

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** میرایی نمایی مستقل از نرخ فریم */
export const damp = (current, target, lambda, dt) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export const normalizeDeg = (deg) => ((deg % 360) + 360) % 360;

/** کوتاه‌ترین اختلاف زاویه‌ای بین دو زاویه (درجه) در بازه (-180, 180] */
export function shortestAngleDelta(from, to) {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/** کوتاه‌ترین اختلاف بین دو زاویه رادیانی */
export function shortestRadDelta(from, to) {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/** الگوریتم فیشر-یتس با تابع تصادفی قابل تعویض */
export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** درخشش ستاره‌ای بر اساس بزرگی ظاهری (هرچه بزرگ‌تر، درخشان‌تر) */
export const magToSize = (mag) => clamp(1.35 - mag * 0.14, 0.45, 1.6);
