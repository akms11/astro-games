import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createScene } from './components/Scene.js';
import { ZODIACS, SEASONAL_POINTS, STAGES } from './data/zodiacs.js';
import { sounds, setMuted } from './utils/audio.js';
import { SEASONAL_THETAS, toFa } from './utils/math.js';
import TopBar from './components/TopBar.jsx';
import StageBanner from './components/StageBanner.jsx';
import SceneContainer from './components/SceneContainer.jsx';
import BottomBar from './components/BottomBar.jsx';
import InfoPanel from './components/InfoPanel.jsx';
import HelpModal from './components/HelpModal.jsx';
import CelebrationOverlay from './components/CelebrationOverlay.jsx';
import Toast from './components/Toast.jsx';

export default function ZodiacGame({ onExit }) {
  // ====== Refs ======
  const sceneContainerRef = useRef(null);
  const sceneApiRef = useRef(null);
  const placedZodiacsRef = useRef({});
  const currentStageRef = useRef(STAGES[0]);

  // ====== Game State ======
  const [stageIndex, setStageIndex] = useState(0);
  const [placedZodiacs, setPlacedZodiacs] = useState({});
  const [wrongCount, setWrongCount] = useState(0);
  const [paused, setPaused] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [showZodiacNames, setShowZodiacNames] = useState(true);
  const [showScience, setShowScience] = useState(true);
  const [muted, setMutedState] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [celebration, setCelebration] = useState(null);
  const [toast, setToast] = useState(null);
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [viewTick, setViewTick] = useState(0);
  const [hoveredSeasonal, setHoveredSeasonal] = useState(null);
  const [slotScreens, setSlotScreens] = useState([]);
  const [seasonalScreens, setSeasonalScreens] = useState([]);

  // ====== Refs sync ======
  useEffect(() => { placedZodiacsRef.current = placedZodiacs; }, [placedZodiacs]);
  useEffect(() => { currentStageRef.current = STAGES[stageIndex]; }, [stageIndex]);

  const showToast = useCallback((message, type = 'info', dur = 1800) => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast(null), dur);
  }, []);

  const currentStage = STAGES[stageIndex];

  // ====== Init Scene ======
  const handleSeasonalClickRef = useRef(() => {});
  useEffect(() => {
    if (!sceneContainerRef.current) return;
    sceneApiRef.current = createScene(sceneContainerRef.current, {
      onSeasonalClick: (id) => handleSeasonalClickRef.current(id),
      onSlotClick: (id) => {
        sounds.infoOpen();
        setSelectedInfo({ type: 'zodiac', id });
      },
      onCameraChange: () => setViewTick(t => t + 1),
      onSeasonalHover: (id) => setHoveredSeasonal(id)
    });
    window.__sceneApi = sceneApiRef.current;
    return () => {
      if (sceneApiRef.current) sceneApiRef.current.dispose();
      sceneApiRef.current = null;
      delete window.__sceneApi;
    };
  }, []);

  const handleSeasonalClick = useCallback((id) => {
    const p = SEASONAL_POINTS.find(p => p.id === id);
    if (!p) return;
    sounds.infoOpen();
    setSelectedInfo({ type: 'seasonal', id });
    if (sceneApiRef.current) sceneApiRef.current.setEarthToTheta(SEASONAL_THETAS[id]);
  }, []);
  useEffect(() => { handleSeasonalClickRef.current = handleSeasonalClick; }, [handleSeasonalClick]);

  // ====== Projections (فقط هنگام تغییر نما) ======
  useEffect(() => {
    if (!sceneApiRef.current) return;
    setSlotScreens(sceneApiRef.current.getSlotScreenPositions());
    const rawSeasonals = sceneApiRef.current.getSeasonalScreenPositions();
    setSeasonalScreens(rawSeasonals.map(s => {
      const data = SEASONAL_POINTS.find(p => p.id === s.id);
      return { ...s, nameFa: data ? data.nameFa : '', color: data ? data.color : '#ffffff' };
    }));
  }, [viewTick]);

  // ====== Sync scene state ======
  useEffect(() => { if (sceneApiRef.current) sceneApiRef.current.setPaused(paused); }, [paused]);
  useEffect(() => { if (sceneApiRef.current) sceneApiRef.current.setSpeed(speed); }, [speed]);
  useEffect(() => { setMuted(muted); }, [muted]);
  useEffect(() => {
    if (sceneApiRef.current) sceneApiRef.current.setPlacedZodiacs(placedZodiacs);
  }, [placedZodiacs]);

  // ====== Drag & Drop: تشخیص نزدیک‌ترین جایگاه ======
  const detectNearestSlot = useCallback((clientX, clientY) => {
    const api = sceneApiRef.current;
    if (!api) return null;
    const rect = sceneContainerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const slots = api.getSlotScreenPositions();
    const placedDegs = new Set(Object.values(placedZodiacsRef.current));
    let nearest = null;
    let minDist = Infinity;
    for (const s of slots) {
      if (!s.visible) continue;
      if (placedDegs.has(s.sunDeg)) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < minDist && d < 72) {
        minDist = d;
        nearest = s;
      }
    }
    return nearest;
  }, []);

  const handleHoverSlot = useCallback((deg) => {
    if (sceneApiRef.current) sceneApiRef.current.setHoverSlot(deg);
  }, []);

  // ====== قرار دادن برج ======
  const checkStageCompletionRef = useRef(() => {});

  const handlePlaceZodiac = useCallback((zodiacId, sunDeg) => {
    const z = ZODIACS.find(z => z.id === zodiacId);
    if (!z) return;
    if (sunDeg < 0) {
      setWrongCount(w => w + 1);
      sounds.wrong();
      showToast('جایگاه اشتباه است. دوباره تلاش کنید', 'error');
      return;
    }
    const stage = currentStageRef.current;
    const isCorrect = z.startDeg === sunDeg;
    if (!isCorrect) {
      setWrongCount(w => w + 1);
      sounds.wrong();
      showToast('جایگاه اشتباه است. دوباره تلاش کنید', 'error');
      return;
    }
    const allowedInStage = stage.requiredZodiacIds.length === 0 || stage.requiredZodiacIds.includes(zodiacId);
    if (!allowedInStage) {
      sounds.wrong();
      showToast('این برج در مرحله فعلی مد نظر نیست', 'error');
      return;
    }
    setPlacedZodiacs(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => { if (next[k] === sunDeg) delete next[k]; });
      next[zodiacId] = sunDeg;
      return next;
    });
    sounds.correct();
    showToast(`${z.nameFa} در جای صحیح قرار گرفت`, 'success', 1500);
    setTimeout(() => checkStageCompletionRef.current(zodiacId), 120);
  }, [showToast]);

  const checkStageCompletion = useCallback((lastPlacedId) => {
    setPlacedZodiacs(prev => {
      const stage = currentStageRef.current;
      const stageReq = stage.requiredZodiacIds;
      const allDone = stageReq.length > 0
        ? stageReq.every(id => prev[id] !== undefined || id === lastPlacedId)
        : ZODIACS.every(z => prev[z.id] !== undefined || z.id === lastPlacedId);
      if (allDone) {
        sounds.stageClear();
        setCelebration({
          type: 'stage',
          message: stageReq.length > 0
            ? `مرحله ${toFa(stageIndexRef.current + 1)} تکمیل شد!`
            : 'تمام برج‌ها در جای خود قرار گرفتند!',
          stageIndex: stageIndexRef.current
        });
      }
      return prev;
    });
  }, []);
  const stageIndexRef = useRef(0);
  useEffect(() => { stageIndexRef.current = stageIndex; }, [stageIndex]);
  useEffect(() => { checkStageCompletionRef.current = checkStageCompletion; }, [checkStageCompletion]);

  // بررسی تکمیل مرحله هنگام ورود به هر مرحله (برای حالت نمایش پاسخ‌ها)
  useEffect(() => {
    const t = setTimeout(() => checkStageCompletionRef.current(null), 250);
    return () => clearTimeout(t);
  }, [stageIndex]);

  // ====== برداشتن برج قرارگرفته ======
  const handleUnplaceZodiac = useCallback((zodiacId) => {
    const z = ZODIACS.find(z => z.id === zodiacId);
    if (!z) return;
    sounds.whoosh();
    setPlacedZodiacs(prev => {
      const next = { ...prev };
      delete next[zodiacId];
      return next;
    });
    showToast(`${z.nameFa} از حلقه برداشته شد`, 'info', 1400);
  }, [showToast]);

  // ====== سایر کنترل‌ها ======
  const handleZodiacSlotClick = useCallback((zodiacId) => {
    sounds.infoOpen();
    setSelectedInfo({ type: 'zodiac', id: zodiacId });
  }, []);

  const handlePauseToggle = useCallback(() => { sounds.click(); setPaused(p => !p); }, []);
  const handleStart = useCallback(() => { sounds.click(); setPaused(false); }, []);

  const handleReset = useCallback(() => {
    sounds.whoosh();
    setPlacedZodiacs({});
    setWrongCount(0);
    setStageIndex(0);
    setSelectedInfo(null);
    setCelebration(null);
    setShowAnswers(false);
    showToast('بازی از نو آغاز شد', 'info');
  }, [showToast]);

  const handleShowAnswers = useCallback(() => {
    sounds.starSparkle();
    setShowAnswers(s => !s);
    if (!showAnswers) {
      const allPlaced = {};
      ZODIACS.forEach(z => { allPlaced[z.id] = z.startDeg; });
      setPlacedZodiacs(allPlaced);
      showToast('پاسخ صحیح نمایش داده شد', 'success');
      // بررسی تکمیل مرحله پس از نمایش پاسخ‌ها
      setTimeout(() => checkStageCompletionRef.current('aries'), 150);
    } else {
      showToast('نمایش پاسخ قطع شد', 'info');
    }
  }, [showAnswers, showToast]);

  const handleHelp = useCallback(() => { sounds.click(); setHelpOpen(true); }, []);

  const handleNextStage = useCallback(() => {
    sounds.click();
    setCelebration(null);
    if (stageIndex < STAGES.length - 1) {
      setStageIndex(i => i + 1);
    } else {
      // پایان بازی: همه برج‌ها قرار گرفته‌اند؛ شروع دوباره
      sounds.gameComplete();
      setPlacedZodiacs({});
      setWrongCount(0);
      setStageIndex(0);
      setSelectedInfo(null);
      setShowAnswers(false);
      showToast('همه برج‌ها قرار گرفتند! بازی از نو آغاز شد', 'success', 2400);
    }
  }, [stageIndex, showToast]);

  const handleMuteToggle = useCallback(() => { setMutedState(m => !m); }, []);

  // ====== مقادیر نمایشی ======
  const placedCount = Object.keys(placedZodiacs).length;
  const score = placedCount * 10;
  const stageCompletedCount = currentStage.requiredZodiacIds.length > 0
    ? currentStage.requiredZodiacIds.filter(id => placedZodiacs[id] !== undefined).length
    : placedCount;
  const stageTotalCount = currentStage.requiredZodiacIds.length > 0
    ? currentStage.requiredZodiacIds.length
    : ZODIACS.length;
  const stageProgress = stageTotalCount > 0 ? (stageCompletedCount / stageTotalCount) * 100 : 0;
  const remaining = stageTotalCount - stageCompletedCount;

  return (
    <div className="app-root">
      <TopBar
        onExit={onExit}
        paused={paused}
        onPlay={handleStart}
        onPause={handlePauseToggle}
        onReset={handleReset}
        onHelp={handleHelp}
        onShowAnswers={handleShowAnswers}
        showAnswers={showAnswers}
        showZodiacNames={showZodiacNames}
        setShowZodiacNames={setShowZodiacNames}
        showScience={showScience}
        setShowScience={setShowScience}
        speed={speed}
        setSpeed={setSpeed}
        muted={muted}
        onMuteToggle={handleMuteToggle}
      />
      <StageBanner
        stage={currentStage}
        score={score}
        correctCount={placedCount}
        wrongCount={wrongCount}
        remaining={remaining}
        progress={stageProgress}
      />
      <SceneContainer
        ref={sceneContainerRef}
        slotScreens={slotScreens}
        seasonalScreens={seasonalScreens}
        placedZodiacs={placedZodiacs}
        showZodiacNames={showZodiacNames}
        showScience={showScience}
        onSlotClick={handleZodiacSlotClick}
        onSeasonalClick={handleSeasonalClick}
        detectNearestSlot={detectNearestSlot}
        onPlaceZodiac={handlePlaceZodiac}
        onHoverSlot={handleHoverSlot}
        hoveredSeasonal={hoveredSeasonal}
        sounds={sounds}
      />
      <BottomBar
        placedZodiacs={placedZodiacs}
        stageRequiredIds={currentStage.requiredZodiacIds}
        onSlotClick={handleZodiacSlotClick}
        onUnplaceZodiac={handleUnplaceZodiac}
        sounds={sounds}
        showToast={showToast}
      />
      {selectedInfo && (
        <InfoPanel info={selectedInfo} onClose={() => setSelectedInfo(null)} />
      )}
      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      {celebration && (
        <CelebrationOverlay
          celebration={celebration}
          onNext={handleNextStage}
          isLast={stageIndex >= STAGES.length - 1 && celebration.type === 'stage'}
        />
      )}
      {toast && <Toast key={toast.id} message={toast.message} type={toast.type} />}
    </div>
  );
}
