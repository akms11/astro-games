import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import SkyBackdrop from './SkyBackdrop.jsx';
import {
  AlienPreview,
  AuroraPreview,
  BlackholePreview,
  BrandMark,
  CrescentPreview,
  EarthMotionPreview,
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
  StarLifePreview,
  TransitPreview,
  WorkshopPreview,
  ZodiacPreview,
} from './previews.jsx';
import { getAllBest } from '../utils/storage.js';
import { toFa } from '../utils/format.js';

const REPO_URL = 'https://github.com/akms11/astro-games';

function GithubIcon({ size = 16 }) {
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

  const { primary, more } = useMemo(() => {
    const meteorBest = Math.max(best.meteor.easy, best.meteor.medium, best.meteor.hard);
    const primaryList = [
      {
        no: '۰۱',
        id: 'workshop',
        href: '#/workshop',
        title: 'کارگاه منظومه شمسی',
        subtitle: 'ساختار و لایه‌های خورشید، ماه و سیارات را لایه‌به‌لایه کاوش کن',
        preview: <WorkshopPreview />,
        duration: '۸ تا ۱۲ دقیقه',
        levels: '۱۰ جسم + ۴۲ لایه + چالش',
        best: best.workshop,
        cats: ['2d'],
        isNew: true,
      },
      {
        no: '۰۲',
        id: 'skydome',
        href: '#/skydome',
        title: 'چرخ آسمان',
        subtitle: 'گنبد زندهٔ آسمان با صورت‌های فصلی، ۱۲ صورت دایرةالبروج و مسیرها',
        preview: <SkydomePreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۴ فصل + مسیرها + صورت‌های دایرةالبروج',
        best: best.skydome,
        cats: ['3d'],
      },
      {
        no: '۰۳',
        id: 'eclipse',
        href: '#/eclipse',
        title: 'سایه‌های ماه و خورشید',
        subtitle: 'آزمایشگاه سه‌بعدی خورشیدگرفتگی و ماه‌گرفتگی',
        preview: <EclipsePreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۲ حالت + ۷ پرسش',
        best: best.eclipse,
        cats: ['3d'],
      },
      {
        no: '۰۴',
        id: 'moon',
        href: '#/moon',
        title: 'راز فازهای ماه',
        subtitle: 'آزمایشگاه تعاملی ماه، زمین و خورشید',
        preview: <MoonPreview />,
        duration: '۸ تا ۱۲ دقیقه',
        levels: '۲ حالت',
        best: best.moon,
        cats: ['3d'],
      },
      {
        no: '۰۵',
        id: 'navigation',
        href: '#/navigation',
        title: 'قطب‌نمای آسمان',
        subtitle: 'گنبد سه‌بعدی آسمان و ۱۶ پرسش جهت‌یابی',
        preview: <NavigationPreview />,
        duration: '۶ تا ۹ دقیقه',
        levels: '۱۰ پرسش در هر دور',
        best: best.navigation,
        cats: ['3d'],
      },
      {
        no: '۰۶',
        id: 'geocentric',
        href: '#/geocentric',
        title: 'مدل زمین مرکزی',
        subtitle: 'فلک‌های سه‌بعدی بطلمیوسی، مدار خورشید و مقایسهٔ چرخش محوری سیارات',
        preview: <GeocentricPreview />,
        duration: '۶ تا ۹ دقیقه',
        levels: '۵ سیاره + خورشید + چرخش ۸ سیاره',
        best: best.geocentric,
        cats: ['3d'],
      },
      {
        no: '۰۷',
        id: 'zodiac',
        href: '#/zodiac',
        title: 'دایرةالبروج و مدار زمین',
        subtitle: 'شبیه‌ساز تعاملی مدار زمین و دوازده برج فلکی',
        preview: <ZodiacPreview />,
        duration: '۱۰ تا ۱۵ دقیقه',
        levels: '۶ مرحله',
        best: best.zodiac,
        cats: ['3d'],
      },
      {
        no: '۰۸',
        id: 'constellation',
        href: '#/constellation',
        title: 'خط‌نگار صورفلکی آسمان',
        subtitle: 'صورت‌های فلکی را ستاره به ستاره رسم کن و هنر اسطوره‌ای‌شان را ببین',
        preview: <ConstellationPreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۸ یا ۱۳ صورت فلکی',
        best: best.constellation,
        cats: ['2d'],
      },
      {
        no: '۰۹',
        id: 'meteor',
        href: '#/meteor',
        title: 'شکارچی کانون بارش‌ها',
        subtitle: 'ردیابی کانون بارش‌های شهابی در گنبد واقعی آسمان',
        preview: <MeteorPreview />,
        duration: '۸ تا ۱۲ دقیقه',
        levels: '۳ سطح',
        best: meteorBest,
        cats: ['3d'],
      },
      {
        no: '۱۰',
        id: 'rover',
        href: '#/rover',
        title: 'ماه‌نورد',
        subtitle: 'رانندگی سوم‌شخص در پهنهٔ ماه با ۴۱ دهانهٔ نام‌دار',
        preview: <RoverPreview />,
        duration: '۳ تا ۶ دقیقه',
        levels: '۱۲ مأموریت',
        best: best.rover,
        cats: ['3d'],
      },
      {
        no: '۱۱',
        id: 'saturn',
        href: '#/saturn',
        title: 'بال‌های کیوان',
        subtitle: 'پرواز آزاد و بی‌پایان در حلقه‌های کیوان',
        preview: <SaturnPreview />,
        duration: 'بی‌پایان',
        levels: 'سفر آزاد',
        best: best.saturn,
        cats: ['3d'],
      },
      {
        no: '۱۲',
        id: 'blackhole',
        href: '#/blackhole',
        title: 'لبهٔ افق',
        subtitle: 'شبیه‌سازی سیاه‌چاله و مأموریت کاوشگر مداری',
        preview: <BlackholePreview />,
        duration: '۳ تا ۶ دقیقه',
        levels: '۱۶ بستهٔ داده',
        best: best.blackhole,
        cats: ['3d'],
      },
    ];
    const moreList = [
      {
        no: '۱۳',
        id: 'earthmotion',
        href: '#/earthmotion',
        title: 'چرخش و گردش زمین',
        subtitle: 'حرکت وضعی و انتقالی؛ روز نجومی، سال، کجی محور و فصل‌ها',
        preview: <EarthMotionPreview />,
        duration: '۶ تا ۹ دقیقه',
        levels: '۲ بخش + آزمون',
        best: best.earthmotion,
        cats: ['2d'],
        isNew: true,
      },
      {
        no: '۱۴',
        id: 'crescent',
        href: '#/crescent',
        title: 'رصد هلال ماه نو',
        subtitle: 'غروب خورشید و ماه، فرصت رصد و جدایی زاویه‌ای برای شهرهای ایران',
        preview: <CrescentPreview />,
        duration: '۸ تا ۱۲ دقیقه',
        levels: '۱۲ ماه قمری + ۳۴ شهر + چالش',
        best: best.crescent,
        cats: ['2d'],
        isNew: true,
      },
      {
        no: '۱۵',
        id: 'starlife',
        href: '#/starlife',
        title: 'زندگی ستاره‌ها',
        subtitle: 'از تولد تا مرگ ستاره؛ سه سرنوشت بر پایهٔ جرم و جایگاه خورشید',
        preview: <StarLifePreview />,
        duration: '۶ تا ۱۰ دقیقه',
        levels: '۳ شاخه + ۷ یا ۶ مرحله + آزمون',
        best: best.starlife,
        cats: ['2d'],
        isNew: true,
      },
      {
        no: '۱۶',
        id: 'aurora',
        href: '#/aurora',
        title: 'خورشید و شفق‌های قطبی',
        subtitle: 'از لکه‌های خورشیدی و باد خورشیدی تا مغناطیس زمین، وان‌آلن و شفق',
        preview: <AuroraPreview />,
        duration: '۷ تا ۱۲ دقیقه',
        levels: '۶ مرحله + شبیه‌سازی زنده',
        best: best.aurora,
        cats: ['2d'],
        isNew: true,
      },
      {
        no: '۱۷',
        id: 'transit',
        href: '#/transit',
        title: 'گذر عطارد و ناهید',
        subtitle: 'گذر از مقابل خورشید؛ مدار مایل، گره‌ها و گذرهای واقعی',
        preview: <TransitPreview />,
        duration: '۶ تا ۹ دقیقه',
        levels: '۲ سیاره + گذرهای واقعی + چالش',
        best: best.transit,
        cats: ['2d'],
        isNew: true,
      },
      {
        no: '۱۸',
        id: 'solar',
        href: '#/solar',
        title: 'کارآگاه منظومه شمسی',
        subtitle: 'کاوش منظومه، کمربند کویپر، ابر اورت و دنباله‌دارها',
        preview: <SolarPreview />,
        duration: '۱۲ تا ۱۸ دقیقه',
        levels: '۱۹ معما + کاوش آزاد',
        best: best.solar,
        cats: ['3d'],
      },
      {
        no: '۱۹',
        id: 'aliens',
        href: '#/aliens',
        title: 'نبرد بیگانگان',
        subtitle: 'نبرد در چهار دنیای منظومه با موجوداتی از جنس محیط هر سیاره',
        preview: <AlienPreview />,
        duration: '۵ تا ۱۰ دقیقه',
        levels: '۳ کندو + ۲ غول',
        best: best.aliens,
        cats: ['3d'],
      },
    ];
    return { primary: primaryList, more: moreList };
  }, [best]);

  const filterFn = (g) => filter === 'all' || g.cats.includes(filter);
  const filteredPrimary = primary.filter(filterFn);
  const filteredMore = more.filter(filterFn);

  const renderCard = (g) => (
    <a key={g.id} href={g.href} className="game-card" aria-label={`${g.title} — ${g.subtitle}`}>
      <div className="game-card__preview">
        <span className="game-card__plate" aria-hidden="true">{g.no}</span>
        <div className="game-card__art">{g.preview}</div>
      </div>
      <div className="game-card__body">
        <div className="game-card__head">
          <h3 className="game-card__title">{g.title}</h3>
          {g.isNew && <span className="game-card__new">تازه</span>}
          {g.best > 0 && <span className="game-card__best">رکورد {toFa(g.best)}</span>}
        </div>
        <p className="game-card__sub">{g.subtitle}</p>
        <p className="game-card__level">{g.levels}</p>
        <div className="game-card__foot">
          <span className="game-card__meta">
            <span>{g.cats.includes('3d') ? 'سه‌بعدی' : 'دوبعدی'}</span>
            <span aria-hidden="true">·</span>
            <span>{g.duration}</span>
          </span>
          <span className="game-card__play">
            ورود به بازی
            <ArrowLeft size={16} aria-hidden="true" />
          </span>
        </div>
      </div>
    </a>
  );

  const scrollTo = (id) => (e) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="landing">
      <SkyBackdrop />

      <header className="landing-nav">
        <a className="landing-brand" href="#/" aria-label="رصدخانه بازی‌ها — صفحه اصلی">
          <BrandMark size={30} />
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
          <a
            className="landing-iconlink"
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="مخزن پروژه در گیت‌هاب"
            title="گیت‌هاب"
          >
            <GithubIcon size={16} />
          </a>
          <a className="l-btn l-btn--primary l-btn--sm" href="#/workshop">
            شروع کاوش
          </a>
        </div>
      </header>

      <main className="landing-main">
        {/* ================= هیرو ================= */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <span className="eyebrow">رصدخانهٔ بازی‌های نجومی</span>
            <h1 id="hero-title" className="hero__title">
              آسمان را از نزدیک ببین،
              <br />
              نجوم را بازی کن
            </h1>
            <div className="hero__lead">
              <p>
                نوزده بازی تعاملی برای شناختن آسمان؛ از کارگاه منظومهٔ شمسی و گرفتگی‌های ماه و خورشید تا هلال ماه،
                زندگی ستاره‌ها، شفق‌های قطبی، گذر سیارات و لبهٔ سیاه‌چاله.
              </p>
              <p>صحنه را بچرخان، اهرم‌ها را جابه‌جا کن و بدون نصب و ثبت‌نام شروع کن.</p>
            </div>
            <div className="hero__cta">
              <a className="l-btn l-btn--primary l-btn--lg" href="#/workshop">
                شروع کاوش
              </a>
              <a className="l-btn l-btn--quiet l-btn--lg" href="#games" onClick={scrollTo('games')}>
                دیدن بازی‌ها
              </a>
            </div>
          </div>

          <div className="hero__art">
            <HeroOrrery />
          </div>
        </section>

        {/* ================= نوار آمار ================= */}
        <section className="stats-strip" aria-label="آمار رصدخانه">
          <div className="stat-item">
            <span className="stat-item__num">۱۹</span>
            <span className="stat-item__lbl">بازی تعاملی</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__num">۱۲۰+</span>
            <span className="stat-item__lbl">موضوع نجومی</span>
          </div>
          <div className="stat-item">
            <span className="stat-item__num">۱۲</span>
            <span className="stat-item__lbl">صحنهٔ سه‌بعدی <bdi>WebGL</bdi></span>
          </div>
          <div className="stat-item">
            <span className="stat-item__num">۰</span>
            <span className="stat-item__lbl">نصب یا ثبت‌نام</span>
          </div>
        </section>

        {/* ================= بازی‌ها ================= */}
        <section className="games-section" id="games" aria-labelledby="games-title">
          <div className="section-head">
            <div className="section-head__text">
              <span className="eyebrow">بازی‌ها</span>
              <h2 id="games-title" className="section-title">از کدام گوشهٔ آسمان شروع می‌کنی؟</h2>
              <p className="section-lead">
                هر بازی یک سفر کوتاه است؛ رکوردت در همین مرورگر می‌ماند تا هر وقت برگشتی ادامه بدهی.
              </p>
            </div>
            <div className="filter-row" role="group" aria-label="دسته‌بندی بازی‌ها">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  className={`filter-btn ${filter === f.id ? 'active' : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="games-grid games-grid--rows">
            {filteredPrimary.map(renderCard)}
          </div>

          {filteredMore.length > 0 && (
            <>
              <div className="section-head games-more-head">
                <div className="section-head__text">
                  <span className="eyebrow">تازه‌ها و بازی‌های بیشتر</span>
                  <h2 className="section-title section-title--sm">بازی‌های تازه و دیگر گوشه‌های آسمان</h2>
                  <p className="section-lead">
                    پنج بازی تازه برای شناخت زمین، هلال ماه، زندگی ستاره‌ها، شفق‌های قطبی و گذر سیارات؛ به‌همراه کارآگاه منظومه و نبرد بیگانگان.
                  </p>
                </div>
              </div>
              <div className="games-grid games-grid--rows">
                {filteredMore.map(renderCard)}
              </div>
            </>
          )}
        </section>

        {/* ================= چطور بازی کنیم ================= */}
        <section className="how-section" id="how" aria-labelledby="how-title">
          <div className="section-head">
            <div className="section-head__text">
              <span className="eyebrow">مسیر کاوش</span>
              <h2 id="how-title" className="section-title">یادگیری نجوم در سه قدم</h2>
            </div>
          </div>
          <div className="how-grid">
            <article className="how-card">
              <span className="how-card__num">۰۱</span>
              <h3>بازی‌ات را انتخاب کن</h3>
              <p>
                از گرفتگی‌ها و صورت‌های فلکی تا منظومهٔ شمسی و سیاه‌چاله؛ هر بازی یک موضوع را با تصویر و تعامل نشان
                می‌دهد.
              </p>
            </article>
            <article className="how-card">
              <span className="how-card__num">۰۲</span>
              <h3>بکش، بگرد، کشف کن</h3>
              <p>صحنه‌های سه‌بعدی را بچرخان، اهرم‌ها را جابه‌جا کن و معمای هر مرحله را حل کن.</p>
            </article>
            <article className="how-card">
              <span className="how-card__num">۰۳</span>
              <h3>ستاره بگیر و رکورد بزن</h3>
              <p>در پایان هر بازی بر اساس دقتت ستاره می‌گیری و رکوردت روی همین دستگاه می‌ماند.</p>
            </article>
          </div>
          <div className="learn-note">
            <p>
              <strong>مناسب کلاس و خانه:</strong> هر نوزده بازی بدون نصب و بدون اینترنت اضافه اجرا می‌شوند، داده‌ای جمع
              نمی‌کنند و رکوردها فقط روی همین دستگاه می‌مانند.
            </p>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__brand">
          <BrandMark size={26} />
          <div>
            <strong>رصدخانه بازی‌ها</strong>
            <span>ساخته‌شده برای عاشقان آسمان شب</span>
          </div>
        </div>
        <div className="landing-footer__links">
          <a href="#games" onClick={scrollTo('games')}>بازی‌ها</a>
          <a href="#how" onClick={scrollTo('how')}>راهنما</a>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            <GithubIcon size={16} />
            گیت‌هاب
          </a>
        </div>
      </footer>
    </div>
  );
}
