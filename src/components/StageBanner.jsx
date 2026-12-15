import React from 'react';
import { toFa } from '../utils/math.js';

export default function StageBanner({ stage, score, correctCount, wrongCount, remaining, progress }) {
  return (
    <div className="stage-banner">
      <div className="stage-text">
        <div className="stage-title">{stage.title}</div>
        <div className="stage-subtitle">{stage.subtitle}</div>
      </div>
      <div className="stage-progress-bar">
        <div className="stage-progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <div className="score-info">
        <div>امتیاز: <span className="num">{toFa(score)}</span></div>
        <div>صحیح: <span className="num">{toFa(correctCount)}</span></div>
        {wrongCount > 0 && (
          <div>اشتباه: <span className="num dim">{toFa(wrongCount)}</span></div>
        )}
        {remaining > 0 && (
          <div>باقی‌مانده: <span className="num">{toFa(remaining)}</span></div>
        )}
      </div>
    </div>
  );
}
