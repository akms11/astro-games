// ساخت بافت‌های رویه‌ای (CanvasTexture) — زمین، ماه، سیارات، حلقه‌ها و درخشش‌ها
// همه بافت‌ها در مرورگر و بدون فایل تصویری ساخته می‌شوند.

import * as THREE from 'three';
import { fbm2D, valueNoise2D, mulberry32, gaussian, hexToRgb } from '../utils/noise.js';

/* ============================================================
   ابزارهای پایه
============================================================ */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(canvas, { srgb = true, repeat = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function hex(c) {
  return hexToRgb(c);
}

function mix3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function pixelCanvas(w, h, fn) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const out = [0, 0, 0, 255];
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      out[3] = 255;
      fn(u, v, out, x, y);
      const i = (y * w + x) * 4;
      d[i] = out[0];
      d[i + 1] = out[1];
      d[i + 2] = out[2];
      d[i + 3] = out[3];
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ============================================================
   زمین
============================================================ */

// قاره‌ها به صورت چندضلعی‌های ساده‌شده در مختصات (طول جغرافیایی، عرض جغرافیایی)
const LAND = {
  northAmerica: [
    [-168, 65], [-166, 69], [-150, 71], [-130, 70], [-115, 69], [-95, 70], [-80, 73], [-68, 70],
    [-64, 60], [-56, 52], [-66, 45], [-70, 42], [-74, 40], [-76, 35], [-81, 31], [-80, 25], [-83, 29],
    [-90, 29], [-97, 26], [-97, 22], [-92, 18], [-88, 21], [-87, 16], [-83, 10], [-79, 9], [-84, 14],
    [-92, 16], [-98, 16], [-105, 20], [-110, 24], [-114, 31], [-117, 33], [-122, 37], [-124, 42],
    [-124, 48], [-130, 54], [-140, 60], [-150, 60], [-158, 57], [-162, 60], [-165, 62],
  ],
  greenland: [
    [-52, 60], [-45, 60], [-38, 65], [-30, 70], [-22, 73], [-20, 80], [-35, 83], [-55, 82],
    [-68, 80], [-62, 75], [-55, 70], [-52, 65],
  ],
  southAmerica: [
    [-78, 9], [-72, 11], [-62, 10], [-52, 5], [-50, 0], [-44, -2], [-35, -6], [-38, -13], [-40, -21],
    [-48, -26], [-53, -34], [-58, -38], [-63, -42], [-66, -48], [-68, -54], [-72, -53], [-73, -45],
    [-74, -37], [-71, -30], [-70, -20], [-77, -12], [-81, -5], [-80, 2], [-77, 7],
  ],
  africa: [
    [-17, 15], [-16, 21], [-10, 30], [-5, 36], [10, 37], [11, 33], [20, 32], [30, 31], [33, 28],
    [36, 22], [39, 15], [43, 11], [51, 11], [49, 4], [42, -1], [40, -10], [35, -19], [33, -26],
    [26, -34], [19, -35], [15, -27], [12, -17], [9, -2], [5, 4], [-4, 5], [-10, 6], [-14, 10],
  ],
  madagascar: [[44, -13], [50, -16], [47, -25], [44, -22], [43, -17]],
  europe: [
    [-9, 37], [-9, 43], [-2, 44], [3, 43], [8, 44], [12, 45], [13, 42], [16, 41], [19, 40], [23, 38],
    [26, 40], [29, 41], [32, 46], [38, 47], [40, 52], [36, 55], [30, 60], [28, 66], [24, 68],
    [18, 69], [12, 65], [10, 63], [5, 60], [5, 57], [8, 55], [4, 52], [0, 50], [-2, 48], [-4, 48],
    [-8, 43],
  ],
  scandinavia: [[5, 58], [5, 62], [12, 66], [20, 70], [28, 70], [30, 66], [24, 62], [19, 60], [13, 56], [10, 58]],
  asia: [
    [30, 55], [40, 50], [50, 50], [60, 55], [70, 58], [80, 60], [90, 62], [100, 65], [110, 70], [120, 72],
    [135, 72], [150, 70], [170, 68], [178, 65], [172, 62], [162, 60], [160, 55], [156, 51], [150, 59],
    [142, 54], [140, 50], [135, 45], [131, 43], [128, 40], [126, 37], [122, 39], [121, 35], [121, 31],
    [118, 24], [112, 21], [108, 16], [105, 10], [100, 6], [98, 12], [94, 17], [90, 22], [86, 21],
    [80, 16], [77, 8], [74, 15], [72, 20], [68, 23], [62, 25], [58, 25], [52, 22], [45, 25], [42, 32],
    [38, 38], [34, 42], [30, 46],
  ],
  arabia: [[34, 29], [38, 31], [44, 30], [48, 29], [56, 25], [59, 22], [52, 17], [45, 13], [43, 15], [40, 20], [36, 26]],
  india: [[68, 24], [72, 20], [77, 8], [80, 13], [86, 21], [90, 23], [84, 25], [78, 28], [74, 30]],
  indochina: [[97, 17], [100, 20], [105, 21], [108, 16], [109, 11], [105, 9], [101, 13], [98, 10], [97, 14]],
  sumatra: [[95, 5], [99, 3], [105, -5], [103, -6], [98, 0]],
  java: [[105, -6], [114, -8], [115, -8.5], [106, -7.2]],
  borneo: [[109, 1], [114, 2], [118, -1], [117, -4], [111, -4], [109, -1]],
  sulawesi: [[119, 1], [125, 1], [123, -3], [121, -5], [119, -3]],
  newGuinea: [[131, -2], [141, -3], [150, -7], [146, -9], [138, -8], [132, -5]],
  philippines: [[120, 18], [123, 16], [126, 9], [123, 6], [121, 11], [119, 14]],
  japan: [[130, 32], [136, 35], [141, 40], [143, 44], [141, 45], [138, 40], [133, 35], [129, 33]],
  uk: [[-6, 50], [-5, 55], [-3, 58], [0, 57], [1, 53], [-1, 51], [-4, 50]],
  ireland: [[-10, 52], [-7, 55], [-6, 52], [-9, 51]],
  australia: [
    [114, -22], [113, -26], [115, -34], [120, -34], [128, -32], [134, -33], [138, -35], [144, -38],
    [150, -37], [153, -30], [153, -25], [148, -20], [142, -11], [136, -12], [131, -11], [126, -14],
    [122, -17], [116, -20],
  ],
  newZealandN: [[173, -35], [178, -38], [175, -41], [172, -38]],
  newZealandS: [[167, -44], [173, -41], [171, -46], [166, -46]],
  iceland: [[-24, 64], [-18, 66], [-14, 65], [-18, 63], [-22, 63]],
};

function lonLatToXY(lon, lat, W, H) {
  return [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
}

function traceSmoothPolygon(ctx, pts, W, H) {
  const n = pts.length;
  const p = pts.map(([lon, lat]) => lonLatToXY(lon, lat, W, H));
  ctx.beginPath();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(p[n - 1], p[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const a = p[i];
    const b = p[(i + 1) % n];
    const m = mid(a, b);
    ctx.quadraticCurveTo(a[0], a[1], m[0], m[1]);
  }
  ctx.closePath();
}

function buildLandMask(W, H) {
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  // جنوبگان: نواری با لبه بالایی موج‌دار
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(W, H);
  const topY = lonLatToXY(0, -67, W, H)[1];
  for (let x = W; x >= 0; x -= 16) {
    const lon = (x / W) * 360 - 180;
    const wob = Math.sin(lon * 0.09) * 10 + Math.sin(lon * 0.21 + 1) * 6 + Math.sin(lon * 0.045 + 2) * 16;
    ctx.lineTo(x, topY - 22 + wob);
  }
  ctx.closePath();
  ctx.fill();

  Object.values(LAND).forEach((pts) => {
    traceSmoothPolygon(ctx, pts, W, H);
    ctx.fill();
  });
  return c;
}

/**
 * ساخت بافت‌های زمین: روز، شب (چراغ شهرها)، بازتاب اقیانوس و ابرها.
 */
export function makeEarthTextures() {
  const W = 2048;
  const H = 1024;
  const mask = buildLandMask(W, H);

  /* ---------- روز ---------- */
  const dayC = makeCanvas(W, H);
  const dctx = dayC.getContext('2d');

  // اقیانوس: گرادیان قطبی + لکه‌های عمق
  const ocean = dctx.createLinearGradient(0, 0, 0, H);
  ocean.addColorStop(0, '#0a2547');
  ocean.addColorStop(0.22, '#103f74');
  ocean.addColorStop(0.5, '#1663a3');
  ocean.addColorStop(0.78, '#103f74');
  ocean.addColorStop(1, '#0a2547');
  dctx.fillStyle = ocean;
  dctx.fillRect(0, 0, W, H);
  const orand = mulberry32(77);
  for (let i = 0; i < 420; i++) {
    const x = orand() * W;
    const y = orand() * H;
    const r = 30 + orand() * 150;
    const g = dctx.createRadialGradient(x, y, 0, x, y, r);
    const deep = orand() > 0.5;
    g.addColorStop(0, deep ? 'rgba(6, 30, 70, 0.22)' : 'rgba(70, 160, 220, 0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
    dctx.fill();
  }

  // خشکی‌ها روی بوم جداگانه با برش ماسک
  const landC = makeCanvas(W, H);
  const lctx = landC.getContext('2d');
  // پایه خشکی بر اساس عرض جغرافیایی
  const landBase = lctx.createLinearGradient(0, 0, 0, H);
  landBase.addColorStop(0, '#b9c6c9');
  landBase.addColorStop(0.13, '#5c7a5a');
  landBase.addColorStop(0.28, '#4f7a45');
  landBase.addColorStop(0.42, '#6f8a3f');
  landBase.addColorStop(0.5, '#4c8a43');
  landBase.addColorStop(0.6, '#6d7f3e');
  landBase.addColorStop(0.75, '#557744');
  landBase.addColorStop(0.87, '#7d8a78');
  landBase.addColorStop(1, '#eef3f5');
  lctx.fillStyle = landBase;
  lctx.fillRect(0, 0, W, H);

  const rand = mulberry32(4242);
  // لکه‌های سبز تیره/روشن و خاکی
  const blotchColors = ['#2f5c35', '#3b6b38', '#7f9245', '#a8904f', '#c9a35c', '#6a5a3c', '#356b4b', '#8a7a4a'];
  for (let i = 0; i < 520; i++) {
    const x = rand() * W;
    const y = H * 0.12 + rand() * H * 0.76;
    const r = 14 + rand() * 70;
    const col = blotchColors[Math.floor(rand() * blotchColors.length)];
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    const [cr, cg, cb] = hex(col);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},0.42)`);
    g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    lctx.fill();
  }
  // بیابان‌ها: کمربند عرض‌های ۱۵ تا ۳۵ درجه (صحرا، عربستان، استرالیا، آمریکا)
  const deserts = [
    [10, 22, 220, 70], [45, 23, 110, 55], [132, -25, 150, 65], [-108, 28, 70, 45], [-63, -24, 45, 45],
    [60, 38, 110, 45], [100, 42, 130, 40], [-6, 18, 70, 35],
  ];
  deserts.forEach(([lon, lat, rw, rh]) => {
    const [x, y] = lonLatToXY(lon, lat, W, H);
    const g = lctx.createRadialGradient(x, y, 0, x, y, rw);
    g.addColorStop(0, 'rgba(214, 180, 110, 0.85)');
    g.addColorStop(0.55, 'rgba(196, 158, 92, 0.5)');
    g.addColorStop(1, 'rgba(196, 158, 92, 0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    lctx.fill();
  });
  // یخچال‌های قطبی و گرینلند
  lctx.fillStyle = 'rgba(240, 248, 252, 0.92)';
  lctx.fillRect(0, 0, W, 26);
  lctx.fillRect(0, H - 26, W, 26);
  lctx.fillStyle = 'rgba(235, 245, 250, 0.8)';
  [[-42, 72, 90, 60], [-95, 74, 120, 34], [100, 76, 130, 26], [35, 68, 70, 24]].forEach(([lon, lat, rw, rh]) => {
    const [x, y] = lonLatToXY(lon, lat, W, H);
    lctx.beginPath();
    lctx.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2);
    lctx.fill();
  });
  // رشته‌کوه‌ها (لکه‌های خاکستری-قهوه‌ای)
  const ranges = [
    [-114, 42, 14, 34], [-108, 30, 8, 30], [-72, -25, 8, 62], [-70, -45, 6, 40], [86, 32, 60, 16], [70, 36, 36, 14],
    [36, 9, 10, 26], [12, 46, 24, 9], [105, 28, 34, 14],
  ];
  ranges.forEach(([lon, lat, rw, rh]) => {
    const [x, y] = lonLatToXY(lon, lat, W, H);
    for (let i = 0; i < 12; i++) {
      const ox = (rand() - 0.5) * rw * 2.2;
      const oy = (rand() - 0.5) * rh * 2.0;
      const g = lctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, 24 + rand() * 20);
      g.addColorStop(0, 'rgba(110, 92, 70, 0.34)');
      g.addColorStop(1, 'rgba(110, 92, 70, 0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x + ox, y + oy, 38, 0, Math.PI * 2);
      lctx.fill();
    }
  });

  // برش با ماسک خشکی
  lctx.globalCompositeOperation = 'destination-in';
  lctx.drawImage(mask, 0, 0);
  lctx.globalCompositeOperation = 'source-over';

  // سایه ساحل
  dctx.save();
  dctx.shadowColor = 'rgba(4, 18, 42, 0.65)';
  dctx.shadowBlur = 10;
  dctx.drawImage(landC, 0, 0);
  dctx.restore();
  dctx.drawImage(landC, 0, 0);

  /* ---------- شب: چراغ شهرها ---------- */
  const nightC = makeCanvas(W, H);
  const nctx = nightC.getContext('2d');
  nctx.fillStyle = '#000000';
  nctx.fillRect(0, 0, W, H);
  nctx.globalCompositeOperation = 'lighter';
  const clusters = [
    // [lon, lat, spreadX°, spreadY°, count, brightness]
    [-77, 39, 9, 5, 260, 1.0], [-90, 38, 10, 6, 130, 0.8], [-119, 36, 5, 6, 90, 0.85], [-99, 19, 5, 4, 80, 0.8],
    [-46, -23, 5, 4, 90, 0.85], [-60, -34, 4, 4, 50, 0.75], [-74, 5, 4, 4, 35, 0.6],
    [2, 48, 8, 5, 240, 1.0], [12, 44, 6, 4, 130, 0.9], [0, 52, 4, 3, 110, 0.85], [-3, 40, 4, 3, 70, 0.8],
    [14, 52, 7, 4, 100, 0.8], [25, 50, 8, 4, 70, 0.7], [37, 56, 6, 4, 90, 0.8],
    [31, 30, 3, 5, 110, 0.95], [35, 32, 3, 3, 45, 0.7], [51, 32, 6, 5, 70, 0.75], [55, 25, 5, 3, 55, 0.7],
    [78, 22, 8, 7, 280, 1.0], [72, 19, 4, 4, 90, 0.85], [80, 13, 4, 5, 80, 0.75], [90, 24, 4, 3, 70, 0.7],
    [116, 32, 8, 6, 300, 1.0], [121, 31, 5, 4, 150, 1.0], [113, 23, 5, 4, 130, 0.95], [104, 30, 5, 4, 90, 0.8],
    [127, 37, 3, 3, 100, 1.0], [139, 36, 4, 4, 150, 1.0], [106, 12, 4, 5, 55, 0.65], [100, 14, 4, 4, 55, 0.65],
    [108, -6, 7, 2.5, 55, 0.65], [121, 14, 3, 4, 50, 0.65], [151, -33, 3, 4, 55, 0.8], [145, -37, 3, 3, 45, 0.75],
    [28, -26, 4, 4, 55, 0.75], [7, 9, 5, 4, 55, 0.65], [3, 6, 4, 4, 40, 0.6], [30, 27, 2, 6, 45, 0.75],
    [44, 33, 4, 3, 45, 0.65], [69, 41, 5, 3, 30, 0.55], [131, 47, 6, 3, 18, 0.45], [103, 55, 7, 3, 18, 0.4],
  ];
  clusters.forEach(([lon, lat, sx, sy, count, bright]) => {
    for (let i = 0; i < count; i++) {
      const l = lon + gaussian(rand) * sx;
      const b = lat + gaussian(rand) * sy;
      const [x, y] = lonLatToXY(l, b, W, H);
      const r = 0.7 + rand() * (rand() > 0.92 ? 2.4 : 1.2);
      const a = (0.35 + rand() * 0.65) * bright;
      const tone = rand();
      nctx.fillStyle = tone > 0.7 ? `rgba(255, 226, 170, ${a})` : tone > 0.3 ? `rgba(255, 196, 120, ${a})` : `rgba(190, 220, 255, ${a * 0.85})`;
      nctx.beginPath();
      nctx.arc(x, y, r, 0, Math.PI * 2);
      nctx.fill();
    }
  });
  nctx.globalCompositeOperation = 'destination-in';
  nctx.drawImage(mask, 0, 0);

  /* ---------- بازتاب اقیانوس ---------- */
  const specC = makeCanvas(W, H);
  const sctx = specC.getContext('2d');
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, W, H);
  sctx.globalCompositeOperation = 'destination-out';
  sctx.drawImage(mask, 0, 0);

  /* ---------- ابرها ---------- */
  const cloudC = pixelCanvas(1024, 512, (u, v, out) => {
    const lat = 90 - v * 180;
    // کمربندهای ابری: استوا + عرض‌های میانی
    const band = 0.12 * Math.exp(-Math.pow((lat) / 12, 2)) + 0.1 * Math.exp(-Math.pow((Math.abs(lat) - 52) / 16, 2));
    const warp = fbm2D(u * 4, v * 4, { octaves: 3, seed: 19, wrapX: 4 }) * 0.9;
    const n = fbm2D(u * 6 + warp, v * 5 + warp * 0.4, { octaves: 5, seed: 7, wrapX: 6 });
    const a = smoothstep(0.52 - band, 0.78 - band * 0.5, n);
    out[0] = 245;
    out[1] = 249;
    out[2] = 255;
    out[3] = Math.round(a * 235);
  });

  const dayMap = canvasTexture(dayC);
  const nightMap = canvasTexture(nightC);
  const specMap = canvasTexture(specC, { srgb: false });
  const cloudMap = canvasTexture(cloudC);
  return { dayMap, nightMap, specMap, cloudMap };
}

/* ============================================================
   ماه
============================================================ */

export function makeMoonTexture() {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rand = mulberry32(909);

  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#b7b6b3');
  base.addColorStop(0.5, '#9c9b98');
  base.addColorStop(1, '#b3b2af');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // دریاهای بازالتی (لکه‌های تیره)
  const maria = [
    [300, 170, 120, 85], [420, 140, 95, 70], [420, 235, 110, 75], [520, 200, 70, 55], [250, 240, 55, 45],
    [590, 250, 48, 40], [350, 300, 52, 38], [470, 300, 58, 40], [690, 150, 62, 42], [150, 180, 46, 60],
  ];
  maria.forEach(([x, y, rx, ry]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(78, 79, 86, 0.72)');
    g.addColorStop(0.65, 'rgba(92, 93, 100, 0.45)');
    g.addColorStop(1, 'rgba(92, 93, 100, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // دهانه‌ها
  for (let i = 0; i < 260; i++) {
    const x = rand() * W;
    const y = 30 + rand() * (H - 60);
    const r = 2 + Math.pow(rand(), 2.2) * 26;
    // لبه روشن
    ctx.fillStyle = `rgba(228, 228, 224, ${0.1 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
    ctx.fill();
    // کف تیره
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, 'rgba(96, 97, 102, 0.5)');
    g.addColorStop(0.8, 'rgba(110, 111, 116, 0.38)');
    g.addColorStop(1, 'rgba(150, 150, 150, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // چند دهانه با پرتوهای روشن
  [[470, 120, 14], [250, 330, 10], [700, 320, 12]].forEach(([x, y, r]) => {
    ctx.strokeStyle = 'rgba(240, 240, 236, 0.22)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + rand() * 0.3;
      const len = r * (3 + rand() * 5);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(235, 235, 230, 0.7)';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  });

  // روشن‌شدن قطب‌ها
  const polar = ctx.createLinearGradient(0, 0, 0, 90);
  polar.addColorStop(0, 'rgba(240, 240, 238, 0.35)');
  polar.addColorStop(1, 'rgba(240, 240, 238, 0)');
  ctx.fillStyle = polar;
  ctx.fillRect(0, 0, W, 90);
  const polar2 = ctx.createLinearGradient(0, H, 0, H - 90);
  polar2.addColorStop(0, 'rgba(240, 240, 238, 0.3)');
  polar2.addColorStop(1, 'rgba(240, 240, 238, 0)');
  ctx.fillStyle = polar2;
  ctx.fillRect(0, H - 90, W, 90);

  return canvasTexture(c);
}

/* ============================================================
   سیارات
============================================================ */

const PLANET_PALETTES = {
  mercury: ['#6f6f75', '#8c8c92', '#a6a6ab', '#5c5c63', '#b9b7b3'],
  venus: ['#d9b36c', '#efd695', '#c99a52', '#f7e7b8', '#b8874a'],
  mars: ['#8f3b1f', '#b9552b', '#d2773f', '#6b2e1e', '#e39a62'],
  jupiter: ['#d8c09a', '#b98757', '#e9d8ba', '#96613f', '#f2e6d0', '#c25c3b'],
  saturn: ['#e3cf9f', '#d2b47a', '#f0e3c2', '#bf9c62', '#e8d7ae'],
  uranus: ['#8fdde3', '#a8ecef', '#7fcbd6', '#bdf4f2'],
  neptune: ['#2e57c4', '#3f70dd', '#2847a8', '#5b8ff0', '#1f3a92'],
  pluto: ['#a58a72', '#c2a88d', '#8a715d', '#d8c3ab'],
};

function paletteAt(palette, t) {
  const p = palette.map(hex);
  const x = clamp01(t) * (p.length - 1);
  const i = Math.min(p.length - 2, Math.floor(x));
  return mix3(p[i], p[i + 1], x - i);
}

/**
 * ساخت بافت یک سیاره بر اساس نوع آن.
 */
export function makePlanetTexture(kind) {
  const W = 512;
  const H = 256;
  if (kind === 'earth') {
    // بافت ساده زمین برای صحنه‌های دیگر (از همان بافت روز زمین)
    return makeEarthTextures().dayMap;
  }
  const c = pixelCanvas(W, H, (u, v, out) => {
    const lat = v; // 0 قطب شمال تا 1 قطب جنوب
    let col = [128, 128, 128];
    if (kind === 'mercury') {
      const n = fbm2D(u * 9, v * 5, { octaves: 4, seed: 31, wrapX: 9 });
      const n2 = fbm2D(u * 22, v * 12, { octaves: 2, seed: 7, wrapX: 22 });
      col = paletteAt(PLANET_PALETTES.mercury, clamp01(n * 0.9 + n2 * 0.25 - 0.08));
    } else if (kind === 'venus') {
      const warp = fbm2D(u * 3, v * 3, { octaves: 3, seed: 5, wrapX: 3 });
      const n = fbm2D(u * 5 + warp * 2, v * 9 + warp * 1.2, { octaves: 4, seed: 11, wrapX: 5 });
      col = paletteAt(PLANET_PALETTES.venus, clamp01(n * 0.95 + 0.08 * Math.sin(v * 18 + warp * 6)));
    } else if (kind === 'mars') {
      const n = fbm2D(u * 5, v * 4, { octaves: 4, seed: 23, wrapX: 5 });
      const n2 = fbm2D(u * 12 + 3, v * 8, { octaves: 3, seed: 51, wrapX: 12 });
      col = paletteAt(PLANET_PALETTES.mars, clamp01(n * 0.85 + n2 * 0.28 - 0.06));
      // ناحیه تیره سیرتس مِیور
      const dx = (u - 0.68) * 2.6;
      const dy = (v - 0.44) * 5.2;
      const dark = Math.exp(-(dx * dx + dy * dy) * 2.2);
      col = mix3(col, [86, 48, 40], dark * 0.72);
      // دره‌ها (خط تیره نزدیک استوا)
      const canyon = Math.exp(-Math.pow((v - 0.56) / 0.022, 2)) * Math.exp(-Math.pow((u - 0.3) / 0.09, 2));
      col = mix3(col, [70, 36, 26], canyon * 0.7);
      // کلاهک‌های قطبی
      const cap = smoothstep(0.86, 0.93, v) + smoothstep(0.88, 0.94, 1 - v);
      col = mix3(col, [244, 240, 235], clamp01(cap) * 0.95);
    } else if (kind === 'jupiter') {
      const warp1 = fbm2D(u * 3, v * 2, { octaves: 4, seed: 13, wrapX: 3 });
      const warp2 = fbm2D(u * 7 + warp1, v * 5, { octaves: 3, seed: 17, wrapX: 7 });
      const b = Math.sin((v * 13 + (warp1 - 0.5) * 1.6 + (warp2 - 0.5) * 0.35) * Math.PI) * 0.5 + 0.5;
      const fine = fbm2D(u * 16, v * 36 + warp2 * 3, { octaves: 2, seed: 29, wrapX: 16 });
      col = paletteAt(PLANET_PALETTES.jupiter, clamp01(b * 0.82 + fine * 0.3 - 0.06));
      // لکه سرخ بزرگ
      const du = ((u - 0.63 + 1.5) % 1) - 0.5;
      const dv = v - 0.64;
      const d = Math.sqrt((du / 0.062) ** 2 + (dv / 0.072) ** 2);
      if (d < 1.25) {
        const swirl = fbm2D((du * 60 + 10), (dv * 60 + 10), { octaves: 2, seed: 3 });
        const spot = clamp01(1.15 - d) * (0.8 + swirl * 0.35);
        col = mix3(col, [178, 78, 48], clamp01(spot) * 0.92);
        col = mix3(col, [232, 170, 120], clamp01((d - 0.82) * 2.2) * (1 - clamp01((d - 0.98) * 6)) * 0.5);
      }
    } else if (kind === 'saturn') {
      const warp = fbm2D(u * 3, v * 2, { octaves: 3, seed: 41, wrapX: 3 });
      const b = Math.sin((v * 16 + (warp - 0.5) * 0.9) * Math.PI) * 0.5 + 0.5;
      const fine = fbm2D(u * 10, v * 30, { octaves: 2, seed: 43, wrapX: 10 });
      col = paletteAt(PLANET_PALETTES.saturn, clamp01(b * 0.62 + fine * 0.22 + 0.18));
    } else if (kind === 'uranus') {
      const b = Math.sin((v * 5 + fbm2D(u * 2, v * 2, { octaves: 2, seed: 61, wrapX: 2 }) * 0.7) * Math.PI) * 0.5 + 0.5;
      col = paletteAt(PLANET_PALETTES.uranus, clamp01(b * 0.7 + 0.15));
    } else if (kind === 'neptune') {
      const warp = fbm2D(u * 3, v * 2, { octaves: 3, seed: 67, wrapX: 3 });
      const b = Math.sin((v * 8 + (warp - 0.5) * 1.8) * Math.PI) * 0.5 + 0.5;
      const fine = fbm2D(u * 9 + warp * 2, v * 16, { octaves: 3, seed: 71, wrapX: 9 });
      col = paletteAt(PLANET_PALETTES.neptune, clamp01(b * 0.6 + fine * 0.42 + 0.02));
      // لکه تاریک بزرگ
      const dx = (u - 0.36) / 0.07;
      const dy = (v - 0.6) / 0.085;
      const d = Math.exp(-(dx * dx + dy * dy));
      col = mix3(col, [20, 36, 96], d * 0.8);
      // ابرهای روشن کشیده
      if (v > 0.62 && v < 0.68 && u > 0.42 && u < 0.58) {
        col = mix3(col, [220, 235, 255], 0.45 * smoothstep(0.62, 0.65, v) * smoothstep(0.68, 0.65, v));
      }
    } else if (kind === 'moon') {
      const n = fbm2D(u * 6, v * 4, { octaves: 4, seed: 3, wrapX: 6 });
      col = paletteAt(['#77767a', '#98979a', '#b4b3b0', '#6c6b70'], n);
    } else {
      col = paletteAt(PLANET_PALETTES.pluto, fbm2D(u * 6, v * 4, { octaves: 3, seed: 9, wrapX: 6 }));
    }
    out[0] = Math.round(clamp01(col[0] / 255) * 255);
    out[1] = Math.round(clamp01(col[1] / 255) * 255);
    out[2] = Math.round(clamp01(col[2] / 255) * 255);
  });
  return canvasTexture(c);
}

/**
 * بافت حلقه‌های سیاره‌ای (نیمه‌شفاف با شکاف‌ها)
 */
export function makeRingTexture({ inner = 0.62, outer = 1.0 } = {}) {
  const W = 512;
  const H = 8;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const rand = mulberry32(333);
  for (let x = 0; x < W; x++) {
    const t = x / W; // 0 لبه داخلی، 1 لبه بیرونی
    let a = 0;
    if (t > 0.08 && t < 0.96) {
      a = 0.75;
      if (t < 0.2) a = (t - 0.08) * 5.5; // حلقه نیمه‌شفاف C
      if (t > 0.58 && t < 0.63) a *= 0.15; // شکاف کاسینی
      if (t > 0.92) a *= (1 - (t - 0.92) / 0.06) * 0.8;
      a *= 0.72 + Math.sin(t * 90) * 0.06 + (rand() - 0.5) * 0.12;
    }
    const tone = 0.84 + rand() * 0.14;
    const [r, g, b] = mix3([196, 170, 126], [240, 222, 184], t * 0.8 + rand() * 0.2);
    ctx.fillStyle = `rgba(${Math.round(r * tone)}, ${Math.round(g * tone)}, ${Math.round(b * tone)}, ${clamp01(a)})`;
    ctx.fillRect(x, 0, 1, H);
  }
  // فقط به‌عنوان بافت حلقوی: نقشه قطبی (uv.x = شعاع، uv.y = زاویه)
  const tex = canvasTexture(c, { repeat: false });
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ============================================================
   بافت‌های درخشش و ستاره
============================================================ */

export function makeGlowTexture(size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.14, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.38)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.09)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** بافت ستاره با هاله و پرتوهای چهارپر (برای صورت‌های فلکی) */
export function makeStarTexture(size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.3)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.06)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // پرتوهای افقی و عمودی
  const spike = (x0, y0, x1, y1) => {
    const lg = ctx.createLinearGradient(x0, y0, x1, y1);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = lg;
    ctx.lineWidth = Math.max(1.2, size * 0.018);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  spike(r * 0.12, r, size - r * 0.12, r);
  spike(r, r * 0.12, r, size - r * 0.12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** بافت دنباله شهاب: دنباله محو در x=0 و سر درخشان در x=1 */
export function makeStreakTexture(w = 256, h = 48) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const yy = (y / (h - 1)) * 2 - 1;
    for (let x = 0; x < w; x++) {
      const xx = x / (w - 1);
      // پهن‌تر نزدیک سر و باریک در دنباله
      const width = 0.08 + 0.62 * Math.pow(xx, 1.6);
      const vert = Math.max(0, 1 - Math.abs(yy) / width);
      const taper = Math.pow(xx, 2.6) * smoothstep(0.0, 0.08, xx);
      const head = smoothstep(1.0, 0.9, xx) * 0.55 + 0.45;
      const a = clamp01(Math.pow(vert, 2.2) * taper * head);
      const i = (y * w + x) * 4;
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/** بافت دیسک نرم برای هاله‌ها (خورشید، کانون بارش) */
export function makeHaloTexture(size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.5)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** نقطه نرم گرد (برای ذرات کمربند سیارک‌ها و غبار) */
export function makeDotTexture(size = 32) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
