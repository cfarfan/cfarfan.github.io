import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar } from './navbar';
import { ReportProblemModal } from '../ui/report-problem';

export const THEMES = ['light', 'dark', 'citrus', 'bubblegum', 'synthwave', 'volt', '8bit'] as const;
export type ThemeMode = (typeof THEMES)[number];

export const THEME_LABELS: Record<ThemeMode, string> = {
  light: 'Light',
  dark: 'Dark',
  citrus: 'Citrus',
  bubblegum: 'Bubblegum',
  synthwave: 'Synthwave',
  volt: 'Volt',
  '8bit': '8-bit',
};

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('fr.theme') as ThemeMode | null;
        if (saved && (THEMES as readonly string[]).includes(saved)) return saved;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } catch {
        return 'light';
      }
    }
    return 'light';
  });

  const [toastText, setToastText] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string) => {
    setToastText(text);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToastText(null), 1600);
  }, []);

  const selectTheme = useCallback((next: ThemeMode) => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('fr.theme', next);
    } catch {
      /* storage blocked */
    }
    showToast(`Theme: ${THEME_LABELS[next]}`);
  }, [showToast]);

  const cycleTheme = useCallback((step: number) => {
    setTheme((prev) => {
      const idx = THEMES.indexOf(prev);
      const next = THEMES[(idx + step + THEMES.length) % THEMES.length];
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem('fr.theme', next);
      } catch {
        /* storage blocked */
      }
      showToast(`Theme: ${THEME_LABELS[next]}`);
      return next;
    });
  }, [showToast]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyT') {
        e.preventDefault();
        cycleTheme(e.shiftKey ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cycleTheme]);

  return (
    <div className="min-h-screen flex flex-col">
      <div className="land-hero grain">
        <div className="land-wrap">
          <Navbar theme={theme} onCycleTheme={() => cycleTheme(1)} selectTheme={selectTheme} />
        </div>
      </div>

      <main className="flex-grow">
        {children}
      </main>

      <footer className="land-foot">
        <div className="land-wrap">
          <p>
            Client-side utilities by Camilo Farfán — free, offline-friendly, no sign-up.
            Looking for animated crash courses? Visit{' '}
            <a href="https://cfarfan.github.io" target="_blank" rel="noopener noreferrer">
              cfarfan.github.io
            </a>.
          </p>
          <p>
            <a href="https://github.com/cfarfan" target="_blank" rel="noopener noreferrer">
              github.com/cfarfan
            </a>
          </p>
        </div>
      </footer>

      <button
        type="button"
        onClick={() => setReportOpen(true)}
        className="report-fab"
        aria-label="Report a problem"
        title="Report a problem"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
          <line x1="4" y1="22" x2="4" y2="15" />
        </svg>
        <span>Report a problem</span>
      </button>

      <ReportProblemModal open={reportOpen} onClose={() => setReportOpen(false)} theme={theme} />

      <div className={`toast ${toastText ? 'show' : ''}`} role="status" aria-live="polite">
        {toastText}
        <small>Alt+T</small>
      </div>
    </div>
  );
};
