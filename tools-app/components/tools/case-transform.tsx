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
                    <Input placeholder="VARIABLE_NAME" value={input} onChange={e => setInput(e.target.value)} />
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {['snake', 'camel', 'pascal', 'kebab', 'const'].map(n => (
                            <Button key={n} onClick={() => {
                                const s = input;
                                const fn = n === 'snake' ? (v: string) => v.replace(/\s+/g, '_').toLowerCase() :
                                    n === 'camel' ? (v: string) => v.replace(/(?:^\w|[A-Z]|\b\w)/g, (w, i) => i === 0 ? w.toLowerCase() : w.toUpperCase()).replace(/\s+/g, '') :
                                        n === 'pascal' ? (v: string) => v.replace(/(?:^\w|[A-Z]|\b\w)/g, (w) => w.toUpperCase()).replace(/\s+/g, '') :
                                            n === 'kebab' ? (v: string) => v.replace(/\s+/g, '-').toLowerCase() :
                                                (v: string) => v.replace(/\s+/g, '_').toUpperCase();
                                setOutput(fn(s));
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
