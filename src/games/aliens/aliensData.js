// داده‌های بازی «نبرد بیگانگان»: کندوها، غول‌ها و مشخصات دشمنان

export const HIVES = [
  { id: 'west', name: 'کندوی غربی', x: -48, z: -34, hp: 300 },
  { id: 'east', name: 'کندوی شرقی', x: 54, z: -12, hp: 340 },
  { id: 'north', name: 'کندوی شمالی', x: 4, z: 58, hp: 380 },
];

export const BOSSES = {
  queen: { name: 'ملکهٔ کندو', hp: 850 },
  overlord: { name: 'سالار بیگانگان', hp: 1500 },
};

export const ENEMIES = {
  hive: {
    fa: 'کندوی بیگانگان',
    desc: 'ساختار زنده‌ای که پیوسته سرباز تولید می‌کند و نگهبانی غول‌سنگی دارد؛ هر سه کندو را نابود کن تا راه غول‌ها باز شود.',
    score: 800,
  },
  crawler: {
    fa: 'خزندهٔ بنفش',
    desc: 'سریع و گروهی حمله می‌کند؛ با شلیک پیوسته پیش از رسیدن زمین‌گیرش کن.',
    score: 100,
  },
  spitter: {
    fa: 'کمانه‌دار اسیدی',
    desc: 'در آسمان شناور است و از فاصلهٔ دور گلولهٔ اسیدی می‌زند؛ اول او را هدف بگیر.',
    score: 150,
  },
  brute: {
    fa: 'غول سنگی',
    desc: 'نگهبان کندوهاست؛ آهسته اما بسیار مقاوم است و کوبه‌اش موج انفجاری می‌سازد. با دَش فرار کن.',
    score: 350,
  },
  queen: {
    fa: 'ملکهٔ کندو',
    desc: 'با نابودی دومین کندو می‌آید: رگبار شعاعی گلولهٔ اسیدی می‌بارد و سرباز تازه احضار می‌کند.',
    score: 1000,
  },
  overlord: {
    fa: 'سالار بیگانگان',
    desc: 'پس از نابودی هر سه کندو و ملکه ظاهر می‌شود: شارژ می‌کند، رگبار می‌زند و نیرو احضار می‌کند. با دَش از مسیرش خارج شو.',
    score: 1800,
  },
};

/* ============================================================
   میدان‌های نبرد: چهار دنیای منظومهٔ شمسی با ویژگی‌های جوی و سطحی
   رنگ‌ها و پارامترهای محیطی از داده‌های واقعی هر دنیا الگو گرفته‌اند.
============================================================ */
export const BATTLE_PLANETS = [
  {
    id: 'mars',
    fa: 'مریخ',
    en: 'Mars',
    kind: 'سیاره',
    color: '#ff8a5c',
    accent: '#ffb347',
    tagline: 'بیابان سرخ، توفان گردوخاک و آسمان نارنجی',
    desc: 'مریخ دنیای سرد و خشکی است با خاک سرخ اکسید آهن، دهانه‌ها و تپه‌های شنی. جو رقیقش دید را باز می‌گذارد، اما گردوخاک نارنجی همه‌جا را رنگ می‌زند.',
    stats: [
      ['گرانش', '۳٫۷ m/s² (۰٫۳۸ زمین)'],
      ['دما', 'میانگین −۶۳°C (از −۱۴۰ تا ۲۰°C)'],
      ['فشار جو', '≈ ۰٫۶٪ زمین؛ ۹۵٪ دی‌اکسید کربن'],
      ['بارش و هوا', 'توفان گردوخاک، برف یخ خشک و ابرهای نازک'],
    ],
    facts: [
      'بلندترین آتشفشان منظومه، المپوس مونس، و ژرف‌ترین درهٔ مارینر در مریخ‌اند.',
      'دو قمر کوچک فوبوس و دیموس احتمالاً سیارک‌های اسیرشده‌اند.',
    ],
    env: {
      skyDayZ: '#3b2b4a', skyDayH: '#d18a58', skyNightZ: '#060716', skyNightH: '#241318',
      twilightCol: '#ff8a55', hazeDay: '#8a5238', hazeNight: '#2a1a2e',
      fogDay: '#8a4c32', fogNight: '#120b18', fogDensity: 0.0038,
      sunColor: '#ffe4c8', sunWarm: '#ff9e6a', sunIntensity: 2.3, sunGlow: '#ffd9b0', sunCore: '#fff4e6', sunScale: 1.0,
      hemiSkyDay: '#c89a8a', hemiSkyNight: '#2a1c40', hemiGndDay: '#4a2c22', hemiGndNight: '#160e16',
      envMapTop: '#1a1430', envMapHorizon: '#b06a48', envMapBottom: '#2a1814', envMapSun: '#ffd2a8',
      terrainBase: [0.72, 0.36, 0.22], terrainAccent: [0.86, 0.52, 0.3], terrainRim: [0.5, 0.3, 0.24],
      ground: {
        base: '#3a2218', light: 'rgba(150,86,56,0.24)', dark: 'rgba(28,16,12,0.28)', crack: 'rgba(18,10,8,0.8)',
        veinA: 'rgba(255,150,80,0.48)', glowA: '#ff9a4a', veinB: 'rgba(150,86,60,0.45)', glowB: '#8a5038',
      },
      rock: [0.62, 0.36, 0.25],
      showRingedPlanet: false, showNebula: true, starMode: 'night', showMoons: true,
      fov: 50, emissiveBase: 0.28, emissiveDark: 0.6,
    },
  },
  {
    id: 'venus',
    fa: 'ناهید',
    en: 'Venus',
    kind: 'سیاره',
    color: '#f0c060',
    accent: '#ff9838',
    tagline: 'کورهٔ داغ زیر ابرهای اسید سولفوریک',
    desc: 'ناهید خواهر دوقلوی زمین است که به جهنم تبدیل شده: جو ۹۲ برابری دی‌اکسید کربن، فشار خردکننده و دمای ۴۶۵ درجه. آسمان شبانه‌روزش از ابرهای زرد-نارنجی اسیدی پوشیده است و دید در آن کوتاه و غبارآلود است.',
    stats: [
      ['گرانش', '۸٫۹ m/s² (۰٫۹۰ زمین)'],
      ['دما', '≈ ۴۶۵°C در سطح؛ تقریباً ثابت'],
      ['فشار جو', '≈ ۹۲ برابر زمین؛ ۹۶٪ دی‌اکسید کربن'],
      ['بارش و هوا', 'باران اسید سولفوریک که پیش از رسیدن به سطح بخار می‌شود'],
    ],
    facts: [
      'ابرهای اسیدی جو ناهید را چند لایه می‌پوشانند و بیشتر نور خورشید را بازمی‌تابانند.',
      'در ناهید خورشید از مغرب طلوع و از مشرق غروب می‌کند، چون برخلاف زمین می‌چرخد.',
    ],
    env: {
      skyDayZ: '#7a431f', skyDayH: '#f0b25c', skyNightZ: '#2a140e', skyNightH: '#6a3418',
      twilightCol: '#ffb060', hazeDay: '#c08040', hazeNight: '#5a2a18',
      fogDay: '#a26430', fogNight: '#3a1c14', fogDensity: 0.0078,
      sunColor: '#ffdca8', sunWarm: '#ff9a4a', sunIntensity: 1.8, sunGlow: '#ffd08a', sunCore: '#fff2d0', sunScale: 0.85,
      hemiSkyDay: '#e0b070', hemiSkyNight: '#5a3020', hemiGndDay: '#4a2a1c', hemiGndNight: '#22120e',
      envMapTop: '#3a1e14', envMapHorizon: '#c08048', envMapBottom: '#1c0e0a', envMapSun: '#ffc070',
      terrainBase: [0.46, 0.34, 0.28], terrainAccent: [0.62, 0.46, 0.34], terrainRim: [0.36, 0.26, 0.2],
      ground: {
        base: '#2e2420', light: 'rgba(110,86,68,0.22)', dark: 'rgba(18,14,12,0.3)', crack: 'rgba(12,9,8,0.8)',
        veinA: 'rgba(255,170,70,0.55)', glowA: '#ff9a3a', veinB: 'rgba(200,90,40,0.45)', glowB: '#c25a28',
      },
      rock: [0.45, 0.36, 0.3],
      showRingedPlanet: false, showNebula: false, starMode: 'never', showMoons: false,
      fov: 44, emissiveBase: 0.32, emissiveDark: 0.55,
    },
  },
  {
    id: 'mercury',
    fa: 'عطارد',
    en: 'Mercury',
    kind: 'سیاره',
    color: '#cfc6b8',
    accent: '#8fb8d8',
    tagline: 'سنگ‌های خاکستری زیر آسمان سیاه و خورشید بزرگ',
    desc: 'عطارد کوچک‌ترین و نزدیک‌ترین سیاره به خورشید است؛ تقریباً جوی ندارد، پس آسمانش حتی در روز سیاه و پرستاره است و خورشید در آن چند برابر بزرگ‌تر و سوزان‌تر دیده می‌شود. سطحش پوشیده از دهانه‌ها و دشت‌های سنگی است.',
    stats: [
      ['گرانش', '۳٫۷ m/s² (۰٫۳۸ زمین)'],
      ['دما', '−۱۷۳°C در شب تا ۴۲۷°C در روز'],
      ['فشار جو', 'تقریباً خلأ (ناچیز)'],
      ['بارش و هوا', 'باران ندارد؛ باد خورشیدی ذرات را از سطح می‌روبَد'],
    ],
    facts: [
      'یک روز خورشیدی عطارد (۱۷۶ روز زمینی) از سالش (۸۸ روز) طولانی‌تر است.',
      'خورشید از دید عطارد حدود سه برابر بزرگ‌تر از دید زمین دیده می‌شود.',
    ],
    env: {
      skyDayZ: '#01020a', skyDayH: '#0b0e1c', skyNightZ: '#000004', skyNightH: '#060812',
      twilightCol: '#5a5a6a', hazeDay: '#151522', hazeNight: '#0a0a14',
      fogDay: '#070812', fogNight: '#03040a', fogDensity: 0.0024,
      sunColor: '#fff6e8', sunWarm: '#ffe0b0', sunIntensity: 2.7, sunGlow: '#fff2d8', sunCore: '#ffffff', sunScale: 1.45,
      hemiSkyDay: '#3a3a48', hemiSkyNight: '#14141e', hemiGndDay: '#3a3634', hemiGndNight: '#141214',
      envMapTop: '#02020a', envMapHorizon: '#2a2830', envMapBottom: '#12100e', envMapSun: '#fff0d0',
      terrainBase: [0.58, 0.55, 0.52], terrainAccent: [0.7, 0.66, 0.6], terrainRim: [0.4, 0.38, 0.36],
      ground: {
        base: '#3c3a38', light: 'rgba(140,132,120,0.22)', dark: 'rgba(24,22,20,0.3)', crack: 'rgba(16,14,12,0.85)',
        veinA: 'rgba(210,190,150,0.22)', glowA: '#3a342a', veinB: 'rgba(160,150,130,0.25)', glowB: '#2a2620',
      },
      rock: [0.52, 0.5, 0.47],
      showRingedPlanet: false, showNebula: true, starMode: 'always', showMoons: false,
      fov: 52, emissiveBase: 0.06, emissiveDark: 0.28,
    },
  },
  {
    id: 'titan',
    fa: 'تیتان',
    en: 'Titan',
    kind: 'قمر کیوان',
    color: '#e8a24a',
    accent: '#ffcf7a',
    tagline: 'مه نارنجی، دریای متان و کیوانِ حلقه‌دار در آسمان',
    desc: 'تیتان بزرگ‌ترین قمر کیوان است؛ جوی غلیظ نیتروژنی و مه نارنجی رنگ دارد و باران متان می‌بارد که رودها و دریاچه‌های متان و اتان مایع را می‌سازد. کیوانِ حلقه‌دار از آسمان تیتان بزرگ و باشکوه دیده می‌شود.',
    stats: [
      ['گرانش', '۱٫۳۵ m/s² (۰٫۱۴ زمین)'],
      ['دما', '≈ −۱۷۹°C'],
      ['فشار جو', '≈ ۱٫۵ برابر زمین؛ عمدتاً نیتروژن'],
      ['بارش و هوا', 'باران متان و اتان مایع؛ مه نارنجی غلیظ'],
    ],
    facts: [
      'تیتان تنها قمر شناخته‌شده‌ای است که جو غلیظ و ابرهای فعال دارد.',
      'کاوشگر هویگنس در سال ۲۰۰۵ روی تیتان فرود آمد و سطح سنگی-یخی آن را دید.',
    ],
    env: {
      skyDayZ: '#5a3114', skyDayH: '#e08a35', skyNightZ: '#241206', skyNightH: '#5a2b10',
      twilightCol: '#ffb060', hazeDay: '#a05a22', hazeNight: '#4a2410',
      fogDay: '#a05a24', fogNight: '#3a1c0c', fogDensity: 0.009,
      sunColor: '#ffd29a', sunWarm: '#ff9a40', sunIntensity: 1.5, sunGlow: '#ffc078', sunCore: '#ffe8c0', sunScale: 0.8,
      hemiSkyDay: '#d8a060', hemiSkyNight: '#5a3418', hemiGndDay: '#4a2c16', hemiGndNight: '#1e120a',
      envMapTop: '#3a2010', envMapHorizon: '#b06a30', envMapBottom: '#1a0e08', envMapSun: '#ffb060',
      terrainBase: [0.56, 0.36, 0.2], terrainAccent: [0.82, 0.56, 0.28], terrainRim: [0.46, 0.3, 0.18],
      ground: {
        base: '#33200f', light: 'rgba(130,88,42,0.24)', dark: 'rgba(22,14,8,0.3)', crack: 'rgba(14,9,6,0.85)',
        veinA: 'rgba(255,176,82,0.5)', glowA: '#ff9838', veinB: 'rgba(180,100,44,0.45)', glowB: '#a05624',
      },
      rock: [0.38, 0.28, 0.18],
      showRingedPlanet: true, planetTint: '#fff0d6', ringColA: '#f2d6a8', ringColB: '#c89a70', planetGlowColor: '#e0a060',
      showNebula: false, starMode: 'never', showMoons: false,
      fov: 42, emissiveBase: 0.3, emissiveDark: 0.55,
    },
  },
];

export const PLANET_BY_ID = Object.fromEntries(BATTLE_PLANETS.map((p) => [p.id, p]));
