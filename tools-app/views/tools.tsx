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

            {/* Stacked neo-brutalist cards SVG art (matching cfarfan.github.io hero art) */}
            <svg
              className="land-art"
              viewBox="0 0 600 470"
              role="img"
              aria-label="A stack of utility cards: a yellow JSON card with an animated data node in front of a blue JWT card and a green IMG card, with a check mark"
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
                <path d="M532 78 L578 18" />
                <path d="M552 102 L598 80" />
                <path d="M512 58 L518 26" />
              </g>
              <g transform="translate(-40 -45) scale(1.16)">
                <g filter="url(#hs)">
                  <g transform="translate(-34 6) rotate(-13 290 245)">
                    <rect className="o side-green" x="150" y="100" width="240" height="300" rx="20" />
                    <text className="tag" transform="rotate(-90 172 205)" x="172" y="205">IMG</text>
                  </g>
                  <g transform="translate(48 6) rotate(12 310 245)">
                    <rect className="o side-blue" x="190" y="95" width="240" height="300" rx="20" />
                    <text className="tag" x="398" y="138">JWT</text>
                  </g>
                  <g className="deck-front">
                    <rect className="o top" x="160" y="85" width="240" height="300" rx="20" />
                    <text className="tag" x="220" y="128">JSON</text>
                    <rect className="o paper" x="190" y="155" width="56" height="56" rx="12" />
                    <rect className="o b2" x="314" y="155" width="56" height="56" rx="12" />
                    <path className="o line" d="M246 183h68" strokeDasharray="2 10" />
                    <circle className="o dot" r="8">
                      <animateMotion dur="2.4s" repeatCount="indefinite" path="M246 183h68" />
                    </circle>
                    <rect className="ink" x="190" y="240" width="180" height="10" rx="5" />
                    <rect className="ink" x="190" y="264" width="130" height="10" rx="5" />
                    <circle className="ink" cx="235" cy="340" r="9" />
                    <circle className="ink" cx="265" cy="340" r="9" />
                    <circle className="o paper" cx="295" cy="340" r="8" />
                    <circle className="o paper" cx="325" cy="340" r="8" />
                  </g>
                </g>
              </g>
              <g className="star" filter="url(#hs)">
                <circle className="o starf" cx="125" cy="380" r="40" />
                <path className="o line" d="M107 380l13 13 23-25" strokeWidth="6" />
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
