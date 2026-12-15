// هندسه دایرةالبروج و مدار زمین
//
// در این مدل، مدار زمین به‌صورت دایره نمایش داده می‌شود و خورشید در مرکز آن قرار دارد.
//
// قرارداد مختصات (سه‌بعدی):
//   صفحه دایرةالبروج = صفحه XZ (Y به سمت شمال دایرةالبروج)
//   جهت برج حمل (نقطه اعتدال بهاری) = +X
//   طول دایرةالبروجی λ از +X به سمت +Z افزایش می‌یابد
//
// نکته علمی مهم:
//   فصل‌ها با طول دایرةالبروجی «ظاهری» خورشید تعریف می‌شوند.
//   جهت ظاهری خورشید از زمین = (خورشید - زمین) = -E
//   λ_sun = atan2(-E_z, -E_x)
//   با مدار دایره‌ای، رابطه ساده است: θ = λ + ۱۸۰ درجه

export const ORBIT_RADIUS = 5.5;    // شعاع مدار دایره‌ای زمین
export const RING_RADIUS = 11;      // شعاع حلقه دایرةالبروج
export const AXIAL_TILT = 23.44 * Math.PI / 180;

export const degToRad = (deg) => deg * Math.PI / 180;
export const radToDeg = (rad) => rad * 180 / Math.PI;

export const normalizeDeg = (deg) => {
  const d = deg % 360;
  return d < 0 ? d + 360 : d;
};

// موقعیت زمین روی مدار دایره‌ای بر اساس پارامتر θ (درجه)
// خروجی: { x, y } که y همان محور Z سه‌بعدی است
export function earthPosition(thetaDeg) {
  const t = degToRad(thetaDeg);
  return {
    x: ORBIT_RADIUS * Math.cos(t),
    y: ORBIT_RADIUS * Math.sin(t)
  };
}

// طول دایرةالبروجی ظاهری خورشید برای موقعیت زمین θ
export function sunApparentLongitude(thetaDeg) {
  const p = earthPosition(thetaDeg);
  const lam = radToDeg(Math.atan2(-p.y, -p.x));
  return normalizeDeg(lam);
}

function angularDiff(a, b) {
  let d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// یافتن θ برای طول دایرةالبروجی هدف (با مدار دایره‌ای: θ = λ + ۱۸۰)
export function thetaForSunLongitude(lamTarget) {
  // برای سازگاری و اطمینان، مقدار تحلیلی را برمی‌گردانیم
  const analytic = normalizeDeg(lamTarget + 180);
  // بررسی عددی برای اطمینان از درستی
  let best = analytic;
  let bestDiff = angularDiff(sunApparentLongitude(analytic), lamTarget);
  if (bestDiff > 0.01) {
    for (let i = 0; i <= 3600; i++) {
      const th = i / 10;
      const diff = angularDiff(sunApparentLongitude(th), lamTarget);
      if (diff < bestDiff) { bestDiff = diff; best = th; }
    }
  }
  return best;
}

// پارامتر θ چهار نقطه اصلی سال روی مدار زمین
export const SEASONAL_THETAS = {
  vernal: thetaForSunLongitude(0),      // اعتدال بهاری: خورشید در ۰° (حمل)
  summer: thetaForSunLongitude(90),     // انقلاب تابستانی: خورشید در ۹۰° (سرطان)
  autumnal: thetaForSunLongitude(180),  // اعتدال پاییزی: خورشید در ۱۸۰° (میزان)
  winter: thetaForSunLongitude(270)     // انقلاب زمستانی: خورشید در ۲۷۰° (جدی)
};

// موقعیت جایگاه یک برج روی حلقه دایرةالبروج (مرکز: خورشید)
export function zodiacSlotPosition(lamDeg, radius = RING_RADIUS) {
  const t = degToRad(lamDeg);
  return {
    x: radius * Math.cos(t),
    y: radius * Math.sin(t)   // y = محور Z سه‌بعدی
  };
}

// شماره برج بر اساس طول دایرةالبروجی
export function zodiacIndexFromDeg(deg) {
  return Math.floor(normalizeDeg(deg) / 30) % 12;
}

// تبدیل ارقام لاتین به فارسی (با جداکننده اعشاری فارسی)
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
export function toFa(value) {
  return String(value)
    .replace(/[0-9]/g, (d) => FA_DIGITS[+d])
    .replace(/\./g, '٫');
}
