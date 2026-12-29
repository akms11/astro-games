import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MASS_PRESETS,
  STAR_QUIZ,
  STAR_TRACKS,
  SUN_INFO,
  trackForMass,
} from './starLifeData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   صحنهٔ ستاره: هر مرحله با تصویر و انیمیشن خودش
============================================================ */
function StarStageCanvas({ stage, mass }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ stage, mass });
  stateRef.current = { stage, mass };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    const rand = mulberry32(5150);
    const stars = Array.from({ length: 110 }, () => ({
      x: rand(),
      y: rand(),
      r: 0.5 + rand() * 1.3,
      a: 0.24 + rand() * 0.5,
      ph: rand() * 6.28,
    }));
    const debris = Array.from({ length: 36 }, () => ({
      a: rand() * Math.PI * 2,
      d: 0.6 + rand() * 0.8,
      r: 0.8 + rand() * 2.2,
      sp: 0.4 + rand() * 0.8,
    }));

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

    const sphere = (x, y, r, c1, c2, c3) => {
      const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.06, x, y, r * 1.1);
      g.addColorStop(0, c1);
      g.addColorStop(0.55, c2);
      g.addColorStop(1, c3);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };

    const glow = (x, y, r, color, alpha = 0.45) => {
      const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const draw = (now) => {
      if (disposed) return;
      const t = now / 1000;
      const { stage: s, mass: m } = stateRef.current;
      ctx.clearRect(0, 0, w, h);

      // پس‌زمینهٔ کیهانی
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#101b4a');
      bg.addColorStop(0.55, '#070b20');
      bg.addColorStop(1, '#03050e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (const st of stars) {
        const tw = 0.62 + 0.38 * Math.sin(t * 0.9 + st.ph);
        ctx.fillStyle = `rgba(214,228,255,${st.a * tw})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const cx = w * 0.5;
      const cy = h * 0.5;
      const R = clamp(Math.min(w, h) * 0.17, 46, 104);
      const kind = s.visual;

      if (kind === 'nebula') {
        const clouds = [
          [0.34, 0.42, 0.95, 'rgba(150,110,255,0.35)'],
          [0.64, 0.56, 1.05, 'rgba(255,120,180,0.24)'],
          [0.5, 0.45, 0.8, 'rgba(90,170,255,0.28)'],
          [0.42, 0.62, 0.7, 'rgba(255,180,110,0.2)'],
          [0.62, 0.36, 0.62, 'rgba(180,130,255,0.24)'],
        ];
        for (const [ox, oy, k, col] of clouds) {
          const x = cx + Math.cos(t * 0.16 + ox * 6) * 16 + (ox - 0.5) * R * 2.4;
          const y = cy + Math.sin(t * 0.13 + oy * 5) * 12 + (oy - 0.5) * R * 1.8;
          const r = R * k * 2.2;
          const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        // هسته‌های در حال تولد
        for (let i = 0; i < 5; i++) {
          const a = i * 1.7 + t * 0.22;
          const x = cx + Math.cos(a) * R * (0.7 + (i % 3) * 0.25);
          const y = cy + Math.sin(a * 1.3) * R * 0.5;
          glow(x, y, 16 + Math.sin(t * 2 + i) * 3, 'rgba(255,230,170,0.85)', 0.5);
          sphere(x, y, 3.2, '#fffbe8', '#ffd166', '#ff9a3c');
        }
      } else if (kind === 'protostar') {
        glow(cx, cy, R * 3.2, 'rgba(255,160,80,0.7)', 0.5);
        // دیسک چرخان
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.22);
        for (let i = 0; i < 4; i++) {
          ctx.strokeStyle = `rgba(255,${170 + i * 14},${90 + i * 18},${0.38 - i * 0.06})`;
          ctx.lineWidth = R * 0.09;
          ctx.beginPath();
          ctx.ellipse(0, 0, R * (1.2 + i * 0.22), R * (0.3 + i * 0.06), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        // فواره‌های قطبی
        const jet = ctx.createLinearGradient(cx, cy - R * 2.2, cx, cy + R * 2.2);
        jet.addColorStop(0, 'rgba(120,210,255,0)');
        jet.addColorStop(0.35, 'rgba(150,225,255,0.55)');
        jet.addColorStop(0.5, 'rgba(255,255,255,0.8)');
        jet.addColorStop(0.65, 'rgba(150,225,255,0.55)');
        jet.addColorStop(1, 'rgba(120,210,255,0)');
        ctx.strokeStyle = jet;
        ctx.lineWidth = R * 0.11;
        ctx.beginPath();
        ctx.moveTo(cx, cy - R * 2.1);
        ctx.lineTo(cx, cy + R * 2.1);
        ctx.stroke();
        sphere(cx, cy, R * 0.62, '#fff7d6', '#ffc15c', '#c05a18');
      } else if (kind === 'main') {
        // اندازه و رنگ بر پایهٔ جرم
        const low = m < 0.5;
        const high = m > 8;
        const sr = R * (low ? 0.5 : high ? 1.02 : 0.82) * (1 + Math.sin(t * 1.4) * 0.012);
        const c1 = low ? '#ffe2cf' : high ? '#e8f6ff' : '#fffbe0';
        const c2 = low ? '#ff8a5c' : high ? '#8fd8ff' : '#ffd166';
        const c3 = low ? '#a8321a' : high ? '#2a7fd4' : '#d07a1c';
        glow(cx, cy, sr * 3.4, high ? 'rgba(130,200,255,0.55)' : low ? 'rgba(255,120,80,0.5)' : 'rgba(255,190,90,0.55)', 0.62);
        // تاج
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2 + t * 0.06;
          const len = sr * (1.22 + 0.1 * Math.sin(t * 2.2 + i * 1.7));
          ctx.strokeStyle = high ? 'rgba(190,230,255,0.42)' : 'rgba(255,220,150,0.4)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * sr * 1.04, Math.sin(a) * sr * 1.04);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.restore();
        sphere(cx, cy, sr, c1, c2, c3);
        // دانه‌های سطح
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, sr, 0, Math.PI * 2);
        ctx.clip();
        for (let i = 0; i < 12; i++) {
          const a = i * 2.3 + t * 0.1;
          const d = ((i * 0.37) % 0.72) * sr;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(120,50,10,0.16)' : 'rgba(255,255,255,0.16)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, sr * (0.08 + (i % 3) * 0.03), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (kind === 'giant' || kind === 'supergiant') {
        const big = kind === 'supergiant';
        const sr = R * (big ? 1.92 : 1.68) * (1 + Math.sin(t * 0.9) * 0.03);
        glow(cx, cy, sr * 1.9, big ? 'rgba(255,90,60,0.55)' : 'rgba(255,120,70,0.5)', 0.65);
        // پوستهٔ بیرونی نیمه‌شفاف
        ctx.fillStyle = big ? 'rgba(255,90,50,0.13)' : 'rgba(255,130,70,0.12)';
        ctx.beginPath();
        ctx.arc(cx, cy, sr * 1.16, 0, Math.PI * 2);
        ctx.fill();
        sphere(cx, cy, sr, big ? '#ffd9b0' : '#ffe0b8', big ? '#ff5a3a' : '#ff7a4a', big ? '#7a1508' : '#9a2a10');
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, sr, 0, Math.PI * 2);
        ctx.clip();
        for (let i = 0; i < 18; i++) {
          const a = i * 1.9 + t * 0.14;
          const d = ((i * 0.41) % 0.82) * sr;
          ctx.fillStyle = i % 2 ? 'rgba(255,190,120,0.2)' : 'rgba(110,20,5,0.2)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, sr * (0.1 + (i % 4) * 0.035), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (kind === 'planetary') {
        // پوسته‌های در حال گسترش
        for (let i = 0; i < 3; i++) {
          const k = ((t * 0.16 + i / 3) % 1);
          const rr = R * (0.55 + k * 1.55);
          ctx.strokeStyle = `rgba(${i === 1 ? '150,200,255' : '190,150,255'},${(1 - k) * 0.55})`;
          ctx.lineWidth = R * 0.12 * (1 - k * 0.5);
          ctx.beginPath();
          ctx.ellipse(cx, cy, rr, rr * (0.78 + 0.05 * Math.sin(i)), 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
        glow(cx, cy, R * 0.9, 'rgba(160,220,255,0.75)', 0.7);
        glow(cx, cy, R * 1.8, 'rgba(160,140,255,0.4)', 0.5);
        sphere(cx, cy, R * 0.2, '#ffffff', '#cfe6ff', '#6fa8e0');
        // ستارهٔ مرکزی داغ
        glow(cx, cy, R * 0.38, 'rgba(255,255,255,0.85)', 0.85);
      } else if (kind === 'white-dwarf' || kind === 'black-dwarf') {
        const sr = R * 0.19;
        const dark = kind === 'black-dwarf';
        if (!dark) {
          glow(cx, cy, R * 1.1, 'rgba(150,210,255,0.6)', 0.7);
          // پرتوهای پراش
          ctx.save();
          ctx.strokeStyle = 'rgba(210,235,255,0.45)';
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 4 + 0.2;
            ctx.beginPath();
            ctx.moveTo(cx - Math.cos(a) * sr * 3.2, cy - Math.sin(a) * sr * 3.2);
            ctx.lineTo(cx + Math.cos(a) * sr * 3.2, cy + Math.sin(a) * sr * 3.2);
            ctx.stroke();
          }
          ctx.restore();
          sphere(cx, cy, sr, '#ffffff', '#cfe6ff', '#7fb2e8');
        } else {
          ctx.fillStyle = 'rgba(20,26,46,0.9)';
          ctx.beginPath();
          ctx.arc(cx, cy, sr * 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,140,190,0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, sr * 1.3, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (kind === 'supernova') {
        const cycle = (t * 0.32) % 1;
        const rr = R * (0.35 + cycle * 1.9);
        glow(cx, cy, R * (2.2 - cycle * 0.7), 'rgba(255,230,170,0.75)', 0.7);
        // پرتوهای انفجار
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + 0.1;
          const len = R * (0.7 + cycle * 1.4) * (0.65 + 0.45 * Math.abs(Math.sin(i * 2.1)));
          ctx.strokeStyle = `rgba(255,${215 - (i % 3) * 30},${150 + (i % 2) * 60},${(1 - cycle) * 0.6})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.restore();
        // موج ضربه
        ctx.strokeStyle = `rgba(180,220,255,${(1 - cycle) * 0.7})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
        // خرده‌ها
        for (const d of debris) {
          const a = d.a + t * 0.05 * d.sp;
          const dist = R * (0.4 + cycle * 1.4) * d.d;
          ctx.fillStyle = `rgba(255,240,200,${(1 - cycle) * 0.85})`;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
        sphere(cx, cy, R * 0.34 * (1 - cycle * 0.6), '#ffffff', '#ffe4a0', '#ff8a3c');
      } else if (kind === 'neutron') {
        const sr = R * 0.12;
        // پرتوهای چرخان
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 1.4);
        for (const sign of [1, -1]) {
          const g = ctx.createLinearGradient(0, 0, 0, sign * R * 2);
          g.addColorStop(0, 'rgba(160,230,255,0.9)');
          g.addColorStop(1, 'rgba(120,200,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(-3, 0);
          ctx.lineTo(-R * 0.22, sign * R * 2);
          ctx.lineTo(R * 0.22, sign * R * 2);
          ctx.lineTo(3, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        // خطوط میدان مغناطیسی
        for (let i = 1; i <= 3; i++) {
          ctx.strokeStyle = `rgba(140,210,255,${0.34 - i * 0.07})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, R * 0.4 * i, R * 0.72 * i, t * 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
        const pulse = 1 + Math.sin(t * 5) * 0.12;
        glow(cx, cy, R * 0.75 * pulse, 'rgba(140,220,255,0.8)', 0.75);
        sphere(cx, cy, sr * pulse, '#ffffff', '#bfeaff', '#5fa8e8');
      } else if (kind === 'blackhole') {
        // قرص برافزایشی
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.16);
        for (let i = 0; i < 3; i++) {
          const k = ((t * 0.12 + i / 3) % 1);
          const rx = R * (0.9 + k * 0.65);
          ctx.strokeStyle = `rgba(255,${175 - i * 18},${90 - i * 12},${0.75 - k * 0.4})`;
          ctx.lineWidth = R * 0.13 * (1 - k * 0.3);
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, rx * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        glow(cx, cy, R * 1.4, 'rgba(255,160,80,0.5)', 0.6);
        // حلقهٔ فوتونی
        ctx.strokeStyle = 'rgba(255,214,130,0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.58, 0, Math.PI * 2);
        ctx.stroke();
        // سایهٔ سیاه‌چاله
        ctx.fillStyle = '#010207';
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.54, 0, Math.PI * 2);
        ctx.fill();
      }

      // برچسب پایین صحنه
      ctx.font = '700 12.5px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillStyle = 'rgba(238,242,255,0.88)';
      ctx.fillText(s.fa, w * 0.5, h - 14);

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
    <div ref={wrapRef} className="star-canvas-host">
      <canvas ref={canvasRef} aria-label={`تصویرسازی مرحلهٔ ${stage.fa}`} />
    </div>
  );
}

/* ============================================================
   مودال‌ها
============================================================ */
function StarStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی زندگی ستاره‌ها" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">زندگی ستاره‌ها</h2>
      <p className="modal-sub">
        از دل سحابی‌های سرد تا انفجار ابرنواختری و سیاه‌چاله: جرم ستاره را انتخاب کن و ببین سرنوشتش را چطور رقم
        می‌زند. در کنار هر مرحله، مدت، دما، اندازه و نکته‌های علمی‌اش را می‌خوانی.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Star size={17} /></span>
          <div><strong>سه شاخهٔ سرنوشت</strong><small>کوتوله‌های سرخ عمری هزاران میلیارد ساله دارند؛ ستاره‌های خورشیدسان به کوتولهٔ سفید می‌رسند؛ ستاره‌های پرجرم با ابرنواختر به کوتولهٔ نوترونی یا سیاه‌چاله بدل می‌شوند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sun size={17} /></span>
          <div><strong>خورشید ما کجاست؟</strong><small>خورشید اکنون در مرحلهٔ «رشتهٔ اصلی» است: ۴٫۶ میلیارد سال از حدود ۱۰ میلیارد سال این مرحله گذشته و حدود ۵ میلیارد سال دیگر به غول سرخ تبدیل می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>جرم را عوض کن</strong><small>با نوار جرم از ۰٫۱ تا ۴۰ جرم خورشید، مسیر زندگی ستاره را عوض کن و مراحل را یکی‌یکی یا خودکار تماشا کن.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع سفر ستاره
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          آزمون ستاره‌ها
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

function StarHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای زندگی ستاره‌ها" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای زندگی ستاره‌ها</h2>
      <p className="modal-sub">
        ستاره‌ها از ابرهای بزرگ گاز و غبار متولد می‌شوند و سرنوشتشان بیشتر از هر چیزی به جرمشان بستگی دارد.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Star size={14} /> چطور بازی کنیم؟</h4>
          <ul className="tip-list s-help-list">
            <li><span>با نوار «جرم ستاره» جرم را عوض کن یا یکی از دکمه‌های آماده (کوتولهٔ سرخ، خورشید، ستارهٔ متوسط، پرجرم، ابرپرجرم) را بزن.</span></li>
            <li><span>مراحل زندگی ستاره را از نوار پایین صحنه انتخاب کن یا دکمه‌های «مرحلهٔ بعد/قبل» و «پخش زندگی» را بزن.</span></li>
            <li><span>در هر مرحله، مدت، دما، اندازه، توضیح و یک نکتهٔ علمی می‌بینی.</span></li>
            <li><span>با دکمهٔ «خورشید ما کجاست؟» به مرحلهٔ خورشید برگرد و ببین در چه نقطه‌ای از زندگی‌اش است.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Sparkles size={14} /> سه سرنوشت ستاره‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>کم‌جرم (۰٫۰۸ تا ۰٫۵ جرم خورشید):</strong> کوتولهٔ سرخ با عمر بسیار طولانی؛ در پایان کوتولهٔ سفید هلیمی.</span></li>
            <li><span><strong>خورشیدسان (۰٫۵ تا ۸ جرم خورشید):</strong> رشتهٔ اصلی ← غول سرخ ← سحابی سیاره‌ای ← کوتولهٔ سفید.</span></li>
            <li><span><strong>پرجرم (بیش از ۸ جرم خورشید):</strong> رشتهٔ اصلی ← ابرغول ← ابرنواختر ← کوتولهٔ نوترونی یا سیاه‌چاله.</span></li>
            <li><span>خورشید ما (۱ جرم خورشید) اکنون در رشتهٔ اصلی است و ۵ میلیارد سال دیگر به غول سرخ تبدیل می‌شود.</span></li>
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
export default function StarLifeGame({ onExit }) {
  const [phase, setPhase] = useState('start');
  const [mass, setMass] = useState(1);
  const trackId = trackForMass(mass);
  const track = STAR_TRACKS[trackId];
  const [stageId, setStageId] = useState('main');
  const [autoPlay, setAutoPlay] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const stageIdx = Math.max(0, track.stages.findIndex((s) => s.id === stageId));
  const stage = track.stages[stageIdx] || track.stages[0];
  const stageIdxRef = useRef(stageIdx);
  stageIdxRef.current = stageIdx;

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

  const showToast = useCallback((message, type = 'info', dur = 2200) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);
  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  // اگر شاخه با تغییر جرم عوض شد، مرحلهٔ «رشتهٔ اصلی» شاخهٔ تازه انتخاب شود
  const handleMass = useCallback((next) => {
    const value = clamp(parseFloat(next) || 1, 0.1, 40);
    setMass(value);
    const nextTrack = STAR_TRACKS[trackForMass(value)];
    const mainStage = nextTrack.stages.find((s) => s.visual === 'main') || nextTrack.stages[0];
    setStageId(mainStage.id);
    setAutoPlay(false);
  }, []);

  // پخش خودکار مراحل زندگی
  useEffect(() => {
    if (!autoPlay || phase !== 'playing') return undefined;
    const id = setInterval(() => {
      const cur = stageIdxRef.current;
      if (cur + 1 >= track.stages.length) {
        setAutoPlay(false);
        return;
      }
      setStageId(track.stages[cur + 1].id);
    }, 2800);
    return () => clearInterval(id);
  }, [autoPlay, phase, track]);

  const goStage = useCallback((dir) => {
    sounds.click();
    setAutoPlay(false);
    const next = clamp(stageIdx + dir, 0, track.stages.length - 1);
    setStageId(track.stages[next].id);
  }, [stageIdx, track]);

  const selectStage = useCallback((id) => {
    sounds.click();
    setAutoPlay(false);
    setStageId(id);
  }, []);

  const gotoSun = useCallback(() => {
    sounds.click();
    setAutoPlay(false);
    setMass(1);
    setStageId('main');
    showToast('خورشید ما در مرحلهٔ «رشتهٔ اصلی» است؛ حدود ۴٫۶ میلیارد سال از ۱۰ میلیارد سال عمر این مرحله گذشته است', 'info', 3200);
  }, [showToast]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    setPhase('playing');
    showToast('سفر ستاره آغاز شد — جرم را عوض کن و مراحل زندگی را ببین', 'info', 2500);
  }, [showToast]);

  const openQuiz = useCallback(() => {
    sounds.click();
    setAutoPlay(false);
    setQuizOpen(true);
  }, []);

  const quizQuestions = useMemo(() => STAR_QUIZ, []);
  const isSunStage = trackId === 'solar' && stage.id === 'main';
  const massLabel = mass < 1 ? toFa(mass.toFixed(2).replace(/0$/, '')) : toFa(mass >= 10 ? mass.toFixed(0) : mass.toFixed(1).replace(/\.0$/, ''));

  return (
    <div className="app-root lab-root star-root">
      <TopBar
        title="زندگی ستاره‌ها"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="آزمون ستاره‌ها" onClick={openQuiz}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setAutoPlay(false); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} value={`${massLabel} جرم خورشید`} />
            <StatChip tone="cyan" icon={<Sparkles size={13} />} value={track.shortFa} />
            <StatChip tone="" value={stage.fa.length > 26 ? `${stage.fa.slice(0, 26)}…` : stage.fa} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="صحنهٔ تحول ستاره">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Sun size={18} />
                {track.fa}
              </h2>
              <span className="star-range">{track.rangeFa}</span>
            </div>

            <div className="star-timeline" role="group" aria-label="مراحل زندگی ستاره">
              {track.stages.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`star-step ${stage.id === s.id ? 'is-active' : ''}`}
                  style={{ '--sc': s.color }}
                  onClick={() => selectStage(s.id)}
                  aria-pressed={stage.id === s.id}
                >
                  <span className="star-step__num">{toFa(i + 1)}</span>
                  <span className="star-step__name">{s.fa.replace(/\s*\(.*\)$/, '')}</span>
                  {s.sunHere && <span className="star-step__sun" title="خورشید ما اینجاست"><Sun size={11} /></span>}
                </button>
              ))}
            </div>

            <div className="lab-canvas-wrap star-stage">
              <StarStageCanvas stage={stage} mass={mass} />
              <div className="lab-overlay-badge star-stage-badge">
                <span>مرحلهٔ {toFa(stageIdx + 1)} از {toFa(track.stages.length)}</span>
                <b>{stage.en}</b>
              </div>
              {isSunStage && (
                <div className="lab-overlay-badge star-sun-badge"><Sun size={12} /> خورشید ما اینجاست</div>
              )}
              {autoPlay && (
                <div className="lab-overlay-badge star-play-badge"><Play size={11} /> پخش خودکار زندگی ستاره…</div>
              )}
            </div>

            <div className="lab-controls star-controls">
              <label className="lab-field star-mass-field">
                <span>جرم ستاره</span>
                <input
                  className="range lab-range"
                  type="range"
                  min="0.1"
                  max="40"
                  step="0.1"
                  value={mass}
                  onChange={(e) => handleMass(e.target.value)}
                  aria-label="جرم ستاره بر حسب جرم خورشید"
                />
                <b className="star-mass-val">{massLabel} × خورشید</b>
              </label>
              <div className="lab-chip-row">
                {MASS_PRESETS.map((p) => (
                  <button
                    key={p.mass}
                    type="button"
                    className={`lab-chip ${Math.abs(mass - p.mass) < 0.06 ? 'is-active' : ''}`}
                    onClick={() => { sounds.click(); handleMass(p.mass); }}
                  >
                    {p.fa}
                  </button>
                ))}
              </div>
              <div className="star-nav">
                <button type="button" className="lab-btn" onClick={() => goStage(-1)} disabled={stageIdx === 0} aria-label="مرحلهٔ قبل">
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => {
                    sounds.click();
                    if (!autoPlay && stageIdx >= track.stages.length - 1) setStageId(track.stages[0].id);
                    setAutoPlay((p) => !p);
                  }}
                >
                  {autoPlay ? <Pause size={13} /> : <Play size={13} />}
                  {autoPlay ? 'توقف' : 'پخش زندگی'}
                </button>
                <button type="button" className="lab-btn" onClick={() => goStage(1)} disabled={stageIdx >= track.stages.length - 1} aria-label="مرحلهٔ بعد">
                  <ChevronLeft size={15} />
                </button>
                <button type="button" className="lab-btn lab-btn--ghost" onClick={() => { sounds.click(); setAutoPlay(false); setStageId(track.stages[0].id); }}>
                  <RotateCcw size={13} />
                  از سحابی
                </button>
              </div>
            </div>
          </section>

          <aside className="lab-side star-side" aria-label="اطلاعات مرحلهٔ ستاره">
            <div className="star-stage-card" style={{ '--sc': stage.color }}>
              <span className="lab-kicker"><Sparkles size={12} /> مرحلهٔ {toFa(stageIdx + 1)} از {toFa(track.stages.length)}</span>
              <h3 style={{ color: stage.color }}>{stage.fa} <small>{stage.en}</small></h3>
              <div className="lab-grid">
                <div className="lab-stat"><span><Clock size={10} /> مدت</span><b>{stage.duration}</b></div>
                <div className="lab-stat"><span><Thermometer size={10} /> دما</span><b>{stage.temp}</b></div>
                <div className="lab-stat"><span>اندازه</span><b>{stage.size}</b></div>
              </div>
              <p>{stage.desc}</p>
              <div className="lab-note gold"><Star size={12} /> {stage.fact}</div>
            </div>

            <div className="star-sun-card">
              <div className="star-sun-card__head">
                <span className="star-sun-card__icon"><Sun size={18} /></span>
                <div>
                  <strong>خورشید ما کجاست؟</strong>
                  <small>{SUN_INFO.spectral} • {toFa(SUN_INFO.ageGa)} میلیارد سال از {toFa(SUN_INFO.mainLifeGa)} میلیارد سال</small>
                </div>
              </div>
              <p>{SUN_INFO.summary}</p>
              <div className="star-sun-bar" aria-hidden="true">
                <span style={{ width: `${Math.round((SUN_INFO.ageGa / SUN_INFO.mainLifeGa) * 100)}%` }} />
              </div>
              <div className="star-sun-card__foot">
                <span>حدود {toFa(SUN_INFO.remainingGa)} میلیارد سال تا غول سرخ‌شدن</span>
                <button type="button" className="lab-btn lab-btn--gold" onClick={gotoSun}>
                  <Sun size={13} />
                  نمایش خورشید
                </button>
              </div>
            </div>

            <div className="lab-note">
              <b>شاخهٔ جاری ({track.rangeFa}):</b> {track.summary}
            </div>

            <ul className="lab-facts">
              <li><Star size={11} /> <span>جرم ستاره سرنوشتش را تعیین می‌کند: هرچه پرجرم‌تر، داغ‌تر، درخشان‌تر و عمرش کوتاه‌تر.</span></li>
              <li><Star size={11} /> <span>عناصر سنگین‌تر از آهن (مثل طلا) در ابرنواخترها و برخورد ستاره‌های نوترونی ساخته می‌شوند.</span></li>
              <li><Star size={11} /> <span>خورشید در حدود ۵ میلیارد سال دیگر غول سرخ می‌شود، سپس سحابی سیاره‌ای می‌سازد و کوتولهٔ سفید باقی می‌ماند.</span></li>
            </ul>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <StarStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <StarHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="آزمون زندگی ستاره‌ها" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">آزمون زندگی ستاره‌ها</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ تولد، زندگی و مرگ ستاره‌ها و جایگاه خورشید را بسنج و رکورد بگیر.</p>
          <MiniQuiz gameId="starlife" mode="default" questions={quizQuestions} title="آزمون ستاره‌ها" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
