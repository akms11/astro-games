import React from 'react';
import { CONSTELLATIONS } from '../data/constellations.js';

// شکل صورت فلکی با نقطه (ستاره) و خط - بدون آیکون
export default function ConstellationFigure({ zodiacId, color = '#FFD86B', width = 44, height = 44, lineWidth = 3, dotRadius = 5, className }) {
  const c = CONSTELLATIONS[zodiacId];
  if (!c) return null;
  return (
    <svg
      viewBox="0 0 100 100"
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
      style={{ display: 'block' }}
    >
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
          opacity="0.85"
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
