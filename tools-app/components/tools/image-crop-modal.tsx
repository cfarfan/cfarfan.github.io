import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, RotateCcw, Check, Crop } from 'lucide-react';
import { ASPECT_RATIO_VALUES, AspectPreset, CropRect } from '../../types/image-tools';
import { ActionButton } from '../ui/action-button';

interface ImageCropModalProps {
    imageUrl: string;
    fileName: string;
    initialCrop: CropRect | null;
    onApply: (crop: CropRect | null) => void;
    onClose: () => void;
}

type DragHandle = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };
const MIN_SIZE = 0.04;

const ASPECT_OPTIONS: { value: AspectPreset; label: string }[] = [
    { value: 'none', label: 'Free' },
    { value: '1:1', label: '1:1' },
    { value: '16:9', label: '16:9' },
    { value: '4:3', label: '4:3' },
    { value: '3:2', label: '3:2' },
    { value: '4:5', label: '4:5' },
    { value: '9:16', label: '9:16' },
];

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
    imageUrl,
    fileName,
    initialCrop,
    onApply,
    onClose,
}) => {
    const [crop, setCrop] = useState<CropRect>(initialCrop ?? { x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
    const [aspect, setAspect] = useState<AspectPreset>('none');
    const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
    const stageRef = useRef<HTMLDivElement>(null);

    const dragState = useRef<{
        handle: DragHandle;
        startX: number;
        startY: number;
        startCrop: CropRect;
        rectW: number;
        rectH: number;
    } | null>(null);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    const applyAspectRatio = useCallback(
        (preset: AspectPreset) => {
            setAspect(preset);
            if (preset === 'none' || !naturalSize.w || !naturalSize.h) return;

            const targetRatio = ASPECT_RATIO_VALUES[preset];
            const imgRatio = naturalSize.w / naturalSize.h;
            // Normalized crop ratio: (crop.width * imgW) / (crop.height * imgH) = targetRatio
            // => crop.width / crop.height = targetRatio / imgRatio
            const normRatio = targetRatio / imgRatio;

            setCrop((prev) => {
                const cx = prev.x + prev.width / 2;
                const cy = prev.y + prev.height / 2;
                let w = prev.width;
                let h = w / normRatio;

                if (h > 1) {
                    h = 1;
                    w = h * normRatio;
                }
                if (w > 1) {
                    w = 1;
                    h = w / normRatio;
                }

                const x = Math.max(0, Math.min(1 - w, cx - w / 2));
                const y = Math.max(0, Math.min(1 - h, cy - h / 2));
                return { x, y, width: w, height: h };
            });
        },
        [naturalSize.h, naturalSize.w]
    );

    const startDrag = (handle: DragHandle, e: React.PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const el = stageRef.current;
        if (!el) return;
        const bounds = el.getBoundingClientRect();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        dragState.current = {
            handle,
            startX: e.clientX,
            startY: e.clientY,
            startCrop: { ...crop },
            rectW: bounds.width,
            rectH: bounds.height,
        };
    };

    const onPointerMove = (e: React.PointerEvent) => {
        const drag = dragState.current;
        if (!drag || drag.rectW <= 0 || drag.rectH <= 0) return;

        const dx = (e.clientX - drag.startX) / drag.rectW;
        const dy = (e.clientY - drag.startY) / drag.rectH;
        const s = drag.startCrop;

        if (drag.handle === 'move') {
            const x = Math.max(0, Math.min(1 - s.width, s.x + dx));
            const y = Math.max(0, Math.min(1 - s.height, s.y + dy));
            setCrop({ ...s, x, y });
            return;
        }

        let left = s.x;
        let top = s.y;
        let right = s.x + s.width;
        let bottom = s.y + s.height;

        if (drag.handle.includes('w')) left = Math.max(0, Math.min(right - MIN_SIZE, s.x + dx));
        if (drag.handle.includes('e')) right = Math.min(1, Math.max(left + MIN_SIZE, s.x + s.width + dx));
        if (drag.handle.includes('n')) top = Math.max(0, Math.min(bottom - MIN_SIZE, s.y + dy));
        if (drag.handle.includes('s')) bottom = Math.min(1, Math.max(top + MIN_SIZE, s.y + s.height + dy));

        let width = right - left;
        let height = bottom - top;

        if (aspect !== 'none' && naturalSize.w > 0 && naturalSize.h > 0) {
            const normRatio = ASPECT_RATIO_VALUES[aspect] / (naturalSize.w / naturalSize.h);
            const isVerticalEdge = drag.handle === 'n' || drag.handle === 's';

            if (isVerticalEdge) {
                width = height * normRatio;
                if (left + width > 1) {
                    width = 1 - left;
                    height = width / normRatio;
                }
            } else {
                height = width / normRatio;
                if (drag.handle.includes('n')) {
                    top = bottom - height;
                    if (top < 0) {
                        top = 0;
                        height = bottom;
                        width = height * normRatio;
                        if (drag.handle.includes('w')) left = right - width;
                    }
                } else if (top + height > 1) {
                    height = 1 - top;
                    width = height * normRatio;
                    if (drag.handle.includes('w')) left = right - width;
                }
            }
        }

        left = Math.max(0, Math.min(1 - MIN_SIZE, left));
        top = Math.max(0, Math.min(1 - MIN_SIZE, top));
        width = Math.max(MIN_SIZE, Math.min(1 - left, width));
        height = Math.max(MIN_SIZE, Math.min(1 - top, height));

        setCrop({ x: left, y: top, width, height });
    };

    const endDrag = () => {
        dragState.current = null;
    };

    const pxX = Math.round(crop.x * naturalSize.w);
    const pxY = Math.round(crop.y * naturalSize.h);
    const pxW = Math.max(1, Math.round(crop.width * naturalSize.w));
    const pxH = Math.max(1, Math.round(crop.height * naturalSize.h));

    const handleHandles: { id: DragHandle; className: string }[] = [
        { id: 'nw', className: '-top-1.5 -left-1.5 cursor-nwse-resize' },
        { id: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
        { id: 'ne', className: '-top-1.5 -right-1.5 cursor-nesw-resize' },
        { id: 'e', className: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize' },
        { id: 'se', className: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
        { id: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
        { id: 'sw', className: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
        { id: 'w', className: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize' },
    ];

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
                        <Crop size={16} />
                        <span className="font-mono text-xs font-bold uppercase tracking-widest truncate">
                            Crop · {fileName}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-[var(--hero)] hover:text-[var(--hero-ink)] transition-colors"
                        aria-label="Close crop editor"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Aspect Ratio Toolbar */}
                <div
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b"
                    style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 18%, transparent)' }}
                >
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-widest opacity-60 mr-1">
                            Ratio:
                        </span>
                        {ASPECT_OPTIONS.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => applyAspectRatio(opt.value)}
                                className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-bold uppercase border transition-colors ${
                                    aspect === opt.value
                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                        : 'border-current/30 hover:border-current'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                    {naturalSize.w > 0 && (
                        <span className="font-mono text-[11px] opacity-80">
                            {pxW} × {pxH} px <span className="opacity-50">({pxX}, {pxY})</span>
                        </span>
                    )}
                </div>

                {/* Interactive Stage */}
                <div className="flex-1 min-h-[280px] p-5 flex items-center justify-center overflow-hidden bg-black/40 select-none">
                    <div
                        ref={stageRef}
                        className="relative inline-block max-w-full max-h-[56vh] touch-none"
                        onPointerMove={onPointerMove}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                    >
                        <img
                            src={imageUrl}
                            alt={fileName}
                            draggable={false}
                            onLoad={(e) => {
                                const img = e.currentTarget;
                                setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                            }}
                            className="block max-w-full max-h-[56vh] object-contain pointer-events-none"
                        />

                        {/* Shaded regions outside crop box */}
                        <div
                            className="absolute inset-x-0 top-0 bg-black/60 pointer-events-none"
                            style={{ height: `${crop.y * 100}%` }}
                        />
                        <div
                            className="absolute inset-x-0 bottom-0 bg-black/60 pointer-events-none"
                            style={{ height: `${(1 - crop.y - crop.height) * 100}%` }}
                        />
                        <div
                            className="absolute left-0 bg-black/60 pointer-events-none"
                            style={{
                                top: `${crop.y * 100}%`,
                                height: `${crop.height * 100}%`,
                                width: `${crop.x * 100}%`,
                            }}
                        />
                        <div
                            className="absolute right-0 bg-black/60 pointer-events-none"
                            style={{
                                top: `${crop.y * 100}%`,
                                height: `${crop.height * 100}%`,
                                width: `${(1 - crop.x - crop.width) * 100}%`,
                            }}
                        />

                        {/* Active Crop Box */}
                        <div
                            onPointerDown={(e) => startDrag('move', e)}
                            className="absolute border-2 cursor-move"
                            style={{
                                left: `${crop.x * 100}%`,
                                top: `${crop.y * 100}%`,
                                width: `${crop.width * 100}%`,
                                height: `${crop.height * 100}%`,
                                borderColor: 'var(--hero)',
                            }}
                        >
                            {/* Rule-of-thirds grid */}
                            <div className="absolute inset-0 pointer-events-none">
                                <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/35" />
                                <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/35" />
                                <div className="absolute top-1/3 left-0 right-0 h-px bg-white/35" />
                                <div className="absolute top-2/3 left-0 right-0 h-px bg-white/35" />
                            </div>

                            {/* 8 Resize Handles */}
                            {handleHandles.map((h) => (
                                <div
                                    key={h.id}
                                    onPointerDown={(e) => startDrag(h.id, e)}
                                    className={`absolute w-3.5 h-3.5 rounded-sm border border-[#141414] ${h.className}`}
                                    style={{ background: 'var(--hero)' }}
                                />
                            ))}
                        </div>
                    </div>
                </div>

                {/* Footer Actions */}
                <div
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t-2"
                    style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
                >
                    <div className="flex items-center gap-2">
                        <ActionButton
                            type="button"
                            variant="small"
                            onClick={() => {
                                setAspect('none');
                                setCrop(FULL_CROP);
                            }}
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <RotateCcw size={12} /> Full Frame
                            </span>
                        </ActionButton>
                        {initialCrop && (
                            <ActionButton
                                type="button"
                                variant="small"
                                onClick={() => onApply(null)}
                            >
                                Clear Crop
                            </ActionButton>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <ActionButton type="button" variant="small" onClick={onClose}>
                            Cancel
                        </ActionButton>
                        <ActionButton
                            type="button"
                            variant="small"
                            onClick={() => {
                                const isFull =
                                    crop.x <= 0.002 &&
                                    crop.y <= 0.002 &&
                                    crop.width >= 0.996 &&
                                    crop.height >= 0.996;
                                onApply(isFull ? null : crop);
                            }}
                            className="!bg-[var(--hero)] !text-[var(--hero-ink)]"
                        >
                            <span className="inline-flex items-center gap-1.5">
                                <Check size={12} /> Apply Crop
                            </span>
                        </ActionButton>
                    </div>
                </div>
            </div>
        </div>
    );
};
