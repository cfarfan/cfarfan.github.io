import React, { useState, useEffect, useMemo } from 'react';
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
    name: string;
    value: number; // Normalized value is always present
    children?: Node[];
}

interface RawNode {
    name: string;
    value?: number;
    children?: RawNode[];
}

const DEFAULT_JSON = JSON.stringify({
    name: "Total Request",
    // value is missing here to demonstrate auto-sum
    children: [
        {
            name: "Database",
            value: 300,
            children: [
                { name: "Query Parsing", value: 50 },
                { name: "Row Fetching", value: 200 },
                { name: "Serialization", value: 50 }
            ]
        },
        {
            name: "External API",
            value: 150,
            children: [
                { name: "DNS Lookup", value: 20 },
                { name: "TLS Handshake", value: 30 },
                { name: "Data Transfer", value: 100 }
            ]
        },
        {
            name: "Processing",
            value: 50
        }
    ]
}, null, 2);

export const LatencyVisualizer: React.FC<LatencyVisualizerProps> = ({ tool, onBack }) => {
    const [jsonInput, setJsonInput] = useState(DEFAULT_JSON);
    const [parsedData, setParsedData] = useState<Node | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [activeView, setActiveView] = useState<'chart' | 'graph'>('chart');
    const graphRef = React.useRef<HTMLDivElement>(null);

    // Recursive function to normalize raw input and calculate missing values
    const normalizeNode = (raw: RawNode): Node => {
        const children = raw.children?.map(normalizeNode);

        let value = raw.value;

        // If value is missing, sum the children
        if (value === undefined || value === null) {
            if (children && children.length > 0) {
                value = children.reduce((acc, child) => acc + child.value, 0);
            } else {
                value = 0;
            }
        }

        return {
            name: raw.name,
            value: value,
            children: children
        };
    };

    useEffect(() => {
        try {
            const parsed: RawNode = JSON.parse(jsonInput);
            const normalized = normalizeNode(parsed);
            setParsedData(normalized);
            setError(null);
        } catch (e) {
            setParsedData(null);
            setError((e as Error).message);
        }
    }, [jsonInput]);

    useEffect(() => {
        if (activeView === 'graph' && parsedData && graphRef.current) {
            mermaid.initialize({ startOnLoad: false, theme: 'dark', fontFamily: 'monospace' });
            const graphDefinition = generateMermaidGraph(parsedData);
            const renderId = `mermaid-graph-${Date.now()}`;

            mermaid.render(renderId, graphDefinition).then((result) => {
                if (graphRef.current) {
                    graphRef.current.innerHTML = result.svg;
                }
            }).catch(e => {
                console.error("Mermaid error:", e);
                if (graphRef.current) graphRef.current.textContent = "Error rendering graph";
            });
        }
    }, [activeView, parsedData]);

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

        if (!parentId) {
            return `graph TD\n${def}`;
        }
        return def;
    };

    const renderFlamegraph = (rootNode: Node) => {
        if (!rootNode) return null;

        // Flatten the tree into absolute segments
        interface FlatNode {
            name: string;
            value: number;
            depth: number;
            left: number; // 0-1 ratio
            width: number; // 0-1 ratio
        }

        const flatten = (node: Node, depth: number, left: number, total: number): FlatNode[] => {
            const width = node.value / total;
            const current: FlatNode = { name: node.name, value: node.value, depth, left, width };
            let result = [current];

            let childLeft = left;
            if (node.children) {
                node.children.forEach(child => {
                    result = [...result, ...flatten(child, depth + 1, childLeft, total)];
                    childLeft += (child.value / total);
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
        const maxDepth = Math.max(...flatNodes.map(n => n.depth));
        const rowHeight = 32; // px

        return (
            <div className="relative w-full overflow-x-auto border border-current bg-[var(--bg-primary)]" style={{ height: (maxDepth + 1) * rowHeight }}>
                {flatNodes.map((item, i) => {
                    // Generate color based on hash or depth
                    // Warm colors for flamegraph feel (Orange/Yellow/Red)
                    // Or user theme colors. Let's mix standard flamegraph aesthetics with clean UI.
                    const hue = (item.depth * 20 + item.name.length * 5) % 60 + 10; // 10-70 (Orange/Yellow range)
                    const lightness = 50 + (i % 2) * 10; // Alternate lightness for contrast

                    return (
                        <div
                            key={i}
                            className="absolute border-r border-[var(--bg-primary)] border-b text-[10px] sm:text-xs font-mono flex items-center px-2 overflow-hidden hover:brightness-110 transition-all cursor-crosshair group whitespace-nowrap"
                            style={{
                                top: item.depth * rowHeight,
                                left: `${item.left * 100}%`,
                                width: `${item.width * 100}%`,
                                height: rowHeight,
                                backgroundColor: `hsl(${hue}, 90%, ${lightness}%)`,
                                color: '#000', // Black text on warm colors is usually readable
                            }}
                            title={`${item.name}: ${item.value}ms (${Math.round(item.width * 100)}%)`}
                        >
                            <span className="font-bold mr-1 block truncate">{item.name}</span>
                            <span className="opacity-75 block truncate hidden sm:inline"> {item.value}ms</span>
                        </div>
                    );
                })}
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
                <div className="flex flex-col gap-4 h-full">
                    <Label>JSON DATA</Label>
                    <textarea
                        className="flex-1 w-full bg-transparent border border-current p-4 font-mono text-sm focus:bg-current/5 outline-none transition-all placeholder:opacity-30 resize-none"
                        value={jsonInput}
                        onChange={(e) => setJsonInput(e.target.value)}
                        placeholder="Paste your JSON here..."
                    />
                    {error && (
                        <div className="text-red-500 text-xs font-mono p-2 border border-red-500 bg-red-500/10">
                            {error}
                        </div>
                    )}
                </div>

                {/* Visualization Column */}
                <div className="flex flex-col gap-4 h-full border border-current p-4 bg-[var(--bg-secondary)] overflow-hidden">
                    <div className="flex gap-2 mb-4">
                        <ActionButton
                            onClick={() => setActiveView('chart')}
                            className={activeView === 'chart' ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : ''}
                        >
                            Flamegraph
                        </ActionButton>
                        <ActionButton
                            onClick={() => setActiveView('graph')}
                            className={activeView === 'graph' ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : ''}
                        >
                            Mermaid Graph
                        </ActionButton>
                    </div>

                    <div className="flex-1 overflow-auto">
                        {parsedData ? (
                            activeView === 'chart' ? (
                                <div className="p-2">
                                    {renderFlamegraph(parsedData)}
                                </div>
                            ) : (
                                <div className="mermaid-container flex justify-center p-4">
                                    <div ref={graphRef} />
                                </div>
                            )
                        ) : (
                            <div className="text-center opacity-50 mt-20 font-mono">
                                Invalid or empty data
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
