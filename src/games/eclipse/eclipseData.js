// داده‌ها و محاسبات علمی بازی «سایه‌های ماه و خورشید» (گرفتگی‌ها)
// همهٔ محاسبه‌های طبقه‌بندی با یکای واقعی (کیلومتر و درجه) انجام می‌شوند؛
// صحنهٔ سه‌بعدی فقط نمایشی هم‌مقیاس‌نشده از همین هندسه است.

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

/* ---------- ثابت‌های فیزیکی و مداری ---------- */
export const SUN_RADIUS_KM = 696340;
export const EARTH_RADIUS_KM = 6371;
export const MOON_RADIUS_KM = 1737.4;
export const AU_KM = 149597870.7;
export const SUN_DISTANCE_KM = AU_KM; // میانگین زمین–خورشید
export const MOON_MEAN_KM = 384400;
export const MOON_PERIGEE_KM = 363300;
export const MOON_APOGEE_KM = 405500;
export const MOON_INCLINATION_DEG = 5.145;
export const SYNODIC_MONTH_DAYS = 29.530588;
export const DRACONIC_MONTH_DAYS = 27.212221;
export const NODE_REGRESSION_YEARS = 18.6;
export const ECLIPSE_SEASON_DAYS = 173.31;
export const SAROS_DAYS = 6585.3211;
export const SAROS_YEARS = SAROS_DAYS / 365.2425; // ≈ ۱۸٫۰۳ سال

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm360 = (d) => ((d % 360) + 360) % 360;

/* ---------- اندازه‌های ظاهری ---------- */

/** قطر زاویه‌ای یک کره (درجه) از فاصلهٔ داده‌شده */
export function angularDiameterDeg(radiusKm, distKm) {
  return 2 * Math.atan(radiusKm / Math.max(1e-6, distKm)) * RAD;
}

/** قطر ظاهری خورشید از زمین (درجه) — میانگین ≈ ۰٫۵۳۳° */
export function sunAngularDeg(distKm = SUN_DISTANCE_KM) {
  return angularDiameterDeg(SUN_RADIUS_KM, distKm);
}

/** فاصلهٔ ماه از زمین برای u∈[۰،۱] (۰ = حضیض، ۱ = اوج) */
export function moonDistanceKm(distanceU) {
  const u = clamp(Number(distanceU) || 0, 0, 1);
  return MOON_PERIGEE_KM + u * (MOON_APOGEE_KM - MOON_PERIGEE_KM);
}

/* ---------- هندسهٔ مدار مایل ---------- */

/**
 * بردار یکهٔ جایگاه ماه در دستگاه زمین‌مرکز.
 * صفحهٔ دایرةالبروج = XZ؛ خورشید در جهت −X است (ماه نو در −X، ماه بدر در +X).
 * nodeDeg: فاصلهٔ زاویه‌ای گرهٔ صعودی از جهت خورشید (ماه نو) در صفحهٔ دایرةالبروج.
 * phaseDeg: ۰ = ماه نو، ۱۸۰ = بدر (زاویه از جهت خورشید در صفحهٔ دایرةالبروج).
 */
export function orbitDirection(phaseDeg, nodeDeg = 0, inclinationDeg = MOON_INCLINATION_DEG) {
  const th = phaseDeg * DEG;
  const om = nodeDeg * DEG;
  const inc = inclinationDeg * DEG;
  const u = th - om;
  // e1: راستای خط گره‌ها؛ e2: عمود بر آن در صفحهٔ مدار مایل
  const e1 = [-Math.cos(om), 0, Math.sin(om)];
  const e2 = [Math.sin(om) * Math.cos(inc), Math.sin(inc), Math.cos(om) * Math.cos(inc)];
  const cu = Math.cos(u);
  const su = Math.sin(u);
  return [cu * e1[0] + su * e2[0], su * e2[1], cu * e1[2] + su * e2[2]];
}

/** عرض دایرةالبروجی ماه (درجه) برای فاز و گره مشخص */
export function moonEclipticLatitudeDeg(phaseDeg, nodeDeg = 0, inclinationDeg = MOON_INCLINATION_DEG) {
  const dir = orbitDirection(phaseDeg, nodeDeg, inclinationDeg);
  return Math.asin(clamp(dir[1], -1, 1)) * RAD;
}

/* ---------- خورشیدگرفتگی ---------- */

/**
 * هندسهٔ خورشیدگرفتگی در ماه نو (فاز ۰) با گره و فاصلهٔ ماه.
 * محور سایه از ماه در جهت +X (دور از خورشید) پیش می‌رود.
 */
export function solarGeometry({ nodeDeg = 0, distanceU = 0.5, phaseDeg = 0 } = {}) {
  const d = moonDistanceKm(distanceU);
  const dir = orbitDirection(phaseDeg, nodeDeg);
  const pos = [dir[0] * d, dir[1] * d, dir[2] * d];
  // فاصلهٔ ماه از خورشید (خورشید در −X)
  const dxSun = pos[0] + SUN_DISTANCE_KM;
  const distSunMoon = Math.hypot(dxSun, pos[1], pos[2]);
  const b = Math.hypot(pos[1], pos[2]); // فاصلهٔ مرکز زمین از محور سایه
  const tAxis = -pos[0]; // فاصلهٔ ماه تا صفحهٔ مرکز زمین در راستای محور سایه

  // طول مخروط‌ها (از مرکز ماه تا نوک)
  const umbraLength = (MOON_RADIUS_KM * distSunMoon) / (SUN_RADIUS_KM - MOON_RADIUS_KM);
  const penumbraLength = (MOON_RADIUS_KM * distSunMoon) / (SUN_RADIUS_KM + MOON_RADIUS_KM);
  const rUmbra0 = MOON_RADIUS_KM * (1 - tAxis / umbraLength); // مثبت: سایهٔ کامل، منفی: پادسایه
  const rPen0 = MOON_RADIUS_KM * (1 + tAxis / penumbraLength);
  const slope = MOON_RADIUS_KM / umbraLength;

  const central = b < EARTH_RADIUS_KM;
  let type = 'none';
  let rUmbraSurface = null;

  if (central) {
    const near = Math.sqrt(Math.max(0, EARTH_RADIUS_KM * EARTH_RADIUS_KM - b * b));
    rUmbraSurface = rUmbra0 + near * slope;
    if (rUmbraSurface > 0 && rUmbra0 >= 0) {
      type = 'total';
    } else if (rUmbraSurface < 0) {
      type = 'annular';
    } else {
      type = 'hybrid';
    }
  } else if (rUmbra0 > 0 && b < EARTH_RADIUS_KM + rUmbra0) {
    type = 'total';
    rUmbraSurface = rUmbra0;
  } else if (rUmbra0 < 0 && b < EARTH_RADIUS_KM - rUmbra0) {
    type = 'annular';
    rUmbraSurface = rUmbra0;
  } else if (b < EARTH_RADIUS_KM + rPen0) {
    type = 'partial';
  }

  // جدایی ظاهری مرکز ماه و خورشید برای ناظر روی بهترین نقطهٔ سطح زمین
  const observerOffset = central ? 0 : b - EARTH_RADIUS_KM;
  const separationDeg = Math.atan2(observerOffset, Math.max(1, tAxis)) * RAD;

  const sunDeg = sunAngularDeg(SUN_DISTANCE_KM);
  const moonDeg = angularDiameterDeg(MOON_RADIUS_KM, d);

  return {
    mode: 'solar',
    phaseDeg: norm360(phaseDeg),
    nodeDeg,
    distanceU,
    distanceKm: d,
    positionKm: pos,
    distSunMoonKm: distSunMoon,
    bKm: b,
    axisKm: tAxis,
    umbraLengthKm: umbraLength,
    penumbraLengthKm: penumbraLength,
    rUmbraKm: rUmbra0,
    rUmbraSurfaceKm: rUmbraSurface,
    rPenumbraKm: rPen0,
    central,
    separationDeg,
    sunAngularDeg: sunDeg,
    moonAngularDeg: moonDeg,
    sizeRatio: moonDeg / sunDeg,
    type,
  };
}

/* ---------- ماه‌گرفتگی ---------- */

/**
 * هندسهٔ ماه‌گرفتگی در ماه بدر (فاز ۱۸۰) با گره و فاصلهٔ ماه.
 * سایهٔ زمین در جهت +X (پشت زمین نسبت به خورشید) گسترده است.
 */
export function lunarGeometry({ nodeDeg = 0, distanceU = 0.5, phaseDeg = 180 } = {}) {
  const d = moonDistanceKm(distanceU);
  const dir = orbitDirection(phaseDeg, nodeDeg);
  const pos = [dir[0] * d, dir[1] * d, dir[2] * d];
  const b = Math.hypot(pos[1], pos[2]);
  const t = pos[0];

  const umbraLength = (EARTH_RADIUS_KM * SUN_DISTANCE_KM) / (SUN_RADIUS_KM - EARTH_RADIUS_KM);
  const penumbraLength = (EARTH_RADIUS_KM * SUN_DISTANCE_KM) / (SUN_RADIUS_KM + EARTH_RADIUS_KM);
  const rUmbraKm = EARTH_RADIUS_KM * (1 - t / umbraLength);
  const rPenumbraKm = EARTH_RADIUS_KM * (1 + t / penumbraLength);

  let type = 'none';
  if (b + MOON_RADIUS_KM < rUmbraKm) type = 'total';
  else if (b < rUmbraKm + MOON_RADIUS_KM) type = 'partial';
  else if (b < rPenumbraKm + MOON_RADIUS_KM) type = 'penumbral';

  // عمق فرورفتن مرکز ماه در سایهٔ کامل (برای نمایش ماه خونین)
  const immersion = type === 'total' ? clamp(1 - b / Math.max(1, rUmbraKm - MOON_RADIUS_KM), 0, 1) : 0;

  return {
    mode: 'lunar',
    phaseDeg: norm360(phaseDeg),
    nodeDeg,
    distanceU,
    distanceKm: d,
    positionKm: pos,
    bKm: b,
    axisKm: t,
    umbraLengthKm: umbraLength,
    penumbraLengthKm: penumbraLength,
    rUmbraKm,
    rPenumbraKm,
    moonRadiusKm: MOON_RADIUS_KM,
    earthRadiusKm: EARTH_RADIUS_KM,
    separationDeg: Math.atan2(Math.max(0, b - rPenumbraKm), d) * RAD,
    moonAngularDeg: angularDiameterDeg(MOON_RADIUS_KM, d),
    sunAngularDeg: sunAngularDeg(SUN_DISTANCE_KM),
    type,
    immersion,
  };
}

/** محاسبهٔ یکپارچه بر اساس حالت */
export function eclipseGeometry({ mode = 'solar', nodeDeg = 0, distanceU = 0.5 } = {}) {
  return mode === 'lunar'
    ? lunarGeometry({ nodeDeg, distanceU })
    : solarGeometry({ nodeDeg, distanceU });
}

/* ---------- نوع‌ها و متن‌های آموزشی ---------- */

export const ECLIPSE_TYPES = {
  solar: {
    total: {
      fa: 'خورشیدگرفتگی کامل',
      en: 'Total Solar Eclipse',
      color: '#ffd166',
      short: 'قرص ماه خورشید را کامل می‌پوشاند و تاج سفید خورشید نمایان می‌شود.',
      desc: 'ماه در حضیض یا نزدیک آن است و قرص ظاهری‌اش از خورشید بزرگ‌تر می‌شود؛ سایهٔ کامل (اُمبرا) به سطح زمین می‌رسد. در مسیر باریک سایهٔ کامل، روز برای چند دقیقه به گرگ‌ومیش تبدیل می‌شود و تاج خورشید و ستارگان درخشان دیده می‌شوند. دیدن کامل فقط با عینک استاندارد گرفتگی یا در زمان کوتاه تمامیتِ کامل بی‌خطر است.',
    },
    annular: {
      fa: 'خورشیدگرفتگی کامل کمانی (حلقهٔ آتش)',
      en: 'Annular Solar Eclipse',
      color: '#ff9a3c',
      short: 'ماه کمی کوچک‌تر از خورشید دیده می‌شود و حلقه‌ای از نور دور آن می‌ماند.',
      desc: 'ماه نزدیک اوج است و قرص ظاهری‌اش کوچک‌تر از قرص خورشید می‌شود. نوک سایهٔ کامل پیش از رسیدن به زمین تمام می‌شود و «پادسایه» به زمین می‌رسد؛ نتیجه، حلقهٔ آتش است. هوا در این حالت آن‌قدر تاریک نمی‌شود که ستارگان پیدا شوند و هیچ‌گاه نباید بدون فیلتر به آن نگاه کرد.',
    },
    hybrid: {
      fa: 'خورشیدگرفتگی هیبرید (مرزی)',
      en: 'Hybrid Solar Eclipse',
      color: '#b9a4ff',
      short: 'به‌خاطر خمیدگی زمین، در بخشی از مسیر کامل و در بخشی کمانی دیده می‌شود.',
      desc: 'وقتی نوک سایهٔ ماه تقریباً روی سطح زمین می‌افتد، انحنای زمین باعث می‌شود در دو سر مسیر، ماه دورتر و گرفتگی کمانی باشد و در میانهٔ مسیر، ماه نزدیک‌تر و گرفتگی کامل شود. این حالت کم‌یاب است و فقط در نقاطی از مسیر سایه رخ می‌دهد.',
    },
    partial: {
      fa: 'خورشیدگرفتگی جزئی',
      en: 'Partial Solar Eclipse',
      color: '#9fc6ff',
      short: 'فقط بخشی از قرص خورشید پشت ماه پنهان می‌شود.',
      desc: 'هیچ‌جا سایهٔ کامل یا پادسایه به زمین نمی‌رسد و فقط نیم‌سایه (پِنومبرا) سطح زمین را می‌پوشاند. ناظران در محدودهٔ نیم‌سایه خورشید را به شکل هلال یا کمان می‌بینند. این گرفتگی همیشه باید با فیلتر ایمن مشاهده شود.',
    },
    none: {
      fa: 'بدون گرفتگی',
      en: 'No Eclipse',
      color: '#8fa3c8',
      short: 'ماه از بالا یا پایین خورشید می‌گذرد و سایه‌اش به زمین نمی‌خورد.',
      desc: 'خط گره‌های مدار ماه با جهت خورشید زاویه دارد؛ در ماه نو، ماه به‌جای عبور از برابر خورشید، از بالا یا پایین آن می‌گذرد. سایه‌های ماه و نیم‌سایه‌اش از زمین می‌گذرند و گرفتگی رخ نمی‌دهد.',
    },
  },
  lunar: {
    total: {
      fa: 'ماه‌گرفتگی کامل (ماه خونین)',
      en: 'Total Lunar Eclipse',
      color: '#ff7a6b',
      short: 'تمام قرص ماه در سایهٔ کامل زمین فرو می‌رود و قرمز مسی می‌شود.',
      desc: 'زمین میان خورشید و ماه قرار می‌گیرد و ماه به‌طور کامل وارد اُمبرای زمین می‌شود. جو زمین نور سرخِ خورشید را می‌شکند و به درون سایه می‌فرستد؛ در نتیجه ماه به رنگ مسی-قرمز «ماه خونین» درمی‌آید. برخلاف خورشیدگرفتگی، ماه‌گرفتگی کامل را از هر جای شبِ زمین می‌توان بی‌خطر و با چشم غیرمسلح دید.',
    },
    partial: {
      fa: 'ماه‌گرفتگی جزئی',
      en: 'Partial Lunar Eclipse',
      color: '#ffb07a',
      short: 'بخشی از ماه در سایهٔ کامل زمین است و بخشی همچنان روشن می‌ماند.',
      desc: 'مدار ماه کمی از میان سایه کنار می‌رود؛ تنها بخشی از قرص ماه وارد اُمبرای زمین می‌شود. مرز سایه روی قرص ماه به‌شکل کمانی تیره دیده می‌شود؛ همین کمان، نشانهٔ گرد بودن زمین است.',
    },
    penumbral: {
      fa: 'ماه‌گرفتگی نیم‌سایه',
      en: 'Penumbral Lunar Eclipse',
      color: '#b9c6e8',
      short: 'ماه فقط از نیم‌سایهٔ زمین می‌گذرد و اندکی کم‌نورتر می‌شود.',
      desc: 'ماه وارد اُمبرای زمین نمی‌شود و تنها بخشی از آن در نیم‌سایه قرار می‌گیرد؛ روشنایی ماه کمی کاهش می‌یابد که با چشم غیرمسلح گاهی به‌سختی تشخیص داده می‌شود. این نوع گرفتگی هم فقط در شب‌های بدر رخ می‌دهد.',
    },
    none: {
      fa: 'بدون گرفتگی',
      en: 'No Eclipse',
      color: '#8fa3c8',
      short: 'ماه از بالا یا پایین سایهٔ زمین می‌گذرد و وارد آن نمی‌شود.',
      desc: 'در این ماه بدر، مدار مایل ماه باعث می‌شود ماه از نیم‌سایه و سایهٔ زمین فاصله بگیرد و گرفتگی رخ ندهد.',
    },
  },
};

export function eclipseTypeInfo(mode, type) {
  return (ECLIPSE_TYPES[mode] || ECLIPSE_TYPES.solar)[type] || ECLIPSE_TYPES.solar.none;
}

/** پیش‌تنظیم‌های آزمایشگاه (نتایج با آزمون واحد بررسی می‌شوند) */
export const ECLIPSE_PRESETS = [
  { id: 'solar-total', label: 'کامل', mode: 'solar', nodeDeg: 0, distanceU: 0.05, expect: 'total' },
  { id: 'solar-annular', label: 'کمانی (حلقهٔ آتش)', mode: 'solar', nodeDeg: 0, distanceU: 0.9, expect: 'annular' },
  { id: 'solar-hybrid', label: 'هیبرید', mode: 'solar', nodeDeg: 0, distanceU: 0.31, expect: 'hybrid' },
  { id: 'solar-partial', label: 'جزئی', mode: 'solar', nodeDeg: 14.5, distanceU: 0.5, expect: 'partial' },
  { id: 'lunar-total', label: 'ماه خونین', mode: 'lunar', nodeDeg: 0, distanceU: 0.1, expect: 'total' },
  { id: 'lunar-partial', label: 'ماه‌گرفتگی جزئی', mode: 'lunar', nodeDeg: 8, distanceU: 0.5, expect: 'partial' },
  { id: 'lunar-penumbral', label: 'نیم‌سایه', mode: 'lunar', nodeDeg: 14.5, distanceU: 0.5, expect: 'penumbral' },
  { id: 'none', label: 'بدون گرفتگی', mode: 'solar', nodeDeg: 40, distanceU: 0.5, expect: 'none' },
  { id: 'lunar-none', label: 'بدون گرفتگی', mode: 'lunar', nodeDeg: 40, distanceU: 0.5, expect: 'none' },
];

/** دانشنامهٔ گرفتگی‌ها */
export const ECLIPSE_FACTS = [
  {
    id: 'geometry',
    title: 'هندسهٔ گرفتگی: سه جسم روی یک خط',
    text: 'خورشیدگرفتگی همیشه در «ماه نو» رخ می‌دهد؛ وقتی ماه از میان زمین و خورشید می‌گذرد و سایه‌اش به زمین می‌رسد. ماه‌گرفتگی همیشه در «ماه بدر» رخ می‌دهد؛ وقتی زمین میان خورشید و ماه قرار می‌گیرد و ماه به سایهٔ زمین وارد می‌شود. در هر دو حالت، خورشید منبع نور است و جسم میانی سایه می‌سازد.',
  },
  {
    id: 'shadows',
    title: 'اُمبرا، پِنومبرا و پادسایه',
    text: 'سایهٔ هر جسم سه بخش دارد: «اُمبرا» مخروط تیرهٔ مرکزی است که در آن همهٔ قرص خورشید پنهان می‌شود؛ «پِنومبرا» نیم‌سایهٔ روشن‌تر اطراف آن است که در آن فقط بخشی از خورشید پوشیده می‌شود؛ و «پادسایه» (آنتی‌اُمبرا) ادامهٔ بازشوندهٔ مخروط پس از نوک آن است. خورشیدگرفتگی کمانی وقتی رخ می‌دهد که نوک اُمبرا پیش از رسیدن به زمین تمام شود و پادسایه به زمین برسد.',
  },
  {
    id: 'why-not-monthly',
    title: 'چرا هر ماه گرفتگی رخ نمی‌دهد؟',
    text: 'مدار ماه با صفحهٔ مدار زمین (دایرةالبروج) زاویهٔ ۵٫۱۴ درجه می‌سازد. در بیشتر ماه‌های نو، ماه از بالا یا پایین قرص خورشید می‌گذرد؛ در فاصلهٔ ماه، این کجی تا حدود ۳۴٬۵۰۰ کیلومتر جابه‌جایی می‌سازد، در حالی که شعاع زمین فقط ۶٬۳۷۱ کیلومتر است. سایه تنها وقتی به زمین می‌خورد که ماه نو یا بدر نزدیک «خط گره‌ها» باشد.',
  },
  {
    id: 'nodes',
    title: 'گره‌های صعودی و نزولی',
    text: 'نقطه‌هایی که مدار ماه صفحهٔ دایرةالبروج را قطع می‌کند «گره» نام دارند: گرهٔ صعودی جایی است که ماه از جنوب به شمال دایرةالبروج می‌آید و گرهٔ نزولی برعکس. خطی که این دو نقطه را وصل می‌کند «خط گره‌ها» است. ماه هر ۲۷٫۲۱۲ روز (ماه نجومی) یک بار به همان گره بازمی‌گردد؛ اما زمین تا ماه بعدیِ هم‌ترازی با خورشید باید مسیرش را продол دهد، به همین دلیل ماه قمری ۲۹٫۵۳ روز است.',
  },
  {
    id: 'seasons',
    title: 'فصل‌های گرفتگی و رجعت گره‌ها',
    text: 'خط گره‌ها فقط در دو بازهٔ سال به سمت خورشید اشاره می‌کند؛ به هر بازه «فصل گرفتگی» می‌گویند که حدود ۳۴٫۶ روز طول می‌کشد و دو فصل آن ۱۷۳٫۳ روز از هم فاصله دارند. به همین دلیل گرفتگی‌ها در بازه‌های مشخصی از سال (تقریباً هر شش ماه) خوشه می‌شوند. خودِ خط گره‌ها هم هر ۱۸٫۶ سال یک بار دور می‌زند و جای فصل‌های گرفتگی را جابه‌جا می‌کند. در هر سال دست‌کم دو خورشیدگرفتگی رخ می‌دهد (گاه تا پنج) و ماه‌گرفتگی‌ها معمولاً دو بار در سال‌اند.',
  },
  {
    id: 'annular',
    title: 'چرا گاهی حلقهٔ آتش؟ (حضیض و اوج)',
    text: 'مدار ماه بیضی است: در حضیض حدود ۳۶۳٬۳۰۰ کیلومتر و در اوج حدود ۴۰۵٬۵۰۰ کیلومتر از زمین فاصله دارد. قطر ظاهری خورشید از زمین حدود ۰٫۵۲۵ تا ۰٫۵۴۲ درجه است و قطر ظاهری ماه بین ۰٫۴۹۰ درجه (اوج) و ۰٫۵۶۰ درجه (حضیض) تغییر می‌کند. پس اگر ماه در اوج یا نزدیک آن باشد، کوچک‌تر از خورشید دیده می‌شود و حلقهٔ آتش می‌سازد؛ اگر در حضیض باشد، خورشید را کامل می‌پوشاند. به ماه بدرِ نزدیک حضیض «ابرماه» می‌گویند.',
  },
  {
    id: 'blood-moon',
    title: 'ماه خونین: چرا ماه در گرفتگی کامل سرخ می‌شود؟',
    text: 'در ماه‌گرفتگی کامل، ماه در سایهٔ زمین است و نور مستقیم خورشید به آن نمی‌رسد. اما جو زمین مانند یک عدسی نور خورشید را می‌شکند و به درون سایه می‌رساند. ذرات جو، نور آبی و بنفش را بیشتر پراکنده می‌کنند (پراکندگی رایلی، همان چیزی که آسمان را آبی و غروب را سرخ می‌کند) و بیشتر نور نارنجی و سرخ باقی می‌ماند؛ پس ماه به رنگ مسی-قرمز دیده می‌شود. اگر زمین جو نداشت، ماه در گرفتگی کامل تقریباً سیاه می‌شد.',
  },
  {
    id: 'saros',
    title: 'دورهٔ ساروس؛ تقویم گرفتگی‌ها',
    text: 'ستاره‌شناسان بابلی کشف کردند که الگوی گرفتگی‌ها پس از ۲۲۳ ماه قمری، یعنی حدود ۶٬۵۸۵٫۳۲ روز (۱۸ سال و ۱۱ روز و ۸ ساعت) تقریباً تکرار می‌شود؛ این دوره را «ساروس» می‌نامند. در یک ساروس، ماه، زمین و خورشید تقریباً به همان وضعیت هندسی برمی‌گردند، اما به دلیل ۸ ساعت اضافه، مسیر سایه روی زمین حدود ۱۲۰ درجه به سمت غرب جابه‌جا می‌شود؛ برای همین گرفتگی بعدی در همان ساروس از منطقهٔ دیگری از زمین دیده می‌شود.',
  },
  {
    id: 'einstein',
    title: '۲۹ می ۱۹۱۹: گرفتگی‌ای که نسبیت را آزمود',
    text: 'در خورشیدگرفتگی کامل ۲۹ می ۱۹۱۹، دو گروه رصدی به رهبری آرتور ادینگتون در جزیرهٔ پرینسیپ و سوبرال ستارگان نزدیک خورشید را عکاسی کردند. نسبیت عام اینشتین پیش‌بینی می‌کرد نور ستارگان در میدان گرانشی خورشید حدود ۱٫۷۵ ثانیهٔ قوس خم می‌شود؛ اندازه‌گیری‌ها (با خطای آزمایشگاهی) این پیش‌بینی را تأیید کرد و نسبیت عام را بر سر زبان‌ها آورد. خورشیدگرفتگی کامل تنها زمانی است که ستارگان نزدیک خورشید در روز دیده می‌شوند.',
  },
  {
    id: 'safety',
    title: 'مشاهدهٔ ایمن خورشیدگرفتگی',
    text: 'هرگز با چشم غیرمسلح یا عینک آفتابی معمولی به خورشید نگاه نکنید؛ حتی در گرفتگی جزئی هم نور خورشید می‌تواند شبکیه را بی‌صدا بسوزاند. فقط از عینک استاندارد گرفتگی (ISO 12312-2) یا فیلترهای مخصوص تلسکوپ و دوربین استفاده کنید. روش ساده و ایمن، تصویرسازی سوراخ‌سنجی است: با یک سوراخ ریز روی مقوا، تصویر خورشید را روی کاغذ سفید بیندازید و گرفتگی را تماشا کنید. در زمان «تمامیتِ کامل» خورشیدگرفتگی کامل، تنها چند دقیقهٔ کوتاه می‌توان بی‌فیلتر نگاه کرد؛ در گرفتگی کمانی و جزئی هرگز.',
  },
  {
    id: 'other-worlds',
    title: 'گرفتگی در جهان‌های دیگر',
    text: 'گرفتگی ویژهٔ زمین نیست، اما شکل‌های آن متفاوت است: قمرهای مریخ (فوبوس و دیموس) آن‌قدر کوچک‌اند که در برابر خورشید فقط نقطه‌ای تاریک می‌سازند (گذر، نه گرفتگی کامل). از روی مشتری، هر یک از چهار قمر بزرگش در زمان‌هایی سایه‌ای تیره روی ابرهای سیاره می‌اندازند و ساکنان فرضی اروپا (قمر مشتری) ماه‌گرفتگی‌های خورشیدگرفتگی‌مانند می‌بینند. این تنوع نشان می‌دهد گرفتگی، نتیجهٔ هندسهٔ مداری هر سامانه است.',
  },
];

/* ---------- چالش ---------- */
export const ECLIPSE_QUIZ = [
  {
    id: 'q-new-moon',
    q: 'خورشیدگرفتگی در کدام وضعیت ماه رخ می‌دهد؟',
    options: ['ماه نو؛ ماه میان زمین و خورشید', 'ماه بدر؛ زمین میان خورشید و ماه', 'تربیع اول', 'هلال کاهنده'],
    answer: 0,
    explain: 'در ماه نو، ماه از میان زمین و خورشید می‌گذرد و سایه‌اش می‌تواند روی زمین بیفتد. ماه‌گرفتگی اما در ماه بدر رخ می‌دهد.',
  },
  {
    id: 'q-tilt',
    q: 'چرا در بیشتر ماه‌های نو خورشیدگرفتگی رخ نمی‌دهد؟',
    options: ['چون ماه خیلی کوچک است', 'چون مدار ماه ۵٫۱۴ درجه با دایرةالبروج زاویه دارد', 'چون خورشید هر ماه جابه‌جا می‌شود', 'چون زمین در آن روزها دورتر است'],
    answer: 1,
    explain: 'کجی ۵٫۱۴ درجه‌ای مدار ماه باعث می‌شود ماه در بیشتر ماه‌های نو از بالا یا پایین خورشید بگذرد؛ سایه‌اش تنها وقتی به زمین می‌رسد که ماه نزدیک خط گره‌ها باشد.',
  },
  {
    id: 'q-annular',
    q: 'خورشیدگرفتگی کمانی (حلقهٔ آتش) چه زمانی رخ می‌دهد؟',
    options: ['وقتی ماه در حضیض است', 'وقتی ماه نزدیک اوج و کوچک‌تر از خورشید دیده می‌شود', 'وقتی زمین میان خورشید و ماه است', 'وقتی ماه‌گرفتگی جزئی رخ می‌دهد'],
    answer: 1,
    explain: 'نزدیک اوج، فاصلهٔ ماه حدود ۴۰۵٬۵۰۰ کیلومتر و قطر ظاهری‌اش کوچک‌تر از خورشید می‌شود؛ نوک سایهٔ کامل به زمین نمی‌رسد و حلقه‌ای از نور می‌ماند.',
  },
  {
    id: 'q-red',
    q: 'چرا ماه در ماه‌گرفتگی کامل قرمز دیده می‌شود؟',
    options: ['چون ماه خون می‌ریزد', 'چون نور سرخ از جو زمین شکسته و پراکنده می‌شود', 'چون خورشید در آن شب سرخ‌تر است', 'چون ماه به زمین نزدیک‌تر است'],
    answer: 1,
    explain: 'جو زمین نور خورشید را به درون سایه می‌شکند؛ ذرات جو نور آبی را بیشتر پراکنده می‌کنند و نور نارنجی-سرخ به ماه می‌رسد (پراکندگی رایلی).',
  },
  {
    id: 'q-nodes',
    q: '«خط گره‌ها» چیست؟',
    options: ['خطی که قطب‌های زمین را وصل می‌کند', 'خط تقاطع مدار ماه با دایرةالبروج', 'مسیر حرکت خورشید روی زمین', 'خط میان زمین و خورشید در اعتدال'],
    answer: 1,
    explain: 'گره‌های صعودی و نزولی نقاط تقاطع مدار مایل ماه با صفحهٔ دایرةالبروج‌اند؛ گرفتگی تنها وقتی رخ می‌دهد که ماه نو یا بدر نزدیک این خط باشد.',
  },
  {
    id: 'q-perpendicular',
    q: 'اگر در ماه نو، خط گره‌ها عمود بر جهت خورشید باشد، چه رخ می‌دهد؟',
    options: ['خورشیدگرفتگی کامل رخ می‌دهد', 'خورشیدگرفتگی کمانی رخ می‌دهد', 'ماه از بالا یا پایین می‌گذرد و گرفتگی رخ نمی‌دهد', 'ماه‌گرفتگی کامل رخ می‌دهد'],
    answer: 2,
    explain: 'در این حالت ماه به بیشترین فاصله از صفحهٔ دایرةالبروج می‌رسد (حدود ۵٫۱ درجه)؛ در فاصلهٔ ماه این یعنی ده‌ها هزار کیلومتر بالاتر یا پایین‌تر از سایه، پس سایه‌اش به زمین نمی‌خورد.',
  },
  {
    id: 'q-saros',
    q: 'دورهٔ «ساروس» که گرفتگی‌ها با آن تکرار می‌شوند چقدر است؟',
    options: ['۲۹٫۵ روز', '۳۴٫۶ روز', 'حدود ۱۸ سال و ۱۱ روز', '۱۷۳ روز'],
    answer: 2,
    explain: 'ساروس برابر ۲۲۳ ماه قمری، حدود ۶٬۵۸۵٫۳۲ روز یا ۱۸ سال و ۱۱ روز و ۸ ساعت است؛ به همین دلیل گرفتگی بعدی در همان ساروس حدود ۱۲۰ درجه غرب‌تر دیده می‌شود.',
  },
];

/* ---------- محاسبهٔ تاریخ برای نمایش گره و فصل‌ها ---------- */

/**
 * زاویهٔ تقریبی خط گره‌ها نسبت به جهت خورشید برای تعداد ماه قمری پس از یک گرفتگی مرکزی.
 * برای نمایش «فصل گرفتگی»: هر ۱۷۳٫۳ روز دوباره هم‌تراز می‌شود.
 */
export function nextEclipseSeasonDays(daysFromAlignment) {
  const period = ECLIPSE_SEASON_DAYS;
  const d = ((daysFromAlignment % period) + period) % period;
  return period - d;
}

export function eclipseSeasonPhaseDeg(days) {
  return norm360((days / ECLIPSE_SEASON_DAYS) * 360);
}

export { norm360, clamp };
