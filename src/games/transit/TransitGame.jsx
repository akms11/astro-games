import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Clock,
  Eye,
  ListChecks,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PLANET_ORDER,
  SUN_ANGULAR_RADIUS_DEG,
  TRANSIT_EVENTS,
  TRANSIT_FACTS,
  TRANSIT_PLANETS,
  TRANSIT_QUIZ,
  eventJalali,
  transitContact,
  transitGeometry,
  transitPosition,
} from './transitData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';
import { createTransitScene } from './transitScene.js';

/* ============================================================
   مودال‌ها
============================================================ */
function TransitStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی گذر عطارد و ناهید" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">گذر عطارد و ناهید</h2>
      <p className="modal-sub">
        گاهی عطارد یا ناهید در روز، از مقابل قرص خورشید می‌گذرند و نقطهٔ سیاهی را برای چند ساعت روی خورشید می‌سازند.
        در این آزمایشگاه سه‌بعدی، مدار مایل و گره‌های عطارد و ناهید را ببین، فاصلهٔ مقارنه از گره را جابه‌جا کن و در
        نمای تلسکوپی عبور سیاره را از مقابل خورشید تماشا کن.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Orbit size={17} /></span>
          <div><strong>مدار مایل و گره‌ها</strong><small>اگر لحظهٔ مقارنهٔ داخلی خیلی از گرهٔ مداری دور باشد، سیاره از بالا یا پایین قرص خورشید می‌گذرد و گذری رخ نمی‌دهد.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Eye size={17} /></span>
          <div><strong>نمای تلسکوپی زنده</strong><small>عبور سیاره را روی قرص خورشید تماشا کن؛ چهار تماس گذر و تفاوت اندازهٔ عطارد و ناهید را ببین.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><CalendarDays size={17} /></span>
          <div><strong>گذرهای واقعی</strong><small>فهرست گذرهای تاریخی و آیندهٔ عطارد و ناهید با تاریخ شمسی؛ از نخستین رصد ۱۶۳۹ تا گذر بعدی عطارد در ۱۴۱۱ و ناهید در ۲۱۱۷.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع کاوش گذر
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش گذر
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

function TransitHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای گذر عطارد و ناهید" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای گذر عطارد و ناهید</h2>
      <p className="modal-sub">
        گذر وقتی رخ می‌دهد که سیارهٔ درونی در «مقارنهٔ داخلی» (بین زمین و خورشید) و نزدیک گرهٔ مداری باشد تا از مقابل قرص
        خورشید بگذرد.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> آزمایشگاه گذر</h4>
          <ul className="tip-list s-help-list">
            <li><span>سیاره را انتخاب کن: عطارد (مدار مایل ۷ درجه، گذرهای بیشتر) یا ناهید (مدار مایل ۳٫۴ درجه، گذرهای بسیار نادر).</span></li>
            <li><span>با نوار «فاصله از گرهٔ مداری» لحظهٔ مقارنه را نسبت به گره جابه‌جا کن: در فاصلهٔ کم گذر کامل رخ می‌دهد؛ با دورشدن، گذر جزئی و سپس بی‌گذر می‌شود.</span></li>
            <li><span>دکمهٔ پخش و نوار «پیشرفت گذر» را برای دیدن چهار تماس گذر به کار ببر.</span></li>
            <li><span><strong>دو نمای سه‌بعدی:</strong> «نمای مداری» خورشید، زمین و مدار بیضوی واقعی سیارهٔ فعال را با گره‌هایش نشان می‌دهد؛ با دو دکمهٔ بالای صحنه فقط یکی از سیارات (عطارد یا ناهید) فعال می‌شود و دیگری کاملاً پنهان می‌ماند. «نمای تلسکوپی» از زمین به قرص خورشید نگاه می‌کند و عبور سیاره را نمایش می‌دهد. صحنه را بچرخان و زوم کن.</span></li>
            <li><span>از فهرست «گذرهای واقعی» یکی را انتخاب کن تا تاریخ شمسی، مدت و توضیح آن را ببینی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><ShieldAlert size={14} /> ایمنی و نکته‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>ایمنی:</strong> هرگز با چشم غیرمسلح یا عینک آفتابی معمولی به خورشید نگاه نکن؛ فقط فیلتر استاندارد خورشیدی، عینک مخصوص گرفتگی یا تصویرسازی سوراخ‌سنجی ایمن است.</span></li>
            <li><span>در نمای تلسکوپی این بازی اندازهٔ سیاره برای دیده‌شدن کمی بزرگ‌تر رسم شده است؛ در واقعیت قطر ظاهری عطارد حدود ۱/۱۶۰ و ناهید حدود ۱/۳۰ قطر خورشید است.</span></li>
            <li><span>گذرهای ناهید جفتی و ۸ سال با هم فاصله دارند (۲۰۰۴ و ۲۰۱۲) و سپس ۱۰۵٫۵ یا ۱۲۱٫۵ سال تکرار نمی‌شوند؛ گذر بعدی ناهید ۲۱۱۷ است.</span></li>
            <li><span>با دکمهٔ «چالش گذر» در نوار بالا ۸ پرسش را جواب بده و رکورد بگیر.</span></li>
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
export default function TransitGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start');
  const [planetId, setPlanetId] = useState('mercury');
  const [nodeOffset, setNodeOffset] = useState(0);
  const [viewMode, setViewMode] = useState('orbit');
  const [infoOpen, setInfoOpen] = useState(false);
  const [tPhase, setTPhase] = useState(0.5);
  const [playing, setPlaying] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState('m2019');
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const phaseRef = useRef(tPhase);
  phaseRef.current = tPhase;

  const planet = TRANSIT_PLANETS[planetId];
  const geom = useMemo(() => transitGeometry(planetId, nodeOffset), [planetId, nodeOffset]);
  const contact = transitContact(geom, tPhase);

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
      api = createTransitScene(host, {});
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__transitApi = api;
    setSceneApi(api);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__transitApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  useEffect(() => { if (sceneApi) sceneApi.setPlanet(planetId); }, [sceneApi, planetId]);
  useEffect(() => { if (sceneApi) sceneApi.setNodeOffset(nodeOffset); }, [sceneApi, nodeOffset]);
  useEffect(() => { if (sceneApi) sceneApi.setViewMode(viewMode); }, [sceneApi, viewMode]);
  useEffect(() => { if (sceneApi) sceneApi.setPhase(tPhase); }, [sceneApi, tPhase]);

  // پخش عبور سیاره
  useEffect(() => {
    if (!playing || phase !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();
    let uiClock = 0;
    const speed = planetId === 'mercury' ? 0.1 : 0.075;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let next = phaseRef.current + dt * speed;
      if (next >= 1) {
        next = 1;
        setTPhase(1);
        apiRef.current?.setPhase(1);
        setPlaying(false);
        return;
      }
      phaseRef.current = next;
      apiRef.current?.setPhase(next);
      uiClock += dt;
      if (uiClock > 0.06) {
        uiClock = 0;
        setTPhase(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, phase, planetId]);

  // با تغییر هندسه، فاز به وسط گذر برگردد
  useEffect(() => {
    setPlaying(false);
    setTPhase(0.5);
  }, [planetId, nodeOffset]);

  const handlePlanet = useCallback((id) => {
    if (id === planetId) return;
    sounds.bodySwitch?.();
    setPlanetId(id);
    setSelectedEvent(TRANSIT_EVENTS[id][TRANSIT_EVENTS[id].length - 2]?.id || TRANSIT_EVENTS[id][0].id);
  }, [planetId]);

  const runTransit = useCallback(() => {
    sounds.whoosh?.();
    sounds.warp?.();
    setViewMode('telescope');
    setTPhase(0);
    setPlaying(true);
  }, []);

  const selectEvent = useCallback(
    (ev) => {
      sounds.click();
      setPlanetId(ev.planetId);
      setSelectedEvent(ev.id);
      setNodeOffset(0);
      setViewMode('telescope');
      setTPhase(0.5);
      setPlaying(false);
      showToast(`گذر ${TRANSIT_PLANETS[ev.planetId].fa} — ${eventJalali(ev)} (${ev.durationFa})`, 'info', 2800);
    },
    [showToast]
  );

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    sounds.whoosh();
    setPhase('playing');
    showToast('آزمایشگاه گذر باز شد — فاصله از گره را جابه‌جا کن و ببین گذر چه زمانی رخ می‌دهد', 'info', 2600);
  }, [showToast]);

  const quizQuestions = useMemo(() => TRANSIT_QUIZ, []);
  const typeInfo =
    geom.type === 'full'
      ? { fa: 'گذر کامل رخ می‌دهد', color: '#4fe0a8', desc: 'سیاره به‌طور کامل از مقابل قرص خورشید می‌گذرد و نقطهٔ سیاه آن با فاصله از لبه وارد و خارج می‌شود.' }
      : geom.type === 'partial'
        ? { fa: 'گذر مماسی (جزئی) رخ می‌دهد', color: '#ffd166', desc: 'سیاره فقط لبهٔ قرص خورشید را می‌خراشد و کامل وارد قرص نمی‌شود؛ چنین گذری بسیار کم‌رخداد است.' }
        : { fa: 'گذر رخ نمی‌دهد', color: '#ff8f9b', desc: 'لحظهٔ مقارنهٔ داخلی از گرهٔ مداری دور است؛ سیاره از بالا یا پایین قرص خورشید می‌گذرد.' };

  return (
    <div className="app-root lab-root transit-root">
      <TopBar
        title="گذر عطارد و ناهید"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نمای سه‌بعدی" onClick={() => { sounds.click(); apiRef.current?.resetView(); }} className="hide-xs">
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="چالش گذر" onClick={() => { sounds.click(); setPlaying(false); setQuizOpen(true); }}>
              <ListChecks size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setPlaying(false); setHelpOpen(true); }}>
              <BookOpen size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Orbit size={13} />} value={planet.fa} />
            <StatChip tone={geom.transit ? 'ok' : 'bad'} icon={<Sun size={13} />} value={geom.transit ? (geom.type === 'full' ? 'گذر کامل' : 'گذر جزئی') : 'بدون گذر'} />
            {geom.transit && <StatChip tone="cyan" icon={<Clock size={13} />} value={contact.fa.length > 28 ? `${contact.fa.slice(0, 28)}…` : contact.fa} />}
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="آزمایشگاه گذر از مقابل خورشید">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Sun size={18} />
                آزمایشگاه گذر {planet.fa}
              </h2>
              <div className="transit-barseg">
                <div className="lab-seg" role="group" aria-label="نمای صحنه">
                  <button
                    type="button"
                    className={`lab-seg__btn ${viewMode === 'orbit' ? 'is-active' : ''}`}
                    onClick={() => { sounds.modeSwitch?.(); setViewMode('orbit'); }}
                    aria-pressed={viewMode === 'orbit'}
                  >
                    <Orbit size={13} /> نمای مداری
                  </button>
                  <button
                    type="button"
                    className={`lab-seg__btn ${viewMode === 'telescope' ? 'is-active' : ''}`}
                    onClick={() => { sounds.modeSwitch?.(); setViewMode('telescope'); }}
                    aria-pressed={viewMode === 'telescope'}
                  >
                    <Sun size={13} /> نمای تلسکوپی
                  </button>
                </div>
              </div>
            </div>

            <div className="lab-canvas-wrap transit-stage">
              <div className="transit-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن صحنهٔ سه‌بعدی گذر، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال چیدن مدارهای عطارد و ناهید…</span>
                  </div>
                )}
              </div>
              {!geom.transit && viewMode === 'telescope' && (
                <div className="transit-no-badge">
                  <ShieldAlert size={13} /> گذر رخ نمی‌دهد: سیاره از {geom.signedB > 0 ? 'بالای' : 'پایین'} قرص خورشید می‌گذرد
                </div>
              )}
              {geom.transit && viewMode === 'telescope' && (
                <div className={`transit-contact-badge ${geom.type === 'full' ? 'is-full' : 'is-partial'}`}>
                  {contact.fa}
                </div>
              )}
              <div className="tr-planet-toggles" role="radiogroup" aria-label="فعال‌کردن سیاره">
                {PLANET_ORDER.map((id) => {
                  const p = TRANSIT_PLANETS[id];
                  const on = planetId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={`tr-planet-toggle ${on ? 'is-on' : ''}`}
                      style={{ '--pc': p.color }}
                      onClick={() => handlePlanet(id)}
                      title={on ? `${p.fa} فعال است` : `فعال‌کردن ${p.fa}`}
                    >
                      <span className="tr-planet-toggle__dot" aria-hidden="true" />
                      <span className="tr-planet-toggle__name">{p.fa}</span>
                      <span className="tr-planet-toggle__state">{on ? 'فعال' : 'خاموش'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="lab-overlay-badge transit-view-badge">
                {viewMode === 'orbit' ? <Orbit size={12} /> : <Sun size={12} />}
                {viewMode === 'orbit' ? `نمای سه‌بعدی — مدار واقعی ${planet.fa} دور خورشید` : 'نمای تلسکوپی از زمین — عبور سیاره از مقابل خورشید'}
              </div>
            </div>

            <div className="lab-controls transit-controls">
              <label className="lab-field transit-node-field">
                <Orbit size={13} />
                <span>فاصلهٔ مقارنه از گرهٔ مداری</span>
                <input
                  className="range lab-range"
                  type="range"
                  min="0"
                  max="15"
                  step="0.1"
                  value={nodeOffset}
                  onChange={(e) => setNodeOffset(parseFloat(e.target.value))}
                  aria-label="فاصلهٔ لحظهٔ مقارنهٔ داخلی از گرهٔ مداری (درجه)"
                />
                <b className="transit-node-val">{toFa(nodeOffset.toFixed(1))}°</b>
              </label>
              <div className="transit-quick">
                <button type="button" className="lab-btn" onClick={() => { sounds.click(); setNodeOffset(0); }}>روی گره (۰°)</button>
                <button type="button" className="lab-btn" onClick={() => { sounds.click(); setNodeOffset(5); }}>دور از گره (۵°)</button>
                <button type="button" className="lab-btn" onClick={() => { sounds.click(); setNodeOffset(10); }}>خیلی دور (۱۰°)</button>
              </div>
              <div className="transit-play">
                <button
                  type="button"
                  className="lab-btn lab-btn--gold"
                  onClick={() => {
                    if (playing) { sounds.click(); setPlaying(false); }
                    else if (geom.transit) runTransit();
                    else showToast('در این حالت گذر رخ نمی‌دهد؛ فاصله از گره را کم کن', 'info', 2200);
                  }}
                >
                  {playing ? <Pause size={13} /> : <Play size={13} />}
                  {playing ? 'توقف' : 'پخش گذر'}
                </button>
                <button
                  type="button"
                  className="lab-btn lab-btn--ghost"
                  onClick={() => { sounds.click(); setPlaying(false); setTPhase(0.5); }}
                  aria-label="بازنشانی به میانهٔ گذر"
                >
                  <RotateCcw size={13} />
                  میانه
                </button>
              </div>
              <label className="lab-field transit-phase-field">
                <span>پیشرفت گذر</span>
                <input
                  className="range lab-range"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={Math.round(tPhase * 100)}
                  onChange={(e) => { setPlaying(false); setTPhase(parseFloat(e.target.value) / 100); }}
                  aria-label="پیشرفت گذر از ۰ تا ۱۰۰ درصد"
                  disabled={!geom.transit}
                />
                <b className="transit-node-val">{toFa(Math.round(tPhase * 100))}٪</b>
              </label>
            </div>
          </section>

          <aside className="lab-side transit-side" aria-label="اطلاعات گذر">
            <div className="transit-verdict" style={{ '--vc': typeInfo.color }}>
              <div className="transit-verdict__head">
                <span className="transit-verdict__dot" />
                <h3 style={{ color: typeInfo.color }}>{typeInfo.fa}</h3>
              </div>
              <p>{typeInfo.desc}</p>
            </div>

            <button
              type="button"
              className="transit-side-toggle"
              aria-expanded={infoOpen}
              onClick={() => { sounds.click(); setInfoOpen((v) => !v); }}
            >
              {infoOpen ? 'بستن اطلاعات' : 'اطلاعات کامل علمی'}
              {infoOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            <div className={`transit-more ${infoOpen ? 'is-open' : ''}`}>
            <div className="lab-grid">
              <div className="lab-stat">
                <span>فاصلهٔ زاویه‌ای از مرکز خورشید</span>
                <b>{toFa(geom.impactDeg.toFixed(3))}°</b>
              </div>
              <div className={`lab-stat ${geom.transit ? 'ok' : 'bad'}`}>
                <span>فاصله بر حسب شعاع خورشید (b)</span>
                <b>{toFa(geom.bSolar.toFixed(2))} × R☉</b>
              </div>
              <div className="lab-stat gold">
                <span>بیشترین فاصله از گره برای گذر {planet.fa}</span>
                <b>≈ {toFa(geom.maxOffsetForTransitDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat cyan">
                <span>کجی مدار نسبت به مدار زمین</span>
                <b>{toFa(planet.inclinationDeg)}°</b>
              </div>
              <div className="lab-stat">
                <span>قطر ظاهری سیاره هنگام گذر</span>
                <b>≈ {toFa(planet.angularDiameterArcsec)} ثانیهٔ قوس</b>
              </div>
              <div className="lab-stat">
                <span>نسبت قطر سیاره به خورشید</span>
                <b>≈ ۱/{toFa(Math.round(1 / planet.angularRatio))}</b>
              </div>
              <div className="lab-stat">
                <span>سرعت مداری</span>
                <b>{toFa(planet.speedKmS)} کیلومتر بر ثانیه</b>
              </div>
              <div className="lab-stat">
                <span>مدت معمول گذر</span>
                <b>{planet.typicalFa}</b>
              </div>
            </div>

            <div className="lab-note">
              <b>چرا گذر کم‌تکرار است؟</b> {planet.frequencyFa}. مدار {planet.fa} {toFa(planet.inclinationDeg)} درجه با مدار زمین
              زاویه دارد؛ پس مقارنهٔ داخلی فقط وقتی گذر می‌سازد که در بازهٔ ≈ ±{toFa(geom.maxOffsetForTransitDeg.toFixed(1))} درجه‌ای
              گرهٔ مداری رخ دهد.
            </div>

            <div>
              <span className="lab-kicker"><CalendarDays size={12} /> گذرهای واقعی {planet.fa} (تاریخ شمسی)</span>
              <div className="transit-events" role="list">
                {TRANSIT_EVENTS[planetId]
                  .slice()
                  .sort((a, b) => a.gy - b.gy)
                  .map((ev) => {
                    const active = selectedEvent === ev.id;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        role="listitem"
                        className={`transit-event ${active ? 'is-active' : ''}`}
                        onClick={() => selectEvent({ ...ev, planetId })}
                        aria-pressed={active}
                      >
                        <span className="transit-event__date">
                          <b>{eventJalali(ev)}</b>
                          <small>{ev.durationFa}</small>
                        </span>
                        <span className="transit-event__note">{ev.note}</span>
                      </button>
                    );
                  })}
              </div>
            </div>

            <ul className="lab-facts">
              {TRANSIT_FACTS.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>
            <div className="lab-note transit-safety">
              <ShieldAlert size={13} /> <b>ایمنی رصد:</b> هرگز با چشم غیرمسلح یا عینک آفتابی معمولی به خورشید نگاه نکن؛ فقط از
              فیلتر استاندارد خورشیدی، عینک مخصوص گرفتگی یا تصویرسازی سوراخ‌سنجی استفاده کن.
            </div>
            </div>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <TransitStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <TransitHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش گذر عطارد و ناهید" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش گذر عطارد و ناهید</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ گذرها، گره‌های مداری، اندازهٔ ظاهری و تاریخ گذرهای واقعی را بسنج.</p>
          <MiniQuiz gameId="transit" mode="default" questions={quizQuestions} title="چالش گذر" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
