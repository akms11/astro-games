// دادهٔ هشت فاز ماه و توابع تبدیل زاویهٔ مدار به فاز

export const ORBIT_R = 4.3;
export const MOON_RADIUS = 0.27;
export const EARTH_RADIUS = 0.86;
export const SUN_POS = [-8.8, 0.15, -1.1];
export const SUN_RADIUS = 1.15;

// زاویهٔ phi روی مدار (درجه): موقعیت ماه = (cos φ , 0 , −sin φ) × R
// خورشید سمت چپ (−X) است؛ پس محاق در φ=۱۸۰° (بین زمین و خورشید) و بدر در φ=۰° است.
// با افزایش φ، ماه پادساعتگرد (از دید ناظر بالای قطب شمال) می‌چرخد.
export const PHASES = [
  {
    id: 'new',
    index: 0,
    phi: 180,
    fa: 'محاق',
    en: 'New Moon',
    illumFa: '۰٪',
    days: '۰',
    desc: 'ماه بین زمین و خورشید است؛ نیمهٔ تاریک آن به سمت ماست و در آسمان دیده نمی‌شود.',
    hint: 'در این فاز ماه بین زمین و خورشید قرار می‌گیرد؛ سمتی که به ما نزدیک است تاریک است.',
  },
  {
    id: 'waxing-crescent',
    index: 1,
    phi: 225,
    fa: 'هلال افزاینده',
    en: 'Waxing Crescent',
    illumFa: '≈ ۱۵٪',
    days: '≈ ۳٫۷',
    desc: 'کمان باریکی از نور در سمت راست ماه دیده می‌شود؛ کمی پس از غروب خورشید در غرب آسمان است.',
    hint: 'کمی بعد از محاق است؛ ماه در جهت حرکتش از محاق دور شده و فقط باریکه‌ای از آن روشن است.',
  },
  {
    id: 'first-quarter',
    index: 2,
    phi: 270,
    fa: 'تربیع اول',
    en: 'First Quarter',
    illumFa: '۵۰٪',
    days: '≈ ۷٫۴',
    desc: 'دقیقاً نیمی از قرص ماه روشن است و سمت راست آن می‌درخشد؛ عصرها تا نیمه‌شب در آسمان است.',
    hint: 'یک هفته پس از محاق است؛ نیمی از ماه روشن است و در نیم‌کرهٔ شمالی سمت راست آن نورانی دیده می‌شود.',
  },
  {
    id: 'waxing-gibbous',
    index: 3,
    phi: 315,
    fa: 'کوژ افزاینده',
    en: 'Waxing Gibbous',
    illumFa: '≈ ۸۵٪',
    days: '≈ ۱۱',
    desc: 'بیش از نیمی از قرص ماه روشن است و هر شب به بدر نزدیک‌تر می‌شود.',
    hint: 'میان تربیع اول و بدر قرار دارد؛ بخش روشن ماه رو به رشد است.',
  },
  {
    id: 'full',
    index: 4,
    phi: 0,
    fa: 'بدر',
    en: 'Full Moon',
    illumFa: '۱۰۰٪',
    days: '≈ ۱۴٫۸',
    desc: 'تمام قرص ماه روشن است؛ هنگام غروب خورشید طلوع می‌کند و تا صبح در آسمان می‌ماند.',
    hint: 'در این فاز زمین بین خورشید و ماه قرار می‌گیرد؛ ماه در سمت مقابل خورشید است.',
  },
  {
    id: 'waning-gibbous',
    index: 5,
    phi: 45,
    fa: 'کوژ کاهنده',
    en: 'Waning Gibbous',
    illumFa: '≈ ۸۵٪',
    days: '≈ ۱۸٫۵',
    desc: 'بیش از نیمی از ماه روشن است، اما هر شب کمی از بخش روشن آن کم می‌شود.',
    hint: 'کمی بعد از بدر است؛ ماه از سمت مقابل خورشید گذشته و به سمت تربیع آخر می‌رود.',
  },
  {
    id: 'last-quarter',
    index: 6,
    phi: 90,
    fa: 'تربیع آخر',
    en: 'Last Quarter',
    illumFa: '۵۰٪',
    days: '≈ ۲۲',
    desc: 'نیمی از قرص ماه روشن است و سمت چپ آن می‌درخشد؛ نیمه‌شب طلوع می‌کند و صبح‌ها در آسمان است.',
    hint: 'یک هفته پس از بدر است؛ نیمی از ماه روشن است و در نیم‌کرهٔ شمالی سمت چپ آن نورانی دیده می‌شود.',
  },
  {
    id: 'waning-crescent',
    index: 7,
    phi: 135,
    fa: 'هلال کاهنده',
    en: 'Waning Crescent',
    illumFa: '≈ ۱۵٪',
    days: '≈ ۲۶',
    desc: 'کمان باریکی از نور در سمت چپ ماه دیده می‌شود؛ پیش از طلوع خورشید در شرق آسمان است.',
    hint: 'آخرین فاز پیش از محاق بعدی است؛ فقط کمان باریکی از سمت چپ ماه روشن مانده است.',
  },
];

export const PHASE_BY_SLOT = Object.fromEntries(PHASES.map((p) => [p.phi, p]));

export const normDeg = (d) => ((d % 360) + 360) % 360;

/** زاویهٔ مدار → اطلاعات فاز (طول از محاق، درصد روشنایی، فاز غالب) */
export function phaseFromPhi(phiDeg) {
  const p = normDeg(phiDeg);
  const e = normDeg(p - 180); // ۰ = محاق، ۱۸۰ = بدر
  const idx = Math.round(e / 45) % 8;
  const illum = (1 - Math.cos((e * Math.PI) / 180)) / 2;
  return {
    phi: p,
    e,
    illum,
    waxing: e < 180,
    phaseIndex: idx,
    phase: PHASES[idx],
    days: (e / 360) * 29.53,
  };
}

/** نزدیک‌ترین جایگاه ۴۵ درجه‌ای روی مدار */
export function nearestSlot(phiDeg) {
  const p = normDeg(phiDeg);
  const slotPhi = (Math.round(p / 45) * 45) % 360;
  return { phi: slotPhi, phase: PHASE_BY_SLOT[slotPhi] };
}
