import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import Landing from './landing/Landing.jsx';
import { ErrorBoundary, GameLoader } from './components/ui.jsx';

const CHUNK_TIMEOUT_MS = 25000;

// اگر دریافت فایل بازی روی اینترنت کند/نیمه‌قطع گیر کند، به‌جای انتظار بی‌پایان خطا بده تا مرز خطا پیام و دکمهٔ تلاش دوباره نشان دهد
function lazyGame(load) {
  return lazy(
    () =>
      new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(new Error('game-chunk-timeout'));
        }, CHUNK_TIMEOUT_MS);
        load().then(
          (mod) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(mod);
          },
          (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(err);
          }
        );
      })
  );
}

const GAME_ROUTES = {
  zodiac: {
    title: 'دایرةالبروج و مدار زمین',
    component: lazyGame(() => import('./games/zodiac/ZodiacGame.jsx')),
  },
  meteor: {
    title: 'شکارچی کانون بارش‌ها',
    component: lazyGame(() => import('./games/meteor/MeteorGame.jsx')),
  },
  solar: {
    title: 'کارآگاه منظومه شمسی',
    component: lazyGame(() => import('./games/solar/SolarGame.jsx')),
  },
  moon: {
    title: 'راز فازهای ماه',
    component: lazyGame(() => import('./games/moon/MoonGame.jsx')),
  },
  constellation: {
    title: 'خط‌نگار آسمان',
    component: lazyGame(() => import('./games/constellation/ConstellationGame.jsx')),
  },
  rover: {
    title: 'ماه‌نورد',
    component: lazyGame(() => import('./games/rover/RoverGame.jsx')),
  },
  saturn: {
    title: 'بال‌های کیوان',
    component: lazyGame(() => import('./games/saturn/SaturnGame.jsx')),
  },
  aliens: {
    title: 'نبرد بیگانگان',
    component: lazyGame(() => import('./games/aliens/AliensGame.jsx')),
  },
  blackhole: {
    title: 'لبهٔ افق',
    component: lazyGame(() => import('./games/blackhole/BlackholeGame.jsx')),
  },
  skydome: {
    title: 'چرخ آسمان',
    component: lazyGame(() => import('./games/skydome/SkyDomeGame.jsx')),
  },
  navigation: {
    title: 'قطب‌نمای آسمان',
    component: lazyGame(() => import('./games/navigation/NavigationGame.jsx')),
  },
  geocentric: {
    title: 'مدل زمین مرکزی',
    component: lazyGame(() => import('./games/geocentric/GeocentricGame.jsx')),
  },
  eclipse: {
    title: 'سایه‌های ماه و خورشید',
    component: lazyGame(() => import('./games/eclipse/EclipseGame.jsx')),
  },
  earthmotion: {
    title: 'انواع حرکت سیاره زمین در فضا',
    component: lazyGame(() => import('./games/earthmotion/EarthMotionGame.jsx')),
  },
  crescent: {
    title: 'رصد هلال ماه نو',
    component: lazyGame(() => import('./games/crescent/CrescentGame.jsx')),
  },
  workshop: {
    title: 'ساختار اجرام منظومه شمسی',
    component: lazyGame(() => import('./games/workshop/WorkshopGame.jsx')),
  },
  starlife: {
    title: 'زندگی ستاره‌ها',
    component: lazyGame(() => import('./games/starlife/StarLifeGame.jsx')),
  },
  aurora: {
    title: 'خورشید و شفق‌های قطبی',
    component: lazyGame(() => import('./games/aurora/AuroraGame.jsx')),
  },
  transit: {
    title: 'گذر عطارد و ناهید',
    component: lazyGame(() => import('./games/transit/TransitGame.jsx')),
  },
  defense: {
    title: 'سپر زمین',
    component: lazyGame(() => import('./games/defense/DefenseGame.jsx')),
  },
};

const BASE_TITLE = 'رصدخانه بازی‌ها | بازی‌های آموزشی نجوم';

function getRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  const key = raw.split(/[/?]/)[0];
  if (key && GAME_ROUTES[key]) return key;
  return 'landing';
}

export default function App() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const onHash = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (route === 'landing') {
      document.title = BASE_TITLE;
    } else {
      document.title = `${GAME_ROUTES[route].title} | رصدخانه بازی‌ها`;
    }
  }, [route]);

  const goHome = useCallback(() => {
    if (window.location.hash === '#/' || window.location.hash === '') {
      setRoute('landing');
    } else {
      window.location.hash = '#/';
    }
  }, []);

  if (route !== 'landing') {
    const entry = GAME_ROUTES[route];
    const Game = entry.component;
    return (
      <ErrorBoundary key={route}>
        <Suspense fallback={<GameLoader />}>
          <Game onExit={goHome} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return <Landing />;
}
