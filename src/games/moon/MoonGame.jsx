import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock,
  Eye,
  Globe2,
  Info,
  Lightbulb,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Telescope,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  XCircle,
} from 'lucide-react';
import { createMoonScene } from './MoonScene.js';
import { PHASES, MOON_EFFECTS, phaseFromPhi, nearestSlot, normDeg } from './moonData.js';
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
   تصویر فاز ماه از دید زمین (Canvas 2D)
============================================================ */
function MoonPhaseCanvas({ phi, size = 146 }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const R = size * 0.34;

    // هاله
    const haloG = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R * 1.75);
    haloG.addColorStop(0, 'rgba(180, 205, 255, 0.16)');
    haloG.addColorStop(1, 'rgba(180, 205, 255, 0)');
    ctx.fillStyle = haloG;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.75, 0, Math.PI * 2);
    ctx.fill();

    // قرص تاریک (نور خاکستری زمین)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    const dark = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    dark.addColorStop(0, '#1a2340');
    dark.addColorStop(1, '#080d1e');
    ctx.fillStyle = dark;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.fillStyle = 'rgba(120, 135, 170, 0.12)';
    [[-0.3, -0.2, 0.35, 0.28], [0.15, -0.3, 0.3, 0.22], [-0.05, 0.25, 0.38, 0.26], [0.35, 0.15, 0.2, 0.24], [-0.45, 0.15, 0.18, 0.2]].forEach(([dx, dy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx + dx * R, cy + dy * R, rx * R, ry * R, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // بخش روشن
    const e = normDeg(phi - 180);
    const i = (e * Math.PI) / 180;
    const cosI = Math.cos(i);
    const waxing = e < 180;
    ctx.save();
    ctx.translate(cx, cy);
    if (!waxing) ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
    if (cosI >= 0) {
      ctx.ellipse(0, 0, Math.max(0.001, R * cosI), R, 0, Math.PI / 2, -Math.PI / 2, true);
    } else {
      ctx.ellipse(0, 0, Math.max(0.001, R * -cosI), R, 0, Math.PI / 2, (3 * Math.PI) / 2, false);
    }
    ctx.closePath();
    const lit = ctx.createRadialGradient(-R * 0.15, -R * 0.15, R * 0.08, 0, 0, R * 1.1);
    lit.addColorStop(0, '#fffdf6');
    lit.addColorStop(0.55, '#ece8dc');
    lit.addColorStop(1, '#b9b5a9');
    ctx.fillStyle = lit;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(120, 115, 105, 0.26)';
    [[-0.25, -0.22, 0.12, 0.1], [0.18, 0.05, 0.16, 0.12], [0.05, -0.38, 0.09, 0.07], [-0.1, 0.32, 0.14, 0.1], [0.36, -0.2, 0.07, 0.06], [-0.4, 0.12, 0.08, 0.07]].forEach(([dx, dy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(dx * R, dy * R, rx * R, ry * R, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    ctx.restore();
    ctx.restore();

    ctx.strokeStyle = 'rgba(200, 215, 255, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  }, [phi, size]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="mn-phase-canvas" aria-hidden="true" />;
}

/* ============================================================
   برچسب خورشید، زمین و ماه روی صحنه
============================================================ */
function MoonOverlay({ api, subscribeView, moonPhi }) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  void moonPhi;
  const bodies = api.getBodyScreens();
  const meta = {
    sun: { fa: 'خورشید', cls: 'sun', dy: -30 },
    earth: { fa: 'زمین', cls: 'earth', dy: 36 },
    moon: { fa: 'ماه', cls: 'moon', dy: -24 },
  };
  return (
    <div className="scene-overlay mn-overlay">
      {bodies.map((b) => {
        if (!b.visible) return null;
        const m = meta[b.id];
        return (
          <div key={b.id} className={`mn-label mn-label--${m.cls}`} style={{ left: b.x, top: b.y + m.dy }}>
            {m.fa}
          </div>
        );
      })}
    </div>
  );
}

/* ============================================================
   کارت «نمای از زمین»
============================================================ */
function PhaseViewer({
  mode,
  viewPhi,
  live,
  playing,
  onTogglePlay,
  answered,
  answeredCorrect,
  targetPhase,
  isLast,
  onNext,
}) {
  return (
    <aside className={`mn-viewer panel ${mode === 'quiz' ? 'mn-viewer--quiz' : ''}`} aria-label="نمای ماه از زمین">
      <div className="mn-viewer__top">
        <div className="mn-viewer__disc">
          <MoonPhaseCanvas phi={viewPhi} size={146} />
        </div>
        <div className="mn-viewer__meta">
          <div className="mn-viewer__kicker"><Eye size={12} /> نمای ماه از زمین</div>
          <div className="mn-viewer__name">
            {mode === 'explore' ? live.phase.fa : targetPhase.fa}
            <small>{mode === 'explore' ? live.phase.en : targetPhase.en}</small>
          </div>
          {mode === 'explore' ? (
            <>
              <div className="mn-illum">
                <span>روشنایی قرص ماه</span>
                <b>{toFa(Math.round(live.illum * 100))}٪</b>
              </div>
              <div className="mn-bar"><span style={{ width: `${Math.max(2, live.illum * 100)}%` }} /></div>
              <div className="mn-days">≈ {live.phase.days} روز از ماه نو گذشته است</div>
              <button type="button" className="btn btn-ghost btn-sm mn-play" onClick={onTogglePlay}>
                {playing ? <Pause size={13} /> : <Play size={13} />}
                {playing ? 'توقف گذر ماه' : 'گذر یک ماه'}
              </button>
            </>
          ) : (
            answered && (
              <div className={`mn-verdict ${answeredCorrect ? 'ok' : 'bad'}`}>
                {answeredCorrect ? <CheckCircle2 size={13} /> : <Info size={13} />}
                {answeredCorrect ? 'درست! فاز درست همین است' : 'فاز درست همین بود'}
              </div>
            )
          )}
        </div>
      </div>
      {mode === 'explore' && <p className="mn-viewer__desc">{live.phase.desc}</p>}
      {mode === 'quiz' && answered && (
        <>
          <p className="mn-viewer__desc">{targetPhase.desc}</p>
          <button type="button" className="btn btn-primary mn-next" onClick={onNext}>
            {isLast ? 'دیدن نتیجه' : 'معمای بعدی'}
          </button>
        </>
      )}
    </aside>
  );
}

/* ============================================================
   مودال شروع
============================================================ */
function MoonStartModal({ startMode, setStartMode, onStart, onExit }) {
  const best = getBest('moon', 'quiz');
  return (
    <Modal label="شروع بازی راز فازهای ماه" hideClose wide>
      <div className="modal-icon"><Moon size={24} /></div>
      <h2 className="modal-title">راز فازهای ماه</h2>
      <p className="modal-sub">
        خورشید همیشه نصفِ ماه را روشن می‌کند؛ آنچه از زمین تغییر می‌کند زاویهٔ دید ماست.
        ماه را روی مدارش بچرخان و ببین در هر جایگاه، از زمین چه شکلی پیدا می‌کند.
      </p>

      <div className="mode-grid s-mode-grid">
        <button
          type="button"
          className={`mode-card ${startMode === 'explore' ? 'selected' : ''}`}
          onClick={() => { sounds.click(); setStartMode('explore'); }}
          aria-pressed={startMode === 'explore'}
        >
          <div className="mode-card__top">
            <span className="mode-card__title"><Telescope size={16} /> کاوش فازها</span>
            <span className="mode-card__check"><CheckCircle2 size={13} /></span>
          </div>
          <span className="mode-card__desc">ماه را آزادانه روی مدار بکش، فازها را ببین و «گذر یک ماه» را تماشا کن.</span>
          <div className="mode-card__meta"><span className="chip"><Sparkles size={11} /> آزمایشگاه تعاملی</span></div>
        </button>
        <button
          type="button"
          className={`mode-card ${startMode === 'quiz' ? 'selected' : ''}`}
          onClick={() => { sounds.click(); setStartMode('quiz'); }}
          aria-pressed={startMode === 'quiz'}
        >
          <div className="mode-card__top">
            <span className="mode-card__title"><Lightbulb size={16} /> چالش فازها</span>
            <span className="mode-card__check"><CheckCircle2 size={13} /></span>
          </div>
          <span className="mode-card__desc">۸ معمای فاز ماه؛ ماه را در جایگاه درستش روی مدار قرار بده.</span>
          <div className="mode-card__meta">
            <span className="chip"><Sparkles size={11} /> ۸ معما</span>
            {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
          </div>
        </button>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Moon size={15} />
          <span><strong>جابه‌جایی ماه:</strong> ماه را روی مدار بکش یا روی هر نقطه از حلقهٔ مدار بزن تا ماه به آنجا برود.</span>
        </li>
        <li>
          <Eye size={15} />
          <span><strong>نمای از زمین:</strong> کارت گوشهٔ صحنه نشان می‌دهد ماه در این لحظه از زمین چه شکلی دیده می‌شود؛ در چالش، این کارت تا پاسخ‌دادن پنهان است.</span>
        </li>
        <li>
          <Sun size={15} />
          <span><strong>نکتهٔ کلیدی:</strong> نور خورشید از سمت چپ می‌تابد و همیشه نیمی از ماه را روشن می‌کند؛ جایگاه ماه نسبت به خورشید، فاز را تعیین می‌کند.</span>
        </li>
        <li>
          <Sparkles size={15} />
          <span><strong>تأثیر ماه بر زمین:</strong> با دکمهٔ «تأثیر ماه بر زمین» کنار راهنما، جزر و مد، پایداری محور زمین، ریتم خواب جانداران و گرفتگی‌ها را بخوان؛ ماه فقط تماشایی نیست، سازندهٔ زمینِ ماست!</span>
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
   مودال تأثیر ماه بر زمین و جانداران
============================================================ */
const EFFECT_ICONS = { waves: Waves, clock: Clock, globe: Globe2, leaf: Sparkles, brain: Brain, eye: Eye, calendar: CalendarDays };

function MoonEffectsModal({ onClose }) {
  return (
    <Modal label="تأثیر ماه بر زمین و جانداران" onClose={onClose} wide>
      <div className="modal-icon"><Sparkles size={24} /></div>
      <h2 className="modal-title">ماه و زمین؛ پیوندی که هرگز نمی‌خوابد</h2>
      <p className="modal-sub">
        ماه فقط یک قرص نورانی در آسمان نیست: گرانش و نور آن اقیانوس‌ها، محور چرخش زمین، ریتم خواب و رفتار
        بسیاری از جانداران را شکل داده است. این‌ها مهم‌ترین تأثیرهای ماه بر سیارهٔ ما و موجوداتش هستند.
      </p>
      <div className="mn-effects">
        {MOON_EFFECTS.map((fx) => {
          const Icon = EFFECT_ICONS[fx.icon] || Sparkles;
          return (
            <article key={fx.id} className="mn-effect">
              <span className="mn-effect__icon"><Icon size={18} /></span>
              <h4>{fx.title}</h4>
              <p>{fx.desc}</p>
            </article>
          );
        })}
      </div>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال راهنما
============================================================ */
function MoonHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای فازهای ماه</h2>
      <p className="modal-sub">
        ماه به دور زمین می‌چرخد و در هر لحظه نیمی از آن که رو به خورشید است روشن و نیمهٔ دیگر تاریک است.
        از زمین، بسته به اینکه ماه در کدام سمت مدار باشد، بخش روشن را به شکل‌های مختلف می‌بینیم: فازهای ماه.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Moon size={14} /> هشت فاز اصلی</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>محاق:</strong> ماه بین زمین و خورشید است؛ دیده نمی‌شود.</span></li>
            <li><span><strong>هلال افزاینده ← تربیع اول ← کوژ افزاینده ← بدر:</strong> ماه هر شب روشن‌تر می‌شود.</span></li>
            <li><span><strong>بدر:</strong> زمین بین خورشید و ماه است؛ تمام قرص روشن است.</span></li>
            <li><span><strong>کوژ کاهنده ← تربیع آخر ← هلال کاهنده:</strong> ماه هر شب کم‌نورتر می‌شود تا محاق بعدی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Lightbulb size={14} /> چالش فازها</h4>
          <ul className="tip-list s-help-list">
            <li><span>در هر مرحله نام یک فاز را می‌بینی؛ ماه را روی مدار در جایگاه درستش قرار بده و «ثبت پاسخ» را بزن.</span></li>
            <li><span>پاسخ درست در تلاش اول ۱۰ امتیاز و در تلاش دوم ۵ امتیاز دارد. هر انتخاب اشتباه ۲ امتیاز و هر راهنما ۳ امتیاز کم می‌کند.</span></li>
            <li><span>پس از دو تلاش اشتباه، جایگاه درست نشان داده می‌شود.</span></li>
            <li><span>جهت حرکت ماه روی مدار پادساعتگرد است؛ از محاق به سمت هلال افزاینده و تربیع اول می‌رود.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Globe2 size={14} /> نکته‌های علمی</h4>
      <p className="s-help-text">
        در نیم‌کرهٔ شمالی زمین، ماهِ افزاینده (از هلال تا بدر) از سمت راست روشن می‌شود و ماهِ کاهنده از سمت چپ.
        یک چرخهٔ کامل فازها حدود ۲۹٫۵ روز طول می‌کشد؛ به همین دلیل به آن «ماه قمری» می‌گویند.
        فازهای ماه با گرفتگی خورشید یا ماه فرق دارند: گرفتگی تنها وقتی رخ می‌دهد که ماه، زمین و خورشید تقریباً روی یک خط مستقیم قرار بگیرند.
        ماه با گرانش خود جزر و مد را می‌سازد، محور زمین را پایدار نگه می‌دارد و ریتم خواب و تولیدمثل بسیاری از جانداران را تنظیم می‌کند؛ برای خواندن جزئیات بیشتر دکمهٔ «تأثیر ماه بر زمین» را بزن.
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
function MoonEndModal({ stats, onRestart, onExplore, onExit }) {
  const { score, firstTry, wrong, skipped, hints, total, elapsed, isRecord, best, stars, queue } = stats;
  const pctVal = Math.round((firstTry / Math.max(1, total)) * 100);
  const rank = stars === 3 ? 'مهتاب‌شناسِ افسانه‌ای' : stars === 2 ? 'رصدگرِ ماه‌شناس' : 'کاوشگرِ تازه‌کار ماه';
  const message =
    stars === 3
      ? 'هر هشت فاز را از تلاش اول در جای درست نشاندی؛ راز فازهای ماه را کامل کشف کردی!'
      : stars === 2
        ? 'آفرین! بیشتر فازها را درست چیدی؛ یک دور دیگر و همه را بی‌نقص یاد می‌گیری.'
        : 'مهم این است که چرخهٔ فازها را تمرین کردی؛ در «کاوش فازها» ماه را بچرخان و دوباره امتحان کن!';
  return (
    <>
      <Modal label="نتیجه چالش فازها" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="m-result-body">
          <ScoreRing value={pctVal} size={112} stroke={9} color="var(--violet)">
            <div>
              <div style={{ fontSize: 28, color: 'var(--violet)' }}>{toFa(pctVal)}٪</div>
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
              <span className="stat-box__lbl">زمان چالش</span>
            </div>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__title"><Sparkles size={13} /> فازهایی که این دور چیدی</div>
          <div className="tag-row">
            {queue.map((idx) => (
              <span key={idx} className="chip">{PHASES[idx].fa}</span>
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
          <button type="button" className="btn btn-ghost" onClick={onExplore}>کاوش فازها</button>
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
export default function MoonGame({ onExit }) {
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
  const [moonPhi, setMoonPhi] = useState(45);
  const [playing, setPlaying] = useState(false);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [moonMoved, setMoonMoved] = useState(false);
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
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);

  const phiRef = useRef(45);
  phiRef.current = moonPhi;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const answeredRef = useRef(false);
  answeredRef.current = answered;
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const wrongRingTimer = useRef(null);

  const targetPhase = mode === 'quiz' && queue.length ? PHASES[queue[idx]] : null;
  const total = queue.length;
  const isLast = idx + 1 >= total;
  const live = useMemo(() => phaseFromPhi(moonPhi), [moonPhi]);
  const liveSlot = live.phase.index;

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
    onMoonAngle: (deg) => {
      setMoonPhi(deg);
    },
    onUserInteract: () => {
      if (modeRef.current === 'quiz') {
        setMoonMoved(true);
        if (!answeredRef.current) apiRef.current?.clearAnswer();
      } else {
        if (playingRef.current) setPlaying(false);
        setMoonMoved(true);
      }
    },
    shouldSnap: () => modeRef.current === 'quiz',
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createMoonScene(container, {
        onViewChange: () => cbRef.current.onViewChange(),
        onMoonAngle: (deg) => cbRef.current.onMoonAngle(deg),
        onUserInteract: () => cbRef.current.onUserInteract(),
        shouldSnap: () => cbRef.current.shouldSnap(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__moonApi = sceneApi;
    sceneApi.setMoonAngle(45, { immediate: true });
    setApi(sceneApi);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__moonApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, []);

  /* ---------- زمان‌سنج ---------- */
  useEffect(() => {
    if (phase !== 'playing' || mode !== 'quiz' || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, mode, endStats]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(wrongRingTimer.current);
    },
    []
  );

  /* ---------- گذر یک ماه (کاوش) ---------- */
  useEffect(() => {
    if (!playing || phase !== 'playing' || mode !== 'explore') return undefined;
    const t = setInterval(() => {
      const next = normDeg(phiRef.current + 1.25);
      phiRef.current = next;
      apiRef.current?.setMoonAngle(next, { immediate: true });
      setMoonPhi(next);
    }, 50);
    return () => clearInterval(t);
  }, [playing, phase, mode]);

  /* ---------- شروع حالت‌ها ---------- */
  const enterExplore = useCallback(() => {
    clearTimeout(wrongRingTimer.current);
    sounds.unlock();
    sounds.startAmbience('earth', { volume: 0.85 });
    setMode('explore');
    setPhase('playing');
    setPlaying(false);
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setEndStats(null);
    setMoonMoved(true);
    setMoonPhi(45);
    phiRef.current = 45;
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setMoonAngle(45, { immediate: true });
  }, []);

  const startQuiz = useCallback(() => {
    clearTimeout(wrongRingTimer.current);
    sounds.unlock();
    sounds.startAmbience('earth', { volume: 0.85 });
    const q = shuffle(PHASES.map((p) => p.index));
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
    answeredRef.current = false;
    setAnsweredCorrect(false);
    setAttempts(0);
    setMoonMoved(false);
    setShowHint(false);
    setEndStats(null);
    setPlaying(false);
    setMoonPhi(202.5);
    phiRef.current = 202.5;
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setMoonAngle(202.5, { immediate: true });
    showToast('چالش فازها آغاز شد — ماه را در جایگاه درستش قرار بده', 'info', 2500);
  }, [showToast]);

  const handleStart = useCallback(
    (chosen) => {
      sounds.unlock();
      sounds.startAmbience('earth', { volume: 0.85 });
      if (chosen === 'quiz') startQuiz();
      else enterExplore();
    },
    [startQuiz, enterExplore]
  );

  /* ---------- پایان چالش ---------- */
  const finishGame = useCallback((finalScore, finalFirst, finalWrong, finalSkipped, finalHints, q) => {
    const n = q.length;
    const ratio = finalFirst / Math.max(1, n);
    const stars = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
    const { best, isRecord } = submitBest('moon', 'quiz', finalScore);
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
    setPlaying(false);
    sounds.gameComplete();
    if (isRecord) setTimeout(() => sounds.record(), 750);
  }, []);

  /* ---------- ثبت پاسخ ---------- */
  const submit = useCallback(() => {
    if (mode !== 'quiz' || phase !== 'playing' || answered || !targetPhase || !moonMoved) return;
    const chosen = nearestSlot(phiRef.current);
    if (chosen.phase.index === targetPhase.index) {
      const first = attempts === 0;
      const newScore = score + (first ? 10 : 5);
      const newFirst = first ? firstTry + 1 : firstTry;
      const newRight = right + 1;
      setScore(newScore);
      setRight(newRight);
      if (first) setFirstTry(newFirst);
      setAnswered(true);
      answeredRef.current = true;
      setAnsweredCorrect(true);
      setShowHint(false);
      sounds.correct();
      apiRef.current?.clearAnswer();
      apiRef.current?.setMoonAngle(targetPhase.phi);
      apiRef.current?.setAnswer({ slot: targetPhase.phi, ok: true });
      showToast(`آفرین! ${targetPhase.fa} پاسخ درست بود • ${first ? '+۱۰' : '+۵'} امتیاز`, 'success', 1800);
    } else {
      const newAttempts = attempts + 1;
      const newWrong = wrong + 1;
      setAttempts(newAttempts);
      setWrong(newWrong);
      setScore((s) => Math.max(0, s - 2));
      sounds.wrong();
      if (newAttempts >= 2) {
        setAnswered(true);
        answeredRef.current = true;
        setAnsweredCorrect(false);
        setShowHint(false);
        apiRef.current?.clearAnswer();
        apiRef.current?.setMoonAngle(targetPhase.phi);
        apiRef.current?.setAnswer({ slot: chosen.phi, ok: false, correctSlot: targetPhase.phi });
        showToast(`پاسخ درست «${targetPhase.fa}» بود؛ جایگاهش با رنگ سبز مشخص شد`, 'info', 2600);
      } else {
        apiRef.current?.clearAnswer();
        apiRef.current?.setAnswer({ slot: chosen.phi, ok: false });
        setShowHint(true);
        showToast(`هنوز نه! ${targetPhase.hint}`, 'error', 3200);
      }
    }
  }, [mode, phase, answered, targetPhase, moonMoved, attempts, score, firstTry, right, wrong, showToast]);

  /* ---------- رد کردن ---------- */
  const skip = useCallback(() => {
    if (mode !== 'quiz' || phase !== 'playing' || answered || !targetPhase) return;
    sounds.reveal();
    setAnswered(true);
    answeredRef.current = true;
    setAnsweredCorrect(false);
    setSkipped((s) => s + 1);
    setShowHint(false);
    apiRef.current?.clearAnswer();
    apiRef.current?.setMoonAngle(targetPhase.phi);
    apiRef.current?.setAnswer({ slot: null, correctSlot: targetPhase.phi });
    showToast(`پاسخ درست «${targetPhase.fa}» بود`, 'info', 2200);
  }, [mode, phase, answered, targetPhase, showToast]);

  /* ---------- مرحله بعد ---------- */
  const nextRound = useCallback(() => {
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
    setMoonMoved(false);
    setShowHint(false);
    setMoonPhi(202.5);
    phiRef.current = 202.5;
    apiRef.current?.clearAnswer();
    apiRef.current?.setMoonAngle(202.5, { immediate: true });
  }, [answered, isLast, score, firstTry, wrong, skipped, hintsUsed, queue, finishGame]);

  /* ---------- راهنما ---------- */
  const handleHint = useCallback(() => {
    if (mode !== 'quiz' || phase !== 'playing' || answered || !targetPhase) return;
    setShowHint(true);
    setHintsUsed((h) => h + 1);
    setScore((s) => Math.max(0, s - 3));
    sounds.hint();
    showToast(`راهنما: ${targetPhase.hint}`, 'info', 3400);
  }, [mode, phase, answered, targetPhase, showToast]);

  /* ---------- انتخاب فاز در کاوش ---------- */
  const goToPhase = useCallback(
    (p) => {
      if (mode !== 'explore' || phase !== 'playing') return;
      sounds.select();
      setPlaying(false);
      setMoonPhi(p.phi);
      phiRef.current = p.phi;
      apiRef.current?.setMoonAngle(p.phi);
    },
    [mode, phase]
  );

  const togglePlay = useCallback(() => {
    if (mode !== 'explore') return;
    sounds.click();
    setPlaying((v) => !v);
  }, [mode]);

  const handleResetView = useCallback(() => {
    sounds.click();
    apiRef.current?.resetView();
  }, []);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- مقادیر نمایشی ---------- */
  const showViewer = phase === 'playing' && (mode === 'explore' || answered);
  const viewPhi = mode === 'explore' ? moonPhi : targetPhase ? targetPhase.phi : 0;
  const modeLabel = mode === 'explore' ? 'کاوش فازها' : 'چالش فازها';

  return (
    <div className="app-root moon-root">
      <TopBar
        title="راز فازهای ماه"
        icon={<Moon size={20} />}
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
            <IconButton label="تأثیر ماه بر زمین و جانداران" onClick={() => { sounds.click(); setEffectsOpen(true); }}>
              <Sparkles size={17} />
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={handleHelp}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone={mode === 'quiz' ? 'gold' : 'violet'} icon={mode === 'quiz' ? <Lightbulb size={13} /> : <Telescope size={13} />} value={modeLabel} />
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
        <div className="s-modebar mn-modebar">
          <div className="s-switch" role="tablist" aria-label="حالت بازی">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'explore'}
              className={`s-switch__btn ${mode === 'explore' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'explore') { sounds.click(); enterExplore(); }
              }}
            >
              <Telescope size={15} />
              کاوش فازها
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              className={`s-switch__btn ${mode === 'quiz' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'quiz') { sounds.click(); startQuiz(); }
              }}
            >
              <Lightbulb size={15} />
              چالش فازها
            </button>
          </div>
          {mode === 'explore' ? (
            <p className="s-modebar__desc">ماه را روی مدار بکش یا یکی از فازها را از نوار پایین انتخاب کن.</p>
          ) : (
            <>
              <div className="s-dots" aria-label="پیشرفت معماها">
                {queue.map((_, i) => (
                  <span key={i} className={`s-dot ${i < idx ? 'done' : i === idx ? 'current' : ''} ${i === idx && answered ? 'answered' : ''}`} />
                ))}
              </div>
              <p className="s-modebar__desc">ماه را در جایگاه فاز خواسته‌شده قرار بده و «ثبت پاسخ» را بزن.</p>
            </>
          )}
        </div>
      )}

      {/* صحنه */}
      <div className="scene-wrap moon-scene">
        <div className="scene-container moon-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن صحنهٔ ماه و زمین، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال چیدن زمین و ماه…</span>
            </div>
          )}
        </div>

        {api && <MoonOverlay api={api} subscribeView={subscribeView} moonPhi={moonPhi} />}
        <div className="scene-vignette" />

        {/* کارت نمای از زمین */}
        {showViewer && (
          <PhaseViewer
            mode={mode}
            viewPhi={viewPhi}
            live={live}
            playing={playing}
            onTogglePlay={togglePlay}
            answered={answered}
            answeredCorrect={answeredCorrect}
            targetPhase={targetPhase}
            isLast={isLast}
            onNext={nextRound}
          />
        )}

        {/* کارت معمای چالش */}
        {phase === 'playing' && mode === 'quiz' && targetPhase && !answered && (
          <div className="mn-task">
            <div className="mn-task__kicker">
              <Lightbulb size={13} />
              معمای {toFa(idx + 1)} از {toFa(total)}
            </div>
            <div className="mn-task__ask">ماه را در جایگاه فاز زیر قرار بده:</div>
            <div className="mn-task__target">
              {targetPhase.fa}
              <small>{targetPhase.en}</small>
            </div>
            <div className="mn-task__hintline">
              <Moon size={13} />
              ماه را روی مدار بکش یا روی جایگاهش بزن، بعد «ثبت پاسخ» را فشار بده
            </div>
            {showHint && (
              <div className="mn-task__hint">
                <Lightbulb size={13} />
                {targetPhase.hint}
              </div>
            )}
          </div>
        )}

        {/* نوار فازها در کاوش */}
        {phase === 'playing' && mode === 'explore' && (
          <div className="mn-chips" role="group" aria-label="رفتن به فازهای ماه">
            {PHASES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`s-chip mn-chip ${liveSlot === p.index ? 'active' : ''}`}
                onClick={() => goToPhase(p)}
              >
                {p.fa}
              </button>
            ))}
          </div>
        )}

        {/* دکمه‌های چالش */}
        {phase === 'playing' && mode === 'quiz' && !answered && (
          <div className="mn-actions">
            <button type="button" className="btn btn-primary" disabled={!moonMoved} onClick={submit}>
              <CheckCircle2 size={16} />
              ثبت پاسخ
            </button>
            <button type="button" className="btn btn-ghost" onClick={skip}>
              رد کردن
            </button>
          </div>
        )}

        {/* راهنمای کاوش */}
        {phase === 'playing' && mode === 'explore' && (
          <div className="mn-tip">
            <Moon size={13} />
            ماه را روی مدار بکش یا روی حلقهٔ مدار بزن
          </div>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && (
        <MoonStartModal startMode={startMode} setStartMode={setStartMode} onStart={handleStart} onExit={onExit} />
      )}
      {phase === 'ended' && endStats && (
        <MoonEndModal stats={endStats} onRestart={startQuiz} onExplore={enterExplore} onExit={onExit} />
      )}
      {helpOpen && <MoonHelpModal onClose={() => setHelpOpen(false)} />}
      {effectsOpen && <MoonEffectsModal onClose={() => setEffectsOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
