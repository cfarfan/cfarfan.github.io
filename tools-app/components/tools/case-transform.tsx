import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';

interface CaseTransformProps {
    tool: Tool;
    onBack: () => void;
}

export const CaseTransform: React.FC<CaseTransformProps> = ({ tool, onBack }) => {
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

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
    }, [tool.id, input]);

    const generateLocalRandomData = () => {
        setInput("random variable name " + Math.floor(Math.random() * 100));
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

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                actions={
                    <ActionButton onClick={generateLocalRandomData}>
                        Load_Example
                    </ActionButton>
                }
            >
                <div className="space-y-4">
                    <Input multiline className="h-40" placeholder="Enter one or more variable names (one per line)..." value={input} onChange={e => setInput(e.target.value)} />
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {(['snake', 'camel', 'pascal', 'kebab', 'const'] as const).map(n => (
                            <Button key={n} onClick={() => {
                                const splitWords = (line: string) =>
                                    line
                                        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
                                        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
                                        .split(/[^a-zA-Z0-9]+/)
                                        .filter(Boolean);

                                const transformLine = (line: string) => {
                                    const words = splitWords(line);
                                    if (words.length === 0) return '';
                                    if (n === 'snake') return words.map(w => w.toLowerCase()).join('_');
                                    if (n === 'kebab') return words.map(w => w.toLowerCase()).join('-');
                                    if (n === 'const') return words.map(w => w.toUpperCase()).join('_');
                                    if (n === 'pascal') return words.map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
                                    return words.map((w, i) => i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
                                };

                                setOutput(input.split('\n').map(transformLine).join('\n'));
                            }}>{n}</Button>
                        ))}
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
