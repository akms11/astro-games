import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Compass,
  Globe2,
  Info,
  Layers,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
  Star,
  Telescope,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { createGeocentricScene } from './geocentricScene.js';
import {
  AXIAL_ROTATIONS,
  GEO_BODIES,
  GEO_BODY_BY_ID,
  GEO_PLANETS,
  GEO_SCIENTISTS,
  ROTATION_BY_ID,
  STANCE_STYLES,
  relativeRotationSpeed,
  rotationDirection,
  rotationDirectionFa,
  rotationRateDegPerHour,
} from './geocentricData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import {
  IconButton,
  Modal,
  StatChip,
  Toast,
  TopBar,
} from '../../components/ui.jsx';

/* ============================================================
   مودال شروع
   ============================================================ */
function GeoStartModal({ onStart, onExit }) {
  return (
    <Modal label="شروع بازی مدل زمین مرکزی" hideClose wide>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">مدل زمین مرکزی</h2>
      <p className="modal-sub">
        نزدیک به ۱۴۰۰ سال، مردم زمین را در مرکز گیتی می‌پنداشتند و برای توضیح حرکت سیارات، هر سیاره را سوار بر
        دو دایرهٔ چرخان تصور می‌کردند: <b>فلک حامل</b> و <b>فلک تدویر</b>. حالا می‌توانی این فلک‌ها را به‌صورت
        سه‌بعدی دور زمین ببینی، مدار هر سیاره را جداگانه یا همه را با هم دنبال کنی و در نمای تازهٔ <b>مقایسهٔ چرخش محوری</b>،
        چرخش هشت سیاره را هم‌زمان روی یک صفحه بسنجی.
      </p>

      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Globe2 size={17} /></span>
          <div><strong>زمین در مرکز</strong><small>در مدل زمین‌مرکزی، زمین بی‌حرکت در مرکز است و خورشید، ماه و سیارات روی دایره‌ها دور آن می‌گردند.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Orbit size={17} /></span>
          <div><strong>فلک حامل و فلک تدویر</strong><small>مرکز سیاره روی دایرهٔ بزرگ (فلک حامل) می‌چرخد و خود سیاره روی دایرهٔ کوچک (فلک تدویر) دور آن می‌گردد.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><RotateCw size={17} /></span>
          <div><strong>چرخش محوری ≠ گردش مداری</strong><small>در نمای دوم، چرخش هر سیاره به دور محور خودش را با جهت، دوره و سرعت نسبی واقعی مقایسه کن؛ این چرخش شبانه‌روز را می‌سازد، نه سال را.</small></div>
        </div>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Compass size={15} />
          <span><strong>چرخاندن صحنه:</strong> صحنه را با ماوس یا انگشت بکش تا عمق فلک‌ها را از زوایای مختلف ببینی؛ با چرخ ماوس یا دو انگشت نزدیک و دور شو.</span>
        </li>
        <li>
          <Play size={15} />
          <span><strong>پخش و سرعت:</strong> حرکت سیاره‌ها را با دکمهٔ پخش تماشا کن، سرعت را کم و زیاد کن و با «رسم دوباره» مسیر یک دور کامل را از نو ببین.</span>
        </li>
        <li>
          <Users size={15} />
          <span><strong>دانشمندان:</strong> در زبانهٔ «دانشمندان» بخوان که چه کسانی از زمین‌مرکزی دفاع کردند، چه کسانی آن را اصلاح کردند و چه کسانی خورشید را به مرکز برگرداندند.</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع کاوش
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
function GeoHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای مدل زمین مرکزی</h2>
      <p className="modal-sub">
        مدل زمین‌مرکزی بطلمیوسی، مدل غالب اخترشناسی تا بیش از هزار سال پس از میلاد بود. این بازی نسخهٔ ساده‌شده و
        آموزشی آن را به‌صورت سه‌بعدی نشان می‌دهد تا ببینی چگونه دو چرخش ساده می‌توانند مسیر پیچیدهٔ سیارات را توضیح دهند.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> اجزای مدل سه‌بعدی</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>زمین:</strong> کرهٔ آبی وسط صحنه، مرکز فرضی عالم در مدل بطلمیوسی است.</span></li>
            <li><span><strong>فلک حامل:</strong> دایرهٔ بزرگ دور زمین؛ مرکز فلک تدویر روی آن می‌چرخد (نقطهٔ طلایی).</span></li>
            <li><span><strong>فلک تدویر:</strong> دایرهٔ کوچک‌تر دور نقطهٔ طلایی که سیاره روی آن می‌چرخد.</span></li>
            <li><span><strong>مسیر درخشان:</strong> مسیری که سیارهٔ انتخاب‌شده در یک دور کامل می‌پیماید؛ خط کم‌رنگ کل مسیر و خط درخشان بخش پیموده‌شده است.</span></li>
            <li><span><strong>نمایش مدارها:</strong> با چیپ «همهٔ مدارها» پنج سیارهٔ کلاسیک و خورشید با فلک‌هایشان هم‌زمان دور زمین دیده می‌شوند؛ با انتخاب هر سیاره فقط مدار، فلک تدویر و مسیر همان سیاره نمایش داده می‌شود تا حلقه‌های رجعتش را راحت‌تر دنبال کنی.</span></li>
            <li><span><strong>مدار خورشید:</strong> خورشید هم مثل بقیه در نوار بالا چیپ جدا دارد؛ با زدن آن فقط فلک حاملِ سادهٔ خورشید (بدون تدویر) نمایش داده می‌شود. خورشید در مدل زمین‌مرکزی فلک تدویر ندارد و روی دایره‌ای دور زمین می‌گردد.</span></li>
            <li><span><strong>انتخاب سیاره:</strong> با انتخاب هر سیاره یا خورشید (از چیپ‌ها یا کلیک روی نامش در صحنه) فقط مدار، فلک و مسیر همان جسم نمایش داده می‌شود و مدار خورشید و بقیهٔ سیارات پنهان می‌مانند؛ برای دیدن همهٔ مدارها دوباره «همهٔ مدارها» را بزن. صحنه را بچرخان تا عمق لایه‌ها را ببینی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><RotateCw size={14} /> مقایسهٔ چرخش محوری</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>چرخش محوری (Spin):</strong> گردش سیاره به دور محور خودش است و <b>شبانه‌روز</b> را می‌سازد. میلهٔ طلایی/نارنجی محور و پیکان دور استوا جهت آن را نشان می‌دهد.</span></li>
            <li><span><strong>گردش مداری (Revolution):</strong> حرکت سیاره به دور خورشید است و <b>سال</b> را می‌سازد؛ در نمای فلک‌ها، فلک حامل نماد این حرکت سالانه است. این دو را با هم اشتباه نگیر!</span></li>
            <li><span><strong>جهت:</strong> پیکان طلایی یعنی چرخش مستقیم (پادساعتگرد از بالای قطب شمال) مانند زمین و مشتری؛ پیکان نارنجی یعنی رجعی (ساعتگرد) مانند ناهید و اورانوس.</span></li>
            <li><span><strong>سرعت نسبی:</strong> سرعت‌های چرخش دقیقاً متناسب با واقعیت‌اند (زمین = ۱). مشتری حدود ۲٫۴ برابر زمین و ناهید حدود ۰٫۰۰۴ برابر زمین است؛ پس عطارد و ناهید در نمایش عمداً بسیار آهسته می‌چرخند.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sparkles size={14} /> چرا سیارات «رجعت» می‌کنند؟</h4>
      <p className="s-help-text">
        در مدل بطلمیوسی، گاهی حرکت سیاره روی فلک تدویر با حرکت مرکز آن روی فلک حامل مخالف می‌شود و سیاره از دید زمینی
        چند هفته «عقب» می‌رود. در مدل خورشیدمرکزی، رجعت خطای دید است: زمینِ تندروتر در مدار درونی‌اش از کنار سیارات
        بیرونی می‌گذرد. بطلمیوس برای دقیق‌ترشدن مدل، از فلک حامل خارج از مرکز و «نقطهٔ معدل» هم استفاده کرد؛ این بازی
        فقط دو جزء اصلی را ساده و روان نشان می‌دهد.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   برچسب‌های شناور روی صحنه
   ============================================================ */
function GeoOverlay({ api, subscribeView, mode, planetId, rotationPlanetId, onPickPlanet, onPickRotation }) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  const labels = api.getLabels();
  if (mode === 'model') {
    return (
      <div className="scene-overlay geo-overlay">
        {labels.map((l) =>
          l.id === 'earth' ? (
            <div key="earth" className="geo-label geo-label--earth" style={{ left: l.x, top: l.y }}>
              زمین
            </div>
          ) : (
            <button
              key={l.id}
              type="button"
              className={`geo-label geo-label--planet ${planetId === l.id ? 'is-active' : ''}`}
              style={{ left: l.x, top: l.y, '--pc': l.color }}
              onClick={() => onPickPlanet(l.id)}
              title={`انتخاب ${l.fa}`}
            >
              <span className="geo-label__dot" />
              {l.fa}
            </button>
          )
        )}
      </div>
    );
  }
  return (
    <div className="scene-overlay geo-overlay geo-overlay--rot">
      {labels.map((l) => {
        if (!l.visible) return null;
        const p = ROTATION_BY_ID[l.id];
        if (!p) return null;
        const sel = rotationPlanetId === l.id;
        const dir = l.direction || rotationDirection(p);
        const retro = dir === 'retrograde';
        const rel = l.rel !== undefined ? l.rel : relativeRotationSpeed(p);
        return (
          <button
            key={l.id}
            type="button"
            className={`geo-rot-label geo-rot-label--${l.placement || 'below'} ${sel ? 'is-active' : ''} ${retro ? 'is-retro' : ''}`}
            style={{ left: l.x, top: l.y, '--pc': l.color }}
            onClick={() => onPickRotation(l.id)}
            title={`${l.fa} — ${rotationDirectionFa(p)}`}
          >
            <span className="geo-rot-label__name">
              <i />
              {l.fa}
              {retro ? <RotateCcw size={11} /> : <RotateCw size={11} />}
            </span>
            <small>{p.periodFa}</small>
            <span className="geo-rot-label__rel">×{toFa(rel < 0.1 ? rel.toFixed(3) : rel.toFixed(2))} زمین</span>
          </button>
        );
      })}
    </div>
  );
}

/* ============================================================
   بازی اصلی
   ============================================================ */
export default function GeocentricGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});
  const viewListenersRef = useRef(new Set());

  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const [phase, setPhase] = useState('start'); // start | playing
  const [mode, setMode] = useState('model'); // model | rotation
  const [planetId, setPlanetId] = useState('mars');
  const [orbitFocus, setOrbitFocus] = useState('all'); // all | planet id
  const [rotationPlanetId, setRotationPlanetId] = useState('earth');
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState('planet');
  const [retro, setRetro] = useState(false);
  const [progress, setProgress] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);

  const planet = GEO_BODY_BY_ID[planetId] || GEO_PLANETS[0];
  const rotationPlanet = ROTATION_BY_ID[rotationPlanetId] || AXIAL_ROTATIONS[0];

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
    },
    []
  );

  const emitView = useCallback(() => {
    viewListenersRef.current.forEach((fn) => fn());
  }, []);
  const subscribeView = useCallback((fn) => {
    viewListenersRef.current.add(fn);
    return () => viewListenersRef.current.delete(fn);
  }, []);
  cbRef.current = {
    onViewChange: () => emitView(),
    onTick: (d) => {
      setRetro((r) => (r === d.retrograde ? r : d.retrograde));
      setProgress((p) => (Math.abs(p - d.progress) < 0.015 ? p : d.progress));
    },
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let api = null;
    try {
      api = createGeocentricScene(host, {
        onViewChange: () => cbRef.current.onViewChange && cbRef.current.onViewChange(),
        onTick: (d) => cbRef.current.onTick && cbRef.current.onTick(d),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__geoApi = api;
    setSceneApi(api);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__geoApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  /* ---------- هم‌گام‌سازی صحنه با وضعیت ---------- */
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setMode(mode);
  }, [sceneApi, mode]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setPlanet(planetId);
  }, [sceneApi, planetId]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setOrbitFocus(orbitFocus);
  }, [sceneApi, orbitFocus]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setRotationPlanet(rotationPlanetId);
  }, [sceneApi, rotationPlanetId]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setRunning(phase === 'playing' && running);
  }, [sceneApi, phase, running]);
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setSpeed(speed);
  }, [sceneApi, speed]);

  /* ---------- کنترل‌ها ---------- */
  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('temple', { volume: 0.85 });
    setPhase('playing');
    setRunning(true);
    setProgress(0);
    showToast('مدل زمین مرکزی آغاز شد — صحنه را بچرخان و مسیر سیاره را ببین', 'info', 2600);
  }, [showToast]);

  const handlePlanet = useCallback(
    (id, opts = {}) => {
      // انتخاب هر سیاره (یا خورشید) همیشه فقط مدار همان جسم را نشان می‌دهد؛
      // در این حالت مدار خورشید و بقیهٔ سیارات پنهان می‌مانند. «همهٔ مدارها» همه را برمی‌گرداند.
      const nextFocus = id;
      const focusChanged = nextFocus !== orbitFocus;
      const planetChanged = id !== planetId;
      if (!focusChanged && !planetChanged) return;
      sounds.click();
      if (focusChanged) setOrbitFocus(nextFocus);
      if (planetChanged) {
        setPlanetId(id);
        setProgress(0);
        setRetro(false);
        if (!running) setRunning(true);
      }
    },
    [planetId, orbitFocus, running]
  );

  const handleOrbitAll = useCallback(() => {
    if (orbitFocus === 'all') return;
    sounds.click();
    setOrbitFocus('all');
  }, [orbitFocus]);

  const handleRotationPlanet = useCallback((id) => {
    sounds.click();
    setRotationPlanetId(id);
  }, []);

  const handleMode = useCallback(
    (next) => {
      if (next === mode) return;
      sounds.click();
      apiRef.current?.setMode(next);
      setMode(next);
      if (next === 'model') {
        setRetro(false);
      } else {
        setRunning(true);
      }
      showToast(
        next === 'rotation'
          ? 'مقایسهٔ چرخش محوری — پیکان‌ها جهت و نسبت سرعت‌ها را نشان می‌دهند'
          : 'مدل زمین مرکزی — سیاره‌ای را انتخاب کن',
        'info',
        2500
      );
    },
    [mode, showToast]
  );

  const handlePause = useCallback(() => {
    sounds.click();
    setRunning((r) => !r);
  }, []);

  // رسم دوباره: صفرکردن شمارندهٔ مسیر/چرخش در صحنه
  const bumpReplay = useCallback(() => {
    sounds.click();
    setRunning(true);
    if (mode === 'model') {
      setProgress(0);
      setRetro(false);
    }
    apiRef.current?.replay();
  }, [mode]);

  const handleResetView = useCallback(() => {
    sounds.click();
    apiRef.current?.resetView();
  }, []);

  const ratioR = useMemo(() => (planet.epicycleR / planet.deferentR).toFixed(2), [planet]);

  const planetTab = (
    <div className="geo-info">
      <div className="geo-info__head">
        <span className="geo-orb" style={{ '--pc': planet.color, '--pa': planet.accent }} aria-hidden="true" />
        <div>
          <h3 style={{ color: planet.color }}>{planet.fa}</h3>
          <div className="geo-info__sub">
            <span>{planet.en}</span>
            <span className="dot-sep" />
            <span>مدل زمین‌مرکزی</span>
          </div>
        </div>
        <span className="geo-badge">{planet.isSun ? 'فلک حامل ساده' : 'فلک حامل + تدویر'}</span>
      </div>
      <p className="geo-info__summary">{planet.summary}</p>

      <div className="geo-grid">
        <div className="geo-cell">
          <span>فلک حامل (دور بطلمیوسی)</span>
          <b>{planet.periodFa}</b>
        </div>
        <div className="geo-cell">
          <span>{planet.isSun ? 'سال خورشیدی (دور واقعی زمین)' : 'دور واقعی به دور خورشید'}</span>
          <b>{planet.realPeriod}</b>
        </div>
        <div className="geo-cell">
          <span>دورهٔ همنشینی (سینودیک)</span>
          <b>{planet.synodic}</b>
        </div>
        <div className="geo-cell">
          <span>نسبت شعاع تدویر به حامل</span>
          <b>{planet.isSun ? 'ندارد (بدون تدویر)' : toFa(ratioR)}</b>
        </div>
        <div className="geo-cell">
          <span>حلقه‌های رجعت در یک دور</span>
          <b>{planet.isSun ? 'بدون رجعت' : `${toFa(planet.loops)} حلقه`}</b>
        </div>
        <div className="geo-cell">
          <span>مدل امروز</span>
          <b>{planet.isSun ? 'خورشید در مرکز منظومه' : 'مدار بیضوی دور خورشید'}</b>
        </div>
      </div>

      <div className="geo-facts">
        <h4><Sparkles size={13} /> نکته‌های علمی</h4>
        <ul>
          {planet.facts.map((f) => (
            <li key={f}><Star size={11} /> <span>{f}</span></li>
          ))}
        </ul>
      </div>

      <div className="geo-note">
        <Info size={14} />
        <p>
          این صحنه نسخهٔ ساده‌شده و سه‌بعدی مدل بطلمیوسی است: فلک حامل و فلک تدویر با نسبت‌های نمایشی انتخاب شده‌اند تا شکل
          حلقه‌های رجعت به‌روشنی دیده شود و پنج سیارهٔ کلاسیک همراه خورشید هم‌زمان دور زمین دیده شوند. خورشید مانند مدل
          بطلمیوسی فقط یک فلک حامل ساده دارد. بطلمیوس در «المجسطی» برای تطبیق دقیق‌تر با رصدها از فلک حامل خارج از مرکز و
          نقطهٔ معدل هم بهره می‌گرفت.
        </p>
      </div>
      <button type="button" className="btn btn-ghost btn-sm geo-torot" onClick={() => handleMode('rotation')}>
        <RotateCw size={14} />
        دیدن مقایسهٔ چرخش محوری سیارات
      </button>
    </div>
  );

  const scientistsTab = (
    <div className="geo-scientists">
      <p className="geo-scientists__intro">
        از فیلسوفان یونان باستان تا اخترشناسان ایرانی و اروپایی دوران رنسانس، هر کدام جایگاهی در برابر مدل زمین‌مرکزی
        یا خورشیدمرکزی داشتند. {toFa(GEO_SCIENTISTS.length)} دانشمند را در این فهرست بشناس.
      </p>
      <div className="geo-scientist-list">
        {GEO_SCIENTISTS.map((s) => {
          const st = STANCE_STYLES[s.stanceKey] || STANCE_STYLES.geo;
          return (
            <article key={s.id} className="geo-scientist" style={{ '--sc': st.color }}>
              <div className="geo-scientist__head">
                <div>
                  <strong>{s.fa}</strong>
                  <small>{s.en} • {s.years}</small>
                </div>
                <span className="geo-stance">{st.fa}</span>
              </div>
              <p>{s.text}</p>
            </article>
          );
        })}
      </div>
    </div>
  );

  const rotationTab = (
    <div className="geo-rot">
      <div className="geo-rot__intro">
        <h3><RotateCw size={17} /> چرخش محوری، نه گردش مداری</h3>
        <div className="geo-rot__defs">
          <div className="geo-rot__def">
            <span className="geo-rot__deficon gold"><RotateCw size={15} /></span>
            <div>
              <strong>چرخش محوری (Spin)</strong>
              <small>گردش سیاره به دور محور خودش → شبانه‌روز. همین چرخش است که در این صفحه می‌بینی.</small>
            </div>
          </div>
          <div className="geo-rot__def">
            <span className="geo-rot__deficon cyan"><Orbit size={15} /></span>
            <div>
              <strong>گردش مداری (Revolution)</strong>
              <small>حرکت سیاره به دور خورشید → سال. در نمای «فلک‌های بطلمیوسی»، فلک حامل نماد این گردش سالانه است.</small>
            </div>
          </div>
        </div>
        <p className="geo-rot__scale">
          <Info size={13} />
          نسبت سرعت‌های چرخش واقعی است (زمین = ۱)؛ به همین دلیل مشتری و کیوان تند و عطارد و ناهید بسیار آهسته می‌چرخند.
          پیکان <b className="is-direct">طلایی</b> = مستقیم، پیکان <b className="is-retro">نارنجی</b> = رجعی (پسرو).
        </p>
      </div>

      <div className="geo-rot-list" role="list" aria-label="جدول چرخش محوری سیارات">
        {AXIAL_ROTATIONS.map((p) => {
          const sel = p.id === rotationPlanetId;
          const retroDir = rotationDirection(p) === 'retrograde';
          const rel = relativeRotationSpeed(p);
          const rate = rotationRateDegPerHour(p);
          return (
            <button
              key={p.id}
              type="button"
              role="listitem"
              className={`geo-rot-row ${sel ? 'is-active' : ''} ${retroDir ? 'is-retro' : ''}`}
              style={{ '--pc': p.color }}
              onClick={() => handleRotationPlanet(p.id)}
              aria-pressed={sel}
            >
              <span className="geo-rot-row__orb" aria-hidden="true" />
              <span className="geo-rot-row__name">
                <strong>{p.fa}</strong>
                <small>{p.en}</small>
              </span>
              <span className="geo-rot-row__period">
                {p.periodFa}
                <small>{toFa(rate < 0.1 ? rate.toFixed(3) : rate.toFixed(2))}°/ساعت</small>
              </span>
              <span className={`geo-rot-row__dir ${retroDir ? 'is-retro' : ''}`}>
                {retroDir ? <RotateCcw size={12} /> : <RotateCw size={12} />}
                {retroDir ? 'رجعی' : 'مستقیم'}
              </span>
              <span className="geo-rot-row__speed">
                <b>×{toFa(rel < 0.1 ? rel.toFixed(3) : rel.toFixed(2))}</b>
                <i style={{ width: `${Math.max(4, Math.min(100, rel * 42))}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      <article className="geo-rot__fact" style={{ '--pc': rotationPlanet.color }}>
        <div className="geo-rot__facthead">
          <span className="geo-rot-row__orb" style={{ '--pc': rotationPlanet.color }} aria-hidden="true" />
          <div>
            <strong>{rotationPlanet.fa}</strong>
            <small>{rotationPlanet.en} • کجی محور {toFa(rotationPlanet.tiltDeg)}° • {rotationDirectionFa(rotationPlanet)}</small>
          </div>
        </div>
        <p>{rotationPlanet.fact}</p>
      </article>
    </div>
  );

  const topPlanet = mode === 'model' ? planet : rotationPlanet;

  return (
    <div className="app-root geo-root">
      <TopBar
        title="مدل زمین مرکزی"
        icon={<Orbit size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="بازنشانی نما" onClick={handleResetView} className="hide-xs">
              <RotateCcw size={16} />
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
            <span className="chip geo-chip">
              {mode === 'model' ? <><Globe2 size={12} /> مدل زمین‌مرکزی</> : <><Layers size={12} /> چرخش محوری ۸ سیاره</>}
            </span>
            <span className="chip geo-chip" style={{ color: topPlanet.color }}>
              {mode === 'model' ? <Orbit size={12} /> : <RotateCw size={12} />}
              {topPlanet.fa}
            </span>
            {mode === 'model' ? (
              <span className={`chip geo-chip geo-chip--motion ${retro ? 'is-retro' : ''}`}>
                {retro ? 'در این لحظه: حرکت رجعت' : 'در این لحظه: حرکت مستقیم'}
              </span>
            ) : (
              <span className="chip geo-chip">
                <RotateCw size={12} />
                جهت: {rotationDirectionFa(topPlanet)}
              </span>
            )}
          </>
        )}
      </TopBar>

      <div className="geo-stage">
        <div className="geo-bg-stars" aria-hidden="true" />
        <div className="geo-wrap">
          <section className="geo-board panel" aria-label="صحنهٔ سه‌بعدی مدل زمین مرکزی">
            <div className="geo-board__top">
              <div className="geo-modes" role="tablist" aria-label="نمای صحنه">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'model'}
                  className={`geo-modebtn ${mode === 'model' ? 'active' : ''}`}
                  onClick={() => handleMode('model')}
                >
                  <Orbit size={15} />
                  فلک‌های زمین‌مرکزی
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'rotation'}
                  className={`geo-modebtn ${mode === 'rotation' ? 'active' : ''}`}
                  onClick={() => handleMode('rotation')}
                >
                  <RotateCw size={15} />
                  مقایسهٔ چرخش محوری
                </button>
              </div>
              {mode === 'model' && (
                <div className="geo-planets" role="group" aria-label="نمایش مدار سیارات">
                  <button
                    type="button"
                    className={`geo-planet geo-planet--all ${orbitFocus === 'all' ? 'active' : ''}`}
                    aria-pressed={orbitFocus === 'all'}
                    onClick={handleOrbitAll}
                    title="نمایش هم‌زمان مدار همهٔ سیارات و خورشید"
                  >
                    <Layers size={12} />
                    همهٔ مدارها
                  </button>
                  <span className="geo-planets__sep" aria-hidden="true" />
                  {GEO_BODIES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`geo-planet ${orbitFocus === p.id ? 'active' : ''}`}
                      aria-pressed={orbitFocus === p.id}
                      style={{ '--pc': p.color }}
                      onClick={() => handlePlanet(p.id, { solo: true })}
                      title={`نمایش فقط مدار ${p.fa}`}
                    >
                      <span className="geo-planet__dot" />
                      {p.fa}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="geo-canvas-stage">
              <div className="geo-canvas-wrap scene-container geo-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن فلک‌های سه‌بعدی، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال برافراشتن فلک‌ها…</span>
                  </div>
                )}
              </div>
              {sceneApi && (
                <GeoOverlay
                  api={sceneApi}
                  subscribeView={subscribeView}
                  mode={mode}
                  planetId={planetId}
                  rotationPlanetId={rotationPlanetId}
                  onPickPlanet={handlePlanet}
                  onPickRotation={handleRotationPlanet}
                />
              )}
              <div className="scene-vignette geo-vignette" />

              <div className="geo-canvas-badge" style={{ color: mode === 'model' ? planet.color : rotationPlanet.color }}>
                {mode === 'model' ? (
                  <>
                    <Orbit size={13} />
                    <span>
                      {orbitFocus === 'all'
                        ? `${planet.fa} • ${planet.isSun ? 'فلک ساده بدون رجعت' : `${toFa(planet.loops)} حلقه در یک دور`}`
                        : `فقط مدار ${planet.fa} • ${planet.isSun ? 'فلک ساده بدون رجعت' : `${toFa(planet.loops)} حلقه در یک دور`}`}
                    </span>
                  </>
                ) : (
                  <>
                    <RotateCw size={13} />
                    <span>هشت سیاره روی یک صفحه • نسبت سرعت‌ها واقعی</span>
                  </>
                )}
              </div>
              <div className="geo-stage-hint">
                <Compass size={12} />
                <span>کشیدن صحنه = چرخش نما · چرخ ماوس = زوم</span>
              </div>
              {mode === 'model' && (
                <div className="geo-progress" aria-hidden="true">
                  <span style={{ width: `${Math.round(progress * 100)}%`, background: planet.color }} />
                </div>
              )}
            </div>

            <div className="geo-controls">
              <button
                type="button"
                className={`geo-play ${running ? 'is-playing' : ''}`}
                onClick={handlePause}
                disabled={phase !== 'playing'}
                aria-label={running ? 'توقف حرکت' : 'پخش حرکت'}
                title={running ? 'توقف حرکت' : 'پخش حرکت'}
              >
                {running ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <label className="geo-speed">
                <span>سرعت</span>
                <input
                  className="range geo-range"
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={speed}
                  onChange={(e) => setSpeed(parseFloat(e.target.value))}
                  aria-label="ضریب سرعت نمایش"
                />
                <b>×{toFa(speed.toFixed(1))}</b>
              </label>
              <button type="button" className="btn btn-ghost btn-sm geo-replay" onClick={bumpReplay} disabled={phase !== 'playing'}>
                <RotateCcw size={14} />
                {mode === 'model' ? 'رسم دوباره' : 'از نو'}
              </button>
            </div>
          </section>

          <aside className="geo-side panel" aria-label="اطلاعات و دانشمندان">
            {mode === 'model' ? (
              <>
                <div className="geo-tabs" role="tablist" aria-label="بخش اطلاعات">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'planet'}
                    className={`geo-tab ${tab === 'planet' ? 'active' : ''}`}
                    onClick={() => { sounds.click(); setTab('planet'); }}
                  >
                    <Orbit size={15} />
                    سیاره و مدار
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'scientists'}
                    className={`geo-tab ${tab === 'scientists' ? 'active' : ''}`}
                    onClick={() => { sounds.click(); setTab('scientists'); }}
                  >
                    <Users size={15} />
                    دانشمندان ({toFa(GEO_SCIENTISTS.length)})
                  </button>
                </div>
                <div className="geo-side__body">{tab === 'planet' ? planetTab : scientistsTab}</div>
              </>
            ) : (
              <div className="geo-side__body geo-side__body--rot">{rotationTab}</div>
            )}
          </aside>
        </div>
      </div>

      {phase === 'start' && <GeoStartModal onStart={handleStart} onExit={onExit} />}
      {helpOpen && <GeoHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
