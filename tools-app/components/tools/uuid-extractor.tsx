import React, { useState, useEffect, useMemo } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';

interface UuidExtractorProps {
    tool: Tool;
    onBack: () => void;
}

type FormatPreset = 'custom' | 'newline' | 'csv' | 'sql' | 'json';
type CaseMode = 'original' | 'lower' | 'upper';

const UUID_REGEX = /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/gi;

export const UuidExtractor: React.FC<UuidExtractorProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try { return JSON.parse(stored); } catch { return stored; }
    };

    const [input, setInput] = useState<string>(() => getStored('input', ''));
    const [separator, setSeparator] = useState<string>(() => getStored('separator', '\\n'));
    const [wrapper, setWrapper] = useState<string>(() => getStored('wrapper', ''));
    const [deduplicate, setDeduplicate] = useState<boolean>(() => getStored('deduplicate', true));
    const [sortList, setSortList] = useState<boolean>(() => getStored('sortList', false));
    const [caseMode, setCaseMode] = useState<CaseMode>(() => getStored('caseMode', 'original'));
    const [preset, setPreset] = useState<FormatPreset>(() => getStored('preset', 'newline'));

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_separator`, JSON.stringify(separator));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_wrapper`, JSON.stringify(wrapper));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_deduplicate`, JSON.stringify(deduplicate));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_sortList`, JSON.stringify(sortList));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_caseMode`, JSON.stringify(caseMode));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_preset`, JSON.stringify(preset));
    }, [tool.id, input, separator, wrapper, deduplicate, sortList, caseMode, preset]);

    const applyPreset = (p: FormatPreset) => {
        setPreset(p);
        if (p === 'newline') {
            setSeparator('\\n');
            setWrapper('');
        } else if (p === 'csv') {
            setSeparator(', ');
            setWrapper('');
        } else if (p === 'sql') {
            setSeparator(', ');
            setWrapper("'");
        } else if (p === 'json') {
            setSeparator(', ');
            setWrapper('"');
        }
    };

    const { output, count, totalMatches } = useMemo(() => {
        if (!input) return { output: '', count: 0, totalMatches: 0 };

        const matches = input.match(UUID_REGEX) || [];
        let processed = matches.map((u) =>
            caseMode === 'lower' ? u.toLowerCase() : caseMode === 'upper' ? u.toUpperCase() : u
        );

        if (deduplicate) {
            const seen = new Set<string>();
            processed = processed.filter((uuid) => {
                const key = uuid.toLowerCase();
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
        }

        if (sortList) {
            processed = [...processed].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
        }

        let result = '';
        if (preset === 'json') {
            result = JSON.stringify(processed, null, 2);
        } else if (preset === 'sql') {
            result = processed.length > 0 ? `(${processed.map((u) => `'${u}'`).join(', ')})` : '';
        } else {
            const sep = separator.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
            result = processed.map((uuid) => `${wrapper}${uuid}${wrapper}`).join(sep);
        }

        return { output: result, count: processed.length, totalMatches: matches.length };
    }, [input, separator, wrapper, deduplicate, sortList, caseMode, preset]);

    const generateLocalRandomData = () => {
        const text = `Here is a sample log file for testing:
[INFO] User session started: 550e8400-e29b-41d4-a716-446655440000
[DEBUG] Transaction f47ac10b-58cc-4372-a567-0e02b2c3d479 processing...
[WARN] Duplicate user login attempt: 550E8400-E29B-41D4-A716-446655440000 (ignored)
[ERROR] Service 6ba7b810-9dad-11d1-80b4-00c04fd430c8 failed to respond.
[INFO] Request f47ac10b-58cc-4372-a567-0e02b2c3d479 completed.`;
        setInput(text);
    };

    const handleDownload = () => {
        if (!output) return;
        const blob = new Blob([output], { type: preset === 'json' ? 'application/json' : 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `extracted_uuids_${Date.now()}.${preset === 'json' ? 'json' : 'txt'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="SOURCE_TEXT"
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {input && (
                            <ActionButton onClick={() => setInput('')} variant="small">
                                Clear
                            </ActionButton>
                        )}
                        <ActionButton onClick={generateLocalRandomData} variant="small">
                            Load_Example
                        </ActionButton>
                    </div>
                }
            >
                <div className="space-y-4 h-full flex flex-col">
                    {/* Quick Format Presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-widest opacity-60 mr-1">
                            Format:
                        </span>
                        {(
                            [
                                { id: 'newline', label: 'Newline' },
                                { id: 'csv', label: 'CSV' },
                                { id: 'sql', label: 'SQL IN (...)' },
                                { id: 'json', label: 'JSON Array' },
                                { id: 'custom', label: 'Custom' },
                            ] as const
                        ).map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => applyPreset(p.id)}
                                className={`px-2.5 py-1 rounded-md border font-mono text-[10px] font-bold uppercase transition-colors ${
                                    preset === p.id
                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                        : 'border-current/25 hover:border-current'
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    {/* Toggles: Unique, Sort, Case */}
                    <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
                        <div className="flex flex-wrap items-center gap-4">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={deduplicate}
                                    onChange={(e) => setDeduplicate(e.target.checked)}
                                    className="accent-[var(--hero)]"
                                />
                                Unique Only
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={sortList}
                                    onChange={(e) => setSortList(e.target.checked)}
                                    className="accent-[var(--hero)]"
                                />
                                Sort A–Z
                            </label>
                        </div>

                        <div className="flex items-center gap-1">
                            {(['original', 'lower', 'upper'] as const).map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setCaseMode(c)}
                                    className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                                        caseMode === c
                                            ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                            : 'border-current/25 opacity-65 hover:opacity-100'
                                    }`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>

                    {preset === 'custom' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
                            <div>
                                <Label>SEPARATOR</Label>
                                <Input
                                    value={separator}
                                    onChange={(e) => setSeparator(e.target.value)}
                                    placeholder="e.g. \n or ,"
                                />
                            </div>
                            <div>
                                <Label>WRAPPER</Label>
                                <Input
                                    value={wrapper}
                                    onChange={(e) => setWrapper(e.target.value)}
                                    placeholder='e.g. "'
                                />
                            </div>
                        </div>
                    )}

                    <Input
                        multiline
                        className="flex-grow min-h-[240px] font-mono text-xs"
                        placeholder="Paste logs, JSON, SQL, or text containing UUIDs..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                    />
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                title={
                    totalMatches > 0
                        ? `EXTRACTED_UUIDS (${count}${deduplicate && totalMatches !== count ? ` unique / ${totalMatches} total` : ''})`
                        : 'EXTRACTED_UUIDS (0)'
                }
                isEmpty={!output}
                actions={
                    output ? (
                        <div className="flex gap-2">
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
