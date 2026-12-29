// لنزفلر سینمایی: هالهٔ خورشید، پرتو آنامورفیک افقی و شبح‌های نوری روی خط مرکز دوربین
// همهٔ بافت‌ها رویه‌ای ساخته می‌شوند و برای هر صحنه یک نمونه ساخته و همراه صحنه آزاد می‌شود.

import * as THREE from 'three';

const _canvases = {};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function getFlareCanvas(kind) {
  if (_canvases[kind]) return _canvases[kind];
  let c;
  if (kind === 'glow') {
    c = makeCanvas(128, 128);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.12, 'rgba(255,250,240,0.85)');
    gr.addColorStop(0.3, 'rgba(255,235,205,0.32)');
    gr.addColorStop(0.6, 'rgba(255,220,180,0.07)');
    gr.addColorStop(1, 'rgba(255,210,160,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  } else if (kind === 'ring') {
    c = makeCanvas(128, 128);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0)');
    gr.addColorStop(0.76, 'rgba(255,255,255,0.14)');
    gr.addColorStop(0.86, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.94, 'rgba(255,255,255,0.1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  } else if (kind === 'streak') {
    c = makeCanvas(256, 32);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.42, 'rgba(255,255,255,0.35)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(0.58, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 32);
    // پوش عمودی نرم
    g.globalCompositeOperation = 'destination-in';
    const gv = g.createLinearGradient(0, 0, 0, 32);
    gv.addColorStop(0, 'rgba(0,0,0,0)');
    gv.addColorStop(0.42, 'rgba(0,0,0,0.35)');
    gv.addColorStop(0.5, 'rgba(0,0,0,1)');
    gv.addColorStop(0.58, 'rgba(0,0,0,0.35)');
    gv.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gv;
    g.fillRect(0, 0, 256, 32);
  } else if (kind === 'hex') {
    c = makeCanvas(128, 128);
    const g = c.getContext('2d');
    g.translate(64, 64);
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = Math.cos(a) * 56;
      const y = Math.sin(a) * 56;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    const gr = g.createRadialGradient(0, 0, 4, 0, 0, 58);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)');
    gr.addColorStop(0.72, 'rgba(255,255,255,0.18)');
    gr.addColorStop(0.88, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fill();
  } else {
    // پرتو ستاره‌ای (کراس) برای درخشش خورشید
    c = makeCanvas(256, 256);
    const g = c.getContext('2d');
    g.translate(128, 128);
    const spike = (angle, len, width) => {
      g.save();
      g.rotate(angle);
      const gr = g.createLinearGradient(-len, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.9)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-len, 0);
      g.lineTo(0, -width);
      g.lineTo(len, 0);
      g.lineTo(0, width);
      g.closePath();
      g.fill();
      g.restore();
    };
    spike(0, 124, 3);
    spike(Math.PI / 2, 124, 3);
    spike(Math.PI / 4, 78, 1.8);
    spike(-Math.PI / 4, 78, 1.8);
  }
  _canvases[kind] = c;
  return c;
}

function flareTexture(kind) {
  const tex = new THREE.CanvasTexture(getFlareCanvas(kind));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

const _v = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _pos = new THREE.Vector3();

/**
 * ساخت لنزفلر. خروجی: { group, update(camera, lightWorldPos, strength) }
 * گروه را به صحنه اضافه کنید و هر فریم update را صدا بزنید.
 */
export function createLensFlare({ color = 0xffd9a8, intensity = 1, size = 1, ghosts = 4 } = {}) {
  const group = new THREE.Group();
  group.renderOrder = 44;
  const glowT = flareTexture('glow');
  const ringT = flareTexture('ring');
  const streakT = flareTexture('streak');
  const hexT = flareTexture('hex');
  const starT = flareTexture('star');

  function mk(map, col, opacity) {
    const mat = new THREE.SpriteMaterial({
      map,
      color: col,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 44;
    group.add(sp);
    return sp;
  }

  const core = mk(glowT, color, 0);
  const star = mk(starT, color, 0);
  const halo = mk(glowT, color, 0);
  const ring = mk(ringT, 0xcfe4ff, 0);
  const streak = mk(streakT, color, 0);
  const ghostCols = [0xffc78a, 0x8fd0ff, 0xff9ad0, 0xa8ffd8, 0xffe6b0];
  const ghostList = [];
  for (let i = 0; i < ghosts; i++) {
    const sp = mk(i % 2 ? hexT : ringT, ghostCols[i % ghostCols.length], 0);
    ghostList.push({ sp, t: 0.55 - i * 0.36, frac: 0.1 + (i % 3) * 0.045, base: 0.22 - i * 0.025, col: ghostCols[i % ghostCols.length] });
  }

  function update(camera, lightWorldPos, strength = 1) {
    const dist = camera.position.distanceTo(lightWorldPos);
    _v.copy(lightWorldPos).project(camera);
    const behind = _v.z > 1 || _v.z < -1;
    const off = Math.max(Math.abs(_v.x), Math.abs(_v.y));
    let vis = 0;
    if (!behind) {
      vis = 1 - Math.min(1, Math.max(0, (off - 0.72) / 0.6));
      vis = Math.min(1, vis * 1.5);
    }
    const s = Math.max(0, strength) * vis * intensity;
    const isVisible = s > 0.002;
    group.visible = isVisible;
    if (!isVisible) return;

    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const sf = 2 * dist * tanHalf * size;

    // بدنهٔ اصلی روی خود نور
    core.position.copy(lightWorldPos);
    core.scale.setScalar(sf * 0.2);
    core.material.opacity = s * 0.9;
    star.position.copy(lightWorldPos);
    star.scale.setScalar(sf * 0.68);
    star.material.opacity = s * 0.3;
    halo.position.copy(lightWorldPos);
    halo.scale.setScalar(sf * 1.05);
    halo.material.opacity = s * 0.17;
    ring.position.copy(lightWorldPos);
    ring.scale.setScalar(sf * 0.38);
    ring.material.opacity = s * 0.22;
    streak.position.copy(lightWorldPos);
    streak.scale.set(sf * 2.1, sf * 0.055, 1);
    streak.material.opacity = s * 0.46;

    // شبح‌های نوری در فضای دوربین روی خط نور تا مرکز
    camera.getWorldDirection(_fwd);
    _right.crossVectors(_fwd, camera.up).normalize();
    _up.crossVectors(_right, _fwd).normalize();
    const depth = 5;
    const halfH = depth * tanHalf;
    const aspect = camera.aspect || 1;
    const halfW = halfH * aspect;
    for (let i = 0; i < ghostList.length; i++) {
      const g = ghostList[i];
      const gx = -_v.x * g.t * 1.0;
      const gy = _v.y * g.t * 1.0;
      _pos.copy(camera.position).addScaledVector(_fwd, depth).addScaledVector(_right, gx * halfW).addScaledVector(_up, gy * halfH);
      g.sp.position.copy(_pos);
      const h = 2 * halfH * g.frac * size;
      g.sp.scale.set(h, h, 1);
      g.sp.material.opacity = s * g.base;
      g.sp.material.color.setHex(g.col);
    }
  }

  return { group, update };
}
