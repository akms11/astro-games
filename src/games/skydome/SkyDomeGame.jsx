import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Info,
  Layers,
  Lightbulb,
  Moon,
  Orbit,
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
  X,
  XCircle,
} from 'lucide-react';
import { createSkyDomeScene } from './skyDomeScene.js';
import {
  SKY_BODIES,
  SKY_BODY_BY_ID,
  SKY_PRESET_BY_ID,
  SKY_PRESETS,
  SKY_QUIZ,
  SKY_PATH_LAYERS,
  SKY_MOTION_INFO,
  SKY_CONSTELLATIONS,
  constellationsForSeason,
  azName,
  bodyHorizon,
  sunRiseSet,
} from './skyDomeData.js';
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

const QUIZ_LEN = 6;

const DEFAULT_LAYERS = { constellations: true, zodiac: false, sun: true, moon: true, planets: true, ecliptic: true };

const LAYER_BUTTONS = [
  { id: 'constellations', fa: 'صورت‌های فصلی' },
  { id: 'zodiac', fa: '۱۲ صورت دایرةالبروج' },
  { id: 'sun', fa: 'مسیر خورشید' },
  { id: 'moon', fa: 'مسیر ماه' },
  { id: 'planets', fa: 'مسیر سیارات' },
  { id: 'ecliptic', fa: 'دایرةالبروج' },
];

function bodyStatusLine(id, seasonId, time) {
  const h = bodyHorizon(id, seasonId, time);
  if (h.altDeg > 0.5) {
    return `در این لحظه بالای افق است: ارتفاع ${toFa(Math.round(h.altDeg))}° در سمت ${azName(h.azDeg)}`;
  }
  return 'در این لحظه زیر افق است؛ با نوار زمان، ساعت را جلو یا عقب ببر تا طلوع و غروبش را ببینی.';
}

/* ============================================================
   برچسب اجرام روی گنبد
============================================================ */
function SkyOverlay({ api, subscribeView, phase, mode, selectedId, onPick, answered }) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  const screens = api.getBodyScreens();
  const showLabels = phase === 'playing' && mode === 'explore' && !answered;
  return (
    <div className="scene-overlay sk-overlay">
      {showLabels &&
        screens.map((s) => {
          if (!s.visible || !s.above) return null;
          const b = SKY_BODY_BY_ID[s.id];
          if (!b) return null;
          return (
            <button
              key={s.id}
              type="button"
              className={`sk-label ${selectedId === s.id ? 'is-active' : ''}`}
              style={{ left: s.x, top: s.y - 26, '--bc': b.color }}
              onClick={() => onPick(s.id)}
              title={`مشاهدهٔ اطلاعات ${b.fa}`}
            >
              <span className="sk-label__dot" />
              {b.fa}
            </button>
          );
        })}
    </div>
  );
}

/* ============================================================
   کارت اطلاعات جسم
============================================================ */
function SkyBodyCard({ id, seasonId, time, onClose, onFocus }) {
  const b = id ? SKY_BODY_BY_ID[id] : null;
  if (!b) return null;
  const h = bodyHorizon(id, seasonId, time);
  const above = h.altDeg > 0.5;
  return (
    <aside className="sk-card panel" aria-label={`اطلاعات ${b.fa}`}>
      <button type="button" className="sk-card__close" onClick={onClose} aria-label="بستن اطلاعات" title="بستن">
        <X size={15} />
      </button>
      <div className="sk-card__head">
        <span className="sk-card__orb" style={{ '--bc': b.color, '--bg': b.glow }} aria-hidden="true" />
        <div>
          <h3 style={{ color: b.color }}>{b.fa}</h3>
          <div className="sk-card__sub"><span>{b.en}</span><span className="dot-sep" /><span>{b.type}</span></div>
        </div>
      </div>
      <div className={`sk-card__status ${above ? 'is-up' : 'is-down'}`}>
        {above ? <Sun size={13} /> : <Moon size={13} />}
        <span>{bodyStatusLine(id, seasonId, time)}</span>
      </div>
      <div className="sk-card__facts">
        {b.facts.map(([k, v]) => (
          <div key={k} className="sk-fact">
            <span className="sk-fact__k">{k}</span>
            <span className="sk-fact__v">{v}</span>
          </div>
        ))}
      </div>
      <p className="sk-card__fact">{b.fact}</p>
      <div className="sk-card__foot">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onFocus(b.id)}>
          <Compass size={14} />
          نگاه‌کردن به سمت {b.fa}
        </button>
      </div>
    </aside>
  );
}

/* ============================================================
   مودال شروع
============================================================ */
function SkyStartModal({ startMode, setStartMode, onStart, onExit }) {
  const best = getBest('skydome', 'quiz');
  return (
    <Modal label="شروع بازی چرخ آسمان" hideClose wide>
      <div className="modal-icon"><Sun size={24} /></div>
      <h2 className="modal-title">چرخ آسمان</h2>
      <p className="modal-sub">
        زیر گنبدی پرستاره بایست و تماشا کن که خورشید، ماه و سیارات چگونه <b>از شرق طلوع می‌کنند و در غرب غروب می‌کنند</b>.
        زمان شبانه‌روز و فصل سال را عوض کن، رد درخشان <b>راه شیری</b> را ببین و با اطلاعات علمی هر جرم آشنا شو.
      </p>

      <div className="mode-grid s-mode-grid">
        <button
          type="button"
          className={`mode-card ${startMode === 'explore' ? 'selected' : ''}`}
          onClick={() => { sounds.click(); setStartMode('explore'); }}
          aria-pressed={startMode === 'explore'}
        >
          <div className="mode-card__top">
            <span className="mode-card__title"><Telescope size={16} /> کاوش آسمان</span>
            <span className="mode-card__check"><CheckCircle2 size={13} /></span>
          </div>
          <span className="mode-card__desc">ساعت را جلو ببر، فصل‌ها را عوض کن و طلوع و غروب خورشید، ماه و سیارات را زنده تماشا کن.</span>
          <div className="mode-card__meta"><span className="chip"><Sparkles size={11} /> شبیه‌ساز زندهٔ گنبد</span></div>
        </button>
        <button
          type="button"
          className={`mode-card ${startMode === 'quiz' ? 'selected' : ''}`}
          onClick={() => { sounds.click(); setStartMode('quiz'); }}
          aria-pressed={startMode === 'quiz'}
        >
          <div className="mode-card__top">
            <span className="mode-card__title"><Lightbulb size={16} /> چالش آسمان</span>
            <span className="mode-card__check"><CheckCircle2 size={13} /></span>
          </div>
          <span className="mode-card__desc">{toFa(QUIZ_LEN)} پرسش دربارهٔ طلوع و غروب، جهت‌های آسمان، فصل‌ها و راه شیری.</span>
          <div className="mode-card__meta">
            <span className="chip"><Sparkles size={11} /> {toFa(QUIZ_LEN)} پرسش</span>
            {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
          </div>
        </button>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Compass size={15} />
          <span><strong>گشتن در آسمان:</strong> صحنه را با ماوس یا انگشت بکش تا دور تا دور افق را نگاه کنی؛ با چرخ ماوس یا دو انگشت دور و نزدیک شو. در ابتدا روبه‌روی جنوب‌شرق ایستاده‌ای؛ شرق سمت چپ و غرب سمت راست است.</span>
        </li>
        <li>
          <Clock size={15} />
          <span><strong>نوار زمان:</strong> ساعت را از ۰ تا ۲۴ جلو ببر یا دکمهٔ پخش را بزن؛ خورشید در ظهر به سمت جنوب می‌رود و ستارگان از شرق به غرب دور ستارهٔ قطبی می‌چرخند.</span>
        </li>
        <li>
          <CalendarDays size={15} />
          <span><strong>چهار فصل:</strong> بین اول فروردین، اول تیر، اول مهر و اول دی جابه‌جا شو؛ ببین مسیر خورشید و طول روز چگونه تغییر می‌کند و رد راه شیری کجای آسمان می‌افتد.</span>
        </li>
        <li>
          <Info size={15} />
          <span><strong>اطلاعات علمی:</strong> روی نام هر جرم بزن تا کارت اطلاعاتش (فاصله، اندازه، واقعیت‌های علمی و وضعیتش در این لحظه) باز شود.</span>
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
   مودال راهنما
============================================================ */
/* ============================================================
   مودال «حرکت روزانه و سالانه» + صورت‌های فصلی
   ============================================================ */
const LAYER_ICONS = {
  constellations: Sparkles,
  zodiac: Star,
  sun: Sun,
  moon: Moon,
  planets: Orbit,
  ecliptic: Compass,
};

function SkyMotionModal({ seasonId, onClose }) {
  const season = SKY_PRESET_BY_ID[seasonId] || SKY_PRESETS[0];
  const seasonConsts = constellationsForSeason(seasonId).map((id) => SKY_CONSTELLATIONS.find((c) => c.id === id)).filter(Boolean);
  return (
    <Modal label="راهنمای حرکت روزانه و سالانه" onClose={onClose} wide>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">چرخش روزانه یا حرکت سالانه؟</h2>
      <p className="modal-sub">
        دو حرکت متفاوت در آسمان می‌بینیم که نباید با هم اشتباه شوند: چرخش زمین به دور محور خود که در طول یک شبانه‌روز
        همه‌چیز را از شرق به غرب می‌برد، و گردش زمین دور خورشید که در طول سال خورشید را حدود روزی یک درجه روی
        دایرةالبروج به سمت شرق می‌راند و فصل‌ها و صورت‌های شب را عوض می‌کند.
      </p>
      <div className="sk-motion">
        {SKY_MOTION_INFO.map((m) => (
          <article key={m.id} className="sk-motion__card" style={{ '--mc': m.color }}>
            <div className="sk-motion__head">
              <span className="sk-motion__icon">{m.id === 'daily' ? <RotateCcw size={16} /> : <Orbit size={16} />}</span>
              <h4>{m.title}</h4>
            </div>
            <p className="sk-motion__short">{m.short}</p>
            <ul>
              {m.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <h4 className="modal-section-title"><Layers size={14} /> چهار مسیر رنگی روی گنبد</h4>
      <div className="sk-legend">
        {SKY_PATH_LAYERS.map((l) => (
          <span key={l.id} className="sk-legend__item">
            <i style={{ background: l.color }} />
            {l.fa}
          </span>
        ))}
        <span className="sk-legend__item"><i style={{ background: '#9fc2ff' }} />خط‌های صورت‌های فلکی</span>
      </div>
      <p className="s-help-text">
        «مسیر روزانه» هر جرم، کمانی است که در یک شبانه‌روز از بالا/پایین افق می‌پیماید و در این صحنه با خط رنگی و نقطه‌های درشت
        نشان داده می‌شود؛ خورشید و ماه بسته به فصل/فاز میلشان عوض می‌شود. «دایرةالبروج» اما یک حلقهٔ کامل در میان ستارگان است:
        مسیر ظاهری سالانهٔ خورشید که در طول سال آن را طی می‌کند و صورت‌های منطقةالبروج پشت سر هم روی آن قرار دارند.
      </p>

      <h4 className="modal-section-title"><Sparkles size={14} /> صورت‌های فلکی این فصل ({season.label})</h4>
      <div className="sk-const-list">
        {seasonConsts.map((c) => (
          <span key={c.id} className="sk-const-chip" style={{ '--cc': c.color }}>
            <i />
            {c.fa}
            {c.always ? <small>همیشه بالای افق ایران</small> : <small>{season.sub}</small>}
          </span>
        ))}
      </div>
      <p className="s-help-text">
        در هر فصل، صورت‌های فلکیِ نیمه‌شبِ همان فصل با خط و نام مشخص شده‌اند و دب اکبر، دب اصغر و ذات‌الکرسی در عرض ایران
        همیشه دور ستارهٔ قطبی می‌چرخند و غروب نمی‌کنند. ستارهٔ قطبی با حلقهٔ طلایی نشان داده شده است.
      </p>
      <h4 className="modal-section-title"><Layers size={14} /> دکمهٔ «۱۲ صورت دایرةالبروج»</h4>
      <p className="s-help-text">
        کنار لایه‌های دیگر یک دکمهٔ جدا برای دوازده صورت فلکی منطقةالبروج (حمل، ثور، جوزا، سرطان، اسد، سنبله، میزان، عقرب،
        قوس، جدی، دلو و حوت) گذاشته شده است. با روشن‌کردن آن، این دوازده صورت فلکی با ستاره‌ها، خط‌ها و نامشان روی گنبد
        نمایش داده می‌شوند؛ همان صورت‌هایی که خورشید در طول سال از میان آن‌ها می‌گذرد. با خاموش‌کردن آن دوباره فقط
        صورت‌های فصلی دیده می‌شوند.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال راهنما
   ============================================================ */
function SkyHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای چرخ آسمان</h2>
      <p className="modal-sub">
        زمین هر ۲۴ ساعت یک بار از غرب به شرق دور محور خود می‌چرخد؛ ما این چرخش را به شکل حرکت خورشید، ماه، سیارات
        و ستارگان از شرق به غرب می‌بینیم. این صحنه حرکت شبانه‌روزی را برای عرض جغرافیایی ایران (حدود ۳۵٫۷ درجهٔ شمالی)
        با موقعیت‌های واقعی خورشید و راه شیری شبیه‌سازی می‌کند.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Compass size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>گشتن:</strong> صحنه را بکش (یا روی موبایل انگشت بکش) تا نگاهت را به چپ و راست و بالا و پایین بچرخانی؛ چرخ ماوس یا دو انگشت روی موبایل، میدان دید را تنگ یا باز می‌کند.</span></li>
            <li><span><strong>نوار زمان:</strong> ساعت ۰ تا ۲۴ را جابه‌جا کن یا دکمهٔ پخش را بزن تا خورشید و ستارگان در آسمان حرکت کنند.</span></li>
            <li><span><strong>فصل‌ها:</strong> با چهار دکمهٔ فصل، تاریخ را بین اعتدال‌ها و انقلاب‌ها عوض کن؛ مسیر طلوع و غروب خورشید و ارتفاع نیم‌روز آن را مقایسه کن.</span></li>
            <li><span><strong>اجرام:</strong> روی برچسب خورشید، ماه و سیارات بزن تا کارت اطلاعاتشان را ببینی و دوربین را به سمتشان بچرخانی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Sun size={14} /> نکته‌های علمی</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>طلوع و غروب:</strong> هر جسمی که بالای افق باشد از شرق طلوع و در غرب غروب می‌کند؛ فقط ستارگان نزدیک ستارهٔ قطبی در عرض ایران هیچ‌وقت غروب نمی‌کنند و دور آن دایره می‌زنند.</span></li>
            <li><span><strong>نیم‌روز:</strong> خورشید در ایران در نیم‌روز از سمت جنوب می‌گذرد؛ در اول تیر به بالاترین ارتفاع سالانه و در اول دی به کمترین ارتفاع می‌رسد.</span></li>
            <li><span><strong>طول روز:</strong> در اعتدال‌های بهار و پاییز شب و روز برابر است؛ در اول تیر روز طولانی‌تر و در اول دی کوتاه‌تر از شب است.</span></li>
            <li><span><strong>ماه:</strong> ماه هر شب حدود ۵۰ دقیقه دیرتر طلوع می‌کند چون روی مدارش به سمت شرق پیش می‌رود؛ در این نمایش ماه در حالت بدر است.</span></li>
          </ul>
        </div>
      </div>
      <h4 className="modal-section-title"><Sparkles size={14} /> راه شیری</h4>
      <p className="s-help-text">
        نوار شیری‌رنگی که در آسمان شب می‌بینی، کهکشان خود ما از دید درون آن است: صدها میلیارد ستاره که از فاصلهٔ دور به شکل
        نواری از نور و غبار دیده می‌شوند. چون زمین دور محور قطبی می‌چرخد، این نوار هم در طول شب از شرق به غرب جابه‌جا می‌شود
        و در فصل‌های مختلف بخش‌های گوناگونش بالای افق می‌آید. تصویر این بازی موقعیت‌ها را بر پایهٔ عرض جغرافیایی ایران و
        محور چرخش واقعی زمین محاسبه می‌کند.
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
function SkyEndModal({ stats, onRestart, onExplore, onExit }) {
  const { score, right, wrong, total, isRecord, best, stars, elapsed } = stats;
  const rank = stars === 3 ? 'آسمان‌شناسِ چابک' : stars === 2 ? 'رهروِ شب‌های پرستاره' : 'تازه‌واردِ گنبد';
  const message =
    stars === 3
      ? 'پاسخ‌هایت درخشان بود؛ طلوع و غروب، فصل‌ها و رازهای آسمان را خوب شناختی!'
      : stars === 2
        ? 'خوب بود! با کمی گشتن بیشتر در آسمان و دیدن زمان‌ها، ستاره‌های کامل را می‌گیری.'
        : 'هیچ اشکالی ندارد؛ یک دور در کاوش آسمان، خورشید و ماه را از شرق تا غرب تماشا کن و دوباره بیا!';
  return (
    <>
      <Modal label="نتیجه چالش آسمان" hideClose wide>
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
            <span className="stat-box__lbl">زمان چالش</span>
          </div>
        </div>
        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            چالش دوباره
          </button>
          <button type="button" className="btn btn-ghost" onClick={onExplore}>کاوش آسمان</button>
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
export default function SkyDomeGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});
  const viewListenersRef = useRef(new Set());

  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [mode, setMode] = useState('explore'); // explore | quiz
  const [startMode, setStartMode] = useState('explore');
  const [seasonId, setSeasonId] = useState('spring');
  const [time, setTime] = useState(6.05);
  const [playing, setPlaying] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [helpOpen, setHelpOpen] = useState(false);
  const [motionOpen, setMotionOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);

  // چالش
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [endStats, setEndStats] = useState(null);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const answeredRef = useRef(false);
  answeredRef.current = answered;

  const emitView = useCallback(() => {
    viewListenersRef.current.forEach((fn) => fn());
  }, []);
  const subscribeView = useCallback((fn) => {
    viewListenersRef.current.add(fn);
    return () => viewListenersRef.current.delete(fn);
  }, []);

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

  useEffect(() => {
    const check = () => setTouchUI(window.innerWidth < 760);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createSkyDomeScene(container, {
        onViewChange: () => cbRef.current.onViewChange && cbRef.current.onViewChange(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__skyApi = sceneApi;
    setApi(sceneApi);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__skyApi;
      sceneApi.dispose();
    };
  }, []);
  cbRef.current.onViewChange = emitView;

  /* ---------- همگام‌سازی صحنه با وضعیت ---------- */
  useEffect(() => {
    if (!api) return;
    api.setPreset(seasonId);
  }, [api, seasonId]);
  useEffect(() => {
    if (!api) return;
    api.setTime(time);
  }, [api, time]);
  useEffect(() => {
    if (!api) return;
    api.setPlaying(playing && phase === 'playing');
  }, [api, playing, phase]);
  useEffect(() => {
    if (!api) return;
    api.setSelected(selectedId);
  }, [api, selectedId]);
  useEffect(() => {
    if (!api) return;
    api.setLayers(layers);
  }, [api, layers]);

  const toggleLayer = useCallback((id) => {
    sounds.click();
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  // هنگام پخش، ساعت را از صحنه به React بیاور
  useEffect(() => {
    if (!playing || phase !== 'playing') return undefined;
    const id = setInterval(() => {
      const st = apiRef.current?.getState();
      if (st) setTime(st.time);
    }, 110);
    return () => clearInterval(id);
  }, [playing, phase]);

  // زمان‌سنج چالش
  useEffect(() => {
    if (phase !== 'playing' || mode !== 'quiz' || answered || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, mode, answered, endStats]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  /* ---------- شروع حالت‌ها ---------- */
  const enterExplore = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('aurora', { volume: 0.85 });
    setMode('explore');
    setPhase('playing');
    setPlaying(false);
    setSelectedId(null);
    setEndStats(null);
    setAnswered(false);
    setPicked(null);
    setQueue([]);
    setIdx(0);
    setSeasonId('spring');
    setTime(6.05);
    setLayers(DEFAULT_LAYERS);
    setPhase('playing');
    showToast('کاوش آسمان آغاز شد — نوار زمان را جلو ببر و طلوع خورشید را ببین', 'info', 2600);
  }, [showToast]);

  const startQuiz = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('aurora', { volume: 0.85 });
    const q = shuffle(SKY_QUIZ).slice(0, QUIZ_LEN);
    setMode('quiz');
    setPhase('playing');
    setPlaying(false);
    setSeasonId('spring');
    setTime(6.0);
    setSelectedId(null);
    setQueue(q);
    setIdx(0);
    setPicked(null);
    setAnswered(false);
    setScore(0);
    setRight(0);
    setWrong(0);
    setElapsed(0);
    elapsedRef.current = 0;
    setEndStats(null);
    showToast('چالش آسمان آغاز شد — پاسخ درست را انتخاب کن', 'info', 2400);
  }, [showToast]);

  const handleStart = useCallback(
    (chosen) => {
      if (chosen === 'quiz') startQuiz();
      else enterExplore();
    },
    [startQuiz, enterExplore]
  );

  /* ---------- پاسخ چالش ---------- */
  const finishQuiz = useCallback(
    (finalScore, finalRight, finalWrong) => {
      const n = QUEUE_IDS_LEN(queue);
      const ratio = finalRight / Math.max(1, n);
      const stars = ratio >= 0.83 ? 3 : ratio >= 0.5 ? 2 : 1;
      const { best, isRecord } = submitBest('skydome', 'quiz', finalScore);
      setEndStats({
        score: finalScore,
        right: finalRight,
        wrong: finalWrong,
        total: n,
        elapsed: elapsedRef.current,
        isRecord,
        best,
        stars,
      });
      setPhase('ended');
      setPlaying(false);
      sounds.gameComplete();
      if (isRecord) setTimeout(() => sounds.record(), 750);
    },
    []
  );

  const handlePickOption = useCallback(
    (optIdx) => {
      if (answered || phase !== 'playing' || mode !== 'quiz') return;
      const q = queue[idx];
      if (!q) return;
      const ok = optIdx === q.answer;
      setPicked(optIdx);
      setAnswered(true);
      if (ok) {
        setScore((s) => s + 10);
        setRight((r) => r + 1);
        sounds.correct();
      } else {
        setWrong((w) => w + 1);
        sounds.wrong();
      }
    },
    [answered, phase, mode, queue, idx]
  );

  const handleNextQuestion = useCallback(() => {
    if (!answered) return;
    sounds.click();
    if (idx + 1 >= queue.length) {
      finishQuiz(score, right, wrong);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
    setAnswered(false);
  }, [answered, idx, queue.length, score, right, wrong, finishQuiz]);

  /* ---------- تعامل کاوش ---------- */
  const handlePickBody = useCallback((id) => {
    if (phaseRef.current !== 'playing') return;
    sounds.click();
    setPlaying(false);
    setSelectedId(id);
  }, []);

  const handleFocusBody = useCallback((id) => {
    apiRef.current?.focusBody(id);
    sounds.click();
  }, []);

  const handleChip = useCallback(
    (id) => {
      sounds.click();
      setPlaying(false);
      setSelectedId(id);
      apiRef.current?.focusBody(id);
    },
    []
  );

  const handleResetView = useCallback(() => {
    apiRef.current?.resetView();
    sounds.click();
  }, []);

  const handleManualTime = useCallback((val) => {
    setPlaying(false);
    setTime(val);
  }, []);

  const handleResetRun = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    if (mode === 'quiz') startQuiz();
    else enterExplore();
  }, [phase, mode, startQuiz, enterExplore]);

  /* ---------- مقادیر نمایشی ---------- */
  const preset = SKY_PRESET_BY_ID[seasonId] || SKY_PRESETS[0];
  const riseSet = useMemo(() => sunRiseSet(seasonId), [seasonId]);
  const seasonConstNames = useMemo(
    () =>
      constellationsForSeason(seasonId)
        .map((id) => SKY_CONSTELLATIONS.find((c) => c.id === id))
        .filter((c) => c && !c.always)
        .map((c) => c.fa),
    [seasonId]
  );
  const currentQ = mode === 'quiz' && queue.length ? queue[idx] : null;
  const totalQ = queue.length;
  const exploreStatus = useMemo(() => {
    if (mode !== 'explore') return null;
    return bodyHorizon('sun', seasonId, time);
  }, [mode, seasonId, time]);

  const quizPanel = phase === 'playing' && mode === 'quiz' && currentQ && (
    <div className="sk-quiz panel" role="dialog" aria-label="پرسش چالش آسمان">
      <div className="sk-quiz__kicker">
        <Compass size={13} />
        پرسش {toFa(idx + 1)} از {toFa(totalQ)}
        <span className="dot-sep" />
        <Star size={12} /> {toFa(score)} امتیاز
      </div>
      <div className="sk-quiz__dots" aria-hidden="true">
        {queue.map((_, i) => (
          <span key={i} className={`sk-dot ${i < idx ? (i === idx && !answered ? '' : 'done') : ''} ${i === idx ? 'current' : ''}`} />
        ))}
      </div>
      <h3 className="sk-quiz__q">{currentQ.q}</h3>
      <div className="sk-quiz__options">
        {currentQ.options.map((opt, oi) => {
          const isPicked = picked === oi;
          const isCorrect = oi === currentQ.answer;
          let cls = '';
          if (answered && isCorrect) cls = 'is-correct';
          else if (answered && isPicked && !isCorrect) cls = 'is-wrong';
          else if (answered) cls = 'is-dim';
          return (
            <button
              key={opt}
              type="button"
              className={`sk-opt ${cls}`}
              onClick={() => handlePickOption(oi)}
              disabled={answered}
            >
              <span className="sk-opt__mark">{answered && isCorrect ? <CheckCircle2 size={15} /> : answered && isPicked ? <XCircle size={15} /> : String.fromCharCode(0x0627 + oi)}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={`sk-quiz__explain ${picked === currentQ.answer ? 'is-ok' : 'is-bad'}`}>
          <div className="sk-quiz__verdict">
            {picked === currentQ.answer ? <><CheckCircle2 size={15} /> آفرین! پاسخ درست بود • +۱۰ امتیاز</> : <><Info size={15} /> پاسخ درست: {currentQ.options[currentQ.answer]}</>}
          </div>
          <p>{currentQ.explain}</p>
        </div>
      )}
      <div className="sk-quiz__foot">
        {!answered ? (
          <span className="sk-quiz__hint">یکی از گزینه‌ها را انتخاب کن؛ پاسخ درست ۱۰ امتیاز دارد.</span>
        ) : (
          <button type="button" className="btn btn-primary btn-lg" onClick={handleNextQuestion}>
            {idx + 1 >= totalQ ? 'دیدن نتیجه' : 'پرسش بعدی'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="app-root sky-root">
      <TopBar
        title="چرخ آسمان"
        icon={<Sun size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="راهنمای حرکت روزانه و سالانه و صورت‌های فصلی" onClick={() => { sounds.click(); setPlaying(false); setMotionOpen(true); }}>
              <Orbit size={17} />
            </IconButton>
            <IconButton label="بازگشت به نمای اولیهٔ آسمان" onClick={handleResetView} className="hide-xs">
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
        {phase === 'playing' && mode === 'explore' && (
          <>
            <StatChip tone="cyan" icon={<CalendarDays size={13} />} value={`${preset.label} • ${preset.sub}`} />
            <StatChip tone="gold" icon={<Clock size={13} />} value={formatHours(time)} />
            {riseSet.riseH !== null && (
              <span className="chip sk-rise-chip" title="طلوع و غروب خورشید در این روز">
                <Sun size={12} />
                <span>طلوع {formatHours(riseSet.riseH)}</span>
                <span className="dot-sep" />
                <span>غروب {formatHours(riseSet.setH)}</span>
              </span>
            )}
          </>
        )}
        {phase === 'playing' && mode === 'quiz' && currentQ && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
            <StatChip tone="cyan" icon={<Compass size={13} />} value={`${toFa(idx + 1)}/${toFa(totalQ)}`} />
            <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="درست" value={toFa(right)} />
            <StatChip icon={<Clock size={13} />} value={formatClock(elapsed)} />
          </>
        )}
      </TopBar>

      {phase !== 'start' && (
        <div className="s-modebar sk-modebar">
          <div className="s-switch" role="tablist" aria-label="حالت بازی">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'explore'}
              className={`s-switch__btn ${mode === 'explore' ? 'active' : ''}`}
              onClick={() => { if (mode !== 'explore') { sounds.click(); enterExplore(); } }}
            >
              <Telescope size={15} />
              کاوش آسمان
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              className={`s-switch__btn ${mode === 'quiz' ? 'active' : ''}`}
              onClick={() => { if (mode !== 'quiz') { sounds.click(); startQuiz(); } }}
            >
              <Lightbulb size={15} />
              چالش آسمان
            </button>
          </div>
          {mode === 'explore' ? (
            <p className="s-modebar__desc">صحنه را بکش و دور آسمان بچرخ؛ ساعت و فصل را عوض کن و طلوع و غروب را تماشا کن.</p>
          ) : (
            <>
              <div className="s-dots" aria-label="پیشرفت پرسش‌ها">
                {queue.map((_, i) => (
                  <span key={i} className={`s-dot ${i < idx ? 'done' : i === idx ? 'current' : ''} ${i === idx && answered ? 'answered' : ''}`} />
                ))}
              </div>
              <p className="s-modebar__desc">پاسخ درست را از میان گزینه‌ها انتخاب کن.</p>
            </>
          )}
        </div>
      )}

      <div className="scene-wrap sk-scene">
        <div className="scene-container sky-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن گنبد آسمان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال چیدن ستاره‌های آسمان…</span>
            </div>
          )}
        </div>

        {api && phase === 'playing' && (
          <SkyOverlay
            api={api}
            subscribeView={subscribeView}
            phase={phase}
            mode={mode}
            selectedId={selectedId}
            onPick={handlePickBody}
            answered={answered}
          />
        )}
        <div className="scene-vignette" />

        {/* کاوش: لایه‌ها، نوار اجرام، کارت اطلاعات و کنترل زمان */}
        {phase === 'playing' && mode === 'explore' && (
          <>
            <div className="sk-layers" role="group" aria-label="لایه‌های آسمان">
              {LAYER_BUTTONS.map((l) => {
                const LIcon = LAYER_ICONS[l.id] || Layers;
                const on = !!layers[l.id];
                return (
                  <button
                    key={l.id}
                    type="button"
                    className={`sk-layerbtn ${on ? 'is-on' : 'is-off'}`}
                    onClick={() => toggleLayer(l.id)}
                    aria-pressed={on}
                    title={`${on ? 'پنهان‌کردن' : 'نمایش'} ${l.fa}`}
                  >
                    {on ? <LIcon size={12} /> : <EyeOff size={12} />}
                    {l.fa}
                  </button>
                );
              })}
              <button
                type="button"
                className="sk-layerbtn sk-layerbtn--info"
                onClick={() => { sounds.click(); setPlaying(false); setMotionOpen(true); }}
                title="راهنمای حرکت روزانه و سالانه"
              >
                <Info size={12} />
                راهنما
              </button>
            </div>
            <div className="sk-bodybar" role="group" aria-label="اجرام آسمان">
              {SKY_BODIES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`sk-bodychip ${selectedId === b.id ? 'active' : ''}`}
                  style={{ '--bc': b.color }}
                  onClick={() => handleChip(b.id)}
                >
                  <span className="sk-bodychip__dot" />
                  {b.fa}
                </button>
              ))}
            </div>

            {selectedId && (
              <SkyBodyCard
                id={selectedId}
                seasonId={seasonId}
                time={time}
                onClose={() => { sounds.panelClose(); setSelectedId(null); }}
                onFocus={handleFocusBody}
              />
            )}

            <div className="sk-controls panel" role="group" aria-label="کنترل زمان و فصل">
              <div className="sk-controls__time">
                <button
                  type="button"
                  className={`sk-play ${playing ? 'is-playing' : ''}`}
                  onClick={() => { sounds.click(); setPlaying((p) => !p); }}
                  aria-label={playing ? 'توقف گذر زمان' : 'پخش گذر زمان'}
                  title={playing ? 'توقف گذر زمان' : 'پخش گذر زمان'}
                >
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <input
                  className="range sk-range"
                  type="range"
                  min="0"
                  max="24"
                  step="0.05"
                  value={time}
                  onChange={(e) => handleManualTime(parseFloat(e.target.value))}
                  aria-label="ساعت شبانه‌روز"
                />
                <span className="sk-timeval">{formatHours(time)}</span>
              </div>
              <div className="sk-presets" role="group" aria-label="فصل سال">
                {SKY_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`sk-preset ${seasonId === p.id ? 'active' : ''}`}
                    style={{ '--sc': p.color }}
                    onClick={() => { sounds.click(); setPlaying(false); setSeasonId(p.id); }}
                    title={p.desc}
                  >
                    <strong>{p.label}</strong>
                    <small>{p.sub}</small>
                  </button>
                ))}
              </div>
              <div className="sk-controls__consts">
                <Sparkles size={11} />
                <span>صورت‌های این فصل:</span>
                {seasonConstNames.map((name) => (
                  <b key={name}>{name}</b>
                ))}
              </div>
              {!touchUI && (
                <div className="sk-controls__hint">
                  <span>کشیدن صحنه: گشتن در آسمان</span>
                  <span className="dot-sep" />
                  <span>چرخ ماوس: زوم</span>
                  <span className="dot-sep" />
                  <span>{exploreStatus && exploreStatus.altDeg > 0.5 ? 'خورشید بالای افق است' : 'خورشید زیر افق است'}</span>
                </div>
              )}
            </div>
          </>
        )}

        {quizPanel}

        {phase === 'start' && (
          <SkyStartModal
            startMode={startMode}
            setStartMode={setStartMode}
            onStart={handleStart}
            onExit={onExit}
          />
        )}
        {phase === 'ended' && endStats && (
          <SkyEndModal
            stats={endStats}
            onRestart={startQuiz}
            onExplore={enterExplore}
            onExit={onExit}
          />
        )}
        {helpOpen && <SkyHelpModal onClose={() => setHelpOpen(false)} />}
        {motionOpen && <SkyMotionModal seasonId={seasonId} onClose={() => setMotionOpen(false)} />}
        {toast && <Toast key={toast.id} toast={toast} />}
      </div>
    </div>
  );
}

function QUEUE_IDS_LEN(q) {
  return q.length;
}
