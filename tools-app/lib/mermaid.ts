import mermaid from 'mermaid';

export type MermaidTheme = 'default' | 'neutral' | 'forest' | 'dark';

export interface MermaidDiagram {
  svg: string;
  width: number;
  height: number;
}

let queue: Promise<unknown> = Promise.resolve();
let nextId = 0;

/** Give the SVG a fixed pixel size (Mermaid emits width="100%") and make it valid standalone XML. */
const normalizeSvg = (markup: string, theme: MermaidTheme): MermaidDiagram => {
  const svg = new DOMParser().parseFromString(markup, 'text/html').querySelector('svg');
  if (!svg) throw new Error('Mermaid returned no diagram');
  const [, , w, h] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const width = Math.max(1, Math.ceil(w || parseFloat(svg.getAttribute('width') ?? '') || 800));
  const height = Math.max(1, Math.ceil(h || parseFloat(svg.getAttribute('height') ?? '') || 600));
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.style.maxWidth = '';
  // Some labels (mind maps) set no color of their own and would inherit the page's.
  svg.style.color = theme === 'dark' ? '#e6e6e6' : '#222222';
  return { svg: new XMLSerializer().serializeToString(svg), width, height };
};

/**
 * Mermaid's config is global, so every render sets its own theme, and renders run one at a time
 * to keep one tool's theme from leaking into another's diagram.
 */
export const renderMermaid = (code: string, theme: MermaidTheme): Promise<MermaidDiagram> => {
  const job = queue.then(async () => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme,
      // System fonts only: exported files cannot load this page's web fonts.
      fontFamily: 'Arial, Helvetica, sans-serif',
    });
    const { svg } = await mermaid.render(`mermaid-render-${nextId++}`, code);
    return normalizeSvg(svg, theme);
  });
  queue = job.catch(() => undefined);
  return job;
};
