import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Atom,
  Award,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  CircleHelp,
  Clock,
  Crosshair,
  Flame,
  Gauge,
  Globe2,
  Heart,
  Info,
  Mountain,
  Navigation,
  Orbit,
  Radiation,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Target,
  Thermometer,
  Trophy,
  Volume2,
  VolumeX,
  Weight,
  Wind,
  Zap,
} from 'lucide-react';
import { createAliensScene } from './aliensScene.js';
import { HIVES, BOSSES, ENEMIES, BATTLE_PLANETS, PLANET_BY_ID } from './aliensData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { formatClock, toFa } from '../../utils/format.js';
import {
  Confetti,
  IconButton,
  Modal,
  StarRating,
  StatChip,
  Toast,
  TopBar,
} from '../../components/ui.jsx';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ENV_ICONS = {
  atmosphere: Wind,
  temperature: Thermometer,
  pressure: Gauge,
  composition: Atom,
  surface: Mountain,
  radiation: Radiation,
  gravity: Weight,
};
const ENV_LABELS = {
  atmosphere: 'نوع جو',
  temperature: 'دما',
  pressure: 'فشار سطح',
  composition: 'ترکیب اصلی',
  surface: 'شرایط سطح',
  radiation: 'شدت پرتوافشانی',
  gravity: 'گرانش',
};
function envRowsOf(planet) {
  const e = planet && planet.envInfo;
  if (!e) return [];
  return Object.keys(ENV_LABELS).map((key) => ({
    key,
    label: ENV_LABELS[key],
    value: e[key],
    Icon: ENV_ICONS[key],
  }));
}

/* ============================================================
   عقربهٔ روز/شب
============================================================ */
function SkyDial({ dayTime }) {
  const a = dayTime * Math.PI * 2;
  const isDay = Math.sin(a) > 0;
  const x = 13 + Math.cos(a) * 7.6;
  const y = 13 - Math.sin(a) * 7.6;
  return (
    <svg className="rv-dial" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <defs>
        <linearGradient id="al-sky-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isDay ? '#5a3fa8' : '#120d33'} />
          <stop offset="100%" stopColor={isDay ? '#b06a9e' : '#2a1d5c'} />
        </linearGradient>
      </defs>
      <circle cx="13" cy="13" r="12" fill="url(#al-sky-g)" stroke="rgba(190,170,255,.42)" strokeWidth="1" />
      <line x1="2.5" y1="15.5" x2="23.5" y2="15.5" stroke="rgba(255,255,255,.32)" strokeWidth="1" />
      {isDay ? (
        <circle cx={x} cy={y} r="3.2" fill="#ffcf8a" stroke="#fff0d0" strokeWidth="0.8" />
      ) : (
        <>
          <circle cx={x} cy={y} r="3" fill="#dfe7ff" />
          <circle cx={x + 1.3} cy={y - 1} r="2.6" fill="#150f38" />
          <circle cx="7" cy="7" r="0.7" fill="#fff" opacity="0.8" />
          <circle cx="19" cy="6" r="0.6" fill="#fff" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

function skyLabel(dayTime) {
  const elev = Math.sin(dayTime * Math.PI * 2);
  if (elev > 0.32) return 'روز سیاره';
  if (elev > 0.02) return dayTime < 0.25 ? 'بامداد' : 'غروب';
  if (elev > -0.16) return dayTime < 0.5 ? 'شفق بنفش' : 'شفق طلوع';
  return 'شب بیگانگان';
}

/* ============================================================
   مودال شروع
============================================================ */
function AliensStartModal({ onStart, onExit, planetId, setPlanetId }) {
  const best = getBest('aliens', 'default');
  const planet = PLANET_BY_ID[planetId] || BATTLE_PLANETS[0];
  return (
    <Modal label="شروع بازی نبرد بیگانگان" hideClose wide>
      <div className="modal-icon al-modal-icon"><Crosshair size={24} /></div>
      <h2 className="modal-title">نبرد بیگانگان</h2>
      <p className="modal-sub">
        میدان نبرد را روی یکی از چهار دنیای منظومهٔ شمسی انتخاب کن. آسمان، جو، رنگ سطح و دیدِ میدان
        از ویژگی‌های واقعی همان دنیا ساخته می‌شود؛ سه <b>کندوی بیگانه</b> در آن ریشه دوانده‌اند.
        آزادانه بگرد، نگهبانان غول‌سنگی و گله‌های خزنده را از میان بردار، هر سه کندو را نابود کن،
        <b> ملکهٔ کندو</b> و در پایان <b>سالار بیگانگان</b> را شکست بده تا سیاره آزاد شود!
      </p>

      <div className="al-planets" role="radiogroup" aria-label="انتخاب سیارهٔ میدان نبرد">
        {BATTLE_PLANETS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={p.id === planetId}
            className={`al-planet-card ${p.id === planetId ? 'selected' : ''}`}
            style={{ '--pc': p.color, '--pc2': p.accent }}
            onClick={() => {
              sounds.click();
              setPlanetId(p.id);
            }}
          >
            <span className="al-planet-card__orb" aria-hidden="true" />
            <strong>{p.fa}</strong>
            <small>{p.en} • {p.kind}</small>
            <em>{p.tagline}</em>
          </button>
        ))}
      </div>

      <div className="al-planet-info" style={{ '--pc': planet.color, '--pc2': planet.accent }}>
        <div className="al-planet-info__head">
          <strong>میدان نبرد: {planet.fa} <small>{planet.en}</small></strong>
          <span>{planet.desc}</span>
        </div>
        <div className="al-planet-info__stats">
          {planet.stats.map(([k, v]) => (
            <div key={k}><span>{k}</span><b>{v}</b></div>
          ))}
        </div>
        <div className="al-planet-info__env">
          {envRowsOf(planet).map(({ key, label, value, Icon }) => (
            <div key={key} className="al-envrow">
              <span className="al-envrow__k"><Icon size={12} /> {label}</span>
              <b>{value}</b>
            </div>
          ))}
          {planet.envInfo?.source && <small className="al-planet-info__src">منبع داده‌ها: {planet.envInfo.source}</small>}
        </div>
        {planet.creature && (
          <div className="al-creature-info">
            <div className="al-creature-info__head">
              <Bug size={14} />
              <strong>بیگانگان این دنیا: {planet.creature.fa}</strong>
            </div>
            <p>{planet.creature.desc}</p>
            <div className="al-creature-info__traits">
              {planet.creature.traits.map((tr) => (
                <span key={tr}>{tr}</span>
              ))}
            </div>
          </div>
        )}
        <ul className="al-planet-info__facts">
          {planet.facts.map((fact) => (
            <li key={fact}><Sparkles size={11} /> {fact}</li>
          ))}
        </ul>
      </div>

      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Crosshair size={17} /></span>
          <div><strong>نبرد سوم‌شخص در میدان باز</strong><small>W A S D نسبت به جهت دید حرکت می‌کند؛ با Shift دَش کن و با گوی‌های آبی وارد حالت شلیک سریع شو</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Target size={17} /></span>
          <div><strong>سه کندو، سه نگهبان</strong><small>هر کندو سرباز تازه می‌سازد و یک غول سنگی از آن محافظت می‌کند؛ با نابودی هر کندو امتیاز بزرگ و جایزه می‌گیری</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Sparkles size={17} /></span>
          <div><strong>دو غول پایانی</strong><small>با نابودی دومین کندو ملکهٔ کندو می‌رسد و پس از هر سه کندو، سالار بیگانگان؛ ضریب امتیاز تا ×۸ بالا می‌رود</small></div>
        </div>
      </div>

      <div className="al-wave-preview" aria-label="اهداف نبرد">
        {HIVES.map((h, i) => (
          <span key={h.id} className="al-wave-chip">
            <i>{toFa(i + 1)}</i>
            <span>{h.name}</span>
          </span>
        ))}
        <span className="al-wave-chip is-boss"><i>★</i><span>{BOSSES.queen.name}</span></span>
        <span className="al-wave-chip is-boss"><i>★</i><span>{BOSSES.overlord.name}</span></span>
      </div>

      <ul className="tip-list rv-controls-tips">
        <li>
          <Navigation size={15} />
          <span><strong>حرکت و دید ۳۶۰ درجه:</strong> W A S D برای حرکت نسبت به دوربین • ماوس برای نشانه‌گیری • کلیک یا Space برای شلیک • Shift برای دَش • <b>Q / E</b>، کشیدن با <b>دکمهٔ راست ماوس</b> یا بردن نشانه به لبه‌های صفحه، دوربین را می‌چرخاند تا پشت سر را هم ببینی.</span>
        </li>
        <li>
          <Zap size={15} />
          <span><strong>موبایل:</strong> اهرمک سمت چپ برای حرکت، دکمهٔ «شلیک» با نشانه‌گیری خودکار، دکمهٔ «دَش» سمت راست و کشیدن انگشت روی صحنه برای چرخاندن دید و دیدن پشت سر.</span>
        </li>
        <li>
          <Heart size={15} />
          <span><strong>رادار هم‌جهت با دید:</strong> رادار با چرخش دوربین می‌چرخد و جلوِ دید همیشه بالای آن است؛ گوی سبز جان، گوی طلایی امتیاز و گوی آبی شلیک سریع (۹ ثانیه) می‌دهد.</span>
        </li>
      </ul>

      {best > 0 && (
        <div className="rv-start-best"><Trophy size={14} /> بهترین رکورد شما: <b>{toFa(best)}</b></div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Rocket size={18} />
          آغاز نبرد در {planet.fa}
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
function AliensHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای نبرد بیگانگان</h2>
      <p className="modal-sub">
        تو خلبان یک مکانیکال جنگی شناور هستی که در میدان انرژی یکی از دنیاهای منظومهٔ شمسی فرود آمده است.
        سه کندوی بیگانه در غرب، شرق و شمال میدان سرباز تولید می‌کنند؛ آزادانه در کل میدان حرکت کن، با چرخاندن دوربین همه‌جا را ببین،
        اهداف را از رادار پیدا کن و نقشهٔ نجات سیاره را کامل کن.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>حرکت:</strong> W / ↑ جلو، S / ↓ عقب، A / D چپ و راست (نسبت به جهت دید دوربین).</span></li>
            <li><span><strong>چرخش دید ۳۶۰ درجه:</strong> Q و E دوربین را می‌چرخانند؛ کشیدن با دکمهٔ راست ماوس، بردن نشانه به لبه‌های صفحه یا کشیدن انگشت روی صحنه (موبایل) هم دوربین را می‌چرخاند تا پشت سر را ببینی.</span></li>
            <li><span><strong>نشانه‌گیری و شلیک:</strong> ماوس را روی دشمن یا کندو ببر و کلیک چپ را نگه دار؛ یا Space را نگه دار. نشانه‌گیری به هدف نزدیک نشانه قفل می‌شود.</span></li>
            <li><span><strong>دَش:</strong> Shift (یا دکمهٔ دَش) یک حرکت سریع با ۰٫۲ ثانیه مصونیت است؛ ۱٫۶ ثانیه زمان بازیابی دارد.</span></li>
            <li><span><strong>موبایل:</strong> اهرمک سمت چپ حرکت، دکمهٔ بزرگ سمت راست شلیک خودکار و دکمهٔ کوچک‌تر دَش است.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Target size={14} /> نقشهٔ نبرد و دشمنان</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>هدف اصلی:</strong> هر سه کندو را نابود کن. با نابودی کندو دوم، ملکهٔ کندو می‌آید و پس از شکست او و کندوی سوم، سالار بیگانگان ظاهر می‌شود؛ با شکست سالار، سیاره آزاد می‌شود.</span></li>
            {Object.entries(ENEMIES).map(([key, info]) => (
              <li key={key}><span><strong>{info.fa}:</strong> {info.desc}</span></li>
            ))}
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sun size={14} /> نشانه‌های روی صفحه</h4>
      <p className="s-help-text">
        <b>رادار</b> در گوشهٔ بالا-راست با جهت دید می‌چرخد (جلوِ دید همیشه بالای آن است) و کندوها (بنفش)، دشمنان معمولی، غول‌سنگی‌ها (نارنجی) و غول‌های اصلی (قرمز) را نشان می‌دهد.
        <b> پنل اهداف</b> در بالا-چپ وضعیت هر سه کندو و جان آن‌ها را می‌گوید. <b>نوار جان غول</b> بالای صفحه جان ملکه یا سالار را نشان می‌دهد.
        با کشتن پشت‌سرهم دشمنان در کمتر از ۴٫۶ ثانیه، ضریب امتیاز تا ×۸ بالا می‌رود؛ گوی‌های آبی ۹ ثانیه شلیک سریع می‌دهند،
        گوی‌های سبز ۱۶ واحد جان می‌دهند و گوی‌های طلایی امتیاز اضافه دارند. در پایان نبرد، هرچه سریع‌تر و با جان بیشتری پیروز شوی، ستارهٔ بیشتری می‌گیری!
      </p>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال پایان
============================================================ */
function AliensEndModal({ stats, planet, onRestart, onChangePlanet, onExit }) {
  const { score, kills, maxChain, time, stars, victory, best, isRecord, hivesDestroyed, hp } = stats;
  const rank = victory
    ? stars === 3
      ? 'سالارِ شکست‌ناپذیر کهکشان'
      : 'نخبهٔ نیروی دفاعی زمین'
    : hivesDestroyed >= 2
      ? 'فرماندهٔ خط مقدم'
      : 'مدافعِ دلیر زمین';
  const message = victory
    ? stars === 3
      ? 'هر سه کندو را خاکستر کردی، ملکه و سالار بیگانگان را به زانو درآوردی و با جان بالا سیاره را آزاد کردی؛ افسانه‌ای!'
      : 'سیاره را نجات دادی! برای سه‌ستاره‌شدن با جان بیشتری بجنگ و از گوی‌های سبز به‌موقع استفاده کن.'
    : 'امواج بیگانگان تو را زمین زدند؛ با استفادهٔ بهتر از دَش، پناه‌گرفتن پشت صخره‌ها و زدن اول کمانه‌دارها دوباره برخیز!';
  return (
    <>
      <Modal label="نتیجه نبرد بیگانگان" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}>
            {victory ? <Trophy size={24} /> : <Shield size={24} />}
          </div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="stat-grid rv-end-stats">
          <div className="stat-box">
            <span className="stat-box__num">{toFa(score)}</span>
            <span className="stat-box__lbl">امتیاز کل</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num cyan">{toFa(hivesDestroyed)} از {toFa(3)}</span>
            <span className="stat-box__lbl">کندوی نابودشده</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num gold">{toFa(kills)}</span>
            <span className="stat-box__lbl">بیگانهٔ نابودشده</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">×{toFa(maxChain)}</span>
            <span className="stat-box__lbl">بیشترین ضریب</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد شما: <b>{toFa(Math.max(best, score))}</b></span>
            <span className="chip"><Clock size={12} /> زمان نبرد: <b>{formatClock(Math.round(time))}</b></span>
            <span className="chip"><Heart size={12} /> جان باقی‌مانده: <b>{toFa(Math.round(hp))}٪</b></span>
            {planet && <span className="chip"><Globe2 size={12} /> میدان نبرد: <b>{planet.fa}</b></span>}
            <span className="chip"><Info size={12} /> {victory ? 'سیاره آزاد شد!' : 'در میدان نبرد زمین خوردی'}</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            نبرد دوباره
          </button>
          {onChangePlanet && <button type="button" className="btn btn-ghost" onClick={onChangePlanet}>تغییر سیاره</button>}
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={victory ? 70 : 16} /></div>
    </>
  );
}

/* ============================================================
   اهرمک مجازی
============================================================ */
function Joystick({ onChange }) {
  const padRef = useRef(null);
  const activeId = useRef(null);
  const [thumb, setThumb] = useState({ x: 0, y: 0, active: false });

  const update = (e) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const max = rect.width / 2 - 14;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    setThumb({ x: dx, y: dy, active: true });
    onChange(dx / max, -dy / max);
  };

  const end = () => {
    activeId.current = null;
    setThumb({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div
      ref={padRef}
      className="al-joy"
      role="application"
      aria-label="اهرمک حرکت"
      onPointerDown={(e) => {
        e.preventDefault();
        activeId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* بی‌صدا */
        }
        update(e);
      }}
      onPointerMove={(e) => {
        if (activeId.current !== e.pointerId) return;
        update(e);
      }}
      onPointerUp={(e) => {
        if (activeId.current === e.pointerId) end();
      }}
      onPointerCancel={(e) => {
        if (activeId.current === e.pointerId) end();
      }}
    >
      <span className="al-joy__ring" aria-hidden="true" />
      <span
        className={`al-joy__thumb ${thumb.active ? 'is-shown' : ''}`}
        style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }}
        aria-hidden="true"
      />
    </div>
  );
}

/* ============================================================
   رادار
============================================================ */
function Radar({ radar }) {
  const R = 52;
  const dots = [];
  if (radar) {
    // dz مثبت = جلوِ دوربین؛ روی رادار رو به بالا رسم می‌شود
    radar.hives.forEach((h, i) => {
      const x = clamp(h.dx, -0.98, 0.98) * R;
      const y = -clamp(h.dz, -0.98, 0.98) * R;
      dots.push(<circle key={`h${i}`} cx={x} cy={y} r="5.2" className="al-radar__hive" />);
      dots.push(<circle key={`hri${i}`} cx={x} cy={y} r="8" className="al-radar__hiveRing" />);
    });
    radar.enemies.forEach((e, i) => {
      const x = clamp(e.dx, -0.98, 0.98) * R;
      const y = -clamp(e.dz, -0.98, 0.98) * R;
      dots.push(<circle key={`e${i}`} cx={x} cy={y} r={e.k === 'boss' ? 4.4 : e.k === 'brute' ? 3.2 : 2.2} className={`al-radar__dot al-radar__dot--${e.k}`} />);
      if (e.k === 'boss') dots.push(<circle key={`eb${i}`} cx={x} cy={y} r="7" className="al-radar__bossRing" />);
    });
  }
  return (
    <div className="al-radar panel" aria-label="رادار میدان نبرد">
      <svg viewBox="-60 -60 120 120" role="img" aria-hidden="true">
        <circle r="56" className="al-radar__bg" />
        <circle r="52" className="al-radar__ring" />
        <circle r="34" className="al-radar__ring al-radar__ring--dim" />
        <circle r="17" className="al-radar__ring al-radar__ring--dim" />
        <line x1="-52" y1="0" x2="52" y2="0" className="al-radar__cross" />
        <line x1="0" y1="-52" x2="0" y2="52" className="al-radar__cross" />
        <path d="M-52 0 A52 52 0 0 1 52 0" className="al-radar__north" />
        <path d="M0 0 L-47 -41 A60 60 0 0 1 47 -41 Z" className="al-radar__cone" />
        {dots}
        {/* بازیکن؛ همیشه رو به بالا (جهت دید) */}
        <polygon points="0,-6 4.4,5 0,2.4 -4.4,5" className="al-radar__player" />
      </svg>
      <span className="al-radar__lbl">میدان دید</span>
    </div>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function AliensGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({});
  const crossRef = useRef(null);

  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [planetId, setPlanetId] = useState('mars');
  const [snap, setSnap] = useState({
    hp: 100,
    maxHp: 100,
    score: 0,
    chain: 1,
    comboTimer: 0,
    overcharge: 0,
    dashCd: 0,
    dashRatio: 1,
    kills: 0,
    dayK: 1,
    dayPhase: 0.14,
    time: 0,
    dead: false,
    won: false,
    maxChain: 1,
    hivesDestroyed: 0,
    hivesTotal: HIVES.length,
    hives: HIVES.map((h) => ({ name: h.name, alive: true, ratio: 1, dist: 0 })),
    boss: null,
    alive: 0,
    radar: { range: 74, hives: [], enemies: [] },
    queenDefeated: false,
    overlordSpawned: false,
  });
  const [popups, setPopups] = useState([]);
  const [banner, setBanner] = useState(null);
  const [hitTick, setHitTick] = useState(0);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);
  const [envOpen, setEnvOpen] = useState(true);
  const planet = PLANET_BY_ID[planetId] || BATTLE_PLANETS[0];
  useEffect(() => {
    setEnvOpen(!touchUI);
  }, [touchUI]);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const snapRef = useRef(snap);
  snapRef.current = snap;
  const endedRef = useRef(false);
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const bannerTimerRef = useRef(null);
  const bannerIdRef = useRef(0);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const keysRef = useRef({ up: false, down: false, left: false, right: false, space: false });
  const joyRef = useRef({ x: 0, y: 0 });
  const fireTouchRef = useRef(false);
  const lowWarnedRef = useRef(false);

  const showToast = useCallback((message, type = 'info', dur = 2200) => {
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
    const check = () => {
      const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      setTouchUI(coarse || window.innerWidth < 760);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    apiRef.current?.setAutoAim(touchUI);
  }, [touchUI]);

  const addPopup = useCallback((text, tone = 'gold') => {
    const id = ++popupIdRef.current;
    setPopups((p) => [...p.slice(-4), { id, text, tone }]);
    const tm = setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 1100);
    popupTimers.current.push(tm);
  }, []);

  const showBanner = useCallback((data, dur = 2600) => {
    clearTimeout(bannerTimerRef.current);
    bannerIdRef.current += 1;
    setBanner({ ...data, id: bannerIdRef.current });
    bannerTimerRef.current = setTimeout(() => setBanner(null), dur);
  }, []);

  /* ---------- پایان نبرد ---------- */
  const endMission = useCallback(
    (reason, payload) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const cur = snapRef.current;
      const st = payload || {
        score: cur.score,
        kills: cur.kills,
        maxChain: cur.maxChain,
        hp: cur.hp,
        time: cur.time,
        hivesDestroyed: cur.hivesDestroyed,
      };
      const victory = reason === 'victory';
      const finalScore = Math.max(0, Math.round(st.score || 0));
      const { best, isRecord } = submitBest('aliens', 'default', finalScore);
      let stars;
      if (victory) stars = (st.hp ?? 0) >= 55 ? 3 : 2;
      else stars = (st.hivesDestroyed || 0) >= 2 ? 2 : (st.hivesDestroyed || 0) >= 1 ? 1 : 0;
      setEndStats({
        score: finalScore,
        kills: st.kills || 0,
        maxChain: st.maxChain || 1,
        hp: st.hp ?? 0,
        time: st.time || 0,
        hivesDestroyed: st.hivesDestroyed || 0,
        victory,
        stars,
        best,
        isRecord,
      });
      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setFire(false);
      keysRef.current = { up: false, down: false, left: false, right: false, space: false };
      joyRef.current = { x: 0, y: 0 };
      fireTouchRef.current = false;
      apiRef.current?.setLookInput(0);
      setPhase('ended');
      clearTimeout(bannerTimerRef.current);
      setBanner(null);
      if (victory) sounds.missionWin();
      else sounds.wrong();
      if (isRecord) setTimeout(() => sounds.record(), 950);
    },
    []
  );

  cbRef.current = {
    onHiveDestroyed: ({ name, bonus, remaining }) => {
      addPopup(`کندو +${toFa(bonus)}`, 'boss');
      showBanner(
        {
          kind: 'hive',
          title: `${name} نابود شد!`,
          sub: remaining > 0 ? `${toFa(remaining)} کندو باقی مانده` : 'همهٔ کندوها پاک شدند!',
          hint: remaining > 0 ? 'با رادار کندوی بعدی را پیدا کن و مراقب ملکهٔ کندو باش' : 'سالار بیگانگان به‌زودی از راه می‌رسد…',
        },
        2800
      );
    },
    onBossSpawn: ({ kind, name }) => {
      showBanner(
        {
          kind: 'boss',
          title: kind === 'queen' ? 'ملکهٔ کندو آمد!' : 'سالار بیگانگان آمد!',
          sub: name,
          hint: kind === 'queen' ? 'با دَش از رگبار گلوله‌های اسیدی جا خالی بده و سربازانش را بزن.' : 'با دَش از مسیر شارژش خارج شو و به هستهٔ درخشانش شلیک کن!',
        },
        3400
      );
    },
    onKill: ({ gained, chain: ch, boss }) => {
      addPopup(`+${toFa(gained)}${ch > 1 ? ` ×${toFa(ch)}` : ''}`, boss ? 'boss' : 'gold');
    },
    onPlayerHit: ({ hp }) => {
      setHitTick((t) => t + 1);
      if (hp > 0 && hp <= 25 && !lowWarnedRef.current) {
        lowWarnedRef.current = true;
        showToast('جان تو کم است — گوی سبز را بگیر یا با دَش فرار کن!', 'error', 2200);
      }
    },
    onPickup: ({ type, gained }) => {
      if (type === 'score') addPopup(`+${toFa(gained)}`, 'cyan');
      else if (type === 'health') addPopup('+۱۶ جان', 'heal');
      else if (type === 'overcharge') addPopup('شلیک سریع!', 'cyan');
    },
    onVictory: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('victory', payload);
      }, 1400);
    },
    onDeath: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('dead', payload);
      }, 850);
    },
    onSnapshot: (s) => {
      setSnap(s);
    },
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    setSceneReady(false);
    let sceneApi = null;
    try {
      sceneApi = createAliensScene(container, {
        planetId,
        onHiveDestroyed: (d) => cbRef.current.onHiveDestroyed(d),
        onBossSpawn: (d) => cbRef.current.onBossSpawn(d),
        onKill: (d) => cbRef.current.onKill(d),
        onPlayerHit: (d) => cbRef.current.onPlayerHit(d),
        onPickup: (d) => cbRef.current.onPickup(d),
        onVictory: (d) => cbRef.current.onVictory(d),
        onDeath: (d) => cbRef.current.onDeath(d),
        onSnapshot: (s) => cbRef.current.onSnapshot(s),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__aliensApi = sceneApi;
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__aliensApi;
      sceneApi.dispose();
    };
  }, [planetId]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(bannerTimerRef.current);
      popupTimers.current.forEach((t) => clearTimeout(t));
    },
    []
  );

  /* ---------- شروع نبرد ---------- */
  const startMission = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('mars', { volume: 0.85 });
    endedRef.current = false;
    lowWarnedRef.current = false;
    keysRef.current = { up: false, down: false, left: false, right: false, space: false };
    joyRef.current = { x: 0, y: 0 };
    fireTouchRef.current = false;
    setPopups([]);
    setEndStats(null);
    setBanner(null);
    setHitTick(0);
    setPhase('playing');
    const api = apiRef.current;
    if (api) {
      api.setMove(0, 0);
      api.setFire(false);
      api.setAutoAim(touchUI);
      api.startMission();
    }
    showToast(`نبرد در ${PLANET_BY_ID[planetId]?.fa || 'مریخ'} آغاز شد — سه کندوی بیگانه را پیدا و نابود کن!`, 'info', 2800);
  }, [touchUI, showToast, planetId]);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startMission();
  }, [phase, startMission]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- کیبورد ---------- */
  const syncMove = useCallback(() => {
    const k = keysRef.current;
    const j = joyRef.current;
    const mx = clamp((k.right ? 1 : 0) - (k.left ? 1 : 0) + j.x, -1, 1);
    const my = clamp((k.up ? 1 : 0) - (k.down ? 1 : 0) + j.y, -1, 1);
    apiRef.current?.setMove(mx, my);
  }, []);

  const syncFire = useCallback(() => {
    apiRef.current?.setFire(keysRef.current.space || fireTouchRef.current);
  }, []);

  const syncLook = useCallback(() => {
    const k = keysRef.current;
    apiRef.current?.setLookInput((k.e ? 1 : 0) - (k.q ? 1 : 0));
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const down = (e) => {
      const code = e.code;
      const k = keysRef.current;
      let handled = true;
      if (code === 'KeyW' || code === 'ArrowUp') { if (!k.up) { k.up = true; syncMove(); } }
      else if (code === 'KeyS' || code === 'ArrowDown') { if (!k.down) { k.down = true; syncMove(); } }
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (!k.left) { k.left = true; syncMove(); } }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (!k.right) { k.right = true; syncMove(); } }
      else if (code === 'Space') { if (!k.space) { k.space = true; syncFire(); } }
      else if (code === 'ShiftLeft' || code === 'ShiftRight') { if (!e.repeat) apiRef.current?.requestDash(); }
      else if (code === 'KeyQ') { if (!k.q) { k.q = true; syncLook(); } }
      else if (code === 'KeyE') { if (!k.e) { k.e = true; syncLook(); } }
      else handled = false;
      if (handled) e.preventDefault();
    };
    const up = (e) => {
      const code = e.code;
      const k = keysRef.current;
      if (code === 'KeyW' || code === 'ArrowUp') { if (k.up) { k.up = false; syncMove(); } }
      else if (code === 'KeyS' || code === 'ArrowDown') { if (k.down) { k.down = false; syncMove(); } }
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (k.left) { k.left = false; syncMove(); } }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (k.right) { k.right = false; syncMove(); } }
      else if (code === 'Space') { if (k.space) { k.space = false; syncFire(); } }
      else if (code === 'KeyQ') { if (k.q) { k.q = false; syncLook(); } }
      else if (code === 'KeyE') { if (k.e) { k.e = false; syncLook(); } }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase, syncMove, syncFire, syncLook]);

  useEffect(() => {
    if (phase !== 'playing') {
      keysRef.current = { up: false, down: false, left: false, right: false, space: false };
      joyRef.current = { x: 0, y: 0 };
      fireTouchRef.current = false;
      apiRef.current?.setMove(0, 0);
      apiRef.current?.setFire(false);
      apiRef.current?.setLookInput(0);
    }
  }, [phase]);

  /* ---------- نشانه‌گر ماوس ---------- */
  useEffect(() => {
    if (phase !== 'playing' || touchUI) return undefined;
    const move = (e) => {
      const el = crossRef.current;
      const container = containerRef.current;
      if (!el || !container) return;
      const r = container.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      el.style.transform = `translate(${x}px, ${y}px)`;
      el.style.opacity = x >= 0 && y >= 0 && x <= r.width && y <= r.height ? '1' : '0';
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [phase, touchUI]);

  const onJoyChange = useCallback(
    (x, y) => {
      joyRef.current = { x, y };
      syncMove();
    },
    [syncMove]
  );

  /* ---------- مقادیر نمایشی ---------- */
  const hpPct = clamp((snap.hp / Math.max(1, snap.maxHp)) * 100, 0, 100);
  const lowHp = phase === 'playing' && hpPct <= 25;
  const dashReady = snap.dashCd <= 0.02;
  const overPct = clamp((snap.overcharge / 9) * 100, 0, 100);
  const hivesLeft = snap.hivesTotal - snap.hivesDestroyed;
  const objectiveHint = snap.overlordSpawned
    ? 'سالار بیگانگان را شکست بده!'
    : hivesLeft > 0
      ? snap.queenDefeated
        ? 'کندوهای باقی‌مانده را نابود کن'
        : snap.queenDefeated === false && snap.boss
          ? 'ملکهٔ کندو را شکست بده!'
          : 'هر سه کندو را نابود کن'
      : snap.queenDefeated
        ? 'سالار بیگانگان در راه است…'
        : 'ملکهٔ کندو را شکست بده!';

  return (
    <div className="app-root aliens-root" data-planet={planetId}>
      <TopBar
        title="نبرد بیگانگان"
        icon={<Crosshair size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد نبرد" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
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
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(snap.score)} />
            <span className="chip al-planet-chip" title="سیارهٔ میدان نبرد" style={{ '--pc': (PLANET_BY_ID[planetId] || BATTLE_PLANETS[0]).color }}>
              <Globe2 size={12} />
              <span>{(PLANET_BY_ID[planetId] || BATTLE_PLANETS[0]).fa}</span>
            </span>
            {snap.chain > 1 && <StatChip tone="gold" icon={<Flame size={13} />} label="ضریب" value={`×${toFa(snap.chain)}`} />}
            {snap.overcharge > 0 && <StatChip tone="cyan" icon={<Zap size={13} />} label="شلیک سریع" value={`${toFa(Math.ceil(snap.overcharge))} ثانیه`} />}
            <span className={`chip al-sky-chip ${snap.dayK > 0.5 ? 'gold' : 'violet'}`} title="چرخهٔ شب و روز سیاره">
              <SkyDial dayTime={snap.dayPhase} />
              <span>{skyLabel(snap.dayPhase)}</span>
            </span>
          </>
        )}
      </TopBar>

      <div className="scene-wrap aliens-scene">
        <div className="scene-container aliens-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای مبارزه با بیگانگان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال فرود در میدان نبرد…</span>
            </div>
          )}
        </div>

        {phase === 'playing' && (
          <>
            {!touchUI && <div className="al-crosshair" ref={crossRef} aria-hidden="true"><i /></div>}

            {/* پنل اهداف: کندوها */}
            <div className="al-objectives panel" role="status">
              <div className="al-objectives__head">
                <Target size={14} />
                <span>اهداف نبرد</span>
                <b>{toFa(snap.hivesDestroyed)} از {toFa(snap.hivesTotal)} کندو</b>
              </div>
              <ul>
                {snap.hives.map((h, i) => (
                  <li key={i} className={h.alive ? '' : 'is-done'}>
                    {h.alive ? <Circle size={13} /> : <CheckCircle2 size={13} />}
                    <span className="al-objectives__name">{h.name}</span>
                    {h.alive ? (
                      <span className="al-objectives__bar">
                        <i style={{ width: `${Math.round(h.ratio * 100)}%` }} />
                      </span>
                    ) : (
                      <span className="al-objectives__ok">نابود شد</span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="al-objectives__foot">
                <Sparkles size={12} />
                <span>{objectiveHint}</span>
              </div>
            </div>

            {/* رادار */}
            <Radar radar={snap.radar} />

            {/* کارت محیط زیست دنیای نبرد (در میدان بازی) */}
            <div className={`al-envcard panel ${envOpen ? 'is-open' : ''}`} style={{ '--pc': planet.color, '--pc2': planet.accent }}>
              <button
                type="button"
                className="al-envcard__head"
                onClick={() => { sounds.click(); setEnvOpen((v) => !v); }}
                aria-expanded={envOpen}
                title="نمایش یا بستن اطلاعات محیطی میدان نبرد"
              >
                <span className="al-envcard__title"><Globe2 size={13} /> محیط {planet.fa}</span>
                <small>{planet.creature?.fa || ''}</small>
                {envOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              {envOpen && (
                <div className="al-envcard__body">
                  {envRowsOf(planet).map(({ key, label, value, Icon }) => (
                    <div key={key} className="al-envcard__row">
                      <span><Icon size={11} /> {label}</span>
                      <b>{value}</b>
                    </div>
                  ))}
                  {planet.creature && (
                    <div className="al-envcard__creature">
                      <Bug size={12} />
                      <span>{planet.creature.desc}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* نوار جان غول */}
            {snap.boss && (
              <div className={`al-boss panel ${snap.boss.type === 'overlord' ? 'is-overlord' : 'is-queen'}`} role="status">
                <div className="al-boss__head">
                  <span className="al-boss__name"><Shield size={14} /> {snap.boss.name}</span>
                  <span className="al-boss__hp">{toFa(snap.boss.hp)} / {toFa(snap.boss.maxHp)}</span>
                </div>
                <div className="al-boss__bar">
                  <span className="al-boss__fill" style={{ width: `${Math.round(snap.boss.ratio * 100)}%` }} />
                </div>
              </div>
            )}

            {/* بنر رویداد */}
            {banner && (
              <div key={banner.id} className={`al-banner al-banner--${banner.kind}`} role="status">
                <div className="al-banner__title">{banner.title}</div>
                <div className="al-banner__sub">{banner.sub}</div>
                {banner.hint && <div className="al-banner__hint">{banner.hint}</div>}
              </div>
            )}

            {/* جهش امتیاز */}
            {popups.length > 0 && (
              <div className="al-pops" aria-hidden="true">
                {popups.map((p) => (
                  <span key={p.id} className={`al-pop al-pop--${p.tone}`}>{p.text}</span>
                ))}
              </div>
            )}

            {hitTick > 0 && <div key={hitTick} className="al-hitflash" aria-hidden="true" />}
            {lowHp && <div className="al-lowhp" aria-hidden="true" />}

            {/* نوار جان، دَش و شلیک سریع */}
            <div className="al-bottom">
              {snap.overcharge > 0 && (
                <div className="al-over panel">
                  <Zap size={13} />
                  <span>شلیک سریع</span>
                  <div className="al-over__bar"><span style={{ width: `${Math.round(overPct)}%` }} /></div>
                </div>
              )}
              <div className={`al-dash panel ${dashReady ? 'is-ready' : ''}`}>
                <Zap size={13} />
                <span>دَش</span>
                <div className="al-dash__bar">
                  <span style={{ width: `${Math.round(snap.dashRatio * 100)}%` }} />
                </div>
              </div>
              <div className={`al-hp panel ${lowHp ? 'is-low' : ''}`}>
                <div className="al-hp__row">
                  <span className="al-hp__lbl"><Heart size={13} /> جان</span>
                  <b className="al-hp__num">{toFa(Math.ceil(snap.hp))}</b>
                </div>
                <div className="al-hp__bar">
                  <span className="al-hp__fill" style={{ width: `${hpPct}%` }} />
                </div>
              </div>
            </div>

            {!touchUI && (
              <div className="rv-keys al-keys">
                <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> حرکت</span>
                <span><kbd>Q</kbd><kbd>E</kbd> یا <kbd>کشیدن راست</kbd> چرخش دید</span>
                <span><kbd>ماوس</kbd> نشانه</span>
                <span><kbd>Space</kbd> شلیک</span>
                <span><kbd>Shift</kbd> دَش</span>
              </div>
            )}

            {touchUI && (
              <>
                <div className="al-touch-left">
                  <Joystick onChange={onJoyChange} />
                </div>
                <div className="al-touch-right">
                  <button
                    type="button"
                    className={`al-tbtn al-dashbtn ${dashReady ? 'is-ready' : ''}`}
                    aria-label="دَش"
                    style={{ '--cd': `${Math.round(snap.dashRatio * 100)}%` }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      apiRef.current?.requestDash();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <Zap size={19} />
                    <span>دَش</span>
                  </button>
                  <button
                    type="button"
                    className="al-firebtn"
                    aria-label="شلیک"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        /* بی‌صدا */
                      }
                      e.currentTarget.classList.add('is-down');
                      fireTouchRef.current = true;
                      syncFire();
                    }}
                    onPointerUp={(e) => {
                      e.currentTarget.classList.remove('is-down');
                      fireTouchRef.current = false;
                      syncFire();
                    }}
                    onPointerCancel={(e) => {
                      e.currentTarget.classList.remove('is-down');
                      fireTouchRef.current = false;
                      syncFire();
                    }}
                    onLostPointerCapture={(e) => {
                      e.currentTarget.classList.remove('is-down');
                      fireTouchRef.current = false;
                      syncFire();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <Crosshair size={26} />
                    <span>شلیک</span>
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* مودال‌ها */}
      {phase === 'start' && (
        <AliensStartModal onStart={startMission} onExit={onExit} planetId={planetId} setPlanetId={setPlanetId} />
      )}
      {phase === 'ended' && endStats && (
        <AliensEndModal
          stats={endStats}
          planet={PLANET_BY_ID[planetId]}
          onRestart={startMission}
          onChangePlanet={() => {
            setEndStats(null);
            setPhase('start');
          }}
          onExit={onExit}
        />
      )}
      {helpOpen && <AliensHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
