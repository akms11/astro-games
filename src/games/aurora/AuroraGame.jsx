import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CircleHelp,
  Eye,
  EyeOff,
  ListChecks,
  Magnet,
  Pause,
  Play,
  Shield,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ACTIVITY_BY_ID,
  ACTIVITY_LEVELS,
  AURORA_COLORS,
  AURORA_FACTS,
  AURORA_INFO,
  AURORA_QUIZ,
  JOURNEY_STEPS,
  STEP_BY_ID,
} from './auroraData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   صحنهٔ سفر ذره: خورشید → باد خورشیدی → مگنتوسفر → وان‌آلن → شفق
============================================================ */
function AuroraCanvas({ stepId, activity, magOn, beltsOn, playing }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ stepId, activity, magOn, beltsOn, playing });
  stateRef.current = { stepId, activity, magOn, beltsOn, playing };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    let last = performance.now();
    const rand = mulberry32(8080);
    const stars = Array.from({ length: 110 }, () => ({
      x: rand(),
      y: rand(),
      r: 0.5 + rand() * 1.3,
      a: 0.25 + rand() * 0.5,
      ph: rand() * 6.28,
    }));
    const particles = [];
    let spawnAcc = 0;
    let flareT = 0;
    let cmePhase = 0;
    let auroraEnergy = 0.25;
    let simTime = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawPill = (text, x, y, color = '#cfe0ff', align = 'center') => {
      ctx.font = '700 10.5px Vazirmatn, Tahoma, sans-serif';
      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(text).width + 12;
      const px = align === 'center' ? clamp(x - tw / 2, 4, w - tw - 4) : clamp(x, 4, w - tw - 4);
      const py = clamp(y, 4, h - 20);
      ctx.fillStyle = 'rgba(6,10,26,0.7)';
      ctx.fillRect(px, py, tw, 17);
      ctx.strokeStyle = 'rgba(150,178,255,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, tw, 17);
      ctx.fillStyle = color;
      ctx.fillText(text, px + tw / 2, py + 12.5);
    };

    const draw = (now) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      const act = ACTIVITY_BY_ID[st.activity] || ACTIVITY_BY_ID.active;
      if (st.playing) simTime += dt;
      const t = simTime;

      ctx.clearRect(0, 0, w, h);
      const compact = w < 560;

      // پس‌زمینه
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#050817');
      bg.addColorStop(0.5, '#070d24');
      bg.addColorStop(1, '#03050e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (const s of stars) {
        const twk = 0.62 + 0.38 * Math.sin(t * 0.9 + s.ph);
        ctx.fillStyle = `rgba(214,228,255,${s.a * twk})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const cy = h * 0.52;
      const sunX = w * (compact ? 0.14 : 0.13);
      const earthX = w * (compact ? 0.78 : 0.76);
      const sunR = clamp(Math.min(w, h) * 0.095, 24, 48);
      const earthR = clamp(Math.min(w, h) * 0.066, 16, 32);
      const shieldR = earthR * 4.3;
      const poleN = { x: earthX, y: cy - earthR * 0.98 };
      const poleS = { x: earthX, y: cy + earthR * 0.98 };

      /* ---------- میدان مغناطیسی و مگنتوسفر ---------- */
      if (st.magOn) {
        // شوک کمانی و مغناطوپاز
        ctx.save();
        ctx.strokeStyle = 'rgba(111,214,255,0.34)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.ellipse(earthX, cy, shieldR * 1.18, shieldR * 1.22, 0, Math.PI * 0.62, Math.PI * 1.38);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(111,214,255,0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(earthX, cy, shieldR, shieldR, 0, Math.PI * 0.6, Math.PI * 1.4);
        ctx.stroke();
        // خطوط میدان دوقطبی: سمت روز فشرده، سمت شب کشیده
        for (let i = 1; i <= 4; i++) {
          const k = i / 4;
          const bulge = shieldR * (0.42 + k * 0.58);
          const tail = shieldR * (0.9 + k * 1.5);
          ctx.strokeStyle = `rgba(111,214,255,${0.34 - k * 0.04})`;
          ctx.lineWidth = 1.2;
          for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(earthX - earthR * 0.25, cy + sign * earthR * 0.82);
            ctx.bezierCurveTo(
              earthX - bulge * 1.55,
              cy + sign * earthR * 0.9,
              earthX - bulge * 1.55,
              cy + sign * earthR * 2.2,
              earthX - bulge * 0.25,
              cy + sign * earthR * 1.05
            );
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(earthX + earthR * 0.25, cy + sign * earthR * 0.82);
            ctx.bezierCurveTo(
              earthX + earthR * 0.9,
              cy + sign * earthR * 1.3,
              earthX + tail * 0.8,
              cy + sign * earthR * (1.8 + k * 0.9),
              Math.min(w + 20, earthX + tail * 1.2),
              cy + sign * earthR * (1.5 + k * 1.1)
            );
            ctx.stroke();
          }
        }
        // برچسب مگنتوسفر
        if (!compact) drawPill('مغناطیس‌سپهر (مگنتوسفر)', earthX - shieldR * 0.9, cy - shieldR * 0.78, '#9fe0ff');
        else drawPill('مغناطیس‌سپهر', earthX - shieldR * 0.5, cy - shieldR * 0.92, '#9fe0ff');
        ctx.restore();
      } else {
        // میدان خاموش: هشدار
        ctx.save();
        ctx.strokeStyle = 'rgba(255,107,122,0.5)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(earthX, cy, shieldR, shieldR, 0, Math.PI * 0.62, Math.PI * 1.38);
        ctx.stroke();
        ctx.restore();
        drawPill('میدان مغناطیسی خاموش است!', earthX - shieldR * 0.85, cy - shieldR * 0.92, '#ffb0b9');
      }

      /* ---------- کمربندهای وان‌آلن ---------- */
      if (st.magOn && st.beltsOn) {
        const belts = [
          { r: earthR * 1.75, col: 'rgba(255,179,71,0.65)', fill: 'rgba(255,179,71,0.1)', label: '' },
          { r: earthR * 2.85, col: 'rgba(167,139,250,0.6)', fill: 'rgba(167,139,250,0.08)', label: '' },
        ];
        belts.forEach((b, bi) => {
          ctx.save();
          ctx.strokeStyle = b.col;
          ctx.fillStyle = b.fill;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(earthX, cy, b.r * 1.35, b.r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          for (let i = 0; i < 10; i++) {
            const a = t * (0.7 + bi * 0.25) + i * 0.63;
            const px = earthX + Math.cos(a) * b.r * 1.35;
            const py = cy + Math.sin(a) * b.r * 0.72;
            ctx.fillStyle = bi === 0 ? '#ffd166' : '#c9b8ff';
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
        if (!compact) drawPill('کمربندهای وان‌آلن', earthX, cy + shieldR * 0.98, '#d3c5ff');
      }

      /* ---------- خورشید ---------- */
      const sunHalo = ctx.createRadialGradient(sunX, cy, sunR * 0.5, sunX, cy, sunR * 3.2);
      sunHalo.addColorStop(0, 'rgba(255,214,120,0.55)');
      sunHalo.addColorStop(0.45, 'rgba(255,150,60,0.2)');
      sunHalo.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, cy, sunR * 3.2, 0, Math.PI * 2);
      ctx.fill();
      const sunG = ctx.createRadialGradient(sunX - sunR * 0.3, cy - sunR * 0.3, 2, sunX, cy, sunR);
      sunG.addColorStop(0, '#fffbe8');
      sunG.addColorStop(0.5, '#ffd166');
      sunG.addColorStop(1, '#ff8a36');
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(sunX, cy, sunR, 0, Math.PI * 2);
      ctx.fill();
      // لکه‌های خورشیدی
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, cy, sunR * 0.98, 0, Math.PI * 2);
      ctx.clip();
      const spotCount = st.activity === 'calm' ? 2 : st.activity === 'active' ? 4 : 6;
      for (let i = 0; i < spotCount; i++) {
        const a = i * 1.9 + t * 0.12;
        const d = sunR * (0.2 + ((i * 0.37) % 0.6));
        ctx.fillStyle = 'rgba(90,30,5,0.62)';
        ctx.beginPath();
        ctx.ellipse(sunX + Math.cos(a) * d, cy + Math.sin(a * 1.4) * d * 0.6, sunR * 0.13, sunR * 0.08, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(140,55,10,0.5)';
        ctx.beginPath();
        ctx.ellipse(sunX + Math.cos(a) * d, cy + Math.sin(a * 1.4) * d * 0.6, sunR * 0.2, sunR * 0.13, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // شراره
      if (st.activity !== 'calm' && t > flareT) {
        const fk = (t - flareT) / 0.9;
        if (fk > 1) {
          flareT = t + (st.activity === 'storm' ? 1.6 : 2.8);
        } else {
          ctx.save();
          ctx.strokeStyle = `rgba(255,240,190,${(1 - fk) * 0.9})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(sunX, cy, sunR * (1.08 + fk * 0.55), -0.85, -0.2);
          ctx.stroke();
          ctx.restore();
        }
      }
      drawPill('خورشید', sunX, cy + sunR + 12, '#ffe2a0');

      /* ---------- فوران تاجی (CME) ---------- */
      if (act.cme && st.playing) {
        cmePhase = (cmePhase + dt * (st.activity === 'storm' ? 0.16 : 0.1)) % 1;
        const cx2 = sunX + sunR + (earthX - shieldR * 1.05 - sunX - sunR) * cmePhase;
        const rad = sunR * (0.6 + cmePhase * 0.9);
        const cg = ctx.createRadialGradient(cx2, cy, rad * 0.2, cx2, cy, rad);
        cg.addColorStop(0, 'rgba(255,210,140,0.42)');
        cg.addColorStop(0.6, 'rgba(255,140,80,0.2)');
        cg.addColorStop(1, 'rgba(255,140,80,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx2, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        if (!compact) drawPill('فوران تاجی (CME)', cx2, cy - rad - 12, '#ffbe9c');
      }

      /* ---------- شفق قطبی ---------- */
      if (st.magOn) {
        auroraEnergy += (act.auroraStrength - auroraEnergy) * Math.min(1, dt * 0.8);
        const strength = clamp(auroraEnergy * (0.65 + 0.35 * Math.sin(t * 2.2)), 0, 1);
        const drawAurora = (pole, dir) => {
          // dir = -1 قطب شمال (بالا)، +1 قطب جنوب (پایین)
          ctx.save();
          const layers = [
            { col: '95,227,168', h: earthR * (1.1 + strength * 0.8), off: 0 },
            { col: '255,107,122', h: earthR * (0.7 + strength * 0.45), off: earthR * 0.35 },
            { col: '143,180,255', h: earthR * (0.5 + strength * 0.3), off: earthR * 0.65 },
          ];
          layers.forEach((ly, li) => {
            const g = ctx.createLinearGradient(0, pole.y, 0, pole.y + dir * (earthR + ly.h));
            g.addColorStop(0, `rgba(${ly.col},${0.7 * strength * (1 - li * 0.15)})`);
            g.addColorStop(1, `rgba(${ly.col},0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            const span = earthR * (1.5 + strength * 0.7 + li * 0.25);
            for (let i = 0; i <= 10; i++) {
              const k = i / 10;
              const xx = pole.x - span + k * span * 2;
              const wave = Math.sin(k * 12 + t * 2.5 + li) * earthR * 0.12;
              const yy = pole.y + dir * (earthR * 0.15 + ly.off * 0.3 + wave);
              if (i === 0) ctx.moveTo(xx, yy);
              else ctx.lineTo(xx, yy);
            }
            ctx.lineTo(pole.x + span, pole.y + dir * (earthR + ly.h));
            ctx.lineTo(pole.x - span, pole.y + dir * (earthR + ly.h));
            ctx.closePath();
            ctx.fill();
          });
          ctx.restore();
        };
        drawAurora(poleN, -1);
        drawAurora(poleS, 1);
        if (!compact) drawPill('شفق قطبی', earthX, cy - earthR - earthR * 2.3, '#8ff0c8');
      }

      /* ---------- زمین ---------- */
      const eg = ctx.createRadialGradient(earthX - earthR * 0.35, cy - earthR * 0.35, 2, earthX, cy, earthR * 1.1);
      eg.addColorStop(0, '#bfe9ff');
      eg.addColorStop(0.45, '#3f9be2');
      eg.addColorStop(1, '#0c2a54');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(earthX, cy, earthR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(92,196,140,0.75)';
      ctx.beginPath();
      ctx.ellipse(earthX - earthR * 0.2, cy - earthR * 0.15, earthR * 0.33, earthR * 0.22, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(earthX + earthR * 0.3, cy + earthR * 0.28, earthR * 0.26, earthR * 0.3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // سایهٔ شب (سمت راست)
      ctx.save();
      ctx.beginPath();
      ctx.arc(earthX, cy, earthR, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(4,8,22,0.62)';
      ctx.beginPath();
      ctx.arc(earthX + earthR * 0.9, cy, earthR * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // جو
      ctx.strokeStyle = 'rgba(140,210,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(earthX, cy, earthR + 2, 0, Math.PI * 2);
      ctx.stroke();
      drawPill('زمین', earthX, cy + earthR + 14, '#bfe9ff');

      /* ---------- ذرات باد خورشیدی ---------- */
      if (st.playing) {
        const rate = st.activity === 'calm' ? 9 : st.activity === 'active' ? 17 : 26;
        spawnAcc += dt * rate;
        while (spawnAcc >= 1) {
          spawnAcc -= 1;
          const spread = (rand() - 0.5) * 2;
          const toPole = rand() < (st.activity === 'storm' ? 0.55 : 0.42) ? (rand() > 0.5 ? 1 : -1) : 0;
          const targetY = cy + (toPole ? toPole * (earthR * 1.4 + rand() * earthR * 1.9) : spread * earthR * 3.4);
          const ang = Math.atan2(targetY - cy, earthX - sunX) + (rand() - 0.5) * 0.06;
          const speed = 80 + rand() * 60;
          particles.push({
            x: sunX + Math.cos(ang) * (sunR + 4),
            y: cy + Math.sin(ang) * (sunR + 4),
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            r: 1.8 + rand() * 1.4,
            hue: rand() > 0.5 ? '#ffd166' : '#9fd8ff',
            funnel: toPole,
            life: 0,
          });
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const dx = p.x - earthX;
        const dy = p.y - cy;
        const dist = Math.hypot(dx, dy);
        if (st.magOn) {
          // ذراتی که در قیف قطبی‌اند به سمت قطب هدایت می‌شوند
          if (p.funnel && dist < shieldR * 1.05) {
            const pole = p.funnel < 0 ? poleN : poleS;
            const pdx = pole.x - p.x;
            const pdy = pole.y - p.y;
            const pd = Math.hypot(pdx, pdy) || 1;
            p.vx = (pdx / pd) * 110;
            p.vy = (pdy / pd) * 110;
            if (pd < 7) {
              auroraEnergy = Math.min(1, auroraEnergy + 0.02);
              particles.splice(i, 1);
              continue;
            }
          } else if (dist < shieldR) {
            // انحراف از روی مغناطوپاز: ذرات به سمت بالا/پایین سپر رانده می‌شوند
            const sign = dy >= 0 ? 1 : -1;
            const push = (1 - dist / shieldR) * 220 * dt;
            p.vy += sign * push;
            p.vx *= 1 - dt * 0.5;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life += dt;
        // برخورد با زمین وقتی میدان خاموش است
        if (dist < earthR) {
          particles.splice(i, 1);
          continue;
        }
        if (p.x > w + 20 || p.y < -20 || p.y > h + 20 || p.life > 9) {
          particles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = p.hue;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(p.x - p.vx * 0.025, p.y - p.vy * 0.025, p.r * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (!compact) drawPill('باد خورشیدی', (sunX + earthX) * 0.5, cy + shieldR * 0.75, '#ffd166');

      /* ---------- نشانگر مرحلهٔ انتخاب‌شده ---------- */
      const markerPos = {
        sunspots: { x: sunX, y: cy, r: sunR * 1.35 },
        flare: { x: sunX, y: cy, r: sunR * 1.7 },
        solarwind: { x: (sunX + earthX) * 0.5, y: cy, r: Math.min(60, w * 0.09) },
        magnetosphere: { x: earthX - shieldR * 0.55, y: cy, r: shieldR * 0.72 },
        vanallen: { x: earthX, y: cy, r: earthR * 3.2 },
        aurora: { x: earthX, y: cy - earthR * 1.4, r: earthR * 1.6 },
      }[st.stepId];
      if (markerPos) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,209,102,0.65)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.ellipse(markerPos.x, markerPos.y, markerPos.r * (1 + 0.03 * Math.sin(t * 4)), markerPos.r * 0.82, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // نوار وضعیت پایین
      ctx.font = '600 10.5px Vazirmatn, Tahoma, sans-serif';
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(183,195,228,0.82)';
      ctx.fillText(`فعالیت خورشید: ${act.fa} • باد خورشیدی ≈ ${toFa(act.windKmS)} کیلومتر بر ثانیه`, w - 12, h - 12);

      raf = requestAnimationFrame(draw);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    raf = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="aurora-canvas-host">
      <canvas ref={canvasRef} aria-label="شبیه‌سازی مسیر باد خورشیدی از خورشید تا مغناطیس‌سپهر زمین و شفق قطبی" />
    </div>
  );
}

/* ============================================================
   مودال‌ها
============================================================ */
function AuroraStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی خورشید و شفق‌های قطبی" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">خورشید و شفق‌های قطبی</h2>
      <p className="modal-sub">
        یک ذرهٔ باد خورشیدی را از سطح خورشید تا جو زمین همراهی کن: از لکه‌های خورشیدی و فوران‌های تاجی بگیر، از کنار
        مغناطیس‌سپهر و کمربندهای وان‌آلن بگذر و ببین چطور شفق‌های قطبی سبز، سرخ و بنفش ساخته می‌شوند.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sun size={17} /></span>
          <div><strong>از خورشید تا زمین</strong><small>سطح فعالیت خورشید را روی «آرام»، «فعال» یا «طوفان شدید» بگذار و ببین لکه‌ها، شراره‌ها و فوران تاجی چطور باد خورشیدی را تغییر می‌دهند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Shield size={17} /></span>
          <div><strong>سپر مغناطیسی و وان‌آلن</strong><small>میدان مغناطیسی زمین را خاموش و روشن کن و کمربندهای تابشی وان‌آلن را ببین؛ کشف کن که چرا بیشتر ذرات از کنار زمین منحرف می‌شوند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>شفق‌های قطبی</strong><small>برخورد ذرات با اکسیژن و نیتروژن جو، نور سبز، سرخ و بنفش می‌سازد؛ در طوفان‌های شدید شفق‌ها به عرض‌های پایین‌تر هم می‌رسند.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع سفر ذره
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش شفق
        </button>
        {onExit && (
          <button type="button" className="btn btn-ghost" onClick={onExit}>
            بازگشت به رصدخانه
          </button>
        )}
      </div>
    </Modal>
  );
}

function AuroraHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای خورشید و شفق‌های قطبی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای خورشید و شفق‌های قطبی</h2>
      <p className="modal-sub">
        در این صحنه، خورشید در سمت چپ و زمین در سمت راست است و ذرات باد خورشیدی از خورشید به سمت زمین حرکت می‌کنند.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Sun size={14} /> شش مرحلهٔ سفر</h4>
          <ul className="tip-list s-help-list">
            <li><span>در ستون کنار صحنه، شش مرحله را می‌بینی: لکه‌های خورشیدی، شراره و فوران تاجی، باد خورشیدی، سپر مغناطیسی زمین، کمربندهای وان‌آلن و شفق قطبی.</span></li>
            <li><span>روی هر مرحله بزن تا توضیح کامل، نکته‌های علمی و محل آن روی صحنه (با بیضی طلایی) را ببینی.</span></li>
            <li><span>سطح فعالیت خورشید را عوض کن: با «طوفان شدید» فوران‌ها بیشتر و شفق‌ها پررنگ‌تر می‌شوند.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Shield size={14} /> میدان مغناطیسی و وان‌آلن</h4>
          <ul className="tip-list s-help-list">
            <li><span>میدان مغناطیسی زمین را می‌توانی خاموش کنی؛ ببین آن‌وقت ذرات باد خورشیدی مستقیم به زمین می‌خورند و شفق قطبی شکل نمی‌گیرد.</span></li>
            <li><span>کمربندهای وان‌آلن دو حلقهٔ ذرات باردار به دام‌افتاده در میدان مغناطیسی‌اند: کمربند درونی (نارنجی) و بیرونی (بنفش).</span></li>
            <li><span>شفق سبز از اکسیژن در ارتفاع ۱۰۰ تا ۱۵۰ کیلومتری، سرخ از اکسیژن بالاتر از ۲۰۰ کیلومتر و آبی-بنفش از نیتروژن ساخته می‌شود.</span></li>
          </ul>
        </div>
      </div>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
const STEP_ICONS = {
  sunspots: Sun,
  flare: Zap,
  solarwind: Wind,
  magnetosphere: Shield,
  aurora: Sparkles,
  vanallen: Magnet,
};

export default function AuroraGame({ onExit }) {
  const [phase, setPhase] = useState('start');
  const [stepId, setStepId] = useState('sunspots');
  const [activity, setActivity] = useState('active');
  const [magOn, setMagOn] = useState(true);
  const [beltsOn, setBeltsOn] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const step = STEP_BY_ID[stepId] || JOURNEY_STEPS[0];
  const act = ACTIVITY_BY_ID[activity] || ACTIVITY_LEVELS[1];

  useEffect(() => {
    setMuted(muted);
  }, [muted]);
  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      const next = !m;
      setMutedPref(next);
      return next;
    });
  }, []);

  const showToast = useCallback((message, type = 'info', dur = 2300) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);
  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  const handleStart = useCallback(() => {
    sounds.unlock();
    setPhase('playing');
    setPlaying(true);
    showToast('ذرهٔ خورشیدی راه افتاد — مراحل سفر را در ستون کنار صحنه دنبال کن', 'info', 2600);
  }, [showToast]);

  const toggleMag = useCallback(() => {
    sounds.click();
    setMagOn((v) => {
      const next = !v;
      showToast(
        next
          ? 'میدان مغناطیسی زمین روشن شد: ذرات به سمت قطب‌ها هدایت می‌شوند و شفق ساخته می‌شود'
          : 'میدان مغناطیسی خاموش شد: باد خورشیدی مستقیم به زمین می‌خورد و شفق قطبی شکل نمی‌گیرد',
        next ? 'info' : 'error',
        3000
      );
      return next;
    });
  }, [showToast]);

  const selectActivity = useCallback(
    (id) => {
      sounds.click();
      setActivity(id);
      const a = ACTIVITY_BY_ID[id];
      showToast(`سطح فعالیت خورشید: ${a.fa} — ${a.desc}`, 'info', 2800);
    },
    [showToast]
  );

  const quizQuestions = useMemo(() => AURORA_QUIZ, []);
  const keyStats = AURORA_INFO.slice(0, 8);

  return (
    <div className="app-root lab-root aurora-root">
      <TopBar
        title="خورشید و شفق‌های قطبی"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="چالش شفق قطبی" onClick={() => { sounds.click(); setQuizOpen(true); }}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setHelpOpen(true); }}>
              <BookOpen size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Sun size={13} />} value={`فعالیت: ${act.fa}`} />
            <StatChip tone="cyan" icon={<Wind size={13} />} value={`≈ ${toFa(act.windKmS)} km/s`} />
            <StatChip tone={magOn ? '' : 'bad'} icon={<Shield size={13} />} value={magOn ? 'میدان مغناطیسی روشن' : 'میدان خاموش'} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="صحنهٔ سفر باد خورشیدی تا شفق">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Sparkles size={18} />
                از خورشید تا شفق قطبی
              </h2>
              <div className="lab-seg" role="group" aria-label="سطح فعالیت خورشید">
                {ACTIVITY_LEVELS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`lab-seg__btn ${activity === a.id ? 'is-active' : ''}`}
                    onClick={() => selectActivity(a.id)}
                    aria-pressed={activity === a.id}
                  >
                    {a.fa}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-canvas-wrap aurora-stage">
              <AuroraCanvas stepId={stepId} activity={activity} magOn={magOn} beltsOn={beltsOn} playing={phase === 'playing' && playing} />
              <div className="lab-overlay-badge aurora-stage-badge">
                <span>مرحلهٔ {toFa(JOURNEY_STEPS.findIndex((s) => s.id === stepId) + 1)} از {toFa(JOURNEY_STEPS.length)}</span>
                <b>{step.fa}</b>
              </div>
            </div>

            <div className="lab-controls aurora-controls">
              <button type="button" className={`lab-btn ${magOn ? 'lab-btn--gold' : ''}`} onClick={toggleMag} aria-pressed={magOn}>
                {magOn ? <Shield size={14} /> : <EyeOff size={14} />}
                میدان مغناطیسی زمین: {magOn ? 'روشن' : 'خاموش'}
              </button>
              <button
                type="button"
                className={`lab-btn ${magOn && beltsOn ? 'lab-btn--gold' : ''}`}
                onClick={() => { sounds.click(); setBeltsOn((v) => !v); }}
                disabled={!magOn}
                aria-pressed={magOn && beltsOn}
              >
                {magOn && beltsOn ? <Eye size={14} /> : <EyeOff size={14} />}
                کمربندهای وان‌آلن: {magOn && beltsOn ? 'نمایش' : 'پنهان'}
              </button>
              <button
                type="button"
                className="lab-btn"
                onClick={() => { sounds.click(); setPlaying((p) => !p); }}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'توقف باد خورشیدی' : 'پخش باد خورشیدی'}
              </button>
              <span className="aurora-wind-note">
                <Waves size={12} /> سرعت باد: ≈ {toFa(act.windKmS)} کیلومتر بر ثانیه
              </span>
            </div>
          </section>

          <aside className="lab-side aurora-side" aria-label="مراحل سفر و اطلاعات علمی">
            <div className="aurora-steps" role="tablist" aria-label="مراحل سفر ذره">
              {JOURNEY_STEPS.map((s, i) => {
                const Ic = STEP_ICONS[s.id] || Sparkles;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={stepId === s.id}
                    className={`aurora-step ${stepId === s.id ? 'is-active' : ''}`}
                    style={{ '--sc': s.color }}
                    onClick={() => { sounds.click(); setStepId(s.id); }}
                  >
                    <span className="aurora-step__num">{toFa(i + 1)}</span>
                    <Ic size={14} />
                    <span>{s.fa}</span>
                  </button>
                );
              })}
            </div>

            <div className="aurora-step-card" style={{ '--sc': step.color }}>
              <span className="lab-kicker"><Sparkles size={12} /> {step.short}</span>
              <h3 style={{ color: step.color }}>{step.fa} <small>{step.en}</small></h3>
              <p>{step.desc}</p>
              <ul className="lab-facts">
                {step.facts.map((f) => (
                  <li key={f}><Star size={11} /> <span>{f}</span></li>
                ))}
              </ul>
            </div>

            {!magOn && (
              <div className="lab-note aurora-warning">
                <b>میدان مغناطیسی خاموش است!</b> بدون سپر مغناطیسی، ذرات باد خورشیدی مستقیم به جو و سطح زمین می‌رسند،
                شفق قطبی شکل نمی‌گیرد و در بلندمدت جو زمین فرسوده می‌شود.
              </div>
            )}

            <div>
              <span className="lab-kicker"><Magnet size={12} /> کمربندهای وان‌آلن و مغناطیس زمین</span>
              <p className="aurora-text">
                میدان مغناطیسی زمین (مغناطیس‌سپهر) بیشتر ذرات باردار را از کنار زمین منحرف می‌کند. ذراتی که گیر می‌افتند
                دو کمربند وان‌آلن را می‌سازند: کمربند درونی (≈ ۱٬۰۰۰ تا ۱۲٬۰۰۰ کیلومتر) و کمربند بیرونی (≈ ۱۳٬۰۰۰ تا
                ۶۰٬۰۰۰ کیلومتر). این کمربندها برای ماهواره‌ها و فضانوردان خطر تابشی دارند و در طوفان‌های خورشیدی پرتر می‌شوند.
              </p>
              <div className="aurora-colors">
                {AURORA_COLORS.map((c) => (
                  <span key={c.fa} className="aurora-color" title={c.cause}>
                    <i style={{ background: c.swatch }} />
                    {c.fa}
                  </span>
                ))}
              </div>
            </div>

            <div className="lab-grid">
              {keyStats.map(([k, v]) => (
                <div key={k} className="lab-stat aurora-stat">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>

            <ul className="lab-facts">
              {AURORA_FACTS.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <AuroraStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <AuroraHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش خورشید و شفق قطبی" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش خورشید و شفق قطبی</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ لکه‌های خورشیدی، باد خورشیدی، مغناطیس زمین، کمربند وان‌آلن و شفق قطبی را بسنج.</p>
          <MiniQuiz gameId="aurora" mode="default" questions={quizQuestions} title="چالش شفق" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
