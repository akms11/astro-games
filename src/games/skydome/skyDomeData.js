// داده‌ها و محاسبات «چرخ آسمان»: حرکت شبانه‌روزی خورشید، ماه و سیارات از شرق به غرب
// موقعیت‌ها بر پایهٔ عرض جغرافیایی ایران (۳۵٫۷ درجه شمالی) و محور چرخش زمین محاسبه می‌شوند.

export const SKY_LAT = 35.7;
export const SKY_RADIUS = 720;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const OBLIQUITY = 23.4397;

export const SKY_PRESETS = [
  {
    id: 'spring',
    label: 'اول فروردین',
    sub: 'اعتدال بهاری',
    lambda: 0,
    color: '#5fe3a8',
    desc: 'خورشید از نقطهٔ اعتدال بهاری می‌گذرد؛ طول شب و روز برابر است و خورشید دقیقاً از شرق طلوع و در غرب غروب می‌کند.',
  },
  {
    id: 'summer',
    label: 'اول تیر',
    sub: 'انقلاب تابستانی',
    lambda: 90,
    color: '#ffb845',
    desc: 'خورشید به بالاترین ارتفاع سالانه‌اش در نیم‌روز می‌رسد؛ طولانی‌ترین روز و کوتاه‌ترین شب سال در نیم‌کرهٔ شمالی رخ می‌دهد.',
  },
  {
    id: 'autumn',
    label: 'اول مهر',
    sub: 'اعتدال پاییزی',
    lambda: 180,
    color: '#ff8a5c',
    desc: 'خورشید دوباره از نقطهٔ اعتدال می‌گذرد؛ شب و روز برابر می‌شوند و خورشید از شرق طلوع و در غرب غروب می‌کند.',
  },
  {
    id: 'winter',
    label: 'اول دی',
    sub: 'انقلاب زمستانی',
    lambda: 270,
    color: '#7fd4ff',
    desc: 'خورشید کمترین ارتفاع نیم‌روز سال را دارد؛ کوتاه‌ترین روز و بلندترین شب سال در نیم‌کرهٔ شمالی است.',
  },
];

export const SKY_PRESET_BY_ID = Object.fromEntries(SKY_PRESETS.map((p) => [p.id, p]));

export const SKY_BODIES = [
  {
    id: 'sun',
    fa: 'خورشید',
    en: 'Sun',
    type: 'ستاره',
    color: '#ffd166',
    glow: '#ffb347',
    size: 1.0,
    order: 1,
    facts: [
      ['فاصله از زمین', '≈ ۱۵۰ میلیون کیلومتر'],
      ['قطر', '۱٬۳۹۲٬۷۰۰ کیلومتر'],
      ['دمای سطح', '≈ ۵٬۵۰۰ °C'],
      ['نقش در آسمان', 'روز و شب، فصل‌ها و تقویم'],
    ],
    fact: 'خورشید هر روز از شرق طلوع می‌کند و در غرب غروب می‌کند، چون زمین از غرب به شرق دور محور خود می‌چرخد. ارتفاع خورشید در نیم‌روز و طول روز در طول سال تغییر می‌کند؛ همین تغییرها فصل‌ها را می‌سازند. نور خورشید حدود ۸ دقیقه و ۲۰ ثانیه در راه است تا به زمین برسد.',
  },
  {
    id: 'moon',
    fa: 'ماه',
    en: 'Moon',
    type: 'قمر زمین',
    color: '#dfe7ff',
    glow: '#b9c6ff',
    size: 0.62,
    order: 2,
    facts: [
      ['فاصله از زمین', '≈ ۳۸۴٬۴۰۰ کیلومتر'],
      ['قطر', '۳٬۴۷۴ کیلومتر'],
      ['دورهٔ مدار', '≈ ۲۷٫۳ روز (نجومی)'],
      ['دورهٔ فازها', '≈ ۲۹٫۵ روز (قمری)'],
    ],
    fact: 'ماه نیز از شرق طلوع می‌کند و در غرب غروب می‌کند، اما هر شب حدود ۵۰ دقیقه دیرتر از شب پیش طلوع می‌کند؛ چون در همان حال که زمین می‌چرخد، ماه هم روی مدارش به سمت شرق پیش می‌رود. در این نمایش ماه را در حالت بدر گرفته‌ایم تا ببینی هنگام غروب خورشید از شرق بالا می‌آید و هنگام طلوع خورشید در غرب پایین می‌رود.',
  },
  {
    id: 'mercury',
    fa: 'عطارد',
    en: 'Mercury',
    type: 'سیارهٔ سنگی',
    color: '#cfc6b8',
    glow: '#9c948a',
    size: 0.4,
    order: 3,
    eclipticLon: 22,
    eclipticLat: -2,
    facts: [
      ['فاصله از خورشید', '۰٫۳۹ واحد نجومی'],
      ['قطر', '۴٬۸۸۰ کیلومتر'],
      ['طول سال', '۸۸ روز زمینی'],
      ['بیشترین جدایی از خورشید', '≈ ۲۸ درجه'],
    ],
    fact: 'عطارد همیشه نزدیک خورشید در آسمان می‌ماند و به همین دلیل فقط کمی پیش از طلوع یا کمی پس از غروب، نزدیک افق شرقی یا غربی دیده می‌شود. جوی ندارد و از این رو در روشنایی روز پنهان می‌شود.',
  },
  {
    id: 'venus',
    fa: 'ناهید',
    en: 'Venus',
    type: 'سیارهٔ سنگی',
    color: '#f4d998',
    glow: '#ffd98a',
    size: 0.62,
    order: 4,
    eclipticLon: 332,
    eclipticLat: 1,
    facts: [
      ['فاصله از خورشید', '۰٫۷۲ واحد نجومی'],
      ['قطر', '۱۲٬۱۰۴ کیلومتر'],
      ['طول سال', '۲۲۵ روز زمینی'],
      ['درخشندگی', 'درخشان‌ترین سیارهٔ آسمان'],
    ],
    fact: 'ناهید درخشان‌ترین سیارهٔ آسمان شب است و به «ستارهٔ شام و بامداد» معروف است: اگر در غرب پس از غروب خورشید بدرخشد، ستارهٔ شام است و اگر در شرق پیش از طلوع دیده شود، ستارهٔ بامداد. ناهید نیز مانند عطارد هرگز از خورشید دور نمی‌شود و همیشه نزدیک افق دیده می‌شود.',
  },
  {
    id: 'mars',
    fa: 'مریخ',
    en: 'Mars',
    type: 'سیارهٔ سنگی',
    color: '#ff8a5c',
    glow: '#ff7a4a',
    size: 0.48,
    order: 5,
    eclipticLon: 72,
    eclipticLat: -1,
    facts: [
      ['فاصله از خورشید', '۱٫۵۲ واحد نجومی'],
      ['قطر', '۶٬۷۷۹ کیلومتر'],
      ['طول سال', '۶۸۷ روز زمینی'],
      ['رنگ', 'سرخ از اکسید آهن'],
    ],
    fact: 'مریخ به خاطر خاک سرخ‌رنگش «سیارهٔ سرخ» نام دارد. چون مدارش بیرون مدار زمین است، از یک سال تا حدود دو سال در میان صورت‌های فلکی حرکت می‌کند و شب‌هایی که نزدیک زمین است با درخشش نارنجی‌رنگش به راحتی شناخته می‌شود.',
  },
  {
    id: 'jupiter',
    fa: 'مشتری',
    en: 'Jupiter',
    type: 'غول گازی',
    color: '#f0d6b0',
    glow: '#e8c48a',
    size: 0.8,
    order: 6,
    eclipticLon: 142,
    eclipticLat: 1,
    facts: [
      ['فاصله از خورشید', '۵٫۲ واحد نجومی'],
      ['قطر', '۱۳۹٬۸۲۰ کیلومتر'],
      ['طول سال', '≈ ۱۱٫۹ سال زمینی'],
      ['قمرهای بزرگ', '۴ قمر گالیله‌ای'],
    ],
    fact: 'مشتری بزرگ‌ترین سیارهٔ منظومهٔ شمسی است و پس از ناهید درخشان‌ترین سیارهٔ آسمان شب به شمار می‌رود. با دوربین دوچشمی می‌توانی چهار قمر بزرگش را در دو سوی آن ببینی؛ همان قمرهایی که گالیله در سال ۱۶۱۰ دید و ثابت کرد همهٔ اجرام آسمانی به دور زمین نمی‌گردند.',
  },
  {
    id: 'saturn',
    fa: 'کیوان',
    en: 'Saturn',
    type: 'غول گازی',
    color: '#ffe0a0',
    glow: '#f0c070',
    size: 0.66,
    order: 7,
    eclipticLon: 228,
    eclipticLat: -1,
    facts: [
      ['فاصله از خورشید', '۹٫۵ واحد نجومی'],
      ['قطر', '۱۱۶٬۴۶۰ کیلومتر'],
      ['طول سال', '≈ ۲۹٫۵ سال زمینی'],
      ['حلقه‌ها', 'یخ و سنگ؛ پهنای ≈ ۲۸۰ هزار کیلومتر'],
    ],
    fact: 'کیوان با حلقه‌های تماشایی‌اش شناخته می‌شود. برای چشم غیرمسلح مانند ستاره‌ای زردفام است و با تلسکوپ کوچک، حلقه‌هایش آشکار می‌شوند. کیوان نیز روی دایرةالبروج حرکت می‌کند و هر ۲۹٫۵ سال یک بار در میان صورت‌های فلکی دور می‌زند.',
  },
];

export const SKY_BODY_BY_ID = Object.fromEntries(SKY_BODIES.map((b) => [b.id, b]));

/* ---------- محاسبات نجومی ---------- */

export const norm360 = (d) => ((d % 360) + 360) % 360;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** طول و عرض دایرةالبروجی → بُعد (ساعت) و میل (درجه) */
export function eclipticToEquatorial(lonDeg, latDeg = 0) {
  const l = lonDeg * D2R;
  const b = latDeg * D2R;
  const e = OBLIQUITY * D2R;
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(b) * Math.sin(l) * Math.cos(e) - Math.sin(b) * Math.sin(e);
  const z = Math.cos(b) * Math.sin(l) * Math.sin(e) + Math.sin(b) * Math.cos(e);
  const ra = Math.atan2(y, x) * R2D;
  const dec = Math.asin(clamp(z, -1, 1)) * R2D;
  return { raH: norm360(ra) / 15, decDeg: dec };
}

/** بُعد و میل و ساعت نجومی محلی (به ساعت) → ارتفاع و آزیموت (آزیموت از شمال به سمت شرق) */
export function hourAngleToHoriz(raH, decDeg, lstH, latDeg = SKY_LAT) {
  const H = (lstH - raH) * 15 * D2R;
  const dec = decDeg * D2R;
  const lat = latDeg * D2R;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(H);
  const alt = Math.asin(clamp(sinAlt, -1, 1));
  const cosAlt = Math.max(1e-6, Math.cos(alt));
  const sinAz = (-Math.cos(dec) * Math.sin(H)) / cosAlt;
  const cosAz = (Math.sin(dec) - sinAlt * Math.sin(lat)) / (cosAlt * Math.cos(lat));
  let az = Math.atan2(sinAz, cosAz) * R2D;
  if (az < 0) az += 360;
  return { altDeg: alt * R2D, azDeg: az };
}

/** ساعت نجومی محلی برای ساعت خورشیدی مفروض (۱۲ = نیم‌روز) */
export function lstHoursFor(timeHours, sunRaH) {
  return sunRaH + (timeHours - 12);
}

export function sunLambdaForPreset(seasonId) {
  const preset = SKY_PRESET_BY_ID[seasonId] || SKY_PRESETS[0];
  return preset.lambda;
}

/** بُعد و میل هر جسم در فصل انتخابی */
export function bodyRaDec(bodyId, seasonId) {
  const sunLon = sunLambdaForPreset(seasonId);
  if (bodyId === 'sun') return eclipticToEquatorial(sunLon, 0);
  if (bodyId === 'moon') return eclipticToEquatorial(sunLon + 180, 0);
  const body = SKY_BODY_BY_ID[bodyId] || SKY_BODIES[0];
  return eclipticToEquatorial(body.eclipticLon ?? 0, body.eclipticLat ?? 0);
}

/** موقعیت افقی یک جسم در فصل و ساعت مشخص */
export function bodyHorizon(bodyId, seasonId, timeHours) {
  const sun = bodyRaDec('sun', seasonId);
  const raDec = bodyRaDec(bodyId, seasonId);
  const lstH = lstHoursFor(timeHours, sun.raH);
  const h = hourAngleToHoriz(raDec.raH, raDec.decDeg, lstH);
  return { ...h, raH: raDec.raH, decDeg: raDec.decDeg, lstH, sunRaH: sun.raH };
}

/** طلوع و غروب خورشیدی برای میل مشخص: ساعت‌ها بر پایهٔ ظهر خورشیدی (۱۲) */
export function riseSetForDec(decDeg, latDeg = SKY_LAT) {
  const lat = latDeg * D2R;
  const dec = decDeg * D2R;
  const cosH0 = -Math.tan(lat) * Math.tan(dec);
  if (cosH0 <= -1) return { polar: 'day', riseH: 0, setH: 24, dayLength: 24 };
  if (cosH0 >= 1) return { polar: 'night', riseH: null, setH: null, dayLength: 0 };
  const H0 = (Math.acos(cosH0) * R2D) / 15;
  return { polar: null, riseH: 12 - H0, setH: 12 + H0, dayLength: 2 * H0 };
}

export function sunRiseSet(seasonId) {
  const { decDeg } = bodyRaDec('sun', seasonId);
  return riseSetForDec(decDeg);
}

/** نام جهت افق از آزیموت */
export function azName(azDeg) {
  const a = norm360(azDeg);
  if (a >= 337.5 || a < 22.5) return 'شمال';
  if (a < 67.5) return 'شمال‌شرق';
  if (a < 112.5) return 'شرق';
  if (a < 157.5) return 'جنوب‌شرق';
  if (a < 202.5) return 'جنوب';
  if (a < 247.5) return 'جنوب‌غرب';
  if (a < 292.5) return 'غرب';
  if (a < 337.5) return 'شمال‌غرب';
  return 'شمال';
}

/** تبدیل ارتفاع/آزیموت به بردار جهت در صحنه: +X شرق، +Y بالا، +Z جنوب، −Z شمال */
export function altAzToVec(altDeg, azDeg, r = 1) {
  const alt = altDeg * D2R;
  const az = azDeg * D2R;
  return [r * Math.cos(alt) * Math.sin(az), r * Math.sin(alt), -r * Math.cos(alt) * Math.cos(az)];
}

/* ---------- چالش آسمان ---------- */
export const SKY_QUIZ = [
  {
    id: 'rise-dir',
    q: 'خورشید و ستارگان در آسمان از کدام سمت طلوع می‌کنند و در کدام سمت غروب می‌کنند؟',
    options: ['از غرب طلوع، در شرق غروب', 'از شرق طلوع، در غرب غروب', 'از شمال طلوع، در جنوب غروب', 'بسته به فصل تغییر می‌کند'],
    answer: 1,
    explain: 'زمین از غرب به شرق دور محور خود می‌چرخد؛ پس اجسام آسمانی برای ما از شرق طلوع و در غرب غروب می‌کنند.',
  },
  {
    id: 'why-move',
    q: 'علت اصلی حرکت ظاهری خورشید و ستارگان در طول شبانه‌روز چیست؟',
    options: ['حرکت خورشید دور زمین', 'چرخش زمین به دور محور خود', 'چرخش ماه دور زمین', 'بادهای جو زمین'],
    answer: 1,
    explain: 'زمین هر ۲۴ ساعت یک بار از غرب به شرق دور محور خود می‌چرخد و ما این چرخش را به شکل حرکت اجسام آسمانی به سمت غرب می‌بینیم.',
  },
  {
    id: 'noon-south',
    q: 'در ایران (نیم‌کرهٔ شمالی) خورشید در نیم‌روز به کدام سمت آسمان نزدیک‌تر است؟',
    options: ['شمال', 'جنوب', 'شرق', 'غرب'],
    answer: 1,
    explain: 'در نیم‌کرهٔ شمالی خورشید در نیم‌روز از سمت جنوب آسمان می‌گذرد و ارتفاع آن در نیم‌روز بیشترین مقدار روز است.',
  },
  {
    id: 'equinox',
    q: 'در اول فروردین (اعتدال بهاری) طول روز و شب در ایران چگونه است؟',
    options: ['روز ۱۲ ساعت، شب ۱۲ ساعت', 'روز ۱۶ ساعت، شب ۸ ساعت', 'روز ۸ ساعت، شب ۱۶ ساعت', 'خورشید طلوع نمی‌کند'],
    answer: 0,
    explain: 'در اعتدال بهاری، خورشید روی استوای آسمانی قرار دارد و طول شب و روز تقریباً برابر است: خورشید حدود ساعت ۶ طلوع و حدود ساعت ۱۸ غروب می‌کند.',
  },
  {
    id: 'summer-high',
    q: 'در اول تیر (انقلاب تابستانی) کدام مورد دربارهٔ خورشید در ایران درست است؟',
    options: ['خورشید در پایین‌ترین ارتفاع نیم‌روز است', 'طولانی‌ترین روز سال را داریم و خورشید در بالاترین ارتفاع نیم‌روز است', 'شب و روز برابر است', 'خورشید از غرب طلوع می‌کند'],
    answer: 1,
    explain: 'در انقلاب تابستانی خورشید بیشترین ارتفاع نیم‌روز را دارد و طول روز به بیشینهٔ سال می‌رسد (در عرض تهران حدود ۱۴ ساعت و نیم).',
  },
  {
    id: 'circumpolar',
    q: 'ستارگان نزدیک ستارهٔ قطبی (مانند بیشتر ستاره‌های دب اکبر در ایران) در طول شب چه می‌کنند؟',
    options: ['از شرق طلوع و در غرب غروب می‌کنند', 'دور ستارهٔ قطبی می‌چرخند و غروب نمی‌کنند', 'بی‌حرکت می‌مانند', 'به سمت شرق حرکت می‌کنند'],
    answer: 1,
    explain: 'چون ستارهٔ قطبی تقریباً بالای محور چرخش زمین است، ستارگان نزدیک آن در عرض جغرافیایی ایران هیچ‌وقت زیر افق نمی‌روند و شب‌ها دور آن دایره می‌زنند (صورت‌های قطبی).',
  },
  {
    id: 'milkyway',
    q: 'نوار شیری‌رنگی که در آسمان شب می‌بینیم، چیست؟',
    options: ['ابرهای بخار آب در جو زمین', 'کهکشان ما از دید درون آن', 'نوری از سیارات منظومه', 'غبار میان ماه و زمین'],
    answer: 1,
    explain: 'ما درون کهکشان راه شیری هستیم؛ از این رو آن را به شکل نواری پر از ستارگان بسیار دوردست و سحابی‌ها می‌بینیم که در آسمان دور می‌زند.',
  },
  {
    id: 'venus-bright',
    q: 'درخشان‌ترین سیارهٔ آسمان شب که به «ستارهٔ شام و بامداد» معروف است، کدام است؟',
    options: ['مریخ', 'مشتری', 'ناهید', 'کیوان'],
    answer: 2,
    explain: 'ناهید جو غلیظ و ابرهای بازتابنده دارد و نزدیک زمین است؛ به همین دلیل درخشان‌ترین سیارهٔ آسمان است و نزدیک افق غرب پس از غروب یا افق شرق پیش از طلوع دیده می‌شود.',
  },
];
