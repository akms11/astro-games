import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CircleHelp,
  Eye,
  EyeOff,
  ListChecks,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import {
  ACTIVITY_BY_ID,
  ACTIVITY_LEVELS,
  AURORA_COLORS,
  AURORA_FACTS,
  AURORA_INFO,
  AURORA_QUIZ,
  JOURNEY_STEPS,
  STEP_BY_ID,
} from './auroraData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';
import { createAuroraScene } from './auroraScene.js';

/* ============================================================
   مودال‌ها
============================================================ */
function AuroraStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی خورشید و شفق‌های قطبی" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">خورشید و شفق‌های قطبی</h2>
      <p className="modal-sub">
        در یک صحنهٔ سه‌بعدی و واقع‌گرایانه، یک ذرهٔ باد خورشیدی را از سطح خورشید تا جو زمین همراهی کن: از لکه‌های
        خورشیدی و فوران‌های تاجی بگیر، از کنار مغناطیس‌سپهر و کمربندهای وان‌آلن بگذر و ببین چطور شفق‌های قطبی سبز،
        سرخ و بنفش ساخته می‌شوند. صحنه را بچرخان و از نمای کلی، زمین یا خورشید تماشا کن.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sun size={17} /></span>
          <div><strong>از خورشید تا زمین</strong><small>سطح فعالیت خورشید را روی «آرام»، «فعال» یا «طوفان شدید» بگذار و ببین لکه‌ها، شراره‌ها و فوران تاجی چطور باد خورشیدی را تغییر می‌دهند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Shield size={17} /></span>
          <div><strong>سپر مغناطیسی و وان‌آلن</strong><small>میدان مغناطیسی زمین را خاموش و روشن کن و کمربندهای تابشی وان‌آلن را ببین؛ کشف کن که چرا بیشتر ذرات از کنار زمین منحرف می‌شوند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>شفق‌های قطبی</strong><small>برخورد ذرات با اکسیژن و نیتروژن جو، نور سبز، سرخ و بنفش می‌سازد؛ در طوفان‌های شدید شفق‌ها به عرض‌های پایین‌تر هم می‌رسند.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع سفر ذره
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش شفق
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

function AuroraHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای خورشید و شفق‌های قطبی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای خورشید و شفق‌های قطبی</h2>
      <p className="modal-sub">
        در این صحنه، خورشید در سمت چپ و زمین در سمت راست است و ذرات باد خورشیدی از خورشید به سمت زمین حرکت می‌کنند.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Sun size={14} /> شش مرحلهٔ سفر</h4>
          <ul className="tip-list s-help-list">
            <li><span>در ستون کنار صحنه، شش مرحله را می‌بینی: لکه‌های خورشیدی، شراره و فوران تاجی، باد خورشیدی، سپر مغناطیسی زمین، کمربندهای وان‌آلن و شفق قطبی.</span></li>
            <li><span>روی هر مرحله بزن تا توضیح کامل، نکته‌های علمی و محل آن روی صحنه (با بیضی طلایی) را ببینی.</span></li>
            <li><span>سطح فعالیت خورشید را عوض کن: با «طوفان شدید» فوران‌ها بیشتر و شفق‌ها پررنگ‌تر می‌شوند.</span></li>
            <li><span><strong>نمای سه‌بعدی:</strong> صحنه را با ماوس یا انگشت بچرخان و با چرخ ماوس زوم کن؛ با دکمه‌های «نمای کلی»، «زمین و شفق» و «خورشید» دوربین را جابه‌جا کن.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Shield size={14} /> میدان مغناطیسی و وان‌آلن</h4>
          <ul className="tip-list s-help-list">
            <li><span>میدان مغناطیسی زمین را می‌توانی خاموش کنی؛ ببین آن‌وقت ذرات باد خورشیدی مستقیم به زمین می‌خورند و شفق قطبی شکل نمی‌گیرد.</span></li>
            <li><span>کمربندهای وان‌آلن دو حلقهٔ ذرات باردار به دام‌افتاده در میدان مغناطیسی‌اند: کمربند درونی (نارنجی) و بیرونی (بنفش).</span></li>
            <li><span>شفق سبز از اکسیژن در ارتفاع ۱۰۰ تا ۱۵۰ کیلومتری، سرخ از اکسیژن بالاتر از ۲۰۰ کیلومتر و آبی-بنفش از نیتروژن ساخته می‌شود.</span></li>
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
const STEP_ICONS = {
  sunspots: Sun,
  flare: Zap,
  solarwind: Wind,
  magnetosphere: Shield,
  aurora: Sparkles,
  vanallen: Magnet,
};

export default function AuroraGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [view, setView] = useState('overview');
  const [phase, setPhase] = useState('start');
  const [stepId, setStepId] = useState('sunspots');
  const [activity, setActivity] = useState('active');
  const [magOn, setMagOn] = useState(true);
  const [beltsOn, setBeltsOn] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const step = STEP_BY_ID[stepId] || JOURNEY_STEPS[0];
  const act = ACTIVITY_BY_ID[activity] || ACTIVITY_LEVELS[1];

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

  const showToast = useCallback((message, type = 'info', dur = 2300) => {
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
      api = createAuroraScene(host, {});
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__auroraApi = api;
    setSceneApi(api);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__auroraApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  useEffect(() => { if (sceneApi) sceneApi.setStep(stepId); }, [sceneApi, stepId]);
  useEffect(() => { if (sceneApi) sceneApi.setActivity(activity); }, [sceneApi, activity]);
  useEffect(() => { if (sceneApi) sceneApi.setMagnet(magOn); }, [sceneApi, magOn]);
  useEffect(() => { if (sceneApi) sceneApi.setBelts(beltsOn); }, [sceneApi, beltsOn]);
  useEffect(() => { if (sceneApi) sceneApi.setPlaying(phase === 'playing' && playing); }, [sceneApi, phase, playing]);

  const selectView = useCallback((name) => {
    sounds.modeSwitch?.();
    setView(name);
    apiRef.current?.setView(name);
  }, []);

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('aurora', { volume: 0.85 });
    sounds.whoosh();
    setPhase('playing');
    setPlaying(true);
    showToast('سفر سه‌بعدی ذرهٔ خورشیدی آغاز شد — صحنه را بچرخان و مراحل را دنبال کن', 'info', 2600);
  }, [showToast]);

  const toggleMag = useCallback(() => {
    sounds.modeSwitch?.();
    setMagOn((v) => {
      const next = !v;
      showToast(
        next
          ? 'میدان مغناطیسی زمین روشن شد: ذرات به سمت قطب‌ها هدایت می‌شوند و شفق ساخته می‌شود'
          : 'میدان مغناطیسی خاموش شد: باد خورشیدی مستقیم به زمین می‌خورد و شفق قطبی شکل نمی‌گیرد',
        next ? 'info' : 'error',
        3000
      );
      return next;
    });
  }, [showToast]);

  const selectActivity = useCallback(
    (id) => {
      if (id === 'storm') sounds.flare?.();
      else sounds.click();
      setActivity(id);
      const a = ACTIVITY_BY_ID[id];
      showToast(`سطح فعالیت خورشید: ${a.fa} — ${a.desc}`, 'info', 2800);
    },
    [showToast]
  );

  const quizQuestions = useMemo(() => AURORA_QUIZ, []);
  const keyStats = AURORA_INFO.slice(0, 8);

  return (
    <div className="app-root lab-root aurora-root">
      <TopBar
        title="خورشید و شفق‌های قطبی"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نمای سه‌بعدی" onClick={() => { sounds.click(); apiRef.current?.resetView(); }} className="hide-xs">
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="چالش شفق قطبی" onClick={() => { sounds.click(); setQuizOpen(true); }}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setHelpOpen(true); }}>
              <BookOpen size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Sun size={13} />} value={`فعالیت: ${act.fa}`} />
            <StatChip tone="cyan" icon={<Wind size={13} />} value={`≈ ${toFa(act.windKmS)} km/s`} />
            <StatChip tone={magOn ? '' : 'bad'} icon={<Shield size={13} />} value={magOn ? 'میدان مغناطیسی روشن' : 'میدان خاموش'} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="صحنهٔ سفر باد خورشیدی تا شفق">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Sparkles size={18} />
                از خورشید تا شفق قطبی
              </h2>
              <div className="lab-seg" role="group" aria-label="سطح فعالیت خورشید">
                {ACTIVITY_LEVELS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`lab-seg__btn ${activity === a.id ? 'is-active' : ''}`}
                    onClick={() => selectActivity(a.id)}
                    aria-pressed={activity === a.id}
                  >
                    {a.fa}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-canvas-wrap aurora-stage">
              <div className="aurora-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن صحنهٔ سه‌بعدی خورشید و شفق، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال برافراشتن سپر مغناطیسی زمین…</span>
                  </div>
                )}
              </div>
              <div className="lab-overlay-badge aurora-stage-badge">
                <span>مرحلهٔ {toFa(JOURNEY_STEPS.findIndex((s) => s.id === stepId) + 1)} از {toFa(JOURNEY_STEPS.length)}</span>
                <b>{step.fa}</b>
              </div>
            </div>

            <div className="lab-controls aurora-controls">
              <button type="button" className={`lab-btn ${magOn ? 'lab-btn--gold' : ''}`} onClick={toggleMag} aria-pressed={magOn}>
                {magOn ? <Shield size={14} /> : <EyeOff size={14} />}
                میدان مغناطیسی زمین: {magOn ? 'روشن' : 'خاموش'}
              </button>
              <button
                type="button"
                className={`lab-btn ${magOn && beltsOn ? 'lab-btn--gold' : ''}`}
                onClick={() => { sounds.click(); setBeltsOn((v) => !v); }}
                disabled={!magOn}
                aria-pressed={magOn && beltsOn}
              >
                {magOn && beltsOn ? <Eye size={14} /> : <EyeOff size={14} />}
                کمربندهای وان‌آلن: {magOn && beltsOn ? 'نمایش' : 'پنهان'}
              </button>
              <button
                type="button"
                className="lab-btn"
                onClick={() => { sounds.click(); setPlaying((p) => !p); }}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? 'توقف باد خورشیدی' : 'پخش باد خورشیدی'}
              </button>
              <div className="aurora-views" role="group" aria-label="نمای دوربین">
                {[
                  ['overview', 'نمای کلی'],
                  ['earth', 'زمین و شفق'],
                  ['sun', 'خورشید'],
                ].map(([id, fa]) => (
                  <button
                    key={id}
                    type="button"
                    className={`lab-btn ${view === id ? 'lab-btn--gold' : ''}`}
                    onClick={() => selectView(id)}
                    aria-pressed={view === id}
                  >
                    {fa}
                  </button>
                ))}
              </div>
              <span className="aurora-wind-note">
                <Waves size={12} /> سرعت باد: ≈ {toFa(act.windKmS)} کیلومتر بر ثانیه
              </span>
            </div>
          </section>

          <aside className="lab-side aurora-side" aria-label="مراحل سفر و اطلاعات علمی">
            <div className="aurora-steps" role="tablist" aria-label="مراحل سفر ذره">
              {JOURNEY_STEPS.map((s, i) => {
                const Ic = STEP_ICONS[s.id] || Sparkles;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={stepId === s.id}
                    className={`aurora-step ${stepId === s.id ? 'is-active' : ''}`}
                    style={{ '--sc': s.color }}
                    onClick={() => { sounds.stageTurn?.(); setStepId(s.id); }}
                  >
                    <span className="aurora-step__num">{toFa(i + 1)}</span>
                    <Ic size={14} />
                    <span>{s.fa}</span>
                  </button>
                );
              })}
            </div>

            <div className="aurora-step-card" style={{ '--sc': step.color }}>
              <span className="lab-kicker"><Sparkles size={12} /> {step.short}</span>
              <h3 style={{ color: step.color }}>{step.fa} <small>{step.en}</small></h3>
              <p>{step.desc}</p>
              <ul className="lab-facts">
                {step.facts.map((f) => (
                  <li key={f}><Star size={11} /> <span>{f}</span></li>
                ))}
              </ul>
            </div>

            {!magOn && (
              <div className="lab-note aurora-warning">
                <b>میدان مغناطیسی خاموش است!</b> بدون سپر مغناطیسی، ذرات باد خورشیدی مستقیم به جو و سطح زمین می‌رسند،
                شفق قطبی شکل نمی‌گیرد و در بلندمدت جو زمین فرسوده می‌شود.
              </div>
            )}

            <div>
              <span className="lab-kicker"><Magnet size={12} /> کمربندهای وان‌آلن و مغناطیس زمین</span>
              <p className="aurora-text">
                میدان مغناطیسی زمین (مغناطیس‌سپهر) بیشتر ذرات باردار را از کنار زمین منحرف می‌کند. ذراتی که گیر می‌افتند
                دو کمربند وان‌آلن را می‌سازند: کمربند درونی (≈ ۱٬۰۰۰ تا ۱۲٬۰۰۰ کیلومتر) و کمربند بیرونی (≈ ۱۳٬۰۰۰ تا
                ۶۰٬۰۰۰ کیلومتر). این کمربندها برای ماهواره‌ها و فضانوردان خطر تابشی دارند و در طوفان‌های خورشیدی پرتر می‌شوند.
              </p>
              <div className="aurora-colors">
                {AURORA_COLORS.map((c) => (
                  <span key={c.fa} className="aurora-color" title={c.cause}>
                    <i style={{ background: c.swatch }} />
                    {c.fa}
                  </span>
                ))}
              </div>
            </div>

            <div className="lab-grid">
              {keyStats.map(([k, v]) => (
                <div key={k} className="lab-stat aurora-stat">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>

            <ul className="lab-facts">
              {AURORA_FACTS.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <AuroraStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <AuroraHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش خورشید و شفق قطبی" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش خورشید و شفق قطبی</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ لکه‌های خورشیدی، باد خورشیدی، مغناطیس زمین، کمربند وان‌آلن و شفق قطبی را بسنج.</p>
          <MiniQuiz gameId="aurora" mode="default" questions={quizQuestions} title="چالش شفق" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
