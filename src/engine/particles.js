// سیستم ذرات مشترک برای صحنه‌های سه‌بعدی (گرد و غبار، جرقه، انفجار)

import * as THREE from 'three';

/**
 * یک سیستم ذرات نقطه‌ای با استخر ثابت.
 * spawn({ x, y, z, vx, vy, vz, life, size, grow }) یک ذره را زنده می‌کند.
 */
export function makeParticleSystem(
  scene,
  { count = 100, color = 0xffffff, additive = true, gravity = 0, alphaScale = 1, pointScale = 220 } = {}
) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const alphas = new Float32Array(count);
  const sizes = new Float32Array(count);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uAlpha: { value: alphaScale },
      uScale: { value: pointScale },
    },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aSize;
      uniform float uPixelRatio;
      uniform float uScale;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (uScale / max(4.0, -mv.z));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float a = smoothstep(1.0, 0.0, d) * vAlpha * uAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const list = Array.from({ length: count }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 1,
    size: 1,
    grow: 0,
    drag: 0,
  }));
  let cursor = 0;

  return {
    points,
    mat,
    geo,
    spawn({ x, y, z, vx = 0, vy = 0, vz = 0, life = 0.6, size = 1.5, grow = 0, drag = 0 }) {
      // جست‌وجوی اولین ذرهٔ آزاد؛ اگر نبود، چرخشی قدیمی‌ترین را بازنویسی می‌کنیم
      let p = null;
      for (let i = 0; i < count; i++) {
        const idx = (cursor + i) % count;
        if (!list[idx].active) {
          p = list[idx];
          cursor = (idx + 1) % count;
          break;
        }
      }
      if (!p) {
        p = list[cursor];
        cursor = (cursor + 1) % count;
      }
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.life = life;
      p.maxLife = life;
      p.size = size;
      p.grow = grow;
      p.drag = drag;
    },
    setColor(hex) {
      mat.uniforms.uColor.value.setHex(hex);
    },
    clear() {
      for (let i = 0; i < count; i++) {
        list[i].active = false;
        geo.attributes.aAlpha.array[i] = 0;
      }
      geo.attributes.aAlpha.needsUpdate = true;
      points.visible = false;
    },
    burst({ x, y, z, n = 14, speed = 4, life = 0.6, size = 2.2, grow = 2, up = 0, spread = 1, drag = 0 }) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const el = (Math.random() - 0.5) * Math.PI * spread;
        const sp = speed * (0.35 + Math.random() * 0.9);
        this.spawn({
          x,
          y,
          z,
          vx: Math.cos(a) * Math.cos(el) * sp,
          vy: Math.sin(el) * sp + up,
          vz: Math.sin(a) * Math.cos(el) * sp,
          life: life * (0.6 + Math.random() * 0.7),
          size: size * (0.6 + Math.random() * 0.8),
          grow,
          drag,
        });
      }
    },
    update(dt) {
      const pos = geo.attributes.position.array;
      const al = geo.attributes.aAlpha.array;
      const sz = geo.attributes.aSize.array;
      let any = false;
      for (let i = 0; i < count; i++) {
        const p = list[i];
        if (!p.active) {
          al[i] = 0;
          continue;
        }
        any = true;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          al[i] = 0;
          continue;
        }
        p.vy -= gravity * dt;
        if (p.drag) {
          const k = Math.exp(-p.drag * dt);
          p.vx *= k;
          p.vy *= k;
          p.vz *= k;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const k = p.life / p.maxLife;
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = p.z;
        al[i] = k * 0.92;
        sz[i] = p.size + (1 - k) * p.grow;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
      points.visible = any;
    },
  };
}

/**
 * محیط بازتابی ساده از یک بافت ایکوی‌رکتنگولار (برای درخشش فلزها روی سفینه/ماه‌نورد)
 */
export function makeEnvironment(renderer, { top = '#0b1a3e', horizon = '#7fa0d8', bottom = '#1a1d26', sun = '#fff2d0' } = {}) {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(0.48, horizon);
  grad.addColorStop(0.52, bottom);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // خورشید درخشان
  const sg = g.createRadialGradient(w * 0.72, h * 0.26, 0, w * 0.72, h * 0.26, 36);
  sg.addColorStop(0, sun);
  sg.addColorStop(0.25, 'rgba(255,236,190,0.75)');
  sg.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}
