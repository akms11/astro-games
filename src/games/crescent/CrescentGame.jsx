import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Clock,
  Compass,
  Eye,
  Info,
  ListChecks,
  MapPin,
  Moon,
  Pause,
  Play,
  Sparkles,
  Star,
  Sun,
  Sunset,
  Telescope,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CITIES,
  CITY_BY_ID,
  CRESCENT_FACTS,
  DEFAULT_LUNAR_YEAR,
  LUNAR_MONTHS,
  LUNAR_YEARS,
  VISIBILITY_BY_ID,
  VISIBILITY_LEVELS,
  buildCrescentQuiz,
  crescentForMonth,
  currentHijri,
  formatLocalTime,
  jdToLocalParts,
  skySnapshot,
} from './crescentData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { formatJalali, gregorianToJalali } from '../../utils/jalali.js';
import { clamp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   شبیه‌سازی آسمان غربی: غروب خورشید، هلال ماه و فرصت رصد
============================================================ */
function CrescentSkyCanvas({ city, data, offsetMin }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ city, data, offsetMin });
  stateRef.current = { city, data, offsetMin };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    const rand = mulberry32(7719);
    const stars = Array.from({ length: 120 }, () => ({
      x: rand(),
      y: rand() * 0.82,
      r: 0.5 + rand() * 1.4,
      a: 0.35 + rand() * 0.55,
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

    const lerp = (a, b, t) => a + (b - a) * t;
    const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
    const rgb = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

    const draw = (now) => {
      if (disposed) return;
      const t = now / 1000;
      const { city: c, data: d, offsetMin: off } = stateRef.current;
      const jd = d.sunsetJD + off / 60;
      const snap = skySnapshot(jd, c);
      const sunAlt = snap.sunAlt;
      const moonAlt = snap.moonAlt;
      const horizonY = h * 0.8;
      const scale = clamp(Math.min(w / 94, h / 44), 3.2, 8.5);
      const baseAz = d.sunAzDeg;
      ctx.clearRect(0, 0, w, h);

      // شدت روشنایی آسمان بر پایهٔ ارتفاع خورشید (روز ↔ گرگ‌ومیش ↔ شب)
      const dayK = clamp((sunAlt + 10) / 10, 0, 1);
      const duskK = clamp(1 - Math.abs(sunAlt + 3) / 8, 0, 1);
      const topC = mix(mix([3, 6, 20], [10, 22, 58], dayK), [12, 28, 66], duskK * 0.35);
      const midC = mix(mix([7, 14, 42], [34, 58, 122], dayK), [180, 96, 62], duskK * 0.5);
      const horizonC = mix(mix([16, 28, 66], [110, 120, 150], dayK), [255, 157, 84], clamp(duskK * 1.15, 0, 1));
      const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, rgb(topC));
      sky.addColorStop(0.62, rgb(midC));
      sky.addColorStop(1, rgb(horizonC));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // ستارگان کم‌کم با تاریک‌شدن آسمان ظاهر می‌شوند
      const starOpacity = clamp((-sunAlt - 1) / 11, 0, 1);
      if (starOpacity > 0.02) {
        for (const s of stars) {
          const tw = 0.65 + 0.35 * Math.sin(t * 1.1 + s.ph);
          ctx.fillStyle = `rgba(226,236,255,${s.a * starOpacity * tw})`;
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * horizonY * 0.92, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const toXY = (altDeg, azDeg) => {
        let dAz = ((azDeg - baseAz + 540) % 360) - 180;
        return { x: w * 0.5 + dAz * scale, y: horizonY - altDeg * scale };
      };
      const sunP = toXY(snap.sunAlt, snap.sunAz);
      const moonP = toXY(snap.moonAlt, snap.moonAz);

      // درخشش و قرص خورشید (پشت افق پنهان می‌شود)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, horizonY);
      ctx.clip();
      const sunGlowR = clamp(h * 0.34, 90, 190);
      const sg = ctx.createRadialGradient(sunP.x, sunP.y, 4, sunP.x, sunP.y, sunGlowR);
      sg.addColorStop(0, 'rgba(255,236,170,0.9)');
      sg.addColorStop(0.32, 'rgba(255,180,80,0.42)');
      sg.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunP.x, sunP.y, sunGlowR, 0, Math.PI * 2);
      ctx.fill();
      const sunR = clamp(h * 0.042, 15, 26);
      const sd = ctx.createRadialGradient(sunP.x - sunR * 0.25, sunP.y - sunR * 0.25, 2, sunP.x, sunP.y, sunR);
      sd.addColorStop(0, '#fffbe8');
      sd.addColorStop(0.55, '#ffe08a');
      sd.addColorStop(1, '#ff9838');
      ctx.fillStyle = sd;
      ctx.beginPath();
      ctx.arc(sunP.x, sunP.y, sunR, 0, Math.PI * 2);
      ctx.fill();

      // ماه: قرص تاریک + هلال روشن رو به خورشید
      if (moonAlt > -2.2) {
        const moonR = clamp(h * 0.05, 16, 28);
        const f = clamp(snap.illuminatedFraction, 0, 1);
        const dx = sunP.x - moonP.x;
        const dy = sunP.y - moonP.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        // هالهٔ کم‌نور دور ماه
        const mg = ctx.createRadialGradient(moonP.x, moonP.y, moonR * 0.6, moonP.x, moonP.y, moonR * 3.4);
        mg.addColorStop(0, `rgba(220,232,255,${0.16 + 0.25 * starOpacity})`);
        mg.addColorStop(1, 'rgba(200,220,255,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(moonP.x, moonP.y, moonR * 3.4, 0, Math.PI * 2);
        ctx.fill();
        // قرص کامل به رنگ روشن، سپس پوشاندن بخش تاریک با دایره‌ای جابه‌جاشده به سمت مخالف خورشید
        ctx.save();
        ctx.beginPath();
        ctx.arc(moonP.x, moonP.y, moonR, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#f5efd9';
        ctx.beginPath();
        ctx.arc(moonP.x, moonP.y, moonR, 0, Math.PI * 2);
        ctx.fill();
        const shift = 2 * moonR * f;
        ctx.fillStyle = 'rgba(16,24,52,0.42)';
        ctx.beginPath();
        ctx.arc(moonP.x - ux * shift, moonP.y - uy * shift, moonR * 1.005, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // دورنمای قرص تاریک
        ctx.strokeStyle = `rgba(190,208,255,${0.18 + 0.2 * starOpacity})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(moonP.x, moonP.y, moonR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // خط دید و جدایی زاویه‌ای بین ماه و خورشید
      if (moonAlt > -1 && sunAlt > -9) {
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = 'rgba(255,226,160,0.42)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sunP.x, clamp(sunP.y, 8, horizonY));
        ctx.lineTo(moonP.x, clamp(moonP.y, 8, horizonY));
        ctx.stroke();
        ctx.restore();
        const mx = (sunP.x + moonP.x) / 2;
        const my = (Math.min(sunP.y, horizonY) + Math.min(moonP.y, horizonY)) / 2 - 10;
        ctx.font = '700 10.5px Vazirmatn, Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        ctx.fillStyle = 'rgba(255,226,160,0.95)';
        const sepTxt = `جدایی ${toFa(snap.separation.toFixed(1))}°`;
        const tw = ctx.measureText(sepTxt).width + 14;
        ctx.fillStyle = 'rgba(6,10,26,0.66)';
        ctx.fillRect(clamp(mx - tw / 2, 4, w - tw - 4), clamp(my - 16, 4, horizonY - 20), tw, 18);
        ctx.fillStyle = 'rgba(255,226,160,0.95)';
        ctx.fillText(sepTxt, clamp(mx, tw / 2 + 4, w - tw / 2 - 4), clamp(my - 3, 17, horizonY - 7));
      }

      // تپه‌ها و افق
      const hillGrad = ctx.createLinearGradient(0, horizonY - 6, 0, h);
      hillGrad.addColorStop(0, '#0b1634');
      hillGrad.addColorStop(1, '#03050e');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 4);
      ctx.quadraticCurveTo(w * 0.18, horizonY - 14, w * 0.36, horizonY - 2);
      ctx.quadraticCurveTo(w * 0.58, horizonY + 10, w * 0.78, horizonY - 8);
      ctx.quadraticCurveTo(w * 0.9, horizonY - 16, w, horizonY - 2);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(111,214,255,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 1);
      ctx.lineTo(w, horizonY + 1);
      ctx.stroke();

      // برچسب‌ها
      ctx.font = '700 12px Vazirmatn, Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'rtl';
      if (sunAlt > -4) {
        const sy = clamp(sunP.y - sunR - 12, 16, horizonY - 8);
        ctx.fillStyle = '#ffe2a0';
        ctx.fillText('خورشید', clamp(sunP.x, 40, w - 40), sy);
      }
      if (moonAlt > -1) {
        const my2 = clamp(moonP.y - 34, 16, horizonY - 8);
        ctx.fillStyle = '#e6efff';
        ctx.fillText('هلال ماه', clamp(moonP.x, 42, w - 42), my2);
      } else if (off > 0) {
        ctx.fillStyle = 'rgba(255,176,185,0.9)';
        ctx.fillText('ماه غروب کرده است', w * 0.5, horizonY - 14);
      }

      // قطب‌نما و جهت افق
      ctx.font = '600 10px Vazirmatn, Tahoma, sans-serif';
      ctx.fillStyle = 'rgba(183,195,228,0.72)';
      ctx.textAlign = 'center';
      const dirs = [
        [180, 'جنوب'],
        [225, 'جنوب‌غرب'],
        [270, 'غرب'],
        [315, 'شمال‌غرب'],
        [360, 'شمال'],
      ];
      for (const [az, name] of dirs) {
        const p = toXY(0, az);
        if (p.x > 24 && p.x < w - 24) {
          ctx.fillText(name, p.x, horizonY + 18);
          ctx.fillRect(p.x - 0.5, horizonY + 2, 1, 5);
        }
      }

      // ساعت و وضعیت
      const local = jdToLocalParts(jd);
      const clock = toFa(formatLocalTime(local.hours));
      ctx.textAlign = 'right';
      ctx.font = '700 12px Vazirmatn, Tahoma, sans-serif';
      ctx.fillStyle = '#eef2ff';
      ctx.fillText(`ساعت ${clock}`, w - 12, h - 14);
      ctx.textAlign = 'left';
      ctx.font = '600 10.5px Vazirmatn, Tahoma, sans-serif';
      const after = off >= 0 ? `${toFa(Math.round(off))} دقیقه پس از غروب خورشید` : `${toFa(Math.abs(Math.round(off)))} دقیقه پیش از غروب خورشید`;
      ctx.fillStyle = 'rgba(183,195,228,0.85)';
      ctx.fillText(after, 12, h - 14);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(125,137,176,0.8)';
      ctx.fillText('افق غربی', w * 0.5, h - 14);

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
    <div ref={wrapRef} className="crescent-canvas-host">
      <canvas ref={canvasRef} aria-label="شبیه‌سازی آسمان غربی با غروب خورشید و هلال ماه" />
    </div>
  );
}

/* ============================================================
   مودال‌ها
============================================================ */
function CrescentStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی رصد هلال ماه نو" hideClose wide>
      <div className="modal-icon"><Moon size={24} /></div>
      <h2 className="modal-title">رصد هلال ماه نو</h2>
      <p className="modal-sub">
        سال و ماه قمری و شهرت را انتخاب کن و ببین در شامگاه شروع ماه، خورشید چه ساعتی غروب می‌کند، ماه چه ساعتی غروب
        می‌کند، چقدر فرصت رصد داری و هلال در چه ارتفاع و با چه جدایی زاویه‌ای از خورشید قرار دارد. همهٔ محاسبه‌ها برای
        موقعیت واقعی شهرهای ایران انجام می‌شود.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><MapPin size={17} /></span>
          <div><strong>شهر خودت را انتخاب کن</strong><small>از تهران و مشهد تا اهواز، تبریز و چابهار؛ زمان غروب و ارتفاع ماه برای عرض و طول جغرافیایی هر شهر جداگانه محاسبه می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><CalendarDays size={17} /></span>
          <div><strong>همهٔ ماه‌های قمری</strong><small>سال‌های ۱۴۴۰ تا ۱۴۵۲ هجری قمری؛ سال پیش‌فرض ۱۴۴۸ (سال جاری) است. برای هر ماه دو شامگاه نامزد رصد بررسی می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Telescope size={17} /></span>
          <div><strong>برآورد رصد و شبیه‌سازی زنده</strong><small>غروب خورشید و ماه، فرصت رصد، ارتفاع ماه، جدایی زاویه‌ای، قوس رؤیت، سن و روشنایی هلال را ببین و گذر زمان را پخش کن.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع رصد هلال
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش رصد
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

function CrescentHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای رصد هلال ماه" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای رصد هلال ماه نو</h2>
      <p className="modal-sub">
        در هر ماه قمری، هلال ماه نو چند ساعت پس از مقارنه (هم‌طول‌شدن ماه و خورشید) در غرب آسمان پدیدار می‌شود. این
        بازی داده‌های واقعی رصد را برای شهرهای ایران محاسبه و شبیه‌سازی می‌کند.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Eye size={14} /> شاخص‌های رصد</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>فرصت رصد:</strong> فاصلهٔ زمانی غروب ماه تا غروب خورشید؛ هرچه بیشتر، آسمان تاریک‌تر و هلال بالاتر است.</span></li>
            <li><span><strong>ارتفاع ماه هنگام غروب:</strong> بلندی ماه بالای افق غربی در لحظهٔ غروب خورشید.</span></li>
            <li><span><strong>جدایی زاویه‌ای (قوس نور):</strong> فاصلهٔ زاویه‌ای ماه و خورشید در آسمان. زیر حدود ۷٫۵ درجه (حد دانژون) رؤیت با چشم ممکن نیست.</span></li>
            <li><span><strong>قوس رؤیت:</strong> اختلاف ارتفاع ماه و خورشید؛ هرچه بیشتر باشد هلال از روشنایی و غبار افق بالاتر است.</span></li>
            <li><span><strong>سن هلال:</strong> مدت زمان گذشته از لحظهٔ مقارنه؛ هلال‌های کمتر از چند ساعت معمولاً دیده نمی‌شوند.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Telescope size={14} /> نتیجهٔ برآورد</h4>
          <ul className="tip-list s-help-list">
            <li><span>چهار سطح داریم: <b>ناممکن</b>، <b>فقط با تلسکوپ</b>، <b>با دوربین دوچشمی</b> و <b>با چشم غیرمسلح</b>.</span></li>
            <li><span>این برآورد آموزشی بر پایهٔ چهار شاخص بالا است و جای اعلام رسمی تقویم یا فتوا را نمی‌گیرد؛ رؤیت واقعی به صافی هوا، غبار و تیزبینی ناظر هم بستگی دارد.</span></li>
            <li><span>تاریخ ماه‌های قمری با تقویم جدولی محاسبه شده است؛ آغاز رسمی ماه در تقویم هجری قمری به رؤیت هلال بستگی دارد.</span></li>
            <li><span>زمان‌ها به وقت رسمی ایران (UTC+۳:۳۰) هستند.</span></li>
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
export default function CrescentGame({ onExit }) {
  const today = useMemo(() => currentHijri(), []);
  const initialYear = LUNAR_YEARS.includes(today.hy) ? today.hy : DEFAULT_LUNAR_YEAR;
  const [phase, setPhase] = useState('start');
  const [hy, setHy] = useState(initialYear);
  const [hm, setHm] = useState(today.hm >= 1 && today.hm <= 12 ? today.hm : 7);
  const [cityId, setCityId] = useState('tehran');
  const [eveningId, setEveningId] = useState(2);
  const [offsetMin, setOffsetMin] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const offsetRef = useRef(0);
  offsetRef.current = offsetMin;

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

  const city = CITY_BY_ID[cityId] || CITY_BY_ID.tehran;
  const result = useMemo(() => crescentForMonth(hy, hm, cityId, eveningId), [hy, hm, cityId, eveningId]);
  const data = result.data;
  const level = VISIBILITY_BY_ID[data.level];

  // خلاصهٔ هر ۱۲ ماه سال انتخاب‌شده برای شهر و شامگاه جاری
  const monthSummaries = useMemo(
    () =>
      LUNAR_MONTHS.map((_, i) => {
        const r = crescentForMonth(hy, i + 1, cityId, eveningId);
        return { hm: i + 1, level: r.data.level, lag: r.data.lagMin };
      }),
    [hy, cityId, eveningId]
  );

  const tEnd = Math.max(35, data.lagMin != null ? Math.max(data.lagMin, -25) + 14 : 35);
  const tStart = -25;

  // پخش گذر زمان شب
  useEffect(() => {
    if (!playing || phase !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = offsetRef.current + dt * 3.4; // حدود ۳٫۴ دقیقه در هر ثانیه
      if (next >= tEnd) {
        setOffsetMin(tEnd);
        setPlaying(false);
        return;
      }
      setOffsetMin(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, phase, tEnd]);

  const resetView = useCallback(() => {
    setPlaying(false);
    setOffsetMin(0);
  }, []);

  useEffect(() => {
    resetView();
  }, [hy, hm, cityId, eveningId, resetView]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    setPhase('playing');
    showToast('رصد هلال آغاز شد — شهر، سال و ماه قمری را انتخاب کن', 'info', 2500);
  }, [showToast]);

  const openQuiz = useCallback(() => {
    sounds.click();
    setPlaying(false);
    setQuizOpen(true);
  }, []);

  const handleSelectMonth = useCallback((m) => {
    sounds.click();
    setHm(m);
  }, []);

  const quizQuestions = useMemo(() => buildCrescentQuiz(), []);
  const evening = result.evening;
  const eveningJalali = formatJalali(...Object.values(gregorianToJalali(evening.gy, evening.gm, evening.gd)));
  const startJalali = formatJalali(
    ...Object.values(gregorianToJalali(result.startGreg.gy, result.startGreg.gm, result.startGreg.gd))
  );
  const conj = result.conjunctionLocal;
  const conjJalali = formatJalali(...Object.values(gregorianToJalali(conj.gy, conj.gm, conj.gd)));
  const currentClock = toFa(formatLocalTime(jdToLocalParts(data.sunsetJD + offsetMin / 60).hours));
  const lagPositive = data.lagMin != null && data.lagMin > 0;

  return (
    <div className="app-root lab-root crescent-root">
      <TopBar
        title="رصد هلال ماه نو"
        icon={<Moon size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="چالش رصد هلال" onClick={openQuiz}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setPlaying(false); setHelpOpen(true); }}>
              <BookOpen size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<CalendarDays size={13} />} value={`${result.fa} ${toFa(hy)}`} />
            <StatChip tone="cyan" icon={<MapPin size={13} />} value={city.fa} />
            <StatChip tone="" icon={<Moon size={13} />} value={level.fa} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="شبیه‌سازی رصد هلال ماه">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Moon size={18} />
                هلال {result.fa} {toFa(hy)} • {city.fa}
              </h2>
              <div className="lab-seg" role="group" aria-label="شامگاه رصد">
                {result.evenings.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className={`lab-seg__btn ${eveningId === e.id ? 'is-active' : ''}`}
                    onClick={() => { sounds.click(); setEveningId(e.id); }}
                    aria-pressed={eveningId === e.id}
                  >
                    شب {e.id === 1 ? 'اول' : 'دوم'}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-canvas-wrap crescent-stage">
              <CrescentSkyCanvas city={city} data={data} offsetMin={offsetMin} />
              <div className={`crescent-verdict-tag verdict--${data.level}`}>
                <span className="crescent-verdict-tag__dot" />
                {level.fa}
              </div>
              <div className="lab-overlay-badge crescent-date-badge">
                <CalendarDays size={12} />
                {evening.label}: <b>{eveningJalali}</b>
              </div>
            </div>

            <div className="lab-controls" role="group" aria-label="کنترل رصد هلال">
              <label className="lab-field">
                <MapPin size={13} />
                <span>شهر</span>
                <select value={cityId} onChange={(e) => setCityId(e.target.value)} aria-label="انتخاب شهر">
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.fa}</option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                <CalendarDays size={13} />
                <span>سال قمری</span>
                <select value={hy} onChange={(e) => setHy(parseInt(e.target.value, 10))} aria-label="انتخاب سال هجری قمری">
                  {LUNAR_YEARS.map((y) => (
                    <option key={y} value={y}>{toFa(y)} هـ.ق</option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                <span>ماه</span>
                <select value={hm} onChange={(e) => setHm(parseInt(e.target.value, 10))} aria-label="انتخاب ماه قمری">
                  {LUNAR_MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="lab-btn lab-btn--gold"
                onClick={() => {
                  sounds.click();
                  if (playing) setPlaying(false);
                  else {
                    if (offsetMin >= tEnd - 0.5) setOffsetMin(tStart);
                    setPlaying(true);
                  }
                }}
              >
                {playing ? <Pause size={13} /> : <Play size={13} />}
                {playing ? 'توقف' : 'پخش غروب تا غروب ماه'}
              </button>
              <label className="lab-field crescent-time-field">
                <Clock size={13} />
                <input
                  className="range lab-range"
                  type="range"
                  min={tStart}
                  max={Math.round(tEnd)}
                  step="1"
                  value={Math.round(clamp(offsetMin, tStart, tEnd))}
                  onChange={(e) => { setPlaying(false); setOffsetMin(parseFloat(e.target.value)); }}
                  aria-label="زمان نسبت به غروب خورشید (دقیقه)"
                />
                <b className="crescent-clock-val">{currentClock}</b>
              </label>
            </div>
          </section>

          <aside className="lab-side crescent-side" aria-label="داده‌های رصد هلال">
            <div className={`crescent-verdict verdict--${data.level}`}>
              <div className="crescent-verdict__head">
                <span className="crescent-verdict__icon">
                  {data.level === 'naked' ? <Eye size={18} /> : data.level === 'impossible' ? <Sun size={18} /> : <Telescope size={18} />}
                </span>
                <div>
                  <span className="lab-kicker"><Moon size={12} /> نتیجهٔ برآورد رصد</span>
                  <h3>{level.fa}</h3>
                </div>
                <span className="crescent-verdict__score">{toFa(Math.round(data.score * 100))}٪</span>
              </div>
              <p>{level.desc}</p>
            </div>

            <div className="lab-grid">
              <div className="lab-stat gold">
                <span><Sunset size={10} /> غروب خورشید</span>
                <b>{toFa(formatLocalTime(data.sunsetHours))}</b>
              </div>
              <div className="lab-stat cyan">
                <span><Moon size={10} /> غروب ماه</span>
                <b>{data.moonsetHours != null ? toFa(formatLocalTime(data.moonsetHours)) : '—'}</b>
              </div>
              <div className={`lab-stat ${lagPositive ? 'ok' : 'bad'}`}>
                <span><Clock size={10} /> فرصت رصد (پس از غروب)</span>
                <b>
                  {lagPositive
                    ? `${toFa(Math.round(data.lagMin))} دقیقه`
                    : data.lagMin != null
                      ? 'ماه پیش از خورشید غروب می‌کند'
                      : '—'}
                </b>
              </div>
              <div className="lab-stat">
                <span>ارتفاع ماه هنگام غروب</span>
                <b>{toFa(data.moonAltDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat">
                <span>جدایی زاویه‌ای (قوس نور)</span>
                <b>{toFa(data.arclDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat">
                <span>اختلاف ارتفاع (قوس رؤیت)</span>
                <b>{toFa(data.arcvDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat">
                <span>سن هلال از مقارنه</span>
                <b>
                  {data.ageHours >= 0
                    ? `${toFa(Math.round(data.ageHours))} ساعت`
                    : `${toFa(Math.abs(Math.round(data.ageHours)))} ساعت پیش از مقارنه`}
                </b>
              </div>
              <div className="lab-stat">
                <span>روشنایی هلال</span>
                <b>{toFa((data.illuminatedFraction * 100).toFixed(1))}٪</b>
              </div>
              <div className="lab-stat">
                <span>سمت ماه نسبت به خورشید</span>
                <b>
                  {toFa(Math.abs(data.relAzDeg).toFixed(0))}° {data.relAzDeg >= 0 ? 'شمال‌تر (راست‌تر)' : 'جنوب‌تر (چپ‌تر)'}
                </b>
              </div>
              <div className="lab-stat">
                <span>فاصلهٔ ماه از زمین</span>
                <b>{toFa(Math.round(data.moonDistanceKm / 1000))} هزار کیلومتر</b>
              </div>
            </div>

            <div className="lab-note">
              <b>مقارنه (ماه نو نجومی):</b> {conjJalali}، ساعت {toFa(formatLocalTime(conj.hours))} به وقت ایران.
              {' '}آغاز تقریبی ماه {result.fa} در تقویم جدولی: <b>{startJalali}</b>.
              {' '}این شامگاه: <b>{eveningJalali}</b> ({evening.label}).
            </div>

            <div>
              <span className="lab-kicker"><CalendarDays size={12} /> همهٔ ماه‌های سال {toFa(hy)} (برای {city.fa}، شب {eveningId === 1 ? 'اول' : 'دوم'})</span>
              <div className="crescent-months" role="group" aria-label="انتخاب ماه قمری">
                {monthSummaries.map((m) => (
                  <button
                    key={m.hm}
                    type="button"
                    className={`crescent-month ${hm === m.hm ? 'is-active' : ''}`}
                    onClick={() => handleSelectMonth(m.hm)}
                    aria-pressed={hm === m.hm}
                    title={`${LUNAR_MONTHS[m.hm - 1]}: ${VISIBILITY_BY_ID[m.level].fa}`}
                  >
                    <i style={{ background: VISIBILITY_BY_ID[m.level].color }} />
                    {LUNAR_MONTHS[m.hm - 1]}
                  </button>
                ))}
              </div>
              <div className="crescent-legend">
                {VISIBILITY_LEVELS.map((v) => (
                  <span key={v.id}><i style={{ background: v.color }} />{v.fa}</span>
                ))}
              </div>
            </div>

            <ul className="lab-facts">
              {CRESCENT_FACTS.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>
            <div className="lab-note gold">
              <Info size={12} /> این محاسبه‌ها برای آموزش و برآورد رصد است؛ آغاز رسمی ماه قمری به رؤیت هلال و اعلام مراجع
              بستگی دارد. زمان‌ها به وقت رسمی ایران (UTC+۳:۳۰) است.
            </div>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <CrescentStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <CrescentHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش رصد هلال ماه" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش رصد هلال ماه</h2>
          <p className="modal-sub">
            در هر پرسش، یک ماه قمری و شهری مشخص است؛ با توجه به موقعیت واقعی هلال در آن شامگاه، وضعیت رصد را حدس بزن.
          </p>
          <MiniQuiz gameId="crescent" mode="quiz" questions={quizQuestions} title="چالش هلال" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
