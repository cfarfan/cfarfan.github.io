import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Download, Maximize, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';
import { MERMAID_THEMES, MermaidDiagram, MermaidLook, MermaidTheme, renderMermaid } from '../../lib/mermaid';
import { MERMAID_TEMPLATES } from '../../lib/mermaid-templates';

interface MermaidEditorProps {
  tool: Tool;
  onBack: () => void;
}

interface View {
  scale: number;
  x: number;
  y: number;
}

const RENDER_DELAY_MS = 250;
const MIN_SCALE = 0.05;
const MAX_SCALE = 8;
const FIT_PADDING = 24;
const PNG_SCALE = 2;
const PNG_MAX_SIDE = 8192;

const THEME_IDS = Object.keys(MERMAID_THEMES) as MermaidTheme[];

const LOOKS: { id: MermaidLook; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'handDrawn', label: 'Hand-drawn' },
];

const backgroundFor = (theme: MermaidTheme) => MERMAID_THEMES[theme].background;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const diagramToPng = async ({ svg, width, height }: MermaidDiagram, background: string): Promise<Blob> => {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  const scale = Math.min(PNG_SCALE, PNG_MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png')
  );
};

const selectClass =
  'bg-[var(--bg-primary)] text-inherit border-2 border-current rounded-lg px-2 py-1 font-mono text-[11px] font-bold cursor-pointer';

export const MermaidEditor: React.FC<MermaidEditorProps> = ({ tool, onBack }) => {
  const storageKey = (key: string) => `cfarfan-toolkit-utils_${tool.id}_${key}`;

  const [code, setCode] = useState<string>(
    () => localStorage.getItem(storageKey('code')) ?? MERMAID_TEMPLATES[0].code
  );
  const [theme, setTheme] = useState<MermaidTheme>(
    () => THEME_IDS.find((id) => id === localStorage.getItem(storageKey('theme'))) ?? 'default'
  );
  const [look, setLook] = useState<MermaidLook>(
    () => LOOKS.find((l) => l.id === localStorage.getItem(storageKey('look')))?.id ?? 'classic'
  );
  const [replacedCode, setReplacedCode] = useState<string | null>(null);
  const [rendered, setRendered] = useState<{ diagram: MermaidDiagram; theme: MermaidTheme } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  // The diagram keeps fitting the panel until the user zooms or pans.
  const autoFit = useRef(true);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);

  const diagram = rendered?.diagram ?? null;

  useEffect(() => {
    localStorage.setItem(storageKey('code'), code);
    localStorage.setItem(storageKey('theme'), theme);
    localStorage.setItem(storageKey('look'), look);
  }, [tool.id, code, theme, look]);

  useEffect(() => {
    setExportError(null);
    if (!code.trim()) {
      setRendered(null);
      setError(null);
      return;
    }
    let stale = false;
    const timer = window.setTimeout(() => {
      renderMermaid(code, theme, look)
        .then((next) => {
          if (stale) return;
          setRendered({ diagram: next, theme });
          setError(null);
        })
        .catch((e: unknown) => {
          // Keep the last good diagram on screen while the source is mid-edit.
          if (!stale) setError(e instanceof Error ? e.message : String(e));
        });
    }, RENDER_DELAY_MS);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [code, theme, look]);

  const fit = useCallback(() => {
    const el = canvasRef.current;
    if (!el || !diagram) return;
    const scale = clampScale(
      Math.min(
        (el.clientWidth - FIT_PADDING * 2) / diagram.width,
        (el.clientHeight - FIT_PADDING * 2) / diagram.height,
        1.5
      )
    );
    setView({
      scale,
      x: (el.clientWidth - diagram.width * scale) / 2,
      y: (el.clientHeight - diagram.height * scale) / 2,
    });
  }, [diagram]);

  // Fit before paint when the diagram changes, and again whenever the panel is resized.
  useLayoutEffect(() => {
    if (autoFit.current) fit();
  }, [fit]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (autoFit.current) fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit]);

  const zoomBy = useCallback((factor: number, origin?: { x: number; y: number }) => {
    const el = canvasRef.current;
    if (!el) return;
    autoFit.current = false;
    const { x: ox, y: oy } = origin ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    setView((v) => {
      const scale = clampScale(v.scale * factor);
      const ratio = scale / v.scale;
      return { scale, x: ox - (ox - v.x) * ratio, y: oy - (oy - v.y) * ratio };
    });
  }, []);

  // React's wheel listener is passive, so it cannot stop the browser's own ctrl+wheel page zoom.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const delta = Math.max(-50, Math.min(50, e.deltaY));
      zoomBy(Math.exp(-delta * 0.005), { x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !diagram) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPointer.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const last = lastPointer.current;
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    autoFit.current = false;
    setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  };

  const endDrag = () => {
    lastPointer.current = null;
    setDragging(false);
  };

  const resetView = () => {
    autoFit.current = true;
    fit();
  };

  const loadTemplate = (name: string) => {
    const template = MERMAID_TEMPLATES.find((t) => t.name === name);
    if (!template) return;
    const isOwnWork = code.trim() !== '' && !MERMAID_TEMPLATES.some((t) => t.code === code);
    if (isOwnWork) setReplacedCode(code);
    setCode(template.code);
    autoFit.current = true;
  };

  const undoReplace = () => {
    if (replacedCode === null) return;
    setCode(replacedCode);
    setReplacedCode(null);
    autoFit.current = true;
  };

  const exportSvg = () => {
    if (diagram) downloadBlob(new Blob([diagram.svg], { type: 'image/svg+xml' }), 'diagram.svg');
  };

  const exportPng = async () => {
    if (!rendered) return;
    try {
      downloadBlob(await diagramToPng(rendered.diagram, backgroundFor(rendered.theme)), 'diagram.png');
      setExportError(null);
    } catch {
      setExportError('PNG export failed in this browser. Try SVG instead.');
    }
  };

  return (
    <ToolLayout tool={tool} onBack={onBack}>
      <ToolLayout.Input
        title="Mermaid source"
        actions={
          <>
            {replacedCode !== null && (
              <ActionButton type="button" variant="small" onClick={undoReplace}>
                <Undo2 size={11} /> Restore mine
              </ActionButton>
            )}
            <select
              aria-label="Load a template"
              className={selectClass}
              value={MERMAID_TEMPLATES.find((t) => t.code === code)?.name ?? ''}
              onChange={(e) => loadTemplate(e.target.value)}
            >
              <option value="" disabled>
                Templates
              </option>
              {MERMAID_TEMPLATES.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
            <CopyButton text={code} />
          </>
        }
      >
        <textarea
          aria-label="Mermaid source"
          className="w-full h-[var(--pane-h,460px)] bg-transparent border-2 border-current rounded-xl p-4 font-mono text-[13px] leading-relaxed outline-none resize-y placeholder:opacity-40"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          placeholder={'flowchart LR\n    A --> B'}
        />
        {error && (
          <pre
            role="status"
            className="mt-4 p-3 rounded-xl border-2 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]"
            style={{ background: '#ffab70', color: '#141414', borderColor: '#141414' }}
          >
            {error}
          </pre>
        )}
      </ToolLayout.Input>

      <ToolLayout.Output
        title="Preview"
        actions={
          <>
            <select
              aria-label="Diagram theme"
              className={selectClass}
              value={theme}
              onChange={(e) => setTheme(e.target.value as MermaidTheme)}
            >
              {THEME_IDS.map((id) => (
                <option key={id} value={id}>
                  {MERMAID_THEMES[id].label}
                </option>
              ))}
            </select>
            <select
              aria-label="Shape style"
              className={selectClass}
              value={look}
              onChange={(e) => setLook(e.target.value as MermaidLook)}
            >
              {LOOKS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <ActionButton type="button" variant="small" disabled={!diagram} onClick={exportSvg}>
              <Download size={11} /> SVG
            </ActionButton>
            <ActionButton type="button" variant="small" disabled={!diagram} onClick={() => void exportPng()}>
              <Download size={11} /> PNG
            </ActionButton>
          </>
        }
      >
        <div
          ref={canvasRef}
          className={`relative w-full h-[var(--pane-h,460px)] overflow-hidden rounded-xl border-2 border-current select-none touch-none ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ background: backgroundFor(rendered?.theme ?? theme) }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {diagram && (
            <div
              role="img"
              aria-label="Rendered diagram"
              className="absolute left-0 top-0 origin-top-left transition-opacity"
              style={{
                width: diagram.width,
                height: diagram.height,
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                opacity: error ? 0.4 : 1,
              }}
              // Sanitized by Mermaid (securityLevel: 'strict').
              dangerouslySetInnerHTML={{ __html: diagram.svg }}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-4 font-mono text-[11px]">
          <ActionButton type="button" variant="small" aria-label="Zoom out" disabled={!diagram} onClick={() => zoomBy(1 / 1.25)}>
            <ZoomOut size={13} />
          </ActionButton>
          <span className="w-12 text-center">{Math.round(view.scale * 100)}%</span>
          <ActionButton type="button" variant="small" aria-label="Zoom in" disabled={!diagram} onClick={() => zoomBy(1.25)}>
            <ZoomIn size={13} />
          </ActionButton>
          <ActionButton type="button" variant="small" disabled={!diagram} onClick={resetView}>
            <Maximize size={11} /> Fit
          </ActionButton>
          <span className="opacity-70">
            {exportError ?? 'Drag to pan · Ctrl/⌘ + scroll to zoom'}
          </span>
        </div>
      </ToolLayout.Output>
    </ToolLayout>
  );
};
