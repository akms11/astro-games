import React from 'react';

const BG_STARS = [
  [18, 22, 1.1], [44, 48, 0.8], [70, 18, 1], [98, 36, 0.7], [326, 28, 1], [344, 64, 0.9],
  [304, 18, 0.8], [12, 92, 0.9], [336, 124, 1], [22, 148, 0.8], [318, 176, 0.8], [286, 204, 0.7],
  [90, 200, 0.8], [120, 186, 0.7], [250, 26, 1], [148, 14, 0.8], [58, 128, 0.7], [300, 88, 0.7],
];

function Frame({ label, children }) {
  return (
    <svg className="navd" viewBox="0 0 360 220" role="img" aria-label={label || 'تصویر راهنمای پرسش'}>
      <defs>
        <linearGradient id="navd-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#091230" />
          <stop offset="62%" stopColor="#0b1738" />
          <stop offset="100%" stopColor="#10254b" />
        </linearGradient>
        <radialGradient id="navd-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,225,150,0.75)" />
          <stop offset="45%" stopColor="rgba(255,200,110,0.25)" />
          <stop offset="100%" stopColor="rgba(255,200,110,0)" />
        </radialGradient>
        <radialGradient id="navd-blue" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(150,205,255,0.65)" />
          <stop offset="48%" stopColor="rgba(111,170,255,0.2)" />
          <stop offset="100%" stopColor="rgba(111,170,255,0)" />
        </radialGradient>
        <linearGradient id="navd-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d1d36" />
          <stop offset="100%" stopColor="#03060f" />
        </linearGradient>
        <radialGradient id="navd-sun" cx="42%" cy="38%" r="62%">
          <stop offset="0%" stopColor="#fff7cc" />
          <stop offset="45%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#ff9436" />
        </radialGradient>
        <radialGradient id="navd-moon" cx="36%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#f2efe6" />
          <stop offset="100%" stopColor="#c3c0b6" />
        </radialGradient>
        <radialGradient id="navd-venus" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="34%" stopColor="#fff0c0" />
          <stop offset="100%" stopColor="rgba(255,220,140,0)" />
        </radialGradient>
        <linearGradient id="navd-twilight" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,150,80,0)" />
          <stop offset="60%" stopColor="rgba(255,160,90,0.24)" />
          <stop offset="100%" stopColor="rgba(255,200,120,0.55)" />
        </linearGradient>
      </defs>
      <rect width="360" height="220" rx="18" fill="url(#navd-bg)" />
      {BG_STARS.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#dfe8ff" opacity={i % 3 === 0 ? 0.85 : 0.45} />
      ))}
      {children}
    </svg>
  );
}

function Star({ x, y, r = 3.2, color = '#ffffff', glow = false, label, labelDx = 0, labelDy = -12 }) {
  return (
    <g>
      {glow && <circle cx={x} cy={y} r={r * 4.2} fill="url(#navd-glow)" />}
      <circle cx={x} cy={y} r={r} fill={color} />
      {label && (
        <text x={x + labelDx} y={y + labelDy} textAnchor="middle" className="navd-txt" fontSize="11" fill="#e8efff">
          {label}
        </text>
      )}
    </g>
  );
}

function Horizon({ y = 172 }) {
  return (
    <g>
      <rect x="0" y={y} width="360" height={220 - y} fill="url(#navd-ground)" />
      <line x1="0" y1={y} x2="360" y2={y} stroke="rgba(111,214,255,0.35)" strokeWidth="1.2" />
    </g>
  );
}

function Crescent({ litRight }) {
  const maskId = litRight ? 'navd-mask-r' : 'navd-mask-l';
  return (
    <g>
      <circle cx="180" cy="98" r="61" fill="none" stroke="rgba(190,210,255,0.16)" strokeWidth="1.4" strokeDasharray="4 5" />
      <circle cx="180" cy="98" r="70" fill="url(#navd-blue)" opacity="0.45" />
      <mask id={maskId}>
        <rect x="80" y="10" width="200" height="180" fill="#fff" />
        <circle cx={litRight ? 150 : 210} cy="98" r="55" fill="#000" />
      </mask>
      <circle cx="180" cy="98" r="58" fill="url(#navd-moon)" mask={`url(#${maskId})`} />
      {/* arrow showing lit side */}
      {litRight ? (
        <g>
          <line x1="256" y1="98" x2="316" y2="98" stroke="#ffd166" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M318 98 L308 92 L308 104 Z" fill="#ffd166" />
          <text x="286" y="82" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#ffd166">سمت روشن</text>
          <text x="250" y="120" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">راست</text>
        </g>
      ) : (
        <g>
          <line x1="44" y1="98" x2="104" y2="98" stroke="#ffd166" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M42 98 L52 92 L52 104 Z" fill="#ffd166" />
          <text x="74" y="82" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#ffd166">سمت روشن</text>
          <text x="110" y="120" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">چپ</text>
        </g>
      )}
    </g>
  );
}

function Dipper({ pointer = false }) {
  const stars = [
    [100, 62, 'Merak'], [148, 84, 'Dubhe'], [130, 124, 'Phecda'], [78, 108, 'Megrez'],
    [70, 70, 'Alioth'], [42, 82, 'Mizar'], [16, 100, 'Alkaid'],
  ];
  const lines = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 6]];
  return (
    <g>
      {lines.map(([a, b], i) => (
        <line key={i} x1={stars[a][0]} y1={stars[a][1]} x2={stars[b][0]} y2={stars[b][1]} stroke="rgba(150,190,255,0.55)" strokeWidth="1.7" strokeLinecap="round" />
      ))}
      {stars.map(([x, y, name], i) => (
        <g key={name}>
          <circle cx={x} cy={y} r={i < 4 ? 10 : 7} fill="url(#navd-blue)" opacity="0.6" />
          <circle cx={x} cy={y} r={i < 4 ? 3.6 : 3} fill="#ffffff" />
        </g>
      ))}
      {pointer && (
        <g>
          <line x1="100" y1="62" x2="340" y2="172" stroke="#ffd166" strokeWidth="1.8" strokeDasharray="6 5" opacity="0.9" />
          <circle cx="100" cy="62" r="7" fill="none" stroke="#ffd166" strokeWidth="1.6" />
          <circle cx="148" cy="84" r="7" fill="none" stroke="#ffd166" strokeWidth="1.6" />
          <text x="100" y="42" textAnchor="middle" className="navd-txt" fontSize="10.5" fill="#ffe2a0">مَراق</text>
          <text x="166" y="70" textAnchor="middle" className="navd-txt" fontSize="10.5" fill="#ffe2a0">دُبّه</text>
          <text x="242" y="100" textAnchor="middle" className="navd-txt" fontSize="11" fill="#ffd166">چند برابر؟</text>
          <text x="340" y="196" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#ffe2a0">ستارهٔ قطبی؟</text>
          <circle cx="340" cy="172" r="15" fill="url(#navd-glow)" />
          <circle cx="340" cy="172" r="4.2" fill="#fff7da" />
        </g>
      )}
      {!pointer && <text x="90" y="162" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#c9d6f6">شکل این صورت فلکی چیست؟</text>}
    </g>
  );
}

export default function NavDiagram({ type }) {
  switch (type) {
    case 'moon-right':
      return <Frame label="هلال ماه با سمت روشن به راست"><Crescent litRight /></Frame>;
    case 'moon-left':
      return <Frame label="هلال ماه با سمت روشن به چپ"><Crescent litRight={false} /></Frame>;
    case 'full-moon-rise':
      return (
        <Frame label="ماه بدر و خورشید در دو سوی افق">
          <Horizon y={170} />
          <circle cx="286" cy="176" r="52" fill="url(#navd-glow)" opacity="0.8" />
          <circle cx="286" cy="176" r="28" fill="url(#navd-sun)" />
          <circle cx="106" cy="86" r="44" fill="url(#navd-blue)" opacity="0.6" />
          <circle cx="106" cy="86" r="31" fill="url(#navd-moon)" />
          <g fill="rgba(120,124,140,0.28)">
            <circle cx="96" cy="78" r="6" /><circle cx="116" cy="94" r="8" /><circle cx="102" cy="102" r="4.5" /><circle cx="120" cy="72" r="3.5" />
          </g>
          <path d="M106 158 L106 126" stroke="#9fe0ff" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M106 122 L100 132 L112 132 Z" fill="#9fe0ff" />
          <text x="180" y="196" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">هنگام غروب خورشید، ماه بدر از کدام سمت طلوع می‌کند؟</text>
        </Frame>
      );
    case 'dipper-pointer':
      return <Frame label="دب اکبر و امتداد دو ستارهٔ لبهٔ کاسه"><Dipper pointer /></Frame>;
    case 'dipper-shape':
      return <Frame label="شکل صورت فلکی دب اکبر"><Dipper /></Frame>;
    case 'star-trails':
      return (
        <Frame label="ستارگان دور ستارهٔ قطبی می‌چرخند">
          {[46, 72, 98, 122, 144].map((r, i) => (
            <circle key={r} cx="180" cy="102" r={r} fill="none" stroke={`rgba(150,195,255,${0.36 - i * 0.04})`} strokeWidth="1.4" strokeDasharray="2 13" strokeLinecap="round" />
          ))}
          {[
            [124, 30, 40, 24], [64, 68, 72, 54], [58, 144, 52, 170], [120, 184, 30, 210],
            [268, 58, 20, 38], [304, 126, 0, 142], [248, 178, 30, 182], [212, 26, 56, 28], [284, 198, 10, 200],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="none" stroke="rgba(170,205,255,0.28)" strokeWidth="1.3" strokeDasharray="10 16" />
          ))}
          <circle cx="180" cy="102" r="34" fill="url(#navd-glow)" />
          <Star x={180} y={102} r={4.4} color="#fff7da" />
          <text x="180" y="146" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#ffe2a0">ستارهٔ قطبی</text>
          <text x="180" y="20" textAnchor="middle" className="navd-txt" fontSize="10.5" fill="#a9bce8">مسیر ستارگان در طول شب</text>
        </Frame>
      );
    case 'little-dipper':
      return (
        <Frame label="صورت فلکی دب اصغر و ستارهٔ قطبی در نوک دسته">
          {[[64, 34, 92, 82], [92, 82, 132, 128], [132, 128, 176, 114], [176, 114, 192, 142], [192, 142, 154, 160], [154, 160, 132, 128]].map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(150,190,255,0.55)" strokeWidth="1.7" strokeLinecap="round" />
          ))}
          <circle cx="64" cy="34" r="22" fill="url(#navd-glow)" />
          <circle cx="64" cy="34" r="4.6" fill="#fff7da" />
          <text x="102" y="28" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#ffe2a0">ستارهٔ قطبی</text>
          {[[92, 82], [132, 128], [176, 114], [192, 142], [154, 160]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3.2" fill="#ffffff" />
          ))}
          <text x="236" y="186" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">این صورت فلکی چیست؟</text>
        </Frame>
      );
    case 'cassiopeia':
      return (
        <Frame label="ذات‌الکرسی و ستارهٔ قطبی در یک سوی آسمان">
          <polyline points="40,68 78,122 116,76 154,124 196,72" fill="none" stroke="rgba(167,139,250,0.75)" strokeWidth="1.8" strokeLinejoin="round" />
          {[[40, 68], [78, 122], [116, 76], [154, 124], [196, 72]].map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r="10" fill="url(#navd-glow)" opacity="0.45" /><circle cx={x} cy={y} r="3.4" fill="#ffffff" /></g>
          ))}
          <text x="116" y="150" textAnchor="middle" className="navd-txt" fontSize="11.5" fill="#c7b8ff">ذات‌الکرسی (W)</text>
          <circle cx="258" cy="96" r="18" fill="url(#navd-glow)" />
          <Star x={258} y={96} r={4.2} color="#fff7da" />
          <text x="258" y="126" textAnchor="middle" className="navd-txt" fontSize="10.5" fill="#ffe2a0">ستارهٔ قطبی</text>
          <g opacity="0.5">
            {[[296, 72], [318, 94], [306, 122], [330, 110], [284, 58]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="2.4" fill="#cfe0ff" />
            ))}
            <polyline points="296,72 318,94 306,122 296,72" fill="none" stroke="rgba(150,190,255,0.45)" strokeWidth="1.2" />
            <text x="308" y="146" textAnchor="middle" className="navd-txt" fontSize="9.5" fill="#9fb3e0">دب اکبر</text>
          </g>
          <text x="180" y="204" textAnchor="middle" className="navd-txt" fontSize="10.5" fill="#c9d6f6">ذات‌الکرسی نسبت به ستارهٔ قطبی کجاست؟</text>
        </Frame>
      );
    case 'pleiades':
      return (
        <Frame label="خوشهٔ ستاره‌ای پروین">
          <ellipse cx="180" cy="102" rx="86" ry="58" fill="url(#navd-blue)" opacity="0.6" />
          {[[150, 72, 4.6], [196, 66, 4.2], [172, 96, 3.6], [214, 94, 3.4], [140, 110, 3.4], [184, 124, 3.8], [220, 116, 3], [158, 136, 2.6], [204, 140, 2.4]].map(([x, y, r], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={r * 3} fill="url(#navd-blue)" opacity="0.65" />
              <circle cx={x} cy={y} r={r} fill="#f2f7ff" />
              <line x1={x - r} y1={y} x2={x + r} y2={y} stroke="rgba(210,230,255,0.6)" strokeWidth="0.8" />
              <line x1={x} y1={y - r} x2={x} y2={y + r} stroke="rgba(210,230,255,0.6)" strokeWidth="0.8" />
            </g>
          ))}
          <text x="180" y="200" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">این خوشهٔ معروف در آسمان زمستان و پاییز است</text>
        </Frame>
      );
    case 'orion':
      return (
        <Frame label="کمربند شکارچی و امتداد آن به سوی ستارهٔ درخشان">
          {[
            [118, 44, 214, 48], [118, 44, 154, 116], [214, 48, 190, 100], [154, 116, 112, 166], [190, 100, 230, 160],
            [154, 116, 172, 108], [172, 108, 190, 100], [112, 166, 172, 108], [230, 160, 172, 108], [166, 24, 118, 44], [166, 24, 214, 48],
          ].map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(150,190,255,0.38)" strokeWidth="1.4" strokeLinecap="round" />
          ))}
          <Star x={118} y={44} r={4.6} color="#ffb07a" glow label="ابط‌الجوزا" labelDy={-10} />
          <Star x={214} y={48} r={3.8} color="#dbe8ff" label="بلاتریکس" labelDy={-10} />
          <Star x={166} y={24} r={2.8} color="#e6efff" />
          {[[154, 116], [172, 108], [190, 100]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3.6" fill="#ffffff" stroke="#9fd1ff" strokeWidth="1" />
          ))}
          <Star x={112} y={166} r={3.4} color="#dbe8ff" />
          <Star x={230} y={160} r={4} color="#cfe2ff" glow />
          <line x1="190" y1="100" x2="296" y2="182" stroke="#ffd166" strokeWidth="1.8" strokeDasharray="6 5" />
          <path d="M300 186 L288 182 L296 172 Z" fill="#ffd166" />
          <circle cx="304" cy="176" r="30" fill="url(#navd-blue)" />
          <Star x={304} y={176} r={5.4} color="#ffffff" glow />
          <text x="304" y="208" textAnchor="middle" className="navd-txt" fontSize="11" fill="#ffe2a0">این ستاره کدام است؟</text>
        </Frame>
      );
    case 'crux':
      return (
        <Frame label="صلیب جنوبی در آسمان نیم‌کرهٔ جنوبی">
          {[[170, 38, 188, 96], [130, 92, 198, 84], [188, 96, 170, 150], [188, 96, 198, 84]].map(([x1, y1, x2, y2], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(150,190,255,0.5)" strokeWidth="1.5" strokeLinecap="round" />
          ))}
          <Star x={170} y={38} r={4.8} color="#ffffff" glow />
          <Star x={170} y={150} r={4.2} color="#ffffff" />
          <Star x={130} y={92} r={3.4} color="#dbe8ff" />
          <Star x={198} y={84} r={3.4} color="#dbe8ff" />
          <Star x={190} y={120} r={2.6} color="#e6efff" />
          <line x1="170" y1="38" x2="170" y2="192" stroke="#ffd166" strokeWidth="1.6" strokeDasharray="5 6" opacity="0.85" />
          <path d="M170 198 L164 186 L176 186 Z" fill="#ffd166" />
          <Star x={104} y={168} r={3} color="#ffffff" />
          <Star x={116} y={190} r={2.8} color="#ffffff" />
          <Star x={100} y={202} r={2.4} color="#dbe8ff" />
          <text x="252" y="188" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">راهنمای یافتن جنوب در نیم‌کرهٔ جنوبی</text>
        </Frame>
      );
    case 'venus-morning':
      return (
        <Frame label="ناهید در روشنایی بامداد پیش از طلوع خورشید">
          <Horizon y={172} />
          <rect x="0" y="118" width="360" height="54" fill="url(#navd-twilight)" />
          <circle cx="268" cy="182" r="44" fill="url(#navd-glow)" opacity="0.9" />
          <circle cx="268" cy="184" r="22" fill="url(#navd-sun)" />
          <circle cx="138" cy="84" r="38" fill="url(#navd-venus)" />
          <circle cx="138" cy="84" r="5" fill="#ffffff" />
          <text x="180" y="200" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">پیش از طلوع خورشید، ناهید در کدام سمت آسمان است؟</text>
        </Frame>
      );
    case 'triangle':
    default:
      return (
        <Frame label="سه ستارهٔ درخشان مثلث تابستانی">
          <polygon points="108,54 248,72 184,160" fill="rgba(111,214,255,0.07)" stroke="rgba(120,200,255,0.5)" strokeWidth="1.8" strokeDasharray="6 5" strokeLinejoin="round" />
          <circle cx="108" cy="54" r="30" fill="url(#navd-blue)" />
          <Star x={108} y={54} r={5} color="#eaf2ff" />
          <Star x={248} y={72} r={4.6} color="#fff4de" />
          <Star x={184} y={160} r={4.4} color="#e8f1ff" />
          <text x="108" y="28" textAnchor="middle" className="navd-txt" fontSize="12" fill="#c9d6f6">؟</text>
          <text x="270" y="70" textAnchor="middle" className="navd-txt" fontSize="12" fill="#c9d6f6">؟</text>
          <text x="208" y="174" textAnchor="middle" className="navd-txt" fontSize="12" fill="#c9d6f6">؟</text>
          <text x="180" y="204" textAnchor="middle" className="navd-txt" fontSize="11" fill="#c9d6f6">نام این سه ستاره چیست؟</text>
        </Frame>
      );
  }
}
