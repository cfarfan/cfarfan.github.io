import React, { useState, useRef, useEffect } from 'react';
import { Tool } from '../../types';
import { ToolLayout } from '../ui/tool-layout';
import { ActionButton } from '../ui/action-button';
import * as comlink from 'comlink';
import type { CompressionWorkerType, CompressionResult } from '../../workers/compression-worker';
import CompressionWorker from '../../workers/compression-worker?worker';

interface ImageCompressorProps {
    tool: Tool;
    onBack: () => void;
}

interface FileState extends CompressionResult {
    fileUrl: string;
}

export const ImageCompressor: React.FC<ImageCompressorProps> = ({ tool, onBack }) => {
    const [results, setResults] = useState<FileState[]>([]);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [quality, setQuality] = useState(80);
    const workerRef = useRef<comlink.Remote<CompressionWorkerType> | null>(null);
    const resultsRef = useRef<FileState[]>([]);
    resultsRef.current = results;

    useEffect(() => {
        const worker = new CompressionWorker();
        workerRef.current = comlink.wrap<CompressionWorkerType>(worker);
        
        return () => {
            worker.terminate();
            resultsRef.current.forEach(res => URL.revokeObjectURL(res.fileUrl));
        };
    }, []);

    const processFiles = async (files: FileList) => {
        if (!workerRef.current) return;
        setProcessing(true);
        setError(null);
        
        const newResults: FileState[] = [];
        const errors: string[] = [];
        for (const file of Array.from(files)) {
            try {
                const res = await workerRef.current.processImage(file, quality);
                newResults.push({
                    ...res,
                    fileUrl: URL.createObjectURL(res.blob),
                });
            } catch (err: any) {
                console.error(`Failed to compress ${file.name}:`, err);
                errors.push(`${file.name}: ${err?.message || 'compression failed'}`);
            }
        }
        
        if (errors.length > 0) setError(errors.join(' | '));
        setResults(prev => [...newResults, ...prev]);
        setProcessing(false);
    };

    const handleDownloadAll = () => {
        results.forEach((res, index) => {
            setTimeout(() => {
                const a = document.createElement('a');
                a.href = res.fileUrl;
                a.download = `compressed_${res.name}`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            }, index * 100);
        });
    };

    const handleClear = () => {
        results.forEach(res => URL.revokeObjectURL(res.fileUrl));
        setResults([]);
    };

    return (
        <ToolLayout tool={tool} onBack={onBack}>
            <ToolLayout.Input title="IMAGE_UPLOAD" error={error}>
                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)]">Smart Lossy Quality ({quality}%)</label>
                        <input 
                            type="range" 
                            min="10" 
                            max="100" 
                            value={quality} 
                            onChange={(e) => setQuality(Number(e.target.value))}
                            className="w-full accent-[var(--text-primary)]"
                        />
                    </div>
                    
                    <label
                        htmlFor="image-upload"
                        className="border-2 border-dashed border-current rounded-2xl p-16 flex flex-col items-center justify-center group hover:bg-[var(--hero)] hover:text-[var(--hero-ink)] cursor-pointer transition-all"
                    >
                        <input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml,image/gif" multiple className="hidden" id="image-upload" onChange={(e) => {
                            const files = e.target.files;
                            if (!files || files.length === 0) return;
                            void processFiles(files);
                            e.target.value = '';
                        }} />
                        <span className="font-black text-sm tracking-widest uppercase">
                            Select_Bulk_Images
                        </span>
                        <span className="font-mono text-[11px] opacity-60 mt-2">
                            JPEG · PNG · WebP · SVG · GIF
                        </span>
                    </label>
                    {processing && <div className="font-mono text-[10px] animate-pulse">PROCESSING IN BACKGROUND...</div>}
                </div>
            </ToolLayout.Input>

            <ToolLayout.Output
                isEmpty={results.length === 0}
                actions={
                    results.length > 0 ? (
                        <div className="flex flex-wrap gap-4">
                            <ActionButton variant="small" onClick={handleClear}>CLEAR</ActionButton>
                            <ActionButton variant="small" onClick={handleDownloadAll}>DOWNLOAD ALL</ActionButton>
                        </div>
                    ) : undefined
                }
            >
                <div className="space-y-4 pt-4">
                    {results.map((res, i) => (
                        <div key={i} className="flex flex-col sm:flex-row items-center justify-between border-b border-current pb-4 gap-4 last:border-0 hover:bg-[var(--text-primary)] hover:text-[var(--bg-primary)] p-2 -mx-2 transition-colors">
                            <div className="flex items-center gap-4 flex-1 w-full min-w-0">
                                <div className="w-16 h-16 border border-current flex-shrink-0 flex items-center justify-center p-1 bg-white overflow-hidden" title="Image Preview">
                                    <img src={res.fileUrl} alt={res.name} className="max-w-full max-h-full object-contain" />
                                </div>
                                <div className="flex flex-col gap-1 w-full min-w-0">
                                    <span className="font-mono text-xs font-bold truncate pr-4">{res.name}</span>
                                    <div className="flex justify-between items-center w-full">
                                        <span className="text-[10px] opacity-70">
                                            {(res.originalSize / 1024).toFixed(1)}KB → {(res.newSize / 1024).toFixed(1)}KB
                                        </span>
                                        <span className="text-xs font-bold text-green-500 bg-black/80 px-1">
                                            {res.savedPercentage > 0 ? '-' : '+'}{Math.abs(res.savedPercentage).toFixed(1)}%
                                        </span>
                                    </div>
                                    <div className="w-full bg-[var(--text-secondary)] h-1 mt-1 opacity-20 relative overflow-hidden">
                                        <div className="absolute top-0 left-0 bg-green-500 h-full border-r border-current" style={{ width: `${Math.max(0, res.savedPercentage)}%` }} />
                                    </div>
                                </div>
                            </div>
                            <ActionButton variant="small" onClick={() => {
                                const a = document.createElement('a');
                                a.href = res.fileUrl;
                                a.download = `compressed_${res.name}`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                            }}>DL</ActionButton>
                        </div>
                    ))}
                </div>
            </ToolLayout.Output>
        </ToolLayout>
    );
};
