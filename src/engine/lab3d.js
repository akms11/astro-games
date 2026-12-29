// ابزارهای مشترک صحنه‌های سه‌بعدی تازه: برچسب متنی، اسپرایت درخشان، کهکشان نقطه‌ای و آزادسازی گروه پویا

import * as THREE from 'three';

/** برچسب متنی شفاف به‌صورت Sprite (همیشه خوانا و بدون اثر بلوم) */
export function makeLabelSprite(
  text,
  {
    color = '#eaf3ff',
    bg = 'rgba(6,10,26,0.72)',
    border = 'rgba(150,178,255,0.32)',
    fontSize = 34,
    worldHeight = 2.4,
    padding = 16,
    bold = true,
  } = {}
) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = `${bold ? 700 : 500} ${fontSize}px Vazirmatn, Tahoma, sans-serif`;
  ctx.font = font;
  const metrics = ctx.measureText(text);
  const w = Math.ceil(metrics.width + padding * 2 + 8);
  const h = Math.ceil(fontSize * 1.75 + padding * 0.55);
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  c.font = font;
  c.direction = 'rtl';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const r = h * 0.32;
  c.beginPath();
  c.moveTo(r, 1);
  c.lineTo(w - r, 1);
  c.quadraticCurveTo(w - 1, 1, w - 1, r);
  c.lineTo(w - 1, h - r);
  c.quadraticCurveTo(w - 1, h - 1, w - r, h - 1);
  c.lineTo(r, h - 1);
  c.quadraticCurveTo(1, h - 1, 1, h - r);
  c.lineTo(1, r);
  c.quadraticCurveTo(1, 1, r, 1);
  c.closePath();
  c.fillStyle = bg;
  c.fill();
  c.strokeStyle = border;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = color;
  c.fillText(text, w / 2, h / 2 + 1);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(worldHeight * (w / h), worldHeight, 1);
  sp.renderOrder = 30;
  return sp;
}

/** اسپرایت هاله/درخشش با بافت داده‌شده */
export function makeGlowSprite(tex, color, size, opacity = 0.6) {
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.setScalar(size);
  return sp;
}

/** ستاره‌های پس‌زمینه با استفاده از بافت نقطه‌ای */
export function makeStarsPoints(count, radius, tex, { size = 0.5, opacity = 0.9, seed = 1 } = {}) {
  let s = seed | 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = [
    [0.82, 0.9, 1],
    [1, 0.95, 0.82],
    [0.72, 0.82, 1],
    [1, 0.84, 0.7],
  ];
  for (let i = 0; i < count; i++) {
    const u = rnd() * 2 - 1;
    const a = rnd() * Math.PI * 2;
    const r = radius * (0.72 + rnd() * 0.28);
    const q = Math.sqrt(1 - u * u);
    pos[i * 3] = r * q * Math.cos(a);
    pos[i * 3 + 1] = r * u;
    pos[i * 3 + 2] = r * q * Math.sin(a);
    const p = palette[Math.floor(rnd() * palette.length)];
    const k = 0.55 + rnd() * 0.45;
    col[i * 3] = p[0] * k;
    col[i * 3 + 1] = p[1] * k;
    col[i * 3 + 2] = p[2] * k;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    map: tex,
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

/** کهکشان مارپیچ نقطه‌ای (برای حرکت زمین در کهکشان و خوشهٔ کهکشانی) */
export function makeSpiralGalaxy({
  count = 6000,
  radius = 30,
  arms = 4,
  spin = 2.4,
  coreColor = '#ffd9a0',
  armColor = '#8fb8ff',
  accentColor = '#c9a4ff',
  thickness = 0.08,
  seed = 3,
  coreSize = 1.8,
} = {}) {
  let s = seed | 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const cCore = new THREE.Color(coreColor);
  const cArm = new THREE.Color(armColor);
  const cAcc = new THREE.Color(accentColor);
  const tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const arm = i % arms;
    const t = Math.pow(rnd(), 0.62);
    const r = Math.max(0.5, t * radius);
    const armAngle = (arm / arms) * Math.PI * 2;
    const theta = armAngle + spin * Math.log(1 + r * 0.85) + (rnd() - 0.5) * (0.55 + (1 - t) * 0.5);
    const jitter = (rnd() - 0.5) * radius * 0.07 * (0.4 + t);
    const rr = r + jitter;
    pos[i * 3] = Math.cos(theta) * rr;
    pos[i * 3 + 1] = (rnd() - 0.5) * radius * thickness * (1.3 - t * 0.6);
    pos[i * 3 + 2] = Math.sin(theta) * rr;
    if (t < 0.2) tmp.copy(cCore).lerp(new THREE.Color('#fff4d8'), 1 - t / 0.2);
    else if (rnd() > 0.72) tmp.copy(cArm).lerp(cAcc, rnd() * 0.8);
    else tmp.copy(cArm).lerp(cCore, Math.max(0, 0.35 - t * 0.3));
    const k = 0.5 + rnd() * 0.55;
    col[i * 3] = tmp.r * k;
    col[i * 3 + 1] = tmp.g * k;
    col[i * 3 + 2] = tmp.b * k;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.42,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const group = new THREE.Group();
  group.add(pts);
  // هستهٔ درخشان
  const coreGeo = new THREE.SphereGeometry(coreSize, 20, 14);
  const coreMat = new THREE.MeshBasicMaterial({ color: '#fff1cf', transparent: true, opacity: 0.92, toneMapped: false });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);
  return { group, points: pts, core };
}

/** آزادسازی کامل یک زیردرخت پویا (هندسه، متریال و بافت‌ها) */
export function disposeObjectTree(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    mats.forEach((m) => {
      if (m.map) m.map.dispose();
      if (m.uniforms) {
        Object.values(m.uniforms).forEach((u) => {
          if (u && u.value && u.value.isTexture) u.value.dispose();
        });
      }
      m.dispose();
    });
  });
  if (obj.parent) obj.parent.remove(obj);
}
