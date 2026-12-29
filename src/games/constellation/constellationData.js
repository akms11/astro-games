// دادهٔ صورت‌های فلکی برای بازی خط‌نگار صورفلکی آسمان
// ستاره‌ها با مختصات واقعی (بعد و میل) روی یک صفحهٔ مماسی تصویر می‌شوند تا شکل واقعی صورت فلکی دیده شود.

import { CONSTELLATIONS } from '../meteor/meteorData.js';
import { STAR_INFO, MYTH_INFO, DEEP_SKY } from './constellationInfo.js';

const DEG = Math.PI / 180;

export function edgeKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function projectConstellation(c, cid) {
  const entries = Object.entries(c.pts);
  // میانگین دایره‌ای بُعد و میانگین میل
  let sx = 0;
  let sy = 0;
  let decSum = 0;
  entries.forEach(([, [raH, decD]]) => {
    const ra = raH * 15 * DEG;
    sx += Math.cos(decD * DEG) * Math.cos(ra);
    sy += Math.cos(decD * DEG) * Math.sin(ra);
    decSum += decD;
  });
  const ra0 = Math.atan2(sy, sx);
  const dec0 = (decSum / entries.length) * DEG;

  const raw = {};
  entries.forEach(([key, [raH, decD]]) => {
    const ra = raH * 15 * DEG;
    const dec = decD * DEG;
    const dRa = ra - ra0;
    const cosC = Math.max(
      0.25,
      Math.sin(dec0) * Math.sin(dec) + Math.cos(dec0) * Math.cos(dec) * Math.cos(dRa)
    );
    // تصویر مماسی (gnomonic)
    const east = (Math.cos(dec) * Math.sin(dRa)) / cosC;
    const north = (Math.sin(dec) * Math.cos(dec0) - Math.cos(dec) * Math.sin(dec0) * Math.cos(dRa)) / cosC;
    // مثل نقشه‌های آسمان، شرق را سمت چپ و شمال را بالا می‌گذاریم
    raw[key] = [-east, north];
  });

  // نرمال‌سازی: مرکز جعبهٔ احاطه‌کننده در صفر، طول بزرگ‌ترین ضلع = ۱
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  Object.values(raw).forEach(([x, y]) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  });
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const span = Math.max(maxX - minX, maxY - minY) || 1;

  const stars = entries.map(([key]) => ({
    key,
    x: (raw[key][0] - cx) / span,
    y: (raw[key][1] - cy) / span,
    bright: Array.isArray(c.bright) && c.bright.includes(key),
    fa: STAR_INFO[key]?.fa || null,
    info: STAR_INFO[key] || null,
  }));

  const starNames = {};
  const starList = [];
  entries.forEach(([key]) => {
    if (STAR_INFO[key]) {
      starNames[key] = STAR_INFO[key].fa;
      starList.push({ key, ...STAR_INFO[key] });
    }
  });

  const edges = c.lines.map(([a, b]) => ({ id: edgeKey(a, b), a, b }));
  return {
    id: c.id || cid || null,
    fa: c.fa,
    en: c.en,
    clue: c.clue,
    fact: c.fact,
    stars,
    starNames,
    starList,
    deepSky: DEEP_SKY[cid] || [],
    myth: MYTH_INFO[cid] || null,
    edges,
    edgeIds: new Set(edges.map((e) => e.id)),
    starByKey: Object.fromEntries(stars.map((s) => [s.key, s])),
  };
}

export const LEVELS = Object.entries(CONSTELLATIONS).map(([id, c]) => ({
  ...projectConstellation(c, id),
  id,
}));

export const LEVEL_BY_ID = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
