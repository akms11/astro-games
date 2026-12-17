import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock,
  Crosshair,
  Flame,
  Heart,
  Info,
  Navigation,
  Orbit,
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
import { createAliensScene } from './aliensScene.js';
import { WAVES, WAVE_COUNT, ENEMIES } from './aliensData.js';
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

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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
        <linearGradient id="al-sky-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isDay ? '#5a3fa8' : '#120d33'} />
          <stop offset="100%" stopColor={isDay ? '#b06a9e' : '#2a1d5c'} />
        </linearGradient>
      </defs>
      <circle cx="13" cy="13" r="12" fill="url(#al-sky-g)" stroke="rgba(190,170,255,.42)" strokeWidth="1" />
      <line x1="2.5" y1="15.5" x2="23.5" y2="15.5" stroke="rgba(255,255,255,.32)" strokeWidth="1" />
      {isDay ? (
        <circle cx={x} cy={y} r="3.2" fill="#ffcf8a" stroke="#fff0d0" strokeWidth="0.8" />
      ) : (
        <>
          <circle cx={x} cy={y} r="3" fill="#dfe7ff" />
          <circle cx={x + 1.3} cy={y - 1} r="2.6" fill="#150f38" />
          <circle cx="7" cy="7" r="0.7" fill="#fff" opacity="0.8" />
          <circle cx="19" cy="6" r="0.6" fill="#fff" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

function skyLabel(dayTime) {
  const elev = Math.sin(dayTime * Math.PI * 2);
  if (elev > 0.32) return 'روز سیاره';
  if (elev > 0.02) return dayTime < 0.25 ? 'بامداد' : 'غروب';
  if (elev > -0.16) return dayTime < 0.5 ? 'شفق بنفش' : 'شفق طلوع';
  return 'شب بیگانگان';
}

/* ============================================================
   مودال شروع
============================================================ */
function AliensStartModal({ onStart, onExit }) {
  const best = getBest('aliens', 'default');
  return (
    <Modal label="شروع بازی نبرد بیگانگان" hideClose wide>
      <div className="modal-icon al-modal-icon"><Crosshair size={24} /></div>
      <h2 className="modal-title">نبرد بیگانگان</h2>
      <p className="modal-sub">
        سفینهٔ جنگی تو در سیاره‌ای ناشناخته در لبهٔ کهکشان فرود آمده و بیگانگان از دهانه‌های تاریک سرازیر شده‌اند.
        در <b>۱۲ موج</b> پیاپی با خزنده‌ها، کمانه‌دارهای اسیدی و غول‌های سنگی بجنگ و در موج‌های ۴، ۸ و ۱۲ با
        سه غول بزرگ روبه‌رو شو تا راز سالار بیگانگان را کشف کنی!
      </p>

      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Crosshair size={17} /></span>
          <div><strong>سلاح پلاسما و دَش</strong><small>با ماوس نشانه بگیر و شلیک کن؛ با Shift برای لحظه‌ای نامرئی و تند شو</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Flame size={17} /></span>
          <div><strong>ضریب تا ×۸</strong><small>هر بیگانه‌ای که سریع بزنی ضریب را بالا می‌برد؛ دشمنان قوی امتیاز بیشتری دارند</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sun size={17} /></span>
          <div><strong>چرخهٔ شب و روز</strong><small>خورشید می‌گردد، سیارهٔ حلقه‌دار در آسمان می‌درخشد و شب‌ها بلورها و دشمنان روشن‌تر می‌شوند</small></div>
        </div>
      </div>

      <div className="al-wave-preview" aria-label="فهرست موج‌ها">
        {WAVES.map((w) => {
          const boss = w.spawns.some((s) => s.boss);
          const bossName = w.spawns.find((s) => s.boss)?.name;
          return (
            <span key={w.id} className={`al-wave-chip ${boss ? 'is-boss' : ''}`}>
              <i>{toFa(w.id)}</i>
              <span>{boss ? bossName : w.title}</span>
            </span>
          );
        })}
      </div>

      <ul className="tip-list rv-controls-tips">
        <li>
          <Navigation size={15} />
          <span><strong>کیبورد و ماوس:</strong> W A S D برای حرکت • ماوس برای نشانه‌گیری • کلیک چپ یا Space برای شلیک • Shift برای دَش</span>
        </li>
        <li>
          <Zap size={15} />
          <span><strong>موبایل:</strong> اهرمک سمت چپ برای حرکت، دکمهٔ «شلیک» با نشانه‌گیری خودکار و دکمهٔ «دَش» سمت راست.</span>
        </li>
        <li>
          <Heart size={15} />
          <span><strong>جان و جایزه:</strong> بعضی بیگانگان گوی سبز جان می‌دهند؛ هر ۱۶ واحد جان را پر می‌کند. گوی‌های طلایی امتیاز اضافه دارند.</span>
        </li>
      </ul>

      {best > 0 && (
        <div className="rv-start-best"><Trophy size={14} /> بهترین رکورد شما: <b>{toFa(best)}</b></div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Crosshair size={18} />
          شروع نبرد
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
function AliensHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای نبرد بیگانگان</h2>
      <p className="modal-sub">
        تو خلبان یک مکانیکال جنگی شناور هستی که در میدان انرژی سیاره‌ای ناشناخته گرفتار شده است.
        امواج بیگانگان یکی پس از دیگری می‌آیند؛ تا زنده‌ای بجنگ و همهٔ ۱۲ موج را پاک کن.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>حرکت:</strong> W / ↑ جلو، S / ↓ عقب، A / D چپ و راست (نسبت به دوربین).</span></li>
            <li><span><strong>نشانه‌گیری و شلیک:</strong> ماوس را روی میدان ببر و کلیک چپ را نگه دار؛ یا Space را نگه دار. نشانه‌گیری کمک می‌کند به نزدیک‌ترین دشمن کنار نشانه قفل شوی.</span></li>
            <li><span><strong>دَش:</strong> Shift (یا دکمهٔ دَش) یک حرکت سریع با ۰٫۱۷ ثانیه مصونیت است؛ ۱٫۸ ثانیه زمان بازیابی دارد.</span></li>
            <li><span><strong>موبایل:</strong> اهرمک سمت چپ حرکت، دکمهٔ بزرگ سمت راست شلیک خودکار و دکمهٔ کوچک‌تر دَش است.</span></li>
            <li><span><strong>بازآغاز:</strong> با دکمهٔ چرخش در نوار بالا می‌توانی نبرد را از نو شروع کنی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Target size={14} /> دشمنان</h4>
          <ul className="tip-list s-help-list">
            {Object.entries(ENEMIES).map(([key, info]) => (
              <li key={key}><span><strong>{info.fa}:</strong> {info.desc}</span></li>
            ))}
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sun size={14} /> نشانه‌های روی صفحه</h4>
      <p className="s-help-text">
        <b>نوار جان</b> پایین صفحه است و با هر ضربه کم می‌شود؛ اگر جان به زیر ۲۵ برسد قرمز و لرزان می‌شود.
        <b> نوار غول</b> بالای صفحه جان غول موج را نشان می‌دهد. <b>نوار دَش</b> آماده‌بودن دَش را می‌گوید.
        هر بیگانه‌ای که بزنی، اگر کمتر از ۴٫۶ ثانیه بعد دشمن دیگری را بزنی ضریب امتیاز یکی بالا می‌رود (تا ×۸)؛
        پس پشت سر هم بزن تا امتیازت چند برابر شود. در پایان هر موج جایزه می‌گیری و در پایان موج ۱۲،
        اگر جان زیادی داشته باشی و سریع جنگیده باشی، سه‌ستاره می‌شوی!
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
function AliensEndModal({ stats, onRestart, onExit }) {
  const { score, kills, maxChain, time, stars, victory, best, isRecord, wavesCleared, hp } = stats;
  const rank = victory
    ? stars === 3
      ? 'سالارِ شکست‌ناپذیر کهکشان'
      : stars === 2
        ? 'نخبهٔ نیروی دفاعی زمین'
        : 'سربازِ شجاع زمین'
    : stars >= 2
      ? 'فرماندهٔ خط مقدم'
      : 'مدافعِ دلیر زمین';
  const message = victory
    ? stars === 3
      ? 'هر سه غول و همهٔ امواج را در هم شکستی و سالار بیگانگان را به زانو درآوردی؛ افسانه‌ای!'
      : stars === 2
        ? 'سیاره را نجات دادی! برای سه‌ستاره‌شدن سریع‌تر بجنگ و جان بیشتری نگه دار.'
        : 'پیروز شدی! نبرد طولانی و سختی بود؛ یک بار دیگر سریع‌تر و کم‌آسیب‌تر امتحان کن.'
    : 'امواج بیگانگان تو را زمین زدند؛ اما هر شکست تمرینی برای پیروزی بعدی است. با دَش به‌موقع و نشانه‌گیری بهتر دوباره برخیز!';
  return (
    <>
      <Modal label="نتیجه نبرد بیگانگان" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}>
            {victory ? <Trophy size={24} /> : <Shield size={24} />}
          </div>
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
            <span className="stat-box__num cyan">{toFa(wavesCleared)} از {toFa(WAVE_COUNT)}</span>
            <span className="stat-box__lbl">موج پاک‌شده</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num gold">{toFa(kills)}</span>
            <span className="stat-box__lbl">بیگانهٔ نابودشده</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">×{toFa(maxChain)}</span>
            <span className="stat-box__lbl">بیشترین ضریب</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد شما: <b>{toFa(Math.max(best, score))}</b></span>
            <span className="chip"><Clock size={12} /> زمان نبرد: <b>{formatClock(Math.round(time))}</b></span>
            <span className="chip"><Heart size={12} /> جان باقی‌مانده: <b>{toFa(Math.round(hp))}٪</b></span>
            <span className="chip"><Info size={12} /> {victory ? 'همهٔ موج‌ها پاک شد' : `در موج ${toFa((stats.waveIndex ?? 0) + 1)} زمین خوردی`}</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            نبرد دوباره
          </button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={victory ? 70 : 16} /></div>
    </>
  );
}

/* ============================================================
   اهرمک مجازی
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
    const max = rect.width / 2 - 14;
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
      className="al-joy"
      role="application"
      aria-label="اهرمک حرکت"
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
      <span className="al-joy__ring" aria-hidden="true" />
      <span
        className={`al-joy__thumb ${thumb.active ? 'is-active' : ''}`}
        style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }}
        aria-hidden="true"
      />
    </div>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function AliensGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});
  const crossRef = useRef(null);

  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [snap, setSnap] = useState({
    hp: 100,
    maxHp: 100,
    score: 0,
    chain: 1,
    comboTimer: 0,
    waveIndex: 0,
    waveTotal: WAVE_COUNT,
    waveTitle: '',
    waveHint: '',
    waveState: 'idle',
    alive: 0,
    remaining: 0,
    boss: null,
    dashCd: 0,
    dashRatio: 1,
    kills: 0,
    dayK: 1,
    dayPhase: 0.16,
    time: 0,
    dead: false,
    won: false,
    maxChain: 1,
  });
  const [popups, setPopups] = useState([]);
  const [banner, setBanner] = useState(null);
  const [hitTick, setHitTick] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const endedRef = useRef(false);
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const bannerTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const keysRef = useRef({ up: false, down: false, left: false, right: false, space: false });
  const joyRef = useRef({ x: 0, y: 0 });
  const fireTouchRef = useRef(false);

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

  useEffect(() => {
    apiRef.current?.setAutoAim(touchUI);
  }, [touchUI]);

  const addPopup = useCallback((text, tone = 'gold') => {
    const id = ++popupIdRef.current;
    setPopups((p) => [...p.slice(-4), { id, text, tone }]);
    const tm = setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 1050);
    popupTimers.current.push(tm);
  }, []);

  const bannerIdRef = useRef(0);
  const showBanner = useCallback((data, dur = 2500) => {
    clearTimeout(bannerTimerRef.current);
    bannerIdRef.current += 1;
    setBanner({ ...data, id: bannerIdRef.current });
    bannerTimerRef.current = setTimeout(() => setBanner(null), dur);
  }, []);

  /* ---------- پایان نبرد ---------- */
  const endMission = useCallback(
    (reason, payload) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const cur = snapRef.current;
      const st = payload || {
        score: cur.score,
        kills: cur.kills,
        maxChain: cur.maxChain,
        hp: cur.hp,
        time: cur.time,
        waveIndex: cur.waveIndex,
      };
      const victory = reason === 'victory';
      const finalScore = Math.max(0, Math.round(st.score || 0));
      const { best, isRecord } = submitBest('aliens', 'default', finalScore);
      let stars;
      if (victory) stars = 1 + (st.hp >= 55 ? 1 : 0) + (st.time <= 520 ? 1 : 0);
      else stars = st.waveIndex + 1 >= 9 ? 2 : st.waveIndex + 1 >= 4 ? 1 : 0;
      setEndStats({
        score: finalScore,
        kills: st.kills || 0,
        maxChain: st.maxChain || 1,
        hp: st.hp ?? 0,
        time: st.time || 0,
        waveIndex: st.waveIndex ?? 0,
        wavesCleared: victory ? WAVE_COUNT : Math.max(0, Math.min(WAVE_COUNT - 1, st.waveIndex ?? 0)),
        victory,
        stars,
        best,
        isRecord,
      });
      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setFire(false);
      keysRef.current = { up: false, down: false, left: false, right: false, space: false };
      joyRef.current = { x: 0, y: 0 };
      fireTouchRef.current = false;
      setPhase('ended');
      clearTimeout(bannerTimerRef.current);
      setBanner(null);
      if (victory) sounds.missionWin();
      else sounds.wrong();
      if (isRecord) setTimeout(() => sounds.record(), 950);
    },
    []
  );

  cbRef.current = {
    onWaveStart: ({ index, wave }) => {
      const boss = wave.spawns.find((s) => s.boss);
      showBanner(
        {
          kind: boss ? 'boss' : 'wave',
          title: boss ? `موج ${toFa(index + 1)}: ${boss.name}` : `موج ${toFa(index + 1)} از ${toFa(WAVE_COUNT)}`,
          sub: boss ? wave.title : wave.title,
          hint: wave.hint,
        },
        boss ? 3200 : 2600
      );
    },
    onWaveClear: ({ index, bonus, last }) => {
      if (!last) {
        showBanner({ kind: 'clear', title: 'موج پاک شد!', sub: `جایزهٔ موج: +${toFa(bonus)} امتیاز` }, 1700);
      }
    },
    onKill: ({ gained, chain: ch, boss }) => {
      addPopup(`+${toFa(gained)}${ch > 1 ? ` ×${toFa(ch)}` : ''}`, boss ? 'boss' : 'gold');
    },
    onPlayerHit: ({ hp }) => {
      setHitTick((t) => t + 1);
      if (hp > 0 && hp <= 25) showToast('جان تو کم است — گوی سبز را بگیر یا دَش کن!', 'error', 2000);
    },
    onPickup: ({ type, gained }) => {
      if (type === 'score') addPopup(`+${toFa(gained)}`, 'cyan');
      else addPopup('+۱۶ جان', 'heal');
    },
    onVictory: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('victory', payload);
      }, 1400);
    },
    onDeath: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('dead', payload);
      }, 800);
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
      sceneApi = createAliensScene(container, {
        onWaveStart: (d) => cbRef.current.onWaveStart(d),
        onWaveClear: (d) => cbRef.current.onWaveClear(d),
        onKill: (d) => cbRef.current.onKill(d),
        onPlayerHit: (d) => cbRef.current.onPlayerHit(d),
        onPickup: (d) => cbRef.current.onPickup(d),
        onVictory: (d) => cbRef.current.onVictory(d),
        onDeath: (d) => cbRef.current.onDeath(d),
        onSnapshot: (s) => cbRef.current.onSnapshot(s),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__aliensApi = sceneApi;
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__aliensApi;
      sceneApi.dispose();
    };
  }, []);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(bannerTimerRef.current);
      popupTimers.current.forEach((t) => clearTimeout(t));
    },
    []
  );

  /* ---------- شروع نبرد ---------- */
  const startMission = useCallback(() => {
    sounds.unlock();
    endedRef.current = false;
    keysRef.current = { up: false, down: false, left: false, right: false, space: false };
    joyRef.current = { x: 0, y: 0 };
    fireTouchRef.current = false;
    setPopups([]);
    setEndStats(null);
    setBanner(null);
    setHitTick(0);
    setPhase('playing');
    const api = apiRef.current;
    if (api) {
      api.setMove(0, 0);
      api.setFire(false);
      api.setAutoAim(touchUI);
      api.startMission();
    }
  }, [touchUI]);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startMission();
  }, [phase, startMission]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- کیبورد ---------- */
  const syncMove = useCallback(() => {
    const k = keysRef.current;
    const j = joyRef.current;
    const mx = clamp((k.right ? 1 : 0) - (k.left ? 1 : 0) + j.x, -1, 1);
    const my = clamp((k.up ? 1 : 0) - (k.down ? 1 : 0) + j.y, -1, 1);
    apiRef.current?.setMove(mx, my);
  }, []);

  const syncFire = useCallback(() => {
    apiRef.current?.setFire(keysRef.current.space || fireTouchRef.current);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const down = (e) => {
      const code = e.code;
      const k = keysRef.current;
      let handled = true;
      if (code === 'KeyW' || code === 'ArrowUp') { if (!k.up) { k.up = true; syncMove(); } }
      else if (code === 'KeyS' || code === 'ArrowDown') { if (!k.down) { k.down = true; syncMove(); } }
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (!k.left) { k.left = true; syncMove(); } }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (!k.right) { k.right = true; syncMove(); } }
      else if (code === 'Space') { if (!k.space) { k.space = true; syncFire(); } }
      else if (code === 'ShiftLeft' || code === 'ShiftRight') { if (!e.repeat) apiRef.current?.requestDash(); }
      else handled = false;
      if (handled) e.preventDefault();
    };
    const up = (e) => {
      const code = e.code;
      const k = keysRef.current;
      if (code === 'KeyW' || code === 'ArrowUp') { if (k.up) { k.up = false; syncMove(); } }
      else if (code === 'KeyS' || code === 'ArrowDown') { if (k.down) { k.down = false; syncMove(); } }
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (k.left) { k.left = false; syncMove(); } }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (k.right) { k.right = false; syncMove(); } }
      else if (code === 'Space') { if (k.space) { k.space = false; syncFire(); } }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase, syncMove, syncFire]);

  useEffect(() => {
    if (phase !== 'playing') {
      keysRef.current = { up: false, down: false, left: false, right: false, space: false };
      joyRef.current = { x: 0, y: 0 };
      fireTouchRef.current = false;
      apiRef.current?.setMove(0, 0);
      apiRef.current?.setFire(false);
    }
  }, [phase]);

  /* ---------- نشانه‌گر ماوس ---------- */
  useEffect(() => {
    if (phase !== 'playing' || touchUI) return undefined;
    const move = (e) => {
      const el = crossRef.current;
      const container = containerRef.current;
      if (!el || !container) return;
      const r = container.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.style.opacity = x >= 0 && y >= 0 && x <= r.width && y <= r.height ? '1' : '0';
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [phase, touchUI]);

  const onJoyChange = useCallback(
    (x, y) => {
      joyRef.current = { x, y };
      syncMove();
    },
    [syncMove]
  );

  /* ---------- مقادیر نمایشی ---------- */
  const waveNo = clamp(snap.waveIndex + 1, 1, WAVE_COUNT);
  const hpPct = clamp((snap.hp / Math.max(1, snap.maxHp)) * 100, 0, 100);
  const lowHp = phase === 'playing' && hpPct <= 25;
  const dashReady = snap.dashCd <= 0.02;

  return (
    <div className="app-root aliens-root">
      <TopBar
        title="نبرد بیگانگان"
        icon={<Crosshair size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد نبرد" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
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
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(snap.score)} />
            <StatChip tone="cyan" icon={<Target size={13} />} label="موج" value={`${toFa(waveNo)}/${toFa(WAVE_COUNT)}`} />
            {snap.chain > 1 && <StatChip tone="gold" icon={<Flame size={13} />} label="ضریب" value={`×${toFa(snap.chain)}`} />}
            <StatChip icon={<Clock size={13} />} label="زمان" value={formatClock(Math.floor(snap.time))} />
            <span className={`chip al-sky-chip ${snap.dayK > 0.5 ? 'gold' : 'violet'}`} title="چرخهٔ شب و روز سیاره">
              <SkyDial dayTime={snap.dayPhase} />
              <span>{skyLabel(snap.dayPhase)}</span>
            </span>
          </>
        )}
      </TopBar>

      <div className="scene-wrap aliens-scene">
        <div className="scene-container aliens-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای مبارزه با بیگانگان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال فرود در میدان نبرد…</span>
            </div>
          )}
        </div>

        {phase === 'playing' && (
          <>
            {/* نشانه‌گر ماوس */}
            {!touchUI && <div className="al-crosshair" ref={crossRef} aria-hidden="true"><i /></div>}

            {/* دشمنان باقی‌مانده */}
            <div className="al-remain panel">
              <Target size={13} />
              {snap.remaining > 0 ? (
                <span><b>{toFa(snap.remaining)}</b> بیگانه باقی مانده</span>
              ) : (
                <span>موج در حال پایان…</span>
              )}
            </div>

            {/* نوار جان غول */}
            {snap.boss && (
              <div className="al-boss panel" role="status">
                <div className="al-boss__head">
                  <span className="al-boss__name"><Shield size={14} /> {snap.boss.name}</span>
                  <span className="al-boss__hp">{toFa(snap.boss.hp)} / {toFa(snap.boss.maxHp)}</span>
                </div>
                <div className="al-boss__bar">
                  <span className="al-boss__fill" style={{ width: `${Math.round(snap.boss.ratio * 100)}%` }} />
                </div>
              </div>
            )}

            {/* بنر موج */}
            {banner && (
              <div key={banner.id} className={`al-banner al-banner--${banner.kind}`} role="status">
                <div className="al-banner__title">{banner.title}</div>
                <div className="al-banner__sub">{banner.sub}</div>
                {banner.hint && <div className="al-banner__hint">{banner.hint}</div>}
              </div>
            )}

            {/* جهش امتیاز */}
            {popups.length > 0 && (
              <div className="al-pops" aria-hidden="true">
                {popups.map((p) => (
                  <span key={p.id} className={`al-pop al-pop--${p.tone}`}>{p.text}</span>
                ))}
              </div>
            )}

            {/* فلاش آسیب */}
            {hitTick > 0 && <div key={hitTick} className="al-hitflash" aria-hidden="true" />}
            {lowHp && <div className="al-lowhp" aria-hidden="true" />}

            {/* نوار جان و دَش */}
            <div className="al-bottom">
              <div className={`al-dash panel ${dashReady ? 'is-ready' : ''}`}>
                <Zap size={13} />
                <span>دَش</span>
                <div className="al-dash__bar">
                  <span style={{ width: `${Math.round(snap.dashRatio * 100)}%` }} />
                </div>
              </div>
              <div className={`al-hp panel ${lowHp ? 'is-low' : ''}`}>
                <div className="al-hp__row">
                  <span className="al-hp__lbl"><Heart size={13} /> جان</span>
                  <b className="al-hp__num">{toFa(Math.ceil(snap.hp))}</b>
                </div>
                <div className="al-hp__bar">
                  <span className="al-hp__fill" style={{ width: `${hpPct}%` }} />
                </div>
              </div>
            </div>

            {/* راهنمای کیبورد */}
            {!touchUI && (
              <div className="rv-keys al-keys">
                <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> حرکت</span>
                <span><kbd>ماوس</kbd> نشانه</span>
                <span><kbd>Space</kbd> شلیک</span>
                <span><kbd>Shift</kbd> دَش</span>
              </div>
            )}

            {/* کنترل‌های لمسی */}
            {touchUI && (
              <>
                <div className="al-touch-left">
                  <Joystick onChange={onJoyChange} />
                </div>
                <div className="al-touch-right">
                  <button
                    type="button"
                    className={`al-tbtn al-dashbtn ${dashReady ? 'is-ready' : ''}`}
                    aria-label="دَش"
                    style={{ '--cd': `${Math.round(snap.dashRatio * 100)}%` }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      apiRef.current?.requestDash();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <Zap size={19} />
                    <span>دَش</span>
                  </button>
                  <button
                    type="button"
                    className="al-firebtn"
                    aria-label="شلیک"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        /* بی‌صدا */
                      }
                      e.currentTarget.classList.add('is-down');
                      fireTouchRef.current = true;
                      syncFire();
                    }}
                    onPointerUp={(e) => {
                      e.currentTarget.classList.remove('is-down');
                      fireTouchRef.current = false;
                      syncFire();
                    }}
                    onPointerCancel={(e) => {
                      e.currentTarget.classList.remove('is-down');
                      fireTouchRef.current = false;
                      syncFire();
                    }}
                    onLostPointerCapture={(e) => {
                      e.currentTarget.classList.remove('is-down');
                      fireTouchRef.current = false;
                      syncFire();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <Crosshair size={26} />
                    <span>شلیک</span>
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && <AliensStartModal onStart={startMission} onExit={onExit} />}
      {phase === 'ended' && endStats && <AliensEndModal stats={endStats} onRestart={startMission} onExit={onExit} />}
      {helpOpen && <AliensHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
