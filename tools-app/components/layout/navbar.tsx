import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { THEMES, THEME_LABELS, ThemeMode } from './layout';

interface NavbarProps {
  theme: ThemeMode;
  onCycleTheme: () => void;
  selectTheme: (theme: ThemeMode) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ theme, onCycleTheme, selectTheme }) => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { name: 'Utilities', path: '/' },
    { name: 'Journal', path: '/blog' },
    { name: 'About', path: '/about' },
  ];

  const isActive = (path: string) => {
    if (path === '/') {
      return !location.pathname.startsWith('/blog') && !location.pathname.startsWith('/about');
    }
    return location.pathname.startsWith(path);
  };

  return (
    <header className="land-nav">
      <a href="../" className="land-brand">
        <i>CF</i>
        <span>cfarfan.github.io</span>
      </a>

      <nav className="land-links" aria-label="Primary">
        <a href="../#courses">Courses</a>
        {navLinks.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className={isActive(link.path) ? 'active' : ''}
          >
            {link.name}
          </Link>
        ))}
        <a href="https://github.com/cfarfan" target="_blank" rel="noopener noreferrer">
          GitHub ↗
        </a>
      </nav>

      <div className="land-tools">
        <button
          type="button"
          className="lghost"
          onClick={onCycleTheme}
          title="Cycle color theme (Alt+T)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 17.5h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.1h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
          </svg>
          <span>{THEME_LABELS[theme]}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="lghost md:hidden"
          aria-label="Toggle menu"
        >
          {isOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {isOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 px-6 grain"
          style={{ background: 'var(--hero)', color: 'var(--hero-ink)' }}
        >
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="lghost absolute top-6 right-6"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>

          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setIsOpen(false)}
              className="land-h2"
              style={{ color: 'var(--hero-ink)', textDecoration: 'none' }}
            >
              {link.name}
            </Link>
          ))}

          <a
            href="https://cfarfan.github.io"
            target="_blank"
            rel="noopener noreferrer"
            className="lbtn sm"
            onClick={() => setIsOpen(false)}
          >
            Animated Courses ↗
          </a>

          <div className="flex flex-wrap justify-center gap-2 mt-4 max-w-xs">
            {THEMES.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => { selectTheme(id); setIsOpen(false); }}
                className={`lbtn sm ${theme === id ? 'active' : ''}`}
              >
                {THEME_LABELS[id]}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
