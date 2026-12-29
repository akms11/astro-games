import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CircleHelp,
  Clock,
  Eye,
  ListChecks,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PLANET_ORDER,
  SUN_ANGULAR_RADIUS_DEG,
  TRANSIT_EVENTS,
  TRANSIT_FACTS,
  TRANSIT_PLANETS,
  TRANSIT_QUIZ,
  eventJalali,
  transitContact,
  transitGeometry,
  transitPosition,
} from './transitData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   نمای تلسکوپی قرص خورشید و عبور سیاره
============================================================ */
function TransitSunCanvas({ planet, geom, tPhase }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ planet, geom, tPhase });
  stateRef.current = { planet, geom, tPhase };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    const rand = mulberry32(6161);
    const bgStars = Array.from({ length: 90 }, () => ({
      x: rand(),
      y: rand(),
      r: 0.5 + rand() * 1.3,
      a: 0.25 + rand() * 0.5,
      ph: rand() * 6.28,
    }));
    const grains = Array.from({ length: 120 }, () => ({
      a: rand() * Math.PI * 2,
      d: Math.sqrt(rand()) * 0.94,
      r: 0.012 + rand() * 0.032,
      light: rand() > 0.42,
    }));
    const spots = [
      { x: -0.34, y: -0.22, r: 0.075 },
      { x: -0.26, y: -0.12, r: 0.042 },
      { x: 0.36, y: 0.28, r: 0.06 },
      { x: 0.22, y: -0.38, r: 0.036 },
    ];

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
      const { planet: p, geom: g, tPhase: ph } = stateRef.current;
      ctx.clearRect(0, 0, w, h);

      // آسمان
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#0d1840');
      bg.addColorStop(0.6, '#060a1e');
      bg.addColorStop(1, '#02040c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (const s of bgStars) {
        const tw = 0.62 + 0.38 * Math.sin(t * 0.9 + s.ph);
        ctx.fillStyle = `rgba(214,228,255,${s.a * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const cx = w * 0.5;
      const cy = h * 0.5;
      const sunR = clamp(Math.min(w, h) * 0.33, 62, 138);

      // هالهٔ خورشید
      const halo = ctx.createRadialGradient(cx, cy, sunR * 0.9, cx, cy, sunR * 1.65);
      halo.addColorStop(0, 'rgba(255,214,120,0.42)');
      halo.addColorStop(0.5, 'rgba(255,160,70,0.12)');
      halo.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, sunR * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // قرص خورشید با تاریک‌شدن لبه
      const gsun = ctx.createRadialGradient(cx - sunR * 0.14, cy - sunR * 0.14, sunR * 0.08, cx, cy, sunR);
      gsun.addColorStop(0, '#fffbe6');
      gsun.addColorStop(0.55, '#ffd873');
      gsun.addColorStop(0.86, '#ffb04a');
      gsun.addColorStop(1, '#e8812e');
      ctx.fillStyle = gsun;
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.fill();

      // دانه‌بندی سطح
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, sunR, 0, Math.PI * 2);
      ctx.clip();
      for (const gr of grains) {
        const gx = cx + Math.cos(gr.a) * gr.d * sunR;
        const gy = cy + Math.sin(gr.a) * gr.d * sunR;
        ctx.fillStyle = gr.light ? 'rgba(255,255,235,0.16)' : 'rgba(170,80,15,0.14)';
        ctx.beginPath();
        ctx.arc(gx, gy, gr.r * sunR, 0, Math.PI * 2);
        ctx.fill();
      }
      // لکه‌های خورشیدی
      for (const sp of spots) {
        const sx = cx + sp.x * sunR + Math.sin(t * 0.08 + sp.x * 6) * 2;
        const sy = cy + sp.y * sunR;
        ctx.fillStyle = 'rgba(120,45,8,0.6)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, sp.r * sunR * 1.35, sp.r * sunR, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(55,18,4,0.82)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, sp.r * sunR * 0.82, sp.r * sunR * 0.6, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const pr = Math.max(3.2, sunR * p.angularRatio * 2.6);
      if (g.transit) {
        // مسیر عبور روی قرص
        const yLine = cy + g.signedB * sunR;
        const halfX = g.chordHalfSolar * sunR;
        ctx.strokeStyle = 'rgba(20,20,30,0.3)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(cx - halfX, yLine);
        ctx.lineTo(cx + halfX, yLine);
        ctx.stroke();
        ctx.setLineDash([]);
        const pos = transitPosition(g, ph);
        if (pos) {
          const px = cx + pos.x * sunR;
          const py = cy + pos.y * sunR;
          // هالهٔ کم‌نور جو سیاره
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath();
          ctx.arc(px, py, pr * 1.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#05060c';
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,220,160,0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // بدون گذر: مسیر فرضی از بالا/پایین قرص می‌گذرد
        const offset = clamp(g.signedB, -1.6, 1.6) * sunR;
        const yLine = cy + offset;
        ctx.strokeStyle = 'rgba(255,176,185,0.45)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(cx - sunR * 1.35, yLine);
        ctx.lineTo(cx + sunR * 1.35, yLine);
        ctx.stroke();
        ctx.setLineDash([]);
        // سیاره در دورترین نقطهٔ مسیر (سمت چپ)
        const px = cx - sunR * 1.05;
        ctx.fillStyle = '#05060c';
        ctx.beginPath();
        ctx.arc(px, yLine, pr * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,176,185,0.5)';
        ctx.beginPath();
        ctx.arc(px, yLine, pr * 0.9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // برچسب بالا
      ctx.font = '600 10.5px Vazirmatn, Tahoma, sans-serif';
      ctx.direction = 'rtl';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(183,195,228,0.72)';
      ctx.fillText('نمای تلسکوپی (اندازهٔ سیاره برای دیده‌شدن کمی بزرگ‌تر رسم شده است)', 12, h - 12);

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
    <div ref={wrapRef} className="transit-canvas-host">
      <canvas ref={canvasRef} aria-label="نمای تلسکوپی قرص خورشید و عبور سیاره" />
    </div>
  );
}

/* ============================================================
   نمودار شماتیک مدار مایل و گره‌ها
============================================================ */
function OrbitDiagram({ planet, nodeOffsetDeg }) {
  const p = TRANSIT_PLANETS[planet];
  const sx = 132;
  const sy = 86;
  const earthX = 248;
  const rDisp = planet === 'venus' ? 86 : 56;
  const exag = 10;
  const incRad = (p.inclinationDeg * Math.PI) / 180;
  const ry = Math.max(12, rDisp * Math.sin(incRad) * exag);
  const delta = (nodeOffsetDeg * Math.PI) / 180;
  const px = sx + rDisp * Math.cos(delta) * 0.55;
  const py = sy - ry * Math.sin(delta);
  // خط دید از زمین به سیاره
  const dx = px - earthX;
  const dy = py - sy;
  const lineEndX = px + dx * 0.8;
  const lineEndY = py + dy * 0.8;
  return (
    <svg className="transit-orbit-svg" viewBox="0 0 290 176" role="img" aria-label="نمودار شماتیک مدار مایل سیاره و گره‌ها">
      <defs>
        <radialGradient id="to-sun" cx="40%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#fff8d8" />
          <stop offset="50%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#ff9436" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="290" height="176" rx="12" fill="rgba(5,9,24,0.82)" stroke="rgba(150,178,255,0.16)" />
      {/* صفحهٔ مدار زمین */}
      <line x1="16" y1={sy} x2="276" y2={sy} stroke="rgba(150,178,255,0.32)" strokeWidth="1" strokeDasharray="4 5" />
      {/* مدار مایل سیاره */}
      <ellipse cx={sx} cy={sy} rx={rDisp} ry={ry} fill="none" stroke="rgba(255,209,102,0.45)" strokeWidth="1.3" strokeDasharray="5 4" />
      {/* گره‌های مداری */}
      <circle cx={sx + rDisp} cy={sy} r="3.2" fill="#5fe3a8" />
      <circle cx={sx - rDisp} cy={sy} r="3.2" fill="#ff8fd0" />
      <text x={sx + rDisp + 5} y={sy - 6} fontSize="8" fill="#8ff0c8" fontFamily="Vazirmatn, Tahoma">گره</text>
      {/* سیاره */}
      <line x1={sx} y1={sy} x2={px} y2={py} stroke="rgba(255,209,102,0.35)" strokeWidth="1" />
      <circle cx={px} cy={py} r="4.2" fill={p.color} stroke="#fff" strokeWidth="1" />
      <text x={px + 7} y={py - 5} fontSize="8.5" fill="#ffe2a0" fontWeight="700" fontFamily="Vazirmatn, Tahoma">{p.fa}</text>
      {/* خط دید زمین */}
      <line x1={earthX} y1={sy} x2={lineEndX} y2={lineEndY} stroke="rgba(111,214,255,0.72)" strokeWidth="1.1" strokeDasharray="3 3" />
      {/* خورشید */}
      <circle cx={sx} cy={sy} r="14" fill="url(#to-sun)" />
      <circle cx={sx} cy={sy} r="20" fill="rgba(255,200,100,0.16)" />
      <text x={sx} y={sy + 27} fontSize="8.5" textAnchor="middle" fill="#ffe2a0" fontFamily="Vazirmatn, Tahoma">خورشید</text>
      {/* زمین */}
      <circle cx={earthX} cy={sy} r="8" fill="#3f9be2" stroke="#bfe9ff" strokeWidth="1.2" />
      <text x={earthX} y={sy + 21} fontSize="8.5" textAnchor="middle" fill="#bfe9ff" fontFamily="Vazirmatn, Tahoma">زمین</text>
      <text x="146" y="14" fontSize="8.5" fill="rgba(183,195,228,0.8)" fontFamily="Vazirmatn, Tahoma">مدار مایل {p.fa} (کجی {toFa(p.inclinationDeg)}°)</text>
    </svg>
  );
}

/* ============================================================
   مودال‌ها
============================================================ */
function TransitStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی گذر عطارد و ناهید" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">گذر عطارد و ناهید</h2>
      <p className="modal-sub">
        گاهی عطارد یا ناهید در روز، از مقابل قرص خورشید می‌گذرند و نقطهٔ سیاهی را برای چند ساعت روی خورشید می‌سازند.
        چرا این گذرها این‌قدر کم‌تکرارند؟ در این آزمایشگاه مدار مایل و گره‌ها را جابه‌جا کن و ببین گذر چگونه رخ می‌دهد.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Orbit size={17} /></span>
          <div><strong>مدار مایل و گره‌ها</strong><small>اگر لحظهٔ مقارنهٔ داخلی خیلی از گرهٔ مداری دور باشد، سیاره از بالا یا پایین قرص خورشید می‌گذرد و گذری رخ نمی‌دهد.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Eye size={17} /></span>
          <div><strong>نمای تلسکوپی زنده</strong><small>عبور سیاره را روی قرص خورشید تماشا کن؛ چهار تماس گذر و تفاوت اندازهٔ عطارد و ناهید را ببین.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><CalendarDays size={17} /></span>
          <div><strong>گذرهای واقعی</strong><small>فهرست گذرهای تاریخی و آیندهٔ عطارد و ناهید با تاریخ شمسی؛ از نخستین رصد ۱۶۳۹ تا گذر بعدی عطارد در ۱۴۱۱ و ناهید در ۲۱۱۷.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع کاوش گذر
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش گذر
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

function TransitHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای گذر عطارد و ناهید" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای گذر عطارد و ناهید</h2>
      <p className="modal-sub">
        گذر وقتی رخ می‌دهد که سیارهٔ درونی در «مقارنهٔ داخلی» (بین زمین و خورشید) و نزدیک گرهٔ مداری باشد تا از مقابل قرص
        خورشید بگذرد.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> آزمایشگاه گذر</h4>
          <ul className="tip-list s-help-list">
            <li><span>سیاره را انتخاب کن: عطارد (مدار مایل ۷ درجه، گذرهای بیشتر) یا ناهید (مدار مایل ۳٫۴ درجه، گذرهای بسیار نادر).</span></li>
            <li><span>با نوار «فاصله از گرهٔ مداری» لحظهٔ مقارنه را نسبت به گره جابه‌جا کن: در فاصلهٔ کم گذر کامل رخ می‌دهد؛ با دورشدن، گذر جزئی و سپس بی‌گذر می‌شود.</span></li>
            <li><span>دکمهٔ پخش و نوار «پیشرفت گذر» را برای دیدن چهار تماس گذر به کار ببر.</span></li>
            <li><span>از فهرست «گذرهای واقعی» یکی را انتخاب کن تا تاریخ شمسی، مدت و توضیح آن را ببینی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><ShieldAlert size={14} /> ایمنی و نکته‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>ایمنی:</strong> هرگز با چشم غیرمسلح یا عینک آفتابی معمولی به خورشید نگاه نکن؛ فقط فیلتر استاندارد خورشیدی، عینک مخصوص گرفتگی یا تصویرسازی سوراخ‌سنجی ایمن است.</span></li>
            <li><span>در نمای تلسکوپی این بازی اندازهٔ سیاره برای دیده‌شدن کمی بزرگ‌تر رسم شده است؛ در واقعیت قطر ظاهری عطارد حدود ۱/۱۶۰ و ناهید حدود ۱/۳۰ قطر خورشید است.</span></li>
            <li><span>گذرهای ناهید جفتی و ۸ سال با هم فاصله دارند (۲۰۰۴ و ۲۰۱۲) و سپس ۱۰۵٫۵ یا ۱۲۱٫۵ سال تکرار نمی‌شوند؛ گذر بعدی ناهید ۲۱۱۷ است.</span></li>
            <li><span>با دکمهٔ «چالش گذر» در نوار بالا ۸ پرسش را جواب بده و رکورد بگیر.</span></li>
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
export default function TransitGame({ onExit }) {
  const [phase, setPhase] = useState('start');
  const [planetId, setPlanetId] = useState('mercury');
  const [nodeOffset, setNodeOffset] = useState(0);
  const [tPhase, setTPhase] = useState(0.5);
  const [playing, setPlaying] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState('m2019');
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const phaseRef = useRef(tPhase);
  phaseRef.current = tPhase;

  const planet = TRANSIT_PLANETS[planetId];
  const geom = useMemo(() => transitGeometry(planetId, nodeOffset), [planetId, nodeOffset]);
  const contact = transitContact(geom, tPhase);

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

  const showToast = useCallback((message, type = 'info', dur = 2400) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);
  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  // پخش عبور سیاره
  useEffect(() => {
    if (!playing || phase !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();
    const speed = planetId === 'mercury' ? 0.1 : 0.075;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let next = phaseRef.current + dt * speed;
      if (next >= 1) {
        next = 1;
        setTPhase(1);
        setPlaying(false);
        return;
      }
      setTPhase(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, phase, planetId]);

  // با تغییر هندسه، فاز به وسط گذر برگردد
  useEffect(() => {
    setPlaying(false);
    setTPhase(0.5);
  }, [planetId, nodeOffset]);

  const handlePlanet = useCallback((id) => {
    if (id === planetId) return;
    sounds.click();
    setPlanetId(id);
    setSelectedEvent(TRANSIT_EVENTS[id][TRANSIT_EVENTS[id].length - 2]?.id || TRANSIT_EVENTS[id][0].id);
  }, [planetId]);

  const runTransit = useCallback(() => {
    sounds.click();
    setTPhase(0);
    setPlaying(true);
  }, []);

  const selectEvent = useCallback(
    (ev) => {
      sounds.click();
      setPlanetId(ev.planetId);
      setSelectedEvent(ev.id);
      setNodeOffset(0);
      setTPhase(0.5);
      setPlaying(false);
      showToast(`گذر ${TRANSIT_PLANETS[ev.planetId].fa} — ${eventJalali(ev)} (${ev.durationFa})`, 'info', 2800);
    },
    [showToast]
  );

  const handleStart = useCallback(() => {
    sounds.unlock();
    setPhase('playing');
    showToast('آزمایشگاه گذر باز شد — فاصله از گره را جابه‌جا کن و ببین گذر چه زمانی رخ می‌دهد', 'info', 2600);
  }, [showToast]);

  const quizQuestions = useMemo(() => TRANSIT_QUIZ, []);
  const typeInfo =
    geom.type === 'full'
      ? { fa: 'گذر کامل رخ می‌دهد', color: '#4fe0a8', desc: 'سیاره به‌طور کامل از مقابل قرص خورشید می‌گذرد و نقطهٔ سیاه آن با فاصله از لبه وارد و خارج می‌شود.' }
      : geom.type === 'partial'
        ? { fa: 'گذر مماسی (جزئی) رخ می‌دهد', color: '#ffd166', desc: 'سیاره فقط لبهٔ قرص خورشید را می‌خراشد و کامل وارد قرص نمی‌شود؛ چنین گذری بسیار کم‌رخداد است.' }
        : { fa: 'گذر رخ نمی‌دهد', color: '#ff8f9b', desc: 'لحظهٔ مقارنهٔ داخلی از گرهٔ مداری دور است؛ سیاره از بالا یا پایین قرص خورشید می‌گذرد.' };

  return (
    <div className="app-root lab-root transit-root">
      <TopBar
        title="گذر عطارد و ناهید"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="چالش گذر" onClick={() => { sounds.click(); setPlaying(false); setQuizOpen(true); }}>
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
            <StatChip tone="gold" icon={<Orbit size={13} />} value={planet.fa} />
            <StatChip tone={geom.transit ? 'ok' : 'bad'} icon={<Sun size={13} />} value={geom.transit ? (geom.type === 'full' ? 'گذر کامل' : 'گذر جزئی') : 'بدون گذر'} />
            {geom.transit && <StatChip tone="cyan" icon={<Clock size={13} />} value={contact.fa.length > 28 ? `${contact.fa.slice(0, 28)}…` : contact.fa} />}
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="آزمایشگاه گذر از مقابل خورشید">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Sun size={18} />
                آزمایشگاه گذر {planet.fa}
              </h2>
              <div className="lab-seg" role="group" aria-label="انتخاب سیاره">
                {PLANET_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`lab-seg__btn ${planetId === id ? 'is-active' : ''}`}
                    onClick={() => handlePlanet(id)}
                    aria-pressed={planetId === id}
                  >
                    {TRANSIT_PLANETS[id].fa}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-canvas-wrap transit-stage">
              <TransitSunCanvas planet={planet} geom={geom} tPhase={tPhase} />
              <div className="transit-orbit-card">
                <OrbitDiagram planet={planetId} nodeOffsetDeg={nodeOffset} />
              </div>
              {!geom.transit && (
                <div className="transit-no-badge">
                  <ShieldAlert size={13} /> گذر رخ نمی‌دهد: سیاره از {geom.signedB > 0 ? 'بالای' : 'پایین'} قرص خورشید می‌گذرد
                </div>
              )}
              {geom.transit && (
                <div className={`transit-contact-badge ${geom.type === 'full' ? 'is-full' : 'is-partial'}`}>
                  {contact.fa}
                </div>
              )}
            </div>

            <div className="lab-controls transit-controls">
              <label className="lab-field transit-node-field">
                <Orbit size={13} />
                <span>فاصلهٔ مقارنه از گرهٔ مداری</span>
                <input
                  className="range lab-range"
                  type="range"
                  min="0"
                  max="15"
                  step="0.1"
                  value={nodeOffset}
                  onChange={(e) => setNodeOffset(parseFloat(e.target.value))}
                  aria-label="فاصلهٔ لحظهٔ مقارنهٔ داخلی از گرهٔ مداری (درجه)"
                />
                <b className="transit-node-val">{toFa(nodeOffset.toFixed(1))}°</b>
              </label>
              <div className="transit-quick">
                <button type="button" className="lab-btn" onClick={() => { sounds.click(); setNodeOffset(0); }}>روی گره (۰°)</button>
                <button type="button" className="lab-btn" onClick={() => { sounds.click(); setNodeOffset(5); }}>دور از گره (۵°)</button>
                <button type="button" className="lab-btn" onClick={() => { sounds.click(); setNodeOffset(10); }}>خیلی دور (۱۰°)</button>
              </div>
              <div className="transit-play">
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => {
                    if (playing) { sounds.click(); setPlaying(false); }
                    else if (geom.transit) runTransit();
                    else showToast('در این حالت گذر رخ نمی‌دهد؛ فاصله از گره را کم کن', 'info', 2200);
                  }}
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                  {playing ? 'توقف' : 'پخش گذر'}
                </button>
                <button
                  type="button"
                  className="lab-btn lab-btn--ghost"
                  onClick={() => { sounds.click(); setPlaying(false); setTPhase(0.5); }}
                  aria-label="بازنشانی به میانهٔ گذر"
                >
                  <RotateCcw size={13} />
                  میانه
                </button>
              </div>
              <label className="lab-field transit-phase-field">
                <span>پیشرفت گذر</span>
                <input
                  className="range lab-range"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={Math.round(tPhase * 100)}
                  onChange={(e) => { setPlaying(false); setTPhase(parseFloat(e.target.value) / 100); }}
                  aria-label="پیشرفت گذر از ۰ تا ۱۰۰ درصد"
                  disabled={!geom.transit}
                />
                <b className="transit-node-val">{toFa(Math.round(tPhase * 100))}٪</b>
              </label>
            </div>
          </section>

          <aside className="lab-side transit-side" aria-label="اطلاعات گذر">
            <div className="transit-verdict" style={{ '--vc': typeInfo.color }}>
              <div className="transit-verdict__head">
                <span className="transit-verdict__dot" />
                <h3 style={{ color: typeInfo.color }}>{typeInfo.fa}</h3>
              </div>
              <p>{typeInfo.desc}</p>
            </div>

            <div className="lab-grid">
              <div className="lab-stat">
                <span>فاصلهٔ زاویه‌ای از مرکز خورشید</span>
                <b>{toFa(geom.impactDeg.toFixed(3))}°</b>
              </div>
              <div className={`lab-stat ${geom.transit ? 'ok' : 'bad'}`}>
                <span>فاصله بر حسب شعاع خورشید (b)</span>
                <b>{toFa(geom.bSolar.toFixed(2))} × R☉</b>
              </div>
              <div className="lab-stat gold">
                <span>بیشترین فاصله از گره برای گذر {planet.fa}</span>
                <b>≈ {toFa(geom.maxOffsetForTransitDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat cyan">
                <span>کجی مدار نسبت به مدار زمین</span>
                <b>{toFa(planet.inclinationDeg)}°</b>
              </div>
              <div className="lab-stat">
                <span>قطر ظاهری سیاره هنگام گذر</span>
                <b>≈ {toFa(planet.angularDiameterArcsec)} ثانیهٔ قوس</b>
              </div>
              <div className="lab-stat">
                <span>نسبت قطر سیاره به خورشید</span>
                <b>≈ ۱/{toFa(Math.round(1 / planet.angularRatio))}</b>
              </div>
              <div className="lab-stat">
                <span>سرعت مداری</span>
                <b>{toFa(planet.speedKmS)} کیلومتر بر ثانیه</b>
              </div>
              <div className="lab-stat">
                <span>مدت معمول گذر</span>
                <b>{planet.typicalFa}</b>
              </div>
            </div>

            <div className="lab-note">
              <b>چرا گذر کم‌تکرار است؟</b> {planet.frequencyFa}. مدار {planet.fa} {toFa(planet.inclinationDeg)} درجه با مدار زمین
              زاویه دارد؛ پس مقارنهٔ داخلی فقط وقتی گذر می‌سازد که در بازهٔ ≈ ±{toFa(geom.maxOffsetForTransitDeg.toFixed(1))} درجه‌ای
              گرهٔ مداری رخ دهد.
            </div>

            <div>
              <span className="lab-kicker"><CalendarDays size={12} /> گذرهای واقعی {planet.fa} (تاریخ شمسی)</span>
              <div className="transit-events" role="list">
                {TRANSIT_EVENTS[planetId]
                  .slice()
                  .sort((a, b) => a.gy - b.gy)
                  .map((ev) => {
                    const active = selectedEvent === ev.id;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        role="listitem"
                        className={`transit-event ${active ? 'is-active' : ''}`}
                        onClick={() => selectEvent({ ...ev, planetId })}
                        aria-pressed={active}
                      >
                        <span className="transit-event__date">
                          <b>{eventJalali(ev)}</b>
                          <small>{ev.durationFa}</small>
                        </span>
                        <span className="transit-event__note">{ev.note}</span>
                      </button>
                    );
                  })}
              </div>
            </div>

            <ul className="lab-facts">
              {TRANSIT_FACTS.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>
            <div className="lab-note transit-safety">
              <ShieldAlert size={13} /> <b>ایمنی رصد:</b> هرگز با چشم غیرمسلح یا عینک آفتابی معمولی به خورشید نگاه نکن؛ فقط از
              فیلتر استاندارد خورشیدی، عینک مخصوص گرفتگی یا تصویرسازی سوراخ‌سنجی استفاده کن.
            </div>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <TransitStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <TransitHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش گذر عطارد و ناهید" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش گذر عطارد و ناهید</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ گذرها، گره‌های مداری، اندازهٔ ظاهری و تاریخ گذرهای واقعی را بسنج.</p>
          <MiniQuiz gameId="transit" mode="default" questions={quizQuestions} title="چالش گذر" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
