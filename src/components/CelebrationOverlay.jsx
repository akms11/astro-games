import React, { useEffect, useState } from 'react';

const CONFETTI_COLORS = ['#FFD86B', '#5BD3A0', '#FFB845', '#7CD0FF', '#9B7CFF', '#FF8A4D'];

export default function CelebrationOverlay({ celebration, onNext, isLast }) {
  const [confettiPieces] = useState(() => {
    const pieces = [];
    for (let i = 0; i < 50; i++) {
      pieces.push({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 1.5,
        dur: 2 + Math.random() * 2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 6 + Math.random() * 8
      });
    }
    return pieces;
  });

  return (
    <div className="celebration">
      {confettiPieces.map(p => (
        <div
          key={p.id}
          className="confetti"
          style={{
            left: `${p.left}%`,
            backgroundColor: p.color,
            width: p.size,
            height: p.size * 0.4,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`
          }}
        />
      ))}
      <div className="celebrate-box">
        <h2>{celebration.message}</h2>
        <p>
          {celebration.type === 'stage' && !isLast
            ? 'آماده‌اید مرحله بعد را آغاز کنید'
            : 'شما با موفقیت تمام برج‌ها را در جای صحیح قرار دادید!'}
        </p>
        <button className="next-btn" onClick={onNext}>
          {isLast ? 'شروع مجدد' : 'مرحله بعد'}
        </button>
      </div>
    </div>
  );
}
