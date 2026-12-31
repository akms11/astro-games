import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Compass,
  Globe2,
  Info,
  Layers,
  ListChecks,
  Maximize2,
  Minimize2,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AXIAL_TILT_DEG,
  EARTH_QUIZ,
  MOTIONS,
  MOTION_BY_ID,
  SEASONS,
  SEASON_BY_ID,
  SIDEREAL_DAY_TEXT,
  TROPICAL_YEAR_TEXT,
  rotationDuringSolarDayDeg,
} from './earthMotionData.js';
import { createEarthMotionScene } from './earthMotionScene.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

const MODE_ICONS = {
  rotation: RotateCw,
  revolution: Orbit,
  precession: Compass,
  nutation: Activity,
  galaxy: Sparkles,
  cluster: Layers,
};

const SPEEDS = [
  { v: 0.5, label: '۰٫۵×' },
  { v: 1, label: '۱×' },
  { v: 2, label: '۲×' },
];

/* ============================================================
   مودال‌ها
============================================================ */
function EarthStartModal({ onStart, onExit }) {
  return (
    <Modal label="شروع بازی انواع حرکت سیاره زمین در فضا" hideClose wide>
      <div className="modal-icon"><Globe2 size={24} /></div>
      <h2 className="modal-title">انواع حرکت سیاره زمین در فضا</h2>
      <p className="modal-sub">
        زمین فقط یک سیارهٔ ساکن نیست؛ در فضا هم‌زمان چند حرکت دارد. در این آزمایشگاه سه‌بعدی، شش حرکت اصلی زمین را
        با صحنه‌های واقع‌گرایانه و قابل چرخاندن ببین:
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><RotateCw size={17} /></span>
          <div><strong>حرکت وضعی و انتقالی</strong><small>چرخش زمین به دور محور خودش (روز نجومی {SIDEREAL_DAY_TEXT} و شبانه‌روز ۲۴ ساعته) و گردش زمین دور خورشید با کجی ۲۳٫۴۴ درجه، سال دقیق، کبیسهٔ هجری شمسی و فصل‌ها.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Compass size={17} /></span>
          <div><strong>حرکت تقدیمی و رقص محوری</strong><small>محور زمین مانند فرفره‌ای آرام یک مخروط ۲۵٬۷۷۲ ساله می‌سازد (تقدیم) و روی آن نوسان‌های کوچک ۱۸٫۶ ساله (رقص محوری یا نوتاسیون) دارد؛ ستارهٔ قطبی در هزاره‌ها عوض می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sparkles size={17} /></span>
          <div><strong>حرکت در کهکشان و خوشهٔ کهکشانی</strong><small>خورشید و زمین با ≈۲۳۰ کیلومتر بر ثانیه دور مرکز راه شیری می‌گردند (سال کهکشانی ≈۲۳۰ میلیون سال) و کل گروه محلی به سوی خوشهٔ سنبله کشیده می‌شود؛ آندرومدا هم با ≈۱۱۰ کیلومتر بر ثانیه به ما نزدیک می‌شود.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع کاوش سه‌بعدی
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

function EarthHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای انواع حرکت سیاره زمین در فضا" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای انواع حرکت سیاره زمین در فضا</h2>
      <p className="modal-sub">
        شش حرکت زمین را از نوار بالای صحنه انتخاب کن. همهٔ نماها سه‌بعدی‌اند: صحنه را با ماوس یا انگشت بچرخان، با
        چرخ ماوس یا دو انگشت نزدیک و دور شو و با نوار سرعت، آهسته یا تندتر تماشا کن.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><RotateCw size={14} /> شش حرکت زمین</h4>
          <ul className="tip-list s-help-list">
            {MOTIONS.map((m) => (
              <li key={m.id}><span><strong>{m.fa}:</strong> {m.tagline}.</span></li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Info size={14} /> نکته‌های مهم</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>روز نجومی:</strong> چرخش دقیق زمین نسبت به ستارگان {SIDEREAL_DAY_TEXT} است؛ اما به دلیل پیشروی زمین در مدار، شبانه‌روز خورشیدی ۲۴ ساعت می‌شود (در هر شبانه‌روز ≈{toFa(rotationDuringSolarDayDeg().toFixed(2))} درجه چرخش).</span></li>
            <li><span><strong>حرکت انتقالی:</strong> سال اعتدالی {TROPICAL_YEAR_TEXT} است؛ در تقویم هجری شمسی تقریباً هر چهار سال یک بار کبیسه داریم (مانند ۱۴۰۳).</span></li>
            <li><span><strong>حرکت تقدیمی:</strong> محور زمین هر ≈۲۵٬۷۷۲ سال یک مخروط کامل با نیم‌زاویهٔ {toFa(AXIAL_TILT_DEG)} درجه را در آسمان رسم می‌کند.</span></li>
            <li><span><strong>رقص محوری:</strong> نوسان‌های کوچک محور روی حرکت تقدیمی با دورهٔ اصلی ۱۸٫۶ سال؛ در صحنه دامنهٔ آن برای دیده‌شدن بزرگ‌نمایی شده است.</span></li>
            <li><span><strong>کهکشان و خوشه:</strong> خورشید هر ≈۲۳۰ میلیون سال یک بار دور مرکز راه شیری می‌چرخد و گروه محلی به سوی خوشهٔ سنبله کشیده می‌شود.</span></li>
          </ul>
        </div>
      </div>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function EarthMotionGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const [phase, setPhase] = useState('start');
  const [mode, setMode] = useState('rotation');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [wideView, setWideView] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [seasonId, setSeasonId] = useState('summer');
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const motion = MOTION_BY_ID[mode] || MOTIONS[0];
  const season = SEASON_BY_ID[seasonId] || SEASONS[1];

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

  const showToast = useCallback((message, type = 'info', dur = 2400) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);
  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      sounds.stopAmbience();
    },
    []
  );

  /* ---------- ساخت صحنهٔ سه‌بعدی ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let api = null;
    try {
      api = createEarthMotionScene(host, {
        onSeason: (id) => {
          if (id) {
            setSeasonId(id);
            if (sounds.chime) sounds.chime(2);
          }
        },
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__earthApi = api;
    setSceneApi(api);
    setSceneReady(true);
    // مقداردهی اولیه بر اساس وضعیت فعلی
    api.setMode('rotation');
    api.setPlaying(false);
    api.setSpeed(1);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__earthApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setMode(mode);
  }, [sceneApi, mode]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setPlaying(phase === 'playing' && playing);
  }, [sceneApi, phase, playing]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setSpeed(speed);
  }, [sceneApi, speed]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('earth', { volume: 0.82 });
    sounds.whoosh();
    setPhase('playing');
    setPlaying(true);
    showToast('کاوش سه‌بعدی حرکت‌های زمین آغاز شد — صحنه را بچرخان و حرکت‌ها را ببین', 'info', 2600);
  }, [showToast]);

  const selectMode = useCallback(
    (id) => {
      if (id === mode) return;
      setMode(id);
      setPlaying(true);
      const m = MOTION_BY_ID[id];
      if (m) showToast(`${m.fa}: ${m.tagline}`, 'info', 2600);
    },
    [mode, showToast]
  );

  const selectSeason = useCallback(
    (id) => {
      sounds.chime?.(0);
      setPlaying(false);
      setSeasonId(id);
      apiRef.current?.setSeason(id);
    },
    []
  );

  const quizQuestions = useMemo(() => EARTH_QUIZ, []);
  const wideStats = motion.stats.every(([, v]) => v.length > 18);

  return (
    <div className="app-root lab-root earth-root">
      <TopBar
        title="انواع حرکت سیاره زمین در فضا"
        icon={<Globe2 size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نمای سه‌بعدی" onClick={() => { sounds.click(); apiRef.current?.resetView(); }} className="hide-xs">
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="آزمون کوتاه" onClick={() => { sounds.click(); setPlaying(false); setQuizOpen(true); }}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setPlaying(false); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Sparkles size={13} />} value={motion.fa} />
            <StatChip tone="cyan" icon={<Star size={13} />} value={`${motion.stats[0][0]}: ${motion.stats[0][1]}`} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className={`lab-wrap earth-wrap ${wideView ? 'is-wide' : ''}`}>
          <section className="lab-board" aria-label="صحنهٔ سه‌بعدی حرکت‌های زمین">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                {React.createElement(MODE_ICONS[mode] || Globe2, { size: 18 })}
                {motion.fa} <small className="earth-title-en">{motion.en}</small>
              </h2>
              <div className="earth-bar-end">
                <span className="earth-motion-tag">{motion.tagline}</span>
                <button
                  type="button"
                  className="lab-btn earth-widebtn"
                  onClick={() => { sounds.click(); setWideView((v) => !v); }}
                  aria-pressed={wideView}
                  title={wideView ? 'نمایش دوبارهٔ پنل اطلاعات' : 'بزرگ‌کردن صحنهٔ تصویر'}
                >
                  {wideView ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  {wideView ? 'نمای معمولی' : 'بزرگ‌کردن صحنه'}
                </button>
              </div>
            </div>

            <div className="earth-modes" role="tablist" aria-label="انواع حرکت زمین">
              {MOTIONS.map((m) => {
                const Ic = MODE_ICONS[m.id] || Globe2;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={mode === m.id}
                    className={`earth-mode ${mode === m.id ? 'is-active' : ''}`}
                    style={{ '--mc': m.color }}
                    onClick={() => selectMode(m.id)}
                  >
                    <Ic size={14} />
                    {m.fa}
                  </button>
                );
              })}
            </div>

            <div className="lab-canvas-wrap earth-stage">
              <div className="earth-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن صحنه‌های سه‌بعدی حرکت زمین، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال چیدن زمین در فضا…</span>
                  </div>
                )}
              </div>
              {phase === 'playing' && (
                <>
                  <div className="lab-overlay-badge earth-badge">
                    <Sparkles size={12} /> نمای سه‌بعدی • {motion.fa}
                  </div>
                  <div className="lab-overlay-badge earth-badge earth-badge--end">
                    کشیدن صحنه = چرخش نما · چرخ ماوس = زوم
                  </div>
                </>
              )}
            </div>

            {phase === 'playing' && (
              <div className="lab-controls earth-controls" role="group" aria-label="کنترل حرکت">
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => { sounds.click(); setPlaying((p) => !p); }}
                >
                  {playing ? <Pause size={14} /> : <Play size={14} />}
                  {playing ? 'توقف حرکت' : 'پخش حرکت'}
                </button>
                <div className="lab-seg" role="group" aria-label="سرعت حرکت">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.v}
                      type="button"
                      className={`lab-seg__btn ${speed === s.v ? 'is-active' : ''}`}
                      onClick={() => { sounds.click(); setSpeed(s.v); }}
                      aria-pressed={speed === s.v}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {mode === 'revolution' && (
                  <div className="earth-seasons" role="group" aria-label="فصل‌های سال">
                    {SEASONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`lab-chip ${seasonId === s.id && !playing ? 'is-active' : ''}`}
                        style={{ '--sc': s.color }}
                        onClick={() => selectSeason(s.id)}
                        aria-pressed={seasonId === s.id}
                      >
                        {s.fa}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          <aside className={`lab-side earth-side ${infoOpen ? 'is-open' : ''}`} aria-label="اطلاعات علمی حرکت">
            <div className="earth-info-head" style={{ '--mc': motion.color }}>
              <span className="earth-info-head__icon">
                {React.createElement(MODE_ICONS[mode] || Globe2, { size: 20 })}
              </span>
              <div>
                <span className="lab-kicker"><Sparkles size={12} /> {motion.en}</span>
                <h3 style={{ color: motion.color }}>{motion.fa}</h3>
              </div>
            </div>
            <button
              type="button"
              className="earth-info-toggle"
              aria-expanded={infoOpen}
              onClick={() => { sounds.click(); setInfoOpen((v) => !v); }}
            >
              {infoOpen ? 'بستن اطلاعات علمی' : 'اطلاعات علمی این حرکت'}
              {infoOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            <div className="earth-side__body">
            <p className="earth-lead">{motion.desc}</p>

            {mode === 'revolution' && (
              <div className="lab-note gold">
                <b>{season.fa} • {season.event} ({season.dateFa}):</b> تابش عمود خورشید بر <b>{season.sunLatFa}</b>. {season.dayNight}
              </div>
            )}

            <div className={`lab-grid ${wideStats ? 'earth-stats--wide' : ''}`}>
              {motion.stats.map(([k, v]) => (
                <div key={k} className="lab-stat earth-stat">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>

            <ul className="lab-facts">
              {motion.facts.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>

            {(mode === 'precession' || mode === 'nutation' || mode === 'galaxy' || mode === 'cluster') && (
              <div className="lab-note">
                <Info size={12} /> این صحنه یک مدل سه‌بعدی آموزشی است؛ اندازه‌ها، دامنهٔ نوسان و فاصله‌ها برای دیده‌شدن
                ساده‌سازی یا بزرگ‌نمایی شده‌اند، اما جهت حرکت‌ها و عددهای علمی واقعی‌اند.
              </div>
            )}
            </div>
          </aside>
        </div>
      </div>

      {phase === 'start' && <EarthStartModal onStart={handleStart} onExit={onExit} />}
      {helpOpen && <EarthHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="آزمون حرکت‌های زمین" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">آزمون انواع حرکت زمین در فضا</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ حرکت وضعی، انتقالی، تقدیمی، رقص محوری، کهکشان راه شیری و خوشهٔ کهکشانی را بسنج.</p>
          <MiniQuiz gameId="earthmotion" mode="default" questions={quizQuestions} title="آزمون حرکت‌های زمین" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
