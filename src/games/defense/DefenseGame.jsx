import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Crosshair,
  Heart,
  Info,
  LayoutGrid,
  Lightbulb,
  Lock,
  Magnet,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  TriangleAlert,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Confetti, IconButton, Modal, StarRating, Toast, TopBar } from '../../components/ui.jsx';
import MiniQuiz from '../../components/MiniQuiz.jsx';
import { sounds, setMuted as applyMuted } from '../../engine/audio.js';
import {
  getDefenseProgress,
  getMutedPref,
  isDefenseLevelUnlocked,
  saveDefenseResult,
  setMutedPref,
} from '../../utils/storage.js';
import { toFa, toFaInt } from '../../utils/format.js';
import { createDefenseScene } from './defenseScene.js';
import {
  ALL_LEVELS,
  BODY_TYPES,
  COPY,
  IMPACTORS,
  POINT_DEFENSE,
  SIM_STEP,
  TRACTOR,
  UPGRADE_ORDER,
  UPGRADES,
  getLevel,
} from './defenseConfig.js';
import {
  DEFENSE_FACTS,
  DEFENSE_QUIZ,
  REASON_FA,
  buildSnapshot,
  failureSummary,
  formatEnergy,
  levelThreatCount,
  logText,
  monthsText,
  pctText,
  rText,
  dvText,
} from './defenseData.js';
import {
  buyUpgrade,
  createSim,
  drainEvents,
  launchImpactor,
  launchTractor,
  startWave,
  stepSim,
} from './defenseSim.js';

const IDLE_SNAPSHOT = {
  phase: 'menu',
  threats: [],
  bodies: [],
  projectiles: [],
  tools: [],
  pd: { enabled: false, charges: 0, maxCharges: 0, timer: 0, recharge: 0 },
};

function freshFlags() {
  return { launched: false, sawFracture: false, sawTractor: false, sawPd: false };
}

function vibrate(pattern) {
  try {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate(pattern);
  } catch {
    /* بی‌صدا */
  }
}

function toolIcon(tool, size = 18) {
  if (tool === 'tractor') return <Magnet size={size} />;
  if (tool === 'pd') return <Shield size={size} />;
  if (tool === 'heavy') return <Rocket size={size} />;
  return <Rocket size={size} />;
}

function upgradeEffectText(id, t) {
  if (!t) return '';
  if (id === 'pd') return `${toFa(t.charges)} قبضه، شارژ هر ${toFa(t.recharge)} ثانیه`;
  if (id === 'payload') return `×${toFa(t.mult)} اثر کاوشگرهای کوبشی`;
  if (id === 'tractor') return `×${toFa(t.mult)} نرخ کشش`;
  if (id === 'tracking') return `×${toFa(t.mult)} شعاع دایرهٔ خطا`;
  return '';
}

function unlockWaveFor(levelId, tool) {
  const lv = getLevel(levelId);
  if (!lv) return 0;
  const i = lv.waves.findIndex((w) => (w.unlockTools || []).includes(tool));
  return i >= 0 ? i + 1 : 0;
}

function statusLabel(t) {
  if (t.resolved) {
    if (t.outcome === 'miss') return 'عبور امن';
    if (t.outcome === 'intercepted') return 'مهار شد';
    if (t.outcome === 'burn') return 'سوخت در جو';
    if (t.outcome === 'impact') return 'برخورد کرد';
  }
  if (t.status === 'danger') return 'در مسیر برخورد';
  if (t.status === 'warn') return 'محدودهٔ خطر';
  if (t.status === 'safe') return 'مدار امن';
  return 'در حال رهگیری';
}

/* ------------------------------------------------------------------ */
/* اجزای رابط                                                          */
/* ------------------------------------------------------------------ */

function MenuPanel({ progress, onPick, onOpenHelp }) {
  const totalStars = useMemo(
    () => ALL_LEVELS.reduce((sum, lv) => sum + (progress.stars[lv.id] || 0), 0),
    [progress]
  );
  return (
    <div className="defense-menu">
      <div className="defense-menu__card">
        <header className="defense-menu__head">
          <span className="defense-menu__badge">
            <Shield size={22} />
          </span>
          <div className="defense-menu__titles">
            <h1>سپر زمین</h1>
            <p>دفتر پدافند سیاره‌ای: سیارک را زودهنگام از مسیر زمین دور کن</p>
          </div>
          <button type="button" className="defense-ghostbtn" onClick={onOpenHelp}>
            <BookOpen size={15} /> راهنما و علم
          </button>
        </header>

        <div className="defense-menu__meta">
          <span>
            <Star size={13} /> {toFa(totalStars)} از {toFa(ALL_LEVELS.length * 3)} ستاره
          </span>
          <span className="defense-menu__credit">۵ مرحله + حالت چالش • زمان فشرده: هر ثانیه ≈ ۳۰ روز</span>
        </div>

        <div className="defense-levels">
          {ALL_LEVELS.map((lv) => {
            const unlocked = isDefenseLevelUnlocked(progress, lv.id);
            const stars = progress.stars[lv.id] || 0;
            return (
              <button
                key={lv.id}
                type="button"
                className={`defense-level ${unlocked ? '' : 'is-locked'} ${lv.challenge ? 'defense-level--challenge' : ''}`}
                disabled={!unlocked}
                onClick={() => unlocked && onPick(lv.id)}
                aria-label={unlocked ? `شروع ${lv.name}` : `${lv.name} — قفل است`}
              >
                <span className="defense-level__no">{lv.challenge ? <Trophy size={15} /> : toFa(lv.index)}</span>
                <span className="defense-level__main">
                  <span className="defense-level__name">{lv.name}</span>
                  <span className="defense-level__idea">{lv.idea}</span>
                  <span className="defense-level__meta">
                    {toFa(levelThreatCount(lv))} جرم • بودجه {toFa(lv.budget)}
                    {lv.challenge ? ' • چالش' : ` • ${toFa(lv.waves.length)} موج`}
                  </span>
                </span>
                <span className="defense-level__side">
                  {unlocked ? (
                    stars > 0 ? (
                      <StarRating value={stars} max={3} size={15} />
                    ) : (
                      <span className="defense-level__play">
                        <Play size={15} /> شروع
                      </span>
                    )
                  ) : (
                    <span className="defense-level__lock">
                      <Lock size={14} /> {lv.challenge ? 'پس از ۵ مرحله' : 'مرحلهٔ قبل را تمام کن'}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ToolDock({ snap, onLaunch }) {
  if (!snap || snap.phase !== 'active') return null;
  const selected = snap.threats.find((t) => t.ti === snap.selectedTi) || snap.threats[0] || null;
  const tools = snap.tools || [];
  const pd = snap.pd;
  return (
    <div className="defense-dock" role="toolbar" aria-label="ابزارهای پدافند">
      {tools.map((tool) => {
        const lockedWave = tool.inLevel && !tool.unlocked ? unlockWaveFor(snap.level.id, tool.tool) : 0;
        const showEffect = tool.db > 0 && tool.unlocked && selected && !selected.resolved;
        let sub = null;
        if (tool.reason === 'locked') sub = lockedWave ? `در تهدید ${toFa(lockedWave)}` : 'بعداً باز می‌شود';
        else if (tool.reason === 'cooldown') sub = `آماده‌سازی ${rText(tool.readyIn, 1)} ثانیه`;
        else if (tool.reason === 'budget') sub = 'بودجه کافی نیست';
        else if (tool.reason === 'late') sub = 'دیر شده';
        else if (tool.reason === 'active') sub = 'تراکتور فعال است';
        else if (tool.reason === 'inactive') sub = 'در انتظار شروع';
        else if (tool.reason === 'no_target') sub = 'تهدیدی نیست';
        const cls = [
          'defense-tool',
          `defense-tool--${tool.tool}`,
          tool.ok ? 'is-ready' : 'is-disabled',
          tool.clears && tool.ok ? 'is-clears' : '',
          tool.fractureRisk && tool.unlocked ? 'is-warn' : '',
        ].join(' ');
        const key = tool.tool === 'light' ? '۱' : tool.tool === 'heavy' ? '۲' : '۳';
        return (
          <button
            key={tool.tool}
            type="button"
            className={cls}
            disabled={!tool.ok}
            onClick={() => onLaunch(tool.tool)}
            title={`${tool.fa} — ${tool.desc}`}
            aria-label={`${tool.short}، هزینه ${toFa(tool.cost)}${showEffect ? `، اثر ${rText(tool.db, 2)} شعاع زمین` : ''}`}
          >
            <span className="defense-tool__top">
              <span className="defense-tool__icon">{tool.unlocked ? toolIcon(tool.tool, 18) : <Lock size={16} />}</span>
              <span className="defense-tool__key" aria-hidden="true">{key}</span>
            </span>
            <span className="defense-tool__name">{tool.short}</span>
            <span className={`defense-tool__effect ${tool.clears && tool.ok ? 'is-clears' : ''}`}>
              {showEffect ? (
                <>
                  +{tool.db >= 1 ? rText(tool.db, 1) : rText(tool.db, 2)} <small>R⊕</small>
                </>
              ) : (
                <span className="defense-tool__effect-empty">{sub || '—'}</span>
              )}
            </span>
            <span className="defense-tool__foot">
              <span className={`defense-tool__cost ${tool.reason === 'budget' ? 'is-bad' : ''}`}>
                <Coins size={11} /> {toFa(tool.cost)}
              </span>
            </span>
            {tool.ok && tool.fractureRisk ? (
              <>
                <span className="defense-tool__warnicon" title="خطر شکستن" aria-hidden="true">
                  <TriangleAlert size={11} />
                </span>
                <span className="defense-tool__warn">
                  <TriangleAlert size={11} /> خطر شکستن
                </span>
              </>
            ) : null}
            {tool.ok && tool.clears && !tool.fractureRisk ? (
              <span className="defense-tool__check">
                <Check size={11} /> امن می‌کند
              </span>
            ) : null}
          </button>
        );
      })}
      {pd && pd.enabled ? (
        <div className="defense-tool defense-tool--pd" role="status" aria-live="polite" title={POINT_DEFENSE.desc}>
          <span className="defense-tool__top">
            <span className="defense-tool__icon">
              <Shield size={18} />
            </span>
            <span className="defense-tool__key defense-tool__key--auto" aria-hidden="true">خودکار</span>
          </span>
          <span className="defense-tool__name">دفاع نقطه‌ای</span>
          <span className="defense-pd-dots" aria-hidden="true">
            {Array.from({ length: pd.maxCharges }, (_, i) => (
              <i key={i} className={i < pd.charges ? 'on' : ''} />
            ))}
          </span>
          <span className="defense-tool__foot">
            <span className="defense-tool__cost">
              {pd.charges > 0 ? `${toFa(pd.charges)} قبضه` : pd.timer > 0 ? `شارژ ${rText(pd.timer, 1)} ثانیه` : 'بدون قبضه'}
            </span>
          </span>
          {pd.timer > 0 ? (
            <span className="defense-pd-bar" aria-hidden="true">
              <span style={{ width: `${Math.round(pd.timerPct * 100)}%` }} />
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DeviationBar({ t }) {
  const max = Math.max(3, t.safeEdge + 0.4, t.nominal + 0.4);
  const pct = (v) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`;
  const sigL = Math.max(0, t.nominal - t.sigma);
  const sigR = Math.min(max, t.nominal + t.sigma);
  return (
    <div className="defense-devbar">
      <div className="defense-devbar__track" aria-hidden="true">
        <span className="defense-devbar__danger" style={{ width: pct(t.danger) }} />
        <span className="defense-devbar__sigma" style={{ left: pct(sigL), width: `${Math.max(0, ((sigR - sigL) / max) * 100)}%` }} />
        <span className="defense-devbar__safe" style={{ left: pct(t.safeEdge) }} />
        <span className={`defense-devbar__mark defense-devbar__mark--${t.status}`} style={{ left: pct(t.nominal) }} />
      </div>
      <div className="defense-devbar__legend">
        <span>۰</span>
        <span>حد خطر {rText(t.danger, 2)}</span>
        <span>حد امن {rText(t.safeEdge, 2)}</span>
      </div>
    </div>
  );
}

function ThreatPanel({ snap, cardOpen, onToggleCard, onSelectTi }) {
  const threats = snap.threats || [];
  const t = threats.find((x) => x.ti === snap.selectedTi) || threats[0];
  if (!t) return null;
  const children = t.children || [];
  const actions = t.hitBy || [];
  const statusCls = t.resolved ? 'is-resolved' : `is-${t.status}`;
  return (
    <aside className={`defense-side defense-card ${cardOpen ? 'is-open' : ''}`} aria-label="وضعیت تهدید">
      {threats.length > 1 ? (
        <div className="defense-strip" role="tablist" aria-label="انتخاب تهدید">
          {threats.map((th) => {
            const sel = th.ti === t.ti;
            const proj = snap.projectiles.filter((p) => p.ti === th.ti).length;
            return (
              <button
                key={th.ti}
                type="button"
                role="tab"
                aria-selected={sel}
                className={`defense-strip__chip ${sel ? 'is-active' : ''} is-${th.status}`}
                onClick={() => onSelectTi(th.ti)}
              >
                <span className="defense-strip__dot" style={{ background: th.color }} />
                <span className="defense-strip__name">{th.name}</span>
                <span className="defense-strip__time">{th.resolved ? statusLabel(th) : monthsText(th.T)}</span>
                {proj > 0 ? <span className="defense-strip__proj">{toFa(proj)} در راه</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="defense-card__head">
        <span className="defense-card__dot" style={{ background: t.color }} aria-hidden="true" />
        <div className="defense-card__title">
          <h2>{t.name}</h2>
          <span className={`defense-badge defense-badge--${t.resolved ? 'resolved' : t.status}`}>{statusLabel(t)}</span>
        </div>
        <button
          type="button"
          className="defense-card__toggle"
          onClick={onToggleCard}
          aria-expanded={cardOpen}
          aria-label={cardOpen ? 'بستن جزئیات تهدید' : 'نمایش جزئیات تهدید'}
        >
          {cardOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          <span>{cardOpen ? 'بستن' : 'جزئیات'}</span>
        </button>
      </div>

      <div className="defense-card__summary">
        <div className="defense-card__sum">
          <span>تا عبور</span>
          <b>{t.resolved ? '—' : monthsText(t.T)}</b>
        </div>
        <div className={`defense-card__sum defense-card__sum--${t.status}`}>
          <span>احتمال برخورد</span>
          <b>{pctText(t.pHit)}</b>
        </div>
        <div className="defense-card__sum">
          <span>انحراف لازم</span>
          <b>{t.status === 'safe' && !t.resolved ? 'امن' : `${rText(t.needed, 2)} R⊕`}</b>
        </div>
      </div>

      <div className="defense-card__body">
        <dl className="defense-stats">
          <div>
            <dt>عبور کنونی (نشانگر)</dt>
            <dd>{rText(t.nominal, 2)} R⊕</dd>
          </div>
          <div>
            <dt>دایرهٔ خطا</dt>
            <dd>±{rText(t.sigma, 2)} R⊕</dd>
          </div>
          <div>
            <dt>حد خطر / حد امن</dt>
            <dd>
              {rText(t.danger, 2)} / {rText(t.safeEdge, 2)}
            </dd>
          </div>
          <div>
            <dt>جرم تقریبی</dt>
            <dd>{toFaInt(t.massTons)} تن</dd>
          </div>
          <div>
            <dt>انرژی برخورد</dt>
            <dd>{formatEnergy(t.energyMt)}</dd>
          </div>
          <div>
            <dt>نوع</dt>
            <dd>{t.typeFa}</dd>
          </div>
        </dl>

        <DeviationBar t={t} />

        {t.tractor ? (
          <div className="defense-note defense-note--tractor">
            <Magnet size={13} />
            {t.tractor.inbound > 0
              ? `تراکتور در راه است (${rText(t.tractor.inbound, 1)} ثانیه تا رسیدن)`
              : `تراکتور در حال کشش: +${rText(t.tractor.db, 2)} R⊕ تا این لحظه`}
          </div>
        ) : null}

        {actions.length > 0 ? (
          <div className="defense-chips" aria-label="اقدام‌های انجام‌شده">
            {actions.map((h, i) => (
              <span key={i} className="defense-chip">
                {h.tool === 'heavy' ? 'کوبشی سنگین' : 'کوبشی سبک'} +{rText(h.db, 2)} R⊕
                <small>{h.fracture ? ' • شکستن' : ''}</small>
              </span>
            ))}
          </div>
        ) : null}

        {t.fractured ? (
          <div className="defense-fragbox">
            <div className="defense-fragbox__title">
              <TriangleAlert size={13} /> شکسته — {toFa(children.length)} پاره‌سنگ
            </div>
            <ul>
              {children.map((f) => (
                <li key={f.id} className={f.resolved ? 'is-done' : f.dangerous ? 'is-danger' : 'is-safe'}>
                  <span>{f.name}</span>
                  <em>
                    {f.resolved
                      ? f.outcome === 'intercepted'
                        ? 'مهار شد'
                        : f.outcome === 'meet'
                          ? 'امن'
                          : f.outcome === 'miss'
                            ? 'عبور امن'
                            : f.outcome === 'impact'
                              ? 'برخورد'
                              : f.outcome === 'burn'
                                ? 'سوخت در جو'
                                : '—'
                      : f.burnup
                        ? 'در جو می‌سوزد'
                        : f.dangerous
                          ? f.pdTargeted
                            ? 'در تیررس دفاع نقطه‌ای'
                            : f.interceptable
                              ? 'خطرناک — دفاع نقطه‌ای'
                              : 'خطرناک — بزرگ‌تر از رهگیر'
                          : 'امن'}
                  </em>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function BriefingPanel({ snap, onStartWave, onOpenShop }) {
  const b = snap.briefing;
  if (!b) return null;
  const level = snap.level;
  const affordable = (level.upgrades || []).filter((id) => {
    const tier = snap.upgrades[id] || 1;
    return tier < 3 && UPGRADES[id].tiers[tier] && snap.budget >= UPGRADES[id].tiers[tier].cost;
  }).length;
  return (
    <aside className="defense-side defense-briefing" aria-label="آماده‌سازی تهدید بعدی">
      <div className="defense-briefing__head">
        <span className="defense-kicker">{b.isFirst ? `مرحلهٔ ${toFa(level.index)}` : `موج ${toFa(b.nextWaveIndex + 1)} از ${toFa(snap.waveCount)}`}</span>
        <h2>{b.isFirst ? level.name : 'تهدید بعدی'}</h2>
        <p>{b.isFirst ? level.idea : 'آماده‌ای؟ می‌توانی ارتقا بخری یا ردیابی را شروع کنی.'}</p>
      </div>

      {b.isFirst ? (
        <div className="defense-briefing__block">
          <h3>
            <Target size={13} /> خط تهدیدها
          </h3>
          <ol className="defense-lineup">
            {b.lineup.map((w) => (
              <li key={w.wave}>
                <span className="defense-lineup__no">موج {toFa(w.wave + 1)}</span>
                <span className="defense-lineup__items">
                  {w.threats.map((th, i) => (
                    <span key={i} className="defense-lineup__item">
                      <i style={{ background: BODY_TYPES[th.type].color }} aria-hidden="true" />
                      {th.name} <em>({toFa(th.lead)} ماه)</em>
                    </span>
                  ))}
                  {w.unlockTools.length ? (
                    <span className="defense-lineup__unlock">
                      <Sparkles size={11} /> ابزار تازه: {w.unlockTools.map((t) => IMPACTORS[t]?.fa || t).join('، ')}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="defense-briefing__block">
        <h3>
          <Crosshair size={13} /> {b.isFirst ? 'تهدید نخست' : 'تهدیدهای این موج'}
        </h3>
        <ul className="defense-nextlist">
          {b.threats.map((th, i) => (
            <li key={i} className="defense-next">
              <span className="defense-next__dot" style={{ background: BODY_TYPES[th.type].color }} aria-hidden="true" />
              <span className="defense-next__main">
                <b>{th.name}</b>
                <small>
                  تا {monthsText(th.lead)} • دایرهٔ خطا ±{rText(th.sigma, 2)} R⊕ • انرژی {formatEnergy(th.energyMt)}
                </small>
              </span>
            </li>
          ))}
        </ul>
        {b.unlockTools.length ? (
          <div className="defense-note defense-note--unlock">
            <Sparkles size={13} /> ابزار تازه باز شد: {b.unlockTools.map((t) => IMPACTORS[t]?.fa || t).join('، ')}
          </div>
        ) : null}
      </div>

      {level.upgrades && level.upgrades.length ? (
        <div className="defense-briefing__shop">
          <button type="button" className="defense-btn defense-btn--ghost" onClick={onOpenShop}>
            <Sparkles size={15} /> ارتقاها
            {affordable > 0 ? <span className="defense-btn__badge">{toFa(affordable)}</span> : null}
          </button>
          <span className="defense-briefing__budget">
            <Coins size={13} /> بودجه: <b>{toFa(snap.budget)}</b>
          </span>
        </div>
      ) : (
        <div className="defense-briefing__shop">
          <span className="defense-briefing__budget">
            <Coins size={13} /> بودجه: <b>{toFa(snap.budget)}</b>
          </span>
        </div>
      )}

      <button type="button" className="defense-btn defense-btn--primary defense-btn--wide" onClick={onStartWave}>
        <Play size={16} /> شروع ردیابی
      </button>
      <p className="defense-briefing__foot">
        <Info size={12} /> زمان با شروع ردیابی جلو می‌رود؛ می‌توانی در هر لحظه متوقف کنی (Space).
      </p>
    </aside>
  );
}

function ShopModal({ snap, onBuy, onClose }) {
  if (!snap) return null;
  const ids = UPGRADE_ORDER.filter((id) => (snap.level.upgrades || []).includes(id));
  return (
    <Modal label="ارتقاهای مأموریت" onClose={onClose} wide className="defense-modal">
      <div className="defense-modal__head">
        <span className="modal-icon">
          <Sparkles size={22} />
        </span>
        <h2 className="modal-title">ارتقاهای مأموریت</h2>
        <p className="modal-sub">
          بودجهٔ باقی‌مانده: <b className="defense-gold">{toFa(snap.budget)}</b> — ارتقاها تا پایان همین مرحله می‌مانند و در ری‌استارت از نو خریداری می‌شوند.
        </p>
      </div>
      <div className="defense-shop">
        {ids.map((id) => {
          const u = UPGRADES[id];
          const tier = snap.upgrades[id] || 1;
          const maxed = tier >= 3;
          const next = maxed ? null : u.tiers[tier];
          const cur = u.tiers[tier - 1];
          const canBuy = !maxed && next && snap.budget >= next.cost;
          return (
            <div key={id} className={`defense-shoprow ${maxed ? 'is-max' : ''}`}>
              <div className="defense-shoprow__main">
                <div className="defense-shoprow__title">
                  <b>{u.fa}</b>
                  <span className="defense-dots" aria-label={`سطح ${toFa(tier)} از ۳`}>
                    {[1, 2, 3].map((n) => (
                      <i key={n} className={n <= tier ? 'on' : ''} />
                    ))}
                  </span>
                </div>
                <p>{u.desc}</p>
                <div className="defense-shoprow__fx">
                  <span>فعلی: {upgradeEffectText(id, cur)}</span>
                  {next ? <span className="defense-gold">بعدی: {upgradeEffectText(id, next)}</span> : <span>در بالاترین سطح</span>}
                </div>
              </div>
              <button
                type="button"
                className="defense-btn defense-btn--primary defense-shoprow__buy"
                disabled={!canBuy}
                onClick={() => onBuy(id)}
              >
                {maxed ? (
                  'حداکثر'
                ) : (
                  <>
                    <Coins size={13} /> {toFa(next.cost)}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
      <div className="defense-modal__actions">
        <button type="button" className="defense-btn defense-btn--primary" onClick={onClose}>
          بستن
        </button>
      </div>
    </Modal>
  );
}

function HelpModal({ onClose, initialTab = 'guide' }) {
  const [tab, setTab] = useState(initialTab);
  return (
    <Modal label="راهنمای سپر زمین" onClose={onClose} wide className="defense-modal">
      <div className="defense-modal__head">
        <span className="modal-icon">
          <BookOpen size={22} />
        </span>
        <h2 className="modal-title">راهنمای سپر زمین</h2>
        <p className="modal-sub">علم را با بازی یاد بگیر: سیارک را زودهنگام از مسیر زمین دور کن.</p>
      </div>
      <div className="defense-tabs" role="tablist" aria-label="بخش‌های راهنما">
        {[
          ['guide', 'راهنما'],
          ['tools', 'ابزارها'],
          ['science', 'علم سپر زمین'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`defense-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="defense-help-panel"
            className={`defense-tab ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div id="defense-help-panel" role="tabpanel" aria-labelledby={`defense-tab-${tab}`}>
      {tab === 'guide' ? (
        <div className="defense-help">
          <h3>حلقهٔ بازی</h3>
          <ol>
            <li>تهدید کشف می‌شود؛ شمارش معکوس و دایرهٔ خطا شروع به کوچک‌شدن می‌کند.</li>
            <li>نشانگر عبور را ببین: برای اطمینان کامل باید کل دایرهٔ خطا بیرون حلقهٔ خطر (حد امن) باشد.</li>
            <li>ابزار مناسب را زودهنگام پرتاب کن؛ عدد اثر زنده روی هر دکمه نوشته شده است.</li>
            <li>اگر جرم سست با ضربهٔ سنگین بشکند، دفاع نقطه‌ای پاره‌سنگ‌های خطرناک را در ثانیه‌های آخر می‌زند.</li>
          </ol>
          <h3>کنترل‌ها</h3>
          <ul>
            <li>
              <b>دسکتاپ:</b> درگ برای چرخش دوربین، اسکرول برای زوم، کلیک روی سیارک یا چیپ تهدید برای انتخاب. میان‌بر: <code>Space</code> توقف،{' '}
              <code>F</code> سرعت ۱×/۲×، <code>1</code> کوبشی سبک، <code>2</code> کوبشی سنگین، <code>3</code> تراکتور، <code>Enter</code> شروع ردیابی.
            </li>
            <li>
              <b>موبایل:</b> درگ برای چرخش، پینچ برای زوم، دکمه‌های داک پایین صفحه و چیپ‌های تهدید بالای کارت.
            </li>
            <li>در حالت توقف هم می‌توانی دستور پرتاب بدهی؛ سفر کاوشگر پس از ادامه جلو می‌رود.</li>
          </ul>
          <h3>ستاره‌ها</h3>
          <ul>
            <li>۱ ستاره: عبور از مرحله (سلامت زمین بالای صفر).</li>
            <li>۲ ستاره: سلامت زمین حداقل ۷۵.</li>
            <li>۳ ستاره: سلامت زمین ۱۰۰ و هیچ شکستنی رخ نداده باشد.</li>
          </ul>
          <p className="defense-help__note">
            <Info size={13} /> برخورد جرم بزرگ‌تر از ۵۰ متر فاجعه‌بار است (۱۰۰ خسارت)؛ برخورد پاره‌سنگ‌های کوچک ۱۰ تا ۳۰ خسارت دارد. با برخورد، سلامت زمین کم می‌شود و
            در صفر شدن آن مرحله شکست می‌خوری.
          </p>
        </div>
      ) : null}

      {tab === 'tools' ? (
        <div className="defense-help">
          <div className="defense-toolgrid">
            {Object.values(IMPACTORS).map((t) => (
              <article key={t.id} className="defense-toolcard">
                <h3>
                  {toolIcon(t.id, 16)} {t.fa}
                  <span className="defense-toolcard__cost">
                    <Coins size={12} /> {toFa(t.cost)}
                  </span>
                </h3>
                <p>{t.desc}</p>
                <dl>
                  <div>
                    <dt>جرم</dt>
                    <dd>{toFa(t.mass)} کیلوگرم</dd>
                  </div>
                  <div>
                    <dt>سرعت</dt>
                    <dd>{toFa(t.speed / 1000)} کیلومتر بر ثانیه</dd>
                  </div>
                  <div>
                    <dt>زمان پرواز</dt>
                    <dd>{toFa(t.travel)} ثانیه</dd>
                  </div>
                </dl>
                <small>Δv (cm/s) = β × (m·v) / M — هرچه جرم سیارک بیشتر، اثر کمتر؛ هرچه زودتر برخورد، انحراف بیشتر.</small>
              </article>
            ))}
            <article className="defense-toolcard">
              <h3>
                {toolIcon('tractor', 16)} {TRACTOR.fa}
                <span className="defense-toolcard__cost">
                  <Coins size={12} /> {toFa(TRACTOR.cost)}
                </span>
              </h3>
              <p>{TRACTOR.desc}</p>
              <dl>
                <div>
                  <dt>زمان رسیدن</dt>
                  <dd>{toFa(TRACTOR.travel)} ثانیه</dd>
                </div>
                <div>
                  <dt>نرخ کشش</dt>
                  <dd>{toFa(TRACTOR.rate)} cm/s در هر ثانیه</dd>
                </div>
                <div>
                  <dt>محدودیت</dt>
                  <dd>یک تراکتور روی هر تهدید</dd>
                </div>
              </dl>
              <small>کشش گرانشی به جرم سیارک بستگی ندارد؛ اما هرچه دیرتر برسد، زمان کمتری برای کشیدن دارد.</small>
            </article>
            <article className="defense-toolcard">
              <h3>
                {toolIcon('pd', 16)} {POINT_DEFENSE.fa}
                <span className="defense-toolcard__cost">خودکار</span>
              </h3>
              <p>{POINT_DEFENSE.desc}</p>
              <dl>
                <div>
                  <dt>هدف</dt>
                  <dd>پاره‌سنگ ۱۶ تا ۵۰ متر</dd>
                </div>
                <div>
                  <dt>پنجرهٔ شلیک</dt>
                  <dd>{toFa(POINT_DEFENSE.terminalT)} ثانیهٔ آخر</dd>
                </div>
              </dl>
              <small>دفاع نقطه‌ای جرم اصلی را نمی‌زند؛ فقط پاره‌سنگ‌های حاصل از شکستن را مهار می‌کند.</small>
            </article>
          </div>
          <h3>انواع اجرام</h3>
          <div className="defense-typegrid">
            {Object.values(BODY_TYPES).map((t) => (
              <div key={t.id} className="defense-type">
                <span className="defense-type__dot" style={{ background: t.color }} aria-hidden="true" />
                <b>{t.fa}</b>
                <span>
                  چگالی {toFa(t.density)} • β={toFa(t.beta)} • آستانهٔ شکستن {toFa(t.fracture)} cm/s
                </span>
                <p>{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'science' ? (
        <div className="defense-help">
          {DEFENSE_FACTS.map((f, i) => (
            <article key={i} className="defense-fact">
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
          <p className="defense-help__credit">{COPY.credit}</p>
        </div>
      ) : null}
      </div>

      <div className="defense-modal__actions">
        <button type="button" className="defense-btn defense-btn--primary" onClick={onClose}>
          بستن
        </button>
      </div>
    </Modal>
  );
}

function EndModal({ result, meta, level, nextLevel, onRetry, onNext, onMenu, quizOpen, setQuizOpen, onHelp }) {
  if (!result) return null;
  const won = result.won;
  const fail = won ? null : failureSummary(result);
  const log = (result.log || []).slice(-9).reverse();
  const nextLabel = nextLevel ? (nextLevel.challenge ? 'حالت چالش' : `مرحلهٔ بعد: ${nextLevel.name}`) : null;
  return (
    <Modal label={won ? 'پایان مرحله — پیروزی' : 'پایان مرحله — شکست'} hideClose wide className="defense-modal">
      {won && <Confetti count={44} />}
      {quizOpen ? (
        <div className="defense-quizwrap">
          <button type="button" className="defense-btn defense-btn--ghost defense-quizwrap__back" onClick={() => setQuizOpen(false)}>
            بازگشت به نتیجهٔ مأموریت
          </button>
          <MiniQuiz
            gameId="defense"
            mode={`quiz:${level.id}`}
            questions={DEFENSE_QUIZ}
            title={`آزمون کوتاه — ${level.name}`}
            onExit={() => setQuizOpen(false)}
          />
        </div>
      ) : (
        <>
          <div className="defense-modal__head">
            <span className={`modal-icon ${won ? '' : 'defense-result-icon--bad'}`}>
              {won ? <Trophy size={26} /> : <ShieldAlert size={26} />}
            </span>
            <h2 className="modal-title">{won ? 'زمین نجات یافت!' : 'سپر شکست؛ زمین آسیب دید'}</h2>
            <p className="modal-sub">
              {level.challenge ? 'حالت چالش — ' : ''}
              {level.name}
              {level.challenge ? '' : ` • مرحلهٔ ${toFa(level.index)}`}
            </p>
            {won ? (
              <div className="defense-result__stars">
                <StarRating value={result.stars} max={3} size={34} />
                <span className="defense-result__stars-label">
                  {result.stars === 3 ? 'بی‌نقص: بدون برخورد و بدون شکستن' : result.stars === 2 ? 'خوب: سلامت زمین ≥ ۷۵' : 'عبور کردی؛ برای ستارهٔ بیشتر دوباره تلاش کن'}
                </span>
              </div>
            ) : null}
          </div>

          {won ? (
            <div className="defense-resultgrid">
              <div className="defense-resultstat defense-resultstat--main">
                <span>امتیاز نهایی</span>
                <b>{toFaInt(result.score)}</b>
                {meta && meta.isRecord ? (
                  <em className="defense-record">
                    <Sparkles size={12} /> رکورد تازه
                  </em>
                ) : null}
              </div>
              <div className="defense-resultstat">
                <span>سلامت زمین</span>
                <b>{toFa(result.health)}٪</b>
              </div>
              <div className="defense-resultstat">
                <span>تهدیدهای امن</span>
                <b>
                  {toFa(result.safePrimaries)}/{toFa(result.threatCount)}
                </b>
              </div>
              <div className="defense-resultstat">
                <span>شکستن‌ها</span>
                <b>{toFa(result.fractures)}</b>
              </div>
              <div className="defense-resultstat">
                <span>بودجهٔ باقی‌مانده</span>
                <b>{toFa(result.budget)}</b>
              </div>
            </div>
          ) : (
            <div className="defense-failbox">
              <h3>
                <ShieldAlert size={15} /> چه شد؟
              </h3>
              <ul>
                {fail.reasons.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              {fail.tips.length ? (
                <>
                  <h3>
                    <Lightbulb size={15} /> دفعهٔ بعد
                  </h3>
                  <ul className="defense-failbox__tips">
                    {fail.tips.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          )}

          {log.length ? (
            <div className="defense-log">
              <h3>
                <Clock size={13} /> گزارش مأموریت (آخرین رویدادها)
              </h3>
              <ul>
                {log.map((e, i) => (
                  <li key={i} className={`is-${e.kind}`}>
                    <span>{toFa(Math.round(e.t))} ثانیه</span>
                    <em>{logText(e)}</em>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="defense-modal__actions defense-modal__actions--end">
            {won ? (
              <>
                {nextLabel ? (
                  <button type="button" className="defense-btn defense-btn--primary" onClick={onNext}>
                    {nextLabel}
                  </button>
                ) : null}
                <button type="button" className="defense-btn" onClick={onRetry}>
                  <RotateCcw size={14} /> تلاش دوباره
                </button>
                <button type="button" className="defense-btn defense-btn--ghost" onClick={onMenu}>
                  <LayoutGrid size={14} /> مراحل
                </button>
              </>
            ) : (
              <>
                <button type="button" className="defense-btn defense-btn--primary" onClick={onRetry}>
                  <RotateCcw size={14} /> تلاش دوباره
                </button>
                <button type="button" className="defense-btn" onClick={onMenu}>
                  <LayoutGrid size={14} /> مراحل
                </button>
              </>
            )}
            <button type="button" className="defense-btn defense-btn--ghost" onClick={() => setQuizOpen(true)}>
              <BookOpen size={14} /> آزمون کوتاه
            </button>
            <button type="button" className="defense-btn defense-btn--ghost" onClick={onHelp}>
              راهنما
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* مؤلفهٔ اصلی                                                         */
/* ------------------------------------------------------------------ */

export default function DefenseGame({ onExit }) {
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const simRef = useRef(null);
  const selectedTiRef = useRef(0);
  const pausedRef = useRef(false);
  const speedRef = useRef(1);
  const screenRef = useRef('menu');
  const accRef = useRef(0);
  const dirtyRef = useRef(true);
  const lastPhaseRef = useRef('menu');
  const lastSnapPushRef = useRef(0);
  const resultSavedRef = useRef(false);
  const flagsRef = useRef(freshFlags());
  const humRef = useRef(false);
  const lastTickRef = useRef(-1);
  const toastTimerRef = useRef(null);
  const showToastRef = useRef(null);
  const actionsRef = useRef({});

  const [screen, setScreen] = useState('menu');
  const [levelId, setLevelId] = useState(null);
  const [snap, setSnap] = useState(null);
  const [selectedTi, setSelectedTi] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [progress, setProgress] = useState(() => getDefenseProgress());
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpTab, setHelpTab] = useState('guide');
  const [shopOpen, setShopOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [result, setResult] = useState(null);
  const [resultMeta, setResultMeta] = useState(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
  const hitFlashTimerRef = useRef(null);

  screenRef.current = screen;
  pausedRef.current = paused;
  speedRef.current = speed;
  selectedTiRef.current = selectedTi;

  const showToast = useCallback((message, type = 'info', dur = 2400) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);
  showToastRef.current = showToast;

  /* ---------- صحنهٔ سه‌بعدی ---------- */
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let scene = null;
    try {
      scene = createDefenseScene(host, {
        onSelectTi: (ti) => {
          const sim = simRef.current;
          if (sim && sim.phase === 'active') {
            selectedTiRef.current = ti;
            setSelectedTi(ti);
            dirtyRef.current = true;
            sounds.defenseSlot();
          }
        },
      });
      sceneRef.current = scene;
    } catch {
      setWebglError(true);
    }
    return () => {
      sceneRef.current = null;
      if (scene) scene.dispose();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (hitFlashTimerRef.current) clearTimeout(hitFlashTimerRef.current);
      sounds.defenseTractorOff?.();
    };
  }, []);

  useEffect(() => {
    sounds.startAmbience('defense');
    return () => {
      sounds.stopAmbience();
      sounds.defenseTractorOff?.();
    };
  }, []);

  /* ---------- حلقهٔ اصلی: گام ثابت شبیه‌سازی + همگام‌سازی صحنه ---------- */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const pushToast = (m, t, d) => showToastRef.current && showToastRef.current(m, t, d);

    const handleEvents = (events, sim) => {
      let needsSnap = false;
      for (const e of events) {
        switch (e.type) {
          case 'waveStart':
            sounds.defenseDetect();
            break;
          case 'launch':
            sounds.defenseLaunch();
            flagsRef.current.launched = true;
            break;
          case 'impactorHit':
            sounds.defenseKinetic(e.fracture ? 1.4 : e.kind === 'heavy' ? 1.2 : 0.8);
            if (!e.fracture) {
              pushToast(`برخورد کوبشی: Δv ${dvText(e.dv)} — انحراف +${rText(e.db)} R⊕`, 'success', 2400);
            }
            break;
          case 'fracture':
            sounds.defenseFracture();
            vibrate([25, 25, 60]);
            flagsRef.current.sawFracture = true;
            pushToast(`شکستن! ${e.name} به ${toFa(e.fragments.length)} پاره‌سنگ تقسیم شد`, 'error', 3200);
            break;
          case 'tractorArrive':
            sounds.defenseTractorArrive();
            flagsRef.current.sawTractor = true;
            pushToast('تراکتور گرانشی رسید و کشش آرام آغاز شد', 'info', 2200);
            break;
          case 'safeLock':
            sounds.defenseLock();
            pushToast('مدار امن شد: کل دایرهٔ خطا بیرون حلقهٔ خطر است', 'success', 2200);
            break;
          case 'pdLaunch':
            sounds.defensePdShot();
            break;
          case 'pdIntercept':
            sounds.defensePdPop();
            flagsRef.current.sawPd = true;
            pushToast(`دفاع نقطه‌ای ${e.name} را مهار کرد`, 'success', 2200);
            break;
          case 'miss':
            sounds.whoosh();
            pushToast(`عبور امن: ${e.name} از فاصلهٔ ${rText(e.trueB, 2)} شعاع زمین گذشت`, 'success', 2600);
            break;
          case 'burn':
            sounds.defenseMeteor();
            pushToast(`${e.name} در جو سوخت`, 'info', 2200);
            break;
          case 'debrisBurn':
            sounds.defenseMeteor();
            break;
          case 'impactEarth':
            sounds.defenseEarthHit();
            vibrate([60, 40, 120]);
            setHitFlash(true);
            if (hitFlashTimerRef.current) clearTimeout(hitFlashTimerRef.current);
            hitFlashTimerRef.current = setTimeout(() => setHitFlash(false), 420);
            pushToast(`برخورد: ${e.name} — ${toFa(e.damage)} خسارت`, 'error', 3000);
            break;
          case 'upgrade':
            sounds.defenseUpgrade();
            pushToast(`${e.name} به سطح ${toFa(e.tier)} ارتقا یافت`, 'success', 2200);
            break;
          case 'levelWon':
          case 'levelLost':
          case 'briefing':
          case 'waveClear':
            needsSnap = true;
            break;
          default:
            break;
        }
      }
      if (needsSnap) dirtyRef.current = true;
    };

    const handlePhase = (sim) => {
      if (sim.phase === 'won' || sim.phase === 'lost') {
        humRef.current = false;
        sounds.defenseTractorOff?.();
        const res = sim.result;
        if (!resultSavedRef.current) {
          resultSavedRef.current = true;
          const meta = saveDefenseResult(sim.level.id, res);
          setProgress(meta.progress);
          setResultMeta(meta);
        } else {
          setResultMeta(null);
        }
        setResult(res);
        setQuizOpen(false);
        setCardOpen(false);
        setShopOpen(false);
        setPaused(false);
        pausedRef.current = false;
        if (sim.phase === 'won') {
          sounds.defenseVictory();
          vibrate([20, 40, 20]);
        } else {
          sounds.defenseDefeat();
          vibrate([80, 50, 140]);
        }
      } else if (sim.phase === 'briefing') {
        sounds.defenseWaveClear();
        humRef.current = false;
        sounds.defenseTractorOff?.();
        selectedTiRef.current = 0;
        setSelectedTi(0);
        setShopOpen(false);
        setCardOpen(false);
        lastTickRef.current = -1;
      } else if (sim.phase === 'active') {
        lastTickRef.current = -1;
        accRef.current = 0;
      }
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dtReal = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const scene = sceneRef.current;
      if (!scene) return;
      const sim = simRef.current;
      if (screenRef.current !== 'game' || !sim) {
        scene.sync(IDLE_SNAPSHOT);
        return;
      }
      if (sim.phase === 'active' && !pausedRef.current) {
        accRef.current += dtReal * speedRef.current;
        let steps = 0;
        while (accRef.current >= SIM_STEP && steps < 14) {
          stepSim(sim, SIM_STEP);
          accRef.current -= SIM_STEP;
          steps += 1;
          if (sim.phase !== 'active') {
            accRef.current = 0;
            break;
          }
        }
      }
      const events = sim.events.length ? drainEvents(sim) : [];
      if (events.length) handleEvents(events, sim);
      if (sim.phase !== lastPhaseRef.current) {
        handlePhase(sim);
        lastPhaseRef.current = sim.phase;
        dirtyRef.current = true;
      }
      const frameSnap = buildSnapshot(sim, selectedTiRef.current);
      if (frameSnap.selectedTi !== null && frameSnap.selectedTi !== selectedTiRef.current) {
        selectedTiRef.current = frameSnap.selectedTi;
        setSelectedTi(frameSnap.selectedTi);
      }
      // زمزمهٔ تراکتور
      const humNeeded = frameSnap.phase === 'active' && frameSnap.bodies.some((b) => b.tractor && b.tractor.towing && !b.resolved);
      if (humNeeded !== humRef.current) {
        humRef.current = humNeeded;
        if (humNeeded) sounds.defenseTractorOn?.();
        else sounds.defenseTractorOff?.();
      }
      // تیک ۵ ثانیهٔ آخر
      if (frameSnap.phase === 'active' && !pausedRef.current) {
        const sel = frameSnap.threats.find((t) => t.ti === frameSnap.selectedTi);
        if (sel && !sel.resolved) {
          const sec = Math.ceil(sel.T);
          if (sec >= 1 && sec <= 5 && sec !== lastTickRef.current) {
            lastTickRef.current = sec;
            sounds.defenseTick?.();
          }
        }
      }
      scene.handleEvents(events);
      scene.sync(frameSnap);
      if (dirtyRef.current || now - lastSnapPushRef.current > 90) {
        dirtyRef.current = false;
        lastSnapPushRef.current = now;
        setSnap(frameSnap);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* ---------- اقدام‌ها ---------- */
  useEffect(() => {
    applyMuted(muted);
  }, [muted]);

  const chooseLevel = useCallback((id) => {
    const level = getLevel(id);
    if (!level) return;
    const sim = createSim(level);
    simRef.current = sim;
    accRef.current = 0;
    dirtyRef.current = true;
    resultSavedRef.current = false;
    flagsRef.current = freshFlags();
    lastPhaseRef.current = 'briefing';
    lastTickRef.current = -1;
    humRef.current = false;
    sounds.defenseTractorOff?.();
    selectedTiRef.current = 0;
    setSelectedTi(0);
    pausedRef.current = false;
    setPaused(false);
    speedRef.current = 1;
    setSpeed(1);
    setResult(null);
    setResultMeta(null);
    setQuizOpen(false);
    setShopOpen(false);
    setCardOpen(false);
    setLevelId(id);
    screenRef.current = 'game';
    setScreen('game');
    sceneRef.current?.reset();
    sceneRef.current?.resetView();
    sounds.click();
  }, []);

  const toMenu = useCallback(() => {
    simRef.current = null;
    screenRef.current = 'menu';
    setScreen('menu');
    setResult(null);
    setResultMeta(null);
    setShopOpen(false);
    setQuizOpen(false);
    setCardOpen(false);
    setPaused(false);
    pausedRef.current = false;
    humRef.current = false;
    sounds.defenseTractorOff?.();
    sceneRef.current?.reset();
    setProgress(getDefenseProgress());
    sounds.panelClose();
  }, []);

  const handleStartWave = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const r = startWave(sim);
    if (!r.ok) {
      showToast(REASON_FA[r.reason] || 'شروع ردیابی ممکن نیست', 'error', 1800);
      return;
    }
    sounds.click();
    selectedTiRef.current = 0;
    setSelectedTi(0);
    dirtyRef.current = true;
  }, [showToast]);

  const handleLaunch = useCallback((tool) => {
    const sim = simRef.current;
    if (!sim) return;
    const ti = selectedTiRef.current;
    const res = tool === 'tractor' ? launchTractor(sim, ti) : launchImpactor(sim, tool, ti);
    if (!res.ok) {
      sounds.defenseFail?.();
      showToast(REASON_FA[res.reason] || 'در حال حاضر ممکن نیست', 'error', 1800);
      return;
    }
    dirtyRef.current = true;
  }, [showToast]);

  const handleBuy = useCallback((id) => {
    const sim = simRef.current;
    if (!sim) return;
    const res = buyUpgrade(sim, id);
    if (!res.ok) {
      sounds.defenseFail?.();
      showToast(REASON_FA[res.reason] || 'ارتقا ممکن نیست', 'error', 1800);
      return;
    }
    dirtyRef.current = true;
  }, [showToast]);

  const togglePause = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.phase !== 'active') return;
    setPaused((p) => {
      const next = !p;
      pausedRef.current = next;
      return next;
    });
    sounds.click();
    dirtyRef.current = true;
  }, []);

  const toggleSpeed = useCallback(() => {
    setSpeed((s) => {
      const next = s >= 2 ? 1 : 2;
      speedRef.current = next;
      return next;
    });
    sounds.click();
    dirtyRef.current = true;
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      const next = !m;
      applyMuted(next);
      setMutedPref(next);
      if (!next) sounds.click();
      return next;
    });
  }, []);

  const handleSelectTi = useCallback((ti) => {
    selectedTiRef.current = ti;
    setSelectedTi(ti);
    sounds.defenseSlot();
    dirtyRef.current = true;
  }, []);

  const openHelp = useCallback((tab = 'guide') => {
    sounds.click();
    setHelpTab(tab);
    setHelpOpen(true);
  }, []);

  actionsRef.current = {
    togglePause,
    toggleSpeed,
    launch: handleLaunch,
    startWave: handleStartWave,
  };

  /* ---------- کلیدهای میان‌بر ---------- */
  useEffect(() => {
    const onKey = (ev) => {
      const tag = (ev.target && ev.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (ev.key === 'Escape') {
        if (helpOpen) {
          setHelpOpen(false);
          return;
        }
        if (shopOpen) {
          setShopOpen(false);
          return;
        }
        return;
      }
      if (screen !== 'game' || helpOpen || shopOpen || result) return;
      const act = actionsRef.current;
      if (ev.code === 'Space') {
        ev.preventDefault();
        act.togglePause?.();
      } else if (ev.key === '1') {
        act.launch?.('light');
      } else if (ev.key === '2') {
        act.launch?.('heavy');
      } else if (ev.key === '3') {
        act.launch?.('tractor');
      } else if (ev.key === 'f' || ev.key === 'F') {
        act.toggleSpeed?.();
      } else if (ev.key === 'Enter' && snap && snap.phase === 'briefing') {
        act.startWave?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, helpOpen, shopOpen, result, snap]);

  /* ---------- مقادیر مشتق برای نمایش ---------- */
  const hint = useMemo(() => {
    if (!snap || snap.phase !== 'active') return null;
    const threats = snap.threats || [];
    const sel = threats.find((t) => t.ti === snap.selectedTi) || threats[0];
    if (!sel) return null;
    const flags = flagsRef.current;
    const anyDangerFrag = threats.some((t) => (t.children || []).some((f) => f.dangerous && !f.resolved));
    if (anyDangerFrag) return 'پاره‌سنگ‌های خطرناک در راه‌اند؛ دفاع نقطه‌ای خودکار شلیک می‌کند.';
    if (sel.resolved) return null;
    if (sel.pHit <= 1e-6 || sel.status === 'safe') return 'دایرهٔ خطای کامل بیرون حلقهٔ خطر است؛ این تهدید امن شد.';
    if (sel.T <= 12) return 'دیر شده! اثر هر ضربه حالا خیلی کمتر است؛ سریع‌تر اقدام کن.';
    const th = thresholdHint(snap, sel, flags, threats);
    if (th) return th;
    if (flags.launched && snap.projectiles.length) return 'کاوشگر در راه است… اثرش را روی نشانگر عبور ببین.';
    return null;
  }, [snap]);

  const currentLevel = levelId ? getLevel(levelId) : null;
  let nextLevel = null;
  if (currentLevel) {
    const idx = ALL_LEVELS.findIndex((lv) => lv.id === currentLevel.id);
    for (let i = idx + 1; i < ALL_LEVELS.length; i++) {
      const cand = ALL_LEVELS[i];
      if (isDefenseLevelUnlocked(progress, cand.id)) {
        nextLevel = cand;
        break;
      }
    }
  }

  const inGame = screen === 'game' && currentLevel;
  const active = snap && snap.phase === 'active';
  const canPause = !!active && !result;

  return (
    <div className="app-root lab-root defense-root">
      <TopBar
        title="سپر زمین"
        icon={<Shield size={20} />}
        onExit={onExit}
        actions={
          <>
            {inGame ? (
              <IconButton label="انتخاب مرحله" onClick={toMenu}>
                <LayoutGrid size={16} />
              </IconButton>
            ) : null}
            {inGame ? (
              <IconButton
                label="بازنشانی نمای سه‌بعدی"
                onClick={() => {
                  sounds.click();
                  sceneRef.current?.resetView();
                }}
                className="hide-xs"
              >
                <RotateCcw size={16} />
              </IconButton>
            ) : null}
            {inGame ? (
              <IconButton label={paused ? 'ادامهٔ ردیابی' : 'توقف'} onClick={togglePause} active={paused} disabled={!canPause}>
                {paused ? <Play size={17} /> : <Pause size={17} />}
              </IconButton>
            ) : null}
            {inGame && canPause ? (
              <button
                type="button"
                className={`iconbtn defense-speedbtn ${speed >= 2 ? 'active' : ''}`}
                onClick={toggleSpeed}
                aria-label={speed >= 2 ? 'سرعت ۲ برابر؛ برای ۱ برابر کلیک کن' : 'سرعت ۱ برابر؛ برای ۲ برابر کلیک کن'}
                title="سرعت شبیه‌سازی (F)"
              >
                {speed >= 2 ? '۲×' : '۱×'}
              </button>
            ) : null}
            <IconButton label={muted ? 'روشن‌کردن صدا' : 'قطع صدا'} onClick={toggleMute}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </IconButton>
            <IconButton label="راهنمای بازی" onClick={() => openHelp('guide')}>
              <BookOpen size={17} />
            </IconButton>
          </>
        }
      />

      <div className="defense-shell">
        <div className="defense-stage" ref={hostRef} aria-label="صحنهٔ سه‌بعدی سپر زمین" />
        {webglError ? (
          <div className="scene-fallback defense-fallback">
            <div>
              <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
              <p>برای دیدن صحنهٔ سه‌بعدی سپر زمین، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
            </div>
          </div>
        ) : null}

        <div className={`defense-hitflash ${hitFlash ? 'is-on' : ''}`} aria-hidden="true" />

        {!inGame ? <MenuPanel progress={progress} onPick={chooseLevel} onOpenHelp={() => openHelp('guide')} /> : null}

        {inGame && snap ? (
          <>
            <div className="defense-status">
              <div className="defense-status__left">
                <span className="defense-pill">
                  <Sparkles size={12} />
                  <span className="defense-pill__label">
                    {currentLevel.challenge ? 'چالش' : `مرحلهٔ ${toFa(currentLevel.index)}`}
                    <span className="defense-pill__name"> • {currentLevel.name}</span>
                  </span>
                  {snap.waveIndex >= 0 ? (
                    <span className="defense-pill__wave">
                      موج {toFa(snap.waveIndex + 1)}/{toFa(snap.waveCount)}
                    </span>
                  ) : null}
                </span>
                <span className="defense-pill defense-pill--budget">
                  <Coins size={12} /> بودجه: <b>{toFa(snap.budget)}</b>
                </span>
              </div>
              <div className="defense-health" title="سلامت زمین">
                <Heart size={13} />
                <span className="defense-health__label">سلامت زمین</span>
                <div className="defense-health__bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(0, Math.min(100, snap.health))}%` }} className={snap.health >= 75 ? '' : snap.health > 35 ? 'is-warn' : 'is-bad'} />
                </div>
                <b>{toFa(snap.health)}٪</b>
              </div>
            </div>

            {paused && active && !result ? (
              <div className="defense-paused" role="status">
                <Pause size={13} /> موقتاً متوقف — برای اقدام یا ادامه، دکمهٔ پخش را بزن (Space)
              </div>
            ) : null}

            {hint && !result && !paused ? (
              <div className="defense-hint" role="status">
                <Info size={13} /> <span>{hint}</span>
              </div>
            ) : null}

            {snap.phase === 'briefing' ? (
              <BriefingPanel snap={snap} onStartWave={handleStartWave} onOpenShop={() => { sounds.infoOpen(); setShopOpen(true); }} />
            ) : (
              <ThreatPanel snap={snap} cardOpen={cardOpen} onToggleCard={() => setCardOpen((c) => !c)} onSelectTi={handleSelectTi} />
            )}

            <ToolDock snap={snap} onLaunch={handleLaunch} />
          </>
        ) : null}

        <Toast toast={toast} />
      </div>

      {helpOpen ? <HelpModal initialTab={helpTab} onClose={() => { sounds.panelClose(); setHelpOpen(false); }} /> : null}
      {shopOpen && snap ? <ShopModal snap={snap} onBuy={handleBuy} onClose={() => { sounds.panelClose(); setShopOpen(false); }} /> : null}
      {result && currentLevel ? (
        <EndModal
          result={result}
          meta={resultMeta}
          level={currentLevel}
          nextLevel={result.won ? nextLevel : null}
          onRetry={() => chooseLevel(currentLevel.id)}
          onNext={() => nextLevel && chooseLevel(nextLevel.id)}
          onMenu={toMenu}
          quizOpen={quizOpen}
          setQuizOpen={setQuizOpen}
          onHelp={() => openHelp('science')}
        />
      ) : null}
    </div>
  );
}

function thresholdHint(snap, sel, flags, threats) {
  if (snap.level.id === 'L1' && !flags.launched) return 'روی «کوبشی سبک» بزن؛ هرچه زودتر پرتاب کنی، همان ضربه اثر بیشتری دارد.';
  if (snap.level.id === 'L2' && !flags.launched) return 'این تودهٔ سست است: نشان «خطر شکستن» را ببین؛ چند ضربهٔ کوچک بهتر از یک ضربهٔ سنگین است.';
  if (snap.level.id === 'L3' && !flags.launched) return 'تراکتور گرانشی را زودهنگام بفرست تا وقت کشیدن داشته باشد؛ جرم سیارک برایش فرقی نمی‌کند.';
  if (threats.length > 1) return 'دو تهدید هم‌زمان‌اند؛ تهدید را از نوار بالا عوض کن و اولویت را با بودجه‌ات بسنج.';
  if (flags.launched && sel.status !== 'safe' && snap.tools.every((t) => t.reason === 'budget')) return 'بودجه کافی برای ابزار بعدی نداری؛ به تهدید بعدی فکر کن.';
  return null;
}
