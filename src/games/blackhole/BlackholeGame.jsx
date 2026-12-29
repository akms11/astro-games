import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Clock,
  Crosshair,
  Flame,
  Info,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Orbit,
  Plus,
  RotateCcw,
  Rocket,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { BLACKHOLE_FACTS, createBlackholeScene } from './blackholeScene.js';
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

/* ============================================================
   مودال شروع
============================================================ */
function BlackholeStartModal({ onStart, onExit }) {
  const best = getBest('blackhole', 'default');
  return (
    <Modal label="شروع بازی لبهٔ افق" hideClose wide>
      <div className="modal-icon bh-modal-icon"><Orbit size={24} /></div>
      <h2 className="modal-title">لبهٔ افق</h2>
      <p className="modal-sub">
        کاوشگر کوچکت را در مدار یک <b>سیاه‌چالهٔ فوق‌سنگین</b> رها کرده‌اند. <b>۱۶ بستهٔ داده</b> در سه حلقهٔ مداری
        دور قرص برافزایشی می‌چرخند؛ با پیشرانه‌هایت به سوی آن‌ها برو و جمعشان کن. هرچه به سیاه‌چاله نزدیک‌تر شوی
        امتیاز بیشتر و کشش زمان شدیدتر است — اما اگر از مرز <b>افق رویداد</b> بگذری، برای همیشه ناپدید می‌شوی!
      </p>

      <ol className="bh-steps">
        <li><b>هدف:</b> ۱۶ بستهٔ داده را جمع کن. نشانگر زرد/آبی/بنفش نزدیک‌ترین بسته و فاصله‌اش را نشان می‌دهد؛ به سمتش برو.</li>
        <li><b>حرکت:</b> W به جلو (به سمت مرکز و بالای صفحه)، S عقب (دور شدن از مرکز)، A/D چپ و راست — همه نسبت به دوربین. با کشیدن ماوس یا انگشت، دوربین را دور سیاه‌چاله بچرخان.</li>
        <li><b>نجات:</b> گرانش تو را به مرکز می‌کشد. اگر نوار «فاصله از افق» به نزدیکی ۱ رسید یا هشدار قرمز آمد، با S عقب بکش یا با Shift/Space پالس اضطراری بزن. حلقهٔ سرخ‌رنگ در صحنه مرز خطر را نشان می‌دهد.</li>
      </ol>

      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Orbit size={17} /></span>
          <div><strong>شبیه‌سازی نسبیتی زنده</strong><small>نور در میدان گرانشی سیاه‌چاله خم می‌شود؛ قرص برافزایشی، سایه و حلقهٔ فوتونی با شیدر رهگیری پرتو رندر می‌شوند</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Target size={17} /></span>
          <div><strong>سه حلقهٔ داده</strong><small>حلقهٔ بیرونی ×۱، میانی ×۲ و درونی ×۳ امتیاز دارد؛ ۱۶ بسته را در کمتر از ۷٫۵ ثانیه پشت‌سرهم بگیر تا ضریب تا ×۶ بالا برود</small></div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Zap size={17} /></span>
          <div><strong>گرانش و پالس اضطراری</strong><small>سیاه‌چاله تو را به سمت خود می‌کشد؛ با Shift پالس سریع بزن تا از افق رویداد دور شوی. نزدیک افق، زمان کندتر می‌گذرد!</small></div>
        </div>
      </div>

      <ul className="tip-list rv-controls-tips">
        <li>
          <Navigation size={15} />
          <span><strong>کیبورد:</strong> W/S جلو و عقب (به سمت مرکز/دور از آن)، A/D چپ و راست نسبت به دوربین • Shift یا Space برای پالس اضطراری (مصرف انرژی) • کشیدن ماوس روی صحنه دوربین را می‌چرخاند و چرخ ماوس زوم می‌کند.</span>
        </li>
        <li>
          <Zap size={15} />
          <span><strong>موبایل:</strong> اهرمک مجازی پایین-چپ برای رانش، دکمهٔ «پالس» پایین-راست و کشیدن انگشت روی صحنه برای چرخاندن دوربین. با دو انگشت (یا دکمه‌های + و −) صحنه را دور یا نزدیک کن و با دکمهٔ تمام‌صفحه، نمای بزرگ‌تری بگیر.</span>
        </li>
        <li>
          <Sparkles size={15} />
          <span><strong>نشانگر بسته‌ها:</strong> نشانگر روی هر بستهٔ داده فاصله و ضریب آن را نشان می‌دهد؛ بسته‌های آبی نزدیک سیاه‌چاله ارزش بیشتری دارند.</span>
        </li>
      </ul>

      {best > 0 && (
        <div className="rv-start-best"><Trophy size={14} /> بهترین رکورد شما: <b>{toFa(best)}</b></div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Rocket size={18} />
          شروع مأموریت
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
   دانشنامهٔ سیاه‌چاله
============================================================ */
function BlackholeEncyclopediaModal({ onClose }) {
  return (
    <Modal label="دانشنامهٔ سیاه‌چاله" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">دانشنامهٔ سیاه‌چاله</h2>
      <p className="modal-sub">
        {toFa(BLACKHOLE_FACTS.length)} نکتهٔ علمی دربارهٔ افق رویداد، قرص برافزایشی، نسبیت و مشاهده‌های واقعی سیاه‌چاله‌ها.
        هر بستهٔ داده که در بازی جمع می‌کنی یکی از همین نکته‌ها را نشان می‌دهد.
      </p>
      <ol className="bh-encyclopedia">
        {BLACKHOLE_FACTS.map((f, i) => (
          <li key={f}><span>{toFa(i + 1)}</span><p>{f}</p></li>
        ))}
      </ol>
      <div className="modal-actions modal-actions--center">
        <button type="button" className="btn btn-primary" onClick={onClose}>بستن دانشنامه</button>
      </div>
    </Modal>
  );
}

/* ============================================================
   مودال راهنما
============================================================ */
function BlackholeHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای لبهٔ افق</h2>
      <p className="modal-sub">
        این بازی یک سیاه‌چالهٔ شوارتزشیلد را با رهگیری پرتوهای خمیده در شیدر شبیه‌سازی می‌کند؛ دوربین تو ناظری است
        که نور قرص برافزایشی و ستارگان پشت سیاه‌چاله را با همگرایی گرانشی می‌بیند. کاوشگر در صفحه‌ای بالای قرص حرکت می‌کند
        و نیروی گرانش مداوم آن را به سمت مرکز می‌کشد.
      </p>

      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Navigation size={14} /> کنترل‌ها و هدف</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>رانش:</strong> W جلو (به سمت مرکز سیاه‌چاله و بالای صفحه) • S عقب (دور شدن از مرکز) • A / D چپ و راست. حرکت کاوشگر همیشه نسبت به جهت دوربین است؛ برای فرار از سقوط، S را نگه دار یا پالس بزن.</span></li>
            <li><span><strong>پالس اضطراری:</strong> Shift یا Space (یا دکمهٔ پالس) یک ضربهٔ سریع در جهت حرکت فعلی می‌زند؛ ۰٫۲۸ انرژی مصرف می‌کند و ۱٫۸ ثانیه آماده‌سازی دارد. انرژی با گذر زمان و جمع‌کردن بسته‌ها پر می‌شود.</span></li>
            <li><span><strong>دوربین آزاد:</strong> با کشیدن ماوس یا انگشت روی صحنه، دوربین را دور میدان بچرخان؛ با چرخ ماوس نزدیک‌تر یا دورتر شو.</span></li>
            <li><span><strong>هدف:</strong> همهٔ ۱۶ بستهٔ داده را جمع کن. بسته‌های حلقهٔ درونی (آبی، شعاع ۲۲ تا ۳۰) ضریب ×۳، حلقهٔ میانی (طلایی، ۳۵ تا ۴۶) ×۲ و حلقهٔ بیرونی (بنفش، ۵۲ تا ۶۸) ×۱ دارند.</span></li>
            <li><span><strong>خطر:</strong> نوار «فاصله از افق» فاصله را به واحد Rs نشان می‌دهد: بالای ۲ امن است و نزدیک ۱ خطر سقوط. اگر عدد به ۱ نزدیک شد یا هشدار قرمز آمد، فوراً با S عقب بکش یا پالس بزن. حلقهٔ خط‌چین سرخ‌رنگ در صحنه همین مرز هشدار است.</span></li>
            <li><span><strong>دانشنامه:</strong> با دکمهٔ کتاب در نوار بالا، ۱۶ نکتهٔ علمی کامل دربارهٔ سیاه‌چاله‌ها را یک‌جا بخوان.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Orbit size={14} /> فیزیک سیاه‌چاله در بازی</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>افق رویداد:</strong> کره‌ای به شعاع Rs که هیچ نور و ماده‌ای از آن بازنمی‌گردد؛ در شیدر، مرز ۱ واحد (Rs) است.</span></li>
            <li><span><strong>کرهٔ فوتونی:</strong> در ۱٫۵ Rs نور می‌تواند در مدار دایره‌ای بچرخد؛ پرتوهای نزدیک این ناحیه چند بار دور سیاه‌چاله می‌پیچند و حلقهٔ فوتونی روشن را می‌سازند.</span></li>
            <li><span><strong>قرص برافزایشی:</strong> گاز چرخان با دمای میلیون‌ها درجه؛ در بازی از ۲٫۳ تا ۶٫۴ Rs کشیده شده و چرخش آن با زمان تغییر می‌کند.</span></li>
            <li><span><strong>دوپلر نسبیتی:</strong> سمت نزدیک‌شوندهٔ قرص (که به سمت دوربین می‌آید) درخشان‌تر و آبی‌تر و سمت دورشونده کم‌نورتر و سرخ‌تر رندر می‌شود.</span></li>
            <li><span><strong>اتساع زمان:</strong> ضریب ساعت √(۱ − Rs/r) روی صفحه نشان می‌دهد ساعت کاوشگر نسبت به ناظر دور چه‌قدر کندتر کار می‌کند.</span></li>
          </ul>
        </div>
      </div>

      <h4 className="modal-section-title"><Sparkles size={14} /> نکته‌های امتیاز</h4>
      <p className="s-help-text">
        هر بستهٔ داده ۱۰۰ امتیاز ضربدر ضریب حلقه و ضربدر ضریب زنجیره می‌دهد؛ اگر در کمتر از ۷٫۵ ثانیه بستهٔ بعدی را بگیری،
        ضریب زنجیره یکی بالا می‌رود (تا ×۶). با جمع‌کردن بسته‌ها نکته‌های علمی دربارهٔ سیاه‌چاله‌ها هم نمایش داده می‌شود.
        در پایان مأموریت، امتیاز بالاتر و سرعت بیشتر ستارهٔ بیشتری می‌دهد. اگر در افق رویداد گیر کنی، مأموریت ناتمام می‌ماند
        اما بسته‌های جمع‌شده و رکوردت ثبت می‌شوند.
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
function BlackholeEndModal({ stats, onRestart, onExit }) {
  const { score, stars, isRecord, best, elapsed, collected, total, maxChain, victory } = stats;
  const rank = victory
    ? stars === 3
      ? 'کاوشگرِ افسانهٔ افق'
      : stars === 2
        ? 'فیزیک‌دانِ شجاع مدار'
        : 'مسافرِ تازه‌کار'
    : collected >= 10
      ? 'مرزشناسِ افق'
      : 'ماجراجوی کنجکاو';
  const message = victory
    ? stars === 3
      ? 'هر ۱۶ بستهٔ داده را از دل میدان گرانشی بیرون کشیدی و با امتیاز درخشان از لبهٔ افق برگشتی؛ بی‌نقص!'
      : stars === 2
        ? 'مأموریت کامل شد! برای سه‌ستاره‌شدن سریع‌تر بسته‌ها را درو کن و زنجیرهٔ امتیاز را بلندتر نگه دار.'
        : 'همهٔ بسته‌ها جمع شدند؛ یک بار دیگر با مسیر بهتر و پالس‌های به‌موقع امتیاز بالاتری بگیر.'
    : `کاوشگر در افق رویداد ناپدید شد و نورش برای همیشه در سیاه‌چاله ماند! ${toFa(collected)} بستهٔ داده جمع کردی؛ با پالس به‌موقع و دوری از مرز افق دوباره تلاش کن.`;
  return (
    <>
      <Modal label="نتیجه مأموریت لبهٔ افق" hideClose wide>
        <div className="result-head">
          <div className="modal-icon" style={{ marginBottom: 4 }}>
            {victory ? <Trophy size={24} /> : <Orbit size={24} />}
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
            <span className="stat-box__num cyan">{toFa(collected)} از {toFa(total)}</span>
            <span className="stat-box__lbl">بستهٔ داده</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num gold">×{toFa(maxChain)}</span>
            <span className="stat-box__lbl">بیشترین زنجیره</span>
          </div>
          <div className="stat-box">
            <span className="stat-box__num coral">{formatClock(Math.round(elapsed))}</span>
            <span className="stat-box__lbl">زمان مأموریت</span>
          </div>
        </div>

        <div className="m-recap">
          <div className="m-recap__best" style={{ justifyContent: 'center' }}>
            <span className="chip gold"><Trophy size={12} /> بهترین رکورد شما: <b>{toFa(Math.max(best, score))}</b></span>
            <span className="chip"><Info size={12} /> {victory ? 'همهٔ بسته‌ها جمع شدند' : 'عبور از افق رویداد'}</span>
            <span className="chip cyan"><Sparkles size={12} /> شبیه‌سازی همگرایی گرانشی و دوپلر نسبیتی</span>
          </div>
        </div>

        <div className="modal-actions modal-actions--center">
          <button type="button" className="btn btn-primary btn-lg" onClick={onRestart}>
            <RotateCcw size={17} />
            مأموریت دوباره
          </button>
          {onExit && <button type="button" className="btn btn-ghost" onClick={onExit}>بازگشت به رصدخانه</button>}
        </div>
      </Modal>
      <div className="z-confetti-fixed" aria-hidden="true"><Confetti count={victory ? 64 : 14} /></div>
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
      aria-label="اهرمک رانش"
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
   بازی اصلی
============================================================ */
export default function BlackholeGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef(null);

  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [snap, setSnap] = useState({
    score: 0,
    chain: 1,
    comboTimer: 0,
    maxChain: 1,
    collected: 0,
    total: 16,
    energy: 1,
    pulseCd: 0,
    pulseReady: true,
    pulseRatio: 1,
    r3d: 62,
    rRs: 6.9,
    clockFactor: 0.92,
    danger: false,
    dead: false,
    won: false,
    time: 0,
    nearest: null,
    nearestMul: 1,
  });
  const [popups, setPopups] = useState([]);
  const [factCard, setFactCard] = useState(null);
  const [endStats, setEndStats] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [encyclopediaOpen, setEncyclopediaOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [touchUI, setTouchUI] = useState(false);
  const [banner, setBanner] = useState(null);
  const [isFull, setIsFull] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);

  const snapRef = useRef(snap);
  snapRef.current = snap;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const endedRef = useRef(false);
  const popupIdRef = useRef(0);
  const popupTimers = useRef([]);
  const factTimerRef = useRef(null);
  const quickTimerRef = useRef(null);
  const bannerTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const keysRef = useRef({ up: false, down: false, left: false, right: false });
  const joyRef = useRef({ x: 0, y: 0 });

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
    const doc = document.documentElement;
    setCanFullscreen(!!(doc.requestFullscreen || doc.webkitRequestFullscreen));
    const onChange = () => {
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      setIsFull(!!fs);
      // پس از تغییر حالت تمام‌صفحه اندازهٔ صحنه دوباره محاسبه شود
      window.dispatchEvent(new Event('resize'));
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    sounds.click();
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        return;
      }
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else showToast('مرورگر تو حالت تمام‌صفحه را ندارد؛ با دکمه‌های + و − صحنه را کوچک‌تر کن', 'info', 2600);
    } catch {
      showToast('حالت تمام‌صفحه باز نشد؛ با دکمه‌های + و − صحنه را تنظیم کن', 'info', 2400);
    }
  }, [showToast]);

  const zoomScene = useCallback((factor) => {
    sounds.click();
    apiRef.current?.zoomBy(factor);
  }, []);

  const addPopup = useCallback((text, tone = 'cyan') => {
    const id = ++popupIdRef.current;
    setPopups((p) => [...p.slice(-4), { id, text, tone }]);
    const tm = setTimeout(() => setPopups((p) => p.filter((q) => q.id !== id)), 1150);
    popupTimers.current.push(tm);
  }, []);

  /* ---------- پایان مأموریت ---------- */
  const endMission = useCallback(
    (reason, payload) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const cur = snapRef.current;
      const st = payload || {
        score: cur.score,
        maxChain: cur.maxChain,
        time: cur.time,
        collected: cur.collected,
        total: cur.total,
      };
      const victory = reason === 'victory';
      const finalScore = Math.max(0, Math.round(st.score || 0));
      const { best, isRecord } = submitBest('blackhole', 'default', finalScore);
      const stars = victory ? (finalScore >= 4200 ? 3 : finalScore >= 2400 ? 2 : 1) : st.collected >= 11 ? 2 : st.collected >= 5 ? 1 : 0;
      setEndStats({
        score: finalScore,
        maxChain: st.maxChain || 1,
        time: st.time || 0,
        elapsed: st.time || 0,
        collected: st.collected || 0,
        total: st.total || 16,
        victory,
        stars,
        best,
        isRecord,
      });
      apiRef.current?.setRunning(false);
      apiRef.current?.stopEngine();
      apiRef.current?.setInput(0, 0);
      keysRef.current = { up: false, down: false, left: false, right: false };
      joyRef.current = { x: 0, y: 0 };
      setPhase('ended');
      clearTimeout(factTimerRef.current);
      clearTimeout(quickTimerRef.current);
      setQuickOpen(false);
      setFactCard(null);
      if (victory) sounds.missionWin();
      else sounds.wrong();
      if (isRecord) setTimeout(() => sounds.record(), 900);
    },
    []
  );

  cbRef.current = {
    onCollect: ({ gained, chain, mult }) => {
      addPopup(`+${toFa(gained)}${mult > 1 ? ` ×${toFa(mult)}` : ''}`, mult >= 3 ? 'cyan' : mult === 2 ? 'gold' : 'violet');
      if (chain >= 3) sounds.starSparkle();
    },
    onFact: ({ fact, title }) => {
      setFactCard({ fact, title });
      clearTimeout(factTimerRef.current);
      factTimerRef.current = setTimeout(() => setFactCard(null), 9000);
    },
    onVictory: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('victory', payload);
      }, 1200);
    },
    onDeath: (payload) => {
      setTimeout(() => {
        if (phaseRef.current === 'playing') endMission('dead', payload);
      }, 1100);
    },
    onSnapshot: (s) => {
      setSnap(s);
    },
  };

  /* ---------- ساخت صحنه ---------- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createBlackholeScene(container, {
        onCollect: (d) => cbRef.current.onCollect(d),
        onFact: (d) => cbRef.current.onFact(d),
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
    if (import.meta.env.DEV) window.__blackholeApi = sceneApi;
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__blackholeApi;
      sceneApi.dispose();
    };
  }, []);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(factTimerRef.current);
      clearTimeout(bannerTimerRef.current);
      popupTimers.current.forEach((t) => clearTimeout(t));
    },
    []
  );

  /* ---------- شروع مأموریت ---------- */
  const startMission = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('cosmos', { volume: 0.85 });
    endedRef.current = false;
    keysRef.current = { up: false, down: false, left: false, right: false };
    joyRef.current = { x: 0, y: 0 };
    setPopups([]);
    setEndStats(null);
    setBanner(null);
    setFactCard(null);
    clearTimeout(factTimerRef.current);
    setQuickOpen(true);
    clearTimeout(quickTimerRef.current);
    quickTimerRef.current = setTimeout(() => setQuickOpen(false), 13000);
    setPhase('playing');
    const api = apiRef.current;
    if (api) {
      api.setInput(0, 0);
      api.startMission();
    }
    showToast('مأموریت: ۱۶ بستهٔ داده را جمع کن — مراقب افق رویداد باش!', 'info', 3000);
  }, [showToast]);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startMission();
  }, [phase, startMission]);

  /* ---------- کیبورد ---------- */
  const syncMove = useCallback(() => {
    const k = keysRef.current;
    const j = joyRef.current;
    const mx = clamp((k.right ? 1 : 0) - (k.left ? 1 : 0) + j.x, -1, 1);
    const my = clamp((k.up ? 1 : 0) - (k.down ? 1 : 0) + j.y, -1, 1);
    apiRef.current?.setInput(mx, my);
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
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') { if (!e.repeat) apiRef.current?.requestPulse(); }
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
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [phase, syncMove]);

  useEffect(() => {
    if (phase !== 'playing') {
      keysRef.current = { up: false, down: false, left: false, right: false };
      joyRef.current = { x: 0, y: 0 };
      apiRef.current?.setInput(0, 0);
    }
  }, [phase]);

  const onJoyChange = useCallback(
    (x, y) => {
      joyRef.current = { x, y };
      syncMove();
    },
    [syncMove]
  );

  /* ---------- مقادیر نمایشی ---------- */
  const distPct = clamp((snap.rRs - 1) / 6, 0, 1) * 100;
  const nearest = snap.nearest;
  const lowTime = snap.comboTimer > 0 && snap.chain > 1;

  return (
    <div className="app-root blackhole-root">
      <TopBar
        title="لبهٔ افق"
        icon={<Orbit size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد مأموریت" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            {canFullscreen && (
              <IconButton label={isFull ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه (بزرگ‌تر شدن صفحه)'} onClick={toggleFullscreen} active={isFull}>
                {isFull ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </IconButton>
            )}
            <IconButton label="دانشنامهٔ سیاه‌چاله" onClick={() => { sounds.click(); setEncyclopediaOpen(true); }}>
              <BookOpen size={17} />
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => { sounds.click(); setHelpOpen(true); }}>
              <CircleHelp size={17} />
            </IconButton>
          </>
        }
      >
        {phase === 'playing' && (
          <>
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(snap.score)} />
            <StatChip tone="cyan" icon={<Target size={13} />} label="بستهٔ داده" value={`${toFa(snap.collected)}/${toFa(snap.total)}`} />
            {snap.chain > 1 && <StatChip tone="gold" icon={<Flame size={13} />} label="زنجیره" value={`×${toFa(snap.chain)}`} />}
            <span className={`chip bh-clock-chip ${snap.clockFactor < 0.75 ? 'violet' : 'gold'}`} title="اتساع زمان گرانشی">
              <Clock size={13} />
              <span>ساعت:</span>
              <b>{toFa(Math.round(snap.clockFactor * 100))}٪</b>
            </span>
          </>
        )}
      </TopBar>

      <div className="scene-wrap bh-scene">
        <div className="scene-container bh-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن سیاه‌چاله، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading bh-loading">
              <div className="orbit-loader" />
              <span>در حال خم‌کردن پرتوهای نور…</span>
            </div>
          )}
        </div>

        {phase === 'playing' && (
          <>
            {/* نشانگر بستهٔ دادهٔ نزدیک */}
            {nearest && nearest.visible && (
              <div
                className={`bh-marker bh-marker--m${snap.nearestMul}`}
                style={{ left: `${clamp(nearest.sx, 34, (containerRef.current?.clientWidth || 1200) - 34)}px`, top: `${clamp(nearest.sy, 34, (containerRef.current?.clientHeight || 800) - 120)}px` }}
                aria-hidden="true"
              >
                <span className="bh-marker__ring"><Crosshair size={22} /></span>
                <span className="bh-marker__lbl">
                  {toFa(nearest.dist)} م
                  {snap.nearestMul > 1 && <i>×{toFa(snap.nearestMul)}</i>}
                </span>
              </div>
            )}

            {/* راهنمای سریع شروع مأموریت */}
            {quickOpen && (
              <aside className="bh-onboarding panel" role="status" aria-label="راهنمای سریع">
                <div className="bh-onboarding__head">
                  <strong><Sparkles size={13} /> راهنمای سریع</strong>
                  <button
                    type="button"
                    onClick={() => {
                      clearTimeout(quickTimerRef.current);
                      setQuickOpen(false);
                    }}
                    aria-label="بستن راهنمای سریع"
                    title="بستن"
                  >
                    <X size={13} />
                  </button>
                </div>
                <ol>
                  <li><b>نشانگر</b> نزدیک‌ترین بستهٔ داده را نشان می‌دهد؛ با W A S D به سمتش برو.</li>
                  <li><b>گرانش</b> تو را به مرکز می‌کشد؛ <b>S</b> عقب می‌راند و <b>Shift/Space</b> پالس نجات است.</li>
                  <li>نوار <b>فاصله از افق</b>: بالای ۲ Rs امن، نزدیک ۱ Rs سقوط. حلقهٔ سرخ در صحنه مرز خطر است.</li>
                </ol>
              </aside>
            )}

            {/* هشدار افق رویداد */}
            {snap.danger && (
              <>
                <div className="bh-danger" aria-hidden="true" />
                <div className="bh-danger-lbl" role="alert"><Info size={14} /> نزدیک افق رویداد! عقب بکش</div>
              </>
            )}

            {/* نکتهٔ علمی */}
            {factCard && (
              <div className="bh-fact panel" role="status">
                <button
                  type="button"
                  className="bh-fact__close"
                  aria-label="بستن نکته"
                  onClick={() => {
                    clearTimeout(factTimerRef.current);
                    setFactCard(null);
                  }}
                >
                  ×
                </button>
                <div className="bh-fact__kicker"><Sparkles size={13} /> {factCard.title}</div>
                <p>{factCard.fact}</p>
              </div>
            )}

            {/* جهش امتیاز */}
            {popups.length > 0 && (
              <div className="bh-pops" aria-hidden="true">
                {popups.map((p) => (
                  <span key={p.id} className={`bh-pop bh-pop--${p.tone}`}>{p.text}</span>
                ))}
              </div>
            )}

            {/* سنجه‌های پایین صفحه */}
            <div className="bh-bottom">
              <div className="bh-gauge panel">
                <div className="bh-row">
                  <span className="bh-lbl"><Orbit size={13} /> فاصله از افق</span>
                  <b className="bh-val">{toFa(Math.round(snap.rRs * 10) / 10)} Rs</b>
                </div>
                <div className="bh-bar bh-bar--dist" title="فاصله از افق رویداد">
                  <span style={{ width: `${distPct}%` }} />
                </div>
                <div className="bh-gauge__hint">بالای ۲ Rs امن • نزدیک ۱ Rs سقوط — با S دور شو یا پالس بزن</div>
                <div className="bh-row bh-row--second">
                  <span className="bh-lbl"><Clock size={13} /> کشش زمان</span>
                  <b className="bh-val">{toFa(Math.round(snap.clockFactor * 100))}٪</b>
                </div>
                <div className="bh-bar">
                  <span style={{ width: `${Math.round(snap.clockFactor * 100)}%` }} />
                </div>
              </div>
              <div className={`bh-pulse panel ${snap.pulseReady ? 'is-ready' : ''}`}>
                <Zap size={13} />
                <span>پالس</span>
                <div className="bh-pulse__bar">
                  <span style={{ width: `${Math.round(snap.pulseRatio * 100)}%` }} />
                </div>
                <small>{snap.pulseCd > 0.05 ? `${toFa(snap.pulseCd.toFixed(1))} ثانیه` : 'آماده'}</small>
              </div>
            </div>

            {!touchUI && (
              <div className="rv-keys bh-keys">
                <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> رانش</span>
                <span><kbd>Shift</kbd> پالس</span>
                <span><kbd>کشیدن ماوس</kbd> چرخش دوربین</span>
                <span><kbd>چرخ ماوس</kbd> زوم</span>
              </div>
            )}

            <div className="bh-zoom" role="group" aria-label="بزرگ‌نمایی صحنه">
              <button type="button" className="bh-zoom__btn" onClick={() => zoomScene(1.18)} aria-label="کوچک‌تر کردن صحنه (دور شدن دوربین)" title="کوچک‌تر کردن صحنه">
                <Minus size={16} />
              </button>
              <button type="button" className="bh-zoom__btn" onClick={() => zoomScene(0.84)} aria-label="بزرگ‌تر کردن صحنه (نزدیک شدن دوربین)" title="بزرگ‌تر کردن صحنه">
                <Plus size={16} />
              </button>
            </div>

            {touchUI && (
              <>
                <div className="bh-touch-left">
                  <Joystick onChange={onJoyChange} />
                </div>
                <button
                  type="button"
                  className={`bh-pulsebtn ${snap.pulseReady ? 'is-ready' : ''}`}
                  aria-label="پالس اضطراری"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    apiRef.current?.requestPulse();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <Zap size={22} />
                  <span>پالس</span>
                </button>
              </>
            )}
          </>
        )}
      </div>

      {phase === 'start' && <BlackholeStartModal onStart={startMission} onExit={onExit} />}
      {phase === 'ended' && endStats && <BlackholeEndModal stats={endStats} onRestart={startMission} onExit={onExit} />}
      {helpOpen && <BlackholeHelpModal onClose={() => setHelpOpen(false)} />}
      {encyclopediaOpen && <BlackholeEncyclopediaModal onClose={() => setEncyclopediaOpen(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
