export const HARD_MAX_IMAGE_BYTES = 250_000;
const TARGET_IMAGE_BYTES = 238_000;
const DIMENSION_LADDER = [1600, 1280, 1024, 840, 680, 540] as const;

export interface OptimizedImageResult {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  contentType: 'image/webp' | 'image/jpeg';
}

interface DecodedSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

let cachedWebpSupport: boolean | null = null;

async function supportsCanvasWebp(): Promise<boolean> {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === 'undefined') {
    cachedWebpSupport = false;
    return false;
  }

  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 2;
    testCanvas.height = 2;
    const blob = await canvasToBlob(testCanvas, 'image/webp', 0.8);
    cachedWebpSupport = Boolean(blob && blob.type === 'image/webp');
    testCanvas.width = 0;
    testCanvas.height = 0;
    return cachedWebpSupport;
  } catch {
    cachedWebpSupport = false;
    return false;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => resolve(blob),
        mimeType,
        quality
      );
    } catch {
      resolve(null);
    }
  });
}

async function decodeImageSafely(file: File): Promise<DecodedSource> {
  // Prefer createImageBitmap with EXIF orientation normalization (critical for iPhone portrait photos)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          try {
            bitmap.close();
          } catch {
            // ignore close failures
          }
        },
      };
    } catch {
      // Fallback to HTMLImageElement if imageOrientation option or format fails
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_DECODE_FAILED'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('IMAGE_DECODE_FAILED');
    }

    return {
      source: img,
      width,
      height,
      cleanup: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    const lowerName = file.name.toLowerCase();
    if (
      lowerName.endsWith('.heic') ||
      lowerName.endsWith('.heif') ||
      file.type === 'image/heic' ||
      file.type === 'image/heif'
    ) {
      throw new Error(
        'This browser cannot decode raw HEIC photos directly. On iPhone, use Safari or set Camera -> Formats -> Most Compatible (JPEG), then upload again.'
      );
    }
    throw new Error(
      'Unable to read this image file. Please choose a valid JPG, PNG, or WebP photo.'
    );
  }
}

function drawResizedToCanvas(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  targetWidth: number,
  targetHeight: number
): HTMLCanvasElement {
  // Progressive 2-step downsampling prevents jagged edges on high-MP iPhone photos (4032px+ -> 1280px)
  if (srcWidth / targetWidth > 2.2) {
    const midWidth = Math.max(targetWidth, Math.round(srcWidth * 0.5));
    const midHeight = Math.max(targetHeight, Math.round(srcHeight * 0.5));
    const midCanvas = document.createElement('canvas');
    midCanvas.width = midWidth;
    midCanvas.height = midHeight;
    const midCtx = midCanvas.getContext('2d');
    if (midCtx) {
      midCtx.fillStyle = '#FAF8F4';
      midCtx.fillRect(0, 0, midWidth, midHeight);
      midCtx.imageSmoothingEnabled = true;
      midCtx.imageSmoothingQuality = 'high';
      midCtx.drawImage(source, 0, 0, midWidth, midHeight);

      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = targetWidth;
      finalCanvas.height = targetHeight;
      const finalCtx = finalCanvas.getContext('2d');
      if (finalCtx) {
        finalCtx.fillStyle = '#FAF8F4';
        finalCtx.fillRect(0, 0, targetWidth, targetHeight);
        finalCtx.imageSmoothingEnabled = true;
        finalCtx.imageSmoothingQuality = 'high';
        finalCtx.drawImage(midCanvas, 0, 0, targetWidth, targetHeight);
      }
      midCanvas.width = 0;
      midCanvas.height = 0;
      return finalCanvas;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FAF8F4';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  }
  return canvas;
}

async function encodeWithinTarget(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  minQuality: number,
  maxQuality: number,
  maxBytes: number
): Promise<Blob | null> {
  const highBlob = await canvasToBlob(canvas, mimeType, maxQuality);
  if (!highBlob || highBlob.type !== mimeType) return null;
  if (highBlob.size <= maxBytes) return highBlob;

  const lowBlob = await canvasToBlob(canvas, mimeType, minQuality);
  if (!lowBlob || lowBlob.type !== mimeType || lowBlob.size > maxBytes) {
    return null;
  }

  // Binary search highest visual quality that fits strictly within maxBytes
  let lo = minQuality;
  let hi = maxQuality;
  let bestBlob = lowBlob;

  for (let i = 0; i < 4; i++) {
    const mid = Number(((lo + hi) / 2).toFixed(3));
    const candidate = await canvasToBlob(canvas, mimeType, mid);
    if (candidate && candidate.type === mimeType && candidate.size <= maxBytes) {
      bestBlob = candidate;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return bestBlob;
}

function sanitizeFileStem(name: string): string {
  const withoutExt = name.replace(/\.[^.]+$/, '');
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'arrangement';
}

export function formatKb(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2)} MB`;
  return `${Math.round(bytes / 1000)} KB`;
}

/**
 * Compresses & normalizes any browser-decodable image (including iPhone portrait photos
 * and high-MP Camera Roll images) so it stays visually sharp and NEVER exceeds 250 KB.
 */
export async function optimizeImageForR2(
  file: File
): Promise<OptimizedImageResult> {
  if (!file || file.size === 0) {
    throw new Error('Please choose a valid non-empty image file.');
  }

  // Guard obviously non-image files early while still allowing empty MIME on some mobile pickers
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Only image files can be uploaded.');
  }
  if (file.type === 'image/svg+xml') {
    throw new Error('SVG files are not permitted. Please upload a photo (JPG, PNG, or WebP).');
  }

  const [decoded, webpSupported] = await Promise.all([
    decodeImageSafely(file),
    supportsCanvasWebp(),
  ]);

  const preferredMime: 'image/webp' | 'image/jpeg' = webpSupported
    ? 'image/webp'
    : 'image/jpeg';

  try {
    const naturalMax = Math.max(decoded.width, decoded.height);
    const candidateEdges = Array.from(
      new Set(
        DIMENSION_LADDER.map((edge) => Math.min(edge, naturalMax)).filter(
          (edge) => edge >= 320 || edge === naturalMax
        )
      )
    ).sort((a, b) => b - a);

    let chosenBlob: Blob | null = null;
    let chosenWidth = decoded.width;
    let chosenHeight = decoded.height;
    let chosenMime: 'image/webp' | 'image/jpeg' = preferredMime;

    for (const maxEdge of candidateEdges) {
      const scale = Math.min(1, maxEdge / naturalMax);
      const targetWidth = Math.max(1, Math.round(decoded.width * scale));
      const targetHeight = Math.max(1, Math.round(decoded.height * scale));
      const canvas = drawResizedToCanvas(
        decoded.source,
        decoded.width,
        decoded.height,
        targetWidth,
        targetHeight
      );

      try {
        let blob = await encodeWithinTarget(
          canvas,
          preferredMime,
          0.62,
          0.88,
          TARGET_IMAGE_BYTES
        );
        let usedMime: 'image/webp' | 'image/jpeg' = preferredMime;

        // If WebP encoding returned unexpected MIME on quirky mobile browsers, fall back to JPEG
        if (!blob && preferredMime === 'image/webp') {
          blob = await encodeWithinTarget(
            canvas,
            'image/jpeg',
            0.62,
            0.88,
            TARGET_IMAGE_BYTES
          );
          usedMime = 'image/jpeg';
        }

        if (blob && blob.size <= HARD_MAX_IMAGE_BYTES) {
          chosenBlob = blob;
          chosenWidth = targetWidth;
          chosenHeight = targetHeight;
          chosenMime = usedMime;
          break;
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }

    // Last-resort safety pass below 250 KB cap if an extraordinarily noisy photo stayed above 238 KB
    if (!chosenBlob) {
      const fallbackEdge = Math.min(540, naturalMax);
      const scale = Math.min(1, fallbackEdge / naturalMax);
      const targetWidth = Math.max(1, Math.round(decoded.width * scale));
      const targetHeight = Math.max(1, Math.round(decoded.height * scale));
      const canvas = drawResizedToCanvas(
        decoded.source,
        decoded.width,
        decoded.height,
        targetWidth,
        targetHeight
      );

      try {
        for (const mime of (preferredMime === 'image/webp'
          ? (['image/webp', 'image/jpeg'] as const)
          : (['image/jpeg'] as const))) {
          const blob = await encodeWithinTarget(
            canvas,
            mime,
            0.35,
            0.6,
            HARD_MAX_IMAGE_BYTES
          );
          if (blob && blob.size <= HARD_MAX_IMAGE_BYTES) {
            chosenBlob = blob;
            chosenWidth = targetWidth;
            chosenHeight = targetHeight;
            chosenMime = mime;
            break;
          }
        }
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }

    if (!chosenBlob || chosenBlob.size > HARD_MAX_IMAGE_BYTES) {
      throw new Error(
        'Could not optimize this photo under the 250 KB limit. Please try a simpler crop or another image.'
      );
    }

    const ext = chosenMime === 'image/webp' ? 'webp' : 'jpg';
    const optimizedFile = new File(
      [chosenBlob],
      `${sanitizeFileStem(file.name)}.${ext}`,
      {
        type: chosenMime,
        lastModified: Date.now(),
      }
    );

    if (optimizedFile.size > HARD_MAX_IMAGE_BYTES) {
      throw new Error('Optimized file exceeded 250 KB safety cap.');
    }

    return {
      file: optimizedFile,
      originalBytes: file.size,
      compressedBytes: optimizedFile.size,
      width: chosenWidth,
      height: chosenHeight,
      contentType: chosenMime,
    };
  } finally {
    decoded.cleanup();
  }
}
