import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { JsonTreeNode } from '../ui/json-tree-node';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';

interface JwtAnalyzerProps {
    tool: Tool;
    onBack: () => void;
}

export const JwtAnalyzer: React.FC<JwtAnalyzerProps> = ({ tool, onBack }) => {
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
    const [jwtView, setJwtView] = useState<'raw' | 'explore'>(() => getStored('jwtView', 'raw'));

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_jwtView`, JSON.stringify(jwtView));
    }, [tool.id, input, jwtView]);

    const generateLocalRandomData = () => {
        const randomStr = (len = 8) => Math.random().toString(36).substring(2, 2 + len).toUpperCase();
        const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })).replace(/=/g, '');
        const payload = btoa(JSON.stringify({ sub: randomStr(10), name: "User_" + randomStr(4), iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=/g, '');
        const signature = randomStr(32).toLowerCase();
        setInput(`${header}.${payload}.${signature}`);
        setError(null);
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(output);
    };

    const handleDownload = () => {
        if (!output) return;
        const blob = new Blob([output], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `output_${tool.id}_${Date.now()}.json`;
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
                    <ActionButton onClick={generateLocalRandomData} variant="small">
                        Load_Example
                    </ActionButton>
                }
            >
                <div className="space-y-4">

                    <Input multiline className="h-40" placeholder="PASTE_JWT" value={input} onChange={(e) => setInput(e.target.value)} />
                    <Button onClick={() => {
                        try {
                            const decodeBase64Url = (segment: string) => {
                                const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
                                const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
                                const binary = atob(padded);
                                const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
                                return new TextDecoder().decode(bytes);
                            };
                            const parts = input.trim().split('.');
                            if (parts.length < 2) throw new Error('Invalid JWT format');
                            const head = JSON.parse(decodeBase64Url(parts[0]));
                            const payload = JSON.parse(decodeBase64Url(parts[1]));
                            const nowSec = Math.floor(Date.now() / 1000);
                            setOutput(JSON.stringify({
                                header: head,
                                payload,
                                meta: {
                                    issued_local: payload.iat ? new Date(payload.iat * 1000).toLocaleString() : 'N/A',
                                    expiry_local: payload.exp ? new Date(payload.exp * 1000).toLocaleString() : 'N/A',
                                    expired: payload.exp ? payload.exp < nowSec : null,
                                }
                            }, null, 2));
                            setError(null);
                        } catch { setError("Failed to decode JWT. Ensure it is a valid Base64URL token."); }
                    }}>ANALYZE_CLAIMS</Button>
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={!output}
                title={jwtView === 'explore' ? 'Node_Explorer' : 'Stdout_Log'}
                actions={
                    output ? (
                        <div className="flex gap-4 items-center">
                            <div className="flex border border-current">
                                {(['raw', 'explore'] as const).map(view => (
                                    <button
                                        key={view}
                                        onClick={() => setJwtView(view)}
                                        className={`font-mono text-[8px] font-black px-2 py-1 transition-all inverse-hover border-r last:border-r-0 border-current uppercase ${jwtView === view ? 'active' : 'opacity-40'}`}
                                    >
                                        {view}
                                    </button>
                                ))}
                            </div>
                            <ActionButton variant="small" onClick={handleCopy}>COPY</ActionButton>
                            <ActionButton variant="small" onClick={handleDownload}>DL</ActionButton>
                        </div>
                    ) : undefined
                }
            >
                {output && (
                    jwtView === 'explore' ? (
                        <div className="p-2"><JsonTreeNode name="root" data={JSON.parse(output)} /></div>
                    ) : (
                        <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">{output}</pre>
                    )
                )}
            </ToolLayout.Output>
        </ToolLayout>
    );
};
