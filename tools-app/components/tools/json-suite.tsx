import React, { useState, useEffect, useMemo } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { JsonTreeNode } from '../ui/json-tree-node';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';
import { diffLines } from 'diff';
import { v4 as uuidv4 } from 'uuid';
import { Maximize2, Minimize2, Upload } from 'lucide-react';

interface JsonSuiteProps {
    tool: Tool;
    onBack: () => void;
}

const sortObjectKeys = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sortObjectKeys);
    if (value !== null && typeof value === 'object') {
        const sorted: Record<string, unknown> = {};
        Object.keys(value as Record<string, unknown>)
            .sort()
            .forEach((k) => {
                sorted[k] = sortObjectKeys((value as Record<string, unknown>)[k]);
            });
        return sorted;
    }
    return value;
};

const analyzeJsonStats = (value: unknown): { keys: number; depth: number } => {
    let keys = 0;
    const walk = (v: unknown, d: number): number => {
        if (Array.isArray(v)) {
            return v.reduce((max, item) => Math.max(max, walk(item, d + 1)), d);
        }
        if (v !== null && typeof v === 'object') {
            const entries = Object.entries(v as Record<string, unknown>);
            keys += entries.length;
            return entries.reduce((max, [, val]) => Math.max(max, walk(val, d + 1)), d);
        }
        return d;
    };
    const depth = walk(value, 0);
    return { keys, depth };
};

const formatBytes = (n: number): string => {
    if (n < 1024) return `${n} B`;
    return `${(n / 1024).toFixed(1)} KB`;
};

export const JsonSuite: React.FC<JsonSuiteProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try { return JSON.parse(stored); } catch { return stored; }
    };

    const [input, setInput] = useState<string>(() => getStored('input', ''));
    const [input2, setInput2] = useState<string>(() => getStored('input2', ''));
    const [jsonMode, setJsonMode] = useState<'prettify' | 'minify' | 'diff' | 'explore'>(() => getStored('jsonMode', 'prettify'));
    const [diffView, setDiffView] = useState<'unified' | 'side'>(() => getStored('diffView', 'unified'));
    const [sortKeys, setSortKeys] = useState<boolean>(() => getStored('sortKeys', false));
    const [indent, setIndent] = useState<'2' | '4' | 'tab'>(() => getStored('indent', '2'));

    const [isInputOpen, setIsInputOpen] = useState(true);
    const [isOutputOpen, setIsOutputOpen] = useState(true);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input2`, JSON.stringify(input2));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_jsonMode`, JSON.stringify(jsonMode));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_diffView`, JSON.stringify(diffView));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_sortKeys`, JSON.stringify(sortKeys));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_indent`, JSON.stringify(indent));
    }, [tool.id, input, input2, jsonMode, diffView, sortKeys, indent]);

    const indentVal = indent === 'tab' ? '\t' : Number(indent);

    const { output, error, stats, diffLeft, diffRight } = useMemo(() => {
        try {
            if (!input && jsonMode !== 'diff') {
                return { output: '', error: null, stats: null, diffLeft: '', diffRight: '' };
            }

            if (jsonMode === 'diff') {
                if (!input || !input2) {
                    return { output: '', error: null, stats: null, diffLeft: '', diffRight: '' };
                }
                let leftStr = input;
                let rightStr = input2;
                if (sortKeys) {
                    leftStr = JSON.stringify(sortObjectKeys(JSON.parse(input)), null, 2);
                    rightStr = JSON.stringify(sortObjectKeys(JSON.parse(input2)), null, 2);
                }
                const diff = diffLines(leftStr, rightStr);
                const result = diff
                    .map((part) => (part.added ? '[+] ' : part.removed ? '[-] ' : '    ') + part.value)
                    .join('');
                return { output: result, error: null, stats: null, diffLeft: leftStr, diffRight: rightStr };
            }

            const parsed = JSON.parse(input);
            const normalized = sortKeys ? sortObjectKeys(parsed) : parsed;
            const computedStats = analyzeJsonStats(normalized);
            const result =
                jsonMode === 'prettify'
                    ? JSON.stringify(normalized, null, indentVal)
                    : JSON.stringify(normalized);

            return {
                output: result,
                error: null,
                stats: { ...computedStats, bytes: new TextEncoder().encode(result).length },
                diffLeft: '',
                diffRight: '',
            };
        } catch (e: any) {
            return {
                output: '',
                error: e?.message || 'Invalid JSON',
                stats: null,
                diffLeft: '',
                diffRight: '',
            };
        }
    }, [input, input2, jsonMode, sortKeys, indentVal]);

    const generateLocalRandomData = () => {
        const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
        const randomStr = (len = 8) => Math.random().toString(36).substring(2, 2 + len).toUpperCase();

        const generateJson = (depth = 0): any => {
            if (depth > 0 && (depth > 2 || Math.random() > 0.7)) {
                return Math.random() > 0.5 ? randomInt(100, 999) : randomStr(6);
            }
            const isArray = depth === 0 ? Math.random() > 0.8 : Math.random() > 0.9;
            if (isArray) {
                return Array.from({ length: randomInt(2, 5) }).map(() => ({
                    id: uuidv4().slice(0, 8),
                    status: Math.random() > 0.5 ? 'ACTIVE' : 'PENDING',
                    value: randomInt(0, 1000),
                }));
            }
            const obj: any = {};
            const keys = ['id', 'status', 'meta', 'user', 'config', 'data', 'token', 'access', 'context', 'session'];
            keys
                .sort(() => Math.random() - 0.5)
                .slice(0, randomInt(3, 5))
                .forEach((k) => {
                    obj[k] = generateJson(depth + 1);
                });
            return obj;
        };
        const dataA = JSON.stringify(generateJson(), null, 2);
        if (jsonMode === 'diff') {
            const dataB = JSON.stringify(generateJson(), null, 2);
            setInput(dataA);
            setInput2(dataB);
        } else {
            setInput(dataA);
        }
    };

    const handleFileUpload = async (file: File) => {
        const text = await file.text();
        setInput(text);
    };

    const handleDownload = () => {
        if (!output) return;
        const isJson = jsonMode !== 'diff' && jsonMode !== 'explore';
        const blob = new Blob([output], { type: isJson ? 'application/json' : 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `output_${tool.id}_${Date.now()}.${isJson ? 'json' : 'txt'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const renderSideBySideDiff = () => {
        if (!diffLeft || !diffRight) return null;
        const diff = diffLines(diffLeft, diffRight);

        const leftCols: React.ReactNode[] = [];
        const rightCols: React.ReactNode[] = [];

        diff.forEach((part, partIdx) => {
            const lines = part.value.split('\n');
            if (lines[lines.length - 1] === '') lines.pop();

            lines.forEach((line, lineIdx) => {
                const key = `${partIdx}-${lineIdx}`;
                if (part.added) {
                    leftCols.push(<div key={`L-${key}`} className="h-5 bg-current opacity-5 mb-[1px]" />);
                    rightCols.push(
                        <div key={`R-${key}`} className="h-5 bg-green-500/10 text-green-500 px-2 mb-[1px] whitespace-nowrap overflow-hidden text-ellipsis">
                            + {line}
                        </div>
                    );
                } else if (part.removed) {
                    leftCols.push(
                        <div key={`L-${key}`} className="h-5 bg-red-500/10 text-red-500 px-2 mb-[1px] whitespace-nowrap overflow-hidden text-ellipsis">
                            - {line}
                        </div>
                    );
                    rightCols.push(<div key={`R-${key}`} className="h-5 bg-current opacity-5 mb-[1px]" />);
                } else {
                    leftCols.push(
                        <div key={`L-${key}`} className="h-5 px-2 mb-[1px] opacity-40 whitespace-nowrap overflow-hidden text-ellipsis">
                            {line}
                        </div>
                    );
                    rightCols.push(
                        <div key={`R-${key}`} className="h-5 px-2 mb-[1px] opacity-40 whitespace-nowrap overflow-hidden text-ellipsis">
                            {line}
                        </div>
                    );
                }
            });
        });

        return (
            <div className="grid grid-cols-2 font-mono text-[10px] leading-none border border-current/10 h-full overflow-y-auto w-full">
                <div className="border-r border-current/10 flex flex-col w-full overflow-hidden">{leftCols}</div>
                <div className="flex flex-col w-full overflow-hidden">{rightCols}</div>
            </div>
        );
    };

    const toggleInput = () => {
        if (isInputOpen && !isOutputOpen) setIsOutputOpen(true);
        setIsInputOpen(!isInputOpen);
    };
    const toggleOutput = () => {
        if (isOutputOpen && !isInputOpen) setIsInputOpen(true);
        setIsOutputOpen(!isOutputOpen);
    };

    return (
        <div className="w-full">
            <ToolLayout.Header tool={tool} onBack={onBack} />
            <section className="land-dark">
                <div className="land-wrap">
                    <ToolLayout.Toolbar />
                    <div className="ws-frame flex flex-col lg:flex-row min-h-[600px]">
                        {/* INPUT PANEL */}
                        <div className={`flex flex-col border-b lg:border-b-0 lg:border-r border-current transition-all duration-300 ease-in-out ${isInputOpen ? (isOutputOpen ? 'lg:w-1/2' : 'lg:w-full') : 'lg:w-12 bg-current/5'}`}>
                            {isInputOpen ? (
                                <>
                                    <div className="flex flex-wrap justify-between items-center gap-2 p-4 border-b border-current min-h-[60px]">
                                        <div className="flex flex-wrap gap-1.5">
                                            {(['prettify', 'minify', 'diff', 'explore'] as const).map((mode) => (
                                                <button
                                                    key={mode}
                                                    type="button"
                                                    onClick={() => setJsonMode(mode)}
                                                    className={`font-mono text-[9px] font-black tracking-widest px-2 py-1 border border-current uppercase transition-all ${
                                                        jsonMode === mode
                                                            ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                            : 'opacity-45 hover:opacity-100'
                                                    }`}
                                                >
                                                    {mode}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <label className="cursor-pointer inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase px-2 py-1 border border-current/30 hover:border-current rounded">
                                                <Upload size={11} /> File
                                                <input
                                                    type="file"
                                                    accept=".json,application/json,text/plain"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                        const f = e.target.files?.[0];
                                                        if (f) void handleFileUpload(f);
                                                        e.target.value = '';
                                                    }}
                                                />
                                            </label>
                                            <ActionButton onClick={generateLocalRandomData} variant="small">
                                                Example
                                            </ActionButton>
                                            <button type="button" onClick={toggleInput} className="opacity-40 hover:opacity-100 p-1.5">
                                                <Minimize2 size={15} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Options bar: Sort Keys + Indent */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-current/15 font-mono text-[10px]">
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer uppercase">
                                            <input
                                                type="checkbox"
                                                checked={sortKeys}
                                                onChange={(e) => setSortKeys(e.target.checked)}
                                                className="accent-[var(--hero)]"
                                            />
                                            {jsonMode === 'diff' ? 'Semantic Normalize & Sort Keys' : 'Sort Keys A–Z'}
                                        </label>

                                        {jsonMode === 'prettify' && (
                                            <div className="flex items-center gap-1">
                                                <span className="opacity-60 mr-1 uppercase">Indent:</span>
                                                {(['2', '4', 'tab'] as const).map((ind) => (
                                                    <button
                                                        key={ind}
                                                        type="button"
                                                        onClick={() => setIndent(ind)}
                                                        className={`px-1.5 py-0.5 rounded border uppercase ${
                                                            indent === ind
                                                                ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)] font-bold'
                                                                : 'border-current/25 opacity-60 hover:opacity-100'
                                                        }`}
                                                    >
                                                        {ind === 'tab' ? 'Tab' : `${ind}sp`}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-4 flex-grow overflow-auto flex flex-col gap-4">
                                        {jsonMode === 'diff' ? (
                                            <div className="flex flex-col gap-4 h-full">
                                                <Input multiline className="flex-1 font-mono text-xs" placeholder="JSON_A (Original)" value={input} onChange={(e) => setInput(e.target.value)} />
                                                <Input multiline className="flex-1 font-mono text-xs" placeholder="JSON_B (Modified)" value={input2} onChange={(e) => setInput2(e.target.value)} />
                                            </div>
                                        ) : (
                                            <Input multiline className="h-full font-mono text-xs" placeholder="INPUT_JSON" value={input} onChange={(e) => setInput(e.target.value)} />
                                        )}
                                        {error && (
                                            <div
                                                className="p-3 rounded-xl border-2 text-xs font-bold uppercase tracking-wide"
                                                style={{ background: '#ffab70', color: '#141414', borderColor: '#141414' }}
                                            >
                                                ERROR: {error}
                                            </div>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-start pt-8 cursor-pointer hover:bg-current/10 transition-colors gap-8" onClick={toggleInput}>
                                    <Maximize2 size={16} className="opacity-40" />
                                    <div className="font-mono text-[10px] font-black tracking-[0.3em] uppercase opacity-40 whitespace-nowrap rotate-90 origin-center translate-y-2">
                                        INPUT
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* OUTPUT PANEL */}
                        <div className={`flex flex-col transition-all duration-300 ease-in-out ${isOutputOpen ? (isInputOpen ? 'lg:w-1/2' : 'lg:w-full') : 'lg:w-12 bg-current/5'}`}>
                            {isOutputOpen ? (
                                <>
                                    <div className="flex flex-wrap justify-between items-center gap-2 p-4 border-b border-current min-h-[60px]">
                                        <div className="flex items-center gap-3">
                                            <span className="font-mono text-[10px] font-black tracking-[0.3em] uppercase">
                                                {jsonMode === 'explore' ? 'EXPLORER' : jsonMode === 'diff' ? 'DIFF' : 'OUTPUT'}
                                            </span>
                                            {stats && (
                                                <span className="font-mono text-[10px] opacity-60">
                                                    {formatBytes(stats.bytes)} · {stats.keys} keys · depth {stats.depth}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {jsonMode === 'diff' && output && (
                                                <div className="flex border border-current scale-90">
                                                    {(['unified', 'side'] as const).map((view) => (
                                                        <button
                                                            key={view}
                                                            type="button"
                                                            onClick={() => setDiffView(view)}
                                                            className={`font-mono text-[10px] font-black px-2 py-0.5 transition-all border-r last:border-r-0 border-current uppercase ${
                                                                diffView === view
                                                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)]'
                                                                    : 'opacity-45 hover:opacity-100'
                                                            }`}
                                                        >
                                                            {view}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                            {output && (
                                                <div className="flex gap-2">
                                                    <CopyButton text={output} label="COPY" />
                                                    <ActionButton variant="small" onClick={handleDownload}>
                                                        DL
                                                    </ActionButton>
                                                </div>
                                            )}
                                            <button type="button" onClick={toggleOutput} className="opacity-40 hover:opacity-100 p-1.5">
                                                <Minimize2 size={15} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex-grow overflow-auto p-4 relative">
                                        {!output && !error && (
                                            <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
                                                <span className="font-mono text-[10px] font-black tracking-[0.5em] uppercase">
                                                    Ready...
                                                </span>
                                            </div>
                                        )}
                                        {output &&
                                            (jsonMode === 'explore' ? (
                                                (() => {
                                                    try {
                                                        return (
                                                            <div className="p-2">
                                                                <JsonTreeNode name="root" data={JSON.parse(output)} />
                                                            </div>
                                                        );
                                                    } catch {
                                                        return null;
                                                    }
                                                })()
                                            ) : jsonMode === 'diff' ? (
                                                diffView === 'side' ? (
                                                    renderSideBySideDiff()
                                                ) : (
                                                    <div className="font-mono text-xs whitespace-pre-wrap leading-relaxed">
                                                        {output.split('\n').map((line, i) => (
                                                            <div
                                                                key={i}
                                                                className={`px-2 py-0.5 border-l-2 ${
                                                                    line.startsWith('[+]')
                                                                        ? 'text-green-500 bg-green-500/5 border-green-500'
                                                                        : line.startsWith('[-]')
                                                                        ? 'text-red-500 bg-red-500/5 border-red-500'
                                                                        : 'opacity-40 border-transparent'
                                                                }`}
                                                            >
                                                                {line}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )
                                            ) : (
                                                <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">
                                                    {output}
                                                </pre>
                                            ))}
                                    </div>
                                </>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-start pt-8 cursor-pointer hover:bg-current/10 transition-colors gap-8" onClick={toggleOutput}>
                                    <Maximize2 size={16} className="opacity-40" />
                                    <div className="font-mono text-[10px] font-black tracking-[0.3em] uppercase opacity-40 whitespace-nowrap rotate-90 origin-center translate-y-2">
                                        OUTPUT
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};
