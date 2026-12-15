import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createMeteorScene } from './MeteorScene.js';
import { CONSTELLATIONS, SHOWERS, DIFFICULTIES, directionName } from './meteorData.js';
import { sounds } from '../utils/audio.js';
import Icon from '../components/Icon.jsx';
import { toFa } from '../utils/math.js';

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const fa = (v) => String(v).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function MeteorGame({ onExit }) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);

  const [phase, setPhase] = useState('start');
  const [diff, setDiff] = useState('easy');
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const [selected, setSelected] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [lst, setLst] = useState(6);
  const [cam, setCam] = useState({ az: 0, alt: 25 });
  const [hoverId, setHoverId] = useState(null);
  const [labels, setLabels] = useState([]);
  const [viewTick, setViewTick] = useState(0);
  const [toast, setToast] = useState(null);
  const [showHint, setShowHint] = useState(false);

  const diffConfig = DIFFICULTIES[diff];
  const shower = queue[idx] || null;
  const showNames = diffConfig.showNames;

  // ====== صحنه ======
  const handleClickRef = useRef(() => {});
  useEffect(() => {
    if (!containerRef.current) return;
    sceneRef.current = createMeteorScene(containerRef.current, {
      onConstellationClick: (id) => handleClickRef.current(id),
      onHover: (id) => setHoverId(id),
      onCameraChange: (c) => { setCam(c); setViewTick(t => t + 1); }
    });
    window.__meteorScene = sceneRef.current;
    return () => {
      if (sceneRef.current) sceneRef.current.dispose();
      sceneRef.current = null;
      delete window.__meteorScene;
    };
  }, []);

  const handleConstellationClick = useCallback((id) => {
    if (phase !== 'playing' || answered) return;
    sounds.click();
    setSelected(id);
    if (sceneRef.current) sceneRef.current.setSelected(id);
  }, [phase, answered]);
  useEffect(() => { handleClickRef.current = handleConstellationClick; }, [handleConstellationClick]);

  // ====== برچسب‌ها و وضعیت افق ======
  useEffect(() => {
    if (!sceneRef.current) return;
    const screens = sceneRef.current.getConstellationScreens();
    setLabels(screens);
    if (shower) {
      const target = screens.find(s => s.id === shower.const);
      setShowHint(target ? target.altDeg < 0 : false);
    }
  }, [viewTick, lst, phase, shower, idx]);

  // ====== شروع بازی ======
  const startGame = useCallback((difficulty) => {
    sounds.click();
    const cfg = DIFFICULTIES[difficulty];
    setQueue(shuffle(cfg.targets).map(id => SHOWERS.find(s => s.id === id)));
    setIdx(0);
    setScore(0);
    setRight(0);
    setWrong(0);
    setFirstTry(0);
    setSelected(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempted(false);
    setSkipped(false);
    setPhase('playing');
    if (sceneRef.current) {
      sceneRef.current.setSelected(null);
      sceneRef.current.setAnswerState(null);
      sceneRef.current.hideRadiant();
    }
  }, []);

  // ====== ثبت پاسخ ======
  const submit = useCallback(() => {
    if (!shower || !selected || answered) return;
    const correct = selected === shower.const;
    setAnswered(true);
    if (sceneRef.current) sceneRef.current.setAnswerState(shower.const);
    if (correct) {
      const points = attempted ? 5 : 10;
      setScore(s => s + points);
      setRight(r => r + 1);
      if (!attempted) setFirstTry(f => f + 1);
      setAnsweredCorrect(true);
      sounds.correct();
      if (sceneRef.current) sceneRef.current.showRadiant(shower.ra, shower.dec);
    } else {
      sounds.wrong();
      setWrong(w => w + 1);
      setAnsweredCorrect(false);
      showToast('پاسخ اشتباه است؛ پاسخ صحیح با رنگ سبز مشخص شد', 'error');
    }
  }, [shower, selected, answered, attempted]);

  // ====== رد کردن ======
  const skip = useCallback(() => {
    if (!shower) return;
    sounds.whoosh();
    setAnswered(true);
    setAnsweredCorrect(false);
    setSkipped(true);
    if (sceneRef.current) sceneRef.current.setAnswerState(shower.const);
  }, [shower]);

  // ====== مرحله بعد ======
  const nextRound = useCallback(() => {
    sounds.click();
    if (idx + 1 >= queue.length) {
      setPhase('end');
      return;
    }
    setIdx(i => i + 1);
    setSelected(null);
    setAnswered(false);
    setAnsweredCorrect(false);
    setAttempted(false);
    setSkipped(false);
    setShowHint(false);
    if (sceneRef.current) {
      sceneRef.current.setSelected(null);
      sceneRef.current.setAnswerState(null);
      sceneRef.current.hideRadiant();
    }
  }, [idx, queue.length]);

  // ====== Toast ======
  const showToast = useCallback((message, type = 'info', dur = 2200) => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast(null), dur);
  }, []);

  // ====== زمان آسمانی ======
  const handleLst = useCallback((v) => {
    setLst(v);
    if (sceneRef.current) sceneRef.current.setLST(v);
  }, []);

  const correctConst = shower ? CONSTELLATIONS[shower.const] : null;

  return (
    <div className="app-root meteor-root">
      <div className="top-bar">
        <div className="app-title">
          <span className="title-star" aria-hidden="true"></span>
          <span>شکارچی کانون بارش‌های شهابی</span>
        </div>
        <div className="controls-row">
          {onExit && (
            <button className="ctrl-btn" onClick={onExit} title="بازگشت به صفحه بازی‌ها">
              <Icon name="home" size={13} />
              <span>خانه</span>
            </button>
          )}
          <span className="chip-stat gold">امتیاز: <b>{fa(score)}</b></span>
          <span className="chip-stat ok">درست: <b>{fa(right)}</b></span>
          <span className="chip-stat bad">غلط: <b>{fa(wrong)}</b></span>
          <span className="chip-stat">مرحله: <b>{phase === 'playing' ? `${fa(idx + 1)}/${fa(queue.length)}` : '—'}</b></span>
          <span className="chip-stat">سطح: <b>{diffConfig.name}</b></span>
        </div>
      </div>

      <div className="scene-container meteor-container" ref={containerRef}>
        <div className="scene-overlay">
          {/* نام صورت‌های فلکی */}
          {showNames && phase === 'playing' && labels.map(l => {
            if (!l.visible || l.altDeg < -5) return null;
            const c = CONSTELLATIONS[l.id];
            const isSel = l.id === selected;
            const isCorrect = shower && answered && l.id === shower.const;
            return (
              <div
                key={l.id}
                className="const-label"
                style={{
                  left: l.x,
                  top: l.y,
                  color: isCorrect ? '#3ddc97' : (isSel ? '#ffd166' : 'rgba(180,205,255,0.85)')
                }}
              >
                {c.fa}
              </div>
            );
          })}

          {/* برچسب کانون */}
          {answered && answeredCorrect && shower && (
            <div className="radiant-label">کانون بارش {shower.fa}</div>
          )}
        </div>

        {/* دخترک رصدگر */}
        <GirlSilhouette pointing={!!selected || (answered && answeredCorrect)} />

        {/* کارت وظیفه */}
        {phase === 'playing' && shower && (
          <div className="m-task">
            <div className="m-task-sub">
              <Icon name="target" size={13} />
              دخترک به آسمان نگاه می‌کند؛ کانون این بارش کجاست؟
            </div>
            <div className="m-task-name">
              {shower.fa}
              <small>{shower.en}</small>
            </div>
            {showHint && !answered && (
              <div className="m-task-hint">
                <Icon name="mountain" size={13} />
                این صورت فلکی الان زیر افق است؛ با نوار زمان، شب را جلو ببرید
              </div>
            )}
          </div>
        )}

        {/* پنل زمان */}
        <div className="m-panel m-time">
          <Icon name="clock" size={15} />
          <span className="lbl">ساعت آسمانی</span>
          <input
            type="range" min="0" max="24" step="0.1" value={lst}
            onChange={(e) => handleLst(parseFloat(e.target.value))}
            aria-label="ساعت آسمانی"
          />
          <span className="val">{fa(String(Math.floor(lst)).padStart(2, '0'))}:{fa(String(Math.floor((lst % 1) * 60)).padStart(2, '0'))}</span>
        </div>

        {/* قطب‌نما */}
        <div className="m-panel m-compass">
          <Icon name="compass" size={16} />
          <div>
            <div className="dir">{directionName(cam.az)}</div>
            <div className="sub">{fa(Math.round(cam.az))}°</div>
          </div>
        </div>

        {/* جعبه آموزش */}
        {phase === 'playing' && answered && correctConst && (
          <div className="m-learn">
            <div className="lbl"><Icon name="info" size={12} /> درباره این بارش</div>
            <div className="cname">
              {correctConst.fa}
              <span>{correctConst.en}</span>
            </div>
            <p>{shower.info}</p>
          </div>
        )}

        {/* راهنمای کنترل */}
        {phase === 'playing' && (
          <div className="m-hint-bar">
            <Icon name="compass" size={13} />
            <span>کشیدن: گشتن روی آسمان</span>
            <span className="sep"></span>
            <Icon name="clock" size={13} />
            <span>نوار زمان: چرخش آسمان</span>
          </div>
        )}

        {/* اکشن‌ها */}
        {phase === 'playing' && (
          <div className="m-actions">
            {!answered ? (
              <>
                <button className="ctrl-btn primary" disabled={!selected} onClick={submit}>
                  <Icon name="check" size={14} />
                  <span>ثبت پاسخ</span>
                </button>
                <button className="ctrl-btn" onClick={skip}>
                  <Icon name="skip" size={14} />
                  <span>رد کردن</span>
                </button>
              </>
            ) : (
              <button className="ctrl-btn primary" onClick={nextRound}>
                <span>{idx + 1 >= queue.length ? 'پایان بازی' : 'مرحله بعد'}</span>
                <Icon name="chevronLeft" size={14} />
              </button>
            )}
          </div>
        )}

        {/* کنترل‌های نما */}
        {phase === 'playing' && (
          <div className="m-controls">
            <button onClick={() => sceneRef.current && sceneRef.current.zoomIn()} title="بزرگ‌نمایی">
              <Icon name="zoomIn" size={17} />
            </button>
            <button onClick={() => sceneRef.current && sceneRef.current.zoomOut()} title="کوچک‌نمایی">
              <Icon name="zoomOut" size={17} />
            </button>
            <button onClick={() => sceneRef.current && sceneRef.current.resetView()} title="بازنشانی نما">
              <Icon name="target" size={17} />
            </button>
            <button onClick={() => sceneRef.current && sceneRef.current.gotoNorth()} title="رفتن به شمال">
              <Icon name="north" size={17} />
            </button>
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}

      {/* صفحه شروع */}
      {phase === 'start' && (
        <div className="modal-overlay m-overlay">
          <div className="modal-card m-start-card">
            <h2 className="m-start-title">
              <Icon name="sparkle" size={24} />
              شکارچی کانون بارش‌های شهابی
            </h2>
            <p>
              دخترکی روی زمین ایستاده و به آسمان شب نگاه می‌کند. با
              <strong> گشتن روی افق</strong> (کشیدن ماوس یا انگشت) و
              <strong> جلو بردن زمان شب</strong> (نوار ساعت آسمانی)،
              صورت فلکی‌ای را پیدا کن که کانون بارش شهابی در آن قرار دارد.
            </p>
            <p className="m-diff-lbl">سطح دشواری را انتخاب کن:</p>
            <div className="diff-row">
              {Object.values(DIFFICULTIES).map(d => (
                <button
                  key={d.id}
                  className={`diff ${diff === d.id ? 'sel' : ''}`}
                  onClick={() => { sounds.click(); setDiff(d.id); }}
                >
                  <div className="dname">{d.name}</div>
                  <div className="ddesc">{d.desc}</div>
                </button>
              ))}
            </div>
            <button className="modal-close" onClick={() => startGame(diff)}>
              شروع بازی
            </button>
            {onExit && (
              <button className="ctrl-btn m-back-btn" onClick={onExit}>
                <Icon name="home" size={13} />
                <span>بازگشت به صفحه بازی‌ها</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* صفحه پایان */}
      {phase === 'end' && (
        <div className="modal-overlay m-overlay">
          <div className="modal-card m-start-card">
            <h2 className="m-start-title">
              <Icon name="trophy" size={24} />
              پایان بازی
            </h2>
            <p className="m-evaluate">
              {firstTry / Math.max(1, queue.length) >= 0.9 ? 'عالی بود! تو یک شکارچی واقعی کانون بارش‌هایی.' :
                firstTry / Math.max(1, queue.length) >= 0.7 ? 'آفرین! عملکرد خوبی داشتی.' :
                firstTry / Math.max(1, queue.length) >= 0.5 ? 'خوب بود؛ با کمی تمرین بهتر می‌شوی.' :
                'اشکالی ندارد؛ دوباره تلاش کن و آسمان را بهتر بشناس.'}
            </p>
            <div className="final-stats">
              <div className="fs"><div className="n">{fa(score)}</div><div className="l">امتیاز کل</div></div>
              <div className="fs"><div className="n">{fa(Math.round((firstTry / Math.max(1, queue.length)) * 100))}٪</div><div className="l">درصد پاسخ صحیح</div></div>
              <div className="fs"><div className="n">{fa(firstTry)}</div><div className="l">صحیح در تلاش اول</div></div>
              <div className="fs"><div className="n">{fa(wrong)}</div><div className="l">پاسخ اشتباه</div></div>
            </div>
            <button className="modal-close" onClick={() => startGame(diff)}>بازی دوباره</button>
            {onExit && (
              <button className="ctrl-btn m-back-btn" onClick={onExit}>
                <Icon name="home" size={13} />
                <span>بازگشت به صفحه بازی‌ها</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function GirlSilhouette({ pointing }) {
  return (
    <div className={`m-girl ${pointing ? 'pointing' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 130 150" width="120" height="138">
        <g fill="#040812">
          <path d="M55 62 L53 104 L48 104 L50 62 Z" />
          <path d="M63 62 L66 104 L71 104 L68 62 Z" />
          <path d="M49 66 Q39 46 46 28 L72 28 Q79 46 69 66 Z" />
          <circle cx="59" cy="17" r="10" />
          <path d="M48 15 Q40 8 42 24 Q46 34 50 26 Z" />
          <path d="M70 15 Q78 8 76 24 Q72 34 68 26 Z" />
          <path className="m-girl-arm" d="M70 36 L92 20" stroke="#040812" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <circle className="m-girl-hand" cx="94" cy="19" r="3.2" />
          <path d="M50 38 L42 52" stroke="#040812" strokeWidth="5" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    </div>
  );
}
