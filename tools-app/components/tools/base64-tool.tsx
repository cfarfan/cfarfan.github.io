import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';
import { v4 as uuidv4 } from 'uuid';

interface Base64ToolProps {
    tool: Tool;
    onBack: () => void;
}

export const Base64Tool: React.FC<Base64ToolProps> = ({ tool, onBack }) => {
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
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
    }, [tool.id, input]);

    const encodeBase64 = (text: string) => {
        const bytes = new TextEncoder().encode(text);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
    };

    const decodeBase64 = (b64: string) => {
        const cleaned = b64.trim().replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(cleaned);
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        return new TextDecoder().decode(bytes);
    };

    const generateLocalRandomData = (variant?: string) => {
        const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
        const randomStr = (len = 8) => Math.random().toString(36).substring(2, 2 + len).toUpperCase();

        const samples = [
            "Engineering_Node::" + randomStr(12),
            "System_Protocol_" + randomInt(100, 999),
            "Auth_Token::" + uuidv4(),
            "{\"user\":\"cfarfan\",\"status\":\"verified\",\"access\":" + randomInt(1, 10) + "}"
        ];
        const chosen = samples[randomInt(0, samples.length - 1)];

        if (variant === 'decode') {
            setInput(encodeBase64(chosen));
        } else {
            setInput(chosen);
        }
        setError(null);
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
                error={error}
                actions={
                    <div className="flex flex-wrap gap-4">
                        <ActionButton onClick={() => generateLocalRandomData()}>
                            Example_Encode
                        </ActionButton>
                        <ActionButton onClick={() => generateLocalRandomData('decode')}>
                            Example_Decode
                        </ActionButton>
                    </div>
                }
            >
                <div className="space-y-4">
                    <Input multiline className="h-40" placeholder="TEXT_OR_DATA" value={input} onChange={(e) => setInput(e.target.value)} />
                    <div className="grid grid-cols-2 gap-4">
                        <Button onClick={() => { try { setOutput(encodeBase64(input)); setError(null); } catch { setError("Failed to encode input."); } }}>ENCODE</Button>
                        <Button onClick={() => { try { setOutput(decodeBase64(input)); setError(null); } catch { setError("Invalid Base64."); } }}>DECODE</Button>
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
