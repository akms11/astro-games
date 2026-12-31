// صحنهٔ سه‌بعدی «ساختار اجرام منظومه شمسی» با Babylon.js 9 (TypeScript)
// WebGPU با بازگشت خودکار به WebGL2 — PBR، محیط HDR، سایه‌های نرم، SSAO2، Bloom، عمق میدان،
// ذرات پلاسما، مدل GLB کاوشگر با انیمیشن و برش سه‌بعدی لایه‌های کلیک‌پذیر.

import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';

import { WORKSHOP_BY_ID } from './workshopData.js';
import type { WorkshopBody, WorkshopLayer } from './workshopData.js';
import { createAstroEngine } from '../../engine/babylon/engine';
import type { RenderBackend } from '../../engine/babylon/engine';
import { detectQuality, qualityOverridesFromUrl } from '../../engine/babylon/quality';
import type { QualityProfile } from '../../engine/babylon/quality';
import { createOrbitCamera } from '../../engine/babylon/orbitCamera';
import { createPostFx } from '../../engine/babylon/fx';
import type { PostFxHandle } from '../../engine/babylon/fx';
import { createAdditiveMaterial, createPbrMaterial, createUnlitTextureMaterial } from '../../engine/babylon/materials';
import {
  canvasTexture,
  getDeepSkyCanvas,
  getEarthMaps,
  getGlowCanvas,
  getPlanetCanvas,
  getRingCanvas,
  getRockyMaps,
  getSunCanvas,
  getSunGranuleCanvas,
  makeLabelCanvas,
  normalCanvasFromAlbedo,
} from '../../engine/babylon/textures';
import { createPlasmaSystem, createStardust, createSunEjectaSystem } from '../../engine/babylon/particles';
import type { ParticleHandle } from '../../engine/babylon/particles';
import { loadGlb } from '../../engine/babylon/assets';
import { CriticalSpring, damp, pulse } from '../../engine/babylon/motion';

const TAU = Math.PI * 2;
const BODY_R = 2.0;
const PHI_LEN = Math.PI * 1.5;
const CAM_FOV = 0.74;
const ASSET_BASE = import.meta.env.BASE_URL || './';

/* ============================================================
   بافت‌های واقعی ناسا برای اجرام کارگاه (public/assets/workshop)
   ============================================================ */
const WORKSHOP_TEX_FILES = {
  sun: 'sun.webp',
  moon: 'moon.webp',
  mercury: 'mercury.webp',
  venus: 'venus.webp',
  earth_day: 'earth_day.webp',
  earth_clouds: 'earth_clouds.webp',
  earth_normal: 'earth_normal.webp',
  mars: 'mars.webp',
  jupiter: 'jupiter.webp',
  saturn: 'saturn.webp',
  saturn_ring: 'saturn_ring.webp',
  uranus: 'uranus.webp',
  neptune: 'neptune.webp',
} as const;
type NasaTexKey = keyof typeof WORKSHOP_TEX_FILES;
const _nasaCanvasCache: Partial<Record<NasaTexKey, HTMLCanvasElement>> = {};

function loadImageCanvas(url: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || 1024;
        c.height = img.naturalHeight || 512;
        const ctx = c.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas 2d unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(c);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error(`image load failed: ${url}`));
    img.src = url;
  });
}

async function loadNasaCanvas(key: NasaTexKey): Promise<HTMLCanvasElement> {
  const cached = _nasaCanvasCache[key];
  if (cached) return cached;
  const c = await loadImageCanvas(`${ASSET_BASE}assets/workshop/${WORKSHOP_TEX_FILES[key]}`);
  _nasaCanvasCache[key] = c;
  return c;
}

const TEXTURE_LAYER: Record<string, string> = {
  sun: 'photosphere',
  moon: 'regolith',
  mercury: 'crust',
  venus: 'clouds',
  earth: 'crust',
  mars: 'crust',
  jupiter: 'atmosphere',
  saturn: 'atmosphere',
  uranus: 'atmosphere',
  neptune: 'atmosphere',
};

const HAZE_LAYERS: Record<string, string[]> = {
  sun: ['corona', 'chromosphere'],
  mercury: ['exosphere'],
  venus: ['atmosphere'],
  earth: ['atmosphere'],
  mars: ['atmosphere'],
};

/* ============================================================
   هندسه‌های سفارشی (برش ربع کره + صفحه‌های برش + کمان‌ها)
============================================================ */
interface GeoData {
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

/** پوستهٔ کروی با کمان ۲۷۰ درجه (ربع حذف‌شده: x>0,z<0 پیش از چرخش گروه) */
function buildSphereShell(r: number, phiLen: number, seg: number, rings: number): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let iy = 0; iy <= rings; iy++) {
    const th = (iy / rings) * Math.PI;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let ix = 0; ix <= seg; ix++) {
      const phi = (ix / seg) * phiLen;
      const nx = -Math.cos(phi) * st;
      const ny = ct;
      const nz = Math.sin(phi) * st;
      positions.push(nx * r, ny * r, nz * r);
      normals.push(nx, ny, nz);
      uvs.push(phi / TAU, 1 - iy / rings);
    }
  }
  for (let iy = 0; iy < rings; iy++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iy * (seg + 1) + ix;
      const b = a + seg + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, normals, uvs, indices };
}

/** نیم‌حلقهٔ برش: plane 0 → صفحهٔ z=0 با x≤0؛ plane 1 → صفحهٔ x=0 با z≤0 */
function buildCutSector(rIn: number, rOut: number, plane: 0 | 1, seg = 44, offset = 0): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const r0 = Math.max(0.001, rIn);
  const r1 = Math.max(r0 + 0.001, rOut);
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 + (i / seg) * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let j = 0; j < 2; j++) {
      const rr = j === 0 ? r0 : r1;
      if (plane === 0) {
        positions.push(ca * rr, sa * rr, offset);
        normals.push(0, 0, 1);
      } else {
        positions.push(offset, sa * rr, ca * rr);
        normals.push(1, 0, 0);
      }
      uvs.push(i / seg, j);
    }
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return { positions, normals, uvs, indices };
}

/** کمان باریک روی استوای پوسته (برای نشانگر انتخاب) */
function buildEquatorArc(radius: number, width: number, phiLen: number, seg = 64, y = 0): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rIn = Math.max(0.01, radius - width / 2);
  const rOut = radius + width / 2;
  for (let i = 0; i <= seg; i++) {
    const phi = (i / seg) * phiLen;
    const c = -Math.cos(phi);
    const s = Math.sin(phi);
    for (let j = 0; j < 2; j++) {
      const rr = j === 0 ? rIn : rOut;
      positions.push(c * rr, y, s * rr);
      normals.push(0, 1, 0);
      uvs.push(i / seg, j);
    }
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return { positions, normals, uvs, indices };
}

function buildQuad(w: number, h: number): GeoData {
  return {
    positions: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0],
    normals: [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1],
    uvs: [0, 0, 1, 0, 1, 1, 0, 1],
    indices: [0, 1, 2, 0, 2, 3],
  };
}

/** حلقهٔ سیاره‌ای در صفحهٔ XZ با UV شعاعی */
function buildRing(rIn: number, rOut: number, seg = 96): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let j = 0; j < 2; j++) {
      const rr = j === 0 ? rIn : rOut;
      positions.push(c * rr, 0, s * rr);
      normals.push(0, 1, 0);
      uvs.push(j, i / seg);
    }
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  return { positions, normals, uvs, indices };
}


/* ============================================================
   جزئیات مدل خورشید: لکه‌ها، زبانه‌ها، پرتوهای تاج، سلول‌های همرفتی
============================================================ */

/** نقطهٔ یکه روی کره بر پایهٔ آزیموت و عرض جغرافیایی (درجه) */
function sunDir(azDeg: number, latDeg: number): Vector3 {
  const az = (azDeg * Math.PI) / 180;
  const lat = (latDeg * Math.PI) / 180;
  const cl = Math.cos(lat);
  return new Vector3(Math.cos(az) * cl, Math.sin(lat), Math.sin(az) * cl);
}

/** وصلهٔ کروی (لکهٔ خورشیدی) با مرکز dir و شعاع زاویه‌ای داده‌شده روی کره‌ای به شعاع radius */
function buildSpherePatch(dir: Vector3, angularRadius: number, radius: number, rings = 4, seg = 20): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const n = dir.clone().normalize();
  const ref = Math.abs(n.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const t1 = Vector3.Cross(n, ref).normalize();
  const t2 = Vector3.Cross(n, t1).normalize();
  positions.push(n.x * radius, n.y * radius, n.z * radius);
  normals.push(n.x, n.y, n.z);
  uvs.push(0.5, 0.5);
  for (let iy = 1; iy <= rings; iy++) {
    const th = (iy / rings) * angularRadius;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let ix = 0; ix < seg; ix++) {
      const ph = (ix / seg) * TAU;
      const cp = Math.cos(ph);
      const sp = Math.sin(ph);
      const x = n.x * ct + (t1.x * cp + t2.x * sp) * st;
      const y = n.y * ct + (t1.y * cp + t2.y * sp) * st;
      const z = n.z * ct + (t1.z * cp + t2.z * sp) * st;
      positions.push(x * radius, y * radius, z * radius);
      normals.push(x, y, z);
      uvs.push(0.5 + cp * (iy / rings) * 0.5, 0.5 + sp * (iy / rings) * 0.5);
    }
  }
  for (let ix = 0; ix < seg; ix++) {
    indices.push(0, 1 + ix, 1 + ((ix + 1) % seg));
  }
  for (let iy = 1; iy < rings; iy++) {
    const r0 = 1 + (iy - 1) * seg;
    const r1 = 1 + iy * seg;
    for (let ix = 0; ix < seg; ix++) {
      const a = r0 + ix;
      const b = r0 + ((ix + 1) % seg);
      const c = r1 + ix;
      const d = r1 + ((ix + 1) % seg);
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, normals, uvs, indices };
}

/** لولهٔ باریک در امتداد یک مسیر سه‌بعدی (زبانه‌های خورشیدی) */
function buildTubePath(points: Vector3[], radiusFn: (u: number) => number, sides = 6): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const n = points.length;
  const tangent = new Vector3();
  const e1 = new Vector3();
  const e2 = new Vector3();
  const prevE1 = new Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    tangent.copyFrom(b).subtractInPlace(a);
    if (tangent.lengthSquared() < 1e-8) tangent.set(1, 0, 0);
    tangent.normalize();
    const ref = i === 0 ? (Math.abs(tangent.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)) : prevE1;
    e1.copyFrom(ref).subtractInPlace(tangent.scale(Vector3.Dot(ref, tangent)));
    if (e1.lengthSquared() < 1e-6) {
      e1.set(1, 0, 0).subtractInPlace(tangent.scale(tangent.x));
    }
    e1.normalize();
    e2.copyFrom(Vector3.Cross(tangent, e1)).normalize();
    prevE1.copyFrom(e1);
    const u = i / (n - 1);
    const rad = Math.max(0.001, radiusFn(u));
    for (let j = 0; j <= sides; j++) {
      const ang = (j / sides) * TAU;
      const cx = Math.cos(ang);
      const sx = Math.sin(ang);
      const nx = e1.x * cx + e2.x * sx;
      const ny = e1.y * cx + e2.y * sx;
      const nz = e1.z * cx + e2.z * sx;
      positions.push(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad);
      normals.push(nx, ny, nz);
      uvs.push(j / sides, u);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, normals, uvs, indices };
}

/** حلقه‌های سلول‌های همرفتی روی صفحه‌های برش (هر دو طرف صفحه تا از هر زاویه دیده شوند) */
function buildCutConvectionRings(): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const thickness = 0.018;
  const rows: Array<{ r: number; angles: number[]; size: number }> = [
    { r: 1.49, angles: [0.68, 1.0, 1.32], size: 0.1 },
    { r: 1.605, angles: [0.6, 0.8, 0.95, 1.1, 1.25, 1.4], size: 0.095 },
    { r: 1.715, angles: [0.65, 0.88, 1.12, 1.35], size: 0.09 },
    { r: 1.8, angles: [0.78, 1.22], size: 0.075 },
  ];
  const addDisc = (cx: number, cy: number, rIn: number, rOut: number, plane: 0 | 1, off: number, seg = 22) => {
    const base = positions.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      for (let j = 0; j < 2; j++) {
        const rr = j === 0 ? rIn : rOut;
        const px = cx + ca * rr;
        const py = cy + sa * rr;
        if (plane === 0) {
          positions.push(px, py, off);
          normals.push(0, 0, 1);
        } else {
          positions.push(off, py, px);
          normals.push(1, 0, 0);
        }
        uvs.push(i / seg, j);
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = base + i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  };
  for (const plane of [0, 1] as const) {
    for (const off of [-0.013, 0.013]) {
      for (const row of rows) {
        for (const ang of row.angles) {
          const a = ang * Math.PI;
          const cx = Math.cos(a) * row.r;
          const cy = Math.sin(a) * row.r;
          addDisc(cx, cy, row.size - thickness, row.size, plane, off);
          addDisc(cx, cy, 0.001, row.size * 0.24, plane, off, 12);
        }
      }
    }
  }
  return { positions, normals, uvs, indices };
}

/** مسیرهای زیگزاگی فوتون‌ها در منطقهٔ تابشی روی صفحه‌های برش */
function buildPhotonPaths(): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const pushQuad = (plane: 0 | 1, off: number, ax: number, ay: number, bx: number, by: number, w: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * w;
    const ny = (dx / len) * w;
    const base = positions.length / 3;
    const corners: Array<[number, number]> = [
      [ax + nx, ay + ny],
      [ax - nx, ay - ny],
      [bx + nx, by + ny],
      [bx - nx, by - ny],
    ];
    for (const [px, py] of corners) {
      if (plane === 0) {
        positions.push(px, py, off);
        normals.push(0, 0, 1);
      } else {
        positions.push(off, py, px);
        normals.push(1, 0, 0);
      }
      uvs.push(0, 0);
    }
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  };
  for (const plane of [0, 1] as const) {
    for (const off of [-0.013, 0.013]) {
      for (let path = 0; path < 4; path++) {
        const baseAng = Math.PI * (0.66 + path * 0.226);
        const steps = 11;
        let prevR = 0.56;
        let prevA = baseAng;
        const phase = path * 1.7 + plane * 0.9;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const rr = 0.56 + t * (1.38 - 0.56);
          const a = baseAng + Math.sin(i * 2.15 + phase) * 0.26 * (1 - t * 0.35) + Math.sin(i * 0.7 + phase * 2) * 0.08;
          pushQuad(plane, off, Math.cos(prevA) * prevR, Math.sin(prevA) * prevR, Math.cos(a) * rr, Math.sin(a) * rr, 0.011);
          prevR = rr;
          prevA = a;
        }
      }
    }
  }
  return { positions, normals, uvs, indices };
}

/** پرتوهای تاج خورشیدی: گلبرگ‌های باریک و نوک‌تیز در صفحهٔ استوا */
function buildCoronaRays(rBase: number, seed = 7): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pushRay = (az: number, length: number, width: number, lift: number) => {
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    const levels: Array<{ R: number; w: number; y: number }> = [
      { R: rBase, w: width, y: 0 },
      { R: rBase + length * 0.42, w: width * 0.62, y: lift * 0.35 },
      { R: rBase + length * 0.78, w: width * 0.26, y: lift * 0.78 },
      { R: rBase + length, w: 0, y: lift },
    ];
    const base = positions.length / 3;
    for (const p of levels) {
      positions.push(ca * p.R - sa * p.w, p.y, sa * p.R + ca * p.w);
      positions.push(ca * p.R + sa * p.w, p.y, sa * p.R - ca * p.w);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, 0, 0, 0);
    }
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    indices.push(base + 2, base + 3, base + 4, base + 3, base + 5, base + 4);
    indices.push(base + 4, base + 5, base + 6);
  };
  // ۱۶ پرتو روی دو کمان موجود پوسته (ربع برش‌خوردهٔ ۱۸۰° تا ۲۷۰° خالی می‌ماند)
  const rayAz: number[] = [];
  for (let i = 0; i < 8; i++) {
    rayAz.push((98 + (i / 7) * 76 + (rnd() - 0.5) * 9) * (Math.PI / 180));
    rayAz.push((278 + (i / 7) * 76 + (rnd() - 0.5) * 9) * (Math.PI / 180));
  }
  rayAz.forEach((az, i) => {
    const long = i % 4 === 0;
    const length = long ? 0.48 + rnd() * 0.34 : 0.2 + rnd() * 0.28;
    const width = 0.045 + rnd() * 0.07;
    const lift = (rnd() - 0.35) * 0.16;
    pushRay(az, length, width, lift);
  });
  return { positions, normals, uvs, indices };
}

/** نیزه‌های نور شراره روی یک ناحیهٔ فعال */
function buildFlareSpikes(normal: Vector3, centerR: number, size: number): GeoData {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const n = normal.clone().normalize();
  const ref = Math.abs(n.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const t1 = Vector3.Cross(n, ref).normalize();
  const t2 = Vector3.Cross(n, t1).normalize();
  const center = n.scale(centerR);
  const spike = (axis: Vector3, len: number, width: number, perp: Vector3) => {
    const base = positions.length / 3;
    const pts = [
      center.add(axis.scale(len * 0.12)).subtract(perp.scale(width)),
      center.add(axis.scale(len * 0.12)).add(perp.scale(width)),
      center.add(axis.scale(len * 0.55)).add(perp.scale(width * 0.45)),
      center.add(axis.scale(len * 0.55)).subtract(perp.scale(width * 0.45)),
      center.add(axis.scale(len)),
    ];
    for (const p of pts) {
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(0, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3, base + 3, base + 2, base + 4);
  };
  spike(t1, size * 1.05, size * 0.2, t2);
  spike(t1.scale(-1), size * 0.85, size * 0.17, t2);
  spike(t2, size, size * 0.19, t1);
  spike(t2.scale(-1), size * 0.9, size * 0.17, t1);
  spike(n, size * 1.85, size * 0.2, t1);
  const d1 = t1.add(t2).normalize();
  const d2 = t1.subtract(t2).normalize();
  spike(d1, size * 0.62, size * 0.13, d2);
  spike(d1.scale(-1), size * 0.58, size * 0.13, d2);
  return { positions, normals, uvs, indices };
}

function mergeGeo(list: GeoData[]): GeoData {
  const out: GeoData = { positions: [], normals: [], uvs: [], indices: [] };
  let offset = 0;
  for (const g of list) {
    for (const v of g.positions) out.positions.push(v);
    for (const v of g.normals) out.normals.push(v);
    for (const v of g.uvs) out.uvs.push(v);
    for (const i of g.indices) out.indices.push(i + offset);
    offset += g.positions.length / 3;
  }
  return out;
}

function makeMesh(name: string, geo: GeoData, scene: Scene): Mesh {
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = geo.positions;
  vd.normals = geo.normals;
  vd.uvs = geo.uvs;
  vd.indices = geo.indices;
  vd.applyToMesh(mesh, false);
  return mesh;
}

/* ============================================================
   انواع و API
============================================================ */
export interface WorkshopSceneCallbacks {
  onPickLayer?: (id: string) => void;
  onViewChange?: () => void;
  onReady?: () => void;
  onError?: (err: unknown) => void;
  getSelectedLayer?: () => string | null | undefined;
  selectedLayer?: string;
}

export interface WorkshopSceneState {
  body: string | null;
  layer: string | null;
  ready: boolean;
  backend: RenderBackend | null;
  quality?: string;
}

export interface WorkshopSceneApi {
  setBody(id: string): void;
  selectLayer(id: string | null): void;
  resetView(): void;
  getState(): WorkshopSceneState;
  dispose(): void;
}

interface LayerEntry {
  layer: WorkshopLayer;
  meshes: Mesh[];
  shellMat: PBRMaterial | StandardMaterial;
  cutMat: PBRMaterial;
  baseEmissive: number;
  baseCut: number;
  baseAlpha: number | null;
  glow: number;
  isPhoto: boolean;
}

interface BodyTextures {
  albedo?: BaseTexture;
  normal?: BaseTexture;
  clouds?: BaseTexture;
}

interface SunPulse {
  mat: StandardMaterial;
  base: number;
  amp: number;
  speed: number;
  phase: number;
}

interface SunFx {
  pulse: SunPulse[];
  granuleTex: DynamicTexture | null;
  granuleMat: PBRMaterial | null;
  rayMesh: Mesh | null;
  ejecta: ParticleHandle | null;
}

function loadHdrEnvironment(scene: Scene, url: string, size: number): Promise<HDRCubeTexture | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (t: HDRCubeTexture | null) => {
      if (!settled) {
        settled = true;
        resolve(t);
      }
    };
    try {
      const tex = new HDRCubeTexture(
        url,
        scene,
        size,
        false,
        true,
        false,
        true,
        () => done(tex),
        () => done(null)
      );
      // اگر بارگذاری بیش از حد طول کشید، صحنه بدون محیط HDR ادامه می‌دهد
      window.setTimeout(() => done(tex), 6000);
    } catch {
      done(null);
    }
  });
}

/* ============================================================
   نقطهٔ ورود همگام با API صف‌شونده (سازگار با قلاب‌های React)
============================================================ */
export function createWorkshopScene(container: HTMLElement, callbacks: WorkshopSceneCallbacks = {}): WorkshopSceneApi {
  let disposed = false;
  let impl: WorkshopImpl | null = null;
  let pendingBody: string | null = null;
  let pendingLayer: string | null = null;

  const api: WorkshopSceneApi = {
    setBody(id: string) {
      if (disposed) return;
      pendingBody = id;
      impl?.setBody(id);
    },
    selectLayer(id: string | null) {
      if (disposed) return;
      pendingLayer = id;
      impl?.selectLayer(id);
    },
    resetView() {
      impl?.resetView();
    },
    getState(): WorkshopSceneState {
      if (!impl) return { body: pendingBody || 'sun', layer: pendingLayer, ready: false, backend: null };
      return impl.getState();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      impl?.dispose();
      impl = null;
    },
  };

  (async () => {
    try {
      const built = await WorkshopImpl.create(container, callbacks, () => disposed);
      if (disposed || built.isDisposed()) {
        built.dispose();
        return;
      }
      impl = built;
      const startBody = pendingBody || 'sun';
      built.setBody(startBody);
      const startLayer = pendingLayer || callbacks.getSelectedLayer?.() || callbacks.selectedLayer || null;
      if (startLayer) built.selectLayer(startLayer);
      built.start();
      callbacks.onReady?.();
    } catch (err) {
      if (import.meta.env?.DEV) console.error('[workshop/babylon] init failed', err);
      callbacks.onError?.(err);
    }
  })();

  return api;
}

/* ============================================================
   پیاده‌سازی اصلی صحنه
============================================================ */
class WorkshopImpl {
  private scene: Scene;
  private engine: AbstractEngine;
  private canvas: HTMLCanvasElement;
  private container: HTMLElement;
  private callbacks: WorkshopSceneCallbacks;
  private quality: QualityProfile;
  private backend: RenderBackend;
  private disposed = false;
  private started = false;

  private cameraRig: ReturnType<typeof createOrbitCamera>;
  private postfx: PostFxHandle;
  private texturesOwned: BaseTexture[] = [];
  private texCache: Record<string, BodyTextures> = {};
  private ringTexture: DynamicTexture | null = null;
  private glowTexture: DynamicTexture | null = null;
  private nasaTex: Partial<Record<NasaTexKey, DynamicTexture>> = {};

  private keyLight!: DirectionalLight;
  private shadowGen: ShadowGenerator | null = null;
  private hemiLight!: HemisphericLight;
  private fillLight!: DirectionalLight;
  private rimLight!: DirectionalLight;
  private bodyLight!: PointLight;

  private skyMesh!: Mesh;
  private root!: TransformNode;
  private currentGroup: TransformNode | null = null;
  private currentBody: WorkshopBody | null = null;
  private layerEntries = new Map<string, LayerEntry>();
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private selArcNode: TransformNode | null = null;
  private selArcMat: StandardMaterial | null = null;
  private labelMesh: Mesh | null = null;
  private labelMat: StandardMaterial | null = null;
  private labelTex: DynamicTexture | null = null;
  private haloMesh: Mesh | null = null;
  private haloMat: StandardMaterial | null = null;
  private cloudsMesh: Mesh | null = null;
  private shadowCasters: Mesh[] = [];

  private plasma: ParticleHandle;
  private stardust: ParticleHandle;
  private probePivot: TransformNode | null = null;
  private probeRoot: TransformNode | null = null;
  private probeAnims: AnimationGroup[] = [];
  private probeReady = false;

  private pointerObs: ReturnType<Scene['onPointerObservable']['add']> | null = null;
  private resizeObs: ResizeObserver | null = null;
  private onWinResize = () => this.handleResize();
  private onContextLost = (e: Event) => e.preventDefault();

  private tAcc = 0;
  private lastNow = 0;
  private bodySpin = 0;
  private selectionPulse = 0;
  private boostSpring = new CriticalSpring(0, 5);
  private sunShellMat: PBRMaterial | null = null;
  private sunTex: DynamicTexture | null = null;
  private sunFx: SunFx | null = null;
  private selectPulse = 0;

  static async create(container: HTMLElement, callbacks: WorkshopSceneCallbacks, isCancelled: () => boolean): Promise<WorkshopImpl> {
    const canvas = document.createElement('canvas');
    canvas.className = 'scene-canvas astro-babylon-canvas';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.style.outline = 'none';
    canvas.setAttribute('aria-label', 'صحنهٔ سه‌بعدی ساختار اجرام منظومه شمسی');
    canvas.setAttribute('role', 'img');
    container.appendChild(canvas);
    if (isCancelled()) {
      canvas.remove();
      throw new Error('cancelled');
    }
    try {
      const engineHandle = await createAstroEngine(canvas, { preferWebGPU: true, antialias: true, adaptToDeviceRatio: true });
      if (isCancelled()) {
        engineHandle.dispose();
        canvas.remove();
        throw new Error('cancelled');
      }
      const impl = new WorkshopImpl(container, canvas, engineHandle.engine, engineHandle.backend, engineHandle.dispose, callbacks);
      await impl.bootstrap();
      return impl;
    } catch (err) {
      if (canvas.parentElement === container) canvas.remove();
      throw err;
    }
  }

  private constructor(
    container: HTMLElement,
    canvas: HTMLCanvasElement,
    engine: AbstractEngine,
    backend: RenderBackend,
    private disposeEngine: () => void,
    callbacks: WorkshopSceneCallbacks
  ) {
    this.container = container;
    this.canvas = canvas;
    this.engine = engine;
    this.backend = backend;
    this.callbacks = callbacks;
    container.dataset.renderer = backend;
    const overrides = qualityOverridesFromUrl();
    this.quality = overrides ? { ...detectQuality(), ...overrides } : detectQuality();

    // مقیاس رندر بهینه بر پایهٔ کیفیت و نسبت پیکسل دستگاه
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap);
    this.engine.setHardwareScalingLevel(1 / Math.max(0.5, dpr * this.quality.hardwareScaling));
    this.engine.resize();

    const scene = new Scene(this.engine);
    this.scene = scene;
    scene.clearColor = new Color4(0.004, 0.006, 0.018, 1);
    scene.ambientColor = new Color3(0.03, 0.04, 0.08);

    const radius = this.fitRadius();
    this.cameraRig = createOrbitCamera(scene, this.engine, canvas, {
      alpha: 0.78,
      beta: 1.02,
      radius,
      target: [0, 0, 0],
      minRadius: 4.2,
      maxRadius: 18,
      minBeta: 0.24,
      maxBeta: 1.48,
      fov: CAM_FOV,
    });

    this.postfx = createPostFx(scene, this.cameraRig.camera, {
      quality: this.quality,
      dofFocus: radius,
      bloomThreshold: 0.8,
      bloomWeight: 0.42,
      exposure: 1.02,
      contrast: 1.1,
      vignette: 2.1,
      grainIntensity: 4,
    });

    this.plasma = createPlasmaSystem(scene, this.quality);
    this.stardust = createStardust(scene, this.quality);
  }

  private fitRadius(): number {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const a = Math.max(0.45, w / h);
    const tanHalf = Math.tan(CAM_FOV / 2);
    const need = a < 0.95 ? 3.75 : 3.45;
    return Math.min(17, Math.max(6.6, need / (tanHalf * Math.min(a, 1))));
  }

  private track<T extends BaseTexture>(tex: T): T {
    this.texturesOwned.push(tex);
    return tex;
  }

  async bootstrap(): Promise<void> {
    const scene = this.scene;

    /* ---------- محیط HDR (نورپردازی PBR و بازتاب‌ها) ---------- */
    const hdrUrl = `${ASSET_BASE}assets/env/astro_space_1k.hdr`;
    const hdrSize = this.quality.tier === 'low' ? 128 : 256;
    const hdr = await loadHdrEnvironment(scene, hdrUrl, hdrSize);
    if (hdr) {
      scene.environmentTexture = hdr;
      scene.environmentIntensity = 0.95;
    }

    /* ---------- بافت‌های واقعی ناسا (اگر بارگذاری نشد، بافت رویه‌ای جایگزین می‌شود) ---------- */
    await this.loadWorkshopTextures();

    /* ---------- آسمان عمیق ---------- */
    scene.fogMode = Scene.FOGMODE_NONE;
    const skyTex = this.track(canvasTexture(scene, 'deep-sky', getDeepSkyCanvas(this.quality.tier), { anisotropy: 4 }));
    const skyMat = createUnlitTextureMaterial(scene, 'deep-sky-mat', skyTex, {});
    skyMat.albedoColor = new Color3(0.95, 0.97, 1.0);
    skyMat.backFaceCulling = false;
    skyMat.disableDepthWrite = false;
    skyMat.environmentIntensity = 0;
    this.skyMesh = makeMesh('sky-dome', this.flipForSky(buildSphereShell(430, TAU, 64, 40)), scene);
    this.skyMesh.material = skyMat;
    this.skyMesh.infiniteDistance = true;
    this.skyMesh.isPickable = false;
    this.skyMesh.applyFog = false;
    this.skyMesh.renderingGroupId = 0;

    /* ---------- نورها ---------- */
    this.hemiLight = new HemisphericLight('ambient', new Vector3(0.15, 1, 0.25), scene);
    this.hemiLight.intensity = 0.32;
    this.hemiLight.diffuse = new Color3(0.42, 0.5, 0.72);
    this.hemiLight.groundColor = new Color3(0.07, 0.08, 0.14);
    this.hemiLight.specular = new Color3(0.1, 0.12, 0.2);

    this.keyLight = new DirectionalLight('key', new Vector3(-0.54, -0.72, -0.45).normalize(), scene);
    this.keyLight.position = new Vector3(6.4, 8.6, 5.4);
    this.keyLight.intensity = 2.5;
    this.keyLight.diffuse = new Color3(1.0, 0.94, 0.86);
    this.keyLight.specular = new Color3(1.0, 0.95, 0.88);

    this.fillLight = new DirectionalLight('fill', new Vector3(0.62, 0.25, 0.7).normalize(), scene);
    this.fillLight.intensity = 0.55;
    this.fillLight.diffuse = new Color3(0.42, 0.54, 1.0);
    this.fillLight.specular = new Color3(0.35, 0.45, 0.8);

    this.rimLight = new DirectionalLight('rim', new Vector3(0.22, -0.5, 0.82).normalize(), scene);
    this.rimLight.intensity = 0.7;
    this.rimLight.diffuse = new Color3(0.62, 0.78, 1.0);
    this.rimLight.specular = new Color3(0.6, 0.75, 1.0);

    this.bodyLight = new PointLight('body-glow', new Vector3(3.6, 2.6, 3.6), scene);
    this.bodyLight.intensity = 26;
    this.bodyLight.range = 26;
    this.bodyLight.diffuse = new Color3(1.0, 0.88, 0.68);

    // سایه‌های نرم PCF (در صورت پشتیبانی موتور)
    try {
      const gen = new ShadowGenerator(this.quality.shadowMapSize, this.keyLight);
      gen.usePercentageCloserFiltering = true;
      gen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
      gen.bias = 0.0018;
      gen.normalBias = 0.025;
      gen.darkness = 0.08;
      this.shadowGen = gen;
    } catch (err) {
      this.shadowGen = null;
      if (import.meta.env?.DEV) console.warn('[workshop/babylon] سایه‌ها غیرفعال شد:', err);
    }

    this.root = new TransformNode('workshop-root', scene);

    /* ---------- نشانگرهای انتخاب ---------- */
    this.selArcMat = createAdditiveMaterial(scene, 'sel-arc-mat', '#ffd166', 0.92, false);

    /* ---------- ذرات و کاوشگر ---------- */
    this.stardust.start();

    // بارگذاری مدل GLB کاوشگر (بدون توقف صحنه در صورت خطا)
    try {
      const glbUrl = `${ASSET_BASE}assets/models/workshop_probe.glb`;
      const glb = await loadGlb(scene, glbUrl);
      this.setupProbe(glb.meshes, glb.animationGroups);
    } catch (err) {
      if (import.meta.env?.DEV) console.warn('[workshop/babylon] بارگذاری GLB کاوشگر ناموفق بود:', err);
    }

    /* ---------- رویدادها ---------- */
    this.bindPointer();
    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(this.container);
    window.addEventListener('resize', this.onWinResize);
    this.canvas.addEventListener('webglcontextlost', this.onContextLost as EventListener, false);

    // اطمینان از بارگذاری فونت برای برچسب فارسی
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!this.disposed && this.currentBody) this.refreshLabel();
      });
    }
  }

  /** چرخش UV آسمان برای دیدن داخل کره (BackFace با پوشش کامل) */
  private flipForSky(geo: GeoData): GeoData {
    const idx = geo.indices;
    const flipped: number[] = [];
    for (let i = 0; i < idx.length; i += 3) flipped.push(idx[i], idx[i + 2], idx[i + 1]);
    return { ...geo, indices: flipped };
  }

  /* ---------- کاوشگر GLB ---------- */
  private setupProbe(meshes: AbstractMesh[], animGroups: AnimationGroup[]): void {
    if (!meshes.length) return;
    const scene = this.scene;
    const root = meshes[0] as TransformNode;
    const pivot = new TransformNode('probe-pivot', scene);
    root.parent = pivot;
    root.scaling.setAll(0.3);
    root.rotation.y = 0.5;

    // بافت سلول‌های خورشیدی رویه‌ای برای بال‌های کاوشگر
    const solarTex = this.track(canvasTexture(scene, 'probe-solar-tex', this.makeSolarCellCanvas(), { anisotropy: 4 }));
    const glowTex = this.glowTexture ?? (this.glowTexture = this.track(canvasTexture(scene, 'glow-tex', getGlowCanvas(), { hasAlpha: true, wrap: false })));

    for (const m of meshes) {
      if (m.getTotalVertices && m.getTotalVertices() > 0) {
        m.isPickable = false;
        m.receiveShadows = false;
      }
      const mat = m.material;
      if (mat instanceof PBRMaterial) {
        const name = mat.name;
        mat.environmentIntensity = 1.1;
        if (name.includes('ProbeSolar')) {
          mat.albedoTexture = solarTex;
          mat.albedoColor = new Color3(1, 1, 1);
          mat.metallic = 0.55;
          mat.roughness = 0.2;
          mat.emissiveColor = new Color3(0.02, 0.05, 0.12);
          mat.emissiveIntensity = 0.35;
        } else if (name.includes('ProbeGold')) {
          mat.albedoColor = new Color3(1.0, 0.74, 0.28);
          mat.metallic = 1.0;
          mat.roughness = 0.26;
          mat.environmentIntensity = 1.45;
          mat.emissiveColor = new Color3(0.22, 0.13, 0.03);
          mat.emissiveIntensity = 0.25;
        } else if (name.includes('ProbeWhite')) {
          mat.albedoColor = new Color3(0.82, 0.85, 0.9);
          mat.metallic = 0.3;
          mat.roughness = 0.42;
          mat.environmentIntensity = 1.0;
        } else if (name.includes('ProbeGlow')) {
          mat.emissiveColor = new Color3(0.25, 0.85, 1.0);
          mat.emissiveIntensity = 2.4;
          mat.albedoColor = new Color3(0.05, 0.2, 0.3);
        } else if (name.includes('ProbeHull') || name.includes('ProbeDark')) {
          mat.metallic = Math.max(mat.metallic ?? 0.6, 0.7);
          mat.roughness = Math.min(mat.roughness ?? 0.5, 0.45);
          mat.environmentIntensity = 1.05;
        } else if (name.includes('ProbeDish')) {
          mat.albedoColor = new Color3(0.88, 0.9, 0.94);
          mat.metallic = 0.42;
          mat.roughness = 0.3;
          mat.environmentIntensity = 1.15;
        }
      }
    }
    // اگر متریال‌های glTF پردازش نشده بودند، حداقل بازتاب محیطی بگیرند
    void glowTex;
    this.probePivot = pivot;
    this.probeRoot = root;
    this.probeAnims = animGroups;
    for (const g of animGroups) {
      try {
        g.start(true, 1.0);
      } catch {
        /* بی‌صدا */
      }
    }
    this.probeReady = true;
  }

  private makeSolarCellCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#071433';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const x = i * 32 + 2;
        const y = j * 32 + 2;
        const grd = g.createLinearGradient(x, y, x + 28, y + 28);
        grd.addColorStop(0, '#1a3f8e');
        grd.addColorStop(0.55, '#0c2358');
        grd.addColorStop(1, '#081638');
        g.fillStyle = grd;
        g.fillRect(x, y, 28, 28);
        g.strokeStyle = 'rgba(210,190,140,0.55)';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, 27, 27);
        g.strokeStyle = 'rgba(160,190,255,0.22)';
        g.beginPath();
        g.moveTo(x + 14, y + 1);
        g.lineTo(x + 14, y + 27);
        g.stroke();
      }
    }
    return c;
  }

  /** بارگذاری موازی عکس‌های واقعی ناسا به‌صورت DynamicTexture برای هر صحنه */
  private async loadWorkshopTextures(): Promise<void> {
    const keys = Object.keys(WORKSHOP_TEX_FILES) as NasaTexKey[];
    await Promise.all(
      keys.map(async (key) => {
        try {
          const canvas = await loadNasaCanvas(key);
          if (this.disposed) return;
          const linear = key === 'earth_normal';
          const alpha = key === 'earth_clouds' || key === 'saturn_ring';
          this.nasaTex[key] = this.track(
            canvasTexture(this.scene, `nasa-${key}`, canvas, {
              anisotropy: this.quality.anisotropy,
              hasAlpha: alpha,
              gammaSpace: !linear,
            })
          );
        } catch (err) {
          if (import.meta.env?.DEV) console.warn(`[workshop] بافت واقعی ${key} بارگذاری نشد؛ نسخهٔ رویه‌ای جایگزین می‌شود:`, err);
        }
      })
    );
  }

  /* ---------- بافت‌های هر جسم (تولید تنبل + کش) ---------- */
  private texturesForBody(id: string): BodyTextures {
    if (this.texCache[id]) return this.texCache[id];
    const scene = this.scene;
    const aniso = this.quality.anisotropy;
    const out: BodyTextures = {};
    const fallbackTex = (
      name: string,
      canvas: HTMLCanvasElement | null | undefined,
      opts: { gammaSpace?: boolean; hasAlpha?: boolean } = {}
    ): DynamicTexture | undefined => {
      if (!canvas) return undefined;
      return this.track(canvasTexture(scene, name, canvas, { anisotropy: aniso, ...opts }));
    };
    if (id === 'earth') {
      const maps = getEarthMaps();
      out.albedo = this.nasaTex.earth_day || fallbackTex('earth-albedo', maps.albedo);
      out.normal = this.nasaTex.earth_normal || fallbackTex('earth-normal', maps.normal, { gammaSpace: false });
      out.clouds = this.nasaTex.earth_clouds || fallbackTex('earth-clouds', maps.clouds, { hasAlpha: true });
    } else if (id === 'moon' || id === 'mercury' || id === 'mars') {
      const maps = getRockyMaps(id);
      const real = this.nasaTex[id as NasaTexKey];
      out.albedo = real || fallbackTex(`${id}-albedo`, maps.albedo);
      if (real) {
        // نقشهٔ برجستگی از روشنایی همان عکس واقعی ساخته می‌شود تا گودال‌ها و ناهمواری‌ها برجسته شوند
        const srcCanvas = _nasaCanvasCache[id as NasaTexKey] || maps.albedo;
        const norm = normalCanvasFromAlbedo(srcCanvas, id === 'moon' ? 3.8 : 2.8);
        out.normal = fallbackTex(`${id}-normal-real`, norm, { gammaSpace: false });
      } else if (maps.normal) {
        out.normal = fallbackTex(`${id}-normal`, maps.normal, { gammaSpace: false });
      }
    } else if (id === 'sun') {
      this.sunTex = this.nasaTex.sun || this.track(canvasTexture(scene, 'sun-photosphere', getSunCanvas(), { anisotropy: aniso }));
      out.albedo = this.sunTex;
    } else {
      const real = this.nasaTex[id as NasaTexKey];
      out.albedo = real || fallbackTex(`${id}-albedo`, getPlanetCanvas(id));
    }
    this.texCache[id] = out;
    return out;
  }

  private ringTex(): DynamicTexture {
    if (this.ringTexture) return this.ringTexture;
    const real = this.nasaTex.saturn_ring;
    this.ringTexture = real || this.track(canvasTexture(this.scene, 'saturn-ring', getRingCanvas(), { hasAlpha: true, anisotropy: this.quality.anisotropy }));
    return this.ringTexture;
  }

  /* ---------- ساخت جسم برش‌خورده ---------- */
  setBody(id: string): void {
    if (this.disposed) return;
    const body = WORKSHOP_BY_ID[id];
    if (!body) return;
    if (this.currentBody && this.currentBody.id === id) return;
    try {
      this.disposeCurrentBody();
    } catch (err) {
      if (import.meta.env?.DEV) console.warn('[workshop] پاک‌سازی جسم قبلی با خطا روبه‌رو شد:', err);
      this.currentGroup = null;
      this.layerEntries.clear();
    }
    this.currentBody = body;
    this.currentGroup = new TransformNode(`body-${id}`, this.scene);
    this.currentGroup.parent = this.root;
    this.currentGroup.rotation.y = Math.PI;
    this.layerEntries.clear();
    this.shadowCasters = [];
    this.sunShellMat = null;

    const scene = this.scene;
    const texLayer = TEXTURE_LAYER[id];
    const hazeList = HAZE_LAYERS[id] || [];
    const bodyTex = this.texturesForBody(id);
    const [segBase, ringBase] = this.quality.shellSeg;
    const bodyColor = Color3.FromHexString(body.color);

    body.layers.forEach((layer, layerIdx) => {
      const rOut = BODY_R * layer.span[0];
      const rIn = BODY_R * layer.span[1];
      const depth = layerIdx / Math.max(1, body.layers.length - 1); // ۰ بیرون تا ۱ درون (هسته داغ‌تر)
      const isTex = layer.id === texLayer;
      const isHaze = hazeList.includes(layer.id);
      const col = Color3.FromHexString(layer.color);
      const ratio = Math.max(0.35, rOut / BODY_R);
      const seg = Math.max(22, Math.round(segBase * Math.pow(ratio, 0.72)));
      const rings = Math.max(14, Math.round(ringBase * Math.pow(ratio, 0.72)));
      const shellGeo = buildSphereShell(rOut, PHI_LEN, seg, rings);
      const shellMesh = makeMesh(`shell-${id}-${layer.id}`, shellGeo, scene);
      shellMesh.parent = this.currentGroup;
      shellMesh.metadata = { layerId: layer.id };
      shellMesh.isPickable = true;
      shellMesh.receiveShadows = true;

      let shellMat: PBRMaterial | StandardMaterial;
      let baseEmissive = 0;
      let baseAlpha: number | null = null;
      let isPhoto = false;

      if (isTex && id === 'sun') {
        // شیدسپهر: تابناک و زنده با بافت دانه‌های همرفتی
        const m = createPbrMaterial(scene, `sun-photo-${id}`, {
          albedoColor: '#000000',
          albedoTexture: bodyTex.albedo ?? null,
          emissiveColor: '#ffffff',
          emissiveTexture: bodyTex.albedo ?? null,
          emissiveIntensity: 1.95,
          metallic: 0,
          roughness: 1,
          environmentIntensity: 0.25,
          doubleSided: true,
        });
        shellMat = m;
        baseEmissive = 1.95;
        this.sunShellMat = m;
        isPhoto = true;
      } else if (isHaze) {
        const hazeOpacity = id === 'sun' ? (layer.id === 'corona' ? 0.055 : 0.085) : layer.id === 'exosphere' ? 0.075 : 0.11;
        const m = createAdditiveMaterial(scene, `haze-${id}-${layer.id}`, col, hazeOpacity, true);
        shellMat = m;
        baseAlpha = hazeOpacity;
      } else if (isTex) {
        const rocky = id === 'moon' || id === 'mercury' || id === 'mars';
        const gas = id === 'jupiter' || id === 'saturn' || id === 'uranus' || id === 'neptune';
        const m = createPbrMaterial(scene, `surface-${id}-${layer.id}`, {
          albedoColor: id === 'venus' ? '#fff3d6' : '#ffffff',
          albedoTexture: bodyTex.albedo ?? null,
          bumpTexture: bodyTex.normal ?? null,
          bumpLevel: rocky ? 0.95 : id === 'earth' ? 0.85 : 0.5,
          roughness: rocky ? 0.9 : gas ? 0.58 : 0.68,
          metallic: 0.02,
          environmentIntensity: rocky ? 0.55 : gas ? 0.7 : 0.8,
          emissiveColor: id === 'venus' ? '#4a3418' : id === 'earth' ? '#061020' : '#080a14',
          emissiveIntensity: id === 'venus' ? 0.22 : gas ? 0.14 : 0.08,
          doubleSided: true,
        });
        shellMat = m;
        baseEmissive = m.emissiveIntensity;
      } else {
        const metal = (id === 'jupiter' || id === 'saturn') && (layer.id === 'metallic-hydrogen' || layer.id === 'liquid-hydrogen');
        const isCore = id === 'sun' && layer.id === 'core';
        const m = createPbrMaterial(scene, `layer-${id}-${layer.id}`, {
          albedoColor: isCore
            ? Color3.FromHexString('#fff3d2')
            : metal
              ? Color3.Lerp(col, new Color3(0.72, 0.78, 0.88), 0.55)
              : col.scale(0.86),
          roughness: isCore ? 0.5 : metal ? 0.22 : 0.64,
          metallic: isCore ? 0 : metal ? 0.88 : 0.06,
          environmentIntensity: metal ? 1.45 : isCore ? 0.06 : 0.65,
          emissiveColor: isCore ? Color3.FromHexString('#ffe6a8') : col,
          emissiveIntensity: isCore ? 1.7 : (id === 'sun' ? 0.06 : 0.04) + depth * (id === 'sun' ? 0.3 : 0.2),
          doubleSided: true,
        });
        shellMat = m;
        baseEmissive = m.emissiveIntensity;
      }
      shellMesh.material = shellMat;

      // صفحه‌های برش (دو نیم‌حلقه، یک مش)
      const heat = (id === 'sun' ? 0.34 : 0.26) + depth * (id === 'sun' ? 0.72 : 0.78);
      const isCoreCut = id === 'sun' && layer.id === 'core';
      const cutColor = isCoreCut
        ? Color3.FromHexString('#fff3cf')
        : isTex && id === 'sun'
          ? Color3.FromHexString('#ffc247')
          : id === 'earth' && layer.id === 'atmosphere'
            ? Color3.FromHexString('#4f9bff')
            : col;
      const cutMat = createPbrMaterial(scene, `cut-${id}-${layer.id}`, {
        albedoColor: isCoreCut ? Color3.FromHexString('#fff0c4') : cutColor.scale(isHaze ? 0.35 : 0.16),
        roughness: isCoreCut ? 0.5 : 0.78,
        metallic: isCoreCut ? 0 : 0.04,
        emissiveColor: isCoreCut ? Color3.FromHexString('#ffefbf') : col,
        emissiveIntensity: isHaze ? 0.07 : isCoreCut ? 1.7 : (id === 'sun' ? 0.34 + depth * 0.72 : 0.26 + depth * 0.78),
        environmentIntensity: isCoreCut ? 0.06 : 0.18,
        doubleSided: true,
      });
      cutMat.twoSidedLighting = true;
      const cutGeo = mergeGeo([buildCutSector(rIn, rOut, 0, 46, 0), buildCutSector(rIn, rOut, 1, 46, 0)]);
      const cutMesh = makeMesh(`cut-${id}-${layer.id}`, cutGeo, scene);
      cutMesh.parent = this.currentGroup;
      cutMesh.metadata = { layerId: layer.id };
      cutMesh.isPickable = true;
      cutMesh.receiveShadows = true;
      cutMesh.material = cutMat;

      this.layerEntries.set(layer.id, {
        layer,
        meshes: [shellMesh, cutMesh],
        shellMat,
        cutMat,
        baseEmissive,
        baseCut: cutMat.emissiveIntensity,
        baseAlpha,
        glow: 0,
        isPhoto,
      });

      // سایه‌اندازها: پوسته‌های توپر بیرونی
      if (!isHaze && rOut >= BODY_R * 0.88 && this.shadowGen) {
        try {
          this.shadowGen.addShadowCaster(shellMesh, false);
          this.shadowCasters.push(shellMesh);
        } catch {
          /* بی‌صدا */
        }
      }
    });

    // ابرهای زمین: پوستهٔ نازک تزئینی روی پوستهٔ زمین
    if (id === 'earth' && bodyTex.clouds) {
      const crustLayer = body.layers.find((l) => l.id === texLayer);
      const rC = BODY_R * (crustLayer ? crustLayer.span[0] : 1) * 1.004;
      const cloudMat = createPbrMaterial(scene, 'earth-clouds-mat', {
        albedoColor: '#ffffff',
        albedoTexture: bodyTex.clouds,
        metallic: 0,
        roughness: 1,
        environmentIntensity: 0.4,
        alpha: 0.62,
        transparent: true,
        doubleSided: true,
        alphaFromTexture: true,
      });
      cloudMat.useAlphaFromAlbedoTexture = true;
      cloudMat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
      cloudMat.emissiveColor = new Color3(0.12, 0.14, 0.18);
      cloudMat.emissiveIntensity = 0.25;
      const cloudMesh = makeMesh('earth-cloud-shell', buildSphereShell(rC, PHI_LEN, 64, 40), scene);
      cloudMesh.parent = this.currentGroup;
      cloudMesh.material = cloudMat;
      cloudMesh.isPickable = false;
      this.cloudsMesh = cloudMesh;
    }

    // هالهٔ درخشش دور جسم
    if (id !== 'moon' && id !== 'mercury' && id !== 'mars') {
      const haloColor = id === 'sun' ? '#ffb45a' : id === 'earth' ? '#4b9bff' : id === 'venus' ? '#ffcf8a' : bodyColor;
      const haloR = BODY_R * (id === 'sun' ? 1.2 : 1.14);
      const haloMat = createAdditiveMaterial(scene, 'body-halo', haloColor, id === 'sun' ? 0.035 : 0.04, true);
      const halo = makeMesh('body-halo-mesh', buildSphereShell(haloR, TAU, 40, 24), scene);
      halo.parent = this.root;
      halo.material = haloMat;
      halo.isPickable = false;
      halo.receiveShadows = false;
      this.haloMesh = halo;
      this.haloMat = haloMat;
    }

    // جزئیات مدل خورشید: لکه‌ها، دانه‌های متحرک، سلول‌های همرفتی، زبانه‌ها، تاج و شراره
    // اگر روی دستگاهی بخشی از جزئیات تزئینی خطا داد، خود مدل لایه‌ها باید سالم باز شود
    if (id === 'sun') {
      try {
        this.buildSunDetail();
      } catch (err) {
        if (import.meta.env?.DEV) console.warn('[workshop] جزئیات تزئینی خورشید ساخته نشد:', err);
        this.sunFx = null;
      }
    }

    // حلقه‌های کیوان
    if (id === 'saturn') {
      const ringMat = createPbrMaterial(scene, 'saturn-rings-mat', {
        albedoColor: '#ffffff',
        albedoTexture: this.ringTex(),
        metallic: 0.0,
        roughness: 0.85,
        environmentIntensity: 0.35,
        alpha: 0.92,
        transparent: true,
        doubleSided: true,
        alphaFromTexture: true,
        unlit: false,
      });
      ringMat.useAlphaFromAlbedoTexture = true;
      ringMat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
      ringMat.emissiveColor = new Color3(0.2, 0.17, 0.13);
      ringMat.emissiveIntensity = 0.22;
      ringMat.alpha = 0.85;
      ringMat.backFaceCulling = false;
      const ring = makeMesh('saturn-rings', buildRing(BODY_R * 1.35, BODY_R * 2.35, 110), scene);
      ring.parent = this.currentGroup;
      ring.material = ringMat;
      ring.isPickable = false;
      ring.rotation.x = -0.42;
      ring.rotation.z = 0.16;
    }

    // نشانگر لایهٔ انتخاب‌شده
    this.selArcNode = new TransformNode('selection-arc', scene);
    this.selArcNode.parent = this.currentGroup;

    // انتخاب اولیه
    const preferred = this.selectedId && body.layers.some((l) => l.id === this.selectedId) ? this.selectedId : body.layers[0].id;
    this.selectedId = null;
    this.hoveredId = null;
    this.setSelectedLayer(preferred, false);
    if (this.pointerObs) {
      // اطمینان از اینکه رویدادهای اشاره روی مش‌های تازه کار می‌کنند
      void this.pointerObs;
    }
    this.refreshLabel();
  }

  /* ---------- جزئیات مدل خورشید ---------- */
  private buildSunDetail(): void {
    const group = this.currentGroup;
    if (!group) return;
    const scene = this.scene;
    const fx: SunFx = { pulse: [], granuleTex: null, granuleMat: null, rayMesh: null, ejecta: null };
    const addMesh = (name: string, geo: GeoData, mat: StandardMaterial | PBRMaterial): Mesh => {
      const mesh = makeMesh(name, geo, scene);
      mesh.parent = group;
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      return mesh;
    };
    const rPhoto = BODY_R * 1.035;

    // ۱) لکه‌های خورشیدی سه‌بعدی: نیم‌سایهٔ گرم و مرکز تیره
    const penMat = new PBRMaterial('sun-spot-pen', scene);
    penMat.unlit = true;
    penMat.albedoColor = Color3.FromHexString('#6e2b0c');
    penMat.backFaceCulling = false;
    penMat.environmentIntensity = 0;
    const umbMat = new PBRMaterial('sun-spot-umb', scene);
    umbMat.unlit = true;
    umbMat.albedoColor = Color3.FromHexString('#170502');
    umbMat.backFaceCulling = false;
    umbMat.environmentIntensity = 0;
    // آزیموت‌ها در دستگاه محلی گروه‌اند؛ ربع برش‌خورده (۱۸۰° تا ۲۷۰°) خالی است و لکه‌ها روی پوستهٔ موجودند
    const spots: Array<{ az: number; lat: number; umb: number; pen: number }> = [
      { az: 112, lat: 18, umb: 2.2, pen: 3.9 },
      { az: 136, lat: -20, umb: 2.8, pen: 4.7 },
      { az: 162, lat: 8, umb: 2.1, pen: 3.6 },
      { az: 288, lat: 12, umb: 2.3, pen: 4.0 },
      { az: 314, lat: -18, umb: 2.7, pen: 4.5 },
      { az: 338, lat: 26, umb: 1.9, pen: 3.3 },
      { az: 96, lat: -8, umb: 1.7, pen: 3.0 },
    ];
    const spotPen: GeoData[] = [];
    const spotUmb: GeoData[] = [];
    for (const s of spots) {
      const d = sunDir(s.az, s.lat);
      spotPen.push(buildSpherePatch(d, (s.pen * Math.PI) / 180, rPhoto + 0.007, 4, 22));
      spotUmb.push(buildSpherePatch(d, (s.umb * Math.PI) / 180, rPhoto + 0.013, 3, 18));
    }
    addMesh('sun-spots-pen', mergeGeo(spotPen), penMat);
    addMesh('sun-spots-umb', mergeGeo(spotUmb), umbMat);

    // ۲) پوستهٔ نازک و متحرک دانه‌های همرفتی روی شیدسپهر
    const granTex = canvasTexture(scene, 'sun-granule-tex', getSunGranuleCanvas(), {
      hasAlpha: true,
      anisotropy: this.quality.anisotropy,
    });
    const granMat = new PBRMaterial('sun-granule-mat', scene);
    granMat.unlit = true;
    granMat.albedoTexture = granTex;
    granMat.albedoColor = new Color3(1, 1, 1);
    granMat.useAlphaFromAlbedoTexture = true;
    granMat.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    granMat.alpha = 0.55;
    granMat.backFaceCulling = false;
    granMat.disableDepthWrite = true;
    granMat.environmentIntensity = 0;
    addMesh('sun-granule-shell', buildSphereShell(rPhoto + 0.004, PHI_LEN, 72, 46), granMat);
    fx.granuleTex = granTex;
    fx.granuleMat = granMat;

    // ۳) سلول‌های همرفتی و مسیر زیگزاگی فوتون‌ها روی صفحه‌های برش
    const convMat = createAdditiveMaterial(scene, 'sun-conv-mat', '#ffd28c', 0.72, true);
    addMesh('sun-conv-cells', buildCutConvectionRings(), convMat);
    fx.pulse.push({ mat: convMat, base: 0.68, amp: 0.16, speed: 1.5, phase: 0 });
    const photonMat = createAdditiveMaterial(scene, 'sun-photon-mat', '#ffe8ae', 0.42, true);
    addMesh('sun-photon-paths', buildPhotonPaths(), photonMat);
    fx.pulse.push({ mat: photonMat, base: 0.36, amp: 0.16, speed: 2.1, phase: 1.3 });

    // ۴) درخشش هسته
    const coreGlowMat = createAdditiveMaterial(scene, 'sun-core-glow', '#fff0c2', 0.2, true);
    addMesh('sun-core-glow-mesh', buildSphereShell(BODY_R * 0.33, TAU, 28, 18), coreGlowMat);
    fx.pulse.push({ mat: coreGlowMat, base: 0.19, amp: 0.06, speed: 1.8, phase: 0.5 });

    // ۵) زبانه‌های خورشیدی: کمان‌های پلاسما روی لبهٔ خورشید
    const loopDefs: Array<{ az: number; lat: number; span: number; height: number; color: string; phase: number }> = [
      { az: 122, lat: 16, span: 9, height: 0.36, color: '#ff6a3a', phase: 0.2 },
      { az: 150, lat: -27, span: 10, height: 0.44, color: '#ff8a4a', phase: 1.1 },
      { az: 163, lat: 30, span: 7, height: 0.28, color: '#ffb35c', phase: 2.3 },
      { az: 292, lat: -14, span: 9, height: 0.36, color: '#ff5a2e', phase: 3.0 },
      { az: 318, lat: 22, span: 10, height: 0.4, color: '#ff7a40', phase: 4.1 },
      { az: 44, lat: 4, span: 9, height: 0.33, color: '#ff6f3c', phase: 5.2 },
    ];
    const footR = BODY_R * 1.037;
    loopDefs.forEach((lp, idx) => {
      const dA = sunDir(lp.az - lp.span, lp.lat);
      const dB = sunDir(lp.az + lp.span, lp.lat);
      const pts: Vector3[] = [];
      const samples = 26;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const dir = dA.scale(1 - u).addInPlace(dB.scale(u)).normalize();
        const r = footR + lp.height * Math.pow(Math.sin(Math.PI * u), 0.85);
        pts.push(dir.scale(r));
      }
      const geo = buildTubePath(pts, (u) => 0.015 + 0.036 * Math.pow(Math.sin(Math.PI * u), 0.7), 6);
      const mat = createAdditiveMaterial(scene, `sun-loop-mat-${idx}`, lp.color, 0.72, true);
      addMesh(`sun-loop-${idx}`, geo, mat);
      fx.pulse.push({ mat, base: 0.62, amp: 0.2, speed: 1.1 + idx * 0.17, phase: lp.phase });
    });

    // ۶) پرتوهای تاج خورشیدی
    const rayMat = createAdditiveMaterial(scene, 'sun-corona-rays-mat', '#ffdca0', 0.3, true);
    const rayMesh = addMesh('sun-corona-rays', buildCoronaRays(BODY_R * 1.115, 7), rayMat);
    fx.rayMesh = rayMesh;
    fx.pulse.push({ mat: rayMat, base: 0.26, amp: 0.09, speed: 0.9, phase: 0.8 });

    // ۷) شراره و فوارهٔ پلاسما روی ناحیهٔ فعال
    const flareDir = sunDir(132, 14);
    const flareMat = createAdditiveMaterial(scene, 'sun-flare-mat', '#fff1c8', 0.85, true);
    addMesh('sun-flare', buildFlareSpikes(flareDir, BODY_R * 1.05, 0.34), flareMat);
    fx.pulse.push({ mat: flareMat, base: 0.68, amp: 0.28, speed: 5.1, phase: 0.6 });
    const anchor = makeMesh('sun-ejecta-anchor', buildSphereShell(0.02, TAU, 4, 2), scene);
    anchor.parent = group;
    anchor.position.copyFrom(flareDir.scale(BODY_R * 1.065));
    anchor.isVisible = false;
    anchor.isPickable = false;
    try {
      fx.ejecta = createSunEjectaSystem(scene, this.quality, anchor, flareDir);
      fx.ejecta.start();
    } catch {
      fx.ejecta = null;
    }

    this.sunFx = fx;
  }

  private disposeCurrentBody(): void {
    if (this.sunFx) {
      try {
        this.sunFx.ejecta?.dispose();
      } catch {
        /* بی‌صدا */
      }
      this.sunFx = null;
    }
    if (this.currentGroup) {
      if (this.haloMesh) {
        this.haloMesh.dispose();
        this.haloMat?.dispose();
        this.haloMesh = null;
        this.haloMat = null;
      }
      if (this.labelMesh) {
        this.labelMesh.dispose();
        this.labelMesh = null;
      }
      if (this.labelMat) {
        this.labelMat.dispose();
        this.labelMat = null;
      }
      if (this.labelTex) {
        this.labelTex.dispose();
        this.labelTex = null;
      }
      if (this.shadowGen) {
        try {
          for (const m of this.shadowCasters) this.shadowGen.removeShadowCaster(m, false);
        } catch {
          /* بی‌صدا */
        }
      }
      this.shadowCasters = [];
      // متریال‌ها و مش‌های همین جسم
      this.layerEntries.forEach((entry) => {
        // متریال پوسته و برش (بافت‌ها در texCache می‌مانند)
        entry.meshes.forEach((m) => m.dispose());
      });
      this.selArcNode?.dispose();
      this.selArcNode = null;
      this.cloudsMesh = null;
      // متریال‌ها آزاد می‌شوند اما بافت‌های کش‌شده (ناسا/رویه‌ای) برای بازگشت دوباره به جسم نگه داشته می‌شوند
      const groupRef = this.currentGroup;
      const mats = new Set<{ dispose: (forceEffect?: boolean, forceTextures?: boolean) => void }>();
      groupRef.getDescendants(false).forEach((o) => {
        const mat = (o as unknown as { material?: unknown }).material;
        if (Array.isArray(mat)) mat.forEach((m) => m && mats.add(m as { dispose: (a?: boolean, b?: boolean) => void }));
        else if (mat) mats.add(mat as { dispose: (a?: boolean, b?: boolean) => void });
      });
      groupRef.dispose(false, false);
      mats.forEach((m) => {
        try {
          m.dispose(false, false);
        } catch {
          /* بی‌صدا */
        }
      });
      this.currentGroup = null;
      this.layerEntries.clear();
    }
    this.currentBody = null;
  }

  /* ---------- انتخاب، هاور و برچسب ---------- */
  setSelectedLayer(id: string | null, interactive = true): void {
    if (!this.currentBody) return;
    const body = this.currentBody;
    const layer = body.layers.find((l) => l.id === id) || body.layers[0];
    const changed = this.selectedId !== layer.id;
    this.selectedId = layer.id;
    this.rebuildSelectionArc(layer);
    if (changed) {
      this.selectPulse = interactive ? 1 : Math.max(this.selectPulse, 0.6);
      this.boostSpring.value = Math.max(this.boostSpring.value, interactive ? 0.8 : 0.5);
    }
    this.refreshLabel();
    void this.callbacks.onViewChange;
  }

  selectLayer(id: string | null): void {
    if (this.disposed) return;
    if (id === null || id === undefined) return;
    this.setSelectedLayer(id, true);
  }

  private rebuildSelectionArc(layer: WorkshopLayer): void {
    if (!this.selArcNode) return;
    const kids = this.selArcNode.getChildMeshes(false);
    for (const k of kids) k.dispose();
    const rOut = BODY_R * layer.span[0] + 0.02;
    const rIn = Math.max(0.02, rOut - 0.058);
    const geo = mergeGeo([
      buildCutSector(rIn, rOut, 0, 48, -0.009),
      buildCutSector(rIn, rOut, 1, 48, -0.009),
      buildEquatorArc(rOut, 0.042, PHI_LEN, 72, 0),
    ]);
    const mesh = makeMesh('sel-arc', geo, this.scene);
    mesh.parent = this.selArcNode;
    mesh.material = this.selArcMat!;
    mesh.isPickable = false;
    mesh.receiveShadows = false;
  }

  private refreshLabel(): void {
    if (!this.currentBody) return;
    const layer = this.currentBody.layers.find((l) => l.id === this.selectedId) || this.currentBody.layers[0];
    if (this.labelMesh) {
      this.labelMesh.dispose();
      this.labelMesh = null;
    }
    if (this.labelMat) {
      this.labelMat.dispose();
      this.labelMat = null;
    }
    if (this.labelTex) {
      this.labelTex.dispose();
      this.labelTex = null;
    }
    const { canvas, aspect } = makeLabelCanvas(layer.fa);
    const tex = canvasTexture(this.scene, `label-${layer.id}`, canvas, { hasAlpha: true, wrap: false, anisotropy: 2 });
    this.labelTex = tex;
    const lm = createPbrMaterial(this.scene, 'label-mat', {
      albedoColor: '#ffffff',
      albedoTexture: tex,
      unlit: true,
      alphaFromTexture: true,
      transparent: true,
      alpha: 1,
      doubleSided: true,
      environmentIntensity: 0,
    });
    lm.useAlphaFromAlbedoTexture = true;
    lm.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    lm.backFaceCulling = false;
    lm.disableDepthWrite = true;
    this.labelMat = lm as unknown as StandardMaterial;
    const h = 0.52;
    const mesh = makeMesh('layer-label', buildQuad(h * aspect, h), this.scene);
    mesh.material = this.labelMat;
    mesh.parent = this.root;
    mesh.position.set(0, 2.72, 0);
    mesh.billboardMode = TransformNode.BILLBOARDMODE_ALL;
    mesh.isPickable = false;
    mesh.applyFog = false;
    this.labelMesh = mesh;
  }

  private setHovered(id: string | null): void {
    if (this.hoveredId === id) return;
    this.hoveredId = id;
    this.canvas.style.cursor = id ? 'pointer' : 'grab';
  }

  /* ---------- انتخاب با کلیک/لمس ---------- */
  private pickLayerAt(): string | null {
    const scene = this.scene;
    const pick = scene.pick(scene.pointerX, scene.pointerY, (m) => m.isPickable && !!(m.metadata && (m.metadata as { layerId?: string }).layerId));
    if (!pick || !pick.hit || !pick.pickedMesh) return null;
    const meta = pick.pickedMesh.metadata as { layerId?: string } | null;
    return meta?.layerId ?? null;
  }

  private bindPointer(): void {
    let downX = 0;
    let downY = 0;
    let downAt = 0;
    let lastHover = 0;
    this.canvas.style.cursor = 'grab';
    this.pointerObs = this.scene.onPointerObservable.add((pi) => {
      const ev = pi.event as PointerEvent;
      if (pi.type === PointerEventTypes.POINTERDOWN) {
        downX = ev.clientX;
        downY = ev.clientY;
        downAt = performance.now();
      } else if (pi.type === PointerEventTypes.POINTERMOVE) {
        if (ev.pointerType === 'touch') return;
        const now = performance.now();
        if (now - lastHover < 45) return;
        lastHover = now;
        this.setHovered(this.pickLayerAt());
      } else if (pi.type === PointerEventTypes.POINTERUP) {
        const moved = Math.hypot(ev.clientX - downX, ev.clientY - downY);
        const dt = performance.now() - downAt;
        if (moved > 7 || dt > 700) {
          this.callbacks.onViewChange?.();
          return;
        }
        const id = this.pickLayerAt();
        this.callbacks.onViewChange?.();
        if (id) {
          this.setSelectedLayer(id, true);
          this.callbacks.onPickLayer?.(id);
        }
      }
    });
  }

  /* ---------- چرخهٔ رندر ---------- */
  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.lastNow = performance.now();
    this.engine.runRenderLoop(() => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
      this.lastNow = now;
      this.update(dt);
      this.scene.render();
    });
  }

  private update(dt: number): void {
    this.tAcc += dt;
    const t = this.tAcc;

    if (this.currentGroup) {
      this.bodySpin = Math.sin(t * 0.32) * 0.14;
      this.currentGroup.rotation.y = Math.PI + this.bodySpin;
    }

    // شیدسپهر خورشید: جریان آرام بافت و تپش نور
    if (this.sunShellMat) {
      const tex = (this.sunShellMat.emissiveTexture ?? this.sunShellMat.albedoTexture) as Texture | null;
      if (tex) {
        tex.uOffset = (t * 0.008) % 1;
        tex.vOffset = Math.sin(t * 0.17) * 0.01;
      }
      this.sunShellMat.emissiveIntensity = 1.88 + Math.sin(t * 1.7) * 0.12 + Math.sin(t * 4.3) * 0.03;
    }

    // جزئیات زندهٔ خورشید: دانه‌های متحرک، تپش لکه‌ها/زبانه‌ها/شراره و چرخش آرام پرتوهای تاج
    if (this.sunFx) {
      const fx = this.sunFx;
      for (const p of fx.pulse) {
        p.mat.alpha = Math.max(0, Math.min(1, p.base + Math.sin(t * p.speed + p.phase) * p.amp));
      }
      if (fx.granuleTex) {
        fx.granuleTex.uOffset = (t * 0.013) % 1;
        fx.granuleTex.vOffset = Math.sin(t * 0.21) * 0.006;
      }
      if (fx.granuleMat) {
        fx.granuleMat.alpha = Math.min(0.85, Math.max(0.25, 0.52 + Math.sin(t * 1.9) * 0.1 + Math.sin(t * 4.7) * 0.04));
      }
      if (fx.rayMesh) {
        fx.rayMesh.rotation.y = Math.sin(t * 0.23) * 0.045;
      }
    }

    // درخشش انتخاب/هاور با میرایی نرم
    this.selectPulse = damp(this.selectPulse, 0, 4.5, dt);
    this.boostSpring.update(dt);
    this.postfx.setBoost(Math.min(1, this.selectPulse * 0.6 + this.boostSpring.value * 0.35));

    for (const entry of this.layerEntries.values()) {
      const sel = entry.layer.id === this.selectedId;
      const hov = entry.layer.id === this.hoveredId;
      const target = sel ? 1 : hov ? 0.62 : 0;
      entry.glow = damp(entry.glow, target, 9, dt);
      const k = entry.glow;
      if (entry.isPhoto && entry.shellMat instanceof PBRMaterial) {
        entry.shellMat.emissiveIntensity = (1.88 + Math.sin(t * 1.7) * 0.12) * (1 + k * 0.16);
      } else if (entry.baseAlpha !== null && entry.shellMat instanceof StandardMaterial) {
        entry.shellMat.alpha = Math.min(0.85, entry.baseAlpha * (1 + k * 1.25));
      } else if (entry.shellMat instanceof PBRMaterial && entry.baseEmissive > 0.01) {
        entry.shellMat.emissiveIntensity = entry.baseEmissive * (1 + k * 1.25);
      }
      entry.cutMat.emissiveIntensity = entry.baseCut * (1 + k * 1.35);
    }

    if (this.selArcMat) {
      const base = 0.78 + Math.sin(t * 3.1) * 0.16;
      this.selArcMat.alpha = Math.min(1, base + this.selectPulse * 0.25);
    }
    if (this.selArcNode) {
      const s = 1 + Math.sin(t * 3.2) * 0.004 + this.selectPulse * 0.02;
      this.selArcNode.scaling.setAll(s);
    }
    if (this.labelMesh) {
      this.labelMesh.position.y = 2.72 + Math.sin(t * 1.25) * 0.045;
    }
    if (this.haloMat) {
      const base = this.currentBody?.id === 'sun' ? 0.035 : 0.04;
      this.haloMat.alpha = base + Math.sin(t * 1.4) * 0.01;
    }
    if (this.cloudsMesh) {
      this.cloudsMesh.rotation.y = t * 0.035;
    }

    // پلاسما فقط برای خورشید
    const isSun = this.currentBody?.id === 'sun';
    if (isSun && !this.plasma.system.isStarted()) this.plasma.start();
    if (!isSun && this.plasma.system.isStarted()) this.plasma.stop();

    // مدار کاوشگر GLB
    if (this.probePivot && this.probeReady) {
      const orbR = BODY_R * (this.currentBody?.id === 'saturn' ? 2.45 : 1.88) + 0.72;
      const ang = t * 0.22 + 0.6;
      this.probePivot.position.set(Math.cos(ang) * orbR, 0.55 + Math.sin(ang * 1.3) * 0.55, Math.sin(ang) * orbR * 0.82);
      this.probePivot.rotation.y = -ang * 2.2;
      this.probePivot.rotation.z = Math.sin(t * 0.3) * 0.08;
    }

    // آسمان عمیق: چرخش بسیار آرام
    if (this.skyMesh) this.skyMesh.rotation.y = t * 0.004;

    // نور همراه (تپش ملایم)
    this.bodyLight.intensity = 24 + Math.sin(t * 1.2) * 3;

    this.cameraRig.update(dt);
    const cam = this.cameraRig.camera;
    this.postfx.setFocus(cam.radius);
  }

  resetView(): void {
    if (this.disposed) return;
    this.cameraRig.resetView(false);
  }

  handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.engine.resize();
    this.postfx.resize();
    const cam = this.cameraRig.camera;
    const fit = this.fitRadius();
    if (Math.abs(cam.radius - fit) < 2.6) cam.radius = fit;
    if (cam.upperRadiusLimit !== undefined) cam.upperRadiusLimit = Math.max(fit * 1.8, 14);
  }

  private isSunStarted(): boolean {
    return this.plasma.system.isStarted();
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  getState(): WorkshopSceneState {
    return {
      body: this.currentBody?.id ?? null,
      layer: this.selectedId,
      ready: true,
      backend: this.backend,
      quality: this.quality.tier,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.started = false;
    try {
      this.engine.stopRenderLoop();
    } catch {
      /* بی‌صدا */
    }
    this.resizeObs?.disconnect();
    window.removeEventListener('resize', this.onWinResize);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost as EventListener);
    if (this.pointerObs) {
      try {
        this.scene.onPointerObservable.remove(this.pointerObs);
      } catch {
        /* بی‌صدا */
      }
      this.pointerObs = null;
    }
    try {
      for (const g of this.probeAnims) g.stop();
    } catch {
      /* بی‌صدا */
    }
    this.probeAnims = [];
    try {
      this.plasma.dispose();
    } catch {
      /* بی‌صدا */
    }
    try {
      this.stardust.dispose();
    } catch {
      /* بی‌صدا */
    }
    try {
      this.postfx.dispose();
    } catch {
      /* بی‌صدا */
    }
    try {
      this.cameraRig.dispose();
    } catch {
      /* بی‌صدا */
    }
    try {
      this.scene.dispose();
    } catch {
      /* بی‌صدا */
    }
    for (const tex of this.texturesOwned) {
      try {
        tex.dispose();
      } catch {
        /* بی‌صدا */
      }
    }
    this.texturesOwned = [];
    this.scene.environmentTexture?.dispose();
    try {
      this.disposeEngine();
    } catch {
      /* بی‌صدا */
    }
    if (this.canvas.parentElement === this.container) this.container.removeChild(this.canvas);
    delete this.container.dataset.renderer;
    void pulse;
    void this.isSunStarted;
  }
}
