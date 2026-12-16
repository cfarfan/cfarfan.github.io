import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { JsonTreeNode } from '../ui/json-tree-node';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';
import { diffLines } from 'diff';
import { v4 as uuidv4 } from 'uuid';
import { Maximize2, Minimize2 } from 'lucide-react';

interface JsonSuiteProps {
    tool: Tool;
    onBack: () => void;
}

export const JsonSuite: React.FC<JsonSuiteProps> = ({ tool, onBack }) => {
    // Persistence
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try { return JSON.parse(stored); } catch { return stored; }
    };

    // State
    const [input, setInput] = useState(() => getStored('input', ''));
    const [input2, setInput2] = useState(() => getStored('input2', ''));
    const [output, setOutput] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [jsonMode, setJsonMode] = useState<'prettify' | 'minify' | 'diff' | 'explore'>(() => getStored('jsonMode', 'prettify'));
    const [diffView, setDiffView] = useState<'unified' | 'side'>(() => getStored('diffView', 'unified'));

    // Layout State
    const [isInputOpen, setIsInputOpen] = useState(true);
    const [isOutputOpen, setIsOutputOpen] = useState(true);

    // Save state
    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input2`, JSON.stringify(input2));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_jsonMode`, JSON.stringify(jsonMode));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_diffView`, JSON.stringify(diffView));
    }, [tool.id, input, input2, jsonMode, diffView]);

    // Reactive Processing
    useEffect(() => {
        try {
            if (!input && jsonMode !== 'diff') { setOutput(''); return; }

            let result = '';
            if (jsonMode === 'prettify') result = JSON.stringify(JSON.parse(input), null, 2);
            else if (jsonMode === 'minify') result = JSON.stringify(JSON.parse(input));
            else if (jsonMode === 'diff') {
                if (!input || !input2) { setOutput(''); return; }
                const diff = diffLines(input, input2);
                result = diff.map(part => (part.added ? '[+] ' : part.removed ? '[-] ' : '    ') + part.value).join('');
            } else if (jsonMode === 'explore') result = JSON.stringify(JSON.parse(input));

            setOutput(result);
            setError(null);
        } catch (e: any) {
            setError(e.message);
            if (jsonMode !== 'diff') setOutput('');
        }
    }, [input, input2, jsonMode]);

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
                    value: randomInt(0, 1000)
                }));
            }
            const obj: any = {};
            const keys = ['id', 'status', 'meta', 'user', 'config', 'data', 'token', 'access', 'context', 'session'];
            keys.sort(() => Math.random() - 0.5).slice(0, randomInt(3, 5)).forEach(k => {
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
        setError(null);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(output);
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
        if (!input || !input2) return null;
        const diff = diffLines(input, input2);

        const leftCols: React.ReactNode[] = [];
        const rightCols: React.ReactNode[] = [];

        diff.forEach((part, partIdx) => {
            const lines = part.value.split('\n');
            if (lines[lines.length - 1] === '') lines.pop();

            lines.forEach((line, lineIdx) => {
                const key = `${partIdx}-${lineIdx}`;
                if (part.added) {
                    leftCols.push(<div key={`L-${key}`} className="h-5 bg-current opacity-5 mb-[1px]"></div>);
                    rightCols.push(<div key={`R-${key}`} className="h-5 bg-green-500/10 text-green-500 px-2 mb-[1px] whitespace-nowrap overflow-hidden text-ellipsis">+ {line}</div>);
                } else if (part.removed) {
                    leftCols.push(<div key={`L-${key}`} className="h-5 bg-red-500/10 text-red-500 px-2 mb-[1px] whitespace-nowrap overflow-hidden text-ellipsis">- {line}</div>);
                    rightCols.push(<div key={`R-${key}`} className="h-5 bg-current opacity-5 mb-[1px]"></div>);
                } else {
                    leftCols.push(<div key={`L-${key}`} className="h-5 px-2 mb-[1px] opacity-40 whitespace-nowrap overflow-hidden text-ellipsis">{line}</div>);
                    rightCols.push(<div key={`R-${key}`} className="h-5 px-2 mb-[1px] opacity-40 whitespace-nowrap overflow-hidden text-ellipsis">{line}</div>);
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

    // Toggle Logic
    const toggleInput = () => {
        if (isInputOpen && !isOutputOpen) setIsOutputOpen(true); // Don't close both
        setIsInputOpen(!isInputOpen);
    };
    const toggleOutput = () => {
        if (isOutputOpen && !isInputOpen) setIsInputOpen(true); // Don't close both
        setIsOutputOpen(!isOutputOpen);
    };

    return (
        <div className="w-full">
            <ToolLayout.Header tool={tool} onBack={onBack} />
            <section className="land-dark">
                <div className="land-wrap">
                    <div className="ws-frame flex flex-col lg:flex-row min-h-[600px]">
                {/* INPUT PANEL */}
                <div className={`flex flex-col border-b lg:border-b-0 lg:border-r border-current transition-all duration-300 ease-in-out ${isInputOpen ? (isOutputOpen ? 'lg:w-1/2' : 'lg:w-full') : 'lg:w-12 bg-current/5'}`}>
                    {isInputOpen ? (
                        <>
                            <div className="flex justify-between items-center p-4 border-b border-current min-h-[60px]">
                                <div className="flex flex-wrap gap-2">
                                    {(['prettify', 'minify', 'diff', 'explore'] as const).map(mode => (
                                        <button key={mode} onClick={() => { setJsonMode(mode); setOutput(''); }}
                                            className={`font-mono text-[9px] font-black tracking-widest px-2 py-1 border border-current uppercase transition-all inverse-hover ${jsonMode === mode ? 'active' : 'opacity-40'}`}
                                        >
                                            {mode}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex items-center gap-4">
                                    <ActionButton onClick={generateLocalRandomData} variant="small">
                                        Load_Example
                                    </ActionButton>
                                    <button onClick={toggleInput} className="opacity-40 hover:opacity-100 p-2"><Minimize2 size={16} /></button>
                                </div>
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
                                {error && <div className="p-4 border border-current text-xs font-black uppercase tracking-tighter bg-current mt-4" style={{ color: 'var(--bg-primary)' }}>ERROR:: {error}</div>}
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
                            <div className="flex justify-between items-center p-4 border-b border-current min-h-[60px]">
                                <div className="flex items-center gap-4">
                                    <span className="font-mono text-[10px] font-black tracking-[0.3em] uppercase">
                                        {jsonMode === 'explore' ? 'EXPLORER' : jsonMode === 'diff' ? 'DIFF' : 'OUTPUT'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-4">
                                    {jsonMode === 'diff' && output && (
                                        <div className="flex border border-current scale-90">
                                            {(['unified', 'side'] as const).map(view => (
                                                <button key={view} onClick={() => setDiffView(view)}
                                                    className={`font-mono text-[10px] font-black px-2 py-0.5 transition-all inverse-hover border-r last:border-r-0 border-current uppercase ${diffView === view ? 'active' : 'opacity-40'}`}
                                                >
                                                    {view}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {output && (
                                        <div className="flex gap-2">
                                            <ActionButton variant="small" onClick={handleCopy}>CPY</ActionButton>
                                            <ActionButton variant="small" onClick={handleDownload}>DL</ActionButton>
                                        </div>
                                    )}
                                    <button onClick={toggleOutput} className="opacity-40 hover:opacity-100 p-2"><Minimize2 size={16} /></button>
                                </div>
                            </div>
                            <div className="flex-grow overflow-auto p-4 relative">
                                {!output && !error && (
                                    <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
                                        <span className="font-mono text-[10px] font-black tracking-[0.5em] uppercase">Ready...</span>
                                    </div>
                                )}
                                {output && (
                                    jsonMode === 'explore' ? (() => {
                                        try {
                                            return <div className="p-2"><JsonTreeNode name="root" data={JSON.parse(output)} /></div>;
                                        } catch {
                                            return null;
                                        }
                                    })() : jsonMode === 'diff' ? (
                                        diffView === 'side' ? (
                                            renderSideBySideDiff()
                                        ) : (
                                            <div className="font-mono text-xs whitespace-pre-wrap leading-relaxed">
                                                {output.split('\n').map((line, i) => (
                                                    <div key={i} className={`px-2 py-0.5 border-l-2 ${line.startsWith('[+]') ? 'text-green-500 bg-green-500/5 border-green-500' : line.startsWith('[-]') ? 'text-red-500 bg-red-500/5 border-red-500' : 'opacity-40 border-transparent'}`}>
                                                        {line}
                                                    </div>
                                                ))}
                                            </div>
                                        )
                                    ) : (
                                        <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">{output}</pre>
                                    )
                                )}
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
