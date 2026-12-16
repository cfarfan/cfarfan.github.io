import React, { useState, useEffect, useMemo } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import mermaid from 'mermaid';

interface LatencyVisualizerProps {
    tool: Tool;
    onBack: () => void;
}

interface Node {
    id: string;
    name: string;
    value: number;
    selfTime: number;
    children?: Node[];
}

interface RawNode {
    name?: string;
    value?: number;
    children?: RawNode[];
}

const DEFAULT_JSON = JSON.stringify(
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

let mermaidInitialized = false;

const normalizeNode = (raw: RawNode, path = '0'): Node => {
    const children = Array.isArray(raw.children)
        ? raw.children.map((c, idx) => normalizeNode(c, `${path}-${idx}`))
        : undefined;

    const childrenSum = children ? children.reduce((acc, child) => acc + child.value, 0) : 0;
    const rawVal = typeof raw.value === 'number' && !Number.isNaN(raw.value) ? raw.value : undefined;
    const value = rawVal !== undefined ? rawVal : childrenSum;
    const selfTime = Math.max(0, value - childrenSum);

    return {
        id: path,
        name: String(raw.name ?? 'Unnamed'),
        value,
        selfTime,
        children,
    };
};

const findNodeById = (root: Node, id: string): Node | null => {
    if (root.id === id) return root;
    if (root.children) {
        for (const c of root.children) {
            const found = findNodeById(c, id);
            if (found) return found;
        }
    }
    return null;
};

const flattenStats = (node: Node, total: number, depth = 0): Array<{ id: string; name: string; value: number; selfTime: number; pct: number; depth: number }> => {
    const current = {
        id: node.id,
        name: node.name,
        value: node.value,
        selfTime: node.selfTime,
        pct: total > 0 ? (node.value / total) * 100 : 0,
        depth,
    };
    const kids = node.children ? node.children.flatMap((c) => flattenStats(c, total, depth + 1)) : [];
    return [current, ...kids];
};

const generateMermaidGraph = (node: Node, parentId?: string, nodeId = 'root'): string => {
    let def = '';
    const currentId = nodeId.replace(/[^a-zA-Z0-9]/g, '');
    const safeName = String(node.name ?? 'Node').replace(/"/g, '&quot;').replace(/[<>]/g, '');
    const label = `${safeName}<br/>${node.value}ms`;
    def += `${currentId}["${label}"]\n`;

    if (parentId) {
        def += `${parentId} --> ${currentId}\n`;
    }

    if (node.children) {
        node.children.forEach((child, index) => {
            def += generateMermaidGraph(child, currentId, `${currentId}_${index}`);
        });
    }

    if (!parentId) return `graph TD\n${def}`;
    return def;
};

export const LatencyVisualizer: React.FC<LatencyVisualizerProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try { return JSON.parse(stored); } catch { return stored; }
    };

    const [jsonInput, setJsonInput] = useState<string>(() => getStored('jsonInput', DEFAULT_JSON));
    const [activeView, setActiveView] = useState<'chart' | 'breakdown' | 'graph'>(() => getStored('activeView', 'chart'));
    const [zoomNodeId, setZoomNodeId] = useState<string | null>(null);
    const [renderedSvg, setRenderedSvg] = useState<string>('');
    const graphRef = React.useRef<HTMLDivElement>(null);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_jsonInput`, JSON.stringify(jsonInput));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_activeView`, JSON.stringify(activeView));
    }, [tool.id, jsonInput, activeView]);

    const { parsedData, error } = useMemo(() => {
        try {
            const parsed: RawNode = JSON.parse(jsonInput);
            return { parsedData: normalizeNode(parsed), error: null as string | null };
        } catch (e: any) {
            return { parsedData: null, error: e?.message || 'Invalid JSON' };
        }
    }, [jsonInput]);

    const zoomedRoot = useMemo(() => {
        if (!parsedData) return null;
        if (!zoomNodeId) return parsedData;
        return findNodeById(parsedData, zoomNodeId) || parsedData;
    }, [parsedData, zoomNodeId]);

    useEffect(() => {
        if (activeView === 'graph' && parsedData && graphRef.current) {
            if (!mermaidInitialized) {
                mermaid.initialize({ startOnLoad: false, theme: 'dark', fontFamily: 'monospace' });
                mermaidInitialized = true;
            }
            const graphDefinition = generateMermaidGraph(parsedData);
            const renderId = `mermaid-graph-${Date.now()}`;

            mermaid
                .render(renderId, graphDefinition)
                .then((result) => {
                    setRenderedSvg(result.svg);
                    if (graphRef.current) {
                        graphRef.current.innerHTML = result.svg;
                    }
                })
                .catch((e) => {
                    console.error('Mermaid error:', e);
                    setRenderedSvg('');
                    if (graphRef.current) graphRef.current.textContent = 'Error rendering graph';
                });
        }
    }, [activeView, parsedData]);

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
            setJsonInput(JSON.stringify(JSON.parse(jsonInput), null, 2));
        } catch {
            // Keep invalid JSON as-is
        }
    };

    const breakdownRows = useMemo(() => {
        if (!parsedData) return [];
        return flattenStats(parsedData, parsedData.value).sort((a, b) => b.selfTime - a.selfTime);
    }, [parsedData]);

    const renderFlamegraph = (rootNode: Node) => {
        interface FlatNode {
            id: string;
            name: string;
            value: number;
            selfTime: number;
            depth: number;
            left: number;
            width: number;
        }

        const flatten = (node: Node, depth: number, left: number, total: number): FlatNode[] => {
            const width = node.value / total;
            const current: FlatNode = { id: node.id, name: node.name, value: node.value, selfTime: node.selfTime, depth, left, width };
            let result = [current];

            let childLeft = left;
            if (node.children) {
                node.children.forEach((child) => {
                    result = [...result, ...flatten(child, depth + 1, childLeft, total)];
                    childLeft += child.value / total;
                });
            }
            return result;
        };

        const totalDuration = rootNode.value;
        if (!totalDuration || totalDuration <= 0) {
            return (
                <div className="text-center opacity-60 py-12 font-mono text-xs">
                    Total duration must be greater than 0ms to render flamegraph.
                </div>
            );
        }

        const flatNodes = flatten(rootNode, 0, 0, totalDuration);
        const maxDepth = Math.max(...flatNodes.map((n) => n.depth));
        const rowHeight = 34;

        return (
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="opacity-70">
                        {zoomNodeId && zoomNodeId !== parsedData?.id
                            ? `Zoomed: ${rootNode.name} (${rootNode.value}ms)`
                            : `Click any span to zoom · Total: ${rootNode.value}ms`}
                    </span>
                    {zoomNodeId && zoomNodeId !== parsedData?.id && (
                        <ActionButton variant="small" onClick={() => setZoomNodeId(null)}>
                            <span className="inline-flex items-center gap-1">
                                <RotateCcw size={11} /> Reset Zoom
                            </span>
                        </ActionButton>
                    )}
                </div>

                <div
                    className="relative w-full overflow-x-auto border border-current rounded-lg bg-[var(--bg-primary)]"
                    style={{ height: (maxDepth + 1) * rowHeight }}
                >
                    {flatNodes.map((item, i) => {
                        const hue = ((item.depth * 20 + item.name.length * 5) % 60) + 10;
                        const lightness = 52 + (i % 2) * 10;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setZoomNodeId(item.id)}
                                className="absolute border-r border-[var(--bg-primary)] border-b text-[10px] sm:text-xs font-mono flex items-center px-2 overflow-hidden hover:brightness-110 transition-all cursor-pointer whitespace-nowrap text-left"
                                style={{
                                    top: item.depth * rowHeight,
                                    left: `${item.left * 100}%`,
                                    width: `${item.width * 100}%`,
                                    height: rowHeight,
                                    backgroundColor: `hsl(${hue}, 90%, ${lightness}%)`,
                                    color: '#000',
                                }}
                                title={`${item.name}: ${item.value}ms total · ${item.selfTime}ms self (${Math.round(item.width * 100)}%) — click to zoom`}
                            >
                                <span className="font-bold mr-1 block truncate">{item.name}</span>
                                <span className="opacity-75 hidden sm:inline truncate">{item.value}ms</span>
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
                    <div className="ws-frame grid grid-cols-1 lg:grid-cols-2 gap-8 min-h-[600px] p-6">
                        {/* Input Column */}
                        <div className="flex flex-col gap-3 h-full">
                            <div className="flex items-center justify-between gap-2">
                                <Label className="!mb-0">JSON_TRACE_DATA</Label>
                                <div className="flex gap-2">
                                    <ActionButton variant="small" onClick={handleFormatJson}>
                                        Format
                                    </ActionButton>
                                    <ActionButton
                                        variant="small"
                                        onClick={() => {
                                            setJsonInput(DEFAULT_JSON);
                                            setZoomNodeId(null);
                                        }}
                                    >
                                        Reset
                                    </ActionButton>
                                </div>
                            </div>
                            <textarea
                                className="flex-1 w-full bg-transparent border border-current rounded-xl p-4 font-mono text-xs focus:bg-current/5 outline-none transition-all placeholder:opacity-30 resize-none min-h-[360px]"
                                value={jsonInput}
                                onChange={(e) => setJsonInput(e.target.value)}
                                placeholder="Paste your JSON latency tree here..."
                            />
                            {error && (
                                <div className="text-red-400 text-xs font-mono p-3 rounded-xl border border-red-500 bg-red-500/10">
                                    {error}
                                </div>
                            )}
                        </div>

                        {/* Visualization Column */}
                        <div className="flex flex-col gap-4 h-full border border-current rounded-xl p-4 bg-[var(--bg-secondary)] overflow-hidden">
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

                                {activeView === 'graph' && renderedSvg && (
                                    <ActionButton variant="small" onClick={handleExportSvg}>
                                        <span className="inline-flex items-center gap-1">
                                            <Download size={11} /> SVG
                                        </span>
                                    </ActionButton>
                                )}
                            </div>

                            <div className="flex-1 overflow-auto">
                                {parsedData ? (
                                    activeView === 'chart' && zoomedRoot ? (
                                        <div className="p-1">{renderFlamegraph(zoomedRoot)}</div>
                                    ) : activeView === 'breakdown' ? (
                                        <div className="font-mono text-xs space-y-2">
                                            <div className="grid grid-cols-[1fr_76px_76px_64px] gap-2 pb-2 border-b border-current/25 text-[10px] uppercase tracking-wider opacity-65">
                                                <span>Span (sorted by self time)</span>
                                                <span className="text-right">Self</span>
                                                <span className="text-right">Total</span>
                                                <span className="text-right">%</span>
                                            </div>
                                            {breakdownRows.map((row) => (
                                                <div
                                                    key={row.id}
                                                    className="grid grid-cols-[1fr_76px_76px_64px] gap-2 py-1.5 border-b border-current/10 items-center"
                                                >
                                                    <span className="truncate font-bold">{row.name}</span>
                                                    <span className="text-right text-amber-300">{row.selfTime}ms</span>
                                                    <span className="text-right opacity-80">{row.value}ms</span>
                                                    <span className="text-right opacity-70">{row.pct.toFixed(1)}%</span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="mermaid-container flex justify-center p-4">
                                            <div ref={graphRef} />
                                        </div>
                                    )
                                ) : (
                                    <div className="text-center opacity-50 mt-20 font-mono text-xs">
                                        Invalid or empty JSON data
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
