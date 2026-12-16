export type OutputFormat = 'original' | 'image/jpeg' | 'image/png' | 'image/webp';
export type ResizeMode = 'none' | 'fit' | 'fill' | 'exact' | 'percent';
export type AspectPreset = 'none' | '1:1' | '16:9' | '4:3' | '3:2' | '9:16' | '4:5';
export type RotationAngle = 0 | 90 | 180 | 270;

export interface CropRect {
  /** Normalized 0..1 coordinates relative to the original image dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageProcessingOptions {
  // Compression & Format
  quality: number;
  format: OutputFormat;
  backgroundColor: string;
  // Crop
  crop?: CropRect | null;
  bulkAspectRatio: AspectPreset;
  // Resize
  resizeMode: ResizeMode;
  resizeWidth: number | '';
  resizeHeight: number | '';
  resizePercent: number;
  preventUpscale: boolean;
  // Transform
  rotate: RotationAngle;
  flipHorizontal: boolean;
  flipVertical: boolean;
  // Adjustments & Filters
  grayscale: boolean;
  sepia: boolean;
  invert: boolean;
  brightness: number; // 100 = normal (0..200)
  contrast: number;   // 100 = normal (0..200)
  saturation: number; // 100 = normal (0..200)
}

export const DEFAULT_IMAGE_OPTIONS: ImageProcessingOptions = {
  quality: 80,
  format: 'original',
  backgroundColor: '#ffffff',
  crop: null,
  bulkAspectRatio: 'none',
  resizeMode: 'none',
  resizeWidth: '',
  resizeHeight: '',
  resizePercent: 75,
  preventUpscale: true,
  rotate: 0,
  flipHorizontal: false,
  flipVertical: false,
  grayscale: false,
  sepia: false,
  invert: false,
  brightness: 100,
  contrast: 100,
  saturation: 100,
};

export interface CompressionResult {
  blob: Blob;
  originalSize: number;
  newSize: number;
  savedPercentage: number;
  name: string;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  outputMimeType: string;
}

export const ASPECT_RATIO_VALUES: Record<Exclude<AspectPreset, 'none'>, number> = {
  '1:1': 1,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
  '9:16': 9 / 16,
  '4:5': 4 / 5,
};
