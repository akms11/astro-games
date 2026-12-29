import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CircleHelp,
  Clock,
  Eye,
  Lightbulb,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Star,
  Tag,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { createZodiacScene } from './ZodiacScene.js';
import { ZODIACS, ZODIAC_BY_ID, SEASONAL_POINTS, STAGES } from './zodiacData.js';
import { sounds, setMuted } from '../../engine/audio.js';
import { getMutedPref, setMutedPref, submitBest } from '../../utils/storage.js';
import { toFa, formatClock } from '../../utils/format.js';
import { TopBar, IconButton, StatChip, Toast, GameLoader } from '../../components/ui.jsx';
import {
  BottomDeck,
  DragGhost,
  ZodiacEndModal,
  ZodiacHelpModal,
  ZodiacInfoPanel,
  ZodiacOverlay,
  ZodiacStageCelebration,
  ZodiacStartModal,
} from './ZodiacPanels.jsx';

const TOTAL_ZODIACS = ZODIACS.length;

export default function ZodiacGame({ onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);

  /* ---------- وضعیت بازی ---------- */
  const [api, setApi] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [phase, setPhase] = useState('start'); // start | playing | ended
  const [stageIndex, setStageIndex] = useState(0);
  const [placedZodiacs, setPlacedZodiacs] = useState({});
  const [score, setScore] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [stageWrong, setStageWrong] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintsInStage, setHintsInStage] = useState(0);
  const [answersUsed, setAnswersUsed] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [hoverSeasonalId, setHoverSeasonalId] = useState(null);
  const [stageCelebration, setStageCelebration] = useState(null);
  const [endStats, setEndStats] = useState(null);
  const [paused, setPaused] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [showHints, setShowHints] = useState(true);
  const [muted, setMutedState] = useState(() => getMutedPref());
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [dragState, setDragState] = useState(null);

  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  const lockRef = useRef(false);
  const hintLockRef = useRef(false);
  const hintTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  useEffect(() => () => sounds.stopAmbience(), []);
  const viewListenersRef = useRef(new Set());
  const attemptPlaceRef = useRef(() => {});

  const stage = STAGES[stageIndex];
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const placedRef = useRef(placedZodiacs);
  placedRef.current = placedZodiacs;

  /* ---------- اعلان ---------- */
  const showToast = useCallback((message, type = 'info', dur = 2000) => {
    clearTimeout(toastTimerRef.current);
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = setTimeout(() => setToast(null), dur);
  }, []);

  /* ---------- صدا ---------- */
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

  /* ---------- اشتراک تغییرات دوربین با لایه برچسب‌ها ---------- */
  const subscribeView = useCallback((fn) => {
    viewListenersRef.current.add(fn);
    return () => viewListenersRef.current.delete(fn);
  }, []);
  const emitView = useCallback(() => {
    viewListenersRef.current.forEach((fn) => fn());
  }, []);

  /* ---------- ساخت صحنه ---------- */
  const cbRef = useRef({});
  cbRef.current = {
    onSeasonalClick: (id) => {
      const p = SEASONAL_POINTS.find((q) => q.id === id);
      if (!p) return;
      sounds.infoOpen();
      setSelectedInfo({ type: 'seasonal', id });
      setPaused(true);
      apiRef.current?.setEarthToTheta(p.theta);
    },
    onSlotClick: (zodiacId) => {
      if (placedRef.current[zodiacId] === undefined) return;
      sounds.infoOpen();
      setSelectedInfo({ type: 'zodiac', id: zodiacId });
    },
    onEmptySlotClick: (sunDeg) => cbRef.current._emptySlotClick?.(sunDeg),
    onSlotHover: (deg) => {
      if (hintLockRef.current) return;
      apiRef.current?.setHoverSlot(deg);
    },
    onSeasonalHover: (id) => {
      apiRef.current?.setHoverSeasonal(id);
      setHoverSeasonalId(id);
    },
    onPausedChange: (v) => setPaused(v),
    onViewChange: () => emitView(),
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let sceneApi = null;
    try {
      sceneApi = createZodiacScene(container, {
        onSeasonalClick: (id) => cbRef.current.onSeasonalClick(id),
        onSlotClick: (id) => cbRef.current.onSlotClick(id),
        onEmptySlotClick: (deg) => cbRef.current.onEmptySlotClick(deg),
        onSlotHover: (deg) => cbRef.current.onSlotHover(deg),
        onSeasonalHover: (id) => cbRef.current.onSeasonalHover(id),
        onPausedChange: (v) => cbRef.current.onPausedChange(v),
        onViewChange: () => cbRef.current.onViewChange(),
      });
    } catch (err) {
      if (import.meta.env.DEV) console.error(err);
      setWebglError(true);
      return undefined;
    }
    apiRef.current = sceneApi;
    if (import.meta.env.DEV) window.__zodiacApi = sceneApi;
    setApi(sceneApi);
    setSceneReady(true);
    return () => {
      apiRef.current = null;
      if (import.meta.env.DEV) delete window.__zodiacApi;
      setApi(null);
      sceneApi.dispose();
    };
  }, []);

  /* ---------- هم‌گام‌سازی صحنه با وضعیت ---------- */
  useEffect(() => {
    if (!api) return;
    api.setPaused(paused || phase !== 'playing');
  }, [api, paused, phase]);

  useEffect(() => {
    if (!api) return;
    api.setSpeed(speed);
  }, [api, speed]);

  useEffect(() => {
    if (!api) return;
    api.setPlacedZodiacs(placedZodiacs);
  }, [api, placedZodiacs]);

  /* ---------- زمان‌سنج ---------- */
  useEffect(() => {
    if (phase !== 'playing' || stageCelebration || endStats) return undefined;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [phase, stageCelebration, endStats]);

  useEffect(
    () => () => {
      clearTimeout(hintTimerRef.current);
      clearTimeout(toastTimerRef.current);
    },
    []
  );

  /* ---------- پایان بازی ---------- */
  const finishGame = useCallback((finalScore, finalWrong, finalHints, usedAnswers) => {
    lockRef.current = true;
    const stars =
      !usedAnswers && finalWrong === 0 && finalHints === 0 ? 3 : !usedAnswers && finalWrong <= 3 ? 2 : 1;
    const { best, isRecord } = submitBest('zodiac', 'default', finalScore);
    setEndStats({
      score: finalScore,
      elapsed: elapsedRef.current,
      correct: TOTAL_ZODIACS,
      wrong: finalWrong,
      hints: finalHints,
      answersUsed: !!usedAnswers,
      isRecord,
      best,
      stars,
    });
    setPhase('ended');
    sounds.gameComplete();
    if (isRecord) setTimeout(() => sounds.record(), 750);
  }, []);

  /* ---------- قرار دادن برج ---------- */
  const attemptPlace = useCallback(
    (zodiacId, sunDeg) => {
      if (lockRef.current || phase !== 'playing') return;
      const z = ZODIAC_BY_ID[zodiacId];
      const st = stageRef.current;
      const placed = placedRef.current;
      if (!z || !st) return;
      if (placed[zodiacId] !== undefined) return;

      if (!st.requiredZodiacIds.includes(zodiacId)) {
        showToast('این برج در این مرحله تمرین نمی‌شود', 'info', 1600);
        return;
      }
      if (sunDeg === null || sunDeg === undefined) {
        sounds.whoosh();
        return;
      }
      const occupied = Object.values(placed).includes(sunDeg);
      if (occupied) {
        const newWrong = wrongCount + 1;
        setWrongCount(newWrong);
        setStageWrong((w) => w + 1);
        setScore((s) => Math.max(0, s - 2));
        sounds.wrong();
        showToast('این جایگاه قبلاً پر شده است؛ جای خالی را پیدا کن', 'error', 1900);
        return;
      }
      if (z.startDeg !== sunDeg) {
        setWrongCount((w) => w + 1);
        setStageWrong((w) => w + 1);
        setScore((s) => Math.max(0, s - 2));
        sounds.wrong();
        showToast('جایگاه اشتباه است؛ دوباره فکر کن', 'error', 1700);
        return;
      }

      const cleanBonus = stageWrong === 0 && hintsInStage === 0;
      const gain = cleanBonus ? 12 : 10;
      const newScore = score + gain;
      const newPlaced = { ...placed, [zodiacId]: sunDeg };
      setPlacedZodiacs(newPlaced);
      setScore(newScore);
      setSelectedCardId(null);
      sounds.correct();
      showToast(
        `${z.nameFa} سر جایش نشست • ${cleanBonus ? '+۱۲ (بی‌خطا!)' : '+۱۰'}`,
        'success',
        1500
      );

      const complete = st.requiredZodiacIds.every((id) => newPlaced[id] !== undefined);
      if (complete) {
        lockRef.current = true;
        const isLast = stageIndex >= STAGES.length - 1;
        const snapScore = newScore;
        const snapWrong = wrongCount;
        const snapHints = hintsUsed;
        const snapAnswers = answersUsed;
        setTimeout(() => {
          if (isLast) {
            finishGame(snapScore, snapWrong, snapHints, snapAnswers);
          } else {
            sounds.stageClear();
            setStageCelebration({ stageIndex });
          }
        }, 680);
      }
    },
    [phase, wrongCount, stageWrong, hintsInStage, score, stageIndex, hintsUsed, answersUsed, finishGame, showToast]
  );
  attemptPlaceRef.current = attemptPlace;

  /* ---------- کلیک روی جایگاه خالی با کارت انتخاب‌شده ---------- */
  const handleEmptySlotClick = useCallback(
    (sunDeg) => {
      if (phase !== 'playing' || lockRef.current) return;
      if (!selectedCardId) {
        const z = ZODIACS.find((q) => q.startDeg === sunDeg);
        if (z) showToast('اول کارت یک برج را انتخاب کن، بعد روی جایگاهش بزن', 'info', 1800);
        return;
      }
      attemptPlaceRef.current(selectedCardId, sunDeg);
    },
    [phase, selectedCardId, showToast]
  );
  cbRef.current._emptySlotClick = handleEmptySlotClick;

  /* ---------- کشیدن کارت‌ها ---------- */
  const findNearestSlot = useCallback((clientX, clientY, maxDist = 80) => {
    const sceneApi = apiRef.current;
    const container = containerRef.current;
    if (!sceneApi || !container) return null;
    const rect = container.getBoundingClientRect();
    if (clientY < rect.top || clientY > rect.bottom + 6) return null;
    const slots = sceneApi.getSlotClientPositions();
    let best = null;
    let bd = Infinity;
    for (const s of slots) {
      if (!s.visible) continue;
      const d = Math.hypot(s.x - clientX, s.y - clientY);
      if (d < bd && d < maxDist) {
        bd = d;
        best = s;
      }
    }
    return best;
  }, []);

  const handleCardPointerDown = useCallback(
    (e, z) => {
      if (phase !== 'playing' || lockRef.current) return;
      if (placedRef.current[z.id] !== undefined) {
        sounds.infoOpen();
        setSelectedInfo({ type: 'zodiac', id: z.id });
        return;
      }
      const st = stageRef.current;
      if (!st.requiredZodiacIds.includes(z.id)) {
        sounds.errorSoft();
        showToast('این برج در مرحلهٔ بعدی فعال می‌شود', 'info', 1600);
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;
      let lastHover = null;

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      const onMove = (ev) => {
        if (ev.pointerId !== pointerId) return;
        if (!dragging) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 9) return;
          dragging = true;
          sounds.pickup();
          setSelectedCardId(z.id);
          document.body.classList.add('z-dragging');
        }
        setDragState({ zodiacId: z.id, x: ev.clientX, y: ev.clientY });
        const near = findNearestSlot(ev.clientX, ev.clientY);
        const deg = near && !near.placedId ? near.sunDeg : null;
        if (deg !== lastHover) {
          lastHover = deg;
          if (!hintLockRef.current) apiRef.current?.setHoverSlot(deg);
        }
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pointerId) return;
        cleanup();
        if (dragging) {
          setDragState(null);
          document.body.classList.remove('z-dragging');
          if (!hintLockRef.current) apiRef.current?.setHoverSlot(null);
          if (ev.type === 'pointercancel') return;
          const near = findNearestSlot(ev.clientX, ev.clientY);
          if (near) attemptPlaceRef.current(z.id, near.sunDeg);
          else sounds.whoosh();
        } else if (ev.type !== 'pointercancel') {
          sounds.select();
          setSelectedCardId((prev) => (prev === z.id ? null : z.id));
        }
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [phase, findNearestSlot, showToast]
  );

  const handleCardActivate = useCallback((z) => {
    if (lockRef.current) return;
    if (placedRef.current[z.id] !== undefined) {
      sounds.infoOpen();
      setSelectedInfo({ type: 'zodiac', id: z.id });
      return;
    }
    if (!stageRef.current.requiredZodiacIds.includes(z.id)) return;
    sounds.select();
    setSelectedCardId((prev) => (prev === z.id ? null : z.id));
  }, []);

  const handleCardInfo = useCallback((z) => {
    sounds.infoOpen();
    setSelectedInfo({ type: 'zodiac', id: z.id });
  }, []);

  /* ---------- شروع / مرحله بعد / پایان ---------- */
  const startGame = useCallback(() => {
    sounds.unlock();
    sounds.startAmbience('temple', { volume: 0.85 });
    lockRef.current = false;
    hintLockRef.current = false;
    clearTimeout(hintTimerRef.current);
    setPlacedZodiacs({});
    setStageIndex(0);
    setScore(0);
    setWrongCount(0);
    setStageWrong(0);
    setHintsUsed(0);
    setHintsInStage(0);
    setAnswersUsed(false);
    setElapsed(0);
    elapsedRef.current = 0;
    setSelectedCardId(null);
    setSelectedInfo(null);
    setHoverSeasonalId(null);
    setStageCelebration(null);
    setEndStats(null);
    setDragState(null);
    setPaused(false);
    setPhase('playing');
    apiRef.current?.setHoverSlot(null);
    apiRef.current?.setHoverSeasonal(null);
    apiRef.current?.resetView();
  }, []);

  const handleNextStage = useCallback(() => {
    if (!stageCelebration) return;
    sounds.click();
    const next = stageCelebration.stageIndex + 1;
    lockRef.current = false;
    setStageCelebration(null);
    setStageIndex(next);
    setStageWrong(0);
    setHintsInStage(0);
    setSelectedCardId(null);
    showToast(`مرحله ${toFa(next + 1)}: ${STAGES[next].title}`, 'info', 2200);
  }, [stageCelebration, showToast]);

  /* ---------- راهنما، پاسخ، درجه‌ها ---------- */
  const handleHint = useCallback(() => {
    if (phase !== 'playing' || lockRef.current) return;
    const st = stageRef.current;
    const missingId = st.requiredZodiacIds.find((id) => placedRef.current[id] === undefined);
    if (!missingId) return;
    const z = ZODIAC_BY_ID[missingId];
    sounds.hint();
    setHintsUsed((h) => h + 1);
    setHintsInStage((h) => h + 1);
    setScore((s) => Math.max(0, s - 3));
    hintLockRef.current = true;
    apiRef.current?.setHoverSlot(z.startDeg);
    showToast(`راهنما: «${z.nameFa}» را روی جایگاه درخشان رها کن`, 'info', 2500);
    clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => {
      hintLockRef.current = false;
      apiRef.current?.setHoverSlot(null);
    }, 2900);
  }, [phase, showToast]);

  const handleShowAnswers = useCallback(() => {
    if (phase !== 'playing' || lockRef.current) return;
    const st = stageRef.current;
    const placed = placedRef.current;
    const missing = st.requiredZodiacIds.filter((id) => placed[id] === undefined);
    if (!missing.length) return;
    const next = { ...placed };
    missing.forEach((id) => {
      next[id] = ZODIAC_BY_ID[id].startDeg;
    });
    lockRef.current = true;
    setAnswersUsed(true);
    setPlacedZodiacs(next);
    setSelectedCardId(null);
    sounds.starSparkle();
    showToast('پاسخ صحیح این مرحله نمایش داده شد', 'info', 1900);
    const isLast = stageIndex >= STAGES.length - 1;
    const snapScore = score;
    const snapWrong = wrongCount;
    const snapHints = hintsUsed;
    setTimeout(() => {
      if (isLast) {
        finishGame(snapScore, snapWrong, snapHints, true);
      } else {
        sounds.stageClear();
        setStageCelebration({ stageIndex });
      }
    }, 800);
  }, [phase, stageIndex, score, wrongCount, hintsUsed, finishGame, showToast]);

  const handleReset = useCallback(() => {
    if (phase !== 'playing') return;
    sounds.whoosh();
    startGame();
    showToast('بازی از نو آغاز شد', 'info', 1500);
  }, [phase, startGame, showToast]);

  const togglePause = useCallback(() => {
    if (phase !== 'playing' || lockRef.current) return;
    sounds.click();
    setPaused((p) => !p);
  }, [phase]);

  const handleHelp = useCallback(() => {
    sounds.click();
    setHelpOpen(true);
  }, []);

  /* ---------- مقادیر نمایشی ---------- */
  const placedCount = Object.keys(placedZodiacs).length;
  const stageRequired = stage.requiredZodiacIds;
  const stageDoneCount = stageRequired.filter((id) => placedZodiacs[id] !== undefined).length;
  const stageProgress = stageRequired.length ? (stageDoneCount / stageRequired.length) * 100 : 0;
  const isLastStage = stageIndex >= STAGES.length - 1;
  const dragZodiac = dragState ? ZODIAC_BY_ID[dragState.zodiacId] : null;

  return (
    <div className="app-root zodiac-root">
      <TopBar
        title="دایرةالبروج و مدار زمین"
        icon={<Orbit size={20} />}
        onExit={onExit}
        actions={
          <>
            <IconButton label="شروع مجدد بازی" onClick={handleReset} className="hide-xs" disabled={phase !== 'playing'}>
              <RotateCcw size={16} />
            </IconButton>
            <IconButton label="راهنما (۳ امتیاز)" onClick={handleHint} disabled={phase !== 'playing'}>
              <Lightbulb size={17} />
            </IconButton>
            <IconButton label="نمایش پاسخ این مرحله" onClick={handleShowAnswers} disabled={phase !== 'playing'}>
              <Eye size={17} />
            </IconButton>
            <IconButton
              label={showHints ? 'پنهان‌کردن درجه‌ها و فصل‌ها' : 'نمایش درجه‌ها و فصل‌ها'}
              onClick={() => {
                sounds.click();
                setShowHints((v) => !v);
              }}
              active={showHints}
            >
              <Tag size={16} />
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
            <StatChip tone="gold" icon={<Star size={13} />} label="امتیاز" value={toFa(score)} />
            <StatChip tone="cyan" icon={<Clock size={13} />} label="زمان" value={formatClock(elapsed)} />
            <StatChip tone="ok" icon={<CheckCircle2 size={13} />} label="برج‌ها" value={`${toFa(placedCount)}/${toFa(TOTAL_ZODIACS)}`} />
            {wrongCount > 0 && <StatChip tone="bad" label="خطا" value={toFa(wrongCount)} />}
          </>
        )}
      </TopBar>

      {/* نوار مرحله */}
      {phase !== 'start' && (
        <div className="z-stagebar">
          <div className="z-stagebar__main">
            <span className="z-stagebar__badge">مرحله {toFa(stageIndex + 1)} از {toFa(STAGES.length)}</span>
            <div className="z-stagebar__titles">
              <h2>{stage.title}</h2>
              <p>{stage.subtitle}</p>
            </div>
          </div>

          <div className="z-steps" aria-label="پیشرفت مرحله‌ها">
            {STAGES.map((s, i) => {
              const state = i < stageIndex ? 'done' : i === stageIndex ? 'current' : 'todo';
              return (
                <span
                  key={s.id}
                  className={`z-step z-step--${state}`}
                  title={`مرحله ${toFa(i + 1)}: ${s.shortTitle}`}
                  aria-label={`مرحله ${toFa(i + 1)}: ${s.shortTitle}`}
                >
                  {state === 'done' ? <CheckCircle2 size={13} /> : toFa(i + 1)}
                </span>
              );
            })}
          </div>

          <div className="z-stagebar__progress">
            <div className="z-progress-track">
              <div className="z-progress-fill" style={{ width: `${stageProgress}%` }} />
            </div>
            <span className="z-progress-label">
              {toFa(stageDoneCount)} از {toFa(stageRequired.length)} برج این مرحله
            </span>
          </div>

          <div className="z-stagebar__tools">
            <button
              type="button"
              className={`btn btn-sm ${paused ? 'btn-primary' : 'btn-ghost'}`}
              onClick={togglePause}
              disabled={phase !== 'playing'}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
              {paused ? 'حرکت زمین' : 'توقف زمین'}
            </button>
            <label className="z-speed" title="سرعت حرکت زمین روی مدار">
              <span>سرعت</span>
              <input
                className="range"
                type="range"
                min="0.2"
                max="3"
                step="0.1"
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                aria-label="سرعت حرکت زمین"
              />
              <b>{toFa(speed.toFixed(1))}×</b>
            </label>
          </div>
        </div>
      )}

      {/* صحنه */}
      <div className="scene-wrap z-scene">
        <div className="scene-container" ref={containerRef}>
          {webglError && (
            <div className="scene-fallback">
              <div>
                <h3 style={{ color: 'var(--ink)', marginBottom: 8 }}>مرورگر شما WebGL را اجرا نکرد</h3>
                <p>برای دیدن صحنه سه‌بعدی، سخت‌افزار گرافیکی مرورگر را فعال کنید یا با مرورگر دیگری امتحان کنید.</p>
              </div>
            </div>
          )}
          {!sceneReady && !webglError && (
            <div className="z-scene-loading">
              <div className="orbit-loader" />
              <span>در حال چیدن ستاره‌ها…</span>
            </div>
          )}
        </div>
        {api && (
          <ZodiacOverlay
            api={api}
            subscribeView={subscribeView}
            placedZodiacs={placedZodiacs}
            showHints={showHints}
            hoverSeasonalId={hoverSeasonalId}
          />
        )}
        <div className="scene-vignette" />
        {phase === 'playing' && selectedCardId && (
          <div className="z-select-banner">
            <span>
              برج <strong style={{ color: ZODIAC_BY_ID[selectedCardId].color }}>{ZODIAC_BY_ID[selectedCardId].nameFa}</strong> انتخاب شد — حالا روی جایگاهش روی حلقه بزن
            </span>
            <button type="button" className="iconbtn iconbtn--sm" onClick={() => setSelectedCardId(null)} aria-label="لغو انتخاب">
              ×
            </button>
          </div>
        )}
      </div>

      {/* نوار کارت‌ها */}
      {phase !== 'start' && (
        <BottomDeck
          placedZodiacs={placedZodiacs}
          requiredIds={stage.requiredZodiacIds}
          selectedCardId={selectedCardId}
          stageIndex={stageIndex}
          disabled={phase !== 'playing' || !!stageCelebration || !!endStats}
          onCardPointerDown={handleCardPointerDown}
          onCardActivate={handleCardActivate}
          onInfo={handleCardInfo}
        />
      )}

      {/* لایه‌ها */}
      {dragZodiac && <DragGhost zodiac={dragZodiac} x={dragState.x} y={dragState.y} />}
      {selectedInfo && <ZodiacInfoPanel info={selectedInfo} onClose={() => { sounds.panelClose(); setSelectedInfo(null); }} />}
      {helpOpen && <ZodiacHelpModal onClose={() => setHelpOpen(false)} />}
      {stageCelebration && (
        <ZodiacStageCelebration
          stage={STAGES[stageCelebration.stageIndex]}
          nextStage={STAGES[stageCelebration.stageIndex + 1] || null}
          onNext={handleNextStage}
        />
      )}
      {endStats && <ZodiacEndModal stats={endStats} onRestart={startGame} onExit={onExit} />}
      {phase === 'start' && <ZodiacStartModal onStart={startGame} onExit={onExit} />}
      {toast && <Toast key={toast.id} toast={toast} />}
    </div>
  );
}
