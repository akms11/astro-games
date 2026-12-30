import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Clock,
  Compass,
  Eye,
  Info,
  ListChecks,
  MapPin,
  Moon,
  Pause,
  Play,
  Sparkles,
  Star,
  Sun,
  Sunset,
  Telescope,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CITIES,
  CITY_BY_ID,
  CRESCENT_FACTS,
  DEFAULT_LUNAR_YEAR,
  LUNAR_MONTHS,
  LUNAR_YEARS,
  VISIBILITY_BY_ID,
  VISIBILITY_LEVELS,
  buildCrescentQuiz,
  crescentForMonth,
  currentHijri,
  formatLocalTime,
  jdToLocalParts,
} from './crescentData.js';
import { createCrescentScene } from './crescentScene.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { formatJalali, gregorianToJalali } from '../../utils/jalali.js';
import { IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';

/* ============================================================
   مودال‌ها
============================================================ */
function CrescentStartModal({ onStart, onQuiz, onExit }) {
  return (
    <Modal label="شروع بازی رصد هلال ماه نو" hideClose wide>
      <div className="modal-icon"><Moon size={24} /></div>
      <h2 className="modal-title">رصد هلال ماه نو</h2>
      <p className="modal-sub">
        سال و ماه قمری و شهرت را انتخاب کن و در یک گنبد سه‌بعدی ببین در شامگاه شروع ماه، خورشید چه ساعتی غروب می‌کند،
        ماه چه ساعتی غروب می‌کند، چقدر فرصت رصد داری و هلال در چه ارتفاع و با چه جدایی زاویه‌ای از خورشید قرار دارد.
        همهٔ محاسبه‌ها برای موقعیت واقعی شهرهای ایران انجام می‌شود و می‌توانی آسمان را بچرخانی و افق شرق را هم ببینی.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><MapPin size={17} /></span>
          <div><strong>شهر خودت را انتخاب کن</strong><small>از تهران و مشهد تا اهواز، تبریز و چابهار؛ زمان غروب و ارتفاع ماه برای عرض و طول جغرافیایی هر شهر جداگانه محاسبه می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><CalendarDays size={17} /></span>
          <div><strong>همهٔ ماه‌های قمری</strong><small>سال‌های ۱۴۴۰ تا ۱۴۵۲ هجری قمری؛ سال پیش‌فرض ۱۴۴۸ (سال جاری) است. برای هر ماه دو شامگاه نامزد رصد بررسی می‌شود.</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Telescope size={17} /></span>
          <div><strong>گنبد سه‌بعدی و برآورد رصد</strong><small>در آسمان سه‌بعدی بچرخ تا افق غرب و شرق را ببینی؛ غروب خورشید و ماه، فرصت رصد، ارتفاع ماه، جدایی زاویه‌ای، قوس رؤیت، سن و روشنایی هلال را بخوان و گذر زمان را پخش کن.</small></div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع رصد هلال
        </button>
        <button type="button" className="btn btn-cyan" onClick={onQuiz}>
          <ListChecks size={17} />
          چالش رصد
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

function CrescentHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای رصد هلال ماه" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای رصد هلال ماه نو</h2>
      <p className="modal-sub">
        در هر ماه قمری، هلال ماه نو چند ساعت پس از مقارنه (هم‌طول‌شدن ماه و خورشید) در غرب آسمان پدیدار می‌شود. این
        بازی داده‌های واقعی رصد را برای شهرهای ایران محاسبه و شبیه‌سازی می‌کند.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Eye size={14} /> شاخص‌های رصد</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>فرصت رصد:</strong> فاصلهٔ زمانی غروب ماه تا غروب خورشید؛ هرچه بیشتر، آسمان تاریک‌تر و هلال بالاتر است.</span></li>
            <li><span><strong>ارتفاع ماه هنگام غروب:</strong> بلندی ماه بالای افق غربی در لحظهٔ غروب خورشید.</span></li>
            <li><span><strong>جدایی زاویه‌ای (قوس نور):</strong> فاصلهٔ زاویه‌ای ماه و خورشید در آسمان. زیر حدود ۷٫۵ درجه (حد دانژون) رؤیت با چشم ممکن نیست.</span></li>
            <li><span><strong>قوس رؤیت:</strong> اختلاف ارتفاع ماه و خورشید؛ هرچه بیشتر باشد هلال از روشنایی و غبار افق بالاتر است.</span></li>
            <li><span><strong>سن هلال:</strong> مدت زمان گذشته از لحظهٔ مقارنه؛ هلال‌های کمتر از چند ساعت معمولاً دیده نمی‌شوند.</span></li>
            <li><span><strong>گنبد سه‌بعدی:</strong> صحنه را با ماوس یا انگشت بکش تا دور خود بچرخی؛ با دکمه‌های «غرب»، «شرق»، «جنوب» و «شمال» مستقیم به آن سمت افق نگاه کن و با چرخ ماوس یا دو انگشت زوم کن. افق شرق برای دیدن آسمان بامداد و ستارگان طلوع‌کننده است.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Telescope size={14} /> نتیجهٔ برآورد</h4>
          <ul className="tip-list s-help-list">
            <li><span>چهار سطح داریم: <b>ناممکن</b>، <b>فقط با تلسکوپ</b>، <b>با دوربین دوچشمی</b> و <b>با چشم غیرمسلح</b>.</span></li>
            <li><span>این برآورد آموزشی بر پایهٔ چهار شاخص بالا است و جای اعلام رسمی تقویم یا فتوا را نمی‌گیرد؛ رؤیت واقعی به صافی هوا، غبار و تیزبینی ناظر هم بستگی دارد.</span></li>
            <li><span>تاریخ ماه‌های قمری با تقویم جدولی محاسبه شده است؛ آغاز رسمی ماه در تقویم هجری قمری به رؤیت هلال بستگی دارد.</span></li>
            <li><span>زمان‌ها به وقت رسمی ایران (UTC+۳:۳۰) هستند.</span></li>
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
export default function CrescentGame({ onExit }) {
  const today = useMemo(() => currentHijri(), []);
  const initialYear = LUNAR_YEARS.includes(today.hy) ? today.hy : DEFAULT_LUNAR_YEAR;
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [viewAz, setViewAz] = useState(270);
  const [phase, setPhase] = useState('start');
  const [hy, setHy] = useState(initialYear);
  const [hm, setHm] = useState(today.hm >= 1 && today.hm <= 12 ? today.hm : 7);
  const [cityId, setCityId] = useState('tehran');
  const [eveningId, setEveningId] = useState(2);
  const [offsetMin, setOffsetMin] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const offsetRef = useRef(0);
  offsetRef.current = offsetMin;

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

  /* ---------- ساخت صحنهٔ سه‌بعدی ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let api = null;
    try {
      api = createCrescentScene(host, {
        onView: ({ az }) => {
          const a = ((az % 360) + 360) % 360;
          setViewAz((prev) => (Math.abs(((a - prev + 540) % 360) - 180) < 1.5 ? prev : a));
        },
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__crescentApi = api;
    setSceneApi(api);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__crescentApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  const city = CITY_BY_ID[cityId] || CITY_BY_ID.tehran;
  const result = useMemo(() => crescentForMonth(hy, hm, cityId, eveningId), [hy, hm, cityId, eveningId]);
  const data = result.data;
  const level = VISIBILITY_BY_ID[data.level];

  // هم‌گام‌سازی آسمان سه‌بعدی با شهر، شامگاه و زمان انتخاب‌شده
  useEffect(() => {
    if (!sceneApi) return;
    sceneApi.setSky(city, data.sunsetJD, offsetMin);
  }, [sceneApi, city, data.sunsetJD, offsetMin, data]);

  // خلاصهٔ هر ۱۲ ماه سال انتخاب‌شده برای شهر و شامگاه جاری
  const monthSummaries = useMemo(
    () =>
      LUNAR_MONTHS.map((_, i) => {
        const r = crescentForMonth(hy, i + 1, cityId, eveningId);
        return { hm: i + 1, level: r.data.level, lag: r.data.lagMin };
      }),
    [hy, cityId, eveningId]
  );

  const tEnd = Math.max(35, data.lagMin != null ? Math.max(data.lagMin, -25) + 14 : 35);
  const tStart = -25;

  // پخش گذر زمان شب
  useEffect(() => {
    if (!playing || phase !== 'playing') return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = offsetRef.current + dt * 3.4; // حدود ۳٫۴ دقیقه در هر ثانیه
      if (next >= tEnd) {
        setOffsetMin(tEnd);
        setPlaying(false);
        return;
      }
      if (Math.floor(next) !== Math.floor(offsetRef.current)) sounds.timeTick();
      setOffsetMin(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, phase, tEnd]);

  const resetView = useCallback(() => {
    setPlaying(false);
    setOffsetMin(0);
  }, []);

  useEffect(() => {
    resetView();
  }, [hy, hm, cityId, eveningId, resetView]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('twilight', { volume: 0.85 });
    sounds.whoosh();
    setPhase('playing');
    showToast('رصد هلال آغاز شد — شهر، سال و ماه قمری را انتخاب کن', 'info', 2500);
  }, [showToast]);

  const openQuiz = useCallback(() => {
    sounds.click();
    setPlaying(false);
    setQuizOpen(true);
  }, []);

  const handleSelectMonth = useCallback((m) => {
    sounds.chime?.(m % 6);
    setHm(m);
  }, []);

  const VIEWS = [
    { fa: 'غرب (غروب)', az: 270 },
    { fa: 'شرق (طلوع)', az: 90 },
    { fa: 'جنوب', az: 180 },
    { fa: 'شمال', az: 0 },
  ];
  const setView = useCallback((az) => {
    sounds.modeSwitch?.();
    apiRef.current?.setView(az, 6);
    setViewAz(az);
  }, []);
  const viewName = (() => {
    const a = ((viewAz % 360) + 360) % 360;
    let best = VIEWS[0];
    let bd = 999;
    for (const v of VIEWS) {
      const d = Math.abs(((v.az - a + 540) % 360) - 180);
      if (d < bd) { bd = d; best = v; }
    }
    return bd <= 55 ? best.fa : 'چرخش آزاد';
  })();

  const quizQuestions = useMemo(() => buildCrescentQuiz(), []);
  const evening = result.evening;
  const eveningJalali = formatJalali(...Object.values(gregorianToJalali(evening.gy, evening.gm, evening.gd)));
  const startJalali = formatJalali(
    ...Object.values(gregorianToJalali(result.startGreg.gy, result.startGreg.gm, result.startGreg.gd))
  );
  const conj = result.conjunctionLocal;
  const conjJalali = formatJalali(...Object.values(gregorianToJalali(conj.gy, conj.gm, conj.gd)));
  const currentClock = toFa(formatLocalTime(jdToLocalParts(data.sunsetJD + offsetMin / 60).hours));
  const lagPositive = data.lagMin != null && data.lagMin > 0;

  return (
    <div className="app-root lab-root crescent-root">
      <TopBar
        title="رصد هلال ماه نو"
        icon={<Moon size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="چالش رصد هلال" onClick={openQuiz}>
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
            <StatChip tone="gold" icon={<CalendarDays size={13} />} value={`${result.fa} ${toFa(hy)}`} />
            <StatChip tone="cyan" icon={<MapPin size={13} />} value={city.fa} />
            <StatChip tone="" icon={<Moon size={13} />} value={level.fa} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap">
          <section className="lab-board" aria-label="شبیه‌سازی رصد هلال ماه">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Moon size={18} />
                هلال {result.fa} {toFa(hy)} • {city.fa}
              </h2>
              <div className="lab-seg" role="group" aria-label="شامگاه رصد">
                {result.evenings.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className={`lab-seg__btn ${eveningId === e.id ? 'is-active' : ''}`}
                    onClick={() => { sounds.click(); setEveningId(e.id); }}
                    aria-pressed={eveningId === e.id}
                  >
                    شب {e.id === 1 ? 'اول' : 'دوم'}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-canvas-wrap crescent-stage">
              <div className="crescent-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>برای دیدن گنبد سه‌بعدی آسمان، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال گستراندن گنبد آسمان…</span>
                  </div>
                )}
              </div>
              <div className={`crescent-verdict-tag verdict--${data.level}`}>
                <span className="crescent-verdict-tag__dot" />
                {level.fa}
              </div>
              <div className="lab-overlay-badge crescent-date-badge">
                <CalendarDays size={12} />
                {evening.label}: <b>{eveningJalali}</b>
              </div>
              <div className="lab-overlay-badge crescent-view-badge">
                <Compass size={12} /> نمای آسمان: <b>{viewName}</b>
              </div>
            </div>

            <div className="lab-controls" role="group" aria-label="کنترل رصد هلال">
              <label className="lab-field">
                <MapPin size={13} />
                <span>شهر</span>
                <select value={cityId} onChange={(e) => { sounds.bodySwitch?.(); setCityId(e.target.value); }} aria-label="انتخاب شهر">
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.fa}</option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                <CalendarDays size={13} />
                <span>سال قمری</span>
                <select value={hy} onChange={(e) => setHy(parseInt(e.target.value, 10))} aria-label="انتخاب سال هجری قمری">
                  {LUNAR_YEARS.map((y) => (
                    <option key={y} value={y}>{toFa(y)} هـ.ق</option>
                  ))}
                </select>
              </label>
              <label className="lab-field">
                <span>ماه</span>
                <select value={hm} onChange={(e) => setHm(parseInt(e.target.value, 10))} aria-label="انتخاب ماه قمری">
                  {LUNAR_MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="lab-btn lab-btn--gold"
                onClick={() => {
                  sounds.click();
                  if (playing) setPlaying(false);
                  else {
                    if (offsetMin >= tEnd - 0.5) setOffsetMin(tStart);
                    setPlaying(true);
                  }
                }}
              >
                {playing ? <Pause size={13} /> : <Play size={13} />}
                {playing ? 'توقف' : 'پخش غروب تا غروب ماه'}
              </button>
              <div className="crescent-views" role="group" aria-label="جهت دید آسمان">
                {VIEWS.map((v) => {
                  const active = Math.abs(((v.az - viewAz + 540) % 360) - 180) < 45;
                  return (
                    <button
                      key={v.az}
                      type="button"
                      className={`lab-btn ${active ? 'lab-btn--gold' : ''}`}
                      onClick={() => setView(v.az)}
                      aria-pressed={active}
                    >
                      <Compass size={12} />
                      {v.fa}
                    </button>
                  );
                })}
              </div>
              <label className="lab-field crescent-time-field">
                <Clock size={13} />
                <input
                  className="range lab-range"
                  type="range"
                  min={tStart}
                  max={Math.round(tEnd)}
                  step="1"
                  value={Math.round(clamp(offsetMin, tStart, tEnd))}
                  onChange={(e) => { setPlaying(false); setOffsetMin(parseFloat(e.target.value)); }}
                  aria-label="زمان نسبت به غروب خورشید (دقیقه)"
                />
                <b className="crescent-clock-val">{currentClock}</b>
              </label>
            </div>
          </section>

          <aside className="lab-side crescent-side" aria-label="داده‌های رصد هلال">
            <div className={`crescent-verdict verdict--${data.level}`}>
              <div className="crescent-verdict__head">
                <span className="crescent-verdict__icon">
                  {data.level === 'naked' ? <Eye size={18} /> : data.level === 'impossible' ? <Sun size={18} /> : <Telescope size={18} />}
                </span>
                <div>
                  <span className="lab-kicker"><Moon size={12} /> نتیجهٔ برآورد رصد</span>
                  <h3>{level.fa}</h3>
                </div>
                <span className="crescent-verdict__score">{toFa(Math.round(data.score * 100))}٪</span>
              </div>
              <p>{level.desc}</p>
            </div>

            <div className="lab-grid">
              <div className="lab-stat gold">
                <span><Sunset size={10} /> غروب خورشید</span>
                <b>{toFa(formatLocalTime(data.sunsetHours))}</b>
              </div>
              <div className="lab-stat cyan">
                <span><Moon size={10} /> غروب ماه</span>
                <b>{data.moonsetHours != null ? toFa(formatLocalTime(data.moonsetHours)) : '—'}</b>
              </div>
              <div className={`lab-stat ${lagPositive ? 'ok' : 'bad'}`}>
                <span><Clock size={10} /> فرصت رصد (پس از غروب)</span>
                <b>
                  {lagPositive
                    ? `${toFa(Math.round(data.lagMin))} دقیقه`
                    : data.lagMin != null
                      ? 'ماه پیش از خورشید غروب می‌کند'
                      : '—'}
                </b>
              </div>
              <div className="lab-stat">
                <span>ارتفاع ماه هنگام غروب</span>
                <b>{toFa(data.moonAltDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat">
                <span>جدایی زاویه‌ای (قوس نور)</span>
                <b>{toFa(data.arclDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat">
                <span>اختلاف ارتفاع (قوس رؤیت)</span>
                <b>{toFa(data.arcvDeg.toFixed(1))}°</b>
              </div>
              <div className="lab-stat">
                <span>سن هلال از مقارنه</span>
                <b>
                  {data.ageHours >= 0
                    ? `${toFa(Math.round(data.ageHours))} ساعت`
                    : `${toFa(Math.abs(Math.round(data.ageHours)))} ساعت پیش از مقارنه`}
                </b>
              </div>
              <div className="lab-stat">
                <span>روشنایی هلال</span>
                <b>{toFa((data.illuminatedFraction * 100).toFixed(1))}٪</b>
              </div>
              <div className="lab-stat">
                <span>سمت ماه نسبت به خورشید</span>
                <b>
                  {toFa(Math.abs(data.relAzDeg).toFixed(0))}° {data.relAzDeg >= 0 ? 'شمال‌تر (راست‌تر)' : 'جنوب‌تر (چپ‌تر)'}
                </b>
              </div>
              <div className="lab-stat">
                <span>فاصلهٔ ماه از زمین</span>
                <b>{toFa(Math.round(data.moonDistanceKm / 1000))} هزار کیلومتر</b>
              </div>
            </div>

            <div className="lab-note">
              <b>مقارنه (ماه نو نجومی):</b> {conjJalali}، ساعت {toFa(formatLocalTime(conj.hours))} به وقت ایران.
              {' '}آغاز تقریبی ماه {result.fa} در تقویم جدولی: <b>{startJalali}</b>.
              {' '}این شامگاه: <b>{eveningJalali}</b> ({evening.label}).
            </div>

            <div>
              <span className="lab-kicker"><CalendarDays size={12} /> همهٔ ماه‌های سال {toFa(hy)} (برای {city.fa}، شب {eveningId === 1 ? 'اول' : 'دوم'})</span>
              <div className="crescent-months" role="group" aria-label="انتخاب ماه قمری">
                {monthSummaries.map((m) => (
                  <button
                    key={m.hm}
                    type="button"
                    className={`crescent-month ${hm === m.hm ? 'is-active' : ''}`}
                    onClick={() => handleSelectMonth(m.hm)}
                    aria-pressed={hm === m.hm}
                    title={`${LUNAR_MONTHS[m.hm - 1]}: ${VISIBILITY_BY_ID[m.level].fa}`}
                  >
                    <i style={{ background: VISIBILITY_BY_ID[m.level].color }} />
                    {LUNAR_MONTHS[m.hm - 1]}
                  </button>
                ))}
              </div>
              <div className="crescent-legend">
                {VISIBILITY_LEVELS.map((v) => (
                  <span key={v.id}><i style={{ background: v.color }} />{v.fa}</span>
                ))}
              </div>
            </div>

            <ul className="lab-facts">
              {CRESCENT_FACTS.map((f) => (
                <li key={f}><Star size={11} /> <span>{f}</span></li>
              ))}
            </ul>
            <div className="lab-note gold">
              <Info size={12} /> این محاسبه‌ها برای آموزش و برآورد رصد است؛ آغاز رسمی ماه قمری به رؤیت هلال و اعلام مراجع
              بستگی دارد. زمان‌ها به وقت رسمی ایران (UTC+۳:۳۰) است.
            </div>
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <CrescentStartModal
          onStart={handleStart}
          onQuiz={() => { setPhase('playing'); setQuizOpen(true); }}
          onExit={onExit}
        />
      )}
      {helpOpen && <CrescentHelpModal onClose={() => setHelpOpen(false)} />}
      {quizOpen && (
        <Modal label="چالش رصد هلال ماه" onClose={() => setQuizOpen(false)} wide>
          <div className="modal-icon"><ListChecks size={24} /></div>
          <h2 className="modal-title">چالش رصد هلال ماه</h2>
          <p className="modal-sub">
            در هر پرسش، یک ماه قمری و شهری مشخص است؛ با توجه به موقعیت واقعی هلال در آن شامگاه، وضعیت رصد را حدس بزن.
          </p>
          <MiniQuiz gameId="crescent" mode="quiz" questions={quizQuestions} title="چالش هلال" onExit={() => setQuizOpen(false)} />
        </Modal>
      )}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
