import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import {
    QuickReference,
    MatchInfo,
    ExplanationTree,
    MatchDetail,
    RegexHighlighter,
    MatchHighlighter,
} from './regex-playground.components';

interface RegexPlaygroundProps {
    tool: Tool;
    onBack: () => void;
}

const REGEX_PRESETS: { label: string; pattern: string; sample: string; replacement: string }[] = [
    {
        label: 'Email',
        pattern: '([a-zA-Z0-9._-]+)@([a-zA-Z0-9._-]+\\.[a-zA-Z0-9_-]+)',
        sample: 'Contact admin@example.com for support or sales@example.org.',
        replacement: '$1 [at] $2',
    },
    {
        label: 'ISO Date',
        pattern: '(\\d{4})-(\\d{2})-(\\d{2})',
        sample: 'Releases shipped on 2024-10-12 and 2025-03-28.',
        replacement: '$3/$2/$1',
    },
    {
        label: 'URL',
        pattern: 'https?://[\\w.-]+(?:/[\\w./?%&=-]*)?',
        sample: 'Docs at https://cfarfan.github.io/tools and http://localhost:3000/api?v=2.',
        replacement: '<link>',
    },
    {
        label: 'IPv4',
        pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b',
        sample: 'Primary: 192.168.1.10, Gateway: 10.0.0.1, DNS: 8.8.8.8',
        replacement: '[REDACTED_IP]',
    },
    {
        label: 'SemVer',
        pattern: 'v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-[\\w.-]+)?',
        sample: 'Upgrading from v1.4.2 to v2.0.0-beta.1',
        replacement: 'major=$1 minor=$2 patch=$3',
    },
];

export const RegexPlayground: React.FC<RegexPlaygroundProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try {
            return JSON.parse(stored);
        } catch {
            return stored;
        }
    };

    const [regexStr, setRegexStr] = useState<string>(() => getStored('regexStr', ''));
    const [testStr, setTestStr] = useState<string>(() => getStored('testStr', ''));
    const [replaceMode, setReplaceMode] = useState<boolean>(() => getStored('replaceMode', false));
    const [replacePattern, setReplacePattern] = useState<string>(() => getStored('replacePattern', ''));

    const [flagGlobal, setFlagGlobal] = useState<boolean>(() => getStored('flagGlobal', true));
    const [flagCase, setFlagCase] = useState<boolean>(() => getStored('flagCase', true));
    const [flagMultiline, setFlagMultiline] = useState<boolean>(() => getStored('flagMultiline', false));
    const [flagDotAll, setFlagDotAll] = useState<boolean>(() => getStored('flagDotAll', false));
    const [flagUnicode, setFlagUnicode] = useState<boolean>(() => getStored('flagUnicode', false));

    const matchOverlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_regexStr`, JSON.stringify(regexStr));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_testStr`, JSON.stringify(testStr));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_replaceMode`, JSON.stringify(replaceMode));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_replacePattern`, JSON.stringify(replacePattern));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagGlobal`, JSON.stringify(flagGlobal));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagCase`, JSON.stringify(flagCase));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagMultiline`, JSON.stringify(flagMultiline));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagDotAll`, JSON.stringify(flagDotAll));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagUnicode`, JSON.stringify(flagUnicode));
    }, [tool.id, regexStr, testStr, replaceMode, replacePattern, flagGlobal, flagCase, flagMultiline, flagDotAll, flagUnicode]);

    const { matches, error, replacedText } = useMemo(() => {
        if (!regexStr) {
            return { matches: [] as MatchDetail[], error: null as string | null, replacedText: testStr };
        }
        try {
            const flags =
                (flagGlobal ? 'g' : '') +
                (flagCase ? 'i' : '') +
                (flagMultiline ? 'm' : '') +
                (flagDotAll ? 's' : '') +
                (flagUnicode ? 'u' : '');
            const regex = new RegExp(regexStr, flags);

            const newMatches: MatchDetail[] = [];
            let match: RegExpExecArray | null;

            if (regex.global) {
                let lastIndex = 0;
                while ((match = regex.exec(testStr)) !== null) {
                    newMatches.push({
                        index: match.index,
                        length: match[0].length,
                        content: match[0],
                        groups: match.slice(0),
                    });
                    if (regex.lastIndex === lastIndex) {
                        regex.lastIndex++;
                    }
                    lastIndex = regex.lastIndex;
                }
            } else {
                match = regex.exec(testStr);
                if (match) {
                    newMatches.push({
                        index: match.index,
                        length: match[0].length,
                        content: match[0],
                        groups: match.slice(0),
                    });
                }
            }

            const replaceRegex = new RegExp(regexStr, flags);
            const replaced = replaceMode ? testStr.replace(replaceRegex, replacePattern) : '';

            return { matches: newMatches, error: null, replacedText: replaced };
        } catch (e: any) {
            return { matches: [] as MatchDetail[], error: e?.message || 'Invalid regular expression', replacedText: '' };
        }
    }, [regexStr, testStr, flagGlobal, flagCase, flagMultiline, flagDotAll, flagUnicode, replaceMode, replacePattern]);

    const matchesAsText = useMemo(() => matches.map((m) => m.content).join('\n'), [matches]);

    const applyPreset = (preset: (typeof REGEX_PRESETS)[number]) => {
        setRegexStr(preset.pattern);
        setTestStr(preset.sample);
        setReplacePattern(preset.replacement);
    };

    const FlagToggle = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
        <button
            type="button"
            onClick={onClick}
            className={`font-mono text-[10px] font-black px-2 py-1 border border-current uppercase transition-all ${
                active ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]' : 'opacity-45 hover:opacity-100'
            }`}
        >
            {label}
        </button>
    );

    return (
        <div className="w-full">
            <ToolLayout.Header tool={tool} onBack={onBack} />
            <section className="land-dark">
                <div className="land-wrap">
                    <ToolLayout.Toolbar />
                    <div className="ws-frame grid grid-cols-1 lg:grid-cols-[1fr_340px] min-h-[620px]">
                        {/* Left Column: Pattern, Test String, Optional Replace */}
                        <div className="flex flex-col gap-5 h-full overflow-hidden p-6 border-b lg:border-b-0 lg:border-r border-current">
                            {/* Presets */}
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[10px] uppercase tracking-widest opacity-60 mr-1">
                                    Presets:
                                </span>
                                {REGEX_PRESETS.map((p) => (
                                    <button
                                        key={p.label}
                                        type="button"
                                        onClick={() => applyPreset(p)}
                                        className="px-2 py-1 rounded-md border border-current/25 hover:border-current font-mono text-[10px] font-bold uppercase transition-colors"
                                    >
                                        {p.label}
                                    </button>
                                ))}
                            </div>

                            {/* Regex Input Section */}
                            <div className="flex-none space-y-2">
                                <div className="flex flex-wrap justify-between items-end gap-2">
                                    <Label>REGULAR_EXPRESSION</Label>
                                    <div className="flex flex-wrap gap-1.5">
                                        <FlagToggle label="/g" active={flagGlobal} onClick={() => setFlagGlobal(!flagGlobal)} />
                                        <FlagToggle label="/i" active={flagCase} onClick={() => setFlagCase(!flagCase)} />
                                        <FlagToggle label="/m" active={flagMultiline} onClick={() => setFlagMultiline(!flagMultiline)} />
                                        <FlagToggle label="/s" active={flagDotAll} onClick={() => setFlagDotAll(!flagDotAll)} />
                                        <FlagToggle label="/u" active={flagUnicode} onClick={() => setFlagUnicode(!flagUnicode)} />
                                    </div>
                                </div>
                                <div className="relative group">
                                    <div
                                        className="absolute inset-0 z-0 p-[18px] pointer-events-none overflow-hidden font-mono text-lg font-bold tracking-wide whitespace-pre"
                                        aria-hidden="true"
                                    >
                                        <RegexHighlighter regex={regexStr} />
                                    </div>
                                    <Input
                                        className={`font-mono text-lg font-bold tracking-wide relative z-10 ${
                                            regexStr ? 'text-transparent' : 'text-[var(--text-primary)]'
                                        } caret-[var(--text-primary)] focus:bg-transparent`}
                                        placeholder="e.g. [a-z]+"
                                        value={regexStr}
                                        onChange={(e) => setRegexStr(e.target.value)}
                                    />
                                    {error && <div className="text-red-400 text-xs font-mono mt-2">{error}</div>}
                                </div>
                            </div>

                            {/* Test String Section */}
                            <div className="flex-1 flex flex-col space-y-2 min-h-0">
                                <div className="flex flex-wrap justify-between items-center gap-2">
                                    <Label className="!mb-0">TEST_STRING</Label>
                                    <div className="flex items-center gap-2">
                                        <ActionButton
                                            variant="small"
                                            type="button"
                                            onClick={() => setReplaceMode(!replaceMode)}
                                            className={replaceMode ? '!bg-[var(--hero)] !text-[var(--hero-ink)]' : ''}
                                        >
                                            {replaceMode ? 'Hide Replace' : 'Replace Mode'}
                                        </ActionButton>
                                        {matches.length > 0 && (
                                            <CopyButton text={matchesAsText} label={`COPY ${matches.length} MATCHES`} />
                                        )}
                                    </div>
                                </div>
                                <div className="relative flex-1 min-h-[220px] border-2 border-current rounded-xl bg-transparent flex flex-col overflow-hidden">
                                    <div
                                        ref={matchOverlayRef}
                                        className="absolute inset-0 p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap break-all pointer-events-none overflow-hidden z-0 opacity-100"
                                        aria-hidden="true"
                                    >
                                        <MatchHighlighter text={testStr} matches={matches} />
                                    </div>
                                    <textarea
                                        className="absolute inset-0 w-full h-full bg-transparent p-4 font-mono text-sm leading-relaxed outline-none resize-none z-10 text-transparent caret-[var(--text-primary)] custom-scrollbar"
                                        value={testStr}
                                        onChange={(e) => setTestStr(e.target.value)}
                                        onScroll={(e) => {
                                            if (matchOverlayRef.current) {
                                                matchOverlayRef.current.scrollTop = e.currentTarget.scrollTop;
                                                matchOverlayRef.current.scrollLeft = e.currentTarget.scrollLeft;
                                            }
                                        }}
                                        placeholder="Paste your text here..."
                                        spellCheck={false}
                                    />
                                </div>
                            </div>

                            {/* Replace / Substitution Section */}
                            {replaceMode && (
                                <div className="flex-none space-y-3 rounded-xl border border-current/25 p-4">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label className="!mb-0">SUBSTITUTION (SUPPORTS $1, $2, $&amp;)</Label>
                                        {replacedText && <CopyButton text={replacedText} label="COPY RESULT" />}
                                    </div>
                                    <Input
                                        className="font-mono text-xs"
                                        placeholder="Replacement template, e.g. $1 [at] $2"
                                        value={replacePattern}
                                        onChange={(e) => setReplacePattern(e.target.value)}
                                    />
                                    <pre className="font-mono text-xs whitespace-pre-wrap break-all p-3 rounded-lg bg-black/25 border border-current/15 max-h-36 overflow-auto">
                                        {replacedText || <span className="opacity-40">Substituted output will appear here...</span>}
                                    </pre>
                                </div>
                            )}
                        </div>

                        {/* Right Column: Info Sidebar */}
                        <div className="flex flex-col gap-4 h-full p-6 overflow-hidden bg-current/5">
                            <div className="flex-1 min-h-0 flex flex-col">
                                <Label>EXPLANATION</Label>
                                <div className="flex-1 border border-current/10 bg-[var(--bg-primary)] overflow-hidden">
                                    <ExplanationTree regex={regexStr} />
                                </div>
                            </div>

                            <div className="flex-1 min-h-0 flex flex-col">
                                <div className="flex justify-between items-center mb-2">
                                    <Label className="!mb-0">MATCH_INFORMATION</Label>
                                    <span className="text-[10px] font-mono opacity-60">{matches.length} matches</span>
                                </div>
                                <div className="flex-1 overflow-hidden">
                                    <MatchInfo matches={matches} />
                                </div>
                            </div>

                            <div className="flex-none h-48 flex flex-col">
                                <Label>QUICK_REFERENCE</Label>
                                <div className="flex-1 border-t border-current/10 pt-2 overflow-hidden">
                                    <QuickReference />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};
