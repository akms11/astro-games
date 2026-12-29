import React, { Component, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Home, Info, Star, X, XCircle } from 'lucide-react';

/* ---------- نوار بالا ---------- */

export function TopBar({ title, icon, onExit, children, actions, exitLabel = 'بازگشت به رصدخانه' }) {
  return (
    <header className="topbar">
      <div className="topbar__start">
        {onExit && (
          <button type="button" className="iconbtn" onClick={onExit} aria-label={exitLabel} title={exitLabel}>
            <Home size={17} />
          </button>
        )}
        <div className="topbar__title">
          {icon && <span className="topbar__icon" aria-hidden="true">{icon}</span>}
          <span className="topbar__name">{title}</span>
        </div>
      </div>
      {children ? <div className="topbar__stats">{children}</div> : <div className="topbar__stats" />}
      {actions ? <div className="topbar__actions">{actions}</div> : null}
    </header>
  );
}

export function IconButton({ label, onClick, active, className = '', children, disabled, type = 'button' }) {
  return (
    <button
      type={type}
      className={`iconbtn ${active ? 'active' : ''} ${className}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active === undefined ? undefined : !!active}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function StatChip({ tone = '', icon, label, value, title }) {
  return (
    <span className={`chip ${tone}`} title={title}>
      {icon}
      {label ? <span>{label}:</span> : null}
      {value !== undefined ? <b>{value}</b> : null}
    </span>
  );
}

/* ---------- مودال ---------- */

export function Modal({ children, onClose, className = '', label, wide, small, hideClose, closeLabel = 'بستن' }) {
  useEffect(() => {
    if (!onClose) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`modal-card ${wide ? 'modal-card--wide' : ''} ${small ? 'modal-card--sm' : ''} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        {onClose && !hideClose && (
          <button
            type="button"
            className="iconbtn iconbtn--sm modal-close-x"
            style={{ position: 'absolute', top: 12, left: 12 }}
            onClick={onClose}
            aria-label={closeLabel}
            title={closeLabel}
          >
            <X size={15} />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ---------- اعلان ---------- */

export function Toast({ toast }) {
  if (!toast) return null;
  const IconC = toast.type === 'error' ? XCircle : toast.type === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`toast ${toast.type || 'info'}`} role="status" aria-live="polite">
      <IconC size={16} />
      <span>{toast.message}</span>
    </div>
  );
}

/* ---------- کانفتی ---------- */

const CONFETTI_COLORS = ['#ffd166', '#5fe3a8', '#ff8a6b', '#6fd6ff', '#a78bfa', '#ff8fd0', '#ffb347'];

export function Confetti({ count = 54 }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 2.4,
        dur: 2.6 + Math.random() * 2.4,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        w: 5 + Math.random() * 6,
        h: 8 + Math.random() * 9,
        drift: (Math.random() * 2 - 1) * 160,
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
        round: i % 4 === 0,
      })),
    [count]
  );
  return (
    <div className="confetti-layer" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti"
          style={{
            left: `${p.left}%`,
            width: p.w,
            height: p.round ? p.w : p.h,
            borderRadius: p.round ? '50%' : 2,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            '--drift': `${p.drift}px`,
            '--spin': `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

/* ---------- ستاره‌های امتیاز ---------- */

export function StarRating({ value = 3, max = 3, size = 38 }) {
  return (
    <div className="rating-stars" role="img" aria-label={`${value} از ${max} ستاره`}>
      {Array.from({ length: max }, (_, i) => (
        <Star
          key={i}
          size={size}
          strokeWidth={1.6}
          className={i < value ? 'on' : ''}
          fill={i < value ? 'currentColor' : 'none'}
        />
      ))}
    </div>
  );
}

/* ---------- حلقه امتیاز ---------- */

export function ScoreRing({ value = 100, size = 108, stroke = 9, color = 'var(--gold)', track = 'rgba(150,178,255,0.16)', children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, value / 100)));
  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 0.8, 0.28, 1)' }}
        />
      </svg>
      <div className="score-ring__label">{children}</div>
    </div>
  );
}

/* ---------- لودر ------------- */

export function GameLoader({ label = 'در حال گشودن گنبد آسمان…' }) {
  return (
    <div className="route-loader" role="status">
      <div className="orbit-loader" />
      <span>{label}</span>
    </div>
  );
}

/* ---------- مرز خطا ---------- */

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) console.error(error);
  }

  render() {
    if (this.state.hasError) {
      let webglOk = true;
      try {
        const c = document.createElement('canvas');
        webglOk = !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
      } catch {
        webglOk = false;
      }
      return (
        <div className="route-loader">
          <div className="modal-card modal-card--sm" style={{ textAlign: 'center' }}>
            <h2 className="modal-title" style={{ fontSize: 26 }}>{webglOk ? 'مشکلی پیش آمد' : 'WebGL در دسترس نیست'}</h2>
            <p className="modal-sub" style={{ margin: '8px 0 16px' }}>
              {webglOk
                ? 'نمایش این بخش ممکن نشد. اگر اینترنت قطع یا کند است دوباره تلاش کن؛ اگر مشکل ادامه داشت، مرورگر را به‌روز کن یا با مرورگر دیگری امتحان کن.'
                : 'صحنه‌های سه‌بعدی این بازی به WebGL نیاز دارند. لطفاً شتاب سخت‌افزاری (Hardware Acceleration) مرورگر را روشن کن یا با نسخهٔ جدید Chrome، Edge یا Firefox باز کن.'}
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                تلاش دوباره
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  window.location.hash = '#/';
                  window.location.reload();
                }}
              >
                بازگشت به رصدخانه
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
