import React, { useEffect, useRef } from 'react';
import { GEO_PLANETS, GEO_PLANET_BY_ID, epicyclePosition, epicycleState, tracePoints } from './geocentricData.js';
import { mulberry32 } from '../../utils/noise.js';

const TAU = Math.PI * 2;

function buildStars(seed) {
  const r = mulberry32(seed);
  return Array.from({ length: 90 }, () => ({
    x: r(),
    y: r(),
    r: 0.4 + r() * 1.2,
    a: 0.18 + r() * 0.5,
    ph: r() * TAU,
  }));
}
const STARS = buildStars(7701);

export default function GeocentricCanvas({ planetId, running, speed, resetKey, onTick }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const propsRef = useRef({});
  propsRef.current = { planetId, running, speed, resetKey, onTick };

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let raf = 0;
    let dpr = 1;
    let w = 1;
    let h = 1;
    let phaseT = 0;
    let lastPlanetId = null;
    let lastReset = null;
    let last = performance.now();
    let lastTick = 0;
    let disposed = false;

    function resize() {
      const rect = wrap.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    function draw(now, planet, motionT, traceT) {
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      // پس‌زمینهٔ آسمان
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#0e1c46');
      bg.addColorStop(0.55, '#070e26');
      bg.addColorStop(1, '#03050f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (const s of STARS) {
        const tw = 0.65 + 0.35 * Math.sin(t * 0.9 + s.ph);
        ctx.fillStyle = `rgba(215, 228, 255, ${s.a * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, TAU);
        ctx.fill();
      }

      const maxR = planet.deferentR + planet.epicycleR + 0.24;
      const compact = w < 520 || h < 320;
      const R = planet.deferentR;
      const r = planet.epicycleR;
      const scale = (Math.min(w, h) * (compact ? 0.4 : 0.42)) / maxR;
      const cx = w / 2;
      const cy = h / 2 + (compact ? 4 : 8);
      const sx = (x) => cx + x * scale;
      const sy = (y) => cy - y * scale;

      // هالهٔ مرکزی
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(60, R * scale * 1.35));
      glow.addColorStop(0, 'rgba(111, 214, 255, 0.12)');
      glow.addColorStop(0.5, 'rgba(90, 120, 230, 0.05)');
      glow.addColorStop(1, 'rgba(80, 110, 220, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(60, R * scale * 1.35), 0, TAU);
      ctx.fill();

      // فلک حامل (دایرهٔ بزرگ)
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(170, 195, 255, 0.34)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, R * scale, 0, TAU);
      ctx.stroke();
      ctx.restore();

      // مسیر کامل (راهنمای کم‌رنگ)
      const full = tracePoints(planet, 360);
      ctx.save();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = 'rgba(180, 200, 255, 0.22)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      full.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(sx(x), sy(y));
        else ctx.lineTo(sx(x), sy(y));
      });
      ctx.stroke();
      ctx.restore();

      // مسیر پیموده‌شده تا لحظهٔ جاری
      const frac = Math.max(0, Math.min(1, traceT / TAU));
      const count = Math.max(1, Math.round(frac * (full.length - 1)));
      if (count > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = planet.color;
        ctx.shadowBlur = 12;
        ctx.strokeStyle = planet.color;
        ctx.lineWidth = compact ? 2.2 : 2.7;
        ctx.beginPath();
        for (let i = 0; i <= count; i++) {
          const [x, y] = full[i];
          if (i === 0) ctx.moveTo(sx(x), sy(y));
          else ctx.lineTo(sx(x), sy(y));
        }
        ctx.stroke();
        // لکهٔ درخشان ابتدای مسیر
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(sx(full[0][0]), sy(full[0][1]), 2.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // وضعیت لحظه‌ای سیاره روی فلک تدویر
      const s = epicycleState(planet, motionT);
      const p = epicyclePosition(planet, motionT);
      const ecx = sx(s.cx);
      const ecy = sy(s.cy);
      const px = sx(s.x);
      const py = sy(s.y);

      // فلک تدویر (دایرهٔ کوچک)
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(ecx, ecy, r * scale, 0, TAU);
      ctx.stroke();
      // خط مرکز فلک تدویر تا زمین
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(180, 200, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ecx, ecy);
      ctx.stroke();
      ctx.restore();

      // خط دید از زمین تا سیاره
      ctx.save();
      ctx.strokeStyle = `${planet.color}66`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.restore();

      // مرکز فلک تدویر
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(ecx, ecy, 3.2, 0, TAU);
      ctx.fill();

      // زمین در مرکز
      const er = Math.max(13, Math.min(24, 0.25 * scale));
      const eg = ctx.createRadialGradient(cx - er * 0.35, cy - er * 0.4, 1, cx, cy, er * 1.15);
      eg.addColorStop(0, '#bfe9ff');
      eg.addColorStop(0.38, '#3d9be0');
      eg.addColorStop(0.78, '#1c5a9c');
      eg.addColorStop(1, '#0d2c58');
      ctx.save();
      ctx.shadowColor = 'rgba(111, 214, 255, 0.75)';
      ctx.shadowBlur = 22;
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(cx, cy, er, 0, TAU);
      ctx.fill();
      ctx.restore();
      // خشکی‌های ساده
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, er, 0, TAU);
      ctx.clip();
      ctx.fillStyle = 'rgba(95, 200, 140, 0.62)';
      ctx.beginPath();
      ctx.ellipse(cx - er * 0.25, cy - er * 0.2, er * 0.42, er * 0.28, 0.5, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + er * 0.38, cy + er * 0.32, er * 0.3, er * 0.2, -0.4, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(235, 244, 255, 0.92)';
      ctx.font = '700 11.5px "Vazirmatn Variable", "Vazirmatn", Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(2, 5, 16, 0.95)';
      ctx.shadowBlur = 5;
      ctx.fillText('زمین', cx, cy + er + 5);
      ctx.shadowBlur = 0;

      // سیاره
      ctx.save();
      const pg = ctx.createRadialGradient(px, py, 1, px, py, 24);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.28, planet.color);
      pg.addColorStop(0.6, `${planet.color}55`);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, 24, 0, TAU);
      ctx.fill();
      ctx.shadowColor = planet.color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, TAU);
      ctx.fill();
      ctx.restore();

      // برچسب‌های روی نمودار (فقط در اندازهٔ کافی بزرگ)
      if (!compact) {
        ctx.save();
        ctx.font = '600 10.5px "Vazirmatn Variable", "Vazirmatn", Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(190, 210, 255, 0.72)';
        ctx.shadowColor = 'rgba(2, 4, 12, 0.95)';
        ctx.shadowBlur = 5;
        ctx.fillText('فلک حامل', sx(-R * 0.72), sy(R * 0.72) - 9);
        ctx.fillStyle = 'rgba(255, 224, 160, 0.86)';
        ctx.fillText('فلک تدویر', ecx, ecy - r * scale - 10);
        ctx.fillStyle = planet.color;
        ctx.fillText(planet.fa, px, py - 19);
        ctx.restore();
      }
    }

    function loop(now) {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const p = propsRef.current;
      const planet = GEO_PLANET_BY_ID[p.planetId] || GEO_PLANETS[0];
      if (planet.id !== lastPlanetId || p.resetKey !== lastReset) {
        phaseT = 0;
        lastPlanetId = planet.id;
        lastReset = p.resetKey;
      }
      if (p.running) {
        const duration = 10 + planet.k * 1.25;
        phaseT += dt * (p.speed || 1) * (TAU / duration);
      }
      const motionT = phaseT % TAU;
      const traceT = phaseT >= TAU ? TAU : phaseT;
      draw(now, planet, motionT, traceT);
      if (p.onTick && now - lastTick > 110) {
        lastTick = now;
        const st = epicycleState(planet, motionT);
        p.onTick({ retrograde: st.retrograde, progress: Math.min(1, phaseT / TAU) });
      }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="geo-canvas-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} className="geo-canvas" aria-label="نمودار چرخش سیاره روی فلک حامل و فلک تدویر دور زمین" />
    </div>
  );
}
