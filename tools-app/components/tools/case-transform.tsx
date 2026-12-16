import React, { useState, useEffect, useMemo } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Input } from '../ui/input';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';

interface CaseTransformProps {
    tool: Tool;
    onBack: () => void;
}

type CaseFormat =
    | 'camel'
    | 'pascal'
    | 'snake'
    | 'const'
    | 'kebab'
    | 'dot'
    | 'path'
    | 'title'
    | 'sentence';

const CASE_FORMATS: { id: CaseFormat; label: string }[] = [
    { id: 'camel', label: 'camelCase' },
    { id: 'pascal', label: 'PascalCase' },
    { id: 'snake', label: 'snake_case' },
    { id: 'const', label: 'SCREAMING_SNAKE' },
    { id: 'kebab', label: 'kebab-case' },
    { id: 'dot', label: 'dot.case' },
    { id: 'path', label: 'path/case' },
    { id: 'title', label: 'Title Case' },
    { id: 'sentence', label: 'Sentence case' },
];

const splitWords = (line: string): string[] =>
    line
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .split(/[^a-zA-Z0-9]+/)
        .filter(Boolean);

const transformLine = (line: string, fmt: CaseFormat): string => {
    const words = splitWords(line);
    if (words.length === 0) return '';
    switch (fmt) {
        case 'snake':
            return words.map((w) => w.toLowerCase()).join('_');
        case 'kebab':
            return words.map((w) => w.toLowerCase()).join('-');
        case 'const':
            return words.map((w) => w.toUpperCase()).join('_');
        case 'dot':
            return words.map((w) => w.toLowerCase()).join('.');
        case 'path':
            return words.map((w) => w.toLowerCase()).join('/');
        case 'pascal':
            return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join('');
        case 'title':
            return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        case 'sentence':
            return words
                .map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()))
                .join(' ');
        case 'camel':
        default:
            return words
                .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
                .join('');
    }
};

const transformText = (text: string, fmt: CaseFormat): string =>
    text
        .split('\n')
        .map((line) => transformLine(line, fmt))
        .join('\n');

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

    const [input, setInput] = useState<string>(() => getStored('input', ''));
    const [selectedFormat, setSelectedFormat] = useState<CaseFormat | 'all'>(() => getStored('selectedFormat', 'all'));

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_selectedFormat`, JSON.stringify(selectedFormat));
    }, [tool.id, input, selectedFormat]);

    const allOutputs = useMemo(() => {
        if (!input.trim()) return [];
        return CASE_FORMATS.map((f) => ({
            ...f,
            value: transformText(input, f.id),
        }));
    }, [input]);

    const focusedOutput = useMemo(() => {
        if (!input.trim() || selectedFormat === 'all') return '';
        return transformText(input, selectedFormat);
    }, [input, selectedFormat]);

    const generateLocalRandomData = () => {
        const samples = [
            'api_user_response_v2\ngetAuthTokenHeader\nMAX_RETRY_COUNT\nuser-profile-card',
            'orderPaymentStatus\nshipping_address_line_1\nHTTPRequestHandler',
        ];
        setInput(samples[Math.floor(Math.random() * samples.length)]);
    };

    const handleDownload = (content: string, suffix: string) => {
        if (!content) return;
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `case_${suffix}_${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="SOURCE_IDENTIFIERS"
                actions={
                    <div className="flex gap-2">
                        {input && (
                            <ActionButton variant="small" onClick={() => setInput('')}>
                                Clear
                            </ActionButton>
                        )}
                        <ActionButton variant="small" onClick={generateLocalRandomData}>
                            Load_Example
                        </ActionButton>
                    </div>
                }
            >
                <div className="space-y-4">
                    <Input
                        multiline
                        className="h-44 font-mono text-xs"
                        placeholder="Enter one or more variable names (one per line)..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                    />

                    <div className="space-y-2">
                        <span className="font-mono text-[10px] uppercase tracking-widest opacity-60 block">
                            Output Filter
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={() => setSelectedFormat('all')}
                                className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold uppercase transition-colors ${
                                    selectedFormat === 'all'
                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                        : 'border-current/25 hover:border-current'
                                }`}
                            >
                                All Formats
                            </button>
                            {CASE_FORMATS.map((fmt) => (
                                <button
                                    key={fmt.id}
                                    type="button"
                                    onClick={() => setSelectedFormat(fmt.id)}
                                    className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold transition-colors ${
                                        selectedFormat === fmt.id
                                            ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                            : 'border-current/25 hover:border-current'
                                    }`}
                                >
                                    {fmt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                title={selectedFormat === 'all' ? 'ALL_FORMATS (LIVE)' : CASE_FORMATS.find((f) => f.id === selectedFormat)?.label}
                isEmpty={!input.trim()}
                actions={
                    selectedFormat !== 'all' && focusedOutput ? (
                        <div className="flex flex-wrap gap-2">
                            <CopyButton text={focusedOutput} />
                            <ActionButton
                                variant="small"
                                onClick={() => handleDownload(focusedOutput, selectedFormat)}
                            >
                                DL
                            </ActionButton>
                        </div>
                    ) : undefined
                }
            >
                {selectedFormat === 'all' ? (
                    <div className="space-y-2.5">
                        {allOutputs.map((item) => (
                            <div
                                key={item.id}
                                className="rounded-xl border border-current/20 p-3 flex flex-col gap-2"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest opacity-65">
                                        {item.label}
                                    </span>
                                    <CopyButton text={item.value} />
                                </div>
                                <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">
                                    {item.value}
                                </pre>
                            </div>
                        ))}
                    </div>
                ) : (
                    <pre className="font-mono text-xs whitespace-pre-wrap leading-relaxed">
                        {focusedOutput}
                    </pre>
                )}
            </ToolLayout.Output>
        </ToolLayout>
    );
};
