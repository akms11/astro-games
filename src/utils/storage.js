// ذخیره‌سازی محلی امن (رکوردها و تنظیمات) — هیچ داده‌ای از دستگاه به بیرون فرستاده نمی‌شود

const PREFIX = 'astro-games:v1:';
const memory = new Map();

function safeGet(key) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? null : raw;
  } catch {
    return memory.has(key) ? memory.get(key) : null;
  }
}

function safeSet(key, raw) {
  try {
    window.localStorage.setItem(PREFIX + key, raw);
  } catch {
    memory.set(key, raw);
  }
}

export function loadJSON(key, fallback) {
  const raw = safeGet(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  safeSet(key, JSON.stringify(value));
}

/* ---------- تنظیمات ---------- */

export function getMutedPref() {
  return loadJSON('pref:muted', false) === true;
}

export function setMutedPref(muted) {
  saveJSON('pref:muted', !!muted);
}

/* ---------- رکوردها ---------- */

export function getBest(gameId, mode = 'default') {
  const v = loadJSON(`best:${gameId}:${mode}`, 0);
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

/**
 * ثبت امتیاز؛ اگر رکورد جدید باشد true برمی‌گرداند.
 */
export function submitBest(gameId, mode, score) {
  const best = getBest(gameId, mode);
  if (score > best) {
    saveJSON(`best:${gameId}:${mode}`, score);
    return { best: score, isRecord: best > 0 || score > 0 };
  }
  return { best, isRecord: false };
}

/* ---------- پیشرفت (مثلاً صورت‌های فلکی کشف‌شده) ---------- */

export function getDiscovered(gameId) {
  const v = loadJSON(`found:${gameId}`, []);
  return Array.isArray(v) ? v : [];
}

export function addDiscovered(gameId, id) {
  const cur = getDiscovered(gameId);
  if (cur.includes(id)) return cur;
  const next = [...cur, id];
  saveJSON(`found:${gameId}`, next);
  return next;
}

/* ---------- آمار رصدخانه برای صفحه اصلی ---------- */

const ROVER_MISSIONS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'];

export function getAllBest() {
  return {
    zodiac: getBest('zodiac', 'default'),
    meteor: {
      easy: getBest('meteor', 'easy'),
      medium: getBest('meteor', 'medium'),
      hard: getBest('meteor', 'hard'),
    },
    rover: Math.max(...ROVER_MISSIONS.map((m) => getBest('rover', m))),
    saturn: Math.max(getBest('saturn', 'endless'), getBest('saturn', 'short'), getBest('saturn', 'long')),
    aliens: getBest('aliens', 'default'),
    blackhole: getBest('blackhole', 'default'),
    solar: getBest('solar', 'quiz'),
    moon: getBest('moon', 'quiz'),
    constellation: Math.max(
      getBest('constellation', 'easy:8'),
      getBest('constellation', 'easy:13'),
      getBest('constellation', 'hard:8'),
      getBest('constellation', 'hard:13')
    ),
    skydome: getBest('skydome', 'quiz'),
    navigation: getBest('navigation', 'default'),
    geocentric: getBest('geocentric', 'default'),
    eclipse: getBest('eclipse', 'quiz'),
    earthmotion: getBest('earthmotion', 'default'),
    crescent: getBest('crescent', 'quiz'),
    workshop: getBest('workshop', 'default'),
    starlife: getBest('starlife', 'default'),
    aurora: getBest('aurora', 'default'),
    transit: getBest('transit', 'default'),
    defense: getBest('defense', 'default'),
  };
}
