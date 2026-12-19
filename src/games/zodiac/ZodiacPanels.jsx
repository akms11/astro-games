import React, { useEffect, useReducer, useRef } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Clock,
  Compass,
  Eye,
  Hand,
  Info,
  Lightbulb,
  Lock,
  Orbit,
  Sparkles,
  Star,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { Modal, Confetti, StarRating } from '../../components/ui.jsx';
import { toFa, formatClock } from '../../utils/format.js';
import { ZODIACS, ZODIAC_BY_ID, SEASONAL_POINTS, SEASON_COLORS, STAGES } from './zodiacData.js';
import ConstellationFigure from './ConstellationFigure.jsx';

/* ============================================================
   برچسب‌های روی صحنه (با تصویرسازی سه‌بعدی هم‌زمان)
============================================================ */
export function ZodiacOverlay({ api, subscribeView, placedZodiacs, showHints, hoverSeasonalId }) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribeView(() => force()), [subscribeView]);
  if (!api) return null;

  const slots = api.getSlotScreenPositions();
  const seasonals = api.getSeasonalScreenPositions();
  const appSun = api.getApparentSunScreen();
  const hoveredPoint = hoverSeasonalId ? SEASONAL_POINTS.find((p) => p.id === hoverSeasonalId) : null;
  const hoveredScreen = hoveredPoint ? seasonals.find((s) => s.id === hoveredPoint.id) : null;

  const compact = typeof window !== 'undefined' && window.innerWidth < 640;

  return (
    <div className="scene-overlay z-overlay">
      {slots.map((s) => {
        if (!s || s.visible === false) return null;
        const placedId = Object.keys(placedZodiacs).find((k) => placedZodiacs[k] === s.sunDeg);
        const placedZodiac = placedId ? ZODIAC_BY_ID[placedId] : null;
        const isCardinal = [0, 90, 180, 270].includes(s.sunDeg);
        const seasonKey = ['spring', 'summer', 'autumn', 'winter'][Math.floor(s.sunDeg / 90) % 4];
        const seasonColor = SEASON_COLORS[seasonKey];
        const opacity = Math.max(0.32, Math.min(1, 0.42 + (s.depth + 1) * 0.3));
        return (
          <div key={`lbl-${s.sunDeg}`} className="z-slot-label" style={{ left: s.x, top: s.y + (compact ? 15 : 26), opacity }}>
            {placedZodiac && (
              <div className="z-slot-label__name" style={{ color: placedZodiac.color }}>
                {placedZodiac.nameFa}
              </div>
            )}
            {showHints && (
              <div className="z-slot-label__deg" style={{ color: placedZodiac ? 'rgba(235,242,255,.8)' : 'var(--ink-faint)' }}>
                {toFa(s.sunDeg)}°
              </div>
            )}
            {showHints && isCardinal && !compact && (
              <div className="z-slot-label__season" style={{ color: placedZodiac ? placedZodiac.color : seasonColor }}>
                {placedZodiac?.seasonLabel ||
                  (s.sunDeg === 0 ? 'آغاز بهار' : s.sunDeg === 90 ? 'آغاز تابستان' : s.sunDeg === 180 ? 'آغاز پاییز' : 'آغاز زمستان')}
              </div>
            )}
          </div>
        );
      })}

      <div className="z-appsun-hud" aria-live="off">
        <span className="z-appsun-label__dot" />
        <span>خورشید ظاهراً در پس‌زمینه</span>
        <b>{toFa(Math.round(appSun.deg))}°</b>
      </div>

      {hoveredPoint && hoveredScreen && hoveredScreen.visible !== false && (
        <div
          className="z-season-tip"
          style={{ left: hoveredScreen.x, top: hoveredScreen.y - 34, borderColor: hoveredPoint.color, color: hoveredPoint.color }}
        >
          <strong>{hoveredPoint.nameFa}</strong>
          <small>{hoveredPoint.dateFa}</small>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   نوار کارت‌های برج‌ها
============================================================ */
function DeckCardInner({ z, placed, locked, selected, onPointerDown, onActivate, disabled }) {
  return (
    <button
      type="button"
      className={`z-card ${placed ? 'is-placed' : ''} ${locked ? 'is-locked' : ''} ${selected ? 'is-selected' : ''}`}
      style={{ '--zc': z.color }}
      aria-label={
        placed
          ? `برج ${z.nameFa} — قرار گرفته؛ برای دیدن اطلاعات بزن`
          : locked
            ? `برج ${z.nameFa} — در مرحله‌های بعد`
            : `برج ${z.nameFa} — بکش و روی جایگاهش رها کن یا انتخابش کن`
      }
      aria-pressed={selected}
      aria-disabled={locked}
      onPointerDown={(e) => onPointerDown(e, z)}
      onClick={(e) => {
        if (e.detail === 0) onActivate(z);
      }}
      disabled={disabled}
    >
      <span className="z-card__order">{toFa(z.order)}</span>
      {placed && (
        <span className="z-card__done" aria-hidden="true">
          <Check size={11} strokeWidth={3} />
        </span>
      )}
      <span className="z-card__figure">
        <ConstellationFigure zodiacId={z.id} color={locked ? '#6d7a9e' : z.color} width={48} height={48} lineWidth={3.2} dotRadius={5.4} />
      </span>
      <span className="z-card__fa">{z.nameFa}</span>
      <span className="z-card__en">{z.nameEn}</span>
      <span className="z-card__month">{z.solarMonth}</span>
      {locked && (
        <span className="z-card__lock">
          <Lock size={9} /> مرحله بعد
        </span>
      )}
    </button>
  );
}

const DeckCard = React.memo(DeckCardInner);

export const BottomDeck = React.memo(function BottomDeck({
  placedZodiacs,
  requiredIds,
  selectedCardId,
  stageIndex,
  disabled,
  onCardPointerDown,
  onCardActivate,
  onInfo,
}) {
  const scrollerRef = useRef(null);

  // با ورود به هر مرحله، اولین کارت لازم را وسط نوار بیاور
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const first = requiredIds.find((id) => placedZodiacs[id] === undefined) || requiredIds[0];
    const el = scroller.querySelector(`[data-zid="${first}"]`);
    if (el && el.scrollIntoView) {
      const t = setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }, 260);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [stageIndex, requiredIds, placedZodiacs]);

  const allowedIds = requiredIds && requiredIds.length ? requiredIds : ZODIACS.map((z) => z.id);

  return (
    <section className="z-deck-wrap" aria-label="کارت‌های دوازده برج">
      <div className="z-deck-head">
        <span className="z-deck-head__title">
          <Hand size={14} />
          کارت‌ها را بکش و روی حلقه رها کن
        </span>
        <span className="z-deck-head__hint">یا کارت را انتخاب کن و روی جایگاهش بزن</span>
      </div>
      <div className="z-deck" ref={scrollerRef}>
        {ZODIACS.map((z) => {
          const placed = placedZodiacs[z.id] !== undefined;
          const allowed = allowedIds.includes(z.id);
          const locked = !allowed && !placed;
          return (
            <span key={z.id} data-zid={z.id} className="z-deck__item">
              <DeckCard
                z={z}
                placed={placed}
                locked={locked}
                selected={selectedCardId === z.id}
                disabled={disabled}
                onPointerDown={onCardPointerDown}
                onActivate={(zz) => (placed ? onInfo(zz) : onCardActivate(zz))}
              />
            </span>
          );
        })}
      </div>
    </section>
  );
});

/* ============================================================
   کارت شناور هنگام کشیدن
============================================================ */
export function DragGhost({ zodiac, x, y }) {
  if (!zodiac) return null;
  return (
    <div
      className="z-drag-ghost"
      style={{ left: x, top: y, '--zc': zodiac.color, borderColor: zodiac.color, boxShadow: `0 18px 44px ${zodiac.color}55` }}
      aria-hidden="true"
    >
      <ConstellationFigure zodiacId={zodiac.id} color={zodiac.color} width={46} height={46} lineWidth={3.4} dotRadius={5.6} />
      <span className="z-drag-ghost__name">{zodiac.nameFa}</span>
    </div>
  );
}

/* ============================================================
   پنل اطلاعات علمی
============================================================ */
export function ZodiacInfoPanel({ info, onClose }) {
  if (!info) return null;
  let title = '';
  let subtitle = '';
  let rows = [];
  let infoText = '';
  let lightText = '';
  let specialFacts = [];
  let color = 'var(--gold)';
  let figureId = null;

  if (info.type === 'seasonal') {
    const p = SEASONAL_POINTS.find((q) => q.id === info.id);
    if (!p) return null;
    title = p.nameFa;
    subtitle = `${p.nameEn} • ${p.dateFa}`;
    color = p.color;
    rows = [
      { label: 'تاریخ تقریبی', value: p.dateFa },
      { label: 'ماه شمسی', value: p.solarMonth },
      { label: 'طول دایرةالبروجی خورشید', value: `${toFa(p.sunDeg)}°` },
      { label: 'موقعیت زمین در مدار', value: `${toFa(p.theta)}°` },
      { label: 'برج مرتبط', value: p.zodiacName },
      { label: 'فصل', value: p.seasonFa },
    ];
    infoText = p.info;
    lightText = p.sunLight;
  } else if (info.type === 'zodiac') {
    const z = ZODIAC_BY_ID[info.id];
    if (!z) return null;
    title = z.nameFa;
    subtitle = `${z.nameEn} • برج شماره ${toFa(z.order)}`;
    color = z.color;
    figureId = z.id;
    rows = [
      { label: 'نام انگلیسی', value: z.nameEn },
      { label: 'شماره ترتیب', value: toFa(z.order) },
      { label: 'مبدأ دایرةالبروجی', value: `${toFa(z.startDeg)}° تا ${toFa(z.startDeg + 30)}°` },
      { label: 'ماه شمسی', value: z.solarMonth },
      { label: 'بازه تاریخی', value: z.dateRange },
      { label: 'فصل', value: z.seasons },
    ];
    infoText = z.info;
    specialFacts = z.specialFacts || [];
  }

  return (
    <aside className="info-panel z-info" style={{ '--ic': color }} aria-label={`اطلاعات ${title}`}>
      <button type="button" className="iconbtn iconbtn--sm z-info__close" onClick={onClose} aria-label="بستن اطلاعات" title="بستن">
        <X size={15} />
      </button>
      <div className="z-info__head">
        {figureId && (
          <span className="z-info__figure">
            <ConstellationFigure zodiacId={figureId} color={color} width={56} height={56} lineWidth={3.2} dotRadius={5.6} />
          </span>
        )}
        <div>
          <h3 style={{ color }}>{title}</h3>
          <div className="z-info__sub">{subtitle}</div>
        </div>
      </div>
      <div className="z-info__rows">
        {rows.map((r, i) => (
          <div key={i} className="z-info__row">
            <span className="z-info__label">{r.label}</span>
            <span className="z-info__value">{r.value}</span>
          </div>
        ))}
      </div>
      <p className="z-info__text">{infoText}</p>
      {specialFacts.length > 0 && (
        <div className="z-info__special" role="note">
          <strong><Sparkles size={13} /> نکتهٔ این برج</strong>
          {specialFacts.map((f) => (
            <p key={f}>{f}</p>
          ))}
        </div>
      )}
      {lightText && (
        <p className="z-info__light">
          <strong>تابش خورشید:</strong> {lightText}
        </p>
      )}
    </aside>
  );
}

/* ============================================================
   مودال شروع
============================================================ */
export function ZodiacStartModal({ onStart, onExit }) {
  return (
    <Modal label="شروع بازی دایرةالبروج" hideClose>
      <div className="modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">دایرةالبروج و مدار زمین</h2>
      <p className="modal-sub">
        زمین را روی مدارش به حرکت دربیاور، چهار نقطه اصلی سال را بشناس و دوازده صورت فلکی را
        با شکل واقعی‌شان روی حلقه دایرةالبروج بنشان.
      </p>
      <ul className="tip-list z-start-tips">
        <li>
          <Hand size={15} />
          <span><strong>بکش و رها کن:</strong> کارت هر برج را از پایین صفحه بردار و روی جایگاه درستش روی حلقه رها کن. یا کارت را انتخاب کن و روی جایگاهش بزن.</span>
        </li>
        <li>
          <Target size={15} />
          <span><strong>چهار نشانگر فصلی:</strong> روی ستاره‌های رنگارنگ مدار بزن تا زمین به آن نقطه برود و بدانی خورشید در آن روز کدام برج را پس‌زمینه خود دارد.</span>
        </li>
        <li>
          <Lightbulb size={15} />
          <span><strong>راهنما و امتیاز:</strong> هر جایگذاری درست ۱۰ امتیاز دارد؛ اگر مرحله را بی‌خطا تمام کنی پاداش می‌گیری. راهنما و پاسخ کمی از امتیاز کم می‌کند.</span>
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
export function ZodiacHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای دایرةالبروج</h2>
      <p className="modal-sub">
        این بازی برای یادگیری دایرةالبروج، مدار زمین و چهار نقطه اصلی سال ساخته شده است.
        خورشید در مرکز مدار است، زمین به دور آن می‌چرخد و دوازده برج فلکی هر کدام ۳۰ درجه از حلقه دایرةالبروج را پر می‌کنند.
      </p>

      <div className="z-help-grid">
        <div>
          <h4 className="modal-section-title"><Compass size={14} /> چطور بازی کنیم؟</h4>
          <ul className="tip-list z-help-list">
            <li><span>کارت هر برج را از نوار پایین بکش و روی جایگاه صحیح آن روی حلقه رها کن؛ یا کارت را انتخاب کن و روی جایگاه بزن.</span></li>
            <li><span>هر برج ۳۰ درجه از دایرةالبروج را می‌گیرد و ترتیب برج‌ها پیوسته است: حمل ۰°، ثور ۳۰°، جوزا ۶۰° و …</span></li>
            <li><span>بازی شش مرحله دارد: دو برج اعتدالین، دو برج انقلابین و سپس برج‌های هر فصل.</span></li>
            <li><span>روی صورت فلکیِ نشسته کلیک کن تا اطلاعات علمی‌اش را ببینی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Sparkles size={14} /> چهار نقطه اصلی سال</h4>
          <ul className="tip-list z-help-list">
            <li><span><strong style={{ color: 'var(--spring)' }}>اعتدال بهاری</strong> ≈ ۲۰ مارس — خورشید ظاهراً در ۰°، مبدأ برج حمل</span></li>
            <li><span><strong style={{ color: 'var(--summer)' }}>انقلاب تابستانی</strong> ≈ ۲۱ ژوئن — خورشید ظاهراً در ۹۰°، مبدأ برج سرطان</span></li>
            <li><span><strong style={{ color: 'var(--autumn)' }}>اعتدال پاییزی</strong> ≈ ۲۲ سپتامبر — خورشید ظاهراً در ۱۸۰°، مبدأ برج میزان</span></li>
            <li><span><strong style={{ color: 'var(--winter)' }}>انقلاب زمستانی</strong> ≈ ۲۱ دسامبر — خورشید ظاهراً در ۲۷۰°، مبدأ برج جدی</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Info size={14} /> نکته علمی مهم: خورشید ظاهری</h4>
      <p className="z-help-text">
        زاویه‌های دایرةالبروج مربوط به موقعیت <strong>ظاهری</strong> خورشیدند؛ یعنی از زمین به خورشید نگاه می‌کنیم و
        می‌بینیم در پس‌زمینه کدام برج قرار گرفته است. خط‌چین طلایی در صحنه همین خط دید را نشان می‌دهد: از زمین، از میان خورشید،
        تا حلقه دایرةالبروج. پس وقتی خورشید ظاهراً در برج حمل است، زمین در سمت مقابل مدار قرار دارد.
        در این مدل مدار زمین دایره‌ای نمایش داده شده؛ در واقعیت بیضی بسیار نزدیک به دایره است (گریز از مرکز حدود ۰٫۰۱۶۷).
      </p>

      <h4 className="modal-section-title"><Hand size={14} /> کنترل‌های صحنه</h4>
      <ul className="tip-list z-help-list z-help-list--cols">
        <li><span><strong>چرخش صحنه:</strong> کشیدن ماوس یا انگشت روی صحنه</span></li>
        <li><span><strong>بزرگ‌نمایی:</strong> چرخ ماوس یا دو انگشت روی صفحه لمسی</span></li>
        <li><span><strong>کلیک روی نقاط فصلی:</strong> حرکت زمین به آن نقطه و نمایش اطلاعات</span></li>
        <li><span><strong>دکمه‌های نوار بالا:</strong> راهنما، نمایش پاسخ، درجه‌ها، صدا و سرعت حرکت زمین</span></li>
      </ul>

      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>متوجه شدم</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   جشن پایان مرحله
============================================================ */
export function ZodiacStageCelebration({ stage, nextStage, onNext }) {
  return (
    <div className="celebration" role="dialog" aria-modal="true" aria-label="پایان مرحله">
      <Confetti count={56} />
      <div className="celebrate-box">
        <div className="modal-icon" style={{ marginBottom: 0 }}><Star size={24} /></div>
        <h2>مرحله {toFa(STAGES.indexOf(stage) + 1)} کامل شد!</h2>
        <p>
          {stage.title} را بی‌نقص چیدی.
          {nextStage ? (
            <>
              <br />
              مرحله بعد: <strong style={{ color: 'var(--ink)' }}>{nextStage.title}</strong>
            </>
          ) : null}
        </p>
        <button type="button" className="btn btn-primary btn-lg" onClick={onNext}>
          {nextStage ? 'شروع مرحله بعد' : 'دیدن نتیجه'}
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   مودال پایان بازی
============================================================ */
export function ZodiacEndModal({ stats, onRestart, onExit }) {
  const { score, elapsed, correct, wrong, hints, answersUsed, isRecord, best, stars } = stats;
  const rank =
    stars === 3
      ? 'ستاره‌شناسِ تمام‌عیار'
      : stars === 2
        ? 'رصدگرِ ماهر'
        : 'کاوشگرِ کوشا';
  const message =
    stars === 3
      ? 'هر دوازده برج را بی‌خطا روی حلقه نشاندی؛ دایرةالبروج را مثل یک اخترشناس بلدی!'
      : stars === 2
        ? 'عالی بود! چند اشتباه کوچک راهت را منحرف کرد، اما آسمان را خوب شناختی.'
        : 'سفر را کامل کردی؛ یک بار دیگر بازی کن تا با دقت بیشتر ستاره‌های کامل را بگیری.';

  return (
    <>
      <Modal label="نتیجه کاوش" hideClose>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}><Trophy size={24} /></div>
          {isRecord && (
            <span className="record-badge"><Award size={14} /> رکورد جدید شخصی!</span>
          )}
          <StarRating value={stars} size={42} />
          <h2 className="result-rank">{rank}</h2>
          <p className="result-text">{message}</p>
        </div>

        <div className="stat-grid z-end-stats">
          <div className="stat-box">
            <span className="stat-box__num">{toFa(score)}</span>
            <span className="stat-box__lbl">امتیاز</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num cyan">{formatClock(elapsed)}</span>
            <span className="stat-box__lbl">زمان کاوش</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num green">{toFa(correct)}</span>
            <span className="stat-box__lbl">برج درست</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num coral">{toFa(wrong)}</span>
            <span className="stat-box__lbl">تلاش اشتباه</span>
          </div>
        </div>

        <div className="z-end-extra">
          <span className="chip gold"><Trophy size={12} /> بهترین رکورد شما: <b>{toFa(Math.max(best, score))}</b></span>
          <span className="chip"><Lightbulb size={12} /> راهنما: <b>{toFa(hints)}</b></span>
          {answersUsed && <span className="chip"><Eye size={12} /> نمایش پاسخ: <b>استفاده شد</b></span>}
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <Sparkles size={17} />
            کاوش دوباره
          </button>
          {onExit && (
            <button type="button" className="btn btn-ghost" onClick={onExit}>
              بازگشت به رصدخانه
            </button>
          )}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={60} /></div>
    </>
  );
}
