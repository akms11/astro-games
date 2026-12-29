import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MASS_PRESETS,
  STAR_QUIZ,
  STAR_TRACKS,
  SUN_INFO,
  trackForMass,
} from './starLifeData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';
import { createStarLifeScene } from './starLifeScene.js';

/* ============================================================
   مودال‌ها
============================================================ */
function StarStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی زندگی ستاره‌ها" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">زندگی ستاره‌ها</h2>
      <p className="modal-sub">
        از دل سحابی‌های سرد تا انفجار ابرنواختری و سیاه‌چاله: در صحنه‌های سه‌بعدی و واقع‌گرایانه جرم ستاره را انتخاب کن
        و ببین سرنوشتش را چطور رقم می‌زند. در کنار هر مرحله، مدت، دما، اندازه و نکته‌های علمی‌اش را می‌خوانی.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Star size={17} /></span>
          <div><strong>سه شاخهٔ سرنوشت</strong><small>کوتوله‌های سرخ عمری هزاران میلیارد ساله دارند؛ ستاره‌های خورشیدسان به کوتولهٔ سفید می‌رسند؛ ستاره‌های پرجرم با ابرنواختر به کوتولهٔ نوترونی یا سیاه‌چاله بدل می‌شوند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Sun size={17} /></span>
          <div><strong>خورشید ما کجاست؟</strong><small>خورشید اکنون در مرحلهٔ «رشتهٔ اصلی» است: ۴٫۶ میلیارد سال از حدود ۱۰ میلیارد سال این مرحله گذشته و حدود ۵ میلیارد سال دیگر به غول سرخ تبدیل می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>جرم را عوض کن</strong><small>با نوار جرم از ۰٫۱ تا ۴۰ جرم خورشید، مسیر زندگی ستاره را عوض کن و مراحل را یکی‌یکی یا خودکار تماشا کن.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع سفر ستاره
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          آزمون ستاره‌ها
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

function StarHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای زندگی ستاره‌ها" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای زندگی ستاره‌ها</h2>
      <p className="modal-sub">
        ستاره‌ها از ابرهای بزرگ گاز و غبار متولد می‌شوند و سرنوشتشان بیشتر از هر چیزی به جرمشان بستگی دارد.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Star size={14} /> چطور بازی کنیم؟</h4>
          <ul className="tip-list s-help-list">
            <li><span>با نوار «جرم ستاره» جرم را عوض کن یا یکی از دکمه‌های آماده (کوتولهٔ سرخ، خورشید، ستارهٔ متوسط، پرجرم، ابرپرجرم) را بزن.</span></li>
            <li><span>مراحل زندگی ستاره را از نوار پایین صحنه انتخاب کن یا دکمه‌های «مرحلهٔ بعد/قبل» و «پخش زندگی» را بزن.</span></li>
            <li><span>در هر مرحله، مدت، دما، اندازه، توضیح و یک نکتهٔ علمی می‌بینی.</span></li>
            <li><span>همهٔ مراحل سه‌بعدی‌اند: صحنه را با ماوس یا انگشت بچرخان، با چرخ ماوس یا دو انگشت زوم کن و با دکمهٔ «بازنشانی نما» دوربین را برگردان.</span></li>
            <li><span>با دکمهٔ «خورشید ما کجاست؟» به مرحلهٔ خورشید برگرد و ببین در چه نقطه‌ای از زندگی‌اش است.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Sparkles size={14} /> سه سرنوشت ستاره‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>کم‌جرم (۰٫۰۸ تا ۰٫۵ جرم خورشید):</strong> کوتولهٔ سرخ با عمر بسیار طولانی؛ در پایان کوتولهٔ سفید هلیمی.</span></li>
            <li><span><strong>خورشیدسان (۰٫۵ تا ۸ جرم خورشید):</strong> رشتهٔ اصلی ← غول سرخ ← سحابی سیاره‌ای ← کوتولهٔ سفید.</span></li>
            <li><span><strong>پرجرم (بیش از ۸ جرم خورشید):</strong> رشتهٔ اصلی ← ابرغول ← ابرنواختر ← کوتولهٔ نوترونی یا سیاه‌چاله.</span></li>
            <li><span>خورشید ما (۱ جرم خورشید) اکنون در رشتهٔ اصلی است و ۵ میلیارد سال دیگر به غول سرخ تبدیل می‌شود.</span></li>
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
export default function StarLifeGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start');
  const [mass, setMass] = useState(1);
  const trackId = trackForMass(mass);
  const track = STAR_TRACKS[trackId];
  const [stageId, setStageId] = useState('main');
  const [autoPlay, setAutoPlay] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const stageIdx = Math.max(0, track.stages.findIndex((s) => s.id === stageId));
  const stage = track.stages[stageIdx] || track.stages[0];
  const stageIdxRef = useRef(stageIdx);
  stageIdxRef.current = stageIdx;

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

  const showToast = useCallback((message, type = 'info', dur = 2200) => {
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
      api = createStarLifeScene(host, {});
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__starApi = api;
    setSceneApi(api);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__starApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  const lastStageRef = useRef(null);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setStage(stage, mass, trackId);
    if (lastStageRef.current && lastStageRef.current !== stage.id) sounds.stageTurn?.();
    lastStageRef.current = stage.id;
  }, [sceneApi, stage.id, mass, trackId]);

  // اگر شاخه با تغییر جرم عوض شد، مرحلهٔ «رشتهٔ اصلی» شاخهٔ تازه انتخاب شود
  const handleMass = useCallback((next) => {
    const value = clamp(parseFloat(next) || 1, 0.1, 40);
    sounds.bodySwitch?.();
    setMass(value);
    const nextTrack = STAR_TRACKS[trackForMass(value)];
    const mainStage = nextTrack.stages.find((s) => s.visual === 'main') || nextTrack.stages[0];
    setStageId(mainStage.id);
    setAutoPlay(false);
  }, []);

  // پخش خودکار مراحل زندگی
  useEffect(() => {
    if (!autoPlay || phase !== 'playing') return undefined;
    const id = setInterval(() => {
      const cur = stageIdxRef.current;
      if (cur + 1 >= track.stages.length) {
        setAutoPlay(false);
        return;
      }
      setStageId(track.stages[cur + 1].id);
    }, 2800);
    return () => clearInterval(id);
  }, [autoPlay, phase, track]);

  const goStage = useCallback((dir) => {
    setAutoPlay(false);
    const next = clamp(stageIdx + dir, 0, track.stages.length - 1);
    setStageId(track.stages[next].id);
  }, [stageIdx, track]);

  const selectStage = useCallback((id) => {
    setAutoPlay(false);
    setStageId(id);
  }, []);

  const gotoSun = useCallback(() => {
    sounds.whoosh?.();
    setAutoPlay(false);
    setMass(1);
    setStageId('main');
    showToast('خورشید ما در مرحلهٔ «رشتهٔ اصلی» است؛ حدود ۴٫۶ میلیارد سال از ۱۰ میلیارد سال عمر این مرحله گذشته است', 'info', 3200);
  }, [showToast]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('cosmos', { volume: 0.85 });
    sounds.whoosh();
    setPhase('playing');
    showToast('سفر ستاره آغاز شد — جرم را عوض کن و مراحل زندگی را ببین', 'info', 2500);
  }, [showToast]);

  const openQuiz = useCallback(() => {
    sounds.click();
    setAutoPlay(false);
    setQuizOpen(true);
  }, []);

  const quizQuestions = useMemo(() => STAR_QUIZ, []);
  const isSunStage = trackId === 'solar' && stage.id === 'main';
  const massLabel = mass < 1 ? toFa(mass.toFixed(2).replace(/0$/, '')) : toFa(mass >= 10 ? mass.toFixed(0) : mass.toFixed(1).replace(/\.0$/, ''));

  return (
    <div className="app-root lab-root star-root">
      <TopBar
        title="زندگی ستاره‌ها"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نمای سه‌بعدی" onClick={() => { sounds.click(); apiRef.current?.resetView(); }} className="hide-xs">
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="آزمون ستاره‌ها" onClick={openQuiz}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setAutoPlay(false); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} value={`${massLabel} جرم خورشید`} />
            <StatChip tone="cyan" icon={<Sparkles size={13} />} value={track.shortFa} />
            <StatChip tone="" value={stage.fa.length > 26 ? `${stage.fa.slice(0, 26)}…` : stage.fa} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="صحنهٔ تحول ستاره">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Sun size={18} />
                {track.fa}
              </h2>
              <span className="star-range">{track.rangeFa}</span>
            </div>

            <div className="star-timeline" role="group" aria-label="مراحل زندگی ستاره">
              {track.stages.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  className={`star-step ${stage.id === s.id ? 'is-active' : ''}`}
                  style={{ '--sc': s.color }}
                  onClick={() => selectStage(s.id)}
                  aria-pressed={stage.id === s.id}
                >
                  <span className="star-step__num">{toFa(i + 1)}</span>
                  <span className="star-step__name">{s.fa.replace(/\s*\(.*\)$/, '')}</span>
                  {s.sunHere && <span className="star-step__sun" title="خورشید ما اینجاست"><Sun size={11} /></span>}
                </button>
              ))}
            </div>

            <div className="lab-canvas-wrap star-stage">
              <div className="star-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن صحنهٔ سه‌بعدی زندگی ستاره‌ها، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال روشن‌کردن ستاره‌ها…</span>
                  </div>
                )}
              </div>
              <div className="lab-overlay-badge star-stage-badge">
                <span>مرحلهٔ {toFa(stageIdx + 1)} از {toFa(track.stages.length)}</span>
                <b>{stage.en}</b>
              </div>
              {isSunStage && (
                <div className="lab-overlay-badge star-sun-badge"><Sun size={12} /> خورشید ما اینجاست</div>
              )}
              {autoPlay && (
                <div className="lab-overlay-badge star-play-badge"><Play size={11} /> پخش خودکار زندگی ستاره…</div>
              )}
            </div>

            <div className="lab-controls star-controls">
              <label className="lab-field star-mass-field">
                <span>جرم ستاره</span>
                <input
                  className="range lab-range"
                  type="range"
                  min="0.1"
                  max="40"
                  step="0.1"
                  value={mass}
                  onChange={(e) => handleMass(e.target.value)}
                  aria-label="جرم ستاره بر حسب جرم خورشید"
                />
                <b className="star-mass-val">{massLabel} × خورشید</b>
              </label>
              <div className="lab-chip-row">
                {MASS_PRESETS.map((p) => (
                  <button
                    key={p.mass}
                    type="button"
                    className={`lab-chip ${Math.abs(mass - p.mass) < 0.06 ? 'is-active' : ''}`}
                    onClick={() => { sounds.click(); handleMass(p.mass); }}
                  >
                    {p.fa}
                  </button>
                ))}
              </div>
              <div className="star-nav">
                <button type="button" className="lab-btn" onClick={() => goStage(-1)} disabled={stageIdx === 0} aria-label="مرحلهٔ قبل">
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => {
                    sounds.click();
                    if (!autoPlay && stageIdx >= track.stages.length - 1) setStageId(track.stages[0].id);
                    setAutoPlay((p) => !p);
                  }}
                >
                  {autoPlay ? <Pause size={13} /> : <Play size={13} />}
                  {autoPlay ? 'توقف' : 'پخش زندگی'}
                </button>
                <button type="button" className="lab-btn" onClick={() => goStage(1)} disabled={stageIdx >= track.stages.length - 1} aria-label="مرحلهٔ بعد">
                  <ChevronLeft size={15} />
                </button>
                <button type="button" className="lab-btn lab-btn--ghost" onClick={() => { sounds.click(); setAutoPlay(false); setStageId(track.stages[0].id); }}>
                  <RotateCcw size={13} />
                  از سحابی
                </button>
              </div>
            </div>
          </section>

          <aside className="lab-side star-side" aria-label="اطلاعات مرحلهٔ ستاره">
            <div className="star-stage-card" style={{ '--sc': stage.color }}>
              <span className="lab-kicker"><Sparkles size={12} /> مرحلهٔ {toFa(stageIdx + 1)} از {toFa(track.stages.length)}</span>
              <h3 style={{ color: stage.color }}>{stage.fa} <small>{stage.en}</small></h3>
              <div className="lab-grid">
                <div className="lab-stat"><span><Clock size={10} /> مدت</span><b>{stage.duration}</b></div>
                <div className="lab-stat"><span><Thermometer size={10} /> دما</span><b>{stage.temp}</b></div>
                <div className="lab-stat"><span>اندازه</span><b>{stage.size}</b></div>
              </div>
              <p>{stage.desc}</p>
              <div className="lab-note gold"><Star size={12} /> {stage.fact}</div>
            </div>

            <div className="star-sun-card">
              <div className="star-sun-card__head">
                <span className="star-sun-card__icon"><Sun size={18} /></span>
                <div>
                  <strong>خورشید ما کجاست؟</strong>
                  <small>{SUN_INFO.spectral} • {toFa(SUN_INFO.ageGa)} میلیارد سال از {toFa(SUN_INFO.mainLifeGa)} میلیارد سال</small>
                </div>
              </div>
              <p>{SUN_INFO.summary}</p>
              <div className="star-sun-bar" aria-hidden="true">
                <span style={{ width: `${Math.round((SUN_INFO.ageGa / SUN_INFO.mainLifeGa) * 100)}%` }} />
              </div>
              <div className="star-sun-card__foot">
                <span>حدود {toFa(SUN_INFO.remainingGa)} میلیارد سال تا غول سرخ‌شدن</span>
                <button type="button" className="lab-btn lab-btn--gold" onClick={gotoSun}>
                  <Sun size={13} />
                  نمایش خورشید
                </button>
              </div>
            </div>

            <div className="lab-note">
              <b>شاخهٔ جاری ({track.rangeFa}):</b> {track.summary}
            </div>

            <ul className="lab-facts">
              <li><Star size={11} /> <span>جرم ستاره سرنوشتش را تعیین می‌کند: هرچه پرجرم‌تر، داغ‌تر، درخشان‌تر و عمرش کوتاه‌تر.</span></li>
              <li><Star size={11} /> <span>عناصر سنگین‌تر از آهن (مثل طلا) در ابرنواخترها و برخورد ستاره‌های نوترونی ساخته می‌شوند.</span></li>
              <li><Star size={11} /> <span>خورشید در حدود ۵ میلیارد سال دیگر غول سرخ می‌شود، سپس سحابی سیاره‌ای می‌سازد و کوتولهٔ سفید باقی می‌ماند.</span></li>
            </ul>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <StarStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <StarHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="آزمون زندگی ستاره‌ها" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">آزمون زندگی ستاره‌ها</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ تولد، زندگی و مرگ ستاره‌ها و جایگاه خورشید را بسنج و رکورد بگیر.</p>
          <MiniQuiz gameId="starlife" mode="default" questions={quizQuestions} title="آزمون ستاره‌ها" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
