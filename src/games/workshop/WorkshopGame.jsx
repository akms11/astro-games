import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Layers,
  ListChecks,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  WORKSHOP_BODIES,
  WORKSHOP_BY_ID,
  WORKSHOP_QUIZ,
  layerAtRadius,
} from './workshopData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { addDiscovered, getDiscovered, getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { mulberry32 } from '../../utils/noise.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   برش سه‌بعدی‌نما از جسم: کره + ربع برش‌خورده با لایه‌های کلیک‌پذیر
============================================================ */
const WEDGE_A0 = -Math.PI * 0.48;
const WEDGE_A1 = Math.PI * 0.04;

function CutawayCanvas({ body, selectedLayerId, onPickLayer }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef({ body, selectedLayerId, onPickLayer });
  stateRef.current = { body, selectedLayerId, onPickLayer };
  const hoverRef = useRef(null);
  const layoutRef = useRef({ cx: 0, cy: 0, R: 100 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let raf = 0;
    let disposed = false;
    const rand = mulberry32(3301);
    const bgStars = Array.from({ length: 90 }, () => ({
      x: rand(),
      y: rand(),
      r: 0.5 + rand() * 1.3,
      a: 0.25 + rand() * 0.5,
      ph: rand() * 6.28,
    }));
    const spots = Array.from({ length: 26 }, () => ({
      a: rand() * Math.PI * 2,
      d: Math.sqrt(rand()) * 0.9,
      r: 0.02 + rand() * 0.06,
      dark: rand() > 0.45,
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

    const maxSpanOf = (b) => (b.layers.length ? b.layers[0].span[0] : 1);

    const layerAtPoint = (x, y) => {
      const { body: b } = stateRef.current;
      const { cx, cy, R } = layoutRef.current;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const maxSpan = maxSpanOf(b);
      if (dist > R * maxSpan * 1.03) return null;
      let ang = Math.atan2(dy, dx);
      if (ang < -Math.PI) ang += Math.PI * 2;
      const inWedge = ang >= WEDGE_A0 - 0.03 && ang <= WEDGE_A1 + 0.03 && dist <= R * maxSpan;
      if (inWedge) {
        const layer = layerAtRadius(b, dist / R);
        if (layer) return layer.id;
      }
      if (dist <= R) return b.layers[0].id;
      return null;
    };

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      hoverRef.current = layerAtPoint(x, y);
      canvas.style.cursor = hoverRef.current ? 'pointer' : 'default';
    };
    const onLeave = () => {
      hoverRef.current = null;
      canvas.style.cursor = 'default';
    };
    const onClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const id = layerAtPoint(e.clientX - rect.left, e.clientY - rect.top);
      if (id) stateRef.current.onPickLayer(id);
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);

    const draw = (now) => {
      if (disposed) return;
      const t = now / 1000;
      const { body: b, selectedLayerId: selId } = stateRef.current;
      ctx.clearRect(0, 0, w, h);

      // پس‌زمینهٔ فضایی
      const bg = ctx.createRadialGradient(w * 0.42, h * 0.5, 8, w * 0.42, h * 0.5, Math.max(w, h) * 0.75);
      bg.addColorStop(0, '#111d4c');
      bg.addColorStop(0.58, '#070c22');
      bg.addColorStop(1, '#03050e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      for (const s of bgStars) {
        const tw = 0.6 + 0.4 * Math.sin(t * 0.9 + s.ph);
        ctx.fillStyle = `rgba(214,228,255,${s.a * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const compact = w < 520;
      const maxSpan = maxSpanOf(b);
      const R = clamp(Math.min(w * (compact ? 0.34 : 0.27), h * 0.36) / maxSpan, 52, 125);
      const cx = compact ? w * 0.44 : w * 0.4;
      const cy = h * 0.52;
      layoutRef.current = { cx, cy, R };
      const bodyR = R * 1.0;

      // هالهٔ بیرونی برای خورشید و اجسام درخشان
      if (b.glow) {
        const halo = ctx.createRadialGradient(cx, cy, bodyR * 0.7, cx, cy, R * maxSpan * 1.85);
        halo.addColorStop(0, 'rgba(255,214,120,0.34)');
        halo.addColorStop(0.5, 'rgba(255,160,70,0.12)');
        halo.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * maxSpan * 1.85, 0, Math.PI * 2);
        ctx.fill();
      }

      // کرهٔ کامل
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR, 0, Math.PI * 2);
      ctx.clip();
      const sph = ctx.createRadialGradient(cx - bodyR * 0.35, cy - bodyR * 0.35, bodyR * 0.08, cx, cy, bodyR * 1.15);
      sph.addColorStop(0, b.color);
      sph.addColorStop(0.62, b.color2);
      sph.addColorStop(1, b.dark);
      ctx.fillStyle = sph;
      ctx.fillRect(cx - bodyR, cy - bodyR, bodyR * 2, bodyR * 2);

      if (b.id === 'jupiter' || b.id === 'saturn') {
        // نوارهای ابری غول‌های گازی
        for (let i = -4; i <= 4; i++) {
          const y = cy + (i / 5.2) * bodyR;
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,244,220,0.32)' : 'rgba(80,45,25,0.26)';
          ctx.lineWidth = bodyR * 0.075;
          ctx.beginPath();
          ctx.ellipse(cx, y, bodyR * 1.05, bodyR * 0.11, 0, 0, Math.PI);
          ctx.stroke();
        }
        if (b.id === 'jupiter') {
          ctx.fillStyle = 'rgba(214,92,58,0.78)';
          ctx.beginPath();
          ctx.ellipse(cx + bodyR * 0.32, cy + bodyR * 0.24, bodyR * 0.2, bodyR * 0.11, -0.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(240,226,188,0.65)';
          ctx.lineWidth = bodyR * 0.06;
          ctx.beginPath();
          ctx.ellipse(cx, cy, bodyR * 1.6, bodyR * 0.38, -0.22, Math.PI * 0.05, Math.PI * 0.95);
          ctx.stroke();
        }
      } else if (b.id === 'earth' || b.id === 'mars') {
        ctx.fillStyle = b.id === 'earth' ? 'rgba(92,196,140,0.72)' : 'rgba(120,50,30,0.45)';
        [[-0.32, -0.18, 0.34, 0.22], [0.3, 0.25, 0.28, 0.34], [0.4, -0.35, 0.18, 0.16], [-0.25, 0.42, 0.2, 0.14]].forEach(([ox, oy, rx, ry], i) => {
          ctx.beginPath();
          ctx.ellipse(cx + ox * bodyR, cy + oy * bodyR, rx * bodyR, ry * bodyR, i * 0.7, 0, Math.PI * 2);
          ctx.fill();
        });
        if (b.id === 'mars') {
          ctx.fillStyle = 'rgba(255,245,235,0.82)';
          ctx.beginPath();
          ctx.ellipse(cx, cy - bodyR * 0.95, bodyR * 0.3, bodyR * 0.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.id === 'uranus' || b.id === 'neptune') {
        for (let i = -2; i <= 2; i++) {
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = bodyR * 0.06;
          ctx.beginPath();
          ctx.ellipse(cx, cy + (i / 3) * bodyR, bodyR, bodyR * 0.14, 0, 0, Math.PI);
          ctx.stroke();
        }
      } else if (b.id === 'sun') {
        ctx.fillStyle = 'rgba(255,250,220,0.35)';
        ctx.beginPath();
        ctx.arc(cx - bodyR * 0.25, cy + bodyR * 0.2, bodyR * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(150,60,10,0.35)';
        ctx.beginPath();
        ctx.arc(cx + bodyR * 0.28, cy + bodyR * 0.1, bodyR * 0.11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // دهانه‌ها/لکه‌ها برای ماه، عطارد و ناهید
        for (const s of spots) {
          const x = cx + Math.cos(s.a) * s.d * bodyR;
          const y = cy + Math.sin(s.a) * s.d * bodyR;
          ctx.fillStyle = s.dark ? 'rgba(20,26,44,0.22)' : 'rgba(255,255,255,0.13)';
          ctx.beginPath();
          ctx.arc(x, y, s.r * bodyR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // دورنمای کره
      ctx.strokeStyle = 'rgba(210,225,255,0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, bodyR, 0, Math.PI * 2);
      ctx.stroke();

      // برش ربع: لایه‌ها از بیرون به درون
      const A0 = WEDGE_A0;
      const A1 = WEDGE_A1;
      for (const layer of b.layers) {
        const r1 = R * layer.span[0];
        const r0 = R * layer.span[1];
        const selected = layer.id === selId;
        const hovered = layer.id === hoverRef.current;
        ctx.beginPath();
        ctx.arc(cx, cy, r1, A0, A1);
        if (r0 > 0.5) ctx.arc(cx, cy, r0, A1, A0, true);
        else ctx.lineTo(cx, cy);
        ctx.closePath();
        ctx.fillStyle = layer.color;
        ctx.fill();
        if (selected) {
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fill();
        } else if (hovered) {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fill();
        }
        ctx.strokeStyle = selected ? '#ffd166' : 'rgba(6,10,24,0.62)';
        ctx.lineWidth = selected ? 2.4 : 1.2;
        ctx.stroke();
      }
      // خطوط مرزی برش
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(A0) * R * maxSpan, cy + Math.sin(A0) * R * maxSpan);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(A1) * R * maxSpan, cy + Math.sin(A1) * R * maxSpan);
      ctx.stroke();

      // برچسب لایهٔ انتخاب‌شده
      const selLayer = b.layers.find((l) => l.id === selId) || b.layers[0];
      if (selLayer) {
        const midA = (A0 + A1) / 2;
        const midR = R * (selLayer.span[0] + selLayer.span[1]) * 0.5;
        const px = cx + Math.cos(midA) * midR;
        const py = cy + Math.sin(midA) * midR;
        const label = selLayer.fa;
        ctx.font = '700 12.5px Vazirmatn, Tahoma, sans-serif';
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width + 18;
        const lx = clamp(px + Math.cos(midA) * 74, tw / 2 + 8, w - tw / 2 - 8);
        const ly = clamp(py - 6, 34, h - 26);
        ctx.strokeStyle = 'rgba(255,209,102,0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.fillStyle = 'rgba(6,10,26,0.88)';
        ctx.fillRect(lx - tw / 2, ly - 21, tw, 21);
        ctx.strokeStyle = 'rgba(255,209,102,0.65)';
        ctx.strokeRect(lx - tw / 2, ly - 21, tw, 21);
        ctx.fillStyle = '#ffe2a0';
        ctx.fillText(label, lx, ly - 6);
      }

      // راهنمای گوشه
      ctx.font = '600 10.5px Vazirmatn, Tahoma, sans-serif';
      ctx.direction = 'rtl';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(183,195,228,0.72)';
      ctx.fillText('روی لایه‌های برش بزن تا اطلاعاتش باز شود', 12, h - 12);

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
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <div ref={wrapRef} className="workshop-canvas-host">
      <canvas ref={canvasRef} aria-label="برش لایه‌های درونی جسم آسمانی" />
    </div>
  );
}

/* ============================================================
   مودال‌ها
============================================================ */
function WorkshopStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی کارگاه منظومه شمسی" hideClose wide>
      <div className="modal-icon"><Wrench size={24} /></div>
      <h2 className="modal-title">کارگاه منظومه شمسی</h2>
      <p className="modal-sub">
        خورشید، ماه و هشت سیارهٔ منظومه را روی میز کارگاه بگذار و از نزدیک بازشان کن! با زدن روی هر لایه از برش
        سه‌بعدی، ساختار درونی‌اش را کشف کن و جو، شرایط سطح و عوارض شگفت‌انگیز هر جسم را بخوان.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Layers size={17} /></span>
          <div><strong>لایه‌به‌لایه تا هسته</strong><small>از تاج خورشیدی و شیدسپهر تا هستهٔ همجوشی؛ از پوسته و گوشته تا هستهٔ جامد زمین و هستهٔ فلزی غول‌های گازی و یخی.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Wind size={17} /></span>
          <div><strong>جو و شرایط کامل</strong><small>ترکیب جو، فشار، دما، گرانش، طول روز و سال و هر چیزی که برای شناختن محیط هر جسم لازم است.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>عوارض و کشف لایه‌ها</strong><small>لکه‌های خورشیدی، المپوس مونس مریخ، لکهٔ سرخ مشتری، حلقه‌های کیوان و شش‌ضلعی قطبی؛ هر لایه‌ای که باز کنی در پیشرفت کشف‌هایت ثبت می‌شود.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Wrench size={18} />
          شروع کاوش
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش کارگاه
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

function WorkshopHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای کارگاه منظومه شمسی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای کارگاه منظومه شمسی</h2>
      <p className="modal-sub">
        ده جسم را می‌توانی انتخاب کنی: خورشید، ماه، عطارد، ناهید، زمین، مریخ، مشتری، کیوان، اورانوس و نپتون. برای هر
        جسم یک برش از کره با لایه‌های رنگی دیده می‌شود.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Layers size={14} /> کاوش لایه‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span>روی نوار بالای صحنه، جسم دلخواه را انتخاب کن.</span></li>
            <li><span>روی هر لایه در برش کره بزن یا از فهرست «لایه‌ها» در کنار صحنه انتخابش کن تا توضیح و نکتهٔ علمی‌اش را بخوانی.</span></li>
            <li><span>ترتیب لایه‌ها از بیرون به درون است. لایه‌ای که انتخاب شود با دورخط طلایی مشخص می‌شود.</span></li>
            <li><span>هر لایهٔ تازه‌ای که باز کنی به «کشف‌های تو» اضافه می‌شود؛ اگر همهٔ لایه‌های یک جسم را کشف کنی پیام تبریک می‌گیری.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Wind size={14} /> زبانه‌های اطلاعات</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>لایه‌ها:</strong> شرح لایهٔ انتخاب‌شده و فهرست همهٔ لایه‌های جسم.</span></li>
            <li><span><strong>جو و شرایط:</strong> ترکیب جو، فشار، دما، گرانش و آمار کلی جسم.</span></li>
            <li><span><strong>عوارض:</strong> پدیده‌ها و عوارض سطحی و داخلی مهم هر جسم.</span></li>
            <li><span>با دکمهٔ «چالش کارگاه» در نوار بالا ۹ پرسش چهارگزینه‌ای را جواب بده و رکورد بگیر.</span></li>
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
const TAB_ITEMS = [
  { id: 'layers', fa: 'لایه‌ها و ساختار', icon: Layers },
  { id: 'conditions', fa: 'جو و شرایط', icon: Wind },
  { id: 'features', fa: 'عوارض', icon: Sparkles },
];

export default function WorkshopGame({ onExit }) {
  const [phase, setPhase] = useState('start');
  const [bodyId, setBodyId] = useState('sun');
  const [selectedLayerId, setSelectedLayerId] = useState('photosphere');
  const [tab, setTab] = useState('layers');
  const [discovered, setDiscovered] = useState(() => new Set(getDiscovered('workshop')));
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const body = WORKSHOP_BY_ID[bodyId] || WORKSHOP_BODIES[0];
  const selectedLayer = body.layers.find((l) => l.id === selectedLayerId) || body.layers[0];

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
    showToast('کارگاه باز شد — جسمی را انتخاب کن و روی لایه‌های برش بزن', 'info', 2500);
  }, [showToast]);

  const selectBody = useCallback((id) => {
    const b = WORKSHOP_BY_ID[id];
    if (!b) return;
    sounds.click();
    setBodyId(id);
    setSelectedLayerId(b.layers[0].id);
    setTab('layers');
  }, []);

  const pickLayer = useCallback(
    (layerId) => {
      if (!body.layers.some((l) => l.id === layerId)) return;
      sounds.tickGood();
      setSelectedLayerId(layerId);
      setTab('layers');
      const key = `${body.id}:${layerId}`;
      setDiscovered((prev) => {
        if (prev.has(key)) return prev;
        addDiscovered('workshop', key);
        const next = new Set(prev);
        next.add(key);
        const allDone = body.layers.every((l) => next.has(`${body.id}:${l.id}`));
        if (allDone) {
          sounds.stageClear();
          showToast(`آفرین! همهٔ لایه‌های ${body.fa} را کشف کردی`, 'success', 2600);
        }
        return next;
      });
    },
    [body, showToast]
  );

  const bodyKeys = useMemo(() => body.layers.map((l) => `${body.id}:${l.id}`), [body]);
  const bodyFound = bodyKeys.filter((k) => discovered.has(k)).length;
  const totalFound = discovered.size;
  const totalLayers = useMemo(() => WORKSHOP_BODIES.reduce((n, b) => n + b.layers.length, 0), []);
  const quizQuestions = useMemo(() => WORKSHOP_QUIZ, []);

  return (
    <div className="app-root lab-root workshop-root">
      <TopBar
        title="کارگاه منظومه شمسی"
        icon={<Wrench size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="چالش کارگاه" onClick={() => { sounds.click(); setQuizOpen(true); }}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Sparkles size={13} />} value={body.fa} />
            <StatChip tone="cyan" icon={<Layers size={13} />} label="کشف" value={`${toFa(totalFound)}/${toFa(totalLayers)} لایه`} />
            <StatChip tone="" value={body.type} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="کارگاه بررسی ساختار اجسام منظومه">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Wrench size={18} />
                کارگاه {body.fa}
              </h2>
              <span className="workshop-badge">{body.type}</span>
            </div>

            <div className="workshop-shelf" role="group" aria-label="انتخاب جسم آسمانی">
              {WORKSHOP_BODIES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`workshop-body ${bodyId === b.id ? 'is-active' : ''}`}
                  style={{ '--bc': b.color, '--bc2': b.color2 }}
                  onClick={() => selectBody(b.id)}
                  aria-pressed={bodyId === b.id}
                >
                  <span className="workshop-body__orb" />
                  {b.fa}
                </button>
              ))}
            </div>

            <div className="lab-canvas-wrap workshop-stage">
              <CutawayCanvas body={body} selectedLayerId={selectedLayer.id} onPickLayer={pickLayer} />
              <div className="lab-overlay-badge workshop-body-badge">
                <span>{body.fa}</span>
                <b>{body.en}</b>
              </div>
              <div className="lab-overlay-badge workshop-progress-badge">
                <Layers size={12} />
                لایه‌های کشف‌شده: <b>{toFa(bodyFound)} از {toFa(body.layers.length)}</b>
              </div>
            </div>

            <div className="lab-controls workshop-controls">
              <div className="workshop-tabs" role="tablist" aria-label="بخش‌های اطلاعات">
                {TAB_ITEMS.map((tb) => {
                  const Ic = tb.icon;
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === tb.id}
                      className={`workshop-tab ${tab === tb.id ? 'is-active' : ''}`}
                      onClick={() => { sounds.click(); setTab(tb.id); }}
                    >
                      <Ic size={13} />
                      {tb.fa}
                    </button>
                  );
                })}
              </div>
              <span className="workshop-tip"><Sparkles size={12} /> روی لایه‌های برش‌خورده بزن</span>
            </div>
          </section>

          <aside className="lab-side workshop-side" aria-label="اطلاعات جسم و لایه‌ها">
            <div className="workshop-head">
              <span className="workshop-head__orb" style={{ '--bc': body.color, '--bc2': body.color2 }} aria-hidden="true" />
              <div>
                <h3 style={{ color: body.color }}>{body.fa} <small>{body.en}</small></h3>
                <span className="workshop-tagline">{body.tagline}</span>
              </div>
            </div>
            <p>{body.summary}</p>

            {tab === 'layers' && (
              <>
                <div className={`workshop-layer-card ${selectedLayer.id === selectedLayerId ? 'is-active' : ''}`} style={{ '--lc': selectedLayer.color }}>
                  <div className="workshop-layer-card__head">
                    <span className="workshop-layer-card__dot" />
                    <div>
                      <strong>{selectedLayer.fa}</strong>
                      <small>{selectedLayer.en}</small>
                    </div>
                    {discovered.has(`${body.id}:${selectedLayer.id}`) && (
                      <span className="workshop-layer-card__seen"><CheckCircle2 size={12} /> کشف شد</span>
                    )}
                  </div>
                  <p>{selectedLayer.desc}</p>
                  <div className="lab-note gold"><Star size={12} /> {selectedLayer.fact}</div>
                </div>

                <div>
                  <span className="lab-kicker"><Layers size={12} /> لایه‌ها از بیرون به درون</span>
                  <div className="workshop-layers" role="list">
                    {body.layers.map((l, i) => {
                      const active = l.id === selectedLayer.id;
                      const seen = discovered.has(`${body.id}:${l.id}`);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          role="listitem"
                          className={`workshop-layer ${active ? 'is-active' : ''}`}
                          onClick={() => pickLayer(l.id)}
                          aria-pressed={active}
                        >
                          <span className="workshop-layer__num">{toFa(i + 1)}</span>
                          <span className="workshop-layer__swatch" style={{ background: l.color }} />
                          <span className="workshop-layer__name">{l.fa}<small>{l.en}</small></span>
                          {seen ? <CheckCircle2 size={14} className="workshop-layer__check" /> : <span className="workshop-layer__new">جدید</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {tab === 'conditions' && (
              <>
                <div>
                  <span className="lab-kicker"><Wind size={12} /> جو و شرایط محیطی</span>
                  <div className="lab-grid workshop-atmo-grid">
                    {body.atmosphere.map(([k, v]) => (
                      <div key={k} className="lab-stat workshop-atmo-stat">
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="lab-kicker"><Star size={12} /> آمار کلی</span>
                  <div className="lab-grid">
                    {body.stats.map(([k, v]) => (
                      <div key={k} className="lab-stat">
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'features' && (
              <>
                <div>
                  <span className="lab-kicker"><Sparkles size={12} /> عوارض و پدیده‌های مهم</span>
                  <div className="workshop-features">
                    {body.features.map((f) => (
                      <article key={f.fa} className="workshop-feature">
                        <strong>{f.fa}</strong>
                        <p>{f.desc}</p>
                      </article>
                    ))}
                  </div>
                </div>
                <ul className="lab-facts">
                  {body.facts.map((f) => (
                    <li key={f}><Star size={11} /> <span>{f}</span></li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <WorkshopStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <WorkshopHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش کارگاه منظومه شمسی" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش کارگاه منظومه شمسی</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ لایه‌ها، جو و عوارض خورشید، ماه و سیارات را بسنج و رکورد بگیر.</p>
          <MiniQuiz gameId="workshop" mode="default" questions={quizQuestions} title="چالش کارگاه" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
