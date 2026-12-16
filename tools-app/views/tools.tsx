import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { TOOLS_DATA } from '../lib/constants';
import { ToolCard } from '../components/tool-card';
import { ToolCategory } from '../types';

export const Tools: React.FC = () => {
  const [filter, setFilter] = useState<'All' | ToolCategory>('All');

  const categories: ('All' | ToolCategory)[] = ['All', 'Software Engineering', 'Image Processing'];

  const filteredTools = useMemo(() => {
    if (filter === 'All') return TOOLS_DATA;
    return TOOLS_DATA.filter((t) => t.category === filter);
  }, [filter]);

  return (
    <div className="w-full">
      {/* Hero section matching cfarfan.github.io */}
      <section className="land-hero grain">
        <div className="land-wrap">
          <div className="land-hero-grid">
            <div>
              <span className="land-kicker">
                <b />
                <span>{TOOLS_DATA.length} utilities · 100% client-side</span>
              </span>
              <h1 className="land-h1">Utilities that run in your browser</h1>
              <p className="land-lede">
                Fast, autonomous tools for software engineering and asset processing.
                Everything runs locally in your browser—free, no sign-up, and no data leaves your machine.
              </p>
              <div className="flex flex-wrap gap-3 items-center">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={`lbtn sm ${filter === cat ? 'active' : ''}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Interlocking building blocks SVG art */}
            <svg
              className="land-art"
              viewBox="0 0 600 470"
              role="img"
              aria-label="Colorful interlocking building blocks labeled JSON, CRON, JWT, IMG, and UUID snapping together like modular tools"
            >
              <defs>
                <filter id="hs" x="-20%" y="-20%" width="150%" height="150%">
                  <feFlood className="hs-ink" />
                  <feComposite in2="SourceAlpha" operator="in" />
                  <feOffset dx="9" dy="10" result="s" />
                  <feMerge>
                    <feMergeNode in="s" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <g className="zap">
                <path d="M518 76 L562 24" />
                <path d="M540 104 L586 84" />
                <path d="M494 56 L502 24" />
              </g>
              <g filter="url(#hs)">
                <g>
                  <rect className="o side-blue" x="96" y="302" width="44" height="18" rx="6" />
                  <rect className="o side-blue" x="166" y="302" width="44" height="18" rx="6" />
                  <rect className="o side-blue" x="236" y="302" width="44" height="18" rx="6" />
                  <rect className="o side-blue" x="74" y="318" width="228" height="86" rx="14" />
                  <text className="tag" x="188" y="370">JWT</text>
                </g>
                <g>
                  <rect className="o side-green" x="334" y="302" width="44" height="18" rx="6" />
                  <rect className="o side-green" x="404" y="302" width="44" height="18" rx="6" />
                  <rect className="o side-green" x="312" y="318" width="160" height="86" rx="14" />
                  <text className="tag" x="392" y="370">IMG</text>
                </g>
                <g>
                  <rect className="o" style={{ fill: 'var(--c-purple)' }} x="166" y="206" width="44" height="18" rx="6" />
                  <rect className="o" style={{ fill: 'var(--c-purple)' }} x="236" y="206" width="44" height="18" rx="6" />
                  <rect className="o" style={{ fill: 'var(--c-purple)' }} x="306" y="206" width="44" height="18" rx="6" />
                  <rect className="o" style={{ fill: 'var(--c-purple)' }} x="144" y="222" width="228" height="86" rx="14" />
                  <text className="tag" x="258" y="274">CRON</text>
                </g>
                <g>
                  <rect className="o" style={{ fill: 'var(--c-orange)' }} x="404" y="206" width="44" height="18" rx="6" />
                  <rect className="o" style={{ fill: 'var(--c-orange)' }} x="382" y="222" width="90" height="86" rx="14" />
                  <text className="tag" x="427" y="273" style={{ fontSize: '19px' }}>UUID</text>
                </g>
                <path className="o line" d="M258 178v24M328 178v24" strokeDasharray="4 7" opacity="0.65" />
                <g className="deck-front">
                  <rect className="o top" x="236" y="64" width="44" height="18" rx="6" />
                  <rect className="o top" x="306" y="64" width="44" height="18" rx="6" />
                  <rect className="o top" x="214" y="80" width="160" height="88" rx="14" />
                  <text className="tag" x="294" y="133">{'{ JSON }'}</text>
                </g>
              </g>
              <g className="star" filter="url(#hs)">
                <circle className="o starf" cx="102" cy="196" r="36" />
                <path className="o line" d="M90 185l-10 11 10 11M114 185l10 11-10 11M105 182l-6 28" strokeWidth="4.5" />
              </g>
            </svg>
          </div>
        </div>
      </section>

      {/* Dark section with pastel utility cards */}
      <section className="land-dark" id="utilities">
        <div className="land-wrap">
          <h2 className="land-h2 text-center">Pick a utility</h2>
          <p className="land-sub text-center">
            Each tool runs directly in your browser with zero backend calls.
            Showing {filteredTools.length} {filteredTools.length === 1 ? 'module' : 'modules'}.
          </p>

          <div className="util-grid">
            {filteredTools.map((tool, index) => (
              <Link
                key={tool.id}
                to={`/tools/${tool.id}`}
                className="block no-underline"
              >
                <ToolCard tool={tool} colorIndex={index % 5} />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
