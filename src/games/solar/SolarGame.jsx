import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock,
  Compass,
  Globe2,
  Info,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  Telescope,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { createSolarScene } from './SolarScene.js';
import { BODIES, BODY_BY_ID, SOLAR_MODES } from './solarData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, toFa } from '../../utils/format.js';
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
   برچسب سیاره‌ها روی صحنه
============================================================ */
function SolarOverlay({
  api,
  subscribeView,
  mode,
  selectedBody,
  hoverBody,
  answered,
  targetId,
  onSelect,
}) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  const screens = api.getBodyScreens();

  return (
    <div className="scene-overlay s-overlay">
      {screens.map((s) => {
        if (!s.visible) return null;
        const b = BODY_BY_ID[s.id];
        const isTarget = answered && targetId === s.id;
        const show =
          (mode === 'explore' && (selectedBody === s.id || hoverBody === s.id || selectedBody === null)) ||
          (mode === 'explore' && hoverBody === s.id) ||
          (mode === 'quiz' && (hoverBody === s.id || isTarget));
        if (!show) return null;
        const active = selectedBody === s.id || isTarget;
        const offY = s.id === 'sun' ? 50 : Math.max(22, 18 + b.radius * 9);
        return (
          <button
            key={s.id}
            type="button"
            className={`s-label ${active ? 'is-active' : ''} ${hoverBody === s.id ? 'is-hover' : ''} ${isTarget ? 'is-target' : ''}`}
            style={{ left: s.x, top: s.y - offY, '--bc': b.color }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(s.id);
            }}
            tabIndex={-1}
          >
            <span className="s-label__dot" />
            {b.fa}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
   کارت اطلاعات جسم
============================================================ */
function BodyCard({ body, mode, answered, correct, onClose, onNext, isLast, onExploreMore }) {
  if (!body) return null;
  return (
    <aside className={`s-card panel ${mode === 'quiz' ? 's-card--quiz' : ''}`} aria-label={`اطلاعات ${body.fa}`}>
      {mode === 'explore' && (
        <button type="button" className="iconbtn iconbtn--sm s-card__close" onClick={onClose} aria-label="بستن کارت" title="بستن">
          ×
        </button>
      )}
      <div className="s-card__head">
        <span className="s-card__orb" style={{ '--bc': body.color }} aria-hidden="true">
          <span />
        </span>
        <div>
          <h3>{body.fa}</h3>
          <div className="s-card__sub">
            <span>{body.en}</span>
            <span className="dot-sep" />
            <span>{body.type}</span>
          </div>
        </div>
      </div>

      {mode === 'quiz' && answered && (
        <div className={`s-card__verdict ${correct ? 'ok' : 'bad'}`}>
          {correct ? <CheckCircle2 size={14} /> : <Info size={14} />}
          {correct ? 'معما را درست حل کردی!' : 'پاسخ درست همین جسم بود؛ خوب است بشناسی‌اش.'}
        </div>
      )}

      <div className="s-card__facts">
        {body.facts.map(([k, v]) => (
          <div key={k} className="s-fact">
            <span className="s-fact__k">{k}</span>
            <span className="s-fact__v">{v}</span>
          </div>
        ))}
      </div>
      <p className="s-card__fact">{body.fact}</p>

      {mode === 'explore' && onExploreMore && (
        <div className="s-card__foot">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onExploreMore}>
            <Compass size={14} />
            بازگشت به نمای کلی
          </button>
        </div>
      )}
      {mode === 'quiz' && answered && (
        <div className="s-card__foot">
          <button type="button" className="btn btn-primary s-card__next" onClick={onNext}>
            {isLast ? 'دیدن نتیجه' : 'معمای بعدی'}
          </button>
        </div>
      )}
    </aside>
  );
}

/* ============================================================
   مودال شروع
============================================================ */
function SolarStartModal({ startMode, setStartMode, onStart, onExit }) {
  const best = getBest('solar', 'quiz');
  return (
    <Modal label="شروع بازی کارآگاه منظومه شمسی" hideClose wide>
      <div className="modal-icon"><Globe2 size={24} /></div>
      <h2 className="modal-title">کارآگاه منظومهٔ شمسی</h2>
      <p className="modal-sub">
        یک منظومهٔ شمسی زنده با خورشید، هشت سیاره و چهار سیارک سرشناس کمربند (سرس، وستا، پالاس و هیگیا) در پیش داری.
        می‌توانی آزادانه بچرخی و هر سیاره یا سیارک را از نزدیک ببینی، یا در چالش کارآگاه از روی نشانه‌ها جسم درست را پیدا کنی.
      </p>

      <div className="mode-grid s-mode-grid">
        {Object.values(SOLAR_MODES).map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mode-card ${startMode === m.id ? 'selected' : ''}`}
            onClick={() => {
              sounds.click();
              setStartMode(m.id);
            }}
            aria-pressed={startMode === m.id}
          >
            <div className="mode-card__top">
              <span className="mode-card__title">
                {m.id === 'explore' ? <Telescope size={16} /> : <Compass size={16} />}
                {m.name}
              </span>
              <span className="mode-card__check"><CheckCircle2 size={13} /></span>
            </div>
            <span className="mode-card__desc">{m.desc}</span>
            <div className="mode-card__meta">
              {m.id === 'explore' ? (
                <span className="chip"><Sparkles size={11} /> بدون امتیاز و زمان</span>
              ) : (
                <>
                  <span className="chip"><Sparkles size={11} /> ۱۳ معما</span>
                  {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
                </>
              )}
            </div>
          </button>
        ))}
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Compass size={15} />
          <span><strong>گشتن و بزرگ‌نمایی:</strong> صحنه را با ماوس یا انگشت بکش و با چرخ ماوس یا دو انگشت نزدیک‌تر شو.</span>
        </li>
        <li>
          <Telescope size={15} />
          <span><strong>کاوش:</strong> روی هر سیاره یا سیارک (یا برچسبش) بزن تا دوربین به آن نزدیک شود و کارت اطلاعاتش باز شود.</span>
        </li>
        <li>
          <Lightbulb size={15} />
          <span><strong>چالش:</strong> سیاره یا سیارکی که به معما می‌خورد را انتخاب کن؛ پاسخ درست ۱۰ امتیاز دارد و راهنما ۳ امتیاز کم می‌کند.</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(startMode)}>
          <Sparkles size={18} />
          {startMode === 'explore' ? 'شروع کاوش' : 'شروع چالش'}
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
function SolarHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای منظومهٔ شمسی</h2>
      <p className="modal-sub">
        منظومهٔ شمسی ما یک ستاره (خورشید)، هشت سیاره، قمرها، سیارک‌ها و دنباله‌دارها دارد.
        سیاره‌ها به ترتیب فاصله از خورشید عبارت‌اند از: عطارد، ناهید، زمین، مریخ، مشتری، کیوان، اورانوس و نپتون.
        چهار سیارک سرشناس کمربند هم در صحنه قابل انتخاب‌اند: سرس (سیارهٔ کوتوله)، وستا، پالاس و هیگیا.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Compass size={14} /> چالش کارآگاه</h4>
          <ul className="tip-list s-help-list">
            <li><span>در هر مرحله یک نشانه می‌بینی؛ سیاره، خورشید یا سیارکی را که به آن می‌خورد در صحنه پیدا کن و انتخاب کن.</span></li>
            <li><span>اگر اشتباه انتخاب کنی، ۲ امتیاز کم می‌شود و راهنمای کوچکی نمایش داده می‌شود؛ می‌توانی دوباره امتحان کنی.</span></li>
            <li><span>پاسخ درست در تلاش اول ۱۰ امتیاز و پس از یک اشتباه ۵ امتیاز دارد.</span></li>
            <li><span>در پایان، درجهٔ کارآگاهی‌ات را بر اساس تعداد پاسخ‌های درست از تلاش اول می‌گیری.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Info size={14} /> نکته‌های علمی</h4>
          <ul className="tip-list s-help-list">
            <li><span>خورشید ۹۹٫۸٪ جرم کل منظومه را در خود دارد و سیاره‌ها به دور آن می‌چرخند.</span></li>
            <li><span>چهار سیارهٔ نزدیک (عطارد، ناهید، زمین، مریخ) سنگی‌اند و چهار سیارهٔ دورتر غول‌های گازی و یخی هستند.</span></li>
            <li><span>کمربند سیارک‌ها میان مدار مریخ و مشتری قرار دارد؛ در صحنه هم ذرات ریز و هم صخره‌های سه‌بعدی و چهار سیارک نام‌دار (سرس، وستا، پالاس، هیگیا) دیده می‌شوند و می‌توانی آن‌ها را انتخاب کنی.</span></li>
            <li><span>اندازه‌ها و فاصله‌ها برای نمایش بهتر تغییر کرده‌اند؛ مثلاً زمین در واقعیت ۱۰۹ برابر کوچک‌تر از خورشید است.</span></li>
          </ul>
        </div>
      </div>
      <h4 className="modal-section-title"><Star size={14} /> درجات کارآگاهی</h4>
      <p className="s-help-text">
        اگر ۸۵٪ یا بیشتر معماها را از تلاش اول درست حل کنی، «کارآگاه افسانه‌ای منظومه» می‌شوی؛
        با ۵۵٪ به بالا «کاوشگر تیزبین» و کمتر از آن «کارآگاهی تازه‌کار» هستی.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال پایان چالش
============================================================ */
function SolarEndModal({ stats, onRestart, onExplore, onExit }) {
  const { score, firstTry, wrong, skipped, hints, total, elapsed, isRecord, best, stars, queue } = stats;
  const pctVal = Math.round((firstTry / Math.max(1, total)) * 100);
  const rank = stars === 3 ? 'کارآگاه افسانه‌ای منظومه' : stars === 2 ? 'کاوشگرِ تیزبین' : 'کارآگاهِ تازه‌کار';
  const message =
    stars === 3
      ? 'معماها را یکی پس از دیگری با دقت حل کردی؛ منظومهٔ شمسی را مثل کف دست می‌شناسی!'
      : stars === 2
        ? 'خوب بود! بیشتر سیاره‌ها و سیارک‌ها را درست شناختی؛ با کمی کاوش بیشتر در بخش آزاد، عالی می‌شوی.'
        : 'هر بار که در منظومه می‌چرخی، سیاره‌ها و سیارک‌ها را بهتر می‌شناسی؛ یک دور در «کاوش آزاد» بزن و بعد دوباره امتحان کن!';
  return (
    <>
      <Modal label="نتیجه چالش" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="m-result-body">
          <ScoreRing value={pctVal} size={112} stroke={9} color="var(--coral)">
            <div>
              <div style={{ fontSize: 28, color: 'var(--coral)' }}>{toFa(pctVal)}٪</div>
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
              <span className="stat-box__lbl">انتخاب اشتباه</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num cyan">{formatClock(elapsed)}</span>
              <span className="stat-box__lbl">زمان چالش</span>
            </div>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__title"><Sparkles size={13} /> اجرامی که این دور شناختی</div>
          <div className="tag-row">
            {queue.map((id) => (
              <span key={id} className="chip"><span style={{ color: BODY_BY_ID[id].color }}>●</span> {BODY_BY_ID[id].fa}</span>
            ))}
          </div>
          <div className="m-recap__best">
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد: <b>{toFa(Math.max(best, score))}</b></span>
            {hints > 0 && <span className="chip"><Lightbulb size={12} /> راهنما: <b>{toFa(hints)}</b></span>}
            {skipped > 0 && <span className="chip"><Info size={12} /> رد شده: <b>{toFa(skipped)}</b></span>}
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            چالش دوباره
          </button>
          <button type="button" className="btn btn-ghost" onClick={onExplore}>کاوش آزاد</button>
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
export default function SolarGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const viewListenersRef = useRef(new Set());
  const cbRef = useRef({});

  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [mode, setMode] = useState('explore'); // explore | quiz
  const [startMode, setStartMode] = useState('explore');
  const [selectedBody, setSelectedBody] = useState(null);
  const [hoverBody, setHoverBody] = useState(null);
  const [cardOpen, setCardOpen] = useState(true);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);

  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const answeredRef = useRef(false);
  answeredRef.current = answered;
  const wrongTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const quizBody = mode === 'quiz' ? BODY_BY_ID[queue[idx]] : null;
  const total = queue.length;
  const isLast = idx + 1 >= total;

  /* ---------- اعلان ---------- */
  const showToast = useCallback((message, type = 'info', dur = 2400) => {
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
    onViewChange: () => emitView(),
    onBodyHover: (id) => {
      setHoverBody(id);
      apiRef.current?.setHover(id);
    },
    onBodyClick: (id) => cbRef.current._click?.(id),
    onBackgroundClick: () => cbRef.current._bg?.(),
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createSolarScene(container, {
        onViewChange: () => cbRef.current.onViewChange(),
        onBodyHover: (id) => cbRef.current.onBodyHover(id),
        onBodyClick: (id) => cbRef.current.onBodyClick(id),
        onBackgroundClick: () => cbRef.current.onBackgroundClick(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__solarApi = sceneApi;
    setApi(sceneApi);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__solarApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, []);

  /* ---------- زمان‌سنج (فقط چالش) ---------- */
  useEffect(() => {
    if (phase !== 'playing' || mode !== 'quiz' || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, mode, endStats]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(wrongTimerRef.current);
    },
    []
  );

  /* ---------- شروع حالت‌ها ---------- */
  const enterExplore = useCallback(() => {
    clearTimeout(wrongTimerRef.current);
    sounds.unlock();
    setMode('explore');
    setPhase('playing');
    setSelectedBody(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setEndStats(null);
    setCardOpen(true);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setSelected(null);
    sceneApi?.focusOverview();
  }, []);

  const startQuiz = useCallback(() => {
    clearTimeout(wrongTimerRef.current);
    sounds.unlock();
    const q = shuffle(BODIES.map((b) => b.id));
    setMode('quiz');
    setPhase('playing');
    setQueue(q);
    setIdx(0);
    setScore(0);
    setRight(0);
    setWrong(0);
    setSkipped(0);
    setFirstTry(0);
    setHintsUsed(0);
    setElapsed(0);
    elapsedRef.current = 0;
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setEndStats(null);
    setSelectedBody(null);
    setCardOpen(true);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setSelected(null);
    sceneApi?.focusOverview();
    showToast('چالش کارآگاه آغاز شد — نشانه را بخوان و سیاره یا سیارک درست را پیدا کن', 'info', 2600);
  }, [showToast]);

  const handleStart = useCallback(
    (chosen) => {
      sounds.unlock();
      if (chosen === 'quiz') startQuiz();
      else enterExplore();
    },
    [startQuiz, enterExplore]
  );

  /* ---------- پایان چالش ---------- */
  const finishGame = useCallback(
    (finalScore, finalFirst, finalWrong, finalSkipped, finalHints, q) => {
      const n = q.length;
      const ratio = finalFirst / Math.max(1, n);
      const stars = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
      const { best, isRecord } = submitBest('solar', 'quiz', finalScore);
      setEndStats({
        score: finalScore,
        firstTry: finalFirst,
        wrong: finalWrong,
        skipped: finalSkipped,
        hints: finalHints,
        total: n,
        elapsed: elapsedRef.current,
        isRecord,
        best,
        stars,
        queue: [...q],
      });
      setPhase('ended');
      sounds.gameComplete();
      if (isRecord) setTimeout(() => sounds.record(), 750);
    },
    []
  );

  /* ---------- انتخاب جسم ---------- */
  const selectExplore = useCallback(
    (id) => {
      if (mode !== 'explore' || phase !== 'playing') return;
      const b = BODY_BY_ID[id];
      if (!b) return;
      sounds.select();
      setSelectedBody(id);
      setCardOpen(true);
      setHoverBody(null);
      const sceneApi = apiRef.current;
      sceneApi?.setHover(null);
      sceneApi?.setSelected(id);
      sceneApi?.focusBody(id);
    },
    [mode, phase]
  );

  const clearExploreSelection = useCallback(() => {
    setSelectedBody(null);
    const sceneApi = apiRef.current;
    sceneApi?.setSelected(null);
    sceneApi?.focusOverview();
  }, []);

  const handleBodyClick = useCallback(
    (id) => {
      if (phase !== 'playing') return;
      if (mode === 'explore') {
        selectExplore(id);
        return;
      }
      // حالت چالش
      if (answeredRef.current || !quizBody) return;
      const target = quizBody.id;
      if (id === target) {
        const first = attempts === 0;
        const newScore = score + (first ? 10 : 5);
        setScore(newScore);
        setRight((r) => r + 1);
        if (first) setFirstTry((f) => f + 1);
        setAnswered(true);
        answeredRef.current = true;
        setAnsweredCorrect(true);
        setShowHint(false);
        setCardOpen(true);
        sounds.correct();
        const sceneApi = apiRef.current;
        sceneApi?.clearAnswer();
        sceneApi?.setAnswer(id, true);
        sceneApi?.setSelected(null);
        sceneApi?.focusBody(id);
        showToast(`آفرین! ${quizBody.fa} پاسخ درست بود • ${first ? '+۱۰' : '+۵'} امتیاز`, 'success', 1800);
      } else {
        const wrongBody = BODY_BY_ID[id];
        const newWrong = wrong + 1;
        setWrong(newWrong);
        setAttempts((a) => a + 1);
        setScore((s) => Math.max(0, s - 2));
        setShowHint(true);
        sounds.wrong();
        const sceneApi = apiRef.current;
        sceneApi?.setAnswer(id, false);
        clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = setTimeout(() => {
          if (!answeredRef.current) apiRef.current?.clearAnswer();
        }, 1200);
        showToast(`این ${wrongBody.fa} نیست! ${quizBody.hint}`, 'error', 3000);
      }
    },
    [phase, mode, quizBody, attempts, score, wrong, selectExplore, showToast]
  );
  cbRef.current._click = handleBodyClick;

  const handleBackgroundClick = useCallback(() => {
    if (phase !== 'playing' || mode !== 'explore') return;
    if (selectedBody) {
      sounds.panelClose();
      clearExploreSelection();
    }
  }, [phase, mode, selectedBody, clearExploreSelection]);
  cbRef.current._bg = handleBackgroundClick;

  const handleHint = useCallback(() => {
    if (mode !== 'quiz' || answered || !quizBody) return;
    setShowHint(true);
    setHintsUsed((h) => h + 1);
    setScore((s) => Math.max(0, s - 3));
    sounds.hint();
    showToast(`راهنما: ${quizBody.hint}`, 'info', 3200);
  }, [mode, answered, quizBody, showToast]);

  const handleSkip = useCallback(() => {
    if (mode !== 'quiz' || answered || !quizBody) return;
    clearTimeout(wrongTimerRef.current);
    setAnswered(true);
    answeredRef.current = true;
    setAnsweredCorrect(false);
    setSkipped((s) => s + 1);
    setShowHint(false);
    setCardOpen(true);
    sounds.reveal();
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setAnswer(quizBody.id, true);
    sceneApi?.setSelected(null);
    sceneApi?.focusBody(quizBody.id);
  }, [mode, answered, quizBody]);

  const handleNext = useCallback(() => {
    if (!answered) return;
    sounds.click();
    if (isLast) {
      finishGame(score, firstTry, wrong, skipped, hintsUsed, queue);
      return;
    }
    setIdx((i) => i + 1);
    setAnswered(false);
    answeredRef.current = false;
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setCardOpen(true);
    setHoverBody(null);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setAnswer(null, true);
    sceneApi?.setSelected(null);
    sceneApi?.setHover(null);
    sceneApi?.focusOverview();
  }, [answered, isLast, score, firstTry, wrong, skipped, hintsUsed, queue, finishGame]);

  const handleResetView = useCallback(() => {
    sounds.click();
    setSelectedBody(null);
    setHoverBody(null);
    const sceneApi = apiRef.current;
    sceneApi?.setSelected(null);
    sceneApi?.setHover(null);
    if (mode === 'explore' || answered || phase !== 'playing') {
      sceneApi?.focusOverview();
      sceneApi?.resetView();
    } else {
      sceneApi?.resetView();
    }
  }, [mode, answered, phase]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- کارت اطلاعات ---------- */
  const cardBodyId = mode === 'explore' ? selectedBody : answered ? queue[idx] : null;
  const cardBody = cardBodyId ? BODY_BY_ID[cardBodyId] : null;
  const showCard = !!cardBody && (mode === 'explore' ? cardOpen : true);

  const modeLabel = mode === 'explore' ? 'کاوش آزاد' : 'چالش کارآگاه';
  const questionDots = queue.map((_, i) => i);

  return (
    <div className="app-root solar-root">
      <TopBar
        title="کارآگاه منظومهٔ شمسی"
        icon={<Globe2 size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نما" onClick={handleResetView} className="hide-xs">
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="راهنما (۳ امتیاز)" onClick={handleHint} disabled={mode !== 'quiz' || phase !== 'playing' || answered}>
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
            <StatChip tone={mode === 'quiz' ? 'gold' : 'cyan'} icon={mode === 'quiz' ? <Compass size={13} /> : <Telescope size={13} />} value={modeLabel} />
            {mode === 'quiz' && (
              <>
                <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
                <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="درست" value={toFa(right)} />
                {wrong > 0 && <StatChip tone="bad" icon={<XCircle size={13} />} label="اشتباه" value={toFa(wrong)} />}
                <StatChip tone="cyan" label="معما" value={`${toFa(idx + 1)}/${toFa(total)}`} />
                <StatChip icon={<Clock size={13} />} value={formatClock(elapsed)} />
              </>
            )}
          </>
        )}
      </TopBar>

      {/* نوار حالت */}
      {phase !== 'start' && (
        <div className="s-modebar">
          <div className="s-switch" role="tablist" aria-label="حالت بازی">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'explore'}
              className={`s-switch__btn ${mode === 'explore' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'explore') {
                  sounds.click();
                  enterExplore();
                }
              }}
            >
              <Telescope size={15} />
              کاوش آزاد
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              className={`s-switch__btn ${mode === 'quiz' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'quiz') {
                  sounds.click();
                  startQuiz();
                }
              }}
            >
              <Compass size={15} />
              چالش کارآگاه
            </button>
          </div>
          {mode === 'explore' ? (
            <p className="s-modebar__desc">روی هر سیاره یا سیارک بزن تا دوربین نزدیکش شود و کارت اطلاعاتش را ببینی.</p>
          ) : (
            <>
              <div className="s-dots" aria-label="پیشرفت معماها">
                {questionDots.map((i) => (
                  <span
                    key={i}
                    className={`s-dot ${i < idx ? 'done' : i === idx ? 'current' : ''} ${i === idx && answered ? 'answered' : ''}`}
                  />
                ))}
              </div>
              <p className="s-modebar__desc">سیاره یا سیارکی را که به معما می‌خورد در صحنه پیدا کن و انتخاب کن.</p>
            </>
          )}
        </div>
      )}

      {/* صحنه */}
      <div className="scene-wrap solar-scene">
        <div className="scene-container solar-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن منظومهٔ شمسی، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال زایش منظومهٔ شمسی…</span>
            </div>
          )}
        </div>

        {api && (
          <SolarOverlay
            api={api}
            subscribeView={subscribeView}
            mode={mode}
            selectedBody={selectedBody}
            hoverBody={hoverBody}
            answered={answered}
            targetId={mode === 'quiz' && answered ? queue[idx] : null}
            onSelect={(id) => {
              if (mode === 'explore') selectExplore(id);
              else handleBodyClick(id);
            }}
          />
        )}
        <div className="scene-vignette" />

        {/* معمای چالش */}
        {phase === 'playing' && mode === 'quiz' && quizBody && (
          <div className={`s-task ${answered ? 'is-answered' : ''}`}>
            <div className="s-task__kicker">
              <Compass size={13} />
              معمای {toFa(idx + 1)} از {toFa(total)}
            </div>
            <p className="s-task__clue">{quizBody.clue}</p>
            {showHint && !answered && (
              <div className="s-task__hint">
                <Lightbulb size={13} />
                {quizBody.hint}
              </div>
            )}
          </div>
        )}

        {/* کارت اطلاعات */}
        {phase === 'playing' && showCard && cardBody && (
          <BodyCard
            body={cardBody}
            mode={mode}
            answered={answered}
            correct={answeredCorrect}
            isLast={isLast}
            onClose={() => {
              if (mode === 'explore') {
                sounds.panelClose();
                setCardOpen(false);
                clearExploreSelection();
              }
            }}
            onNext={handleNext}
            onExploreMore={() => {
              sounds.click();
              clearExploreSelection();
            }}
          />
        )}

        {/* اکشن‌های چالش */}
        {phase === 'playing' && mode === 'quiz' && !answered && (
          <div className="s-actions">
            <button type="button" className="btn btn-ghost" onClick={handleHint}>
              <Lightbulb size={15} />
              راهنما
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleSkip}>
              رد کردن
            </button>
          </div>
        )}

        {/* چیپ‌های کاوش */}
        {phase === 'playing' && mode === 'explore' && (
          <div className="s-chips" role="group" aria-label="رفتن به اجرام منظومه">
            <button
              type="button"
              className={`s-chip s-chip--all ${selectedBody === null ? 'active' : ''}`}
              onClick={() => {
                sounds.click();
                clearExploreSelection();
              }}
            >
              <Compass size={13} />
              نمای کلی
            </button>
            {BODIES.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`s-chip ${selectedBody === b.id ? 'active' : ''}`}
                style={{ '--bc': b.color }}
                onClick={() => selectExplore(b.id)}
              >
                <span className="s-chip__dot" />
                {b.fa}
              </button>
            ))}
          </div>
        )}

        {/* رهنمای کوچک کاوش */}
        {phase === 'playing' && mode === 'explore' && selectedBody === null && (
          <div className="s-tip">
            <Telescope size={13} />
            روی سیاره‌ها بزن یا نامشان را از نوار پایین انتخاب کن
          </div>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && (
        <SolarStartModal startMode={startMode} setStartMode={setStartMode} onStart={handleStart} onExit={onExit} />
      )}
      {phase === 'ended' && endStats && (
        <SolarEndModal
          stats={endStats}
          onRestart={startQuiz}
          onExplore={enterExplore}
          onExit={onExit}
        />
      )}
      {helpOpen && <SolarHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
