// بخش «مدل واقعی منظومه شمسی»:
// خورشید در فضای میان‌ستاره‌ای در حرکت است؛ سیاره‌ها هم دور آن می‌چرخند، هم به دور خود
// می‌چرخند و هم همراه آن پیش می‌روند و ردّ مارپیچ‌شان در فضا دیده می‌شود.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  EyeOff,
  Info,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { createRealSolarSystemScene } from './realSolarSystemScene.js';
import {
  BODY_BY_ID,
  REAL_MODEL,
  REAL_PLANETS,
  REAL_PLANET_BY_ID,
  realOrbitPeriodSeconds,
} from './solarData.js';
import { sounds } from '../../engine/audio.js';
import { toFa, toFaInt } from '../../utils/format.js';
import { Modal } from '../../components/ui.jsx';

const SPEEDS = [
  { v: 0.5, label: '۰٫۵×' },
  { v: 1, label: '۱×' },
  { v: 2, label: '۲×' },
  { v: 4, label: '۴×' },
];

function formatPeriod(days) {
  if (days < 700) return `${toFaInt(days)} روز زمینی`;
  return `${toFa((days / 365.25).toFixed(1))} سال زمینی`;
}

function formatRotation(p) {
  const base =
    p.rotationHours < 48
      ? `${toFa(p.rotationHours.toFixed(1))} ساعت`
      : `${toFa((p.rotationHours / 24).toFixed(1))} روز زمینی`;
  return p.retrograde ? `${base} (برعکس)` : base;
}

function bodyRows(id) {
  if (id === 'sun') {
    return [
      ['سرعت دور مرکز کهکشان', '≈ ۲۳۰ کیلومتر بر ثانیه'],
      ['یک دور کامل کهکشانی', '≈ ۲۳۰ میلیون سال'],
      ['حرکت نسبت به ستاره‌های همسایه', '≈ ۲۰ کیلومتر بر ثانیه، به سوی صورت فلکی هرکول'],
      ['مسیر در این صحنه', 'حرکت خورشید نمایشی است'],
    ];
  }
  const rp = REAL_PLANET_BY_ID[id];
  if (!rp) return [];
  return [
    ['دورهٔ گردش دور خورشید', formatPeriod(rp.periodDays)],
    ['سرعت مداری واقعی', `${toFa(rp.orbitalSpeedKms)} کیلومتر بر ثانیه`],
    ['خروج از مرکز مدار (بیضی)', toFa(rp.eccentricity.toFixed(3))],
    ['چرخش به دور خود', formatRotation(rp)],
    ['کجی محور', `${toFa(rp.tiltDeg)} درجه`],
    ['گردش در این صحنه', `${toFa(realOrbitPeriodSeconds(id).toFixed(1))} ثانیه (فشرده)`],
  ];
}

function RealFactsModal({ onClose }) {
  return (
    <Modal label="دربارهٔ مدل واقعی منظومه شمسی" onClose={onClose} wide className="solar-modal">
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">مدل واقعی منظومه شمسی</h2>
      <p className="modal-sub">
        خورشید در دل کهکشان ساکن نیست: منظومهٔ شمسی با سرعت زیاد در فضا پیش می‌رود و سیاره‌ها در همان حال
        دور خورشید می‌چرخند. این بخش همان حرکت را به‌صورت سه‌بعدی نشان می‌دهد.
      </p>
      <ul className="real-facts">
        {REAL_MODEL.facts.map((f) => (
          <li key={f.title}>
            <strong>{f.title}</strong>
            <span>{f.text}</span>
          </li>
        ))}
      </ul>
      <p className="solar-credit">
        برای خوانایی، اندازه‌ها، فاصله‌ها، دوره‌های مداری و سرعت حرکت خورشید در صحنه فشرده یا نمایشی شده‌اند؛
        سرعت‌های واقعی مداری هر سیاره در کارت آن آمده است. مدل آموزشی ساکن (کاوش آزاد و چالش) همچنان در دسترس است.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

export default function RealSolarModel() {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const focusRef = useRef(null);
  const pickRef = useRef(null);

  const [api, setApi] = useState(null);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [webglError, setWebglError] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showOrbits, setShowOrbits] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [focusId, setFocusId] = useState(null);
  const [factsOpen, setFactsOpen] = useState(false);
  focusRef.current = focusId;

  const applyFocus = useCallback((id, { silent = false } = {}) => {
    const next = id && (id === 'sun' || REAL_PLANET_BY_ID[id]) ? id : null;
    if (!silent) {
      if (next) sounds.select();
      else sounds.panelClose();
    }
    setFocusId(next);
    apiRef.current?.setFocus(next);
  }, []);

  pickRef.current = (id) => {
    if (!id && !focusRef.current) return;
    if (id && id === focusRef.current) return;
    applyFocus(id, { silent: true });
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    let cancelled = false;
    setReady(false);
    setProgress(0);
    setWebglError(false);
    try {
      sceneApi = createRealSolarSystemScene(container, {
        onProgress: (p) => {
          if (!cancelled) setProgress(p);
        },
        onReady: () => {
          if (!cancelled) setReady(true);
        },
        onPickBody: (id) => pickRef.current && pickRef.current(id),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__realSolarApi = sceneApi;
    setApi(sceneApi);
    return () => {
      cancelled = true;
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__realSolarApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, []);

  /* ---------- هم‌گام‌سازی کنترل‌ها با صحنه ---------- */
  useEffect(() => {
    if (api) api.setPaused(paused);
  }, [api, paused]);
  useEffect(() => {
    if (api) api.setSpeed(speed);
  }, [api, speed]);
  useEffect(() => {
    if (api) api.setShowOrbits(showOrbits);
  }, [api, showOrbits]);
  useEffect(() => {
    if (api) api.setShowTrails(showTrails);
  }, [api, showTrails]);

  const togglePaused = useCallback(() => {
    sounds.click();
    setPaused((v) => !v);
  }, []);
  const changeSpeed = useCallback((v) => {
    sounds.click();
    setSpeed(v);
  }, []);
  const toggleOrbits = useCallback(() => {
    sounds.click();
    setShowOrbits((v) => !v);
  }, []);
  const toggleTrails = useCallback(() => {
    sounds.click();
    setShowTrails((v) => !v);
  }, []);
  const resetView = useCallback(() => {
    sounds.click();
    setFocusId(null);
    apiRef.current?.resetView();
  }, []);

  const focusData = useMemo(() => {
    if (!focusId) return null;
    const b = BODY_BY_ID[focusId];
    if (!b) return null;
    return {
      id: focusId,
      fa: b.fa,
      en: b.en,
      type: b.type,
      color: b.color,
      fact: b.fact,
      rows: bodyRows(focusId),
    };
  }, [focusId]);

  const chipBodies = useMemo(
    () => [
      { id: 'sun', fa: BODY_BY_ID.sun.fa, color: BODY_BY_ID.sun.color },
      ...REAL_PLANETS.map((p) => ({ id: p.id, fa: BODY_BY_ID[p.id].fa, color: BODY_BY_ID[p.id].color })),
    ],
    []
  );

  return (
    <section className="real-model" aria-label="مدل واقعی منظومه شمسی">
      <div className="real-container" ref={containerRef} />

      {webglError && (
        <div className="scene-fallback">
          <div>
            <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
            <p>برای دیدن مدل واقعی منظومه شمسی، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
          </div>
        </div>
      )}
      {!ready && !webglError && (
        <div className="z-scene-loading s-loader" role="status" aria-live="polite">
          <span className="s-loader__title">در حال چیدن مدل واقعی منظومه شمسی…</span>
          <div className="s-loader__bar" aria-hidden="true">
            <i style={{ width: `${Math.round(Math.max(0.05, progress) * 100)}%` }} />
          </div>
          <span className="s-loader__pct">{toFa(Math.round(progress * 100))}٪</span>
        </div>
      )}

      <div className="real-top">
        <div className="real-title">
          <span className="real-title__icon"><Orbit size={17} /></span>
          <div className="real-title__text">
            <h2>مدل واقعی منظومه شمسی</h2>
            <p>
              خورشید در فضا پیش می‌رود؛ سیاره‌ها هم دور آن می‌چرخند و هم همراه آن می‌آیند.
              <span className="real-badge">اندازه‌ها و فاصله‌ها نمایشی</span>
            </p>
          </div>
        </div>

        <div className="real-controls" role="group" aria-label="کنترل‌های مدل واقعی">
          <button
            type="button"
            className="real-btn real-btn--play"
            onClick={togglePaused}
            aria-pressed={paused}
            title={paused ? 'پخش حرکت' : 'توقف حرکت'}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            <span className="real-btn__lbl">{paused ? 'پخش' : 'توقف'}</span>
          </button>
          <div className="real-speed" role="group" aria-label="سرعت نمایش">
            {SPEEDS.map((s) => (
              <button
                key={s.v}
                type="button"
                className={`real-speed__btn ${speed === s.v ? 'active' : ''}`}
                aria-pressed={speed === s.v}
                onClick={() => changeSpeed(s.v)}
                title={`سرعت نمایش ${s.label}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`real-toggle ${showOrbits ? 'is-on' : ''}`}
            aria-pressed={showOrbits}
            onClick={toggleOrbits}
            title={showOrbits ? 'پنهان‌کردن مدارها' : 'نمایش مدارها'}
          >
            {showOrbits ? <Eye size={14} /> : <EyeOff size={14} />}
            <span className="real-btn__lbl">مدارها</span>
          </button>
          <button
            type="button"
            className={`real-toggle ${showTrails ? 'is-on' : ''}`}
            aria-pressed={showTrails}
            onClick={toggleTrails}
            title={showTrails ? 'پنهان‌کردن ردّ مارپیچ' : 'نمایش ردّ مارپیچ'}
          >
            {showTrails ? <Eye size={14} /> : <EyeOff size={14} />}
            <span className="real-btn__lbl">ردّ مارپیچ</span>
          </button>
          <button
            type="button"
            className="real-btn"
            onClick={() => {
              sounds.click();
              setFactsOpen(true);
            }}
            title="دربارهٔ مدل واقعی منظومه شمسی"
          >
            <Info size={14} />
            <span className="real-btn__lbl">دربارهٔ مدل</span>
          </button>
          <button
            type="button"
            className="real-btn real-btn--icon"
            onClick={resetView}
            title="بازنشانی نما"
            aria-label="بازنشانی نما"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {focusData && (
        <aside className="real-card panel" aria-label={`اطلاعات ${focusData.fa}`}>
          <button type="button" className="real-card__close" onClick={() => applyFocus(null)} aria-label="بستن کارت و بازگشت به نمای کلی" title="بستن">
            <X size={15} />
          </button>
          <header className="real-card__head">
            <span className="s-card__orb" style={{ '--bc': focusData.color }} />
            <div>
              <h3>{focusData.fa}</h3>
              <span className="real-card__sub">{focusData.type} • {focusData.en}</span>
            </div>
          </header>
          <dl className="real-card__rows">
            {focusData.rows.map(([k, v]) => (
              <div key={k} className="real-card__row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="real-card__fact">{focusData.fact}</p>
        </aside>
      )}

      {!focusData && ready && (
        <div className="real-hint">
          <Sparkles size={13} />
          روی هر سیاره بزن تا پروندهٔ واقعی‌اش را ببینی • صحنه را بکش و بچرخان
        </div>
      )}

      <div className="real-chips" role="group" aria-label="رفتن به اجرام منظومه">
        <button
          type="button"
          className={`real-chip real-chip--all ${focusId === null ? 'active' : ''}`}
          onClick={() => applyFocus(null)}
        >
          <Compass size={13} />
          نمای کلی
        </button>
        {chipBodies.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`real-chip ${focusId === c.id ? 'active' : ''}`}
            style={{ '--bc': c.color }}
            onClick={() => applyFocus(c.id)}
          >
            {c.id === 'sun' ? <Sun size={13} /> : <span className="real-chip__dot" />}
            {c.fa}
          </button>
        ))}
      </div>

      {factsOpen && <RealFactsModal onClose={() => setFactsOpen(false)} />}
    </section>
  );
}
