import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeftRight, Upload, FileText, Binary } from 'lucide-react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';
import { v4 as uuidv4 } from 'uuid';

interface Base64ToolProps {
    tool: Tool;
    onBack: () => void;
}

const bytesToBase64 = (bytes: Uint8Array, urlSafe: boolean): string => {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const b64 = btoa(binary);
    return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
};

const encodeTextBase64 = (text: string, urlSafe: boolean): string => {
    return bytesToBase64(new TextEncoder().encode(text), urlSafe);
};

const decodeTextBase64 = (raw: string): string => {
    const stripped = raw.trim().replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    const standard = stripped.replace(/-/g, '+').replace(/_/g, '/');
    const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
};

const formatBytes = (n: number): string => {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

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

    const [mode, setMode] = useState<'encode' | 'decode'>(() => getStored('mode', 'encode'));
    const [tab, setTab] = useState<'text' | 'file'>('text');
    const [urlSafe, setUrlSafe] = useState<boolean>(() => getStored('urlSafe', false));
    const [includeDataUri, setIncludeDataUri] = useState<boolean>(true);
    const [input, setInput] = useState<string>(() => getStored('input', ''));
    const [fileOutput, setFileOutput] = useState<string>('');
    const [fileMeta, setFileMeta] = useState<{ name: string; type: string; size: number } | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_mode`, JSON.stringify(mode));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_urlSafe`, JSON.stringify(urlSafe));
    }, [tool.id, input, mode, urlSafe]);

    const textResult = useMemo(() => {
        if (!input) return { output: '', error: null };
        try {
            const output =
                mode === 'encode' ? encodeTextBase64(input, urlSafe) : decodeTextBase64(input);
            return { output, error: null };
        } catch {
            return {
                output: '',
                error: mode === 'decode' ? 'Invalid Base64 / Base64URL input.' : 'Failed to encode input.',
            };
        }
    }, [input, mode, urlSafe]);

    const activeOutput = useMemo(() => {
        if (tab === 'file') {
            if (!fileOutput || !fileMeta) return '';
            if (includeDataUri) {
                return `data:${fileMeta.type || 'application/octet-stream'};base64,${fileOutput}`;
            }
            return fileOutput;
        }
        return textResult.output;
    }, [tab, fileOutput, fileMeta, includeDataUri, textResult.output]);

    const imagePreviewUrl = useMemo(() => {
        if (tab === 'file' && fileMeta?.type.startsWith('image/') && fileOutput) {
            return `data:${fileMeta.type};base64,${fileOutput}`;
        }
        if (tab === 'text' && mode === 'decode' && /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(input.trim())) {
            return input.trim();
        }
        return null;
    }, [tab, fileMeta, fileOutput, mode, input]);

    const handleFileSelect = async (file: File) => {
        const buffer = await file.arrayBuffer();
        const b64 = bytesToBase64(new Uint8Array(buffer), false);
        setFileMeta({ name: file.name, type: file.type || 'application/octet-stream', size: file.size });
        setFileOutput(b64);
    };

    const generateLocalRandomData = (variant: 'encode' | 'decode') => {
        const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
        const randomStr = (len = 8) => Math.random().toString(36).substring(2, 2 + len).toUpperCase();

        const samples = [
            'Engineering_Node::' + randomStr(12),
            'System_Protocol_' + randomInt(100, 999),
            'Auth_Token::' + uuidv4(),
            '{"user":"cfarfan","status":"verified","access":' + randomInt(1, 10) + '}',
        ];
        const chosen = samples[randomInt(0, samples.length - 1)];

        setTab('text');
        setMode(variant);
        setInput(variant === 'decode' ? encodeTextBase64(chosen, urlSafe) : chosen);
    };

    const handleSwap = () => {
        if (!textResult.output) return;
        const nextMode = mode === 'encode' ? 'decode' : 'encode';
        setInput(textResult.output);
        setMode(nextMode);
    };

    const handleDownload = () => {
        if (!activeOutput) return;
        const blob = new Blob([activeOutput], { type: 'text/plain' });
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
                title={tab === 'file' ? 'BINARY_TO_BASE64' : `TEXT_${mode.toUpperCase()}`}
                error={tab === 'text' ? textResult.error : null}
                actions={
                    <div className="flex flex-wrap gap-2">
                        <ActionButton variant="small" onClick={() => generateLocalRandomData('encode')}>
                            Example_Encode
                        </ActionButton>
                        <ActionButton variant="small" onClick={() => generateLocalRandomData('decode')}>
                            Example_Decode
                        </ActionButton>
                    </div>
                }
            >
                <div className="space-y-4">
                    {/* Text vs File Tab */}
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-current/25">
                        <button
                            type="button"
                            onClick={() => setTab('text')}
                            className={`py-2 px-3 rounded-lg font-mono text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1.5 transition-colors ${
                                tab === 'text'
                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)]'
                                    : 'opacity-70 hover:opacity-100'
                            }`}
                        >
                            <FileText size={13} /> Text Mode
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('file')}
                            className={`py-2 px-3 rounded-lg font-mono text-[11px] font-bold uppercase inline-flex items-center justify-center gap-1.5 transition-colors ${
                                tab === 'file'
                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)]'
                                    : 'opacity-70 hover:opacity-100'
                            }`}
                        >
                            <Binary size={13} /> File / Binary
                        </button>
                    </div>

                    {tab === 'text' ? (
                        <>
                            {/* Direction + URL-Safe + Swap */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex rounded-lg border border-current/30 overflow-hidden">
                                    {(['encode', 'decode'] as const).map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => setMode(m)}
                                            className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                                                mode === m
                                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)]'
                                                    : 'opacity-70 hover:opacity-100'
                                            }`}
                                        >
                                            {m}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex items-center gap-3">
                                    <label className="inline-flex items-center gap-1.5 font-mono text-[11px] cursor-pointer opacity-80">
                                        <input
                                            type="checkbox"
                                            checked={urlSafe}
                                            onChange={(e) => setUrlSafe(e.target.checked)}
                                            className="accent-[var(--hero)]"
                                        />
                                        URL-Safe
                                    </label>
                                    <ActionButton
                                        variant="small"
                                        type="button"
                                        disabled={!textResult.output}
                                        onClick={handleSwap}
                                        title="Swap input and output"
                                    >
                                        <span className="inline-flex items-center gap-1">
                                            <ArrowLeftRight size={11} /> Swap
                                        </span>
                                    </ActionButton>
                                </div>
                            </div>

                            <Input
                                multiline
                                className="h-48 font-mono text-xs"
                                placeholder={
                                    mode === 'encode'
                                        ? 'Type or paste UTF-8 text to encode...'
                                        : 'Paste Base64, Base64URL, or Data URI to decode...'
                                }
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                            />

                            <div className="flex justify-between font-mono text-[10px] opacity-60">
                                <span>Input: {input.length} chars ({formatBytes(new TextEncoder().encode(input).length)})</span>
                                {input && (
                                    <button type="button" onClick={() => setInput('')} className="underline hover:opacity-100">
                                        Clear
                                    </button>
                                )}
                            </div>
                        </>
                    ) : (
                        <>
                            <label
                                htmlFor="base64-file-upload"
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    const f = e.dataTransfer.files?.[0];
                                    if (f) void handleFileSelect(f);
                                }}
                                className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer transition-all ${
                                    isDragging
                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                        : 'border-current/50 hover:bg-[var(--hero)] hover:text-[var(--hero-ink)] hover:border-[var(--hero)]'
                                }`}
                            >
                                <input
                                    id="base64-file-upload"
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        if (f) void handleFileSelect(f);
                                        e.target.value = '';
                                    }}
                                />
                                <Upload size={22} className="mb-2 opacity-80" />
                                <span className="font-black text-xs uppercase tracking-widest">
                                    Drop or Select Any File
                                </span>
                                <span className="font-mono text-[10px] opacity-65 mt-1">
                                    Images · Fonts · PDFs · Binary Assets
                                </span>
                            </label>

                            <label className="inline-flex items-center gap-2 font-mono text-[11px] cursor-pointer opacity-85">
                                <input
                                    type="checkbox"
                                    checked={includeDataUri}
                                    onChange={(e) => setIncludeDataUri(e.target.checked)}
                                    className="accent-[var(--hero)]"
                                />
                                Include <code className="opacity-80">data:&lt;mime&gt;;base64,</code> prefix
                            </label>

                            {fileMeta && (
                                <div className="rounded-xl border border-current/25 p-3 font-mono text-[11px] flex justify-between items-center gap-2">
                                    <span className="truncate font-bold">{fileMeta.name}</span>
                                    <span className="opacity-70 shrink-0">
                                        {fileMeta.type} · {formatBytes(fileMeta.size)}
                                    </span>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={!activeOutput}
                actions={
                    activeOutput ? (
                        <div className="flex flex-wrap gap-2">
                            <CopyButton text={activeOutput} />
                            <ActionButton variant="small" onClick={handleDownload}>
                                DL
                            </ActionButton>
                        </div>
                    ) : undefined
                }
            >
                <div className="space-y-4">
                    {imagePreviewUrl && (
                        <div className="rounded-xl border border-current/25 p-3 flex flex-col items-center gap-2 bg-black/25">
                            <span className="font-mono text-[10px] uppercase tracking-widest opacity-60">
                                Image Preview
                            </span>
                            <img
                                src={imagePreviewUrl}
                                alt="Base64 preview"
                                className="max-h-48 max-w-full object-contain rounded"
                            />
                        </div>
                    )}
                    <pre className="font-mono text-xs whitespace-pre-wrap break-all leading-relaxed">
                        {activeOutput}
                    </pre>
                </div>
            </ToolLayout.Output>
        </ToolLayout>
    );
};
