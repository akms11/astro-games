import React, { useEffect, useState } from 'react';
import Landing from './Landing.jsx';
import ZodiacGame from './ZodiacGame.jsx';
import MeteorGame from './meteor/MeteorGame.jsx';

function getRoute() {
  const h = window.location.hash.replace('#', '');
  if (h.startsWith('/zodiac')) return 'zodiac';
  if (h.startsWith('/meteor')) return 'meteor';
  return 'landing';
}

export default function App() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const onHash = () => setRoute(getRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const goHome = () => {
    window.location.hash = '#/';
    window.scrollTo(0, 0);
  };

  if (route === 'zodiac') return <ZodiacGame onExit={goHome} />;
  if (route === 'meteor') return <MeteorGame onExit={goHome} />;
  return <Landing />;
}
