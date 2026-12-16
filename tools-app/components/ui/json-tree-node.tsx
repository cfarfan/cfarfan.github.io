import React, { useState } from 'react';

export const JsonTreeNode: React.FC<{ data: any; name: string; depth?: number }> = ({ data, name, depth = 0 }) => {
    const [isOpen, setIsOpen] = useState(depth < 2);
    const isObject = data !== null && typeof data === 'object';
    const isArray = Array.isArray(data);

    return (
        <div className="ml-4 font-mono text-[11px]">
            <div
                className={`flex items-center gap-2 py-1 cursor-pointer transition-colors px-2 group/node`}
                style={{ color: 'var(--text-primary)' }}
                onClick={() => isObject && setIsOpen(!isOpen)}
            >
                <span className={`w-4 h-4 flex items-center justify-center border border-current transition-all ${isObject ? 'opacity-100' : 'opacity-0'}`}>
                    {isOpen ? '−' : '+'}
                </span>

                <span className="font-black uppercase">
                    {name}:
                </span>

                {isObject ? (
                    <span className="opacity-40 text-[9px]">
                        {isArray ? `ARRAY[${data.length}]` : 'OBJECT'}
                    </span>
                ) : (
                    <span className="opacity-80 break-all">
                        {typeof data === 'string' ? `"${data}"` : String(data)}
                    </span>
                )}
            </div>

            {isObject && isOpen && (
                <div className="border-l border-current ml-[7px] pl-2 mt-1 mb-2">
                    {Object.entries(data).map(([key, value]) => (
                        <JsonTreeNode key={key} name={key} data={value} depth={depth + 1} />
                    ))}
                    {Object.keys(data).length === 0 && (
                        <div className="ml-8 opacity-20 italic">EMPTY</div>
                    )}
                </div>
            )}
        </div>
    );
};
