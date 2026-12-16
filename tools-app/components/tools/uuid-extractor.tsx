import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';

interface UuidExtractorProps {
    tool: Tool;
    onBack: () => void;
}

export const UuidExtractor: React.FC<UuidExtractorProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try { return JSON.parse(stored); } catch { return stored; }
    };

    const [input, setInput] = useState(() => getStored('input', ''));
    const [separator, setSeparator] = useState(() => getStored('separator', '\\n'));
    const [wrapper, setWrapper] = useState(() => getStored('wrapper', ''));
    const [deduplicate, setDeduplicate] = useState(() => getStored('deduplicate', true));
    const [output, setOutput] = useState('');
    const [count, setCount] = useState(0);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_input`, JSON.stringify(input));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_separator`, JSON.stringify(separator));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_wrapper`, JSON.stringify(wrapper));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_deduplicate`, JSON.stringify(deduplicate));
    }, [tool.id, input, separator, wrapper, deduplicate]);

    useEffect(() => {
        if (!input) {
            setOutput('');
            setCount(0);
            return;
        }

        const uuidRegex = /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/gi;
        const matches = input.match(uuidRegex) || [];

        let processed = matches;
        if (deduplicate) {
            processed = [...new Set(matches)]; // Case sensitivity might leave dups if cases differ, usually UUIDs are treated case-insensitively but strings are not.
            // Let's normalize to lowercase for proper deduplication if desired? 
            // Standard UUIDs are often lowercase. Let's strict dedupe on exact string matches for now.
            processed = [...new Set(matches)];
        }

        const sep = separator.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
        const result = processed.map(uuid => `${wrapper}${uuid}${wrapper}`).join(sep);

        setOutput(result);
        setCount(processed.length);
    }, [input, separator, wrapper, deduplicate]);

    const generateLocalRandomData = () => {
        const text = `Here is a sample log file for testing:
[INFO] User session started: 550e8400-e29b-41d4-a716-446655440000
[DEBUG] Transaction f47ac10b-58cc-4372-a567-0e02b2c3d479 processing...
[WARN] Duplicate user login attempt: 550e8400-e29b-41d4-a716-446655440000 (ignored)
[ERROR] Service 6ba7b810-9dad-11d1-80b4-00c04fd430c8 failed to respond.
[INFO] Request f47ac10b-58cc-4372-a567-0e02b2c3d479 completed.`;
        setInput(text);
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
        a.download = `extracted_uuids_${Date.now()}.txt`;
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
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setDeduplicate(!deduplicate)}
                            className={`flex items-center gap-2 font-mono text-[10px] font-black uppercase tracking-wider px-2 py-1 border border-current transition-all ${deduplicate ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : 'opacity-60 hover:opacity-100'}`}
                        >
                            <div className={`w-2 h-2 border border-current flex items-center justify-center ${deduplicate ? 'bg-[var(--bg-primary)]' : ''}`}>
                                {deduplicate && <div className="w-1 h-1 bg-[var(--text-primary)]" />}
                            </div>
                            Unique_Only
                        </button>
                        <ActionButton onClick={generateLocalRandomData} variant="small">Load_Example</ActionButton>
                    </div>
                }
            >
                <div className="space-y-6 h-full flex flex-col">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 shrink-0">
                        <div>
                            <Label>SEPARATOR</Label>
                            <Input value={separator} onChange={e => setSeparator(e.target.value)} placeholder="e.g. \n or ," />
                        </div>
                        <div>
                            <Label>WRAPPER</Label>
                            <Input value={wrapper} onChange={e => setWrapper(e.target.value)} placeholder='e.g. "' />
                        </div>
                    </div>

                    <Input
                        multiline
                        className="flex-grow font-mono text-xs"
                        placeholder="Paste text containing UUIDs here..."
                        value={input}
                        onChange={e => setInput(e.target.value)}
                    />
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                title={`EXTRACTED_UUIDS (${count})`}
                isEmpty={!output}
                actions={
                    output ? (
                        <div className="flex gap-4">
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
