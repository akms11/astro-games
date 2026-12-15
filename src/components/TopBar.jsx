import React from 'react';
import Icon from './Icon.jsx';
import { toFa } from '../utils/math.js';

export default function TopBar({
  onExit,
  paused, onPlay, onPause, onReset, onHelp,
  onShowAnswers, showAnswers,
  showZodiacNames, setShowZodiacNames,
  showScience, setShowScience,
  speed, setSpeed,
  muted, onMuteToggle
}) {
  return (
    <div className="top-bar">
      <div className="app-title">
        <span className="title-sun" aria-hidden="true"></span>
        <span>شبیه‌ساز دایرةالبروج و مدار زمین</span>
      </div>
      <div className="controls-row">
        {onExit && (
          <button className="ctrl-btn" onClick={onExit} title="بازگشت به صفحه بازی‌ها">
            <Icon name="home" size={13} />
            <span>خانه</span>
          </button>
        )}
        {paused ? (
          <button className="ctrl-btn primary" onClick={onPlay} title="شروع حرکت زمین">
            <Icon name="play" size={13} />
            <span>شروع</span>
          </button>
        ) : (
          <button className="ctrl-btn" onClick={onPause} title="توقف حرکت زمین">
            <Icon name="pause" size={13} />
            <span>توقف</span>
          </button>
        )}
        <button className="ctrl-btn" onClick={onReset} title="شروع مجدد بازی">
          <Icon name="reset" size={13} />
          <span>شروع مجدد</span>
        </button>
        <button className={`ctrl-btn ${showAnswers ? 'active' : ''}`} onClick={onShowAnswers} title="نمایش پاسخ صحیح">
          <Icon name="eye" size={13} />
          <span>پاسخ</span>
        </button>
        <button className={`ctrl-btn ${showZodiacNames ? 'active' : ''}`} onClick={() => setShowZodiacNames(v => !v)} title="نمایش یا پنهان‌کردن نام برج‌ها">
          <Icon name="tag" size={13} />
          <span>نام برج‌ها</span>
        </button>
        <button className={`ctrl-btn ${showScience ? 'active' : ''}`} onClick={() => setShowScience(v => !v)} title="نمایش یا پنهان‌کردن اطلاعات علمی">
          <Icon name="info" size={13} />
          <span>اطلاعات علمی</span>
        </button>
        <button className="ctrl-btn" onClick={onHelp} title="راهنمای بازی">
          <Icon name="help" size={13} />
          <span>راهنما</span>
        </button>
        <button className="ctrl-btn" onClick={onMuteToggle} title={muted ? 'روشن‌کردن صدا' : 'قطع صدا'}>
          <Icon name={muted ? 'volumeX' : 'volume'} size={13} />
        </button>
        <div className="speed-control">
          <span>سرعت</span>
          <input
            type="range"
            min="0.1"
            max="3"
            step="0.1"
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            aria-label="سرعت حرکت زمین"
          />
          <span className="speed-value">{toFa(speed.toFixed(1))}×</span>
        </div>
      </div>
    </div>
  );
}
