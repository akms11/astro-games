import React from 'react';
import { CONSTELLATIONS } from './constellations.js';

// شکل صورت فلکی با ستاره (نقطه) و خط — بدون آیکون یا ایموجی
export default function ConstellationFigure({
  zodiacId,
  color = '#FFD86B',
  width = 44,
  height = 44,
  lineWidth = 3,
  dotRadius = 5,
  className,
  glow = true,
}) {
  const c = CONSTELLATIONS[zodiacId];
  if (!c) return null;
  return (
    <svg
      viewBox="-8 -8 116 116"
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible' }}
    >
      {glow && (
        <g opacity="0.35" style={{ filter: 'blur(2px)' }}>
          {c.lines.map(([a, b], i) => (
            <line
              key={'gl' + i}
              x1={c.points[a][0] * 100}
              y1={(1 - c.points[a][1]) * 100}
              x2={c.points[b][0] * 100}
              y2={(1 - c.points[b][1]) * 100}
              stroke={color}
              strokeWidth={lineWidth * 1.9}
              strokeLinecap="round"
            />
          ))}
        </g>
      )}
      {c.lines.map(([a, b], i) => (
        <line
          key={'l' + i}
          x1={c.points[a][0] * 100}
          y1={(1 - c.points[a][1]) * 100}
          x2={c.points[b][0] * 100}
          y2={(1 - c.points[b][1]) * 100}
          stroke={color}
          strokeWidth={lineWidth}
          strokeLinecap="round"
          opacity="0.95"
        />
      ))}
      {c.points.map(([x, y], i) => (
        <circle
          key={'p' + i}
          cx={x * 100}
          cy={(1 - y) * 100}
          r={dotRadius}
          fill="#ffffff"
          stroke={color}
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}
