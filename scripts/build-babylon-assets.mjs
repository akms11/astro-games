// سازندهٔ دارایی‌های رویه‌ای موتور Babylon.js (نسخهٔ ۲٫۱۲٫۰)
// ۱) محیط HDR فضایی (Radiance RGBE .hdr) برای نورپردازی PBR و بازتاب‌ها
// ۲) مدل GLB کاوشگر فضایی (چند متریال PBR + انیمیشن چرخش بشقاب) برای صحنهٔ کارگاه
// اجرا: node scripts/build-babylon-assets.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_DIR = resolve(ROOT, 'public/assets/env');
const MODEL_DIR = resolve(ROOT, 'public/assets/models');
mkdirSync(ENV_DIR, { recursive: true });
mkdirSync(MODEL_DIR, { recursive: true });

/* ============================================================
   ۱) محیط HDR (equirectangular RGBE)
============================================================ */
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash2 = (x, y, seed) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
};
const vnoise = (x, y, seed) => {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const fbm = (x, y, seed, oct = 5) => {
  let amp = 0.5;
  let f = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(x * f, y * f, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
};
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function buildEnvironment() {
  const W = 1024;
  const H = 512;
  const data = new Float32Array(W * H * 3);
  const sunDir = norm3([6, 8, 5]);
  const bandN = norm3([0.32, 0.82, -0.48]);
  const bandU = norm3([1, 0, 0.66]);
  const bandV = norm3([bandN[1] * bandU[2] - bandN[2] * bandU[1], bandN[2] * bandU[0] - bandN[0] * bandU[2], bandN[0] * bandU[1] - bandN[1] * bandU[0]]);
  const blobs = [
    { d: norm3([-0.62, 0.28, -0.72]), r: 0.55, c: [0.16, 0.28, 0.72], seed: 3 },
    { d: norm3([0.72, 0.22, -0.64]), r: 0.46, c: [0.4, 0.18, 0.62], seed: 7 },
    { d: norm3([0.15, 0.62, 0.78]), r: 0.5, c: [0.1, 0.42, 0.52], seed: 11 },
    { d: norm3([-0.8, 0.48, 0.36]), r: 0.4, c: [0.42, 0.26, 0.12], seed: 15 },
  ];
  // دو پنل نرم نور استودیویی برای بازتاب‌های رنگی روی فلزها
  const softboxes = [
    { d: norm3([-0.55, 0.55, -0.62]), c: [0.35, 0.62, 1.15], k: 1.7, sharp: 7 },
    { d: norm3([0.68, -0.18, -0.7]), c: [1.25, 0.72, 0.34], k: 1.35, sharp: 9 },
  ];
  for (let y = 0; y < H; y++) {
    const v = (y + 0.5) / H;
    const lat = Math.PI * 0.5 - v * Math.PI;
    const cl = Math.cos(lat);
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const lon = (u - 0.5) * Math.PI * 2;
      const dir = [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)];
      const h = clamp01(dir[1] * 0.5 + 0.5);
      // پایهٔ آسمان
      let r = 0.008 + 0.012 * h;
      let g = 0.011 + 0.016 * h;
      let b = 0.022 + 0.036 * h;
      // نوار کهکشان راه شیری
      const bd = dot3(dir, bandN);
      const band = Math.exp(-(bd * bd) / (0.21 * 0.21));
      if (band > 0.004) {
        const along = Math.atan2(dot3(dir, bandV), dot3(dir, bandU));
        const n = fbm(Math.cos(along) * 2.2 + 4.1, Math.sin(along) * 2.2 + bd * 3.4 + 2.3, 31, 4);
        const dust = fbm(Math.cos(along) * 5.2 - 1.4, Math.sin(along) * 5.2 + bd * 7.5, 47, 3);
        const lum = band * (0.16 + n * 0.6) * (0.55 + 0.45 * (1 - Math.abs(bd) / 0.3));
        r += lum * (0.38 + dust * 0.24);
        g += lum * (0.44 + dust * 0.22);
        b += lum * (0.6 + dust * 0.2);
        // هستهٔ گرم‌تر مرکزی
        r += band * Math.exp(-(along * along) / 0.9) * 0.22;
        g += band * Math.exp(-(along * along) / 0.9) * 0.14;
      }
      // سحابی‌ها
      for (const bl of blobs) {
        const d = dot3(dir, bl.d);
        if (d > 0.3) {
          const fall = Math.exp(-(1 - d) / (bl.r * 0.36));
          const tex = 0.45 + 0.75 * fbm(dir[0] * 2.6 + dir[2] * 1.4 + bl.seed, dir[1] * 2.8 + bl.seed * 0.7, bl.seed, 4);
          r += bl.c[0] * fall * tex;
          g += bl.c[1] * fall * tex;
          b += bl.c[2] * fall * tex;
        }
      }
      // خورشید HDR با هالهٔ چندلایه
      const sd = Math.max(0, dot3(dir, sunDir));
      const ang = Math.acos(clamp01(sd));
      const disc = 1 - smooth(0.028, 0.045, ang);
      const corona = Math.exp(-ang / 0.11) * 1.5 + Math.exp(-ang / 0.34) * 0.34 + Math.exp(-ang / 0.9) * 0.06;
      r += sunDir[0] * 0 + disc * 52 + corona * 1.0;
      g += disc * 46 + corona * 0.86;
      b += disc * 34 + corona * 0.62;
      // پنل‌های نرم
      for (const sb of softboxes) {
        const d = Math.max(0, dot3(dir, sb.d));
        const k = Math.pow(d, sb.sharp) * sb.k;
        r += sb.c[0] * k;
        g += sb.c[1] * k;
        b += sb.c[2] * k;
      }
      const i = (y * W + x) * 3;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
    }
  }
  // کدگذاری RGBE + RLE
  const toRgbe = (r, g, b) => {
    const v = Math.max(r, g, b);
    if (v < 1e-32) return [0, 0, 0, 0];
    let e = Math.ceil(Math.log2(v));
    const scale = 256 / Math.pow(2, e);
    const R = Math.min(255, Math.max(0, Math.floor(r * scale)));
    const G = Math.min(255, Math.max(0, Math.floor(g * scale)));
    const B = Math.min(255, Math.max(0, Math.floor(b * scale)));
    return [R, G, B, Math.max(0, Math.min(255, e + 128))];
  };
  const rleChannel = (bytes) => {
    const out = [];
    let i = 0;
    while (i < bytes.length) {
      // جست‌وجوی طول تکرار
      let run = 1;
      while (i + run < bytes.length && run < 127 && bytes[i + run] === bytes[i]) run++;
      if (run >= 4) {
        out.push(128 + run, bytes[i]);
        i += run;
      } else {
        const start = i;
        let len = 0;
        while (i < bytes.length && len < 128) {
          // اگر از اینجا تکرار بلند شروع شود، رشتهٔ عادی را قطع کن
          if (i + 3 < bytes.length && bytes[i] === bytes[i + 1] && bytes[i] === bytes[i + 2] && bytes[i] === bytes[i + 3]) break;
          i++;
          len++;
        }
        out.push(len);
        for (let k = 0; k < len; k++) out.push(bytes[start + k]);
      }
    }
    return out;
  };
  const chunks = [];
  const header = `#?RADIANCE\n# astro-games procedural studio space environment\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`;
  chunks.push(Buffer.from(header, 'ascii'));
  const scan = Buffer.alloc(4 + W * 4);
  scan[0] = 2;
  scan[1] = 2;
  scan[2] = (W >> 8) & 0xff;
  scan[3] = W & 0xff;
  for (let y = 0; y < H; y++) {
    const chR = new Uint8Array(W);
    const chG = new Uint8Array(W);
    const chB = new Uint8Array(W);
    const chE = new Uint8Array(W);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      const [R, G, B, E] = toRgbe(data[i], data[i + 1], data[i + 2]);
      chR[x] = R;
      chG[x] = G;
      chB[x] = B;
      chE[x] = E;
    }
    const parts = [
      scan.subarray(0, 4),
      Buffer.from(rleChannel(chR)),
      Buffer.from(rleChannel(chG)),
      Buffer.from(rleChannel(chB)),
      Buffer.from(rleChannel(chE)),
    ];
    chunks.push(...parts);
  }
  return Buffer.concat(chunks);
}

/* ============================================================
   ۲) مدل GLB کاوشگر فضایی
============================================================ */
const TAU = Math.PI * 2;

function xformGeo(geo, { t = [0, 0, 0], rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
  const rot = (x, y, z) => {
    let a = x, b = y, c = z;
    if (rx) {
      const cr = Math.cos(rx), sr = Math.sin(rx);
      [b, c] = [b * cr - c * sr, b * sr + c * cr];
    }
    if (ry) {
      const cr = Math.cos(ry), sr = Math.sin(ry);
      [a, c] = [a * cr + c * sr, -a * sr + c * cr];
    }
    if (rz) {
      const cr = Math.cos(rz), sr = Math.sin(rz);
      [a, b] = [a * cr - b * sr, a * sr + b * cr];
    }
    return [a, b, c];
  };
  const pos = new Array(geo.pos.length);
  const nrm = new Array(geo.nrm.length);
  for (let i = 0; i < geo.pos.length; i += 3) {
    const p = rot(geo.pos[i] * s, geo.pos[i + 1] * s, geo.pos[i + 2] * s);
    pos[i] = p[0] + t[0];
    pos[i + 1] = p[1] + t[1];
    pos[i + 2] = p[2] + t[2];
    const n = rot(geo.nrm[i], geo.nrm[i + 1], geo.nrm[i + 2]);
    nrm[i] = n[0];
    nrm[i + 1] = n[1];
    nrm[i + 2] = n[2];
  }
  return { ...geo, pos, nrm };
}

function mergeGeos(list) {
  const pos = [];
  const nrm = [];
  const uv = [];
  const idx = [];
  let offset = 0;
  for (const g of list) {
    for (const v of g.pos) pos.push(v);
    for (const v of g.nrm) nrm.push(v);
    if (g.uv && g.uv.length) for (const v of g.uv) uv.push(v);
    else for (let i = 0; i < g.pos.length / 3; i++) uv.push(0, 0);
    for (const i of g.idx) idx.push(i + offset);
    offset += g.pos.length / 3;
  }
  return { pos, nrm, uv, idx };
}

function makeBox(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  const faces = [
    { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
    { n: [1, 0, 0], v: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
    { n: [-1, 0, 0], v: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] },
    { n: [0, 1, 0], v: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] },
    { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] },
  ];
  const pos = [], nrm = [], uv = [], idx = [];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    f.v.forEach((p, k) => {
      pos.push(...p);
      nrm.push(...f.n);
      uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
    });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { pos, nrm, uv, idx };
}

function makeCylinder(rTop, rBot, h, seg = 24, caps = true) {
  const pos = [], nrm = [], uv = [], idx = [];
  const yT = h / 2, yB = -h / 2;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    const slope = (rBot - rTop) / h;
    const nl = Math.hypot(1, slope);
    const ny = slope / nl;
    const nh = 1 / nl;
    pos.push(c * rTop, yT, s * rTop);
    nrm.push(c * nh, ny, s * nh);
    uv.push(i / seg, 1);
    pos.push(c * rBot, yB, s * rBot);
    nrm.push(c * nh, ny, s * nh);
    uv.push(i / seg, 0);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  if (caps) {
    for (const [y, ny, r, flip] of [[yT, 1, rTop, false], [yB, -1, rBot, true]]) {
      if (r <= 0.0001) continue;
      const cIdx = pos.length / 3;
      pos.push(0, y, 0);
      nrm.push(0, ny, 0);
      uv.push(0.5, 0.5);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        nrm.push(0, ny, 0);
        uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
      }
      for (let i = 0; i < seg; i++) {
        if (flip) idx.push(cIdx, cIdx + 1 + i, cIdx + 2 + i);
        else idx.push(cIdx, cIdx + 2 + i, cIdx + 1 + i);
      }
    }
  }
  return { pos, nrm, uv, idx };
}

function makeLathe(profile, seg = 32, doubleSided = false) {
  // profile: [[r, y], ...] از مرکز به لبه
  const pos = [], nrm = [], uv = [], idx = [];
  const n = profile.length;
  const nrms = profile.map((p, i) => {
    const p0 = profile[Math.max(0, i - 1)];
    const p1 = profile[Math.min(n - 1, i + 1)];
    const dr = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    // نرمال بیرونی سطح چرخشی (برای کاسهٔ رو به بالا: نرمال به سمت بالا/داخل)
    let rn = dy;
    let yn = -dr;
    if (Math.hypot(rn, yn) < 1e-6) {
      rn = 0;
      yn = 1;
    }
    const l = Math.hypot(rn, yn);
    return [rn / l, yn / l];
  });
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    for (let j = 0; j < n; j++) {
      const [r, y] = profile[j];
      const [rn, yn] = nrms[j];
      pos.push(c * r, y, s * r);
      nrm.push(c * rn, yn, s * rn);
      uv.push(j / (n - 1), i / seg);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = (i + 1) * n + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
      if (doubleSided) idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { pos, nrm, uv, idx };
}

function makeSphere(r, seg = 12) {
  const rings = Math.max(4, Math.round(seg / 2));
  const pos = [], nrm = [], uv = [], idx = [];
  for (let y = 0; y <= rings; y++) {
    const v = y / rings;
    const th = v * Math.PI;
    for (let x = 0; x <= seg; x++) {
      const u = x / seg;
      const ph = u * TAU;
      const nx = Math.sin(th) * Math.cos(ph);
      const ny = Math.cos(th);
      const nz = Math.sin(th) * Math.sin(ph);
      pos.push(nx * r, ny * r, nz * r);
      nrm.push(nx, ny, nz);
      uv.push(u, 1 - v);
    }
  }
  for (let y = 0; y < rings; y++) {
    for (let x = 0; x < seg; x++) {
      const a = y * (seg + 1) + x;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { pos, nrm, uv, idx };
}

function buildProbe() {
  const materials = [
    { name: 'ProbeHull', base: [0.16, 0.18, 0.23, 1], metallic: 0.86, roughness: 0.36 },
    { name: 'ProbeWhite', base: [0.86, 0.88, 0.91, 1], metallic: 0.32, roughness: 0.4 },
    { name: 'ProbeGold', base: [0.96, 0.68, 0.22, 1], metallic: 1.0, roughness: 0.28 },
    { name: 'ProbeSolar', base: [1, 1, 1, 1], metallic: 0.55, roughness: 0.2, emissive: [0.01, 0.03, 0.08] },
    { name: 'ProbeDark', base: [0.07, 0.08, 0.1, 1], metallic: 0.7, roughness: 0.5 },
    { name: 'ProbeGlow', base: [0.1, 0.78, 1.0, 1], metallic: 0.0, roughness: 0.28, emissive: [0.12, 0.72, 1.0] },
    { name: 'ProbeDish', base: [0.9, 0.92, 0.95, 1], metallic: 0.4, roughness: 0.3, doubleSided: true },
  ];
  const matIndex = Object.fromEntries(materials.map((m, i) => [m.name, i]));

  // گره‌ها: { name, materialName -> geo[], translation?, animation? }
  const nodes = [];
  const addNode = (name, parts, translation = null) => {
    nodes.push({ name, parts, translation });
  };
  const hex = makeCylinder(0.52, 0.52, 0.82, 6, true);

  // بدنهٔ اصلی
  addNode('Bus', [
    ['ProbeHull', [xformGeo(hex, { ry: Math.PI / 6 })]],
    ['ProbeDark', [xformGeo(makeCylinder(0.3, 0.34, 0.16, 16, true), { t: [0, -0.49, 0] })]],
  ]);
  // عرشه‌های بالا و پایین
  addNode('Decks', [
    ['ProbeWhite', [xformGeo(makeCylinder(0.57, 0.57, 0.07, 6, true), { t: [0, 0.45, 0], ry: Math.PI / 6 }), xformGeo(makeCylinder(0.57, 0.57, 0.07, 6, true), { t: [0, -0.45, 0], ry: Math.PI / 6 })]],
  ]);
  // پنل‌های فویل طلایی روی بدنه
  {
    const golds = [];
    for (let k = 0; k < 6; k++) {
      if (k % 2 === 1) continue;
      const a = (k / 6) * TAU + Math.PI / 6;
      const g = xformGeo(makeBox(0.44, 0.58, 0.055), { t: [Math.sin(a) * 0.485, 0.0, Math.cos(a) * 0.485], ry: a });
      golds.push(g);
    }
    // نوار طلایی دور بدنه
    golds.push(xformGeo(makeCylinder(0.532, 0.532, 0.075, 24, false), { t: [0, 0.33, 0] }));
    addNode('GoldInsulation', [['ProbeGold', golds]]);
  }
  // بال‌های خورشیدی
  {
    const solar = [];
    const dark = [];
    for (const sgn of [-1, 1]) {
      // بازوی اتصال
      dark.push(xformGeo(makeBox(0.5, 0.05, 0.08), { t: [sgn * 0.78, 0.06, 0] }));
      dark.push(xformGeo(makeBox(0.06, 0.06, 1.5), { t: [sgn * 1.0, 0.06, 0] }));
      // دو پنل
      solar.push(xformGeo(makeBox(1.32, 0.035, 0.78), { t: [sgn * 1.62, 0.06, 0.2] }));
      solar.push(xformGeo(makeBox(1.32, 0.035, 0.78), { t: [sgn * 1.62, 0.06, -0.68] }));
      // لولا و قاب طلایی نوک
      dark.push(xformGeo(makeBox(0.07, 0.07, 1.56), { t: [sgn * 1.0, 0.06, -0.2] }));
      dark.push(xformGeo(makeBox(0.05, 0.06, 1.62), { t: [sgn * 2.29, 0.06, -0.24] }));
    }
    addNode('SolarArrays', [
      ['ProbeSolar', solar],
      ['ProbeDark', dark],
    ]);
  }
  // مولد RTG و بازوی آن (سمت -Z)
  {
    const dark = [];
    const gold = [];
    dark.push(xformGeo(makeCylinder(0.035, 0.035, 0.95, 10, true), { t: [0, -0.05, -1.02], rx: Math.PI / 2 }));
    dark.push(xformGeo(makeCylinder(0.11, 0.11, 0.8, 14, true), { t: [0, -0.05, -1.62], rx: Math.PI / 2 }));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      dark.push(xformGeo(makeBox(0.34, 0.26, 0.035), { t: [0, -0.05, -1.62], rx: 0, ry: 0, rz: a }));
    }
    gold.push(xformGeo(makeCylinder(0.125, 0.125, 0.06, 14, true), { t: [0, -0.05, -1.24], rx: Math.PI / 2 }));
    gold.push(xformGeo(makeCylinder(0.125, 0.125, 0.06, 14, true), { t: [0, -0.05, -2.0], rx: Math.PI / 2 }));
    addNode('RTG', [
      ['ProbeDark', dark],
      ['ProbeGold', gold],
    ]);
  }
  // دکل مغناطیس‌سنج و آنتن
  {
    const dark = [];
    dark.push(xformGeo(makeCylinder(0.018, 0.026, 1.25, 8, true), { t: [-0.34, 1.12, -0.34] }));
    dark.push(xformGeo(makeCylinder(0.012, 0.016, 0.8, 6, true), { t: [0.3, 0.9, -0.3], rz: 0.12 }));
    const gold = [xformGeo(makeSphere(0.055, 10), { t: [-0.34, 1.77, -0.34] })];
    const glow = [xformGeo(makeSphere(0.04, 8), { t: [-0.34, 1.77, -0.34] })];
    addNode('MagnetometerBoom', [
      ['ProbeDark', dark],
      ['ProbeGold', gold],
    ]);
    addNode('BoomBeacon', [['ProbeGlow', glow]], null);
  }
  // حسگر جلویی
  {
    const white = [];
    const dark = [];
    const glow = [];
    white.push(xformGeo(makeBox(0.3, 0.2, 0.3), { t: [0.0, 0.12, 0.62] }));
    dark.push(xformGeo(makeCylinder(0.085, 0.085, 0.16, 18, true), { t: [0.0, 0.12, 0.82], rx: Math.PI / 2 }));
    glow.push(xformGeo(makeCylinder(0.06, 0.06, 0.02, 18, true), { t: [0.0, 0.12, 0.9], rx: Math.PI / 2 }));
    addNode('SensorHead', [
      ['ProbeWhite', white],
      ['ProbeDark', dark],
      ['ProbeGlow', glow],
    ]);
  }
  // پیشران‌ها
  {
    const dark = [];
    const glow = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * 0.27, z = sz * 0.27;
        dark.push(xformGeo(makeCylinder(0.04, 0.1, 0.18, 14, false), { t: [x, -0.66, z] }));
        glow.push(xformGeo(makeCylinder(0.065, 0.065, 0.015, 14, true), { t: [x, -0.745, z] }));
      }
    }
    addNode('Thrusters', [
      ['ProbeDark', dark],
      ['ProbeGlow', glow],
    ]);
  }
  // بشقاب ارتباطی متحرک (انیمیشن چرخش)
  {
    const profile = [];
    for (let i = 0; i <= 9; i++) {
      const r = 0.02 + (i / 9) * 0.8;
      profile.push([r, 0.26 * Math.pow(r / 0.82, 2)]);
    }
    const dish = makeLathe(profile, 36, true);
    const struts = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      // میله‌های سه‌پایه از لبهٔ بشقاب به فید هورن (با چرخش ساده حول محور y)
      const from = [Math.cos(a) * 0.68, 0.18, Math.sin(a) * 0.68];
      const to = [Math.cos(a) * 0.03, 0.58, Math.sin(a) * 0.03];
      const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2, mz = (from[2] + to[2]) / 2;
      const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
      const len = Math.hypot(dx, dy, dz);
      const rx = Math.atan2(-dz, dy);
      const rz = Math.atan2(dx, Math.hypot(dy, dz));
      struts.push(xformGeo(makeCylinder(0.014, 0.014, len, 6, false), { t: [mx, my, mz], rx, rz }));
    }
    const gold = [
      xformGeo(makeCylinder(0.075, 0.05, 0.14, 14, true), { t: [0, 0.6, 0] }),
      xformGeo(makeSphere(0.06, 10), { t: [0, 0.7, 0] }),
      xformGeo(makeCylinder(0.17, 0.2, 0.08, 18, true), { t: [0, 0.02, 0] }),
    ];
    const mast = [xformGeo(makeCylinder(0.07, 0.1, 0.42, 14, true), { t: [0, -0.22, 0] })];
    addNode(
      'DishHead',
      [
        ['ProbeDish', [dish]],
        ['ProbeGold', [...struts, ...gold]],
        ['ProbeDark', mast],
      ],
      [0, 0.86, 0.1]
    );
  }

  // ساخت مش‌ها (هر گره = یک mesh با primitive به ازای هر متریال)
  const meshes = [];
  const gltfNodes = [];
  const bufferParts = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const pushView = (typed, target) => {
    const bytes = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (byteOffset % 4)) % 4;
    if (pad) {
      bufferParts.push(Buffer.alloc(pad));
      byteOffset += pad;
    }
    const view = { buffer: 0, byteOffset, byteLength: bytes.length };
    if (target) view.target = target;
    bufferViews.push(view);
    bufferParts.push(bytes);
    byteOffset += bytes.length;
    return bufferViews.length - 1;
  };
  const addAccessor = (arr, type, componentType, target, minMax = false) => {
    const typed = componentType === 5126 ? new Float32Array(arr) : new Uint32Array(arr);
    const view = pushView(typed, target);
    const count = typed.length / (type === 'VEC3' ? 3 : type === 'VEC2' ? 2 : type === 'VEC4' ? 4 : 1);
    const acc = { bufferView: view, componentType, count, type };
    if (minMax) {
      const mn = [Infinity, Infinity, Infinity];
      const mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < arr.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          mn[k] = Math.min(mn[k], arr[i + k]);
          mx[k] = Math.max(mx[k], arr[i + k]);
        }
      }
      acc.min = mn;
      acc.max = mx;
    }
    accessors.push(acc);
    return accessors.length - 1;
  };

  nodes.forEach((node) => {
    const primitives = [];
    for (const [matName, geos] of node.parts) {
      const merged = mergeGeos(geos);
      if (!merged.idx.length) continue;
      const pos = addAccessor(merged.pos, 'VEC3', 5126, 34962, true);
      const nrm = addAccessor(merged.nrm, 'VEC3', 5126, 34962, false);
      const uv = addAccessor(merged.uv, 'VEC2', 5126, 34962, false);
      const idx = addAccessor(merged.idx, 'SCALAR', 5125, 34963, false);
      primitives.push({
        attributes: { POSITION: pos, NORMAL: nrm, TEXCOORD_0: uv },
        indices: idx,
        material: matIndex[matName],
      });
    }
    const meshIndex = meshes.length;
    meshes.push({ name: node.name, primitives });
    const n = { name: node.name, mesh: meshIndex };
    if (node.translation) n.translation = node.translation;
    gltfNodes.push(n);
  });

  // انیمیشن چرخش بشقاب (DishHead)
  const dishNodeIndex = gltfNodes.findIndex((n) => n.name === 'DishHead');
  const times = [0, 2, 4, 6, 8];
  const quats = [];
  for (const t of times) {
    const a = (t / 8) * TAU;
    quats.push(0, Math.sin(a / 2), 0, Math.cos(a / 2));
  }
  const timeAcc = addAccessor(times, 'SCALAR', 5126, undefined, true);
  accessors[timeAcc].min = [0];
  accessors[timeAcc].max = [8];
  const quatAcc = addAccessor(quats, 'VEC4', 5126, undefined, false);
  const animations = [
    {
      name: 'DishScan',
      samplers: [{ input: timeAcc, output: quatAcc, interpolation: 'LINEAR' }],
      channels: [{ sampler: 0, target: { node: dishNodeIndex, path: 'rotation' } }],
    },
  ];

  const bin = Buffer.concat(bufferParts);
  const gltf = {
    asset: { version: '2.0', generator: 'astro-games procedural GLB builder' },
    scene: 0,
    scenes: [{ name: 'WorkshopProbe', nodes: gltfNodes.map((_, i) => i) }],
    nodes: gltfNodes,
    meshes,
    materials: materials.map((m) => ({
      name: m.name,
      pbrMetallicRoughness: {
        baseColorFactor: m.base,
        metallicFactor: m.metallic,
        roughnessFactor: m.roughness,
      },
      emissiveFactor: m.emissive || [0, 0, 0],
      doubleSided: !!m.doubleSided,
    })),
    accessors,
    bufferViews,
    buffers: [{ byteLength: bin.length }],
    animations,
  };
  // قالب‌بندی GLB
  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const binPad = (4 - (bin.length % 4)) % 4;
  const binBuf = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
  const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const out = Buffer.alloc(total);
  let o = 0;
  out.writeUInt32LE(0x46546c67, o); o += 4; // glTF
  out.writeUInt32LE(2, o); o += 4;
  out.writeUInt32LE(total, o); o += 4;
  out.writeUInt32LE(jsonBuf.length, o); o += 4;
  out.writeUInt32LE(0x4e4f534a, o); o += 4; // JSON
  jsonBuf.copy(out, o); o += jsonBuf.length;
  out.writeUInt32LE(binBuf.length, o); o += 4;
  out.writeUInt32LE(0x004e4942, o); o += 4; // BIN
  binBuf.copy(out, o);
  return out;
}

const hdr = buildEnvironment();
writeFileSync(resolve(ENV_DIR, 'astro_space_1k.hdr'), hdr);
const glb = buildProbe();
writeFileSync(resolve(MODEL_DIR, 'workshop_probe.glb'), glb);
console.log(`HDR environment: public/assets/env/astro_space_1k.hdr (${(hdr.length / 1024).toFixed(0)} KB)`);
console.log(`GLB probe: public/assets/models/workshop_probe.glb (${(glb.length / 1024).toFixed(0)} KB)`);
