import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CircleHelp,
  Compass,
  Globe2,
  Info,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Telescope,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import GeocentricCanvas from './GeocentricCanvas.jsx';
import {
  GEO_PLANETS,
  GEO_PLANET_BY_ID,
  GEO_SCIENTISTS,
  STANCE_STYLES,
} from './geocentricData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import {
  IconButton,
  Modal,
  Toast,
  TopBar,
} from '../../components/ui.jsx';

/* ============================================================
   مودال شروع
============================================================ */
function GeoStartModal({ onStart, onExit }) {
  return (
    <Modal label="شروع بازی فلک بطلمیوس" hideClose wide>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">فلک بطلمیوس</h2>
      <p className="modal-sub">
        نزدیک به ۱۴۰۰ سال، مردم زمین را در مرکز گیتی می‌پنداشتند و برای توضیح حرکت سیارات، هر سیاره را سوار بر
        دو دایرهٔ چرخان تصور می‌کردند: <b>فلک حامل</b> و <b>فلک تدویر</b>. در این بازی هر سیاره را انتخاب کن،
        چرخشش را دور زمین ببین و مسیر حلقه‌دار و شگفت‌آور «یک دور کامل» آن را تماشا کن؛ سپس بخوان که بطلمیوس و
        دیگر دانشمندان چه گفتند و علم امروز چه می‌گوید.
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
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>حلقه‌های رجعت</strong><small>ترکیب این دو چرخش، مسیر حلقه‌داری می‌سازد که توضیح می‌دهد چرا سیارات گاهی در آسمان «عقب» می‌روند.</small></div>
        </div>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Compass size={15} />
          <span><strong>سیاره را عوض کن:</strong> از نوار بالای نمودار، عطارد، ناهید، مریخ، مشتری یا کیوان را انتخاب کن تا شکل مسیر یک دور کامل هر کدام را ببینی.</span>
        </li>
        <li>
          <Play size={15} />
          <span><strong>پخش و سرعت:</strong> با دکمهٔ پخش، حرکت سیاره را تماشا کن و با نوار سرعت کند یا تندش کن؛ مسیر طی‌شده درخشان‌تر از مسیر کامل کم‌رنگ است.</span>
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
      <h2 className="modal-title">راهنمای فلک بطلمیوس</h2>
      <p className="modal-sub">
        مدل زمین‌مرکزی بطلمیوسی، مدل غالب اخترشناسی تا بیش از هزار سال پس از میلاد بود. این بازی نسخهٔ ساده‌شده و
        آموزشی آن را نشان می‌دهد تا ببینی چگونه دو چرخش ساده می‌توانند مسیر پیچیدهٔ سیارات را توضیح دهند.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> اجزای نمودار</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>زمین:</strong> کرهٔ آبی وسط نمودار، مرکز فرضی عالم در مدل بطلمیوسی است.</span></li>
            <li><span><strong>فلک حامل:</strong> دایرهٔ بزرگ خط‌چین دور زمین؛ مرکز فلک تدویر روی آن می‌چرخد (نقطهٔ طلایی).</span></li>
            <li><span><strong>فلک تدویر:</strong> دایرهٔ کوچک زردرنگ که سیاره روی آن می‌چرخد و همراه با مرکزش دور زمین می‌گردد.</span></li>
            <li><span><strong>مسیر درخشان:</strong> مسیری که سیاره از دید ناظر زمینی در یک دور کامل می‌پیماید؛ خط‌چین کم‌رنگ، کل مسیر کامل و خط پررنگ، بخش پیموده‌شده است.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Sparkles size={14} /> چرا سیارات «رجعت» می‌کنند؟</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>در مدل بطلمیوسی:</strong> گاهی حرکت سیاره روی فلک تدویر با حرکت مرکز آن روی فلک حامل مخالف می‌شود؛ در آن لحظه‌ها سیاره از دید زمینی چند هفته یا چند ماه به سمت غرب «عقب» می‌رود. نشانگر «حرکت رجعت / حرکت مستقیم» روی نمودار همین را نشان می‌دهد.</span></li>
            <li><span><strong>در مدل خورشیدمرکزی:</strong> رجعت خطای دید است. سیارات بیرونی (مریخ، مشتری، کیوان) وقتی رجعت می‌کنند که زمینِ تندروتر در مدار درونی‌اش از کنارشان می‌گذرد؛ ناهید و عطارد هم هنگام گذر از میان زمین و خورشید رجعت می‌کنند.</span></li>
            <li><span><strong>نکتهٔ تاریخی:</strong> بطلمیوس برای تطبیق دقیق‌تر مدل با رصدها، از فلک حامل خارج از مرکز و «نقطهٔ معدل» (equant) هم استفاده کرد؛ این بازی فقط دو جزء اصلی را ساده و روان نشان می‌دهد.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Users size={14} /> زمین‌مرکزی و خورشیدمرکزی</h4>
      <p className="s-help-text">
        ارسطو و بطلمیوس زمین را در مرکز جهان می‌دانستند؛ آریستارخوس ساموسی نخستین بار خورشید را به مرکز برد اما
        پذیرفته نشد. اخترشناسان ایرانی و اسلامی مانند خواجه نصیرالدین طوسی و ابن شاطر مدل بطلمیوسی را نقد و اصلاح کردند.
        سرانجام کوپرنیک، کپلر، گالیله و نیوتن مدل خورشیدمرکزی را با مدارهای بیضوی و قانون گرانش به یک نظریهٔ کامل تبدیل کردند.
        برای آشنایی با هر دانشمند، زبانهٔ «دانشمندان» را در کنار نمودار باز کن.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function GeocentricGame({ onExit }) {
  const [phase, setPhase] = useState('start'); // start | playing
  const [planetId, setPlanetId] = useState('mars');
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [resetKey, setResetKey] = useState(0);
  const [tab, setTab] = useState('planet');
  const [retro, setRetro] = useState(false);
  const [progress, setProgress] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);

  const planet = GEO_PLANET_BY_ID[planetId] || GEO_PLANETS[0];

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
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast((t) => (t && t.message === message ? null : t)), dur);
  }, []);

  const handleStart = useCallback(() => {
    sounds.unlock();
    setPhase('playing');
    setRunning(true);
    setProgress(0);
    showToast('فلک بطلمیوس آغاز شد — سیاره را انتخاب کن و مسیر یک دور کاملش را ببین', 'info', 2600);
  }, [showToast]);

  const handlePlanet = useCallback((id) => {
    sounds.click();
    setPlanetId(id);
    setRunning(true);
    setProgress(0);
    setRetro(false);
  }, []);

  const handlePause = useCallback(() => {
    sounds.click();
    setRunning((r) => !r);
  }, []);

  const handleReplay = useCallback(() => {
    sounds.click();
    setResetKey((k) => k + 1);
    setRunning(true);
    setProgress(0);
    setRetro(false);
  }, []);

  const handleTick = useCallback((d) => {
    setRetro((r) => (r === d.retrograde ? r : d.retrograde));
    setProgress((p) => (Math.abs(p - d.progress) < 0.02 ? p : d.progress));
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
        <span className="geo-badge">فلک حامل + تدویر</span>
      </div>
      <p className="geo-info__summary">{planet.summary}</p>

      <div className="geo-grid">
        <div className="geo-cell">
          <span>فلک حامل (دور بطلمیوسی)</span>
          <b>{planet.periodFa}</b>
        </div>
        <div className="geo-cell">
          <span>دور واقعی به دور خورشید</span>
          <b>{planet.realPeriod}</b>
        </div>
        <div className="geo-cell">
          <span>دورهٔ همنشینی (سینودیک)</span>
          <b>{planet.synodic}</b>
        </div>
        <div className="geo-cell">
          <span>نسبت شعاع تدویر به حامل</span>
          <b>{toFa(ratioR)}</b>
        </div>
        <div className="geo-cell">
          <span>حلقه‌های رجعت در یک دور</span>
          <b>{toFa(planet.loops)} حلقه</b>
        </div>
        <div className="geo-cell">
          <span>مدل امروز</span>
          <b>مدار بیضوی دور خورشید</b>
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
          این نمودار نسخهٔ ساده‌شدهٔ مدل بطلمیوسی است: فلک حامل و فلک تدویر با نسبت‌های نمایشی انتخاب شده‌اند تا شکل
          حلقه‌های رجعت به‌روشنی دیده شود. بطلمیوس در «المجسطی» برای تطبیق دقیق‌تر با رصدها از فلک حامل خارج از مرکز و
          نقطهٔ معدل هم بهره می‌گرفت.
        </p>
      </div>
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

  return (
    <div className="app-root geo-root">
      <TopBar
        title="فلک بطلمیوس"
        icon={<Orbit size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="رسم دوبارهٔ مسیر" onClick={handleReplay} className="hide-xs" disabled={phase !== 'playing'}>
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
            <span className="chip geo-chip"><Globe2 size={12} /> مدل زمین‌مرکزی</span>
            <span className="chip geo-chip" style={{ color: planet.color }}><Orbit size={12} /> {planet.fa}</span>
            <span className={`chip geo-chip geo-chip--motion ${retro ? 'is-retro' : ''}`}>
              {retro ? 'در این لحظه: حرکت رجعت' : 'در این لحظه: حرکت مستقیم'}
            </span>
          </>
        )}
      </TopBar>

      <div className="geo-stage">
        <div className="geo-bg-stars" aria-hidden="true" />
        <div className="geo-wrap">
          <section className="geo-board panel" aria-label="نمودار فلک بطلمیوس">
            <div className="geo-planets" role="tablist" aria-label="انتخاب سیاره">
              {GEO_PLANETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={planetId === p.id}
                  className={`geo-planet ${planetId === p.id ? 'active' : ''}`}
                  style={{ '--pc': p.color }}
                  onClick={() => handlePlanet(p.id)}
                >
                  <span className="geo-planet__dot" />
                  {p.fa}
                </button>
              ))}
            </div>

            <div className="geo-canvas-stage">
              <GeocentricCanvas
                planetId={planetId}
                running={phase === 'playing' && running}
                speed={speed}
                resetKey={resetKey}
                onTick={handleTick}
              />
              <div className="geo-canvas-badge" style={{ color: planet.color }}>
                <Orbit size={13} />
                <span>{planet.fa} • {toFa(planet.loops)} حلقه در یک دور</span>
              </div>
              <div className="geo-progress" aria-hidden="true">
                <span style={{ width: `${Math.round(progress * 100)}%`, background: planet.color }} />
              </div>
            </div>

            <div className="geo-controls">
              <button
                type="button"
                className={`geo-play ${running ? 'is-playing' : ''}`}
                onClick={handlePause}
                disabled={phase !== 'playing'}
                aria-label={running ? 'توقف حرکت سیاره' : 'پخش حرکت سیاره'}
                title={running ? 'توقف حرکت سیاره' : 'پخش حرکت سیاره'}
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
                  aria-label="سرعت نمایش"
                />
                <b>×{toFa(speed.toFixed(1))}</b>
              </label>
              <button type="button" className="btn btn-ghost btn-sm geo-replay" onClick={handleReplay} disabled={phase !== 'playing'}>
                <RotateCcw size={14} />
                رسم دوباره
              </button>
            </div>
          </section>

          <aside className="geo-side panel" aria-label="اطلاعات و دانشمندان">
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
          </aside>
        </div>
      </div>

      {phase === 'start' && <GeoStartModal onStart={handleStart} onExit={onExit} />}
      {helpOpen && <GeoHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
