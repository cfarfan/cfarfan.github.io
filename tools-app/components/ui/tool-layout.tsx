import React, { ReactNode, useLayoutEffect, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Tool } from '../../types';
import { PageHero } from './page-hero';

interface ToolLayoutProps {
  tool: Tool;
  onBack: () => void;
  children: ReactNode;
}

interface ToolLayoutComposition {
  Header: React.FC<{ tool: Tool; onBack: () => void }>;
  Toolbar: React.FC;
  Input: React.FC<{ children: ReactNode; title?: string; actions?: ReactNode; error?: string | null }>;
  Output: React.FC<{ children: ReactNode; title?: string; actions?: ReactNode; isEmpty?: boolean }>;
}

const EXPANDED_KEY = 'cfarfan-toolkit-utils_expanded';

/** Full-width workspace, shared by every tool. The layout itself lives in index.css under [data-tool-expanded]. */
const ExpandButton: React.FC = () => {
  const [expanded, setExpanded] = useState(() => localStorage.getItem(EXPANDED_KEY) === '1');

  useLayoutEffect(() => {
    localStorage.setItem(EXPANDED_KEY, expanded ? '1' : '0');
    document.documentElement.toggleAttribute('data-tool-expanded', expanded);
    return () => document.documentElement.removeAttribute('data-tool-expanded');
  }, [expanded]);

  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      aria-pressed={expanded}
      title={expanded ? 'Back to the normal width' : 'Use the full window width'}
      className="lbtn sm on-dark"
    >
      {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
      {expanded ? 'Collapse' : 'Expand'}
    </button>
  );
};

export const ToolLayout: React.FC<ToolLayoutProps> & ToolLayoutComposition = ({ tool, onBack, children }) => {
  return (
    <div className="w-full">
      <ToolLayout.Header tool={tool} onBack={onBack} />
      <section className="land-dark">
        <div className="land-wrap">
          <ToolLayout.Toolbar />
          <div className="ws-frame grid grid-cols-1 lg:grid-cols-2">
            {children}
          </div>
        </div>
      </section>
    </div>
  );
};

ToolLayout.Header = ({ tool, onBack }) => (
  <PageHero>
    <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
      <button type="button" onClick={onBack} className="lbtn sm">
        ← All utilities
      </button>
      <span className="land-kicker !mb-0">
        <b />
        <span>{tool.category}</span>
      </span>
    </div>
    <h1 className="land-h1 !mb-3">{tool.name}</h1>
    <p className="land-lede !mb-0">{tool.description}</p>
  </PageHero>
);

/** Sits at the top right of the dark section, above the workspace frame. */
ToolLayout.Toolbar = () => (
  <div className="tool-bar">
    <ExpandButton />
  </div>
);

ToolLayout.Input = ({ children, title = 'Input', actions, error }) => (
  <div
    className="p-6 md:p-8 border-b-2 lg:border-b-0 lg:border-r-2 flex flex-col min-h-[540px]"
    style={{ borderColor: 'var(--deep-ink)' }}
  >
    <div
      className="flex flex-wrap justify-between items-center gap-3 border-b-2 pb-4 mb-6 min-h-[52px]"
      style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
    >
      <span className="font-mono text-xs font-bold tracking-[0.2em] uppercase opacity-70">
        {title}
      </span>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    <div className="flex-grow">
      {children}
      {error && (
        <div
          className="p-4 mt-4 rounded-xl border-2 text-xs font-bold uppercase tracking-wide"
          style={{ background: '#ffab70', color: '#141414', borderColor: '#141414' }}
        >
          Error: {error}
        </div>
      )}
    </div>
  </div>
);

ToolLayout.Output = ({ children, title = 'Output', actions, isEmpty }) => (
  <div className="p-6 md:p-8 flex flex-col min-h-[540px]">
    <div
      className="flex flex-wrap justify-between items-center gap-3 border-b-2 pb-4 mb-6 min-h-[52px]"
      style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
    >
      <span className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
        {title}
      </span>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>

    {/* Padding (cancelled by the negative margin) leaves room for button shadows inside the scroll clip. */}
    <div className="flex-grow overflow-auto pr-2 pb-2 -mr-2 -mb-2">
      {isEmpty ? (
        <div
          className="h-full min-h-[240px] flex items-center justify-center opacity-40 rounded-xl border-2 border-dashed"
          style={{ borderColor: 'var(--deep-ink)' }}
        >
          <span className="font-mono text-xs font-bold tracking-[0.3em] uppercase">
            Awaiting input…
          </span>
        </div>
      ) : (
        children
      )}
    </div>
  </div>
);
