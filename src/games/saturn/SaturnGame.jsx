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
  Heart,
  Info,
  Navigation,
  Orbit,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SATURN_FACTS, createSaturnScene } from './saturnScene.js';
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

const MAX_CHAIN = 8;
const clampNum = (v, a, b) => Math.max(a, Math.min(b, v));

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
function SaturnStartModal({ onStart, onExit }) {
  const best = getBest('saturn', 'endless');
  return (
    <Modal label="شروع بازی بال‌های کیوان" hideClose wide>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">بال‌های کیوان</h2>
      <p className="modal-sub">
        پروازی <b>بی‌پایان و آزاد</b> در حلقه‌های کیوان! سفینه را هر جا که بخواهی ببر: از بالای حلقه‌های یخی و شکاف کاسینی
        بگذر، تا نزدیکی سیاره پایین برو یا در آسمان اوج بگیر و از کنار قمرها و اجرام مهم — از میماس و انسلادوس تا تیتان،
        کاوشگر کاسینی و دنباله‌دارها — رد شو. غبار ستاره‌ای را جمع کن، از میان حلقه‌های نورانی بگذر و رکورد جاودانه بزن!
      </p>

      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Navigation size={17} /></span>
          <div><strong>پرواز آزاد و بی‌پایان</strong><small>A/D حرکت به چپ و راست در پهنهٔ حلقه‌ها، W/S اوجگرفتن و پایین‌آمدن؛ مسیر هیچ پایانی ندارد</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sparkles size={17} /></span>
          <div><strong>غبار ستاره‌ای و حلقه‌های نورانی</strong><small>هر غبار ۲۵ امتیاز × ضریب و هر حلقه ۲۵۰ امتیاز × ضریب دارد؛ ضریب با گذرهای پیاپی تا ×۸ بالا می‌رود</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Orbit size={17} /></span>
          <div><strong>گذر از کنار اجرام مهم</strong><small>از کنار قمرها، کاوشگرها و دنباله‌دارها رد شو؛ گذر نزدیک امتیاز چندبرابر و کارت علمی می‌دهد</small></div>
        </div>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Navigation size={15} />
          <span><strong>کیبورد:</strong> W / S اوج و فرود • A / D چپ و راست • Shift بوست • <b>کشیدن ماوس روی صحنه</b> دوربین را آزادانه می‌چرخاند، چرخ ماوس زوم می‌کند.</span>
        </li>
        <li>
          <Gauge size={15} />
          <span><strong>موبایل:</strong> اهرمک مجازی گوشهٔ پایین-چپ برای حرکت، دکمهٔ «بوست» پایین-راست و کشیدن انگشت روی صحنه برای چرخاندن دوربین.</span>
        </li>
        <li>
          <Shield size={15} />
          <span><strong>سه سپر:</strong> از شهاب‌سنگ‌ها جا خالی بده؛ با تمام‌شدن سپرها سفر به پایان می‌رسد.</span>
        </li>
        <li>
          <BookOpen size={15} />
          <span><strong>دانشنامهٔ کیوان:</strong> با دکمهٔ کتاب در نوار بالا، نکته‌های علمی کامل حلقه‌ها، قمرها، جو و کاوش‌های کیوان را بخوان؛ هر جرم مهم در گذر هم کارت علمی جداگانه دارد.</span>
        </li>
      </ul>

      {best > 0 && (
        <div className="rv-start-best"><Trophy size={14} /> بهترین رکورد شما: <b>{toFa(best)}</b></div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Rocket size={18} />
          شروع پرواز بی‌پایان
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
   دانشنامهٔ کیوان
============================================================ */
function SaturnEncyclopediaModal({ onClose }) {
  return (
    <Modal label="دانشنامهٔ کیوان" onClose={onClose} wide>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">دانشنامهٔ کیوان</h2>
      <p className="modal-sub">
        {toFa(SATURN_FACTS.length)} نکتهٔ علمی دربارهٔ حلقه‌ها، قمرها، جو و کاوش‌های کیوان؛ هر جرم مهمی که در سفر از کنارش بگذری
        کارت علمی خودش را دارد و این‌ها دانستنی‌های کامل‌تر مجموعهٔ کیوان‌اند.
      </p>
      <ol className="st-encyclopedia">
        {SATURN_FACTS.map((f, i) => (
          <li key={f}><span>{toFa(i + 1)}</span><p>{f}</p></li>
        ))}
      </ol>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>بستن دانشنامه</button>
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
        سفینه در مداری بی‌پایان دور کیوان پرواز می‌کند و تو می‌توانی در سراسر پهنهٔ حلقه‌ها آزادانه جابه‌جا شوی:
        از روی حلقه‌های یخی و شکاف کاسینی بگذری، تا نزدیکی سیاره پایین بروی یا در ارتفاع اوج بگیری.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Target size={14} /> امتیاز و ضریب</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>غبار ستاره‌ای:</strong> هر مهره ۲۵ امتیاز × ضریب فعلی می‌دهد و کمی انرژی بوست را پر می‌کند.</span></li>
            <li><span><strong>حلقهٔ نورانی:</strong> از میان حلقه رد شو: ۲۵۰ امتیاز × ضریب، یک پله ضریب بیشتر و انرژی تازه.</span></li>
            <li><span><strong>گذر از کنار جرم مهم:</strong> با نزدیک‌شدن به قمرها، کاوشگرها و دنباله‌دارها ۳۵۰ امتیاز × ضریب و با گذر بسیار نزدیک ۷۰۰ امتیاز × ضریب می‌گیری و کارت علمی‌اش را می‌بینی.</span></li>
            <li><span><strong>ضریب پیوسته:</strong> هر گذر موفق در کمتر از ۴ ثانیه، ضریب را یکی بالا می‌برد (تا ×۸)؛ برخورد با شهاب‌سنگ ضریب را صفر می‌کند.</span></li>
            <li><span><strong>شهاب‌سنگ:</strong> برخورد یک سپر کم می‌کند. سه سپر داری و سفر تا بی‌نهایت ادامه دارد.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>حرکت:</strong> A / D یا ← / → برای حرکت به سمت داخل/بیرون و چپ/راست؛ W / S یا ↑ / ↓ برای اوجگرفتن و پایین‌آمدن.</span></li>
            <li><span><strong>دوربین آزاد:</strong> روی صحنه بکش تا دوربین را ۳۶۰ درجه بچرخانی و کیوان و حلقه‌ها را از هر زاویه ببینی؛ چرخ ماوس زوم می‌کند.</span></li>
            <li><span><strong>بوست:</strong> Shift (یا دکمهٔ بوست) سرعت را از ۳۶ به ۶۴ می‌رساند و انرژی مصرف می‌کند؛ با زمان و جمع‌کردن غبار و حلقه‌ها پر می‌شود.</span></li>
            <li><span><strong>موبایل:</strong> اهرمک لمسی پایین-چپ، دکمهٔ بوست پایین-راست و کشیدن انگشت روی صحنه برای چرخاندن دوربین.</span></li>
            <li><span><strong>در پیش رو:</strong> نشانگر وسط صحنه به نزدیک‌ترین جرم مهم یا حلقهٔ نورانی اشاره می‌کند؛ فاصله‌اش را روی آن می‌بینی.</span></li>
            <li><span><strong>دانشنامه:</strong> دکمهٔ کتاب در نوار بالا همهٔ نکته‌های علمی کیوان را یک‌جا نشان می‌دهد؛ کارت هر جرم مهم پس از گذر، جزئیات بیشتری از همان جرم می‌آورد.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sun size={14} /> چرا شب و روز مداری داریم؟</h4>
      <p className="s-help-text">
        برخلاف ماه یا زمین، در فضا «شب» به معنای غروب خورشید وجود ندارد؛ خورشید همیشه می‌تابد.
        اما وقتی سفینه در مدارش پشت کیوان قرار می‌گیرد، سیاره جلوی نور خورشید را می‌گیرد و سفینه وارد
        <strong> سایهٔ کیوان</strong> می‌شود؛ همان چیزی که در بازی «شب کیوان» می‌بینیم. در این لحظه چراغ‌های سفینه و
        شعلهٔ موتورها تنها منبع نورند و ستاره‌ها درخشان‌تر دیده می‌شوند. حلقه‌های کیوان هم از میلیاردها تکه یخ و سنگ
        به ضخامت تنها چند ده متر ساخته شده‌اند و قطرشان به حدود ۲۸۰ هزار کیلومتر می‌رسد؛ شکاف کاسینی بزرگ‌ترین فاصله میان حلقه‌های اصلی است.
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
function SaturnEndModal({ stats, onRestart, onExit }) {
  const { score, stars, isRecord, best, elapsed, distance, landmarks, gates, orbs, maxChain } = stats;
  const rank = stars === 3 ? 'کاوشگرِ افسانه‌ای حلقه‌ها' : stars === 2 ? 'خلبانِ کهنه‌کار کیوان' : 'مسافرِ تازه‌کار مدار';
  const message =
    stars === 3
      ? 'پروازی بی‌نقص در دل حلقه‌ها و میان قمرهای کیوان! سپرهایت را نگه داشتی و رکوردی درخشان به جا گذاشتی.'
      : stars === 2
        ? 'سفر زیبایی بود! برای سه‌ستاره‌شدن باید غبارها و حلقه‌های بیشتری را درو کنی و ضریب را بالا نگه داری.'
        : 'اولین گشتت در حلقه‌های کیوان بود؛ بار دیگر با دقت بیشتر از کنار قمرها بگذر و غبار بیشتری جمع کن!';
  return (
    <>
      <Modal label="نتیجه پرواز" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید در سفر بی‌پایان!</span>}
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
            <span className="stat-box__num cyan">{toFa(Math.round(distance))} م</span>
            <span className="stat-box__lbl">مسافت طی‌شده</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num gold">{toFa(landmarks)}</span>
            <span className="stat-box__lbl">جرم مهم در گذر</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">×{toFa(maxChain)}</span>
            <span className="stat-box__lbl">بیشترین ضریب</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد سفر بی‌پایان: <b>{toFa(Math.max(best, score))}</b></span>
            <span className="chip cyan"><Sparkles size={12} /> غبار ستاره‌ای: <b>{toFa(orbs)}</b></span>
            <span className="chip"><Target size={12} /> حلقه‌های نورانی: <b>{toFa(gates)}</b></span>
            <span className="chip"><Clock size={12} /> زمان سفر: <b>{formatClock(elapsed)}</b></span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            پرواز دوباره
          </button>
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
  const [snap, setSnap] = useState({
    speed: 36,
    energy: 1,
    boosting: false,
    dayK: 1,
    dayPhase: 0,
    shields: 3,
    chain: 1,
    comboTimer: 0,
    score: 0,
    distance: 0,
    orbsTaken: 0,
    gatesPassed: 0,
    landmarksPassed: 0,
    maxChain: 1,
    invuln: 0,
    target: null,
  });
  const [scorePopups, setScorePopups] = useState([]);
  const [elapsed, setElapsed] = useState(0);
  const [landmarkCard, setLandmarkCard] = useState(null);
  const [lmExpanded, setLmExpanded] = useState(false);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [encyclopediaOpen, setEncyclopediaOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);

  const snapRef = useRef(snap);
  snapRef.current = snap;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const lmTimerRef = useRef(null);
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
    const tm = setTimeout(() => setScorePopups((p) => p.filter((q) => q.id !== id)), 1050);
    popupTimers.current.push(tm);
  }, []);

  const endMission = useCallback(
    (reason, payload) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const cur = snapRef.current;
      const score = Math.max(0, Math.round(payload?.score ?? cur.score));
      const distance = payload?.s ?? cur.distance;
      const stars = score >= 12000 ? 3 : score >= 6000 ? 2 : 1;
      const { best, isRecord } = submitBest('saturn', 'endless', score);
      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setInput({ lateral: 0, vertical: 0, boost: false });
      controlsRef.current = { left: false, right: false, up: false, down: false, boost: false, jx: 0, jy: 0 };
      setEndStats({
        score,
        stars,
        best,
        isRecord,
        distance,
        landmarks: cur.landmarksPassed,
        gates: cur.gatesPassed,
        orbs: cur.orbsTaken,
        maxChain: cur.maxChain,
        elapsed: Math.max(1, Math.round(elapsedRef.current)),
        reason,
      });
      setPhase('ended');
      clearTimeout(lmTimerRef.current);
      setLandmarkCard(null);
      sounds.wrong();
      if (isRecord) setTimeout(() => sounds.record(), 900);
    },
    []
  );

  cbRef.current = {
    onOrb: ({ gained, chain }) => {
      addPopup(`+${toFa(gained)}${chain > 1 ? ` ×${toFa(chain)}` : ''}`, 'cyan');
    },
    onGate: ({ passed, chain, gained }) => {
      if (passed) {
        addPopup(`+${toFa(gained)}  ×${toFa(chain)}`, 'gold');
        if (chain >= 4) sounds.starSparkle();
      }
    },
    onLandmark: ({ name, sub, fact, facts, bonus, near }) => {
      addPopup(`${near ? 'گذر نزدیک' : 'گذر'} +${toFa(bonus)}`, 'gold');
      sounds.starSparkle();
      setLandmarkCard({ name, sub, fact, facts: facts || [], bonus, near });
      setLmExpanded(false);
      clearTimeout(lmTimerRef.current);
      lmTimerRef.current = setTimeout(() => setLandmarkCard(null), 10500);
    },
    onHit: ({ shieldsLeft }) => {
      showToast(`برخورد با شهاب‌سنگ! ${toFa(shieldsLeft)} سپر باقی مانده`, 'error', 2000);
    },
    onDestroyed: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('destroyed', payload);
      }, 650);
    },
    onTick: (dt) => {
      elapsedRef.current += dt;
      setElapsed((prev) => (Math.floor(prev) !== Math.floor(elapsedRef.current) ? elapsedRef.current : prev));
    },
    onSnapshot: (s) => {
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
        onOrb: (d) => cbRef.current.onOrb(d),
        onGate: (d) => cbRef.current.onGate(d),
        onLandmark: (d) => cbRef.current.onLandmark(d),
        onHit: (d) => cbRef.current.onHit(d),
        onDestroyed: (d) => cbRef.current.onDestroyed(d),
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
      clearTimeout(lmTimerRef.current);
      popupTimers.current.forEach((t) => clearTimeout(t));
    },
    []
  );

  /* ---------- شروع پرواز ---------- */
  const startMission = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('cosmos', { volume: 0.85 });
    elapsedRef.current = 0;
    endedRef.current = false;
    controlsRef.current = { left: false, right: false, up: false, down: false, boost: false, jx: 0, jy: 0 };
    setElapsed(0);
    setScorePopups([]);
    setEndStats(null);
    setLandmarkCard(null);
    clearTimeout(lmTimerRef.current);
    setPhase('playing');
    const api = apiRef.current;
    if (api) {
      api.setInput({ lateral: 0, vertical: 0, boost: false });
      api.startMission({ seed: Math.floor(Math.random() * 90000) + 17 });
    }
    showToast('سفر بی‌پایان آغاز شد — به سوی قمرها و حلقه‌های کیوان!', 'info', 2600);
  }, [showToast]);

  /* ---------- کیبورد ---------- */
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const keyOf = (code) => {
      if (code === 'KeyA' || code === 'ArrowLeft') return 'left';
      if (code === 'KeyD' || code === 'ArrowRight') return 'right';
      if (code === 'KeyW' || code === 'ArrowUp') return 'up';
      if (code === 'KeyS' || code === 'ArrowDown') return 'down';
      if (code === 'ShiftLeft' || code === 'ShiftRight') return 'boost';
      return null;
    };
    const down = (e) => {
      const k = keyOf(e.code);
      if (!k) return;
      e.preventDefault();
      if (!controlsRef.current[k]) {
        controlsRef.current[k] = true;
        applyInput();
      }
    };
    const up = (e) => {
      const k = keyOf(e.code);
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

  const setKeyHold = useCallback(
    (key, val) => {
      if (phaseRef.current !== 'playing') return;
      controlsRef.current[key] = val;
      applyInput();
    },
    [applyInput]
  );

  const onJoyChange = useCallback(
    (x, y) => {
      controlsRef.current.jx = x;
      controlsRef.current.jy = y;
      applyInput();
    },
    [applyInput]
  );

  const chain = snap.chain;
  const target = snap.target;

  return (
    <div className="app-root saturn-root">
      <TopBar
        title="بال‌های کیوان"
        icon={<Orbit size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد پرواز" onClick={startMission} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="دانشنامهٔ کیوان" onClick={() => { sounds.click(); setEncyclopediaOpen(true); }}>
              <BookOpen size={17} />
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(snap.score)} />
            <StatChip tone={snap.shields <= 1 ? 'bad' : ''} icon={<Shield size={13} />} label="سپر" value={toFa(snap.shields)} />
            {chain > 1 && <StatChip tone="gold" icon={<Flame size={13} />} label="ضریب" value={`×${toFa(chain)}`} />}
            <StatChip tone="cyan" icon={<Navigation size={13} />} label="مسافت" value={`${toFa(Math.round(snap.distance))} م`} />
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
              <span>در حال نزدیک‌شدن به حلقه‌های کیوان…</span>
            </div>
          )}
        </div>

        {/* نشانگر جرم/حلقهٔ بعدی */}
        {phase === 'playing' && target && (
          <div
            className="st-next"
            style={{
              transform: `translate(-50%, -50%) translate(${clampNum(target.dx * 6.2, -130, 130)}px, ${clampNum(-target.dy * 6.2, -95, 95)}px)`,
              opacity: target.dist < 24 ? 0.45 : 0.94,
            }}
            aria-hidden="true"
          >
            <Crosshair size={20} />
            <span>
              {target.kind === 'landmark' ? target.name : target.kind === 'gate' ? 'حلقهٔ نورانی' : 'غبار ستاره‌ای'}
              {' • '}
              {toFa(Math.max(0, Math.round(target.dist)))} م
            </span>
          </div>
        )}

        {/* جهش امتیاز */}
        {phase === 'playing' && scorePopups.length > 0 && (
          <div className="st-pops" aria-hidden="true">
            {scorePopups.map((p) => (
              <span key={p.id} className={`st-pop st-pop--${p.tone}`}>{p.text}</span>
            ))}
          </div>
        )}

        {/* کارت جرم مهم در گذر */}
        {phase === 'playing' && landmarkCard && (
          <div className={`st-lm panel ${lmExpanded ? 'is-expanded' : ''}`} role="status">
            <button
              type="button"
              className="st-lm__close"
              aria-label="بستن کارت جرم مهم"
              onClick={() => {
                clearTimeout(lmTimerRef.current);
                setLandmarkCard(null);
              }}
            >
              ×
            </button>
            <div className="st-lm__kicker">
              <Orbit size={13} /> {landmarkCard.near ? 'گذر بسیار نزدیک از کنار' : 'گذر از کنار'}
              <span className="st-lm__bonus">+{toFa(landmarkCard.bonus)}</span>
            </div>
            <h3 className="st-lm__title">{landmarkCard.name}</h3>
            <div className="st-lm__sub">{landmarkCard.sub}</div>
            <p className="st-lm__fact">{landmarkCard.fact}</p>
            {landmarkCard.facts && landmarkCard.facts.length > 0 && (
              <>
                <button
                  type="button"
                  className="st-lm__morebtn"
                  onClick={() => setLmExpanded((v) => !v)}
                  aria-expanded={lmExpanded}
                >
                  {lmExpanded ? 'بستن نکته‌های بیشتر' : `نکته‌های بیشتر (${toFa(landmarkCard.facts.length)})`}
                </button>
                <ul className="st-lm__facts">
                  {landmarkCard.facts.map((line) => (
                    <li key={line}><Sparkles size={11} /> <span>{line}</span></li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {/* سرعت‌سنج و انرژی بوست */}
        {phase === 'playing' && (
          <div className="rv-speedo panel">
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
          <div className="rv-keys st-keys">
            <span><kbd>W</kbd><kbd>S</kbd> اوج/فرود</span>
            <span><kbd>A</kbd><kbd>D</kbd> چپ/راست</span>
            <span><kbd>کشیدن ماوس</kbd> دوربین آزاد</span>
            <span><kbd>Shift</kbd> بوست</span>
          </div>
        )}

        {/* اهرمک مجازی */}
        {phase === 'playing' && touchUI && (
          <>
            <Joystick onChange={onJoyChange} />
            <button
              type="button"
              className="st-boostbtn"
              aria-label="بوست"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.classList.add('is-down');
                setKeyHold('boost', true);
              }}
              onPointerUp={(e) => {
                e.currentTarget.classList.remove('is-down');
                setKeyHold('boost', false);
              }}
              onPointerCancel={(e) => {
                e.currentTarget.classList.remove('is-down');
                setKeyHold('boost', false);
              }}
              onLostPointerCapture={(e) => {
                e.currentTarget.classList.remove('is-down');
                setKeyHold('boost', false);
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              <Zap size={20} />
              <span>بوست</span>
            </button>
          </>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && <SaturnStartModal onStart={startMission} onExit={onExit} />}
      {phase === 'ended' && endStats && <SaturnEndModal stats={endStats} onRestart={startMission} onExit={onExit} />}
      {helpOpen && <SaturnHelpModal onClose={() => setHelpOpen(false)} />}
      {encyclopediaOpen && <SaturnEncyclopediaModal onClose={() => setEncyclopediaOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
