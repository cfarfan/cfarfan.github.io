import React, { useState, useEffect, useMemo } from 'react';
import { CalendarClock } from 'lucide-react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';
import { CopyButton } from '../ui/copy-button';
import { CronFieldInput, CronReference } from './cron-gen.components';

interface CronGenProps {
    tool: Tool;
    onBack: () => void;
}

const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const CRON_PRESETS: { label: string; expr: string }[] = [
    { label: 'Every 5m', expr: '*/5 * * * *' },
    { label: 'Hourly', expr: '0 * * * *' },
    { label: 'Daily 00:00', expr: '0 0 * * *' },
    { label: 'Weekdays 9am', expr: '0 9 * * 1-5' },
    { label: 'Weekly Mon', expr: '0 12 * * 1' },
    { label: 'Monthly 1st', expr: '0 0 1 * *' },
];

const parseCronField = (field: string, min: number, max: number, normalizeSevenToZero = false): Set<number> | null => {
    const trimmed = field.trim();
    if (!trimmed) return null;
    const values = new Set<number>();

    const parts = trimmed.split(',');
    for (const part of parts) {
        if (!part) return null;
        const [rangePart, stepPart] = part.split('/');
        if (part.split('/').length > 2) return null;

        const step = stepPart !== undefined ? parseInt(stepPart, 10) : 1;
        if (Number.isNaN(step) || step <= 0) return null;

        let start = min;
        let end = max;

        if (rangePart === '*') {
            start = min;
            end = max;
        } else if (rangePart.includes('-')) {
            const [sStr, eStr] = rangePart.split('-');
            if (rangePart.split('-').length !== 2) return null;
            start = parseInt(sStr, 10);
            end = parseInt(eStr, 10);
            if (Number.isNaN(start) || Number.isNaN(end) || start > end) return null;
        } else {
            const single = parseInt(rangePart, 10);
            if (Number.isNaN(single)) return null;
            start = single;
            end = stepPart !== undefined ? max : single;
        }

        if (start < min || end > max) return null;
        for (let v = start; v <= end; v += step) {
            values.add(normalizeSevenToZero && v === 7 ? 0 : v);
        }
    }

    return values.size > 0 ? values : null;
};

const computeNextRuns = (
    minStr: string,
    hourStr: string,
    domStr: string,
    monthStr: string,
    dowStr: string,
    count = 5
): { runs: Date[]; error: string | null } => {
    const mins = parseCronField(minStr, 0, 59);
    const hours = parseCronField(hourStr, 0, 23);
    const doms = parseCronField(domStr, 1, 31);
    const months = parseCronField(monthStr, 1, 12);
    const dows = parseCronField(dowStr, 0, 7, true);

    if (!mins) return { runs: [], error: `Invalid minute field: "${minStr}" (0-59)` };
    if (!hours) return { runs: [], error: `Invalid hour field: "${hourStr}" (0-23)` };
    if (!doms) return { runs: [], error: `Invalid day-of-month field: "${domStr}" (1-31)` };
    if (!months) return { runs: [], error: `Invalid month field: "${monthStr}" (1-12)` };
    if (!dows) return { runs: [], error: `Invalid day-of-week field: "${dowStr}" (0-7)` };

    const domWild = domStr.trim() === '*';
    const dowWild = dowStr.trim() === '*';

    const runs: Date[] = [];
    const cursor = new Date();
    cursor.setSeconds(0, 0);
    cursor.setMinutes(cursor.getMinutes() + 1);

    const maxYear = cursor.getFullYear() + 4;
    let safety = 0;

    while (runs.length < count && cursor.getFullYear() <= maxYear && safety < 500000) {
        safety++;
        const m = cursor.getMonth() + 1;
        if (!months.has(m)) {
            cursor.setMonth(cursor.getMonth() + 1, 1);
            cursor.setHours(0, 0, 0, 0);
            continue;
        }

        const domMatch = doms.has(cursor.getDate());
        const dowMatch = dows.has(cursor.getDay());
        const dayMatches =
            domWild && dowWild
                ? true
                : domWild
                ? dowMatch
                : dowWild
                ? domMatch
                : domMatch || dowMatch;

        if (!dayMatches) {
            cursor.setDate(cursor.getDate() + 1);
            cursor.setHours(0, 0, 0, 0);
            continue;
        }

        if (!hours.has(cursor.getHours())) {
            cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
            continue;
        }

        if (!mins.has(cursor.getMinutes())) {
            cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
            continue;
        }

        runs.push(new Date(cursor.getTime()));
        cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
    }

    return { runs, error: null };
};

export const CronGen: React.FC<CronGenProps> = ({ tool, onBack }) => {
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try {
            return JSON.parse(stored);
        } catch {
            return stored;
        }
    };

    const [cronMin, setCronMin] = useState<string>(() => getStored('cronMin', '0'));
    const [cronHour, setCronHour] = useState<string>(() => getStored('cronHour', '9'));
    const [cronDom, setCronDom] = useState<string>(() => getStored('cronDom', '*'));
    const [cronMonth, setCronMonth] = useState<string>(() => getStored('cronMonth', '*'));
    const [cronDow, setCronDow] = useState<string>(() => getStored('cronDow', '1-5'));
    const [rawInput, setRawInput] = useState<string>('');
    const [rawError, setRawError] = useState<string | null>(null);

    const rawExpression = `${cronMin} ${cronHour} ${cronDom} ${cronMonth} ${cronDow}`;

    useEffect(() => {
        setRawInput(rawExpression);
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronMin`, JSON.stringify(cronMin));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronHour`, JSON.stringify(cronHour));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronDom`, JSON.stringify(cronDom));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronMonth`, JSON.stringify(cronMonth));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronDow`, JSON.stringify(cronDow));
    }, [tool.id, cronMin, cronHour, cronDom, cronMonth, cronDow, rawExpression]);

    const applyPreset = (expr: string) => {
        const parts = expr.trim().split(/\s+/);
        if (parts.length !== 5) return;
        setCronMin(parts[0]);
        setCronHour(parts[1]);
        setCronDom(parts[2]);
        setCronMonth(parts[3]);
        setCronDow(parts[4]);
        setRawError(null);
    };

    const handleRawChange = (val: string) => {
        setRawInput(val);
        const parts = val.trim().split(/\s+/).filter(Boolean);
        if (parts.length === 5) {
            setCronMin(parts[0]);
            setCronHour(parts[1]);
            setCronDom(parts[2]);
            setCronMonth(parts[3]);
            setCronDow(parts[4]);
            setRawError(null);
        } else {
            setRawError('Enter 5 space-separated fields: MIN HOUR DOM MONTH DOW');
        }
    };

    const schedulePreview = useMemo(
        () => computeNextRuns(cronMin, cronHour, cronDom, cronMonth, cronDow, 5),
        [cronMin, cronHour, cronDom, cronMonth, cronDow]
    );

    const cronResult = useMemo(() => {
        const expression = [
            { text: cronMin, color: 'text-rose-500' },
            { text: cronHour, color: 'text-sky-500' },
            { text: cronDom, color: 'text-emerald-500' },
            { text: cronMonth, color: 'text-fuchsia-500' },
            { text: cronDow, color: 'text-amber-500' },
        ];

        const describePart = (val: string, unitSingular: string, unitPlural: string, color: string) => {
            if (val === '*') return { text: `every ${unitSingular}`, color };
            if (val.includes('/')) return { text: `every ${val.split('/')[1]} ${unitPlural}`, color };
            if (val.includes('-')) return { text: `${unitPlural} ${val.replace('-', ' through ')}`, color };
            if (val.includes(',')) return { text: `${unitPlural} ${val.replace(/,/g, ' & ')}`, color };
            return { text: `${unitSingular} ${val}`, color };
        };

        const parts: { text: string; color?: string }[] = [{ text: 'At ' }];
        parts.push(describePart(cronMin, 'minute', 'minutes', 'text-rose-500'));
        parts.push({ text: ', ' });
        parts.push(describePart(cronHour, 'hour', 'hours', 'text-sky-500'));
        parts.push({ text: ', ' });

        if (cronDom === '*') parts.push({ text: 'every day of the month', color: 'text-emerald-500' });
        else if (cronDom.includes('-') || cronDom.includes(',') || cronDom.includes('/')) {
            const domDesc = describePart(cronDom, 'day', 'days', 'text-emerald-500');
            parts.push({ text: `on ${domDesc.text}`, color: domDesc.color });
        } else {
            const n = parseInt(cronDom, 10);
            const mod100 = n % 100;
            const suffix = mod100 >= 11 && mod100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
            parts.push({ text: `on the ${cronDom}${Number.isNaN(n) ? '' : suffix} day`, color: 'text-emerald-500' });
        }

        parts.push({ text: ', ' });
        if (cronMonth === '*') parts.push({ text: 'every month', color: 'text-fuchsia-500' });
        else if (/^\d+$/.test(cronMonth)) {
            const mIndex = parseInt(cronMonth, 10);
            parts.push({
                text: mIndex >= 1 && mIndex <= 12 ? `in ${MONTH_NAMES[mIndex]}` : `in month ${cronMonth}`,
                color: 'text-fuchsia-500',
            });
        } else {
            parts.push({ text: `in months ${cronMonth}`, color: 'text-fuchsia-500' });
        }

        parts.push({ text: ', ' });
        if (cronDow === '*') parts.push({ text: 'every day of the week', color: 'text-amber-500' });
        else if (/^\d+$/.test(cronDow)) {
            const dIndex = parseInt(cronDow, 10);
            parts.push({
                text: dIndex >= 0 && dIndex <= 7 ? `on ${DOW_NAMES[dIndex % 7]}s` : `on day-of-week ${cronDow}`,
                color: 'text-amber-500',
            });
        } else if (cronDow === '1-5') {
            parts.push({ text: 'on weekdays (Mon–Fri)', color: 'text-amber-500' });
        } else {
            parts.push({ text: `on days-of-week ${cronDow}`, color: 'text-amber-500' });
        }

        parts.push({ text: '.' });
        return { expression, description: parts };
    }, [cronMin, cronHour, cronDom, cronMonth, cronDow]);

    const handleDownload = () => {
        const desc = cronResult.description.map((t) => t.text).join('');
        const runsText = schedulePreview.runs.map((d) => `  - ${d.toLocaleString()} (${d.toISOString()})`).join('\n');
        const content = `EXPRESSION: ${rawExpression}\n\nDESCRIPTION: ${desc}\n\nNEXT RUNS:\n${runsText}`;
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cron_${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="SCHEDULE_PARAMETERS"
                error={rawError || schedulePreview.error}
            >
                <div className="space-y-6">
                    {/* Raw Cron Input */}
                    <div className="space-y-2">
                        <Label>PASTE_OR_EDIT_EXPRESSION (5 FIELDS)</Label>
                        <Input
                            className="font-mono text-base font-bold tracking-widest"
                            placeholder="*/15 9-17 * * 1-5"
                            value={rawInput}
                            onChange={(e) => handleRawChange(e.target.value)}
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {CRON_PRESETS.map((p) => (
                                <button
                                    key={p.label}
                                    type="button"
                                    onClick={() => applyPreset(p.expr)}
                                    className={`px-2.5 py-1 rounded-md border font-mono text-[10px] font-bold uppercase transition-colors ${
                                        rawExpression === p.expr
                                            ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                            : 'border-current/25 hover:border-current'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 5 Individual Field Editors (now all support ranges/lists/steps) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        <div>
                            <Label>MINUTES (0-59)</Label>
                            <CronFieldInput value={cronMin} onChange={setCronMin} min={0} max={59} colorClass="text-rose-500" />
                        </div>
                        <div>
                            <Label>HOURS (0-23)</Label>
                            <CronFieldInput value={cronHour} onChange={setCronHour} min={0} max={23} colorClass="text-sky-500" />
                        </div>
                        <div>
                            <Label>DAY_OF_MONTH (1-31)</Label>
                            <CronFieldInput value={cronDom} onChange={setCronDom} min={1} max={31} colorClass="text-emerald-500" />
                        </div>
                        <div>
                            <Label>MONTH (1-12)</Label>
                            <CronFieldInput value={cronMonth} onChange={setCronMonth} min={1} max={12} colorClass="text-fuchsia-500" />
                        </div>
                        <div>
                            <Label>DAY_OF_WEEK (0-7)</Label>
                            <CronFieldInput value={cronDow} onChange={setCronDow} min={0} max={7} colorClass="text-amber-500" />
                        </div>
                    </div>

                    <CronReference />
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={false}
                actions={
                    <div className="flex flex-wrap gap-2">
                        <CopyButton text={rawExpression} label="COPY EXPR" />
                        <ActionButton variant="small" onClick={handleDownload}>
                            DL
                        </ActionButton>
                    </div>
                }
            >
                <div className="space-y-6">
                    <div>
                        <Label className="tracking-[0.3em]">Cron_Expression</Label>
                        <div
                            className="font-mono text-3xl font-black tracking-widest flex flex-wrap gap-5 bg-current p-4 rounded-xl"
                            style={{ color: 'var(--bg-primary)' }}
                        >
                            {cronResult.expression.map((t, i) => (
                                <span key={i} className={t.color}>
                                    {t.text}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div>
                        <Label className="tracking-[0.3em]">Human_Readable_Schedule</Label>
                        <p className="text-xl font-black leading-snug uppercase tracking-tight">
                            {cronResult.description.map((t, i) => (
                                <span key={i} className={t.color || ''}>
                                    {t.text}
                                </span>
                            ))}
                        </p>
                    </div>

                    {/* Next 5 Scheduled Runs */}
                    <div className="rounded-xl border border-current/25 p-4 space-y-2.5">
                        <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest opacity-80">
                            <CalendarClock size={14} /> Next 5 Scheduled Runs
                        </div>
                        {schedulePreview.runs.length > 0 ? (
                            <ol className="space-y-1.5 font-mono text-xs">
                                {schedulePreview.runs.map((run, idx) => (
                                    <li
                                        key={run.getTime()}
                                        className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-current/10 last:border-0"
                                    >
                                        <span>
                                            <span className="opacity-45 mr-2">#{idx + 1}</span>
                                            <strong>{run.toLocaleString()}</strong>
                                        </span>
                                        <span className="text-[10px] opacity-60">{run.toISOString()}</span>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="font-mono text-xs opacity-60">
                                {schedulePreview.error || 'No matching runs found in the next 4 years.'}
                            </p>
                        )}
                    </div>

                    <div className="border border-current/30 border-dashed rounded-xl p-3">
                        <p className="font-mono text-[10px] leading-relaxed opacity-65">
                            Color coding: <span className="text-rose-500 font-bold">MIN</span> ·{' '}
                            <span className="text-sky-500 font-bold">HOUR</span> ·{' '}
                            <span className="text-emerald-500 font-bold">DOM</span> ·{' '}
                            <span className="text-fuchsia-500 font-bold">MONTH</span> ·{' '}
                            <span className="text-amber-500 font-bold">DOW (0 &amp; 7 = Sun)</span>
                        </p>
                    </div>
                </div>
            </ToolLayout.Output>
        </ToolLayout>
    );
};
