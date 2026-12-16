import React, { useState } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';

interface DefaultToolProps {
    tool: Tool;
    onBack: () => void;
}

export const DefaultTool: React.FC<DefaultToolProps> = ({ tool, onBack }) => {
    const [input, setInput] = useState("PROCEDURAL_SAMPLE_" + Math.random().toString(36).substring(2, 10).toUpperCase());
    const [output, setOutput] = useState('');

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
                    <ActionButton onClick={() => setInput("PROCEDURAL_SAMPLE_" + Math.random().toString(36).substring(2, 10).toUpperCase())}>
                        Load_Example
                    </ActionButton>
                }
            >
                <div className="space-y-4">
                    <Input multiline className="h-64" placeholder="INPUT_DATA" value={input} onChange={(e) => setInput(e.target.value)} />
                    <Button onClick={() => setOutput(input.split('').reverse().join(''))}>PROCESS</Button>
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
