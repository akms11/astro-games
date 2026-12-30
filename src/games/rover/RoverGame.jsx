import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleHelp,
  Clock,
  Compass,
  Flame,
  Flag,
  Gem,
  Info,
  Lightbulb,
  Lock,
  MapPin,
  Navigation,
  Rocket,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { createRoverScene } from './roverScene.js';
import { ROVER_MISSIONS, CRATER_BY_ID } from './roverData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import {
  addDiscovered,
  getBest,
  getDiscovered,
  getMutedPref,
  loadJSON,
  saveJSON,
  setMutedPref,
  submitBest,
} from '../../utils/storage.js';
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

const PROGRESS_KEY = 'roverProgress';
const DISCOVERY_GAME = 'roverCraters';
const TOTAL_CRATERS = Object.keys(CRATER_BY_ID).length;

function loadProgress() {
  const p = loadJSON(PROGRESS_KEY, null);
  if (p && typeof p === 'object' && typeof p.unlocked === 'number') {
    return { unlocked: Math.min(ROVER_MISSIONS.length, Math.max(1, Math.floor(p.unlocked))), stars: p.stars && typeof p.stars === 'object' ? p.stars : {} };
  }
  return { unlocked: 1, stars: {} };
}

/* ============================================================
   عقربهٔ روز/شب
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
  const elev = Math.sin(dayTime * Math.PI * 2);
  if (elev > 0.32) return 'روز ماه';
  if (elev > 0.02) return dayTime < 0.25 ? 'بامداد' : 'غروب';
  if (elev > -0.16) return dayTime < 0.5 ? 'شفق غروب' : 'شفق طلوع';
  return 'شب ماه';
}

function StarsRow({ value = 0, size = 12 }) {
  return (
    <span className="rv-stars" aria-label={`${value} از ۳ ستاره`}>
      {[1, 2, 3].map((i) => (
        <Star key={i} size={size} className={i <= value ? 'on' : 'off'} fill={i <= value ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

/* ============================================================
   مودال انتخاب مأموریت
============================================================ */
function MissionSelectModal({ progress, discoveredCount, defaultIndex, onStart, onExit }) {
  const [sel, setSel] = useState(defaultIndex);
  const mission = ROVER_MISSIONS[sel];
  const unlocked = progress.unlocked;
  const totalStars = Object.values(progress.stars || {}).reduce((a, b) => a + (Number(b) || 0), 0);

  return (
    <Modal label="انتخاب مأموریت ماه‌نورد" hideClose wide>
      <div className="modal-icon"><Rocket size={24} /></div>
      <h2 className="modal-title">ماه‌نورد</h2>
      <p className="modal-sub">
        پهنهٔ بزرگ ماه با <b>۴۱ دهانهٔ نام‌دار</b> در انتظار توست؛ از جمله دهانه‌های دانشمندان ایرانی مانند
        <b> بیرونی، ابن سینا، خوارزمی، نصیرالدین طوسی، الغ‌بیگ، فرغانی، ابوالوفای بوزجانی، خیام و صوفی (آزوفی)</b>.
        در ۱۲ مأموریت به دهانه‌های هدف سفر کن، نمونه بردار، کریستال‌های یخی را جمع کن و با چرخهٔ شب و روز ماه هم‌سفر شو.
      </p>

      <div className="rv-progress-row">
        <span className="chip gold"><Trophy size={12} /> {toFa(totalStars)} از {toFa(ROVER_MISSIONS.length * 3)} ستاره</span>
        <span className="chip cyan"><MapPin size={12} /> {toFa(discoveredCount)} از {toFa(TOTAL_CRATERS)} دهانه کشف‌شده</span>
        <span className="chip"><Flag size={12} /> {toFa(progress.unlocked)} از {toFa(ROVER_MISSIONS.length)} مأموریت باز</span>
      </div>

      <div className="rv-missions" role="listbox" aria-label="فهرست مأموریت‌ها">
        {ROVER_MISSIONS.map((m, i) => {
          const locked = i + 1 > unlocked;
          const stars = progress.stars?.[m.id] || 0;
          const best = getBest('rover', m.id);
          return (
            <button
              key={m.id}
              type="button"
              role="option"
              aria-selected={sel === i}
              disabled={locked}
              className={`rv-mission ${sel === i ? 'selected' : ''} ${locked ? 'locked' : ''}`}
              onClick={() => {
                if (locked) return;
                sounds.select();
                setSel(i);
              }}
            >
              <span className="rv-mission__num">{locked ? <Lock size={14} /> : toFa(i + 1)}</span>
              <span className="rv-mission__body">
                <strong>{m.title}</strong>
                <small>{toFa(m.targets.length)} نمونه • {toFa(m.crystals)} کریستال • {toFa(m.time)} ثانیه</small>
              </span>
              <span className="rv-mission__meta">
                {locked ? <small>قفل</small> : <StarsRow value={stars} />}
                {!locked && best > 0 && <small className="rv-mission__best">{toFa(best)}</small>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rv-mission-detail">
        <div className="rv-mission-detail__head">
          <h3><MapPin size={16} /> مأموریت {toFa(sel + 1)}: {mission.title}</h3>
          <span className="chip gold"><Clock size={12} /> {toFa(mission.time)} ثانیه</span>
        </div>
        <p>{mission.desc}</p>
        <div className="rv-mission-detail__targets">
          {mission.targets.map((id) => {
            const c = CRATER_BY_ID[id];
            return (
              <span key={id} className="rv-target-chip">
                <Target size={12} />
                <span><b>{c.fa}</b><small>{c.en}</small></span>
              </span>
            );
          })}
          <span className="rv-target-chip rv-target-chip--gem">
            <Gem size={12} />
            <span><b>{toFa(mission.crystals)} کریستال یخی</b><small>در مسیر مأموریت</small></span>
          </span>
        </div>
      </div>

      <ul className="tip-list rv-controls-tips">
        <li>
          <Navigation size={15} />
          <span><strong>کیبورد:</strong> W/↑ گاز • S/↓ ترمز • A/D فرمان • Space پرش • Shift بوست</span>
        </li>
        <li>
          <Zap size={15} />
          <span><strong>موبایل:</strong> فرمان سمت چپ؛ گاز، بوست و پرش سمت راست؛ کشیدن روی صحنه دوربین را می‌چرخاند.</span>
        </li>
        <li>
          <Sun size={15} />
          <span><strong>چرخهٔ شب و روز:</strong> خورشید می‌گردد، در شب چراغ‌ها روشن و کریستال‌ها درخشان‌تر می‌شوند.</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(sel)}>
          <Rocket size={18} />
          شروع مأموریت {toFa(sel + 1)}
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
        ماه‌نورد یک ماجراجویی سوم‌شخص روی پهنهٔ ماه است: روی دشت‌ها و دهانه‌های برخوردی رانندگی می‌کنی،
        به دهانه‌های نام‌دار سفر می‌کنی، از هر هدف نمونه می‌گیری و کریستال‌های یخی را جمع می‌کنی.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>گاز و ترمز:</strong> W / ↑ برای جلو رفتن، S / ↓ برای ترمز و دنده‌عقب.</span></li>
            <li><span><strong>فرمان:</strong> A / D یا ← / → برای چرخش به چپ و راست.</span></li>
            <li><span><strong>پرش و بوست:</strong> Space برای پریدن، Shift برای بوست سریع (نوار آبی انرژی).</span></li>
            <li><span><strong>دوربین:</strong> با کشیدن ماوس یا انگشت روی صحنه بچرخان و با چرخ ماوس نزدیک‌تر شو.</span></li>
            <li><span><strong>موبایل:</strong> دو دکمهٔ فرمان سمت چپ و گاز، پرش و بوست سمت راست صفحه.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Gem size={14} /> امتیاز و مأموریت</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>نمونه‌برداری:</strong> در هر مأموریت به دهانه‌های هدف برو و روی سکوی نورانی توقف کن؛ هر نمونه ۴۰۰ امتیاز × ضریب دارد.</span></li>
            <li><span><strong>کریستال یخی:</strong> هر کریستال ۱۰۰ امتیاز × ضریب دارد و ۲۰٪ انرژی بوست را پر می‌کند.</span></li>
            <li><span><strong>ضریب پیوسته:</strong> اگر در کمتر از ۶ ثانیه نمونه یا کریستال بعدی را بگیری، ضریب یکی بالا می‌رود (تا ×۵).</span></li>
            <li><span><strong>پایان مأموریت:</strong> با نمونه‌برداری از همهٔ اهداف مأموریت کامل می‌شود؛ ثانیه‌های باقی‌مانده ۴ امتیاز جایزه دارند و مأموریت بعدی باز می‌شود.</span></li>
            <li><span><strong>دهانه‌های نام‌دار:</strong> وقتی وارد هر دهانه شوی کارت اطلاعات آن با نام دانشمند یا مشاهیر و نکتهٔ علمی‌اش نمایش داده می‌شود. دهانه‌های دانشمندان ایرانی (بیرونی، ابن سینا، خوارزمی، نصیرالدین طوسی، الغ‌بیگ، فرغانی، ابوالوفای بوزجانی، خیام و صوفی/آزوفی) با نشان سبز مشخص شده‌اند.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sun size={14} /> چرا شب و روز ماه این‌طور است؟</h4>
      <p className="s-help-text">
        یک شبانه‌روز کامل در ماه حدود ۲۹٫۵ روز زمینی طول می‌کشد؛ یعنی حدود دو هفته روز و دو هفته شب!
        در این بازی این چرخه برای هیجان بیشتر در حدود دو دقیقه و نیم فشرده شده است. در روز، نور خورشید سطح خاکستری ماه را
        روشن می‌کند و در شب، ماه‌نورد با چراغ‌های خودش جلو را روشن نگه می‌دارد. زمین در آسمان ماه همیشه تقریباً
        در یک نقطه می‌ماند و هرگز طلوع و غروب نمی‌کند، چون ماه همیشه یک طرفش را به سوی زمین دارد.
        دهانه‌های ماه در اثر برخورد شهاب‌سنگ‌ها شکل گرفته‌اند و نام بسیاری از آن‌ها یادگار دانشمندان، فیلسوفان و اخترشناسان است؛ در میان آن‌ها دهانه‌هایی هم به نام دانشمندان ایرانی مانند بیرونی، ابن سینا، خوارزمی، خواجه نصیرالدین طوسی، الغ‌بیگ، فرغانی، ابوالوفای بوزجانی، عمر خیام و عبدالرحمن صوفی (آزوفی) ثبت شده است.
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
function RoverEndModal({ stats, onRestart, onNext, onMissions, onExit }) {
  const { score, collected, crystalsTotal, samples, samplesTotal, maxChain, elapsed, bonus, isRecord, best, stars, success, mission, hasNext } = stats;
  const rank = success
    ? stars === 3
      ? 'فرماندهٔ ماه‌نورد'
      : stars === 2
        ? 'کاوشگرِ کوشای ماه'
        : 'رانندهٔ تازه‌کار ماه'
    : 'کاوشگرِ نیمه‌راه';
  const message = success
    ? stars === 3
      ? 'همهٔ نمونه‌ها و کریستال‌ها را درو کردی و مأموریت را بی‌نقص به پایان رساندی؛ یک فرماندهٔ واقعی ماه‌نوردی!'
      : stars === 2
        ? 'مأموریت با موفقیت کامل شد! برای سه‌ستاره‌شدن کریستال‌های بیشتری جمع کن و زمان را بهتر مدیریت کن.'
        : 'نمونه‌ها را جمع کردی و مأموریت کامل شد؛ یک بار دیگر سریع‌تر و کامل‌تر امتحان کن!'
    : 'زمان مأموریت تمام شد؛ مأموریت را با مسیر کوتاه‌تر و بوست به‌موقع دوباره امتحان کن!';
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
            <span className="stat-box__num gold">{toFa(samples)} از {toFa(samplesTotal)}</span>
            <span className="stat-box__lbl">نمونهٔ دهانه‌ها</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num cyan">{toFa(collected)} از {toFa(crystalsTotal)}</span>
            <span className="stat-box__lbl">کریستال یخی</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">×{toFa(maxChain)}</span>
            <span className="stat-box__lbl">بیشترین ضریب</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد این مأموریت: <b>{toFa(Math.max(best, score))}</b></span>
            {bonus > 0 && <span className="chip ok"><Sparkles size={12} /> جایزهٔ زمان باقی‌مانده: <b>+{toFa(bonus)}</b></span>}
            <span className="chip"><Clock size={12} /> زمان سفر: <b>{formatClock(elapsed)}</b></span>
            <span className="chip"><Info size={12} /> {mission.title} • {success ? 'مأموریت کامل شد' : 'زمان تمام شد'}</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          {success && hasNext && (
            <button type="button" className="btn btn-primary btn-lg" onClick={onNext}>
              <Flag size={17} />
              مأموریت بعدی
            </button>
          )}
          <button type="button" className={`btn ${success && hasNext ? 'btn-ghost' : 'btn-primary btn-lg'}`} onClick={onRestart}>
            <RotateCcw size={17} />
            {success ? 'تلاش دوباره' : 'مأموریت دوباره'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onMissions}>
            <Compass size={16} />
            انتخاب مأموریت
          </button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={success ? 60 : 20} /></div>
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
      className={`rv-tbtn ${className || ''}`}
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
  const [progress, setProgress] = useState(loadProgress);
  const [discoveredCount, setDiscoveredCount] = useState(() => getDiscovered(DISCOVERY_GAME).length);
  const [selectedMission, setSelectedMission] = useState(() => {
    const p = loadProgress();
    return Math.min(p.unlocked - 1, ROVER_MISSIONS.length - 1);
  });
  const [missionIndex, setMissionIndex] = useState(0);
  const mission = ROVER_MISSIONS[missionIndex];
  const [score, setScore] = useState(0);
  const [collected, setCollected] = useState(0);
  const [samples, setSamples] = useState(0);
  const [sampledIds, setSampledIds] = useState({});
  const [chain, setChain] = useState(1);
  const [comboTimer, setComboTimer] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [snap, setSnap] = useState({
    speed: 0,
    boost: 1,
    boosting: false,
    dayTime: 0.09,
    dayK: 1,
    collected: 0,
    crystalsTotal: 12,
    samples: 0,
    samplesTotal: 0,
    chain: 1,
    comboTimer: 0,
    nearest: null,
    objective: null,
    labels: [],
    activeCrater: null,
    px: 0,
    pz: 0,
    yaw: 0,
    grounded: true,
  });
  const [maxChain, setMaxChain] = useState(1);
  const [popups, setPopups] = useState([]);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);
  const [craterCard, setCraterCard] = useState(null);

  const scoreRef = useRef(0);
  const collectedRef = useRef(0);
  const samplesRef = useRef(0);
  const maxChainRef = useRef(1);
  const timeLeftRef = useRef(30);
  const elapsedRef = useRef(0);
  const endedRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const missionRef = useRef(mission);
  const missionIndexRef = useRef(missionIndex);
  missionIndexRef.current = missionIndex;
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const cardTimerRef = useRef(null);
  const controlsRef = useRef({ up: false, down: false, left: false, right: false, boost: false });
  const discoveredRef = useRef(null);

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
    const throttle = (c.up ? 1 : 0) + (c.down ? -1 : 0);
    const steer = (c.right ? 1 : 0) + (c.left ? -1 : 0);
    apiRef.current?.setInput({ throttle, steer, boost: c.boost });
  }, []);

  const addPopup = useCallback((text, combo = false) => {
    const id = ++popupIdRef.current;
    setPopups((p) => [...p.slice(-4), { id, text, combo }]);
    const tm = setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 1100);
    popupTimers.current.push(tm);
  }, []);

  const clearCardTimer = () => {
    clearTimeout(cardTimerRef.current);
    cardTimerRef.current = null;
  };

  const showCraterCard = useCallback((crater, extra = '') => {
    setCraterCard({ crater, extra });
    clearCardTimer();
    cardTimerRef.current = setTimeout(() => setCraterCard(null), 11000);
  }, []);

  /* ---------- پایان مأموریت ---------- */
  const endMission = useCallback(
    (reason) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const m = missionRef.current;
      const success = reason === 'mission';
      const bonus = success ? Math.floor(timeLeftRef.current) * 4 : 0;
      const finalScore = scoreRef.current + bonus;
      const col = collectedRef.current;
      const crystalsAll = col >= m.crystals;
      const stars = success ? (crystalsAll && timeLeftRef.current > 12 ? 3 : crystalsAll || timeLeftRef.current > 0 ? 2 : 1) : crystalsAll ? 2 : 1;
      const { best, isRecord } = submitBest('rover', m.id, finalScore);

      const idx = missionIndexRef.current;
      const hasNext = idx + 1 < ROVER_MISSIONS.length;
      const nextUnlocked = success && hasNext && progressRef.current.unlocked < idx + 2;
      const nextProgress = {
        unlocked: nextUnlocked ? idx + 2 : progressRef.current.unlocked,
        stars: { ...progressRef.current.stars, [m.id]: Math.max(progressRef.current.stars?.[m.id] || 0, stars) },
      };
      saveJSON(PROGRESS_KEY, nextProgress);
      setProgress(nextProgress);

      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setInput({ throttle: 0, steer: 0, boost: false });
      controlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
      setEndStats({
        score: finalScore,
        collected: col,
        crystalsTotal: m.crystals,
        samples: samplesRef.current,
        samplesTotal: m.targets.length,
        maxChain: maxChainRef.current,
        elapsed: Math.round(elapsedRef.current),
        bonus,
        isRecord,
        best,
        stars,
        success,
        mission: m,
        hasNext,
      });
      setPhase('ended');
      clearCardTimer();
      setCraterCard(null);
      if (success) {
        sounds.missionWin();
        if (nextUnlocked) {
          setTimeout(() => sounds.unlock(), 700);
          showToast('مأموریت بعدی باز شد!', 'success', 2600);
        }
      } else {
        sounds.wrong();
      }
      if (isRecord) setTimeout(() => sounds.record(), 900);
    },
    [showToast]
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
      addPopup(`+${toFa(gained)}${ch > 1 ? ` ×${toFa(ch)}` : ''}`, ch > 1);
    },
    onSample: ({ craterId, crater, gained, chain: ch, collected: smpCol, total }) => {
      scoreRef.current += gained;
      samplesRef.current = smpCol;
      setScore(scoreRef.current);
      setSamples(smpCol);
      setSampledIds((prev) => ({ ...prev, [craterId]: true }));
      if (ch > maxChainRef.current) {
        maxChainRef.current = ch;
        setMaxChain(ch);
      }
      addPopup(`نمونه +${toFa(gained)}${ch > 1 ? ` ×${toFa(ch)}` : ''}`, true);
      if (crater) showCraterCard(crater, 'نمونه‌برداری انجام شد');
      if (smpCol >= total) {
        showToast('همهٔ نمونه‌ها جمع شد — مأموریت کامل شد!', 'success', 2400);
        setTimeout(() => {
          if (phaseRef.current === 'playing') endMission('mission');
        }, 1000);
      }
    },
    onCraterEnter: (crater) => {
      if (phaseRef.current !== 'playing') return;
      const fresh = addDiscovered(DISCOVERY_GAME, crater.id);
      if (!discoveredRef.current) discoveredRef.current = new Set(fresh);
      else discoveredRef.current.add(crater.id);
      setDiscoveredCount(fresh.length);
      showCraterCard(crater);
      sounds.discover();
    },
    onBoundary: () => {
      if (phaseRef.current === 'playing') showToast('به لبهٔ پهنهٔ کاوش رسیدی؛ مسیرت را برگردان', 'info', 2000);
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
        onSample: (d) => cbRef.current.onSample(d),
        onCraterEnter: (c) => cbRef.current.onCraterEnter(c),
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
      clearTimeout(cardTimerRef.current);
      popupTimers.current.forEach((t) => clearTimeout(t));
    },
    []
  );

  /* ---------- شروع مأموریت ---------- */
  const startMission = useCallback(
    (index) => {
      const safeIdx = Math.max(0, Math.min(ROVER_MISSIONS.length - 1, typeof index === 'number' ? index : missionIndexRef.current));
      const m = ROVER_MISSIONS[safeIdx];
      sounds.unlock();
      sounds.startAmbience('lunar', { volume: 0.85 });
      missionRef.current = m;
      missionIndexRef.current = safeIdx;
      setMissionIndex(safeIdx);
      setSelectedMission(safeIdx);
      scoreRef.current = 0;
      collectedRef.current = 0;
      samplesRef.current = 0;
      maxChainRef.current = 1;
      timeLeftRef.current = m.time;
      elapsedRef.current = 0;
      endedRef.current = false;
      controlsRef.current = { up: false, down: false, left: false, right: false, boost: false };
      setScore(0);
      setCollected(0);
      setSamples(0);
      setSampledIds({});
      setChain(1);
      setComboTimer(0);
      setMaxChain(1);
      setTimeLeft(m.time);
      setPopups([]);
      setEndStats(null);
      setCraterCard(null);
      clearCardTimer();
      setPhase('playing');
      const api = apiRef.current;
      if (api) {
        api.setInput({ throttle: 0, steer: 0, boost: false });
        api.startMission({ missionId: m.id });
      }
      showToast(`مأموریت ${toFa(safeIdx + 1)}: ${m.title}`, 'info', 2800);
    },
    [showToast]
  );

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
    startMission(missionIndexRef.current);
  }, [phase, startMission]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- مقادیر نمایشی ---------- */
  const objective = snap.objective;
  const guideAngle = objective ? (objective.angle * 180) / Math.PI : 0;
  const speedKmh = Math.round(snap.speed * 3.6);
  const lowTime = phase === 'playing' && timeLeft <= 20;
  const activeCraterObj = snap.activeCrater ? CRATER_BY_ID[snap.activeCrater] : null;
  const labels = useMemo(() => (phase === 'playing' ? snap.labels || [] : []), [snap.labels, phase]);
  const objectiveCrater = mission.targets.some((id) => id === snap.activeCrater);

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
            <StatChip tone="cyan" icon={<Gem size={13} />} label="کریستال" value={`${toFa(collected)}/${toFa(mission.crystals)}`} />
            <StatChip tone={samples === mission.targets.length ? 'ok' : ''} icon={<Target size={13} />} label="نمونه" value={`${toFa(samples)}/${toFa(mission.targets.length)}`} />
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

          {/* برچسب‌های سه‌بعدی دهانه‌های نام‌دار */}
          {phase === 'playing' && (
            <div className="rv-labels" aria-hidden="true">
              {labels.map((l) => {
                const c = CRATER_BY_ID[l.id];
                if (!c) return null;
                return (
                  <div
                    key={l.id}
                    className={`rv-label ${l.target ? 'is-target' : ''} ${l.sampled ? 'is-sampled' : ''} ${l.near ? 'is-near' : ''} ${c.iranian ? 'is-iranian' : ''} ${snap.activeCrater === l.id ? 'is-active' : ''}`}
                    style={{ left: `${l.x}px`, top: `${l.y}px` }}
                  >
                    <span className="rv-label__pin">
                      {l.sampled ? <CheckCircle2 size={12} /> : c.iranian ? <Sparkles size={12} /> : l.target ? <Target size={12} /> : <MapPin size={12} />}
                    </span>
                    <span className="rv-label__text">
                      <b>{c.fa}</b>
                      <small>{c.en}</small>
                    </span>
                    <span className="rv-label__dist">{toFa(l.dist)} م</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* فهرست اهداف مأموریت */}
          {phase === 'playing' && (
            <div className="rv-objectives panel">
              <div className="rv-objectives__head">
                <Flag size={14} />
                <span>مأموریت {toFa(missionIndex + 1)}: {mission.title}</span>
              </div>
              <ul>
                {mission.targets.map((id) => {
                  const c = CRATER_BY_ID[id];
                  const done = !!sampledIds[id];
                  const dist = Math.round(Math.hypot(c.x - snap.px, c.z - snap.pz));
                  return (
                    <li key={id} className={done ? 'is-done' : ''}>
                      {done ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                      <span className="rv-objectives__name">
                        <b>{c.fa}{c.iranian && <i className="rv-iran-chip">ایرانی</i>}</b>
                        <small>{c.en}</small>
                      </span>
                      <span className="rv-objectives__dist">{done ? 'نمونه گرفته شد' : `${toFa(dist)} م`}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="rv-objectives__bar" aria-hidden="true">
                <i style={{ width: `${Math.round((samples / Math.max(1, mission.targets.length)) * 100)}%` }} />
              </div>
              <div className="rv-objectives__foot">
                <Gem size={12} />
                <span>کریستال‌ها: {toFa(collected)} از {toFa(mission.crystals)}</span>
              </div>
            </div>
          )}

          {/* کارت اطلاعات دهانه هنگام ورود */}
          {phase === 'playing' && craterCard && (
            <div className="rv-crater-card panel" role="status">
              <button
                type="button"
                className="rv-crater-card__close"
                aria-label="بستن کارت دهانه"
                onClick={() => {
                  clearCardTimer();
                  setCraterCard(null);
                }}
              >
                ×
              </button>
              <div className="rv-crater-card__kicker">
                <MapPin size={13} />
                دهانهٔ نام‌دار ماه
                {craterCard.crater.iranian && <span className="rv-crater-card__iran"><Sparkles size={11} /> دانشمند ایرانی</span>}
                {craterCard.extra && <span className="rv-crater-card__stamp">{craterCard.extra}</span>}
              </div>
              <h3 className="rv-crater-card__title">
                {craterCard.crater.fa}
                <span>{craterCard.crater.en}</span>
              </h3>
              <div className="rv-crater-card__who"><Lightbulb size={13} /> {craterCard.crater.who}</div>
              <p className="rv-crater-card__fact">{craterCard.crater.fact}</p>
              {craterCard.crater.extra && craterCard.crater.extra.length > 0 && (
                <ul className="rv-crater-card__extra">
                  {craterCard.crater.extra.map((line) => (
                    <li key={line}><Sparkles size={11} /> <span>{line}</span></li>
                  ))}
                </ul>
              )}
              <div className="rv-crater-card__meta">
                {craterCard.crater.diameterKm ? (
                  <span>قطر واقعی دهانه: حدود {toFa(Math.round(craterCard.crater.diameterKm))} کیلومتر</span>
                ) : (
                  <span>قطر دهانه: حدود {toFa(Math.round(craterCard.crater.r * 3))} کیلومتر</span>
                )}
                {craterCard.crater.side ? (
                  <span>{craterCard.crater.side}</span>
                ) : (
                  <span>عمق: حدود {toFa(Math.round(craterCard.crater.d * 1.6 * 10) / 10)} کیلومتر</span>
                )}
              </div>
            </div>
          )}

          {/* راهنمای هدف بعدی */}
          {phase === 'playing' && objective && (
            <div className="rv-guide panel">
              <span className="rv-guide__arrow" style={{ transform: `rotate(${guideAngle}deg)` }} aria-hidden="true">
                <Navigation size={15} />
              </span>
              {objective.type === 'sample' ? (
                <span>
                  دهانهٔ هدف: <b>{CRATER_BY_ID[objective.craterId]?.fa}</b> • {toFa(Math.round(objective.dist))} متر
                </span>
              ) : (
                <span>
                  نزدیک‌ترین کریستال: <b>{toFa(Math.round(objective.dist))} متر</b>
                </span>
              )}
            </div>
          )}

          {/* جهش امتیاز */}
          {phase === 'playing' && popups.length > 0 && (
            <div className="rv-pops" aria-hidden="true">
              {popups.map((p) => (
                <span key={p.id} className={`rv-pop ${p.combo ? 'is-combo' : ''}`}>{p.text}</span>
              ))}
            </div>
          )}

          {/* نشانگر سرعت و انرژی بوست */}
          {phase === 'playing' && (
            <div className={`rv-speedo panel ${snap.boosting ? 'is-boosting' : ''}`}>
              <div className="rv-speedo__dial" style={{ '--spd': `${Math.min(1, Math.abs(snap.speed) * 3.6 / 70)}` }}>
                <div className="rv-speedo__row">
                  <span className="rv-speedo__num">{toFa(speedKmh)}</span>
                  <span className="rv-speedo__unit">km/h</span>
                </div>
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
                  <span className="rv-gas-arrow">▲</span>
                  <span>گاز</span>
                </HoldButton>
              </div>
            </>
          )}
        </div>

        {/* نوار پیشرفت کوچک پایین صفحه */}
        {phase === 'playing' && (
          <div className="rv-statusline panel">
            <span><MapPin size={12} /> {activeCraterObj ? `${activeCraterObj.fa} (${activeCraterObj.en})` : mission.title}</span>
            {objectiveCrater && <span className="rv-statusline__tag"><Target size={11} /> دهانهٔ هدف</span>}
            {comboTimer > 0 && <span className="rv-statusline__combo"><Flame size={11} /> ×{toFa(chain)}</span>}
          </div>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && (
        <MissionSelectModal
          progress={progress}
          discoveredCount={discoveredCount}
          defaultIndex={selectedMission}
          onStart={startMission}
          onExit={onExit}
        />
      )}
      {phase === 'ended' && endStats && (
        <RoverEndModal
          stats={endStats}
          onRestart={() => startMission(missionIndexRef.current)}
          onNext={() => startMission(missionIndexRef.current + 1)}
          onMissions={() => setPhase('start')}
          onExit={onExit}
        />
      )}
      {helpOpen && <RoverHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
