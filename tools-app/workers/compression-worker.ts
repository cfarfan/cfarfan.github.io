import * as comlink from 'comlink';
import {
    ASPECT_RATIO_VALUES,
    CompressionResult,
    DEFAULT_IMAGE_OPTIONS,
    ImageProcessingOptions,
} from '../types/image-tools';

export type { CompressionResult, ImageProcessingOptions };

// @ts-ignore
import jpegEncWasmUrl from '@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?url';
// @ts-ignore
import jpegDecWasmUrl from '@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm?url';
// @ts-ignore
import pngWasmUrl from '@jsquash/png/codec/pkg/squoosh_png_bg.wasm?url';
// @ts-ignore
import webpEncWasmUrl from '@jsquash/webp/codec/enc/webp_enc.wasm?url';
// @ts-ignore
import webpDecWasmUrl from '@jsquash/webp/codec/dec/webp_dec.wasm?url';

let jpegInitPromise: Promise<void> | null = null;
let pngInitPromise: Promise<void> | null = null;
let webpInitPromise: Promise<void> | null = null;

const ensureJpegCodec = () => {
    if (!jpegInitPromise) {
        jpegInitPromise = (async () => {
            const { init: initDec } = await import('@jsquash/jpeg/decode');
            const { init: initEnc } = await import('@jsquash/jpeg/encode');
            await Promise.all([
                initDec({ locateFile: () => jpegDecWasmUrl }),
                initEnc({ locateFile: () => jpegEncWasmUrl }),
            ]);
        })();
    }
    return jpegInitPromise;
};

const ensurePngCodec = () => {
    if (!pngInitPromise) {
        pngInitPromise = (async () => {
            const { init: initDec } = await import('@jsquash/png/decode');
            const { init: initEnc } = await import('@jsquash/png/encode');
            await Promise.all([initDec(pngWasmUrl), initEnc(pngWasmUrl)]);
        })();
    }
    return pngInitPromise;
};

const ensureWebpCodec = () => {
    if (!webpInitPromise) {
        webpInitPromise = (async () => {
            const { init: initDec } = await import('@jsquash/webp/decode');
            const { init: initEnc } = await import('@jsquash/webp/encode');
            await Promise.all([
                initDec({ locateFile: () => webpDecWasmUrl }),
                initEnc({ locateFile: () => webpEncWasmUrl }),
            ]);
        })();
    }
    return webpInitPromise;
};

const hasPixelTransforms = (opts: ImageProcessingOptions): boolean => {
    return (
        opts.format !== 'original' ||
        Boolean(opts.crop) ||
        opts.bulkAspectRatio !== 'none' ||
        opts.resizeMode !== 'none' ||
        opts.rotate !== 0 ||
        opts.flipHorizontal ||
        opts.flipVertical ||
        hasFilterAdjustments(opts)
    );
};

const hasFilterAdjustments = (opts: ImageProcessingOptions): boolean => {
    return (
        opts.grayscale ||
        opts.sepia ||
        opts.invert ||
        opts.brightness !== 100 ||
        opts.contrast !== 100 ||
        opts.saturation !== 100
    );
};

const replaceExtension = (filename: string, targetMime: string): string => {
    const extMap: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/svg+xml': '.svg',
        'image/gif': '.gif',
    };
    const nextExt = extMap[targetMime];
    if (!nextExt) return filename;
    const dotIdx = filename.lastIndexOf('.');
    const base = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
    return `${base}${nextExt}`;
};

const clampByte = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

const applyPixelFilters = (imageData: ImageData, opts: ImageProcessingOptions): void => {
    const data = imageData.data;
    const brightness = opts.brightness / 100;
    const contrast = opts.contrast / 100;
    const saturation = opts.saturation / 100;
    const doBrightness = opts.brightness !== 100;
    const doContrast = opts.contrast !== 100;
    const doSaturation = opts.saturation !== 100;

    for (let i = 0; i < data.length; i += 4) {
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        if (doBrightness) {
            r *= brightness;
            g *= brightness;
            b *= brightness;
        }

        if (doContrast) {
            r = (r - 128) * contrast + 128;
            g = (g - 128) * contrast + 128;
            b = (b - 128) * contrast + 128;
        }

        if (doSaturation) {
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            r = lum + (r - lum) * saturation;
            g = lum + (g - lum) * saturation;
            b = lum + (b - lum) * saturation;
        }

        if (opts.grayscale) {
            const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
            r = lum;
            g = lum;
            b = lum;
        }

        if (opts.sepia) {
            const sr = 0.393 * r + 0.769 * g + 0.189 * b;
            const sg = 0.349 * r + 0.686 * g + 0.168 * b;
            const sb = 0.272 * r + 0.534 * g + 0.131 * b;
            r = sr;
            g = sg;
            b = sb;
        }

        if (opts.invert) {
            r = 255 - r;
            g = 255 - g;
            b = 255 - b;
        }

        data[i] = clampByte(r);
        data[i + 1] = clampByte(g);
        data[i + 2] = clampByte(b);
    }
};

const computeCropRect = (
    origW: number,
    origH: number,
    opts: ImageProcessingOptions
): { sx: number; sy: number; sw: number; sh: number } => {
    if (opts.crop) {
        const sx = Math.max(0, Math.min(origW - 1, Math.round(opts.crop.x * origW)));
        const sy = Math.max(0, Math.min(origH - 1, Math.round(opts.crop.y * origH)));
        const sw = Math.max(1, Math.min(origW - sx, Math.round(opts.crop.width * origW)));
        const sh = Math.max(1, Math.min(origH - sy, Math.round(opts.crop.height * origH)));
        return { sx, sy, sw, sh };
    }

    if (opts.bulkAspectRatio !== 'none') {
        const targetRatio = ASPECT_RATIO_VALUES[opts.bulkAspectRatio];
        const currentRatio = origW / origH;
        if (currentRatio > targetRatio) {
            const sw = Math.max(1, Math.round(origH * targetRatio));
            const sx = Math.floor((origW - sw) / 2);
            return { sx, sy: 0, sw, sh: origH };
        } else {
            const sh = Math.max(1, Math.round(origW / targetRatio));
            const sy = Math.floor((origH - sh) / 2);
            return { sx: 0, sy, sw: origW, sh };
        }
    }

    return { sx: 0, sy: 0, sw: origW, sh: origH };
};

const computeTargetDimensions = (
    srcW: number,
    srcH: number,
    opts: ImageProcessingOptions
): { outW: number; outH: number; extraCrop?: { dx: number; dy: number; dw: number; dh: number } } => {
    const reqW = typeof opts.resizeWidth === 'number' && opts.resizeWidth > 0 ? Math.round(opts.resizeWidth) : 0;
    const reqH = typeof opts.resizeHeight === 'number' && opts.resizeHeight > 0 ? Math.round(opts.resizeHeight) : 0;

    if (opts.resizeMode === 'none') {
        return { outW: srcW, outH: srcH };
    }

    if (opts.resizeMode === 'percent') {
        const scale = Math.max(0.05, Math.min(4, (opts.resizePercent || 100) / 100));
        return {
            outW: Math.max(1, Math.round(srcW * scale)),
            outH: Math.max(1, Math.round(srcH * scale)),
        };
    }

    if (opts.resizeMode === 'fit') {
        if (!reqW && !reqH) return { outW: srcW, outH: srcH };
        const scaleW = reqW ? reqW / srcW : Infinity;
        const scaleH = reqH ? reqH / srcH : Infinity;
        let scale = Math.min(scaleW, scaleH);
        if (opts.preventUpscale) scale = Math.min(1, scale);
        return {
            outW: Math.max(1, Math.round(srcW * scale)),
            outH: Math.max(1, Math.round(srcH * scale)),
        };
    }

    if (opts.resizeMode === 'exact') {
        if (!reqW && !reqH) return { outW: srcW, outH: srcH };
        let outW = reqW || Math.round((srcW * reqH) / srcH);
        let outH = reqH || Math.round((srcH * reqW) / srcW);
        if (opts.preventUpscale) {
            outW = Math.min(outW, srcW);
            outH = Math.min(outH, srcH);
        }
        return { outW: Math.max(1, outW), outH: Math.max(1, outH) };
    }

    // 'fill' (cover): crop to match target aspect ratio, then scale to target size
    if (!reqW && !reqH) return { outW: srcW, outH: srcH };
    let outW = reqW || Math.round((srcW * reqH) / srcH);
    let outH = reqH || Math.round((srcH * reqW) / srcW);
    if (opts.preventUpscale && (outW > srcW || outH > srcH)) {
        const downScale = Math.min(srcW / outW, srcH / outH);
        outW = Math.max(1, Math.round(outW * downScale));
        outH = Math.max(1, Math.round(outH * downScale));
    }

    const targetRatio = outW / outH;
    const srcRatio = srcW / srcH;
    if (Math.abs(srcRatio - targetRatio) > 0.001) {
        if (srcRatio > targetRatio) {
            const dw = Math.max(1, Math.round(srcH * targetRatio));
            const dx = Math.floor((srcW - dw) / 2);
            return { outW, outH, extraCrop: { dx, dy: 0, dw, dh: srcH } };
        } else {
            const dh = Math.max(1, Math.round(srcW / targetRatio));
            const dy = Math.floor((srcH - dh) / 2);
            return { outW, outH, extraCrop: { dx: 0, dy, dw: srcW, dh } };
        }
    }

    return { outW, outH };
};

const encodeImageData = async (
    imageData: ImageData,
    targetMime: string,
    quality: number
): Promise<Blob> => {
    switch (targetMime) {
        case 'image/jpeg':
        case 'image/jpg': {
            await ensureJpegCodec();
            const { encode } = await import('@jsquash/jpeg');
            const buffer = await encode(imageData, { quality });
            return new Blob([buffer], { type: 'image/jpeg' });
        }
        case 'image/png': {
            await ensurePngCodec();
            const { encode } = await import('@jsquash/png');
            const buffer = await encode(imageData);
            return new Blob([buffer], { type: 'image/png' });
        }
        case 'image/webp': {
            await ensureWebpCodec();
            const { encode } = await import('@jsquash/webp');
            const buffer = await encode(imageData, { quality });
            return new Blob([buffer], { type: 'image/webp' });
        }
        default:
            throw new Error(`Unsupported output format: ${targetMime}`);
    }
};

const processImage = async (
    file: File,
    optionsOrQuality: Partial<ImageProcessingOptions> | number = DEFAULT_IMAGE_OPTIONS
): Promise<CompressionResult> => {
    const opts: ImageProcessingOptions =
        typeof optionsOrQuality === 'number'
            ? { ...DEFAULT_IMAGE_OPTIONS, quality: optionsOrQuality }
            : { ...DEFAULT_IMAGE_OPTIONS, ...optionsOrQuality };

    const originalSize = file.size;
    const mimeType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
    const needsRaster = hasPixelTransforms(opts);

    // SVG vector fast-path
    if (mimeType === 'image/svg+xml') {
        const { optimize } = await import('svgo/browser');
        const text = await file.text();
        const result = optimize(text, {
            multipass: true,
            plugins: [
                {
                    name: 'preset-default',
                    params: { overrides: { removeViewBox: false } },
                } as any,
            ],
        });
        const outputBlob = new Blob([result.data], { type: 'image/svg+xml' });
        const newSize = outputBlob.size;
        const savedPercentage = originalSize > 0 ? ((originalSize - newSize) / originalSize) * 100 : 0;
        return {
            blob: outputBlob,
            originalSize,
            newSize,
            savedPercentage,
            name: file.name,
            originalWidth: 0,
            originalHeight: 0,
            width: 0,
            height: 0,
            outputMimeType: 'image/svg+xml',
        };
    }

    // Animated GIF fast-path when no pixel transforms or format conversion are active
    if (mimeType === 'image/gif' && !needsRaster) {
        const { default: gifsicle } = await import('gifsicle-wasm-browser');
        let level = 'O2';
        if (opts.quality < 50) level = 'O3';
        else if (opts.quality > 90) level = 'O1';

        const lossy = Math.floor(200 - opts.quality * 2);
        const command = `-${level} --lossy=${lossy} input.gif -o /out/out.gif`;

        const outFiles = await gifsicle.run({
            input: [{ file, name: 'input.gif' }],
            command: [command],
        });
        const outputBlob = outFiles[0];
        const newSize = outputBlob.size;
        const savedPercentage = originalSize > 0 ? ((originalSize - newSize) / originalSize) * 100 : 0;

        let origW = 0;
        let origH = 0;
        try {
            const bmp = await createImageBitmap(file);
            origW = bmp.width;
            origH = bmp.height;
            bmp.close();
        } catch {
            // Ignore metadata failure for GIF
        }

        return {
            blob: outputBlob,
            originalSize,
            newSize,
            savedPercentage,
            name: file.name,
            originalWidth: origW,
            originalHeight: origH,
            width: origW,
            height: origH,
            outputMimeType: 'image/gif',
        };
    }

    // Supported raster formats
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif'].includes(mimeType)) {
        throw new Error(`Unsupported format: ${mimeType || 'unknown'}`);
    }

    const targetMime =
        opts.format !== 'original'
            ? opts.format
            : mimeType === 'image/jpeg' || mimeType === 'image/png' || mimeType === 'image/webp'
            ? mimeType
            : 'image/png';

    // Decode raster image via createImageBitmap (hardware-accelerated & EXIF-aware)
    const bitmap = await createImageBitmap(file);
    const originalWidth = bitmap.width;
    const originalHeight = bitmap.height;

    try {
        // Step 1: Crop on original coordinate space
        const { sx, sy, sw, sh } = computeCropRect(originalWidth, originalHeight, opts);

        // Step 2: Account for rotation to determine post-rotate dimensions
        const isQuarterTurn = opts.rotate === 90 || opts.rotate === 270;
        const rotW = isQuarterTurn ? sh : sw;
        const rotH = isQuarterTurn ? sw : sh;

        // Step 3: Compute target dimensions after resize
        const { outW, outH, extraCrop } = computeTargetDimensions(rotW, rotH, opts);

        // If resizeMode === 'fill' produced an extra center-crop in post-rotate space,
        // apply it back onto source crop coordinates before drawing.
        let finalSx = sx;
        let finalSy = sy;
        let finalSw = sw;
        let finalSh = sh;
        if (extraCrop) {
            if (isQuarterTurn) {
                finalSx = sx + extraCrop.dy;
                finalSy = sy + extraCrop.dx;
                finalSw = extraCrop.dh;
                finalSh = extraCrop.dw;
            } else {
                finalSx = sx + extraCrop.dx;
                finalSy = sy + extraCrop.dy;
                finalSw = extraCrop.dw;
                finalSh = extraCrop.dh;
            }
        }

        // Step 4: Render onto OffscreenCanvas
        const canvas = new OffscreenCanvas(outW, outH);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Could not initialize 2D canvas context in worker');
        }

        // Fill background when flattening alpha to JPEG
        if (targetMime === 'image/jpeg') {
            ctx.fillStyle = opts.backgroundColor || '#ffffff';
            ctx.fillRect(0, 0, outW, outH);
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        if (opts.rotate !== 0) {
            ctx.rotate((opts.rotate * Math.PI) / 180);
        }
        if (opts.flipHorizontal || opts.flipVertical) {
            ctx.scale(opts.flipHorizontal ? -1 : 1, opts.flipVertical ? -1 : 1);
        }

        const drawW = isQuarterTurn ? outH : outW;
        const drawH = isQuarterTurn ? outW : outH;
        ctx.drawImage(
            bitmap,
            finalSx,
            finalSy,
            finalSw,
            finalSh,
            -drawW / 2,
            -drawH / 2,
            drawW,
            drawH
        );
        ctx.restore();

        // Step 5: Extract ImageData & apply pixel filters if enabled
        const imageData = ctx.getImageData(0, 0, outW, outH);
        if (hasFilterAdjustments(opts)) {
            applyPixelFilters(imageData, opts);
        }

        // Step 6: Encode using WASM codec
        const outputBlob = await encodeImageData(imageData, targetMime, opts.quality);
        const newSize = outputBlob.size;
        const savedPercentage = originalSize > 0 ? ((originalSize - newSize) / originalSize) * 100 : 0;
        const outputName =
            targetMime !== mimeType ? replaceExtension(file.name, targetMime) : file.name;

        return {
            blob: outputBlob,
            originalSize,
            newSize,
            savedPercentage,
            name: outputName,
            originalWidth,
            originalHeight,
            width: outW,
            height: outH,
            outputMimeType: targetMime,
        };
    } finally {
        bitmap.close();
    }
};

const exports = {
    processImage,
};

export type CompressionWorkerType = typeof exports;

comlink.expose(exports);
