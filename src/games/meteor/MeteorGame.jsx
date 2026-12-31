import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock,
  Compass,
  Crosshair,
  FastForward,
  Flame,
  Info,
  Lightbulb,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { createMeteorScene } from './MeteorScene.js';
import {
  CONSTELLATIONS,
  DIFFICULTIES,
  DIFFICULTY_LIST,
  SHOWER_BY_ID,
  directionName,
} from './meteorData.js';
import { STAR_INFO } from '../constellation/constellationInfo.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, formatHours, toFa } from '../../utils/format.js';
import { shuffle } from '../../utils/math.js';
import {
  Confetti,
  IconButton,
  Modal,
  ScoreRing,
  StarRating,
  StatChip,
  Toast,
  TopBar,
} from '../../components/ui.jsx';

/* ============================================================
   لایه برچسب‌های آسمان
============================================================ */
function MeteorOverlay({
  api,
  subscribeView,
  phase,
  showNames,
  selected,
  hoverId,
  answered,
  answeredCorrect,
  shower,
  lst,
}) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;

  // با تغییر ساعت آسمانی یا وضعیت بازی، برچسب‌ها باید دوباره محاسبه شوند
  // (وابستگی‌های props برای اطمینان از رندر مجدد است)
  void lst;
  void phase;
  void selected;
  void hoverId;
  void answered;

  const screens = api.getConstellationScreens();
  const radiant = answeredCorrect && shower ? api.getRadiantScreen() : null;
  const namesVisible = showNames || answered;

  // نام ستاره‌های نام‌دار کنار هر ستاره (برای صورت‌های فلکی روی صحنه)
  const starLabels = [];
  if (phase === 'playing') {
    for (const l of screens) {
      if (!l.visible || l.altDeg < -4) continue;
      const c = CONSTELLATIONS[l.id];
      if (!c) continue;
      if (!Object.keys(c.pts).some((k) => STAR_INFO[k])) continue;
      const positions = api.getConstellationStarsScreen(l.id);
      for (const pos of positions) {
        if (STAR_INFO[pos.key]) starLabels.push({ id: `${l.id}-${pos.key}`, x: pos.x, y: pos.y, fa: STAR_INFO[pos.key].fa });
      }
    }
  }

  return (
    <div className="scene-overlay m-overlay-labels">
      {namesVisible &&
        phase === 'playing' &&
        screens.map((l) => {
          if (!l.visible || l.altDeg < -4) return null;
          const c = CONSTELLATIONS[l.id];
          const isSel = l.id === selected;
          const isHover = l.id === hoverId;
          const isCorrect = answered && shower && l.id === shower.const;
          const color = isCorrect ? '#4fe0a8' : isSel ? '#ffd166' : isHover ? '#ffffff' : 'rgba(190,210,255,0.86)';
          return (
            <div
              key={l.id}
              className={`m-const-label ${isSel ? 'is-selected' : ''} ${isCorrect ? 'is-correct' : ''}`}
              style={{ left: l.x, top: l.y, color, opacity: Math.max(0.45, Math.min(1, 0.88 - Math.max(0, -l.altDeg) * 0.06)) }}
            >
              {c.fa}
            </div>
          );
        })}
      {starLabels.map((sl) => (
        <span key={sl.id} className="m-star-label" style={{ left: sl.x, top: sl.y }}>
          {sl.fa}
        </span>
      ))}
      {radiant && radiant.visible && (
        <div className="m-radiant-label" style={{ left: radiant.x, top: radiant.y - 46 }}>
          <span className="m-radiant-label__dot" />
          کانون بارش {shower.fa}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   دخترک رصدگر
============================================================ */
function ObserverGirl({ pointing }) {
  return (
    <div className={`m-girl ${pointing ? 'pointing' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 180 176" width="160" height="156">
        <defs>
          <linearGradient id="mg-rim" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(111,214,255,.32)" />
            <stop offset="100%" stopColor="rgba(111,214,255,0)" />
          </linearGradient>
        </defs>
        {/* تپه */}
        <ellipse cx="100" cy="168" rx="92" ry="15" fill="#081226" />
        <ellipse cx="128" cy="164" rx="58" ry="9" fill="#122443" />
        {/* تلسکوپ روی سه‌پایه */}
        <g stroke="#0c1830" strokeWidth="3.4" strokeLinecap="round" fill="none">
          <path d="M132 116 L118 160" />
          <path d="M132 116 L138 160" />
          <path d="M132 116 L154 160" />
        </g>
        <g transform="rotate(-22 132 110)">
          <rect x="104" y="102" width="56" height="13" rx="6" fill="#122443" stroke="rgba(111,214,255,.28)" strokeWidth="1.2" />
          <rect x="156" y="100" width="9" height="17" rx="3" fill="#071022" />
          <rect x="96" y="105" width="9" height="7" rx="2" fill="#071022" />
        </g>
        {/* دخترک */}
        <g fill="#0c1830">
          <path d="M64 78 Q57 112 52 152 L90 152 Q86 112 82 78 Z" />
          <path d="M52 149 Q72 143 92 152 L94 162 L48 162 Z" fill="#0e1e3c" />
          <circle cx="74" cy="58" r="11.5" />
          <path d="M63 54 Q55 43 59 35 Q70 26 83 35 Q89 42 84 55 Q84 68 93 80 Q80 76 76 63 Z" />
          <path className="m-girl-hair" d="M63 52 Q45 43 36 52 Q49 50 56 64 Z" fill="#0e1e3c" />
          <path d="M64 86 Q56 104 60 120" stroke="#0c1830" strokeWidth="6.4" strokeLinecap="round" fill="none" />
          <circle cx="60" cy="121" r="3.6" />
        </g>
        <path className="m-girl-arm" d="M81 84 Q102 65 114 38" stroke="#0c1830" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle className="m-girl-hand" cx="115" cy="36" r="4.4" fill="#0c1830" />
        <path d="M81 84 Q102 65 114 38" stroke="url(#mg-rim)" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path d="M59 36 Q70 27 83 36" stroke="rgba(111,214,255,.22)" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        {/* بوته‌ها */}
        <g stroke="#081226" strokeWidth="1.7" strokeLinecap="round" fill="none">
          <path d="M20 158 q2 -8 6 -10 M27 160 q0 -7 4 -10 M158 157 q2 -6 6 -8" />
        </g>
      </svg>
    </div>
  );
}

/* ============================================================
   مودال شروع و انتخاب سطح
============================================================ */
function MeteorStartModal({ diff, setDiff, onStart, onExit }) {
  return (
    <Modal label="شروع بازی شکارچی کانون بارش‌ها" hideClose wide>
      <div className="modal-icon"><Sparkles size={24} /></div>
      <h2 className="modal-title">شکارچی کانون بارش‌ها</h2>
      <p className="modal-sub">
        دخترک رصدگر روی تپه ایستاده و به آسمان شب نگاه می‌کند. با گشتن روی افق و جلو بردن
        ساعت آسمانی، صورت فلکی‌ای را پیدا کن که کانون بارش شهابی در آن قرار دارد؛ بعد بارش شهاب‌ها را تماشا کن.
      </p>

      <ul className="tip-list m-start-tips">
        <li>
          <Compass size={15} />
          <span><strong>گشتن روی افق:</strong> صحنه را با ماوس یا انگشت بکش تا دور تا دور آسمان بچرخی. با چرخ ماوس یا دو انگشت بزرگ‌نمایی کن.</span>
        </li>
        <li>
          <Clock size={15} />
          <span><strong>ساعت آسمانی:</strong> با نوار زمان، شب را جلو ببر؛ ستاره‌ها دور ستارهٔ قطبی می‌چرخند و صورت‌های فلکی جدید از افق بالا می‌آیند.</span>
        </li>
        <li>
          <Target size={15} />
          <span><strong>ثبت پاسخ:</strong> صورت فلکی مورد نظر را انتخاب کن و «ثبت پاسخ» را بزن. اگر درست باشد، بارش شهابی از کانون آن شروع می‌شود!</span>
        </li>
      </ul>

      <p className="m-diff-lbl">سطح دشواری را انتخاب کن:</p>
      <div className="mode-grid m-diff-grid">
        {DIFFICULTY_LIST.map((d) => {
          const best = getBest('meteor', d.id);
          return (
            <button
              key={d.id}
              type="button"
              className={`mode-card ${diff === d.id ? 'selected' : ''}`}
              onClick={() => {
                sounds.click();
                setDiff(d.id);
              }}
              aria-pressed={diff === d.id}
            >
              <div className="mode-card__top">
                <span className="mode-card__title">{d.name}</span>
                <span className="mode-card__check"><CheckCircle2 size={13} /></span>
              </div>
              <span className="mode-card__desc">{d.desc}</span>
              <div className="mode-card__meta">
                <span className="chip">{toFa(d.targets.length)} بارش</span>
                {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
              </div>
            </button>
          );
        })}
      </div>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(diff)}>
          <Sparkles size={18} />
          شروع رصد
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
function MeteorHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای شکارچی بارش‌ها</h2>
      <p className="modal-sub">
        هر بارش شهابی از ناحیه‌ای از آسمان می‌بارد که به آن <strong>کانون بارش</strong> می‌گویند؛ معمولاً کانون
        درون یک صورت فلکی است و بارش به نام همان صورت فلکی یا ستارهٔ نزدیکش نام‌گذاری می‌شود.
      </p>

      <div className="m-help-grid">
        <div>
          <h4 className="modal-section-title"><Target size={14} /> چطور بازی کنیم؟</h4>
          <ul className="tip-list m-help-list">
            <li><span>صورت فلکی‌ای را که فکر می‌کنی کانون بارش در آن است انتخاب کن و «ثبت پاسخ» را بزن.</span></li>
            <li><span>اگر صورت فلکی زیر افق باشد، پیام راهنما نشان داده می‌شود؛ ساعت آسمانی را جلو ببر تا از افق بالا بیاید.</span></li>
            <li><span>پاسخ درست: بارش شهابی از کانون شروع می‌شود و ۱۰ امتیاز می‌گیری. راهنما ۳ امتیاز کم می‌کند.</span></li>
            <li><span>سطح سخت نام صورت‌های فلکی را پنهان می‌کند؛ آن‌ها را از روی شکل ستاره‌ها بشناس.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Clock size={14} /> ساعت آسمانی چیست؟</h4>
          <p className="m-help-text">
            زمین در شبانه‌روز می‌چرخد و به همین دلیل ستاره‌ها از شرق طلوع می‌کنند و به سمت غرب می‌روند.
            «ساعت آسمانی» (زمان نجومی) نشان می‌دهد در این لحظه کدام بخش از آسمان بالای سر رصدگر است.
            با جلو بردن این نوار، آسمان دور ستارهٔ قطبی می‌چرخد؛ انگار چند ساعت از شب گذشته است.
            این گنبد برای عرض جغرافیایی ۳۵٫۷ درجهٔ شمالی (تهران) ساخته شده و ستاره‌ها با مختصات واقعی خودشان قرار دارند.
          </p>
        </div>
      </div>

      <h4 className="modal-section-title"><Flame size={14} /> کانون بارش و شهاب‌ها</h4>
      <p className="m-help-text">
        شهاب‌ها ذرات کوچک غبار دنباله‌دارها هستند که با سرعت زیاد وارد جو زمین می‌شوند و در اثر اصطکاک می‌درخشند.
        چون این ذرات تقریباً موازی با هم وارد جو می‌شوند، از دید ما همه از یک نقطهٔ آسمان به نظر می‌رسند می‌آیند؛
        همان «کانون بارش». بارش برساووشی از دنباله‌دار سوئیفت–تاتل و بارش جوزایی از سیارک فایتون می‌آید.
      </p>

      <h4 className="modal-section-title"><Compass size={14} /> کنترل‌ها</h4>
      <ul className="tip-list m-help-list m-help-list--cols">
        <li><span><strong>چرخش آسمان:</strong> کشیدن ماوس یا یک انگشت روی صحنه</span></li>
        <li><span><strong>بزرگ‌نمایی:</strong> چرخ ماوس یا دو انگشت روی صفحه لمسی</span></li>
        <li><span><strong>انتخاب صورت فلکی:</strong> کلیک یا ضربه روی ستاره‌ها و خط‌های آن</span></li>
        <li><span><strong>دکمه‌های نما:</strong> بزرگ‌نمایی، کوچک‌نمایی، بازنشانی و بازگشت به شمال</span></li>
      </ul>

      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال پایان
============================================================ */
function MeteorEndModal({ stats, diff, onRestart, onChangeLevel, onExit }) {
  const { score, firstTry, wrong, skipped, total, elapsed, isRecord, best, stars } = stats;
  const ratio = firstTry / Math.max(1, total);
  const pctVal = Math.round(ratio * 100);
  const rank = stars === 3 ? 'شکارچی افسانه‌ای آسمان' : stars === 2 ? 'رصدگرِ ماهر بارش‌ها' : 'کاوشگرِ تازه‌کار';
  const message =
    stars === 3
      ? 'تقریباً همهٔ کانون‌ها را از تلاش اول پیدا کردی؛ آسمان شب را مثل یک رصدگر حرفه‌ای می‌شناسی!'
      : stars === 2
        ? 'آفرین! بیشتر کانون‌ها را درست یافتی؛ با کمی گشتن بیشتر روی افق، عالی می‌شوی.'
        : 'اشکالی ندارد؛ هر بار که آسمان را می‌گردی صورت‌های فلکی بیشتری را به خاطر می‌سپاری. دوباره تلاش کن!';
  const recap = stats.queue.map((s) => (s && s.fa ? s : SHOWER_BY_ID[s])).filter(Boolean);

  return (
    <>
      <Modal label="نتیجه رصد" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید در سطح {DIFFICULTIES[diff].name}!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="m-result-body">
          <ScoreRing value={pctVal} size={112} stroke={9} color="var(--cyan)">
            <div>
              <div style={{ fontSize: 28, color: 'var(--cyan)' }}>{toFa(pctVal)}٪</div>
              <div style={{ fontSize: 10.5, fontFamily: 'var(--font-body)', color: 'var(--ink-faint)' }}>در تلاش اول</div>
            </div>
          </ScoreRing>
          <div className="stat-grid m-result-stats">
            <div className="stat-box">
              <span className="stat-box__num">{toFa(score)}</span>
              <span className="stat-box__lbl">امتیاز کل</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num green">{toFa(firstTry)}</span>
              <span className="stat-box__lbl">از {toFa(total)} در تلاش اول</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num coral">{toFa(wrong)}</span>
              <span className="stat-box__lbl">پاسخ اشتباه</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num cyan">{formatClock(elapsed)}</span>
              <span className="stat-box__lbl">زمان رصد</span>
            </div>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__title"><Sparkles size={13} /> بارش‌هایی که این دور کاوش کردی</div>
          <div className="tag-row">
            {recap.map((s) => (
              <span key={s.id} className="chip"><span>{s.fa}</span><span className="dot-sep" /><b>{s.constFa}</b></span>
            ))}
          </div>
          <div className="m-recap__best">
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد سطح {DIFFICULTIES[diff].name}: <b>{toFa(Math.max(best, score))}</b></span>
            {skipped > 0 && <span className="chip"><Lightbulb size={12} /> رد شده: <b>{toFa(skipped)}</b></span>}
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            بازی دوباره
          </button>
          <button type="button" className="btn btn-ghost" onClick={onChangeLevel}>تغییر سطح</button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={60} /></div>
    </>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function MeteorGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});
  const viewListenersRef = useRef(new Set());

  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [diff, setDiff] = useState('easy');
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);
  const [hoverId, setHoverId] = useState(null);
  const [lst, setLst] = useState(6);
  const [cam, setCam] = useState({ az: 0, alt: 22 });
  const [timeLapse, setTimeLapse] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [targetAlt, setTargetAlt] = useState(null);

  const lstRef = useRef(lst);
  lstRef.current = lst;
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const lastCamUpdateRef = useRef(0);

  const diffConfig = DIFFICULTIES[diff];
  const shower = queue[idx] || null;
  const total = queue.length;
  const showNames = diffConfig.showNames;

  /* ---------- اعلان ---------- */
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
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

  /* ---------- اشتراک نما ---------- */
  const subscribeView = useCallback((fn) => {
    viewListenersRef.current.add(fn);
    return () => viewListenersRef.current.delete(fn);
  }, []);
  const emitView = useCallback(() => {
    viewListenersRef.current.forEach((fn) => fn());
  }, []);

  cbRef.current = {
    onViewChange: () => {
      emitView();
      const now = performance.now();
      if (now - lastCamUpdateRef.current < 90) return;
      lastCamUpdateRef.current = now;
      const c = apiRef.current?.getCamera();
      if (c) {
        setCam((prev) => (Math.abs(prev.az - c.az) > 0.3 || Math.abs(prev.alt - c.alt) > 0.3 ? { az: c.az, alt: c.alt } : prev));
      }
    },
    onHover: (id) => {
      setHoverId(id);
      apiRef.current?.setHover(id);
    },
    onClick: (id) => cbRef.current._click?.(id),
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createMeteorScene(container, {
        onViewChange: () => cbRef.current.onViewChange(),
        onHover: (id) => cbRef.current.onHover(id),
        onConstellationClick: (id) => cbRef.current.onClick(id),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__meteorApi = sceneApi;
    setApi(sceneApi);
    setSceneReady(true);
    sceneApi.setLST(6);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__meteorApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, []);

  /* ---------- زمان‌سنج ---------- */
  useEffect(() => {
    if (phase !== 'playing' || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, endStats]);

  /* ---------- گذر زمان (چرخش خودکار آسمان) ---------- */
  useEffect(() => {
    if (!timeLapse || phase !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = (lstRef.current + dt * 1.15) % 24;
      lstRef.current = next;
      apiRef.current?.setLST(next);
      setLst(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timeLapse, phase]);

  /* ---------- هشدار زیر افق بودن هدف ---------- */
  useEffect(() => {
    if (!api || phase !== 'playing' || !shower) {
      setTargetAlt(null);
      return;
    }
    const s = api.getConstellationScreens().find((q) => q.id === shower.const);
    setTargetAlt(s ? s.altDeg : null);
  }, [api, phase, shower, lst, queue, idx]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  /* ---------- شروع بازی ---------- */
  const startGame = useCallback((difficulty) => {
    const cfg = DIFFICULTIES[difficulty];
    const q = shuffle(cfg.targets).map((id) => SHOWER_BY_ID[id]);
    sounds.unlock();
    sounds.startAmbience('cosmos', { volume: 0.85 });
    setDiff(difficulty);
    setQueue(q);
    setIdx(0);
    setScore(0);
    setRight(0);
    setWrong(0);
    setSkipped(0);
    setFirstTry(0);
    setSelected(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setHoverId(null);
    setHintsUsed(0);
    setElapsed(0);
    elapsedRef.current = 0;
    setEndStats(null);
    setTimeLapse(false);
    setLst(6);
    lstRef.current = 6;
    setPhase('playing');
    const sceneApi = apiRef.current;
    if (sceneApi) {
      sceneApi.setLST(6);
      sceneApi.setSelected(null);
      sceneApi.setAnswerState(null);
      sceneApi.setHover(null);
      sceneApi.hideRadiant();
      sceneApi.resetView();
      sceneApi.setFOV(70);
    }
  }, []);

  /* ---------- پایان بازی ---------- */
  const finishGame = useCallback(
    (finalScore, finalFirstTry, finalWrong, finalSkipped, difficulty) => {
      const cfg = DIFFICULTIES[difficulty];
      const n = cfg.targets.length;
      const ratio = finalFirstTry / Math.max(1, n);
      const stars = ratio >= 0.85 ? 3 : ratio >= 0.5 ? 2 : 1;
      const { best, isRecord } = submitBest('meteor', difficulty, finalScore);
      setEndStats({
        score: finalScore,
        firstTry: finalFirstTry,
        wrong: finalWrong,
        skipped: finalSkipped,
        total: n,
        elapsed: elapsedRef.current,
        isRecord,
        best,
        stars,
        queue: [...queue],
      });
      setPhase('ended');
      setTimeLapse(false);
      sounds.gameComplete();
      if (isRecord) setTimeout(() => sounds.record(), 750);
    },
    [queue]
  );

  /* ---------- انتخاب از صحنه ---------- */
  const handleSceneClick = useCallback(
    (id) => {
      if (phase !== 'playing' || answered) return;
      sounds.click();
      setSelected(id);
      apiRef.current?.setSelected(id);
    },
    [phase, answered]
  );
  cbRef.current._click = handleSceneClick;

  /* ---------- ثبت پاسخ ---------- */
  const submit = useCallback(() => {
    if (!shower || !selected || answered || phase !== 'playing') return;
    const correct = selected === shower.const;
    const sceneApi = apiRef.current;
    setAnswered(true);
    setTimeLapse(false);
    sceneApi?.setAnswerState(shower.const);
    if (correct) {
      const points = 10;
      const newScore = score + points;
      const newRight = right + 1;
      const newFirst = firstTry + 1;
      setScore(newScore);
      setRight(newRight);
      setFirstTry(newFirst);
      setAnsweredCorrect(true);
      sounds.correct();
      sceneApi?.showRadiant(shower.ra, shower.dec, shower.const);
      setTimeout(() => sounds.meteorBurst(), 220);
      setTimeout(() => sceneApi?.lookAtRadiant(), 420);
    } else {
      setWrong((w) => w + 1);
      setAnsweredCorrect(false);
      sounds.wrong();
      showToast('پاسخ اشتباه است؛ پاسخ صحیح با رنگ سبز مشخص شد', 'error', 2300);
      const scr = sceneApi?.getConstellationScreens().find((s) => s.id === shower.const);
      if (scr) {
        setTimeout(() => sceneApi?.lookAtAltAz(scr.azDeg, Math.max(12, Math.min(58, scr.altDeg))), 320);
      }
    }
  }, [shower, selected, answered, phase, score, right, firstTry, showToast]);

  /* ---------- رد کردن ---------- */
  const skip = useCallback(() => {
    if (!shower || answered || phase !== 'playing') return;
    sounds.whoosh();
    setAnswered(true);
    setAnsweredCorrect(false);
    setSkipped((s) => s + 1);
    setTimeLapse(false);
    const sceneApi = apiRef.current;
    sceneApi?.setAnswerState(shower.const);
    const scr = sceneApi?.getConstellationScreens().find((s) => s.id === shower.const);
    if (scr) {
      setTimeout(() => sceneApi?.lookAtAltAz(scr.azDeg, Math.max(12, Math.min(58, scr.altDeg))), 250);
    }
  }, [shower, answered, phase]);

  /* ---------- مرحله بعد ---------- */
  const nextRound = useCallback(() => {
    sounds.click();
    if (idx + 1 >= total) {
      finishGame(score, firstTry, wrong, skipped, diff);
      return;
    }
    setIdx((i) => i + 1);
    setSelected(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setHoverId(null);
    const sceneApi = apiRef.current;
    sceneApi?.setSelected(null);
    sceneApi?.setAnswerState(null);
    sceneApi?.setHover(null);
    sceneApi?.hideRadiant();
  }, [idx, total, score, firstTry, wrong, skipped, diff, finishGame]);

  /* ---------- راهنما ---------- */
  const handleHint = useCallback(() => {
    if (phase !== 'playing' || answered || !shower) return;
    const scr = apiRef.current?.getConstellationScreens().find((s) => s.id === shower.const);
    if (!scr) return;
    setHintsUsed((h) => h + 1);
    setScore((s) => Math.max(0, s - 3));
    sounds.hint();
    if (scr.altDeg < 3) {
      showToast('این صورت فلکی الان نزدیک یا زیر افق است؛ با نوار ساعت آسمانی شب را جلو ببر', 'info', 2800);
    } else {
      apiRef.current?.lookAtAltAz(scr.azDeg, Math.max(18, Math.min(55, scr.altDeg)));
      showToast('دوربین به سمت صورت فلکی درست چرخید؛ حالا پیدایش کن', 'info', 2600);
    }
  }, [phase, answered, shower, showToast]);

  /* ---------- ساعت آسمانی ---------- */
  const handleLst = useCallback((v) => {
    setTimeLapse(false);
    setLst(v);
    lstRef.current = v;
    apiRef.current?.setLST(v);
  }, []);

  const toggleTimeLapse = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.click();
    setTimeLapse((v) => !v);
  }, [phase]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  const handleReset = useCallback(() => {
    if (phase === 'start') return;
    sounds.whoosh();
    startGame(diff);
    showToast('رصد از نو آغاز شد', 'info', 1600);
  }, [phase, diff, startGame, showToast]);

  const handleChangeLevel = useCallback(() => {
    setEndStats(null);
    setPhase('start');
    apiRef.current?.hideRadiant();
    apiRef.current?.setSelected(null);
    apiRef.current?.setAnswerState(null);
    apiRef.current?.resetView();
    setLst(6);
    apiRef.current?.setLST(6);
  }, []);

  const correctConst = shower ? CONSTELLATIONS[shower.const] : null;
  const belowHorizon = phase === 'playing' && !answered && targetAlt !== null && targetAlt < 2;
  const pointing = !!selected || (answered && answeredCorrect);

  return (
    <div className="app-root meteor-root">
      <TopBar
        title="شکارچی کانون بارش‌ها"
        icon={<Sparkles size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد رصد" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="راهنما (۳ امتیاز)" onClick={handleHint} disabled={phase !== 'playing' || answered}>
              <Lightbulb size={17} />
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
            <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="درست" value={toFa(right)} />
            {wrong > 0 && <StatChip tone="bad" icon={<XCircle size={13} />} label="غلط" value={toFa(wrong)} />}
            <StatChip tone="cyan" label="مرحله" value={`${toFa(idx + 1)}/${toFa(total)}`} />
            <StatChip label="سطح" value={diffConfig.name} />
            <StatChip icon={<Clock size={13} />} value={formatClock(elapsed)} />
          </>
        )}
      </TopBar>

      {/* صحنه آسمان */}
      <div className="scene-wrap meteor-scene">
        <div className="scene-container meteor-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن گنبد آسمان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال چیدن ستاره‌های آسمان…</span>
            </div>
          )}
        </div>

        {api && (
          <MeteorOverlay
            api={api}
            subscribeView={subscribeView}
            phase={phase}
            showNames={showNames}
            selected={selected}
            hoverId={hoverId}
            answered={answered}
            answeredCorrect={answeredCorrect}
            shower={shower}
            lst={lst}
          />
        )}
        <div className="scene-vignette" />
        <ObserverGirl pointing={pointing} />

        {/* کارت وظیفه */}
        {phase === 'playing' && shower && (
          <div className={`m-task ${answered ? 'is-answered' : ''}`}>
            <div className="m-task__sub">
              <Target size={13} />
              کانون این بارش در کدام صورت فلکی است؟
            </div>
            <div className="m-task__name">
              بارش {shower.fa}
              <small>{shower.en}</small>
            </div>
            {belowHorizon && (
              <div className="m-task__hint">
                <Mountain size={13} />
                این صورت فلکی الان نزدیک یا زیر افق است؛ با نوار ساعت آسمانی شب را جلو ببر
              </div>
            )}
          </div>
        )}

        {/* کارت آموزش پس از پاسخ */}
        {phase === 'playing' && answered && shower && correctConst && (
          <aside className="m-learn panel" aria-label="درباره این بارش">
            <div className="m-learn__lbl"><Info size={12} /> دربارهٔ این بارش</div>
            <div className="m-learn__cname">
              {correctConst.fa}
              <span>{correctConst.en}</span>
            </div>
            <p className="m-learn__info">{shower.info}</p>
            <div className="m-learn__chips">
              <span className="chip cyan"><CalendarDays size={11} /> اوج شمسی: <b>{shower.peakJalali}</b></span>
              <span className="chip gold"><Clock size={11} /> اوج میلادی: <b>{shower.peak}</b></span>
              <span className="chip">دنباله‌دار/مادر: <b>{shower.parent}</b></span>
              <span className="chip">نرخ اوج (ZHR): <b>{shower.zhr}</b></span>
            </div>
          </aside>
        )}

        {/* پنل ساعت آسمانی */}
        {phase === 'playing' && (
          <div className="m-time panel">
            <div className="m-time__row">
              <span className="m-time__lbl"><Clock size={15} /> ساعت آسمانی</span>
              <input
                className="range m-time__range"
                type="range"
                min="0"
                max="24"
                step="0.05"
                value={lst}
                onChange={(e) => handleLst(parseFloat(e.target.value))}
                aria-label="ساعت آسمانی"
              />
              <span className="m-time__val">{formatHours(lst)}</span>
              <button
                type="button"
                className={`iconbtn iconbtn--sm m-time__play ${timeLapse ? 'active' : ''}`}
                onClick={toggleTimeLapse}
                aria-label={timeLapse ? 'توقف گذر زمان' : 'گذر سریع زمان'}
                title={timeLapse ? 'توقف گذر زمان' : 'گذر سریع زمان'}
              >
                {timeLapse ? <Pause size={14} /> : <FastForward size={14} />}
              </button>
            </div>
            <div className="m-time__sub">
              <span className="m-time__compass"><Compass size={12} /> {directionName(cam.az)} • {toFa(Math.round(cam.az))}°</span>
              <span className="m-time__tip">نوار زمان، شب را جلو می‌برد و آسمان را می‌چرخاند</span>
            </div>
          </div>
        )}

        {/* قطب‌نما (دسکتاپ) */}
        {phase === 'playing' && (
          <div className="m-compass panel">
            <span className="m-compass__dial" aria-hidden="true">
              <span className="m-compass__needle" style={{ '--az': `${cam.az}deg` }} />
            </span>
            <div>
              <div className="m-compass__dir">{directionName(cam.az)}</div>
              <div className="m-compass__sub">سمت {toFa(Math.round(cam.az))}°</div>
            </div>
          </div>
        )}

        {/* کنترل‌های نما */}
        {phase === 'playing' && (
          <div className="m-controls" aria-label="کنترل‌های نما">
            <button type="button" onClick={() => apiRef.current?.zoomIn()} title="بزرگ‌نمایی" aria-label="بزرگ‌نمایی"><ZoomIn size={17} /></button>
            <button type="button" onClick={() => apiRef.current?.zoomOut()} title="کوچک‌نمایی" aria-label="کوچک‌نمایی"><ZoomOut size={17} /></button>
            <button type="button" onClick={() => apiRef.current?.resetView()} title="بازنشانی نما" aria-label="بازنشانی نما"><Crosshair size={17} /></button>
            <button type="button" onClick={() => apiRef.current?.gotoNorth()} title="رفتن به سمت شمال" aria-label="رفتن به سمت شمال"><Compass size={17} /></button>
          </div>
        )}

        {/* دکمه‌های اقدام */}
        {phase === 'playing' && (
          <div className="m-actions">
            {!answered ? (
              <>
                <button type="button" className="btn btn-primary" disabled={!selected} onClick={submit}>
                  <CheckCircle2 size={16} />
                  ثبت پاسخ
                </button>
                <button type="button" className="btn btn-ghost" onClick={skip}>
                  رد کردن
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={nextRound}>
                {idx + 1 >= total ? 'دیدن نتیجه' : 'مرحلهٔ بعد'}
              </button>
            )}
          </div>
        )}

        {/* راهنمای کنترل (دسکتاپ) */}
        {phase === 'playing' && !answered && (
          <div className="m-hintbar">
            <span><Compass size={12} /> کشیدن: گشتن روی آسمان</span>
            <span className="dot-sep" />
            <span><Clock size={12} /> نوار زمان: چرخش آسمان</span>
            <span className="dot-sep" />
            <span><Target size={12} /> کلیک روی ستاره‌ها: انتخاب صورت فلکی</span>
          </div>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && (
        <MeteorStartModal diff={diff} setDiff={setDiff} onStart={startGame} onExit={onExit} />
      )}
      {phase === 'ended' && endStats && (
        <MeteorEndModal
          stats={endStats}
          diff={diff}
          onRestart={() => startGame(diff)}
          onChangeLevel={handleChangeLevel}
          onExit={onExit}
        />
      )}
      {helpOpen && <MeteorHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
