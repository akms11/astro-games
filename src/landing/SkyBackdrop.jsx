import React, { useEffect, useRef } from 'react';

/**
 * آسمان پویا برای صفحه اصلی: ستاره‌های چشمک‌زن، شهاب‌های گاه‌به‌گاه و پارالاکس ملایم.
 */
export default function SkyBackdrop() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let stars = [];
    let shooting = [];
    let nextShoot = 0;
    let ptr = { x: 0, y: 0 };
    let par = { x: 0, y: 0 };
    let last = performance.now();

    const buildStars = () => {
      const count = Math.min(340, Math.max(120, Math.round((w * h) / 5200)));
      stars = Array.from({ length: count }, () => {
        const big = Math.random() > 0.93;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: big ? 1.3 + Math.random() * 0.9 : 0.35 + Math.random() * 0.85,
          a: 0.35 + Math.random() * 0.6,
          ph: Math.random() * Math.PI * 2,
          sp: 0.4 + Math.random() * 1.3,
          depth: 0.3 + Math.random() * 1.2,
          tint: Math.random() > 0.8 ? 'blue' : Math.random() > 0.85 ? 'warm' : 'white',
          big,
        };
      });
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    };

    const spawnShoot = (now) => {
      const fromLeft = Math.random() > 0.45;
      const x = fromLeft ? w * (0.15 + Math.random() * 0.5) : w * (0.4 + Math.random() * 0.5);
      const y = h * (0.02 + Math.random() * 0.32);
      const ang = fromLeft ? Math.PI * (0.12 + Math.random() * 0.1) : Math.PI * (0.78 + Math.random() * 0.1);
      const speed = 460 + Math.random() * 340;
      shooting.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        t: 0,
        life: 0.75 + Math.random() * 0.5,
        len: 110 + Math.random() * 130,
        width: 1.4 + Math.random() * 1.2,
        hue: Math.random() > 0.5 ? '255, 236, 190' : '190, 228, 255',
      });
      nextShoot = now + 2200 + Math.random() * 4200;
    };

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      par.x += (ptr.x - par.x) * 0.04;
      par.y += (ptr.y - par.y) * 0.04;
      ctx.clearRect(0, 0, w, h);

      for (const s of stars) {
        const tw = 0.62 + 0.38 * Math.sin(t * s.sp + s.ph);
        const sx = s.x + par.x * 14 * s.depth;
        const sy = s.y + par.y * 10 * s.depth;
        const col = s.tint === 'blue' ? '190, 220, 255' : s.tint === 'warm' ? '255, 226, 180' : '235, 242, 255';
        if (s.big) {
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.r * 6);
          g.addColorStop(0, `rgba(${col}, ${0.5 * tw})`);
          g.addColorStop(1, `rgba(${col}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(sx, sy, s.r * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${col}, ${s.a * tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced) {
        if (now > nextShoot) spawnShoot(now);
        shooting = shooting.filter((m) => m.t < m.life);
        for (const m of shooting) {
          m.t += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          const k = m.t / m.life;
          const fade = Math.sin(Math.PI * Math.min(1, k * 1.05));
          const lenK = Math.min(1, k * 3.2);
          const tx = m.x - (m.vx / Math.hypot(m.vx, m.vy)) * m.len * lenK;
          const ty = m.y - (m.vy / Math.hypot(m.vx, m.vy)) * m.len * lenK;
          const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
          grad.addColorStop(0, `rgba(${m.hue}, ${0.95 * fade})`);
          grad.addColorStop(0.35, `rgba(${m.hue}, ${0.35 * fade})`);
          grad.addColorStop(1, `rgba(${m.hue}, 0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = m.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          const hg = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 9);
          hg.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
          hg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };

    const onPointer = (e) => {
      ptr.x = (e.clientX / Math.max(1, w)) * 2 - 1;
      ptr.y = (e.clientY / Math.max(1, h)) * 2 - 1;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    if (reduced) {
      draw(performance.now());
      cancelAnimationFrame(raf);
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return <canvas ref={ref} className="landing-sky" aria-hidden="true" />;
}
