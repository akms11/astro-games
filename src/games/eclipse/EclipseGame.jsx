import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  CircleHelp,
  Clock,
  Eclipse,
  Eye,
  Globe2,
  Info,
  Layers,
  Lightbulb,
  Moon,
  Orbit,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Telescope,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { createEclipseScene } from './eclipseScene.js';
import {
  ECLIPSE_FACTS,
  ECLIPSE_PRESETS,
  ECLIPSE_QUIZ,
  MOON_APOGEE_KM,
  MOON_INCLINATION_DEG,
  MOON_PERIGEE_KM,
  MOON_RADIUS_KM,
  SUN_RADIUS_KM,
  eclipseGeometry,
  eclipseTypeInfo,
  moonDistanceKm,
} from './eclipseData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { toFa, toFaInt } from '../../utils/format.js';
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

const SKY_STARS = [
  [22, 28, 0.8], [52, 16, 0.6], [78, 38, 0.9], [96, 20, 0.5], [128, 30, 0.7], [146, 46, 0.6],
  [18, 120, 0.7], [36, 148, 0.5], [62, 160, 0.8], [98, 150, 0.6], [132, 164, 0.7], [152, 132, 0.9],
  [26, 84, 0.5], [150, 92, 0.6], [74, 74, 0.5], [112, 62, 0.6],
];

/* ============================================================
   نمای آسمان (Canvas 2D — محاسبه‌شده از هندسهٔ واقعی)
   ============================================================ */
function SkyViewCanvas({ geom, mode, size = 172 }) {
  const ref = useRef(null);
  const typeInfo = eclipseTypeInfo(mode, geom.type);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const TAU = Math.PI * 2;

    // پس‌زمینهٔ آسمان
    const bg = ctx.createRadialGradient(cx, cy * 0.8, 6, cx, cy, size * 0.7);
    bg.addColorStop(0, mode === 'solar' ? '#0d1838' : '#0b1430');
    bg.addColorStop(1, '#03050e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(220,232,255,0.7)';
    SKY_STARS.forEach(([x, y, r], i) => {
      ctx.globalAlpha = 0.35 + ((i * 37) % 10) / 18;
      ctx.beginPath();
      ctx.arc((x / 168) * size, (y / 168) * size, r * (size / 172), 0, TAU);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    if (mode === 'solar') {
      const sunRdeg = geom.sunAngularDeg / 2;
      const moonRdeg = geom.moonAngularDeg / 2;
      const sep = geom.separationDeg;
      const span = Math.max(sunRdeg, sep + moonRdeg, moonRdeg);
      const scale = (size * 0.42) / span; // پیکسل بر درجه
      const rSun = sunRdeg * scale;
      const rMoon = moonRdeg * scale;
      const off = sep * scale;
      const centered = geom.type === 'total' || geom.type === 'annular' || geom.type === 'hybrid';
      const mx = centered ? cx : cx + off * 0.55;
      const my = centered ? cy : cy + off * 0.83;

      // تاج خورشید در گرفتگی کامل/هیبرید
      if (geom.type === 'total' || geom.type === 'hybrid') {
        const cor = ctx.createRadialGradient(cx, cy, rSun * 0.92, cx, cy, rSun * 2.25);
        cor.addColorStop(0, 'rgba(255,245,215,0.95)');
        cor.addColorStop(0.32, 'rgba(255,224,170,0.42)');
        cor.addColorStop(0.68, 'rgba(190,205,255,0.16)');
        cor.addColorStop(1, 'rgba(150,180,255,0)');
        ctx.fillStyle = cor;
        ctx.beginPath();
        ctx.arc(cx, cy, rSun * 2.3, 0, TAU);
        ctx.fill();
        // پرتوهای تاج
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU + 0.13;
          const len = rSun * (1.28 + 0.5 * Math.abs(Math.sin(i * 2.7)));
          const w = 0.035 + 0.02 * Math.abs(Math.cos(i * 1.9));
          ctx.rotate(a);
          const g = ctx.createLinearGradient(rSun * 0.95, 0, len, 0);
          g.addColorStop(0, 'rgba(255,246,224,0.55)');
          g.addColorStop(1, 'rgba(190,210,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(rSun * 0.95, -rSun * w);
          ctx.lineTo(len, 0);
          ctx.lineTo(rSun * 0.95, rSun * w);
          ctx.closePath();
          ctx.fill();
          ctx.rotate(-a);
        }
        ctx.restore();
      }

      // هالهٔ خورشید
      const halo = ctx.createRadialGradient(cx, cy, rSun * 0.8, cx, cy, rSun * 2.4);
      halo.addColorStop(0, 'rgba(255,226,150,0.55)');
      halo.addColorStop(0.4, 'rgba(255,180,80,0.18)');
      halo.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, rSun * 2.45, 0, TAU);
      ctx.fill();

      // قرص خورشید
      const sd = ctx.createRadialGradient(cx - rSun * 0.2, cy - rSun * 0.2, 1, cx, cy, rSun);
      sd.addColorStop(0, '#fffdf2');
      sd.addColorStop(0.55, '#ffe28a');
      sd.addColorStop(1, '#ff9a3c');
      ctx.fillStyle = sd;
      ctx.beginPath();
      ctx.arc(cx, cy, rSun, 0, TAU);
      ctx.fill();

      // قرص ماه (تاریک، با کمی نور خاکستری زمین)
      const md = ctx.createRadialGradient(mx - rMoon * 0.2, my - rMoon * 0.2, 1, mx, my, rMoon);
      md.addColorStop(0, '#141b30');
      md.addColorStop(0.7, '#080c18');
      md.addColorStop(1, '#03050b');
      ctx.fillStyle = geom.type === 'none' ? 'rgba(10,14,26,0.94)' : md;
      ctx.beginPath();
      ctx.arc(mx, my, rMoon, 0, TAU);
      ctx.fill();
      if (geom.type === 'none') {
        ctx.strokeStyle = 'rgba(160,180,220,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // حلقهٔ الماس در آغاز/پایان تمامیت
      if (geom.type === 'total') {
        const dg = ctx.createRadialGradient(cx - rMoon * 0.72, cy - rMoon * 0.66, 0, cx - rMoon * 0.72, cy - rMoon * 0.66, rSun * 0.62);
        dg.addColorStop(0, 'rgba(255,255,245,0.95)');
        dg.addColorStop(0.25, 'rgba(255,240,200,0.55)');
        dg.addColorStop(1, 'rgba(255,220,160,0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(cx - rMoon * 0.72, cy - rMoon * 0.66, rSun * 0.62, 0, TAU);
        ctx.fill();
      }
    } else {
      // ماه‌گرفتگی: ماه در مرکز، سایه‌های زمین روی آن
      const rMoonPx = size * 0.245;
      const pxPerKm = rMoonPx / MOON_RADIUS_KM;
      const bPx = geom.bKm * pxPerKm;
      const rU = geom.rUmbraKm * pxPerKm;
      const rP = geom.rPenumbraKm * pxPerKm;
      // جهت جابه‌جایی: مرکز سایه روی محور است؛ ماه به اندازهٔ b از آن کنار رفته
      const sx = cx + bPx;
      const sy = cy + bPx * 0.06;

      // هالهٔ روشنایی ماه
      const halo = ctx.createRadialGradient(cx, cy, rMoonPx * 0.8, cx, cy, rMoonPx * 1.75);
      halo.addColorStop(0, 'rgba(200,215,255,0.2)');
      halo.addColorStop(1, 'rgba(200,215,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, rMoonPx * 1.75, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rMoonPx, 0, TAU);
      ctx.clip();
      // سطح روشن ماه
      const mg = ctx.createRadialGradient(cx - rMoonPx * 0.3, cy - rMoonPx * 0.3, 2, cx, cy, rMoonPx);
      mg.addColorStop(0, '#fffdf6');
      mg.addColorStop(0.55, '#dfe2e8');
      mg.addColorStop(1, '#9aa2b8');
      ctx.fillStyle = mg;
      ctx.fillRect(cx - rMoonPx, cy - rMoonPx, rMoonPx * 2, rMoonPx * 2);
      // دریاهای ماه
      ctx.fillStyle = 'rgba(104,114,140,0.34)';
      [[-0.32, -0.24, 0.26, 0.2], [0.16, -0.08, 0.3, 0.22], [-0.08, 0.3, 0.3, 0.2], [0.38, 0.22, 0.2, 0.16], [-0.44, 0.14, 0.16, 0.14]].forEach(([dx, dy, rx, ry]) => {
        ctx.beginPath();
        ctx.ellipse(cx + dx * rMoonPx, cy + dy * rMoonPx, rx * rMoonPx, ry * rMoonPx, 0.4, 0, TAU);
        ctx.fill();
      });
      // نیم‌سایه
      const pg = ctx.createRadialGradient(sx, sy, rU * 0.9, sx, sy, rP);
      pg.addColorStop(0, 'rgba(6,8,20,0.5)');
      pg.addColorStop(0.55, 'rgba(8,12,28,0.34)');
      pg.addColorStop(1, 'rgba(8,12,28,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(sx, sy, rP, 0, TAU);
      ctx.fill();
      // اُمبرای زمین (سرخ تیره)
      const ug = ctx.createRadialGradient(sx, sy, rU * 0.15, sx, sy, rU);
      ug.addColorStop(0, 'rgba(70,14,8,0.96)');
      ug.addColorStop(0.55, 'rgba(122,34,18,0.93)');
      ug.addColorStop(0.86, 'rgba(160,58,28,0.86)');
      ug.addColorStop(1, 'rgba(60,16,12,0.72)');
      ctx.fillStyle = ug;
      ctx.beginPath();
      ctx.arc(sx, sy, rU, 0, TAU);
      ctx.fill();
      // ته‌رنگ روشن لبهٔ سایه در ماه‌گرفتگی کامل
      if (geom.type === 'total') {
        const rim = ctx.createRadialGradient(sx, sy, rU * 0.2, sx, sy, rU * 0.95);
        rim.addColorStop(0, 'rgba(255,120,70,0.16)');
        rim.addColorStop(0.75, 'rgba(255,95,55,0.06)');
        rim.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rim;
        ctx.beginPath();
        ctx.arc(sx, sy, rU, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(210,222,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, rMoonPx, 0, TAU);
      ctx.stroke();
    }

    // کادر و برچسب پایین
    ctx.strokeStyle = 'rgba(150,178,255,0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
    ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
    ctx.fillRect(0, size - 24, size, 24);
    ctx.fillStyle = typeInfo.color;
    ctx.font = '700 11px "Vazirmatn Variable", Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillText(typeInfo.fa.replace(' (حلقهٔ آتش)', '').replace(' (ماه خونین)', ''), cx, size - 12);
  }, [geom, mode, size, typeInfo]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="ec-sky-canvas" aria-hidden="true" />;
}

/* ============================================================
   برچسب‌های روی صحنه
   ============================================================ */
function EclipseOverlay({ api, subscribeView }) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;
  const labels = api.getLabels();
  return (
    <div className="scene-overlay ec-overlay">
      {labels.map((l) => (
        <div key={l.id} className={`ec-label ec-label--${l.tone}`} style={{ left: l.x, top: l.y }}>
          {l.fa}
        </div>
      ))}
    </div>
  );
}

/* ============================================================
   منطق متنتیجه
   ============================================================ */
function resultSummary(geom, mode) {
  if (!geom) return '';
  const ratioPct = Math.abs(geom.sizeRatio - 1) * 100;
  if (mode === 'solar') {
    const rv = toFa(ratioPct.toFixed(1));
    switch (geom.type) {
      case 'total':
        return `قرص ماه حدود ${rv}٪ بزرگ‌تر از خورشید دیده می‌شود و اُمبرا (سایهٔ کامل) به سطح زمین می‌رسد.`;
      case 'annular':
        return `قرص ماه حدود ${rv}٪ کوچک‌تر از خورشید است؛ نوک اُمبرا پیش از زمین تمام می‌شود و پادسایه حلقهٔ آتش می‌سازد.`;
      case 'hybrid':
        return 'نوک اُمبرا تقریباً روی سطح زمین است؛ به‌خاطر خمیدگی زمین، گرفتگی در بخشی از مسیر کامل و در بخشی کمانی می‌شود.';
      case 'partial':
        return 'محور سایه از کنار زمین می‌گذرد و تنها نیم‌سایه به بخشی از زمین می‌رسد؛ خورشید به شکل هلال دیده می‌شود.';
      default:
        return `ماه حدود ${toFaInt(geom.bKm)} کیلومتر از محور سایه فاصله دارد؛ حتی نیم‌سایه هم به زمین نمی‌رسد.`;
    }
  }
  switch (geom.type) {
    case 'total':
      return 'ماه به‌طور کامل در اُمبرای زمین فرو رفته؛ نور سرخِ شکسته در جو زمین آن را مسی‌قرمز می‌کند.';
    case 'partial':
      return 'بخشی از قرص ماه در اُمبرا و بخشی در نیم‌سایه است؛ مرز سایه به شکل کمان روی ماه دیده می‌شود.';
    case 'penumbral':
      return 'ماه فقط از نیم‌سایهٔ زمین می‌گذرد؛ کاهش نور آن ملایم است و به‌سختی دیده می‌شود.';
    default:
      return `ماه حدود ${toFaInt(geom.bKm)} کیلومتر از محور سایه کنار رفته و از نیم‌سایه هم بیرون است.`;
  }
}

function geometryRows(geom, mode) {
  if (!geom) return [];
  const rows = [
    ['فاصلهٔ ماه از زمین', `${toFaInt(geom.distanceKm)} کیلومتر`],
    ['فاصله از محور سایه (b)', `${toFaInt(geom.bKm)} کیلومتر`],
    ['قطر ظاهری ماه', `${toFa(geom.moonAngularDeg.toFixed(3))}°`],
  ];
  if (mode === 'solar') {
    rows.push(['قطر ظاهری خورشید', `${toFa(geom.sunAngularDeg.toFixed(3))}°`]);
    rows.push([
      geom.rUmbraKm >= 0 ? 'شعاع اُمبرا در صفحهٔ زمین' : 'شعاع پادسایه در صفحهٔ زمین',
      `${toFa(Math.abs(geom.rUmbraKm).toFixed(1))} کیلومتر`,
    ]);
    rows.push(['طول مخروط اُمبرا', `${toFaInt(geom.umbraLengthKm)} کیلومتر`]);
  } else {
    rows.push(['قطر ظاهری خورشید', `${toFa(geom.sunAngularDeg.toFixed(3))}°`]);
    rows.push(['شعاع اُمبرای زمین', `${toFaInt(geom.rUmbraKm)} کیلومتر`]);
    rows.push(['شعاع نیم‌سایهٔ زمین', `${toFaInt(geom.rPenumbraKm)} کیلومتر`]);
  }
  return rows;
}

/* ============================================================
   کارت نتیجه + نمای آسمان (داخل پنل آزمایشگاه)
   ============================================================ */
function ResultCard({ geom, mode }) {
  const info = eclipseTypeInfo(mode, geom.type);
  const rows = geometryRows(geom, mode);
  return (
    <div className="ec-result" style={{ '--type-color': info.color }}>
      <div className="ec-result__head">
        <div className="ec-sky-wrap">
          <SkyViewCanvas geom={geom} mode={mode} size={172} />
        </div>
        <div className="ec-result__headtext">
          <span className="ec-result__kicker"><Eye size={12} /> {mode === 'solar' ? 'نمای آسمان از بهترین نقطهٔ زمین' : 'نمای ماه از زمین'}</span>
          <h3 className="ec-result__title">{info.fa}</h3>
          <span className="ec-result__en">{info.en}</span>
          {mode === 'solar' && (
            <span className={`ec-tag ${geom.central ? 'ec-tag--ok' : 'ec-tag--dim'}`}>
              {geom.central ? 'محور سایه به زمین می‌رسد (مرکزی)' : geom.type === 'none' ? 'بدون برخورد سایه' : 'فقط نیم‌سایه (غیرمرکزی)'}
            </span>
          )}
        </div>
      </div>
      <p className="ec-result__summary">{resultSummary(geom, mode)}</p>
      <p className="ec-result__desc">{info.desc}</p>
      <div className="ec-nums">
        {rows.map(([k, v]) => (
          <div key={k} className="ec-num">
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   دانشنامه
   ============================================================ */
const FACT_ICONS = {
  geometry: Orbit,
  shadows: Layers,
  'why-not-monthly': Moon,
  nodes: Orbit,
  seasons: Clock,
  annular: Sun,
  'blood-moon': Eclipse,
  saros: RotateCcw,
  einstein: Sparkles,
  safety: ShieldAlert,
  'other-worlds': Globe2,
};

function EclipseFactsModal({ onClose }) {
  return (
    <Modal label="دانشنامهٔ گرفتگی‌ها" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">دانشنامهٔ خورشیدگرفتگی و ماه‌گرفتگی</h2>
      <p className="modal-sub">
        هر آنچه برای فهمیدن گرفتگی‌ها لازم است: از هندسهٔ سایه‌ها و کجی مدار ماه تا حلقهٔ آتش، ماه خونین، دورهٔ ساروس و آزمون نسبیت عام.
      </p>
      <div className="ec-facts">
        {ECLIPSE_FACTS.map((f, i) => {
          const Icon = FACT_ICONS[f.id] || Sparkles;
          return (
            <article key={f.id} className="ec-fact">
              <div className="ec-fact__head">
                <span className="ec-fact__icon"><Icon size={17} /></span>
                <span className="ec-fact__num">{toFa(i + 1)}</span>
              </div>
              <h4>{f.title}</h4>
              <p>{f.text}</p>
            </article>
          );
        })}
      </div>
      <div className="ec-ref">
        <strong>اعداد کلیدی:</strong>
        <span>خورشید: شعاع {toFaInt(SUN_RADIUS_KM)} کیلومتر</span>
        <span>ماه: شعاع {toFa(Math.round(MOON_RADIUS_KM))} کیلومتر، حضیض {toFaInt(MOON_PERIGEE_KM)} و اوج {toFaInt(MOON_APOGEE_KM)} کیلومتر</span>
        <span>کجی مدار ماه: {toFa(MOON_INCLINATION_DEG)}°</span>
      </div>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   راهنما
   ============================================================ */
function EclipseHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><CircleHelp size={24} /></div>
      <h2 className="modal-title">راهنمای آزمایشگاه گرفتگی</h2>
      <p className="modal-sub">
        در این آزمایشگاه خورشید، زمین و ماه را دور هم می‌چینی و با دو اهرم اصلی، گرفتگی می‌سازی:
        «فاصلهٔ خط گره‌ها از جهت خورشید» و «فاصلهٔ ماه از زمین».
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> اهرم‌های آزمایش</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>حالت خورشیدگرفتگی:</strong> ماه در وضعیت ماه نو، میان زمین و خورشید است؛ سایهٔ ماه به سمت زمین می‌رود.</span></li>
            <li><span><strong>حالت ماه‌گرفتگی:</strong> ماه در وضعیت بدر، پشت زمین است؛ ماه وارد سایهٔ زمین می‌شود.</span></li>
            <li><span><strong>گره ۰°:</strong> خط گره‌ها روی خط زمین–خورشید است (فصل گرفتگی). هرچه گره را بزرگ‌تر کنی، ماه از بالا یا پایین سایه می‌گذرد تا گرفتگی کاملاً قطع شود.</span></li>
            <li><span><strong>فاصلهٔ ماه:</strong> نزدیک حضیض، ماه بزرگ‌تر از خورشید دیده می‌شود (گرفتگی کامل)؛ نزدیک اوج، کوچک‌تر می‌شود (حلقهٔ آتش).</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Sun size={14} /> در صحنه چه می‌بینی؟</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>مخروط‌ها:</strong> مخروط تیرهٔ باریک اُمبرا (سایهٔ کامل) و مخروط پهن نیم‌سایه است؛ در حالت کمانی، پادسایهٔ نارنجی پس از نوک اُمبرا دیده می‌شود.</span></li>
            <li><span><strong>گره‌ها:</strong> دو نقطهٔ سبز و صورتی، محل تقاطع مدار ماه با دایرةالبروج (گرهٔ صعودی و نزولی) هستند.</span></li>
            <li><span><strong>نشانگر روی زمین:</strong> لکهٔ درخشان روی زمین جایی است که محور سایه به آن می‌رسد (نمایشی و بزرگ‌نمایی‌شده).</span></li>
            <li><span><strong>چرخش نما:</strong> صحنه را با ماوس یا انگشت بچرخان و با چرخ ماوس یا دو انگشت نزدیک شو. «بازنشانی نما» دوربین را برمی‌گرداند.</span></li>
          </ul>
        </div>
      </div>
      <div className="ec-note">
        <Info size={15} />
        <span>
          <strong>مقیاس نمایش:</strong> در صحنهٔ سه‌بعدی، اندازه و فاصله‌ها برای خوانایی هم‌مقیاس نیستند و کجی مدار ماه بزرگ‌نمایی شده است؛
          اما همهٔ محاسبه‌ها (طبقه‌بندی گرفتگی، قطرهای ظاهری، شعاع سایه‌ها و فاصله از محور) با یکای واقعی کیلومتر و درجه و با کجی واقعی
          {toFa(MOON_INCLINATION_DEG)}° انجام می‌شوند. نمای آسمان کنار نتیجه نیز از همین هندسهٔ واقعی رسم می‌شود.
        </span>
      </div>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال شروع
   ============================================================ */
function EclipseStartModal({ startView, setStartView, onStart, onExit }) {
  const best = getBest('eclipse', 'quiz');
  return (
    <Modal label="شروع بازی سایه‌های ماه و خورشید" hideClose wide>
      <div className="modal-icon"><Eclipse size={24} /></div>
      <h2 className="modal-title">سایه‌های ماه و خورشید</h2>
      <p className="modal-sub">
        خورشید همیشه نور می‌تاباند؛ آن‌که گرفتگی می‌سازد، قرار گرفتن ماه و زمین روی یک خط است.
        با دو اهرمِ «گرهٔ مدار» و «فاصلهٔ ماه» بازی کن تا ببینی چرا هر ماه گرفتگی رخ نمی‌دهد، حلقهٔ آتش چگونه ساخته می‌شود و ماه خونین چرا سرخ است.
      </p>

      <div className="mode-grid s-mode-grid">
        <button
          type="button"
          className={`mode-card ${startView === 'lab' ? 'selected' : ''}`}
          onClick={() => { sounds.click(); setStartView('lab'); }}
          aria-pressed={startView === 'lab'}
        >
          <div className="mode-card__top">
            <span className="mode-card__title"><Telescope size={16} /> آزمایشگاه گرفتگی</span>
            <span className="mode-card__check"><CheckCircle2 size={13} /></span>
          </div>
          <span className="mode-card__desc">هفت حالت آماده (کامل، کمانی، هیبرید، جزئی، ماه خونین، نیم‌سایه و بدون گرفتگی) را ببین و بعد خودت با اهرم‌ها بساز.</span>
          <div className="mode-card__meta"><span className="chip"><Sparkles size={11} /> کاوش آزاد + دانشنامه</span></div>
        </button>
        <button
          type="button"
          className={`mode-card ${startView === 'quiz' ? 'selected' : ''}`}
          onClick={() => { sounds.click(); setStartView('quiz'); }}
          aria-pressed={startView === 'quiz'}
        >
          <div className="mode-card__top">
            <span className="mode-card__title"><Lightbulb size={16} /> چالش گرفتگی</span>
            <span className="mode-card__check"><CheckCircle2 size={13} /></span>
          </div>
          <span className="mode-card__desc">۷ پرسش دربارهٔ هندسهٔ سایه‌ها، گره‌ها، حلقهٔ آتش، ماه خونین و ساروس؛ با توضیح علمی پس از هر پاسخ.</span>
          <div className="mode-card__meta">
            <span className="chip"><Sparkles size={11} /> ۷ پرسش</span>
            {best > 0 && <span className="chip gold"><Trophy size={11} /> رکورد: {toFa(best)}</span>}
          </div>
        </button>
      </div>

      <ul className="tip-list s-start-tips">
        <li>
          <Layers size={15} />
          <span><strong>اُمبرا و نیم‌سایه:</strong> مخروط تیرهٔ باریک، سایهٔ کامل است؛ جایی که خورشید را کامل می‌پوشاند. مخروط پهن، نیم‌سایه است که فقط بخشی از خورشید را پنهان می‌کند.</span>
        </li>
        <li>
          <Orbit size={15} />
          <span><strong>گره‌ها:</strong> مدار ماه ۵٫۱۴ درجه با دایرةالبروج کج است؛ گرفتگی تنها وقتی رخ می‌دهد که ماه نو یا بدر نزدیک خط گره‌ها باشد.</span>
        </li>
        <li>
          <ShieldAlert size={15} />
          <span><strong>ایمنی:</strong> هرگز با چشم غیرمسلح یا عینک آفتابی معمولی به خورشید نگاه نکن؛ فقط عینک استاندارد گرفتگی یا تصویرسازی سوراخ‌سنجی ایمن است.</span>
        </li>
      </ul>

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(startView)}>
          <Sparkles size={18} />
          {startView === 'lab' ? 'شروع آزمایشگاه' : 'شروع چالش'}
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
   چالش
   ============================================================ */
function QuizView({ onFinish, onExitToLab }) {
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState([]);
  const total = ECLIPSE_QUIZ.length;
  const q = ECLIPSE_QUIZ[idx];
  const answered = chosen !== null;
  const isLast = idx === total - 1;
  const isRight = answered && chosen === q.answer;

  const choose = (i) => {
    if (answered) return;
    setChosen(i);
    const ok = i === q.answer;
    if (ok) {
      sounds.correct();
      setCorrectCount((c) => c + 1);
      setScore((s) => s + 10);
    } else {
      sounds.wrong();
    }
    setAnswers((a) => [...a, { id: q.id, chosen: i, ok }]);
  };

  const next = () => {
    if (!answered) return;
    sounds.click();
    if (isLast) {
      const finalCorrect = correctCount;
      onFinish({ score, correct: finalCorrect, total, answers });
    } else {
      setIdx((v) => v + 1);
      setChosen(null);
    }
  };

  return (
    <section className="ec-quiz" aria-label="چالش گرفتگی">
      <div className="ec-quiz__top">
        <div className="ec-quiz__progress">
          <span className="ec-quiz__count">پرسش {toFa(idx + 1)} از {toFa(total)}</span>
          <div className="s-dots">
            {ECLIPSE_QUIZ.map((qq, i) => (
              <span key={qq.id} className={`s-dot ${i < idx ? 'done' : i === idx ? 'current' : ''} ${i === idx && answered ? 'answered' : ''}`} />
            ))}
          </div>
        </div>
        <div className="ec-quiz__score">
          <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
          <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="درست" value={toFa(correctCount)} />
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExitToLab}>
          <Telescope size={14} />
          بازگشت به آزمایشگاه
        </button>
      </div>
      <div className="ec-quiz__card">
        <div className="ec-quiz__q">{q.q}</div>
        <div className="ec-quiz__options" role="group" aria-label="گزینه‌ها">
          {q.options.map((opt, i) => {
            const stateCls = !answered ? '' : i === q.answer ? 'is-correct' : i === chosen ? 'is-wrong' : 'is-dim';
            return (
              <button
                key={opt}
                type="button"
                className={`ec-option ${stateCls}`}
                onClick={() => choose(i)}
                disabled={answered}
                aria-pressed={chosen === i}
              >
                <span className="ec-option__mark">{i === q.answer && answered ? <CheckCircle2 size={16} /> : i === chosen && answered ? <XCircle size={16} /> : toFa(i + 1)}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
        {answered && (
          <div className={`ec-explain ${isRight ? 'ok' : 'bad'}`} role="status">
            <div className="ec-explain__title">
              {isRight ? <CheckCircle2 size={15} /> : <Info size={15} />}
              {isRight ? 'آفرین! پاسخ درست بود (+۱۰)' : 'این بار نه؛ پاسخ درست مشخص شد'}
            </div>
            <p>{q.explain}</p>
            <button type="button" className="btn btn-primary ec-quiz__next" onClick={next}>
              {isLast ? 'دیدن نتیجه' : 'پرسش بعدی'}
              <ChevronLeft size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function EclipseEndModal({ stats, onRestartQuiz, onLab, onExit }) {
  const { score, correct, total, stars, isRecord, best } = stats;
  const pctVal = Math.round((correct / Math.max(1, total)) * 100);
  const rank = stars === 3 ? 'گرفتگی‌شناسِ تمام‌عیار' : stars === 2 ? 'رصدگرِ سایه‌ها' : 'کاوشگرِ تازه‌کارِ گرفتگی';
  const message =
    stars === 3
      ? 'هفت پرسش را با تسلط پشت سر گذاشتی؛ هندسهٔ سایه‌ها و راز گرفتگی‌ها را کامل فهمیدی!'
      : stars === 2
        ? 'آفرین! بیشتر مفاهیم را گرفتی؛ یک دور دیگر و همهٔ رازهای گرفتگی را بی‌نقص می‌شوی.'
        : 'مهم این است که با آزمایشگاه و دانشنامه تمرین کردی؛ دوباره امتحان کن تا بهتر شوی!';
  return (
    <>
      <Modal label="نتیجه چالش گرفتگی" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>
        <div className="m-result-body">
          <ScoreRing value={pctVal} size={112} stroke={9} color="var(--gold)">
            <div>
              <div style={{ fontSize: 28, color: 'var(--gold)' }}>{toFa(pctVal)}٪</div>
              <div style={{ fontSize: 10.5, fontFamily: 'var(--font-body)', color: 'var(--ink-faint)' }}>پاسخ درست</div>
            </div>
          </ScoreRing>
          <div className="stat-grid m-result-stats">
            <div className="stat-box">
              <span className="stat-box__num">{toFa(score)}</span>
              <span className="stat-box__lbl">امتیاز از {toFa(total * 10)}</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num green">{toFa(correct)}</span>
              <span className="stat-box__lbl">پاسخ درست از {toFa(total)}</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num coral">{toFa(total - correct)}</span>
              <span className="stat-box__lbl">پاسخ اشتباه</span>
            </div>
            <div className="stat-box">
              <span className="stat-box__num cyan">{toFa(total * 10)}</span>
              <span className="stat-box__lbl">حداکثر امتیاز</span>
            </div>
          </div>
        </div>
        <div className="m-recap">
          <div className="m-recap__best">
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد: <b>{toFa(Math.max(best, score))}</b></span>
            <span className="chip"><BookOpen size={12} /> برای یادگیری بیشتر، دانشنامه را بخوان</span>
          </div>
        </div>
        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestartQuiz}>
            <RotateCcw size={17} />
            چالش دوباره
          </button>
          <button type="button" className="btn btn-ghost" onClick={onLab}>آزمایشگاه گرفتگی</button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={58} /></div>
    </>
  );
}

/* ============================================================
   بازی اصلی
   ============================================================ */
export default function EclipseGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const viewListenersRef = useRef(new Set());
  const cbRef = useRef({});

  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [view, setView] = useState('lab'); // lab | quiz
  const [startView, setStartView] = useState('lab');
  const [mode, setMode] = useState('solar');
  const [nodeDeg, setNodeDeg] = useState(0);
  const [distanceU, setDistanceU] = useState(0.05);
  const [endStats, setEndStats] = useState(null);
  const [factsOpen, setFactsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [quizKey, setQuizKey] = useState(0);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);

  const geom = useMemo(() => eclipseGeometry({ mode, nodeDeg, distanceU }), [mode, nodeDeg, distanceU]);
  const activePreset = useMemo(() => {
    return ECLIPSE_PRESETS.find(
      (p) => p.mode === mode && Math.abs(p.nodeDeg - nodeDeg) < 0.35 && Math.abs(p.distanceU - distanceU) < 0.03
    );
  }, [mode, nodeDeg, distanceU]);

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

  const subscribeView = useCallback((fn) => {
    viewListenersRef.current.add(fn);
    return () => viewListenersRef.current.delete(fn);
  }, []);
  const emitView = useCallback(() => {
    viewListenersRef.current.forEach((fn) => fn());
  }, []);

  cbRef.current = {
    onViewChange: () => emitView(),
  };

  /* ---------- ساخت صحنه (به‌محض آماده‌شدن ظرف صحنه) ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createEclipseScene(host, {
        onViewChange: () => cbRef.current.onViewChange(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__eclipseApi = sceneApi;
    sceneApi.setImmediate({ mode: 'solar', nodeDeg: 0, distanceU: 0.05 });
    setApi(sceneApi);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__eclipseApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, [host]);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  /* ---------- هم‌گام‌سازی صحنه با کنترل‌ها ---------- */
  const applyState = useCallback((next) => {
    const merged = { mode, nodeDeg, distanceU, ...next };
    if (next.mode !== undefined) setMode(merged.mode);
    if (next.nodeDeg !== undefined) setNodeDeg(merged.nodeDeg);
    if (next.distanceU !== undefined) setDistanceU(merged.distanceU);
    apiRef.current?.setState(merged);
  }, [mode, nodeDeg, distanceU]);

  const chooseMode = useCallback(
    (nextMode) => {
      if (nextMode === mode) return;
      sounds.select();
      const preset = nextMode === 'lunar'
        ? { nodeDeg: 0, distanceU: 0.1 }
        : { nodeDeg: 0, distanceU: 0.05 };
      applyState({ mode: nextMode, ...preset });
    },
    [mode, applyState]
  );

  const applyPreset = useCallback(
    (preset) => {
      sounds.click();
      applyState({ mode: preset.mode, nodeDeg: preset.nodeDeg, distanceU: preset.distanceU });
    },
    [applyState]
  );

  const presetsForMode = useMemo(() => ECLIPSE_PRESETS.filter((p) => p.mode === mode), [mode]);

  const handleResetView = useCallback(() => {
    sounds.click();
    apiRef.current?.resetView();
  }, []);

  /* ---------- شروع ---------- */
  const startLab = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    setView('lab');
    setPhase('playing');
    setEndStats(null);
    apiRef.current?.setImmediate({ mode, nodeDeg, distanceU });
  }, [mode, nodeDeg, distanceU]);

  const startQuiz = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('space', { volume: 0.85 });
    setView('quiz');
    setPhase('playing');
    setEndStats(null);
    setQuizKey((k) => k + 1);
    showToast('چالش گرفتگی آغاز شد — با دقت بخوان و پاسخ درست را انتخاب کن', 'info', 2600);
  }, [showToast]);

  const handleStart = useCallback(
    (chosen) => {
      if (chosen === 'quiz') startQuiz();
      else startLab();
    },
    [startLab, startQuiz]
  );

  const finishQuiz = useCallback((stats) => {
    const { correct, total, score } = stats;
    const stars = correct >= total - 1 ? 3 : correct >= Math.ceil(total * 0.6) ? 2 : 1;
    const { best, isRecord } = submitBest('eclipse', 'quiz', score);
    setEndStats({ ...stats, stars, isRecord, best });
    setPhase('ended');
    sounds.gameComplete();
    if (isRecord) setTimeout(() => sounds.record(), 750);
  }, []);

  const total = ECLIPSE_QUIZ.length;

  return (
    <div className="app-root eclipse-root">
      <TopBar
        title="سایه‌های ماه و خورشید"
        icon={<Eclipse size={20} />}
        onExit={onExit}
        actions={
          <>
            {phase === 'playing' && view === 'lab' && (
              <>
                <IconButton label="دانشنامهٔ گرفتگی‌ها" onClick={() => { sounds.click(); setFactsOpen(true); }}>
                  <BookOpen size={17} />
                </IconButton>
                <IconButton label="بازنشانی نما" onClick={handleResetView}>
                  <RotateCcw size={16} />
                </IconButton>
              </>
            )}
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && view === 'lab' && (
          <>
            <StatChip tone={mode === 'solar' ? 'gold' : 'violet'} icon={mode === 'solar' ? <Sun size={13} /> : <Moon size={13} />} value={mode === 'solar' ? 'خورشیدگرفتگی' : 'ماه‌گرفتگی'} />
            <StatChip tone="cyan" icon={<Layers size={13} />} label="نوع" value={eclipseTypeInfo(mode, geom.type).fa.replace('خورشیدگرفتگی ', '').replace(' (حلقهٔ آتش)', ' (کمانی)')} />
            {view === 'lab' && (
              <button type="button" className="btn btn-ghost btn-sm ec-topquiz" onClick={startQuiz}>
                <Lightbulb size={14} />
                چالش ۷ پرسشی
              </button>
            )}
          </>
        )}
        {phase === 'playing' && view === 'quiz' && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { sounds.click(); startLab(); }}>
            <Telescope size={14} />
            آزمایشگاه گرفتگی
          </button>
        )}
      </TopBar>

      {phase !== 'start' && (
        <div className={`ec-body ${view !== 'lab' ? 'ec-body--hidden' : ''}`} aria-hidden={view !== 'lab'}>
          {/* صحنه */}
          <div className="scene-wrap ec-scene">
            <div className="scene-container ec-container" ref={setHost}>
              {webglError && (
                <div className="scene-fallback">
                  <div>
                    <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                    <p>برای دیدن صحنهٔ سه‌بعدی گرفتگی، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                  </div>
                </div>
              )}
              {!sceneReady && !webglError && (
                <div className="z-scene-loading">
                  <div className="orbit-loader" />
                  <span>در حال چیدن خورشید، زمین و ماه…</span>
                </div>
              )}
            </div>
            {api && <EclipseOverlay api={api} subscribeView={subscribeView} />}
            <div className="scene-vignette" />
            <div className="ec-scene__legend">
              <span><Info size={12} /> اندازه‌ها و کجی مدار نمایشی است؛ محاسبه‌ها واقعی</span>
              <span className="ec-hide-sm"><Eye size={12} /> کشیدن = چرخش نما</span>
            </div>
          </div>

          {/* پنل کنترل و نتیجه */}
          <aside className="ec-panel" aria-label="کنترل‌های آزمایشگاه گرفتگی">
            <div className="ec-mode" role="tablist" aria-label="نوع گرفتگی">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'solar'}
                className={`ec-mode__btn ${mode === 'solar' ? 'active' : ''}`}
                onClick={() => chooseMode('solar')}
              >
                <Sun size={16} />
                خورشیدگرفتگی
                <small>ماه نو</small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'lunar'}
                className={`ec-mode__btn ${mode === 'lunar' ? 'active' : ''}`}
                onClick={() => chooseMode('lunar')}
              >
                <Moon size={16} />
                ماه‌گرفتگی
                <small>ماه بدر</small>
              </button>
            </div>

            <div className="ec-presets" role="group" aria-label="حالت‌های آماده">
              {presetsForMode.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`ec-preset ${activePreset && activePreset.id === p.id ? 'active' : ''}`}
                  onClick={() => applyPreset(p)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="ec-sliders">
              <label className="ec-slider">
                <span className="ec-slider__top">
                  <span><Orbit size={13} /> فاصلهٔ خط گره‌ها از جهت خورشید</span>
                  <b>{toFa(nodeDeg.toFixed(1))}°</b>
                </span>
                <input
                  type="range"
                  min="0"
                  max="90"
                  step="0.5"
                  value={nodeDeg}
                  onChange={(e) => applyState({ nodeDeg: Number(e.target.value) })}
                  aria-label="فاصلهٔ خط گره‌ها از جهت خورشید (درجه)"
                />
                <span className="ec-slider__hint">
                  {nodeDeg < 10.5
                    ? 'نزدیک فصل گرفتگی: خط گره‌ها تقریباً رو به خورشید است.'
                    : nodeDeg < 17.2
                      ? 'لبهٔ فصل گرفتگی: ماه از کنار سایه می‌گذرد (گرفتگی جزئی یا نیم‌سایه).'
                      : 'بیرون فصل گرفتگی: ماه از بالا یا پایین سایه می‌گذرد؛ گرفتگی رخ نمی‌دهد.'}
                </span>
              </label>

              <label className="ec-slider">
                <span className="ec-slider__top">
                  <span><Moon size={13} /> فاصلهٔ ماه از زمین</span>
                  <b>{toFaInt(moonDistanceKm(distanceU))} کیلومتر</b>
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.005"
                  value={distanceU}
                  onChange={(e) => applyState({ distanceU: Number(e.target.value) })}
                  aria-label="فاصلهٔ ماه از زمین (از حضیض تا اوج)"
                />
                <span className="ec-slider__hint ec-slider__ends">
                  <span>حضیض {toFaInt(MOON_PERIGEE_KM)} کیلومتر</span>
                  <span>اوج {toFaInt(MOON_APOGEE_KM)} کیلومتر</span>
                </span>
              </label>
            </div>

            <ResultCard geom={geom} mode={mode} />

            <div className="ec-panel__foot">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { sounds.click(); setFactsOpen(true); }}>
                <BookOpen size={14} />
                دانشنامهٔ کامل گرفتگی‌ها
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={startQuiz}>
                <Lightbulb size={14} />
                چالش ۷ پرسشی
              </button>
            </div>
          </aside>
        </div>
      )}

      {phase === 'playing' && view === 'quiz' && (
        <QuizView key={quizKey} onFinish={finishQuiz} onExitToLab={() => { sounds.click(); startLab(); }} />
      )}

      {phase === 'start' && (
        <EclipseStartModal startView={startView} setStartView={setStartView} onStart={handleStart} onExit={onExit} />
      )}
      {phase === 'ended' && endStats && (
        <EclipseEndModal stats={endStats} onRestartQuiz={startQuiz} onLab={startLab} onExit={onExit} />
      )}
      {factsOpen && <EclipseFactsModal onClose={() => setFactsOpen(false)} />}
      {helpOpen && <EclipseHelpModal onClose={() => setHelpOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
