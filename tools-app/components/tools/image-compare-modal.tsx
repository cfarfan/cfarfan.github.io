import React, { useState, useEffect } from 'react';
import { X, Download, Columns2 } from 'lucide-react';
import { ActionButton } from '../ui/action-button';

interface ImageCompareModalProps {
    originalUrl: string;
    processedUrl: string;
    fileName: string;
    originalSize: number;
    newSize: number;
    savedPercentage: number;
    originalWidth: number;
    originalHeight: number;
    width: number;
    height: number;
    onDownload: () => void;
    onClose: () => void;
}

const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const ImageCompareModal: React.FC<ImageCompareModalProps> = ({
    originalUrl,
    processedUrl,
    fileName,
    originalSize,
    newSize,
    savedPercentage,
    originalWidth,
    originalHeight,
    width,
    height,
    onDownload,
    onClose,
}) => {
    const [split, setSplit] = useState(50);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const sameAspect =
        originalWidth > 0 &&
        originalHeight > 0 &&
        width > 0 &&
        height > 0 &&
        Math.abs(originalWidth / originalHeight - width / height) < 0.03;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="w-full max-w-4xl rounded-2xl border-2 overflow-hidden flex flex-col max-h-[92vh]"
                style={{
                    background: 'var(--deep)',
                    color: 'var(--deep-ink)',
                    borderColor: 'var(--deep-ink)',
                    boxShadow: '8px 8px 0 var(--hero)',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div
                    className="flex items-center justify-between px-5 py-3.5 border-b-2"
                    style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Columns2 size={16} />
                        <span className="font-mono text-xs font-bold uppercase tracking-widest truncate">
                            Compare · {fileName}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-[var(--hero)] hover:text-[var(--hero-ink)] transition-colors"
                        aria-label="Close comparison"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Comparison Area */}
                <div className="flex-1 p-5 flex flex-col items-center justify-center gap-4 overflow-auto bg-black/40">
                    {sameAspect ? (
                        <>
                            <div
                                className="relative inline-block max-w-full max-h-[55vh] overflow-hidden rounded-lg border border-white/20 select-none"
                                style={{
                                    backgroundImage:
                                        'repeating-conic-gradient(#26262a 0% 25%, #18181b 0% 50%)',
                                    backgroundSize: '16px 16px',
                                }}
                            >
                                {/* Processed image (right side / base) */}
                                <img
                                    src={processedUrl}
                                    alt={`Processed ${fileName}`}
                                    className="block max-w-full max-h-[55vh] object-contain"
                                    draggable={false}
                                />
                                {/* Original image clipped to left side */}
                                <img
                                    src={originalUrl}
                                    alt={`Original ${fileName}`}
                                    className="absolute inset-0 w-full h-full object-contain"
                                    style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                                    draggable={false}
                                />
                                {/* Divider line */}
                                <div
                                    className="absolute top-0 bottom-0 w-0.5 pointer-events-none"
                                    style={{ left: `${split}%`, background: 'var(--hero)' }}
                                />
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white font-mono text-[10px] uppercase">
                                    Original
                                </span>
                                <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 text-white font-mono text-[10px] uppercase">
                                    Processed
                                </span>
                            </div>

                            <div className="w-full max-w-md flex items-center gap-3">
                                <span className="font-mono text-[10px] uppercase opacity-60">Original</span>
                                <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={split}
                                    onChange={(e) => setSplit(Number(e.target.value))}
                                    className="flex-1 accent-[var(--hero)]"
                                />
                                <span className="font-mono text-[10px] uppercase opacity-60">Processed</span>
                            </div>
                        </>
                    ) : (
                        /* Side-by-side when dimensions/aspect ratio changed (e.g. after crop or rotation) */
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                            <div className="flex flex-col items-center gap-2">
                                <span className="font-mono text-[10px] uppercase tracking-widest opacity-70">
                                    Original ({originalWidth > 0 ? `${originalWidth}×${originalHeight}` : 'Vector'})
                                </span>
                                <div
                                    className="w-full h-[45vh] flex items-center justify-center rounded-lg border border-white/20 p-2 overflow-hidden"
                                    style={{
                                        backgroundImage:
                                            'repeating-conic-gradient(#26262a 0% 25%, #18181b 0% 50%)',
                                        backgroundSize: '16px 16px',
                                    }}
                                >
                                    <img
                                        src={originalUrl}
                                        alt={`Original ${fileName}`}
                                        className="max-w-full max-h-full object-contain"
                                    />
                                </div>
                            </div>
                            <div className="flex flex-col items-center gap-2">
                                <span className="font-mono text-[10px] uppercase tracking-widest opacity-70">
                                    Processed ({width > 0 ? `${width}×${height}` : 'Vector'})
                                </span>
                                <div
                                    className="w-full h-[45vh] flex items-center justify-center rounded-lg border border-white/20 p-2 overflow-hidden"
                                    style={{
                                        backgroundImage:
                                            'repeating-conic-gradient(#26262a 0% 25%, #18181b 0% 50%)',
                                        backgroundSize: '16px 16px',
                                    }}
                                >
                                    <img
                                        src={processedUrl}
                                        alt={`Processed ${fileName}`}
                                        className="max-w-full max-h-full object-contain"
                                    />
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Metadata & Actions */}
                <div
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t-2"
                    style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
                >
                    <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
                        <span>
                            {formatBytes(originalSize)} → <strong>{formatBytes(newSize)}</strong>
                        </span>
                        <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                                savedPercentage >= 0
                                    ? 'bg-emerald-500/20 text-emerald-400'
                                    : 'bg-amber-500/20 text-amber-300'
                            }`}
                        >
                            {savedPercentage >= 0 ? '-' : '+'}
                            {Math.abs(savedPercentage).toFixed(1)}%
                        </span>
                        {originalWidth > 0 && width > 0 && (
                            <span className="opacity-70">
                                {originalWidth}×{originalHeight} → {width}×{height}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <ActionButton type="button" variant="small" onClick={onClose}>
                            Close
                        </ActionButton>
                        <ActionButton
                            type="button"
                            variant="small"
                            onClick={onDownload}
                            className="!bg-[var(--hero)] !text-[var(--hero-ink)]"
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <Download size={12} /> Download
                            </span>
                        </ActionButton>
                    </div>
                </div>
            </div>
        </div>
    );
};
