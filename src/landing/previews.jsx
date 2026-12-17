import React from 'react';
import { toFa } from '../utils/format.js';

/* ---------- نشان برند (اوریِری کوچک) ---------- */

export function BrandMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id="bm-sun" cx="38%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#ff9a3c" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="rgba(14, 22, 54, 0.85)" stroke="rgba(150,178,255,.28)" />
      <ellipse cx="32" cy="32" rx="24" ry="9" fill="none" stroke="#ffd166" strokeOpacity=".75" strokeWidth="1.6" transform="rotate(-24 32 32)" />
      <circle cx="32" cy="32" r="9" fill="url(#bm-sun)" />
      <circle cx="53" cy="20" r="3.2" fill="#6fd6ff" />
      <circle cx="13" cy="43" r="1.9" fill="#fff" />
      <circle cx="48" cy="49" r="1.5" fill="#ffd166" />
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
      <div className="hero-orrery__halo" />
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
          <circle key={i} cx={x} cy={y} r={r} fill="#dfeaff" className="pv-tw" style={{ animationDelay: `${i * 0.45}s` }} />
        ))}

        {/* حلقه دایرةالبروج */}
        <ellipse cx={cx} cy={cy} rx="236" ry="104" fill="none" stroke="rgba(255,209,102,.3)" strokeWidth="1.2" />
        <ellipse cx={cx} cy={cy} rx="236" ry="104" fill="none" stroke="rgba(255,209,102,.35)" strokeWidth="1.4" strokeDasharray="2 14" className="ho-zodiac-ring" />
        {zodiacDots.map((d, i) => (
          <g key={i}>
            {d.cardinal && <circle cx={d.x} cy={d.y} r="9" fill={d.color} opacity="0.18" className="pv-pulse-slow" style={{ animationDelay: `${i * 0.3}s` }} />}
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
        <circle cx={cx} cy={cy} r="52" fill="rgba(255,190,90,.45)" filter="url(#ho-blur)" className="pv-pulse-slow" />
        <circle cx={cx} cy={cy} r="40" fill="url(#ho-sun)" className="ho-sun" />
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
        <g className="ho-const ho-const--a">
          <polyline points="70,150 96,168 124,158 146,180" fill="none" stroke="rgba(111,214,255,.75)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {[[70, 150], [96, 168], [124, 158], [146, 180]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3" fill="#fff" />
          ))}
        </g>
        <g className="ho-const ho-const--b">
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
