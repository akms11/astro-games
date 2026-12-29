import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Coins,
  Crosshair,
  FastForward,
  Globe2,
  Heart,
  Info,
  Magnet,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import {
  DEFENSE_FACTS,
  EARTH_MAX_HP,
  ENEMY_TYPES,
  START_CREDITS,
  TOTAL_WAVES,
  TOWER_MAX_LEVEL,
  TOWER_ORDER,
  TOWER_TYPES,
  WAVES,
  towerDps,
  towerStats,
  upgradeCost,
  sellValue,
  waveHasGiant,
} from './defenseData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getBest, getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { toFa } from '../../utils/format.js';
import { clamp } from '../../utils/math.js';
import { Confetti, IconButton, Modal, StatChip, Toast, TopBar } from '../../components/ui.jsx';
import { createDefenseScene } from './defenseScene.js';

const TOWER_ICONS = {
  laser: Zap,
  railgun: Target,
  missile: Rocket,
  gravity: Magnet,
};

const ENEMY_ORDER = ['rock', 'comet', 'metal', 'giant'];

function waveSummary(waveNumber) {
  const wave = WAVES[Math.max(0, Math.min(TOTAL_WAVES - 1, waveNumber - 1))];
  if (!wave) return [];
  const counts = {};
  wave.groups.forEach((g) => {
    counts[g.type] = (counts[g.type] || 0) + g.count;
  });
  return ENEMY_ORDER.filter((t) => counts[t]).map((t) => ({ type: t, count: counts[t], ...ENEMY_TYPES[t] }));
}

function waveTotalCount(waveNumber) {
  return waveSummary(waveNumber).reduce((s, g) => s + g.count, 0);
}

/* ============================================================
   مودال شروع
============================================================ */
function DefenseStartModal({ onStart, onHelp, onExit }) {
  return (
    <Modal label="شروع بازی سپر زمین" hideClose wide>
      <div className="modal-icon"><Shield size={26} /></div>
      <h2 className="modal-title">سپر زمین</h2>
      <p className="modal-sub">
        بارش سیارک‌ها و دنباله‌دارها به سمت زمین آغاز شده است. تو فرماندهٔ سپر مداری زمینی: روی سکوهای دور سیاره
        برج‌های لیزری، ریل جنبشی، موشک پلاسما و تلهٔ گرانشی بساز، ارتقا بده و در ۱۲ موج از زمین دفاع کن.
      </p>
      <div className="st-brief">
        <div className="rv-brief__item">
          <span className="rv-brief__icon gold"><Coins size={17} /></span>
          <div>
            <strong>اعتبار و ساخت برج</strong>
            <small>با منهدم‌کردن سیارک‌ها اعتبار می‌گیری. یک سکوی خالی را روی مدار انتخاب کن و یکی از چهار برج را بساز؛ بعدها همان برج را ارتقا بده یا بفروش.</small>
          </div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon cyan"><Waves size={17} /></span>
          <div>
            <strong>۱۲ موج پی‌درپی</strong>
            <small>از سیارک‌های صخره‌ای و دنباله‌دارهای یخی تا سیارک‌های فلزی زره‌دار و سیارک‌های غول‌آسا. بین موج‌ها فرصت داری چیدمانت را اصلاح کنی.</small>
          </div>
        </div>
        <div className="rv-brief__item">
          <span className="rv-brief__icon violet"><Globe2 size={17} /></span>
          <div>
            <strong>زمین سه‌بعدی و صحنهٔ چرخان</strong>
            <small>زمین واقع‌گرایانه با ابرها و جو، ماه و سکوهای مداری را از هر زاویه ببین؛ صحنه را بچرخان و زوم کن تا مسیر سیارک‌ها را ببینی.</small>
          </div>
        </div>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
          <Sparkles size={18} />
          شروع دفاع
        </button>
        <button type="button" className="btn btn-cyan" onClick={onHelp}>
          <BookOpen size={17} />
          راهنمای بازی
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
function DefenseHelpModal({ onClose }) {
  return (
    <Modal label="راهنمای بازی سپر زمین" onClose={onClose} wide>
      <div className="modal-icon"><BookOpen size={24} /></div>
      <h2 className="modal-title">راهنمای سپر زمین</h2>
      <p className="modal-sub">
        هدف ساده است: نگذار هیچ سیارکی به زمین برسد. هر برخورد به اندازهٔ اندازهٔ سیارک به زمین آسیب می‌زند و اگر جان
        زمین به صفر برسد، سپر شکست می‌خورد.
      </p>
      <div className="s-help-grid">
        <div>
          <h4 className="modal-section-title"><Crosshair size={14} /> فرماندهی دفاع</h4>
          <ul className="tip-list s-help-list">
            <li><span>یک <strong>سکوی خالی</strong> روی مدار زمین را کلیک کن؛ در ستون کنار صحنه چهار برج می‌بینی. برج دلخواه را بساز.</span></li>
            <li><span>روی برج ساخته‌شده کلیک کن تا آسیب، برد و سرعت شلیکش را ببینی؛ می‌توانی آن را تا سطح ۳ ارتقا بدهی یا با ۷۰٪ هزینه بفروشی.</span></li>
            <li><span>وقتی آماده بودی دکمهٔ «شروع موج» را بزن. با هر موج، دشمن‌های بیشتری از جهت‌های مختلف می‌رسند.</span></li>
            <li><span>دکمه‌های <strong>توقف</strong> و <strong>سرعت ۲×</strong> برای مدیریت نبردند؛ صحنه را با ماوس یا انگشت بچرخان و با چرخ ماوس زوم کن.</span></li>
            <li><span>در پایان هر موج پاداش اعتبار می‌گیری و می‌توانی بین موج‌ها برج تازه بسازی.</span></li>
          </ul>
        </div>
        <div>
          <h4 className="modal-section-title"><Shield size={14} /> برج‌ها و دشمنان</h4>
          <ul className="tip-list s-help-list">
            <li><span><strong>لیزر مداری:</strong> ارزان و سریع؛ عالی برای دنباله‌دارهای یخی و سیارک‌های صخره‌ای.</span></li>
            <li><span><strong>توپ ریل جنبشی:</strong> شلیک کند اما پرقدرت و دوربرد؛ زرهٔ سیارک‌های فلزی را می‌شکند.</span></li>
            <li><span><strong>موشک پلاسما:</strong> انفجار خوشه‌ای که چند دشمن نزدیک هم را با هم می‌گیرد.</span></li>
            <li><span><strong>تلهٔ گرانشی:</strong> آسیب کم دارد اما گروهی از سیارک‌ها را کند می‌کند تا برج‌های دیگر فرصت شلیک داشته باشند.</span></li>
            <li><span><strong>سیارک غول‌آسا:</strong> در موج‌های ۱۰ تا ۱۲ می‌رسد؛ جان زیادی دارد و برخوردش ۵ واحد به زمین آسیب می‌زند. چند برج ارتقایافته کنار هم برایش آماده کن.</span></li>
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
   کارت ساخت برج / جزئیات برج
============================================================ */
function BuildOption({ type, credits, onBuild }) {
  const t = TOWER_TYPES[type];
  const s = towerStats(type, 1);
  const Icon = TOWER_ICONS[type];
  const afford = credits >= t.cost;
  return (
    <button
      type="button"
      className={`defense-buy ${afford ? '' : 'is-locked'}`}
      style={{ '--tc': t.color }}
      onClick={() => onBuild(type)}
      disabled={!afford}
      aria-label={`ساخت ${t.fa} با ${t.cost} اعتبار`}
    >
      <span className="defense-buy__icon"><Icon size={18} /></span>
      <span className="defense-buy__text">
        <span className="defense-buy__head">
          <b>{t.fa}</b>
          <span className="defense-buy__cost"><Coins size={12} /> {toFa(t.cost)}</span>
        </span>
        <small>{t.role}</small>
        <span className="defense-buy__stats">
          <span>آسیب {toFa(Math.round(s.damage))}</span>
          <span>برد {toFa(Math.round(s.range))}</span>
          <span>شلیک {toFa(s.fireRate.toFixed(1))}/ث</span>
        </span>
      </span>
    </button>
  );
}

function TowerDetails({ slotId, tower, credits, onUpgrade, onSell, onDeselect }) {
  const t = TOWER_TYPES[tower.type];
  const s = towerStats(tower.type, tower.level);
  const next = tower.level < TOWER_MAX_LEVEL ? towerStats(tower.type, tower.level + 1) : null;
  const upCost = upgradeCost(tower.type, tower.level);
  const refund = sellValue(tower.type, tower.level);
  const Icon = TOWER_ICONS[tower.type];
  return (
    <>
      <div className="defense-selected" style={{ '--tc': t.color }}>
        <span className="defense-selected__icon"><Icon size={20} /></span>
        <div className="defense-selected__text">
          <h3>{t.fa}</h3>
          <span className="defense-selected__meta">
            سکوی {toFa(slotId + 1)} · سطح {toFa(tower.level)} از {toFa(TOWER_MAX_LEVEL)}
            <span className="defense-level-dots" aria-hidden="true">
              {Array.from({ length: TOWER_MAX_LEVEL }, (_, i) => (
                <i key={i} className={i < tower.level ? 'on' : ''} />
              ))}
            </span>
          </span>
        </div>
        <button type="button" className="defense-deselect" onClick={onDeselect} aria-label="لغو انتخاب سکو">
          <ChevronLeft size={15} />
        </button>
      </div>

      <div className="lab-grid">
        <div className="lab-stat gold"><span>آسیب هر شلیک</span><b>{toFa(Math.round(s.damage))}</b></div>
        <div className="lab-stat cyan"><span>برد (واحد مداری)</span><b>{toFa(Math.round(s.range))}</b></div>
        <div className="lab-stat"><span>سرعت شلیک</span><b>{toFa(s.fireRate.toFixed(2))} / ثانیه</b></div>
        <div className="lab-stat"><span>آسیب بر ثانیه</span><b>{toFa(Math.round(towerDps(tower.type, tower.level)))}</b></div>
        {s.splash > 0 && (
          <div className="lab-stat"><span>شعاع انفجار</span><b>{toFa(Math.round(s.splash))}</b></div>
        )}
        {t.base.slow && (
          <>
            <div className="lab-stat"><span>کندشدن دشمن</span><b>{toFa(Math.round((1 - s.slow) * 100))}٪</b></div>
            <div className="lab-stat"><span>مدت اثر تله</span><b>{toFa(s.slowDur.toFixed(1))} ثانیه</b></div>
          </>
        )}
      </div>

      <p className="defense-role">{t.desc}</p>

      {next ? (
        <div className="defense-next">
          <span className="lab-kicker"><Star size={12} /> سطح بعدی ({toFa(tower.level + 1)})</span>
          <div className="defense-next__row">
            <span>آسیب: <b>{toFa(Math.round(s.damage))} ← {toFa(Math.round(next.damage))}</b></span>
            <span>برد: <b>{toFa(Math.round(s.range))} ← {toFa(Math.round(next.range))}</b></span>
            <span>سرعت: <b>{toFa(s.fireRate.toFixed(2))} ← {toFa(next.fireRate.toFixed(2))}</b></span>
          </div>
        </div>
      ) : (
        <div className="lab-note gold"><b>حداکثر سطح:</b> این برج به بالاترین سطح ارتقا رسیده است.</div>
      )}

      <div className="defense-actions">
        <button
          type="button"
          className="lab-btn lab-btn--gold defense-action-upgrade"
          onClick={onUpgrade}
          disabled={!next || credits < upCost}
        >
          <Star size={14} />
          {next ? `ارتقا به سطح ${toFa(tower.level + 1)} — ${toFa(upCost)} اعتبار` : 'حداکثر سطح'}
        </button>
        <button type="button" className="lab-btn defense-action-sell" onClick={onSell}>
          <Coins size={13} />
          فروش — {toFa(refund)} اعتبار
        </button>
      </div>
    </>
  );
}

/* ============================================================
   بازی اصلی
============================================================ */
export default function DefenseGame({ onExit }) {
  const [host, setHost] = useState(null);
  const apiRef = useRef(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start');
  const [snap, setSnap] = useState(null);
  const snapRef = useRef(null);
  const [result, setResult] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [best, setBest] = useState(() => getBest('defense', 'default'));
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [toast, setToast] = useState(null);
  const [hitTick, setHitTick] = useState(0);
  const toastTimerRef = useRef(null);
  const bossTimerRef = useRef(null);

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

  const showToast = useCallback((message, type = 'info', dur = 2400) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);

  useEffect(
    () => () => {
      clearTimeout(toastTimerRef.current);
      clearTimeout(bossTimerRef.current);
      sounds.stopAmbience();
    },
    []
  );

  /* ---------- ثبت رکورد در پایان نبرد ---------- */
  const finishRun = useCallback((ev, type) => {
    const score = Math.round(Number(ev.score) || 0);
    const res = submitBest('defense', 'default', score);
    setBest(res.best);
    const s = snapRef.current;
    setResult({
      type,
      score,
      kills: ev.kills ?? s?.kills ?? 0,
      earthHp: type === 'victory' ? (ev.earthHp ?? s?.earthHp ?? 0) : 0,
      wave: ev.wave ?? s?.waveNumber ?? 1,
      best: res.best,
      isRecord: res.isRecord && score > 0,
    });
    if (type === 'victory') {
      sounds.defenseVictory();
      if (res.isRecord && score > 0) setTimeout(() => sounds.record(), 1300);
    } else {
      sounds.defenseDefeat();
    }
  }, []);

  const handleSceneEvent = useCallback(
    (ev) => {
      if (!ev) return;
      switch (ev.type) {
        case 'select-slot':
          if (ev.slot != null) sounds.defenseSlot();
          break;
        case 'wave-start':
          sounds.defenseWave();
          showToast(
            ev.boss
              ? `موج ${toFa(ev.wave)} آغاز شد — سیارک غول‌آسا در راه است!`
              : `موج ${toFa(ev.wave)} آغاز شد — ${toFa(ev.total)} جرم در راه است`,
            ev.boss ? 'error' : 'info',
            2800
          );
          if (ev.boss) {
            clearTimeout(bossTimerRef.current);
            bossTimerRef.current = setTimeout(() => sounds.defenseBoss(), 600);
          }
          break;
        case 'boss':
          sounds.defenseBoss();
          break;
        case 'wave-cleared':
          sounds.defenseWaveClear();
          showToast(`موج ${toFa(ev.wave)} دفع شد! پاداش ${toFa(ev.reward)} اعتبار`, 'success', 2600);
          break;
        case 'earth-hit':
          setHitTick((t) => t + 1);
          break;
        case 'victory':
          finishRun(ev, 'victory');
          break;
        case 'defeat':
          finishRun(ev, 'defeat');
          break;
        default:
          break;
      }
    },
    [showToast, finishRun]
  );

  const eventRef = useRef(handleSceneEvent);
  eventRef.current = handleSceneEvent;

  /* ---------- ساخت صحنهٔ سه‌بعدی ---------- */
  useEffect(() => {
    if (!host) return undefined;
    let api = null;
    try {
      api = createDefenseScene(host, {
        onSnapshot: (s) => {
          snapRef.current = s;
          setSnap(s);
        },
        onEvent: (ev) => eventRef.current(ev),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = api;
    if (import.meta.env.DEV) window.__defenseApi = api;
    setSceneApi(api);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__defenseApi;
      setSceneApi(null);
      api.dispose();
    };
  }, [host]);

  // آغاز بازی وقتی صحنه آماده شد (و پوشش حالت رقابتی ساخت صحنه)
  useEffect(() => {
    if (phase !== 'playing' || !sceneApi) return;
    if (snap && !snap.started) sceneApi.startGame();
  }, [phase, sceneApi, snap]);

  // توقف صحنه هنگام بازبودن راهنما یا پنجرهٔ پایان
  useEffect(() => {
    if (!sceneApi || !snap || !snap.started) return;
    const shouldPause = paused || helpOpen || result != null;
    if (snap.paused !== shouldPause) sceneApi.setPaused(shouldPause);
  }, [sceneApi, paused, helpOpen, result, snap]);

  const handleStart = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('defense', { volume: 0.8 });
    sounds.defenseSlot();
    setResult(null);
    setPaused(false);
    setPhase('playing');
    if (apiRef.current) {
      apiRef.current.setPaused(false);
      apiRef.current.startGame();
    }
    showToast('سپر زمین فعال شد — یک سکوی مداری انتخاب کن و برج بساز', 'info', 3000);
  }, [showToast]);

  const handleRestart = useCallback(() => {
    sounds.defenseSlot();
    sounds.startAmbience('defense', { volume: 0.8 });
    setResult(null);
    setPaused(false);
    setPhase('playing');
    apiRef.current?.setPaused(false);
    apiRef.current?.startGame();
    showToast('دفاع از نو آغاز شد — چیدمان تازه‌ات را بساز', 'info', 2400);
  }, [showToast]);

  const togglePause = useCallback(() => {
    sounds.click();
    setPaused((p) => !p);
  }, []);

  const handleSpeed = useCallback((v) => {
    sounds.click();
    if (v > 1) sounds.whoosh();
    apiRef.current?.setSpeed(v);
  }, []);

  const handleStartWave = useCallback(() => {
    const r = apiRef.current?.startWave();
    if (r && r.ok) {
      setPaused(false);
    } else if (r && !r.ok) {
      showToast('اکنون موجی در جریان است یا همهٔ موج‌ها تمام شده‌اند', 'info', 2200);
    }
  }, [showToast]);

  const handleBuild = useCallback(
    (slotId, type) => {
      const r = apiRef.current?.buildTower(slotId, type);
      if (!r) return;
      if (r.ok) {
        showToast(`${TOWER_TYPES[type].fa} روی سکوی ${toFa(slotId + 1)} ساخته شد`, 'success', 1900);
      } else if (r.reason === 'credits') {
        sounds.errorSoft();
        showToast('اعتبار کافی نیست؛ چند سیارک دیگر را منهدم کن', 'error', 2200);
      } else if (r.reason === 'occupied') {
        showToast('این سکو قبلاً برج دارد', 'info', 1800);
      }
    },
    [showToast]
  );

  const handleUpgrade = useCallback(
    (slotId) => {
      const r = apiRef.current?.upgradeTower(slotId);
      if (!r) return;
      if (r.ok) {
        showToast(`برج به سطح ${toFa(r.level)} ارتقا یافت`, 'success', 1900);
      } else if (r.reason === 'credits') {
        sounds.errorSoft();
        showToast('اعتبار کافی برای ارتقا نیست', 'error', 2000);
      } else if (r.reason === 'max') {
        showToast('این برج در حداکثر سطح است', 'info', 1800);
      }
    },
    [showToast]
  );

  const handleSell = useCallback(
    (slotId) => {
      const r = apiRef.current?.sellTower(slotId);
      if (r && r.ok) {
        showToast(`${toFa(r.refund)} اعتبار برگشت`, 'info', 1800);
      }
    },
    [showToast]
  );

  const handleDeselect = useCallback(() => {
    sounds.click();
    apiRef.current?.selectSlot(null);
  }, []);

  const wavePreview = useMemo(() => {
    const n = snap?.waveNumber ?? 1;
    return waveSummary(clamp(n, 1, TOTAL_WAVES));
  }, [snap?.waveNumber]);

  const selectedSlot = snap?.selectedSlot ?? null;
  const selectedTower = selectedSlot != null ? snap?.towers?.[selectedSlot] || null : null;
  const waveState = snap?.waveState || 'ready';
  const inBattle = phase === 'playing' && !!snap?.started;
  const activeWaveNum = clamp(snap?.waveNumber ?? 1, 1, TOTAL_WAVES);
  const hpRatio = snap ? clamp(snap.earthHp / Math.max(1, snap.earthMaxHp || EARTH_MAX_HP), 0, 1) : 1;
  const bestValue = Math.max(best, snap?.score || 0);
  const nextWaveHasBoss = waveState === 'ready' && waveHasGiant(activeWaveNum) && activeWaveNum <= TOTAL_WAVES;
  const canStartWave = inBattle && waveState === 'ready' && !result;

  return (
    <div className="app-root lab-root defense-root">
      <TopBar
        title="سپر زمین"
        icon={<Shield size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton
              label="بازنشانی نمای سه‌بعدی"
              onClick={() => {
                sounds.click();
                apiRef.current?.resetView();
              }}
              className="hide-xs"
            >
              <RotateCcw size={16} />
            </IconButton>
            <IconButton
              label={paused ? 'ادامهٔ نبرد' : 'توقف نبرد'}
              onClick={togglePause}
              active={paused}
              disabled={!inBattle || waveState === 'won' || waveState === 'lost'}
            >
              {paused ? <Play size={17} /> : <Pause size={17} />}
            </IconButton>
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton
              label="راهنمای بازی"
              onClick={() => {
                sounds.click();
                setHelpOpen(true);
              }}
            >
              <BookOpen size={17} />
            </IconButton>
          </>
        }
      >
        {inBattle && snap && (
          <>
            <StatChip tone="gold" icon={<Coins size={13} />} label="اعتبار" value={toFa(snap.credits)} />
            <StatChip
              tone="cyan"
              icon={<Waves size={13} />}
              label="موج"
              value={`${toFa(activeWaveNum)}/${toFa(TOTAL_WAVES)}`}
            />
            <StatChip
              tone={hpRatio > 0.5 ? 'ok' : hpRatio > 0.2 ? 'gold' : 'bad'}
              icon={<Heart size={13} />}
              label="جان زمین"
              value={`${toFa(snap.earthHp)}/${toFa(snap.earthMaxHp || EARTH_MAX_HP)}`}
            />
            <StatChip tone="violet" icon={<Star size={13} />} label="امتیاز" value={toFa(snap.score)} />
          </>
        )}
      </TopBar>

      <div className="lab-stage">
        <div className="lab-wrap defense-wrap">
          <section className="lab-board defense-board" aria-label="میدان دفاع مداری زمین">
            <div className="lab-board__bar">
              <h2 className="lab-board__title">
                <Shield size={18} />
                سپر مداری زمین
              </h2>
              <div className="defense-bar-status">
                <span className={`defense-state defense-state--${waveState}`}>
                  {waveState === 'active' && <span className="defense-pulse" aria-hidden="true" />}
                  {waveState === 'active'
                    ? `موج ${toFa(activeWaveNum)} در جریان است`
                    : waveState === 'won'
                      ? 'پیروزی — زمین نجات یافت'
                      : waveState === 'lost'
                        ? 'شکست — زمین آسیب دید'
                        : `آماده برای موج ${toFa(activeWaveNum)}`}
                </span>
                {waveState === 'active' && (
                  <span className="defense-enemy-count">
                    <Crosshair size={12} />
                    دشمنان باقی‌مانده: <b>{toFa((snap?.enemiesAlive || 0) + (snap?.queueLeft || 0))}</b>
                  </span>
                )}
              </div>
            </div>

            <div className="lab-canvas-wrap defense-stage">
              <div className="defense-canvas-host scene-container" ref={setHost}>
                {webglError && (
                  <div className="scene-fallback">
                    <div>
                      <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                      <p>
                        برای دیدن صحنهٔ سه‌بعدی سپر زمین، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر
                        دیگری امتحان کنید.
                      </p>
                    </div>
                  </div>
                )}
                {!sceneReady && !webglError && (
                  <div className="z-scene-loading">
                    <div className="orbit-loader" />
                    <span>در حال استقرار سکوهای مداری…</span>
                  </div>
                )}
              </div>

              <div className="defense-overlay defense-overlay--top">
                <span className="defense-overlay-chip">
                  <Globe2 size={12} /> زمین: <b>{toFa(snap?.earthHp ?? EARTH_MAX_HP)}</b> از{' '}
                  {toFa(EARTH_MAX_HP)} جان
                </span>
                <div className="defense-hpbar" aria-hidden="true">
                  <span style={{ width: `${Math.round(hpRatio * 100)}%` }} />
                </div>
                {snap?.bossAlive && (
                  <span className="defense-boss-chip">
                    <ShieldAlert size={13} /> سیارک غول‌آسا در میدان!
                  </span>
                )}
              </div>

              {inBattle && waveState === 'ready' && !result && (
                <div className="defense-overlay defense-overlay--hint">
                  <Info size={13} />
                  <span>
                    {Object.keys(snap?.towers || {}).length === 0
                      ? 'روی یکی از سکوهای آبی کلیک کن و اولین برجت را بساز، بعد «شروع موج» را بزن.'
                      : 'برای ساخت یا ارتقای برج روی سکو کلیک کن؛ هر وقت آماده بودی «شروع موج» را بزن.'}
                  </span>
                </div>
              )}

              {paused && inBattle && !result && waveState === 'active' && (
                <div className="defense-paused-overlay">
                  <Pause size={22} />
                  <b>نبرد متوقف شد</b>
                  <span>برای ادامه دکمهٔ پخش را بزن</span>
                </div>
              )}
            </div>

            <div className="defense-controls">
              <div className="defense-controls__main">
                {canStartWave ? (
                  <button type="button" className="lab-btn lab-btn--gold defense-wave-btn" onClick={handleStartWave}>
                    <Play size={14} />
                    شروع موج {toFa(activeWaveNum)}
                  </button>
                ) : (
                  <button type="button" className="lab-btn defense-wave-btn" disabled>
                    {waveState === 'active' ? (
                      <>
                        <Waves size={14} />
                        موج {toFa(activeWaveNum)} در جریان است…
                      </>
                    ) : (
                      <>
                        <Trophy size={14} />
                        {waveState === 'won' ? 'دفاع کامل شد' : waveState === 'lost' ? 'سپر شکست' : 'در انتظار'}
                      </>
                    )}
                  </button>
                )}
                <div className="lab-seg" role="group" aria-label="سرعت بازی">
                  {[1, 2].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`lab-seg__btn ${(snap?.speed || 1) === v ? 'is-active' : ''}`}
                      onClick={() => handleSpeed(v)}
                      aria-pressed={(snap?.speed || 1) === v}
                      disabled={!inBattle || waveState === 'won' || waveState === 'lost'}
                    >
                      {v === 2 ? <FastForward size={12} /> : null}
                      {v === 1 ? 'سرعت ۱×' : 'سرعت ۲×'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="defense-controls__next">
                {waveState === 'active' ? (
                  <span>
                    <Crosshair size={12} /> دشمنان این موج:{' '}
                    {wavePreview.map((g) => `${toFa(g.count)} ${g.fa}`).join('، ')}
                  </span>
                ) : activeWaveNum <= TOTAL_WAVES && waveState === 'ready' ? (
                  <span className={nextWaveHasBoss ? 'has-boss' : ''}>
                    <Swords size={12} /> موج بعدی: {waveTotalCount(activeWaveNum)} جرم —{' '}
                    {wavePreview.map((g) => `${toFa(g.count)} ${g.fa}`).join('، ')}
                  </span>
                ) : (
                  <span>
                    <Trophy size={12} /> همهٔ ۱۲ موج را پشت سر گذاشتی.
                  </span>
                )}
              </div>
            </div>
          </section>

          <aside className="lab-side defense-side" aria-label="فرماندهی دفاع">
            {selectedSlot != null && snap?.started && waveState !== 'won' && waveState !== 'lost' ? (
              selectedTower ? (
                <TowerDetails
                  slotId={selectedSlot}
                  tower={selectedTower}
                  credits={snap.credits}
                  onUpgrade={() => handleUpgrade(selectedSlot)}
                  onSell={() => handleSell(selectedSlot)}
                  onDeselect={handleDeselect}
                />
              ) : (
                <>
                  <div className="defense-selected defense-selected--empty">
                    <span className="defense-selected__icon"><Crosshair size={20} /></span>
                    <div className="defense-selected__text">
                      <h3>سکوی خالی {toFa(selectedSlot + 1)}</h3>
                      <span className="defense-selected__meta">یک برج برای استقرار انتخاب کن</span>
                    </div>
                    <button type="button" className="defense-deselect" onClick={handleDeselect} aria-label="لغو انتخاب سکو">
                      <ChevronLeft size={15} />
                    </button>
                  </div>
                  <div className="defense-buy-list">
                    {TOWER_ORDER.map((type) => (
                      <BuildOption
                        key={type}
                        type={type}
                        credits={snap.credits}
                        onBuild={(t) => handleBuild(selectedSlot, t)}
                      />
                    ))}
                  </div>
                  <div className="lab-note">
                    <b>اعتبار تو:</b> {toFa(snap.credits)} — با منهدم‌کردن هر سیارک اعتبار تازه می‌گیری. برای دیدن
                    جزئیات برج‌های ساخته‌شده روی همان سکو کلیک کن.
                  </div>
                </>
              )
            ) : (
              <>
                <h3>
                  <Shield size={20} /> فرماندهی دفاع
                </h3>
                <p>
                  {phase === 'start'
                    ? 'برای شروع دفاع، دکمهٔ «شروع دفاع» را بزن؛ زمین سه‌بعدی و سکوهای مداری آماده‌اند.'
                    : selectedSlot != null
                      ? 'این نبرد تمام شده است؛ برای شروع دوباره «دفاع دوباره» را بزن.'
                      : 'یک سکوی خالی روی مدار زمین را انتخاب کن تا برج بسازی، یا برج ساخته‌شده را برای ارتقا و فروش برگزین.'}
                </p>

                <div className="defense-wavecard">
                  <div className="defense-wavecard__head">
                    <span className="lab-kicker">
                      <Waves size={12} /> موج {toFa(activeWaveNum)} از {toFa(TOTAL_WAVES)}
                    </span>
                    <span className="defense-wavecard__count">{toFa(waveTotalCount(activeWaveNum))} جرم</span>
                  </div>
                  <div className="defense-enemies">
                    {wavePreview.map((g) => (
                      <span key={g.type} className="defense-enemy" style={{ '--ec': g.color }}>
                        <i aria-hidden="true" />
                        {g.fa}
                        <b>×{toFa(g.count)}</b>
                      </span>
                    ))}
                  </div>
                  {nextWaveHasBoss && (
                    <div className="defense-boss-warning">
                      <ShieldAlert size={13} /> در این موج سیارک غول‌آسا می‌رسد؛ برج‌هایت را ارتقا بده.
                    </div>
                  )}
                  {waveState === 'ready' && activeWaveNum < TOTAL_WAVES && (
                    <div className="defense-boss-warning defense-nextwave-note">
                      <Info size={13} /> بین موج‌ها فرصت داری برج تازه بسازی یا چیدمانت را عوض کنی.
                    </div>
                  )}
                </div>

                <div className="lab-grid defense-summary">
                  <div className="lab-stat gold"><span>اعتبار</span><b>{toFa(snap?.credits ?? START_CREDITS)}</b></div>
                  <div className="lab-stat cyan"><span>برداشت امتیاز</span><b>{toFa(snap?.score ?? 0)}</b></div>
                  <div className="lab-stat"><span>سیارک‌های منهدم‌شده</span><b>{toFa(snap?.kills ?? 0)}</b></div>
                  <div className="lab-stat ok"><span>بهترین رکورد</span><b>{toFa(bestValue)}</b></div>
                </div>

                <div>
                  <span className="lab-kicker"><Shield size={12} /> چهار برج دفاعی</span>
                  <div className="defense-legend">
                    {TOWER_ORDER.map((type) => {
                      const t = TOWER_TYPES[type];
                      const Icon = TOWER_ICONS[type];
                      const s = towerStats(type, 1);
                      return (
                        <div key={type} className="defense-legend__item" style={{ '--tc': t.color }}>
                          <span className="defense-legend__icon"><Icon size={15} /></span>
                          <div>
                            <b>{t.fa} <small>{toFa(t.cost)} اعتبار</small></b>
                            <span>{t.role}</span>
                            <em>آسیب {toFa(Math.round(s.damage))} · برد {toFa(Math.round(s.range))} · {toFa(s.fireRate.toFixed(1))} شلیک/ث</em>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <ul className="lab-facts">
                  {DEFENSE_FACTS.slice(0, 3).map((f) => (
                    <li key={f}><Star size={11} /> <span>{f}</span></li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      </div>

      {phase === 'start' && (
        <DefenseStartModal
          onStart={handleStart}
          onHelp={() => {
            sounds.click();
            setHelpOpen(true);
          }}
          onExit={onExit}
        />
      )}
      {helpOpen && <DefenseHelpModal onClose={() => { sounds.panelClose(); setHelpOpen(false); }} />}
      {result && (
        <Modal label={result.type === 'victory' ? 'پایان بازی — پیروزی' : 'پایان بازی — شکست'} hideClose wide>
          {result.type === 'victory' && <Confetti count={50} />}
          <div className={`modal-icon ${result.type === 'victory' ? '' : 'defense-result-icon--bad'}`}>
            {result.type === 'victory' ? <Trophy size={26} /> : <ShieldAlert size={26} />}
          </div>
          <h2 className="modal-title">
            {result.type === 'victory' ? 'زمین نجات یافت!' : 'سپر شکست؛ زمین آسیب دید'}
          </h2>
          <p className="modal-sub">
            {result.type === 'victory'
              ? `هر ۱۲ موج را پشت سر گذاشتی و با ${toFa(result.earthHp)} واحد جان باقی‌مانده از زمین دفاع کردی.`
              : `در موج ${toFa(result.wave)} سیارک‌ها از سپر گذشتند؛ چیدمان برج‌ها را عوض کن و دوباره تلاش کن.`}
          </p>
          <div className="defense-result-grid">
            <div className="defense-result-stat defense-result-stat--main">
              <span>امتیاز نهایی</span>
              <b>{toFa(result.score)}</b>
              {result.isRecord && (
                <em className="defense-record">
                  <Sparkles size={13} /> رکورد تازه!
                </em>
              )}
            </div>
            <div className="defense-result-stat">
              <span>بهترین رکورد</span>
              <b>{toFa(result.best)}</b>
            </div>
            <div className="defense-result-stat">
              <span>سیارک‌های منهدم‌شده</span>
              <b>{toFa(result.kills)}</b>
            </div>
            <div className="defense-result-stat">
              <span>موج پایانی</span>
              <b>{toFa(result.wave)} از {toFa(TOTAL_WAVES)}</b>
            </div>
            <div className="defense-result-stat">
              <span>جان باقی‌ماندهٔ زمین</span>
              <b>{toFa(result.earthHp)} از {toFa(EARTH_MAX_HP)}</b>
            </div>
          </div>
          {result.type === 'victory' && (
            <div className="lab-note gold defense-result-note">
              <CheckCircle2 size={13} /> <b>دفاع کامل:</b> اگر دوست داری دشوارترش کنی، این بار با برج‌های کمتر یا بدون
              تلهٔ گرانشی امتحان کن.
            </div>
          )}
          <div className="modal-actions modal-actions--center">
            <button type="button" className="btn btn-primary btn-lg" onClick={handleRestart}>
              <RotateCcw size={17} />
              دفاع دوباره
            </button>
            {onExit && (
              <button type="button" className="btn btn-ghost" onClick={onExit}>
                بازگشت به رصدخانه
              </button>
            )}
          </div>
        </Modal>
      )}
      {hitTick > 0 && <div key={hitTick} className="defense-hit-vignette" aria-hidden="true" />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
