import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Compass,
  Eclipse,
  Gamepad2,
  Hand,
  Layers,
  Orbit,
  Rocket,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import SkyBackdrop from './SkyBackdrop.jsx';
import {
  AlienPreview,
  BlackholePreview,
  BrandMark,
  ConstellationPreview,
  EclipsePreview,
  GeocentricPreview,
  HeroOrrery,
  MeteorPreview,
  MoonPreview,
  NavigationPreview,
  RoverPreview,
  SaturnPreview,
  SkydomePreview,
  SolarPreview,
  ZodiacPreview,
} from './previews.jsx';
import { getAllBest } from '../utils/storage.js';
import { toFa } from '../utils/format.js';

const REPO_URL = 'https://github.com/akms11/astro-games';

function GithubIcon({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2c-3.2.69-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.18-1.49 3.14-1.18 3.14-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.68.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

const FILTERS = [
  { id: 'all', label: 'همه' },
  { id: '3d', label: 'سه‌بعدی' },
  { id: '2d', label: 'دوبعدی' },
];

export default function Landing() {
  const [filter, setFilter] = useState('all');
  const best = useMemo(() => getAllBest(), []);

  const games = useMemo(() => {
    const meteorBest = Math.max(best.meteor.easy, best.meteor.medium, best.meteor.hard);
    return [
      {
        id: 'eclipse',
        href: '#/eclipse',
        title: 'سایه‌های ماه و خورشید',
        subtitle: 'آزمایشگاه سه‌بعدی خورشیدگرفتگی و ماه‌گرفتگی',
        desc: 'با دو اهرمِ گرهٔ مدار و فاصلهٔ ماه، خورشیدگرفتگی کامل، حلقهٔ آتش، گرفتگی هیبرید و جزئی، ماه خونین و ماه‌گرفتگی نیم‌سایه بساز؛ نمای آسمان، محاسبه‌های واقعی و دانشنامهٔ کامل گرفتگی‌ها در انتظار توست.',
        tags: ['سه‌بعدی', '۲ حالت', '۷ حالت آماده', 'دانشنامه'],
        icon: Eclipse,
        accent: '#ffb347',
        accent2: '#ff7a6b',
        preview: <EclipsePreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۲ حالت + ۷ پرسش',
        best: best.eclipse,
        cats: ['3d'],
        isNew: true,
        featured: true,
      },
      {
        id: 'skydome',
        href: '#/skydome',
        title: 'چرخ آسمان',
        subtitle: 'گنبد زندهٔ آسمان با صورت‌های فصلی و مسیرهای خورشید و ماه',
        desc: 'زیر گنبد پرستاره بایست و ببین خورشید، ماه و سیارات چگونه از شرق طلوع و در غرب غروب می‌کنند؛ صورت‌های فلکی هر فصل، ستارهٔ قطبی، دب اکبر و دب اصغر، مسیر روزانهٔ خورشید و ماه و سیارات و دایرةالبروج (مسیر سالانهٔ خورشید) را ببین و فرق چرخش روزانه و حرکت سالانه را کشف کن.',
        tags: ['سه‌بعدی', 'گنبد زنده', 'صورت‌های فصلی', 'مسیرها'],
        icon: Orbit,
        accent: '#6fd6ff',
        accent2: '#ffd166',
        preview: <SkydomePreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۴ فصل + مسیرها',
        best: best.skydome,
        cats: ['3d', 'sky'],
        featured: true,
      },
      {
        id: 'zodiac',
        href: '#/zodiac',
        title: 'دایرةالبروج و مدار زمین',
        subtitle: 'شبیه‌ساز تعاملی مدار زمین و دوازده برج فلکی',
        desc: 'زمین را روی مدارش حرکت بده، چهار نقطهٔ اصلی سال را بشناس و دوازده صورت فلکی را با شکل واقعی‌شان روی حلقهٔ دایرةالبروج بنشان؛ ماه شمسی هر برج و نکته‌های آغاز بهار، تابستان، پاییز و زمستان را هم بخوان.',
        tags: ['سه‌بعدی', '۶ مرحله', 'ماه شمسی', 'کشیدن و رها کردن'],
        icon: Orbit,
        accent: '#ffd166',
        accent2: '#ff9a3c',
        preview: <ZodiacPreview />,
        duration: '۱۰ تا ۱۵ دقیقه',
        levels: '۶ مرحله',
        best: best.zodiac,
        cats: ['3d'],
      },
      {
        id: 'geocentric',
        href: '#/geocentric',
        title: 'فلک بطلمیوس',
        subtitle: 'فلک‌های سه‌بعدی زمین‌مرکزی و مقایسهٔ چرخش محوری سیارات',
        desc: 'زمین را در مرکز عالم بگذار و فلک‌های حامل و تدویر را با عمق سه‌بعدی ببین؛ مسیر حلقه‌ای رجعت هر سیاره را دنبال کن و در نمای «چرخش محوری» هشت سیاره را هم‌زمان روی یک صفحه مقایسه کن: جهت چرخش، دورهٔ شبانه‌روز، سرعت نسبی و چرخش رجعی ناهید و اورانوس.',
        tags: ['سه‌بعدی', 'فلک بطلمیوسی', '۵ سیاره', 'چرخش محوری'],
        icon: Orbit,
        accent: '#ffd166',
        accent2: '#a78bfa',
        preview: <GeocentricPreview />,
        duration: '۶ تا ۹ دقیقه',
        levels: '۵ سیاره + ۸ سیاره در چرخش',
        best: best.geocentric,
        cats: ['3d'],
      },
      {
        id: 'meteor',
        href: '#/meteor',
        title: 'شکارچی کانون بارش‌ها',
        subtitle: 'ردیابی کانون بارش‌های شهابی در گنبد واقعی آسمان',
        desc: 'روی افق بگرد، شب را با نوار ساعت آسمانی جلو ببر و صورت فلکی‌ای را پیدا کن که کانون بارش شهابی در آن است؛ بعد بارش شهاب‌ها را تماشا کن. تاریخ شمسی اوج هر بارش و نام ستاره‌های معروف هر صورت فلکی هم کنارشان نوشته شده است.',
        tags: ['سه‌بعدی', '۳ سطح دشواری', 'تاریخ شمسی', 'آسمان واقعی'],
        icon: Sparkles,
        accent: '#6fd6ff',
        accent2: '#7a8cff',
        preview: <MeteorPreview />,
        duration: '۸ تا ۱۲ دقیقه',
        levels: '۳ سطح',
        best: meteorBest,
        cats: ['3d', 'sky'],
      },
      {
        id: 'navigation',
        href: '#/navigation',
        title: 'قطب‌نمای آسمان',
        subtitle: 'گنبد سه‌بعدی آسمان و ۱۶ پرسش جهت‌یابی',
        desc: 'در یک گنبد زندهٔ سه‌بعدی بگرد، زمان را جلو ببر و حرکت ظاهری ستارگان را ببین؛ با هلال ماه، دب اکبر و ستارهٔ قطبی، ذات‌الکرسی، خوشهٔ پروین، شکارچی، صلیب جنوبی و ناهید جهت شمال، جنوب، مشرق و مغرب را پیدا کن. راهنمای هر جرم و جهت‌های اصلی روی صحنه در دسترس‌اند.',
        tags: ['سه‌بعدی', '۱۶ پرسش', 'گنبد زنده', 'جهت‌یابی'],
        icon: Compass,
        accent: '#a78bfa',
        accent2: '#6fd6ff',
        preview: <NavigationPreview />,
        duration: '۶ تا ۹ دقیقه',
        levels: '۱۰ پرسش در هر دور',
        best: best.navigation,
        cats: ['3d', 'sky'],
      },
      {
        id: 'solar',
        href: '#/solar',
        title: 'کارآگاه منظومه شمسی',
        subtitle: 'کاوش منظومه، کمربند کویپر، ابر اورت و دنباله‌دارها',
        desc: 'در منظومهٔ شمسی زنده بچرخ، به سیاره‌ها، سیارک‌ها و دنیاهای یخی کمربند کویپر (پلوتو، هائومیا، ماکماکه، کوآئوار، ارّوکوث و اریس) نزدیک شو و ابر کروی اورت را ببین؛ مدار سه‌بعدی دنباله‌دارهای معروف مانند هالی، انکه، هیل-باپ و ۶۷پی را با موقعیتشان در تاریخ شمسی دلخواه دنبال کن و در چالش کارآگاه، جسم درست را از روی نشانه‌ها پیدا کن.',
        tags: ['سه‌بعدی', 'کاوش آزاد', 'کویپر و اورت', 'دنباله‌دارها'],
        icon: Orbit,
        accent: '#ff8a5c',
        accent2: '#ffb347',
        preview: <SolarPreview />,
        duration: '۱۲ تا ۱۸ دقیقه',
        levels: '۱۹ معما + کاوش آزاد',
        best: best.solar,
        cats: ['3d'],
      },
      {
        id: 'moon',
        href: '#/moon',
        title: 'راز فازهای ماه',
        subtitle: 'آزمایشگاه تعاملی ماه، زمین و خورشید',
        desc: 'ماه را روی مدارش بچرخان و ببین از دید زمین چه شکلی پیدا می‌کند؛ بعد در چالش، هر فاز را در جایگاه درستش قرار بده و با تأثیرهای ماه بر زمین و جانداران آشنا شو: از جزر و مد و پایداری محور زمین تا ریتم خواب موجودات.',
        tags: ['سه‌بعدی', 'آزمایشگاه تعاملی', '۸ فاز', 'تأثیر بر زمین'],
        icon: Sparkles,
        accent: '#b9c6ff',
        accent2: '#6fd6ff',
        preview: <MoonPreview />,
        duration: '۸ تا ۱۲ دقیقه',
        levels: '۲ حالت',
        best: best.moon,
        cats: ['3d'],
      },
      {
        id: 'constellation',
        href: '#/constellation',
        title: 'خط‌نگار آسمان',
        subtitle: 'صورت‌های فلکی را ستاره به ستاره رسم کن و هنر اسطوره‌ای‌شان را ببین',
        desc: 'نام ستاره‌های معروف کنارشان نوشته شده است؛ روی هر ستاره بزن تا اطلاعاتش را بخوانی، اجرام ژرف‌آسمان هر صورت فلکی را بشناسی و با کامل‌شدن شکل، تصویر اساطیری خوش‌نقش آن را هم‌زمان با خط‌های ستارگان ببینی.',
        tags: ['دوبعدی', '۱۳ صورت فلکی', 'هنر اساطیری', 'اجرام ژرف‌آسمان'],
        icon: Sparkles,
        accent: '#a78bfa',
        accent2: '#6fd6ff',
        preview: <ConstellationPreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۸ یا ۱۳ صورت فلکی',
        best: best.constellation,
        cats: ['2d'],
      },
      {
        id: 'aliens',
        href: '#/aliens',
        title: 'نبرد بیگانگان',
        subtitle: 'نبرد در چهار دنیای منظومه با موجوداتی از جنس محیط هر سیاره',
        desc: 'میدان نبرد را روی مریخ، ناهید، عطارد یا تیتان انتخاب کن؛ اطلاعات کامل محیطی هر دنیا (جو، دما، فشار، ترکیب، سطح، پرتوها و گرانش) در میدان دیده می‌شود و بیگانگان هر سیاره از همان جنس ساخته شده‌اند: موجودات پلاسمایی روی ناهید، زره‌پوشان غبارآلود مریخ، بلورهای تابشی عطارد و یخی‌های متانی تیتان. با دید ۳۶۰ درجه بجنگ و کندوها، ملکه و سالار را شکست بده!',
        tags: ['سه‌بعدی', '۴ سیاره', 'محیط زیستی', 'دید ۳۶۰ درجه'],
        icon: Eclipse,
        accent: '#ff7a8a',
        accent2: '#a78bfa',
        preview: <AlienPreview />,
        duration: '۵ تا ۱۰ دقیقه',
        levels: '۳ کندو + ۲ غول',
        best: best.aliens,
        cats: ['3d'],
      },
      {
        id: 'rover',
        href: '#/rover',
        title: 'ماه‌نورد',
        subtitle: 'رانندگی سوم‌شخص در پهنهٔ ماه با ۴۱ دهانهٔ نام‌دار',
        desc: 'در ۱۲ مأموریت به دهانه‌های نام‌دار ماه سفر کن، از دهانه‌های هدف نمونه بردار و کریستال‌های یخی را جمع کن؛ برای هر دهانه اطلاعات علمی بیشتری بخوان و دهانه‌های دانشمندان ایرانی مانند بیرونی، ابن سینا، خوارزمی، نصیرالدین طوسی، الغ‌بیگ، فرغانی، ابوالوفای بوزجانی، خیام و صوفی (آزوفی) را با نشان سبز بشناس.',
        tags: ['سه‌بعدی', 'سوم‌شخص', '۱۲ مأموریت', 'اطلاعات کامل دهانه‌ها'],
        icon: Rocket,
        accent: '#7fd4ff',
        accent2: '#ffd166',
        preview: <RoverPreview />,
        duration: '۳ تا ۶ دقیقه',
        levels: '۱۲ مأموریت',
        best: best.rover,
        cats: ['3d'],
      },
      {
        id: 'blackhole',
        href: '#/blackhole',
        title: 'لبهٔ افق',
        subtitle: 'شبیه‌سازی سیاه‌چاله و مأموریت کاوشگر مداری',
        desc: 'شیدر رهگیری پرتو، نور را در میدان گرانشی سیاه‌چاله خم می‌کند تا قرص برافزایشی، سایه، حلقهٔ فوتونی و دوپلر نسبیتی را زنده ببینی؛ با راهنمای سریع گام‌به‌گام و حلقهٔ مرز خطر بازی را یاد بگیر، ۱۶ بستهٔ داده را جمع کن و دانشنامهٔ ۱۶ نکته‌ای سیاه‌چاله را بخوان.',
        tags: ['شیدر نسبیتی', 'دانشنامهٔ علمی', '۱۶ بستهٔ داده'],
        icon: Orbit,
        accent: '#ffb060',
        accent2: '#a78bfa',
        preview: <BlackholePreview />,
        duration: '۳ تا ۶ دقیقه',
        levels: '۱۶ بستهٔ داده',
        best: best.blackhole,
        cats: ['3d'],
      },
      {
        id: 'saturn',
        href: '#/saturn',
        title: 'بال‌های کیوان',
        subtitle: 'پرواز آزاد و بی‌پایان در حلقه‌های کیوان',
        desc: 'در یک سفر بی‌پایان دور کیوان آزادانه پرواز کن: از روی حلقه‌های یخی و شکاف کاسینی بگذر، تا نزدیکی سیاره پایین برو و از کنار میماس، انسلادوس، تیتان، کاوشگر کاسینی و دنباله‌دارها رد شو؛ کارت علمی هر جرم، اطلاعات بیشتر قمرها و دانشنامهٔ کیوان را بخوان و در سایهٔ کیوان شبِ مداری را ببین.',
        tags: ['سه‌بعدی', 'سوم‌شخص', 'سفر بی‌پایان', 'دانشنامهٔ کیوان'],
        icon: Rocket,
        accent: '#ffd166',
        accent2: '#a78bfa',
        preview: <SaturnPreview />,
        duration: 'بی‌پایان',
        levels: 'سفر آزاد',
        best: best.saturn,
        cats: ['3d'],
      },
    ];
  }, [best]);

  const filtered = filter === 'all' ? games : games.filter((g) => g.cats.includes(filter));

  const scrollTo = (id) => (e) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="landing">
      <SkyBackdrop />
      <div className="landing-aurora" aria-hidden="true" />

      <header className="landing-nav">
        <a className="landing-brand" href="#/" aria-label="رصدخانه بازی‌ها — صفحه اصلی">
          <BrandMark size={36} />
          <span className="landing-brand__text">
            <strong>رصدخانه بازی‌ها</strong>
            <small>یادگیری نجوم با بازی</small>
          </span>
        </a>
        <nav className="landing-nav__links" aria-label="پیوندهای صفحه اصلی">
          <a href="#games" onClick={scrollTo('games')}>بازی‌ها</a>
          <a href="#how" onClick={scrollTo('how')}>چطور بازی کنیم؟</a>
        </nav>
        <div className="landing-nav__actions">
          <a className="iconbtn" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="مخزن پروژه در گیت‌هاب" title="گیت‌هاب">
            <GithubIcon size={17} />
          </a>
          <a className="btn btn-primary btn-sm landing-nav__cta" href="#/eclipse">
            <Rocket size={14} />
            شروع کاوش
          </a>
        </div>
      </header>

      <main className="landing-main">
        {/* ================= هیرو ================= */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <span className="section-kicker">
              <Sparkles size={14} />
              سیزده بازی تعاملی برای عاشقان آسمان
            </span>
            <h1 id="hero-title" className="hero__title">
              آسمان را <span className="grad-gold">بازی کن</span>،
              <br />
              ستاره‌ها را <span className="grad-cyan">کشف کن</span>.
            </h1>
            <p className="hero__lead">
              از سایه‌های ماه و خورشید و گنبدهای زندهٔ آسمان تا فلک‌های سه‌بعدی بطلمیوس، کمربند کویپر و ابر اورت،
              رانندگی روی ماه، پرواز در حلقه‌های کیوان، نبرد در چهار دنیای منظومه و نگاه به لبهٔ یک سیاه‌چاله؛
              سیزده بازی تعاملی که نجوم را از روی کتاب به وسط آسمان می‌آورند — بدون نصب، بدون ثبت‌نام.
            </p>
            <div className="hero__cta">
              <a className="btn btn-primary btn-lg" href="#/eclipse">
                <Rocket size={18} />
                شروع کاوش
              </a>
              <a className="btn btn-ghost btn-lg" href="#games" onClick={scrollTo('games')}>
                <Gamepad2 size={18} />
                دیدن بازی‌ها
              </a>
            </div>
            <div className="hero__meta">
              <span className="chip cyan"><Layers size={13} /> ۱۳ بازی تعاملی</span>
              <span className="chip gold"><Orbit size={13} /> ۱۲ صحنهٔ سه‌بعدی زنده</span>
              <span className="chip ok"><Star size={13} /> رایگان و بدون نصب</span>
            </div>
          </div>

          <div className="hero__art">
            <HeroOrrery />
            <div className="hero-chip hero-chip--a">
              <span className="hero-chip__icon gold"><Eclipse size={16} /></span>
              <span>
                <strong>سایه‌های گرفتگی</strong>
                <small>کامل، حلقهٔ آتش و ماه خونین</small>
              </span>
            </div>
            <div className="hero-chip hero-chip--b">
              <span className="hero-chip__icon cyan"><Sparkles size={16} /></span>
              <span>
                <strong>آسمان زندهٔ فصلی</strong>
                <small>صورت‌های فلکی و مسیر خورشید و ماه</small>
              </span>
            </div>
            <div className="hero-chip hero-chip--c">
              <span className="hero-chip__icon coral"><Orbit size={16} /></span>
              <span>
                <strong>کویپر، اورت و دنباله‌دارها</strong>
                <small>موقعیت دنباله‌دار در تاریخ دلخواه</small>
              </span>
            </div>
          </div>
        </section>

        {/* ================= نوار آمار ================= */}
        <section className="stats-strip" aria-label="آمار رصدخانه">
          <div className="stat-item">
            <span className="stat-item__num">۱۳</span>
            <span className="stat-item__lbl">بازی تعاملی</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__num">۹۰+</span>
            <span className="stat-item__lbl">موضوع نجومی برای کشف</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__num">۱۲</span>
            <span className="stat-item__lbl">صحنهٔ سه‌بعدی زندهٔ WebGL</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__num">۰</span>
            <span className="stat-item__lbl">نصب و ثبت‌نام</span>
          </div>
        </section>

        {/* ================= بازی‌ها ================= */}
        <section className="games-section" id="games" aria-labelledby="games-title">
          <div className="section-head">
            <div>
              <span className="section-kicker"><Gamepad2 size={14} /> بازی‌ها</span>
              <h2 id="games-title" className="section-title">از کدام گوشه‌ی آسمان شروع می‌کنی؟</h2>
              <p className="section-lead">
                هر بازی یک سفر کوتاه است؛ رکوردت در همین مرورگر ذخیره می‌شود تا هر وقت برگشتی از همان‌جا ادامه بدهی.
              </p>
            </div>
            <div className="filter-row" role="tablist" aria-label="دسته‌بندی بازی‌ها">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  className={`filter-btn ${filter === f.id ? 'active' : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="games-grid">
            {filtered.map((g) => {
              const Icon = g.icon;
              return (
                <a
                  key={g.id}
                  href={g.href}
                  className={`game-card ${g.featured ? 'game-card--featured' : ''}`}
                  style={{ '--accent': g.accent, '--accent2': g.accent2 }}
                  title={g.desc}
                  aria-label={`${g.title} — ${g.subtitle}`}
                >
                  <div className="game-card__preview">
                    <div className="game-card__preview-bg" />
                    <div className="game-card__art">{g.preview}</div>
                    <div className="game-card__badges">
                      <span className="game-badge game-badge--cat">
                        <Icon size={12} />
                        {g.cats.includes('3d') ? 'سه‌بعدی' : 'دوبعدی'}
                      </span>
                      {g.isNew && <span className="game-badge game-badge--new">تازه</span>}
                    </div>
                    {g.best > 0 && (
                      <span className="game-card__best">
                        <Trophy size={12} />
                        رکورد {toFa(g.best)}
                      </span>
                    )}
                  </div>
                  <div className="game-card__body">
                    <div className="game-card__head">
                      <span className="game-card__icon"><Icon size={18} /></span>
                      <h3 className="game-card__title">{g.title}</h3>
                    </div>
                    <p className="game-card__sub">{g.subtitle}</p>
                    <div className="game-card__foot">
                      <span className="game-card__meta">
                        <Clock size={13} />
                        {g.duration}
                        <span className="dot-sep" />
                        <span className="game-card__level">{g.levels}</span>
                      </span>
                      <span className="game-card__play">
                        ورود به بازی
                        <ArrowLeft size={15} />
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* ================= چطور بازی کنیم ================= */}
        <section className="how-section" id="how" aria-labelledby="how-title">
          <div className="section-head section-head--center">
            <div>
              <span className="section-kicker"><Compass size={14} /> مسیر کاوش</span>
              <h2 id="how-title" className="section-title">یادگیری نجوم، در سه قدم ساده</h2>
            </div>
          </div>
          <div className="how-grid">
            <article className="how-card">
              <span className="how-card__num">۰۱</span>
              <span className="how-card__icon"><Gamepad2 size={22} /></span>
              <h3>بازی‌ات را انتخاب کن</h3>
              <p>هر بازی یک موضوع نجومی را با زبان تصویر و تعامل آموزش می‌دهد؛ از گرفتگی‌ها و دایرةالبروج تا دهانه‌های ماه، حلقه‌های کیوان و لبهٔ یک سیاه‌چاله.</p>
            </article>
            <article className="how-card">
              <span className="how-card__num">۰۲</span>
              <span className="how-card__icon"><Hand size={22} /></span>
              <h3>بکش، بگرد، کشف کن</h3>
              <p>صحنه‌های سه‌بعدی را با انگشت یا ماوس بچرخان، اهرم‌ها را جابه‌جا کن و معمای هر مرحله را حل کن؛ روی موبایل هم همه‌چیز برای لمس طراحی شده است.</p>
            </article>
            <article className="how-card">
              <span className="how-card__num">۰۳</span>
              <span className="how-card__icon"><Trophy size={22} /></span>
              <h3>ستاره بگیر و رکورد بزن</h3>
              <p>در پایان هر بازی بر اساس دقتت ستاره می‌گیری؛ رکوردت ذخیره می‌شود تا دفعه بعد بهترش کنی.</p>
            </article>
          </div>
          <div className="learn-note">
            <span className="learn-note__icon"><Users size={20} /></span>
            <p>
              <strong>مناسب کلاس درس و خانه:</strong> هر سیزده بازی بدون نصب و بدون اینترنت اضافه اجرا می‌شوند،
              هیچ داده‌ای از شما جمع‌آوری نمی‌کنند و رکوردها فقط روی همین دستگاه می‌مانند.
            </p>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__brand">
          <BrandMark size={30} />
          <div>
            <strong>رصدخانه بازی‌ها</strong>
            <span>ساخته‌شده برای عاشقان آسمان شب — با React، Three.js و WebGL</span>
          </div>
        </div>
        <div className="landing-footer__links">
          <a href="#games" onClick={scrollTo('games')}>بازی‌ها</a>
          <a href="#how" onClick={scrollTo('how')}>راهنما</a>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            <GithubIcon size={15} />
            گیت‌هاب
          </a>
        </div>
      </footer>
    </div>
  );
}
