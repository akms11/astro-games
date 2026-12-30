// پیکربندی کامل بازی «سپر زمین» — همهٔ اعداد تعادل، ابزارها، ارتقاها و مراحل فقط اینجا زندگی می‌کنند.
// واحد فیزیکی انحراف: شعاع زمین (R⊕). زمان شبیه‌سازی: هر ثانیه در سرعت ۱× معادل ۳۰ روز است.

export const R_EARTH_KM = 6371;
export const R_EARTH_M = R_EARTH_KM * 1000;
export const DAYS_PER_SEC = 30;
export const TIME_SCALE_S = DAYS_PER_SEC * 86400;

// ضریب اهرم: هر ۱ سانتی‌متر بر ثانیه تغییر سرعت، در هر ثانیه زمان باقی‌مانده چقدر شعاع زمین انحراف می‌دهد
// Δb (R⊕) = Δv (cm/s) × LEVER_FACTOR × T (ثانیه)
export const LEVER_FACTOR = (0.01 * TIME_SCALE_S) / R_EARTH_M;

export const ATM_MARGIN = 0.05; // حاشیهٔ جو در حد خطر (شعاع زمین)
export const EARTH_MAX_HP = 100;
export const BURNUP_DIAMETER = 16; // متر — کوچک‌تر از این در جو می‌سوزد
export const PD_MAX_DIAMETER = 50; // متر — بزرگ‌ترین پاره‌سنگی که دفاع نقطه‌ای می‌زند
export const MAIN_DAMAGE_DIAMETER = 50; // متر — برخورد جرم بزرگ‌تر از این فاجعه‌بار (۱۰۰ خسارت) است

export const SIGMA_MIN = 0.04; // حداقل شعاع دایرهٔ خطا (R⊕)
export const SIGMA_EXP = 1.6; // توان کوچک‌شدن دایرهٔ خطا با زمان
export const ERROR_LIMIT = 0.6; // خطای اولیه حداکثر ۰٫۶ شعاع دایرهٔ خطا

export const SIM_STEP = 1 / 60; // گام ثابت شبیه‌سازی (ثانیه)
export const MAX_FRAME_DT = 0.1;
export const MIN_IMPACT_MARGIN = 0.05; // حداقل فاصلهٔ زمانی برخورد کاوشگر تا لحظهٔ عبور

export const IMPACT_SPEED_KMS = 15; // سرعت فرضی برخورد برای نمایش انرژی (کیلومتر بر ثانیه)
export const MT_TNT_J = 4.184e15;

/* ------------------------------------------------------------------ */
/* انواع اجرام                                                         */
/* ------------------------------------------------------------------ */

export const BODY_TYPES = {
  stony: {
    id: 'stony',
    fa: 'سنگی',
    noun: 'سیارک سنگی',
    en: 'Stony asteroid',
    density: 2600,
    beta: 1.6,
    fracture: 25,
    color: '#b8a894',
    desc: 'صخره‌ای معمولی؛ نه زیادی سست، نه زیادی سنگین.',
  },
  rubble: {
    id: 'rubble',
    fa: 'تودهٔ سنگی سست',
    noun: 'تودهٔ سنگی سست',
    en: 'Rubble pile',
    density: 1500,
    beta: 3.6,
    fracture: 8,
    color: '#8d8478',
    desc: 'سبک و پرخلل مثل دیمورفوس؛ ضربهٔ سنگین می‌شکندش و چند پاره‌سنگ می‌سازد.',
  },
  metal: {
    id: 'metal',
    fa: 'آهنی',
    noun: 'سیارک آهنی',
    en: 'Metallic asteroid',
    density: 5000,
    beta: 1.2,
    fracture: 60,
    color: '#9aa7b8',
    desc: 'سنگین و سخت؛ کاوشگر کوبشی رویش کم‌اثر است، تراکتور گرانشی خوب کار می‌کند.',
  },
  icy: {
    id: 'icy',
    fa: 'یخی',
    noun: 'دنباله‌دار یخی',
    en: 'Icy comet',
    density: 900,
    beta: 2.0,
    fracture: 6,
    color: '#bfe4ff',
    desc: 'سبک و شکننده با دنبالهٔ درخشان؛ زود می‌شکند.',
  },
};

/* ------------------------------------------------------------------ */
/* ابزارها                                                             */
/* ------------------------------------------------------------------ */

export const IMPACTORS = {
  light: {
    id: 'light',
    fa: 'کاوشگر کوبشی سبک',
    short: 'کوبشی سبک',
    en: 'Light kinetic impactor',
    cost: 120,
    mass: 600, // کیلوگرم (هم‌اندازهٔ DART)
    speed: 10000, // متر بر ثانیه (سرعت نسبی)
    travel: 3.5,
    cooldown: 1.5,
    color: '#6CB8FF',
    desc: 'ضربهٔ کوچک و سریع؛ برای چند ضربهٔ پشت‌سرهم روی جسم سست یا کوچک.',
  },
  heavy: {
    id: 'heavy',
    fa: 'کاوشگر کوبشی سنگین',
    short: 'کوبشی سنگین',
    en: 'Heavy kinetic impactor',
    cost: 280,
    mass: 3000,
    speed: 10000,
    travel: 4.5,
    cooldown: 3,
    color: '#FFB454',
    desc: 'پنج برابر قوی‌تر؛ روی تودهٔ سست خطر شکستن دارد و روی جسم آهنی کم‌اثر است.',
  },
};

export const TRACTOR = {
  id: 'tractor',
  fa: 'تراکتور گرانشی',
  short: 'تراکتور',
  en: 'Gravity tractor',
  cost: 380,
  travel: 6,
  rate: 0.6, // سانتی‌متر بر ثانیه، در هر ثانیه کشش (سطح ۱)
  color: '#8AB4FF',
  desc: 'کشش آرام و پیوسته؛ مستقل از جرم سیارک و هرگز نمی‌شکند، اما باید زود برسد تا وقت کشیدن داشته باشد.',
};

export const POINT_DEFENSE = {
  id: 'pd',
  fa: 'دفاع نقطه‌ای',
  short: 'دفاع نقطه‌ای',
  en: 'Point defense',
  terminalT: 7, // ثانیهٔ آخر پیش از عبور
  flightTime: 0.6,
  desc: 'شبکهٔ رهگیرهای مداری: فقط پاره‌سنگ‌های خطرناک (≤ ۵۰ متر) را در ۷ ثانیهٔ آخر به‌صورت خودکار می‌زند.',
};

/* ------------------------------------------------------------------ */
/* ارتقاها (فروشگاه بین تهدیدها)                                       */
/* ------------------------------------------------------------------ */

export const MAX_UPGRADE_TIER = 3;

export const UPGRADES = {
  payload: {
    id: 'payload',
    fa: 'کلاهک کوبشی',
    en: 'Impactor payload',
    desc: 'اثر هر کاوشگر کوبشی را بزرگ‌تر می‌کند؛ روی اجسام سست خطر شکستن را هم بالا می‌برد.',
    effectLabel: '×Δv کاوشگرها',
    tiers: [
      { level: 1, mult: 1, cost: 0 },
      { level: 2, mult: 1.35, cost: 200 },
      { level: 3, mult: 1.8, cost: 300 },
    ],
  },
  pd: {
    id: 'pd',
    fa: 'شبکهٔ دفاع نقطه‌ای',
    en: 'Point-defense network',
    desc: 'قبضه‌های بیشتر و شارژ سریع‌تر برای مهار پاره‌سنگ‌ها.',
    effectLabel: 'قبضه / شارژ',
    tiers: [
      { level: 1, charges: 2, recharge: 7, cost: 0 },
      { level: 2, charges: 3, recharge: 5, cost: 160 },
      { level: 3, charges: 4, recharge: 3.5, cost: 240 },
    ],
  },
  tractor: {
    id: 'tractor',
    fa: 'پیشرانهٔ تراکتور',
    en: 'Tractor thruster',
    desc: 'نرخ کشش تراکتور گرانشی را بیشتر می‌کند.',
    effectLabel: '×نرخ کشش',
    tiers: [
      { level: 1, mult: 1, cost: 0 },
      { level: 2, mult: 1.4, cost: 180 },
      { level: 3, mult: 1.9, cost: 260 },
    ],
  },
  tracking: {
    id: 'tracking',
    fa: 'رصد و ردیابی',
    en: 'Tracking uplink',
    desc: 'دایرهٔ خطای پیش‌بینی را کوچک‌تر می‌کند؛ حاشیهٔ اطمینان کمتری لازم است.',
    effectLabel: '×دایرهٔ خطا',
    tiers: [
      { level: 1, mult: 1, cost: 0 },
      { level: 2, mult: 0.8, cost: 150 },
      { level: 3, mult: 0.65, cost: 220 },
    ],
  },
};

export const UPGRADE_ORDER = ['payload', 'pd', 'tractor', 'tracking'];

/* ------------------------------------------------------------------ */
/* شکستن و پاره‌سنگ‌ها                                                  */
/* ------------------------------------------------------------------ */

export const FRACTURE = {
  smallMaxDiameter: 90, // d < 90 → سه پاره‌سنگ، d ≥ 90 → چهار پاره‌سنگ
  shapes: {
    n3: { count: 3, mainMass: 0.55, fragMass: [0.2, 0.14, 0.11] },
    n4: { count: 4, mainMass: 0.68, fragMass: [0.11, 0.09, 0.07, 0.05] },
  },
  mainDeflectShare: 0.45, // سهم بدنهٔ اصلی از اثر همان ضربه
  fragDeflectShares: [0.15, 0.35, 0.6, 0.85], // سهم هر پاره‌سنگ از اثر همان ضربه
  fragScatter: [-0.3, 0.1, -0.15, 0.25], // پراکندگی هر پاره‌سنگ (R⊕)
  debrisBurnCount: 6, // خرده‌سنگ‌های کوچکی که در جو می‌سوزند (فقط نمایشی، بی‌خطر)
};

/* ------------------------------------------------------------------ */
/* امتیاز و ستاره                                                      */
/* ------------------------------------------------------------------ */

export const SCORING = {
  safePrimary: 1000,
  health: 10,
  fracturePenalty: 150,
  min: 10,
  twoStarHealth: 75,
};

/* ------------------------------------------------------------------ */
/* مراحل                                                               */
/* ------------------------------------------------------------------ */

// هر تهدید: type (نوع)، diameter (متر)، lead (ثانیه/ماه تا عبور)، sigma (شعاع خطای اولیه به R⊕)،
// b (فاصلهٔ واقعی اولیه از مرکز زمین به R⊕)، err (خطای علامت‌دار نشانگر اسمی به‌صورت کسری از sigma؛ مثبت = نشانگر دورتر از واقعیت)
export const LEVELS = [
  {
    id: 'L1',
    index: 1,
    name: 'هل دادن زودهنگام',
    en: 'Early Nudge',
    idea: 'هرچه زودتر پرتاب کنی، همان ضربه اثر بیشتری دارد. دایرهٔ آبی محدودهٔ خطای پیش‌بینی است و با گذر زمان باریک می‌شود.',
    intro: 'سه سیارک سنگی در راه‌اند. با کاوشگر کوبشی سبک دورشان کن؛ اگر دیر برسی، حتی همین سیارک کوچک هم به زمین می‌رسد.',
    budget: 560,
    tools: ['light', 'heavy'],
    lockedTools: ['heavy'],
    pd: false,
    upgrades: [],
    waves: [
      { threats: [{ type: 'stony', diameter: 40, lead: 40, sigma: 0.25, b: 0.2, err: 0.5 }] },
      { threats: [{ type: 'stony', diameter: 40, lead: 32, sigma: 0.3, b: 0.4, err: -0.5 }] },
      {
        unlockTools: ['heavy'],
        threats: [{ type: 'stony', diameter: 70, lead: 46, sigma: 0.35, b: 0.3, err: -0.5 }],
      },
    ],
  },
  {
    id: 'L2',
    index: 2,
    name: 'تودهٔ سنگی سست',
    en: 'Rubble Pile',
    idea: 'جسم سست با ضربهٔ سنگین می‌شکند؛ چند ضربهٔ کوچک بهتر است. اگر شکست، دفاع نقطه‌ای پاره‌سنگ‌های خطرناک را می‌زند اما ستارهٔ کامل از دست می‌رود.',
    intro: 'سه تودهٔ سنگی سست مثل دیمورفوس. حواست به نشان «خطر شکستن» باشد؛ هر ضربهٔ کوچک، اهرم خودش را دارد.',
    budget: 1000,
    tools: ['light', 'heavy'],
    pd: true,
    upgrades: ['payload', 'pd'],
    waves: [
      { threats: [{ type: 'rubble', diameter: 80, lead: 38, sigma: 0.3, b: 0.3, err: 0.5 }] },
      { threats: [{ type: 'rubble', diameter: 100, lead: 42, sigma: 0.35, b: 0.3, err: -0.4 }] },
      { threats: [{ type: 'rubble', diameter: 100, lead: 38, sigma: 0.4, b: 0.35, err: 0.4 }] },
    ],
  },
  {
    id: 'L3',
    index: 3,
    name: 'کشش آرام',
    en: 'Slow Pull',
    idea: 'تراکتور گرانشی آرام می‌کشد ولی جرم سیارک برایش فرقی نمی‌کند؛ مهم این است که زود برسد و برای کشیدن وقت داشته باشد.',
    intro: 'سه سیارک آهنی سنگین. کاوشگر کوبشی رویشان تقریباً بی‌اثر است؛ تراکتور گرانشی را زودهنگام بفرست.',
    budget: 1290,
    tools: ['light', 'heavy', 'tractor'],
    pd: true,
    upgrades: ['payload', 'pd', 'tractor'],
    waves: [
      { threats: [{ type: 'metal', diameter: 45, lead: 34, sigma: 0.3, b: 0.3, err: 0.5 }] },
      { threats: [{ type: 'metal', diameter: 120, lead: 42, sigma: 0.35, b: 0.2, err: -0.4 }] },
      { threats: [{ type: 'metal', diameter: 60, lead: 30, sigma: 0.3, b: 0.35, err: 0.4 }] },
    ],
  },
  {
    id: 'L4',
    index: 4,
    name: 'باران یخی',
    en: 'Icy Rain',
    idea: 'دو تهدید هم‌زمان می‌رسند؛ بودجه و توجهت را اولویت‌بندی کن. عدم قطعیت بزرگ‌تر است و ارتقای رصد کمک می‌کند.',
    intro: 'دنباله‌دارهای یخی سبک‌اند اما زود می‌شکنند؛ یک جفت هم‌زمان هم در راه است. اول کدام را مهار می‌کنی؟',
    budget: 1320,
    tools: ['light', 'heavy', 'tractor'],
    pd: true,
    upgrades: ['payload', 'pd', 'tractor', 'tracking'],
    waves: [
      { threats: [{ type: 'icy', diameter: 80, lead: 36, sigma: 0.4, b: 0.3, err: 0.4 }] },
      {
        threats: [
          { type: 'icy', diameter: 120, lead: 44, sigma: 0.45, b: 0.25, err: -0.4 },
          { type: 'stony', diameter: 40, lead: 30, sigma: 0.3, b: 0.4, err: 0.4 },
        ],
      },
      { threats: [{ type: 'icy', diameter: 90, lead: 32, sigma: 0.45, b: 0.3, err: 0.4 }] },
    ],
  },
  {
    id: 'L5',
    index: 5,
    name: 'آخرین خط',
    en: 'Last Line',
    idea: 'همه‌چیز با هم: مهلت‌های کوتاه، دو جفت هم‌زمان و بودجهٔ تنگ. هر ابزاری سر جای خودش.',
    intro: 'آخرین آزمون دفتر پدافند: پنج جرم در سه موج. انتخاب ابزار درست و زمان‌بندی، همه‌چیز است.',
    budget: 1460,
    tools: ['light', 'heavy', 'tractor'],
    pd: true,
    upgrades: ['payload', 'pd', 'tractor', 'tracking'],
    waves: [
      { threats: [{ type: 'stony', diameter: 55, lead: 32, sigma: 0.35, b: 0.3, err: 0.4 }] },
      {
        threats: [
          { type: 'stony', diameter: 120, lead: 46, sigma: 0.4, b: 0.25, err: -0.4 },
          { type: 'rubble', diameter: 80, lead: 34, sigma: 0.35, b: 0.3, err: 0.4 },
        ],
      },
      {
        threats: [
          { type: 'metal', diameter: 140, lead: 50, sigma: 0.4, b: 0.2, err: -0.4 },
          { type: 'stony', diameter: 40, lead: 28, sigma: 0.3, b: 0.3, err: 0.5 },
        ],
      },
    ],
  },
];

export const CHALLENGE_LEVEL = {
  id: 'challenge',
  index: 6,
  challenge: true,
  name: 'شب طولانی',
  en: 'Long Night',
  idea: 'حالت چالش: پنج جرم در چهار موج، با مهلت‌های کوتاه‌تر و عدم قطعیت بزرگ‌تر. بودجه ثابت است؛ بهترین امتیاز را ثبت کن.',
  intro: 'ترکیبی از هر چهار نوع جسم، با یک جفت هم‌زمان. برای سه ستاره باید بدون هیچ برخورد و شکستنی عبور کنی.',
  budget: 1750,
  tools: ['light', 'heavy', 'tractor'],
  pd: true,
  upgrades: ['payload', 'pd', 'tractor', 'tracking'],
  waves: [
    { threats: [{ type: 'rubble', diameter: 100, lead: 38, sigma: 0.4, b: 0.3, err: 0.3 }] },
    { threats: [{ type: 'metal', diameter: 90, lead: 42, sigma: 0.4, b: 0.25, err: -0.4 }] },
    {
      threats: [
        { type: 'icy', diameter: 110, lead: 44, sigma: 0.45, b: 0.3, err: 0.4 },
        { type: 'stony', diameter: 45, lead: 33, sigma: 0.35, b: 0.4, err: 0.4 },
      ],
    },
    { threats: [{ type: 'stony', diameter: 130, lead: 48, sigma: 0.45, b: 0.2, err: -0.3 }] },
  ],
};

export const ALL_LEVELS = [...LEVELS, CHALLENGE_LEVEL];

export function getLevel(id) {
  return ALL_LEVELS.find((l) => l.id === id) || null;
}

/** راه‌حل مرجع برای آزمون‌ها و تنظیم تعادل: در هر موج چه ابزاری، در چه لحظه‌ای، روی کدام تهدید */
export const REFERENCE_SOLUTIONS = {
  L1: [
    { wave: 0, at: 0.5, tool: 'light', ti: 0 },
    { wave: 1, at: 0.5, tool: 'light', ti: 0 },
    { wave: 2, at: 0.5, tool: 'heavy', ti: 0 },
  ],
  L2: [
    { wave: 0, at: 0.5, tool: 'light', ti: 0 },
    { wave: 0, at: 2.5, tool: 'light', ti: 0 },
    { wave: 1, at: 0.5, tool: 'light', ti: 0 },
    { wave: 1, at: 2.5, tool: 'light', ti: 0 },
    { wave: 1, at: 4.5, tool: 'light', ti: 0 },
    { wave: 2, at: 0.5, tool: 'light', ti: 0 },
    { wave: 2, at: 2.5, tool: 'light', ti: 0 },
    { wave: 2, at: 4.5, tool: 'light', ti: 0 },
  ],
  L3: [
    { wave: 0, at: 0.5, tool: 'heavy', ti: 0 },
    { wave: 1, at: 0.5, tool: 'tractor', ti: 0 },
    { wave: 2, at: 0.5, tool: 'heavy', ti: 0 },
    { wave: 2, at: 3.5, tool: 'heavy', ti: 0 },
  ],
  L4: [
    { wave: 0, at: 0.5, tool: 'light', ti: 0 },
    { wave: 0, at: 2.5, tool: 'light', ti: 0 },
    { wave: 1, at: 0.5, tool: 'tractor', ti: 0 },
    { wave: 1, at: 0.8, tool: 'light', ti: 1 },
    { wave: 2, at: 0.5, tool: 'light', ti: 0 },
    { wave: 2, at: 2.5, tool: 'light', ti: 0 },
    { wave: 2, at: 4.5, tool: 'light', ti: 0 },
  ],
  L5: [
    { wave: 0, at: 0.5, tool: 'heavy', ti: 0 },
    { wave: 1, at: 0.5, tool: 'tractor', ti: 0 },
    { wave: 1, at: 0.8, tool: 'light', ti: 1 },
    { wave: 1, at: 2.8, tool: 'light', ti: 1 },
    { wave: 2, at: 0.5, tool: 'tractor', ti: 0 },
    { wave: 2, at: 0.8, tool: 'light', ti: 1 },
  ],
  challenge: [
    { wave: 0, at: 0.5, tool: 'light', ti: 0 },
    { wave: 0, at: 2.5, tool: 'light', ti: 0 },
    { wave: 0, at: 4.5, tool: 'light', ti: 0 },
    { wave: 1, at: 0.5, tool: 'tractor', ti: 0 },
    { wave: 2, at: 0.5, tool: 'tractor', ti: 0 },
    { wave: 2, at: 0.8, tool: 'light', ti: 1 },
    { wave: 3, at: 0.5, tool: 'tractor', ti: 0 },
  ],
};

/** بازه‌های نمایشی برای شبیه‌سازها و متن‌ها */
export const COPY = {
  title: 'سپر زمین',
  subtitle: 'دفتر پدافند سیاره‌ای: سیارک را زودهنگام از مسیر زمین دور کن',
  credit:
    'بافت‌های زمین: Solar System Scope (CC BY 4.0) • مدل‌های کاوشگر کوبشی، تراکتور گرانشی و سیارک: NASA 3D Resources (Deep Impact، Deep Space 1، 1999 RQ36/بنو) با ذکر اعتبار در public/assets/defense/CREDITS.md. این بازی از ناسا تأییدیه نگرفته است.',
};
