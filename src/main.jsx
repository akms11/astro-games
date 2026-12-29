import React from 'react';
import { createRoot } from 'react-dom/client';

// فونت‌های محلی (بدون CDN)
import '@fontsource-variable/vazirmatn';
import '@fontsource/lalezar/400.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/landing.css';
import './styles/zodiac.css';
import './styles/meteor.css';
import './styles/solar.css';
import './styles/moon.css';
import './styles/constellation.css';
import './styles/rover.css';
import './styles/saturn.css';
import './styles/aliens.css';
import './styles/blackhole.css';
import './styles/skydome.css';
import './styles/navigation.css';
import './styles/geocentric.css';
import './styles/eclipse.css';
import './styles/earthmotion.css';
import './styles/crescent.css';
import './styles/workshop.css';
import './styles/starlife.css';
import './styles/aurora.css';
import './styles/transit.css';
import './styles/defense.css';
import './styles/lab.css';

import App from './App.jsx';
import { unlockAudio, setMuted } from './engine/audio.js';
import { getMutedPref } from './utils/storage.js';

// اعمال تنظیم صدا و بازکردن قفل صوتی با نخستین تعامل کاربر
setMuted(getMutedPref());
const unlock = () => unlockAudio();
window.addEventListener('pointerdown', unlock, { once: true, passive: true });
window.addEventListener('keydown', unlock, { once: true });

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
