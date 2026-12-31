import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Clock,
  Compass,
  Eye,
  EyeOff,
  Globe2,
  Info,
  Layers,
  Lightbulb,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Star,
  Telescope,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { createSolarScene } from './SolarScene.js';
import RealSolarModel from './RealSolarModel.jsx';
import {
  BODIES,
  BODY_BY_ID,
  INFO_BY_ID,
  SOLAR_MODES,
  COMETS,
  COMET_BY_ID,
  KUIPER_BELT,
  OORT_CLOUD,
  jalaliToJulianDay,
  julianDayFromGregorian,
  cometHeliocentricAu,
  cometEarthDistanceAu,
  displayRadiusForAu,
} from './solarData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, toFa, toFaInt } from '../../utils/format.js';
import { gregorianToJalali, formatJalali, JALALI_MONTHS } from '../../utils/jalali.js';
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
   برچسب سیاره‌ها روی صحنه
============================================================ */
function SolarOverlay({
  api,
  subscribeView,
  mode,
  selectedBody,
  hoverBody,
  answered,
  targetId,
  onSelect,
}) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  const screens = api.getBodyScreens();
  const region = (api.getState && api.getState().region) || 'inner';
  const compact = typeof window !== 'undefined' && window.innerWidth < 720;

  return (
    <div className="scene-overlay s-overlay">
      {screens.map((s) => {
        if (!s.visible) return null;
        if (s.kind === 'moon') {
          // نام قمرها کنار خودشان؛ در نمای کلی فقط وقتی سیارهٔ مادر فوکوس شده یا دوربین نزدیک است
          if (!(selectedBody === s.parent || (selectedBody === null && s.parentR > 26))) return null;
          return (
            <button
              key={s.id}
              type="button"
              className="s-label s-label--moon"
              style={{ left: s.x, top: s.y - 15, '--bc': s.color }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(s.parent);
              }}
              tabIndex={-1}
            >
              <span className="s-label__dot" />
              {s.fa}
            </button>
          );
        }
        const b = INFO_BY_ID[s.id];
        if (!b) return null;
        const isTarget = answered && targetId === s.id;
        const quiet = s.kind === 'kuiper' || s.kind === 'comet';
        const regionShow = (region === 'kuiper' && s.kind === 'kuiper') || (region === 'comets' && s.kind === 'comet');
        const overviewShow = mode === 'explore' && selectedBody === null && (!quiet || regionShow);
        const show =
          mode === 'explore'
            ? selectedBody === s.id || hoverBody === s.id || (overviewShow && !compact)
            : hoverBody === s.id || isTarget;
        if (!show) return null;
        const active = selectedBody === s.id || isTarget;
        const offY = Math.max(18, (s.r || 12) + 10);
        return (
          <button
            key={s.id}
            type="button"
            className={`s-label ${active ? 'is-active' : ''} ${hoverBody === s.id ? 'is-hover' : ''} ${isTarget ? 'is-target' : ''}`}
            style={{ left: s.x, top: s.y - offY, '--bc': b.color }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(s.id);
            }}
            tabIndex={-1}
          >
            <span className="s-label__dot" />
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
function BodyCard({ body, mode, answered, correct, onClose, onNext, isLast, onExploreMore, extraFacts = null, extraTitle = '', collapsed = false, onToggleCollapse }) {
  if (!body) return null;
  const isCollapsed = collapsed && mode === 'explore';
  return (
    <aside className={`s-card panel ${mode === 'quiz' ? 's-card--quiz' : ''} ${isCollapsed ? 'is-collapsed' : ''}`} aria-label={`اطلاعات ${body.fa}`}>
      {mode === 'explore' && (
        <button type="button" className="iconbtn iconbtn--sm s-card__close" onClick={onClose} aria-label="بستن کارت" title="بستن">
          ×
        </button>
      )}
      <div className="s-card__head">
        <span className="s-card__orb" style={{ '--bc': body.color }} aria-hidden="true">
          <span />
        </span>
        <div>
          <h3>{body.fa}</h3>
          <div className="s-card__sub">
            <span>{body.en}</span>
            <span className="dot-sep" />
            <span>{body.type}</span>
          </div>
        </div>
      </div>

      {mode === 'explore' && isCollapsed && (
        <button type="button" className="btn btn-ghost btn-sm s-card__expand" onClick={onToggleCollapse}>
          <ChevronDown size={14} />
          نمایش اطلاعات کامل
        </button>
      )}

      {isCollapsed ? null : (
      <>
      {mode === 'quiz' && answered && (
        <div className={`s-card__verdict ${correct ? 'ok' : 'bad'}`}>
          {correct ? <CheckCircle2 size={14} /> : <Info size={14} />}
          {correct ? 'معما را درست حل کردی!' : 'پاسخ درست همین جسم بود؛ خوب است بشناسی‌اش.'}
        </div>
      )}

      {extraFacts && extraFacts.length > 0 && (
        <div className="s-live">
          {extraTitle && <div className="s-live__title"><CalendarDays size={12} /> {extraTitle}</div>}
          <div className="s-live__grid">
            {extraFacts.map(([k, v]) => (
              <div key={k} className="s-live__cell">
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="s-card__facts">
        {body.facts.map(([k, v]) => (
          <div key={k} className="s-fact">
            <span className="s-fact__k">{k}</span>
            <span className="s-fact__v">{v}</span>
          </div>
        ))}
      </div>
      <p className="s-card__fact">{body.fact}</p>

      {mode === 'explore' && onExploreMore && (
        <div className="s-card__foot s-card__foot--explore">
          {onToggleCollapse && (
            <button type="button" className="btn btn-ghost btn-sm s-card__collapse" onClick={onToggleCollapse} aria-label="جمع‌کردن اطلاعات" title="جمع‌کردن اطلاعات">
              <ChevronUp size={14} />
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm s-card__back" onClick={onExploreMore}>
            <Compass size={14} />
            بازگشت به نمای کلی
          </button>
        </div>
      )}
      {mode === 'quiz' && answered && (
        <div className="s-card__foot">
          <button type="button" className="btn btn-primary s-card__next" onClick={onNext}>
            {isLast ? 'دیدن نتیجه' : 'معمای بعدی'}
          </button>
        </div>
      )}
      </>
      )}
    </aside>
  );
}

/* ============================================================
   مودال شروع
============================================================ */
/* ============================================================
   مودال دانشنامهٔ کمربند کویپر و ابر اورت
   ============================================================ */
function SolarFactsModal({ tab, setTab, onClose, onShowInScene }) {
  const info = tab === 'oort' ? OORT_CLOUD : KUIPER_BELT;
  return (
    <Modal label="دانشنامهٔ کمربند کویپر و ابر اورت" onClose={onClose} wide className="solar-modal">
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">فراسوی سیارات: کویپر و اورت</h2>
      <p className="modal-sub">
        منظومهٔ شمسی به نپتون ختم نمی‌شود. فراتر از آن کمربند کویپر با سیارات کوتوله و اجرام یخی است و دورتر از همه،
        ابر اورت مانند پوسته‌ای کروی منظومه را در بر گرفته است؛ سرچشمهٔ دنباله‌دارهای بلندمدت.
      </p>
      <div className="s-fact-tabs" role="tablist" aria-label="انتخاب ناحیه">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'kuiper'}
          className={`s-fact-tab ${tab === 'kuiper' ? 'active' : ''}`}
          onClick={() => { sounds.click(); setTab('kuiper'); }}
        >
          <Sparkles size={15} />
          کمربند کویپر
          <small>۳۰ تا ۵۰ واحد نجومی</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'oort'}
          className={`s-fact-tab ${tab === 'oort' ? 'active' : ''}`}
          onClick={() => { sounds.click(); setTab('oort'); }}
        >
          <Orbit size={15} />
          ابر اورت
          <small>۲٬۰۰۰ تا ۱۰۰٬۰۰۰ واحد نجومی</small>
        </button>
      </div>

      <div className="s-fact-hero" style={{ '--fc': info.color }}>
        <div>
          <h3>{info.fa} <span>{info.en}</span></h3>
          <p className="s-fact-hero__range">{info.rangeFa}</p>
          <p className="s-fact-hero__intro">{info.intro}</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onShowInScene(tab)}>
          <Eye size={14} />
          دیدن در صحنه
        </button>
      </div>

      <div className="s-fact-grid">
        {info.stats.map(([k, v]) => (
          <div key={k} className="s-fact-row">
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>

      <h4 className="modal-section-title"><Info size={14} /> خاستگاه و ساختار</h4>
      <p className="s-help-text">{info.origin}</p>

      <h4 className="modal-section-title"><Sparkles size={14} /> نکته‌های کلیدی</h4>
      <ul className="tip-list s-fact-points">
        {info.facts.map((f) => (
          <li key={f}><Star size={12} /><span>{f}</span></li>
        ))}
      </ul>

      <div className="s-scale-note">
        <Layers size={14} />
        <span>
          <strong>مقیاس نمایش:</strong> در صحنهٔ سه‌بعدی، فاصله‌ها پس از نپتون فشرده شده‌اند تا کویپر و اورت در یک نما دیده شوند.
          اعداد و نسبت‌های نوشته‌شده در این دانشنامه بر پایهٔ یکای واقعی «واحد نجومی» (فاصلهٔ میانگین زمین تا خورشید، حدود ۱۴۹٫۶ میلیون کیلومتر) هستند.
        </span>
      </div>

      <h4 className="modal-section-title"><Compass size={14} /> دنباله‌دارهای نامدار و موقعیتشان</h4>
      <p className="s-help-text">
        شش دنباله‌دار معروف با عناصر مداری واقعی (نیم‌محور بزرگ، خروج از مرکز، کجی مدار، گره و استوای حضیض) در صحنه‌اند:
        هالی، انکه، هیل-باپ، هیاکوتاکه، ۶۷پی و جاکوبینی–زینر. با نوار «زمان دنباله‌دارها» در کاوش آزاد می‌توانی تاریخ را
        عوض کنی یا پخش کنی تا موقعیت شبیه‌سازی‌شده‌شان را در آن تاریخ ببینی. برای شلوغ‌نشدن صحنه، خط مدار دنباله‌دارها رسم نمی‌شود؛
        هسته، گیسو و دم آن‌ها دیده می‌شود که همیشه در جهت مخالف خورشید است و نزدیک حضیض بلندتر و درخشان‌تر می‌شود.
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

function SolarStartModal({ startMode, setStartMode, onStart, onExit }) {
  const best = getBest('solar', 'quiz');
  return (
    <Modal label="شروع بازی کارآگاه منظومه شمسی" hideClose wide className="solar-modal">
      <div className="modal-icon"><Globe2 size={24} /></div>
      <h2 className="modal-title">کارآگاه منظومهٔ شمسی</h2>
      <p className="modal-sub">
        یک منظومهٔ شمسی زنده با خورشید، هشت سیاره، چهار سیارک سرشناس کمربند و شش دنیای یخی کمربند کویپر (پلوتو، اریس، هائومیا، ماکماکه، کوآئوار و آرّوکوث) در پیش داری؛
        به‌علاوه ابر اورت و شش دنباله‌دار نامدار با عناصر مداری واقعی و موقعیت شبیه‌سازی‌شده. آزادانه بچرخ و هر جسم را از نزدیک ببین، زمان دنباله‌دارها را جلو ببر، یا در چالش کارآگاه از روی نشانه‌ها جسم درست را پیدا کن.
        در بخش تازهٔ «مدل واقعی منظومه شمسی» هم خورشید را در حال سفر در کهکشان می‌بینی که سیاره‌ها دورش می‌چرخند و ردّ مارپیچ‌شان در فضا می‌ماند.
      </p>

      <div className="mode-grid s-mode-grid">
        {Object.values(SOLAR_MODES).map((m) => (
          <button
            key={m.id}
            type="button"
            className={`mode-card ${startMode === m.id ? 'selected' : ''}`}
            onClick={() => {
              sounds.click();
              setStartMode(m.id);
            }}
            aria-pressed={startMode === m.id}
          >
            <div className="mode-card__top">
              <span className="mode-card__title">
                {m.id === 'explore' ? <Telescope size={16} /> : m.id === 'real' ? <Orbit size={16} /> : <Compass size={16} />}
                {m.name}
              </span>
              <span className="mode-card__check"><CheckCircle2 size={13} /></span>
            </div>
            <span className="mode-card__desc">{m.desc}</span>
            <div className="mode-card__meta">
              {m.id === 'explore' ? (
                <span className="chip"><Sparkles size={11} /> بدون امتیاز و زمان</span>
              ) : m.id === 'real' ? (
                <>
                  <span className="chip"><Sparkles size={11} /> سه‌بعدی و زنده</span>
                  <span className="chip"><Orbit size={11} /> خورشید متحرک</span>
                </>
              ) : (
                <>
                  <span className="chip"><Sparkles size={11} /> {toFa(BODIES.length)} معما</span>
                  {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
                </>
              )}
            </div>
          </button>
        ))}
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Compass size={15} />
          <span><strong>گشتن و بزرگ‌نمایی:</strong> صحنه را با ماوس یا انگشت بکش و با چرخ ماوس یا دو انگشت نزدیک‌تر شو.</span>
        </li>
        <li>
          <Telescope size={15} />
          <span><strong>کاوش:</strong> روی هر سیاره یا سیارک (یا برچسبش) بزن تا دوربین به آن نزدیک شود و کارت اطلاعاتش باز شود.</span>
        </li>
        <li>
          <Lightbulb size={15} />
          <span><strong>چالش:</strong> سیاره یا سیارکی که به معما می‌خورد را انتخاب کن؛ پاسخ درست ۱۰ امتیاز دارد و راهنما ۳ امتیاز کم می‌کند.</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(startMode)}>
          <Sparkles size={18} />
          {startMode === 'explore' ? 'شروع کاوش' : startMode === 'real' ? 'ورود به مدل واقعی' : 'شروع چالش'}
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
function SolarHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide className="solar-modal">
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای منظومهٔ شمسی</h2>
      <p className="modal-sub">
        منظومهٔ شمسی ما یک ستاره (خورشید)، هشت سیاره، قمرها، سیارک‌ها، اجرام یخی کمربند کویپر و دنباله‌دارها دارد.
        سیاره‌ها به ترتیب فاصله از خورشید عبارت‌اند از: عطارد، ناهید، زمین، مریخ، مشتری، کیوان، اورانوس و نپتون.
        چهار سیارک سرشناس کمربند (سرس، وستا، پالاس و هیگیا) و شش سیارهٔ کوتوله/جسم کویپر (پلوتو، اریس، هائومیا، ماکماکه، کوآئوار و آرّوکوث) هم قابل انتخاب‌اند.
        فراتر از آن‌ها ابر اورت و شش دنباله‌دار نامدار با موقعیت شبیه‌سازی‌شده برای تاریخ دلخواه در صحنه دیده می‌شوند.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Compass size={14} /> چالش کارآگاه</h4>
          <ul className="tip-list s-help-list">
            <li><span>در هر مرحله یک نشانه می‌بینی؛ سیاره، خورشید یا سیارکی را که به آن می‌خورد در صحنه پیدا کن و انتخاب کن.</span></li>
            <li><span>اگر اشتباه انتخاب کنی، ۲ امتیاز کم می‌شود و راهنمای کوچکی نمایش داده می‌شود؛ می‌توانی دوباره امتحان کنی.</span></li>
            <li><span>پاسخ درست در تلاش اول ۱۰ امتیاز و پس از یک اشتباه ۵ امتیاز دارد.</span></li>
            <li><span>در پایان، درجهٔ کارآگاهی‌ات را بر اساس تعداد پاسخ‌های درست از تلاش اول می‌گیری.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Info size={14} /> نکته‌های علمی</h4>
          <ul className="tip-list s-help-list">
            <li><span>خورشید ۹۹٫۸٪ جرم کل منظومه را در خود دارد و سیاره‌ها به دور آن می‌چرخند.</span></li>
            <li><span>چهار سیارهٔ نزدیک (عطارد، ناهید، زمین، مریخ) سنگی‌اند و چهار سیارهٔ دورتر غول‌های گازی و یخی هستند.</span></li>
            <li><span>کمربند سیارک‌ها میان مدار مریخ و مشتری قرار دارد؛ در صحنه هم ذرات ریز و هم صخره‌های سه‌بعدی و چهار سیارک نام‌دار (سرس، وستا، پالاس، هیگیا) دیده می‌شوند و می‌توانی آن‌ها را انتخاب کنی.</span></li>
            <li><span>فراتر از نپتون کمربند کویپر با سیارات کوتوله (پلوتو، اریس، هائومیا، ماکماکه، کوآئوار و آرّوکوث) و سپس ابر اورت قرار دارد؛ با دکمه‌های «نما» در صحنه به آن‌ها سفر کن و در دانشنامه درباره‌شان بخوان.</span></li>
            <li><span>دنباله‌دارها بر پایهٔ عناصر مداری بیضوی واقعی حرکت می‌کنند (برای خوانایی، خط مدارشان رسم نمی‌شود)؛ نوار «زمان دنباله‌دارها» تاریخ هجری شمسی موقعیتشان را تغییر می‌دهد و می‌توانی گذر زمان را پخش کنی.</span></li>
            <li><span>اندازه‌ها و فاصله‌ها برای نمایش بهتر تغییر کرده‌اند (و فاصله‌های فراتر از نپتون فشرده شده‌اند)؛ مثلاً زمین در واقعیت ۱۰۹ برابر کوچک‌تر از خورشید است.</span></li>
            <li><span>در بخش «مدل واقعی منظومه شمسی» خورشید در فضا حرکت می‌کند و سیاره‌ها هم دور آن می‌چرخند و هم همراه آن پیش می‌روند؛ این بخش هم نمایشی و فشرده است و اعداد واقعی در کارت هر سیاره آمده است.</span></li>
            <li><span>در شروع کاوش، سیارک‌ها، کمربند کویپر، ابر اورت و دنباله‌دارها پنهان‌اند تا صحنه تمیز بماند؛ با دکمه‌های بخش «لایه‌ها» هر کدام را روشن کن. دکمهٔ «قمرها» هم قمرهای اصلی سیارات را دور آن‌ها نشان می‌دهد (پیش‌فرض خاموش).</span></li>
          </ul>
        </div>
      </div>
      <h4 className="modal-section-title"><Star size={14} /> درجات کارآگاهی</h4>
      <p className="s-help-text">
        اگر ۸۵٪ یا بیشتر معماها را از تلاش اول درست حل کنی، «کارآگاه افسانه‌ای منظومه» می‌شوی؛
        با ۵۵٪ به بالا «کاوشگر تیزبین» و کمتر از آن «کارآگاهی تازه‌کار» هستی.
      </p>
      <p className="solar-credit">
        بافت‌های واقعی سیارات از Solar System Scope (مجوز CC BY 4.0) گرفته شده‌اند و همراه بازی میزبانی می‌شوند.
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
function SolarEndModal({ stats, onRestart, onExplore, onExit }) {
  const { score, firstTry, wrong, skipped, hints, total, elapsed, isRecord, best, stars, queue } = stats;
  const pctVal = Math.round((firstTry / Math.max(1, total)) * 100);
  const rank = stars === 3 ? 'کارآگاه افسانه‌ای منظومه' : stars === 2 ? 'کاوشگرِ تیزبین' : 'کارآگاهِ تازه‌کار';
  const message =
    stars === 3
      ? 'معماها را یکی پس از دیگری با دقت حل کردی؛ منظومهٔ شمسی را مثل کف دست می‌شناسی!'
      : stars === 2
        ? 'خوب بود! بیشتر سیاره‌ها و سیارک‌ها را درست شناختی؛ با کمی کاوش بیشتر در بخش آزاد، عالی می‌شوی.'
        : 'هر بار که در منظومه می‌چرخی، سیاره‌ها و سیارک‌ها را بهتر می‌شناسی؛ یک دور در «کاوش آزاد» بزن و بعد دوباره امتحان کن!';
  return (
    <>
      <Modal label="نتیجه چالش" hideClose wide className="solar-modal">
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="m-result-body">
          <ScoreRing value={pctVal} size={112} stroke={9} color="var(--coral)">
            <div>
              <div style={{ fontSize: 28, color: 'var(--coral)' }}>{toFa(pctVal)}٪</div>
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
              <span className="stat-box__lbl">انتخاب اشتباه</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num cyan">{formatClock(elapsed)}</span>
              <span className="stat-box__lbl">زمان چالش</span>
            </div>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__title"><Sparkles size={13} /> اجرامی که این دور شناختی</div>
          <div className="tag-row">
            {queue.map((id) => (
              <span key={id} className="chip"><span style={{ color: BODY_BY_ID[id].color }}>●</span> {BODY_BY_ID[id].fa}</span>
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
          <button type="button" className="btn btn-ghost" onClick={onExplore}>کاوش آزاد</button>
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
const LAYER_DEFS = [
  { id: 'asteroids', fa: 'سیارک‌ها', region: 'asteroids' },
  { id: 'kuiper', fa: 'کمربند کویپر', region: 'kuiper' },
  { id: 'oort', fa: 'ابر اورت', region: 'oort' },
  { id: 'comets', fa: 'دنباله‌دارها', region: 'comets' },
  { id: 'moons', fa: 'قمرها', region: 'moons' },
];
// همهٔ لایه‌های کمکی در شروع خاموش‌اند تا صحنهٔ اصلی فقط خورشید و هشت سیاره باشد
const DEFAULT_LAYERS = { asteroids: false, kuiper: false, oort: false, comets: false, moons: false };
// در چالش کارآگاه سیارک‌ها و اجرام کویپر برای پیدا شدن لازم‌اند و روشن شروع می‌کنند
const QUIZ_LAYERS = { asteroids: true, kuiper: true, oort: false, comets: false, moons: false };
const layerOfBody = (id) => {
  const b = BODY_BY_ID[id];
  if (b) return b.shape === 'asteroid' ? 'asteroids' : b.shape === 'kuiper' ? 'kuiper' : null;
  return COMET_BY_ID[id] ? 'comets' : null;
};
const COMET_SPEEDS = [
  { dps: 15, fa: '۱۵ روز/ث' },
  { dps: 60, fa: '۶۰ روز/ث' },
  { dps: 400, fa: '۴۰۰ روز/ث' },
];
const JALALI_YEARS = Array.from({ length: 31 }, (_, i) => 1395 + i);

function todayJalali() {
  const n = new Date();
  const j = gregorianToJalali(n.getFullYear(), n.getMonth() + 1, n.getDate());
  return { jy: j.jy, jm: j.jm, jd: j.jd };
}
function daysInJalaliMonth(jm) {
  return jm <= 6 ? 31 : jm <= 11 ? 30 : 29;
}
function jdToJalali(jd) {
  const d = new Date((jd - 2440587.5) * 86400000);
  const j = gregorianToJalali(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  return { jy: j.jy, jm: j.jm, jd: j.jd };
}

export default function SolarGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const viewListenersRef = useRef(new Set());
  const cbRef = useRef({});

  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [mode, setMode] = useState('explore'); // explore | real | quiz
  const [startMode, setStartMode] = useState('explore');
  const [selectedBody, setSelectedBody] = useState(null);
  const [hoverBody, setHoverBody] = useState(null);
  const [cardOpen, setCardOpen] = useState(true);
  const [cardCollapsed, setCardCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 860);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);
  const [attempts, setAttempts] = useState(0);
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
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);

  // کویپر، ابر اورت و دنباله‌دارها
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [factsOpen, setFactsOpen] = useState(false);
  const [factsTab, setFactsTab] = useState('kuiper');
  const [cometDate, setCometDate] = useState(todayJalali);
  const [cometJD, setCometJD] = useState(() => {
    const d = todayJalali();
    return jalaliToJulianDay(d.jy, d.jm, d.jd);
  });
  const [cometPlaying, setCometPlaying] = useState(false);
  const [cometSpeedIdx, setCometSpeedIdx] = useState(1);
  const cometPlayingRef = useRef(false);
  cometPlayingRef.current = cometPlaying;

  const elapsedRef = useRef(0);
  elapsedRef.current = elapsed;
  const answeredRef = useRef(false);
  answeredRef.current = answered;
  const wrongTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);

  const quizBody = mode === 'quiz' ? BODY_BY_ID[queue[idx]] : null;
  const total = queue.length;
  const isLast = idx + 1 >= total;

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
    onBodyHover: (id) => {
      setHoverBody(id);
      apiRef.current?.setHover(id);
    },
    onBodyClick: (id) => cbRef.current._click?.(id),
    onBackgroundClick: () => cbRef.current._bg?.(),
    onCometDate: (jd) => cbRef.current._cometDate?.(jd),
  };
  cbRef.current._cometDate = (jd) => {
    setCometJD(jd);
    setCometDate(jdToJalali(jd));
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    let cancelled = false;
    setSceneReady(false);
    setLoadProgress(0);
    setWebglError(false);
    try {
      sceneApi = createSolarScene(container, {
        onViewChange: () => cbRef.current.onViewChange(),
        onBodyHover: (id) => cbRef.current.onBodyHover(id),
        onBodyClick: (id) => cbRef.current.onBodyClick(id),
        onBackgroundClick: () => cbRef.current.onBackgroundClick(),
        onCometDate: (jd) => cbRef.current.onCometDate(jd),
        onProgress: (p) => {
          if (!cancelled) setLoadProgress(p);
        },
        onReady: () => {
          if (!cancelled) setSceneReady(true);
        },
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__solarApi = sceneApi;
    setApi(sceneApi);
    return () => {
      cancelled = true;
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__solarApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, []);

  /* ---------- هم‌گام‌سازی لایه‌ها و زمان دنباله‌دارها ---------- */
  useEffect(() => {
    if (!api) return;
    api.setLayers(layers);
  }, [api, layers]);
  // وقتی بخش «مدل واقعی» روی صحنه است، حلقهٔ رندر مدل آموزشی متوقف می‌ماند
  useEffect(() => {
    if (!api) return;
    api.setSuspended(mode === 'real');
  }, [api, mode]);
  useEffect(() => {
    if (!api) return;
    api.setCometPlaying(cometPlaying);
  }, [api, cometPlaying]);
  useEffect(() => {
    if (!api) return;
    api.setCometSpeed(COMET_SPEEDS[cometSpeedIdx].dps);
  }, [api, cometSpeedIdx]);

  const applyCometDate = useCallback(
    (next, extra = {}) => {
      const date = { ...next, jd: Math.min(next.jd, daysInJalaliMonth(next.jm)) };
      const jd = jalaliToJulianDay(date.jy, date.jm, date.jd);
      setCometDate(date);
      setCometJD(jd);
      setCometPlaying(false);
      apiRef.current?.setCometJD(jd, { playing: false, ...extra });
    },
    []
  );

  const handleCometField = useCallback(
    (field, value) => {
      sounds.click();
      applyCometDate({ ...cometDate, [field]: Number(value) });
    },
    [cometDate, applyCometDate]
  );

  const handleCometToday = useCallback(() => {
    sounds.click();
    applyCometDate(todayJalali());
  }, [applyCometDate]);

  const toggleCometPlay = useCallback(() => {
    sounds.click();
    setCometPlaying((v) => !v);
  }, []);

  const cycleCometSpeed = useCallback(() => {
    sounds.click();
    setCometSpeedIdx((i) => (i + 1) % COMET_SPEEDS.length);
  }, []);

  const toggleLayer = useCallback(
    (id) => {
      sounds.click();
      const nextOn = !layers[id];
      setLayers((prev) => ({ ...prev, [id]: nextOn }));
      apiRef.current?.setLayers({ [id]: nextOn });
      if (nextOn) {
        setSelectedBody(null);
        apiRef.current?.setSelected(null);
        apiRef.current?.focusRegion(id);
        showToast(
          id === 'oort'
            ? 'ابر اورت: پوستهٔ کروی یخی در ۲٬۰۰۰ تا ۱۰۰٬۰۰۰ واحد نجومی (نمایش فشرده)'
            : id === 'kuiper'
              ? 'کمربند کویپر: سیارات کوتوله و اجرام یخی فراتر از نپتون'
              : id === 'asteroids'
                ? 'سیارک‌ها: کمربند سیارک‌ها و چهار سیارک سرشناس (سرس، وستا، پالاس، هیگیا)'
                : id === 'moons'
                  ? 'قمرها: قمرهای اصلی سیارات — برای دیدن نام قمرها روی سیاره بزن یا نزدیکش شو'
                  : 'دنباله‌دارها: موقعیت شبیه‌سازی‌شده در تاریخ انتخابی',
          'info',
          2600
        );
      } else if (selectedBody && layerOfBody(selectedBody) === id) {
        // اگر جسم انتخاب‌شده با خاموش‌کردن لایه پنهان شد، انتخاب و فوکوس هم پاک می‌شود
        sounds.panelClose();
        setSelectedBody(null);
        setHoverBody(null);
        apiRef.current?.setSelected(null);
        apiRef.current?.setHover(null);
        apiRef.current?.focusOverview();
      }
    },
    [layers, showToast, selectedBody]
  );

  const focusLayer = useCallback(
    (region) => {
      sounds.click();
      if (region !== 'inner' && !layers[region]) {
        const patch = { [region]: true };
        setLayers((prev) => ({ ...prev, ...patch }));
        apiRef.current?.setLayers(patch);
      }
      setSelectedBody(null);
      apiRef.current?.setSelected(null);
      apiRef.current?.focusRegion(region);
    },
    [layers]
  );

  const openFacts = useCallback((tab = 'kuiper') => {
    sounds.click();
    setFactsTab(tab);
    setFactsOpen(true);
  }, []);

  const showInScene = useCallback(
    (region) => {
      sounds.click();
      setFactsOpen(false);
      const patch = region === 'oort' ? { oort: true } : { kuiper: true };
      setLayers((prev) => ({ ...prev, ...patch }));
      apiRef.current?.setLayers(patch);
      if (mode === 'explore') {
        setSelectedBody(null);
        apiRef.current?.setSelected(null);
      }
      apiRef.current?.focusRegion(region);
    },
    [mode]
  );

  /* ---------- زمان‌سنج (فقط چالش) ---------- */
  useEffect(() => {
    if (phase !== 'playing' || mode !== 'quiz' || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, mode, endStats]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(wrongTimerRef.current);
    },
    []
  );

  /* ---------- شروع حالت‌ها ---------- */
  const enterExplore = useCallback(() => {
    clearTimeout(wrongTimerRef.current);
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    setMode('explore');
    setPhase('playing');
    setSelectedBody(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setEndStats(null);
    setCardOpen(true);
    setSelectedBody(null);
    setLayers(DEFAULT_LAYERS);
    setCometPlaying(false);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setSelected(null);
    sceneApi?.setLayers(DEFAULT_LAYERS);
    sceneApi?.setCometPlaying(false);
    sceneApi?.focusOverview();
  }, []);

  const startQuiz = useCallback(() => {
    clearTimeout(wrongTimerRef.current);
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    const q = shuffle(BODIES.map((b) => b.id));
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
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setEndStats(null);
    setSelectedBody(null);
    setCardOpen(true);
    setLayers(QUIZ_LAYERS);
    setCometPlaying(false);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setSelected(null);
    sceneApi?.setLayers(QUIZ_LAYERS);
    sceneApi?.setCometPlaying(false);
    sceneApi?.focusOverview();
    showToast('چالش کارآگاه آغاز شد — نشانه را بخوان و سیاره، سیارک یا سیارهٔ کوتولهٔ درست را پیدا کن', 'info', 2600);
  }, [showToast]);

  const enterReal = useCallback(() => {
    clearTimeout(wrongTimerRef.current);
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    setMode('real');
    setPhase('playing');
    setSelectedBody(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempts(0);
    setShowHint(false);
    setEndStats(null);
    setHoverBody(null);
    setCardOpen(true);
    setLayers(DEFAULT_LAYERS);
    setCometPlaying(false);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setSelected(null);
    sceneApi?.setHover(null);
    sceneApi?.setLayers(DEFAULT_LAYERS);
    sceneApi?.setCometPlaying(false);
    sceneApi?.focusOverview();
    showToast('مدل واقعی منظومه شمسی: خورشید در حرکت است و سیاره‌ها همراه آن پیش می‌روند', 'info', 2800);
  }, [showToast]);

  const handleStart = useCallback(
    (chosen) => {
      sounds.unlock();
      sounds.startAmbience('space', { volume: 0.85 });
      if (chosen === 'quiz') startQuiz();
      else if (chosen === 'real') enterReal();
      else enterExplore();
    },
    [startQuiz, enterExplore, enterReal]
  );

  /* ---------- پایان چالش ---------- */
  const finishGame = useCallback(
    (finalScore, finalFirst, finalWrong, finalSkipped, finalHints, q) => {
      const n = q.length;
      const ratio = finalFirst / Math.max(1, n);
      const stars = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
      const { best, isRecord } = submitBest('solar', 'quiz', finalScore);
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
      sounds.gameComplete();
      if (isRecord) setTimeout(() => sounds.record(), 750);
    },
    []
  );

  /* ---------- انتخاب جسم ---------- */
  const selectExplore = useCallback(
    (id) => {
      if (mode !== 'explore' || phase !== 'playing') return;
      const b = INFO_BY_ID[id];
      if (!b) return;
      sounds.select();
      setSelectedBody(id);
      setCardOpen(true);
      setHoverBody(null);
      const sceneApi = apiRef.current;
      sceneApi?.setHover(null);
      sceneApi?.setSelected(id);
      sceneApi?.focusBody(id);
    },
    [mode, phase]
  );

  const clearExploreSelection = useCallback(() => {
    setSelectedBody(null);
    const sceneApi = apiRef.current;
    sceneApi?.setSelected(null);
    sceneApi?.focusOverview();
  }, []);

  const handleBodyClick = useCallback(
    (id) => {
      if (phase !== 'playing') return;
      if (mode === 'explore') {
        selectExplore(id);
        return;
      }
      // حالت چالش
      if (answeredRef.current || !quizBody) return;
      const target = quizBody.id;
      if (id === target) {
        const first = attempts === 0;
        const newScore = score + (first ? 10 : 5);
        setScore(newScore);
        setRight((r) => r + 1);
        if (first) setFirstTry((f) => f + 1);
        setAnswered(true);
        answeredRef.current = true;
        setAnsweredCorrect(true);
        setShowHint(false);
        setCardOpen(true);
        sounds.correct();
        const sceneApi = apiRef.current;
        sceneApi?.clearAnswer();
        sceneApi?.setAnswer(id, true);
        sceneApi?.setSelected(null);
        sceneApi?.focusBody(id);
        showToast(`آفرین! ${quizBody.fa} پاسخ درست بود • ${first ? '+۱۰' : '+۵'} امتیاز`, 'success', 1800);
      } else {
        const wrongBody = INFO_BY_ID[id] || { fa: 'جسم' };
        const newWrong = wrong + 1;
        setWrong(newWrong);
        setAttempts((a) => a + 1);
        setScore((s) => Math.max(0, s - 2));
        setShowHint(true);
        sounds.wrong();
        const sceneApi = apiRef.current;
        sceneApi?.setAnswer(id, false);
        clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = setTimeout(() => {
          if (!answeredRef.current) apiRef.current?.clearAnswer();
        }, 1200);
        showToast(`${wrongBody.fa} نیست! ${quizBody.hint}`, 'error', 3000);
      }
    },
    [phase, mode, quizBody, attempts, score, wrong, selectExplore, showToast]
  );
  cbRef.current._click = handleBodyClick;

  const handleBackgroundClick = useCallback(() => {
    if (phase !== 'playing' || mode !== 'explore') return;
    if (selectedBody) {
      sounds.panelClose();
      clearExploreSelection();
    }
  }, [phase, mode, selectedBody, clearExploreSelection]);
  cbRef.current._bg = handleBackgroundClick;

  const handleHint = useCallback(() => {
    if (mode !== 'quiz' || answered || !quizBody) return;
    setShowHint(true);
    setHintsUsed((h) => h + 1);
    setScore((s) => Math.max(0, s - 3));
    sounds.hint();
    showToast(`راهنما: ${quizBody.hint}`, 'info', 3200);
  }, [mode, answered, quizBody, showToast]);

  const handleSkip = useCallback(() => {
    if (mode !== 'quiz' || answered || !quizBody) return;
    clearTimeout(wrongTimerRef.current);
    setAnswered(true);
    answeredRef.current = true;
    setAnsweredCorrect(false);
    setSkipped((s) => s + 1);
    setShowHint(false);
    setCardOpen(true);
    sounds.reveal();
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setAnswer(quizBody.id, true);
    sceneApi?.setSelected(null);
    sceneApi?.focusBody(quizBody.id);
  }, [mode, answered, quizBody]);

  const handleNext = useCallback(() => {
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
    setShowHint(false);
    setCardOpen(true);
    setHoverBody(null);
    const sceneApi = apiRef.current;
    sceneApi?.clearAnswer();
    sceneApi?.setAnswer(null, true);
    sceneApi?.setSelected(null);
    sceneApi?.setHover(null);
    sceneApi?.focusOverview();
  }, [answered, isLast, score, firstTry, wrong, skipped, hintsUsed, queue, finishGame]);

  const handleResetView = useCallback(() => {
    sounds.click();
    setSelectedBody(null);
    setHoverBody(null);
    const sceneApi = apiRef.current;
    sceneApi?.setSelected(null);
    sceneApi?.setHover(null);
    if (mode === 'explore' || answered || phase !== 'playing') {
      sceneApi?.focusOverview();
      sceneApi?.resetView();
    } else {
      sceneApi?.resetView();
    }
  }, [mode, answered, phase]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- کارت اطلاعات ---------- */
  const cardBodyId = mode === 'explore' ? selectedBody : answered ? queue[idx] : null;
  const cardBody = cardBodyId ? INFO_BY_ID[cardBodyId] : null;
  const showCard = !!cardBody && (mode === 'explore' ? cardOpen : true);
  const cometExtra = (() => {
    if (!cardBody || cardBody.kind !== 'comet') return null;
    const h = cometHeliocentricAu(cardBody, cometJD);
    const earthDist = cometEarthDistanceAu(cardBody, cometJD);
    return {
      title: `موقعیت شبیه‌سازی‌شده در ${formatJalali(cometDate.jy, cometDate.jm, cometDate.jd)}`,
      rows: [
        ['فاصله از خورشید', `${toFa(h.rAu.toFixed(2))} واحد نجومی`],
        ['فاصله از زمین (تقریبی)', `${toFa(earthDist.toFixed(2))} واحد نجومی`],
        ['فاصلهٔ نجومی (کیلومتر)', `${toFaInt((h.rAu * 149.6).toFixed(0))} میلیون کیلومتر`],
        ['فاصلهٔ نمایشی در صحنه', `${toFa(displayRadiusForAu(h.rAu).toFixed(1))} واحد (فشرده)`],
      ],
    };
  })();

  const modeLabel = mode === 'explore' ? 'کاوش آزاد' : mode === 'real' ? 'مدل واقعی منظومه شمسی' : 'چالش کارآگاه';
  const questionDots = queue.map((_, i) => i);

  return (
    <div className="app-root solar-root">
      <TopBar
        title="کارآگاه منظومهٔ شمسی"
        icon={<Globe2 size={20} />}
        onExit={onExit}
        actions={
          <>
            {mode !== 'real' && (
              <IconButton label="بازنشانی نما" onClick={handleResetView} className="hide-xs">
                <RotateCcw size={16} />
              </IconButton>
            )}
            {phase === 'playing' && mode === 'explore' && (
              <IconButton
                label={controlsOpen ? 'بستن کنترل‌ها' : 'کنترل‌ها: لایه‌ها، نماها و زمان دنباله‌دارها'}
                onClick={() => {
                  sounds.click();
                  setControlsOpen((v) => !v);
                }}
                className={controlsOpen ? 'active' : ''}
              >
                <SlidersHorizontal size={17} />
              </IconButton>
            )}
            <IconButton label="راهنما (۳ امتیاز)" onClick={handleHint} disabled={mode !== 'quiz' || phase !== 'playing' || answered}>
              <Lightbulb size={17} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={handleHelp}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && mode === 'quiz' && (
          <>
            <StatChip tone="gold" icon={<Compass size={13} />} value={modeLabel} />
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
            <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="درست" value={toFa(right)} />
            {wrong > 0 && <StatChip tone="bad" icon={<XCircle size={13} />} label="اشتباه" value={toFa(wrong)} />}
            <StatChip tone="cyan" label="معما" value={`${toFa(idx + 1)}/${toFa(total)}`} />
            <StatChip icon={<Clock size={13} />} value={formatClock(elapsed)} />
          </>
        )}
      </TopBar>

      {/* نوار حالت */}
      {phase !== 'start' && (
        <div className="s-modebar">
          <div className="s-switch" role="tablist" aria-label="حالت بازی">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'explore'}
              className={`s-switch__btn ${mode === 'explore' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'explore') {
                  sounds.click();
                  enterExplore();
                }
              }}
            >
              <Telescope size={15} />
              کاوش آزاد
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'real'}
              aria-label="مدل واقعی منظومه شمسی"
              title="مدل واقعی منظومه شمسی"
              className={`s-switch__btn ${mode === 'real' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'real') {
                  sounds.click();
                  enterReal();
                }
              }}
            >
              <Orbit size={15} />
              مدل واقعی
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              className={`s-switch__btn ${mode === 'quiz' ? 'active' : ''}`}
              onClick={() => {
                if (mode !== 'quiz') {
                  sounds.click();
                  startQuiz();
                }
              }}
            >
              <Compass size={15} />
              چالش کارآگاه
            </button>
          </div>
          {mode === 'explore' ? (
            <p className="s-modebar__desc">روی هر سیاره یا سیارک بزن تا دوربین نزدیکش شود و کارت اطلاعاتش را ببینی.</p>
          ) : mode === 'real' ? (
            <p className="s-modebar__desc">خورشید در فضا حرکت می‌کند؛ سیاره‌ها دور آن می‌چرخند و همراه آن پیش می‌روند.</p>
          ) : (
            <>
              <div className="s-dots" aria-label="پیشرفت معماها">
                {questionDots.map((i) => (
                  <span
                    key={i}
                    className={`s-dot ${i < idx ? 'done' : i === idx ? 'current' : ''} ${i === idx && answered ? 'answered' : ''}`}
                  />
                ))}
              </div>
              <p className="s-modebar__desc">سیاره یا سیارکی را که به معما می‌خورد در صحنه پیدا کن و انتخاب کن.</p>
            </>
          )}
        </div>
      )}

      {/* صحنه */}
      <div className="scene-wrap solar-scene">
        <div className="scene-container solar-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن منظومهٔ شمسی، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading s-loader" role="status" aria-live="polite">
              <span className="s-loader__title">در حال زایش منظومهٔ شمسی…</span>
              <div className="s-loader__bar" aria-hidden="true">
                <i style={{ width: `${Math.round(Math.max(0.05, loadProgress) * 100)}%` }} />
              </div>
              <span className="s-loader__pct">{toFa(Math.round(loadProgress * 100))}٪</span>
            </div>
          )}
        </div>

        {api && mode !== 'real' && (
          <SolarOverlay
            api={api}
            subscribeView={subscribeView}
            mode={mode}
            selectedBody={selectedBody}
            hoverBody={hoverBody}
            answered={answered}
            targetId={mode === 'quiz' && answered ? queue[idx] : null}
            onSelect={(id) => {
              if (mode === 'explore') selectExplore(id);
              else handleBodyClick(id);
            }}
          />
        )}
        <div className="scene-vignette" />

        {/* بخش مدل واقعی منظومه شمسی: خورشید متحرک و سیاره‌های همراه */}
        {phase === 'playing' && mode === 'real' && <RealSolarModel />}

        {/* معمای چالش */}
        {phase === 'playing' && mode === 'quiz' && quizBody && (
          <div className={`s-task ${answered ? 'is-answered' : ''}`}>
            <div className="s-task__kicker">
              <Compass size={13} />
              معمای {toFa(idx + 1)} از {toFa(total)}
            </div>
            <p className="s-task__clue">{quizBody.clue}</p>
            {showHint && !answered && (
              <div className="s-task__hint">
                <Lightbulb size={13} />
                {quizBody.hint}
              </div>
            )}
          </div>
        )}

        {/* کارت اطلاعات */}
        {phase === 'playing' && showCard && cardBody && (
          <BodyCard
            body={cardBody}
            mode={mode}
            answered={answered}
            correct={answeredCorrect}
            isLast={isLast}
            onClose={() => {
              if (mode === 'explore') {
                sounds.panelClose();
                setCardOpen(false);
                clearExploreSelection();
              }
            }}
            onNext={handleNext}
            extraFacts={cometExtra ? cometExtra.rows : null}
            extraTitle={cometExtra ? cometExtra.title : ''}
            onExploreMore={() => {
              sounds.click();
              clearExploreSelection();
            }}
            collapsed={cardCollapsed}
            onToggleCollapse={() => {
              sounds.click();
              setCardCollapsed((v) => !v);
            }}
          />
        )}

        {/* لایه‌ها، نماها و زمان دنباله‌دارها (کاوش) */}
        {phase === 'playing' && mode === 'explore' && (
          <div className={`s-tools ${controlsOpen ? 'is-open' : ''}`}>
            <div className="s-layers panel" role="group" aria-label="لایه‌ها و نماهای منظومه">
              <div className="s-layers__row">
                {LAYER_DEFS.map((l) => {
                  const on = !!layers[l.id];
                  return (
                    <button
                      key={l.id}
                      type="button"
                      className={`s-layerbtn ${on ? 'is-on' : 'is-off'}`}
                      aria-pressed={on}
                      onClick={() => toggleLayer(l.id)}
                      title={`${on ? 'پنهان‌کردن' : 'نمایش'} ${l.fa}`}
                    >
                      {on ? <Eye size={12} /> : <EyeOff size={12} />}
                      {l.fa}
                    </button>
                  );
                })}
                <button type="button" className="s-layerbtn s-layerbtn--book" onClick={() => openFacts('kuiper')} title="دانشنامهٔ کویپر و اورت">
                  <BookOpen size={12} />
                  دانشنامه
                </button>
              </div>
              <div className="s-layers__views">
                <span><Layers size={11} /> نما:</span>
                <button type="button" onClick={() => focusLayer('inner')}>سیارات</button>
                <button type="button" onClick={() => focusLayer('asteroids')}>سیارک‌ها</button>
                <button type="button" onClick={() => focusLayer('kuiper')}>کویپر</button>
                <button type="button" onClick={() => focusLayer('oort')}>ابر اورت</button>
                <button type="button" onClick={() => focusLayer('comets')}>دنباله‌دارها</button>
                <button type="button" onClick={() => focusLayer('moons')}>قمرها</button>
              </div>
            </div>

            {layers.comets && (
              <div className="s-cometbar panel" role="group" aria-label="زمان دنباله‌دارها">
                <div className="s-cometbar__row">
                  <span className="s-cometbar__title"><CalendarDays size={13} /> زمان دنباله‌دارها</span>
                  <select value={cometDate.jd} onChange={(e) => handleCometField('jd', e.target.value)} aria-label="روز هجری شمسی">
                    {Array.from({ length: daysInJalaliMonth(cometDate.jm) }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>{toFa(d)}</option>
                    ))}
                  </select>
                  <select value={cometDate.jm} onChange={(e) => handleCometField('jm', e.target.value)} aria-label="ماه هجری شمسی">
                    {JALALI_MONTHS.map((m, i) => (
                      <option key={m} value={i + 1}>{m}</option>
                    ))}
                  </select>
                  <select value={cometDate.jy} onChange={(e) => handleCometField('jy', e.target.value)} aria-label="سال هجری شمسی">
                    {JALALI_YEARS.map((y) => (
                      <option key={y} value={y}>{toFa(y)}</option>
                    ))}
                  </select>
                  <button type="button" className="s-cb-btn" onClick={handleCometToday} title="رفتن به امروز" aria-label="رفتن به امروز">
                    <RotateCcw size={13} />
                  </button>
                  <button
                    type="button"
                    className={`s-cb-btn s-cb-play ${cometPlaying ? 'is-playing' : ''}`}
                    onClick={toggleCometPlay}
                    title={cometPlaying ? 'توقف گذر زمان' : 'پخش گذر زمان'}
                    aria-label={cometPlaying ? 'توقف گذر زمان' : 'پخش گذر زمان'}
                  >
                    {cometPlaying ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button type="button" className="s-cb-speed" onClick={cycleCometSpeed} title="تغییر سرعت گذر زمان (روز در ثانیه)">
                    {COMET_SPEEDS[cometSpeedIdx].fa}
                  </button>
                </div>
                <div className="s-cometbar__chips" role="group" aria-label="دنباله‌دارهای نامدار">
                  {COMETS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`s-cometchip ${selectedBody === c.id ? 'active' : ''}`}
                      style={{ '--cc': c.color }}
                      onClick={() => selectExplore(c.id)}
                    >
                      <i />
                      {c.fa.replace('دنباله‌دار ', '')}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* اکشن‌های چالش */}
        {phase === 'playing' && mode === 'quiz' && !answered && (
          <div className="s-actions">
            <button type="button" className="btn btn-ghost" onClick={handleHint}>
              <Lightbulb size={15} />
              راهنما
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleSkip}>
              رد کردن
            </button>
          </div>
        )}

        {/* چیپ‌های کاوش */}
        {phase === 'playing' && mode === 'explore' && (
          <div className="s-chips" role="group" aria-label="رفتن به اجرام منظومه">
            <button
              type="button"
              className={`s-chip s-chip--all ${selectedBody === null ? 'active' : ''}`}
              onClick={() => {
                sounds.click();
                clearExploreSelection();
              }}
            >
              <Compass size={13} />
              نمای کلی
            </button>
            {BODIES.filter((b) => {
              if (b.shape === 'asteroid') return !!layers.asteroids;
              if (b.shape === 'kuiper') return !!layers.kuiper;
              return true;
            }).map((b) => (
              <button
                key={b.id}
                type="button"
                className={`s-chip ${selectedBody === b.id ? 'active' : ''}`}
                style={{ '--bc': b.color }}
                onClick={() => selectExplore(b.id)}
              >
                <span className="s-chip__dot" />
                {b.fa}
              </button>
            ))}
          </div>
        )}

        {/* رهنمای کوچک کاوش */}
        {phase === 'playing' && mode === 'explore' && selectedBody === null && (
          <div className="s-tip">
            <Telescope size={13} />
            روی سیاره‌ها بزن یا نامشان را از نوار پایین انتخاب کن
          </div>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && (
        <SolarStartModal startMode={startMode} setStartMode={setStartMode} onStart={handleStart} onExit={onExit} />
      )}
      {phase === 'ended' && endStats && (
        <SolarEndModal
          stats={endStats}
          onRestart={startQuiz}
          onExplore={enterExplore}
          onExit={onExit}
        />
      )}
      {helpOpen && <SolarHelpModal onClose={() => setHelpOpen(false)} />}
      {factsOpen && (
        <SolarFactsModal
          tab={factsTab}
          setTab={setFactsTab}
          onClose={() => setFactsOpen(false)}
          onShowInScene={showInScene}
        />
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
