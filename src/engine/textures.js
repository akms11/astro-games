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
/* ---------- بافت‌های زمین: پردازش با کیفیت بالا و کش بوم ---------- */

let _earthCanvases = null;

function buildEarthCanvases() {
  if (_earthCanvases) return _earthCanvases;
  const W = 768;
  const H = 384;
  const poly = buildLandMask(W, H);
  const pdata = poly.getContext('2d').getImageData(0, 0, W, H).data;

  const dayImg = new ImageData(W, H);
  const specImg = new ImageData(W, H);
  const height = new Float32Array(W * H);
  const dd = dayImg.data;
  const sd = specImg.data;

  const c = {
    deepSea: [3, 15, 40],
    midSea: [7, 38, 82],
    tropicSea: [10, 70, 108],
    shallowSea: [26, 112, 138],
    forestDeep: [18, 52, 28],
    forest: [36, 82, 40],
    forestLight: [64, 104, 48],
    grass: [96, 114, 58],
    savanna: [134, 126, 72],
    desert: [198, 162, 104],
    desertLight: [220, 190, 134],
    rock: [98, 84, 68],
    rockDark: [70, 60, 50],
    tundra: [122, 112, 94],
    snow: [236, 242, 248],
  };
  const deserts = [
    [10, 22, 24, 9], [46, 23, 9, 6], [62, 29, 11, 6], [95, 41, 17, 7], [133, -24, 17, 8],
    [19, -22, 7, 6], [-110, 29, 8, 6], [-69, -22, 3, 8], [-68, -45, 4, 7],
  ];
  const desertW = (lon, lat, n) => {
    let w = Math.exp(-Math.pow((Math.abs(lat) - 24) / 11, 2)) * 0.42;
    for (let i = 0; i < deserts.length; i++) {
      const d = deserts[i];
      const dx = ((lon - d[0] + 540) % 360) - 180;
      const dy = lat - d[1];
      w += Math.exp(-(dx * dx) / (2 * d[2] * d[2]) - (dy * dy) / (2 * d[3] * d[3])) * 1.05;
    }
    return clamp01(w * (0.72 + 0.55 * n));
  };

  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    const lat = 90 - v * 180;
    const al = Math.abs(lat);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const i = (y * W + x) * 4;
      const idx = y * W + x;
      const lon = u * 360 - 180;
      const base = pdata[i + 3] / 255;
      // ساحل فراکتالی: لبهٔ چندضلعی‌ها با نویز چندلایه پاره‌پاره می‌شود
      const nCoast = fbm2D(u * 9, v * 5, { octaves: 3, seed: 5, wrapX: 9 });
      const mval = base * 0.86 + (nCoast - 0.5) * 0.56 + 0.06;
      const land = smoothstep(0.47, 0.55, mval);
      const shelf = smoothstep(0.36, 0.47, mval) * (1 - land);

      // ---------- اقیانوس ----------
      const dn = fbm2D(u * 5, v * 4, { octaves: 3, seed: 71, wrapX: 5 });
      let ocean = mix3(c.deepSea, c.midSea, clamp01(dn * 0.9 + 0.12));
      ocean = mix3(ocean, c.tropicSea, clamp01(Math.exp(-Math.pow(lat / 26, 2)) * 0.45 * (0.6 + dn)));
      ocean = mix3(ocean, c.shallowSea, clamp01(shelf * 0.92));

      // ---------- خشکی ----------
      const veg = fbm2D(u * 4, v * 3, { octaves: 4, seed: 23, wrapX: 4 });
      const elev = fbm2D(u * 10, v * 7, { octaves: 4, seed: 37, wrapX: 10 });
      const fine = fbm2D(u * 26, v * 17, { octaves: 2, seed: 61, wrapX: 26 });
      let lc;
      if (al > 63) {
        const t = smoothstep(58, 70, al + (veg - 0.5) * 14);
        lc = mix3(mix3(c.tundra, c.rock, 0.35), c.snow, t);
      } else if (al > 48) {
        lc = mix3(c.forestDeep, c.forest, veg);
        lc = mix3(lc, c.tundra, smoothstep(56, 66, al + (veg - 0.5) * 10));
      } else if (al > 30) {
        lc = mix3(c.grass, c.forest, smoothstep(0.32, 0.68, veg));
        lc = mix3(lc, c.forestDeep, smoothstep(0.62, 0.86, veg) * 0.6);
      } else if (al > 13) {
        lc = mix3(c.grass, c.savanna, smoothstep(0.34, 0.66, veg));
        lc = mix3(lc, c.forest, smoothstep(0.62, 0.9, veg) * 0.55);
      } else {
        lc = mix3(c.forest, c.forestDeep, veg);
        lc = mix3(lc, c.savanna, smoothstep(0.6, 0.85, 1 - veg) * 0.5);
      }
      const dw = desertW(lon, lat, veg);
      lc = mix3(lc, mix3(c.desert, c.desertLight, fine), clamp01(dw));
      // ارتفاعات و رشته‌کوه‌ها
      const mountain = smoothstep(0.56, 0.74, elev + (al > 26 && al < 46 ? 0.035 : 0));
      lc = mix3(lc, mix3(c.rock, c.rockDark, fine), mountain * 0.88);
      const snowCap = smoothstep(0.7, 0.82, elev + (al > 36 ? 0.05 : -0.07)) * (al > 24 ? 1 : 0.25);
      lc = mix3(lc, c.snow, clamp01(snowCap));
      // یخچال‌های قطبی و گرینلند
      const iceEdge = 69 - (veg - 0.5) * 10 + (nCoast - 0.5) * 6;
      let ice = smoothstep(iceEdge - 3, iceEdge + 3, al);
      if (lon > -62 && lon < -20 && lat > 60) ice = Math.max(ice, smoothstep(60, 66, lat + (veg - 0.5) * 6));
      if (lat < -64) ice = Math.max(ice, smoothstep(-64, -69, lat - (veg - 0.5) * 5));
      lc = mix3(lc, c.snow, clamp01(ice));
      const shade = 0.84 + 0.3 * fine;
      lc = [lc[0] * shade, lc[1] * shade, lc[2] * shade];

      const r = ocean[0] + (lc[0] - ocean[0]) * land;
      const g = ocean[1] + (lc[1] - ocean[1]) * land;
      const b = ocean[2] + (lc[2] - ocean[2]) * land;
      dd[i] = clamp01(r / 255) * 255;
      dd[i + 1] = clamp01(g / 255) * 255;
      dd[i + 2] = clamp01(b / 255) * 255;
      dd[i + 3] = 255;

      // نقشهٔ بازتاب: اقیانوس براق، خشکی مات، یخ نیمه‌براق
      const spec = land > 0.5 ? 0.18 + ice * 0.45 : clamp01(0.78 + dn * 0.22 - shelf * 0.25);
      const sv = Math.round(clamp01(spec) * 255);
      sd[i] = sv;
      sd[i + 1] = sv;
      sd[i + 2] = sv;
      sd[i + 3] = 255;

      // ارتفاع برای نقشهٔ نرمال
      height[idx] = land * (0.28 + 0.55 * elev + 0.25 * mountain + 0.2 * ice) * (1 - shelf * 0.6);
    }
  }

  /* بوم روز: خروجی نهایی ۲۰۴۸×۱۰۲۴ با درون‌یابی نرم */
  const dayC = makeCanvas(2048, 1024);
  const dctx = dayC.getContext('2d');
  const tmpDay = makeCanvas(W, H);
  tmpDay.getContext('2d').putImageData(dayImg, 0, 0);
  dctx.imageSmoothingEnabled = true;
  dctx.imageSmoothingQuality = 'high';
  dctx.drawImage(tmpDay, 0, 0, 2048, 1024);

  /* بافت ریز اقیانوس/خشکی: ذرات رنگی ملایم برای شکستن یکنواختی */
  const grain = mulberry32(918);
  for (let i = 0; i < 900; i++) {
    const x = grain() * 2048;
    const y = grain() * 1024;
    const rr = 20 + grain() * 110;
    const g = dctx.createRadialGradient(x, y, 0, x, y, rr);
    const dark = grain() > 0.5;
    g.addColorStop(0, dark ? 'rgba(0,10,26,0.05)' : 'rgba(140,190,220,0.035)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.ellipse(x, y, rr, rr * 0.5, grain() * 3, 0, Math.PI * 2);
    dctx.fill();
  }

  /* ---------- نقشهٔ شب: چراغ شهرها با هاله ---------- */
  const nightBase = makeCanvas(1024, 512);
  const nctx = nightBase.getContext('2d');
  nctx.fillStyle = '#000000';
  nctx.fillRect(0, 0, 1024, 512);
  nctx.globalCompositeOperation = 'lighter';
  const clusters = [
    [-77, 39, 9, 5, 380, 1.0], [-90, 38, 10, 6, 200, 0.8], [-119, 36, 5, 6, 130, 0.85], [-99, 19, 5, 4, 110, 0.8],
    [-46, -23, 5, 4, 130, 0.85], [-60, -34, 4, 4, 70, 0.75], [-74, 5, 4, 4, 50, 0.6], [-58, 10, 6, 5, 50, 0.55],
    [2, 48, 8, 5, 340, 1.0], [12, 44, 6, 4, 190, 0.9], [0, 52, 4, 3, 160, 0.85], [-3, 40, 4, 3, 100, 0.8],
    [14, 52, 7, 4, 150, 0.8], [25, 50, 8, 4, 100, 0.7], [37, 56, 6, 4, 130, 0.8], [44, 46, 8, 5, 60, 0.55],
    [31, 30, 3, 5, 160, 0.95], [35, 32, 3, 3, 65, 0.7], [51, 32, 6, 5, 100, 0.75], [55, 25, 5, 3, 80, 0.7],
    [78, 22, 8, 7, 400, 1.0], [72, 19, 4, 4, 130, 0.85], [80, 13, 4, 5, 120, 0.75], [90, 24, 4, 3, 100, 0.7],
    [105, 30, 6, 5, 110, 0.75], [116, 32, 8, 6, 420, 1.0], [121, 31, 5, 4, 210, 1.0], [113, 23, 5, 4, 190, 0.95],
    [104, 30, 5, 4, 130, 0.8], [127, 37, 3, 3, 140, 1.0], [139, 36, 4, 4, 210, 1.0], [131, 33, 3, 4, 90, 0.8],
    [106, 12, 4, 5, 80, 0.65], [100, 14, 4, 4, 80, 0.65], [121, 14, 3, 4, 70, 0.65],
    [108, -6, 7, 2.5, 80, 0.65], [121, 14, 3, 4, 60, 0.65], [151, -33, 3, 4, 80, 0.8], [145, -37, 3, 3, 65, 0.75],
    [28, -26, 4, 4, 80, 0.75], [7, 9, 5, 4, 80, 0.65], [3, 6, 4, 4, 60, 0.6], [30, 27, 2, 6, 60, 0.75],
    [44, 33, 4, 3, 65, 0.65], [69, 41, 5, 3, 45, 0.55], [131, 47, 6, 3, 26, 0.45], [103, 55, 7, 3, 26, 0.4],
    [49, 55, 6, 4, 40, 0.5], [82, 55, 6, 3, 24, 0.4], [-123, 49, 3, 3, 45, 0.7], [-80, 44, 4, 3, 70, 0.8],
    [-105, 40, 5, 4, 55, 0.65], [-84, 33, 5, 4, 80, 0.75],
  ];
  const rand = mulberry32(4242);
  clusters.forEach(([lon, lat, sx, sy, count, bright]) => {
    for (let i = 0; i < count; i++) {
      const l = lon + gaussian(rand) * sx;
      const b = lat + gaussian(rand) * sy;
      const [x, y] = lonLatToXY(l, b, 1024, 512);
      const big = rand() > 0.94;
      const r = big ? 2 + rand() * 2.6 : 0.6 + rand() * 1.3;
      const a = (0.22 + rand() * 0.48) * bright;
      const tone = rand();
      nctx.fillStyle = tone > 0.7 ? `rgba(255, 228, 176, ${a})` : tone > 0.3 ? `rgba(255, 198, 124, ${a})` : `rgba(196, 224, 255, ${a * 0.85})`;
      nctx.beginPath();
      nctx.arc(x, y, r, 0, Math.PI * 2);
      nctx.fill();
      if (big) {
        const g = nctx.createRadialGradient(x, y, 0, x, y, r * 9);
        g.addColorStop(0, `rgba(255, 205, 130, ${a * 0.2})`);
        g.addColorStop(1, 'rgba(255, 180, 90, 0)');
        nctx.fillStyle = g;
        nctx.beginPath();
        nctx.arc(x, y, r * 9, 0, Math.PI * 2);
        nctx.fill();
      }
    }
  });
  nctx.globalCompositeOperation = 'destination-in';
  const landMaskBig = buildLandMask(1024, 512);
  nctx.drawImage(landMaskBig, 0, 0);
  // هالهٔ نرم دور چراغ‌ها
  const nightC = makeCanvas(1024, 512);
  const nf = nightC.getContext('2d');
  nf.fillStyle = '#000';
  nf.fillRect(0, 0, 1024, 512);
  nf.globalCompositeOperation = 'lighter';
  try { nf.filter = 'blur(5px)'; } catch { /* بی‌صدا */ }
  nf.globalAlpha = 0.32;
  nf.drawImage(nightBase, 0, 0);
  nf.filter = 'none';
  nf.globalAlpha = 1;
  nf.drawImage(nightBase, 0, 0);

  /* ---------- بازتاب اقیانوس ---------- */
  const specC = makeCanvas(W, H);
  specC.getContext('2d').putImageData(specImg, 0, 0);

  /* ---------- ابرها: چرخند‌ها و نوارهای باران‌زا ---------- */
  const cloudImg = new ImageData(1024, 512);
  const cd = cloudImg.data;
  for (let y = 0; y < 512; y++) {
    const v = (y + 0.5) / 512;
    const lat = 90 - v * 180;
    const band = 0.13 * Math.exp(-Math.pow(lat / 9, 2)) + 0.11 * Math.exp(-Math.pow((Math.abs(lat) - 50) / 15, 2)) + 0.015;
    for (let x = 0; x < 1024; x++) {
      const u = (x + 0.5) / 1024;
      const warp = fbm2D(u * 3, v * 3, { octaves: 3, seed: 41, wrapX: 3 });
      const warp2 = fbm2D(u * 4 + 2, v * 4, { octaves: 3, seed: 43, wrapX: 4 });
      const n = fbm2D(u * 6 + warp * 2.6, v * 6 + warp2 * 2.2, { octaves: 5, seed: 47, wrapX: 6 });
      const wisp = fbm2D(u * 14 + warp * 4, v * 9 + warp2 * 2, { octaves: 4, seed: 53, wrapX: 14 });
      const billow = smoothstep(0.56 - band, 0.82 - band * 0.45, n);
      const cirrus = smoothstep(0.67, 0.9, wisp) * (0.22 + 0.2 * (n - 0.4));
      const a = clamp01(billow * 0.92 + cirrus * (1 - billow * 0.7));
      const i = (y * 1024 + x) * 4;
      cd[i] = 249;
      cd[i + 1] = 251;
      cd[i + 2] = 255;
      cd[i + 3] = Math.round(a * 244);
    }
  }
  const cloudC = makeCanvas(1024, 512);
  cloudC.getContext('2d').putImageData(cloudImg, 0, 0);

  /* ---------- نقشهٔ نرمال از ارتفاع ---------- */
  const normalC = makeCanvas(W, H);
  const nctx2 = normalC.getContext('2d');
  const nimg = nctx2.createImageData(W, H);
  const nd = nimg.data;
  const strength = 5.6;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const hl = height[y * W + Math.max(0, x - 1)];
      const hr = height[y * W + Math.min(W - 1, x + 1)];
      const hu = height[Math.max(0, y - 1) * W + x];
      const hd = height[Math.min(H - 1, y + 1) * W + x];
      let nx = (hl - hr) * strength;
      let ny = (hd - hu) * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      const i = idx * 4;
      nd[i] = Math.round((nx * 0.5 + 0.5) * 255);
      nd[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nd[i + 2] = Math.round((nz / len) * 0.5 * 255 + 127.5);
      nd[i + 3] = 255;
    }
  }
  nctx2.putImageData(nimg, 0, 0);

  _earthCanvases = { dayC, nightC, specC, cloudC, normalC };
  return _earthCanvases;
}

/**
 * ساخت بافت‌های زمین: روز، شب (چراغ شهرها)، بازتاب اقیانوس، ابرها و نقشهٔ نرمال.
 */
export function makeEarthTextures() {
  const cv = buildEarthCanvases();
  const dayMap = canvasTexture(cv.dayC);
  const nightMap = canvasTexture(cv.nightC);
  const specMap = canvasTexture(cv.specC, { srgb: false });
  const cloudMap = canvasTexture(cv.cloudC);
  const normalMap = canvasTexture(cv.normalC, { srgb: false });
  [dayMap, nightMap, cloudMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  });
  return { dayMap, nightMap, specMap, cloudMap, normalMap };
}

/* ============================================================
   ماه
============================================================ */

let _moonCanvases = null;

function buildMoonCanvases() {
  if (_moonCanvases) return _moonCanvases;
  const W = 1024;
  const H = 512;
  const rand = mulberry32(909);
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');

  // پایهٔ ارتفاعات روشن با تغییرات نویزی
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#c2c0ba');
  base.addColorStop(0.5, '#b1afa9');
  base.addColorStop(1, '#bdbab3');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  // لکه‌های روشن/تیرهٔ سطح
  for (let i = 0; i < 520; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 8 + rand() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const light = rand() > 0.5;
    g.addColorStop(0, light ? 'rgba(228,226,220,0.2)' : 'rgba(96,95,98,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // دریاهای بازالتی (حوضه‌های تیره)
  const maria = [
    [300, 170, 128, 92], [420, 140, 102, 74], [420, 238, 118, 82], [522, 202, 76, 58], [250, 240, 60, 48],
    [592, 252, 52, 42], [350, 302, 56, 40], [472, 302, 62, 42], [692, 152, 66, 46], [150, 182, 50, 62],
    [560, 330, 48, 34], [760, 230, 42, 32],
  ];
  maria.forEach(([x, y, rx, ry]) => {
    // لبهٔ نامنظم: چند لکهٔ هم‌پوشان
    for (let k = 0; k < 7; k++) {
      const ox = (rand() - 0.5) * rx * 0.7;
      const oy = (rand() - 0.5) * ry * 0.7;
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, Math.max(rx, ry) * (0.7 + rand() * 0.45));
      g.addColorStop(0, 'rgba(64, 66, 76, 0.62)');
      g.addColorStop(0.7, 'rgba(80, 82, 92, 0.36)');
      g.addColorStop(1, 'rgba(92, 93, 100, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, rx * (0.72 + rand() * 0.4), ry * (0.72 + rand() * 0.4), 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // حوضه‌های برخوردی با دهانه‌های متعدد
  const craterList = [];
  for (let i = 0; i < 640; i++) {
    const x = rand() * W;
    const y = 14 + rand() * (H - 28);
    const u = rand();
    const r = 1.2 + Math.pow(u, 3.2) * 34;
    craterList.push([x, y, r]);
  }
  craterList.sort((a, b) => b[2] - a[2]);
  craterList.forEach(([x, y, r]) => {
    // لبهٔ روشن
    ctx.fillStyle = `rgba(232, 230, 224, ${0.12 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.1, 0, Math.PI * 2);
    ctx.fill();
    // کف تیره
    const g = ctx.createRadialGradient(x - r * 0.22, y - r * 0.22, 0, x, y, r);
    g.addColorStop(0, 'rgba(88, 89, 94, 0.5)');
    g.addColorStop(0.72, 'rgba(104, 105, 110, 0.36)');
    g.addColorStop(1, 'rgba(150, 150, 150, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 16) {
      // قلهٔ مرکزی
      ctx.fillStyle = 'rgba(212, 210, 204, 0.4)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // دهانه‌های جوان با پرتوهای روشن
  [[470, 120, 15], [250, 330, 11], [700, 320, 13], [560, 86, 10], [160, 300, 9]].forEach(([x, y, r]) => {
    ctx.strokeStyle = 'rgba(244, 242, 236, 0.22)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + rand() * 0.3;
      const len = r * (4 + rand() * 8);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(240, 239, 233, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  });

  // قطب‌های روشن
  const polar = ctx.createLinearGradient(0, 0, 0, 84);
  polar.addColorStop(0, 'rgba(240, 240, 238, 0.34)');
  polar.addColorStop(1, 'rgba(240, 240, 238, 0)');
  ctx.fillStyle = polar;
  ctx.fillRect(0, 0, W, 84);
  const polar2 = ctx.createLinearGradient(0, H, 0, H - 84);
  polar2.addColorStop(0, 'rgba(240, 240, 238, 0.3)');
  polar2.addColorStop(1, 'rgba(240, 240, 238, 0)');
  ctx.fillStyle = polar2;
  ctx.fillRect(0, H - 84, W, 84);

  // نقشهٔ برجستگی از همان داده‌ها (کاهش مقیاس به 512×256)
  const bW = 512;
  const bH = 256;
  const bumpC = makeCanvas(bW, bH);
  const bctx = bumpC.getContext('2d');
  const bimg = bctx.createImageData(bW, bH);
  const bd = bimg.data;
  const r2 = mulberry32(1201);
  for (let y = 0; y < bH; y++) {
    const v = (y + 0.5) / bH;
    for (let x = 0; x < bW; x++) {
      const u = (x + 0.5) / bW;
      const n = fbm2D(u * 8, v * 5, { octaves: 4, seed: 13, wrapX: 8 });
      const n2 = fbm2D(u * 30, v * 16, { octaves: 2, seed: 71, wrapX: 30 });
      let h = 0.52 + (n - 0.5) * 0.35 + (n2 - 0.5) * 0.1;
      // حوضه‌های تیره پایین‌تر
      const mx = u * 1024;
      const my = v * 512;
      for (let m = 0; m < maria.length; m++) {
        const [cx, cy, rx, ry] = maria[m];
        const d = Math.hypot((mx - cx) / rx, (my - cy) / ry);
        if (d < 1) h -= (1 - d * d) * 0.22;
      }
      // دهانه‌های تصادفی
      if (r2() > 0.7) h += 0.04;
      const val = Math.round(clamp01(h) * 255);
      const i = (y * bW + x) * 4;
      bd[i] = val;
      bd[i + 1] = val;
      bd[i + 2] = val;
      bd[i + 3] = 255;
    }
  }
  bctx.putImageData(bimg, 0, 0);

  _moonCanvases = { c, bumpC };
  return _moonCanvases;
}

export function makeMoonTexture() {
  const cv = buildMoonCanvases();
  return canvasTexture(cv.c);
}

/** بافت‌های کامل ماه: رنگ، برجستگی و نرمال */
export function makeMoonMaps() {
  const cv = buildMoonCanvases();
  const W = 512;
  const H = 256;
  const bctx = cv.bumpC.getContext('2d');
  const d = bctx.getImageData(0, 0, W, H).data;
  const nC = makeCanvas(W, H);
  const nctx = nC.getContext('2d');
  const img = nctx.createImageData(W, H);
  const nd = img.data;
  const hAt = (x, y) => d[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const nx = (hAt(x - 1, y) - hAt(x + 1, y)) * 4.4;
      const ny = (hAt(x, y + 1) - hAt(x, y - 1)) * 4.4;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * W + x) * 4;
      nd[i] = Math.round((nx / len * 0.5 + 0.5) * 255);
      nd[i + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
      nd[i + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      nd[i + 3] = 255;
    }
  }
  nctx.putImageData(img, 0, 0);
  return {
    map: canvasTexture(cv.c),
    bumpMap: canvasTexture(cv.bumpC, { srgb: false }),
    normalMap: canvasTexture(nC, { srgb: false }),
  };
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

const _planetCaches = {};

function buildPlanetCanvas(kind) {
  if (kind === 'earth') return buildEarthCanvases().dayC;
  if (_planetCaches[kind]) return _planetCaches[kind];
  const W = 768;
  const H = 384;
  const c = pixelCanvas(W, H, (u, v, out) => {
    const lat = (0.5 - v) * Math.PI; // -π/2..π/2
    const lon = (u - 0.5) * Math.PI * 2;
    let col = [128, 128, 128];
    if (kind === 'mercury') {
      const n = fbm2D(u * 8, v * 5, { octaves: 4, seed: 31, wrapX: 8 });
      const n2 = fbm2D(u * 24, v * 14, { octaves: 2, seed: 7, wrapX: 24 });
      const crater = Math.round(n2 * 12) / 12;
      col = paletteAt(PLANET_PALETTES.mercury, clamp01(n * 0.82 + crater * 0.3 - 0.05));
      // حوضه‌های روشن و پرتوها
      const rays = Math.exp(-Math.pow((u - 0.32) / 0.05, 2) - Math.pow((v - 0.36) / 0.07, 2));
      col = mix3(col, [196, 192, 186], rays * 0.5);
    } else if (kind === 'venus') {
      const warp = fbm2D(u * 3, v * 3, { octaves: 4, seed: 5, wrapX: 3 });
      const warp2 = fbm2D(u * 5 + 1, v * 6 + 2, { octaves: 4, seed: 9, wrapX: 5 });
      const n = fbm2D(u * 6 + warp * 2.4, v * 10 + warp2 * 2.4, { octaves: 5, seed: 11, wrapX: 6 });
      const band = Math.sin(v * 14 + warp * 3.4 + warp2 * 1.6) * 0.5 + 0.5;
      col = paletteAt(PLANET_PALETTES.venus, clamp01(n * 0.62 + band * 0.36 + 0.06));
      const pole = smoothstep(0.36, 0.5, Math.abs(v - 0.5));
      col = mix3(col, [200, 168, 112], pole * 0.35);
    } else if (kind === 'mars') {
      const warp = fbm2D(u * 3, v * 3, { octaves: 3, seed: 19, wrapX: 3 });
      const n = fbm2D(u * 6 + warp, v * 4 + warp * 0.5, { octaves: 5, seed: 23, wrapX: 6 });
      const n2 = fbm2D(u * 16 + 3, v * 10, { octaves: 3, seed: 51, wrapX: 16 });
      col = paletteAt(PLANET_PALETTES.mars, clamp01(n * 0.78 + n2 * 0.28 - 0.04));
      // ناحیه تیره سیرتس مِیور
      const dx = (u - 0.68) * 2.8;
      const dy = (v - 0.46) * 5.4;
      col = mix3(col, [82, 44, 34], Math.exp(-(dx * dx + dy * dy) * 2.0) * 0.76);
      // دره‌ها (خط تیره نزدیک استوا)
      const canyon = Math.exp(-Math.pow((v - 0.555) / 0.016, 2)) * Math.exp(-Math.pow((u - 0.3) / 0.095, 2));
      col = mix3(col, [66, 32, 22], canyon * 0.75);
      // آتشفشان‌های تارسیس
      [[0.2, 0.42], [0.24, 0.46], [0.18, 0.47]].forEach(([cx, cy]) => {
        const dd = Math.hypot((u - cx) * 3.2, v - cy);
        col = mix3(col, [120, 62, 38], Math.exp(-dd * dd / 0.0009) * 0.45);
      });
      // کلاهک‌های قطبی
      const cap = smoothstep(0.86, 0.93, v) + smoothstep(0.88, 0.94, 1 - v);
      col = mix3(col, [244, 240, 235], clamp01(cap) * 0.95);
    } else if (kind === 'jupiter') {
      const warp1 = fbm2D(u * 3, v * 2, { octaves: 4, seed: 13, wrapX: 3 });
      const warp2 = fbm2D(u * 7 + warp1, v * 5, { octaves: 4, seed: 17, wrapX: 7 });
      const warp3 = fbm2D(u * 4 + 4, v * 9, { octaves: 3, seed: 19, wrapX: 4 });
      const b = Math.sin((v * 15 + (warp1 - 0.5) * 1.9 + (warp2 - 0.5) * 0.55 + (warp3 - 0.5) * 0.35) * Math.PI) * 0.5 + 0.5;
      const fine = fbm2D(u * 18, v * 44 + warp2 * 5, { octaves: 3, seed: 29, wrapX: 18 });
      col = paletteAt(PLANET_PALETTES.jupiter, clamp01(b * 0.78 + fine * 0.34 - 0.06));
      // لکه سرخ بزرگ با گردابه
      const du = ((u - 0.63 + 1.5) % 1) - 0.5;
      const dv = v - 0.64;
      const d = Math.sqrt((du / 0.075) ** 2 + (dv / 0.085) ** 2);
      if (d < 1.35) {
        const swirl = fbm2D(du * 70 + 10, dv * 70 + 10, { octaves: 3, seed: 3 });
        const spot = clamp01(1.2 - d) * (0.78 + swirl * 0.4);
        col = mix3(col, [176, 74, 44], clamp01(spot) * 0.94);
        col = mix3(col, [232, 176, 128], clamp01((d - 0.8) * 2.2) * (1 - clamp01((d - 0.98) * 6)) * 0.55);
      }
      // تیره‌شدن قطب‌ها
      const pole = smoothstep(0.32, 0.5, Math.abs(v - 0.5));
      col = mix3(col, [136, 112, 92], pole * 0.38);
    } else if (kind === 'saturn') {
      const warp = fbm2D(u * 3, v * 2, { octaves: 4, seed: 41, wrapX: 3 });
      const warp2 = fbm2D(u * 6 + warp, v * 5, { octaves: 3, seed: 47, wrapX: 6 });
      const b = Math.sin((v * 18 + (warp - 0.5) * 1.1 + (warp2 - 0.5) * 0.45) * Math.PI) * 0.5 + 0.5;
      const fine = fbm2D(u * 12, v * 34, { octaves: 2, seed: 43, wrapX: 12 });
      col = paletteAt(PLANET_PALETTES.saturn, clamp01(b * 0.6 + fine * 0.22 + 0.19));
      const pole = smoothstep(0.36, 0.5, Math.abs(v - 0.5));
      col = mix3(col, [168, 148, 110], pole * 0.35);
    } else if (kind === 'uranus') {
      const warp = fbm2D(u * 2, v * 2, { octaves: 3, seed: 61, wrapX: 2 });
      const b = Math.sin((v * 6 + (warp - 0.5) * 0.9) * Math.PI) * 0.5 + 0.5;
      col = paletteAt(PLANET_PALETTES.uranus, clamp01(b * 0.62 + 0.2));
      const bright = Math.exp(-Math.pow((v - 0.4) / 0.03, 2)) * Math.exp(-Math.pow(((u - 0.3 + 1.5) % 1 - 0.5) / 0.08, 2));
      col = mix3(col, [226, 250, 252], bright * 0.45);
    } else if (kind === 'neptune') {
      const warp = fbm2D(u * 3, v * 2, { octaves: 4, seed: 67, wrapX: 3 });
      const warp2 = fbm2D(u * 6 + warp, v * 4, { octaves: 3, seed: 69, wrapX: 6 });
      const b = Math.sin((v * 9 + (warp - 0.5) * 1.9 + (warp2 - 0.5) * 0.5) * Math.PI) * 0.5 + 0.5;
      const fine = fbm2D(u * 10 + warp * 2, v * 18, { octaves: 3, seed: 71, wrapX: 10 });
      col = paletteAt(PLANET_PALETTES.neptune, clamp01(b * 0.56 + fine * 0.4 + 0.04));
      const dx = (u - 0.36) / 0.075;
      const dy = (v - 0.6) / 0.09;
      col = mix3(col, [16, 30, 88], Math.exp(-(dx * dx + dy * dy)) * 0.82);
      const streak = Math.exp(-Math.pow((v - 0.655) / 0.016, 2)) * Math.exp(-Math.pow(((u - 0.5 + 1.5) % 1 - 0.5) / 0.09, 2));
      col = mix3(col, [224, 238, 255], streak * 0.62);
      const pole = smoothstep(0.34, 0.5, Math.abs(v - 0.5));
      col = mix3(col, [22, 46, 120], pole * 0.3);
    } else if (kind === 'moon') {
      const n = fbm2D(u * 6, v * 4, { octaves: 4, seed: 3, wrapX: 6 });
      col = paletteAt(['#77767a', '#98979a', '#b4b3b0', '#6c6b70'], n);
    } else {
      col = paletteAt(PLANET_PALETTES.pluto, fbm2D(u * 6, v * 4, { octaves: 3, seed: 9, wrapX: 6 }));
    }
    // کمی کاهش اشباع در قطب‌ها برای واقع‌گرایی
    const lum = (col[0] + col[1] + col[2]) / 3;
    const polar = smoothstep(0.4, 0.5, Math.abs(v - 0.5)) * (kind === 'jupiter' || kind === 'saturn' ? 0.25 : 0.12);
    col = [col[0] + (lum - col[0]) * polar, col[1] + (lum - col[1]) * polar, col[2] + (lum - col[2]) * polar];
    out[0] = Math.round(clamp01(col[0] / 255) * 255);
    out[1] = Math.round(clamp01(col[1] / 255) * 255);
    out[2] = Math.round(clamp01(col[2] / 255) * 255);
  });
  _planetCaches[kind] = c;
  return c;
}

/**
 * ساخت بافت یک سیاره بر اساس نوع آن.
 */
export function makePlanetTexture(kind) {
  if (kind === 'earth') return makeEarthTextures().dayMap;
  return canvasTexture(buildPlanetCanvas(kind));
}

/** نقشهٔ برجستگی (bump) برای سیارات سنگی */
export function makePlanetBump(kind) {
  const key = `bump:${kind}`;
  if (_planetCaches[key]) return canvasTexture(_planetCaches[key], { srgb: false });
  const W = 512;
  const H = 256;
  const c = pixelCanvas(W, H, (u, v, out) => {
    let n;
    if (kind === 'mercury' || kind === 'moon') n = fbm2D(u * 10, v * 6, { octaves: 4, seed: 33, wrapX: 10 }) * 0.7 + Math.abs(fbm2D(u * 26, v * 16, { octaves: 2, seed: 7, wrapX: 26 }) - 0.5) * 0.6;
    else if (kind === 'mars') n = fbm2D(u * 8, v * 5, { octaves: 4, seed: 27, wrapX: 8 }) * 0.8 + fbm2D(u * 20, v * 12, { octaves: 2, seed: 11, wrapX: 20 }) * 0.2;
    else n = fbm2D(u * 12, v * 8, { octaves: 4, seed: 41, wrapX: 12 });
    const val = Math.round(clamp01(0.25 + n * 0.7) * 255);
    out[0] = val;
    out[1] = val;
    out[2] = val;
  });
  _planetCaches[key] = c;
  return canvasTexture(c, { srgb: false });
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


/* ============================================================
   کهکشان‌ها، سحابی‌ها و صخره‌های فضایی (بافت‌های واقع‌گرایانه‌تر)
============================================================ */

/**
 * بافت کهکشان مارپیچی برای اسپرایت‌های افزودنی (بدون پس‌زمینه).
 * تعداد ستارگان، بازوها، هستهٔ درخشان، مناطق HII صورتی و رگه‌های غبار.
 */
export function makeGalaxyTexture({
  size = 512,
  seed = 3,
  arms = 3,
  spin = 2.5,
  coreColor = '#ffe8c0',
  armColor = '#8bb8ff',
  accentColor = '#ff8ad0',
  dust = true,
  tilt = 0.62,
} = {}) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const rand = mulberry32(seed);
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.46;
  ctx.globalCompositeOperation = 'lighter';
  // هالهٔ مرکزی
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.34);
  core.addColorStop(0, 'rgba(255, 244, 220, 0.95)');
  core.addColorStop(0.22, hexToRgbA(coreColor, 0.6));
  core.addColorStop(0.6, hexToRgbA(coreColor, 0.14));
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(cx, cy, R * 0.42, R * 0.42 * tilt, 0, 0, Math.PI * 2);
  ctx.fill();
  // ستارگان بازوها
  const n = Math.round(size * size * 0.045);
  for (let i = 0; i < n; i++) {
    const t = Math.pow(rand(), 0.62);
    const rr = Math.max(0.04, t) * R;
    const arm = i % arms;
    const theta = (arm / arms) * Math.PI * 2 + spin * Math.log(1 + rr / R * 4.2) + (rand() - 0.5) * (0.42 + (1 - t) * 0.7);
    const spread = (rand() - 0.5) * R * 0.055 * (0.5 + t);
    const x = cx + Math.cos(theta) * rr + spread;
    const y = cy + Math.sin(theta) * rr * tilt + (rand() - 0.5) * R * 0.06 * (0.4 + t);
    const hot = rand() > 0.86;
    const col = t < 0.16 ? coreColor : hot ? accentColor : armColor;
    const [cr, cg, cb] = hex(col);
    const a = (0.18 + rand() * 0.55) * (1 - t * 0.35);
    const sz = (t < 0.16 ? 1.5 : hot ? 2.0 : 1.0) * (0.6 + rand() * 0.9);
    const g = ctx.createRadialGradient(x, y, 0, x, y, sz * 1.6);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`);
    g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, sz * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // رگه‌های غبار تیره (کاهش نور در امتداد بازوها)
  if (dust) {
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) {
      const t = 0.22 + rand() * 0.62;
      const rr = t * R;
      const arm = i % arms;
      const theta = (arm / arms) * Math.PI * 2 + spin * Math.log(1 + t * 4.2) - 0.32 + (rand() - 0.5) * 0.2;
      const x = cx + Math.cos(theta) * rr;
      const y = cy + Math.sin(theta) * rr * tilt;
      const rad = R * (0.05 + rand() * 0.07);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(0,0,0,${0.16 + rand() * 0.14})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(theta + 0.7);
      ctx.scale(1.8, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
  }
  // ستارگان پیش‌زمینه
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * R * 0.95;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * tilt;
    const al = 0.25 + rand() * 0.5;
    ctx.fillStyle = `rgba(255,250,240,${al})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.6 + rand() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * بافت سحابی نرم و رشته‌ای با کانال آلفا (برای اسپرایت‌های افزودنی).
 * ring=true برای سحابی سیاره‌ای حلقه‌ای.
 */
export function makeNebulaTexture({
  size = 256,
  seed = 1,
  palette = ['#ff6a9a', '#5fa8ff', '#a78bfa'],
  density = 0.52,
  ring = false,
  dust = true,
} = {}) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const cols = palette.map(hex);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const dx = u - 0.5;
      const dy = v - 0.5;
      const r = Math.hypot(dx, dy) * 2;
      const warp = fbm2D(u * 4, v * 4, { octaves: 3, seed: seed + 5 });
      const n = fbm2D(u * 6 + warp * 2.2, v * 6 + warp * 2.2, { octaves: 5, seed });
      const n2 = fbm2D(u * 12 + warp, v * 12, { octaves: 3, seed: seed + 9 });
      let radial;
      if (ring) {
        const rad = 0.6;
        const w = 0.2;
        radial = Math.exp(-Math.pow((r - rad) / w, 2));
        radial *= 0.75 + 0.55 * n2;
      } else {
        radial = Math.pow(clamp01(1 - r), 1.6) * (0.55 + 0.75 * n);
      }
      let dens = clamp01((n - (1 - density)) * 2.4) * radial;
      dens *= 0.6 + 0.7 * n2;
      if (dust) {
        const dk = fbm2D(u * 9 + 3, v * 9 + 1, { octaves: 3, seed: seed + 21 });
        dens *= 0.55 + 0.6 * smoothstep(0.35, 0.7, dk);
      }
      const t = clamp01(n * 1.35 + n2 * 0.35 - 0.1);
      const c0 = cols[0];
      const c1 = cols[Math.min(cols.length - 1, 1)];
      const c2 = cols[cols.length - 1];
      let col = mix3(c0, c1, smoothstep(0.1, 0.55, t));
      col = mix3(col, c2, smoothstep(0.5, 0.9, t) * 0.75);
      const i = (y * size + x) * 4;
      d[i] = col[0];
      d[i + 1] = col[1];
      d[i + 2] = col[2];
      d[i + 3] = Math.round(clamp01(dens * 1.25) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hexToRgbA(h, a) {
  const [r, g, b] = hex(h);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * بافت‌های صخره‌های فضایی (سیارک‌ها و دنباله‌دارها): رنگ و برجستگی.
 * kind: rock | metal | comet | giant
 */
export function makeRockMaps(kind = 'rock') {
  const key = `rock:${kind}`;
  if (_planetCaches[key]) return _planetCaches[key];
  const W = 512;
  const H = 512;
  const bumpC = makeCanvas(W, H);
  const bctx = bumpC.getContext('2d');
  const bimg = bctx.createImageData(W, H);
  const bd = bimg.data;
  const mapC = makeCanvas(W, H);
  const mctx = mapC.getContext('2d');
  const mimg = mctx.createImageData(W, H);
  const md = mimg.data;
  const seed = kind === 'metal' ? 71 : kind === 'comet' ? 37 : kind === 'giant' ? 53 : 19;
  const rand = mulberry32(seed);
  const craters = [];
  for (let i = 0; i < 42; i++) craters.push([rand(), rand(), 0.015 + Math.pow(rand(), 2) * 0.11, rand()]);
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const n = fbm2D(u * 5, v * 5, { octaves: 5, seed: seed + 1 });
      const n2 = fbm2D(u * 14, v * 14, { octaves: 3, seed: seed + 7 });
      let h = 0.5 + (n - 0.5) * 0.6 + (n2 - 0.5) * 0.25;
      let dark = 0;
      for (let k = 0; k < craters.length; k++) {
        const cr = craters[k];
        const dx = ((u - cr[0] + 1.5) % 1) - 0.5;
        const dy = v - cr[1];
        const dd = Math.hypot(dx, dy) / cr[2];
        if (dd < 1.35) {
          const rim = Math.exp(-Math.pow((dd - 1.0) / 0.16, 2));
          const bowl = dd < 1 ? -(1 - dd * dd) : 0;
          h += rim * 0.28 + bowl * 0.22;
          dark += rim * 0.25 - bowl * 0.22;
        }
      }
      let col;
      if (kind === 'metal') {
        const base = mix3([98, 84, 66], [152, 130, 96], n);
        col = mix3(base, [216, 190, 132], Math.pow(n2, 3) * 0.55);
        // خطوط پنلی فلزی
        const seam = Math.max(Math.exp(-Math.pow((u * 6 - Math.round(u * 6)) / 0.02, 2)), Math.exp(-Math.pow((v * 4 - Math.round(v * 4)) / 0.025, 2)));
        col = mix3(col, [46, 38, 28], seam * 0.35);
        col = mix3(col, [190, 200, 214], Math.pow(Math.abs(n2 - 0.5) * 2, 5) * 0.35);
      } else if (kind === 'comet') {
        const base = mix3([118, 160, 186], [206, 232, 246], n);
        col = mix3(base, [244, 252, 255], smoothstep(0.58, 0.86, n2));
        col = mix3(col, [66, 112, 144], Math.pow(n, 4) * 0.5);
      } else if (kind === 'giant') {
        const base = mix3([118, 84, 58], [196, 142, 96], n);
        col = mix3(base, [88, 64, 48], dark * 0.8);
        // رگه‌های مذاب درخشان
        const crack = smoothstep(0.5, 0.75, fbm2D(u * 9 + 2, v * 9, { octaves: 4, seed: seed + 31 }));
        col = mix3(col, [255, 132, 44], Math.pow(crack, 3) * 0.8);
      } else {
        const base = mix3([96, 88, 78], [168, 154, 136], n);
        col = mix3(base, [60, 54, 46], dark * 0.9);
        col = mix3(col, [196, 186, 170], Math.pow(n2, 4) * 0.5);
      }
      const i = (y * W + x) * 4;
      md[i] = clamp01(col[0] / 255) * 255;
      md[i + 1] = clamp01(col[1] / 255) * 255;
      md[i + 2] = clamp01(col[2] / 255) * 255;
      md[i + 3] = 255;
      const bv = Math.round(clamp01(h) * 255);
      bd[i] = bv;
      bd[i + 1] = bv;
      bd[i + 2] = bv;
      bd[i + 3] = 255;
    }
  }
  mctx.putImageData(mimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  const maps = { map: canvasTexture(mapC), bumpMap: canvasTexture(bumpC, { srgb: false }) };
  _planetCaches[key] = maps;
  return maps;
}


/* ============================================================
   آسمان کیهانی (اسکای‌باکس تمام‌کره): راه شیری، سحابی‌ها و هزاران ستارهٔ واقع‌گرایانه
============================================================ */

let _skyboxCanvas = null;

export function makeSkyboxTexture() {
  if (!_skyboxCanvas) {
    const W = 2048;
    const H = 1024;
    const c = makeCanvas(W, H);
    const g = c.getContext('2d');
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#010207');
    base.addColorStop(0.42, '#04081a');
    base.addColorStop(0.58, '#050a1e');
    base.addColorStop(1, '#010208');
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    const rand = mulberry32(90210);
    // تابع مرکز نوار کهکشان راه شیری روی استوانه (پیوسته در لبه‌ها)
    const bandY = (x) => H * 0.5 + Math.sin((x / W) * Math.PI * 2 + 0.7) * H * 0.15 + Math.cos((x / W) * Math.PI * 4 + 0.2) * H * 0.035;

    g.globalCompositeOperation = 'lighter';
    // هالهٔ پهناور کهکشان
    for (let i = 0; i < 260; i++) {
      const x = rand() * W;
      const y = bandY(x) + gaussian(rand) * H * 0.055;
      const r = 40 + rand() * 150;
      const tone = rand();
      const col = tone > 0.72 ? '70, 96, 190' : tone > 0.42 ? '120, 110, 200' : tone > 0.2 ? '190, 160, 200' : '220, 180, 140';
      const a = 0.035 + rand() * 0.045;
      for (let k = -1; k <= 1; k++) {
        const cx = x + k * W;
        const gr = g.createRadialGradient(cx, y, 0, cx, y, r);
        gr.addColorStop(0, `rgba(${col},${a})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(cx, y, r, r * 0.55, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // هستهٔ روشن‌تر کهکشان (برای نقشهٔ استوانه‌ای: دو ناحیهٔ متقارن)
    [0.24, 0.74].forEach((cx) => {
      const x = cx * W;
      const y = bandY(x);
      const r = 210;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255, 226, 178, 0.2)');
      gr.addColorStop(0.35, 'rgba(255, 196, 150, 0.09)');
      gr.addColorStop(1, 'rgba(255, 180, 140, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
      g.fill();
    });
    // رگه‌های غبار تیرهٔ کهکشان
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 130; i++) {
      const x = rand() * W;
      const y = bandY(x) + (rand() - 0.5) * H * 0.07;
      const r = 22 + rand() * 90;
      for (let k = -1; k <= 1; k++) {
        const cx = x + k * W;
        const gr = g.createRadialGradient(cx, y, 0, cx, y, r);
        gr.addColorStop(0, `rgba(2, 3, 10, ${0.16 + rand() * 0.16})`);
        gr.addColorStop(1, 'rgba(2, 3, 10, 0)');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(cx, y, r, r * 0.3, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // سحابی‌های رنگی پراکنده
    g.globalCompositeOperation = 'lighter';
    const nebCols = ['80, 110, 255', '150, 80, 230', '255, 110, 150', '60, 180, 220', '255, 160, 90'];
    for (let i = 0; i < 34; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 50 + rand() * 150;
      const col = nebCols[Math.floor(rand() * nebCols.length)];
      const a = 0.035 + rand() * 0.06;
      for (let k = -1; k <= 1; k++) {
        const cx = x + k * W;
        const gr = g.createRadialGradient(cx, y, 0, cx, y, r);
        gr.addColorStop(0, `rgba(${col},${a})`);
        gr.addColorStop(0.5, `rgba(${col},${a * 0.4})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(cx, y, r, r * (0.55 + rand() * 0.4), rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    // ستارگان: توزیع مغناطیسی (تراکم بیشتر در نوار کهکشان)
    const starCols = ['190, 214, 255', '220, 230, 255', '255, 250, 245', '255, 240, 214', '255, 214, 170', '255, 180, 140'];
    const drawStar = (x, y, r, col, a) => {
      for (let k = -1; k <= 1; k++) {
        const cx = x + k * W;
        if (cx < -8 || cx > W + 8) continue;
        const gr = g.createRadialGradient(cx, y, 0, cx, y, r * 2.6);
        gr.addColorStop(0, `rgba(${col},${a})`);
        gr.addColorStop(0.35, `rgba(${col},${a * 0.35})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(cx, y, r * 2.6, 0, Math.PI * 2);
        g.fill();
      }
    };
    for (let i = 0; i < 5200; i++) {
      const inBand = rand() < 0.4;
      const x = rand() * W;
      const y = inBand ? bandY(x) + gaussian(rand) * H * 0.06 : rand() * H;
      const u = rand();
      const r = 0.45 + Math.pow(u, 3.4) * 1.7;
      const col = starCols[Math.floor(rand() * starCols.length)];
      const a = 0.3 + Math.pow(rand(), 1.6) * 0.65;
      drawStar(x, y, r, col, a);
    }
    // ستارگان درخشان با پرتو ملایم
    for (let i = 0; i < 46; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const col = starCols[Math.floor(rand() * starCols.length)];
      const r = 2 + rand() * 1.8;
      drawStar(x, y, r, col, 0.95);
      g.save();
      g.translate(x, y);
      g.strokeStyle = `rgba(${col},0.28)`;
      g.lineWidth = 0.9;
      const len = 7 + rand() * 10;
      g.beginPath();
      g.moveTo(-len, 0);
      g.lineTo(len, 0);
      g.moveTo(0, -len * 0.7);
      g.lineTo(0, len * 0.7);
      g.stroke();
      g.restore();
    }
    _skyboxCanvas = c;
  }
  const tex = new THREE.CanvasTexture(_skyboxCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}
