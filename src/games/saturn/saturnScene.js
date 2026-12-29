// صحنهٔ سه‌بعدی «بال‌های کیوان»: پرواز بی‌پایان و آزاد در حلقه‌های کیوان با شیدرهای واقع‌گرایانه،
// سایهٔ حلقه‌ها روی سیاره و سیاره روی حلقه‌ها، قمرها و اجرام مهم، غبار ستاره‌ای، دروازه‌های نورانی و شهاب‌سنگ‌ها

import * as THREE from 'three';
import {
  createRenderer,
  createComposer,
  createStarfield,
  createMilkyWay,
  createNebula,
  createAtmosphereMaterial,
  disposeScene,
  disposeRenderer,
} from '../../engine/three.js';
import { makeParticleSystem, makeEnvironment } from '../../engine/particles.js';
import { makeGlowTexture, makeHaloTexture, makeDotTexture } from '../../engine/textures.js';
import { sounds, startEngine, updateEngine, stopEngine } from '../../engine/audio.js';
import { clamp, damp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';

const TAU = Math.PI * 2;
const R_ORBIT = 185;
const BASE_Y = 6;
const SATURN_R = 62;
const RING_INNER = 86;
const RING_OUTER = 214;
const LIM_X = 78;
const LIM_Y_MIN = -12;
const LIM_Y_MAX = 46;
const SEG_LEN = 50;
const LANDMARK_SPACING = 540;
const LANDMARK_FIRST = 240;
const MAX_CHAIN = 8;
const CAM_DEFAULT_YAW = 0.2;
const CAM_DEFAULT_PITCH = 0.2;
const SPIRAL_K = 0.065;

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ============================================================
   نویز رویه‌ای برای بافت سیاره و حلقه‌ها
============================================================ */
function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm2(x, y, oct = 3) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise2(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

/** حلقه با UV شعاعی (u از ۰ لبهٔ داخلی تا ۱ لبهٔ بیرونی) در صفحهٔ XZ */
function makeRadialRingGeometry(inner, outer, segments = 220) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
    uv.push(0, (i / segments) * 8, 1, (i / segments) * 8);
    if (i < segments) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================
   بافت‌های رویه‌ای کیوان، حلقه‌ها و قمرها
============================================================ */
function makeSaturnAlbedo() {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const data = img.data;
  const pal = [
    [240, 224, 188],
    [224, 200, 158],
    [206, 176, 132],
    [234, 214, 178],
    [198, 170, 134],
    [220, 204, 176],
    [244, 232, 202],
    [188, 160, 124],
  ];
  for (let y = 0; y < H; y++) {
    const v = y / H;
    const lat = (v - 0.5) * Math.PI;
    const polar = smoothstep(1.0, 1.42, Math.abs(lat));
    for (let x = 0; x < W; x++) {
      const u = x / W;
      // پیچش ابرها با نویز
      const turb = fbm2(u * 7.0 + 1.3, v * 13.0, 3) - 0.5;
      const turb2 = fbm2(u * 15.0 + 5.1, v * 30.0, 2) - 0.5;
      const bandCoord = v + turb * 0.05 + turb2 * 0.012;
      const band =
        0.5 +
        0.24 * Math.sin(bandCoord * Math.PI * 24 + Math.sin(bandCoord * 19) * 1.4) +
        0.16 * Math.sin(bandCoord * Math.PI * 51 + 1.2) +
        0.1 * Math.sin(bandCoord * Math.PI * 89 + 0.3);
      const idx = Math.max(0, Math.min(pal.length - 1, Math.floor(band * pal.length)));
      const cc = pal[idx];
      const streak = 0.93 + 0.16 * (fbm2(u * 26 + bandCoord * 22, v * 90, 2) - 0.5) + turb2 * 0.3;
      // کمربند استوایی روشن‌تر و قطب‌ها متمایل به آبی-خاکستری
      const eq = Math.exp(-Math.pow(lat / 0.32, 2));
      const polarR = 118;
      const polarG = 148;
      const polarB = 164;
      let r = cc[0] * streak * (0.94 + eq * 0.1);
      let gg = cc[1] * streak * (0.96 + eq * 0.06);
      let b = cc[2] * streak * (0.98 + eq * 0.04);
      r = r * (1 - polar * 0.62) + polarR * polar * 0.62;
      gg = gg * (1 - polar * 0.62) + polarG * polar * 0.62;
      b = b * (1 - polar * 0.62) + polarB * polar * 0.62;
      const o = (y * W + x) * 4;
      data[o] = clamp(r, 0, 255);
      data[o + 1] = clamp(gg, 0, 255);
      data[o + 2] = clamp(b, 0, 255);
      data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // طوفان‌های بیضوی و لکه‌های روشن
  const rr = mulberry32(733);
  for (let i = 0; i < 12; i++) {
    const x = rr() * W;
    const y = 110 + rr() * (H - 220);
    const rx = 16 + rr() * 44;
    const ry = 5 + rr() * 11;
    for (const ox of [0, -W, W]) {
      g.save();
      g.translate(x + ox, y);
      g.scale(1, ry / rx);
      const grad = g.createRadialGradient(0, 0, 1, 0, 0, rx);
      const col = i % 3 === 0 ? 'rgba(255,244,220,0.55)' : i % 3 === 1 ? 'rgba(255,190,120,0.34)' : 'rgba(120,150,180,0.22)';
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, rx, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeRingTextures() {
  const W = 1024;
  const colC = document.createElement('canvas');
  colC.width = W;
  colC.height = 4;
  const denC = document.createElement('canvas');
  denC.width = W;
  denC.height = 4;
  const gc = colC.getContext('2d');
  const gd = denC.getContext('2d');
  const ci = gc.createImageData(W, 4);
  const di = gd.createImageData(W, 4);
  const rr = mulberry32(2024);
  const noiseRow = new Float32Array(W);
  let acc = 0.5;
  for (let x = 0; x < W; x++) {
    acc = acc * 0.86 + (rr() - 0.5) * 0.28;
    noiseRow[x] = acc;
  }
  for (let x = 0; x < W; x++) {
    const u = (x + 0.5) / W;
    const rad = RING_INNER + u * (RING_OUTER - RING_INNER);
    // پروفایل چگالی حلقه‌ها (C، B، شکاف کاسینی، A و شکاف‌ها)
    let dens;
    if (rad < 96) dens = 0.16 + 0.14 * smoothstep(86, 96, rad);
    else if (rad < 150) dens = 0.92;
    else if (rad < 164) dens = 0.07; // شکاف کاسینی
    else if (rad < 203) dens = 0.82;
    else if (rad < 206) dens = 0.1; // شکاف انکه
    else if (rad < 210) dens = 0.55;
    else dens = 0.0;
    // ریزساختار نواری ظریف (مانند واقعیت، با کنتراست ملایم)
    const fine = 0.5 + 0.5 * Math.sin(rad * 1.85 + 1.2) * 0.42 + 0.3 * Math.sin(rad * 4.6 + 0.4) + 0.18 * Math.sin(rad * 9.3);
    const fine2 = noiseRow[x];
    dens *= clamp(0.82 + fine * 0.1 + (fine2 - 0.5) * 0.26, 0.2, 1.05);
    if (rad >= 203) dens *= 0.8;
    dens = clamp(dens, 0, 1);
    // رنگ‌ها: کرم روشن، خاکی، قهوه‌ای ملایم، ته‌رنگ آبی در حلقهٔ C
    const t = clamp(0.5 + (fine - 0.5) * 0.35 + (fine2 - 0.5) * 0.55, 0, 1);
    let r;
    let g;
    let b;
    if (rad < 100) {
      r = 156 + t * 26;
      g = 160 + t * 24;
      b = 170 + t * 22;
    } else if (rad < 164) {
      r = 208 + t * 24;
      g = 186 + t * 22;
      b = 148 + t * 24;
    } else {
      r = 196 + t * 24;
      g = 184 + t * 22;
      b = 162 + t * 24;
    }
    for (let y = 0; y < 4; y++) {
      const o = (y * W + x) * 4;
      ci.data[o] = r;
      ci.data[o + 1] = g;
      ci.data[o + 2] = b;
      ci.data[o + 3] = 255;
      const dv = Math.round(dens * 255);
      di.data[o] = dv;
      di.data[o + 1] = dv;
      di.data[o + 2] = dv;
      di.data[o + 3] = 255;
    }
  }
  gc.putImageData(ci, 0, 0);
  gd.putImageData(di, 0, 0);
  const colorTex = new THREE.CanvasTexture(colC);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.ClampToEdgeWrapping;
  const densTex = new THREE.CanvasTexture(denC);
  densTex.wrapS = THREE.ClampToEdgeWrapping;
  return { colorTex, densTex };
}

function makeMoonTexture(kind) {
  const W = 256;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const rr = mulberry32(kind.length * 97 + 5);
  if (kind === 'orange') {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#b97f45');
    gr.addColorStop(0.35, '#e6a95a');
    gr.addColorStop(0.55, '#f0bd70');
    gr.addColorStop(0.78, '#cf8b45');
    gr.addColorStop(1, '#9c6a3c');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      const x = rr() * W;
      const y = rr() * H;
      g.fillStyle = `rgba(${rr() > 0.5 ? 255 : 120},${rr() > 0.5 ? 210 : 90},${rr() > 0.5 ? 140 : 50},${0.05 + rr() * 0.08})`;
      g.beginPath();
      g.ellipse(x, y, 14 + rr() * 40, 3 + rr() * 7, rr(), 0, TAU);
      g.fill();
    }
  } else if (kind === 'ice') {
    g.fillStyle = '#e8f1f8';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = rr() * W;
      const y = rr() * H;
      const r = 4 + rr() * 14;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(160,190,215,0.35)');
      gr.addColorStop(0.75, 'rgba(205,225,240,0.25)');
      gr.addColorStop(1, 'rgba(255,255,255,0.75)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    // شکاف‌های ببری نزدیک قطب جنوب (پایین تصویر)
    for (let s = 0; s < 4; s++) {
      g.strokeStyle = 'rgba(80,190,220,0.75)';
      g.lineWidth = 3.5;
      g.beginPath();
      let x = 40 + s * 58;
      g.moveTo(x, H - 12);
      for (let k = 0; k < 4; k++) {
        x += 10 + rr() * 12;
        g.lineTo(x, H - 12 - (k + 1) * 5.5);
      }
      g.stroke();
    }
  } else if (kind === 'twoTone') {
    g.fillStyle = '#d9d3c4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#4b433b';
    g.beginPath();
    g.moveTo(0, 0);
    for (let x = 0; x <= W; x += 8) {
      g.lineTo(x, H * 0.46 + Math.sin(x * 0.06) * 8 + Math.sin(x * 0.11) * 4);
    }
    g.lineTo(W, 0);
    g.closePath();
    g.fill();
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(${rr() > 0.5 ? 255 : 40},${rr() > 0.5 ? 250 : 36},${rr() > 0.5 ? 240 : 32},0.08)`;
      g.beginPath();
      g.arc(rr() * W, rr() * H, 4 + rr() * 12, 0, TAU);
      g.fill();
    }
  } else if (kind === 'dark') {
    g.fillStyle = '#6b6058';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      const x = rr() * W;
      const y = rr() * H;
      const r = 2 + rr() * 9;
      g.fillStyle = rr() > 0.5 ? 'rgba(40,34,32,0.28)' : 'rgba(150,136,124,0.22)';
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  } else {
    // سنگ و یخ: میماس، تتیس، دیونه، رئا
    g.fillStyle = '#c9c3b8';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) {
      const x = rr() * W;
      const y = rr() * H;
      const r = 3 + Math.pow(rr(), 1.8) * 20;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(110,104,96,0.42)');
      gr.addColorStop(0.72, 'rgba(150,142,132,0.2)');
      gr.addColorStop(1, 'rgba(246,240,230,0.55)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 20; i++) {
      g.fillStyle = `rgba(${rr() > 0.5 ? 255 : 80},${rr() > 0.5 ? 250 : 74},${rr() > 0.5 ? 240 : 70},0.07)`;
      g.beginPath();
      g.arc(rr() * W, rr() * H, 10 + rr() * 28, 0, TAU);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/* ============================================================
   فهرست اجرام مهم مسیر بی‌پایان
============================================================ */
export const SATURN_FACTS = [
  'حلقه‌های کیوان از میلیاردها تکه یخ آب و سنگ ساخته شده‌اند؛ پهنای آن‌ها حدود ۲۸۰ هزار کیلومتر است، اما ضخامتشان در بیشتر جاها کمتر از یک کیلومتر (و در برخی نقاط تنها چند ده متر) است.',
  'حلقه‌های اصلی از درون به بیرون C، B و A نام دارند؛ شکاف کاسینی میان حلقه‌های A و B حدود ۴٬۷۰۰ کیلومتر پهنا دارد و شکاف انکه در لبهٔ بیرونی حلقهٔ A قرار گرفته است.',
  'حلقه‌ها احتمالاً جوان‌اند: برآوردهای اخیر سن آن‌ها را چند میلیون تا حدود ۱۰۰ میلیون سال می‌دانند، بسیار کم‌تر از عمر ۴٫۵ میلیارد سالهٔ خود کیوان.',
  'چگالی میانگین کیوان حدود ۰٫۶۹ گرم بر سانتی‌متر مکعب است؛ یعنی کمتر از آب. اگر کیوان در اقیانوسی به اندازهٔ کافی بزرگ بود، روی آن شنا می‌کرد!',
  'در قطب شمال کیوان یک طوفان شش‌ضلعی پایدار به پهنای حدود ۳۰ هزار کیلومتر وجود دارد که فضاپیمای کاسینی آن را کشف کرد؛ بادهای جو آن به ۱٬۸۰۰ کیلومتر بر ساعت هم می‌رسند.',
  'کیوان بیش از ۱۴۰ قمر شناخته‌شده دارد (شمار آن‌ها با کشف‌های تازه رو به افزایش است)؛ بزرگ‌ترین‌شان تیتان و سپس رئا است.',
  'در میان قمرها، تیتان تنها قمر شناخته‌شده با جو غلیظ است و چرخهٔ متان آن (ابر، باران، رود و دریاچه) شبیه چرخهٔ آب زمین عمل می‌کند.',
  'انسلادوس اقیانوسی شور زیر پوستهٔ یخی دارد و فواره‌های بخار آب از قطب جنوبش به فضا می‌پاشد؛ ذرات یخی این فواره‌ها حلقهٔ E کیوان را می‌سازند.',
  'میماس با قطر تنها ۳۹۶ کیلومتر، دهانهٔ هرشل به پهنای ۱۳۰ کیلومتر را در خود جای داده؛ دهانه‌ای که نزدیک یک‌سوم قطر قمر است.',
  'کاوشگر کاسینی-هویگنس (۱۹۹۷–۲۰۱۷) بیش از ۱۳ سال دور کیوان چرخید و در «پایان بزرگ» با سقوط در جو کیوان مأموریت را به پایان برد تا قمرهای کیوان آلوده نشوند.',
  'یاپتوس دو نیمهٔ روشن و تیره دارد؛ نیمهٔ تیره زیر غبار بیرونی است و رشته‌کوه استوایی بلندی نیز دور آن کشیده شده است.',
  'حلقه‌های کیوان احتمالاً بقایای یک قمر یا دنباله‌دار به‌اندازهٔ چند صد کیلومتر هستند که در مدار کیوان متلاشی شده است.',
];

const BODY_CATALOG = [
  {
    id: 'mimas', kind: 'moon', tex: 'rock', tint: 0xd6d0c6, radius: 16, name: 'میماس', sub: 'قمر کوچک و پرحفرهٔ کیوان',
    fact: 'میماس تنها ۳۹۶ کیلومتر قطر دارد و دهانهٔ هرشل با ۱۳۰ کیلومتر پهنا نزدیک به یک‌سوم قطر خودش را گرفته است؛ به همین دلیل شبیه «ستارهٔ مرگ» دیده می‌شود.',
    facts: ['قطر حدود ۳۹۶ کیلومتر دارد و دهانهٔ هرشل با ۱۳۰ کیلومتر پهنا نزدیک یک‌سوم قطرش را گرفته است.', 'فاصلهٔ میانگینش از کیوان حدود ۱۸۵ هزار کیلومتر است و هر مدارش کمی بیش از ۲۲ ساعت طول می‌کشد.', 'مدارش در شکاف کاسینی قرار دارد و با پاک‌کردن ذرات آن ناحیه، شکاف را باز نگه می‌دارد.'],
  },
  {
    id: 'enceladus', kind: 'moon', tex: 'ice', tint: 0xffffff, radius: 18, name: 'انسلادوس', sub: 'قمر یخی با فواره‌های آب', fx: 'geysers',
    fact: 'زیر پوستهٔ یخی انسلادوس اقیانوسی شور پنهان است و از شکاف‌های قطب جنوبش فواره‌های بخار آب به فضا می‌پاشد؛ یکی از امیدبخش‌ترین جاها برای یافتن حیات فرازمینی.',
    facts: ['قطر حدود ۵۰۴ کیلومتر و بازتاب سطحش نزدیک ۱ است؛ یکی از درخشان‌ترین اجرام منظومه شمسی.', 'زیر پوستهٔ یخی‌اش اقیانوسی شور و گرم قرار دارد و فواره‌های بخار آب از شکاف‌های قطب جنوبش به فضا می‌جوشند.', 'همین فواره‌ها حلقهٔ E کیوان را می‌سازند و انسلادوس را به یکی از امیدبخش‌ترین جاها برای یافتن حیات فرازمینی تبدیل کرده‌اند.'],
  },
  {
    id: 'tethys', kind: 'moon', tex: 'rock', tint: 0xdcd7ce, radius: 16, name: 'تتیس', sub: 'قمر یخی با درهٔ بزرگ ایتاکا',
    fact: 'تتیس تقریباً تمامش از یخ آب است و دره‌ای عظیم به نام ایتاکا چاسما به طول ۲۰۰۰ کیلومتر و دهانهٔ اودیسه با ۴۵۰ کیلومتر پهنا بر سطحش دیده می‌شود.',
    facts: ['قطر حدود ۱٬۰۶۰ کیلومتر دارد و تقریباً تمامش از یخ آب است.', 'دهانهٔ اودیسه با ۴۵۰ کیلومتر پهنا و درهٔ ایتاکا چاسما با ۲٬۰۰۰ کیلومتر طول، دو نشانهٔ بزرگ سطح آن‌اند.', 'چگالی‌اش نزدیک ۰٫۹۸ برابر آب است؛ یعنی اگر اقیانوسی به اندازهٔ کافی بزرگ بود، تتیس روی آن شنا می‌کرد.'],
  },
  {
    id: 'dione', kind: 'moon', tex: 'rock', tint: 0xe0dbd2, radius: 17, name: 'دیونه', sub: 'قمر یخی با رشته‌های روشن',
    fact: 'دیونه از قمرهای یخی کیوان است و رشته‌های روشن یخی در سطحش از شکاف‌های درونی خبر می‌دهند؛ جو بسیار رقیقی از اکسیژن هم دارد.',
    facts: ['قطر حدود ۱٬۱۲۰ کیلومتر دارد و سطحش از یخ آب با رشته‌های روشن یخی پوشیده شده است.', 'جوی بسیار رقیقی از اکسیژن در اطرافش وجود دارد که نشان می‌دهد سطحش با ذرات باردار برخورد می‌کند.', 'در مداری هم‌مسیر با دو قمر کوچک هلنه و پولیدئوس قرار دارد.'],
  },
  {
    id: 'rhea', kind: 'moon', tex: 'rock', tint: 0xd2cdc4, radius: 20, name: 'رئا', sub: 'دومین قمر بزرگ کیوان',
    fact: 'رئا با قطر ۱۵۲۷ کیلومتر دومین قمر بزرگ کیوان است و سطحش از یخ آب با دهانه‌های فراوان پوشیده شده؛ نشانه‌هایی از حلقه‌ای بسیار رقیق دور آن دیده شده است.',
    facts: ['قطر حدود ۱٬۵۲۷ کیلومتر دارد و دومین قمر بزرگ کیوان است.', 'سطحش از یخ آب با دهانه‌های فراوان پوشیده شده و از قمرهای کهن منظومه به شمار می‌رود.', 'نشانه‌هایی از حلقه‌ای بسیار رقیق دور رئا دیده شده است؛ به همین دلیل آن را «قمر حلقه‌دار» هم می‌نامند.'],
  },
  {
    id: 'titan', kind: 'moon', tex: 'orange', tint: 0xffffff, radius: 36, name: 'تیتان', sub: 'بزرگ‌ترین قمر کیوان با جو غلیظ نارنجی', atmo: 0xff9a4a, oy: 16,
    fact: 'تیتان بزرگ‌ترین قمر کیوان و دومین قمر بزرگ منظومهٔ شمسی است؛ جوی غلیظ از نیتروژن دارد و دریاچه‌ها و رودهایی از متان و اتان مایع بر سطح سردش می‌بارد.',
    facts: ['قطر حدود ۵٬۱۵۰ کیلومتر دارد؛ دومین قمر بزرگ منظومه و از سیارهٔ عطارد بزرگ‌تر است.', 'جو غلیظ نیتروژنی‌اش فشار ۱٫۵ برابر زمین و مه نارنجی غلیظی دارد که سطح را پنهان می‌کند.', 'دریاچه‌ها و رودهایی از متان و اتان مایع در سطح سردش جاری‌اند و کاوشگر هویگنس در سال ۲۰۰۵ روی آن فرود آمد.'],
  },
  {
    id: 'hyperion', kind: 'moon', tex: 'dark', tint: 0xa08a78, radius: 11, name: 'هایپریون', sub: 'قمر اسفنجی و بی‌قاعده',
    fact: 'هایپریون شکلی نامنظم و اسفنج‌مانند دارد و چرخش آن آشفته است؛ دهانه‌های عمیقش نور خورشید را در خود حبس می‌کنند.',
    facts: ['شکلی نامنظم و اسفنج‌مانند با تخلخل بالا دارد؛ چگالی‌اش نزدیک نصف یخ آب است.', 'چرخش آشفته‌اش باعث می‌شود در هر مدار جهت محورش تغییر کند و در قفل مداری با کیوان نباشد.', 'دهانه‌های عمیقش نور خورشید را در کف خود حبس می‌کنند و بخش‌هایی از سطحش روشن می‌ماند.'],
  },
  {
    id: 'iapetus', kind: 'moon', tex: 'twoTone', tint: 0xffffff, radius: 19, name: 'یاپتوس', sub: 'قمر دورنگ با دو نیمهٔ روشن و تیره',
    fact: 'یاپتوس دو چهره دارد: یک نیمه‌اش برفی و روشن و نیمهٔ دیگرش به اندازهٔ زغال تیره است؛ این تفاوت شگفت‌انگیز یکی از رازهای معروف کیوان است.',
    facts: ['قطر حدود ۱٬۴۷۰ کیلومتر دارد و دو نیمهٔ روشن و تیره دارد: یک نیمه برفی و نیمهٔ دیگر به اندازهٔ زغال تیره است.', 'غبار تیره‌ای که از قمر فیبی می‌آید نیمهٔ پیش‌روی آن را رنگ کرده است.', 'رشته‌کوه استوایی غیرعادی دارد و در مداری مایل نسبت به استوا دور کیوان می‌گردد.'],
  },
  {
    id: 'phoebe', kind: 'moon', tex: 'dark', tint: 0x8f8378, radius: 12, name: 'فیبی', sub: 'قمر تاریک و باستانی',
    fact: 'فیبی در جهت مخالف بیشتر قمرهای کیوان می‌گردد و به احتمال زیاد سیارکی اسیرشده از کمربند کویپر است؛ سطحی بسیار تیره و پرحفره دارد.',
    facts: ['قطر حدود ۲۱۳ کیلومتر دارد و سطحی بسیار تیره و پرحفره دارد.', 'برخلاف بیشتر قمرهای کیوان در جهت مخالف می‌گردد و احتمالاً سیارکی از کمربند کویپر است که به دام کیوان افتاده.', 'غبارش نیمهٔ تیرهٔ یاپتوس را رنگ کرده و حلقهٔ بزرگ و کم‌نور «حلقهٔ فیبی» را ساخته است.'],
  },
  {
    id: 'cassini', kind: 'probe', radius: 6, name: 'کاوشگر کاسینی', sub: 'کاوشگر افسانه‌ای کیوان (۱۹۹۷–۲۰۱۷)',
    fact: 'کاوشگر کاسینی-هویگنس بیش از ۱۳ سال دور کیوان چرخید، ۲۹۴ دور مدار زد و در پایان مأموریت در جو کیوان سقوط کرد تا ماهیت قمرها آسیب نبیند.',
    facts: ['کاوشگر کاسینی-هویگنس از ۱۹۹۷ تا ۲۰۱۷ مأموریت داشت و بیش از ۱۳ سال دور کیوان چرخید.', '۲۹۴ دور مدار زد، کاوشگر هویگنس را روی تیتان فرود آورد و فواره‌های آب انسلادوس را کشف کرد.', 'در سپتامبر ۲۰۱۷ در جو کیوان سقوط کرد تا قمرهای کیوان هرگز با میکروب‌های زمینی آلوده نشوند.'],
  },
  {
    id: 'halley', kind: 'comet', radius: 12, name: 'دنباله‌دار یخی', sub: 'گوی یخی با دنبالهٔ درخشان',
    fact: 'دنباله‌دارها بقایای یخی و سنگی شکل‌گیری منظومهٔ شمسی‌اند؛ نزدیک خورشید یخ‌هایشان تصعید می‌شود و دنبالهٔ غبار و گاز می‌سازند که همیشه در جهت مخالف خورشید کشیده می‌شود.',
    facts: ['هستهٔ یک دنباله‌دار توده‌ای از یخ، غبار و ترکیبات آلی است و قطرش معمولاً از چند کیلومتر بیشتر نیست.', 'با نزدیک‌شدن به خورشید یخ‌هایش تصعید می‌شود و دنبالهٔ غبار و یون می‌سازد که همیشه در جهت مخالف خورشید کشیده می‌شود.', 'ذرات به‌جامانده از دنباله‌دارها منشأ بارش‌های شهابی‌اند؛ دنباله‌دار هالی مادر دو بارش معروف است.'],
  },
  {
    id: 'voyager', kind: 'probe', radius: 5, name: 'کاوشگر وویجر', sub: 'پیام‌آور میان‌ستاره‌ای',
    fact: 'وویجرها در دههٔ ۱۹۷۰ به فضا رفتند و پس از دیدار با سیارات بزرگ، از مرز منظومهٔ شمسی گذشتند؛ صفحهٔ طلایی وویجر پیامی از زمین و موسیقی انسان‌ها را با خود دارد.',
    facts: ['وویجر ۱ و ۲ در سال ۱۹۷۷ به فضا رفتند و نخستین عکس‌های نزدیک از سیارات غول‌آسا را گرفتند.', 'وویجر ۲ تنها کاوشگری است که از اورانوس و نپتون دیدار کرده و هنوز در فضای میان‌ستاره‌ای پیش می‌رود.', 'صفحهٔ طلایی وویجر پیامی از زمین، اطلاعات علمی و موسیقی انسان‌ها را با خود دارد.'],
  },
];
const PROC_NAMES = ['قمر یخی ناشناخته', 'سیارک سرگردان', 'دنباله‌دار باستانی', 'کاوشگر گمشده', 'صخرهٔ کیهانی', 'ماه کوچک کیوان'];
const PROC_TEX = ['rock', 'ice', 'dark', 'twoTone'];

function proceduralSpec(k) {
  const rr = mulberry32(8800 + k * 53);
  const n = k - BODY_CATALOG.length + 1;
  const variant = k % 4;
  if (variant === 0) {
    return {
      id: `proc-moon-${k}`, kind: 'moon', tex: PROC_TEX[Math.floor(rr() * 4)], tint: 0xd8d6d2, radius: 12 + rr() * 14,
      name: `قمر یخی ${toFaSimple(n)}`, sub: 'قمر ناشناختهٔ بیرون مدار تیتان',
      fact: 'این قمر کوچک یخی در مدارهای بیرونی کیوان جای دارد و در مسیر سفرهای فضایی، پیکره‌ای آرام و پرحفره دارد.',
    };
  }
  if (variant === 1) {
    return {
      id: `proc-comet-${k}`, kind: 'comet', radius: 9 + rr() * 6,
      name: `دنباله‌دار ${toFaSimple(n)}`, sub: 'دنباله‌دار یخی در حال عبور',
      fact: 'دنباله‌دارها گوی‌های یخی به‌جامانده از آغاز منظومهٔ شمسی‌اند که با نزدیک‌شدن به خورشید، دنباله‌ای از گاز و غبار می‌سازند.',
    };
  }
  if (variant === 2) {
    return {
      id: `proc-probe-${k}`, kind: 'probe', radius: 5 + rr() * 2,
      name: `کاوشگر گمشده ${toFaSimple(n)}`, sub: 'سفینهٔ بی‌سرنشین قدیمی',
      fact: 'کاوشگرهای رباتیک سال‌ها در مدار سیارات می‌گردند و با انرژی خورشیدی یا هسته‌ای داده می‌فرستند؛ برخی پس از پایان مأموریت در فضا سرگردان می‌مانند.',
    };
  }
  return {
    id: `proc-rock-${k}`, kind: 'moon', tex: 'dark', tint: 0xa2917f, radius: 10 + rr() * 8,
    name: `سیارک سرگردان ${toFaSimple(n)}`, sub: 'صخرهٔ آسمانی در مدار کیوان',
    fact: 'سیارک‌ها و صخره‌های کوچک بسیاری در مدار سیارات غول‌آسا گرفتار می‌شوند و گاهی به قمرهای کوچک تبدیل می‌شوند.',
  };
}
function toFaSimple(n) {
  const fa = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(n).replace(/\d/g, (d) => fa[+d]);
}

/* ============================================================
   ساخت صحنه
============================================================ */
export function createSaturnScene(container, callbacks = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, container.clientWidth / Math.max(1, container.clientHeight), 0.1, 3200);
  const renderer = createRenderer(container);
  const { composer, bloom, fxPass } = createComposer(renderer, scene, camera, {
    strength: 0.46,
    radius: 0.52,
    threshold: 0.84,
    vignette: 0.26,
    grain: 0.02,
    chroma: 0.0009,
  });

  const glowTex = makeGlowTexture(128);
  const haloTex = makeHaloTexture(256);
  const dotTex = makeDotTexture(32);
  const env = makeEnvironment(renderer, {
    top: '#060a20',
    horizon: '#c2a070',
    bottom: '#1a1420',
    sun: '#fff1d4',
  });

  /* ---------- خورشید و آسمان ---------- */
  const sunDir = new THREE.Vector3(0.78, 0.3, 0.55).normalize();
  const sunAz = Math.atan2(sunDir.z, sunDir.x);
  const skyUniforms = { uSunDir: { value: sunDir }, uDayK: { value: 1 } };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uDayK;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float up = clamp(d.y, -0.4, 1.0);
        vec3 col = mix(vec3(0.006, 0.009, 0.024), vec3(0.002, 0.003, 0.01), smoothstep(0.0, 0.7, up));
        // نوار کهکشانی کم‌رنگ
        float mw = exp(-pow((d.y - 0.22 * sin(atan(d.z, d.x) * 1.0 + 0.6)) / 0.2, 2.0));
        col += vec3(0.028, 0.03, 0.06) * mw * 0.7;
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.6, 0.28) * pow(sd, 5.0) * (0.08 + 0.1 * uDayK);
        col += vec3(1.0, 0.74, 0.45) * pow(sd, 42.0) * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1800, 40, 24), skyMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const field = createStarfield({ count: 3200, rMin: 700, rMax: 1500, size: 2.5, opacity: 0.95, seed: 71 });
  field.material.fog = false;
  scene.add(field.points);
  const milky = createMilkyWay({ count: 3000, rMin: 760, rMax: 1550, size: 2.0, opacity: 0.6, seed: 79, tilt: [1.05, 0.3, 0.5] });
  milky.material.fog = false;
  scene.add(milky.group);
  const nebula = createNebula({
    textures: { halo: haloTex },
    seed: 41,
    radius: 1300,
    configs: [
      { color: 0x4b4fd6, scale: 760, opacity: 0.075, pos: [-620, 320, 500] },
      { color: 0x1f8cc4, scale: 660, opacity: 0.06, pos: [700, 190, 420] },
      { color: 0xa03d8f, scale: 560, opacity: 0.05, pos: [160, 560, -700] },
    ],
  });
  scene.add(nebula);

  const sunGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0xffd9a0, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunGlow.scale.setScalar(170);
  sunGlow.position.copy(sunDir).multiplyScalar(1500);
  scene.add(sunGlow);
  const sunCore = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6df, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  sunCore.scale.setScalar(50);
  sunCore.position.copy(sunDir).multiplyScalar(1490);
  scene.add(sunCore);

  /* ---------- نورها ---------- */
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 3.0);
  sunLight.position.copy(sunDir).multiplyScalar(420);
  scene.add(sunLight);
  const hemi = new THREE.HemisphereLight(0x8fb0ff, 0x241a14, 0.55);
  scene.add(hemi);
  const shipLight = new THREE.PointLight(0xffe0b0, 2.0, 34, 1.6);
  scene.add(shipLight);

  /* ---------- کیوان با شیدر واقع‌گرایانه ---------- */
  const saturnGroup = new THREE.Group();
  saturnGroup.rotation.x = 0.1;
  saturnGroup.rotation.z = 0.18;
  scene.add(saturnGroup);

  const saturnTex = makeSaturnAlbedo();
  const saturnMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: saturnTex },
      uSunDir: { value: sunDir },
      uSunLocal: { value: new THREE.Vector3(0, 1, 0) },
      uRingInner: { value: RING_INNER },
      uRingOuter: { value: RING_OUTER },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunLocal;
      uniform float uRingInner;
      uniform float uRingOuter;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, L);
        float day = smoothstep(-0.1, 0.3, ndl);
        vec3 base = texture2D(uMap, vUv).rgb;
        // سایهٔ حلقه‌ها روی ابرهای کیوان
        float shadow = 0.0;
        float ly = uSunLocal.y;
        if (abs(ly) > 0.002) {
          float t = -vLocalPos.y / ly;
          if (t > 0.0) {
            vec3 hit = vLocalPos + uSunLocal * t;
            float rad = length(hit.xz);
            if (rad > uRingInner && rad < uRingOuter) {
              float bands = 0.5 + 0.3 * sin(rad * 0.21) + 0.2 * sin(rad * 0.63 + 1.4);
              float gap = smoothstep(148.0, 156.0, rad) * (1.0 - smoothstep(166.0, 176.0, rad));
              shadow = clamp(bands, 0.0, 1.0) * (1.0 - gap * 0.94) * 0.86;
            }
          }
        }
        float mu = clamp(dot(N, V), 0.0, 1.0);
        float limb = 0.58 + 0.42 * pow(mu, 0.42);
        float direct = day * max(ndl, 0.0) * (1.0 - shadow);
        vec3 col = base * (0.06 + direct * 1.55) * limb;
        // پراکندگی گرما در لبه
        float rim = pow(1.0 - mu, 3.0);
        col += vec3(1.0, 0.7, 0.4) * rim * (0.18 + day * 0.42) * 0.6;
        // بازتاب گرم حلقه‌ها روی نیمهٔ شب
        col += base * vec3(0.55, 0.38, 0.22) * (1.0 - day) * 0.16;
        float dn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        col += (dn - 0.5) * 0.012;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const saturnMesh = new THREE.Mesh(new THREE.SphereGeometry(SATURN_R, 96, 64), saturnMat);
  saturnGroup.add(saturnMesh);
  const saturnAtmo = new THREE.Mesh(new THREE.SphereGeometry(SATURN_R * 1.035, 64, 40), createAtmosphereMaterial(0xf0d2a0, 2.6, 1.15));
  saturnAtmo.material.uniforms.uSunDir.value.copy(sunDir);
  saturnGroup.add(saturnAtmo);
  const saturnHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: haloTex, color: 0xffd9a0, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  saturnHalo.scale.setScalar(178);
  saturnGroup.add(saturnHalo);

  /* ---------- حلقه‌ها با سایهٔ سیاره و شیدر شعاعی ---------- */
  const ringTex = makeRingTextures();
  const makeRingMat = (opacity) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      premultipliedAlpha: false,
      uniforms: {
        uColor: { value: ringTex.colorTex },
        uDensity: { value: ringTex.densTex },
        uSunDir: { value: sunDir },
        uPlanetCenter: { value: new THREE.Vector3(0, 0, 0) },
        uPlanetR: { value: SATURN_R },
        uOpacity: { value: opacity },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uColor;
        uniform sampler2D uDensity;
        uniform vec3 uSunDir;
        uniform vec3 uPlanetCenter;
        uniform float uPlanetR;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vec3 col = texture2D(uColor, vec2(vUv.x, 0.5)).rgb;
          float dens = texture2D(uDensity, vec2(vUv.x, 0.5)).r;
          if (dens < 0.012) discard;
          // سایهٔ سیاره روی حلقه‌ها
          vec3 rel = vWorldPos - uPlanetCenter;
          float along = dot(rel, uSunDir);
          float shadow = 0.0;
          if (along < 0.0) {
            float perp = length(rel - uSunDir * along);
            shadow = 1.0 - smoothstep(uPlanetR * 0.93, uPlanetR * 1.1, perp);
          }
          float lit = 1.0 - shadow * 0.88;
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fwd = pow(max(dot(-V, uSunDir), 0.0), 4.0);
          col *= 0.52 + 0.48 * lit;
          col *= 1.0 + fwd * 0.55 * lit;
          col = mix(col * vec3(0.68, 0.76, 1.0), col, lit);
          gl_FragColor = vec4(col, dens * uOpacity);
        }
      `,
    });
  const ringUniformMats = [];
  const ringMesh = new THREE.Mesh(makeRadialRingGeometry(RING_INNER, RING_OUTER, 256), makeRingMat(0.96));
  ringMesh.renderOrder = 1;
  saturnGroup.add(ringMesh);
  ringUniformMats.push(ringMesh.material);

  // ذرات و تکه‌های یخ در حلقه‌ها
  const ringGroup = new THREE.Group();
  saturnGroup.add(ringGroup);
  {
    const count = 6800;
    const rand = mulberry32(555);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      let r = RING_INNER + 2 + Math.pow(rand(), 0.85) * (RING_OUTER - RING_INNER - 4);
      // شکاف کاسینی
      if (r > 150 && r < 164) r = r < 157 ? 148 - rand() * 2 : 166 + rand() * 2;
      const a = rand() * TAU;
      const y = (rand() - 0.5) * (r < 100 ? 0.5 : 1.6);
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;
      const tone = 0.62 + rand() * 0.38;
      const warm = rand();
      col[i * 3] = tone * (warm > 0.4 ? 1.0 : 0.86);
      col[i * 3 + 1] = tone * 0.92;
      col[i * 3 + 2] = tone * (warm > 0.7 ? 0.82 : 1.0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.36,
      map: dotTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      sizeAttenuation: true,
      alphaTest: 0.02,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(geo, mat);
    dust.frustumCulled = false;
    ringGroup.add(dust);
  }
  {
    const rand = mulberry32(808);
    const n = 120;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.6, metalness: 0.08, flatShading: true, envMap: env, envMapIntensity: 0.4 });
    const chunks = new THREE.InstancedMesh(geo, mat, n);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      let r = RING_INNER + 4 + rand() * (RING_OUTER - RING_INNER - 10);
      if (r > 150 && r < 164) r = 144 + rand() * 4;
      const a = rand() * TAU;
      const size = 0.25 + Math.pow(rand(), 2.2) * 1.7;
      p.set(Math.cos(a) * r, (rand() - 0.5) * 2.4, Math.sin(a) * r);
      e.set(rand() * 6, rand() * 6, rand() * 6);
      q.setFromEuler(e);
      s.set(size, size * (0.6 + rand() * 0.5), size);
      m4.compose(p, q, s);
      chunks.setMatrixAt(i, m4);
    }
    chunks.instanceMatrix.needsUpdate = true;
    ringGroup.add(chunks);
  }

  // قمرهای کوچک دوردست (تزئینی)
  const farMoons = [];
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xbfc6d4, roughness: 0.95, metalness: 0.02 });
    [
      { r: 2.2, d: 280, sp: 0.07, ph: 0.5, tilt: 0.15 },
      { r: 1.5, d: 330, sp: 0.05, ph: 2.4, tilt: -0.1 },
    ].forEach((m) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(m.r, 16, 12), mat);
      saturnGroup.add(mesh);
      farMoons.push({ ...m, mesh });
    });
  }

  /* ---------- سفینه ---------- */
  // بافت پنل بدنهٔ سفینه
  const shipHullTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const rr = mulberry32(88);
    g.fillStyle = '#e8ecf4';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      const v = rr() > 0.5 ? 255 : 150;
      g.fillStyle = `rgba(${v},${v},${v + 6 > 255 ? 255 : v + 6},${0.04 + rr() * 0.05})`;
      g.fillRect(rr() * 256, rr() * 256, 10 + rr() * 40, 1 + rr() * 2);
    }
    g.strokeStyle = 'rgba(86,98,124,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const q = i * 64;
      g.beginPath();
      g.moveTo(0, q);
      g.lineTo(256, q);
      g.moveTo(q, 0);
      g.lineTo(q, 256);
      g.stroke();
    }
    g.fillStyle = 'rgba(224,150,40,0.75)';
    g.fillRect(0, 176, 256, 10);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  })();
  const ship = new THREE.Group();
  scene.add(ship);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: shipHullTex, roughness: 0.32, metalness: 0.58, envMap: env, envMapIntensity: 1.1 });
  const hullDark = new THREE.MeshStandardMaterial({ color: 0x1a2133, roughness: 0.4, metalness: 0.64, envMap: env, envMapIntensity: 0.85 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: 0xe0aa3a, roughness: 0.26, metalness: 0.9, emissive: 0x5a3c08, emissiveIntensity: 0.35, envMap: env, envMapIntensity: 1.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a2030, roughness: 0.06, metalness: 0.75, emissive: 0x2f9fd0, emissiveIntensity: 0.55, envMap: env, envMapIntensity: 1.7 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x2a3348, roughness: 0.36, metalness: 0.75, envMap: env, envMapIntensity: 0.85 });
  const wingLights = [];
  {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.3, 18), hullMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0, 1.55);
    ship.add(nose);
    const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 16), hullMat);
    fuse.scale.set(0.92, 0.62, 2.0);
    fuse.position.set(0, 0, 0.1);
    ship.add(fuse);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), glassMat);
    glass.scale.set(0.82, 0.62, 1.5);
    glass.position.set(0, 0.32, 0.55);
    ship.add(glass);
    [-1, 1].forEach((sgn) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 1.05), hullMat);
      wing.position.set(sgn * 1.28, -0.02, -0.5);
      wing.rotation.y = sgn * 0.34;
      wing.rotation.z = sgn * 0.08;
      ship.add(wing);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.035, 0.18), goldTrim);
      stripe.position.set(sgn * 1.3, 0.045, -0.42);
      stripe.rotation.y = sgn * 0.34;
      stripe.rotation.z = sgn * 0.08;
      ship.add(stripe);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.62), hullDark);
      tip.position.set(sgn * 2.32, 0.16, -0.72);
      tip.rotation.z = sgn * -0.25;
      ship.add(tip);
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 1.0, 16), engineMat);
      engine.rotation.x = Math.PI / 2;
      engine.position.set(sgn * 0.58, -0.05, -1.35);
      ship.add(engine);
      const nozzleGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 18),
        new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
      );
      nozzleGlow.position.set(sgn * 0.58, -0.05, -1.86);
      nozzleGlow.rotation.y = Math.PI;
      ship.add(nozzleGlow);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.1), hullDark);
      pod.position.set(sgn * 1.46, -0.17, -0.22);
      pod.rotation.y = sgn * 0.2;
      ship.add(pod);
      const podRing = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.14), goldTrim);
      podRing.position.set(sgn * 1.52, -0.17, 0.12);
      podRing.rotation.y = sgn * 0.2;
      ship.add(podRing);
      const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: sgn < 0 ? 0xff5a6a : 0x6dff9a }));
      tipLight.position.set(sgn * 2.36, 0.24, -0.76);
      ship.add(tipLight);
      wingLights.push(tipLight);
    });
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.85), hullDark);
    fin.position.set(0, 0.55, -0.75);
    fin.rotation.x = 0.32;
    ship.add(fin);
    const finTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.7), goldTrim);
    finTrim.position.set(0, 0.96, -0.86);
    finTrim.rotation.x = 0.32;
    ship.add(finTrim);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 1.0), hullDark);
    canopy.position.set(0, -0.26, 0.1);
    ship.add(canopy);
    const noseAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.72, 6), hullDark);
    noseAntenna.position.set(0, 0.3, 2.0);
    noseAntenna.rotation.x = -0.55;
    ship.add(noseAntenna);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldTrim);
    antennaTip.position.set(0, 0.49, 2.3);
    ship.add(antennaTip);
    // چراغ کابین
    const cockpitGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x6fd6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    cockpitGlow.position.set(0, 0.42, 0.55);
    cockpitGlow.scale.setScalar(1.5);
    ship.add(cockpitGlow);
  }
  ship.scale.setScalar(1.42);

  const flames = [];
  [-0.58, 0.58].forEach((x) => {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.27, 2.6, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x6fd6ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, -0.05, -3.15);
    ship.add(flame);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0x7fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(x, -0.05, -2.1);
    glow.scale.setScalar(2.2);
    ship.add(glow);
    flames.push({ flame, glow });
  });

  /* ---------- ذرات ---------- */
  const trailCyan = makeParticleSystem(scene, { count: 260, color: 0x7fe8ff, additive: true, alphaScale: 0.85, pointScale: 125, gravity: 0 });
  const trailGold = makeParticleSystem(scene, { count: 170, color: 0xffc46b, additive: true, alphaScale: 0.9, pointScale: 125, gravity: 0 });
  const sparksGold = makeParticleSystem(scene, { count: 200, color: 0xffd166, additive: true, alphaScale: 1, pointScale: 145, gravity: 2.2 });
  const iceSparks = makeParticleSystem(scene, { count: 190, color: 0xbfe8ff, additive: true, alphaScale: 1, pointScale: 145, gravity: 3.0 });
  const cometDust = makeParticleSystem(scene, { count: 220, color: 0xaee6ff, additive: true, alphaScale: 0.75, pointScale: 130, gravity: 0 });

  /* ---------- هندسه و مواد مشترک اجرام ---------- */
  const sphereGeo = new THREE.SphereGeometry(1, 44, 30);
  const icoGeo = new THREE.IcosahedronGeometry(1, 1);
  const orbGeo = new THREE.OctahedronGeometry(0.62, 0);
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x6a4408, emissive: 0xffc14d, emissiveIntensity: 1.85, roughness: 0.28, metalness: 0.3, envMap: env, envMapIntensity: 0.7 });
  const astGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const rand = mulberry32(4242);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.8 + rand() * 0.4;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  })();
  const astMat = new THREE.MeshStandardMaterial({ color: 0xb4aa9c, roughness: 0.9, metalness: 0.06, flatShading: true, envMap: env, envMapIntensity: 0.4 });
  const gateGeo = new THREE.TorusGeometry(5.4, 0.32, 10, 64);
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x0c3348, emissive: 0x2fd4ff, emissiveIntensity: 1.85, roughness: 0.3, metalness: 0.35 });
  const moonTexCache = {};
  function moonTex(kind) {
    if (!moonTexCache[kind]) moonTexCache[kind] = makeMoonTexture(kind);
    return moonTexCache[kind];
  }
  // مواد مشترک مدل کاوشگر
  const probeGold = new THREE.MeshStandardMaterial({ color: 0xd6a544, roughness: 0.4, metalness: 0.75, envMap: env, envMapIntensity: 1.1 });
  const probeWhite = new THREE.MeshStandardMaterial({ color: 0xe6ecf4, roughness: 0.5, metalness: 0.3, envMap: env, envMapIntensity: 0.8 });
  const probeBlue = new THREE.MeshStandardMaterial({ color: 0x16306a, roughness: 0.25, metalness: 0.7, emissive: 0x0a1a40, emissiveIntensity: 0.3 });
  const probeDark = new THREE.MeshStandardMaterial({ color: 0x222a3c, roughness: 0.5, metalness: 0.6 });

  /* ---------- وضعیت ---------- */
  const state = {
    time: 0,
    running: false,
    dead: false,
    s: 0,
    prevS: 0,
    speed: 36,
    ox: 0,
    oy: 0,
    vx: 0,
    vy: 0,
    energy: 1,
    boosting: false,
    shields: 3,
    chain: 1,
    comboTimer: 0,
    maxChain: 1,
    invuln: 0,
    dayK: 1,
    score: 0,
    orbsTaken: 0,
    gatesPassed: 0,
    landmarksPassed: 0,
    shake: 0,
    texTime: 0,
    seed: 1,
  };
  const input = { lateral: 0, vertical: 0, boost: false };

  // دوربین آزاد (چرخش با کشیدن)
  const cam = {
    yaw: CAM_DEFAULT_YAW,
    wantYaw: CAM_DEFAULT_YAW,
    pitch: CAM_DEFAULT_PITCH,
    wantPitch: CAM_DEFAULT_PITCH,
    dist: 20,
    wantDist: 20,
    dragging: false,
    lastX: 0,
    lastY: 0,
    releaseAt: -10,
  };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const uTmp = new THREE.Vector3();
  const fTmp = new THREE.Vector3();
  const shipPos = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const qYaw = new THREE.Quaternion();
  const qPitch = new THREE.Quaternion();
  const qBank = new THREE.Quaternion();
  const invQ = new THREE.Quaternion();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const worldUp = new THREE.Vector3(0, 1, 0);
  const freshWorld = new THREE.Vector3(0, 0, 0);

  // مسیر مارپیچ بی‌پایان: با پیشروی، مدار آرام‌آرام از حلقه‌ها و کیوان دورتر می‌شود تا هیچ دو جرمی روی هم نیفتند
  function pathRadius(s) {
    return R_ORBIT + s * SPIRAL_K;
  }
  function pathPos(s, ox, oy, out = new THREE.Vector3()) {
    const th = s / R_ORBIT;
    const c = Math.cos(th);
    const sn = Math.sin(th);
    const rr = pathRadius(s) - ox;
    return out.set(c * rr, BASE_Y + oy, sn * rr);
  }
  function pathBasis(s, uOut, fOut) {
    const th = s / R_ORBIT;
    const c = Math.cos(th);
    const sn = Math.sin(th);
    uOut.set(c, 0, sn);
    const r = pathRadius(s);
    let fx = -sn * (r / R_ORBIT) + c * SPIRAL_K;
    let fz = c * (r / R_ORBIT) + sn * SPIRAL_K;
    const fl = Math.hypot(fx, fz) || 1;
    fOut.set(fx / fl, 0, fz / fl);
  }

  /* ---------- اجرام، بخش‌ها و مدیریت بی‌نهایت ---------- */
  const segmentRoot = new THREE.Group();
  scene.add(segmentRoot);
  const landmarkRoot = new THREE.Group();
  scene.add(landmarkRoot);
  const segments = new Map();
  const landmarksActive = new Map();
  const passedLandmarks = new Set();
  const nearLandmarks = new Set();
  const orbs = [];
  const asteroids = [];
  const gates = [];
  const landmarkList = []; // برای هدف‌یابی: { spec, obj }
  let maxAsteroidR = 0;

  function createProbeModel() {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 1.8, 12), probeGold);
    grp.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.13, 8, 20), probeDark);
    ring.rotation.x = Math.PI / 2;
    grp.add(ring);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 10, 0, TAU, 0, Math.PI / 2), probeWhite);
    dish.position.set(0, 1.4, 0);
    dish.rotation.x = 2.3;
    grp.add(dish);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 8), probeDark);
    mast.position.set(0, 0.9, 0);
    grp.add(mast);
    [-1, 1].forEach((sgn) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.9), probeBlue);
      panel.position.set(sgn * 1.8, -0.25 + (sgn > 0 ? 0.35 : 0), 0);
      panel.rotation.z = sgn * 0.25;
      grp.add(panel);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), probeDark);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(sgn * 1.05, -0.1, 0);
      grp.add(arm);
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), probeDark);
    stem.position.set(0.4, -1.2, 0.3);
    stem.rotation.z = 0.35;
    grp.add(stem);
    // آنتن و بشقاب اهلی
    const ant = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 12, 1, true), probeDark);
    ant.position.set(0, -1.1, 0);
    ant.rotation.x = Math.PI;
    grp.add(ant);
    // چراغ چشمک‌زن
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff6b7a }));
    light.position.set(-1.2, 0.7, 0.6);
    grp.add(light);
    grp.scale.setScalar(1.5);
    return grp;
  }

  function createLandmarkGroup(spec) {
    const grp = new THREE.Group();
    if (spec.kind === 'moon') {
      const mtex = moonTex(spec.tex || 'rock');
      const mat = new THREE.MeshStandardMaterial({ map: mtex, bumpMap: mtex, bumpScale: 0.55, color: spec.tint || 0xffffff, roughness: 0.95, metalness: 0.02, envMap: env, envMapIntensity: 0.15 });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.scale.setScalar(spec.radius);
      mesh.rotation.z = 0.25;
      grp.add(mesh);
      if (spec.atmo) {
        const atmo = new THREE.Mesh(new THREE.SphereGeometry(spec.radius * 1.07, 36, 24), createAtmosphereMaterial(spec.atmo, 2.4, 1.3));
        atmo.material.uniforms.uSunDir.value.copy(sunDir);
        grp.add(atmo);
      }
      if (spec.fx === 'geysers') {
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.4;
          const plume = new THREE.Mesh(
            new THREE.ConeGeometry(spec.radius * 0.08, spec.radius * 1.5, 8, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
          );
          plume.position.set(Math.cos(a) * spec.radius * 0.4, -spec.radius * 1.18, Math.sin(a) * spec.radius * 0.4);
          plume.rotation.set(Math.sin(a) * 0.25, 0, Math.cos(a) * -0.25);
          plume.rotation.x += Math.PI;
          grp.add(plume);
        }
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: glowTex, color: 0x9fe4ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        halo.scale.setScalar(spec.radius * 4.2);
        grp.add(halo);
      }
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: haloTex, color: spec.atmo || 0xcfe4ff, transparent: true, opacity: spec.atmo ? 0.25 : 0.12, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.scale.setScalar(spec.radius * (spec.atmo ? 4.6 : 3.2));
      grp.add(halo);
    } else if (spec.kind === 'probe') {
      const model = createProbeModel();
      model.scale.setScalar((spec.radius || 5) / 5);
      grp.add(model);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: 0xffe0a0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.scale.setScalar((spec.radius || 5) * 2.4);
      grp.add(halo);
    } else if (spec.kind === 'comet') {
      const R = spec.radius || 12;
      const nucleus = new THREE.Mesh(icoGeo, new THREE.MeshStandardMaterial({ color: 0x8fb4cc, roughness: 0.8, emissive: 0x1b4a66, emissiveIntensity: 0.5, flatShading: true }));
      nucleus.scale.set(R * 0.55, R * 0.45, R * 0.65);
      grp.add(nucleus);
      const coma = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: 0x8fe6ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      coma.scale.setScalar(R * 3.2);
      grp.add(coma);
      // دنباله در خلاف جهت خورشید
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(R * 0.75, R * 8.5, 14, 1, true),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color(0x9fe8ff) } },
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
          fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float a = (1.0 - vUv.y) * smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.6, vUv.x); gl_FragColor = vec4(uColor, a * 0.25); }`,
        })
      );
      tail.rotation.x = Math.PI / 2;
      tail.position.set(0, 0, -R * 4.3);
      grp.add(tail);
      // دنباله را همیشه به سمت مخالف خورشید بگیر
      grp.userData.tail = { tail, coma, nucleus };
    } else if (spec.kind === 'asteroid') {
      const mesh = new THREE.Mesh(astGeo, astMat);
      mesh.scale.setScalar(spec.radius * 0.7);
      grp.add(mesh);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: 0xffca80, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.scale.setScalar(spec.radius * 2.2);
      grp.add(halo);
    }
    return grp;
  }

  function landmarkSpec(k) {
    const base = k < BODY_CATALOG.length ? BODY_CATALOG[k] : proceduralSpec(k);
    const rand = mulberry32(5100 + k * 97);
    const s = LANDMARK_FIRST + k * LANDMARK_SPACING;
    const radius = base.radius || 12;
    const side = rand() > 0.5 ? 1 : -1;
    const ox = side * (radius * 0.8 + 8 + rand() * 15);
    let oy = 3 + rand() * 18;
    if (base.oy !== undefined) oy = base.oy;
    const passR = base.kind === 'moon' ? radius * 1.05 + 34 : radius + 26;
    return { ...base, k, s, ox, oy, radius, passR };
  }

  function syncLandmarks() {
    const cur = state.s;
    const minK = Math.max(0, Math.floor((cur - 420 - LANDMARK_FIRST) / LANDMARK_SPACING));
    const maxK = Math.floor((cur + 1900 - LANDMARK_FIRST) / LANDMARK_SPACING);
    // حذف اجرام دور
    for (const [k, entry] of landmarksActive) {
      if (k < minK || k > maxK) {
        landmarkRoot.remove(entry.group);
        landmarksActive.delete(k);
        const idx = landmarkList.indexOf(entry);
        if (idx >= 0) landmarkList.splice(idx, 1);
      }
    }
    for (let k = minK; k <= maxK; k++) {
      if (landmarksActive.has(k)) continue;
      const spec = landmarkSpec(k);
      const group = createLandmarkGroup(spec);
      const pos = pathPos(spec.s, spec.ox, spec.oy);
      group.position.copy(pos);
      landmarkRoot.add(group);
      const entry = { spec, group, pos, passed: passedLandmarks.has(spec.id) };
      landmarksActive.set(k, entry);
      landmarkList.push(entry);
    }
  }

  function makeProceduralRng(q) {
    return mulberry32((state.seed * 7919 + q * 104729) | 0);
  }

  function createSegment(q) {
    const grp = new THREE.Group();
    const rand = makeProceduralRng(q);
    // غبار ستاره‌ای در مسیر (۵ مهره در هر بخش)
    for (let i = 0; i < 5; i++) {
      const s = q * SEG_LEN + i * 9.2 + rand() * 3;
      const ox = clamp(Math.sin(q * 1.3 + i * 0.95) * 26 + (rand() - 0.5) * 12, -60, 60);
      const oy = 2 + Math.sin(q * 0.8 + i * 1.2) * 9 + rand() * 5;
      const pos = pathPos(s, ox, oy);
      const mesh = new THREE.Mesh(orbGeo, orbMat);
      mesh.position.copy(pos);
      mesh.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      grp.add(mesh);
      orbs.push({ mesh, s, ox, oy, pos, q, taken: false, phase: rand() * 6 });
    }
    // دروازهٔ نورانی گاهی
    if (rand() < 0.2) {
      const s = q * SEG_LEN + 22 + rand() * 10;
      const ox = (rand() * 2 - 1) * 18;
      const oy = 5 + rand() * 15;
      const pos = pathPos(s, ox, oy);
      const mesh = new THREE.Mesh(gateGeo, gateMat);
      mesh.position.copy(pos);
      pathBasis(s, uTmp, fTmp);
      mesh.lookAt(pos.x + fTmp.x, pos.y + fTmp.y, pos.z + fTmp.z);
      grp.add(mesh);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: 0x5fe0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      halo.scale.setScalar(14);
      mesh.add(halo);
      gates.push({ mesh, s, ox, oy, pos, q, taken: false });
    }
    // شهاب‌سنگ‌ها
    const nAst = rand() < 0.58 ? 1 + Math.floor(rand() * 2) : 0;
    for (let i = 0; i < nAst; i++) {
      const s = q * SEG_LEN + 4 + rand() * 42;
      const ox = (rand() * 2 - 1) * 62;
      const oy = -6 + rand() * 36;
      const r = 1.6 + Math.pow(rand(), 1.8) * 2.6;
      const pos = pathPos(s, ox, oy);
      const mesh = new THREE.Mesh(astGeo, astMat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(r);
      mesh.rotation.set(rand() * 6, rand() * 6, rand() * 6);
      grp.add(mesh);
      asteroids.push({ mesh, s, ox, oy, pos, r, q, taken: false, spin: (rand() - 0.5) * 1.2 });
    }
    return grp;
  }

  function syncSegments() {
    const cur = state.s;
    const minQ = Math.floor((cur - 140) / SEG_LEN);
    const maxQ = Math.floor((cur + 1250) / SEG_LEN);
    for (const [q, grp] of segments) {
      if (q < minQ || q > maxQ) {
        segmentRoot.remove(grp);
        segments.delete(q);
        for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].q === q) orbs.splice(i, 1);
        for (let i = gates.length - 1; i >= 0; i--) if (gates[i].q === q) gates.splice(i, 1);
        for (let i = asteroids.length - 1; i >= 0; i--) if (asteroids[i].q === q) asteroids.splice(i, 1);
      }
    }
    for (let q = minQ; q <= maxQ; q++) {
      if (segments.has(q)) continue;
      const grp = createSegment(q);
      segments.set(q, grp);
      segmentRoot.add(grp);
    }
  }

  /* ---------- امتیاز و ضریب ---------- */
  function bumpChain() {
    const s = state;
    if (s.comboTimer > 0) s.chain = Math.min(MAX_CHAIN, s.chain + 1);
    else s.chain = 1;
    s.comboTimer = 4.2;
    if (s.chain > s.maxChain) s.maxChain = s.chain;
  }

  function resetWorld(seed) {
    // پاک‌سازی بخش‌ها و اجرام
    for (const [, grp] of segments) segmentRoot.remove(grp);
    segments.clear();
    for (const [, entry] of landmarksActive) landmarkRoot.remove(entry.group);
    landmarksActive.clear();
    landmarkList.length = 0;
    passedLandmarks.clear();
    nearLandmarks.clear();
    orbs.length = 0;
    asteroids.length = 0;
    gates.length = 0;
    trailCyan.clear();
    trailGold.clear();
    sparksGold.clear();
    iceSparks.clear();
    cometDust.clear();

    const s = state;
    s.seed = seed | 0 || 1;
    s.s = 0;
    s.prevS = 0;
    s.speed = 36;
    s.ox = 0;
    s.oy = 0;
    s.vx = 0;
    s.vy = 0;
    s.energy = 1;
    s.boosting = false;
    s.shields = 3;
    s.chain = 1;
    s.comboTimer = 0;
    s.maxChain = 1;
    s.invuln = 0;
    s.score = 0;
    s.orbsTaken = 0;
    s.gatesPassed = 0;
    s.landmarksPassed = 0;
    s.shake = 0;
    s.dead = false;
    cam.yaw = CAM_DEFAULT_YAW;
    cam.wantYaw = CAM_DEFAULT_YAW;
    cam.pitch = CAM_DEFAULT_PITCH;
    cam.wantPitch = CAM_DEFAULT_PITCH;
    cam.dist = 20;
    cam.wantDist = 20;
    cam.dragging = false;
    cam.releaseAt = -10;

    pathBasis(0, uTmp, fTmp);
    shipPos.set(R_ORBIT, BASE_Y, 0);
    ship.position.copy(shipPos);
    pathBasis(0, uTmp, fTmp);
    const dl = 20;
    const cY = Math.cos(CAM_DEFAULT_YAW);
    const sY = Math.sin(CAM_DEFAULT_YAW);
    const dh = dl * Math.cos(CAM_DEFAULT_PITCH);
    camPos.copy(shipPos).addScaledVector(fTmp, -dh * cY).addScaledVector(uTmp, dh * sY + 2.4);
    camPos.y += 1.8 + dl * Math.sin(CAM_DEFAULT_PITCH) + 1.4;
    camLook.copy(shipPos).addScaledVector(fTmp, 9 * cY).addScaledVector(uTmp, -(9 * sY + 2.2));
    camLook.y += 1.7;

    syncSegments();
    syncLandmarks();
    updateWorld(0);
    updateCamera(0.016);
  }

  /* ---------- به‌روزرسانی سفینه ---------- */
  function updateShip(dt) {
    const st = state;
    const lat = clamp(input.lateral, -1, 1);
    const vert = clamp(input.vertical, -1, 1);
    st.vx = damp(st.vx, lat * 30, 9, dt);
    st.vy = damp(st.vy, vert * 20, 9, dt);
    st.ox = clamp(st.ox + st.vx * dt, -LIM_X, LIM_X);
    st.oy = clamp(st.oy + st.vy * dt, LIM_Y_MIN, LIM_Y_MAX);
    if (st.ox <= -LIM_X && st.vx < 0) st.vx = 0;
    if (st.ox >= LIM_X && st.vx > 0) st.vx = 0;
    if (st.oy <= LIM_Y_MIN && st.vy < 0) st.vy = 0;
    if (st.oy >= LIM_Y_MAX && st.vy > 0) st.vy = 0;

    const wantBoost = input.boost && st.energy > 0.02;
    if (wantBoost) st.energy = Math.max(0, st.energy - dt * 0.2);
    else st.energy = Math.min(1, st.energy + dt * 0.075);
    if (wantBoost && !st.boosting) sounds.boost();
    st.boosting = wantBoost;

    const targetSpeed = wantBoost ? 64 : 36;
    st.speed = damp(st.speed, targetSpeed, 2.4, dt);
    st.prevS = st.s;
    st.s += st.speed * dt;
    if (st.invuln > 0) st.invuln = Math.max(0, st.invuln - dt);
    if (st.shake > 0.002) st.shake = damp(st.shake, 0, 7, dt);
    if (st.comboTimer > 0) {
      st.comboTimer -= dt;
      if (st.comboTimer <= 0) st.chain = 1;
    }
  }

  function updateWorld(dt) {
    const st = state;
    const th = st.s / R_ORBIT;
    pathBasis(st.s, uTmp, fTmp);
    const rr = pathRadius(st.s) - st.ox;
    shipPos.set(uTmp.x * rr, BASE_Y + st.oy, uTmp.z * rr);

    // حرکت نرم سفینه روی ریل مداری
    ship.position.copy(shipPos);
    const bank = clamp(-st.vx * 0.02, -0.62, 0.62);
    const pitch = clamp(-st.vy * 0.026, -0.36, 0.36);
    qYaw.setFromAxisAngle(worldUp, Math.atan2(fTmp.x, fTmp.z));
    qPitch.setFromAxisAngle(X_AXIS, pitch);
    qBank.setFromAxisAngle(Z_AXIS, bank);
    ship.quaternion.copy(qYaw).multiply(qPitch).multiply(qBank);

    // دنبالهٔ موتور
    if (dt > 0 && st.running) {
      for (let side = -1; side <= 1; side += 2) {
        tmpV.set(side * 0.82, -0.07, -2.78).applyQuaternion(ship.quaternion).add(shipPos);
        trailCyan.spawn({
          x: tmpV.x, y: tmpV.y, z: tmpV.z,
          vx: -fTmp.x * st.speed * 0.16 + (Math.random() - 0.5) * 1.4,
          vy: (Math.random() - 0.5) * 1.2,
          vz: -fTmp.z * st.speed * 0.16 + (Math.random() - 0.5) * 1.4,
          life: 0.42 + Math.random() * 0.25,
          size: (st.boosting ? 1.45 : 1.0) + Math.random() * 0.45,
          grow: st.boosting ? -0.55 : -0.5,
          drag: 0.8,
        });
        if (st.boosting) {
          trailGold.spawn({
            x: tmpV.x, y: tmpV.y, z: tmpV.z,
            vx: -fTmp.x * st.speed * 0.22 + (Math.random() - 0.5) * 2.2,
            vy: (Math.random() - 0.5) * 2.0,
            vz: -fTmp.z * st.speed * 0.22 + (Math.random() - 0.5) * 2.2,
            life: 0.32 + Math.random() * 0.2,
            size: 0.95 + Math.random() * 0.4,
            grow: -0.45,
            drag: 1.0,
          });
        }
      }
      for (let i = 0; i < wingLights.length; i++) wingLights[i].scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(st.time * 3.4 + i * Math.PI)));
    }

    // شعله‌های موتور
    const throttleK = 0.72 + clamp((st.speed - 34) / 28, 0, 1) * 0.8;
    flames.forEach(({ flame, glow }, i) => {
      const flick = 0.85 + Math.sin(st.time * 40 + i * 2) * 0.1 + Math.random() * 0.08;
      flame.scale.set(1, 1, throttleK * flick * (st.boosting ? 1.6 : 1));
      flame.material.opacity = 0.7 + Math.random() * 0.25;
      const c = st.boosting ? 0xffc56b : 0x6fd6ff;
      flame.material.color.setHex(c);
      glow.material.color.setHex(st.boosting ? 0xffc56b : 0x7fdcff);
      glow.scale.setScalar((1.9 + throttleK * 0.6) * (st.boosting ? 1.4 : 1));
      glow.material.opacity = 0.65 + Math.random() * 0.2;
    });

    // چرخهٔ روز و شب مداری (سایهٔ کیوان)
    const rel = ((((th - sunAz) % TAU) + TAU) % TAU);
    const sunDot = Math.cos(rel);
    const dayK = smoothstep(-0.16, 0.26, sunDot);
    st.dayK = dayK;
    const dark = 1 - dayK;
    st.texTime = rel / TAU;

    skyUniforms.uDayK.value = dayK;
    sunLight.intensity = 3.0;
    hemi.intensity = 0.07 + 0.22 * dayK + 0.04;
    hemi.color.setHex(0x8fb0ff).lerp(new THREE.Color(0x2a3c78), dark);
    shipLight.intensity = 1.1 + dark * 2.6;
    shipLight.position.copy(shipPos).addScaledVector(fTmp, -2.6).add(tmpV.set(0, 1.3, 0));
    renderer.toneMappingExposure = 0.88 + 0.2 * dayK;
    field.material.uniforms.uOpacity.value = 0.55 + 0.42 * dark;
    milky.material.uniforms.uOpacity.value = 0.36 + 0.3 * dark;
    sunGlow.material.opacity = 0.32 + 0.14 * dayK;
    ringUniformMats.forEach((m) => {
      m.uniforms.uTime.value = st.time;
      m.uniforms.uOpacity.value = 0.84 + 0.14 * dayK;
    });
    // چرخش آرام ابرها و قمرها
    saturnMesh.rotation.y += dt * 0.008;
    ringGroup.rotation.y += dt * 0.003;
    farMoons.forEach((m) => {
      const a = m.ph + st.time * m.sp;
      m.mesh.position.set(Math.cos(a) * m.d, Math.sin(a * 1.3) * 6 + m.tilt * 14, Math.sin(a) * m.d);
    });

    // جهت خورشید در فضای محلی سیاره برای سایهٔ حلقه‌ها
    saturnGroup.updateMatrixWorld();
    saturnMesh.getWorldQuaternion(invQ);
    tmpV.copy(sunDir).applyQuaternion(invQ.invert()).normalize();
    saturnMat.uniforms.uSunLocal.value.copy(tmpV);

    // animate glows / pickups
    const t = st.time;
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (o.taken) continue;
      o.mesh.rotation.y = t * 1.3 + o.phase;
      o.mesh.rotation.x = Math.sin(t * 1.1 + o.phase) * 0.3;
      const k = 1 + Math.sin(t * 3 + o.phase) * 0.12;
      o.mesh.scale.setScalar(k);
    }
    gateMat.emissiveIntensity = 1.8 + Math.sin(t * 4) * 0.4;
    orbMat.emissiveIntensity = 1.7 + Math.sin(t * 5) * 0.35;
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      if (a.taken) continue;
      a.mesh.rotation.x += dt * a.spin;
      a.mesh.rotation.y += dt * a.spin * 0.7;
    }
    // چرخش اجرام و دنبالهٔ دنباله‌دارها
    for (const [, entry] of landmarksActive) {
      const spec = entry.spec;
      if (spec.kind === 'moon') {
        entry.group.children[0].rotation.y += dt * 0.04;
      } else if (spec.kind === 'comet') {
        const td = entry.group.userData.tail;
        if (td) {
          // دنباله خلاف جهت خورشید
          const dirX = entry.pos.x + sunDir.x * 100;
          const dirY = entry.pos.y + sunDir.y * 100;
          const dirZ = entry.pos.z + sunDir.z * 100;
          entry.group.lookAt(dirX, dirY, dirZ);
          td.nucleus.rotation.y += dt * 0.2;
          const k = 1 + Math.sin(t * 2.5 + spec.k) * 0.08;
          td.coma.scale.setScalar(spec.radius * 3.2 * k);
          if (dt > 0 && st.running && Math.abs(spec.s - st.s) < 600 && Math.random() < 0.6) {
            const tailTip = tmpV.copy(entry.pos).addScaledVector(tmpV2.copy(sunDir), -spec.radius * (2 + Math.random() * 5));
            cometDust.spawn({
              x: tailTip.x + (Math.random() - 0.5) * spec.radius,
              y: tailTip.y + (Math.random() - 0.5) * spec.radius,
              z: tailTip.z + (Math.random() - 0.5) * spec.radius,
              vx: sunDir.x * 6, vy: sunDir.y * 6, vz: sunDir.z * 6,
              life: 0.8, size: 0.9, grow: 0.6, drag: 0.4,
            });
          }
        }
      } else if (spec.kind === 'probe') {
        entry.group.rotation.y += dt * 0.25;
      }
    }

    if (st.running && !st.dead) checkEntities();
  }

  function checkEntities() {
    const st = state;
    // مهره‌های غبار
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (o.taken || Math.abs(o.s - st.s) > 14) continue;
      if (shipPos.distanceToSquared(o.pos) < 3.7 * 3.7) {
        o.taken = true;
        o.mesh.visible = false;
        st.orbsTaken += 1;
        bumpChain();
        const gained = 25 * st.chain;
        st.score += gained;
        st.energy = Math.min(1, st.energy + 0.05);
        sounds.orb(st.chain);
        sparksGold.burst({ x: o.pos.x, y: o.pos.y, z: o.pos.z, n: 12, speed: 5, life: 0.5, size: 0.85, grow: 0.7, up: 0.4, spread: 1.4, drag: 1.3 });
        if (callbacks.onOrb) callbacks.onOrb({ gained, chain: st.chain });
      }
    }
    // دروازه‌های نورانی
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.taken) continue;
      if (st.prevS < g.s && st.s >= g.s) {
        const f = (g.s - st.prevS) / Math.max(0.0001, st.s - st.prevS);
        const oxAt = st.ox - st.vx * (1 - f) * 0.016;
        const oyAt = st.oy - st.vy * (1 - f) * 0.016;
        const d = Math.hypot(oxAt - g.ox, oyAt - g.oy);
        if (d <= 5.6) {
          g.taken = true;
          g.mesh.visible = false;
          st.gatesPassed += 1;
          bumpChain();
          const gained = 250 * st.chain;
          st.score += gained;
          st.energy = Math.min(1, st.energy + 0.22);
          st.comboTimer = Math.max(st.comboTimer, 5.5);
          sounds.gate(st.chain);
          sparksGold.burst({ x: g.pos.x, y: g.pos.y, z: g.pos.z, n: 34, speed: 9, life: 0.8, size: 1.05, grow: 0.9, up: 0, spread: 1.4, drag: 1.5 });
          if (callbacks.onGate) callbacks.onGate({ passed: true, chain: st.chain, gained });
        }
      }
      if (!g.taken && st.s > g.s + 30) {
        g.taken = true;
        g.mesh.visible = false;
      }
    }
    // شهاب‌سنگ‌ها
    if (st.invuln <= 0) {
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        if (a.taken || Math.abs(a.s - st.s) > 12) continue;
        const hitR = a.r + 1.7;
        if (shipPos.distanceToSquared(a.pos) < hitR * hitR) {
          a.taken = true;
          a.mesh.visible = false;
          iceSparks.burst({ x: a.pos.x, y: a.pos.y, z: a.pos.z, n: 36, speed: 11, life: 0.85, size: 1.1, grow: 0.85, up: 0, spread: 1.4, drag: 1.2 });
          st.shields = Math.max(0, st.shields - 1);
          st.chain = 1;
          st.comboTimer = 0;
          st.invuln = 1.9;
          st.shake = 1.4;
          st.speed *= 0.72;
          sounds.hit();
          if (st.shields <= 0) {
            st.dead = true;
            sounds.shieldDown();
            if (callbacks.onDestroyed) {
              callbacks.onDestroyed({ score: st.score, s: st.s, shields: 0 });
            }
          } else if (callbacks.onHit) {
            callbacks.onHit({ shieldsLeft: st.shields });
          }
          break;
        }
      }
    }
    // گذر از کنار اجرام مهم (قمرها، کاوشگرها، دنباله‌دارها)
    for (let i = 0; i < landmarkList.length; i++) {
      const entry = landmarkList[i];
      const spec = entry.spec;
      if (entry.passed || passedLandmarks.has(spec.id)) continue;
      const d = shipPos.distanceTo(entry.pos);
      if (d < spec.passR) {
        entry.passed = true;
        passedLandmarks.add(spec.id);
        const near = d < spec.passR * 0.68;
        if (near) nearLandmarks.add(spec.id);
        st.landmarksPassed += 1;
        bumpChain();
        const base = near ? 700 : 350;
        const gained = base * st.chain;
        st.score += gained;
        st.energy = Math.min(1, st.energy + 0.25);
        st.comboTimer = Math.max(st.comboTimer, 5.5);
        sounds.sample();
        sparksGold.burst({ x: shipPos.x, y: shipPos.y, z: shipPos.z, n: near ? 36 : 22, speed: 8, life: 0.8, size: 1.05, grow: 0.9, up: 1, spread: 1.4, drag: 1.2 });
        if (callbacks.onLandmark) {
          callbacks.onLandmark({
            id: spec.id,
            name: spec.name,
            sub: spec.sub,
            fact: spec.fact,
            facts: spec.facts || [],
            near,
            bonus: gained,
            chain: st.chain,
          });
        }
      }
    }
  }

  /* ---------- دوربین ---------- */
  function updateCamera(dt) {
    const st = state;
    // بازگشت آرام دوربین به پشت سفینه بعد از رهاکردن کشیدن
    if (!cam.dragging && st.running && st.time - cam.releaseAt > 2.8) {
      cam.wantYaw = damp(cam.wantYaw, CAM_DEFAULT_YAW, 0.4, dt);
      cam.wantPitch = damp(cam.wantPitch, CAM_DEFAULT_PITCH, 0.4, dt);
    }
    cam.yaw = damp(cam.yaw, cam.wantYaw, 6, dt);
    cam.pitch = damp(cam.pitch, cam.wantPitch, 6, dt);
    cam.dist = damp(cam.dist, cam.wantDist, 6, dt);
    pathBasis(st.s, uTmp, fTmp);
    const dist = cam.dist;
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const h = dist * Math.cos(cam.pitch);
    const desiredX = shipPos.x - fTmp.x * h * cosY + uTmp.x * (h * sinY + 2.4);
    const desiredZ = shipPos.z - fTmp.z * h * cosY + uTmp.z * (h * sinY + 2.4);
    const desiredY = shipPos.y + 1.8 + dist * Math.sin(cam.pitch) + 1.4;
    const k = 1 - Math.exp(-6.8 * dt);
    camPos.x += (desiredX - camPos.x) * k;
    camPos.y += (desiredY - camPos.y) * k;
    camPos.z += (desiredZ - camPos.z) * k;

    const lookX = shipPos.x + fTmp.x * 9 * cosY - uTmp.x * (9 * sinY + 2.2);
    const lookZ = shipPos.z + fTmp.z * 9 * cosY - uTmp.z * (9 * sinY + 2.2);
    const lookY = shipPos.y + 1.7;
    const k2 = 1 - Math.exp(-9 * dt);
    camLook.x += (lookX - camLook.x) * k2;
    camLook.y += (lookY - camLook.y) * k2;
    camLook.z += (lookZ - camLook.z) * k2;

    camera.position.copy(camPos);
    if (st.shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * st.shake;
      camera.position.y += (Math.random() - 0.5) * st.shake;
      camera.position.z += (Math.random() - 0.5) * st.shake * 0.5;
    }
    camera.lookAt(camLook);
    camera.rotateZ(clamp(-st.vx * 0.008, -0.16, 0.16));
    const targetFov = st.boosting ? 72 : 60;
    camera.fov = damp(camera.fov, targetFov, 4.5, dt);
    camera.updateProjectionMatrix();
  }

  /* ---------- هدف بعدی و خروجی HUD ---------- */
  function nextTarget() {
    const st = state;
    let landmark = null;
    for (let i = 0; i < landmarkList.length; i++) {
      const entry = landmarkList[i];
      const sp = entry.spec;
      if (entry.passed || sp.s <= st.s + 1) continue;
      const d = sp.s - st.s;
      if (!landmark || d < landmark.dist) {
        landmark = { kind: 'landmark', name: sp.name, dx: sp.ox - st.ox, dy: sp.oy - st.oy, dist: d, s: sp.s };
      }
    }
    let gate = null;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (g.taken || g.s <= st.s + 0.4) continue;
      const d = g.s - st.s;
      if (d < 420 && (!gate || d < gate.dist)) {
        gate = { kind: 'gate', name: 'حلقهٔ نورانی', dx: g.ox - st.ox, dy: g.oy - st.oy, dist: d, s: g.s };
      }
    }
    if (gate && (!landmark || gate.dist < 240)) return gate;
    if (landmark) return landmark;
    if (gate) return gate;
    let orb = null;
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      if (o.taken || o.s <= st.s) continue;
      const d = o.s - st.s;
      if (!orb || d < orb.dist) orb = { kind: 'orb', name: 'غبار ستاره‌ای', dx: o.ox - st.ox, dy: o.oy - st.oy, dist: d, s: o.s };
    }
    return orb;
  }

  function emitSnapshot() {
    if (!callbacks.onSnapshot) return;
    const rel = ((((state.s / R_ORBIT - sunAz) % TAU) + TAU) % TAU);
    callbacks.onSnapshot({
      speed: state.speed,
      energy: state.energy,
      boosting: state.boosting,
      dayK: state.dayK,
      dayPhase: rel / TAU,
      shields: state.shields,
      chain: state.chain,
      comboTimer: Math.max(0, state.comboTimer),
      score: state.score,
      distance: state.s,
      orbsTaken: state.orbsTaken,
      gatesPassed: state.gatesPassed,
      landmarksPassed: state.landmarksPassed,
      maxChain: state.maxChain,
      invuln: state.invuln,
      target: nextTarget(),
    });
  }

  /* ---------- ورودی اشاره‌گر: چرخش دوربین و زوم ---------- */
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  function onPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cam.dragging = true;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    try {
      dom.setPointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
  }
  function onPointerMove(e) {
    if (!cam.dragging) return;
    const dx = e.clientX - cam.lastX;
    const dy = e.clientY - cam.lastY;
    cam.lastX = e.clientX;
    cam.lastY = e.clientY;
    cam.wantYaw = clamp(cam.wantYaw + dx * 0.0065, -2.7, 2.7);
    cam.wantPitch = clamp(cam.wantPitch + dy * 0.004, 0.02, 0.85);
  }
  function onPointerUp() {
    if (!cam.dragging) return;
    cam.dragging = false;
    cam.releaseAt = state.time;
  }
  function onWheel(e) {
    e.preventDefault();
    cam.wantDist = clamp(cam.wantDist + clamp(e.deltaY, -120, 120) * 0.018, 11, 38);
  }
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- حلقهٔ انیمیشن ---------- */
  let disposed = false;
  let raf = 0;
  let last = performance.now();
  let hudClock = 0;
  let worldClock = 0;

  function animate(now) {
    if (disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    state.time += dt;

    if (state.running) {
      if (!state.dead) updateShip(dt);
      updateWorld(dt);
      updateEngine(clamp((state.speed - 20) / 44, 0, 1), state.boosting ? 1 : 0);
      if (callbacks.onTick) callbacks.onTick(dt);
      // همگام‌سازی دنیای بی‌پایان با موقعیت جدید
      worldClock += dt;
      if (worldClock > 0.35) {
        worldClock = 0;
        syncSegments();
        syncLandmarks();
      }
    } else {
      updateWorld(0);
    }
    if (state.invuln > 0) ship.visible = Math.floor(state.time * 14) % 2 === 0;
    else ship.visible = !state.dead || Math.floor(state.time * 10) % 2 === 0;
    trailCyan.update(dt);
    trailGold.update(dt);
    sparksGold.update(dt);
    iceSparks.update(dt);
    cometDust.update(dt);
    updateCamera(dt);
    field.material.uniforms.uTime.value = state.time;
    milky.material.uniforms.uTime.value = state.time;
    nebula.rotation.y += dt * 0.0015;
    if (fxPass) fxPass.uniforms.uTime.value = state.time;

    hudClock += dt;
    if (hudClock > 0.08) {
      hudClock = 0;
      emitSnapshot();
    }
    composer.render();
    raf = requestAnimationFrame(animate);
  }

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }
  const ro = new ResizeObserver(onResize);
  ro.observe(container);
  window.addEventListener('resize', onResize);

  resetWorld(101);
  raf = requestAnimationFrame(animate);

  /* ---------- API ---------- */
  return {
    startMission({ seed = 101 } = {}) {
      stopEngine();
      resetWorld(seed);
      state.running = true;
      resetWorldPosCamera();
      startEngine({ base: 68, range: 86, gain: 0.024 });
      emitSnapshot();
    },
    setRunning(v) {
      state.running = !!v;
      if (!state.running) updateEngine(0, 0);
    },
    setInput(next) {
      if (next.lateral !== undefined) input.lateral = next.lateral;
      if (next.vertical !== undefined) input.vertical = next.vertical;
      if (next.boost !== undefined) input.boost = next.boost;
    },
    stopEngine() {
      stopEngine();
    },
    // ابزار آزمون خودکار (فقط DEV)
    teleportS(s, lateral) {
      state.s = Math.max(0, s);
      state.prevS = state.s;
      if (lateral) {
        state.ox = lateral.ox ?? state.ox;
        state.oy = lateral.oy ?? state.oy;
        state.vx = 0;
        state.vy = 0;
      }
      syncSegments();
      syncLandmarks();
    },
    devLandmark(k) {
      const sp = landmarkSpec(k);
      return { id: sp.id, name: sp.name, s: sp.s, ox: sp.ox, oy: sp.oy };
    },
    devHit() {
      const st = state;
      if (st.dead) return { blocked: true };
      iceSparks.burst({ x: shipPos.x, y: shipPos.y, z: shipPos.z, n: 30, speed: 10, life: 0.8, size: 1.1, grow: 0.85, up: 0, spread: 1.4, drag: 1.2 });
      st.shields = Math.max(0, st.shields - 1);
      st.chain = 1;
      st.invuln = 0.2;
      st.shake = 1.3;
      sounds.hit();
      if (st.shields <= 0) {
        st.dead = true;
        sounds.shieldDown();
        if (callbacks.onDestroyed) callbacks.onDestroyed({ score: st.score, s: st.s, shields: 0 });
      } else if (callbacks.onHit) {
        callbacks.onHit({ shieldsLeft: st.shields });
      }
      return { shields: st.shields };
    },
    getState() {
      const t = nextTarget();
      return {
        s: state.s,
        speed: state.speed,
        ox: state.ox,
        oy: state.oy,
        shields: state.shields,
        chain: state.chain,
        score: state.score,
        orbsTaken: state.orbsTaken,
        gatesPassed: state.gatesPassed,
        landmarksPassed: state.landmarksPassed,
        maxChain: state.maxChain,
        target: t,
      };
    },
    getNextGate() {
      const t = nextTarget();
      return t ? { dx: t.dx, dy: t.dy, dist: t.dist, s: t.s, kind: t.kind, name: t.name } : null;
    },
    getCameraBasis() {
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      return {
        pos: [e[12], e[13], e[14]],
        right: [e[0], e[1], e[2]],
        up: [e[4], e[5], e[6]],
        forward: [-e[8], -e[9], -e[10]],
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      stopEngine();
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      env.dispose?.();
      disposeScene(scene);
      disposeRenderer(renderer);
    },
  };

  function resetWorldPosCamera() {
    pathBasis(0, uTmp, fTmp);
    shipPos.set(R_ORBIT, BASE_Y, 0);
    const dl = 20;
    const cY = Math.cos(CAM_DEFAULT_YAW);
    const sY = Math.sin(CAM_DEFAULT_YAW);
    const dh = dl * Math.cos(CAM_DEFAULT_PITCH);
    camPos.copy(shipPos).addScaledVector(fTmp, -dh * cY).addScaledVector(uTmp, dh * sY + 2.4);
    camPos.y += 1.8 + dl * Math.sin(CAM_DEFAULT_PITCH) + 1.4;
    camLook.copy(shipPos).addScaledVector(fTmp, 9 * cY).addScaledVector(uTmp, -(9 * sY + 2.2));
    camLook.y += 1.7;
    updateWorld(0);
    updateCamera(0.016);
  }
}
