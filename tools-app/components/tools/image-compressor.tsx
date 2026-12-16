import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import * as comlink from 'comlink';
import {
    Crop,
    Sliders,
    Maximize2,
    RotateCw,
    Sparkles,
    Upload,
    Download,
    Trash2,
    Columns2,
    FlipHorizontal2,
    FlipVertical2,
    RotateCcw,
    RefreshCw,
} from 'lucide-react';
import { Tool } from '../../types';
import {
    AspectPreset,
    CompressionResult,
    CropRect,
    DEFAULT_IMAGE_OPTIONS,
    ImageProcessingOptions,
    OutputFormat,
    ResizeMode,
    RotationAngle,
} from '../../types/image-tools';
import { ToolLayout } from '../ui/tool-layout';
import { ActionButton } from '../ui/action-button';
import { ImageCropModal } from './image-crop-modal';
import { ImageCompareModal } from './image-compare-modal';
import type { CompressionWorkerType } from '../../workers/compression-worker';
import CompressionWorker from '../../workers/compression-worker?worker';

interface ImageCompressorProps {
    tool: Tool;
    onBack: () => void;
}

type ToolTab = 'compress' | 'crop' | 'resize' | 'transform' | 'filters';

interface QueueItem {
    id: string;
    file: File;
    originalUrl: string;
    customCrop: CropRect | null;
    result: CompressionResult | null;
    processedUrl: string | null;
    status: 'idle' | 'processing' | 'done' | 'error';
    error?: string;
}

const formatBytes = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const mimeToShortLabel = (mime: string): string => {
    switch (mime) {
        case 'image/jpeg':
        case 'image/jpg':
            return 'JPG';
        case 'image/png':
            return 'PNG';
        case 'image/webp':
            return 'WEBP';
        case 'image/svg+xml':
            return 'SVG';
        case 'image/gif':
            return 'GIF';
        default:
            return mime.replace('image/', '').toUpperCase();
    }
};

const FORMAT_OPTIONS: { value: OutputFormat; label: string }[] = [
    { value: 'original', label: 'Keep Original' },
    { value: 'image/webp', label: 'WebP' },
    { value: 'image/jpeg', label: 'JPEG' },
    { value: 'image/png', label: 'PNG' },
];

const ASPECT_PRESETS: { value: AspectPreset; label: string }[] = [
    { value: 'none', label: 'None' },
    { value: '1:1', label: '1:1 Square' },
    { value: '16:9', label: '16:9 Wide' },
    { value: '4:3', label: '4:3 Classic' },
    { value: '3:2', label: '3:2 Photo' },
    { value: '4:5', label: '4:5 Portrait' },
    { value: '9:16', label: '9:16 Story' },
];

const RESIZE_MODES: { value: ResizeMode; label: string }[] = [
    { value: 'none', label: 'Off' },
    { value: 'fit', label: 'Fit Max' },
    { value: 'fill', label: 'Fill / Cover' },
    { value: 'exact', label: 'Exact' },
    { value: 'percent', label: 'Scale %' },
];

const QUICK_WIDTHS = [1920, 1280, 1080, 800, 512];
const ROTATION_ANGLES: RotationAngle[] = [0, 90, 180, 270];

export const ImageCompressor: React.FC<ImageCompressorProps> = ({ tool, onBack }) => {
    const [items, setItems] = useState<QueueItem[]>([]);
    const [options, setOptions] = useState<ImageProcessingOptions>(DEFAULT_IMAGE_OPTIONS);
    const [activeTab, setActiveTab] = useState<ToolTab>('compress');
    const [processing, setProcessing] = useState(false);
    const [progressText, setProgressText] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [hasPendingChanges, setHasPendingChanges] = useState(false);

    const [croppingItemId, setCroppingItemId] = useState<string | null>(null);
    const [comparingItemId, setComparingItemId] = useState<string | null>(null);

    const workerRef = useRef<comlink.Remote<CompressionWorkerType> | null>(null);
    const itemsRef = useRef<QueueItem[]>([]);
    itemsRef.current = items;

    useEffect(() => {
        const worker = new CompressionWorker();
        workerRef.current = comlink.wrap<CompressionWorkerType>(worker);

        return () => {
            worker.terminate();
            itemsRef.current.forEach((item) => {
                URL.revokeObjectURL(item.originalUrl);
                if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
            });
        };
    }, []);

    const updateOption = useCallback(
        <K extends keyof ImageProcessingOptions>(key: K, value: ImageProcessingOptions[K]) => {
            setOptions((prev) => ({ ...prev, [key]: value }));
            if (itemsRef.current.length > 0) {
                setHasPendingChanges(true);
            }
        },
        []
    );

    const processBatch = useCallback(
        async (targetItems: QueueItem[], opts: ImageProcessingOptions) => {
            if (!workerRef.current || targetItems.length === 0) return;
            setProcessing(true);
            setError(null);

            const errors: string[] = [];
            for (let i = 0; i < targetItems.length; i++) {
                const item = targetItems[i];
                setProgressText(`Processing ${i + 1} / ${targetItems.length}: ${item.file.name}`);

                setItems((prev) =>
                    prev.map((it) => (it.id === item.id ? { ...it, status: 'processing', error: undefined } : it))
                );

                try {
                    const effectiveOpts: ImageProcessingOptions = {
                        ...opts,
                        crop: item.customCrop,
                    };
                    const res = await workerRef.current.processImage(item.file, effectiveOpts);
                    const nextUrl = URL.createObjectURL(res.blob);

                    setItems((prev) =>
                        prev.map((it) => {
                            if (it.id !== item.id) return it;
                            if (it.processedUrl) URL.revokeObjectURL(it.processedUrl);
                            return {
                                ...it,
                                result: res,
                                processedUrl: nextUrl,
                                status: 'done',
                                error: undefined,
                            };
                        })
                    );
                } catch (err: any) {
                    const msg = err?.message || 'Processing failed';
                    errors.push(`${item.file.name}: ${msg}`);
                    setItems((prev) =>
                        prev.map((it) =>
                            it.id === item.id ? { ...it, status: 'error', error: msg } : it
                        )
                    );
                }
            }

            if (errors.length > 0) setError(errors.join(' | '));
            setProgressText(null);
            setProcessing(false);
        },
        []
    );

    const handleFilesAdded = useCallback(
        async (fileList: FileList | File[]) => {
            const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
            if (incoming.length === 0) {
                setError('No supported image files found.');
                return;
            }

            const newItems: QueueItem[] = incoming.map((file) => ({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
                file,
                originalUrl: URL.createObjectURL(file),
                customCrop: null,
                result: null,
                processedUrl: null,
                status: 'idle',
            }));

            setItems((prev) => [...newItems, ...prev]);
            await processBatch(newItems, options);
        },
        [options, processBatch]
    );

    const handleReprocessAll = async () => {
        if (items.length === 0 || processing) return;
        setHasPendingChanges(false);
        await processBatch(items, options);
    };

    const handleApplyCustomCrop = async (itemId: string, crop: CropRect | null) => {
        setCroppingItemId(null);
        const target = itemsRef.current.find((it) => it.id === itemId);
        if (!target) return;

        const updated: QueueItem = { ...target, customCrop: crop };
        setItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
        await processBatch([updated], options);
    };

    const handleRemoveItem = (itemId: string) => {
        setItems((prev) => {
            const target = prev.find((it) => it.id === itemId);
            if (target) {
                URL.revokeObjectURL(target.originalUrl);
                if (target.processedUrl) URL.revokeObjectURL(target.processedUrl);
            }
            return prev.filter((it) => it.id !== itemId);
        });
    };

    const handleClearAll = () => {
        items.forEach((item) => {
            URL.revokeObjectURL(item.originalUrl);
            if (item.processedUrl) URL.revokeObjectURL(item.processedUrl);
        });
        setItems([]);
        setError(null);
        setHasPendingChanges(false);
    };

    const handleResetOptions = () => {
        setOptions(DEFAULT_IMAGE_OPTIONS);
        if (items.length > 0) setHasPendingChanges(true);
    };

    const downloadItem = (item: QueueItem) => {
        if (!item.processedUrl || !item.result) return;
        const a = document.createElement('a');
        a.href = item.processedUrl;
        a.download = item.result.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    const handleDownloadAll = () => {
        const doneItems = items.filter((it) => it.status === 'done' && it.processedUrl && it.result);
        doneItems.forEach((item, index) => {
            setTimeout(() => downloadItem(item), index * 120);
        });
    };

    // Active indicators per tab
    const isCompressCustom = options.format !== 'original' || options.quality !== 80;
    const isCropActive = options.bulkAspectRatio !== 'none';
    const isResizeActive = options.resizeMode !== 'none';
    const isTransformActive = options.rotate !== 0 || options.flipHorizontal || options.flipVertical;
    const isFiltersActive =
        options.grayscale ||
        options.sepia ||
        options.invert ||
        options.brightness !== 100 ||
        options.contrast !== 100 ||
        options.saturation !== 100;

    // Active pipeline badges
    const activeBadges = useMemo(() => {
        const badges: string[] = [];
        badges.push(`Q:${options.quality}%`);
        if (options.format !== 'original') badges.push(`→ ${mimeToShortLabel(options.format)}`);
        if (options.bulkAspectRatio !== 'none') badges.push(`CROP ${options.bulkAspectRatio}`);
        if (options.resizeMode === 'percent') badges.push(`SCALE ${options.resizePercent}%`);
        else if (options.resizeMode !== 'none' && (options.resizeWidth || options.resizeHeight)) {
            badges.push(
                `${options.resizeMode.toUpperCase()} ${options.resizeWidth || 'auto'}×${options.resizeHeight || 'auto'}`
            );
        }
        if (options.rotate !== 0) badges.push(`ROT ${options.rotate}°`);
        if (options.flipHorizontal) badges.push('FLIP H');
        if (options.flipVertical) badges.push('FLIP V');
        if (options.grayscale) badges.push('GRAY');
        if (options.sepia) badges.push('SEPIA');
        if (options.invert) badges.push('INVERT');
        if (options.brightness !== 100) badges.push(`BRI ${options.brightness}%`);
        if (options.contrast !== 100) badges.push(`CON ${options.contrast}%`);
        if (options.saturation !== 100) badges.push(`SAT ${options.saturation}%`);
        return badges;
    }, [options]);

    // Aggregate batch stats
    const batchStats = useMemo(() => {
        const done = items.filter((it) => it.result);
        const orig = done.reduce((acc, it) => acc + (it.result?.originalSize || 0), 0);
        const next = done.reduce((acc, it) => acc + (it.result?.newSize || 0), 0);
        const pct = orig > 0 ? ((orig - next) / orig) * 100 : 0;
        return { count: done.length, orig, next, pct };
    }, [items]);

    const croppingItem = croppingItemId ? items.find((it) => it.id === croppingItemId) || null : null;
    const comparingItem = comparingItemId ? items.find((it) => it.id === comparingItemId) || null : null;

    const tabs: { id: ToolTab; label: string; icon: React.ReactNode; active: boolean }[] = [
        { id: 'compress', label: 'Format', icon: <Sliders size={13} />, active: isCompressCustom },
        { id: 'crop', label: 'Crop', icon: <Crop size={13} />, active: isCropActive },
        { id: 'resize', label: 'Resize', icon: <Maximize2 size={13} />, active: isResizeActive },
        { id: 'transform', label: 'Transform', icon: <RotateCw size={13} />, active: isTransformActive },
        { id: 'filters', label: 'Filters', icon: <Sparkles size={13} />, active: isFiltersActive },
    ];

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input
                title="IMAGE_PIPELINE"
                error={error}
                actions={
                    <ActionButton variant="small" type="button" onClick={handleResetOptions}>
                        <span className="inline-flex items-center gap-1">
                            <RotateCcw size={11} /> Reset
                        </span>
                    </ActionButton>
                }
            >
                <div className="space-y-5">
                    {/* Drag & Drop Upload Zone */}
                    <label
                        htmlFor="image-upload"
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                void handleFilesAdded(e.dataTransfer.files);
                            }
                        }}
                        className={`border-2 border-dashed rounded-2xl p-7 flex flex-col items-center justify-center cursor-pointer transition-all ${
                            isDragging
                                ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)] scale-[1.01]'
                                : 'border-current/60 hover:bg-[var(--hero)] hover:text-[var(--hero-ink)] hover:border-[var(--hero)]'
                        }`}
                    >
                        <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/svg+xml,image/gif,image/bmp,image/avif"
                            multiple
                            className="hidden"
                            id="image-upload"
                            onChange={(e) => {
                                const files = e.target.files;
                                if (!files || files.length === 0) return;
                                void handleFilesAdded(files);
                                e.target.value = '';
                            }}
                        />
                        <Upload size={22} className="mb-2 opacity-80" />
                        <span className="font-black text-xs tracking-widest uppercase text-center">
                            {isDragging ? 'Drop_Images_Here' : 'Drop_or_Select_Bulk_Images'}
                        </span>
                        <span className="font-mono text-[10px] opacity-65 mt-1 text-center">
                            JPEG · PNG · WebP · GIF · SVG · Local-Only WASM
                        </span>
                    </label>

                    {/* Action Pipeline Tabs */}
                    <div
                        className="grid grid-cols-5 gap-1 p-1 rounded-xl border"
                        style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
                    >
                        {tabs.map((t) => {
                            const selected = activeTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setActiveTab(t.id)}
                                    className={`relative flex flex-col sm:flex-row items-center justify-center gap-1 py-2 px-1.5 rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider transition-colors ${
                                        selected
                                            ? 'bg-[var(--hero)] text-[var(--hero-ink)]'
                                            : 'hover:bg-white/10 opacity-80 hover:opacity-100'
                                    }`}
                                >
                                    {t.icon}
                                    <span>{t.label}</span>
                                    {t.active && !selected && (
                                        <span
                                            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                                            style={{ background: 'var(--hero)' }}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Active Tab Controls */}
                    <div
                        className="rounded-xl border p-4 space-y-4"
                        style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 22%, transparent)' }}
                    >
                        {activeTab === 'compress' && (
                            <>
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <label className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-80">
                                            Compression Quality
                                        </label>
                                        <span className="font-mono text-xs font-black">
                                            {options.quality}%
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min="10"
                                        max="100"
                                        value={options.quality}
                                        onChange={(e) => updateOption('quality', Number(e.target.value))}
                                        className="w-full accent-[var(--hero)]"
                                    />
                                    <div className="flex justify-between font-mono text-[10px] opacity-50">
                                        <span>Smallest (10%)</span>
                                        <span>Balanced (80%)</span>
                                        <span>Max (100%)</span>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-80 block">
                                        Output Format
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {FORMAT_OPTIONS.map((fmt) => (
                                            <button
                                                key={fmt.value}
                                                type="button"
                                                onClick={() => updateOption('format', fmt.value)}
                                                className={`py-2 px-2.5 rounded-lg border font-mono text-[11px] font-bold uppercase transition-colors ${
                                                    options.format === fmt.value
                                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                        : 'border-current/25 hover:border-current'
                                                }`}
                                            >
                                                {fmt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {options.format === 'image/jpeg' && (
                                    <div className="flex items-center justify-between gap-3 pt-1">
                                        <label className="font-mono text-[11px] uppercase tracking-wider opacity-80">
                                            Alpha Fill Background (JPEG)
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="color"
                                                value={options.backgroundColor}
                                                onChange={(e) => updateOption('backgroundColor', e.target.value)}
                                                className="w-8 h-7 rounded border border-current/40 bg-transparent cursor-pointer"
                                            />
                                            <span className="font-mono text-xs uppercase opacity-75">
                                                {options.backgroundColor}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}

                        {activeTab === 'crop' && (
                            <>
                                <div className="space-y-2">
                                    <label className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-80 block">
                                        Bulk Center-Crop Ratio
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {ASPECT_PRESETS.map((preset) => (
                                            <button
                                                key={preset.value}
                                                type="button"
                                                onClick={() => updateOption('bulkAspectRatio', preset.value)}
                                                className={`py-2 px-2 rounded-lg border font-mono text-[11px] font-bold uppercase transition-colors ${
                                                    options.bulkAspectRatio === preset.value
                                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                        : 'border-current/25 hover:border-current'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <p className="font-mono text-[11px] opacity-65 leading-relaxed">
                                    Tip: Use the <strong>Crop</strong> button on any uploaded image in the output
                                    queue to open the interactive visual crop editor and set a custom region for
                                    that specific image.
                                </p>
                            </>
                        )}

                        {activeTab === 'resize' && (
                            <>
                                <div className="space-y-2">
                                    <label className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-80 block">
                                        Resize Mode
                                    </label>
                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                                        {RESIZE_MODES.map((m) => (
                                            <button
                                                key={m.value}
                                                type="button"
                                                onClick={() => updateOption('resizeMode', m.value)}
                                                className={`py-2 px-1.5 rounded-lg border font-mono text-[10px] font-bold uppercase transition-colors ${
                                                    options.resizeMode === m.value
                                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                        : 'border-current/25 hover:border-current'
                                                }`}
                                            >
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {options.resizeMode === 'percent' && (
                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                            <label className="font-mono text-[11px] uppercase tracking-wider opacity-80">
                                                Scale Percentage
                                            </label>
                                            <span className="font-mono text-xs font-black">
                                                {options.resizePercent}%
                                            </span>
                                        </div>
                                        <input
                                            type="range"
                                            min="10"
                                            max="200"
                                            step="5"
                                            value={options.resizePercent}
                                            onChange={(e) =>
                                                updateOption('resizePercent', Number(e.target.value))
                                            }
                                            className="w-full accent-[var(--hero)]"
                                        />
                                    </div>
                                )}

                                {options.resizeMode !== 'none' && options.resizeMode !== 'percent' && (
                                    <>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label className="font-mono text-[10px] uppercase tracking-widest opacity-70 block">
                                                    Width (px)
                                                </label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={10000}
                                                    placeholder="Auto"
                                                    value={options.resizeWidth}
                                                    onChange={(e) =>
                                                        updateOption(
                                                            'resizeWidth',
                                                            e.target.value ? Number(e.target.value) : ''
                                                        )
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-current/30 bg-transparent font-mono text-xs"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="font-mono text-[10px] uppercase tracking-widest opacity-70 block">
                                                    Height (px)
                                                </label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={10000}
                                                    placeholder="Auto"
                                                    value={options.resizeHeight}
                                                    onChange={(e) =>
                                                        updateOption(
                                                            'resizeHeight',
                                                            e.target.value ? Number(e.target.value) : ''
                                                        )
                                                    }
                                                    className="w-full px-3 py-2 rounded-lg border border-current/30 bg-transparent font-mono text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-mono text-[10px] uppercase opacity-60 mr-1">
                                                Presets:
                                            </span>
                                            {QUICK_WIDTHS.map((w) => (
                                                <button
                                                    key={w}
                                                    type="button"
                                                    onClick={() => {
                                                        updateOption('resizeWidth', w);
                                                        if (options.resizeMode === 'fit') {
                                                            updateOption('resizeHeight', '');
                                                        }
                                                    }}
                                                    className="px-2 py-1 rounded border border-current/25 hover:border-current font-mono text-[10px] font-bold"
                                                >
                                                    {w}px
                                                </button>
                                            ))}
                                        </div>

                                        <label className="flex items-center gap-2 cursor-pointer select-none pt-1">
                                            <input
                                                type="checkbox"
                                                checked={options.preventUpscale}
                                                onChange={(e) =>
                                                    updateOption('preventUpscale', e.target.checked)
                                                }
                                                className="accent-[var(--hero)]"
                                            />
                                            <span className="font-mono text-[11px] opacity-80">
                                                Do not upscale smaller images
                                            </span>
                                        </label>
                                    </>
                                )}
                            </>
                        )}

                        {activeTab === 'transform' && (
                            <>
                                <div className="space-y-2">
                                    <label className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-80 block">
                                        Rotate Clockwise
                                    </label>
                                    <div className="grid grid-cols-4 gap-2">
                                        {ROTATION_ANGLES.map((deg) => (
                                            <button
                                                key={deg}
                                                type="button"
                                                onClick={() => updateOption('rotate', deg)}
                                                className={`py-2 rounded-lg border font-mono text-xs font-bold transition-colors ${
                                                    options.rotate === deg
                                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                        : 'border-current/25 hover:border-current'
                                                }`}
                                            >
                                                {deg}°
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="font-mono text-[11px] font-bold uppercase tracking-widest opacity-80 block">
                                        Flip / Mirror
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateOption('flipHorizontal', !options.flipHorizontal)
                                            }
                                            className={`py-2.5 px-3 rounded-lg border font-mono text-[11px] font-bold uppercase inline-flex items-center justify-center gap-2 transition-colors ${
                                                options.flipHorizontal
                                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                    : 'border-current/25 hover:border-current'
                                            }`}
                                        >
                                            <FlipHorizontal2 size={14} /> Horizontal
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateOption('flipVertical', !options.flipVertical)
                                            }
                                            className={`py-2.5 px-3 rounded-lg border font-mono text-[11px] font-bold uppercase inline-flex items-center justify-center gap-2 transition-colors ${
                                                options.flipVertical
                                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                    : 'border-current/25 hover:border-current'
                                            }`}
                                        >
                                            <FlipVertical2 size={14} /> Vertical
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}

                        {activeTab === 'filters' && (
                            <>
                                <div className="grid grid-cols-3 gap-2">
                                    {(
                                        [
                                            { key: 'grayscale', label: 'Grayscale' },
                                            { key: 'sepia', label: 'Sepia' },
                                            { key: 'invert', label: 'Invert' },
                                        ] as const
                                    ).map((f) => (
                                        <button
                                            key={f.key}
                                            type="button"
                                            onClick={() => updateOption(f.key, !options[f.key])}
                                            className={`py-2 rounded-lg border font-mono text-[11px] font-bold uppercase transition-colors ${
                                                options[f.key]
                                                    ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)]'
                                                    : 'border-current/25 hover:border-current'
                                            }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                {(
                                    [
                                        { key: 'brightness', label: 'Brightness' },
                                        { key: 'contrast', label: 'Contrast' },
                                        { key: 'saturation', label: 'Saturation' },
                                    ] as const
                                ).map((slider) => (
                                    <div key={slider.key} className="space-y-1">
                                        <div className="flex justify-between font-mono text-[11px]">
                                            <span className="uppercase tracking-wider opacity-80">
                                                {slider.label}
                                            </span>
                                            <span className="font-bold">{options[slider.key]}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="0"
                                            max="200"
                                            value={options[slider.key]}
                                            onChange={(e) =>
                                                updateOption(slider.key, Number(e.target.value))
                                            }
                                            className="w-full accent-[var(--hero)]"
                                        />
                                    </div>
                                ))}

                                {isFiltersActive && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setOptions((prev) => ({
                                                ...prev,
                                                grayscale: false,
                                                sepia: false,
                                                invert: false,
                                                brightness: 100,
                                                contrast: 100,
                                                saturation: 100,
                                            }));
                                            if (items.length > 0) setHasPendingChanges(true);
                                        }}
                                        className="font-mono text-[10px] uppercase underline opacity-75 hover:opacity-100"
                                    >
                                        Reset filter adjustments
                                    </button>
                                )}
                            </>
                        )}
                    </div>

                    {/* Active Pipeline Summary + Apply Button */}
                    <div className="space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                            {activeBadges.map((badge) => (
                                <span
                                    key={badge}
                                    className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase border border-current/25 opacity-80"
                                >
                                    {badge}
                                </span>
                            ))}
                        </div>

                        {items.length > 0 && (
                            <button
                                type="button"
                                disabled={processing}
                                onClick={handleReprocessAll}
                                className={`w-full py-2.5 px-4 rounded-xl border-2 font-mono text-xs font-black uppercase tracking-widest inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                                    hasPendingChanges
                                        ? 'bg-[var(--hero)] text-[var(--hero-ink)] border-[var(--hero)] shadow-[4px_4px_0_var(--deep-ink)]'
                                        : 'border-current/40 hover:border-current'
                                }`}
                            >
                                <RefreshCw size={14} className={processing ? 'animate-spin' : ''} />
                                {processing
                                    ? 'Processing Queue...'
                                    : hasPendingChanges
                                    ? `Apply Changes to ${items.length} Image${items.length > 1 ? 's' : ''}`
                                    : `Re-run Pipeline (${items.length})`}
                            </button>
                        )}

                        {progressText && (
                            <div className="font-mono text-[10px] uppercase tracking-wider opacity-75 animate-pulse truncate">
                                {progressText}
                            </div>
                        )}
                    </div>
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                title={`OUTPUT_QUEUE${items.length > 0 ? ` (${items.length})` : ''}`}
                isEmpty={items.length === 0}
                actions={
                    items.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                            <ActionButton variant="small" type="button" onClick={handleClearAll}>
                                CLEAR
                            </ActionButton>
                            <ActionButton
                                variant="small"
                                type="button"
                                disabled={processing || batchStats.count === 0}
                                onClick={handleDownloadAll}
                                className="!bg-[var(--hero)] !text-[var(--hero-ink)]"
                            >
                                DOWNLOAD ALL
                            </ActionButton>
                        </div>
                    ) : undefined
                }
            >
                <div className="space-y-4">
                    {/* Batch Summary Bar */}
                    {batchStats.count > 0 && (
                        <div
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border font-mono text-[11px]"
                            style={{ borderColor: 'color-mix(in srgb, var(--deep-ink) 25%, transparent)' }}
                        >
                            <span>
                                Total: {formatBytes(batchStats.orig)} →{' '}
                                <strong>{formatBytes(batchStats.next)}</strong>
                            </span>
                            <span
                                className={`px-2 py-0.5 rounded font-bold ${
                                    batchStats.pct >= 0
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'bg-amber-500/20 text-amber-300'
                                }`}
                            >
                                {batchStats.pct >= 0 ? '-' : '+'}
                                {Math.abs(batchStats.pct).toFixed(1)}%
                            </span>
                        </div>
                    )}

                    {/* Queue Item Cards */}
                    <div className="space-y-3">
                        {items.map((item) => {
                            const res = item.result;
                            const isRaster = item.file.type !== 'image/svg+xml';
                            const previewSrc = item.processedUrl || item.originalUrl;

                            return (
                                <div
                                    key={item.id}
                                    className="rounded-xl border p-3 flex flex-col gap-3 transition-colors"
                                    style={{
                                        borderColor:
                                            'color-mix(in srgb, var(--deep-ink) 25%, transparent)',
                                    }}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        {/* Thumbnail with checkerboard for alpha */}
                                        <div
                                            className="w-16 h-16 rounded-lg border border-current/30 flex-shrink-0 flex items-center justify-center p-1 overflow-hidden cursor-pointer"
                                            style={{
                                                backgroundImage:
                                                    'repeating-conic-gradient(#26262a 0% 25%, #18181b 0% 50%)',
                                                backgroundSize: '10px 10px',
                                            }}
                                            title="Click to compare before & after"
                                            onClick={() => {
                                                if (item.processedUrl && res) {
                                                    setComparingItemId(item.id);
                                                }
                                            }}
                                        >
                                            <img
                                                src={previewSrc}
                                                alt={res?.name || item.file.name}
                                                className="max-w-full max-h-full object-contain"
                                            />
                                        </div>

                                        {/* Info */}
                                        <div className="flex flex-col gap-1 flex-1 min-w-0">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="font-mono text-xs font-bold truncate">
                                                    {res?.name || item.file.name}
                                                </span>
                                                {res && (
                                                    <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[9px] font-bold uppercase flex-shrink-0">
                                                        {mimeToShortLabel(res.outputMimeType)}
                                                    </span>
                                                )}
                                                {item.customCrop && (
                                                    <span
                                                        className="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold uppercase flex-shrink-0"
                                                        style={{
                                                            background: 'var(--hero)',
                                                            color: 'var(--hero-ink)',
                                                        }}
                                                    >
                                                        Cropped
                                                    </span>
                                                )}
                                            </div>

                                            {item.status === 'processing' && (
                                                <span className="font-mono text-[10px] opacity-70 animate-pulse">
                                                    Processing...
                                                </span>
                                            )}

                                            {item.status === 'error' && (
                                                <span className="font-mono text-[10px] text-amber-400">
                                                    {item.error}
                                                </span>
                                            )}

                                            {res && item.status === 'done' && (
                                                <>
                                                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                                                        <span className="opacity-75">
                                                            {formatBytes(res.originalSize)} →{' '}
                                                            <strong>{formatBytes(res.newSize)}</strong>
                                                        </span>
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                                res.savedPercentage >= 0
                                                                    ? 'bg-emerald-500/20 text-emerald-400'
                                                                    : 'bg-amber-500/20 text-amber-300'
                                                            }`}
                                                        >
                                                            {res.savedPercentage >= 0 ? '-' : '+'}
                                                            {Math.abs(res.savedPercentage).toFixed(1)}%
                                                        </span>
                                                    </div>

                                                    {res.originalWidth > 0 && res.width > 0 && (
                                                        <span className="font-mono text-[10px] opacity-60">
                                                            {res.originalWidth}×{res.originalHeight} →{' '}
                                                            {res.width}×{res.height} px
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Per-Image Tooling Actions */}
                                    <div
                                        className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t"
                                        style={{
                                            borderColor:
                                                'color-mix(in srgb, var(--deep-ink) 15%, transparent)',
                                        }}
                                    >
                                        {isRaster && (
                                            <ActionButton
                                                variant="small"
                                                type="button"
                                                disabled={processing}
                                                onClick={() => setCroppingItemId(item.id)}
                                            >
                                                <span className="inline-flex items-center gap-1">
                                                    <Crop size={11} /> Crop
                                                </span>
                                            </ActionButton>
                                        )}
                                        {res && item.processedUrl && (
                                            <ActionButton
                                                variant="small"
                                                type="button"
                                                onClick={() => setComparingItemId(item.id)}
                                            >
                                                <span className="inline-flex items-center gap-1">
                                                    <Columns2 size={11} /> Compare
                                                </span>
                                            </ActionButton>
                                        )}
                                        <ActionButton
                                            variant="small"
                                            type="button"
                                            disabled={!res || !item.processedUrl}
                                            onClick={() => downloadItem(item)}
                                        >
                                            <span className="inline-flex items-center gap-1">
                                                <Download size={11} /> DL
                                            </span>
                                        </ActionButton>
                                        <ActionButton
                                            variant="small"
                                            type="button"
                                            onClick={() => handleRemoveItem(item.id)}
                                            aria-label={`Remove ${item.file.name}`}
                                        >
                                            <Trash2 size={11} />
                                        </ActionButton>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </ToolLayout.Output>

            {/* Interactive Per-Image Crop Modal */}
            {croppingItem && (
                <ImageCropModal
                    imageUrl={croppingItem.originalUrl}
                    fileName={croppingItem.file.name}
                    initialCrop={croppingItem.customCrop}
                    onApply={(crop) => void handleApplyCustomCrop(croppingItem.id, crop)}
                    onClose={() => setCroppingItemId(null)}
                />
            )}

            {/* Before / After Comparison Modal */}
            {comparingItem && comparingItem.result && comparingItem.processedUrl && (
                <ImageCompareModal
                    originalUrl={comparingItem.originalUrl}
                    processedUrl={comparingItem.processedUrl}
                    fileName={comparingItem.result.name}
                    originalSize={comparingItem.result.originalSize}
                    newSize={comparingItem.result.newSize}
                    savedPercentage={comparingItem.result.savedPercentage}
                    originalWidth={comparingItem.result.originalWidth}
                    originalHeight={comparingItem.result.originalHeight}
                    width={comparingItem.result.width}
                    height={comparingItem.result.height}
                    onDownload={() => downloadItem(comparingItem)}
                    onClose={() => setComparingItemId(null)}
                />
            )}
        </ToolLayout>
    );
};
