import React, { useState, useEffect, useRef } from 'react';
import * as Icons from 'lucide-react';

interface DropdownSelectProps {
    options: { value: string; label: string }[];
    value: string;
    onChange: (val: string) => void;
    colorClass?: string;
    placeholder?: string;
}

export const DropdownSelect: React.FC<DropdownSelectProps> = ({ options, value, onChange, colorClass, placeholder }) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find(o => o.value === value);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative w-full" ref={containerRef}>
            <div
                onClick={() => setIsOpen(!isOpen)}
                className={`flex w-full items-center justify-between h-[66px] px-4 border border-current border-l-4 bg-[var(--bg-primary)] cursor-pointer select-none group transition-colors hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] ${isOpen ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]' : ''}`}
            >
                <span className={`font-mono text-[11px] font-black uppercase truncate ${isOpen ? 'text-[var(--bg-primary)]' : colorClass || ''}`}>
                    {selectedOption ? selectedOption.label : placeholder || '* ANY'}
                </span>
                <Icons.ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-[var(--bg-primary)]' : 'opacity-40'}`}
                    strokeWidth={3}
                />
            </div>

            {isOpen && (
                <div className="absolute left-0 right-0 top-full z-50 mt-[-1px] border border-current bg-[var(--bg-primary)] max-h-60 overflow-y-auto shadow-2xl w-full">
                    {options.map((opt) => (
                        <button
                            key={opt.value}
                            onClick={() => {
                                onChange(opt.value);
                                setIsOpen(false);
                            }}
                            className={`w-full text-left px-4 py-3 font-mono text-[11px] font-black uppercase border-b border-current last:border-b-0 flex justify-between items-center transition-colors ${opt.value === value
                                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                                : 'inverse-hover bg-transparent text-inherit'
                                }`}
                        >
                            <span className="truncate mr-2">{opt.label}</span>
                            {opt.value === value && <Icons.Check size={12} strokeWidth={4} className="shrink-0" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
