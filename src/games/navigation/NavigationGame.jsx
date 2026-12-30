import React, { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock,
  Compass,
  Info,
  Lightbulb,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { createNavigationScene } from './navigationScene.js';
import {
  NAV_CATEGORIES,
  NAV_QUESTIONS,
  NAV_QUESTION_BY_ID,
  NAV_GUIDES,
  getNavScene,
} from './navigationData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, formatHours, toFa } from '../../utils/format.js';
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

const ROUND_LEN = 10;

/* ============================================================
   برچسب‌های اجرام روی گنبد سه‌بعدی
   ============================================================ */
function NavSceneOverlay({ api, subscribeView, selectedObj, onSelect }) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  const list = api.getObjectScreens();
  const dxById = { polaris: -14, 'ursa-minor': 34, 'ursa-major': 10, cassiopeia: -8, alpha: 0 };
  const dyById = { polaris: -34, 'ursa-minor': -6, 'ursa-major': -22, moon: -22, sun: 10 };
  return (
    <div className="scene-overlay nav3d-overlay">
      {list.map((o) => {
        if (!o.visible) return null;
        const active = selectedObj === o.id;
        return (
          <button
            key={o.id}
            type="button"
            className={`nav3d-label ${active ? 'is-active' : ''}`}
            style={{ left: o.x + (dxById[o.id] || 0), top: o.y + (dyById[o.id] || -26), '--lc': o.color }}
            onClick={() => onSelect(o.id)}
            title={`راهنمای ${o.fa}`}
            aria-pressed={active}
          >
            <span className="nav3d-label__dot" />
            {o.fa}
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
   مودال شروع
   ============================================================ */
function NavStartModal({ onStart, onExit }) {
  const best = getBest('navigation', 'default');
  return (
    <Modal label="شروع بازی قطب‌نمای آسمان" hideClose wide>
      <div className="modal-icon"><Compass size={24} /></div>
      <h2 className="modal-title">قطب‌نمای آسمان</h2>
      <p className="modal-sub">
        پیش از اختراع قطب‌نما و ماهواره، مردم از <b>ماه، ستارگان و سیارات</b> برای پیدا کردن جهت‌ها استفاده می‌کردند.
        حالا در یک <b>گنبد سه‌بعدی زندهٔ آسمان</b> می‌چرخی: زمان را جلو می‌بری و می‌بینی ستارگان و ماه چگونه دور ستارهٔ قطبی می‌گردند؛
        سپس با کمک هلال ماه، دب اکبر، ستارهٔ قطبی، ذات‌الکرسی، خوشهٔ پروین، شکارچی، صلیب جنوبی و ناهید جهت شمال، جنوب، مشرق و مغرب را پیدا می‌کنی.
      </p>

      <div className="st-brief nav-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Compass size={17} /></span>
          <div><strong>ماه و جهت‌ها</strong><small>سمت روشن هلال همیشه به سوی خورشید (مغرب پس از غروب، مشرق پیش از طلوع) اشاره دارد.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Star size={17} /></span>
          <div><strong>ستارهٔ قطبی و دب اکبر</strong><small>امتداد پنج‌برابری خط دو ستارهٔ لبهٔ ملاقهٔ دب اکبر به ستارهٔ قطبی و جهت شمال می‌رسد.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>گنبد زندهٔ سه‌بعدی</strong><small>صحنه را با انگشت یا ماوس بچرخان، زمان را تغییر بده و روی نام هر جرم بزن تا راهنمای آموزشی‌اش را بخوانی.</small></div>
        </div>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Navigation size={15} />
          <span><strong>هر دور {toFa(ROUND_LEN)} پرسش:</strong> از بانک {toFa(NAV_QUESTIONS.length)} پرسشی، هر بار {toFa(ROUND_LEN)} پرسش به‌صورت تصادفی می‌آید؛ صحنه را ببین، گزینه‌ها را بخوان و پاسخ درست را انتخاب کن.</span>
        </li>
        <li>
          <Star size={15} />
          <span><strong>امتیاز:</strong> هر پاسخ درست ۱۰ امتیاز دارد؛ اگر به راهنما نیاز داشته باشی ۳ امتیاز از امتیاز همان پرسش کم می‌شود. با ۸ پاسخ درست از ۱۰ پاسخ سه‌ستاره می‌گیری.</span>
        </li>
        <li>
          <Lightbulb size={15} />
          <span><strong>آموزش:</strong> پس از هر پاسخ، توضیح علمی کوتاهی می‌بینی که چرا آن پاسخ درست است؛ دکمهٔ راهنمای بازی هم همهٔ قانون‌های جهت‌یابی را یک‌جا دارد.</span>
        </li>
      </ul>

      {best > 0 && (
        <div className="rv-start-best"><Trophy size={14} /> بهترین رکورد شما: <b>{toFa(best)}</b></div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع جهت‌یابی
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
function NavHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای قطب‌نمای آسمان</h2>
      <p className="modal-sub">
        آسمان شب یک قطب‌نمای بزرگ است. در هر پرسش یک گنبد سه‌بعدی از آسمان می‌بینی که وضعیت ماه، خورشید، ستاره‌ها و سیارات
        را در همان لحظه نشان می‌دهد. صحنه را بچرخان، زمان را جلو ببر و روی نام اجرام بزن تا راهنمایشان را بخوانی.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Compass size={14} /> ماه، خورشید و سیارات</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>هلال ماه:</strong> سمت روشن هلال همیشه به سوی خورشید است. اگر به <b>راست</b> باشد، به سمت <b>مغرب</b> است (هلال افزاینده، پس از غروب در غرب)؛ اگر به <b>چپ</b> باشد، به سمت <b>مشرق</b> است (هلال کاهنده، پیش از طلوع در شرق).</span></li>
            <li><span><strong>ماه بدر:</strong> هنگام غروب خورشید در مغرب، از مشرق طلوع می‌کند و هنگام طلوع خورشید در مغرب غروب می‌کند.</span></li>
            <li><span><strong>تربیع اول:</strong> نیمهٔ راست ماه روشن است و هنگام غروب خورشید نزدیک جنوب آسمان دیده می‌شود.</span></li>
            <li><span><strong>ناهید (زهره):</strong> درخشان‌ترین سیارهٔ آسمان است؛ اگر پیش از طلوع خورشید در شرق دیده شود «ستارهٔ بامداد» و اگر پس از غروب در غرب باشد «ستارهٔ شام» است.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Star size={14} /> ستارهٔ قطبی و صورت‌های فلکی</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>دب اکبر:</strong> هفت ستارهٔ درخشانش شکل ملاقهٔ بزرگ را می‌سازند؛ خط دو ستارهٔ لبهٔ کاسه (مَراق و دُبّه) را ۵ برابر امتداد بده تا به ستارهٔ قطبی برسی.</span></li>
            <li><span><strong>ستارهٔ قطبی (پولاریس):</strong> در نوک دستهٔ ملاقهٔ کوچک (دب اصغر) است، جهت شمال را نشان می‌دهد و ارتفاعش از افق برابر عرض جغرافیایی ناظر است (در ایران حدود ۳۶ درجه).</span></li>
            <li><span><strong>ذات‌الکرسی:</strong> به شکل W یا M است و تقریباً در سوی دیگر ستارهٔ قطبی، مقابل دب اکبر قرار دارد.</span></li>
            <li><span><strong>شکارچی (جبار):</strong> امتداد سه ستارهٔ کمربند آن به سمت جنوب شرقی به ستارهٔ درخشان شباهنگ (شعری یمانی) و در جهت مخالف به دبران می‌رسد.</span></li>
            <li><span><strong>خوشهٔ پروین:</strong> خوشهٔ باز ستارگان جوان در صورت فلکی ثور (گاو)؛ با چشم غیرمسلح ۶ تا ۷ ستاره از آن دیده می‌شود.</span></li>
            <li><span><strong>صلیب جنوبی:</strong> در نیم‌کرهٔ جنوبی، امتداد محور بلند آن راهنمای یافتن جنوب است.</span></li>
            <li><span><strong>مثلث تابستانی:</strong> از وگا (شلیاق)، دِنَب (قو) و نسر طایر (عقاب) ساخته می‌شود.</span></li>
          </ul>
        </div>
      </div>
      <h4 className="modal-section-title"><Navigation size={14} /> کار با گنبد سه‌بعدی</h4>
      <ul className="tip-list s-help-list">
        <li><span><strong>چرخش نگاه:</strong> صحنه را با ماوس یا انگشت بکش تا به هر سوی آسمان نگاه کنی؛ چهار جهت اصلی (شمال، جنوب، مشرق، مغرب) دور افق نشانه‌گذاری شده‌اند.</span></li>
        <li><span><strong>زمان:</strong> با نوار زمان یا دکمهٔ پخش، آسمان را بچرخان؛ می‌بینی ستارگان و ماه از شرق به غرب جابه‌جا می‌شوند و وضعیت ماه نسبت به خورشید عوض می‌شود.</span></li>
        <li><span><strong>راهنمای هر جرم:</strong> روی برچسب هر جرم در صحنه بزن تا کارت راهنمای آن باز شود؛ با «بازنشانی نما» دوربین و زمان به حالت اولیهٔ پرسش برمی‌گردند.</span></li>
      </ul>
      <h4 className="modal-section-title"><Lightbulb size={14} /> نکته‌های امتیاز</h4>
      <p className="s-help-text">
        هر پاسخ درست ۱۰ امتیاز دارد. اگر پیش از پاسخ روی «راهنما» بزنی، نکتهٔ کوتاهی از همان پرسش نمایش داده می‌شود و
        ۳ امتیاز کم می‌شود. با دست‌کم ۸ پاسخ درست سه ستاره، با ۵ پاسخ درست دو ستاره و در غیر این صورت یک ستاره می‌گیری.
        پس از هر پاسخ، توضیح علمی آن را بخوان؛ بهترین راه یادگیری نجوم همین است!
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
function NavEndModal({ stats, onRestart, onExit }) {
  const { score, right, wrong, total, hints, elapsed, isRecord, best, stars, queue } = stats;
  const rank = stars === 3 ? 'ناخدای ستاره‌شناس' : stars === 2 ? 'رهیابِ آسمان‌شناس' : 'مسافرِ تازه‌کار';
  const message =
    stars === 3
      ? 'آسمان را مثل یک ناخدای کهنه‌کار می‌خوانی! جهت‌ها را از ماه و ستارگان بی‌خطا یافتی.'
      : stars === 2
        ? 'خوب بود! بیشتر راهنمایان آسمانی را شناختی؛ یک بار دیگر راهنمای بازی را بخوان و سه‌ستاره شو.'
        : 'جهت‌یابی با ستارگان تمرین می‌خواهد؛ راهنمای بازی را بخوان و دوباره امتحان کن!';
  return (
    <>
      <Modal label="نتیجه جهت‌یابی" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="stat-grid s-end-stats">
          <div className="stat-box">
            <span className="stat-box__num">{toFa(score)}</span>
            <span className="stat-box__lbl">امتیاز کل</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">{toFa(right)} از {toFa(total)}</span>
            <span className="stat-box__lbl">پاسخ درست</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num coral">{toFa(wrong)}</span>
            <span className="stat-box__lbl">پاسخ نادرست</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num cyan">{formatClock(elapsed)}</span>
            <span className="stat-box__lbl">زمان جهت‌یابی</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__title"><Sparkles size={13} /> موضوع‌هایی که در این دور تمرین کردی</div>
          <div className="tag-row">
            {[...new Set(queue.filter(Boolean).map((q) => q.cat))].map((c) => (
              <span key={c} className="chip" style={{ color: NAV_CATEGORIES[c]?.color }}>
                ● {NAV_CATEGORIES[c]?.fa || c}
              </span>
            ))}
          </div>
          <div className="m-recap__best">
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد شما: <b>{toFa(Math.max(best, score))}</b></span>
            {hints > 0 && <span className="chip"><Lightbulb size={12} /> راهنما: <b>{toFa(hints)}</b></span>}
            <span className="chip"><Compass size={12} /> {toFa(total)} پرسش</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            جهت‌یابی دوباره
          </button>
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
export default function NavigationGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const viewListenersRef = useRef(new Set());
  const cbRef = useRef({});

  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [hints, setHints] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);

  // گنبد سه‌بعدی
  const [time, setTime] = useState(21);
  const [playing, setPlaying] = useState(false);
  const [selectedObj, setSelectedObj] = useState(null);

  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const current = phase === 'playing' && queue.length ? queue[idx] : null;
  const currentId = current ? current.id : null;
  const total = queue.length;
  const isLast = idx + 1 >= total;
  const cat = current ? NAV_CATEGORIES[current.cat] : null;
  const guide = selectedObj ? NAV_GUIDES[selectedObj] : null;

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

  const emitView = useCallback(() => {
    viewListenersRef.current.forEach((fn) => fn());
  }, []);
  const subscribeView = useCallback((fn) => {
    viewListenersRef.current.add(fn);
    return () => viewListenersRef.current.delete(fn);
  }, []);
  cbRef.current = {
    onTimeChange: (t) => setTime(t),
    onViewChange: () => emitView(),
  };

  /* ---------- ساخت صحنهٔ سه‌بعدی ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createNavigationScene(host, {
        onTimeChange: (t) => cbRef.current.onTimeChange && cbRef.current.onTimeChange(t),
        onViewChange: () => cbRef.current.onViewChange && cbRef.current.onViewChange(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__navApi = sceneApi;
    setApi(sceneApi);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__navApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, [host]);

  /* ---------- هم‌گام‌سازی پرسش با صحنه ---------- */
  useEffect(() => {
    if (!api || !currentId) return;
    api.setQuestion(currentId);
    setSelectedObj(null);
    setPlaying(false);
    setTime(getNavScene(currentId).time);
  }, [api, currentId]);

  useEffect(() => {
    if (!api) return;
    api.setPlaying(playing && phase === 'playing' && !!currentId);
  }, [api, playing, phase, currentId]);

  /* ---------- زمان‌سنج ---------- */
  useEffect(() => {
    if (phase !== 'playing' || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, endStats]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  /* ---------- شروع و پایان ---------- */
  const startGame = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('aurora', { volume: 0.85 });
    const q = shuffle(NAV_QUESTIONS.map((x) => x.id)).slice(0, ROUND_LEN).map((id) => NAV_QUESTION_BY_ID[id]);
    setQueue(q);
    setIdx(0);
    setPicked(null);
    setAnswered(false);
    setHintOpen(false);
    setScore(0);
    setRight(0);
    setWrong(0);
    setHints(0);
    setElapsed(0);
    elapsedRef.current = 0;
    setEndStats(null);
    setPlaying(false);
    setSelectedObj(null);
    setTime(getNavScene(q[0]?.id || 'dipper-pointer').time);
    setPhase('playing');
    if (apiRef.current && q[0]) apiRef.current.setQuestion(q[0].id);
  }, []);

  const finishGame = useCallback(
    (finalScore, finalRight, finalWrong, finalHints) => {
      const n = QUEUE_LEN(queue);
      const ratio = finalRight / Math.max(1, n);
      const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
      const { best, isRecord } = submitBest('navigation', 'default', finalScore);
      setEndStats({
        score: finalScore,
        right: finalRight,
        wrong: finalWrong,
        hints: finalHints,
        total: n,
        elapsed: elapsedRef.current,
        isRecord,
        best,
        stars,
        queue: [...queue],
      });
      setPhase('ended');
      setPlaying(false);
      sounds.gameComplete();
      if (isRecord) setTimeout(() => sounds.record(), 750);
    },
    [queue]
  );

  const handleAnswer = useCallback(
    (oi) => {
      if (!current || answered || phaseRef.current !== 'playing') return;
      setPicked(oi);
      setAnswered(true);
      if (oi === current.answer) {
        setScore((s) => s + 10);
        setRight((r) => r + 1);
        sounds.correct();
      } else {
        setWrong((w) => w + 1);
        sounds.wrong();
      }
    },
    [current, answered]
  );

  const handleHint = useCallback(() => {
    if (!current || answered || hintOpen) return;
    setHintOpen(true);
    setHints((h) => h + 1);
    setScore((s) => Math.max(0, s - 3));
    sounds.hint();
  }, [current, answered, hintOpen]);

  const handleNext = useCallback(() => {
    if (!answered) return;
    sounds.click();
    if (isLast) {
      finishGame(score, right, wrong, hints);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
    setAnswered(false);
    setHintOpen(false);
    setSelectedObj(null);
    setPlaying(false);
  }, [answered, isLast, score, right, wrong, hints, finishGame]);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startGame();
  }, [phase, startGame]);

  /* ---------- کنترل‌های صحنه ---------- */
  const togglePlay = useCallback(() => {
    sounds.click();
    setPlaying((v) => !v);
  }, []);

  const handleTime = useCallback((val) => {
    setPlaying(false);
    setTime(val);
    apiRef.current?.setTime(val);
  }, []);

  const handleResetView = useCallback(() => {
    sounds.click();
    setPlaying(false);
    setSelectedObj(null);
    apiRef.current?.resetView();
    if (current) setTime(getNavScene(current.id).time);
  }, [current]);

  const handleSelectObj = useCallback((id) => {
    sounds.click();
    setSelectedObj((prev) => (prev === id ? null : id));
  }, []);

  const options = useMemo(() => current?.options || [], [current]);

  return (
    <div className="app-root nav-root">
      <TopBar
        title="قطب‌نمای آسمان"
        icon={<Compass size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد جهت‌یابی" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton
              label={hintOpen ? 'راهنما نمایش داده شد' : answered ? 'راهنما' : 'نمایش راهنما (۳ امتیاز)'}
              onClick={handleHint}
              active={hintOpen}
              disabled={phase !== 'playing' || answered || hintOpen}
            >
              <Lightbulb size={17} />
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
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
            <StatChip tone="cyan" icon={<Compass size={13} />} label="پرسش" value={`${toFa(idx + 1)}/${toFa(total)}`} />
            <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="درست" value={toFa(right)} />
            {wrong > 0 && <StatChip tone="bad" icon={<XCircle size={13} />} label="اشتباه" value={toFa(wrong)} />}
            <StatChip icon={<Clock size={13} />} value={formatClock(elapsed)} />
          </>
        )}
      </TopBar>

      <div className="nav-stage">
        <div className="nav-bg-stars" aria-hidden="true" />
        <div className="nav-wrap">
          <section className="nav-visual panel nav3d-visual" aria-label="گنبد سه‌بعدی آسمان">
            <div className="nav-visual__top">
              <span className="nav-visual__cat" style={{ '--cc': cat?.color || 'var(--cyan)' }}>
                <Compass size={13} />
                {cat?.fa || 'قطب‌نمای آسمان'}
              </span>
              <span className="nav-visual__progress">
                {phase === 'playing' ? `پرسش ${toFa(idx + 1)} از ${toFa(total)}` : 'گنبد زندهٔ آسمان شب'}
              </span>
            </div>

            <div className="nav3d-wrap">
              <div className="nav3d-container scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن گنبد سه‌بعدی آسمان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال برافراشتن گنبد آسمان…</span>
                  </div>
                )}
              </div>
              {api && (
                <NavSceneOverlay
                  api={api}
                  subscribeView={subscribeView}
                  selectedObj={selectedObj}
                  onSelect={handleSelectObj}
                />
              )}
              <div className="scene-vignette nav3d-vignette" />

              <div className="nav3d-hint">
                <MapPin size={12} />
                <span>کشیدن = چرخش نگاه · چرخ ماوس یا دو انگشت = زوم</span>
              </div>

              {guide && (
                <div className="nav3d-guide" style={{ '--gc': guide.color }} role="status">
                  <button
                    type="button"
                    className="nav3d-guide__close"
                    onClick={() => setSelectedObj(null)}
                    aria-label="بستن راهنمای جرم"
                    title="بستن"
                  >
                    <X size={13} />
                  </button>
                  <div className="nav3d-guide__head">
                    <span className="nav3d-guide__dot" />
                    <strong>{guide.fa}</strong>
                    <small>{guide.en}</small>
                  </div>
                  <p>{guide.text}</p>
                </div>
              )}

              <div className="nav3d-controls">
                <button
                  type="button"
                  className={`nav3d-play ${playing ? 'is-playing' : ''}`}
                  onClick={togglePlay}
                  aria-label={playing ? 'توقف گذر زمان' : 'پخش گذر زمان'}
                  title={playing ? 'توقف گذر زمان' : 'پخش گذر زمان'}
                >
                  {playing ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <input
                  className="range nav3d-range"
                  type="range"
                  min="0"
                  max="24"
                  step="0.05"
                  value={time}
                  onChange={(e) => handleTime(parseFloat(e.target.value))}
                  aria-label="ساعت شبانه‌روز"
                />
                <span className="nav3d-time">{formatHours(time)}</span>
                <button
                  type="button"
                  className="nav3d-reset"
                  onClick={handleResetView}
                  title="بازنشانی نما و زمان پرسش"
                  aria-label="بازنشانی نما و زمان پرسش"
                >
                  <RotateCcw size={13} />
                </button>
              </div>

              {!guide && phase === 'playing' && current && (
                <div className="nav3d-tip">
                  <Target size={12} />
                  روی نام اجرام بزن تا راهنمایشان را ببینی
                </div>
              )}
            </div>

            <div className="nav-visual__caption">
              <MapPin size={13} />
              {current
                ? 'گنبد را بچرخان و زمان را جلو ببر؛ پاسخ درست را از صحنه و گزینه‌ها پیدا کن.'
                : 'در هر دور ۱۰ پرسش از میان ۱۶ پرسش بانک جهت‌یابی می‌آید.'}
            </div>
          </section>

          <section className="nav-quiz panel" aria-live="polite">
            {phase === 'playing' && current ? (
              <>
                <div className="nav-quiz__kicker">
                  <Navigation size={13} />
                  پرسش {toFa(idx + 1)} از {toFa(total)}
                  <span className="dot-sep" />
                  <span style={{ color: cat?.color }}>{cat?.fa}</span>
                </div>
                <div className="nav-dots" aria-hidden="true">
                  {queue.map((_, i) => (
                    <span key={i} className={`nav-dot ${i < idx ? 'done' : i === idx ? 'current' : ''} ${i === idx && answered ? 'answered' : ''}`} />
                  ))}
                </div>
                <h2 className="nav-quiz__q">{current.q}</h2>

                <div className="nav-options" role="group" aria-label="گزینه‌های پاسخ">
                  {options.map((opt, oi) => {
                    const isPicked = picked === oi;
                    const isCorrect = oi === current.answer;
                    let cls = '';
                    if (answered && isCorrect) cls = 'is-correct';
                    else if (answered && isPicked && !isCorrect) cls = 'is-wrong';
                    else if (answered) cls = 'is-dim';
                    return (
                      <button
                        key={opt}
                        type="button"
                        className={`nav-opt ${cls}`}
                        onClick={() => handleAnswer(oi)}
                        disabled={answered}
                      >
                        <span className="nav-opt__mark">
                          {answered && isCorrect ? <CheckCircle2 size={16} /> : answered && isPicked ? <XCircle size={16} /> : toFa(oi + 1)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {!answered && (
                  <div className="nav-quiz__tools">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleHint}
                      disabled={hintOpen}
                    >
                      <Lightbulb size={14} />
                      {hintOpen ? 'راهنما نمایش داده شد' : 'راهنما (۳ امتیاز)'}
                    </button>
                    {hintOpen && (
                      <div className="nav-hint"><Lightbulb size={13} /> {current.hint}</div>
                    )}
                  </div>
                )}

                {answered && (
                  <div className={`nav-explain ${picked === current.answer ? 'is-ok' : 'is-bad'}`}>
                    <div className="nav-explain__verdict">
                      {picked === current.answer ? (
                        <><CheckCircle2 size={15} /> آفرین! پاسخ درست بود • +۱۰ امتیاز</>
                      ) : (
                        <><Info size={15} /> پاسخ درست: {options[current.answer]}</>
                      )}
                    </div>
                    <p>{current.explain}</p>
                  </div>
                )}

                <div className="nav-quiz__foot">
                  {answered ? (
                    <button type="button" className="btn btn-primary btn-lg" onClick={handleNext}>
                      {isLast ? 'دیدن نتیجه' : 'پرسش بعدی'}
                    </button>
                  ) : (
                    <span className="nav-quiz__hint">پاسخ درست ۱۰ امتیاز دارد؛ با دقت انتخاب کن.</span>
                  )}
                </div>
              </>
            ) : (
              <div className="nav-quiz__placeholder">
                <span className="nav-quiz__placeholder-icon"><Compass size={30} /></span>
                <h2>قطب‌نمای آسمان</h2>
                <p>
                  در هر پرسش یک گنبد سه‌بعدی از آسمان می‌بینی و باید با کمک ماه، ستاره‌ها و سیارات، جهت درست را پیدا کنی.
                  آماده‌ای؟ دکمهٔ «شروع جهت‌یابی» را بزن.
                </p>
                <button type="button" className="btn btn-primary btn-lg" onClick={startGame}>
                  <Sparkles size={17} />
                  شروع جهت‌یابی
                </button>
              </div>
            )}
          </section>
        </div>
      </div>

      {phase === 'start' && <NavStartModal onStart={startGame} onExit={onExit} />}
      {phase === 'ended' && endStats && (
        <NavEndModal stats={endStats} onRestart={startGame} onExit={onExit} />
      )}
      {helpOpen && <NavHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}

function QUEUE_LEN(q) {
  return q.length;
}
