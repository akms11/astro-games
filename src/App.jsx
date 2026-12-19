import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import Landing from './landing/Landing.jsx';
import { ErrorBoundary, GameLoader } from './components/ui.jsx';

const GAME_ROUTES = {
  zodiac: {
    title: 'دایرةالبروج و مدار زمین',
    component: lazy(() => import('./games/zodiac/ZodiacGame.jsx')),
  },
  meteor: {
    title: 'شکارچی کانون بارش‌ها',
    component: lazy(() => import('./games/meteor/MeteorGame.jsx')),
  },
  solar: {
    title: 'کارآگاه منظومه شمسی',
    component: lazy(() => import('./games/solar/SolarGame.jsx')),
  },
  moon: {
    title: 'راز فازهای ماه',
    component: lazy(() => import('./games/moon/MoonGame.jsx')),
  },
  constellation: {
    title: 'خط‌نگار آسمان',
    component: lazy(() => import('./games/constellation/ConstellationGame.jsx')),
  },
  rover: {
    title: 'ماه‌نورد',
    component: lazy(() => import('./games/rover/RoverGame.jsx')),
  },
  saturn: {
    title: 'بال‌های کیوان',
    component: lazy(() => import('./games/saturn/SaturnGame.jsx')),
  },
  aliens: {
    title: 'نبرد بیگانگان',
    component: lazy(() => import('./games/aliens/AliensGame.jsx')),
  },
  blackhole: {
    title: 'لبهٔ افق',
    component: lazy(() => import('./games/blackhole/BlackholeGame.jsx')),
  },
  skydome: {
    title: 'چرخ آسمان',
    component: lazy(() => import('./games/skydome/SkyDomeGame.jsx')),
  },
  navigation: {
    title: 'قطب‌نمای آسمان',
    component: lazy(() => import('./games/navigation/NavigationGame.jsx')),
  },
  geocentric: {
    title: 'مدل زمین مرکزی',
    component: lazy(() => import('./games/geocentric/GeocentricGame.jsx')),
  },
  eclipse: {
    title: 'سایه‌های ماه و خورشید',
    component: lazy(() => import('./games/eclipse/EclipseGame.jsx')),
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
