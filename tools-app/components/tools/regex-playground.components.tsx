import React from 'react';
import { Label } from '../ui/label';

// --- Types ---

export interface MatchDetail {
    index: number;
    length: number;
    content: string;
    groups: Record<string, string> | string[];
}

export interface ExplanationNode {
    title: string;
    description: string;
    content: string;
    children?: ExplanationNode[];
    color?: string;
}

// --- Logic ---

export const parseRegexExplanation = (pattern: string): ExplanationNode[] => {
    // A very basic parser for demonstration purposes. 
    // A full regex parser is complex, this covers common tokens.
    const nodes: ExplanationNode[] = [];
    let i = 0;

    while (i < pattern.length) {
        const char = pattern[i];

        if (char === '[') {
            // Character class
            let end = pattern.indexOf(']', i);
            if (end === -1) end = pattern.length;
            const content = pattern.substring(i, end + 1);
            nodes.push({
                title: 'Character Set',
                description: `Matches any character in the set: ${content}`,
                content: content,
                color: 'text-orange-400'
            });
            i = end + 1;
        } else if (char === '(') {
            // Group
            nodes.push({
                title: 'Group',
                description: 'Capturing group',
                content: '(',
                color: 'text-green-400'
            });
            i++;
        } else if (char === ')') {
            nodes.push({
                title: 'Group End',
                description: 'End of capturing group',
                content: ')',
                color: 'text-green-400'
            });
            i++;
        } else if (char === '\\') {
            // Escape or special char
            const next = pattern[i + 1] || '';
            const full = char + next;
            const special: Record<string, string> = {
                'd': 'Digit (0-9)',
                'w': 'Word character (a-z, A-Z, 0-9, _)',
                's': 'Whitespace',
                'b': 'Word boundary'
            };
            if (special[next]) {
                nodes.push({
                    title: 'Metacharacter',
                    description: special[next],
                    content: full,
                    color: 'text-purple-400'
                });
            } else {
                nodes.push({
                    title: 'Escaped Character',
                    description: `Matches the literal character ${next}`,
                    content: full,
                    color: 'text-yellow-400'
                });
            }
            i += 2;
        } else if (['+', '*', '?', '{'].includes(char)) {
            let content = char;
            if (char === '{') {
                let end = pattern.indexOf('}', i);
                if (end !== -1) {
                    content = pattern.substring(i, end + 1);
                }
            }
            nodes.push({
                title: 'Quantifier',
                description: `Matches previous token: ${content}`,
                content: content,
                color: 'text-blue-400'
            });
            i += content.length;
        } else {
            nodes.push({
                title: 'Literal',
                description: `Matches the character '${char}'`,
                content: char,
                color: 'text-gray-400'
            });
            i++;
        }
    }
    return nodes;
};

// --- Components ---

export const QuickReference = () => (
    <div className="text-[10px] font-mono space-y-4 h-full overflow-y-auto pr-2 custom-scrollbar">
        <div>
            <Label>Character Classes</Label>
            <div className="grid grid-cols-[1fr_auto] gap-2 opacity-70">
                <span>Any character</span> <span>.</span>
                <span>Digit</span> <span>\d</span>
                <span>Word char</span> <span>\w</span>
                <span>Whitespace</span> <span>\s</span>
            </div>
        </div>
        <div>
            <Label>Quantifiers</Label>
            <div className="grid grid-cols-[1fr_auto] gap-2 opacity-70">
                <span>One or more</span> <span>+</span>
                <span>Zero or more</span> <span>*</span>
                <span>Zero or one</span> <span>?</span>
                <span>One to three</span> <span>{"{1,3}"}</span>
            </div>
        </div>
        <div>
            <Label>Anchors</Label>
            <div className="grid grid-cols-[1fr_auto] gap-2 opacity-70">
                <span>Start of string</span> <span>^</span>
                <span>End of string</span> <span>$</span>
                <span>Word boundary</span> <span>\b</span>
            </div>
        </div>
        <div>
            <Label>Groups</Label>
            <div className="grid grid-cols-[1fr_auto] gap-2 opacity-70">
                <span>Capturing group</span> <span>(...)</span>
                <span>Non-capturing</span> <span>(?:...)</span>
                <span>Or</span> <span>|</span>
            </div>
        </div>
    </div>
);

export const MatchInfo = ({ matches }: { matches: MatchDetail[] }) => (
    <div className="space-y-2 h-full overflow-y-auto pr-2 custom-scrollbar">
        {matches.map((m, i) => (
            <div key={i} className="p-2 border border-current/10 bg-current/5 text-xs font-mono group hover:bg-current/10 transition-colors">
                <div className="flex justify-between items-center mb-1 opacity-50 text-[10px] uppercase font-black">
                    <span>Match {i + 1}</span>
                    <span>{m.index}-{m.index + m.length}</span>
                </div>
                <div className="break-all">{m.content}</div>
                {Array.isArray(m.groups) && m.groups.length > 1 && (
                    <div className="mt-2 pl-2 border-l-2 border-current/20 space-y-1">
                        {m.groups.slice(1).map((g, gi) => ( // start slice at 1 for capture groups
                            <div key={gi} className="opacity-70 text-[10px]">
                                <span className="opacity-50 mr-2">Group {gi + 1}</span>
                                {g}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        ))}
        {matches.length === 0 && (
            <div className="opacity-30 text-xs font-mono text-center py-4">NO_MATCHES_FOUND</div>
        )}
    </div>
);

export const ExplanationTree = ({ regex }: { regex: string }) => {
    const nodes = parseRegexExplanation(regex);

    return (
        <div className="space-y-1 font-mono text-xs h-full overflow-y-auto pr-2 custom-scrollbar">
            {nodes.map((node, i) => (
                <div key={i} className="flex gap-2 items-start py-1 px-2 hover:bg-current/5 transition-colors">
                    <div className={`font-bold ${node.color || ''}`}>{node.title}</div>
                    <div className="opacity-60 text-[10px] leading-4 pt-0.5">{node.description}</div>
                </div>
            ))}
            {nodes.length === 0 && <div className="opacity-30 text-xs text-center py-4">ENTER_REGEX_TO_SEE_EXPLANATION</div>}
        </div>
    );
};

export const RegexHighlighter = ({ regex }: { regex: string }) => {
    const nodes = parseRegexExplanation(regex);

    return (
        <div className="font-mono text-lg font-bold pointer-events-none whitespace-pre-wrap break-all tracking-wide">
            {nodes.map((node, i) => (
                <span key={i} className={`${node.color || 'text-current'}`}>
                    {node.content}
                </span>
            ))}
        </div>
    );
};

export const MatchHighlighter = ({ text, matches }: { text: string, matches: MatchDetail[] }) => {
    // We need to render the text with highlights.
    // Creating segments: [text, match, text, match, text]

    if (matches.length === 0) return <div className="whitespace-pre-wrap break-all">{text}</div>;

    const segments = [];
    let lastIndex = 0;

    matches.forEach((m, i) => {
        // Text before match
        if (m.index > lastIndex) {
            segments.push(<span key={`text-${i}`}>{text.substring(lastIndex, m.index)}</span>);
        }
        // Match
        segments.push(
            <span key={`match-${i}`} className={`bg-[var(--text-primary)] text-[var(--bg-primary)] border-b-2 border-current`}>
                {m.content}
            </span>
        );
        lastIndex = m.index + m.length;
    });

    // Remaining text
    if (lastIndex < text.length) {
        segments.push(<span key="text-end">{text.substring(lastIndex)}</span>);
    }

    return (
        <div className="whitespace-pre-wrap break-all font-mono text-sm leading-relaxed text-[var(--text-primary)] pointer-events-none">
            {segments}
        </div>
    );
};
