// داده‌ها و منطق بازی «سپر زمین» (Tower Defense فضایی): برج‌ها، دشمنان سیارکی، امواج و مسیرها

import { toFa } from '../../utils/format.js';

export const EARTH_RADIUS = 7.4;
export const EARTH_MAX_HP = 20;
export const START_CREDITS = 230;
export const TOTAL_WAVES = 12;
export const TOWER_MAX_LEVEL = 3;
export const SELL_RATIO = 0.7;
export const SLOT_RADIUS = 21;
export const PATH_START = 66;

/** سکوهای دفاعی مداری دور زمین (۱۲ سکو با ارتفاع‌های متفاوت) */
export const SLOTS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2 + 0.18;
  const radius = SLOT_RADIUS + (i % 3 === 0 ? 2.4 : i % 3 === 1 ? -1.2 : 0.6);
  const y = i % 3 === 0 ? 3.6 : i % 3 === 1 ? -2.6 : 0.8;
  return { id: i, angle, radius, y };
});

export function slotPosition(slot) {
  return { x: Math.cos(slot.angle) * slot.radius, y: slot.y, z: Math.sin(slot.angle) * slot.radius };
}

/* ============================================================
   برج‌های دفاعی
============================================================ */
export const TOWER_TYPES = {
  laser: {
    id: 'laser',
    fa: 'لیزر مداری',
    en: 'Orbital Laser',
    color: '#6fd6ff',
    cost: 90,
    role: 'آسیب سریع و پیوسته به یک هدف',
    desc: 'پرتو لیزری پرسرعت که هدف‌های کوچک و سریع مانند دنباله‌دارها را ذوب می‌کند.',
    base: { damage: 16, range: 34, fireRate: 3.0 },
    growth: { damage: 1.55, range: 1.07, fireRate: 1.12 },
  },
  railgun: {
    id: 'railgun',
    fa: 'توپ ریل جنبشی',
    en: 'Kinetic Railgun',
    color: '#ffd166',
    cost: 170,
    role: 'شلیک کند اما بسیار پرقدرت و دوربرد',
    desc: 'گلولهٔ فلزی فوق‌سریع با برد زیاد؛ بهترین انتخاب برای سیارک‌های فلزی و غول‌آسا.',
    base: { damage: 105, range: 46, fireRate: 0.4 },
    growth: { damage: 1.6, range: 1.08, fireRate: 1.1 },
  },
  missile: {
    id: 'missile',
    fa: 'موشک پلاسما',
    en: 'Plasma Missile',
    color: '#ff8a6b',
    cost: 140,
    role: 'موشک هدایت‌شونده با انفجار خوشه‌ای',
    desc: 'موشک‌های هوشمند که چند سیارک نزدیک هم را با انفجار پلاسما نابود می‌کنند.',
    base: { damage: 42, range: 38, fireRate: 0.75, splash: 9 },
    growth: { damage: 1.5, range: 1.06, fireRate: 1.1, splash: 1.08 },
  },
  gravity: {
    id: 'gravity',
    fa: 'تلهٔ گرانشی',
    en: 'Gravity Well',
    color: '#a78bfa',
    cost: 110,
    role: 'کندکردن گروهی دشمنان در شعاع اثر',
    desc: 'میدان گرانشی ضعیفی می‌سازد که سیارک‌ها را آهسته می‌کند تا برج‌های دیگر زمان بیشتری برای شلیک داشته باشند.',
    base: { damage: 5, range: 30, fireRate: 1.1, slow: 0.55, slowDur: 2.2 },
    growth: { damage: 1.3, range: 1.06, slow: 1.25, slowDur: 1.12 },
  },
};
export const TOWER_ORDER = ['laser', 'railgun', 'missile', 'gravity'];

/** آمار برج در سطح داده‌شده (۱ تا ۳) */
export function towerStats(type, level = 1) {
  const t = TOWER_TYPES[type];
  if (!t) return null;
  const lv = Math.max(1, Math.min(TOWER_MAX_LEVEL, Math.round(level || 1)));
  const k = lv - 1;
  const s = {
    level: lv,
    maxLevel: TOWER_MAX_LEVEL,
    damage: t.base.damage * Math.pow(t.growth.damage, k),
    range: t.base.range * Math.pow(t.growth.range, k),
    fireRate: t.base.fireRate * Math.pow(t.growth.fireRate || 1, k),
    splash: t.base.splash ? t.base.splash * Math.pow(t.growth.splash || 1, k) : 0,
    slow: t.base.slow ? Math.max(0.18, 1 - (1 - t.base.slow) * Math.pow(t.growth.slow || 1, k)) : 1,
    slowDur: t.base.slowDur ? t.base.slowDur * Math.pow(t.growth.slowDur || 1, k) : 0,
  };
  return s;
}

/** هزینهٔ ارتقا از سطح فعلی به سطح بعد (یا null در حداکثر سطح) */
export function upgradeCost(type, level) {
  const t = TOWER_TYPES[type];
  if (!t) return null;
  if (level >= TOWER_MAX_LEVEL) return null;
  return Math.round(t.cost * (0.55 + 0.35 * level));
}

/** مجموع هزینهٔ سرمایه‌گذاری‌شده تا این سطح */
export function totalInvested(type, level) {
  const t = TOWER_TYPES[type];
  if (!t) return 0;
  let sum = t.cost;
  for (let l = 1; l < level; l++) sum += upgradeCost(type, l) || 0;
  return sum;
}

/** مبلغ فروش برج (۷۰٪ کل هزینه) */
export function sellValue(type, level) {
  return Math.round(totalInvested(type, level) * SELL_RATIO);
}

/* ============================================================
   دشمنان (سیارک‌ها و دنباله‌دارها)
============================================================ */
export const ENEMY_TYPES = {
  rock: { id: 'rock', fa: 'سیارک صخره‌ای', hp: 58, speed: 3.2, reward: 14, damage: 1, radius: 1.05, armor: 0, color: '#b9ad9b' },
  comet: { id: 'comet', fa: 'دنباله‌دار یخی', hp: 42, speed: 5.4, reward: 16, damage: 1, radius: 0.85, armor: 0, color: '#9fe6ff' },
  metal: { id: 'metal', fa: 'سیارک فلزی', hp: 190, speed: 2.5, reward: 30, damage: 2, radius: 1.3, armor: 0.22, color: '#d9b37a' },
  giant: { id: 'giant', fa: 'سیارک غول‌آسا', hp: 980, speed: 1.55, reward: 130, damage: 5, radius: 2.5, armor: 0.15, color: '#e8a06a' },
};

/** آسیب پس از اعمال زره سیارک */
export function damageAfterArmor(type, rawDamage) {
  const armor = ENEMY_TYPES[type]?.armor ?? 0;
  return Math.max(1, rawDamage * (1 - armor));
}

/** امتیاز هر انهدام (ده برابر جایزه اعتبار) */
export function killScore(type) {
  return (ENEMY_TYPES[type]?.reward ?? 10) * 10;
}

export function waveClearBonus(waveNumber) {
  return 100 * waveNumber;
}

/* ============================================================
   امواج
============================================================ */
const WAVE_GROUPS = [
  [{ type: 'rock', count: 5, gap: 1.25, delay: 0 }],
  [{ type: 'rock', count: 6, gap: 1.05, delay: 0 }, { type: 'comet', count: 2, gap: 1.2, delay: 5 }],
  [{ type: 'rock', count: 6, gap: 0.95, delay: 0 }, { type: 'comet', count: 3, gap: 1.05, delay: 5 }],
  [{ type: 'rock', count: 6, gap: 0.95, delay: 0 }, { type: 'metal', count: 2, gap: 1.8, delay: 3 }, { type: 'comet', count: 3, gap: 1.0, delay: 8 }],
  [{ type: 'comet', count: 5, gap: 0.9, delay: 0 }, { type: 'rock', count: 5, gap: 0.9, delay: 3 }, { type: 'metal', count: 3, gap: 1.6, delay: 7 }],
  [{ type: 'rock', count: 7, gap: 0.85, delay: 0 }, { type: 'metal', count: 4, gap: 1.5, delay: 2.5 }, { type: 'comet', count: 4, gap: 0.85, delay: 7 }],
  [{ type: 'comet', count: 7, gap: 0.75, delay: 0 }, { type: 'metal', count: 4, gap: 1.45, delay: 3 }, { type: 'rock', count: 6, gap: 0.8, delay: 8 }],
  [{ type: 'metal', count: 5, gap: 1.4, delay: 0 }, { type: 'rock', count: 7, gap: 0.75, delay: 2 }, { type: 'comet', count: 5, gap: 0.75, delay: 7 }],
  [{ type: 'comet', count: 9, gap: 0.65, delay: 0 }, { type: 'metal', count: 5, gap: 1.3, delay: 2.5 }, { type: 'rock', count: 7, gap: 0.7, delay: 7 }],
  [{ type: 'rock', count: 8, gap: 0.65, delay: 0 }, { type: 'metal', count: 6, gap: 1.25, delay: 2.5 }, { type: 'comet', count: 7, gap: 0.65, delay: 7 }, { type: 'giant', count: 1, gap: 1, delay: 11 }],
  [{ type: 'metal', count: 7, gap: 1.2, delay: 0 }, { type: 'comet', count: 9, gap: 0.6, delay: 2.5 }, { type: 'rock', count: 8, gap: 0.6, delay: 6 }, { type: 'giant', count: 1, gap: 1, delay: 10 }],
  [{ type: 'metal', count: 8, gap: 1.1, delay: 0 }, { type: 'comet', count: 10, gap: 0.55, delay: 3 }, { type: 'rock', count: 9, gap: 0.55, delay: 6 }, { type: 'giant', count: 2, gap: 9, delay: 5 }],
];

export const WAVES = WAVE_GROUPS.map((groups, i) => ({
  index: i + 1,
  hpMul: 1 + Math.floor(i / 3) * 0.18,
  reward: 70 + i * 18,
  groups,
}));

/** صف تولید دشمنان یک موج (مرتب بر اساس زمان) */
export function buildWaveQueue(waveNumber) {
  const wave = WAVES[Math.max(0, Math.min(TOTAL_WAVES - 1, waveNumber - 1))];
  if (!wave) return [];
  const queue = [];
  let n = 0;
  wave.groups.forEach((g) => {
    for (let k = 0; k < g.count; k++) {
      queue.push({
        time: g.delay + k * g.gap,
        type: g.type,
        order: n++,
        hpMul: wave.hpMul,
      });
    }
  });
  queue.sort((a, b) => a.time - b.time || a.order - b.order);
  return queue;
}

export function waveEnemyCount(waveNumber) {
  return buildWaveQueue(waveNumber).length;
}

export function waveHasGiant(waveNumber) {
  return buildWaveQueue(waveNumber).some((q) => q.type === 'giant');
}

export function waveTitle(waveNumber) {
  const n = Math.max(1, Math.min(TOTAL_WAVES, waveNumber));
  return `موج ${toFa(n)} از ${toFa(TOTAL_WAVES)}`;
}

/* ============================================================
   مسیر حرکت سیارک‌ها به سوی زمین
============================================================ */
/** مسیر مارپیچ سه‌بعدی برای هر دشمن (قطعی و قابل بازتولید) */
export function makeEnemyPath(waveNumber, spawnIndex) {
  const angle = (spawnIndex * 2.39996 + waveNumber * 1.17) % (Math.PI * 2);
  const dir = spawnIndex % 2 === 0 ? 1 : -1;
  const swirl = dir * (0.55 + ((spawnIndex + waveNumber) % 3) * 0.3);
  const phase = ((spawnIndex * 1.7 + waveNumber * 0.9) % 6.28);
  return {
    angle,
    swirl,
    phase,
    rStart: PATH_START,
    rEnd: EARTH_RADIUS + 0.6,
    yAmp: 2.6,
  };
}

/** نقطهٔ مسیر در پارامتر u (۰ = ورود از دوردست، ۱ = برخورد به زمین) */
export function pathPoint(path, u) {
  const t = Math.max(0, Math.min(1, u));
  const r = path.rStart + (path.rEnd - path.rStart) * t;
  const th = path.angle + path.swirl * t;
  const y = Math.sin(t * Math.PI) * path.yAmp * (0.55 + 0.45 * Math.sin(t * 6 + path.phase));
  return {
    x: Math.cos(th) * r,
    y,
    z: Math.sin(th) * r,
  };
}

/** طول تقریبی مسیر با نمونه‌برداری عددی */
export function pathLength(path) {
  let len = 0;
  let prev = pathPoint(path, 0);
  const N = 36;
  for (let i = 1; i <= N; i++) {
    const p = pathPoint(path, i / N);
    len += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
    prev = p;
  }
  return Math.max(1, len);
}

/** نرخ پیشروی u بر ثانیه برای سرعت مشخص */
export function pathSpeedRate(path, speed) {
  return speed / pathLength(path);
}

/** برآورد قدرت دفاعی برای راهنما/آزمون: مجموع آسیب بر ثانیه یک برج در سطح داده‌شده */
export function towerDps(type, level = 1) {
  const s = towerStats(type, level);
  if (!s) return 0;
  return s.damage * s.fireRate;
}

export const DEFENSE_FACTS = [
  'بیش از ۱٬۳۰۰ سیارک نزدیک‌به‌زمین (NEA) شناخته شده‌اند؛ مدار برخی از آن‌ها گاهی به مدار زمین نزدیک می‌شود.',
  'برای دفاع سیاره‌ای چند راه واقعی بررسی شده است: انحراف با برخورد جنبشی (کوبنده)، انفجار هسته‌ای در فاصلهٔ امن، کشش گرانشی (تراکتور گرانشی) و لیزرهای مداری برای تبخیر سطح.',
  'مأموریت DART ناسا در سال ۲۰۲۲ با برخورد یک فضاپیما به قمر دیمورفوس نشان داد که تغییر مدار یک جرم کوچک با برخورد جنبشی ممکن است.',
  'در این بازی، سیارک‌ها با اندازه و فاصلهٔ نمایشی وارد می‌شوند؛ هدف، تمرین چیدمان برج‌ها و مدیریت منابع در برابر امواج پی‌درپی است.',
];
