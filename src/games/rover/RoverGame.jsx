import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock,
  Flame,
  Gem,
  Info,
  Lightbulb,
  Moon,
  Navigation,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { createRoverScene, ROVER_TOTAL_CRYSTALS } from './roverScene.js';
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

const MISSION_TIME = 150;

/* ============================================================
   عقربهٔ روز/شب (گیج آسمان)
============================================================ */
function SkyDial({ dayTime }) {
  const a = dayTime * Math.PI * 2;
  const isDay = Math.sin(a) > 0;
  const x = 13 + Math.cos(a) * 7.6;
  const y = 13 - Math.sin(a) * 7.6;
  return (
    <svg className="rv-dial" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <defs>
        <linearGradient id="rv-sky-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isDay ? '#3d6fc4' : '#0a1230'} />
          <stop offset="100%" stopColor={isDay ? '#8fc2ee' : '#1b2750'} />
        </linearGradient>
      </defs>
      <circle cx="13" cy="13" r="12" fill="url(#rv-sky-g)" stroke="rgba(150,178,255,.4)" strokeWidth="1" />
      <line x1="2.5" y1="15.5" x2="23.5" y2="15.5" stroke="rgba(255,255,255,.35)" strokeWidth="1" />
      {isDay ? (
        <circle cx={x} cy={y} r="3.2" fill="#ffd166" stroke="#fff3c4" strokeWidth="0.8" />
      ) : (
        <>
          <circle cx={x} cy={y} r="3" fill="#dfe7ff" />
          <circle cx={x + 1.3} cy={y - 1} r="2.6" fill="#111a3a" />
          <circle cx="7" cy="7" r="0.7" fill="#fff" opacity="0.8" />
          <circle cx="19" cy="6" r="0.6" fill="#fff" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

function skyLabel(dayTime) {
  const t = dayTime;
  const elev = Math.sin(t * Math.PI * 2);
  if (elev > 0.32) return 'روز ماه';
  if (elev > 0.02) return t < 0.25 ? 'بامداد' : 'غروب';
  if (elev > -0.16) return t < 0.5 ? 'شفق غروب' : 'شفق طلوع';
  return 'شب ماه';
}

/* ============================================================
   مودال شروع
============================================================ */
function RoverStartModal({ onStart, onExit }) {
  const best = getBest('rover', 'default');
  return (
    <Modal label="شروع بازی ماه‌نورد" hideClose wide>
      <div className="modal-icon"><Rocket size={24} /></div>
      <h2 className="modal-title">ماه‌نورد</h2>
      <p className="modal-sub">
        فرمان ماه‌نورد را در دست بگیر و روی سطح ناهموار ماه، در میان دهانه‌ها و تپه‌ها،
        ۲۴ کریستال یخی را پیدا کن و جمع کن. خورشید در آسمان می‌چرخد و مأموریت را از روز به شب
        و دوباره به بامداد می‌رساند؛ در تاریکی، چراغ‌های ماه‌نورد روشن می‌شوند و کریستال‌ها می‌درخشند.
      </p>

      <div className="rv-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Gem size={17} /></span>
          <div><strong>۲۴ کریستال یخی</strong><small>هر کریستال ۱۰۰ امتیاز؛ اگر پشت سر هم جمع کنی ضریب تا ×۵ بالا می‌رود</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Clock size={17} /></span>
          <div><strong>۱۵۰ ثانیه مأموریت</strong><small>اگر همه را جمع کنی، ثانیه‌های باقی‌مانده ×۵ امتیاز جایزه دارد</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sun size={17} /></span>
          <div><strong>چرخهٔ شب و روز</strong><small>خورشید می‌چرخد، زمین در آسمان می‌درخشد و شب‌ها چراغ‌ها روشن می‌شوند</small></div>
        </div>
      </div>

      <ul className="tip-list rv-controls-tips">
        <li>
          <Navigation size={15} />
          <span><strong>کیبورد:</strong> W یا ↑ گاز • S یا ↓ ترمز/عقب • A/D یا ←/→ فرمان • Space پرش • Shift بوست</span>
        </li>
        <li>
          <Zap size={15} />
          <span><strong>موبایل:</strong> دکمه‌های فرمان سمت چپ و گاز، بوست و پرش سمت راست صفحه هستند.</span>
        </li>
        <li>
          <Sparkles size={15} />
          <span><strong>دوربین:</strong> با کشیدن انگشت یا ماوس روی صحنه دوربین را بچرخان و با چرخ ماوس نزدیک‌تر شو.</span>
        </li>
      </ul>

      {best > 0 && (
        <div className="rv-start-best"><Trophy size={14} /> بهترین رکورد شما: <b>{toFa(best)}</b></div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Rocket size={18} />
          شروع مأموریت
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
function RoverHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای ماه‌نورد</h2>
      <p className="modal-sub">
        ماه‌نورد یک مرورگر سوم‌شخص روی ماه است: با آن روی دهانه‌های برخوردی و تپه‌های خاکستری ماه رانندگی می‌کنی،
        کریستال‌های یخی را جمع می‌کنی و هم‌زمان چرخهٔ شبانه‌روز ماه را تجربه می‌کنی.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>گاز و ترمز:</strong> W / ↑ برای جلو رفتن، S / ↓ برای ترمز و دنده‌عقب.</span></li>
            <li><span><strong>فرمان:</strong> A / D یا ← / → برای چرخش به چپ و راست.</span></li>
            <li><span><strong>پرش و بوست:</strong> Space برای پریدن از روی دهانه‌ها، Shift برای بوست سریع (نوار آبی انرژی).</span></li>
            <li><span><strong>موبایل:</strong> دو دکمهٔ فرمان سمت چپ و دکمه‌های گاز، پرش و بوست سمت راست صفحه.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Gem size={14} /> امتیاز و ضریب</h4>
          <ul className="tip-list s-help-list">
            <li><span>هر کریستال ۱۰۰ امتیاز دارد. اگر در کمتر از ۶ ثانیه کریستال بعدی را بگیری، ضریب امتیاز یکی بالا می‌رود (تا ×۵).</span></li>
            <li><span>هر کریستال ۲۲٪ انرژی بوست را هم پر می‌کند.</span></li>
            <li><span>عقربهٔ بالای صفحه نزدیک‌ترین کریستال باقی‌مانده را نشان می‌دهد؛ ستون‌های نورانی کریستال‌ها از دور هم دیده می‌شوند.</span></li>
            <li><span>اگر همهٔ ۲۴ کریستال را جمع کنی، هر ثانیهٔ باقی‌مانده ۵ امتیاز جایزه دارد.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sun size={14} /> چرا شب و روز ماه این‌طور است؟</h4>
      <p className="s-help-text">
        یک شبانه‌روز کامل در ماه حدود ۲۹٫۵ روز زمینی طول می‌کشد؛ یعنی حدود دو هفته روز و دو هفته شب!
        در این بازی این چرخه برای هیجان بیشتر در حدود دو دقیقه فشرده شده است. در روز، نور خورشید سطح خاکستری ماه را
        روشن می‌کند و در شب، ماه‌نورد با چراغ‌های خودش جلو را روشن نگه می‌دارد. زمین در آسمان ماه همیشه تقریباً
        در یک نقطه می‌ماند و هرگز طلوع و غروب نمی‌کند، چون ماه همیشه یک طرفش را به سوی زمین دارد.
        دهانه‌های ماه هم در اثر برخورد شهاب‌سنگ‌ها در طول میلیاردها سال شکل گرفته‌اند.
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
function RoverEndModal({ stats, onRestart, onExit }) {
  const { score, collected, maxChain, elapsed, bonus, isRecord, best, stars, reason } = stats;
  const rank = stars === 3 ? 'فرماندهٔ ماه‌نورد' : stars === 2 ? 'کاوشگرِ چابک ماه' : 'رانندهٔ تازه‌کار';
  const message =
    stars === 3
      ? 'همهٔ کریستال‌ها را درو کردی و ماه را زیر چرخ‌هایت گذاشتی؛ یک فرماندهٔ واقعی ماه‌نوردی!'
      : stars === 2
        ? 'مأموریت خوبی بود! کریستال‌های بیشتری جمع کن و ضریب را بالا نگه دار تا به فرماندهی برسی.'
        : 'روی ماه رانندگی کردی و با دهانه‌ها و شب ماه آشنا شدی؛ یک بار دیگر با مسیر بهتر امتحان کن!';
  return (
    <>
      <Modal label="نتیجه مأموریت ماه‌نورد" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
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
            <span className="stat-box__num cyan">{toFa(collected)} از {toFa(ROVER_TOTAL_CRYSTALS)}</span>
            <span className="stat-box__lbl">کریستال یخی</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">×{toFa(maxChain)}</span>
            <span className="stat-box__lbl">بیشترین ضریب پیوسته</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num coral">{formatClock(elapsed)}</span>
            <span className="stat-box__lbl">زمان رانندگی</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد شما: <b>{toFa(Math.max(best, score))}</b></span>
            {bonus > 0 && <span className="chip ok"><Sparkles size={12} /> جایزهٔ زمان باقی‌مانده: <b>+{toFa(bonus)}</b></span>}
            <span className="chip"><Info size={12} /> {reason === 'all' ? 'همهٔ کریستال‌ها جمع شدند' : 'پایان زمان مأموریت'}</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            مأموریت دوباره
          </button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={60} /></div>
    </>
  );
}

/* ============================================================
   دکمهٔ لمسی نگه‌دار
============================================================ */
function HoldButton({ className, label, onHold, children, disabled }) {
  const activeRef = useRef(false);
  const set = (v) => {
    if (activeRef.current === v) return;
    activeRef.current = v;
    onHold(v);
  };
  return (
    <button
      type="button"
      className={`rv-tbtn ${className || ''} ${activeRef.current ? 'is-down' : ''}`}
      aria-label={label}
      disabled={disabled}
      onPointerDown={(e) => {
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* بی‌صدا */
        }
        e.currentTarget.classList.add('is-down');
        set(true);
      }}
      onPointerUp={(e) => {
        e.currentTarget.classList.remove('is-down');
        set(false);
      }}
      onPointerCancel={(e) => {
        e.currentTarget.classList.remove('is-down');
        set(false);
      }}
      onLostPointerCapture={(e) => {
        e.currentTarget.classList.remove('is-down');
        set(false);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function RoverGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});

  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [score, setScore] = useState(0);
  const [collected, setCollected] = useState(0);
  const [chain, setChain] = useState(1);
  const [comboTimer, setComboTimer] = useState(0);
  const [timeLeft, setTimeLeft] = useState(MISSION_TIME);
  const [snap, setSnap] = useState({
    speed: 0,
    boost: 1,
    boosting: false,
    dayTime: 0.12,
    dayK: 1,
    nearest: null,
    grounded: true,
  });
  const [maxChain, setMaxChain] = useState(1);
  const [popups, setPopups] = useState([]);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);

  const scoreRef = useRef(0);
  const collectedRef = useRef(0);
  const maxChainRef = useRef(1);
  const timeLeftRef = useRef(MISSION_TIME);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const toastTimerRef = useRef(null);
  const controlsRef = useRef({ up: false, down: false, left: false, right: false, boost: false });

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

  /* تشخیص رابط لمسی */
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      setTouchUI(coarse || window.innerWidth < 760);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /* ---------- اعمال ورودی‌ها روی صحنه ---------- */
  const applyInput = useCallback(() => {
    const c = controlsRef.current;
    const throttle = (c.up ? 1 : 0) + (c.down ? -1 : 0);
    const steer = (c.right ? 1 : 0) + (c.left ? -1 : 0);
    apiRef.current?.setInput({ throttle, steer, boost: c.boost });
  }, []);

  /* ---------- پایان مأموریت ---------- */
  const endMission = useCallback(
    (reason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const bonus = reason === 'all' ? Math.floor(timeLeftRef.current) * 5 : 0;
      const finalScore = scoreRef.current + bonus;
      const c = collectedRef.current;
      const stars = c >= ROVER_TOTAL_CRYSTALS || finalScore >= 2600 ? 3 : c >= 14 || finalScore >= 1500 ? 2 : 1;
      const { best, isRecord } = submitBest('rover', 'default', finalScore);
      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setInput({ throttle: 0, steer: 0, boost: false });
      controlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
      setEndStats({
        score: finalScore,
        collected: c,
        maxChain: maxChainRef.current,
        elapsed: Math.round(elapsedRef.current),
        bonus,
        isRecord,
        best,
        stars,
        reason,
      });
      setPhase('ended');
      sounds.missionWin();
      if (isRecord) setTimeout(() => sounds.record(), 800);
    },
    []
  );

  cbRef.current = {
    onCollect: ({ gained, chain: ch, collected: col }) => {
      scoreRef.current += gained;
      collectedRef.current = col;
      setScore(scoreRef.current);
      setCollected(col);
      if (ch > maxChainRef.current) {
        maxChainRef.current = ch;
        setMaxChain(ch);
      }
      if (ch >= 2) sounds.starSparkle();
      const id = ++popupIdRef.current;
      setPopups((p) => [...p.slice(-4), { id, text: `+${toFa(gained)}${ch > 1 ? ` ×${toFa(ch)}` : ''}`, chain: ch }]);
      const tm = setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 950);
      popupTimers.current.push(tm);
    },
    onAllCollected: () => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('all');
      }, 550);
    },
    onBoundary: () => {
      if (phaseRef.current === 'playing') showToast('به لبهٔ منطقهٔ کاوش رسیدی؛ مسیرت را برگردان', 'info', 2000);
    },
    onTick: (dt) => {
      elapsedRef.current += dt;
      timeLeftRef.current -= dt;
      const tl = Math.max(0, timeLeftRef.current);
      setTimeLeft((prev) => (Math.ceil(prev) !== Math.ceil(tl) ? tl : prev));
      if (timeLeftRef.current <= 0) endMission('time');
    },
    onSnapshot: (snapData) => {
      setSnap(snapData);
      setChain(snapData.chain);
      setComboTimer(snapData.comboTimer);
    },
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createRoverScene(container, {
        onCollect: (d) => cbRef.current.onCollect(d),
        onAllCollected: () => cbRef.current.onAllCollected(),
        onBoundary: () => cbRef.current.onBoundary(),
        onTick: (dt) => cbRef.current.onTick(dt),
        onSnapshot: (s) => cbRef.current.onSnapshot(s),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__roverApi = sceneApi;
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__roverApi;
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
  const startMission = useCallback(() => {
    sounds.unlock();
    scoreRef.current = 0;
    collectedRef.current = 0;
    maxChainRef.current = 1;
    timeLeftRef.current = MISSION_TIME;
    elapsedRef.current = 0;
    endedRef.current = false;
    controlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
    setScore(0);
    setCollected(0);
    setChain(1);
    setComboTimer(0);
    setMaxChain(1);
    setTimeLeft(MISSION_TIME);
    setPopups([]);
    setEndStats(null);
    setPhase('playing');
    const api = apiRef.current;
    if (api) {
      api.setInput({ throttle: 0, steer: 0, boost: false });
      api.startMission();
    }
    showToast('مأموریت آغاز شد — کریستال‌های یخی را پیدا کن!', 'info', 2400);
  }, [showToast]);

  /* ---------- کیبورد ---------- */
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const down = (e) => {
      const code = e.code;
      const c = controlsRef.current;
      let changed = false;
      let handled = true;
      if (code === 'KeyW' || code === 'ArrowUp') { if (!c.up) { c.up = true; changed = true; } }
      else if (code === 'KeyS' || code === 'ArrowDown') { if (!c.down) { c.down = true; changed = true; } }
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (!c.left) { c.left = true; changed = true; } }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (!c.right) { c.right = true; changed = true; } }
      else if (code === 'ShiftLeft' || code === 'ShiftRight') { if (!c.boost) { c.boost = true; changed = true; } }
      else if (code === 'Space') { if (!e.repeat) apiRef.current?.requestJump(); }
      else handled = false;
      if (handled) e.preventDefault();
      if (changed) applyInput();
    };
    const up = (e) => {
      const code = e.code;
      const c = controlsRef.current;
      let changed = false;
      if (code === 'KeyW' || code === 'ArrowUp') { if (c.up) { c.up = false; changed = true; } }
      else if (code === 'KeyS' || code === 'ArrowDown') { if (c.down) { c.down = false; changed = true; } }
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (c.left) { c.left = false; changed = true; } }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (c.right) { c.right = false; changed = true; } }
      else if (code === 'ShiftLeft' || code === 'ShiftRight') { if (c.boost) { c.boost = false; changed = true; } }
      if (changed) applyInput();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase, applyInput]);

  /* هنگام پایان یا توقف، دکمه‌های لمسی رها شوند */
  useEffect(() => {
    if (phase !== 'playing') {
      controlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
      apiRef.current?.setInput({ throttle: 0, steer: 0, boost: false });
    }
  }, [phase]);

  const setControl = useCallback(
    (key, val) => {
      if (phaseRef.current !== 'playing') return;
      controlsRef.current[key] = val;
      applyInput();
    },
    [applyInput]
  );

  const handleJump = useCallback(() => {
    if (phaseRef.current === 'playing') apiRef.current?.requestJump();
  }, []);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startMission();
  }, [phase, startMission]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- مقادیر نمایشی ---------- */
  const near = snap.nearest;
  const guideAngle = near ? (near.angle * 180) / Math.PI : 0;
  const speedKmh = Math.round(snap.speed * 3.6 * 1.0); // نمایش ساده
  const lowTime = phase === 'playing' && timeLeft <= 20;

  return (
    <div className="app-root rover-root">
      <TopBar
        title="ماه‌نورد"
        icon={<Rocket size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد مأموریت" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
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
            <StatChip tone="cyan" icon={<Gem size={13} />} label="کریستال" value={`${toFa(collected)}/${toFa(ROVER_TOTAL_CRYSTALS)}`} />
            <StatChip tone={lowTime ? 'bad' : ''} icon={<Clock size={13} />} label="زمان" value={formatClock(Math.ceil(timeLeft))} />
            {chain > 1 && <StatChip tone="gold" icon={<Flame size={13} />} label="ضریب" value={`×${toFa(chain)}`} />}
            <span className={`chip rv-sky-chip ${snap.dayK > 0.5 ? 'gold' : 'violet'}`} title="چرخهٔ شب و روز ماه">
              <SkyDial dayTime={snap.dayTime} />
              <span>{skyLabel(snap.dayTime)}</span>
            </span>
          </>
        )}
      </TopBar>

      <div className="scene-wrap rover-scene">
        <div className="scene-container rover-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای رانندگی روی ماه، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال فرود روی ماه…</span>
            </div>
          )}
        </div>

        {/* راهنمای نزدیک‌ترین کریستال */}
        {phase === 'playing' && near && (
          <div className="rv-guide panel">
            <span className="rv-guide__arrow" style={{ transform: `rotate(${guideAngle}deg)` }} aria-hidden="true">
              <Navigation size={15} />
            </span>
            <span>نزدیک‌ترین کریستال:</span>
            <b>{toFa(Math.round(near.dist))} متر</b>
          </div>
        )}

        {/* جهش امتیاز */}
        {phase === 'playing' && popups.length > 0 && (
          <div className="rv-pops" aria-hidden="true">
            {popups.map((p) => (
              <span key={p.id} className={`rv-pop ${p.chain > 1 ? 'is-combo' : ''}`}>{p.text}</span>
            ))}
          </div>
        )}

        {/* نشانگر سرعت و انرژی بوست */}
        {phase === 'playing' && (
          <div className="rv-speedo panel">
            <div className="rv-speedo__row">
              <span className="rv-speedo__num">{toFa(speedKmh)}</span>
              <span className="rv-speedo__unit">km/h</span>
            </div>
            <div className="rv-boost" title="انرژی بوست">
              <span className="rv-boost__fill" style={{ width: `${Math.round(snap.boost * 100)}%` }} data-boosting={snap.boosting ? '1' : '0'} />
            </div>
            <div className="rv-speedo__lbl"><Zap size={11} /> بوست</div>
          </div>
        )}

        {/* راهنمای کیبورد (دسکتاپ) */}
        {phase === 'playing' && !touchUI && (
          <div className="rv-keys">
            <span><kbd>W</kbd><kbd>↑</kbd> گاز</span>
            <span><kbd>S</kbd><kbd>↓</kbd> ترمز</span>
            <span><kbd>A</kbd><kbd>D</kbd> فرمان</span>
            <span><kbd>Space</kbd> پرش</span>
            <span><kbd>Shift</kbd> بوست</span>
          </div>
        )}

        {/* کنترل‌های لمسی */}
        {phase === 'playing' && touchUI && (
          <>
            <div className="rv-touch rv-touch--left">
              <HoldButton className="rv-tbtn--steer" label="فرمان به چپ" onHold={(v) => setControl('left', v)}>
                <ChevronLeft size={26} />
              </HoldButton>
              <HoldButton className="rv-tbtn--steer" label="فرمان به راست" onHold={(v) => setControl('right', v)}>
                <ChevronRight size={26} />
              </HoldButton>
            </div>
            <div className="rv-touch rv-touch--right">
              <div className="rv-touch__col">
                <HoldButton className="rv-tbtn--boost" label="بوست" onHold={(v) => setControl('boost', v)}>
                  <Zap size={18} />
                  <span>بوست</span>
                </HoldButton>
                <button type="button" className="rv-tbtn rv-tbtn--jump" aria-label="پرش" onPointerDown={(e) => { e.preventDefault(); handleJump(); }}>
                  <Navigation size={18} />
                  <span>پرش</span>
                </button>
              </div>
              <HoldButton className="rv-tbtn--gas" label="گاز" onHold={(v) => setControl('up', v)}>
                <ChevronRight size={0} />
                <span className="rv-gas-arrow">▲</span>
                <span>گاز</span>
              </HoldButton>
            </div>
          </>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && <RoverStartModal onStart={startMission} onExit={onExit} />}
      {phase === 'ended' && endStats && (
        <RoverEndModal stats={endStats} onRestart={startMission} onExit={onExit} />
      )}
      {helpOpen && <RoverHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
