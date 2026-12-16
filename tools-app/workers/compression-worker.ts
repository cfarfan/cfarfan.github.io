import * as comlink from 'comlink';

export interface CompressionResult {
    blob: Blob;
    originalSize: number;
    newSize: number;
    savedPercentage: number;
    name: string;
}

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

const processImage = async (file: File, quality: number = 80): Promise<CompressionResult> => {
    const originalSize = file.size;
    let outputBlob: Blob;
    const mimeType = file.type;
    const arrayBuffer = await file.arrayBuffer();

    switch (mimeType) {
        case 'image/jpeg':
        case 'image/jpg': {
            const { decode, encode } = await import('@jsquash/jpeg');
            const { init: initDec } = await import('@jsquash/jpeg/decode');
            const { init: initEnc } = await import('@jsquash/jpeg/encode');
            await Promise.all([
                initDec({ locateFile: () => jpegDecWasmUrl }),
                initEnc({ locateFile: () => jpegEncWasmUrl })
            ]);

            const imageData = await decode(arrayBuffer);
            const compressedBuffer = await encode(imageData, { quality });
            outputBlob = new Blob([compressedBuffer], { type: mimeType });
            break;
        }
        case 'image/png': {
            const { decode, encode } = await import('@jsquash/png');
            const { default: initDec } = await import('@jsquash/png/decode');
            const { default: initEnc } = await import('@jsquash/png/encode');
            await Promise.all([
                initDec(pngWasmUrl),
                initEnc(pngWasmUrl)
            ]);
            
            const imageData = await decode(arrayBuffer);
            const compressedBuffer = await encode(imageData);
            outputBlob = new Blob([compressedBuffer], { type: mimeType });
            break;
        }
        case 'image/webp': {
            const { decode, encode } = await import('@jsquash/webp');
            const { init: initDec } = await import('@jsquash/webp/decode');
            const { init: initEnc } = await import('@jsquash/webp/encode');
            await Promise.all([
                initDec({ locateFile: () => webpDecWasmUrl }),
                initEnc({ locateFile: () => webpEncWasmUrl })
            ]);

            const imageData = await decode(arrayBuffer);
            const compressedBuffer = await encode(imageData, { quality });
            outputBlob = new Blob([compressedBuffer], { type: mimeType });
            break;
        }
        case 'image/svg+xml': {
            const { optimize } = await import('svgo/browser');
            const text = await file.text();
            const result = optimize(text, {
                multipass: true,
                plugins: [
                    {
                        name: 'preset-default',
                        params: { overrides: { removeViewBox: false } },
                    } as any,
                ]
            });
            outputBlob = new Blob([result.data], { type: mimeType });
            break;
        }
        case 'image/gif': {
            const { default: gifsicle } = await import('gifsicle-wasm-browser');
            let level = 'O2';
            if (quality < 50) level = 'O3';
            else if (quality > 90) level = 'O1';

            const lossy = Math.floor(200 - (quality * 2));
            const command = `-${level} --lossy=${lossy} input.gif -o /out/out.gif`;

            const outFiles = await gifsicle.run({
                input: [{ file, name: 'input.gif' }],
                command: [command]
            });
            outputBlob = outFiles[0];
            break;
        }
        default:
            throw new Error(`Unsupported format: ${mimeType}`);
    }

    const newSize = outputBlob.size;
    const savedPercentage = originalSize > 0 ? ((originalSize - newSize) / originalSize) * 100 : 0;

    return {
        blob: outputBlob, // the processed blob
        originalSize,
        newSize,
        savedPercentage,
        name: file.name
    };
};

const exports = {
    processImage
};

export type CompressionWorkerType = typeof exports;

comlink.expose(exports);
