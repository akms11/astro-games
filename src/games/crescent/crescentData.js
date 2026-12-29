// داده‌ها و محاسبات نجومی بازی «رصد هلال ماه نو»

import { toFa } from '../../utils/format.js';
// موقعیت خورشید و ماه با فرمول‌های استاندارد نجومی (مئوس/شلیتر) محاسبه می‌شود؛
// زمان‌ها به وقت رسمی ایران (UTC+۳:۳۰) و برای عرض/طول جغرافیایی هر شهر است.
// این داده‌ها برای آموزش و برآورد رصد هستند، نه فتوا یا اعلام رسمی آغاز ماه.

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export const IRAN_TZ = 3.5;
export const EARTH_RADIUS_KM = 6378.14;

export const LUNAR_MONTHS = [
  'محرم',
  'صفر',
  'ربیع‌الاول',
  'ربیع‌الثانی',
  'جمادی‌الاول',
  'جمادی‌الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذی‌القعده',
  'ذی‌الحجه',
];

export const LUNAR_YEARS = [1440, 1441, 1442, 1443, 1444, 1445, 1446, 1447, 1448, 1449, 1450, 1451, 1452];
export const DEFAULT_LUNAR_YEAR = 1448;

export const CITIES = [
  { id: 'tehran', fa: 'تهران', lat: 35.6892, lon: 51.389 },
  { id: 'mashhad', fa: 'مشهد', lat: 36.2605, lon: 59.6168 },
  { id: 'isfahan', fa: 'اصفهان', lat: 32.6546, lon: 51.668 },
  { id: 'karaj', fa: 'کرج', lat: 35.84, lon: 50.9391 },
  { id: 'shiraz', fa: 'شیراز', lat: 29.5918, lon: 52.5837 },
  { id: 'tabriz', fa: 'تبریز', lat: 38.0962, lon: 46.2738 },
  { id: 'qom', fa: 'قم', lat: 34.6401, lon: 50.8764 },
  { id: 'ahvaz', fa: 'اهواز', lat: 31.3183, lon: 48.6706 },
  { id: 'kermanshah', fa: 'کرمانشاه', lat: 34.3142, lon: 47.065 },
  { id: 'urmia', fa: 'ارومیه', lat: 37.5527, lon: 45.0761 },
  { id: 'rasht', fa: 'رشت', lat: 37.2808, lon: 49.5832 },
  { id: 'zahedan', fa: 'زاهدان', lat: 29.4963, lon: 60.8629 },
  { id: 'hamedan', fa: 'همدان', lat: 34.7983, lon: 48.5149 },
  { id: 'kerman', fa: 'کرمان', lat: 30.2839, lon: 57.0834 },
  { id: 'yazd', fa: 'یزد', lat: 31.8974, lon: 54.3569 },
  { id: 'ardabil', fa: 'اردبیل', lat: 38.2498, lon: 48.2933 },
  { id: 'bandarabbas', fa: 'بندرعباس', lat: 27.1832, lon: 56.2666 },
  { id: 'arak', fa: 'اراک', lat: 34.0917, lon: 49.6892 },
  { id: 'qazvin', fa: 'قزوین', lat: 36.2688, lon: 50.0041 },
  { id: 'sari', fa: 'ساری', lat: 36.5633, lon: 53.0601 },
  { id: 'gorgan', fa: 'گرگان', lat: 36.8427, lon: 54.4439 },
  { id: 'sanandaj', fa: 'سنندج', lat: 35.3115, lon: 46.9994 },
  { id: 'bojnurd', fa: 'بجنورد', lat: 37.475, lon: 57.329 },
  { id: 'bushehr', fa: 'بوشهر', lat: 28.9234, lon: 50.8203 },
  { id: 'birjand', fa: 'بیرجند', lat: 32.8663, lon: 59.2211 },
  { id: 'shahrekord', fa: 'شهرکرد', lat: 32.3256, lon: 50.8644 },
  { id: 'yasuj', fa: 'یاسوج', lat: 30.6682, lon: 51.5879 },
  { id: 'ilam', fa: 'ایلام', lat: 33.6374, lon: 46.4227 },
  { id: 'khorramabad', fa: 'خرم‌آباد', lat: 33.4878, lon: 48.3558 },
  { id: 'semnan', fa: 'سمنان', lat: 35.5769, lon: 53.392 },
  { id: 'zanjan', fa: 'زنجان', lat: 36.6764, lon: 48.4963 },
  { id: 'chabahar', fa: 'چابهار', lat: 25.29, lon: 60.643 },
  { id: 'kish', fa: 'کیش', lat: 26.5324, lon: 53.9805 },
  { id: 'ino', fa: 'رصدخانهٔ ملی ایران (گرگش)', lat: 33.6736, lon: 51.3186 },
];

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c]));
export const DEFAULT_CITY = 'tehran';

export const VISIBILITY_LEVELS = [
  {
    id: 'impossible',
    fa: 'ناممکن',
    color: '#ff6b7a',
    desc: 'در این شامگاه هلال با هیچ ابزاری دیده نمی‌شود؛ ماه خیلی نزدیک به خورشید یا پایین‌تر از افق است.',
  },
  {
    id: 'telescope',
    fa: 'فقط با تلسکوپ',
    color: '#ffb347',
    desc: 'هلال بسیار باریک و نزدیک افق است؛ فقط با تلسکوپ و آسمان صاف و بدون غبار شاید دیده شود.',
  },
  {
    id: 'binocular',
    fa: 'با دوربین دوچشمی',
    color: '#ffd166',
    desc: 'با دوربین دوچشمی یا تلسکوپ به‌راحتی پیدا می‌شود؛ با چشم غیرمسلح بعید است.',
  },
  {
    id: 'naked',
    fa: 'با چشم غیرمسلح',
    color: '#4fe0a8',
    desc: 'هلال به اندازهٔ کافی از خورشید جدا و بالای افق است؛ با چشم غیرمسلح هم دیده می‌شود.',
  },
];
export const VISIBILITY_BY_ID = Object.fromEntries(VISIBILITY_LEVELS.map((v) => [v.id, v]));

export const CRESCENT_FACTS = [
  'هلال ماه نو در شامگاهی دیده می‌شود که ماه از نزدیکی خورشید در آسمان فاصله گرفته باشد؛ این فاصله «جدایی زاویه‌ای» یا قوس نور نام دارد.',
  'دو شاخص مهم رصد، «اختلاف ارتفاع ماه و خورشید» (قوس رؤیت) و «فاصلهٔ زمانی غروب ماه تا غروب خورشید» (فرصت رصد) است؛ هرچه این‌ها بیشتر باشند، هلال آسان‌تر دیده می‌شود.',
  'ماه در هر شبانه‌روز حدود ۵۰ دقیقه دیرتر از شب پیش غروب می‌کند؛ به همین دلیل در شب‌های آغاز ماه، هلال فقط مدت کوتاهی پس از غروب خورشید بالای افق غربی می‌ماند.',
  'حد دانژون می‌گوید چشم انسان هلالی باریک‌تر از حدود ۷ درجه جدایی از خورشید را تشخیص نمی‌دهد؛ زیر این مقدار، نور خورشید بخش نزدیک ماه را می‌شوید.',
  'هرچه شهر شما غربی‌تر باشد (مثل اهواز یا کرمانشاه) خورشید و ماه دیرتر غروب می‌کنند و ماه در آن لحظه کمی بالاتر است؛ بنابراین وضعیت رصد در شهرهای مختلف ایران می‌تواند متفاوت باشد.',
  'اگر مقارنه (ماه نو نجومی) پس از غروب خورشید رخ دهد، در آن شامگاه هلال هنوز متولد نشده و رصد ناممکن است؛ شب بعد وضعیت بررسی می‌شود.',
];

/* ============================================================
   تبدیل تاریخ‌ها
============================================================ */

/** تاریخ میلادی → روز ژولیَن در ساعت ۰ گرینویچ (JD) */
export function gregorianToJD(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  const jdn = d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  return jdn - 0.5;
}

/** روز ژولیَن → تاریخ میلادی { gy, gm, gd } */
export function jdToGregorian(jd) {
  const jdn = Math.floor(jd + 0.5);
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const gd = e - Math.floor((153 * m + 2) / 5) + 1;
  const gm = m + 3 - 12 * Math.floor(m / 10);
  const gy = 100 * b + d - 4800 + Math.floor(m / 10);
  return { gy, gm, gd };
}

/** تاریخ هجری قمری (تقویم جدولی/کویتی) → JD */
export function hijriToJD(jy, jm, jd) {
  return jd + Math.ceil(29.5 * (jm - 1)) + (jy - 1) * 354 + Math.floor((3 + 11 * jy) / 30) + 1948439.5 - 1;
}

/** JD → تاریخ هجری قمری جدولی { hy, hm, hd } */
export function jdToHijri(jd) {
  const j = Math.floor(jd) + 0.5;
  const hy = Math.floor((30 * (j - 1948439.5) + 10646) / 10631);
  const hm = Math.min(12, Math.ceil((j - (29 + hijriToJD(hy, 1, 1))) / 29.5) + 1);
  const hd = j - hijriToJD(hy, hm, 1) + 1;
  return { hy, hm, hd: Math.round(hd) };
}

export function gregorianToHijri(gy, gm, gd) {
  return jdToHijri(gregorianToJD(gy, gm, gd));
}

/** تاریخ امروز در ایران به هجری قمری (برای مقدار پیش‌فرض ۱۴۴۸) */
export function currentHijri(now = new Date()) {
  // ساعت محلی ایران = UTC + ۳:۳۰
  const iranMs = now.getTime() + IRAN_TZ * 3600 * 1000;
  const d = new Date(iranMs);
  return gregorianToHijri(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** JD (گرینویچ) → تاریخ و ساعت محلی ایران */
export function jdToLocalParts(jdUt) {
  const jdLocal = jdUt + IRAN_TZ / 24;
  const jdn = Math.floor(jdLocal + 0.5);
  const frac = jdLocal + 0.5 - jdn;
  const { gy, gm, gd } = jdToGregorian(jdn - 0.5);
  return { gy, gm, gd, hours: frac * 24 };
}

/** JD ساعت ۰ گرینویچ برای تاریخ میلادی در نیمه‌شب محلی ایران */
function localMidnightJD(gy, gm, gd) {
  return gregorianToJD(gy, gm, gd) - IRAN_TZ / 24;
}

export function formatLocalTime(hours) {
  const total = Math.round((((hours % 24) + 24) % 24) * 60);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/* ============================================================
   موقعیت خورشید و ماه
============================================================ */

const norm360 = (d) => ((d % 360) + 360) % 360;
const sinD = (d) => Math.sin(d * DEG);
const cosD = (d) => Math.cos(d * DEG);

/** موقعیت خورشید (مئوس، دقت بالا): طول دایرةالبروجی ظاهری، بُعد، میل و فاصله */
export function sunPosition(jd) {
  const T = (jd - 2451545.0) / 36525;
  const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinD(M) +
    (0.019993 - 0.000101 * T) * sinD(2 * M) +
    0.000289 * sinD(3 * M);
  const trueLon = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lon = norm360(trueLon - 0.00569 - 0.00478 * sinD(omega));
  const e0 = 23 + (26 + (21.448 - 46.815 * T - 0.00059 * T * T + 0.001813 * T * T * T) / 60) / 60;
  const eps = e0 + 0.00256 * cosD(omega);
  const ra = norm360(Math.atan2(cosD(eps) * sinD(lon), cosD(lon)) * RAD);
  const dec = Math.asin(sinD(eps) * sinD(lon)) * RAD;
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const v = M + C;
  const distAu = (1.000001018 * (1 - e * e)) / (1 + e * cosD(v));
  return { lonDeg: lon, latDeg: 0, raDeg: ra, decDeg: dec, distAu, distER: (distAu * 149597870.7) / EARTH_RADIUS_KM };
}

/** موقعیت ماه (فرمول‌های مداری شلیتر با اختلال‌های اصلی): طول/عرض دایرةالبروجی، بُعد، میل و فاصله به شعاع زمین */
export function moonPosition(jd) {
  const d = jd - 2451543.5;
  const N = norm360(125.1228 - 0.0529538083 * d);
  const i = 5.1454;
  const w = norm360(318.0634 + 0.1643573223 * d);
  const a = 60.2666;
  const e = 0.0549;
  const Mm = norm360(115.3654 + 13.0649929509 * d);
  // حل معادلهٔ کپلر
  let E = Mm + RAD * e * sinD(Mm) * (1 + e * cosD(Mm));
  for (let k = 0; k < 5; k++) {
    const Er = E * DEG;
    const Mr = Mm * DEG;
    E -= (E - RAD * e * Math.sin(Er) - Mm) / (1 - e * Math.cos(Er));
    void Mr;
  }
  const Er = E * DEG;
  const x = a * (Math.cos(Er) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(Er);
  const v = Math.atan2(y, x) * RAD;
  let r = Math.hypot(x, y);
  const vw = (v + w) * DEG;
  const Nr = N * DEG;
  const ir = i * DEG;
  const xe = r * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(ir));
  const ye = r * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(ir));
  const ze = r * Math.sin(vw) * Math.sin(ir);
  let lon = norm360(Math.atan2(ye, xe) * RAD);
  let lat = Math.atan2(ze, Math.hypot(xe, ye)) * RAD;

  // اختلال‌های خورشیدی و اصلی ماه
  const Ms = norm360(356.047 + 0.9856002585 * d);
  const ws = 282.9404 + 4.70935e-5 * d;
  const Ls = norm360(Ms + ws);
  const Lm = norm360(Mm + w + N);
  const D = norm360(Lm - Ls);
  const F = norm360(Lm - N);
  lon +=
    -1.274 * sinD(Mm - 2 * D) +
    0.658 * sinD(2 * D) -
    0.186 * sinD(Ms) -
    0.059 * sinD(2 * Mm - 2 * D) -
    0.057 * sinD(Mm - 2 * D + Ms) +
    0.053 * sinD(Mm + 2 * D) +
    0.046 * sinD(2 * D - Ms) +
    0.041 * sinD(Mm - Ms) -
    0.035 * sinD(D) -
    0.031 * sinD(Mm + Ms) -
    0.015 * sinD(2 * F - 2 * D) +
    0.011 * sinD(Mm - 4 * D);
  lat +=
    -0.173 * sinD(F - 2 * D) -
    0.055 * sinD(Mm - F - 2 * D) -
    0.046 * sinD(Mm + F - 2 * D) +
    0.033 * sinD(F + 2 * D) +
    0.017 * sinD(2 * Mm + F);
  r += -0.58 * cosD(Mm - 2 * D) - 0.46 * cosD(2 * D);
  lon = norm360(lon);

  // تبدیل دایرةالبروجی به استوایی
  const T = (jd - 2451545.0) / 36525;
  const eps = 23.439291 - 0.0130042 * T;
  const ra = norm360(
    Math.atan2(sinD(lon) * cosD(eps) - Math.tan(lat * DEG) * sinD(eps), cosD(lon)) * RAD
  );
  const dec = Math.asin(sinD(lat) * cosD(eps) + cosD(lat) * sinD(eps) * sinD(lon)) * RAD;
  const parallaxDeg = Math.asin(1 / r) * RAD;
  return {
    lonDeg: lon,
    latDeg: lat,
    raDeg: ra,
    decDeg: dec,
    distER: r,
    distanceKm: r * EARTH_RADIUS_KM,
    parallaxDeg,
  };
}

/** گرینویچ میانگین زمان نجومی (درجه) */
function gmstDeg(jd) {
  const T = (jd - 2451545.0) / 36525;
  return norm360(
    280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000
  );
}

/** موقعیت افقی توپوسنتریک (بالای سر ناظر) برای جسمی با مختصات استوایی و فاصله بر حسب شعاع زمین */
function topocentricHorizontal(body, jd, lat, lon) {
  const lst = norm360(gmstDeg(jd) + lon) * DEG;
  const ra = body.raDeg * DEG;
  const dec = body.decDeg * DEG;
  const phi = lat * DEG;
  const D = body.distER;
  // بردار جسم در دستگاه استوایی (شعاع زمین)
  const ox = D * Math.cos(dec) * Math.cos(ra);
  const oy = D * Math.cos(dec) * Math.sin(ra);
  const oz = D * Math.sin(dec);
  // بردار ناظر روی بیضوی زمین
  const u = Math.atan(0.99664719 * Math.tan(phi));
  const rhoCos = Math.cos(u);
  const rhoSin = 0.99664719 * Math.sin(u);
  const px = rhoCos * Math.cos(lst);
  const py = rhoCos * Math.sin(lst);
  const pz = rhoSin;
  const tx = ox - px;
  const ty = oy - py;
  const tz = oz - pz;
  const tRA = Math.atan2(ty, tx);
  const tDec = Math.atan2(tz, Math.hypot(tx, ty));
  const H = lst - tRA;
  const sinAlt = Math.sin(phi) * Math.sin(tDec) + Math.cos(phi) * Math.cos(tDec) * Math.cos(H);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const cosAlt = Math.max(1e-9, Math.cos(alt));
  const sinAz = (-Math.cos(tDec) * Math.sin(H)) / cosAlt;
  const cosAz = (Math.sin(tDec) - sinAlt * Math.sin(phi)) / (cosAlt * Math.cos(phi));
  let az = Math.atan2(sinAz, cosAz) * RAD;
  if (az < 0) az += 360;
  const dist = Math.hypot(tx, ty, tz);
  const azRad = az * DEG;
  return {
    altDeg: alt * RAD,
    azDeg: az,
    raDeg: norm360(tRA * RAD),
    decDeg: tDec * RAD,
    distER: dist,
    // بردار واحد افقی: x شرق، y شمال، z بالا
    unit: [Math.cos(alt) * Math.sin(azRad), Math.cos(alt) * Math.cos(azRad), Math.sin(alt)],
  };
}

export function sunHorizontal(jd, city) {
  return topocentricHorizontal(sunPosition(jd), jd, city.lat, city.lon);
}

export function moonHorizontal(jd, city) {
  return topocentricHorizontal(moonPosition(jd), jd, city.lat, city.lon);
}

function angleBetween(a, b) {
  const ua = a.unit || a;
  const ub = b.unit || b;
  const dot = Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2]));
  return Math.acos(dot) * RAD;
}

function geocentricElongation(sun, moon) {
  const sLon = sun.lonDeg * DEG;
  const mLon = moon.lonDeg * DEG;
  const mLat = moon.latDeg * DEG;
  const cosSep = Math.cos(moon.latDeg * DEG) * Math.cos(mLon - sLon);
  return Math.acos(Math.max(-1, Math.min(1, cosSep))) * RAD;
}

/* ============================================================
   زمان مقارنه (ماه نو نجومی) — مئوس فصل ۴۹
============================================================ */

export function newMoonJD(k) {
  const T = k / 1236.85;
  let jde =
    2451550.09766 +
    29.530588861 * k +
    0.00015437 * T * T -
    0.00000015 * T * T * T +
    0.00000000073 * T * T * T * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = norm360(2.5534 + 29.1053567 * k - 0.0000014 * T * T - 0.00000011 * T * T * T);
  const Mp = norm360(201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T * T * T);
  const F = norm360(160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T * T * T + 0.000000011 * T * T * T * T);
  const Om = norm360(124.7746 - 1.56375588 * k + 0.0020672 * T * T + 0.00000215 * T * T * T);
  jde +=
    -0.4072 * sinD(Mp) +
    0.17241 * E * sinD(M) +
    0.01608 * sinD(2 * Mp) +
    0.01039 * sinD(2 * F) +
    0.00739 * E * sinD(Mp - M) -
    0.00514 * E * sinD(Mp + M) +
    0.00208 * E * E * sinD(2 * M) -
    0.00111 * sinD(Mp - 2 * F) -
    0.00057 * sinD(Mp + 2 * F) +
    0.00056 * E * sinD(2 * Mp + M) -
    0.00042 * sinD(3 * Mp) +
    0.00042 * E * sinD(M + 2 * F) +
    0.00038 * E * sinD(M - 2 * F) -
    0.00024 * E * sinD(2 * Mp - M) -
    0.00017 * sinD(Om) -
    0.00007 * sinD(Mp + 2 * M) +
    0.00004 * sinD(2 * Mp - 2 * F) +
    0.00004 * sinD(3 * M) +
    0.00003 * sinD(Mp + M - 2 * F) +
    0.00003 * sinD(2 * Mp + 2 * F) -
    0.00003 * sinD(Mp + M + 2 * F) +
    0.00003 * sinD(Mp - M + 2 * F) -
    0.00002 * sinD(Mp - M - 2 * F) -
    0.00002 * sinD(3 * Mp + M) +
    0.00002 * sinD(4 * Mp);
  // تبدیل از زمان دینامیکی به جهانی (تقریب ΔT ≈ ۶۹ ثانیه)
  return jde - 69 / 86400;
}

/* ============================================================
   طلوع/غروب و رویدادهای شامگاهی
============================================================ */

const SUN_SET_ALT = -0.833; // لبهٔ بالایی خورشید با شکست جو
const MOON_SET_ALT = -0.833; // لبهٔ بالایی ماه با شکست جو (توپوسنتریک)

function findDownwardCrossings(jd0, jd1, altFn, h0, stepMin = 4) {
  const out = [];
  const step = stepMin / 1440;
  let tPrev = jd0;
  let fPrev = altFn(tPrev) - h0;
  for (let t = jd0 + step; t <= jd1 + 1e-9; t += step) {
    const f = altFn(t) - h0;
    if (fPrev >= 0 && f < 0) {
      let lo = tPrev;
      let hi = t;
      for (let i = 0; i < 16; i++) {
        const mid = (lo + hi) / 2;
        if (altFn(mid) - h0 >= 0) lo = mid;
        else hi = mid;
      }
      out.push((lo + hi) / 2);
    }
    tPrev = t;
    fPrev = f;
  }
  return out;
}

/** غروب خورشید در تاریخ محلی میلادی (به وقت ایران) */
export function sunsetJD(gy, gm, gd, city) {
  const jd0 = localMidnightJD(gy, gm, gd);
  const crossings = findDownwardCrossings(jd0, jd0 + 1, (t) => sunHorizontal(t, city).altDeg, SUN_SET_ALT, 5);
  return crossings.length ? crossings[crossings.length - 1] : null;
}

/** غروب ماه نزدیک به غروب خورشید (می‌تواند قبل یا بعد از غروب خورشید باشد) */
export function moonsetNearJD(sunset, city) {
  const jd0 = sunset - 0.7;
  const jd1 = sunset + 0.7;
  const crossings = findDownwardCrossings(jd0, jd1, (t) => moonHorizontal(t, city).altDeg, MOON_SET_ALT, 4);
  if (!crossings.length) return null;
  let best = crossings[0];
  for (const c of crossings) {
    if (Math.abs(c - sunset) < Math.abs(best - sunset)) best = c;
  }
  return best;
}

/* ============================================================
   برآورد رصد هلال
============================================================ */

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

/**
 * برآورد آموزشی رؤیت بر پایهٔ چهار شاخص واقعی شامگاه:
 * فرصت رصد (دقایق پس از غروب خورشید)، قوس رؤیت (اختلاف ارتفاع ماه و خورشید)،
 * قوس نور (جدایی زاویه‌ای توپوسنتریک) و سن هلال (ساعت از مقارنه).
 */
export function classifyCrescent({ lagMin, ageHours, arcvDeg, arclDeg }) {
  if (lagMin <= 4 || ageHours <= 6 || arclDeg < 7.5) return 'impossible';
  const score =
    0.34 * clamp01(lagMin / 45) +
    0.28 * clamp01(arcvDeg / 9) +
    0.28 * clamp01(arclDeg / 13) +
    0.1 * clamp01(ageHours / 20);
  if (score < 0.22) return 'impossible';
  if (lagMin < 18 || score < 0.45) return 'telescope';
  if (lagMin < 28 || score < 0.66) return 'binocular';
  if (score >= 0.78 && arclDeg >= 9.5 && arcvDeg >= 6) return 'naked';
  return 'binocular';
}

export function visibilityScore({ lagMin, ageHours, arcvDeg, arclDeg }) {
  return (
    0.34 * clamp01(lagMin / 45) +
    0.28 * clamp01(arcvDeg / 9) +
    0.28 * clamp01(arclDeg / 13) +
    0.1 * clamp01(ageHours / 20)
  );
}

/** محاسبهٔ کامل یک شامگاه رصد برای شهر، تاریخ میلادی محلی و زمان مقارنه */
export function computeCrescentEvening(city, gy, gm, gd, conjunctionJD) {
  const sunset = sunsetJD(gy, gm, gd, city);
  if (sunset == null) return null;
  const moonset = moonsetNearJD(sunset, city);
  const sun = sunHorizontal(sunset, city);
  const moon = moonHorizontal(sunset, city);
  const sunGeo = sunPosition(sunset);
  const moonGeo = moonPosition(sunset);
  const arclDeg = angleBetween(sun, moon);
  const arcvDeg = moon.altDeg - sun.altDeg;
  const lagMin = moonset != null ? (moonset - sunset) * 1440 : null;
  const ageHours = (sunset - conjunctionJD) * 24;
  const geoElongDeg = geocentricElongation(sunGeo, moonGeo);
  const illuminatedFraction = (1 - Math.cos(geoElongDeg * DEG)) / 2;
  const relAzDeg = ((moon.azDeg - sun.azDeg + 540) % 360) - 180;
  const level = classifyCrescent({
    lagMin: lagMin ?? -999,
    ageHours,
    arcvDeg,
    arclDeg,
  });
  const score = visibilityScore({
    lagMin: lagMin ?? 0,
    ageHours: Math.max(0, ageHours),
    arcvDeg,
    arclDeg,
  });
  return {
    cityId: city.id,
    date: { gy, gm, gd },
    sunsetJD: sunset,
    moonsetJD: moonset,
    sunsetHours: jdToLocalParts(sunset).hours,
    moonsetHours: moonset != null ? jdToLocalParts(moonset).hours : null,
    sunAltDeg: sun.altDeg,
    moonAltDeg: moon.altDeg,
    moonAzDeg: moon.azDeg,
    sunAzDeg: sun.azDeg,
    relAzDeg,
    lagMin,
    ageHours,
    arclDeg,
    arcvDeg,
    geoElongDeg,
    illuminatedFraction,
    moonParallaxDeg: moonGeo.parallaxDeg,
    moonDistanceKm: moonGeo.distanceKm,
    level,
    score,
  };
}

/** افزودن روز به تاریخ میلادی */
export function addGregorianDays(gy, gm, gd, days) {
  const { gy: y, gm: m, gd: d } = jdToGregorian(gregorianToJD(gy, gm, gd) + days);
  return { gy: y, gm: m, gd: d };
}

/**
 * اطلاعات یک ماه قمری: تاریخ تقریبی آغاز، لحظهٔ مقارنه و دو شامگاه نامزد رصد.
 * (ماه قمری با تقویم جدولی/کویتی تقریب می‌شود؛ آغاز رسمی ماه به رؤیت هلال بستگی دارد.)
 */
export function lunarMonthInfo(hy, hm) {
  const startJD = hijriToJD(hy, hm, 1);
  const startGreg = jdToGregorian(startJD);
  const approxK = Math.floor((startJD - 2451550.09766) / 29.530588861);
  let conjunction = null;
  for (let k = approxK - 2; k <= approxK + 2; k++) {
    const c = newMoonJD(k);
    if (c > startJD - 4 && c < startJD + 1.2) {
      if (conjunction == null || c > conjunction) conjunction = c;
    }
  }
  if (conjunction == null) conjunction = newMoonJD(approxK);
  const conjLocal = jdToLocalParts(conjunction);
  const evening1 = { gy: conjLocal.gy, gm: conjLocal.gm, gd: conjLocal.gd };
  const evening2 = addGregorianDays(evening1.gy, evening1.gm, evening1.gd, 1);
  return {
    hy,
    hm,
    fa: LUNAR_MONTHS[hm - 1],
    startGreg,
    startJD,
    conjunctionJD: conjunction,
    conjunctionLocal: conjLocal,
    evenings: [
      { id: 1, label: 'شامگاه روز مقارنه', ...evening1 },
      { id: 2, label: 'شامگاه یک روز بعد', ...evening2 },
    ],
  };
}

/** خلاصهٔ وضعیت هلال یک ماه برای شهر و شامگاه انتخاب‌شده */
export function crescentForMonth(hy, hm, cityId, eveningId = 2) {
  const city = CITY_BY_ID[cityId] || CITY_BY_ID[DEFAULT_CITY];
  const info = lunarMonthInfo(hy, hm);
  const evening = info.evenings.find((e) => e.id === eveningId) || info.evenings[1];
  const data = computeCrescentEvening(city, evening.gy, evening.gm, evening.gd, info.conjunctionJD);
  return { ...info, city, evening, data };
}

/** موقعیت خورشید و ماه در یک لحظهٔ مشخص (برای شبیه‌سازی آسمان) */
export function skySnapshot(jd, city) {
  const sun = sunHorizontal(jd, city);
  const moon = moonHorizontal(jd, city);
  const sunGeo = sunPosition(jd);
  const moonGeo = moonPosition(jd);
  const elong = geocentricElongation(sunGeo, moonGeo);
  return {
    sun,
    moon,
    sunAlt: sun.altDeg,
    moonAlt: moon.altDeg,
    sunAz: sun.azDeg,
    moonAz: moon.azDeg,
    separation: angleBetween(sun, moon),
    illuminatedFraction: (1 - Math.cos(elong * DEG)) / 2,
    elongation: elong,
  };
}

/** گزینه‌های چالش: از میان چند سناریوی واقعی، پرسش چهارگزینه‌ای می‌سازد */
export function buildCrescentQuiz() {
  const scenarios = [
    { hy: 1448, hm: 7, cityId: 'tehran', eveningId: 2 },
    { hy: 1448, hm: 8, cityId: 'mashhad', eveningId: 2 },
    { hy: 1448, hm: 9, cityId: 'ahvaz', eveningId: 2 },
    { hy: 1448, hm: 10, cityId: 'tabriz', eveningId: 2 },
    { hy: 1448, hm: 2, cityId: 'shiraz', eveningId: 1 },
    { hy: 1448, hm: 11, cityId: 'zahedan', eveningId: 2 },
  ];
  return scenarios.map((s, idx) => {
    const res = crescentForMonth(s.hy, s.hm, s.cityId, s.eveningId);
    const answer = VISIBILITY_LEVELS.findIndex((v) => v.id === res.data.level);
    const d = res.data;
    return {
      id: `crescent-${idx + 1}`,
      q: `در ${res.fa} ${s.hy} قمری، شامگاه ${res.evening.label} در ${res.city.fa}، هلال ماه نو چه وضعیتی دارد؟ (فرصت رصد ≈ ${toFa(Math.max(0, Math.round(d.lagMin ?? 0)))} دقیقه، جدایی ≈ ${toFa(d.arclDeg.toFixed(1))}°)`,
      options: VISIBILITY_LEVELS.map((v) => v.fa),
      answer,
      explain: `جدایی زاویه‌ای ${toFa(d.arclDeg.toFixed(1))}°، اختلاف ارتفاع ${toFa(d.arcvDeg.toFixed(1))}°، فرصت رصد ${d.lagMin != null ? toFa(Math.max(0, Math.round(d.lagMin))) : '—'} دقیقه و سن هلال ${toFa(Math.round(d.ageHours))} ساعت → برآورد: ${VISIBILITY_BY_ID[d.level].fa}. ${VISIBILITY_BY_ID[d.level].desc}`,
    };
  });
}
