// موتور دوبعدی خط‌نگار صورفلکی آسمان: آسمان پرستاره، ستاره‌های درخشان، خط‌های نورانی و کشیدن خط بین ستاره‌ها

import { mulberry32 } from '../../utils/noise.js';
import { drawMythFigure } from './mythFigures.js';

export function createStarCanvas(canvas, container, callbacks = {}) {
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  let dpr = 1;
  let level = null;
  let guide = false;
  let found = new Map(); // edgeId → timestamp
  let completed = false;
  let completedAt = 0;
  let pickedKey = null;
  let drag = null; // { pointerId, from, x, y, hover }
  let hoverKey = null;
  let wrongFlash = null; // { a, b, t0 }
  let bgStars = [];
  let seed = 1;
  let layout = { cx: 0, cy: 0, S: 300 };
  let disposed = false;
  let raf = 0;

  function buildBg() {
    const rand = mulberry32(seed * 131 + 7);
    const count = Math.round(Math.min(120, Math.max(46, (w * h) / 13000)));
    bgStars = Array.from({ length: count }, () => ({
      x: rand(),
      y: rand(),
      r: 0.5 + rand() * 1.35,
      a: 0.22 + rand() * 0.45,
      ph: rand() * 6.28,
      sp: 0.4 + rand() * 1.3,
      big: rand() > 0.92,
    }));
  }

  function computeLayout() {
    const shortLandscape = h <= 560 && w > h;
    const narrow = w < 700;
    // در موبایل عمودی، پایین صحنه برای پنل کامل‌شدن (حداکثر ۴۴٪ ارتفاع) رزرو می‌شود
    // تا شکل نهایی صورت فلکی هم‌زمان با متن پنل کامل دیده شود.
    const padTop = shortLandscape ? 92 : narrow ? 140 : 198;
    const padBottom = shortLandscape ? 42 : narrow ? Math.max(218, h * 0.52) : 68;
    const availH = Math.max(120, h - padTop - padBottom);
    const availW = w * (shortLandscape ? 0.52 : narrow ? 0.82 : 0.54);
    const S = Math.max(120, Math.min(availW, availH));
    // در افقی گوشی پنل کامل‌شدن سمت چپ است؛ صورت فلکی کمی به راست می‌رود تا پشت پنل نماند
    const cx = shortLandscape ? w * 0.66 : w / 2;
    layout = { cx, cy: padTop + availH / 2, S };
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    computeLayout();
    buildBg();
  }

  function starPos(key) {
    const s = level.starByKey[key];
    return { x: layout.cx + s.x * layout.S, y: layout.cy - s.y * layout.S };
  }

  function findStar(x, y, maxDist) {
    if (!level) return null;
    let best = null;
    let bd = maxDist;
    for (const s of level.stars) {
      const sx = layout.cx + s.x * layout.S;
      const sy = layout.cy - s.y * layout.S;
      const d = Math.hypot(sx - x, sy - y);
      if (d < bd) {
        bd = d;
        best = s.key;
      }
    }
    return best;
  }

  /* ---------- تعامل‌ها ---------- */
  function localXY(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!level || completed) return;
    const { x, y } = localXY(e);
    const key = findStar(x, y, w < 700 ? 48 : 34);
    if (!key) return;
    e.preventDefault();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
    drag = { pointerId: e.pointerId, from: key, x, y, hover: null };
    pickedKey = key;
    if (callbacks.onStarPick) callbacks.onStarPick(key);
    hoverKey = null;
    canvas.style.cursor = 'grabbing';
  }

  function onMove(e) {
    const { x, y } = localXY(e);
    if (drag) {
      if (e.pointerId !== drag.pointerId) return;
      drag.x = x;
      drag.y = y;
      const hk = findStar(x, y, w < 700 ? 54 : 42);
      drag.hover = hk && hk !== drag.from ? hk : null;
      return;
    }
    hoverKey = level && !completed ? findStar(x, y, w < 700 ? 42 : 28) : null;
    canvas.style.cursor = hoverKey ? 'pointer' : 'default';
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const d = drag;
    drag = null;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* بی‌صدا */
    }
    canvas.style.cursor = 'default';
    const { x, y } = localXY(e);
    let hk = d.hover;
    if (!hk) {
      const k = findStar(x, y, w < 700 ? 54 : 42);
      hk = k && k !== d.from ? k : null;
    }
    if (hk && level && !completed && callbacks.onTryEdge) callbacks.onTryEdge(d.from, hk);
  }

  function onCancel() {
    drag = null;
    canvas.style.cursor = 'default';
  }

  function onLeave() {
    if (!drag) {
      hoverKey = null;
      canvas.style.cursor = 'default';
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onLeave);

  /* ---------- رسم ---------- */
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function draw(now) {
    if (disposed) return;
    const t = now / 1000;
    ctx.clearRect(0, 0, w, h);

    // ستاره‌های پس‌زمینه
    for (const s of bgStars) {
      const x = s.x * w;
      const y = s.y * h;
      const tw = 0.62 + 0.38 * Math.sin(t * s.sp + s.ph);
      if (s.big) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 7);
        g.addColorStop(0, `rgba(200, 222, 255, ${0.42 * tw})`);
        g.addColorStop(1, 'rgba(200, 222, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, s.r * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(208, 224, 255, ${s.a * tw})`;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!level) {
      raf = requestAnimationFrame(draw);
      return;
    }

    // هالهٔ نرم پشت صورت فلکی
    const halo = ctx.createRadialGradient(layout.cx, layout.cy, 0, layout.cx, layout.cy, layout.S * 0.85);
    halo.addColorStop(0, completed ? 'rgba(255, 200, 110, 0.1)' : 'rgba(80, 110, 230, 0.14)');
    halo.addColorStop(1, 'rgba(80, 110, 230, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // تصویر اساطیری صورت فلکی، پس از کامل‌شدن و پشت ستاره‌ها
    const mythK = completed ? clamp01((now - completedAt) / 700) : 0;
    if (mythK > 0) drawMythFigure(ctx, level.id, layout.cx, layout.cy, layout.S, mythK);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // خطوط راهنمای کمرنگ
    if (guide && !completed) {
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(160, 188, 255, 0.34)';
      ctx.lineWidth = 1.5;
      for (const e of level.edges) {
        if (found.has(e.id)) continue;
        const a = starPos(e.a);
        const b = starPos(e.b);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // خط‌های رسم‌شده
    const bb = { x: layout.cx - layout.S * 0.5, y: layout.cy - layout.S * 0.5, s: layout.S };
    const grad = ctx.createLinearGradient(bb.x, bb.y, bb.x + bb.s, bb.y + bb.s);
    if (completed) {
      grad.addColorStop(0, '#ffe8a3');
      grad.addColorStop(0.55, '#ffd166');
      grad.addColorStop(1, '#ffb347');
    } else {
      grad.addColorStop(0, '#8fe6ff');
      grad.addColorStop(0.55, '#a9c4ff');
      grad.addColorStop(1, '#c0a4ff');
    }

    for (const e of level.edges) {
      const f = found.get(e.id);
      if (f === undefined) continue;
      const a = starPos(e.a);
      const b = starPos(e.b);
      const p = completed ? 1 : clamp01((now - f) / 280);
      const ex = a.x + (b.x - a.x) * p;
      const ey = a.y + (b.y - a.y) * p;
      // هاله پهن
      ctx.strokeStyle = completed ? 'rgba(255, 200, 100, 0.14)' : 'rgba(111, 214, 255, 0.13)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      // خط اصلی درخشان
      ctx.save();
      ctx.shadowColor = completed ? 'rgba(255, 200, 90, 0.85)' : 'rgba(111, 214, 255, 0.8)';
      ctx.shadowBlur = 15;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
    }

    // خط کشیدن فعال
    if (drag) {
      const a = starPos(drag.from);
      let ex = drag.x;
      let ey = drag.y;
      if (drag.hover) {
        const hpos = starPos(drag.hover);
        ex = hpos.x;
        ey = hpos.y;
      }
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -(now / 26) % 16;
      ctx.shadowColor = 'rgba(255, 209, 102, 0.85)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();
      if (!drag.hover) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // خطای اخیر
    if (wrongFlash) {
      const age = now - wrongFlash.t0;
      if (age > 560) {
        wrongFlash = null;
      } else {
        const k = 1 - age / 560;
        const a = starPos(wrongFlash.a);
        const b = starPos(wrongFlash.b);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 107, 122, ${0.9 * k})`;
        ctx.shadowColor = 'rgba(255, 107, 122, 0.8)';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        ctx.strokeStyle = `rgba(255, 140, 150, ${k})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(mx - 6, my - 6);
        ctx.lineTo(mx + 6, my + 6);
        ctx.moveTo(mx + 6, my - 6);
        ctx.lineTo(mx - 6, my + 6);
        ctx.stroke();
        ctx.restore();
      }
    }

    // ستاره‌ها
    const scaleK = Math.max(0.82, Math.min(1.22, layout.S / 520));
    for (const s of level.stars) {
      const p = starPos(s.key);
      const big = s.bright;
      let r = (big ? 5.3 : 4.0) * scaleK;
      if (completed) r *= 1 + 0.1 * Math.sin(t * 4 + p.x * 0.02);
      const glowR = r * (big ? 7.2 : 5.6);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
      if (completed) {
        g.addColorStop(0, 'rgba(255, 232, 170, 0.62)');
        g.addColorStop(0.35, 'rgba(255, 209, 102, 0.2)');
        g.addColorStop(1, 'rgba(255, 209, 102, 0)');
      } else {
        g.addColorStop(0, 'rgba(178, 220, 255, 0.55)');
        g.addColorStop(0.35, 'rgba(140, 190, 255, 0.16)');
        g.addColorStop(1, 'rgba(140, 190, 255, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
      ctx.fill();

      // پرتوهای چهارپر ستاره‌های درخشان
      if (big) {
        const fl = r * 4.6;
        const lg = ctx.createLinearGradient(p.x - fl, p.y, p.x + fl, p.y);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, completed ? 'rgba(255,240,200,0.85)' : 'rgba(220,236,255,0.8)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = Math.max(1, 1.4 * scaleK);
        ctx.beginPath();
        ctx.moveTo(p.x - fl, p.y);
        ctx.lineTo(p.x + fl, p.y);
        ctx.moveTo(p.x, p.y - fl * 0.8);
        ctx.lineTo(p.x, p.y + fl * 0.8);
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();

      // حلقه‌های هاور و کشیدن
      const isHover = (!drag && hoverKey === s.key) || (drag && drag.hover === s.key);
      const isFrom = drag && drag.from === s.key;
      if (isHover || isFrom) {
        const rr = r + 9 * scaleK;
        ctx.save();
        ctx.strokeStyle = isFrom ? 'rgba(111, 214, 255, 0.95)' : 'rgba(255, 209, 102, 0.95)';
        ctx.shadowColor = isFrom ? 'rgba(111, 214, 255, 0.8)' : 'rgba(255, 209, 102, 0.8)';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        // حلقه بیرونی ضربان‌دار برای مقصد
        if (isHover) {
          const pulse = (t * 1.6) % 1;
          ctx.strokeStyle = `rgba(255, 209, 102, ${0.5 * (1 - pulse)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr + pulse * 12, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // نام ستاره‌های نام‌دار کنار هر ستاره
    if (level.starNames) {
      const fs = Math.max(10, Math.min(13.5, 11.5 * scaleK));
      ctx.save();
      ctx.direction = 'rtl';
      ctx.font = `700 ${fs}px "Vazirmatn Variable", "Vazirmatn", Tahoma, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(2, 5, 16, 0.95)';
      ctx.shadowBlur = 5;
      for (const s of level.stars) {
        const fa = level.starNames[s.key];
        if (!fa) continue;
        const p = starPos(s.key);
        const tw = ctx.measureText(fa).width;
        const rightSide = p.x + 11 * scaleK + tw < layout.cx + layout.S * 0.53;
        const lx = rightSide ? p.x + 11 * scaleK : p.x - 11 * scaleK;
        const ly = p.y < layout.cy - layout.S * 0.4 ? p.y + 15 * scaleK : p.y - 13 * scaleK;
        ctx.textAlign = rightSide ? 'left' : 'right';
        ctx.fillStyle = completed ? 'rgba(255, 238, 195, 0.96)' : 'rgba(208, 226, 255, 0.88)';
        ctx.fillText(fa, lx, ly);
      }
      ctx.restore();
    }

    // حلقهٔ ستارهٔ انتخاب‌شده (نمایش اطلاعات ستاره)
    if (pickedKey && level.starByKey[pickedKey] && !completed) {
      const p = starPos(pickedKey);
      const pulse = 1 + 0.12 * Math.sin(t * 3.2);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
      ctx.shadowColor = 'rgba(255, 209, 102, 0.8)';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17 * scaleK * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    raf = requestAnimationFrame(draw);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(container);
  resize();
  raf = requestAnimationFrame(draw);

  return {
    getLevel() {
      return level;
    },
    getStarScreens() {
      if (!level) return {};
      const r = canvas.getBoundingClientRect();
      const out = {};
      for (const s of level.stars) {
        const p = starPos(s.key);
        out[s.key] = { x: r.left + p.x, y: r.top + p.y };
      }
      return out;
    },
    setRound(newLevel, { guide: g = false, seed: sd = 1 } = {}) {
      level = newLevel;
      guide = g;
      seed = sd;
      found = new Map();
      completed = false;
      drag = null;
      hoverKey = null;
      wrongFlash = null;
      completedAt = 0;
      pickedKey = null;
      buildBg();
      canvas.style.cursor = 'default';
    },
    setFound(map) {
      found = map;
    },
    setGuide(v) {
      guide = !!v;
    },
    setCompleted(v) {
      const next = !!v;
      if (next && !completed) completedAt = performance.now();
      if (!next) completedAt = 0;
      completed = next;
    },
    setPicked(key) {
      pickedKey = key || null;
    },
    flashWrong(a, b) {
      wrongFlash = { a, b, t0: performance.now() };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
    },
  };
}
