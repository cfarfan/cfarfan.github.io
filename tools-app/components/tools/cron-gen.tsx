import React, { useState, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { DropdownSelect } from '../ui/dropdown-select';

import { Label } from '../ui/label';
import { ActionButton } from '../ui/action-button';

import { ExampleButton, CronFieldInput, CronReference } from './cron-gen.components';

interface CronGenProps {
    tool: Tool;
    onBack: () => void;
}

export const CronGen: React.FC<CronGenProps> = ({ tool, onBack }) => {
    // Persistence Helper
    const getStored = (key: string, defaultValue: any) => {
        const stored = localStorage.getItem(`cfarfan-toolkit-utils_${tool.id}_${key}`);
        if (stored === null) return defaultValue;
        try {
            return JSON.parse(stored);
        } catch {
            return stored;
        }
    };

    const [cronMin, setCronMin] = useState(() => getStored('cronMin', '*'));
    const [cronHour, setCronHour] = useState(() => getStored('cronHour', '*'));
    const [cronDom, setCronDom] = useState(() => getStored('cronDom', '*'));
    const [cronMonth, setCronMonth] = useState(() => getStored('cronMonth', '*'));
    const [cronDow, setCronDow] = useState(() => getStored('cronDow', '*'));
    const [cronResult, setCronResult] = useState<{ expression: any[], description: any[] } | null>(null);

    useEffect(() => {
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronMin`, JSON.stringify(cronMin));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronHour`, JSON.stringify(cronHour));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronDom`, JSON.stringify(cronDom));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronMonth`, JSON.stringify(cronMonth));
        localStorage.setItem(`cfarfan-toolkit-utils_${tool.id}_cronDow`, JSON.stringify(cronDow));
    }, [tool.id, cronMin, cronHour, cronDom, cronMonth, cronDow]);

    const generateLocalRandomData = (variant?: string) => {
        if (variant === 'daily') { setCronMin('0'); setCronHour('0'); setCronDom('*'); setCronMonth('*'); setCronDow('*'); }
        else if (variant === 'hourly') { setCronMin('0'); setCronHour('*'); setCronDom('*'); setCronMonth('*'); setCronDow('*'); }
        else if (variant === 'weekly') { setCronMin('0'); setCronHour('12'); setCronDom('*'); setCronMonth('*'); setCronDow('1'); }
    };

    const handleCopy = () => {
        if (cronResult) {
            const text = `EXPRESSION: ${cronResult.expression.map(t => t.text).join(' ')}\n\nDESCRIPTION: ${cronResult.description.map(t => t.text).join('')}`;
            navigator.clipboard.writeText(text);
        }
    };

    const handleDownload = () => {
        if (!cronResult) return;
        const content = `EXPRESSION: ${cronResult.expression.map(t => t.text).join(' ')}\n\nDESCRIPTION: ${cronResult.description.map(t => t.text).join('')}`;
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `output_${tool.id}_${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const dowNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    useEffect(() => {
        const fullMonthNames = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

        const expression = [
            { text: cronMin, color: 'text-rose-500' },
            { text: cronHour, color: 'text-sky-500' },
            { text: cronDom, color: 'text-emerald-500' },
            { text: cronMonth, color: 'text-fuchsia-500' },
            { text: cronDow, color: 'text-amber-500' }
        ];

        const buildDesc = () => {
            const parts: { text: string, color?: string }[] = [{ text: "At " }];

            // Helper to parse basic cron parts
            const describePart = (val: string, unitSingular: string, unitPlural: string, color: string) => {
                if (val === '*') return { text: `every ${unitSingular}`, color };
                if (val.includes('/')) return { text: `every ${val.split('/')[1]} ${unitPlural}`, color };
                if (val.includes('-')) return { text: `${unitPlural} ${val.replace('-', ' through ')}`, color };
                if (val.includes(',')) return { text: `${unitPlural} ${val.replace(/,/g, ' & ')}`, color };
                return { text: `${unitSingular} ${val}`, color };
            };

            // Minute part
            const minDesc = describePart(cronMin, "minute", "minutes", 'text-rose-500');
            parts.push(minDesc);

            parts.push({ text: ", " });

            // Hour part
            const hourDesc = describePart(cronHour, "hour", "hours", 'text-sky-500');
            parts.push(hourDesc);

            parts.push({ text: ", " });

            // Day of month
            if (cronDom === '*') parts.push({ text: "every day of the month", color: 'text-emerald-500' });
            else {
                const domDesc = describePart(cronDom, "day", "days", 'text-emerald-500');
                if (cronDom.includes('-') || cronDom.includes(',') || cronDom.includes('/')) {
                    parts.push({ text: `on ${domDesc.text}`, color: domDesc.color });
                } else {
                    const n = parseInt(cronDom, 10);
                    const mod100 = n % 100;
                    const suffix = (mod100 >= 11 && mod100 <= 13) ? 'th' : (n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th');
                    parts.push({ text: `on the ${cronDom}${Number.isNaN(n) ? '' : suffix} day`, color: 'text-emerald-500' });
                }
            }

            parts.push({ text: ", " });

            // Month
            if (cronMonth === '*') parts.push({ text: "every month", color: 'text-fuchsia-500' });
            else {
                if (/^\d+$/.test(cronMonth)) {
                    const mIndex = parseInt(cronMonth);
                    if (mIndex >= 1 && mIndex <= 12) {
                        parts.push({ text: `in ${fullMonthNames[mIndex]}`, color: 'text-fuchsia-500' });
                    } else {
                        parts.push({ text: `in month ${cronMonth}`, color: 'text-fuchsia-500' });
                    }
                } else {
                    parts.push({ text: `in months ${cronMonth}`, color: 'text-fuchsia-500' });
                }
            }

            parts.push({ text: ", " });

            // Day of week
            if (cronDow === '*') parts.push({ text: "every day of the week", color: 'text-amber-500' });
            else {
                if (/^\d+$/.test(cronDow)) {
                    const dIndex = parseInt(cronDow, 10);
                    if (dIndex >= 0 && dIndex <= 7) {
                        parts.push({ text: `on ${dowNames[dIndex % 7]}s`, color: 'text-amber-500' });
                    } else {
                        parts.push({ text: `on day-of-week ${cronDow}`, color: 'text-amber-500' });
                    }
                } else {
                    parts.push({ text: `on days-of-week ${cronDow}`, color: 'text-amber-500' });
                }
            }

            parts.push({ text: "." });
            return parts;
        };

        setCronResult({ expression, description: buildDesc() });
    }, [cronMin, cronHour, cronDom, cronMonth, cronDow]);

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="SCHEDULE_PARAMETERS"
                actions={
                    <div className="flex flex-wrap gap-4">
                        <ExampleButton label="Daily_Midnight" variant="daily" onClick={generateLocalRandomData} />
                        <ExampleButton label="Hourly" variant="hourly" onClick={generateLocalRandomData} />
                        <ExampleButton label="Weekly_Monday" variant="weekly" onClick={generateLocalRandomData} />
                    </div>
                }
            >
                <div className="space-y-8">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-6">
                        <div>
                            <Label>MINUTES</Label>
                            <CronFieldInput value={cronMin} onChange={setCronMin} min={0} max={59} colorClass="text-rose-500" />
                        </div>
                        <div>
                            <Label>HOURS</Label>
                            <CronFieldInput value={cronHour} onChange={setCronHour} min={0} max={23} colorClass="text-sky-500" />
                        </div>
                        <div>
                            <Label>DAY_OF_MONTH</Label>
                            <CronFieldInput value={cronDom} onChange={setCronDom} min={1} max={31} colorClass="text-emerald-500" />
                        </div>
                        <div>
                            <Label>MONTH</Label>
                            <DropdownSelect
                                colorClass="text-fuchsia-500"
                                value={cronMonth}
                                onChange={setCronMonth}
                                placeholder="* ANY_MONTH"
                                options={[
                                    { value: '*', label: '* ANY_MONTH' },
                                    ...monthNames.map((name, i) => ({ value: String(i + 1), label: `${String(i + 1).padStart(2, '0')}_${name.toUpperCase()}` }))
                                ]}
                            />
                        </div>
                        <div>
                            <Label>DAY_OF_WEEK</Label>
                            <DropdownSelect
                                colorClass="text-amber-500"
                                value={cronDow}
                                onChange={setCronDow}
                                placeholder="* ANY_DAY"
                                options={[
                                    { value: '*', label: '* ANY_DAY' },
                                    ...dowNames.map((name, i) => ({ value: String(i), label: `${String(i)}_${name.toUpperCase()}` }))
                                ]}
                            />
                        </div>
                    </div>


                    <CronReference />
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={!cronResult}
                actions={
                    cronResult ? (
                        <div className="flex flex-wrap gap-4">
                            <ActionButton variant="small" onClick={handleCopy}>COPY</ActionButton>
                            <ActionButton variant="small" onClick={handleDownload}>DL</ActionButton>
                        </div>
                    ) : undefined
                }
            >
                {cronResult && (
                    <div className="space-y-6">
                        <div>
                            <Label className="tracking-[0.3em]">Cron_Expression</Label>
                            <div className="font-mono text-3xl font-black tracking-widest flex flex-wrap gap-6 bg-current p-4" style={{ color: 'var(--bg-primary)' }}>
                                {cronResult.expression.map((t, i) => (
                                    <span key={i} className={t.color}>{t.text}</span>
                                ))}
                            </div>
                        </div>
                        <div>
                            <Label className="tracking-[0.3em]">Human_Readable_Schedule</Label>
                            <p className="text-2xl font-black leading-snug uppercase tracking-tighter">
                                {cronResult.description.map((t, i) => (
                                    <span key={i} className={t.color || ''}>{t.text}</span>
                                ))}
                            </p>
                        </div>
                        <div className="border border-current border-dashed p-4 mt-6">
                            <p className="font-mono text-[10px] leading-relaxed opacity-60">
                                The color coding matches specific segments: <span className="text-rose-500 font-bold">MIN</span>, <span className="text-sky-500 font-bold">HOUR</span>, <span className="text-emerald-500 font-bold">DAY</span>, <span className="text-fuchsia-500 font-bold">MONTH</span>, and <span className="text-amber-500 font-bold">WEEKDAY</span>.
                            </p>
                        </div>
                    </div>
                )}
            </ToolLayout.Output>
        </ToolLayout>
    );
};

