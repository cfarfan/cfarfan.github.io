import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';
import { v4 as uuidv4, v5 as uuidv5, v7 as uuidv7, validate as uuidValidate } from 'uuid';

interface UuidGenProps {
    tool: Tool;
    onBack: () => void;
}

const NAMESPACE_PRESETS: Record<string, { label: string; uuid: string }> = {
    dns: { label: 'DNS', uuid: '6ba7b810-9dad-11d1-80b4-00c04fd430c8' },
    url: { label: 'URL', uuid: '6ba7b811-9dad-11d1-80b4-00c04fd430c8' },
    oid: { label: 'OID', uuid: '6ba7b812-9dad-11d1-80b4-00c04fd430c8' },
    x500: { label: 'X.500', uuid: '6ba7b814-9dad-11d1-80b4-00c04fd430c8' },
};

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

    const [input, setInput] = useState<string>(() => getStored('input', ''));
    const [output, setOutput] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [uuidCount, setUuidCount] = useState<number>(() => getStored('uuidCount', 5));
    const [uuidSeparator, setUuidSeparator] = useState<string>(() => getStored('uuidSeparator', '\\n'));
    const [uuidWrapper, setUuidWrapper] = useState<string>(() => getStored('uuidWrapper', ''));
    const [uppercase, setUppercase] = useState<boolean>(() => getStored('uppercase', false));
    const [stripHyphens, setStripHyphens] = useState<boolean>(() => getStored('stripHyphens', false));
    const [namespaceKey, setNamespaceKey] = useState<string>(() => getStored('namespaceKey', 'dns'));
    const [customNamespace, setCustomNamespace] = useState<string>(() => getStored('customNamespace', ''));

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uuidCount`, JSON.stringify(uuidCount));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uuidSeparator`, JSON.stringify(uuidSeparator));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uuidWrapper`, JSON.stringify(uuidWrapper));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_uppercase`, JSON.stringify(uppercase));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_stripHyphens`, JSON.stringify(stripHyphens));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_namespaceKey`, JSON.stringify(namespaceKey));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_customNamespace`, JSON.stringify(customNamespace));
    }, [tool.id, input, uuidCount, uuidSeparator, uuidWrapper, uppercase, stripHyphens, namespaceKey, customNamespace]);

    const generateLocalRandomData = () => {
        setInput('PROCEDURAL_SAMPLE_' + Math.random().toString(36).substring(2, 10).toUpperCase());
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

    const formatId = (raw: string): string => {
        let out = stripHyphens ? raw.replace(/-/g, '') : raw;
        if (uppercase) out = out.toUpperCase();
        return `${uuidWrapper}${out}${uuidWrapper}`;
    };

    const generateWrappedIds = (genFn: (i: number) => string) => {
        setError(null);
        const sep = uuidSeparator.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        const results = Array.from({ length: uuidCount }).map((_, i) => formatId(genFn(i)));
        setOutput(results.join(sep));
    };

    const handleGenV5 = () => {
        const ns = namespaceKey === 'custom' ? customNamespace.trim() : NAMESPACE_PRESETS[namespaceKey]?.uuid;
        if (!ns || !uuidValidate(ns)) {
            setError('Invalid v5 namespace UUID. Select a preset or enter a valid UUID.');
            return;
        }
        generateWrappedIds((i) => {
            const seed = input || 'seed';
            const effectiveSeed = uuidCount > 1 ? `${seed}-${i}` : seed;
            return uuidv5(effectiveSeed, ns);
        });
    };

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="GENERATION_PARAMETERS"
                error={error}
                actions={
                    <ActionButton onClick={generateLocalRandomData} variant="small">
                        Load_Example
                    </ActionButton>
                }
            >
                <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <Label>ID_COUNT</Label>
                            <div className="flex border border-current h-[66px]">
                                <button
                                    type="button"
                                    onClick={() => setUuidCount(Math.max(1, uuidCount - 1))}
                                    className="w-14 flex items-center justify-center font-black text-xl hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border-r border-current transition-all select-none"
                                >
                                    −
                                </button>
                                <input
                                    type="number"
                                    min="1"
                                    max="1000"
                                    className="flex-grow bg-transparent text-center font-mono font-black text-lg focus:outline-none min-w-0"
                                    value={uuidCount}
                                    onChange={(e) => setUuidCount(Math.min(1000, Math.max(1, parseInt(e.target.value) || 1)))}
                                />
                                <button
                                    type="button"
                                    onClick={() => setUuidCount(Math.min(1000, uuidCount + 1))}
                                    className="w-14 flex items-center justify-center font-black text-xl hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border-l border-current transition-all select-none"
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

                    {/* Formatting Toggles */}
                    <div className="flex flex-wrap gap-4 font-mono text-xs">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={uppercase}
                                onChange={(e) => setUppercase(e.target.checked)}
                                className="accent-[var(--hero)]"
                            />
                            UPPERCASE
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={stripHyphens}
                                onChange={(e) => setStripHyphens(e.target.checked)}
                                className="accent-[var(--hero)]"
                            />
                            Strip Hyphens (32 hex)
                        </label>
                    </div>

                    {/* V5 Namespace & Seed */}
                    <div className="rounded-xl border border-current/25 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label className="!mb-0">V5_NAMESPACE &amp; SEED</Label>
                            <div className="flex flex-wrap gap-1">
                                {[...Object.entries(NAMESPACE_PRESETS).map(([k, v]) => ({ key: k, label: v.label })), { key: 'custom', label: 'Custom' }].map(
                                    (opt) => (
                                        <button
                                            key={opt.key}
                                            type="button"
                                            onClick={() => setNamespaceKey(opt.key)}
                                            className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold uppercase ${
                                                namespaceKey === opt.key
                                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                    : 'border-current/25 opacity-65 hover:opacity-100'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    )
                                )}
                            </div>
                        </div>

                        {namespaceKey === 'custom' && (
                            <Input
                                placeholder="Custom Namespace UUID (e.g. 6ba7b810-9dad-11d1-80b4-00c04fd430c8)"
                                value={customNamespace}
                                onChange={(e) => setCustomNamespace(e.target.value)}
                                className="font-mono text-xs"
                            />
                        )}

                        <Input
                            placeholder="V5 seed string (e.g. user@example.com)"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                        />
                    </div>

                    {/* Generate Buttons: v4, v7, v5 */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        <Button onClick={() => generateWrappedIds(() => uuidv4())}>GEN_V4 (Random)</Button>
                        <Button onClick={() => generateWrappedIds(() => uuidv7())}>GEN_V7 (Time)</Button>
                        <Button onClick={handleGenV5}>GEN_V5 (Seed)</Button>
                    </div>
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={!output}
                actions={
                    output ? (
                        <div className="flex flex-wrap gap-2">
                            <CopyButton text={output} />
                            <ActionButton variant="small" onClick={handleDownload}>
                                DL
                            </ActionButton>
                        </div>
                    ) : undefined
                }
            >
                <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">{output}</pre>
            </ToolLayout.Output>
        </ToolLayout>
    );
};
