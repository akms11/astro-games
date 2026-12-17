import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock,
  Crosshair,
  Flame,
  Gauge,
  Info,
  Navigation,
  Orbit,
  Rocket,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { createSaturnScene } from './saturnScene.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, toFa } from '../../utils/format.js';
import {
  Confetti,
  IconButton,
  Modal,
  StarRating,
  StatChip,
  Toast,
  TopBar,
} from '../../components/ui.jsx';

const MODES = {
  short: {
    id: 'short',
    name: 'گشت کوتاه',
    goal: 1800,
    laps: '≈ ۲ دور دور کیوان',
    desc: 'یک پرواز سریع دور کیوان؛ مناسب آشنایی با دروازه‌ها و ضریب امتیاز.',
  },
  long: {
    id: 'long',
    name: 'گشت کامل',
    goal: 3600,
    laps: '≈ ۴ دور دور کیوان',
    desc: 'سفر طولانی‌تر؛ روز و شب کیوان را چند بار تجربه می‌کنی و رکورد بزرگ‌تری می‌زنی.',
  },
};
const MODE_LIST = Object.values(MODES);
const MAX_CHAIN = 8;

function OrbitDial({ phase }) {
  const a = phase * Math.PI * 2;
  const isDay = Math.cos(a) > 0;
  const x = 13 + Math.cos(a) * 7.6;
  const y = 13 - Math.sin(a) * 7.6;
  return (
    <svg className="rv-dial" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <defs>
        <radialGradient id="st-dial-g" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor={isDay ? '#ffe6a8' : '#2a3a78'} />
          <stop offset="100%" stopColor={isDay ? '#b97f3a' : '#0a1230'} />
        </radialGradient>
      </defs>
      <circle cx="13" cy="13" r="12" fill={isDay ? '#16264e' : '#050818'} stroke="rgba(150,178,255,.4)" strokeWidth="1" />
      <circle cx="13" cy="13" r="4.6" fill="url(#st-dial-g)" stroke="rgba(255,225,170,.55)" strokeWidth="0.8" />
      <ellipse cx="13" cy="13" rx="9.5" ry="3" fill="none" stroke="rgba(240,222,184,.5)" strokeWidth="0.9" transform="rotate(-18 13 13)" />
      <circle cx={x} cy={y} r="2.7" fill={isDay ? '#ffd166' : '#dfe7ff'} stroke={isDay ? '#fff3c4' : '#9fb4ff'} strokeWidth="0.7" />
    </svg>
  );
}

function saturnPhaseLabel(p) {
  if (p < 0.18 || p >= 0.84) return 'روز کیوان';
  if (p < 0.3) return 'غروب حلقه‌ها';
  if (p < 0.7) return 'شب کیوان';
  return 'طلوع خورشید';
}

/* ============================================================
   مودال شروع
============================================================ */
function SaturnStartModal({ startMode, setStartMode, onStart, onExit }) {
  return (
    <Modal label="شروع بازی بال‌های کیوان" hideClose wide>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">بال‌های کیوان</h2>
      <p className="modal-sub">
        سکان سفینهٔ فضایی را در دست بگیر و در مداری دور کیوان پرواز کن: از میان دروازه‌های نورانی رد شو،
        غبار ستاره‌ای را جمع کن و از شهاب‌سنگ‌ها جا خالی بده. هر دروازه‌ای که رد کنی ضریب امتیازت یکی بالا می‌رود
        و با هر برخورد یا دروازهٔ از دست رفته صفر می‌شود. هنگام چرخش دور کیوان، از روزِ روشن به شبِ سایهٔ سیاره می‌رسی!
      </p>

      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Target size={17} /></span>
          <div><strong>دروازه‌های نورانی</strong><small>از مرکز حلقه رد شو: ۱۰۰ امتیاز × ضریب؛ هر دروازه ضریب را تا ×۸ بالا می‌برد</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sparkles size={17} /></span>
          <div><strong>غبار ستاره‌ای</strong><small>مهره‌های طلایی پیش از هر دروازه‌اند؛ هر کدام ۲۰ امتیاز × ضریب دارند</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Shield size={17} /></span>
          <div><strong>سه سپر انرژی</strong><small>با شهاب‌سنگ‌ها برخورد نکن؛ با تمام‌شدن سپرها مأموریت پایان می‌یابد</small></div>
        </div>
      </div>

      <p className="m-diff-lbl">طول مأموریت را انتخاب کن:</p>
      <div className="mode-grid st-mode-grid">
        {MODE_LIST.map((m) => {
          const best = getBest('saturn', m.id);
          return (
            <button
              key={m.id}
              type="button"
              className={`mode-card ${startMode === m.id ? 'selected' : ''}`}
              onClick={() => { sounds.click(); setStartMode(m.id); }}
              aria-pressed={startMode === m.id}
            >
              <div className="mode-card__top">
                <span className="mode-card__title"><Orbit size={15} /> {m.name}</span>
                <span className="mode-card__check"><CheckCircle2 size={13} /></span>
              </div>
              <span className="mode-card__desc">{m.desc}</span>
              <div className="mode-card__meta">
                <span className="chip">{m.laps}</span>
                {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
              </div>
            </button>
          );
        })}
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Navigation size={15} />
          <span><strong>کیبورد:</strong> کلیدهای W A S D یا جهت‌نماها برای فرمان چپ/راست و بالا/پایین • Shift برای بوست</span>
        </li>
        <li>
          <Gauge size={15} />
          <span><strong>موبایل:</strong> اهرمک مجازی گوشهٔ پایین-چپ برای فرمان و دکمهٔ «بوست» گوشهٔ پایین-راست.</span>
        </li>
        <li>
          <Sun size={15} />
          <span><strong>روز و شب:</strong> وقتی پشت کیوان می‌رسی وارد سایهٔ سیاره می‌شوی؛ شبِ مداری با ستاره‌ها و شعله‌های سفینه!</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(startMode)}>
          <Rocket size={18} />
          شروع پرواز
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

/* ============================================================
   مودال راهنما
============================================================ */
function SaturnHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای بال‌های کیوان</h2>
      <p className="modal-sub">
        سفینهٔ شما در مداری بالای حلقه‌های کیوان پرواز می‌کند. مسیر مداری شما را دور کیوان می‌برد و
        دروازه‌ها، غبار ستاره‌ای و شهاب‌سنگ‌ها در طول مسیر چیده شده‌اند.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Target size={14} /> امتیاز و ضریب</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>دروازه:</strong> عبور از داخل حلقه (نه از لبه‌ها) ۱۰۰ امتیاز ضربدر ضریب فعلی می‌دهد و ضریب را یکی بالا می‌برد (تا ×۸).</span></li>
            <li><span><strong>دروازهٔ از دست رفته:</strong> ضریب به ×۱ برمی‌گردد اما سپری کم نمی‌شود.</span></li>
            <li><span><strong>غبار ستاره‌ای:</strong> هر مهره ۲۰ امتیاز × ضریب فعلی دارد؛ مسیر مهره‌ها به سمت مرکز دروازهٔ بعدی خم می‌شود.</span></li>
            <li><span><strong>شهاب‌سنگ:</strong> برخورد، یک سپر کم می‌کند و ضریب را صفر می‌کند. سه سپر داری.</span></li>
            <li><span><strong>جایزهٔ پایان:</strong> با رسیدن به پایان مسیر، به ازای هر سپر باقی‌مانده ۱۵۰ امتیاز می‌گیری.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>حرکت:</strong> W / ↑ بالا، S / ↓ پایین، A / ← چپ، D / → راست (یا اهرمک لمسی).</span></li>
            <li><span><strong>بوست:</strong> Shift (یا دکمهٔ بوست) سرعت را از ۳۴ به ۵۵ می‌رساند و انرژی را مصرف می‌کند؛ با گذر زمان و عبور از دروازه‌ها دوباره پر می‌شود.</span></li>
            <li><span><strong>سفینه:</strong> به‌طور خودکار به سمت جلو پرواز می‌کند؛ فقط باید میان دروازه‌ها و شهاب‌سنگ‌ها مسیر را تنظیم کنی.</span></li>
            <li><span><strong>موبایل:</strong> اهرمک را در هر جهت بکش؛ رهایش که کنی سفینه به مسیر مستقیم برمی‌گردد.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sun size={14} /> چرا شب و روز مداری داریم؟</h4>
      <p className="s-help-text">
        برخلاف ماه یا زمین، در فضا «شب» به معنای غروب خورشید وجود ندارد؛ خورشید همیشه می‌تابد.
        اما وقتی سفینه در مدارش پشت کیوان قرار می‌گیرد، سیاره جلوی نور خورشید را می‌گیرد و سفینه وارد
        <strong> سایهٔ کیوان</strong> می‌شود؛ همان چیزی که در بازی «شب کیوان» می‌بینیم. در این لحظه چراغ‌های سفینه و
        شعلهٔ موتورها تنها منبع نورند و ستاره‌ها درخشان‌تر دیده می‌شوند. حلقه‌های کیوان هم از میلیاردها تکه یخ و سنگ
        به ضخامت تنها چند ده متر ساخته شده‌اند و قطرشان به حدود ۲۸۰ هزار کیلومتر می‌رسد.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال پایان
============================================================ */
function SaturnEndModal({ stats, mode, onRestart, onChangeMode, onExit }) {
  const { score, shieldsLost, missed, gatesPassed, gatesTotal, orbsTaken, orbsTotal, bestChain, elapsed, bonus, isRecord, best, stars, reason } = stats;
  const rank = stars === 3 ? 'خلبانِ افسانه‌ای حلقه‌ها' : stars === 2 ? 'سکان‌دارِ ماهر کیوان' : 'خلبانِ تازه‌کار مدار';
  const message =
    reason !== 'goal'
      ? 'سپرهای سفینه تمام شد و مأموریت ناتمام ماند؛ با کمی تمرین روی جا خالی‌دادن از شهاب‌سنگ‌ها دوباره پرواز کن!'
      : stars === 3
        ? 'بی‌آسیب از میان همهٔ دروازه‌ها گذشتی و ضریب را بالا نگه داشتی؛ یک خلبان واقعی مداری!'
        : stars === 2
          ? 'پرواز خوبی بود! با کمی دقت بیشتر در جا خالی‌دادن و گرفتن دروازه‌ها، سه‌ستاره می‌شوی.'
          : 'به پایان مسیر رسیدی؛ یک بار دیگر با تمرکز روی دروازه‌ها و غبار ستاره‌ای رکورد بهتری بزن!';
  return (
    <>
      <Modal label="نتیجه پرواز" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید در {MODES[mode].name}!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="stat-grid rv-end-stats">
          <div className="stat-box">
            <span className="stat-box__num">{toFa(score)}</span>
            <span className="stat-box__lbl">امتیاز کل</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num cyan">{toFa(gatesPassed)} از {toFa(gatesTotal)}</span>
            <span className="stat-box__lbl">دروازه‌های عبوری</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">×{toFa(bestChain)}</span>
            <span className="stat-box__lbl">بیشترین ضریب</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num coral">{formatClock(elapsed)}</span>
            <span className="stat-box__lbl">زمان پرواز</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد {MODES[mode].name}: <b>{toFa(Math.max(best, score))}</b></span>
            <span className="chip cyan"><Sparkles size={12} /> غبار ستاره‌ای: <b>{toFa(orbsTaken)}/{toFa(orbsTotal)}</b></span>
            <span className="chip"><Shield size={12} /> سپر از دست رفته: <b>{toFa(shieldsLost)}</b></span>
            <span className="chip"><Target size={12} /> دروازهٔ از دست رفته: <b>{toFa(missed)}</b></span>
            {bonus > 0 && <span className="chip ok"><CheckCircle2 size={12} /> جایزهٔ سپرهای باقی‌مانده: <b>+{toFa(bonus)}</b></span>}
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            پرواز دوباره
          </button>
          <button type="button" className="btn btn-ghost" onClick={onChangeMode}>تغییر طول گشت</button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={60} /></div>
    </>
  );
}

/* ============================================================
   اهرمک مجازی (موبایل)
============================================================ */
function Joystick({ onChange }) {
  const padRef = useRef(null);
  const activeId = useRef(null);
  const [thumb, setThumb] = useState({ x: 0, y: 0, active: false });

  const update = (e) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const max = rect.width / 2 - 16;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setThumb({ x: dx, y: dy, active: true });
    onChange(dx / max, -dy / max);
  };

  const end = () => {
    activeId.current = null;
    setThumb({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div
      ref={padRef}
      className="st-joy"
      role="application"
      aria-label="اهرمک فرمان"
      onPointerDown={(e) => {
        e.preventDefault();
        activeId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* بی‌صدا */
        }
        update(e);
      }}
      onPointerMove={(e) => {
        if (activeId.current !== e.pointerId) return;
        update(e);
      }}
      onPointerUp={(e) => {
        if (activeId.current === e.pointerId) end();
      }}
      onPointerCancel={(e) => {
        if (activeId.current === e.pointerId) end();
      }}
    >
      <span className="st-joy__ring" aria-hidden="true" />
      <span
        className={`st-joy__thumb ${thumb.active ? 'is-active' : ''}`}
        style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }}
        aria-hidden="true"
      />
    </div>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function SaturnGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});

  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [mode, setMode] = useState('short');
  const [startMode, setStartMode] = useState('short');
  const [score, setScore] = useState(0);
  const [scorePopups, setScorePopups] = useState([]);
  const [elapsed, setElapsed] = useState(0);
  const [hitTick, setHitTick] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);
  const [snap, setSnap] = useState({
    speed: 34,
    energy: 1,
    boosting: false,
    dayK: 1,
    dayPhase: 0,
    progress: 0,
    gatesPassed: 0,
    gatesTotal: 0,
    gatesMissed: 0,
    orbsTaken: 0,
    orbsTotal: 0,
    shields: 3,
    chain: 1,
    invuln: 0,
    nextGate: null,
  });

  const scoreRef = useRef(0);
  const shieldsRef = useRef(3);
  const bestChainRef = useRef(1);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const toastTimerRef = useRef(null);
  const controlsRef = useRef({ left: false, right: false, up: false, down: false, boost: false, jx: 0, jy: 0 });

  const showToast = useCallback((message, type = 'info', dur = 2200) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);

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

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      setTouchUI(coarse || window.innerWidth < 760);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const applyInput = useCallback(() => {
    const c = controlsRef.current;
    const lateral = clampNum((c.right ? 1 : 0) - (c.left ? 1 : 0) + c.jx, -1, 1);
    const vertical = clampNum((c.up ? 1 : 0) - (c.down ? 1 : 0) + c.jy, -1, 1);
    apiRef.current?.setInput({ lateral, vertical, boost: c.boost });
  }, []);

  const addPopup = useCallback((text, tone = 'gold') => {
    const id = ++popupIdRef.current;
    setScorePopups((p) => [...p.slice(-4), { id, text, tone }]);
    const tm = setTimeout(() => setScorePopups((p) => p.filter((q) => q.id !== id)), 950);
    popupTimers.current.push(tm);
  }, []);

  const endMission = useCallback(
    (reason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const m = modeRef.current;
      const bonus = reason === 'goal' ? shieldsRef.current * 150 : 0;
      const finalScore = scoreRef.current + bonus;
      const gatesPassed = snapRef.current.gatesPassed;
      const gatesTotal = Math.max(1, snapRef.current.gatesTotal);
      const missed = snapRef.current.gatesMissed || 0;
      const shieldsLost = 3 - shieldsRef.current;
      const stars =
        reason !== 'goal' ? 1 : shieldsLost === 0 && missed <= 2 ? 3 : shieldsLost <= 1 || missed <= Math.ceil(gatesTotal * 0.3) ? 2 : 1;
      const { best, isRecord } = submitBest('saturn', m, finalScore);
      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setInput({ lateral: 0, vertical: 0, boost: false });
      controlsRef.current = { left: false, right: false, up: false, down: false, boost: false, jx: 0, jy: 0 };
      setEndStats({
        score: finalScore,
        gatesPassed,
        gatesTotal,
        orbsTaken: snapRef.current.orbsTaken,
        orbsTotal: snapRef.current.orbsTotal,
        bestChain: bestChainRef.current,
        shieldsLost,
        missed,
        elapsed: Math.max(1, Math.round(elapsedRef.current)),
        bonus,
        isRecord,
        best,
        stars,
        reason,
      });
      setPhase('ended');
      if (reason === 'goal') sounds.missionWin();
      else sounds.wrong();
      if (isRecord) setTimeout(() => sounds.record(), 850);
    },
    []
  );

  cbRef.current = {
    onGate: ({ passed, chain, gained }) => {
      if (passed) {
        scoreRef.current += gained;
        setScore(scoreRef.current);
        if (chain > bestChainRef.current) bestChainRef.current = chain;
        addPopup(`+${toFa(gained)}  ×${toFa(chain)}`, 'gold');
        if (chain >= 4) sounds.starSparkle();
      } else {
        addPopup('دروازه از دست رفت!', 'bad');
        showToast('از میان حلقه رد نشدی؛ ضریب امتیاز صفر شد', 'error', 1800);
      }
    },
    onOrb: ({ gained, chain }) => {
      scoreRef.current += gained;
      setScore(scoreRef.current);
      addPopup(`+${toFa(gained)}${chain > 1 ? ` ×${toFa(chain)}` : ''}`, 'cyan');
    },
    onHit: ({ shieldsLeft }) => {
      shieldsRef.current = shieldsLeft;
      setHitTick((t) => t + 1);
      showToast('برخورد با شهاب‌سنگ! یک سپر کم شد', 'error', 2000);
    },
    onDestroyed: () => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('destroyed');
      }, 450);
    },
    onGoal: () => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('goal');
      }, 500);
    },
    onTick: (dt) => {
      elapsedRef.current += dt;
      setElapsed((prev) => (Math.floor(prev) !== Math.floor(elapsedRef.current) ? elapsedRef.current : prev));
    },
    onSnapshot: (s) => {
      if (s.shields > shieldsRef.current) shieldsRef.current = s.shields;
      if (s.chain > bestChainRef.current) bestChainRef.current = s.chain;
      setSnap(s);
    },
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createSaturnScene(container, {
        onGate: (d) => cbRef.current.onGate(d),
        onOrb: (d) => cbRef.current.onOrb(d),
        onHit: (d) => cbRef.current.onHit(d),
        onDestroyed: () => cbRef.current.onDestroyed(),
        onGoal: () => cbRef.current.onGoal(),
        onTick: (dt) => cbRef.current.onTick(dt),
        onSnapshot: (s) => cbRef.current.onSnapshot(s),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__saturnApi = sceneApi;
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__saturnApi;
      sceneApi.dispose();
    };
  }, []);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      popupTimers.current.forEach((t) => clearTimeout(t));
    },
    []
  );

  /* ---------- شروع مأموریت ---------- */
  const startMission = useCallback(
    (chosenMode) => {
      sounds.unlock();
      const m = chosenMode || startMode;
      setMode(m);
      scoreRef.current = 0;
      shieldsRef.current = 3;
      bestChainRef.current = 1;
      elapsedRef.current = 0;
      endedRef.current = false;
      controlsRef.current = { left: false, right: false, up: false, down: false, boost: false, jx: 0, jy: 0 };
      setScore(0);
      setElapsed(0);
      setHitTick(0);
      setScorePopups([]);
      setEndStats(null);
      setPhase('playing');
      setSnap((p) => ({ ...p, shields: 3, chain: 1, progress: 0 }));
      const api = apiRef.current;
      if (api) {
        api.setInput({ lateral: 0, vertical: 0, boost: false });
        api.startMission({ goal: MODES[m].goal, seed: Math.floor(Math.random() * 90000) + 17 });
      }
      showToast('پرواز آغاز شد — از میان دروازه‌های نورانی رد شو!', 'info', 2500);
    },
    [startMode, showToast]
  );

  /* ---------- کیبورد ---------- */
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const map = (code) => {
      if (code === 'KeyA' || code === 'ArrowLeft') return 'left';
      if (code === 'KeyD' || code === 'ArrowRight') return 'right';
      if (code === 'KeyW' || code === 'ArrowUp') return 'up';
      if (code === 'KeyS' || code === 'ArrowDown') return 'down';
      if (code === 'ShiftLeft' || code === 'ShiftRight') return 'boost';
      return null;
    };
    const down = (e) => {
      const k = map(e.code);
      if (!k) return;
      e.preventDefault();
      if (!controlsRef.current[k]) {
        controlsRef.current[k] = true;
        applyInput();
      }
    };
    const up = (e) => {
      const k = map(e.code);
      if (!k) return;
      if (controlsRef.current[k]) {
        controlsRef.current[k] = false;
        applyInput();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase, applyInput]);

  useEffect(() => {
    if (phase !== 'playing') {
      controlsRef.current = { left: false, right: false, up: false, down: false, boost: false, jx: 0, jy: 0 };
      apiRef.current?.setInput({ lateral: 0, vertical: 0, boost: false });
    }
  }, [phase]);

  const onJoystick = useCallback(
    (nx, ny) => {
      if (phaseRef.current !== 'playing') return;
      controlsRef.current.jx = nx;
      controlsRef.current.jy = ny;
      applyInput();
    },
    [applyInput]
  );

  const setBoost = useCallback(
    (v) => {
      if (phaseRef.current !== 'playing') return;
      controlsRef.current.boost = v;
      applyInput();
    },
    [applyInput]
  );

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startMission(mode);
  }, [phase, mode, startMission]);

  const handleChangeMode = useCallback(() => {
    setEndStats(null);
    setPhase('start');
  }, []);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- نمایش ---------- */
  const shieldsLeft = snap.shields;
  const chain = snap.chain;
  const lowTime = false;
  void lowTime;

  return (
    <div className="app-root saturn-root">
      <TopBar
        title="بال‌های کیوان"
        icon={<Orbit size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد پرواز" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={handleHelp}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
            <StatChip tone={chain > 1 ? 'gold' : ''} icon={<Flame size={13} />} label="ضریب" value={`×${toFa(chain)}`} />
            <StatChip
              tone={shieldsLeft <= 1 ? 'bad' : 'ok'}
              icon={shieldsLeft <= 1 ? <ShieldAlert size={13} /> : <Shield size={13} />}
              label="سپر"
              value={toFa(shieldsLeft)}
            />
            <StatChip tone="cyan" icon={<Target size={13} />} label="دروازه" value={`${toFa(snap.gatesPassed)}/${toFa(snap.gatesTotal)}`} />
            <StatChip icon={<Clock size={13} />} value={formatClock(Math.floor(elapsed))} />
            <span className={`chip st-sky-chip ${snap.dayK > 0.5 ? 'gold' : 'violet'}`} title="چرخهٔ روز و شب مداری">
              <OrbitDial phase={snap.dayPhase} />
              <span>{saturnPhaseLabel(snap.dayPhase)}</span>
            </span>
          </>
        )}
      </TopBar>

      <div className="scene-wrap saturn-scene">
        <div className="scene-container saturn-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای پرواز در حلقه‌های کیوان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال آماده‌سازی حلقه‌های کیوان…</span>
            </div>
          )}
        </div>

        {/* نوار پیشرفت مسیر */}
        {phase === 'playing' && (
          <div className="st-progress panel">
            <span className="st-progress__lbl">مسیر</span>
            <div className="st-progress__bar">
              <span className="st-progress__fill" style={{ width: `${Math.round(snap.progress * 100)}%` }} />
              <i className="st-progress__ship" style={{ left: `${Math.round(snap.progress * 100)}%` }} aria-hidden="true">
                <Navigation size={12} />
              </i>
              <i className="st-progress__flag" aria-hidden="true"><Orbit size={12} /></i>
            </div>
            <b>{toFa(Math.round(snap.progress * 100))}٪</b>
          </div>
        )}

        {/* نشانگر دروازهٔ بعدی */}
        {phase === 'playing' && snap.nextGate && (
          <div
            className="st-next"
            style={{
              transform: `translate(-50%, -50%) translate(${clampNum(snap.nextGate.dx * 7.5, -120, 120)}px, ${clampNum(-snap.nextGate.dy * 7.5, -90, 90)}px)`,
              opacity: snap.nextGate.dist < 14 ? 0.45 : 0.92,
            }}
            aria-hidden="true"
          >
            <Crosshair size={19} />
            <span>{toFa(Math.max(0, Math.round(snap.nextGate.dist)))} م</span>
          </div>
        )}

        {/* جهش امتیاز */}
        {phase === 'playing' && scorePopups.length > 0 && (
          <div className="st-pops" aria-hidden="true">
            {scorePopups.map((p) => (
              <span key={p.id} className={`rv-pop st-pop st-pop--${p.tone}`}>{p.text}</span>
            ))}
          </div>
        )}

        {/* فلاش قرمز برخورد */}
        {phase === 'playing' && hitTick > 0 && <div key={hitTick} className="st-hitflash" aria-hidden="true" />}

        {/* سرعت و انرژی بوست */}
        {phase === 'playing' && (
          <div className="rv-speedo st-speedo panel">
            <div className="rv-speedo__row">
              <span className="rv-speedo__num">{toFa(Math.round(snap.speed * 36))}</span>
              <span className="rv-speedo__unit">km/h</span>
            </div>
            <div className="rv-boost" title="انرژی بوست">
              <span className="rv-boost__fill" style={{ width: `${Math.round(snap.energy * 100)}%` }} data-boosting={snap.boosting ? '1' : '0'} />
            </div>
            <div className="rv-speedo__lbl"><Zap size={11} /> بوست</div>
          </div>
        )}

        {/* راهنمای کیبورد */}
        {phase === 'playing' && !touchUI && (
          <div className="rv-keys">
            <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> فرمان</span>
            <span><kbd>Shift</kbd> بوست</span>
            <span><Target size={12} /> از میان حلقه‌ها رد شو</span>
          </div>
        )}

        {/* کنترل‌های لمسی */}
        {phase === 'playing' && touchUI && (
          <>
            <Joystick onChange={onJoystick} />
            <button
              type="button"
              className="st-boostbtn"
              aria-label="بوست"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  /* بی‌صدا */
                }
                e.currentTarget.classList.add('is-down');
                setBoost(true);
              }}
              onPointerUp={(e) => {
                e.currentTarget.classList.remove('is-down');
                setBoost(false);
              }}
              onPointerCancel={(e) => {
                e.currentTarget.classList.remove('is-down');
                setBoost(false);
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Zap size={22} />
              <span>بوست</span>
            </button>
          </>
        )}
      </div>

      {phase === 'start' && (
        <SaturnStartModal startMode={startMode} setStartMode={setStartMode} onStart={startMission} onExit={onExit} />
      )}
      {phase === 'ended' && endStats && (
        <SaturnEndModal
          stats={endStats}
          mode={mode}
          onRestart={() => startMission(mode)}
          onChangeMode={handleChangeMode}
          onExit={onExit}
        />
      )}
      {helpOpen && <SaturnHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}

function clampNum(v, a, b) {
  return Math.max(a, Math.min(b, v));
}
