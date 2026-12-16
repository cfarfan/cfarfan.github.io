import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import { v4 as uuidv4, v5 as uuidv5 } from 'uuid';

interface UuidGenProps {
    tool: Tool;
    onBack: () => void;
}

const UUID_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

export const UuidGen: React.FC<UuidGenProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try {
            return JSON.parse(stored);
        } catch {
            return stored;
        }
    };

    const [input, setInput] = useState(() => getStored('input', ''));
    const [output, setOutput] = useState('');
    const [uuidCount, setUuidCount] = useState(() => getStored('uuidCount', 1));
    const [uuidSeparator, setUuidSeparator] = useState(() => getStored('uuidSeparator', '\\n'));
    const [uuidWrapper, setUuidWrapper] = useState(() => getStored('uuidWrapper', ''));

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uuidCount`, JSON.stringify(uuidCount));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uuidSeparator`, JSON.stringify(uuidSeparator));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uuidWrapper`, JSON.stringify(uuidWrapper));
    }, [tool.id, input, uuidCount, uuidSeparator, uuidWrapper]);

    const generateLocalRandomData = () => {
        setInput("PROCEDURAL_SAMPLE_" + Math.random().toString(36).substring(2, 10).toUpperCase());
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(output);
    };

    const handleDownload = () => {
        if (!output) return;
        const blob = new Blob([output], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `output_${tool.id}_${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const generateWrappedIds = (genFn: (i: number) => string) => {
        const sep = uuidSeparator.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        const results = Array.from({ length: uuidCount }).map((_, i) => {
            const id = genFn(i);
            return `${uuidWrapper}${id}${uuidWrapper}`;
        });
        setOutput(results.join(sep));
    };

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="GENERATION_PARAMETERS"
                actions={
                    <ActionButton onClick={generateLocalRandomData} variant="small">
                        Load_Example
                    </ActionButton>
                }
            >
                <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                            <Label>ID_COUNT</Label>
                            <div className="flex border border-current h-[66px]">
                                <button
                                    onClick={() => setUuidCount(Math.max(1, uuidCount - 1))}
                                    className="w-16 flex items-center justify-center font-black text-xl hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border-r border-current transition-all select-none"
                                >
                                    −
                                </button>
                                <input
                                    type="number"
                                    min="1"
                                    max="1000"
                                    className="flex-grow bg-transparent text-center font-mono font-black text-lg focus:outline-none"
                                    value={uuidCount}
                                    onChange={(e) => setUuidCount(Math.min(1000, Math.max(1, parseInt(e.target.value) || 1)))}
                                />
                                <button
                                    onClick={() => setUuidCount(Math.min(1000, uuidCount + 1))}
                                    className="w-16 flex items-center justify-center font-black text-xl hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border-l border-current transition-all select-none"
                                >
                                    +
                                </button>
                            </div>
                        </div>
                        <div>
                            <Label>SEPARATOR</Label>
                            <Input type="text" value={uuidSeparator} onChange={(e) => setUuidSeparator(e.target.value)} placeholder="e.g. \n or , " />
                        </div>
                        <div>
                            <Label>WRAPPER</Label>
                            <Input type="text" value={uuidWrapper} onChange={(e) => setUuidWrapper(e.target.value)} placeholder='e.g. "' />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>V5_SEED (Namespace-based)</Label>
                        <Input placeholder="SEED_STRING" value={input} onChange={e => setInput(e.target.value)} />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                        <Button onClick={() => generateWrappedIds(() => uuidv4())}>GEN_V4</Button>
                        <Button onClick={() => generateWrappedIds((i) => {
                            const seed = input || 'seed';
                            const effectiveSeed = uuidCount > 1 ? `${seed}-${i}` : seed;
                            return uuidv5(effectiveSeed, UUID_NAMESPACE);
                        })}>GEN_V5</Button>
                    </div>
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={!output}
                actions={
                    output ? (
                        <div className="flex flex-wrap gap-4">
                            <ActionButton variant="small" onClick={handleCopy}>COPY</ActionButton>
                            <ActionButton variant="small" onClick={handleDownload}>DL</ActionButton>
                        </div>
                    ) : undefined
                }
            >
                <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">{output}</pre>
            </ToolLayout.Output>
        </ToolLayout>
    );
};

