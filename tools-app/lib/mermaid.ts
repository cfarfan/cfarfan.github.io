import mermaid from 'mermaid';

export type MermaidTheme =
  | 'default'
  | 'neutral'
  | 'forest'
  | 'dark'
  | 'brutal'
  | 'pastel'
  | 'ocean'
  | 'mono'
  | 'midnight';

export type MermaidLook = 'classic' | 'handDrawn' | 'shadow' | 'soft' | 'rounded';

export const MERMAID_LOOKS: Record<MermaidLook, string> = {
  classic: 'Classic',
  handDrawn: 'Hand-drawn',
  shadow: '3D shadow',
  soft: 'Soft shadow',
  rounded: 'Rounded',
};

interface ThemeSpec {
  label: string;
  /** Canvas colour behind the diagram, also used as the PNG background. */
  background: string;
  dark?: boolean;
  /** Colour of the hard offset shadow in the 3D look; matches the theme's box outline. */
  shadow: string;
  /** Custom themes are Mermaid's `base` theme plus these variables; built-in ones have none. */
  variables?: Record<string, string>;
  css?: string;
}

const SHAPES = '.node rect, .node polygon, .node circle, .node ellipse, .node path, .cluster rect, .actor, .note';

export const MERMAID_THEMES: Record<MermaidTheme, ThemeSpec> = {
  default: { label: 'Default', background: '#ffffff', shadow: '#9370db' },
  neutral: { label: 'Neutral', background: '#ffffff', shadow: '#666666' },
  forest: { label: 'Forest', background: '#ffffff', shadow: '#13540c' },
  dark: { label: 'Dark', background: '#1b1b1f', dark: true, shadow: '#cccccc' },
  brutal: {
    label: 'Brutal',
    shadow: '#141414',
    background: '#fffaf0',
    variables: {
      primaryColor: '#e8d926',
      primaryTextColor: '#141414',
      primaryBorderColor: '#141414',
      lineColor: '#141414',
      secondaryColor: '#ffab70',
      tertiaryColor: '#fffaf0',
      edgeLabelBackground: '#fffaf0',
    },
    css: `${SHAPES} { stroke-width: 2.5px; } .edgePath path, .flowchart-link { stroke-width: 2px; }`,
  },
  pastel: {
    label: 'Pastel',
    shadow: '#e58aa5',
    background: '#ffffff',
    variables: {
      primaryColor: '#ffd9e3',
      primaryTextColor: '#3a2a35',
      primaryBorderColor: '#e58aa5',
      lineColor: '#8a7f8f',
      secondaryColor: '#d3ecff',
      tertiaryColor: '#e3f6d0',
      edgeLabelBackground: '#ffffff',
    },
  },
  ocean: {
    label: 'Ocean',
    shadow: '#1565c0',
    background: '#f6fbff',
    variables: {
      primaryColor: '#d4e9ff',
      primaryTextColor: '#0d2b45',
      primaryBorderColor: '#1565c0',
      lineColor: '#1565c0',
      secondaryColor: '#c6f1ec',
      tertiaryColor: '#eaf2ff',
      edgeLabelBackground: '#f6fbff',
    },
  },
  mono: {
    label: 'Mono',
    shadow: '#111111',
    background: '#ffffff',
    variables: {
      primaryColor: '#ffffff',
      primaryTextColor: '#111111',
      primaryBorderColor: '#111111',
      lineColor: '#111111',
      secondaryColor: '#f0f0f0',
      tertiaryColor: '#ffffff',
      edgeLabelBackground: '#ffffff',
    },
    css: `${SHAPES} { stroke-width: 1.5px; }`,
  },
  midnight: {
    label: 'Midnight',
    shadow: '#38bdf8',
    background: '#0f172a',
    dark: true,
    variables: {
      darkMode: 'true',
      background: '#0f172a',
      primaryColor: '#1e293b',
      primaryTextColor: '#e2e8f0',
      primaryBorderColor: '#38bdf8',
      lineColor: '#94a3b8',
      secondaryColor: '#312e81',
      tertiaryColor: '#172033',
      edgeLabelBackground: '#0f172a',
    },
  },
};

export interface MermaidDiagram {
  svg: string;
  width: number;
  height: number;
}

let queue: Promise<unknown> = Promise.resolve();
let nextId = 0;

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Shadows are real SVG filters on each box's shape (not its label), so they survive SVG and PNG export.
 * The filter region is widened because the default 10% margin clips the offset on short boxes.
 */
const addShadows = (svg: SVGSVGElement, look: 'shadow' | 'soft', theme: MermaidTheme) => {
  const { shadow, dark } = MERMAID_THEMES[theme];
  const id = `${svg.id || 'mermaid'}-box-shadow`;
  const defs = svg.ownerDocument.createElementNS(SVG_NS, 'defs');
  defs.innerHTML =
    look === 'shadow'
      ? `<filter id="${id}" x="-20%" y="-30%" width="150%" height="190%">
          <feOffset in="SourceAlpha" dx="5" dy="6" result="offset"/>
          <feFlood flood-color="${shadow}"/>
          <feComposite in2="offset" operator="in" result="shadow"/>
          <feMerge><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>`
      : `<filter id="${id}" x="-30%" y="-40%" width="160%" height="220%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#000000" flood-opacity="${dark ? 0.7 : 0.22}"/>
        </filter>`;
  svg.prepend(defs);
  // Only the outline shape of each box: labels, dividers and state start/end dots stay flat.
  const SHAPE = ':scope > :is(rect, polygon, circle, ellipse, path, g.label-container, g.outer-path)';
  const shapes = [...svg.querySelectorAll('g.node')]
    .filter((node) => !node.querySelector('.state-start, .state-end'))
    .flatMap((node) => [...node.querySelectorAll(SHAPE)])
    .concat([...svg.querySelectorAll('rect.actor, .note')]);
  shapes.forEach((el) => el.setAttribute('filter', `url(#${id})`));
};

const roundCorners = (svg: SVGSVGElement) => {
  svg.querySelectorAll('g.node > rect, rect.actor, .cluster > rect').forEach((rect) => {
    if (parseFloat(rect.getAttribute('rx') ?? '0') > 0) return;
    rect.setAttribute('rx', '12');
    rect.setAttribute('ry', '12');
  });
};

/** Give the SVG a fixed pixel size (Mermaid emits width="100%") and make it valid standalone XML. */
const normalizeSvg = (markup: string, theme: MermaidTheme, look: MermaidLook): MermaidDiagram => {
  const svg = new DOMParser().parseFromString(markup, 'text/html').querySelector('svg');
  if (!svg) throw new Error('Mermaid returned no diagram');
  const [, , w, h] = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const width = Math.max(1, Math.ceil(w || parseFloat(svg.getAttribute('width') ?? '') || 800));
  const height = Math.max(1, Math.ceil(h || parseFloat(svg.getAttribute('height') ?? '') || 600));
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.style.maxWidth = '';
  if (look === 'shadow' || look === 'soft') addShadows(svg, look, theme);
  if (look === 'rounded') roundCorners(svg);
  // Some labels (mind maps) set no color of their own and would inherit the page's.
  svg.style.color = MERMAID_THEMES[theme].dark ? '#e6e6e6' : '#222222';
  return { svg: new XMLSerializer().serializeToString(svg), width, height };
};

/**
 * Mermaid's config is global, so every render sets its own theme, and renders run one at a time
 * to keep one tool's theme from leaking into another's diagram.
 */
export const renderMermaid = (
  code: string,
  theme: MermaidTheme,
  look: MermaidLook = 'classic'
): Promise<MermaidDiagram> => {
  const { variables, css, dark } = MERMAID_THEMES[theme];
  const job = queue.then(async () => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme: variables ? 'base' : (theme as 'default' | 'neutral' | 'forest' | 'dark'),
      // Always set, so one render's custom theme cannot leak into the next.
      themeVariables: variables ? { ...variables, darkMode: Boolean(dark) } : {},
      themeCSS: (look === 'shadow' ? `${SHAPES} { stroke-width: 2px; } ` : '') + (css ?? ''),
      look: look === 'handDrawn' ? 'handDrawn' : 'classic',
      // A fixed seed keeps hand-drawn strokes from jittering on every keystroke.
      handDrawnSeed: 7,
      // System fonts only: exported files cannot load this page's web fonts.
      fontFamily: 'Arial, Helvetica, sans-serif',
    });
    const { svg } = await mermaid.render(`mermaid-render-${nextId++}`, code);
    return normalizeSvg(svg, theme, look);
  });
  queue = job.catch(() => undefined);
  return job;
};
