import React from 'react';
import { ZODIACS, SEASONAL_POINTS } from '../data/zodiacs.js';
import { SEASONAL_THETAS, toFa } from '../utils/math.js';
import ConstellationFigure from './ConstellationFigure.jsx';
import Icon from './Icon.jsx';

export default function InfoPanel({ info, onClose }) {
  if (!info) return null;
  let title = '';
  let subtitle = '';
  let rows = [];
  let infoText = '';
  let lightText = '';
  let color = 'var(--accent)';
  let figureId = null;

  if (info.type === 'seasonal') {
    const p = SEASONAL_POINTS.find(p => p.id === info.id);
    if (!p) return null;
    title = p.nameFa;
    subtitle = `${p.nameEn} • ${p.dateFa}`;
    color = p.color;
    const theta = Math.round(SEASONAL_THETAS[p.id]);
    rows = [
      { label: 'تاریخ تقریبی', value: p.dateFa },
      { label: 'طول دایرةالبروجی خورشید', value: `${toFa(p.sunDeg)}°` },
      { label: 'موقعیت زمین در مدار', value: `${toFa(theta)}°` },
      { label: 'برج مرتبط', value: p.zodiacBoundary },
      { label: 'فصل', value: p.seasonFa }
    ];
    infoText = p.info;
    lightText = p.sunLight;
  } else if (info.type === 'zodiac') {
    const z = ZODIACS.find(z => z.id === info.id);
    if (!z) return null;
    title = z.nameFa;
    subtitle = `${z.nameEn} • برج شماره ${toFa(z.order)}`;
    color = z.color;
    figureId = z.id;
    rows = [
      { label: 'نام انگلیسی', value: z.nameEn },
      { label: 'شماره ترتیب', value: toFa(z.order) },
      { label: 'مبدأ دایرةالبروجی', value: `${toFa(z.startDeg)}° تا ${toFa(z.startDeg + 30)}°` },
      { label: 'بازه تاریخی', value: z.dateRange },
      { label: 'فصل', value: z.seasons }
    ];
    infoText = z.info;
  }

  return (
    <div className="info-panel" style={{ borderColor: color }}>
      <button className="close-btn" onClick={onClose} aria-label="بستن">
        <Icon name="x" size={13} strokeWidth={2.5} />
      </button>
      <div className="info-head">
        {figureId && (
          <ConstellationFigure zodiacId={figureId} color={color} width={54} height={54} />
        )}
        <div>
          <h3 style={{ color }}>{title}</h3>
          <div className="sub" style={{ color }}>{subtitle}</div>
        </div>
      </div>
      <div className="info-rows">
        {rows.map((r, i) => (
          <div key={i} className="info-row">
            <span className="label">{r.label}</span>
            <span className="value">{r.value}</span>
          </div>
        ))}
      </div>
      <div className="info-text">{infoText}</div>
      {lightText && (
        <div className="info-light">
          <strong>تابش خورشید:</strong> {lightText}
        </div>
      )}
    </div>
  );
}
