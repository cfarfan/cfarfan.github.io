import React from 'react';
import { ActionButton } from '../ui/action-button';
import { Label } from '../ui/label';

export const ExampleButton = ({ label, variant, onClick }: { label?: string; variant?: string; onClick: (variant?: string) => void }) => (
    <ActionButton onClick={() => onClick(variant)}>
        {label || 'Load_Example'}
    </ActionButton>
);

export const CronFieldInput = ({ value, onChange, min, max, colorClass }: { value: string, onChange: (v: string) => void, min: number, max: number, colorClass?: string }) => {
    // Check if value is a simple number or *
    const isSimple = value === '*' || /^\d+$/.test(value);

    const increment = () => {
        if (!isSimple) return;
        if (value === '*') { onChange(String(min)); return; }
        const n = parseInt(value);
        if (n >= max) { onChange('*'); return; }
        onChange(String(n + 1));
    };
    const decrement = () => {
        if (!isSimple) return;
        if (value === '*') { onChange(String(max)); return; }
        const n = parseInt(value);
        if (n <= min) { onChange('*'); return; }
        onChange(String(n - 1));
    };

    return (
        <div className={`flex flex-row border border-current h-[66px] items-stretch w-full overflow-hidden transition-colors ${colorClass ? 'border-l-4' : ''}`}>
            <button
                onClick={decrement}
                disabled={!isSimple}
                className="p-2 h-full flex items-center justify-center font-black text-xl hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border-r border-current transition-all select-none disabled:opacity-20 disabled:cursor-not-allowed"
            >
                −
            </button>
            <div className="flex-1 flex items-center justify-center min-w-0" style={{ flex: '1 1 auto' }}>
                <input
                    type="text"
                    className={`w-full bg-transparent text-center font-mono font-black text-sm focus:outline-none uppercase px-2 ${colorClass || ''}`}
                    value={value}
                    onChange={(e) => {
                        let v = e.target.value.toUpperCase();

                        // Strict Cron Char Validation: 0-9, *, -, /, ,
                        if (!/^[0-9*,\-\/]*$/.test(v)) return;

                        onChange(v);
                    }}
                    onBlur={() => {
                        if (value === '') onChange('*');
                    }}
                    title="Accepts: Numbers, *, -, /, ,"
                    placeholder="*"
                />
            </div>
            <button
                onClick={increment}
                disabled={!isSimple}
                className="p-2 h-full flex items-center justify-center font-black text-xl hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] border-l border-current transition-all select-none disabled:opacity-20 disabled:cursor-not-allowed"
            >
                +
            </button>
        </div>
    );
};

export const CronReference = () => (
    <div className="border border-current p-4 bg-current/5 mt-8">
        <Label>QUICK_REFERENCE</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono mt-2">
            <div className="flex flex-col gap-1">
                <span className="font-bold text-[var(--accent-primary)]">*</span>
                <span className="opacity-70">Any value</span>
                <span className="opacity-40">e.g. * (every minute)</span>
            </div>
            <div className="flex flex-col gap-1">
                <span className="font-bold text-[var(--accent-primary)]">,</span>
                <span className="opacity-70">Value list separator</span>
                <span className="opacity-40">e.g. 1,3,4,7</span>
            </div>
            <div className="flex flex-col gap-1">
                <span className="font-bold text-[var(--accent-primary)]">-</span>
                <span className="opacity-70">Range of values</span>
                <span className="opacity-40">e.g. 1-6 (from 1 to 6)</span>
            </div>
            <div className="flex flex-col gap-1">
                <span className="font-bold text-[var(--accent-primary)]">/</span>
                <span className="opacity-70">Step values</span>
                <span className="opacity-40">e.g. */5 (every 5)</span>
            </div>
        </div>
        <div className="mt-4 pt-4 border-t border-current/20 text-xs font-mono opacity-60">
            <p className="mb-1"><span className="font-bold">Combined:</span> You can mix these operators!</p>
            <p>e.g. <span className="text-[var(--text-primary)]">1-5,*/10</span> (mins 1-5 AND every 10th min)</p>
        </div>
    </div>
);
