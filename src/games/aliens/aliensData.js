// داده‌های بازی «نبرد بیگانگان»: موج‌ها، غول‌ها و مشخصات دشمنان

export const WAVE_COUNT = 12;

export const WAVES = [
  {
    id: 1,
    title: 'گشت مرزی',
    hint: 'خزنده‌های اولین دسته از دهانهٔ تاریک بیرون می‌آیند.',
    spawns: [
      { type: 'crawler', count: 6 },
    ],
    spawnGap: 0.72,
    maxAlive: 6,
  },
  {
    id: 2,
    title: 'سایه‌های دره',
    hint: 'کمانه‌دارها از دور گلولهٔ اسیدی شلیک می‌کنند؛ مدام در حرکت باش.',
    spawns: [
      { type: 'crawler', count: 6 },
      { type: 'spitter', count: 3 },
    ],
    spawnGap: 0.7,
    maxAlive: 8,
  },
  {
    id: 3,
    title: 'هجوم سریع',
    hint: 'گله‌ای بزرگ از خزنده‌ها؛ شلیک پیوسته و دَش را یادت نرود.',
    spawns: [
      { type: 'crawler', count: 12 },
      { type: 'spitter', count: 2 },
    ],
    spawnGap: 0.44,
    maxAlive: 10,
  },
  {
    id: 4,
    title: 'غول سنگی',
    hint: 'نخستین غول: زره‌اش ضخیم است و ضربه‌اش زمین را می‌لرزاند!',
    spawns: [
      { type: 'brute', count: 1, boss: true, name: 'غول سنگی' },
      { type: 'crawler', count: 4 },
    ],
    spawnGap: 0.9,
    maxAlive: 6,
  },
  {
    id: 5,
    title: 'باران اسید',
    hint: 'کمانه‌دارها زیاد شده‌اند؛ با دَش از گلوله‌های اسیدی جا خالی بده.',
    spawns: [
      { type: 'spitter', count: 6 },
      { type: 'crawler', count: 4 },
    ],
    spawnGap: 0.68,
    maxAlive: 9,
  },
  {
    id: 6,
    title: 'دو غول',
    hint: 'دو غول سنگی هم‌زمان همراه گله‌ای از خزنده‌ها.',
    spawns: [
      { type: 'brute', count: 2 },
      { type: 'crawler', count: 8 },
    ],
    spawnGap: 0.78,
    maxAlive: 8,
  },
  {
    id: 7,
    title: 'طوفان دهانه‌ها',
    hint: 'از هر سمت هجوم می‌آورند؛ مرکز میدان را رها نکن.',
    spawns: [
      { type: 'crawler', count: 12 },
      { type: 'spitter', count: 4 },
    ],
    spawnGap: 0.42,
    maxAlive: 12,
  },
  {
    id: 8,
    title: 'ملکهٔ کندو',
    hint: 'ملکه با رگبار گلوله‌های اسیدی و احضار سرباز تازه مبارزه می‌کند!',
    spawns: [
      { type: 'queen', count: 1, boss: true, name: 'ملکهٔ کندو' },
      { type: 'crawler', count: 4 },
    ],
    spawnGap: 1.0,
    maxAlive: 9,
  },
  {
    id: 9,
    title: 'زره‌های سنگین',
    hint: 'غول‌ها و کمانه‌دارها با هم؛ اول کمانه‌دارها را بزن.',
    spawns: [
      { type: 'brute', count: 2 },
      { type: 'spitter', count: 5 },
    ],
    spawnGap: 0.78,
    maxAlive: 9,
  },
  {
    id: 10,
    title: 'موج بی‌پایان',
    hint: 'گله‌ای بی‌شمار از هر نوع؛ ضریب را زنده نگه دار.',
    spawns: [
      { type: 'crawler', count: 16 },
      { type: 'spitter', count: 5 },
      { type: 'brute', count: 1 },
    ],
    spawnGap: 0.34,
    maxAlive: 14,
  },
  {
    id: 11,
    title: 'ارتش سایه',
    hint: 'دو غول با محافظت کمانه‌دارها؛ نفس عمیق بکش و بجنگ.',
    spawns: [
      { type: 'brute', count: 2 },
      { type: 'spitter', count: 6 },
      { type: 'crawler', count: 8 },
    ],
    spawnGap: 0.54,
    maxAlive: 12,
  },
  {
    id: 12,
    title: 'سالار بیگانگان',
    hint: 'آخرین نبرد: سالار بیگانگان با همهٔ نیروهایش آمده است!',
    spawns: [
      { type: 'overlord', count: 1, boss: true, name: 'سالار بیگانگان' },
      { type: 'spitter', count: 4 },
      { type: 'crawler', count: 6 },
    ],
    spawnGap: 0.8,
    maxAlive: 10,
  },
];

export const ENEMIES = {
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
    desc: 'آهسته اما بسیار مقاوم است؛ وقتی نزدیک شد کوبه‌اش موج انفجاری می‌سازد. با دَش فرار کن.',
    score: 400,
  },
  queen: {
    fa: 'ملکهٔ کندو',
    desc: 'غول موج هشتم: رگبار شعاعی گلولهٔ اسیدی می‌بارد و سرباز تازه احضار می‌کند.',
    score: 900,
  },
  overlord: {
    fa: 'سالار بیگانگان',
    desc: 'غول پایانی: شارژ می‌کند، رگبار می‌زند و نیرو احضار می‌کند. با دَش از مسیرش خارج شو.',
    score: 1600,
  },
};
