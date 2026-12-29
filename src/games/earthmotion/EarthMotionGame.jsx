import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock,
  Globe2,
  ListChecks,
  Orbit,
  Pause,
  Play,
  RotateCw,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AXIAL_TILT_DEG,
  EARTH_QUIZ,
  OBSERVATION_NIGHT,
  REVOLUTION_FACTS,
  ROTATION_FACTS,
  SEASONS,
  SEASON_BY_ID,
  SIDEREAL_DAY,
  SIDEREAL_DAY_DIFFERENCE_SECONDS,
  SIDEREAL_DAY_TEXT,
  SIDEREAL_EARLY_MINUTES,
  TROPICAL_YEAR_DAYS,
  TROPICAL_YEAR_TEXT,
  formatClockMinutes,
  isJalaliLeapYear,
  isStarOverChimney,
  nextNightTransitMinutes,
  rotationDuringSolarDayDeg,
  starHourAngleDeg,
} from './earthMotionData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp, degToRad } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   صحنهٔ حرکت وضعی: خانه، دودکش و ستارهٔ دوردست
============================================================ */
function NightSkyCanvas({ nightId, clockMinutes }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ nightId, clockMinutes });
  stateRef.current = { nightId, clockMinutes };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    const rand = mulberry32(4117);
    const bgStars = Array.from({ length: 110 }, () => ({
      x: rand(),
      y: rand() * 0.82,
      r: 0.5 + rand() * 1.4,
      a: 0.3 + rand() * 0.55,
      ph: rand() * 6.28,
      sp: 0.5 + rand() * 1.4,
      big: rand() > 0.9,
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

    const draw = (now) => {
      if (disposed) return;
      const t = now / 1000;
      const { nightId: nid, clockMinutes: mins } = stateRef.current;
      const ha = starHourAngleDeg(nid, mins);
      const aligned = isStarOverChimney(nid, mins);
      ctx.clearRect(0, 0, w, h);

      // آسمان شب
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#050a22');
      sky.addColorStop(0.55, '#0b1a44');
      sky.addColorStop(1, '#122a5c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // نوار راه شیری
      ctx.save();
      ctx.translate(w * 0.26, h * 0.38);
      ctx.rotate(-0.62);
      const mw = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.45);
      mw.addColorStop(0, 'rgba(140,170,255,0.16)');
      mw.addColorStop(0.5, 'rgba(110,140,255,0.06)');
      mw.addColorStop(1, 'rgba(110,140,255,0)');
      ctx.fillStyle = mw;
      ctx.fillRect(-w, -h * 0.35, w * 2, h * 0.7);
      ctx.restore();

      // ستاره‌های پس‌زمینه؛ با تغییر ساعت، آسمان کمی جابه‌جا می‌شود
      const pxPerDeg = clamp(w * 0.026, 8, 16);
      const shift = -ha * pxPerDeg;
      for (const s of bgStars) {
        const x = ((s.x * w + shift) % w + w) % w;
        const y = s.y * h;
        const tw = 0.62 + 0.38 * Math.sin(t * s.sp + s.ph);
        if (s.big) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 7);
          g.addColorStop(0, `rgba(200,222,255,${0.35 * tw})`);
          g.addColorStop(1, 'rgba(200,222,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, s.r * 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(214,228,255,${s.a * tw})`;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // خانه و دودکش
      const groundY = h * 0.8;
      const houseW = clamp(w * 0.2, 110, 170);
      const houseH = clamp(h * 0.2, 70, 112);
      const hx = w * 0.5 - houseW / 2;
      const houseTop = groundY - houseH;
      const chimneyW = clamp(houseW * 0.11, 13, 18);
      const chimneyH = clamp(h * 0.085, 30, 46);
      const chimneyX = w * 0.5;
      const chimneyTop = houseTop - chimneyH - 16;

      // تپه و زمین
      const ground = ctx.createLinearGradient(0, groundY - 20, 0, h);
      ground.addColorStop(0, '#0b1630');
      ground.addColorStop(1, '#03050e');
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.moveTo(0, groundY + 8);
      ctx.quadraticCurveTo(w * 0.25, groundY - 18, w * 0.5, groundY - 4);
      ctx.quadraticCurveTo(w * 0.78, groundY + 12, w, groundY - 10);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // دیوارهای خانه
      ctx.fillStyle = '#111c3c';
      ctx.strokeStyle = 'rgba(150,178,255,0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.rect(hx, houseTop, houseW, houseH);
      ctx.fill();
      ctx.stroke();
      // سقف شیب‌دار
      const roofH = houseH * 0.46;
      ctx.fillStyle = '#0a1330';
      ctx.beginPath();
      ctx.moveTo(hx - 12, houseTop);
      ctx.lineTo(w * 0.5, houseTop - roofH);
      ctx.lineTo(hx + houseW + 12, houseTop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // دودکش دقیقاً بالای مرکز خانه
      ctx.fillStyle = '#1a2850';
      ctx.beginPath();
      ctx.rect(chimneyX - chimneyW / 2, houseTop - roofH * 1.05 - chimneyH + roofH, chimneyW, chimneyH + roofH * 0.4);
      ctx.fill();
      ctx.stroke();
      // پنجره‌های روشن
      const winY = houseTop + houseH * 0.34;
      const winW = houseW * 0.2;
      const winH = houseH * 0.28;
      [hx + houseW * 0.18, hx + houseW * 0.62].forEach((wx) => {
        const wg = ctx.createLinearGradient(wx, winY, wx, winY + winH);
        wg.addColorStop(0, '#ffe4a0');
        wg.addColorStop(1, '#ffb347');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, winY, winW, winH);
        ctx.strokeStyle = 'rgba(255,240,200,0.6)';
        ctx.beginPath();
        ctx.moveTo(wx + winW / 2, winY);
        ctx.lineTo(wx + winW / 2, winY + winH);
        ctx.moveTo(wx, winY + winH / 2);
        ctx.lineTo(wx + winW, winY + winH / 2);
        ctx.stroke();
      });

      // خط عمود بالای دودکش
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = aligned ? 'rgba(255,209,102,0.85)' : 'rgba(150,178,255,0.32)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(chimneyX, chimneyTop + 4);
      ctx.lineTo(chimneyX, Math.max(18, h * 0.1));
      ctx.stroke();
      ctx.restore();

      // ستارهٔ دوردست: موقعیت بر پایهٔ زاویهٔ ساعت نسبت به دودکش
      const baseY = h * 0.28;
      const starX = w * 0.5 + ha * pxPerDeg;
      const starY = baseY + Math.pow(Math.abs(ha) / 8, 1.5) * 12;
      const starGlow = ctx.createRadialGradient(starX, starY, 0, starX, starY, aligned ? 42 : 28);
      starGlow.addColorStop(0, aligned ? 'rgba(255,236,170,0.95)' : 'rgba(255,232,170,0.6)');
      starGlow.addColorStop(0.35, 'rgba(255,210,120,0.28)');
      starGlow.addColorStop(1, 'rgba(255,210,120,0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(starX, starY, aligned ? 42 : 28, 0, Math.PI * 2);
      ctx.fill();
      // پرتوهای چهارپر ستاره
      ctx.strokeStyle = aligned ? '#fff0b8' : 'rgba(255,240,200,0.8)';
      ctx.lineWidth = 1.5;
      const spike = aligned ? 15 : 11;
      ctx.beginPath();
      ctx.moveTo(starX - spike, starY);
      ctx.lineTo(starX + spike, starY);
      ctx.moveTo(starX, starY - spike);
      ctx.lineTo(starX, starY + spike);
      ctx.stroke();
      ctx.fillStyle = '#fff8de';
      ctx.beginPath();
      ctx.arc(starX, starY, aligned ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();

      if (aligned) {
        ctx.strokeStyle = 'rgba(255,209,102,0.9)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.arc(starX, starY, 24 + Math.sin(t * 4) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // برچسب ستاره
      ctx.font = '700 12px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillStyle = aligned ? '#ffe4a0' : '#cfe0ff';
      ctx.fillText(aligned ? 'ستاره دقیقاً بالای دودکش!' : 'ستارهٔ دوردست', clamp(starX, 70, w - 70), Math.max(22, starY - 34));

      // خط افق
      ctx.strokeStyle = 'rgba(111,214,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, groundY - 3);
      ctx.lineTo(w, groundY - 3);
      ctx.stroke();

      // نشانگر ساعت و شب
      ctx.textAlign = 'right';
      ctx.font = '600 12px Vazirmatn, Tahoma, sans-serif';
      ctx.fillStyle = 'rgba(183,195,228,0.9)';
      ctx.fillText(`دید از حیاط خانه • ${nid === 'second' ? 'شب دوم' : 'شب اول'}`, w - 14, h - 16);
      ctx.textAlign = 'left';
      ctx.fillStyle = aligned ? '#ffd166' : 'rgba(125,137,176,0.95)';
      ctx.fillText(aligned ? 'هم‌تراز شد!' : `زاویه از نصف‌النهار: ${toFa(Math.abs(ha).toFixed(1))}°`, 14, h - 16);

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
    <div ref={wrapRef} className="earth-canvas-host">
      <canvas ref={canvasRef} aria-label="نمای آسمان شب از کنار خانه با دودکش و ستارهٔ دوردست" />
    </div>
  );
}

/* ============================================================
   صحنهٔ حرکت انتقالی: مدار زمین، کجی محور و تابش عمود خورشید
============================================================ */
function OrbitCanvas({ orbitDeg, seasonId }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ orbitDeg, seasonId });
  stateRef.current = { orbitDeg, seasonId };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    const rand = mulberry32(90210);
    const bgStars = Array.from({ length: 90 }, () => ({
      x: rand(),
      y: rand(),
      r: 0.5 + rand() * 1.3,
      a: 0.25 + rand() * 0.5,
      ph: rand() * 6.28,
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

    const draw = (now) => {
      if (disposed) return;
      const t = now / 1000;
      const { orbitDeg: deg, seasonId: sid } = stateRef.current;
      const season = SEASON_BY_ID[sid] || SEASONS[0];
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#0d1944');
      bg.addColorStop(0.6, '#060b20');
      bg.addColorStop(1, '#03050e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (const s of bgStars) {
        const tw = 0.6 + 0.4 * Math.sin(t * 0.8 + s.ph);
        ctx.fillStyle = `rgba(214,228,255,${s.a * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const compact = w < 540;
      const sunX = w * 0.5;
      const sunY = h * 0.5;
      const rx = Math.min(w * 0.36, h * 0.72);
      const ry = Math.min(h * 0.32, rx * 0.55);
      const earthR = clamp(Math.min(w, h) * 0.085, 20, 38);
      const sunR = clamp(Math.min(w, h) * 0.075, 20, 34);

      // مدار
      ctx.save();
      ctx.strokeStyle = 'rgba(150,178,255,0.32)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 7]);
      ctx.beginPath();
      ctx.ellipse(sunX, sunY, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // نشانگرهای چهار فصل روی مدار
      const posFor = (psiDeg) => {
        const a = degToRad(270 - psiDeg);
        return { x: sunX + Math.cos(a) * rx, y: sunY + Math.sin(a) * ry };
      };
      SEASONS.forEach((s) => {
        const p = posFor(s.orbitDeg);
        const active = s.id === sid;
        ctx.fillStyle = active ? s.color : 'rgba(150,178,255,0.5)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, active ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
        if (!compact || active) {
          ctx.font = `${active ? '700 12px' : '500 10.5px'} Vazirmatn, Tahoma, sans-serif`;
          ctx.textAlign = 'center';
          ctx.direction = 'rtl';
          ctx.fillStyle = active ? s.color : 'rgba(183,195,228,0.72)';
          const dy = p.y > sunY ? 20 : -12;
          ctx.fillText(s.fa, clamp(p.x, 34, w - 34), p.y + dy);
        }
      });

      // خورشید
      const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 3.4);
      glow.addColorStop(0, 'rgba(255,220,130,0.65)');
      glow.addColorStop(0.45, 'rgba(255,170,70,0.22)');
      glow.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR * 3.4, 0, Math.PI * 2);
      ctx.fill();
      const sunGrad = ctx.createRadialGradient(sunX - sunR * 0.3, sunY - sunR * 0.3, 2, sunX, sunY, sunR);
      sunGrad.addColorStop(0, '#fffbe8');
      sunGrad.addColorStop(0.5, '#ffd166');
      sunGrad.addColorStop(1, '#ff9436');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 11.5px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillStyle = '#ffe2a0';
      ctx.fillText('خورشید', sunX, sunY + sunR + 17);

      // زمین روی مدار
      const a = degToRad(270 - deg);
      const ex = sunX + Math.cos(a) * rx;
      const ey = sunY + Math.sin(a) * ry;
      const toSunX = sunX - ex;
      const toSunY = sunY - ey;
      const sunDist = Math.hypot(toSunX, toSunY) || 1;
      const ux = toSunX / sunDist;
      const uy = toSunY / sunDist;

      // پرتوهای موازی خورشید از سمت خورشید به زمین
      const raySpread = earthR * 0.62;
      const perpX = -uy;
      const perpY = ux;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,214,130,0.55)';
      ctx.lineWidth = 1.4;
      for (let k = -1; k <= 1; k++) {
        const off = k * raySpread;
        const sx0 = ex + ux * (sunDist - earthR * 2.6) + perpX * off;
        const sy0 = ey + uy * (sunDist - earthR * 2.6) + perpY * off;
        const hitX = ex + ux * earthR * Math.cos(Math.asin(clamp(off / earthR, -1, 1)));
        const hitY = ey + uy * earthR * Math.cos(Math.asin(clamp(off / earthR, -1, 1)));
        ctx.beginPath();
        ctx.moveTo(sx0 + perpX * off * 0.6, sy0 + perpY * off * 0.6);
        ctx.lineTo(ex + ux * earthR * 1.05 + perpX * off, ey + uy * earthR * 1.05 + perpY * off);
        void hitX;
        void hitY;
        ctx.stroke();
      }
      // پیکان پرتو اصلی
      const arrowStart = ex + ux * earthR * 1.9;
      const arrowEnd = ex + ux * earthR * 1.05;
      ctx.strokeStyle = '#ffd166';
      ctx.fillStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(arrowStart, ey + uy * earthR * 1.9);
      ctx.lineTo(arrowEnd, ey + uy * earthR * 1.05);
      ctx.stroke();
      const ang = Math.atan2(-uy, -ux);
      ctx.beginPath();
      ctx.moveTo(arrowEnd, ey + uy * earthR * 1.05);
      ctx.lineTo(arrowEnd + Math.cos(ang + 0.45) * 9, ey + uy * earthR * 1.05 + Math.sin(ang + 0.45) * 9);
      ctx.lineTo(arrowEnd + Math.cos(ang - 0.45) * 9, ey + uy * earthR * 1.05 + Math.sin(ang - 0.45) * 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // کرهٔ زمین
      ctx.save();
      ctx.beginPath();
      ctx.arc(ex, ey, earthR, 0, Math.PI * 2);
      ctx.clip();
      // نیمهٔ شب
      ctx.fillStyle = '#0a1430';
      ctx.fillRect(ex - earthR, ey - earthR, earthR * 2, earthR * 2);
      // نیمهٔ روشن رو به خورشید
      const litAngle = Math.atan2(uy, ux);
      ctx.fillStyle = '#2f86d8';
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.arc(ex, ey, earthR * 1.2, litAngle - Math.PI / 2, litAngle + Math.PI / 2);
      ctx.closePath();
      ctx.fill();
      const litGrad = ctx.createRadialGradient(ex + ux * earthR * 0.6, ey + uy * earthR * 0.6, 2, ex, ey, earthR * 1.2);
      litGrad.addColorStop(0, 'rgba(190,235,255,0.6)');
      litGrad.addColorStop(1, 'rgba(47,134,216,0)');
      ctx.fillStyle = litGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, earthR, 0, Math.PI * 2);
      ctx.fill();
      // خشکی‌ها
      ctx.fillStyle = 'rgba(92,196,140,0.72)';
      ctx.beginPath();
      ctx.ellipse(ex - earthR * 0.2, ey - earthR * 0.18, earthR * 0.34, earthR * 0.24, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ex + earthR * 0.34, ey + earthR * 0.28, earthR * 0.26, earthR * 0.32, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // محور کج زمین (ثابت در فضا، رو به بالا-راست)
      const tilt = degToRad(AXIAL_TILT_DEG);
      const ax = Math.sin(tilt);
      const ay = -Math.cos(tilt);
      const px = -Math.cos(tilt) * 0 + Math.cos(tilt);
      const py = Math.sin(tilt);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,160,0.95)';
      ctx.fillStyle = 'rgba(255,226,160,0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - ax * earthR * 1.42, ey - ay * earthR * 1.42);
      ctx.lineTo(ex + ax * earthR * 1.42, ey + ay * earthR * 1.42);
      ctx.stroke();
      // نوک پیکان قطب شمال
      const nxp = ex + ax * earthR * 1.42;
      const nyp = ey + ay * earthR * 1.42;
      ctx.beginPath();
      ctx.moveTo(nxp, nyp);
      ctx.lineTo(nxp - ax * 9 - px * 4.5, nyp - ay * 9 - py * 4.5);
      ctx.lineTo(nxp - ax * 9 + px * 4.5, nyp - ay * 9 + py * 4.5);
      ctx.closePath();
      ctx.fill();
      // خطوط مدارهای عرضی: استوا، رأس‌السرطان، رأس‌الجدی
      const latLine = (latDeg, color, width, highlight) => {
        const lat = degToRad(latDeg);
        const cxLat = ex + ax * earthR * Math.sin(lat);
        const cyLat = ey + ay * earthR * Math.sin(lat);
        const half = earthR * Math.cos(lat) * 0.94;
        ctx.strokeStyle = color;
        ctx.lineWidth = highlight ? width + 0.8 : width;
        if (!highlight) ctx.setLineDash([3, 3]);
        else ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(cxLat - px * half, cyLat - py * half);
        ctx.lineTo(cxLat + px * half, cyLat + py * half);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      latLine(0, season.sunLat === 0 ? '#ffe08a' : 'rgba(180,205,255,0.55)', 1.4, season.sunLat === 0);
      latLine(AXIAL_TILT_DEG, season.sunLat > 0 ? '#ffd166' : 'rgba(255,180,120,0.45)', 1.3, season.sunLat > 0);
      latLine(-AXIAL_TILT_DEG, season.sunLat < 0 ? '#ffd166' : 'rgba(120,200,255,0.45)', 1.3, season.sunLat < 0);
      ctx.restore();

      // نقطهٔ تابش عمود
      const subX = ex + ux * earthR;
      const subY = ey + uy * earthR;
      ctx.fillStyle = '#fff3c4';
      ctx.strokeStyle = season.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(subX, subY, 4.2 + Math.sin(t * 3.4) * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // برچسب زمین و فصل
      const labelX = clamp(ex, 62, w - 62);
      const below = ey < sunY + 10;
      const labelY = ey + (below ? earthR + 22 : -earthR - 26);
      ctx.font = '700 13px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      ctx.fillStyle = season.color;
      ctx.fillText(`${season.fa} • ${season.event}`, labelX, labelY);

      // برچسب مدار تابش در بالای صحنه
      ctx.font = '600 11.5px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,226,160,0.9)';
      ctx.fillText(`تابش عمود بر: ${season.sunLatFa}`, w - 12, 20);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(125,137,176,0.95)';
      ctx.fillText(`کجی محور: ${toFa(AXIAL_TILT_DEG)}°`, 12, 20);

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
    <div ref={wrapRef} className="earth-canvas-host">
      <canvas ref={canvasRef} aria-label="نمودار مدار زمین دور خورشید با محور کج و مدارهای استوا، رأس‌السرطان و رأس‌الجدی" />
    </div>
  );
}

/* ============================================================
   مودال‌های شروع و راهنما
============================================================ */
function EarthStartModal({ onStart, onExit }) {
  return (
    <Modal label="شروع بازی چرخش و گردش زمین" hideClose wide>
      <div className="modal-icon"><Globe2 size={24} /></div>
      <h2 className="modal-title">چرخش و گردش زمین</h2>
      <p className="modal-sub">
        زمین دو حرکت اصلی دارد که روز و سال را می‌سازند: <b>حرکت وضعی</b> (چرخش دور محور خودش) و <b>حرکت انتقالی</b>
        (گردش دور خورشید). در این بازی هر دو را با تصویر و عددهای دقیق می‌بینی.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><RotateCw size={17} /></span>
          <div><strong>حرکت وضعی: روز نجومی</strong><small>زمین در ۲۴ ساعت یک بار دور خودش می‌گردد؛ اما چرخش دقیق آن نسبت به ستارگان ۲۳ ساعت و ۵۶ دقیقه و ۴٫۱ ثانیه است. ببین چرا ستاره‌ها هر شب ~۴ دقیقه زودتر به همان جای آسمان می‌رسند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Orbit size={17} /></span>
          <div><strong>حرکت انتقالی: سال و فصل‌ها</strong><small>زمین در ۳۶۵ روز و ۵ ساعت و ۴۸ دقیقه و ۴۶ ثانیه یک دور دور خورشید می‌زند. با کجی ۲۳٫۴۴ درجه‌ای محور، خورشید در تابستان عمود بر مدار رأس‌السرطان، در بهار و پاییز عمود بر استوا و در زمستان عمود بر مدار رأس‌الجدی می‌تابد.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sunrise size={17} /></span>
          <div><strong>کبیسه در تقویم هجری شمسی</strong><small>برای جبران حدود ۶ ساعت اضافهٔ هر سال، تقریباً هر چهار سال یک بار سال کبیسه داریم (مثل ۱۴۰۳) و اسفند ۳۰ روزه می‌شود.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع کاوش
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

function EarthHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی چرخش و گردش زمین" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای چرخش و گردش زمین</h2>
      <p className="modal-sub">
        در زبانهٔ «حرکت وضعی» تصویر خانه‌ای با دودکش را می‌بینی که ستاره‌ای دوردست هر شب بالای آن می‌رسد؛ در زبانهٔ
        «حرکت انتقالی» زمین را روی مدارش دور خورشید حرکت می‌دهی و تغییر تابش عمود خورشید و فصل‌ها را می‌بینی.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><RotateCw size={14} /> حرکت وضعی (چرخش زمین)</h4>
          <ul className="tip-list s-help-list">
            <li><span>شب اول یا شب دوم را انتخاب کن و ساعت را با نوار زمان جابه‌جا کن؛ وقتی ستاره بالای دودکش باشد، حلقهٔ طلایی و پیام «هم‌تراز شد» ظاهر می‌شود.</span></li>
            <li><span>شب اول، ستاره ساعت ۲۲:۰۸ بالای دودکش است؛ شب دوم به دلیل کوتاه‌تربودن روز نجومی، ساعت ۲۲:۰۴ همان‌جا است (حدود ۴ دقیقه زودتر).</span></li>
            <li><span>علت: زمین در ۲۴ ساعت حدود ۱ درجه در مدارش دور خورشید جلو می‌رود؛ پس برای برگشتن خورشید به نصف‌النهار باید ~۱ درجه بیشتر بچرخد (۳۶۰٫۹۹ درجه)، اما ستارگان دوردست این جابه‌جایی را ندارند.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> حرکت انتقالی (گردش زمین)</h4>
          <ul className="tip-list s-help-list">
            <li><span>یکی از چهار فصل را انتخاب کن یا «پخش سال» را بزن تا زمین روی مدارش حرکت کند.</span></li>
            <li><span>در هر فصل ببین خورشید عمود بر کدام مدار می‌تابد: بهار و پاییز بر استوا (شب و روز برابر)، تابستان بر مدار رأس‌السرطان (نیم‌کرهٔ شمالی تابستان)، زمستان بر مدار رأس‌الجدی (نیم‌کرهٔ شمالی زمستان).</span></li>
            <li><span>محور زمین همیشه با کجی ۲۳٫۴۴ درجه و در یک جهت ثابت در فضا می‌ماند؛ همین کجی علت اصلی فصل‌هاست، نه دور یا نزدیک‌شدن زمین به خورشید.</span></li>
            <li><span>با دکمهٔ «آزمون کوتاه» در نوار بالا می‌توانی آموخته‌هایت را بسنجی و رکورد بگیری.</span></li>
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
export default function EarthMotionGame({ onExit }) {
  const [phase, setPhase] = useState('start');
  const [mode, setMode] = useState('rotation'); // rotation | revolution
  const [nightId, setNightId] = useState('first');
  const [clockMinutes, setClockMinutes] = useState(OBSERVATION_NIGHT.first.minutes);
  const [seasonId, setSeasonId] = useState('summer');
  const [orbitDeg, setOrbitDeg] = useState(SEASON_BY_ID.summer.orbitDeg);
  const [playingYear, setPlayingYear] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const orbitRef = useRef(orbitDeg);
  orbitRef.current = orbitDeg;
  const seasonRef = useRef(seasonId);
  seasonRef.current = seasonId;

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

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  // پخش سال: حرکت آرام زمین روی مدار و هم‌گام‌سازی فصل
  useEffect(() => {
    if (!playingYear || phase !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = (orbitRef.current + dt * 28) % 360;
      orbitRef.current = next;
      setOrbitDeg(next);
      // نزدیک‌ترین فصل برای هم‌گام‌سازی اطلاعات
      let nearest = SEASONS[0];
      let bestDiff = 999;
      for (const s of SEASONS) {
        const diff = Math.abs(((s.orbitDeg - next + 540) % 360) - 180);
        if (diff < bestDiff) {
          bestDiff = diff;
          nearest = s;
        }
      }
      if (nearest.id !== seasonRef.current) {
        seasonRef.current = nearest.id;
        setSeasonId(nearest.id);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playingYear, phase]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    setPhase('playing');
    showToast('حرکت وضعی و انتقالی زمین — با نوارها و دکمه‌ها بازی کن', 'info', 2400);
  }, [showToast]);

  const handleMode = useCallback(
    (next) => {
      if (next === mode) return;
      sounds.click();
      setPlayingYear(false);
      setMode(next);
      showToast(
        next === 'rotation'
          ? 'حرکت وضعی: چرخش زمین دور محور خودش و روز نجومی'
          : 'حرکت انتقالی: گردش زمین دور خورشید، کجی محور و فصل‌ها',
        'info',
        2200
      );
    },
    [mode, showToast]
  );

  const selectNight = useCallback(
    (id) => {
      sounds.click();
      setNightId(id);
      setClockMinutes(id === 'second' ? OBSERVATION_NIGHT.second.minutes : OBSERVATION_NIGHT.first.minutes);
      showToast(
        id === 'second'
          ? 'شب دوم: همان ستاره ۴ دقیقه زودتر (۲۲:۰۴) بالای دودکش است'
          : 'شب اول: ستاره ساعت ۲۲:۰۸ بالای دودکش است',
        'info',
        2400
      );
    },
    [showToast]
  );

  const selectSeason = useCallback((id) => {
    sounds.click();
    setPlayingYear(false);
    const s = SEASON_BY_ID[id];
    setSeasonId(id);
    setOrbitDeg(s.orbitDeg);
    orbitRef.current = s.orbitDeg;
  }, []);

  const aligned = isStarOverChimney(nightId, clockMinutes);
  const ha = starHourAngleDeg(nightId, clockMinutes);
  const season = SEASON_BY_ID[seasonId] || SEASONS[0];
  const transitMin = nightId === 'second' ? OBSERVATION_NIGHT.second.minutes : OBSERVATION_NIGHT.first.minutes;
  const transitLabel = formatClockMinutes(transitMin);
  const leapNext = 1408;

  return (
    <div className="app-root lab-root earth-root">
      <TopBar
        title="چرخش و گردش زمین"
        icon={<Globe2 size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="آزمون کوتاه" onClick={() => { sounds.click(); setPlayingYear(false); setQuizOpen(true); }}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setPlayingYear(false); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone={mode === 'rotation' ? 'cyan' : 'gold'} icon={mode === 'rotation' ? <RotateCw size={13} /> : <Orbit size={13} />} value={mode === 'rotation' ? 'حرکت وضعی' : 'حرکت انتقالی'} />
            {mode === 'rotation' ? (
              <StatChip tone="gold" icon={<Clock size={13} />} label="روز نجومی" value={SIDEREAL_DAY_TEXT} />
            ) : (
              <StatChip tone="cyan" icon={<Clock size={13} />} label="طول سال" value="۳۶۵٫۲۴ روز" />
            )}
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="صحنهٔ تعاملی حرکت زمین">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                {mode === 'rotation' ? <RotateCw size={18} /> : <Orbit size={18} />}
                {mode === 'rotation' ? 'حرکت وضعی: چرخش زمین دور خودش' : 'حرکت انتقالی: گردش زمین دور خورشید'}
              </h2>
              <div className="lab-seg" role="tablist" aria-label="نوع حرکت زمین">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'rotation'}
                  className={`lab-seg__btn ${mode === 'rotation' ? 'is-active' : ''}`}
                  onClick={() => handleMode('rotation')}
                >
                  <RotateCw size={13} /> حرکت وضعی
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'revolution'}
                  className={`lab-seg__btn ${mode === 'revolution' ? 'is-active' : ''}`}
                  onClick={() => handleMode('revolution')}
                >
                  <Orbit size={13} /> حرکت انتقالی
                </button>
              </div>
            </div>

            <div className="lab-canvas-wrap earth-stage">
              {mode === 'rotation' ? (
                <NightSkyCanvas nightId={nightId} clockMinutes={clockMinutes} />
              ) : (
                <OrbitCanvas orbitDeg={orbitDeg} seasonId={seasonId} />
              )}
              {phase === 'playing' && mode === 'rotation' && (
                <div className={`lab-overlay-badge earth-badge ${aligned ? 'is-aligned' : ''}`}>
                  {aligned ? <CheckCircle2 size={13} /> : <Star size={13} />}
                  <span>{nightId === 'second' ? 'شب دوم' : 'شب اول'}</span>
                  <b>{formatClockMinutes(clockMinutes)}</b>
                </div>
              )}
              {phase === 'playing' && mode === 'rotation' && (
                <div className="lab-overlay-badge earth-badge earth-badge--end">
                  <span>زاویهٔ ساعت ستاره</span>
                  <b>{toFa(Math.abs(ha).toFixed(1))}°</b>
                </div>
              )}
            </div>

            {phase === 'playing' && mode === 'rotation' && (
              <div className="lab-controls" role="group" aria-label="کنترل شب و ساعت">
                <div className="lab-seg" role="group" aria-label="شب رصد">
                  {Object.values(OBSERVATION_NIGHT).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      className={`lab-seg__btn ${nightId === n.id ? 'is-active' : ''}`}
                      onClick={() => selectNight(n.id)}
                      aria-pressed={nightId === n.id}
                    >
                      {n.fa}
                    </button>
                  ))}
                </div>
                <label className="lab-field earth-clock-field">
                  <Clock size={13} />
                  <span>ساعت</span>
                  <input
                    className="range lab-range"
                    type="range"
                    min="1310"
                    max="1340"
                    step="1"
                    value={clockMinutes}
                    onChange={(e) => setClockMinutes(parseInt(e.target.value, 10))}
                    aria-label="ساعت شبانه‌روز (دقیقه از نیمه‌شب)"
                  />
                  <b className="earth-clock-val">{formatClockMinutes(clockMinutes)}</b>
                </label>
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => {
                    sounds.click();
                    setClockMinutes(Math.round(transitMin));
                  }}
                >
                  <Star size={13} />
                  برو به {transitLabel}
                </button>
                {nightId === 'first' ? (
                  <button type="button" className="lab-btn" onClick={() => selectNight('second')}>
                    شب بعد چه ساعتی؟
                  </button>
                ) : (
                  <span className="earth-answer">
                    <CheckCircle2 size={13} /> همان ستاره ۳ دقیقه و ۵۶ ثانیه زودتر: <b>{formatClockMinutes(nextNightTransitMinutes(OBSERVATION_NIGHT.first.minutes))}</b>
                  </span>
                )}
              </div>
            )}

            {phase === 'playing' && mode === 'revolution' && (
              <div className="lab-controls" role="group" aria-label="کنترل فصل‌ها و پخش سال">
                <div className="lab-chip-row">
                  {SEASONS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`lab-chip ${seasonId === s.id && !playingYear ? 'is-active' : ''}`}
                      style={{ '--sc': s.color }}
                      onClick={() => selectSeason(s.id)}
                      aria-pressed={seasonId === s.id}
                    >
                      {s.fa}
                      <small>{s.event}</small>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => {
                    sounds.click();
                    setPlayingYear((p) => !p);
                  }}
                >
                  {playingYear ? <Pause size={13} /> : <Play size={13} />}
                  {playingYear ? 'توقف پخش سال' : 'پخش سال'}
                </button>
              </div>
            )}
          </section>

          <aside className="lab-side" aria-label="اطلاعات علمی">
            {mode === 'rotation' ? (
              <>
                <span className="lab-kicker"><RotateCw size={13} /> حرکت وضعی (Rotation)</span>
                <h3>یک شبانه‌روز، دو اندازه!</h3>
                <p>
                  زمین در <b>۲۴ ساعت</b> یک بار دور محور خودش می‌چرخد و خورشید دوباره به نصف‌النهار می‌رسد. اما چرخش
                  دقیق زمین نسبت به ستارگان دوردست کمی کوتاه‌تر است: <b>یک روز نجومی = ۲۳ ساعت و ۵۶ دقیقه و ۴٫۱ ثانیه</b>.
                </p>
                <div className="lab-grid">
                  <div className="lab-stat gold"><span>روز خورشیدی</span><b>۲۴:۰۰:۰۰</b></div>
                  <div className="lab-stat cyan"><span>روز نجومی</span><b>{SIDEREAL_DAY_TEXT}</b></div>
                  <div className="lab-stat"><span>اختلاف</span><b>{toFa(Math.floor(SIDEREAL_DAY_DIFFERENCE_SECONDS / 60))} دقیقه و {toFa(Math.round(SIDEREAL_DAY_DIFFERENCE_SECONDS % 60))} ثانیه</b></div>
                  <div className="lab-stat"><span>چرخش در یک شبانه‌روز</span><b>{toFa(rotationDuringSolarDayDeg().toFixed(2))}°</b></div>
                </div>
                <div className={`lab-note ${aligned ? 'gold' : ''}`}>
                  {aligned ? (
                    <>
                      <b>ستاره دقیقاً بالای دودکش است!</b> در {nightId === 'second' ? 'شب دوم' : 'شب اول'}، زمان هم‌ترازی {transitLabel}
                      {' '}است. شب بعد همان ستاره {toFa(SIDEREAL_EARLY_MINUTES.toFixed(1))} دقیقه (≈۴ دقیقه) زودتر به همان نقطه می‌رسد.
                    </>
                  ) : (
                    <>
                      در {nightId === 'second' ? 'شب دوم' : 'شب اول'} ستاره ساعت <b>{transitLabel}</b> بالای دودکش است؛ نوار ساعت را
                      جابه‌جا کن تا هم‌ترازی را ببینی.
                    </>
                  )}
                </div>
                <div className="lab-note gold">
                  <b>مثال خانه و دودکش:</b> شبی ساعت ۲۲:۰۸ ستاره‌ای را بالای دودکش خانه می‌بینی. چون زمین در همان روز حدود ۱ درجه
                  در مدارش دور خورشید جلو رفته، فردا شب همان ستاره ساعت <b>۲۲:۰۴</b> بالای دودکش است؛ یعنی ۳ دقیقه و ۵۶ ثانیه زودتر.
                </div>
                <ul className="lab-facts">
                  {ROTATION_FACTS.map((f) => (
                    <li key={f}><Star size={11} /> <span>{f}</span></li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <span className="lab-kicker"><Orbit size={13} /> حرکت انتقالی (Revolution)</span>
                <h3 style={{ color: season.color }}>
                  {season.fa} • {season.event}
                </h3>
                <p>{season.desc}</p>
                <div className="lab-grid">
                  <div className="lab-stat gold"><span>طول سال اعتدالی</span><b>{TROPICAL_YEAR_TEXT}</b></div>
                  <div className="lab-stat cyan"><span>کجی محور زمین</span><b>{toFa(AXIAL_TILT_DEG)}°</b></div>
                  <div className="lab-stat"><span>تابش عمود خورشید</span><b>{season.sunLatFa}</b></div>
                  <div className="lab-stat"><span>شب و روز</span><b>{season.id === 'spring' || season.id === 'autumn' ? 'برابر (۱۲ و ۱۲ ساعت)' : season.id === 'summer' ? 'روز بلندتر از شب' : 'شب بلندتر از روز'}</b></div>
                </div>
                <div className="lab-note">
                  <b>{season.dateFa}:</b> {season.dayNight}
                </div>
                <div className="lab-note gold">
                  <b>کبیسهٔ هجری شمسی:</b> سال اعتدالی ۳۶۵٫۲۴ روز است، یعنی حدود ۶ ساعت بیشتر از ۳۶۵ روز. تقریباً هر چهار سال
                  یک بار این ساعت‌ها یک روز می‌شوند و اسفند ۳۰ روزه می‌شود (مثل ۱۴۰۳ که کبیسه بود؛ سال کبیسهٔ بعدی {toFa(leapNext)} است).
                </div>
                <ul className="lab-facts">
                  {REVOLUTION_FACTS.map((f) => (
                    <li key={f}><Sun size={11} /> <span>{f}</span></li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>

      {phase === 'start' && <EarthStartModal onStart={handleStart} onExit={onExit} />}
      {helpOpen && <EarthHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="آزمون کوتاه چرخش و گردش زمین" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">آزمون چرخش و گردش زمین</h2>
          <MiniQuiz gameId="earthmotion" mode="default" questions={EARTH_QUIZ} title="آزمون زمین" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
