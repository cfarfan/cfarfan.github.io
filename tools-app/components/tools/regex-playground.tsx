import React, { useState, useEffect, useRef } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { ActionButton } from '../ui/action-button';
import { Label } from '../ui/label';
import { Input } from '../ui/input';
import {
    QuickReference,
    MatchInfo,
    ExplanationTree,
    MatchDetail,
    RegexHighlighter,
    MatchHighlighter,
    parseRegexExplanation
} from './regex-playground.components';

interface RegexPlaygroundProps {
    tool: Tool;
    onBack: () => void;
}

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

    const [regexStr, setRegexStr] = useState(() => getStored('regexStr', ''));
    const [testStr, setTestStr] = useState(() => getStored('testStr', ''));
    const [flagGlobal, setFlagGlobal] = useState(() => getStored('flagGlobal', true));
    const [flagCase, setFlagCase] = useState(() => getStored('flagCase', true));
    const [flagMultiline, setFlagMultiline] = useState(() => getStored('flagMultiline', false));

    const [matches, setMatches] = useState<MatchDetail[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [explanationNodes, setExplanationNodes] = useState<any[]>([]);
    const matchOverlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_regexStr`, JSON.stringify(regexStr));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_testStr`, JSON.stringify(testStr));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagGlobal`, JSON.stringify(flagGlobal));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagCase`, JSON.stringify(flagCase));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_flagMultiline`, JSON.stringify(flagMultiline));

        // Explanation Logic
        setExplanationNodes(parseRegexExplanation(regexStr));

        // Match Logic
        try {
            if (!regexStr) {
                setMatches([]);
                setError(null);
                return;
            }
            const flags = (flagGlobal ? 'g' : '') + (flagCase ? 'i' : '') + (flagMultiline ? 'm' : '');
            const regex = new RegExp(regexStr, flags);

            const newMatches: MatchDetail[] = [];
            let match;

            // Prevent infinite loops with zero-length matches (e.g. empty string match)
            // Logic adapted to handle global vs non-global
            if (regex.global) {
                let lastIndex = 0;
                while ((match = regex.exec(testStr)) !== null) {
                    newMatches.push({
                        index: match.index,
                        length: match[0].length,
                        content: match[0],
                        groups: match.slice(0) // capture groups
                    });
                    if (regex.lastIndex === lastIndex) {
                        regex.lastIndex++; // Avoid infinite loop on zero-width matches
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
                        groups: match.slice(0)
                    });
                }
            }

            setMatches(newMatches);
            setError(null);
        } catch (e: any) {
            setMatches([]);
            setError(e.message);
        }
    }, [tool.id, regexStr, testStr, flagGlobal, flagCase, flagMultiline]);

    const generateLocalRandomData = () => {
        setRegexStr("([a-zA-Z0-9._-]+)@([a-zA-Z0-9._-]+\\.[a-zA-Z0-9_-]+)");
        setTestStr("Contact admin@example.com for support or sales@example.org.");
    };

    const FlagToggle = ({ label, active, onClick }: { label: string, active: boolean, onClick: () => void }) => (
        <button
            onClick={onClick}
            className={`font-mono text-[10px] font-black px-2 py-1 border border-current uppercase transition-all ${active ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : 'opacity-40 hover:opacity-100'}`}
        >
            {label}
        </button>
    );

    return (
        <div className="w-full">
            <ToolLayout.Header tool={tool} onBack={onBack} />
            <section className="land-dark">
                <div className="land-wrap">
                    {/* Custom 2-column grid for Regex Playground */}
                    <div className="ws-frame grid grid-cols-1 lg:grid-cols-[1fr_320px] min-h-[620px]">

                {/* Left Column: Input & Output */}
                <div className="flex flex-col gap-6 h-full overflow-hidden p-6 border-b lg:border-b-0 lg:border-r border-current">

                    {/* Regex Input Section */}
                    <div className="flex-none space-y-2">
                        <div className="flex justify-between items-end">
                            <Label>REGULAR_EXPRESSION</Label>
                            <div className="flex gap-2">
                                <FlagToggle label="Global /g" active={flagGlobal} onClick={() => setFlagGlobal(!flagGlobal)} />
                                <FlagToggle label="Insensitive /i" active={flagCase} onClick={() => setFlagCase(!flagCase)} />
                                <FlagToggle label="Multiline /m" active={flagMultiline} onClick={() => setFlagMultiline(!flagMultiline)} />
                            </div>
                        </div>
                        <div className="relative group">
                            {/* Input Overlay for Highlighting (padding matches Input's p-4 + 2px border) */}
                            <div className="absolute inset-0 z-0 p-[18px] pointer-events-none overflow-hidden font-mono text-lg font-bold tracking-wide whitespace-pre" aria-hidden="true">
                                <RegexHighlighter regex={regexStr} />
                            </div>
                            <Input
                                className={`font-mono text-lg font-bold tracking-wide relative z-10 ${regexStr ? 'text-transparent' : 'text-[var(--text-primary)]'} caret-[var(--text-primary)] focus:bg-transparent`}
                                placeholder="e.g. [a-z]+"
                                value={regexStr}
                                onChange={(e) => setRegexStr(e.target.value)}
                            />
                            {error && <div className="text-red-400 text-xs font-mono mt-2">{error}</div>}
                        </div>
                    </div>

                    {/* Test String Section */}
                    <div className="flex-1 flex flex-col space-y-2 min-h-0">
                        <div className="flex justify-between items-end">
                            <Label>TEST_STRING</Label>
                            <ActionButton onClick={generateLocalRandomData}>Load_Example</ActionButton>
                        </div>
                        <div className="relative flex-1 min-h-[260px] border-2 border-current rounded-xl bg-transparent flex flex-col overflow-hidden">
                            <div ref={matchOverlayRef} className="absolute inset-0 p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap break-all pointer-events-none overflow-hidden z-0 opacity-100" aria-hidden="true">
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

                </div>

                {/* Right Column: Info Sidebar */}
                <div className="flex flex-col gap-4 h-full p-6 overflow-hidden bg-current/5">

                    {/* Explanation */}
                    <div className="flex-1 min-h-0 flex flex-col">
                        <Label>EXPLANATION</Label>
                        <div className="flex-1 border border-current/10 bg-[var(--bg-primary)] overflow-hidden">
                            <ExplanationTree regex={regexStr} />
                        </div>
                    </div>

                    {/* Match Information */}
                    <div className="flex-1 min-h-0 flex flex-col">
                        <div className="flex justify-between items-center mb-2">
                            <Label>MATCH_INFORMATION</Label>
                            <span className="text-[10px] font-mono opacity-50">{matches.length} matches</span>
                        </div>
                        <div className="flex-1 overflow-hidden">
                            <MatchInfo matches={matches} />
                        </div>
                    </div>

                    {/* Quick Reference */}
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
