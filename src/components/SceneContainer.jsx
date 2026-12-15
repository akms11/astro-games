import React, { forwardRef, useState, useRef, useCallback, useEffect } from 'react';
import { ZODIACS } from '../data/zodiacs.js';
import ConstellationFigure from './ConstellationFigure.jsx';
import { toFa } from '../utils/math.js';

const SceneContainer = forwardRef(function SceneContainer({
  slotScreens,
  seasonalScreens,
  placedZodiacs,
  showZodiacNames,
  showScience,
  onSlotClick,
  onSeasonalClick,
  detectNearestSlot,
  onPlaceZodiac,
  onHoverSlot,
  hoveredSeasonal,
  sounds
}, containerRef) {
  const dragRef = useRef(null);
  const [dragState, setDragState] = useState(null);
  const [hoverSlotSunDeg, setHoverSlotSunDeg] = useState(null);
  const hoverRef = useRef(null);

  // ====== شروع کشیدن (از نوار پایین) ======
  const startDrag = useCallback((zodiacId, clientX, clientY) => {
    if (placedZodiacs[zodiacId] !== undefined) return;
    sounds.pickup();
    dragRef.current = { zodiacId, x: clientX, y: clientY };
    setDragState({ zodiacId, x: clientX, y: clientY });
  }, [placedZodiacs, sounds]);

  useEffect(() => {
    window.__zodiacStartDrag = startDrag;
    return () => { delete window.__zodiacStartDrag; };
  }, [startDrag]);

  // ====== حرکت اشاره‌گر ======
  const onPointerMove = useCallback((e) => {
    if (!dragRef.current) return;
    let x, y;
    if (e.clientX !== undefined && e.clientX !== null) {
      x = e.clientX; y = e.clientY;
    } else if (e.touches && e.touches[0]) {
      x = e.touches[0].clientX; y = e.touches[0].clientY;
    } else return;

    dragRef.current = { ...dragRef.current, x, y };
    setDragState({ ...dragRef.current });

    const nearest = detectNearestSlot(x, y);
    const deg = nearest ? nearest.sunDeg : null;
    if (deg !== hoverRef.current) {
      hoverRef.current = deg;
      setHoverSlotSunDeg(deg);
      if (onHoverSlot) onHoverSlot(deg);
    }
  }, [detectNearestSlot, onHoverSlot]);

  // ====== رها کردن ======
  const onPointerUp = useCallback((e) => {
    if (!dragRef.current) return;
    const drag = dragRef.current;
    dragRef.current = null;
    setDragState(null);
    setHoverSlotSunDeg(null);
    if (onHoverSlot) onHoverSlot(null);
    hoverRef.current = null;

    let x = drag.x, y = drag.y;
    if (e.clientX !== undefined && e.clientX !== null) {
      x = e.clientX; y = e.clientY;
    } else if (e.changedTouches && e.changedTouches[0]) {
      x = e.changedTouches[0].clientX;
      y = e.changedTouches[0].clientY;
    }

    const nearest = detectNearestSlot(x, y);
    if (nearest) {
      const z = ZODIACS.find(zz => zz.id === drag.zodiacId);
      if (z && z.startDeg === nearest.sunDeg) {
        sounds.snap();
        onPlaceZodiac(drag.zodiacId, nearest.sunDeg);
      } else {
        onPlaceZodiac(drag.zodiacId, -1);
      }
    } else {
      sounds.whoosh();
    }
  }, [detectNearestSlot, onPlaceZodiac, sounds, onHoverSlot]);

  useEffect(() => {
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('touchend', onPointerUp);
    window.addEventListener('touchcancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('touchend', onPointerUp);
      window.removeEventListener('touchcancel', onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  // نشانگر فصلی که hover شده
  const hoveredPoint = hoveredSeasonal
    ? seasonalScreens.find(p => p && p.id === hoveredSeasonal)
    : null;

  return (
    <div className="scene-container" ref={containerRef}>
      <div className="scene-overlay">
        {/* برچسب جایگاه‌های برج روی حلقه: نام (پس از قرارگیری)، درجه و آغاز فصل برای برج‌های اصلی */}
        {slotScreens.map(s => {
          if (!s || s.visible === false) return null;
          const placedId = Object.keys(placedZodiacs).find(k => placedZodiacs[k] === s.sunDeg);
          const placedZodiac = placedId ? ZODIACS.find(z => z.id === placedId) : null;
          const isCardinal = [0, 90, 180, 270].includes(s.sunDeg);
          // شفافیت بر اساس عمق: facing +1 = نزدیک به دوربین (واضح)، -1 = دور (کمرنگ)
          const depthOpacity = s.depth !== undefined
            ? Math.max(0.3, Math.min(1, 0.35 + (s.depth + 1) * 0.325))
            : 1;
          return (
            <div key={'lbl' + s.sunDeg} className="slot-label" style={{ left: s.x, top: s.y, opacity: depthOpacity }}>
              {placedZodiac && showZodiacNames && (
                <div className="slot-label-name" style={{ color: placedZodiac.color }}>
                  {placedZodiac.nameFa}
                </div>
              )}
              {showScience && (
                <div className="slot-label-deg">{toFa(s.sunDeg)}°</div>
              )}
              {isCardinal && (
                <div className="slot-label-season" style={{ color: placedZodiac ? placedZodiac.color : 'var(--accent)' }}>
                  {placedZodiac && placedZodiac.seasonLabel ? placedZodiac.seasonLabel : (
                    s.sunDeg === 0 ? 'آغاز بهار' :
                    s.sunDeg === 90 ? 'آغاز تابستان' :
                    s.sunDeg === 180 ? 'آغاز پاییز' : 'آغاز زمستان'
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* نام نقطه فصلی فقط هنگام hover نمایش داده می‌شود */}
        {hoveredPoint && hoveredPoint.visible !== false && (
          <div
            className="seasonal-tooltip"
            style={{
              left: hoveredPoint.x,
              top: hoveredPoint.y,
              color: hoveredPoint.color,
              borderColor: hoveredPoint.color
            }}
          >
            {hoveredPoint.nameFa}
          </div>
        )}
      </div>

      {/* کارت شناور هنگام کشیدن */}
      {dragState && (
        <FloatingCard zodiacId={dragState.zodiacId} x={dragState.x} y={dragState.y} />
      )}
    </div>
  );
});

function FloatingCard({ zodiacId, x, y }) {
  const z = ZODIACS.find(z => z.id === zodiacId);
  if (!z) return null;
  return (
    <div
      className="floating-card"
      style={{
        left: x,
        top: y,
        borderColor: z.color,
        boxShadow: `0 16px 36px ${z.color}55`
      }}
    >
      <ConstellationFigure zodiacId={z.id} color={z.color} width={40} height={40} />
      <div className="floating-name">{z.nameFa}</div>
      <div className="floating-name-en">{z.nameEn}</div>
    </div>
  );
}

export default SceneContainer;
