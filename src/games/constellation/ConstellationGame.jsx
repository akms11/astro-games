import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  Clock,
  Globe2,
  Hand,
  Info,
  Lightbulb,
  Minus,
  Move,
  PenLine,
  Plus,
  RotateCcw,
  Sparkles,
  Star,
  Telescope,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { createStarCanvas } from './StarCanvas.js';
import { LEVELS, LEVEL_BY_ID, edgeKey } from './constellationData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, toFa } from '../../utils/format.js';
import { shuffle } from '../../utils/math.js';
import {
  Confetti,
  IconButton,
  Modal,
  StarRating,
  StatChip,
  Toast,
  TopBar,
} from '../../components/ui.jsx';

const DIFFS = {
  easy: { id: 'easy', name: 'آسان', desc: 'خطوط راهنمای کمرنگ از ابتدا دیده می‌شوند؛ فقط آن‌ها را دنبال کن.' },
  hard: { id: 'hard', name: 'سخت', desc: 'بدون راهنما؛ ستاره‌ها را خودت باید مثل یک اخترشناس به هم وصل کنی.' },
};

const LENGTHS = [
  { id: 8, label: '۸ صورت فلکی', desc: 'یک گشت کوتاه و متنوع' },
  { id: 13, label: 'هر ۱۳ صورت فلکی', desc: 'همهٔ صورت‌های این مجموعه' },
];

/* ============================================================
   مودال شروع
============================================================ */
function ConstStartModal({ diff, setDiff, length, setLength, onStart, onExit }) {
  const best = getBest('constellation', `${diff}:${length}`);
  return (
    <Modal label="شروع بازی خط‌نگار آسمان" hideClose wide>
      <div className="modal-icon"><PenLine size={24} /></div>
      <h2 className="modal-title">خط‌نگار آسمان</h2>
      <p className="modal-sub">
        هر صورت فلکی از ستاره‌هایی ساخته شده که با خط‌های خیالی به هم وصل می‌شوند. نام صورت فلکی و
        یک نشانه از آن را می‌بینیم؛ تو ستاره‌ها را مثل یک اخترشناس واقعی به هم وصل کن تا نقشش کامل شود.
      </p>

      <div className="mode-grid s-mode-grid">
        {Object.values(DIFFS).map((d) => (
          <button
            key={d.id}
            type="button"
            className={`mode-card ${diff === d.id ? 'selected' : ''}`}
            onClick={() => { sounds.click(); setDiff(d.id); }}
            aria-pressed={diff === d.id}
          >
            <div className="mode-card__top">
              <span className="mode-card__title"><PenLine size={15} /> {d.name}</span>
              <span className="mode-card__check"><CheckCircle2 size={13} /></span>
            </div>
            <span className="mode-card__desc">{d.desc}</span>
          </button>
        ))}
      </div>

      <div className="c-options">
        <div className="c-options__label">طول گشت آسمانی:</div>
        <div className="c-count-row">
          {LENGTHS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={`c-count-btn ${length === l.id ? 'active' : ''}`}
              onClick={() => { sounds.click(); setLength(l.id); }}
              aria-pressed={length === l.id}
            >
              <strong>{l.label}</strong>
              <small>{l.desc}</small>
            </button>
          ))}
        </div>
        {best > 0 && (
          <div className="c-best-line"><Trophy size={13} /> بهترین رکورد شما در این حالت: <b>{toFa(best)}</b></div>
        )}
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Hand size={15} />
          <span><strong>خط بکش:</strong> از یک ستاره شروع کن، انگشت یا ماوس را نگه دار و تا ستارهٔ بعدی بکش. اگر خط درست باشد، نورانی می‌شود.</span>
        </li>
        <li>
          <Star size={15} />
          <span><strong>ستاره‌ها و اجرام:</strong> نام ستاره‌های نام‌دار کنارشان نوشته شده؛ روی هر ستاره بزن تا اطلاعاتش را ببینی. با کامل‌شدن شکل، تصویر اساطیری صورت فلکی پشت ستاره‌ها نمایان می‌شود و اطلاعات ستاره‌ها و اجرام ژرف‌آسمانش را می‌خوانی.</span>
        </li>
        <li>
          <Lightbulb size={15} />
          <span><strong>راهنما:</strong> در حالت سخت می‌توانی با دکمهٔ راهنما خطوط کمرنگ را ببینی (۲۰ امتیاز کم می‌شود و ستارهٔ کامل نمی‌گیری).</span>
        </li>
        <li>
          <Star size={15} />
          <span><strong>ستاره‌ها:</strong> هر صورت فلکی تا ۳ ستاره دارد؛ اگر بی‌خطا و بی‌راهنما کاملش کنی سه‌ستاره می‌گیری.</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(diff, length)}>
          <Sparkles size={18} />
          شروع رسم آسمان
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
function ConstHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای خط‌نگار آسمان</h2>
      <p className="modal-sub">
        صورت‌های فلکی الگوهایی از ستاره‌ها هستند که انسان‌ها از هزاران سال پیش در آسمان به هم وصل کرده‌اند
        تا راهنمای مسیریابی و تقویم کشاورزی‌شان باشد. موقعیت ستاره‌ها در این بازی بر پایهٔ مختصات واقعی
        (بُعد و میل) آن‌هاست.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Hand size={14} /> چطور بازی کنیم؟</h4>
          <ul className="tip-list s-help-list">
            <li><span>نام صورت فلکی و یک نشانه از آن نوشته می‌شود؛ ستاره‌های آن با درخشش بیشتری وسط صحنه‌اند و نام ستاره‌های نام‌دار کنارشان دیده می‌شود.</span></li>
            <li><span>روی هر ستاره بزن تا کارت اطلاعاتش (نام، قدر، فاصله و نکتهٔ علمی) باز شود.</span></li>
            <li><span>از یک ستاره به ستارهٔ دیگر خط بکش تا همهٔ خط‌های صورت فلکی را کامل کنی؛ خط اشتباه ۱۲ امتیاز کم می‌کند.</span></li>
            <li><span>با کامل‌شدن شکل، تصویر اساطیری صورت فلکی پشت ستاره‌ها نمایان می‌شود و اطلاعات ستاره‌ها و اجرام ژرف‌آسمانش را می‌خوانی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Star size={14} /> امتیاز و ستاره‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span>هر صورت فلکی ۱۰۰ امتیاز پایه دارد؛ هر خط اشتباه ۱۲ امتیاز و راهنما ۲۰ امتیاز کم می‌کند (حداقل ۲۵).</span></li>
            <li><span>بی‌خطا و بی‌راهنما: ۳ ستاره • یک یا دو خطا: ۲ ستاره • بیشتر: ۱ ستاره.</span></li>
            <li><span>در حالت آسان، خطوط راهنمای کمرنگ از ابتدا دیده می‌شوند اما ستاره‌ها مثل همیشه با دقت تو حساب می‌شوند.</span></li>
            <li><span>رکورد هر حالت (آسان/سخت و طول گشت) جداگانه در همین مرورگر ذخیره می‌شود.</span></li>
          </ul>
        </div>
      </div>
      <h4 className="modal-section-title"><Info size={14} /> نکته‌های علمی</h4>
      <p className="s-help-text">
        ستاره‌های یک صورت فلکی معمولاً از نظر فاصله در فضا به هم ربطی ندارند و فقط از دید ما روی یک صفحه دیده می‌شوند.
        مثلاً ستاره‌های کمربند شکارچی هر کدام صدها سال نوری از ما دورترند. صورت‌های فلکی مثل دب اکبر و ذات‌الکرسی
        در نیم‌کرهٔ شمالی زمین همیشه بالای افق می‌مانند و به آن‌ها صورت‌های «قطبی» می‌گویند.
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
function ConstEndModal({ stats, onRestart, onChangeSetup, onExit }) {
  const { score, starsTotal, starsMax, wrongTotal, hints, length, elapsed, isRecord, best, ratio, queueIds } = stats;
  const rank = ratio >= 0.9 ? 'استادِ نقشهٔ آسمان' : ratio >= 0.6 ? 'خط‌نگارِ چابک' : 'شاگردِ ستاره‌شناس';
  const message =
    ratio >= 0.9
      ? 'تقریباً همهٔ صورت‌فلکی‌ها را بی‌نقص کشیدی؛ نقشهٔ آسمان را مثل یک استاد می‌شناسی!'
      : ratio >= 0.6
        ? 'آفرین! نقش بیشتر صورت‌فلکی‌ها را درست رسم کردی؛ با کمی دقت بیشتر در خط‌ها، استاد می‌شوی.'
        : 'هر بار که ستاره‌ها را به هم وصل می‌کنی، آسمان را بهتر به خاطر می‌سپاری؛ دوباره امتحان کن!';
  return (
    <>
      <Modal label="نتیجه گشت آسمانی" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="stat-grid s-end-stats">
          <div className="stat-box">
            <span className="stat-box__num">{toFa(score)}</span>
            <span className="stat-box__lbl">امتیاز کل</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num cyan">{toFa(starsTotal)} از {toFa(starsMax)}</span>
            <span className="stat-box__lbl">ستاره‌های دریافتی</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num coral">{toFa(wrongTotal)}</span>
            <span className="stat-box__lbl">خط اشتباه</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">{formatClock(elapsed)}</span>
            <span className="stat-box__lbl">زمان گشت</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__title"><Sparkles size={13} /> صورت‌فلکی‌هایی که این دور کشیدی</div>
          <div className="tag-row">
            {queueIds.map((id) => (
              <span key={id} className="chip">{LEVEL_BY_ID[id].fa}</span>
            ))}
          </div>
          <div className="m-recap__best">
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد این حالت: <b>{toFa(Math.max(best, score))}</b></span>
            {hints > 0 && <span className="chip"><Lightbulb size={12} /> راهنما: <b>{toFa(hints)}</b></span>}
            <span className="chip"><Info size={12} /> {toFa(length)} صورت فلکی</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            گشت دوباره
          </button>
          <button type="button" className="btn btn-ghost" onClick={onChangeSetup}>تغییر حالت</button>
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
export default function ConstellationGame({ onExit }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const cbRef = useRef({});

  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [difficulty, setDifficulty] = useState('easy');
  const [length, setLength] = useState(8);
  const [startDiff, setStartDiff] = useState('easy');
  const [startLength, setStartLength] = useState(8);

  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [foundCount, setFoundCount] = useState(0);
  const [wrongRound, setWrongRound] = useState(0);
  const [hintUsedRound, setHintUsedRound] = useState(false);
  const [completeInfo, setCompleteInfo] = useState(null);
  const [starPick, setStarPick] = useState(null);
  const [score, setScore] = useState(0);
  const [starsTotal, setStarsTotal] = useState(0);
  const [wrongTotal, setWrongTotal] = useState(0);
  const [hintsTotal, setHintsTotal] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);

  const foundRef = useRef(new Map());
  const roundLockRef = useRef(false);
  const completeRef = useRef(null);
  completeRef.current = completeInfo;
  const wrongRoundRef = useRef(0);
  wrongRoundRef.current = wrongRound;
  const hintUsedRef = useRef(false);
  hintUsedRef.current = hintUsedRound;
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);

  const total = queue.length;
  const level = queue.length ? LEVEL_BY_ID[queue[idx]] : null;
  const isLast = idx + 1 >= total;

  /* ---------- اعلان ---------- */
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

  /* ---------- ساخت موتور بوم ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const engine = createStarCanvas(canvas, wrap, {
      onTryEdge: (a, b) => cbRef.current.onTryEdge && cbRef.current.onTryEdge(a, b),
      onStarPick: (key) => cbRef.current.onStarPick && cbRef.current.onStarPick(key),
    });
    engineRef.current = engine;
    if (import.meta.env.DEV) window.__constellationEngine = engine;
    return () => {
      engineRef.current = null;
      if (import.meta.env.DEV) delete window.__constellationEngine;
      engine.dispose();
    };
  }, []);

  /* ---------- ثبت خط ---------- */
  const handleTryEdge = useCallback(
    (a, b) => {
      if (phase !== 'playing' || !level || roundLockRef.current) return;
      const key = edgeKey(a, b);
      if (foundRef.current.has(key)) return;
      if (level.edgeIds.has(key)) {
        const next = new Map(foundRef.current);
        next.set(key, performance.now());
        foundRef.current = next;
        engineRef.current?.setFound(next);
        setFoundCount(next.size);
        sounds.tickGood();
        if (next.size === level.edges.length) {
          // صورت فلکی کامل شد
          roundLockRef.current = true;
          engineRef.current?.setCompleted(true);
          const wrong = wrongRoundRef.current;
          const usedHint = hintUsedRef.current;
          const stars = wrong === 0 && !usedHint ? 3 : wrong <= 2 ? 2 : 1;
          const roundScore = Math.max(25, 100 - wrong * 12 - (usedHint ? 20 : 0));
          setScore((s) => s + roundScore);
          setStarsTotal((s) => s + stars);
          setHintsTotal((h) => h + (usedHint ? 1 : 0));
          setTimeout(() => {
            sounds.correct();
            setCompleteInfo({ level, stars, roundScore, wrong, usedHint });
          }, 520);
          setTimeout(() => sounds.stageClear(), 700);
        }
      } else {
        // خط اشتباه
        engineRef.current?.flashWrong(a, b);
        sounds.wrong();
        setWrongRound((w) => w + 1);
        setWrongTotal((w) => w + 1);
      }
    },
    [phase, level]
  );
  cbRef.current.onTryEdge = handleTryEdge;

  const handleStarPick = useCallback(
    (key) => {
      if (phase !== 'playing' || !level) return;
      const st = level.starByKey[key];
      if (st && st.info) {
        setStarPick(key);
        sounds.click();
      }
    },
    [phase, level]
  );
  cbRef.current.onStarPick = handleStarPick;

  /* ---------- زمان‌سنج ---------- */
  useEffect(() => {
    if (phase !== 'playing' || completeInfo || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, completeInfo, endStats]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  /* ---------- آماده‌سازی یک دور ---------- */
  const loadRound = useCallback((lev, isHard, hint = false) => {
    foundRef.current = new Map();
    engineRef.current?.setRound(lev, { guide: !isHard || hint, seed: lev.stars.length * 17 + lev.edges.length });
    engineRef.current?.setFound(foundRef.current);
    engineRef.current?.setCompleted(false);
    setFoundCount(0);
    setWrongRound(0);
    wrongRoundRef.current = 0;
    setHintUsedRound(false);
    hintUsedRef.current = false;
    setCompleteInfo(null);
    setStarPick(null);
    engineRef.current?.setPicked?.(null);
    roundLockRef.current = false;
  }, []);

  /* ---------- شروع بازی ---------- */
  const startGame = useCallback(
    (diffId, len) => {
      sounds.unlock();
      sounds.startAmbience('temple', { volume: 0.85 });
      const ids = shuffle(LEVELS.map((l) => l.id)).slice(0, len);
      setDifficulty(diffId);
      setLength(len);
      setQueue(ids);
      setIdx(0);
      setScore(0);
      setStarsTotal(0);
      setWrongTotal(0);
      setHintsTotal(0);
      setElapsed(0);
      elapsedRef.current = 0;
      setEndStats(null);
      setPhase('playing');
      loadRound(LEVEL_BY_ID[ids[0]], diffId === 'hard', false);
      showToast('گشت آسمانی آغاز شد — ستاره‌های صورت فلکی را به هم وصل کن', 'info', 2400);
    },
    [loadRound, showToast]
  );

  const handleStart = useCallback(
    (diffId, len) => {
      startGame(diffId, len);
    },
    [startGame]
  );

  /* ---------- صورت فلکی بعدی / پایان ---------- */
  const handleNext = useCallback(() => {
    if (!completeInfo) return;
    sounds.click();
    if (isLast) {
      const n = queue.length;
      const starsMax = n * 3;
      const ratio = starsTotal / Math.max(1, starsMax);
      const { best, isRecord } = submitBest('constellation', `${difficulty}:${length}`, score);
      setCompleteInfo(null);
      setEndStats({
        score,
        starsTotal,
        starsMax,
        wrongTotal,
        hints: hintsTotal + (hintUsedRound ? 1 : 0),
        length: n,
        elapsed: elapsedRef.current,
        isRecord,
        best,
        ratio,
        queueIds: [...queue],
      });
      setPhase('ended');
      sounds.gameComplete();
      if (isRecord) setTimeout(() => sounds.record(), 750);
      return;
    }
    const nextIdx = idx + 1;
    setIdx(nextIdx);
    loadRound(LEVEL_BY_ID[queue[nextIdx]], difficulty === 'hard', false);
  }, [completeInfo, isLast, queue, starsTotal, difficulty, length, score, wrongTotal, hintsTotal, hintUsedRound, idx, loadRound]);

  /* ---------- راهنما ---------- */
  const handleHint = useCallback(() => {
    if (phase !== 'playing' || !level || completeInfo || roundLockRef.current) return;
    if (hintUsedRef.current) return;
    if (difficulty === 'easy') {
      showToast('در حالت آسان، خطوط راهنما از ابتدا روشن‌اند', 'info', 2000);
      return;
    }
    setHintUsedRound(true);
    hintUsedRef.current = true;
    engineRef.current?.setGuide(true);
    sounds.hint();
    showToast('خطوط راهنمای کمرنگ نمایش داده شد • ۲۰ امتیاز کم شد', 'info', 2600);
  }, [phase, level, completeInfo, difficulty, showToast]);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startGame(difficulty, length);
  }, [phase, difficulty, length, startGame]);

  const handleChangeSetup = useCallback(() => {
    setEndStats(null);
    setCompleteInfo(null);
    setPhase('start');
  }, []);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- مقادیر نمایشی ---------- */
  const progress = level ? (foundCount / level.edges.length) * 100 : 0;
  const hintDisabled = difficulty === 'easy' || hintUsedRound || !!completeInfo || phase !== 'playing';

  return (
    <div className="app-root constellation-root">
      <TopBar
        title="خط‌نگار آسمان"
        icon={<Telescope size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد گشت" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton
              label={difficulty === 'easy' ? 'راهنما (در حالت آسان روشن است)' : hintUsedRound ? 'راهنما استفاده شد' : 'نمایش خطوط راهنما (۲۰ امتیاز)'}
              onClick={handleHint}
              active={difficulty === 'hard' && hintUsedRound}
              disabled={hintDisabled}
            >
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
            <StatChip tone="cyan" icon={<Telescope size={13} />} label="صورت فلکی" value={`${toFa(idx + 1)}/${toFa(total)}`} />
            <StatChip tone="gold" icon={<Sparkles size={13} />} value={`${toFa(starsTotal)} ستاره`} />
            {wrongTotal > 0 && <StatChip tone="bad" label="خطا" value={toFa(wrongTotal)} />}
            <StatChip icon={<Clock size={13} />} value={formatClock(elapsed)} />
          </>
        )}
      </TopBar>

      {/* صحنه */}
      <div className="scene-wrap c-scene">
        <div className={`c-canvas-wrap ${difficulty === 'hard' ? 'is-hard' : 'is-easy'}`} ref={wrapRef}>
          <canvas ref={canvasRef} className="c-canvas" aria-label="آسمان ستاره‌ها برای رسم صورت فلکی" />
        </div>
        <div className="scene-vignette" />

        {phase === 'playing' && level && !completeInfo && (
          <>
            <div className="c-task">
              <div className="c-task__kicker">
                <Telescope size={13} />
                صورت فلکی {toFa(idx + 1)} از {toFa(total)}
                <span className="dot-sep" />
                {difficulty === 'easy' ? 'حالت آسان' : 'حالت سخت'}
              </div>
              <div className="c-task__name">
                {level.fa}
                <small>{level.en}</small>
              </div>
              <p className="c-task__clue">{level.clue}</p>
              <div className="c-task__progress">
                <div className="c-progress-track">
                  <div className="c-progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <span className="c-task__count">{toFa(foundCount)} از {toFa(level.edges.length)} خط</span>
                {wrongRound > 0 && <span className="c-task__wrong">خطای این مرحله: {toFa(wrongRound)}</span>}
              </div>
            </div>

            <div className="c-hintbar">
              <Hand size={13} />
              <span>از یک ستاره نگه دار و تا ستارهٔ بعدی بکش</span>
              <span className="dot-sep" />
              <span>روی هر ستاره بزن تا اطلاعاتش را ببینی</span>
              <span className="dot-sep" />
              <span>زمینهٔ خالی را بکش تا جابه‌جا شود؛ چرخ ماوس یا دو انگشت = بزرگ و کوچک</span>
            </div>

            {starPick && level.starByKey[starPick]?.info && (
              <aside className="c-star-card panel" role="status" aria-label="اطلاعات ستاره">
                <button
                  type="button"
                  className="c-star-card__close"
                  onClick={() => {
                    setStarPick(null);
                    engineRef.current?.setPicked?.(null);
                  }}
                  aria-label="بستن اطلاعات ستاره"
                  title="بستن"
                >
                  <X size={14} />
                </button>
                <div className="c-star-card__kicker"><Star size={12} /> ستارهٔ نام‌دار {level.fa}</div>
                <h3>{level.starByKey[starPick].info.fa}</h3>
                <div className="c-star-card__meta">
                  <span>قدر ظاهری: {level.starByKey[starPick].info.mag}</span>
                  <span>فاصله: {level.starByKey[starPick].info.dist}</span>
                </div>
                <p>{level.starByKey[starPick].info.info}</p>
              </aside>
            )}
          </>
        )}
        {phase === 'playing' && level && (
        <div className="c-viewctl" role="group" aria-label="جابه‌جایی و بزرگ‌نمایی صورت فلکی">
          <div className="c-viewctl__row">
            <button
              type="button"
              className="c-viewctl__btn"
              onClick={() => { sounds.click(); engineRef.current?.zoomBy(1.18); }}
              aria-label="بزرگ‌کردن تصویر صورت فلکی"
              title="بزرگ‌تر"
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              className="c-viewctl__btn"
              onClick={() => { sounds.click(); engineRef.current?.zoomBy(1 / 1.18); }}
              aria-label="کوچک‌کردن تصویر صورت فلکی"
              title="کوچک‌تر"
            >
              <Minus size={15} />
            </button>
          </div>
          <div className="c-viewctl__pad">
            <span />
            <button type="button" className="c-viewctl__btn" onClick={() => { engineRef.current?.panBy(0, -38); }} aria-label="جابه‌جایی صورت فلکی به بالا" title="بالا"><ChevronUp size={15} /></button>
            <span />
            <button type="button" className="c-viewctl__btn" onClick={() => { engineRef.current?.panBy(-38, 0); }} aria-label="جابه‌جایی صورت فلکی به چپ" title="چپ"><ChevronLeft size={15} /></button>
            <button
              type="button"
              className="c-viewctl__btn c-viewctl__btn--reset"
              onClick={() => { sounds.click(); engineRef.current?.resetView(); }}
              aria-label="بازنشانی جای تصویر صورت فلکی"
              title="بازنشانی"
            >
              <Move size={13} />
            </button>
            <button type="button" className="c-viewctl__btn" onClick={() => { engineRef.current?.panBy(38, 0); }} aria-label="جابه‌جایی صورت فلکی به راست" title="راست"><ChevronRight size={15} /></button>
            <span />
            <button type="button" className="c-viewctl__btn" onClick={() => { engineRef.current?.panBy(0, 38); }} aria-label="جابه‌جایی صورت فلکی به پایین" title="پایین"><ChevronDown size={15} /></button>
            <span />
          </div>
        </div>

        )}
      </div>

      {/* پنل کامل‌شدن صورت فلکی — بدون پوشاندن صحنه تا تصویر اساطیری روی ستاره‌ها دیده شود */}
      {completeInfo && (
        <aside className="c-complete-panel panel" aria-label="صورت فلکی کامل شد">
          <div className="c-complete-head">
            <span className="section-kicker"><Telescope size={13} /> صورت فلکی کامل شد</span>
            <h2 className="c-complete-name">
              {completeInfo.level.fa}
              <small>{completeInfo.level.en}</small>
            </h2>
            <StarRating value={completeInfo.stars} size={34} />
          </div>
          {completeInfo.level.myth && (
            <div className="c-myth">
              <div className="c-myth__kicker"><Sparkles size={13} /> تصویر اساطیری: {completeInfo.level.myth.title}</div>
              <p>{completeInfo.level.myth.desc}</p>
            </div>
          )}
          <p className="c-complete-fact">{completeInfo.level.fact}</p>

          <div className="c-info-block">
            <h4><Star size={13} /> ستاره‌های نام‌دار این صورت فلکی</h4>
            <ul className="c-star-list">
              {completeInfo.level.starList.map((st) => (
                <li key={st.key}>
                  <div><strong>{st.fa}</strong><span>قدر {st.mag} • {st.dist}</span></div>
                  <p>{st.info}</p>
                </li>
              ))}
            </ul>
          </div>

          {completeInfo.level.deepSky.length > 0 && (
            <div className="c-info-block">
              <h4><Globe2 size={13} /> اجرام ژرف‌آسمان و دیدنی‌ها</h4>
              <ul className="c-dso-list">
                {completeInfo.level.deepSky.map((o) => (
                  <li key={o.name}>
                    <div><strong>{o.name}</strong><span>{o.type}</span></div>
                    <p>{o.desc}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="c-complete-stats">
            <span className="chip ok"><CheckCircle2 size={12} /> {toFa(completeInfo.level.edges.length)} خط درست</span>
            {completeInfo.wrong > 0 && <span className="chip bad">خط اشتباه: <b>{toFa(completeInfo.wrong)}</b></span>}
            {completeInfo.usedHint && <span className="chip"><Lightbulb size={12} /> با راهنما</span>}
            <span className="chip gold"><Star size={12} /> +{toFa(completeInfo.roundScore)} امتیاز</span>
          </div>
          <div className="c-complete-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={handleNext}>
              {isLast ? 'دیدن نتیجه' : 'صورت فلکی بعدی'}
            </button>
          </div>
        </aside>
      )}

      {phase === 'start' && (
        <ConstStartModal
          diff={startDiff}
          setDiff={setStartDiff}
          length={startLength}
          setLength={setStartLength}
          onStart={handleStart}
          onExit={onExit}
        />
      )}
      {phase === 'ended' && endStats && (
        <ConstEndModal
          stats={endStats}
          onRestart={() => startGame(difficulty, length)}
          onChangeSetup={handleChangeSetup}
          onExit={onExit}
        />
      )}
      {helpOpen && <ConstHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
