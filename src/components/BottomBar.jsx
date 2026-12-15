import React, { useCallback, useState, useRef, useEffect } from 'react';
import { ZODIACS } from '../data/zodiacs.js';
import ConstellationFigure from './ConstellationFigure.jsx';
import Icon from './Icon.jsx';
import { toFa } from '../utils/math.js';

export default function BottomBar({
  placedZodiacs,
  stageRequiredIds,
  onSlotClick,
  onUnplaceZodiac,
  sounds,
  showToast
}) {
  // ====== اسلایدر موبایل ======
  const viewportRef = useRef(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [stepPx, setStepPx] = useState(94);
  const [visibleCount, setVisibleCount] = useState(3);

  // اندازه‌گیری عرض کارت برای گام اسلایدر
  useEffect(() => {
    function measure() {
      const vp = viewportRef.current;
      if (!vp) return;
      const card = vp.querySelector('.zodiac-card');
      if (!card) return;
      const w = card.getBoundingClientRect().width + 6;
      const vis = Math.max(1, Math.floor(vp.clientWidth / w));
      setStepPx(w);
      setVisibleCount(vis);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // با تغییر مرحله، اسلایدر به ابتدا برمی‌گردد
  useEffect(() => { setSlideIdx(0); }, [stageRequiredIds]);

  const maxSlide = Math.max(0, ZODIACS.length - visibleCount);
  const clampedSlide = Math.min(slideIdx, maxSlide);

  // برج‌های مجاز در مرحله فعلی
  const allowedIds = stageRequiredIds.length > 0 ? stageRequiredIds : ZODIACS.map(z => z.id);

  const handlePointerDown = useCallback((zodiac, e) => {
    const isPlaced = placedZodiacs[zodiac.id] !== undefined;

    if (isPlaced) {
      sounds.click();
      if (onSlotClick) onSlotClick(zodiac.id);
      return;
    }
    if (!allowedIds.includes(zodiac.id)) {
      sounds.click();
      showToast && showToast('این برج در مرحله بعدی فعال می‌شود', 'info');
      return;
    }
    if (e.cancelable) e.preventDefault();
    let x = e.clientX;
    let y = e.clientY;
    if ((x === undefined || x === null) && e.touches && e.touches[0]) {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    }
    if (window.__zodiacStartDrag && x !== undefined && x !== null) {
      window.__zodiacStartDrag(zodiac.id, x, y);
    }
  }, [placedZodiacs, allowedIds, onSlotClick, sounds, showToast]);

  const handleUnplace = useCallback((e, zodiac) => {
    e.stopPropagation();
    if (e.preventDefault) e.preventDefault();
    sounds.click();
    if (onUnplaceZodiac) onUnplaceZodiac(zodiac.id);
  }, [onUnplaceZodiac, sounds]);

  return (
    <div className="bottom-bar">
      <div className="bottom-bar-title">
        <span>دوازده برج دایرةالبروج</span>
        <span className="hint">برج را بکشید و روی جایگاه صحیح حلقه رها کنید</span>
      </div>

      <div className="cards-carousel">
        <button
          className="carousel-arrow"
          onClick={() => setSlideIdx(i => Math.max(0, i - 1))}
          disabled={clampedSlide === 0}
          aria-label="برج‌های قبلی"
        >
          <Icon name="chevronRight" size={16} strokeWidth={2.5} />
        </button>

        <div className="cards-viewport" ref={viewportRef}>
          <div
            className="cards-track"
            style={{ transform: `translateX(${clampedSlide * stepPx}px)` }}
          >
            {ZODIACS.map((z) => {
              const isPlaced = placedZodiacs[z.id] !== undefined;
              const isAllowed = allowedIds.includes(z.id);
              const isLocked = !isAllowed && !isPlaced;
              const canUnplace = isPlaced && isAllowed;
              return (
                <div
                  key={z.id}
                  className={`zodiac-card ${isPlaced ? 'placed' : ''} ${isLocked ? 'locked' : ''}`}
                  style={{ '--card-color': z.color }}
                  onPointerDown={(e) => handlePointerDown(z, e)}
                >
                  <div className="card-order">{toFa(z.order)}</div>
                  {canUnplace && (
                    <button
                      className="card-remove"
                      title="برداشتن برج"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => handleUnplace(e, z)}
                    >
                      <Icon name="x" size={11} strokeWidth={2.5} />
                    </button>
                  )}
                  <ConstellationFigure
                    zodiacId={z.id}
                    color={isLocked ? '#6b7693' : z.color}
                    width={44}
                    height={44}
                    className="card-figure"
                  />
                  <div className="card-name-fa">{z.nameFa}</div>
                  <div className="card-name-en">{z.nameEn}</div>
                  {isLocked && (
                    <div className="card-lock">
                      <Icon name="lock" size={9} strokeWidth={2.2} />
                      <span>مرحله بعد</span>
                    </div>
                  )}
                  {isPlaced && !canUnplace && (
                    <div className="card-done">
                      <Icon name="check" size={10} strokeWidth={3} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <button
          className="carousel-arrow"
          onClick={() => setSlideIdx(i => Math.min(maxSlide, i + 1))}
          disabled={clampedSlide === maxSlide}
          aria-label="برج‌های بعدی"
        >
          <Icon name="chevronLeft" size={16} strokeWidth={2.5} />
        </button>
      </div>

      <div className="carousel-dots">
        {Array.from({ length: maxSlide + 1 }).map((_, i) => (
          <button
            key={i}
            className={`carousel-dot ${i === clampedSlide ? 'active' : ''}`}
            onClick={() => setSlideIdx(i)}
            aria-label={`صفحه ${toFa(i + 1)}`}
          />
        ))}
      </div>
    </div>
  );
}
