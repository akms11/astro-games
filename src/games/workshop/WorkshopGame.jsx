import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Layers,
  ListChecks,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';
import { WORKSHOP_BODIES, WORKSHOP_BY_ID, WORKSHOP_QUIZ } from './workshopData.js';
import { createWorkshopScene } from './workshopBabylonScene.ts';
import { sounds, setMuted } from '../../engine/audio.js';
import { addDiscovered, getDiscovered, getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   مودال‌ها
============================================================ */
function WorkshopStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی ساختار اجرام منظومه شمسی" hideClose wide>
      <div className="modal-icon"><Wrench size={24} /></div>
      <h2 className="modal-title">ساختار اجرام منظومه شمسی</h2>
      <p className="modal-sub">
        خورشید، ماه و هشت سیارهٔ منظومه را روی میز کارگاه بگذار و از نزدیک بازشان کن! با زدن روی هر لایه از برش
        سه‌بعدی، ساختار درونی‌اش را کشف کن و جو، شرایط سطح و عوارض شگفت‌انگیز هر جسم را بخوان.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Layers size={17} /></span>
          <div><strong>لایه‌به‌لایه تا هسته</strong><small>از تاج خورشیدی و شیدسپهر تا هستهٔ همجوشی؛ از پوسته و گوشته تا هستهٔ جامد زمین و هستهٔ فلزی غول‌های گازی و یخی.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Wind size={17} /></span>
          <div><strong>جو و شرایط کامل</strong><small>ترکیب جو، فشار، دما، گرانش، طول روز و سال و هر چیزی که برای شناختن محیط هر جسم لازم است.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>عوارض و کشف لایه‌ها</strong><small>لکه‌های خورشیدی، المپوس مونس مریخ، لکهٔ سرخ مشتری، حلقه‌های کیوان و شش‌ضلعی قطبی؛ هر لایه‌ای که باز کنی در پیشرفت کشف‌هایت ثبت می‌شود.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Wrench size={18} />
          شروع کاوش
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش کارگاه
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

function WorkshopHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای ساختار اجرام منظومه شمسی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای ساختار اجرام منظومه شمسی</h2>
      <p className="modal-sub">
        ده جسم را می‌توانی انتخاب کنی: خورشید، ماه، عطارد، ناهید، زمین، مریخ، مشتری، کیوان، اورانوس و نپتون. برای هر
        جسم یک برش از کره با لایه‌های رنگی دیده می‌شود.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Layers size={14} /> کاوش لایه‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span>روی نوار بالای صحنه، جسم دلخواه را انتخاب کن.</span></li>
            <li><span>روی هر لایه در برش کره بزن یا از فهرست «لایه‌ها» در کنار صحنه انتخابش کن تا توضیح و نکتهٔ علمی‌اش را بخوانی.</span></li>
            <li><span>ترتیب لایه‌ها از بیرون به درون است. لایه‌ای که انتخاب شود با دورخط طلایی مشخص می‌شود.</span></li>
            <li><span>هر لایهٔ تازه‌ای که باز کنی به «کشف‌های تو» اضافه می‌شود؛ اگر همهٔ لایه‌های یک جسم را کشف کنی پیام تبریک می‌گیری.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Wind size={14} /> زبانه‌های اطلاعات</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>لایه‌ها:</strong> شرح لایهٔ انتخاب‌شده و فهرست همهٔ لایه‌های جسم.</span></li>
            <li><span><strong>جو و شرایط:</strong> ترکیب جو، فشار، دما، گرانش و آمار کلی جسم.</span></li>
            <li><span><strong>عوارض:</strong> پدیده‌ها و عوارض سطحی و داخلی مهم هر جسم.</span></li>
            <li><span>با دکمهٔ «چالش کارگاه» در نوار بالا ۹ پرسش چهارگزینه‌ای را جواب بده و رکورد بگیر.</span></li>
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
const TAB_ITEMS = [
  { id: 'layers', fa: 'لایه‌ها و ساختار', icon: Layers },
  { id: 'conditions', fa: 'جو و شرایط', icon: Wind },
  { id: 'features', fa: 'عوارض', icon: Sparkles },
];

export default function WorkshopGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start');
  const [bodyId, setBodyId] = useState('sun');
  const [selectedLayerId, setSelectedLayerId] = useState('photosphere');
  const [tab, setTab] = useState('layers');
  const [discovered, setDiscovered] = useState(() => new Set(getDiscovered('workshop')));
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const body = WORKSHOP_BY_ID[bodyId] || WORKSHOP_BODIES[0];
  const selectedLayer = body.layers.find((l) => l.id === selectedLayerId) || body.layers[0];
  cbRef.current = {
    onPickLayer: (id) => cbRef.current._pick && cbRef.current._pick(id),
    getSelectedLayer: () => cbRef.current._selectedId,
    selectedLayer: selectedLayerId,
  };
  cbRef.current._selectedId = selectedLayerId;

  /* ---------- ساخت صحنهٔ سه‌بعدی ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let api = null;
    let cancelled = false;
    setSceneReady(false);
    setWebglError(false);
    try {
      api = createWorkshopScene(host, {
        onPickLayer: (id) => cbRef.current.onPickLayer && cbRef.current.onPickLayer(id),
        getSelectedLayer: () => cbRef.current._selectedId,
        onReady: () => {
          if (!cancelled) setSceneReady(true);
        },
        onError: () => {
          if (!cancelled) setWebglError(true);
        },
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__workshopApi = api;
    setSceneApi(api);
    return () => {
      cancelled = true;
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__workshopApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  // هم‌گام‌سازی جسم و لایهٔ انتخابی با صحنه
  useEffect(() => {
    if (!sceneApi) return;
    try {
      sceneApi.setBody(bodyId);
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
    }
  }, [sceneApi, bodyId]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.selectLayer(selectedLayerId);
  }, [sceneApi, selectedLayerId, bodyId]);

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

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    setPhase('playing');
    showToast('کارگاه باز شد — جسمی را انتخاب کن و روی لایه‌های برش بزن', 'info', 2500);
  }, [showToast]);

  const selectBody = useCallback((id) => {
    const b = WORKSHOP_BY_ID[id];
    if (!b) return;
    sounds.bodySwitch();
    setBodyId(id);
    setSelectedLayerId(b.layers[0].id);
    setTab('layers');
  }, []);

  const pickLayer = useCallback(
    (layerId) => {
      if (!body.layers.some((l) => l.id === layerId)) return;
      sounds.layerPick();
      setSelectedLayerId(layerId);
      setTab('layers');
      const key = `${body.id}:${layerId}`;
      setDiscovered((prev) => {
        if (prev.has(key)) return prev;
        addDiscovered('workshop', key);
        const next = new Set(prev);
        next.add(key);
        const allDone = body.layers.every((l) => next.has(`${body.id}:${l.id}`));
        if (allDone) {
          sounds.stageClear();
          showToast(`آفرین! همهٔ لایه‌های ${body.fa} را کشف کردی`, 'success', 2600);
        }
        return next;
      });
    },
    [body, showToast]
  );

  cbRef.current._pick = pickLayer;
  const bodyKeys = useMemo(() => body.layers.map((l) => `${body.id}:${l.id}`), [body]);
  const bodyFound = bodyKeys.filter((k) => discovered.has(k)).length;
  const totalFound = discovered.size;
  const totalLayers = useMemo(() => WORKSHOP_BODIES.reduce((n, b) => n + b.layers.length, 0), []);
  const quizQuestions = useMemo(() => WORKSHOP_QUIZ, []);

  return (
    <div className="app-root lab-root workshop-root">
      <TopBar
        title="ساختار اجرام منظومه شمسی"
        icon={<Wrench size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نمای سه‌بعدی" onClick={() => { sounds.click(); apiRef.current?.resetView(); }} className="hide-xs">
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="چالش کارگاه" onClick={() => { sounds.click(); setQuizOpen(true); }}>
              <ListChecks size={17} />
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
            <StatChip tone="gold" icon={<Sparkles size={13} />} value={body.fa} />
            <StatChip tone="cyan" icon={<Layers size={13} />} label="کشف" value={`${toFa(totalFound)}/${toFa(totalLayers)} لایه`} />
            <StatChip tone="" value={body.type} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="کارگاه بررسی ساختار اجسام منظومه">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Wrench size={18} />
                کارگاه {body.fa}
              </h2>
              <span className="workshop-badge">{body.type}</span>
            </div>

            <div className="workshop-shelf" role="group" aria-label="انتخاب جسم آسمانی">
              {WORKSHOP_BODIES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`workshop-body ${bodyId === b.id ? 'is-active' : ''}`}
                  style={{ '--bc': b.color, '--bc2': b.color2 }}
                  onClick={() => selectBody(b.id)}
                  aria-pressed={bodyId === b.id}
                >
                  <span className="workshop-body__orb" />
                  {b.fa}
                </button>
              ))}
            </div>

            <div className="lab-canvas-wrap workshop-stage">
              <div className="workshop-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن برش سه‌بعدی اجرام منظومه، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال آماده‌سازی کارگاه سه‌بعدی…</span>
                  </div>
                )}
              </div>
              <div className="lab-overlay-badge workshop-body-badge">
                <span>{body.fa}</span>
                <b>{body.en}</b>
              </div>
              <div className="lab-overlay-badge workshop-progress-badge">
                <Layers size={12} />
                لایه‌های کشف‌شده: <b>{toFa(bodyFound)} از {toFa(body.layers.length)}</b>
              </div>
            </div>

            <div className="lab-controls workshop-controls">
              <div className="workshop-tabs" role="tablist" aria-label="بخش‌های اطلاعات">
                {TAB_ITEMS.map((tb) => {
                  const Ic = tb.icon;
                  return (
                    <button
                      key={tb.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === tb.id}
                      className={`workshop-tab ${tab === tb.id ? 'is-active' : ''}`}
                      onClick={() => { sounds.click(); setTab(tb.id); }}
                    >
                      <Ic size={13} />
                      {tb.fa}
                    </button>
                  );
                })}
              </div>
              <span className="workshop-tip"><Sparkles size={12} /> روی لایه‌های برش‌خورده بزن</span>
            </div>
          </section>

          <aside className="lab-side workshop-side" aria-label="اطلاعات جسم و لایه‌ها">
            <div className="workshop-head">
              <span className="workshop-head__orb" style={{ '--bc': body.color, '--bc2': body.color2 }} aria-hidden="true" />
              <div>
                <h3 style={{ color: body.color }}>{body.fa} <small>{body.en}</small></h3>
                <span className="workshop-tagline">{body.tagline}</span>
              </div>
            </div>
            <p>{body.summary}</p>

            {tab === 'layers' && (
              <>
                <div className={`workshop-layer-card ${selectedLayer.id === selectedLayerId ? 'is-active' : ''}`} style={{ '--lc': selectedLayer.color }}>
                  <div className="workshop-layer-card__head">
                    <span className="workshop-layer-card__dot" />
                    <div>
                      <strong>{selectedLayer.fa}</strong>
                      <small>{selectedLayer.en}</small>
                    </div>
                    {discovered.has(`${body.id}:${selectedLayer.id}`) && (
                      <span className="workshop-layer-card__seen"><CheckCircle2 size={12} /> کشف شد</span>
                    )}
                  </div>
                  <p>{selectedLayer.desc}</p>
                  <div className="lab-note gold"><Star size={12} /> {selectedLayer.fact}</div>
                </div>

                <div>
                  <span className="lab-kicker"><Layers size={12} /> لایه‌ها از بیرون به درون</span>
                  <div className="workshop-layers" role="list">
                    {body.layers.map((l, i) => {
                      const active = l.id === selectedLayer.id;
                      const seen = discovered.has(`${body.id}:${l.id}`);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          role="listitem"
                          className={`workshop-layer ${active ? 'is-active' : ''}`}
                          onClick={() => pickLayer(l.id)}
                          aria-pressed={active}
                        >
                          <span className="workshop-layer__num">{toFa(i + 1)}</span>
                          <span className="workshop-layer__swatch" style={{ background: l.color }} />
                          <span className="workshop-layer__name">{l.fa}<small>{l.en}</small></span>
                          {seen ? <CheckCircle2 size={14} className="workshop-layer__check" /> : <span className="workshop-layer__new">جدید</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {tab === 'conditions' && (
              <>
                <div>
                  <span className="lab-kicker"><Wind size={12} /> جو و شرایط محیطی</span>
                  <div className="lab-grid workshop-atmo-grid">
                    {body.atmosphere.map(([k, v]) => (
                      <div key={k} className="lab-stat workshop-atmo-stat">
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="lab-kicker"><Star size={12} /> آمار کلی</span>
                  <div className="lab-grid">
                    {body.stats.map(([k, v]) => (
                      <div key={k} className="lab-stat">
                        <span>{k}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'features' && (
              <>
                <div>
                  <span className="lab-kicker"><Sparkles size={12} /> عوارض و پدیده‌های مهم</span>
                  <div className="workshop-features">
                    {body.features.map((f) => (
                      <article key={f.fa} className="workshop-feature">
                        <strong>{f.fa}</strong>
                        <p>{f.desc}</p>
                      </article>
                    ))}
                  </div>
                </div>
                <ul className="lab-facts">
                  {body.facts.map((f) => (
                    <li key={f}><Star size={11} /> <span>{f}</span></li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <WorkshopStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <WorkshopHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش ساختار اجرام منظومه شمسی" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش ساختار اجرام منظومه شمسی</h2>
          <p className="modal-sub">دانسته‌هایت دربارهٔ لایه‌ها، جو و عوارض خورشید، ماه و سیارات را بسنج و رکورد بگیر.</p>
          <MiniQuiz gameId="workshop" mode="default" questions={quizQuestions} title="چالش کارگاه" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
