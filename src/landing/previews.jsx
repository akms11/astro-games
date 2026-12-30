import React from 'react';
import { toFa } from '../utils/format.js';
import { epicyclePosition } from '../games/geocentric/geocentricData.js';

/* ---------- نشان برند: نشان تخت مداری (خورشید + یک بیضی مدار) ---------- */

export function BrandMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(-24 16 16)" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="4.25" fill="currentColor" />
      <circle cx="27.2" cy="10.4" r="1.5" fill="currentColor" />
    </svg>
  );
}

/* ---------- پیش‌نمایش ۱: دایرةالبروج ---------- */

export function ZodiacPreview() {
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return { x: 180 + Math.cos(a) * 160, y: 92 + Math.sin(a) * 66, cardinal: i % 3 === 0 };
  });
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="zp-sun" cx="42%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#ff9436" />
        </radialGradient>
        <radialGradient id="zp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,190,90,.55)" />
          <stop offset="100%" stopColor="rgba(255,190,90,0)" />
        </radialGradient>
        <linearGradient id="zp-const" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6fd6ff" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <circle cx="180" cy="92" r="86" fill="url(#zp-glow)" />
      <ellipse cx="180" cy="92" rx="160" ry="66" fill="none" stroke="rgba(255,209,102,.34)" strokeWidth="1.2" />
      <ellipse cx="180" cy="92" rx="160" ry="66" fill="none" stroke="rgba(255,209,102,.25)" strokeWidth="5" strokeDasharray="1 12" className="zp-ticks" />
      <ellipse cx="180" cy="92" rx="120" ry="44" fill="none" stroke="rgba(111,214,255,.55)" strokeWidth="1.4" />
      <ellipse cx="180" cy="92" rx="76" ry="26" fill="none" stroke="rgba(150,178,255,.2)" strokeWidth="1" strokeDasharray="4 5" />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.cardinal ? 3.2 : 2} fill={d.cardinal ? '#ffd166' : 'rgba(200,215,255,.6)'} className={d.cardinal ? 'pv-tw' : ''} style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* صورت فلکی روی حلقه */}
      <g className="zp-const">
        <polyline points="64,40 84,50 102,42 118,56 136,50" fill="none" stroke="url(#zp-const)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {[[64, 40], [84, 50], [102, 42], [118, 56], [136, 50]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.8" fill="#fff" />
        ))}
      </g>
      <g className="zp-const zp-const--2">
        <polyline points="252,128 268,136 284,128 300,140" fill="none" stroke="#ffd166" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {[[252, 128], [268, 136], [284, 128], [300, 140]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.6" fill="#fff" />
        ))}
      </g>
      <circle cx="180" cy="92" r="19" fill="url(#zp-sun)" className="pv-pulse" />
      <circle cx="180" cy="92" r="29" fill="rgba(255,209,102,.16)" className="pv-pulse-slow" />
      {/* زمین روی مدار */}
      <g className="zp-earth">
        <circle r="11" fill="rgba(111,214,255,.22)" />
        <circle r="5.5" fill="#6fd6ff" />
        <circle cx="-1.6" cy="-1.6" r="1.8" fill="#e9f8ff" />
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش ۲: بارش شهابی ---------- */

export function MeteorPreview() {
  const stars = [
    [24, 22, 1.3], [58, 44, 1], [96, 18, 1.5], [132, 36, 0.9], [168, 20, 1.1], [312, 28, 1.2], [336, 62, 1],
    [286, 14, 0.9], [44, 82, 0.9], [20, 58, 1.1], [118, 70, 0.8], [206, 30, 0.8], [340, 108, 0.8],
  ];
  const meteors = [
    { x1: 232, y1: 70, x2: 300, y2: 130, dx: 70, dy: 62, delay: 0, dur: 2.6 },
    { x1: 216, y1: 62, x2: 144, y2: 128, dx: -74, dy: 66, delay: 0.8, dur: 3.1 },
    { x1: 240, y1: 56, x2: 326, y2: 84, dx: 88, dy: 28, delay: 1.5, dur: 2.9 },
    { x1: 208, y1: 74, x2: 174, y2: 152, dx: -36, dy: 80, delay: 2.1, dur: 3.3 },
  ];
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="mp-rad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,228,150,.95)" />
          <stop offset="36%" stopColor="rgba(255,196,84,.4)" />
          <stop offset="100%" stopColor="rgba(255,196,84,0)" />
        </radialGradient>
        <linearGradient id="mp-streak" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,236,180,0)" />
          <stop offset="100%" stopColor="#fff3cf" />
        </linearGradient>
        <linearGradient id="mp-mount" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d1a36" />
          <stop offset="100%" stopColor="#040812" />
        </linearGradient>
      </defs>
      {stars.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dbe8ff" className="pv-tw" style={{ animationDelay: `${(i * 0.37) % 2}s` }} />
      ))}
      {/* صورت فلکی */}
      <g opacity="0.85">
        <polyline points="270,96 288,84 306,96 322,86 338,98" fill="none" stroke="#6f9dff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        {[[270, 96], [288, 84], [306, 96], [322, 86], [338, 98]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.2" fill="#fff" />
        ))}
      </g>
      {/* کانون */}
      <circle cx="224" cy="64" r="40" fill="url(#mp-rad)" />
      <circle cx="224" cy="64" r="20" fill="none" stroke="rgba(255,215,130,.55)" strokeWidth="1" className="mp-ring" />
      <circle cx="224" cy="64" r="4.5" fill="#ffe29a" />
      {meteors.map((m, i) => (
        <g key={i} className="mp-meteor" style={{ '--dx': `${m.dx}px`, '--dy': `${m.dy}px`, animationDelay: `${m.delay}s`, animationDuration: `${m.dur}s` }}>
          <line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} stroke="url(#mp-streak)" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx={m.x2} cy={m.y2} r="2.6" fill="#fff" />
        </g>
      ))}
      {/* کوه‌ها */}
      <path d="M0 158 Q 46 132 96 152 Q 140 168 188 148 Q 238 128 286 150 Q 326 166 360 148 L360 184 L0 184 Z" fill="url(#mp-mount)" />
      <path d="M0 158 Q 46 132 96 152 Q 140 168 188 148 Q 238 128 286 150 Q 326 166 360 148" fill="none" stroke="rgba(111,214,255,.55)" strokeWidth="1.4" />
      <path d="M0 172 Q 60 156 120 168 Q 200 180 262 164 Q 316 154 360 168 L360 184 L0 184 Z" fill="#02050c" />
    </svg>
  );
}

/* ---------- پیش‌نمایش ۳: منظومه شمسی ---------- */

export function SolarPreview() {
  const planets = [
    { rx: 62, ry: 24, angle: 0.35, r: 3.2, color: '#c9c2b8' },
    { rx: 92, ry: 36, angle: 0.62, r: 4.6, color: '#f0d695' },
    { rx: 124, ry: 48, angle: 0.18, r: 5, color: '#6fd6ff' },
    { rx: 154, ry: 60, angle: 0.82, r: 3.8, color: '#ff8a5c' },
    { rx: 190, ry: 74, angle: 0.55, r: 11, color: '#e0b98a' },
    { rx: 232, ry: 90, angle: 0.3, r: 8.5, color: '#e8d3a0', ring: true },
  ];
  const cx = 42;
  const cy = 96;
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="sp-sun" cx="42%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#fff8d4" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#ff8e36" />
        </radialGradient>
        <radialGradient id="sp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,180,80,.6)" />
          <stop offset="100%" stopColor="rgba(255,180,80,0)" />
        </radialGradient>
        <radialGradient id="sp-jup" cx="35%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#f3dcb6" />
          <stop offset="55%" stopColor="#c99a6a" />
          <stop offset="100%" stopColor="#7d5238" />
        </radialGradient>
      </defs>
      {/* مدارها */}
      {planets.map((p, i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={p.rx} ry={p.ry} fill="none" stroke="rgba(140,175,255,.26)" strokeWidth="1" strokeDasharray={i % 2 ? '3 5' : undefined} className={i % 2 ? 'sp-orbit' : ''} />
      ))}
      {/* کمربند سیارک‌ها */}
      {Array.from({ length: 16 }).map((_, i) => {
        const a = (i / 16) * Math.PI * 2 + 0.3;
        return <circle key={i} cx={cx + Math.cos(a) * 172} cy={cy + Math.sin(a) * 67} r="1.1" fill="rgba(190,200,230,.55)" />;
      })}
      <circle cx={cx} cy={cy} r="42" fill="url(#sp-glow)" />
      <circle cx={cx} cy={cy} r="19" fill="url(#sp-sun)" className="pv-pulse" />
      {planets.map((p, i) => {
        const x = cx + Math.cos(p.angle) * p.rx;
        const y = cy + Math.sin(p.angle) * p.ry;
        return (
          <g key={i} className="sp-planet" style={{ animationDelay: `${i * 0.5}s` }}>
            {p.ring && <ellipse cx={x} cy={y} rx={p.r * 1.9} ry={p.r * 0.62} fill="none" stroke="rgba(240,222,184,.8)" strokeWidth="1.8" transform={`rotate(-18 ${x} ${y})`} />}
            <circle cx={x} cy={y} r={p.r + 4} fill={p.color} opacity="0.14" />
            <circle cx={x} cy={y} r={p.r} fill={i === 4 ? 'url(#sp-jup)' : p.color} />
            <circle cx={x - p.r * 0.3} cy={y - p.r * 0.3} r={p.r * 0.32} fill="rgba(255,255,255,.45)" />
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- پیش‌نمایش ۴: فازهای ماه ---------- */

export function MoonPreview() {
  const slots = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return { x: 170 + Math.cos(a) * 112, y: 96 + Math.sin(a) * 46 };
  });
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="np-earth" cx="36%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#8fdcff" />
          <stop offset="45%" stopColor="#2f7fd0" />
          <stop offset="100%" stopColor="#0c2a5e" />
        </radialGradient>
        <radialGradient id="np-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff3c0" />
          <stop offset="45%" stopColor="rgba(255,196,84,.75)" />
          <stop offset="100%" stopColor="rgba(255,170,60,0)" />
        </radialGradient>
        <radialGradient id="np-moon" cx="35%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#fbfaf5" />
          <stop offset="65%" stopColor="#c9c7c2" />
          <stop offset="100%" stopColor="#8d8b88" />
        </radialGradient>
      </defs>
      {/* خورشید در سمت چپ */}
      <circle cx="-6" cy="96" r="78" fill="url(#np-sun)" />
      <g stroke="rgba(255,215,130,.28)" strokeWidth="1.4" strokeLinecap="round">
        <line x1="14" y1="72" x2="34" y2="76" />
        <line x1="12" y1="116" x2="34" y2="114" />
        <line x1="20" y1="94" x2="40" y2="94" />
      </g>
      {/* مدار ماه */}
      <ellipse cx="170" cy="96" rx="112" ry="46" fill="none" stroke="rgba(150,178,255,.34)" strokeWidth="1.2" strokeDasharray="4 5" />
      {slots.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r="2" fill="rgba(190,210,255,.45)" />
      ))}
      {/* زمین */}
      <circle cx="170" cy="96" r="34" fill="rgba(90,170,255,.16)" />
      <circle cx="170" cy="96" r="26" fill="url(#np-earth)" />
      <path d="M158 84 q8 -7 15 0 q7 6 -2 11 q-10 3 -13 -11z" fill="rgba(95,200,130,.65)" />
      <path d="M178 102 q8 -3 9 5 q-1 8 -9 3z" fill="rgba(95,200,130,.55)" />
      <circle cx="170" cy="96" r="26" fill="none" stroke="rgba(150,220,255,.55)" strokeWidth="1.4" />
      {/* ماه روی مدار */}
      <g className="np-moon">
        <circle r="14" fill="rgba(230,230,220,.12)" />
        <circle r="8" fill="url(#np-moon)" />
        <path d="M0 -8 A 8 8 0 0 0 0 8 A 4.4 8 0 0 1 0 -8Z" fill="rgba(8,12,28,.72)" />
      </g>
      {/* نوار فازها */}
      <g transform="translate(272 150)">
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${i * 17} 0)`}>
            <circle r="6" fill="#cfcdc8" />
            <path
              d={
                i === 0
                  ? 'M0 -6 A 6 6 0 0 0 0 6 A 2.2 6 0 0 1 0 -6Z'
                  : i === 1
                    ? 'M0 -6 A 6 6 0 0 0 0 6 L 0 -6Z'
                    : i === 2
                      ? 'M0 -6 A 6 6 0 0 0 0 6 A 6 6 0 0 0 0 -6Z'
                      : i === 3
                        ? 'M0 -6 A 6 6 0 0 1 0 6 A 2.2 6 0 0 0 0 -6Z'
                        : ''
              }
              fill="rgba(8,12,28,.74)"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش ۵: خط‌نگار آسمان ---------- */

export function ConstellationPreview() {
  const pts = [[70, 116], [96, 92], [128, 96], [150, 70], [182, 78], [196, 52], [232, 60], [254, 92], [284, 84]];
  const lines = '70,116 96,92 128,96 150,70 182,78 196,52 232,60 254,92 284,84';
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="cp-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6fd6ff" />
          <stop offset="55%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#a78bfa" />
        </linearGradient>
        <radialGradient id="cp-star" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,.9)" />
          <stop offset="40%" stopColor="rgba(170,210,255,.35)" />
          <stop offset="100%" stopColor="rgba(170,210,255,0)" />
        </radialGradient>
      </defs>
      {[[36, 40], [318, 34], [332, 146], [46, 152], [240, 140], [116, 34], [280, 26], [22, 92]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 1.4 : 2} fill="rgba(190,210,255,.6)" className="pv-tw" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
      <polyline points={lines} fill="none" stroke="rgba(150,178,255,.2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4 6" />
      <polyline points={lines} fill="none" stroke="url(#cp-line)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="cp-draw" />
      {pts.map(([x, y], i) => (
        <g key={i} className="cp-star" style={{ animationDelay: `${i * 0.12}s` }}>
          <circle cx={x} cy={y} r="13" fill="url(#cp-star)" />
          <circle cx={x} cy={y} r={i % 3 === 0 ? 3.4 : 2.6} fill="#fff" />
        </g>
      ))}
      <g className="cp-rubber">
        <line x1="284" y1="84" x2="322" y2="58" stroke="#ffd166" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />
        <circle cx="322" cy="58" r="4" fill="none" stroke="#ffd166" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

/* ---------- هنر اصلی هیرو: اوریِری زنده ---------- */

const HERO_ORBITS = [
  { rx: 212, ry: 86, dur: 30, planet: 'm1', r: 6, color: '#ff8a5c', delay: -2 },
  { rx: 168, ry: 68, dur: 21, planet: 'm2', r: 11, color: '#e0b98a', delay: -12 },
  { rx: 126, ry: 51, dur: 14, planet: 'm3', r: 6.5, color: '#6fd6ff', delay: -5 },
  { rx: 84, ry: 34, dur: 9, planet: 'm4', r: 4, color: '#f0d695', delay: -3 },
];

export function HeroOrrery() {
  const cx = 260;
  const cy = 252;
  const zodiacDots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(a) * 236,
      y: cy + Math.sin(a) * 104,
      cardinal: i % 3 === 0,
      color: ['#5fe3a8', '#ffc14d', '#ff8a5c', '#7fd4ff'][Math.floor(i / 3) % 4],
    };
  });
  return (
    <div className="hero-orrery" aria-hidden="true">
      <svg className="hero-orrery__svg" viewBox="0 0 520 520">
        <defs>
          <radialGradient id="ho-sun" cx="40%" cy="36%" r="68%">
            <stop offset="0%" stopColor="#fffbe6" />
            <stop offset="38%" stopColor="#ffd166" />
            <stop offset="78%" stopColor="#ff9a3c" />
            <stop offset="100%" stopColor="#e86a1e" />
          </radialGradient>
          <radialGradient id="ho-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,196,96,.62)" />
            <stop offset="42%" stopColor="rgba(255,160,70,.2)" />
            <stop offset="100%" stopColor="rgba(255,160,70,0)" />
          </radialGradient>
          <linearGradient id="ho-orbit" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(111,214,255,.1)" />
            <stop offset="50%" stopColor="rgba(111,214,255,.62)" />
            <stop offset="100%" stopColor="rgba(167,139,250,.14)" />
          </linearGradient>
          <radialGradient id="ho-planet-j" cx="35%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#fbe7c2" />
            <stop offset="55%" stopColor="#cf9d6c" />
            <stop offset="100%" stopColor="#7c4f36" />
          </radialGradient>
          <radialGradient id="ho-planet-b" cx="35%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#b8ecff" />
            <stop offset="60%" stopColor="#3f9be0" />
            <stop offset="100%" stopColor="#174a86" />
          </radialGradient>
          <filter id="ho-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>

        {/* ستاره‌های تزئینی */}
        {[[64, 88, 1.6], [432, 76, 1.4], [456, 388, 1.7], [86, 420, 1.3], [388, 36, 1.1], [40, 240, 1.2], [486, 220, 1.2], [140, 470, 1.1]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#dfeaff"  />
        ))}

        {/* حلقه دایرةالبروج */}
        <ellipse cx={cx} cy={cy} rx="236" ry="104" fill="none" stroke="rgba(255,209,102,.3)" strokeWidth="1.2" />
        <ellipse cx={cx} cy={cy} rx="236" ry="104" fill="none" stroke="rgba(255,209,102,.35)" strokeWidth="1.4" strokeDasharray="2 14"  />
        {zodiacDots.map((d, i) => (
          <g key={i}>
            {d.cardinal && <circle cx={d.x} cy={d.y} r="9" fill={d.color} opacity="0.18" />}
            <circle cx={d.x} cy={d.y} r={d.cardinal ? 4.4 : 2.6} fill={d.cardinal ? d.color : 'rgba(210,222,255,.65)'} />
          </g>
        ))}

        {/* مدارها */}
        {HERO_ORBITS.map((o, i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={o.rx} ry={o.ry} fill="none" stroke="url(#ho-orbit)" strokeWidth={i === 1 ? 1.6 : 1.1} opacity={0.85 - i * 0.1} />
        ))}
        <ellipse cx={cx} cy={cy} rx="44" ry="18" fill="none" stroke="rgba(255,209,102,.35)" strokeWidth="1" strokeDasharray="3 4" />

        {/* خورشید */}
        <circle cx={cx} cy={cy} r="150" fill="url(#ho-glow)" />
        <circle cx={cx} cy={cy} r="52" fill="rgba(255,190,90,.45)" filter="url(#ho-blur)"  />
        <circle cx={cx} cy={cy} r="40" fill="url(#ho-sun)"  />
        <ellipse cx={cx - 10} cy={cy - 12} rx="13" ry="8" fill="rgba(255,255,255,.35)" transform={`rotate(-28 ${cx - 10} ${cy - 12})`} />

        {/* سیارات روی مدار */}
        <g className="ho-planet ho-p1">
          <circle r="14" fill="rgba(255,138,92,.2)" />
          <circle r="6" fill="#ff8a5c" />
          <circle cx="-2" cy="-2" r="2" fill="rgba(255,255,255,.5)" />
        </g>
        <g className="ho-planet ho-p2">
          <ellipse rx="21" ry="6.5" fill="none" stroke="rgba(240,222,184,.82)" strokeWidth="2.4" transform="rotate(-16)" />
          <circle r="17" fill="rgba(232,200,140,.16)" />
          <circle r="10.5" fill="url(#ho-planet-j)" />
          <ellipse rx="3.4" ry="1.5" fill="rgba(190,90,60,.6)" transform="translate(2 3)" />
        </g>
        <g className="ho-planet ho-p3">
          <circle r="14" fill="rgba(111,214,255,.22)" />
          <circle r="6.5" fill="url(#ho-planet-b)" />
          <path d="M-2 -4 q4 -2 5 2 q-1 3 -5 1z" fill="rgba(110,210,140,.8)" />
        </g>
        <g className="ho-planet ho-p4">
          <circle r="10" fill="rgba(240,214,150,.25)" />
          <circle r="4" fill="#f0d695" />
        </g>

        {/* صورت‌های فلکی تزئینی */}
        <g>
          <polyline points="70,150 96,168 124,158 146,180" fill="none" stroke="rgba(111,214,255,.75)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {[[70, 150], [96, 168], [124, 158], [146, 180]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="#fff" />
          ))}
        </g>
        <g>
          <polyline points="392,340 416,356 404,384 436,398 452,374" fill="none" stroke="rgba(255,209,102,.8)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {[[392, 340], [416, 356], [404, 384], [436, 398], [452, 374]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="#fff" />
          ))}
        </g>
      </svg>
    </div>
  );
}

export function faCount(n) {
  return toFa(n);
}

/* ---------- پیش‌نمایش ۶: ماه‌نورد ---------- */

export function RoverPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="rp-sky" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor="#2a5596" />
          <stop offset="48%" stopColor="#13254c" />
          <stop offset="100%" stopColor="#050818" />
        </linearGradient>
        <radialGradient id="rp-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="rgba(255,170,70,0)" />
        </radialGradient>
        <radialGradient id="rp-earth" cx="38%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#bfe9ff" />
          <stop offset="50%" stopColor="#3f8fe0" />
          <stop offset="100%" stopColor="#12386e" />
        </radialGradient>
        <linearGradient id="rp-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5b6070" />
          <stop offset="100%" stopColor="#191d29" />
        </linearGradient>
        <linearGradient id="rp-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="rgba(111,214,255,.85)" />
          <stop offset="100%" stopColor="rgba(111,214,255,0)" />
        </linearGradient>
      </defs>
      <rect width="360" height="184" fill="url(#rp-sky)" />
      {/* خورشید و زمین */}
      <circle cx="38" cy="42" r="34" fill="url(#rp-sun)" className="pv-pulse-slow" />
      <circle cx="38" cy="42" r="9" fill="#fff3c4" />
      <circle cx="302" cy="36" r="11" fill="url(#rp-earth)" />
      <circle cx="302" cy="36" r="15" fill="none" stroke="rgba(111,214,255,.3)" strokeWidth="1.5" />
      {/* ستاره‌های نیمهٔ شب */}
      {[[256, 22, 1.4], [332, 60, 1.2], [278, 70, 1], [342, 28, 1.3], [236, 54, 0.9], [318, 84, 1]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dbe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}
      {/* افق و تپه‌های ماه */}
      <path d="M0 128 Q 46 108 96 124 Q 150 142 204 118 Q 262 98 314 122 Q 340 132 360 120 L360 184 L0 184 Z" fill="url(#rp-ground)" />
      <path d="M0 128 Q 46 108 96 124 Q 150 142 204 118 Q 262 98 314 122 Q 340 132 360 120" fill="none" stroke="rgba(200,220,255,.35)" strokeWidth="1.4" />
      <path d="M0 152 Q 70 140 132 150 Q 220 164 300 146 Q 334 140 360 148 L360 184 L0 184 Z" fill="#12151f" />
      {/* پرتوهای کریستال */}
      {[[84, 124], [250, 112], [322, 122]].map(([x, y], i) => (
        <g key={i} className="rp-beam" style={{ animationDelay: `${i * 0.5}s` }}>
          <rect x={x - 2.4} y={y - 56} width="4.8" height="56" fill="url(#rp-beam)" opacity="0.75" />
          <circle cx={x} cy={y} r="7" fill="rgba(111,214,255,.28)" />
          <circle cx={x} cy={y} r="3" fill="#bff2ff" />
        </g>
      ))}
      {/* ماه‌نورد */}
      <g transform="translate(128 126) scale(1.28)">
        <ellipse cx="42" cy="34" rx="54" ry="7" fill="rgba(0,0,0,.4)" />
        <path d="M78 16 L128 26 L128 40 L78 26 Z" fill="rgba(255,236,170,.16)" />
        <rect x="8" y="8" width="66" height="13" rx="4" fill="#e8ecf4" />
        <rect x="18" y="0" width="38" height="10" rx="3" fill="#cfd6e2" />
        <rect x="22" y="-6" width="28" height="6" rx="2" fill="#1a2a5c" />
        <rect x="44" y="-22" width="3" height="18" fill="#1a2130" />
        <circle cx="45.5" cy="-24" r="4" fill="#cfd6e2" />
        <circle cx="46" cy="-33" r="2.6" fill="#ff9a3c" className="pv-pulse" />
        {[14, 34, 54, 70].map((x, i) => (
          <g key={i}>
            <circle cx={x} cy="26" r="10" fill="#0d1119" stroke="#3a4356" strokeWidth="2.4" />
            <circle cx={x} cy="26" r="3.6" fill="#b9c2d0" />
          </g>
        ))}
        <circle cx="12" cy="15" r="3" fill="#fff3c4" />
        <circle cx="70" cy="15" r="3" fill="#fff3c4" />
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش ۷: بال‌های کیوان ---------- */

export function SaturnPreview() {
  const gates = [
    { x: 148, y: 104, r: 23 },
    { x: 212, y: 86, r: 15 },
    { x: 254, y: 76, r: 10 },
    { x: 284, y: 70, r: 6.5 },
  ];
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="stp-bg" cx="60%" cy="30%" r="85%">
          <stop offset="0%" stopColor="#101c48" />
          <stop offset="60%" stopColor="#070d26" />
          <stop offset="100%" stopColor="#03050f" />
        </radialGradient>
        <linearGradient id="stp-planet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2e2b8" />
          <stop offset="45%" stopColor="#d9b97c" />
          <stop offset="100%" stopColor="#8f6c40" />
        </linearGradient>
        <linearGradient id="stp-ring" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(240,222,184,.25)" />
          <stop offset="50%" stopColor="rgba(246,230,196,.9)" />
          <stop offset="100%" stopColor="rgba(200,170,120,.35)" />
        </linearGradient>
        <radialGradient id="stp-orb" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6d0" />
          <stop offset="55%" stopColor="#ffc14d" />
          <stop offset="100%" stopColor="rgba(255,180,60,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#stp-bg)" />
      {[[30, 30, 1.3], [64, 58, 1], [110, 24, 1.2], [190, 30, 1.4], [240, 22, 1], [320, 36, 1.3], [40, 140, 1.2], [60, 108, 0.9], [140, 162, 1.1], [300, 150, 1.2], [330, 120, 0.9], [16, 78, 1]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dbe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.35}s` }} />
      ))}
      {/* کیوان و حلقه‌ها */}
      <g transform="rotate(-18 300 86)">
        <ellipse cx="300" cy="86" rx="120" ry="26" fill="none" stroke="url(#stp-ring)" strokeWidth="9" opacity="0.85" />
        <ellipse cx="300" cy="86" rx="104" ry="21" fill="none" stroke="rgba(240,222,184,.4)" strokeWidth="2.4" />
        <ellipse cx="300" cy="86" rx="132" ry="30" fill="none" stroke="rgba(240,222,184,.22)" strokeWidth="3.4" />
        <circle cx="300" cy="86" r="52" fill="url(#stp-planet)" />
        <path d="M258 66 q42 -8 84 2 M252 80 q48 -6 96 4 M252 96 q48 8 96 -2 M262 110 q38 10 76 0" fill="none" stroke="rgba(120,86,48,.28)" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="300" cy="86" rx="120" ry="26" fill="none" stroke="url(#stp-ring)" strokeWidth="4" opacity="0.9" strokeDasharray="120 400" strokeDashoffset="-14" />
      </g>
      {/* دروازه‌ها */}
      {gates.map((g, i) => (
        <g key={i} className="stp-gate" style={{ animationDelay: `${i * 0.35}s` }}>
          <circle cx={g.x} cy={g.y} r={g.r + 6} fill="rgba(111,214,255,.14)" />
          <circle cx={g.x} cy={g.y} r={g.r} fill="none" stroke="#7fe4ff" strokeWidth={Math.max(1.6, g.r * 0.16)} />
        </g>
      ))}
      {/* غبار ستاره‌ای */}
      {[[126, 120], [134, 110], [170, 104], [178, 96], [196, 92], [230, 84], [244, 80], [266, 75], [276, 72]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="9" fill="url(#stp-orb)" opacity="0.85" />
      ))}
      {/* سفینه */}
      <g className="stp-ship" transform="translate(74 122)">
        <ellipse cx="18" cy="24" rx="16" ry="4" fill="rgba(111,214,255,.3)" className="stp-flame" />
        <path d="M0 4 L20 10 L0 16 L7 10 Z" fill="#eef2f8" />
        <path d="M-14 2 L12 10 L-14 18 L-6 10 Z" fill="#dfe6f2" />
        <path d="M-4 10 L12 10 L12 12 L-4 12 Z" fill="#e0aa3a" />
        <circle cx="12" cy="10" r="5" fill="rgba(111,214,255,.5)" className="stp-flame" />
        <circle cx="12" cy="10" r="2.4" fill="#dff7ff" />
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش ۸: نبرد بیگانگان ---------- */

export function AlienPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="ap-bg" cx="65%" cy="22%" r="90%">
          <stop offset="0%" stopColor="#3a1f6a" />
          <stop offset="45%" stopColor="#170f3c" />
          <stop offset="100%" stopColor="#06040f" />
        </radialGradient>
        <linearGradient id="ap-planet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8c79a" />
          <stop offset="35%" stopColor="#c08a9a" />
          <stop offset="68%" stopColor="#7a5fb8" />
          <stop offset="100%" stopColor="#4a3a8a" />
        </linearGradient>
        <linearGradient id="ap-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a2a66" />
          <stop offset="100%" stopColor="#100a24" />
        </linearGradient>
        <radialGradient id="ap-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#9ff0ff" />
          <stop offset="60%" stopColor="rgba(111,214,255,.5)" />
          <stop offset="100%" stopColor="rgba(111,214,255,0)" />
        </radialGradient>
        <radialGradient id="ap-eye" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e8ffb0" />
          <stop offset="100%" stopColor="#8dff2a" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#ap-bg)" />
      {/* ستاره‌ها */}
      {[[20, 22, 1.2], [58, 48, 1], [96, 18, 1.4], [140, 40, 1], [178, 16, 1.2], [212, 52, 0.9], [236, 24, 1.3], [330, 20, 1.1], [346, 72, 1], [16, 84, 0.9], [240, 150, 1.1], [318, 160, 1]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e6e0ff" className="pv-tw" style={{ animationDelay: `${i * 0.33}s` }} />
      ))}
      {/* سیارهٔ حلقه‌دار */}
      <g className="ap-planet" transform="rotate(-16 292 44)">
        <ellipse cx="292" cy="44" rx="64" ry="14" fill="none" stroke="rgba(232,199,154,.75)" strokeWidth="5" />
        <ellipse cx="292" cy="44" rx="52" ry="11" fill="none" stroke="rgba(190,140,220,.5)" strokeWidth="2.4" />
        <circle cx="292" cy="44" r="28" fill="url(#ap-planet)" />
        <path d="M266 38 q26 -6 52 1 M264 48 q28 6 56 -1 M272 58 q20 5 40 0" fill="none" stroke="rgba(60,36,110,.4)" strokeWidth="2.4" />
        <ellipse cx="292" cy="44" rx="62" ry="13.5" fill="none" stroke="rgba(255,225,180,.55)" strokeWidth="2" strokeDasharray="60 500" strokeDashoffset="-30" />
      </g>
      <circle cx="96" cy="40" r="18" fill="url(#ap-glow)" opacity="0.18" />
      {/* افق و حصار انرژی */}
      <path d="M0 128 Q 60 112 120 122 Q 190 132 250 114 Q 310 100 360 118 L360 184 L0 184 Z" fill="url(#ap-ground)" />
      <path d="M0 128 Q 60 112 120 122 Q 190 132 250 114 Q 310 100 360 118" fill="none" stroke="rgba(140,110,255,.5)" strokeWidth="1.4" />
      <path d="M0 150 Q 80 136 160 146 Q 250 156 360 134 L360 184 L0 184 Z" fill="#150e30" />
      <path d="M0 152 Q 80 138 160 148 Q 250 158 360 136" fill="none" stroke="rgba(95,230,255,.35)" strokeWidth="1.6" strokeDasharray="6 8" />
      {/* بلورهای بیگانه */}
      {[[188, 126, 10, '#5cf0d8'], [228, 116, 13, '#c06bff'], [328, 110, 9, '#5cf0d8']].map(([x, y, h, c], i) => (
        <g key={i}>
          <path d={`M${x} ${y} l${-3.5} ${-h} l3.5 ${-4} l3.5 4 Z`} fill={c} opacity="0.85" />
          <path d={`M${x + 6} ${y} l-2.4 ${-h * 0.65} l2.4 -3 l2.4 3 Z`} fill={c} opacity="0.55" />
          <circle cx={x} cy={y - h * 0.5} r={h * 0.9} fill={c} opacity="0.1" />
        </g>
      ))}
      {/* غول سنگی */}
      <g className="ap-alien ap-alien--slow" style={{ animationDelay: '0.5s' }}>
        <ellipse cx="318" cy="134" rx="26" ry="5" fill="rgba(0,0,0,.45)" />
        <path d="M296 132 L300 104 Q318 92 336 104 L340 132 Z" fill="#3a3158" stroke="#5a4e86" strokeWidth="1.4" />
        <path d="M300 104 L292 112 L296 122 L304 114 Z M336 104 L344 112 L340 122 L332 114 Z" fill="#2c2648" />
        <path d="M306 120 l4 6 l4 -6 Z M326 118 l4 6 l4 -6 Z" fill="#ff7a2a" className="pv-pulse" />
        <circle cx="310" cy="108" r="3" fill="#ffb15a" />
        <circle cx="326" cy="108" r="3" fill="#ffb15a" />
        <path d="M312 100 l4 -9 l4 8 Z" fill="#ff7a2a" opacity="0.85" />
      </g>
      {/* کمانه‌دار پرنده */}
      <g className="ap-alien" style={{ animationDelay: '0.1s' }}>
        <ellipse cx="252" cy="80" rx="12" ry="3" fill="rgba(0,0,0,.3)" />
        <path d="M240 78 Q252 62 264 78 Q252 86 240 78 Z" fill="#2aa6a0" stroke="#6ff0e0" strokeWidth="1.2" />
        <circle cx="252" cy="77" r="4" fill="url(#ap-eye)" />
        {[-6, -2, 2, 6].map((dx, i) => (
          <path key={i} d={`M${252 + dx} 84 q${dx * 0.5} 8 ${dx * 0.3} 12`} fill="none" stroke="#8a55d8" strokeWidth="2" strokeLinecap="round" />
        ))}
        <path d="M270 82 L274 80.5 L270.5 84 Z" fill="#b8ff5a" className="pv-pulse" />
      </g>
      {/* خزندهٔ بنفش */}
      <g className="ap-alien" style={{ animationDelay: '0.3s' }}>
        <ellipse cx="212" cy="136" rx="18" ry="4" fill="rgba(0,0,0,.45)" />
        <ellipse cx="212" cy="124" rx="14" ry="8.5" fill="#7a44c8" />
        <path d="M200 120 Q212 112 224 120 Q212 118 200 120 Z" fill="#3a2660" />
        {[[199, 130], [206, 132], [218, 132], [225, 130]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y} l${i < 2 ? -4 : 4} 8`} stroke="#2a2440" strokeWidth="2.6" strokeLinecap="round" />
        ))}
        <circle cx="207" cy="122" r="2.2" fill="url(#ap-eye)" />
        <circle cx="217" cy="122" r="2.2" fill="url(#ap-eye)" />
        <path d="M206 128 l-2 5 l4 -2 Z M218 128 l2 5 l-4 -2 Z" fill="#2a2440" />
      </g>
      {/* شلیک پلاسما */}
      {[0, 1, 2].map((i) => (
        <g key={i} className="ap-bolt" style={{ animationDelay: `${i * 0.38}s` }}>
          <circle cx="112" cy="118" r="7" fill="url(#ap-glow)" />
          <rect x="104" y="116.6" width="20" height="2.8" rx="1.4" fill="#bff6ff" />
        </g>
      ))}
      {/* مکانیکال بازیکن */}
      <g transform="translate(46 104)">
        <ellipse cx="28" cy="34" rx="24" ry="5" fill="rgba(0,0,0,.5)" />
        <ellipse cx="10" cy="30" rx="6" ry="7" fill="#6fe4ff" opacity="0.5" className="ap-flame" />
        <path d="M4 18 L30 12 L48 20 L44 30 L16 32 L2 26 Z" fill="#e6ebf6" stroke="#9fb2d8" strokeWidth="1.2" />
        <path d="M8 22 L40 18 L42 23 L12 27 Z" fill="#d9a43a" />
        <rect x="18" y="6" width="18" height="10" rx="3" fill="#dfe6f4" />
        <rect x="23" y="9" width="10" height="4" rx="1.5" fill="#5fe6ff" />
        <rect x="28" y="12" width="22" height="4.6" rx="2" fill="#1b2236" />
        <rect x="46" y="11" width="7" height="6.6" rx="1.6" fill="#d9a43a" />
        <rect x="22" y="0" width="3" height="9" rx="1" fill="#1a2130" />
        <circle cx="23.5" cy="0" r="1.8" fill="#ff6b7a" className="pv-pulse" />
        <path d="M30 28 l6 6 l4 -6 Z" fill="#6fe4ff" opacity="0.85" className="ap-flame" />
        <circle cx="56" cy="14" r="8" fill="url(#ap-glow)" opacity="0.8" />
      </g>
      {/* نوار پایین */}
      <rect x="0" y="170" width="360" height="14" fill="rgba(6,4,15,.55)" />
    </svg>
  );
}

/* ---------- پیش‌نمایش ۹: لبهٔ افق (سیاه‌چاله) ---------- */

export function BlackholePreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="bhp-bg" cx="50%" cy="46%" r="72%">
          <stop offset="0%" stopColor="#24122e" />
          <stop offset="45%" stopColor="#0c0a24" />
          <stop offset="100%" stopColor="#02030a" />
        </radialGradient>
        <radialGradient id="bhp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,170,90,0.55)" />
          <stop offset="55%" stopColor="rgba(255,120,60,0.18)" />
          <stop offset="100%" stopColor="rgba(255,100,60,0)" />
        </radialGradient>
        <linearGradient id="bhp-disk" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b6572a" />
          <stop offset="28%" stopColor="#ffb15a" />
          <stop offset="55%" stopColor="#fff0c8" />
          <stop offset="78%" stopColor="#ffbe6a" />
          <stop offset="100%" stopColor="#ff8a4a" />
        </linearGradient>
        <linearGradient id="bhp-front" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffb15a" />
          <stop offset="40%" stopColor="#fff3d8" />
          <stop offset="70%" stopColor="#ffd08a" />
          <stop offset="100%" stopColor="#e07a3a" />
        </linearGradient>
        <radialGradient id="bhp-ring" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,210,150,0)" />
          <stop offset="78%" stopColor="rgba(255,210,150,0)" />
          <stop offset="100%" stopColor="rgba(255,226,180,0.95)" />
        </radialGradient>
        <radialGradient id="bhp-orb" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#8ff2ff" />
          <stop offset="100%" stopColor="rgba(80,220,255,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#bhp-bg)" />
      {/* ستاره‌های پس‌زمینه */}
      {[[18, 22, 1], [46, 60, 0.8], [72, 18, 1.2], [110, 46, 0.8], [62, 130, 0.9], [30, 160, 1.1], [128, 158, 0.8], [338, 24, 1], [344, 96, 0.9], [314, 150, 1.1], [286, 172, 0.8], [140, 22, 0.9], [242, 14, 1.1], [16, 104, 0.8], [334, 64, 0.7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e8e4ff" className="pv-tw" style={{ animationDelay: `${i * 0.37}s` }} />
      ))}
      {/* هالهٔ قرص */}
      <ellipse cx="185" cy="88" rx="132" ry="58" fill="url(#bhp-glow)" className="bhp-glow" />
      {/* هالهٔ حلقهٔ پشتی */}
      <ellipse cx="185" cy="88" rx="98" ry="26" fill="none" stroke="url(#bhp-disk)" strokeWidth="10" opacity="0.8" className="bhp-back" />
      <ellipse cx="185" cy="88" rx="112" ry="31" fill="none" stroke="rgba(255,180,110,0.28)" strokeWidth="5" />
      {/* پرتوهای خمیدهٔ ستارگان */}
      <g className="bhp-spin">
        <path d="M94 48 Q 148 22 232 30" fill="none" stroke="rgba(255,235,210,0.75)" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M262 132 Q 210 158 128 150" fill="none" stroke="rgba(200,225,255,0.65)" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M86 112 Q 112 142 154 156" fill="none" stroke="rgba(255,210,180,0.55)" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M290 64 Q 276 42 252 32" fill="none" stroke="rgba(210,225,255,0.6)" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      {/* سایهٔ سیاه‌چاله و حلقهٔ فوتونی */}
      <circle cx="185" cy="88" r="31" fill="#010107" />
      <circle cx="185" cy="88" r="31" fill="url(#bhp-ring)" />
      <circle cx="185" cy="88" r="33" fill="none" stroke="rgba(255,200,130,0.55)" strokeWidth="1.6" />
      {/* بخش جلویی قرص برافزایشی */}
      <path d="M87 88 A 98 26 0 0 0 283 88" fill="none" stroke="url(#bhp-front)" strokeWidth="13" strokeLinecap="round" className="bhp-front" />
      <path d="M112 94 A 74 18 0 0 0 258 94" fill="none" stroke="rgba(255,246,224,0.9)" strokeWidth="2.6" strokeLinecap="round" className="bhp-front" />
      {/* بستهٔ داده */}
      <g className="bhp-beacon" transform="translate(296 46)">
        <circle r="13" fill="url(#bhp-orb)" opacity="0.75" />
        <path d="M0 -8 L5 0 L0 8 L-5 0 Z" fill="#bff6ff" />
        <circle r="10" fill="none" stroke="rgba(140,240,255,0.65)" strokeWidth="1.4" />
      </g>
      {/* کاوشگر */}
      <g className="bhp-probe" transform="translate(58 132)">
        <ellipse cx="20" cy="12" rx="12" ry="3.4" fill="rgba(120,220,255,0.35)" />
        <path d="M0 8 L26 2 L42 8 L28 13 L8 15 Z" fill="#e9eef8" stroke="#9cb0d8" strokeWidth="1" />
        <path d="M16 2 L28 0 L32 5 L20 6 Z" fill="#d6a23c" />
        <circle cx="27" cy="6" r="3.4" fill="#6fe4ff" />
        <path d="M0 8 L-10 6 L-10 12 L1 12 Z" fill="#6fe4ff" opacity="0.7" className="bhp-flame" />
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش چرخ آسمان ---------- */
export function SkydomePreview() {
  const skyStars = [[24, 24, 1], [58, 42, 0.8], [88, 18, 1.1], [122, 52, 0.8], [154, 22, 1], [198, 34, 0.8], [232, 14, 1.1], [270, 40, 0.8], [306, 20, 1], [334, 54, 0.8], [44, 86, 0.8], [96, 102, 0.9], [142, 78, 0.7], [298, 88, 0.8], [330, 110, 0.7], [286, 126, 0.9], [118, 120, 0.7]];
  const mw = [[70, 44], [76, 50], [82, 56], [88, 62], [94, 68], [100, 74], [106, 80], [112, 86], [118, 92], [124, 98], [130, 104], [136, 110], [66, 52], [78, 60], [90, 68], [102, 76], [114, 84], [126, 92], [138, 100], [150, 108], [156, 116]];
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="skp-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#040a22" />
          <stop offset="58%" stopColor="#0a1a44" />
          <stop offset="100%" stopColor="#163266" />
        </linearGradient>
        <radialGradient id="skp-sun" cx="40%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#fff9d8" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#ff9436" />
        </radialGradient>
        <radialGradient id="skp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,200,100,.6)" />
          <stop offset="100%" stopColor="rgba(255,200,100,0)" />
        </radialGradient>
        <radialGradient id="skp-moon" cx="38%" cy="34%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#e9ecf6" />
          <stop offset="100%" stopColor="#aab6d6" />
        </radialGradient>
        <radialGradient id="skp-mw" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(160,190,255,.32)" />
          <stop offset="100%" stopColor="rgba(120,150,255,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#skp-bg)" />
      {skyStars.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e6efff" className="pv-tw" style={{ animationDelay: `${i * 0.27}s` }} />
      ))}
      {/* نوار راه شیری */}
      <ellipse cx="112" cy="80" rx="34" ry="66" fill="url(#skp-mw)" transform="rotate(36 112 80)" />
      {mw.map(([x, y], i) => (
        <circle key={`m${i}`} cx={x} cy={y} r={i % 4 === 0 ? 1.2 : 0.8} fill="#cfe0ff" opacity="0.8" />
      ))}
      {/* افق و تپه */}
      <path d="M0 146 Q 60 132 120 144 T 250 142 T 360 146 L 360 184 L 0 184 Z" fill="#040814" />
      <line x1="0" y1="146" x2="360" y2="146" stroke="rgba(111,214,255,.35)" strokeWidth="1" />
      {/* مسیر طلوع تا غروب */}
      <path d="M74 144 Q 180 14 288 144" fill="none" stroke="rgba(255,209,102,.38)" strokeWidth="1.4" strokeDasharray="4 5" />
      {/* خورشید در شرق */}
      <circle cx="76" cy="132" r="34" fill="url(#skp-glow)" />
      <circle cx="76" cy="130" r="13" fill="url(#skp-sun)" className="pv-pulse" />
      {/* ماه در غرب */}
      <circle cx="284" cy="112" r="17" fill="url(#skp-moon)" />
      <circle cx="284" cy="112" r="24" fill="none" stroke="rgba(200,215,255,.25)" strokeWidth="1" />
      {/* سیارات */}
      <circle cx="168" cy="64" r="5" fill="#f4d998" />
      <circle cx="168" cy="64" r="9" fill="rgba(255,220,140,.28)" />
      <circle cx="212" cy="96" r="4" fill="#ff8a5c" />
      <circle cx="212" cy="96" r="7.5" fill="rgba(255,140,90,.25)" />
      <circle cx="134" cy="106" r="4.6" fill="#f0d6b0" />
      <circle cx="134" cy="106" r="9" fill="rgba(240,214,176,.22)" />
      {/* نشانه‌های شرق و غرب */}
      <g fontFamily="var(--font-body)" fontSize="11" fontWeight="700" textAnchor="middle">
        <rect x="26" y="152" width="42" height="20" rx="10" fill="rgba(8,14,36,.75)" stroke="rgba(111,214,255,.45)" />
        <text x="47" y="166" fill="#9fe0ff">شرق</text>
        <rect x="288" y="152" width="42" height="20" rx="10" fill="rgba(8,14,36,.75)" stroke="rgba(255,154,107,.45)" />
        <text x="309" y="166" fill="#ffbe9c">غرب</text>
      </g>
      {/* فلش حرکت */}
      <path d="M112 70 Q 170 32 236 58" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="1.3" markerEnd="" />
      <path d="M234 52 L 244 60 L 232 64 Z" fill="rgba(255,255,255,.55)" />
    </svg>
  );
}

/* ---------- پیش‌نمایش قطب‌نمای آسمان ---------- */
export function NavigationPreview() {
  const dipper = [[104, 42], [130, 54], [120, 78], [92, 68], [78, 42], [58, 46], [38, 56]];
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="nvp-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#091230" />
          <stop offset="100%" stopColor="#10254b" />
        </linearGradient>
        <radialGradient id="nvp-moon" cx="36%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#f2efe6" />
          <stop offset="100%" stopColor="#c3c0b6" />
        </radialGradient>
        <radialGradient id="nvp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,225,150,.75)" />
          <stop offset="50%" stopColor="rgba(255,200,110,.22)" />
          <stop offset="100%" stopColor="rgba(255,200,110,0)" />
        </radialGradient>
        <mask id="nvp-mask-r">
          <rect x="0" y="0" width="360" height="184" fill="#fff" />
          <circle cx="106" cy="76" r="30" fill="#000" />
        </mask>
      </defs>
      <rect width="360" height="184" fill="url(#nvp-bg)" />
      {[[20, 20, 1], [300, 26, 1], [330, 70, 0.8], [44, 140, 0.8], [250, 150, 0.8], [180, 154, 0.9], [336, 150, 0.7], [160, 22, 0.8]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* هلال ماه با سمت روشن راست */}
      <circle cx="124" cy="76" r="50" fill="url(#nvp-glow)" opacity="0.65" />
      <circle cx="124" cy="76" r="32" fill="url(#nvp-moon)" mask="url(#nvp-mask-r)" />
      <circle cx="124" cy="76" r="35" fill="none" stroke="rgba(190,210,255,.18)" strokeDasharray="3 4" />
      <path d="M160 76 L 216 76" stroke="#ffd166" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M220 76 L 208 69 L 208 83 Z" fill="#ffd166" />
      <text x="190" y="60" textAnchor="middle" fontFamily="var(--font-body)" fontSize="10.5" fontWeight="700" fill="#ffd166">سمت روشن</text>
      {/* ملاقهٔ دب اکبر → ستارهٔ قطبی */}
      <g>
        {[[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6]].map(([a, b], i) => (
          <line key={i} x1={dipper[a][0]} y1={dipper[a][1]} x2={dipper[b][0]} y2={dipper[b][1]} stroke="rgba(150,190,255,.5)" strokeWidth="1.4" />
        ))}
        {dipper.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i < 4 ? 2.8 : 2.3} fill="#ffffff" />)}
        <line x1="130" y1="54" x2="284" y2="118" stroke="#ffd166" strokeWidth="1.5" strokeDasharray="5 4" />
        <circle cx="284" cy="126" r="22" fill="url(#nvp-glow)" />
        <circle cx="284" cy="126" r="4.2" fill="#fff7da" />
        <text x="284" y="150" textAnchor="middle" fontFamily="var(--font-body)" fontSize="10" fontWeight="700" fill="#ffe2a0">قطبی</text>
      </g>
      {/* قطب‌نما */}
      <g transform="translate(312 162)">
        <circle r="17" fill="rgba(8,14,36,.78)" stroke="rgba(111,214,255,.4)" />
        <polygon points="0,-11 4,2 0,0 -4,2" fill="#ff8a6b" />
        <polygon points="0,11 4,-2 0,0 -4,-2" fill="#9fb7e8" />
        <text x="0" y="-20" textAnchor="middle" fontFamily="var(--font-body)" fontSize="8.5" fill="#cfe0ff">شمال</text>
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش مدل زمین مرکزی ---------- */
export function GeocentricPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="gcp-bg" cx="50%" cy="50%" r="70%">
          <stop offset="0%" stopColor="#0e1c46" />
          <stop offset="100%" stopColor="#040712" />
        </radialGradient>
        <linearGradient id="gcp-trace" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe0a0" />
          <stop offset="50%" stopColor="#ff8a5c" />
          <stop offset="100%" stopColor="#ffd166" />
        </linearGradient>
        <radialGradient id="gcp-earth" cx="36%" cy="34%" r="70%">
          <stop offset="0%" stopColor="#bfe9ff" />
          <stop offset="40%" stopColor="#3d9be0" />
          <stop offset="100%" stopColor="#0d2c58" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#gcp-bg)" />
      {[[22, 26, 1], [70, 16, 0.8], [302, 28, 1], [336, 82, 0.8], [318, 156, 0.9], [40, 150, 0.8], [86, 168, 0.7], [262, 12, 0.8], [14, 92, 0.8]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.32}s` }} />
      ))}
      {/* فلک حامل */}
      <ellipse cx="180" cy="90" rx="39" ry="31" fill="none" stroke="rgba(170,195,255,.32)" strokeWidth="1.1" strokeDasharray="5 5" />
      {/* مسیر حلقه‌ای یک دور کامل */}
      <polyline points="199.2,90.0 199.4,91.2 199.9,92.4 200.6,93.5 201.7,94.6 202.9,95.5 204.5,96.2 206.2,96.7 208.2,97.1 210.2,97.2 212.4,97.0 214.6,96.7 216.9,96.0 219.1,95.1 221.2,94.0 223.3,92.5 225.1,90.9 226.8,89.0 228.3,87.0 229.5,84.7 230.4,82.3 231.1,79.8 231.3,77.2 231.3,74.5 230.8,71.8 230.1,69.1 228.9,66.5 227.5,63.9 225.7,61.5 223.6,59.2 221.2,57.0 218.5,55.1 215.7,53.5 212.6,52.0 209.4,50.8 206.1,49.9 202.8,49.3 199.4,49.0 196.1,48.9 192.8,49.2 189.6,49.6 186.6,50.4 183.8,51.3 181.2,52.5 178.9,53.9 176.8,55.4 175.1,57.0 173.6,58.7 172.5,60.5 171.7,62.3 171.2,64.1 171.0,65.8 171.2,67.5 171.6,69.0 172.3,70.4 173.2,71.6 174.3,72.7 175.6,73.5 177.0,74.1 178.5,74.5 180.0,74.6 181.5,74.5 183.0,74.1 184.4,73.5 185.7,72.7 186.8,71.6 187.7,70.4 188.4,69.0 188.8,67.5 189.0,65.8 188.8,64.1 188.3,62.3 187.5,60.5 186.4,58.7 184.9,57.0 183.2,55.4 181.1,53.9 178.8,52.5 176.2,51.3 173.4,50.4 170.4,49.6 167.2,49.2 163.9,48.9 160.6,49.0 157.2,49.3 153.9,49.9 150.6,50.8 147.4,52.0 144.3,53.5 141.5,55.1 138.8,57.0 136.4,59.2 134.3,61.5 132.5,63.9 131.1,66.5 129.9,69.1 129.2,71.8 128.7,74.5 128.7,77.2 128.9,79.8 129.6,82.3 130.5,84.7 131.7,87.0 133.2,89.0 134.9,90.9 136.7,92.5 138.8,94.0 140.9,95.1 143.1,96.0 145.4,96.7 147.6,97.0 149.8,97.2 151.8,97.1 153.8,96.7 155.5,96.2 157.1,95.5 158.3,94.6 159.4,93.5 160.1,92.4 160.6,91.2 160.8,90.0 160.6,88.8 160.1,87.6 159.4,86.5 158.3,85.4 157.1,84.5 155.5,83.8 153.8,83.3 151.8,82.9 149.8,82.8 147.6,83.0 145.4,83.3 143.1,84.0 140.9,84.9 138.8,86.0 136.7,87.5 134.9,89.1 133.2,91.0 131.7,93.0 130.5,95.3 129.6,97.7 128.9,100.2 128.7,102.8 128.7,105.5 129.2,108.2 129.9,110.9 131.1,113.5 132.5,116.1 134.3,118.5 136.4,120.8 138.8,123.0 141.5,124.9 144.3,126.5 147.4,128.0 150.6,129.2 153.9,130.1 157.2,130.7 160.6,131.0 163.9,131.1 167.2,130.8 170.4,130.4 173.4,129.6 176.2,128.7 178.8,127.5 181.1,126.1 183.2,124.6 184.9,123.0 186.4,121.3 187.5,119.5 188.3,117.7 188.8,115.9 189.0,114.2 188.8,112.5 188.4,111.0 187.7,109.6 186.8,108.4 185.7,107.3 184.4,106.5 183.0,105.9 181.5,105.5 180.0,105.4 178.5,105.5 177.0,105.9 175.6,106.5 174.3,107.3 173.2,108.4 172.3,109.6 171.6,111.0 171.2,112.5 171.0,114.2 171.2,115.9 171.7,117.7 172.5,119.5 173.6,121.3 175.1,123.0 176.8,124.6 178.9,126.1 181.2,127.5 183.8,128.7 186.6,129.6 189.6,130.4 192.8,130.8 196.1,131.1 199.4,131.0 202.8,130.7 206.1,130.1 209.4,129.2 212.6,128.0 215.7,126.5 218.5,124.9 221.2,123.0 223.6,120.8 225.7,118.5 227.5,116.1 228.9,113.5 230.1,110.9 230.8,108.2 231.3,105.5 231.3,102.8 231.1,100.2 230.4,97.7 229.5,95.3 228.3,93.0 226.8,91.0 225.1,89.1 223.3,87.5 221.2,86.0 219.1,84.9 216.9,84.0 214.6,83.3 212.4,83.0 210.2,82.8 208.2,82.9 206.2,83.3 204.5,83.8 202.9,84.5 201.7,85.4 200.6,86.5 199.9,87.6 199.4,88.8 199.2,90.0" fill="none" stroke="url(#gcp-trace)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" opacity="0.92" />
      {/* زمین */}
      <circle cx="180" cy="90" r="17" fill="rgba(111,214,255,.18)" className="pv-pulse-slow" />
      <circle cx="180" cy="90" r="10.5" fill="url(#gcp-earth)" />
      <path d="M173 86 q 5 -4 9 0 q 4 3 -1 6 q -6 2 -8 -6 Z" fill="rgba(95,200,140,.65)" />
      {/* فلک تدویر نمونه */}
      <circle cx="218" cy="70" r="14" fill="none" stroke="rgba(255,209,102,.62)" strokeWidth="1.3" />
      <line x1="180" y1="90" x2="218" y2="70" stroke="rgba(180,200,255,.28)" strokeDasharray="3 4" />
      <line x1="180" y1="90" x2="231" y2="62" stroke="rgba(255,170,110,.45)" strokeWidth="1.2" />
      <circle cx="218" cy="70" r="2.6" fill="#ffd166" />
      <circle cx="231" cy="62" r="5.5" fill="rgba(255,140,90,.3)" />
      <circle cx="231" cy="62" r="3.4" fill="#ffb08a" />
      <text x="180" y="112" textAnchor="middle" fontFamily="var(--font-body)" fontSize="9.5" fontWeight="700" fill="#cfe8ff">زمین</text>
      <text x="56" y="164" fontFamily="var(--font-body)" fontSize="9.5" fill="rgba(190,210,255,.68)">مسیر یک دور کامل · حلقه‌های رجعت</text>
    </svg>
  );
}

/* ---------- پیش‌نمایش سایه‌های ماه و خورشید (گرفتگی) ---------- */
export function EclipsePreview() {
  const rays = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2 + 0.12;
    const inner = 32;
    const outer = 54 + (i % 3) * 9 + (i % 2) * 4;
    return {
      x1: 104 + Math.cos(a) * inner,
      y1: 88 + Math.sin(a) * inner,
      x2: 104 + Math.cos(a) * outer,
      y2: 88 + Math.sin(a) * outer,
      op: 0.28 + ((i * 7) % 5) * 0.1,
    };
  });
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="ecl-bg" cx="50%" cy="46%" r="72%">
          <stop offset="0%" stopColor="#101c4a" />
          <stop offset="58%" stopColor="#070d24" />
          <stop offset="100%" stopColor="#02040c" />
        </radialGradient>
        <radialGradient id="ecl-corona" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,248,224,.95)" />
          <stop offset="34%" stopColor="rgba(255,224,164,.5)" />
          <stop offset="68%" stopColor="rgba(170,195,255,.16)" />
          <stop offset="100%" stopColor="rgba(140,170,255,0)" />
        </radialGradient>
        <radialGradient id="ecl-earth" cx="36%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#c4ecff" />
          <stop offset="38%" stopColor="#3f9be2" />
          <stop offset="100%" stopColor="#0c2a54" />
        </radialGradient>
        <linearGradient id="ecl-shadow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(120,140,255,.42)" />
          <stop offset="100%" stopColor="rgba(120,140,255,0)" />
        </linearGradient>
        <linearGradient id="ecl-umbra" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,209,102,.55)" />
          <stop offset="100%" stopColor="rgba(255,150,60,.05)" />
        </linearGradient>
      </defs>
      <rect width="360" height="184" fill="url(#ecl-bg)" />
      {[[20, 24, 1], [56, 140, 0.8], [88, 28, 0.8], [160, 26, 0.9], [214, 152, 0.8], [332, 28, 1], [342, 140, 0.8], [300, 166, 0.7], [34, 86, 0.8], [250, 20, 0.8], [190, 166, 0.7], [308, 86, 0.7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.36}s` }} />
      ))}
      {/* تاج خورشید و لکهٔ ماه */}
      <circle cx="104" cy="88" r="78" fill="url(#ecl-corona)" className="pv-pulse-slow" />
      {rays.map((r, i) => (
        <line key={i} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} stroke="#fff1cf" strokeOpacity={r.op} strokeWidth="2.2" strokeLinecap="round" />
      ))}
      <circle cx="104" cy="88" r="30" fill="rgba(255,244,214,.92)" />
      <circle cx="104" cy="88" r="32" fill="#070b18" />
      <circle cx="104" cy="88" r="32" fill="none" stroke="rgba(255,226,160,.55)" strokeWidth="1.4" />
      <circle cx="84" cy="78" r="5" fill="rgba(255,247,226,.65)" />
      {/* مخروط نیم‌سایه و اُمبرا تا زمین */}
      <polygon points="136,62 268,22 268,154 136,114" fill="url(#ecl-shadow)" />
      <polygon points="136,82 268,72 268,104 136,94" fill="url(#ecl-umbra)" />
      <line x1="136" y1="88" x2="276" y2="88" stroke="rgba(255,209,102,.45)" strokeWidth="1.2" strokeDasharray="5 5" />
      {/* زمین */}
      <circle cx="274" cy="88" r="30" fill="rgba(111,214,255,.18)" className="pv-pulse-slow" />
      <circle cx="274" cy="88" r="24" fill="url(#ecl-earth)" />
      <path d="M258 80 q 8 -7 15 -1 q 7 5 -1 10 q -10 4 -14 -9 Z" fill="rgba(95,200,140,.62)" />
      <path d="M284 92 q 7 2 6 9 q -5 5 -10 -2 Z" fill="rgba(95,200,140,.5)" />
      <circle cx="258" cy="84" r="6.5" fill="rgba(8,10,22,.9)" />
      <circle cx="258" cy="84" r="6.5" fill="none" stroke="rgba(255,209,102,.85)" strokeWidth="1.4" strokeDasharray="2.4 2.2" />
      {/* برچسب‌های کوچک */}
      <text x="104" y="164" textAnchor="middle" fontFamily="var(--font-body)" fontSize="10" fontWeight="700" fill="#ffe2a0">کامل</text>
      <text x="274" y="152" textAnchor="middle" fontFamily="var(--font-body)" fontSize="10" fontWeight="700" fill="#cfe8ff">زمین</text>
    </svg>
  );
}

/* ---------- پیش‌نمایش ساختار اجرام منظومه شمسی ---------- */
export function WorkshopPreview() {
  const layers = [
    { r: 50, c: '#ffd166' },
    { r: 39, c: '#ffb347' },
    { r: 28, c: '#ff9a3c' },
    { r: 16, c: '#fff0c2' },
  ];
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="wsp-bg" cx="42%" cy="46%" r="72%">
          <stop offset="0%" stopColor="#122052" />
          <stop offset="60%" stopColor="#070c22" />
          <stop offset="100%" stopColor="#03050e" />
        </radialGradient>
        <radialGradient id="wsp-sun" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fff8d8" />
          <stop offset="50%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#d96a1c" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#wsp-bg)" />
      {[[28, 26, 1], [62, 152, 0.8], [310, 30, 1], [336, 144, 0.8], [300, 150, 0.9], [28, 96, 0.7], [250, 16, 0.8], [340, 86, 0.7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* کرهٔ کامل با گرادیان */}
      <circle cx="112" cy="92" r="58" fill="rgba(255,190,90,.18)" className="pv-pulse-slow" />
      <circle cx="112" cy="92" r="50" fill="url(#wsp-sun)" />
      {/* ربع برش‌خورده: لایه‌ها */}
      {layers.map((l, i) => (
        <path
          key={i}
          d={`M112 92 L ${112 + l.r * Math.cos(-1.35)} ${92 + l.r * Math.sin(-1.35)} A ${l.r} ${l.r} 0 0 1 ${112 + l.r * Math.cos(0.1)} ${92 + l.r * Math.sin(0.1)} Z`}
          fill={l.c}
          stroke="rgba(6,10,24,.65)"
          strokeWidth="1.4"
        />
      ))}
      <line x1="112" y1="92" x2="168" y2="92" stroke="rgba(255,255,255,.42)" strokeWidth="1.2" />
      <line x1="112" y1="92" x2="123" y2="40" stroke="rgba(255,255,255,.42)" strokeWidth="1.2" />
      {/* برچسب‌ها */}
      <g fontFamily="var(--font-body)" fontSize="9.5" fontWeight="700">
        <line x1="146" y1="64" x2="196" y2="46" stroke="rgba(255,209,102,.7)" />
        <rect x="196" y="36" width="62" height="19" rx="9" fill="rgba(6,10,26,.82)" stroke="rgba(255,209,102,.5)" />
        <text x="227" y="49" textAnchor="middle" fill="#ffe2a0">هسته</text>
        <line x1="158" y1="100" x2="222" y2="100" stroke="rgba(255,179,71,.7)" />
        <rect x="222" y="90" width="82" height="19" rx="9" fill="rgba(6,10,26,.82)" stroke="rgba(255,179,71,.5)" />
        <text x="263" y="103" textAnchor="middle" fill="#ffd166">منطقهٔ همرفت</text>
        <line x1="150" y1="132" x2="210" y2="144" stroke="rgba(255,120,90,.7)" />
        <rect x="210" y="134" width="92" height="19" rx="9" fill="rgba(6,10,26,.82)" stroke="rgba(255,140,107,.5)" />
        <text x="256" y="147" textAnchor="middle" fill="#ffbe9c">تاج و فام‌سپهر</text>
      </g>
      {/* سیاره‌های کوچک روی مدار */}
      <ellipse cx="112" cy="92" rx="146" ry="44" fill="none" stroke="rgba(150,178,255,.2)" strokeWidth="1" strokeDasharray="4 6" />
      <circle cx="252" cy="74" r="5" fill="#6fd6ff" />
      <circle cx="64" cy="134" r="4" fill="#ff8a5c" />
    </svg>
  );
}

/* ---------- پیش‌نمایش انواع حرکت سیاره زمین در فضا ---------- */
export function EarthMotionPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="emp-bg" cx="50%" cy="42%" r="82%">
          <stop offset="0%" stopColor="#0f1e4c" />
          <stop offset="62%" stopColor="#060b22" />
          <stop offset="100%" stopColor="#03050e" />
        </radialGradient>
        <radialGradient id="emp-earth" cx="34%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#d6f0ff" />
          <stop offset="32%" stopColor="#3d97e8" />
          <stop offset="70%" stopColor="#14458e" />
          <stop offset="100%" stopColor="#05142c" />
        </radialGradient>
        <radialGradient id="emp-sun" cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#fffbe6" />
          <stop offset="52%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#e07a22" />
        </radialGradient>
        <radialGradient id="emp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,200,100,.6)" />
          <stop offset="56%" stopColor="rgba(255,190,90,.2)" />
          <stop offset="100%" stopColor="rgba(255,190,90,0)" />
        </radialGradient>
        <radialGradient id="emp-atmo" cx="50%" cy="50%" r="50%">
          <stop offset="66%" stopColor="rgba(79,155,255,0)" />
          <stop offset="82%" stopColor="rgba(79,155,255,.4)" />
          <stop offset="100%" stopColor="rgba(79,155,255,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#emp-bg)" />
      {[[24, 26, 1], [66, 142, 0.8], [112, 20, 0.8], [232, 24, 0.9], [318, 22, 1], [338, 112, 0.8], [28, 82, 0.7], [206, 154, 0.8]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* مدار زمین دور خورشید */}
      <ellipse cx="206" cy="116" rx="142" ry="48" fill="none" stroke="rgba(255,209,102,.3)" strokeWidth="1.1" strokeDasharray="5 7" transform="rotate(-7 206 116)" />
      {/* خورشید */}
      <circle cx="318" cy="140" r="46" fill="url(#emp-glow)" />
      <circle cx="318" cy="140" r="14" fill="url(#emp-sun)" />
      <circle cx="318" cy="140" r="14" fill="none" stroke="rgba(255,236,190,.55)" strokeWidth="1" />
      {/* زمین واقع‌گرایانه با محور کج و حلقهٔ استوا */}
      <g transform="rotate(-23.4 146 92)">
        <line x1="146" y1="28" x2="146" y2="156" stroke="#ffd166" strokeWidth="2" strokeLinecap="round" />
        <circle cx="146" cy="28" r="3.4" fill="#ffd166" />
        <circle cx="146" cy="156" r="3.4" fill="#ffd166" />
        <ellipse cx="146" cy="92" rx="60" ry="17" fill="none" stroke="rgba(111,214,255,.55)" strokeWidth="1.5" strokeDasharray="6 5" className="pv-pulse-slow" />
      </g>
      <circle cx="146" cy="92" r="64" fill="url(#emp-atmo)" />
      <circle cx="146" cy="92" r="45" fill="url(#emp-earth)" />
      <path d="M118 82 Q 132 70 148 78 Q 158 86 150 96 Q 136 104 124 96 Q 114 88 118 82 Z" fill="rgba(95,210,150,.72)" />
      <path d="M158 100 Q 170 96 176 106 Q 172 118 160 120 Q 150 110 158 100 Z" fill="rgba(95,210,150,.6)" />
      <path d="M120 100 Q 142 110 164 96 Q 180 88 188 98" fill="none" stroke="rgba(240,250,255,.45)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="146" cy="92" r="45" fill="none" stroke="rgba(191,233,255,.5)" strokeWidth="1.1" />
      {/* کهکشان راه شیری برای حرکت کهکشانی */}
      <g transform="translate(58 46)" opacity="0.9">
        <ellipse rx="30" ry="11" fill="none" stroke="rgba(167,139,250,.5)" strokeWidth="1.2" transform="rotate(-20)" />
        <ellipse rx="18" ry="6.5" fill="none" stroke="rgba(159,216,255,.55)" strokeWidth="1.1" transform="rotate(-20)" />
        <circle r="5" fill="rgba(255,236,190,.9)" className="pv-pulse" />
        <circle cx="20" cy="-7" r="2.6" fill="#9fe6ff" />
      </g>
      {/* برچسب‌ها */}
      <g fontFamily="var(--font-body)" fontWeight="700">
        <rect x="34" y="14" width="114" height="21" rx="10" fill="rgba(6,10,26,.74)" stroke="rgba(255,209,102,.45)" />
        <text x="91" y="29" textAnchor="middle" fontSize="10" fill="#ffe2a0">شش حرکت در فضا</text>
        <rect x="222" y="14" width="94" height="21" rx="10" fill="rgba(6,10,26,.74)" stroke="rgba(111,214,255,.4)" />
        <text x="269" y="29" textAnchor="middle" fontSize="10" fill="#bfe9ff">محور ۲۳٫۴۴°</text>
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش رصد هلال ماه نو ---------- */
export function CrescentPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="crp-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#06102c" />
          <stop offset="55%" stopColor="#152c5c" />
          <stop offset="82%" stopColor="#c26a3e" />
          <stop offset="100%" stopColor="#ffb35c" />
        </linearGradient>
        <radialGradient id="crp-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6d8" />
          <stop offset="35%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="rgba(255,150,60,0)" />
        </radialGradient>
        <mask id="crp-mask">
          <rect width="360" height="184" fill="#fff" />
          <circle cx="232" cy="90" r="21" fill="#000" />
        </mask>
      </defs>
      <rect width="360" height="184" fill="url(#crp-bg)" />
      {[[26, 22, 1], [70, 44, 0.7], [128, 18, 0.9], [168, 38, 0.7], [300, 24, 0.9], [334, 54, 0.7], [54, 76, 0.7], [108, 62, 0.6]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#eef4ff" className="pv-tw" style={{ animationDelay: `${i * 0.34}s` }} />
      ))}
      {/* خورشید در افق */}
      <circle cx="268" cy="150" r="62" fill="url(#crp-sun)" opacity="0.85" />
      <circle cx="268" cy="152" r="15" fill="#ffe29a" className="pv-pulse-slow" />
      {/* هلال ماه */}
      <circle cx="214" cy="84" r="40" fill="rgba(220,232,255,.12)" />
      <circle cx="214" cy="86" r="25" fill="#f7f1dc" mask="url(#crp-mask)" />
      <circle cx="214" cy="86" r="27" fill="none" stroke="rgba(220,232,255,.25)" strokeDasharray="3 4" />
      <circle cx="214" cy="86" r="4" fill="#fff8de" opacity="0.7" />
      {/* خط جدایی */}
      <line x1="214" y1="86" x2="268" y2="152" stroke="rgba(255,226,160,.5)" strokeDasharray="4 4" strokeWidth="1" />
      {/* افق و شهر */}
      <path d="M0 152 Q 60 140 122 150 T 246 148 T 360 152 L 360 184 L 0 184 Z" fill="#050a18" />
      <g fill="#070d1e">
        <rect x="40" y="132" width="14" height="26" /><rect x="46" y="120" width="2" height="14" />
        <rect x="66" y="136" width="20" height="22" /><path d="M62 136 Q 76 122 90 136 Z" />
        <rect x="96" y="126" width="4" height="30" /><rect x="108" y="128" width="4" height="28" />
        <rect x="300" y="132" width="18" height="26" /><rect x="322" y="138" width="14" height="20" />
      </g>
      <g fill="#ffd166" opacity="0.85"><rect x="70" y="142" width="4" height="5" /><rect x="78" y="146" width="4" height="5" /><rect x="304" y="139" width="4" height="5" /></g>
      <g fontFamily="var(--font-body)" fontWeight="700">
        <rect x="18" y="14" width="118" height="21" rx="10" fill="rgba(6,10,26,.7)" stroke="rgba(111,214,255,.4)" />
        <text x="77" y="29" textAnchor="middle" fontSize="10" fill="#bfe9ff">فرصت رصد: ۵۴ دقیقه</text>
        <rect x="144" y="14" width="96" height="21" rx="10" fill="rgba(6,10,26,.7)" stroke="rgba(255,209,102,.45)" />
        <text x="192" y="29" textAnchor="middle" fontSize="10" fill="#ffe2a0">جدایی ۱۶٫۵°</text>
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش زندگی ستاره‌ها ---------- */
export function StarLifePreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="slp-bg" cx="50%" cy="50%" r="72%">
          <stop offset="0%" stopColor="#141b4c" />
          <stop offset="60%" stopColor="#070b20" />
          <stop offset="100%" stopColor="#03050e" />
        </radialGradient>
        <radialGradient id="slp-star" cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#fffbe6" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#e06a1c" />
        </radialGradient>
        <radialGradient id="slp-neb" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(160,120,255,.6)" />
          <stop offset="60%" stopColor="rgba(120,90,220,.2)" />
          <stop offset="100%" stopColor="rgba(120,90,220,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#slp-bg)" />
      <ellipse cx="52" cy="92" rx="66" ry="46" fill="url(#slp-neb)" />
      <ellipse cx="60" cy="70" rx="40" ry="28" fill="rgba(255,140,190,.25)" />
      {[[40, 62, 1.2], [66, 100, 0.9], [92, 54, 0.8], [30, 110, 0.8], [310, 36, 1], [332, 142, 0.8], [286, 150, 0.8], [262, 26, 0.8]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#eef4ff" className="pv-tw" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* ستارهٔ اصلی */}
      <circle cx="172" cy="92" r="64" fill="rgba(255,180,90,.22)" className="pv-pulse-slow" />
      <circle cx="172" cy="92" r="36" fill="url(#slp-star)" className="pv-pulse" />
      <path d="M172 46 V138 M126 92 H218 M140 60 L204 124 M204 60 L140 124" stroke="rgba(255,226,160,.4)" strokeWidth="1.4" />
      {/* مسیر تحول */}
      <path d="M78 146 Q 160 164 246 136 T 326 96" fill="none" stroke="rgba(150,178,255,.4)" strokeWidth="1.4" strokeDasharray="5 5" />
      <circle cx="246" cy="136" r="10" fill="rgba(255,120,90,.3)" /><circle cx="246" cy="136" r="6" fill="#ff7a4a" />
      <circle cx="292" cy="112" r="8" fill="rgba(190,220,255,.3)" /><circle cx="292" cy="112" r="4.5" fill="#dff0ff" />
      <circle cx="326" cy="96" r="4" fill="#9fd8ff" />
      <g fontFamily="var(--font-body)" fontWeight="700">
        <rect x="18" y="14" width="104" height="21" rx="10" fill="rgba(6,10,26,.72)" stroke="rgba(255,209,102,.45)" />
        <text x="70" y="29" textAnchor="middle" fontSize="10" fill="#ffe2a0">خورشید: رشتهٔ اصلی</text>
      </g>
      <text x="248" y="168" fontSize="9.5" fontWeight="600" fill="rgba(183,195,228,.8)" fontFamily="var(--font-body)">سحابی ← ستاره ← غول سرخ ← کوتوله</text>
    </svg>
  );
}

/* ---------- پیش‌نمایش خورشید و شفق‌های قطبی ---------- */
export function AuroraPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="arp-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#04081c" />
          <stop offset="55%" stopColor="#0a1a40" />
          <stop offset="100%" stopColor="#112e52" />
        </linearGradient>
        <linearGradient id="arp-aur1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(95,227,168,0)" />
          <stop offset="45%" stopColor="rgba(95,227,168,.75)" />
          <stop offset="100%" stopColor="rgba(95,227,168,0)" />
        </linearGradient>
        <linearGradient id="arp-aur2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,107,122,0)" />
          <stop offset="50%" stopColor="rgba(255,107,122,.55)" />
          <stop offset="100%" stopColor="rgba(143,180,255,0)" />
        </linearGradient>
      </defs>
      <rect width="360" height="184" fill="url(#arp-bg)" />
      {[[26, 26, 1], [70, 48, 0.8], [118, 22, 0.9], [168, 40, 0.7], [222, 20, 0.9], [276, 44, 0.8], [322, 26, 1], [340, 80, 0.8], [44, 92, 0.7], [298, 104, 0.7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#eef4ff" className="pv-tw" style={{ animationDelay: `${i * 0.28}s` }} />
      ))}
      {/* شفق‌ها */}
      <path d="M20 132 Q 30 46 62 74 Q 78 100 96 58 Q 112 38 132 86 Q 150 118 174 78 Q 196 44 218 88 Q 242 122 268 76 Q 292 44 320 104 Q 336 126 352 96 L352 140 Q 322 152 300 138 Q 262 128 232 146 Q 198 136 168 146 Q 130 138 98 146 Q 62 134 34 142 Z" fill="url(#arp-aur1)" opacity="0.9">
        <animate attributeName="opacity" values="0.72;1;0.72" dur="5s" repeatCount="indefinite" />
      </path>
      <path d="M58 128 Q 80 30 110 70 Q 132 102 156 54 Q 178 32 200 84 Q 222 112 252 62 Q 282 36 310 108 L310 132 Q 272 114 244 134 Q 204 122 174 136 Q 136 124 108 134 Q 80 120 58 128 Z" fill="url(#arp-aur2)" opacity="0.7" />
      {/* کوه‌ها */}
      <path d="M0 156 L 46 122 L 86 148 L 128 112 L 176 150 L 224 118 L 268 148 L 316 120 L 360 150 L 360 184 L 0 184 Z" fill="#040812" />
      <path d="M128 112 L 142 128 L 128 124 L 114 130 Z M224 118 L 238 132 L 224 128 L 210 136 Z" fill="rgba(200,225,255,.3)" />
      {/* زمین کوچک و میدان مغناطیسی */}
      <g transform="translate(312 52)">
        <circle r="11" fill="#3f9be2" stroke="#bfe9ff" strokeWidth="1" />
        <ellipse rx="15" ry="5" fill="none" stroke="rgba(111,214,255,.6)" strokeWidth="1" />
        <ellipse rx="9" ry="16" fill="none" stroke="rgba(167,139,250,.5)" strokeWidth="1" />
      </g>
      <g fontFamily="var(--font-body)" fontWeight="700">
        <rect x="18" y="14" width="112" height="21" rx="10" fill="rgba(6,10,26,.72)" stroke="rgba(95,227,168,.45)" />
        <text x="74" y="29" textAnchor="middle" fontSize="10" fill="#9af0cf">شفق قطبی سبز</text>
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش گذر عطارد و ناهید ---------- */
export function TransitPreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="trp-bg" cx="50%" cy="50%" r="75%">
          <stop offset="0%" stopColor="#101c48" />
          <stop offset="60%" stopColor="#060b20" />
          <stop offset="100%" stopColor="#03050e" />
        </radialGradient>
        <radialGradient id="trp-sun" cx="38%" cy="34%" r="72%">
          <stop offset="0%" stopColor="#fffbe6" />
          <stop offset="50%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#e07a22" />
        </radialGradient>
        <radialGradient id="trp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,200,100,.55)" />
          <stop offset="100%" stopColor="rgba(255,200,100,0)" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#trp-bg)" />
      {[[24, 24, 1], [58, 150, 0.8], [302, 28, 1], [334, 148, 0.8], [34, 94, 0.8], [270, 164, 0.7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" className="pv-tw" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* خورشید بزرگ */}
      <circle cx="216" cy="92" r="118" fill="url(#trp-glow)" />
      <circle cx="216" cy="92" r="64" fill="url(#trp-sun)" />
      <circle cx="216" cy="92" r="64" fill="none" stroke="rgba(255,236,190,.6)" strokeWidth="1.4" />
      {/* مسیر گذر و سیاره */}
      <line x1="152" y1="76" x2="286" y2="76" stroke="rgba(15,18,30,.34)" strokeWidth="1.2" strokeDasharray="4 5" />
      <circle cx="248" cy="76" r="4.2" fill="#05060c" />
      <circle cx="248" cy="76" r="7" fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="1" />
      <circle cx="190" cy="88" r="2" fill="#05060c" opacity="0.75" />
      {/* مدار شماتیک */}
      <g transform="translate(70 96)">
        <line x1="-34" y1="0" x2="34" y2="0" stroke="rgba(150,178,255,.35)" strokeDasharray="3 4" />
        <ellipse rx="26" ry="12" fill="none" stroke="rgba(255,209,102,.55)" strokeDasharray="4 3" transform="rotate(-18)" />
        <circle r="9" fill="rgba(255,190,90,.25)" /><circle r="6" fill="#ffd166" />
        <circle cx="24" cy="0" r="6" fill="#3f9be2" stroke="#bfe9ff" strokeWidth="1" />
        <circle cx="-18" cy="-6" r="3.4" fill="#f4d998" />
      </g>
      <g fontFamily="var(--font-body)" fontWeight="700">
        <rect x="18" y="14" width="102" height="21" rx="10" fill="rgba(6,10,26,.72)" stroke="rgba(255,209,102,.45)" />
        <text x="69" y="29" textAnchor="middle" fontSize="10" fill="#ffe2a0">گذر از مقابل خورشید</text>
        <rect x="254" y="152" width="90" height="20" rx="10" fill="rgba(6,10,26,.72)" stroke="rgba(111,214,255,.4)" />
        <text x="299" y="166" textAnchor="middle" fontSize="9.5" fill="#bfe9ff">بعدی: ۱۴۱۱</text>
      </g>
    </svg>
  );
}

/* ---------- پیش‌نمایش سپر زمین (بازی دفاعی مداری) ---------- */
export function DefensePreview() {
  return (
    <svg className="pv-svg" viewBox="0 0 360 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="dfp-bg" cx="50%" cy="46%" r="80%">
          <stop offset="0%" stopColor="#0c1730" />
          <stop offset="62%" stopColor="#060b1c" />
          <stop offset="100%" stopColor="#03050e" />
        </radialGradient>
        <radialGradient id="dfp-earth" cx="34%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#bfe9ff" />
          <stop offset="34%" stopColor="#3d97e8" />
          <stop offset="72%" stopColor="#164a96" />
          <stop offset="100%" stopColor="#06152e" />
        </radialGradient>
        <radialGradient id="dfp-atmo" cx="50%" cy="50%" r="50%">
          <stop offset="58%" stopColor="rgba(79,155,255,0)" />
          <stop offset="78%" stopColor="rgba(79,155,255,.34)" />
          <stop offset="100%" stopColor="rgba(79,155,255,0)" />
        </radialGradient>
        <radialGradient id="dfp-rock" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#e8d6bd" />
          <stop offset="55%" stopColor="#a58a6c" />
          <stop offset="100%" stopColor="#3f3022" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#dfp-bg)" />
      {[[36, 30, 1], [66, 150, 0.8], [326, 34, 0.9], [336, 126, 0.8], [46, 96, 0.8], [206, 24, 0.7], [250, 164, 0.8], [204, 108, 0.6], [306, 166, 0.7], [70, 66, 0.6]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e6eeff" className="pv-tw" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      {/* حلقه‌های مرجع و حلقهٔ خطر دور زمین */}
      <circle cx="128" cy="112" r="128" fill="none" stroke="rgba(108,184,255,.1)" strokeWidth="1" />
      <circle cx="128" cy="112" r="90" fill="none" stroke="rgba(108,184,255,.14)" strokeWidth="1" />
      <circle cx="128" cy="112" r="51" fill="none" stroke="rgba(255,107,94,.75)" strokeWidth="1.6" strokeDasharray="7 5" />
      <circle cx="128" cy="112" r="52.5" fill="none" stroke="rgba(255,107,94,.2)" strokeWidth="4" />
      {/* محور انحراف */}
      <line x1="128" y1="112" x2="54" y2="70" stroke="rgba(108,184,255,.22)" strokeWidth="1" strokeDasharray="3 5" />
      {/* زمین */}
      <circle cx="128" cy="112" r="55" fill="url(#dfp-atmo)" />
      <circle cx="128" cy="112" r="36" fill="url(#dfp-earth)" />
      <path d="M106 100 Q 118 90 132 98 Q 142 104 136 113 Q 124 120 112 114 Q 102 108 106 100 Z" fill="rgba(95,210,150,.72)" />
      <path d="M142 118 Q 152 114 158 122 Q 156 134 144 136 Q 136 128 142 118 Z" fill="rgba(95,210,150,.6)" />
      <path d="M108 116 Q 126 124 142 114 Q 154 108 160 116" fill="none" stroke="rgba(240,250,255,.42)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="128" cy="112" r="36" fill="none" stroke="rgba(191,233,255,.5)" strokeWidth="1.1" />
      {/* سیارک و مخروط عدم قطعیت تا نشانگر عبور */}
      <g>
        <line x1="270" y1="50" x2="69" y2="69" stroke="rgba(108,184,255,.55)" strokeWidth="1.2" />
        <line x1="270" y1="50" x2="65" y2="60" stroke="rgba(255,180,84,.42)" strokeWidth="1" />
        <line x1="270" y1="50" x2="53" y2="84" stroke="rgba(255,180,84,.42)" strokeWidth="1" />
      </g>
      <path d="M280 31 L 298 37 L 292 53 L 276 57 L 266 45 Z" fill="url(#dfp-rock)" stroke="rgba(255,220,180,.45)" strokeWidth="1" />
      <circle cx="280" cy="41" r="2.2" fill="rgba(60,40,24,.55)" />
      <circle cx="288" cy="48" r="1.6" fill="rgba(60,40,24,.5)" />
      <circle cx="280" cy="43" r="17" fill="rgba(255,180,84,.07)" />
      {/* دایرهٔ خطا و نشانگر عبور */}
      <circle cx="58" cy="76" r="14" fill="rgba(255,180,84,.1)" stroke="rgba(255,180,84,.85)" strokeWidth="1.3" strokeDasharray="4 3" />
      <g stroke="#ffb454" strokeWidth="1.6" strokeLinecap="round">
        <line x1="50" y1="76" x2="66" y2="76" />
        <line x1="58" y1="68" x2="58" y2="84" />
      </g>
      <circle cx="58" cy="76" r="3.4" fill="#ffb454" />
      <circle cx="58" cy="76" r="8" fill="none" stroke="rgba(255,180,84,.35)" strokeWidth="1" className="pv-pulse" />
      {/* قوس پرواز کاوشگر کوبشی */}
      <path d="M147 90 Q 208 28 268 48" fill="none" stroke="rgba(108,184,255,.6)" strokeWidth="1.5" strokeDasharray="5 4" />
      <circle cx="212" cy="46" r="4.2" fill="#bfe9ff" />
      <circle cx="212" cy="46" r="9" fill="rgba(108,184,255,.28)" className="pv-pulse" />
      {/* برچسب‌ها */}
      <g fontFamily="var(--font-body)" fontWeight="700">
        <rect x="28" y="10" width="100" height="22" rx="11" fill="rgba(6,10,26,.8)" stroke="rgba(108,184,255,.45)" />
        <text x="78" y="25" textAnchor="middle" fontSize="10" fill="#bfe9ff">۱۲ ماه تا عبور</text>
        <rect x="222" y="10" width="110" height="22" rx="11" fill="rgba(6,10,26,.8)" stroke="rgba(255,180,84,.5)" />
        <text x="277" y="25" textAnchor="middle" fontSize="9.5" fill="#ffe2b8">احتمال برخورد ۶۸٪</text>
        <rect x="28" y="152" width="98" height="22" rx="11" fill="rgba(6,10,26,.8)" stroke="rgba(255,180,84,.45)" />
        <text x="77" y="167" textAnchor="middle" fontSize="10" fill="#ffe2b8">بودجه: ۵۶۰</text>
        <rect x="214" y="152" width="118" height="22" rx="11" fill="rgba(6,10,26,.8)" stroke="rgba(92,224,168,.45)" />
        <text x="273" y="167" textAnchor="middle" fontSize="9.5" fill="#a6f2d4">انحراف لازم: ۰٫۹۷ R⊕</text>
      </g>
    </svg>
  );
}
