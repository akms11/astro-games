import React, { useEffect, useRef } from 'react';
import Icon from './components/Icon.jsx';

const GAMES = [
  {
    id: 'zodiac',
    href: '#/zodiac',
    title: 'دایرةالبروج و مدار زمین',
    subtitle: 'شبیه‌ساز تعاملی مدار زمین و دوازده برج',
    desc: 'زمین را روی مدار حرکت بده، چهار نقطه اصلی سال را بشناس و دوازده برج فلکی را با شکل واقعی صورت‌های فلکی روی حلقه دایرةالبروج قرار بده.',
    tags: ['سه‌بعدی', 'شش مرحله', 'کشیدن و رها کردن'],
    preview: <ZodiacPreview />
  },
  {
    id: 'meteor',
    href: '#/meteor',
    title: 'شکارچی کانون بارش‌ها',
    subtitle: 'پیدا کردن کانون بارش‌های شهابی در آسمان شب',
    desc: 'در گنبد سه‌بعدی آسمان شب بگرد، زمان را جلو ببر و صورت فلکی‌ای را پیدا کن که کانون بارش شهابی در آن است؛ سپس بارش ستاره‌ها را تماشا کن.',
    tags: ['سه‌بعدی', 'سه سطح دشواری', 'آسمان واقعی'],
    preview: <MeteorPreview />
  }
];

export default function Landing() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let w = 0, h = 0;
    const stars = [];

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 220; i++) {
      stars.push({
        x: Math.random(), y: Math.random(),
        r: Math.random() * 1.4 + 0.3,
        p: Math.random() * Math.PI * 2,
        s: 0.4 + Math.random() * 1.2
      });
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const tw = 0.45 + 0.55 * Math.sin(t * 0.001 * s.s + s.p);
        ctx.fillStyle = `rgba(200,220,255,${0.55 * tw})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="landing">
      <canvas ref={canvasRef} className="landing-stars" aria-hidden="true"></canvas>
      <div className="landing-content">
        <header className="landing-header">
          <div className="landing-brand">
            <span className="brand-orb" aria-hidden="true"></span>
            <span>رصدخانه بازی‌ها</span>
          </div>
          <div className="landing-tagline">یادگیری نجوم با بازی‌های تعاملی</div>
        </header>

        <main className="landing-main">
          <div className="landing-hero">
            <div className="hero-icon" aria-hidden="true">
              <Icon name="sparkle" size={34} />
            </div>
            <h1>بازی‌های آموزشی نجوم</h1>
            <p>
              آسمان شب، مدار زمین و دایرةالبروج را با بازی‌های سه‌بعدی و تعاملی کشف کن.
              هر بازی را انتخاب کن و سفربه دنیای ستاره‌ها شروع کن.
            </p>
          </div>

          <div className="games-grid">
            {GAMES.map(g => (
              <a key={g.id} href={g.href} className="game-card">
                <div className="game-preview">{g.preview}</div>
                <div className="game-body">
                  <h3 className="game-title">{g.title}</h3>
                  <div className="game-subtitle">{g.subtitle}</div>
                  <p className="game-desc">{g.desc}</p>
                  <div className="game-tags">
                    {g.tags.map(t => <span key={t} className="game-tag">{t}</span>)}
                  </div>
                  <span className="play-btn">
                    <Icon name="play" size={14} />
                    شروع بازی
                  </span>
                </div>
              </a>
            ))}

            <div className="game-card soon-card">
              <div className="game-preview soon-preview">
                <svg viewBox="0 0 200 100" width="180" height="90" aria-hidden="true">
                  <g stroke="rgba(120,150,210,0.35)" strokeWidth="1.4" strokeLinecap="round">
                    <line x1="40" y1="62" x2="62" y2="46" />
                    <line x1="62" y1="46" x2="86" y2="56" />
                    <line x1="86" y1="56" x2="108" y2="40" />
                    <line x1="108" y1="40" x2="132" y2="52" />
                    <line x1="132" y1="52" x2="156" y2="38" />
                  </g>
                  <g fill="rgba(200,220,255,0.55)">
                    <circle cx="40" cy="62" r="2.4" />
                    <circle cx="62" cy="46" r="2.4" />
                    <circle cx="86" cy="56" r="2.4" />
                    <circle cx="108" cy="40" r="2.4" />
                    <circle cx="132" cy="52" r="2.4" />
                    <circle cx="156" cy="38" r="2.4" />
                  </g>
                  <circle cx="100" cy="50" r="34" fill="none" stroke="rgba(120,150,210,0.2)" strokeWidth="1" strokeDasharray="5 6" />
                </svg>
              </div>
              <div className="game-body">
                <h3 className="game-title">بازی‌های بیشتر</h3>
                <div className="game-subtitle">به‌زودی اضافه می‌شوند</div>
                <p className="game-desc">بازی‌های نجومی جدید در روزهای آینده به این مجموعه اضافه خواهند شد.</p>
              </div>
            </div>
          </div>
        </main>

        <footer className="landing-footer">
          همه بازی‌ها سه‌بعدی، تعاملی و مناسب یادگیری نجوم هستند
        </footer>
      </div>
    </div>
  );
}

function ZodiacPreview() {
  return (
    <svg viewBox="0 0 320 180" className="preview-svg" aria-hidden="true">
      <defs>
        <radialGradient id="sunG" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6c4" />
          <stop offset="45%" stopColor="#ffd86b" />
          <stop offset="100%" stopColor="#ff8e3c" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="90" r="86" fill="none" stroke="rgba(255,209,102,0.35)" strokeWidth="1" />
      <circle cx="160" cy="90" r="62" fill="none" stroke="rgba(108,196,255,0.5)" strokeWidth="1.2" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <circle
            key={i}
            cx={160 + Math.cos(a) * 86}
            cy={90 + Math.sin(a) * 86}
            r="2.4"
            fill="rgba(255,209,102,0.8)"
          />
        );
      })}
      <circle cx="160" cy="90" r="17" fill="url(#sunG)" />
      <circle cx="222" cy="90" r="5.5" fill="#5b8cff" />
      <line x1="160" y1="90" x2="222" y2="90" stroke="rgba(255,216,107,0.5)" strokeWidth="1" strokeDasharray="4 4" />
      <g stroke="#7aa8ff" strokeWidth="1.4" opacity="0.9">
        <line x1="70" y1="46" x2="84" y2="56" />
        <line x1="84" y1="56" x2="100" y2="50" />
        <line x1="100" y1="50" x2="112" y2="62" />
      </g>
      <g fill="#ffffff">
        <circle cx="70" cy="46" r="2" />
        <circle cx="84" cy="56" r="2" />
        <circle cx="100" cy="50" r="2" />
        <circle cx="112" cy="62" r="2" />
      </g>
      <g stroke="#7aa8ff" strokeWidth="1.4" opacity="0.9">
        <line x1="210" y1="132" x2="226" y2="140" />
        <line x1="226" y1="140" x2="242" y2="132" />
      </g>
      <g fill="#ffffff">
        <circle cx="210" cy="132" r="2" />
        <circle cx="226" cy="140" r="2" />
        <circle cx="242" cy="132" r="2" />
      </g>
    </svg>
  );
}

function MeteorPreview() {
  return (
    <svg viewBox="0 0 320 180" className="preview-svg" aria-hidden="true">
      <defs>
        <radialGradient id="radG" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,230,150,0.95)" />
          <stop offset="40%" stopColor="rgba(255,200,80,0.4)" />
          <stop offset="100%" stopColor="rgba(255,200,80,0)" />
        </radialGradient>
      </defs>
      {Array.from({ length: 40 }).map((_, i) => (
        <circle
          key={i}
          cx={(Math.sin(i * 97.13) * 0.5 + 0.5) * 320}
          cy={(Math.cos(i * 53.71) * 0.5 + 0.5) * 150}
          r={i % 7 === 0 ? 1.5 : 0.9}
          fill="rgba(200,220,255,0.7)"
        />
      ))}
      <circle cx="180" cy="66" r="34" fill="url(#radG)" />
      <circle cx="180" cy="66" r="6" fill="#ffd166" />
      <g stroke="#ffe6a0" strokeWidth="1.6" strokeLinecap="round" opacity="0.9">
        <line x1="188" y1="74" x2="228" y2="112" />
        <line x1="172" y1="78" x2="150" y2="118" />
        <line x1="194" y1="60" x2="248" y2="48" />
        <line x1="168" y1="56" x2="118" y2="40" />
        <line x1="186" y1="82" x2="206" y2="130" />
      </g>
      <g stroke="#6f9dff" strokeWidth="1.3" opacity="0.85">
        <line x1="48" y1="120" x2="62" y2="106" />
        <line x1="62" y1="106" x2="78" y2="116" />
        <line x1="78" y1="116" x2="88" y2="100" />
      </g>
      <g fill="#ffffff">
        <circle cx="48" cy="120" r="2" />
        <circle cx="62" cy="106" r="2" />
        <circle cx="78" cy="116" r="2" />
        <circle cx="88" cy="100" r="2" />
      </g>
      <path d="M0 158 Q60 140 110 156 Q170 172 230 150 Q280 136 320 152 L320 180 L0 180 Z" fill="#04070f" />
      <path d="M0 158 Q60 140 110 156 Q170 172 230 150 Q280 136 320 152" fill="none" stroke="rgba(77,208,225,0.6)" strokeWidth="1.4" />
    </svg>
  );
}
