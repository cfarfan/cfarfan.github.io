import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Download, FileUp, RotateCcw, X } from 'lucide-react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import { renderMermaid } from '../../lib/mermaid';
import {
    FORMAT_LABELS,
    FlameNode,
    ProfileUnit,
    aggregateByName,
    findNodeById,
    formatValue,
    parseProfile,
} from '../../lib/profile-import';

interface LatencyVisualizerProps {
    tool: Tool;
    onBack: () => void;
}

/** Above this the source is kept out of the textarea and out of localStorage: both choke on megabytes. */
const LARGE_INPUT_CHARS = 200_000;
const MAX_FILE_BYTES = 80 * 1024 * 1024;
/** Frames narrower than this share of the visible width are under a pixel wide, so they are not drawn. */
const MIN_FRAME_FRACTION = 0.0004;
const MAX_BREAKDOWN_ROWS = 200;
const MAX_GRAPH_NODES = 150;

const TREE_EXAMPLE = JSON.stringify(
    {
        name: 'Total Request',
        children: [
            {
                name: 'Database',
                value: 300,
                children: [
                    { name: 'Query Parsing', value: 50 },
                    { name: 'Row Fetching', value: 200 },
                    { name: 'Serialization', value: 50 },
                ],
            },
            {
                name: 'External API',
                value: 150,
                children: [
                    { name: 'DNS Lookup', value: 20 },
                    { name: 'TLS Handshake', value: 30 },
                    { name: 'Data Transfer', value: 100 },
                ],
            },
            {
                name: 'Processing',
                value: 50,
            },
        ],
    },
    null,
    2
);

const STACKS_EXAMPLE = `# Folded stacks: one call stack per line, then its sample count.
# perf, py-spy, async-profiler, rbspy and others can export this.
main;server.handle;router.match 14
main;server.handle;auth.verify;jwt.decode 38
main;server.handle;auth.verify;crypto.hmac 61
main;server.handle;orders.list;db.query;pg.parse 22
main;server.handle;orders.list;db.query;pg.execute 187
main;server.handle;orders.list;db.query;pg.decodeRows 74
main;server.handle;orders.list;serialize;json.encode 96
main;server.handle;orders.list;serialize;gzip 43
main;server.handle;log.write 12
main;gc.sweep 29
main;server.accept 9`;

const hueFor = (name: string) => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
    return (Math.abs(hash) % 50) + 12;
};

const generateMermaidGraph = (root: FlameNode, unit: ProfileUnit): string => {
    const lines = ['graph TD'];
    const visit = (node: FlameNode, parentId?: string) => {
        const id = `n${node.id}`;
        const safeName = node.name.replace(/"/g, '&quot;').replace(/[<>]/g, '');
        lines.push(`${id}["${safeName}<br/>${formatValue(node.value, unit)}"]`);
        if (parentId) lines.push(`${parentId} --> ${id}`);
        node.children?.forEach((child) => visit(child, id));
    };
    visit(root);
    return lines.join('\n');
};

const formatBytes = (bytes: number) =>
    bytes >= 1 << 20 ? `${(bytes / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const LatencyVisualizer: React.FC<LatencyVisualizerProps> = ({ tool, onBack }) => {
    const storageKey = (key: string) => `cfarfan-toolkit-utils_${tool.id}_${key}`;
    const getStored = <T,>(key: string, defaultValue: T): T => {
        const stored = localStorage.getItem(storageKey(key));
        if (stored === null) return defaultValue;
        try { return JSON.parse(stored) as T; } catch { return defaultValue; }
    };

    const [input, setInput] = useState<string>(() => getStored('jsonInput', TREE_EXAMPLE));
    const [fileName, setFileName] = useState<string | null>(null);
    const [fileError, setFileError] = useState<string | null>(null);
    const [dropping, setDropping] = useState(false);
    const [activeView, setActiveView] = useState<'chart' | 'breakdown' | 'graph'>(() => getStored('activeView', 'chart'));
    const [zoomNodeId, setZoomNodeId] = useState<string | null>(null);
    const [renderedSvg, setRenderedSvg] = useState<string>('');
    const [graphError, setGraphError] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const isLarge = input.length > LARGE_INPUT_CHARS;

    useEffect(() => {
        try {
            if (!isLarge) localStorage.setItem(storageKey('jsonInput'), JSON.stringify(input));
            localStorage.setItem(storageKey('activeView'), JSON.stringify(activeView));
        } catch {
            // Storage full or unavailable: the tool still works, it just will not remember this input.
        }
    }, [tool.id, input, isLarge, activeView]);

    const { profile, error } = useMemo(() => {
        try {
            return { profile: parseProfile(input), error: null as string | null };
        } catch (e) {
            return { profile: null, error: e instanceof Error ? e.message : 'Could not read this input' };
        }
    }, [input]);

    const root = profile?.root ?? null;
    const unit: ProfileUnit = profile?.unit ?? 'ms';
    const graphTooLarge = (profile?.nodeCount ?? 0) > MAX_GRAPH_NODES;

    const replaceInput = (text: string, name: string | null = null) => {
        setInput(text);
        setFileName(name);
        setFileError(null);
        setZoomNodeId(null);
    };

    const loadFile = async (file: File | undefined) => {
        if (!file) return;
        if (file.size > MAX_FILE_BYTES) {
            setFileError(`${file.name} is ${formatBytes(file.size)}; the limit is ${formatBytes(MAX_FILE_BYTES)}.`);
            return;
        }
        try {
            replaceInput(await file.text(), file.name);
        } catch {
            setFileError(`Could not read ${file.name}.`);
        }
    };

    const zoomedRoot = useMemo(() => {
        if (!root) return null;
        if (!zoomNodeId) return root;
        return findNodeById(root, zoomNodeId) || root;
    }, [root, zoomNodeId]);

    useEffect(() => {
        if (activeView !== 'graph' || !root || graphTooLarge) return;
        let stale = false;
        renderMermaid(generateMermaidGraph(root, unit), 'dark')
            .then((result) => {
                if (stale) return;
                setRenderedSvg(result.svg);
                setGraphError(false);
            })
            .catch((e) => {
                if (stale) return;
                console.error('Mermaid error:', e);
                setRenderedSvg('');
                setGraphError(true);
            });
        return () => {
            stale = true;
        };
    }, [activeView, root, unit, graphTooLarge]);

    const handleExportSvg = () => {
        if (!renderedSvg) return;
        const blob = new Blob([renderedSvg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `latency_graph_${Date.now()}.svg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleFormatJson = () => {
        try {
            setInput(JSON.stringify(JSON.parse(input), null, 2));
        } catch {
            // Keep invalid JSON as-is
        }
    };

    const breakdown = useMemo(() => (root ? aggregateByName(root) : []), [root]);

    const renderFlamegraph = (rootNode: FlameNode) => {
        interface FlatNode {
            node: FlameNode;
            depth: number;
            left: number;
            width: number;
        }

        const total = rootNode.value;
        if (!total || total <= 0) {
            return (
                <div className="text-center opacity-60 py-12 font-mono text-xs">
                    The total must be greater than 0 to render a flamegraph.
                </div>
            );
        }

        const flatNodes: FlatNode[] = [];
        let hidden = 0;
        let maxDepth = 0;
        const walk = (node: FlameNode, depth: number, left: number) => {
            const width = node.value / total;
            if (width < MIN_FRAME_FRACTION) {
                hidden++;
                return;
            }
            flatNodes.push({ node, depth, left, width });
            if (depth > maxDepth) maxDepth = depth;
            let childLeft = left;
            node.children?.forEach((child) => {
                walk(child, depth + 1, childLeft);
                childLeft += child.value / total;
            });
        };
        walk(rootNode, 0, 0);

        const rowHeight = maxDepth > 14 ? 22 : 34;
        const isZoomed = zoomNodeId !== null && zoomNodeId !== root?.id;

        return (
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="opacity-70">
                        {isZoomed
                            ? `Zoomed: ${rootNode.name} (${formatValue(rootNode.value, unit)})`
                            : `Click any frame to zoom · Total: ${formatValue(rootNode.value, unit)}`}
                        {hidden > 0 && ` · ${hidden.toLocaleString('en-US')} sub-pixel frames hidden, zoom in to see them`}
                    </span>
                    {isZoomed && (
                        <ActionButton variant="small" onClick={() => setZoomNodeId(null)}>
                            <span className="inline-flex items-center gap-1">
                                <RotateCcw size={11} /> Reset Zoom
                            </span>
                        </ActionButton>
                    )}
                </div>

                <div
                    className="relative w-full overflow-hidden border border-current rounded-lg bg-[var(--bg-primary)]"
                    style={{ height: (maxDepth + 1) * rowHeight }}
                >
                    {flatNodes.map(({ node, depth, left, width }) => {
                        const share = Math.round(width * 1000) / 10;
                        return (
                            <button
                                key={node.id}
                                type="button"
                                onClick={() => setZoomNodeId(node.id)}
                                className="absolute border-r border-[var(--bg-primary)] border-b text-[10px] sm:text-xs font-mono flex items-center px-2 overflow-hidden hover:brightness-110 cursor-pointer whitespace-nowrap text-left"
                                style={{
                                    top: depth * rowHeight,
                                    left: `${left * 100}%`,
                                    width: `${width * 100}%`,
                                    height: rowHeight,
                                    backgroundColor: `hsl(${hueFor(node.name)}, 90%, ${54 + (depth % 2) * 8}%)`,
                                    color: '#000',
                                    paddingInline: width < 0.01 ? 0 : undefined,
                                }}
                                title={`${node.name}: ${formatValue(node.value, unit)} total · ${formatValue(node.selfTime, unit)} self (${share}%) — click to zoom`}
                            >
                                {width >= 0.01 && (
                                    <>
                                        <span className="font-bold mr-1 block truncate">{node.name}</span>
                                        <span className="opacity-75 hidden sm:inline truncate">
                                            {formatValue(node.value, unit, true)}
                                        </span>
                                    </>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="w-full">
            <ToolLayout.Header tool={tool} onBack={onBack} />
            <section className="land-dark">
                <div className="land-wrap">
                    <ToolLayout.Toolbar />
                    <div className="ws-frame grid grid-cols-1 lg:grid-cols-2 gap-8 min-h-[600px] p-6">
                        {/* Input Column */}
                        <div
                            className="flex flex-col gap-3 h-full min-w-0"
                            onDragOver={(e) => {
                                e.preventDefault();
                                setDropping(true);
                            }}
                            onDragLeave={() => setDropping(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setDropping(false);
                                void loadFile(e.dataTransfer.files[0]);
                            }}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label className="!mb-0">TRACE_OR_PROFILE</Label>
                                <div className="flex flex-wrap gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        className="hidden"
                                        onChange={(e) => {
                                            void loadFile(e.target.files?.[0]);
                                            e.target.value = '';
                                        }}
                                    />
                                    <ActionButton variant="small" onClick={() => fileInputRef.current?.click()}>
                                        <span className="inline-flex items-center gap-1">
                                            <FileUp size={11} /> Open file
                                        </span>
                                    </ActionButton>
                                    <ActionButton variant="small" onClick={() => replaceInput(TREE_EXAMPLE)}>
                                        Tree example
                                    </ActionButton>
                                    <ActionButton variant="small" onClick={() => replaceInput(STACKS_EXAMPLE)}>
                                        Stacks example
                                    </ActionButton>
                                    {profile?.format === 'tree' && !isLarge && (
                                        <ActionButton variant="small" onClick={handleFormatJson}>
                                            Format
                                        </ActionButton>
                                    )}
                                </div>
                            </div>

                            {isLarge ? (
                                <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center gap-3 border border-current rounded-xl p-6 font-mono text-xs text-center">
                                    <span className="font-bold [overflow-wrap:anywhere]">{fileName ?? 'Pasted profile'}</span>
                                    <span className="opacity-70">
                                        {formatBytes(input.length)} loaded. Too large to edit here, and it is not saved between visits.
                                    </span>
                                    <ActionButton variant="small" onClick={() => replaceInput(TREE_EXAMPLE)}>
                                        <span className="inline-flex items-center gap-1">
                                            <X size={11} /> Clear
                                        </span>
                                    </ActionButton>
                                </div>
                            ) : (
                                <textarea
                                    aria-label="Trace or profile"
                                    className={`flex-1 w-full bg-transparent border rounded-xl p-4 font-mono text-xs focus:bg-current/5 outline-none transition-all placeholder:opacity-30 resize-none min-h-[360px] ${
                                        dropping ? 'border-dashed border-[var(--hero)]' : 'border-current'
                                    }`}
                                    value={input}
                                    onChange={(e) => replaceInput(e.target.value)}
                                    spellCheck={false}
                                    wrap="off"
                                    placeholder="Paste a JSON latency tree, folded stacks, speedscope JSON or a .cpuprofile. Or drop a file here."
                                />
                            )}

                            <div className="font-mono text-[11px] opacity-70">
                                {profile
                                    ? `Detected: ${FORMAT_LABELS[profile.format]} · ${profile.nodeCount.toLocaleString('en-US')} frames${
                                          profile.note ? ` · ${profile.note}` : ''
                                      }`
                                    : 'Accepts a JSON latency tree, folded stacks, speedscope JSON and Chrome .cpuprofile. Files are read in your browser and never uploaded.'}
                            </div>
                            {(fileError ?? error) && (
                                <div className="text-red-400 text-xs font-mono p-3 rounded-xl border border-red-500 bg-red-500/10 [overflow-wrap:anywhere]">
                                    {fileError ?? error}
                                </div>
                            )}
                        </div>

                        {/* Visualization Column */}
                        <div className="flex flex-col gap-4 h-full min-w-0 border border-current rounded-xl p-4 bg-[var(--bg-secondary)] overflow-hidden">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap gap-2">
                                    {(
                                        [
                                            { id: 'chart', label: 'Flamegraph' },
                                            { id: 'breakdown', label: 'Breakdown' },
                                            { id: 'graph', label: 'Mermaid Graph' },
                                        ] as const
                                    ).map((tab) => (
                                        <ActionButton
                                            key={tab.id}
                                            variant="small"
                                            onClick={() => setActiveView(tab.id)}
                                            className={
                                                activeView === tab.id
                                                    ? '!bg-[var(--hero)] !text-[var(--hero-ink)]'
                                                    : ''
                                            }
                                        >
                                            {tab.label}
                                        </ActionButton>
                                    ))}
                                </div>

                                {activeView === 'graph' && renderedSvg && !graphTooLarge && (
                                    <ActionButton variant="small" onClick={handleExportSvg}>
                                        <span className="inline-flex items-center gap-1">
                                            <Download size={11} /> SVG
                                        </span>
                                    </ActionButton>
                                )}
                            </div>

                            <div className="flex-1 overflow-auto">
                                {root ? (
                                    activeView === 'chart' && zoomedRoot ? (
                                        <div key="chart" className="p-1">{renderFlamegraph(zoomedRoot)}</div>
                                    ) : activeView === 'breakdown' ? (
                                        <div key="breakdown" className="font-mono text-xs space-y-2">
                                            <div className="grid grid-cols-[1fr_84px_84px_56px] gap-2 pb-2 border-b border-current/25 text-[10px] uppercase tracking-wider opacity-65">
                                                <span>Function (sorted by self time)</span>
                                                <span className="text-right">Self</span>
                                                <span className="text-right">Total</span>
                                                <span className="text-right">Self %</span>
                                            </div>
                                            {breakdown.slice(0, MAX_BREAKDOWN_ROWS).map((row) => (
                                                <div
                                                    key={row.name}
                                                    className="grid grid-cols-[1fr_84px_84px_56px] gap-2 py-1.5 border-b border-current/10 items-center"
                                                    title={row.calls > 1 ? `${row.name} · appears in ${row.calls} call paths` : row.name}
                                                >
                                                    <span className="truncate font-bold">{row.name}</span>
                                                    <span className="text-right text-amber-300">{formatValue(row.self, unit, true)}</span>
                                                    <span className="text-right opacity-80">{formatValue(row.total, unit, true)}</span>
                                                    <span className="text-right opacity-70">
                                                        {root.value > 0 ? ((row.self / root.value) * 100).toFixed(1) : '0.0'}%
                                                    </span>
                                                </div>
                                            ))}
                                            {breakdown.length > MAX_BREAKDOWN_ROWS && (
                                                <div className="pt-2 opacity-60">
                                                    Showing the top {MAX_BREAKDOWN_ROWS} of {breakdown.length.toLocaleString('en-US')} functions.
                                                </div>
                                            )}
                                        </div>
                                    ) : graphTooLarge ? (
                                        <div key="graph-too-large" className="text-center opacity-60 mt-20 font-mono text-xs px-6">
                                            The graph view is for small hand-written trees. This profile has{' '}
                                            {profile?.nodeCount.toLocaleString('en-US')} frames, so use the Flamegraph or Breakdown tab.
                                        </div>
                                    ) : (
                                        // The SVG goes through React (not a ref) and each view is keyed, so switching
                                        // tabs replaces the DOM instead of reusing the node that holds the diagram.
                                        <div key="graph" className="mermaid-container flex justify-center p-4">
                                            {graphError ? (
                                                <span className="font-mono text-xs opacity-60">Error rendering graph</span>
                                            ) : (
                                                <div
                                                    className="w-full [&_svg]:block [&_svg]:mx-auto [&_svg]:max-w-full [&_svg]:h-auto"
                                                    // Sanitized by Mermaid (securityLevel: 'strict').
                                                    dangerouslySetInnerHTML={{ __html: renderedSvg }}
                                                />
                                            )}
                                        </div>
                                    )
                                ) : (
                                    <div className="text-center opacity-50 mt-20 font-mono text-xs">
                                        Nothing to show yet
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};
