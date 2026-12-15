import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

// فونت‌های محلی (بدون CDN)
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/700.css';
import '@fontsource/lalezar/400.css';

import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
