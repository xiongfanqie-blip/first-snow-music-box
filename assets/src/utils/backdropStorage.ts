export const BACKDROP_STORAGE_KEY = 'first_snow_musicbox_custom_backdrop_v1';
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB raw input limit
export const TARGET_BACKDROP_WIDTH = 1280;
export const TARGET_BACKDROP_HEIGHT = 720;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface FileMeta {
  type: string;
  size: number;
  name?: string;
}

const ALLOWED_IMAGE_MIME_RE = /^image\/(jpeg|jpg|png|webp|gif|avif|heic|heif)$/i;

/**
 * Validates an uploaded photo file before decoding/compressing it.
 */
export function validatePhotoFile(file: FileMeta): { valid: boolean; error?: string } {
  const mime = (file.type || '').trim();
  const hasImageExt = Boolean(file.name && /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(file.name));

  if (!ALLOWED_IMAGE_MIME_RE.test(mime) && !hasImageExt) {
    return { valid: false, error: '请选择 JPG、PNG 或 WebP 格式的照片文件' };
  }
  if (file.size <= 0) {
    return { valid: false, error: '所选照片文件为空，请重新选择' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { valid: false, error: '照片文件超过 15MB，请选择小一些的照片' };
  }
  return { valid: true };
}

/**
 * Computes a centered aspect-fill ("cover") source crop rectangle so any portrait,
 * square, or ultrawide photo maps cleanly onto the 16:9 cottage windowpane without distortion.
 */
export function computeCoverCrop(
  srcWidth: number,
  srcHeight: number,
  targetWidth = TARGET_BACKDROP_WIDTH,
  targetHeight = TARGET_BACKDROP_HEIGHT
): CoverCropRect {
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const srcRatio = safeSrcW / safeSrcH;
  const targetRatio = Math.max(1, targetWidth) / Math.max(1, targetHeight);

  if (srcRatio > targetRatio) {
    // Source is wider than 16:9: crop horizontally from center
    const sw = safeSrcH * targetRatio;
    const sx = (safeSrcW - sw) * 0.5;
    return { sx, sy: 0, sw, sh: safeSrcH };
  }
  // Source is taller than 16:9: crop vertically, biased slightly toward upper-center for portraits
  const sh = safeSrcW / targetRatio;
  const sy = (safeSrcH - sh) * 0.42;
  return { sx: 0, sy, sw: safeSrcW, sh };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Persists a compressed data-URL backdrop photo in localStorage.
 * Returns { ok: false, error } cleanly if storage quota is exceeded or unavailable.
 */
export function saveBackdropPhoto(
  dataUrl: string,
  storage: StorageLike | null = getDefaultStorage()
): { ok: boolean; error?: string } {
  if (!dataUrl.startsWith('data:image/')) {
    return { ok: false, error: '照片数据格式无效' };
  }
  if (!storage) {
    return { ok: false, error: '当前浏览器环境不支持本地缓存' };
  }
  try {
    storage.setItem(BACKDROP_STORAGE_KEY, dataUrl);
    return { ok: true };
  } catch {
    return { ok: false, error: '浏览器本地缓存空间不足，照片仅在本次浏览生效' };
  }
}

/**
 * Reads a previously cached custom backdrop photo from localStorage.
 */
export function loadBackdropPhoto(
  storage: StorageLike | null = getDefaultStorage()
): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BACKDROP_STORAGE_KEY);
    if (!raw || !raw.startsWith('data:image/')) return null;
    return raw;
  } catch {
    return null;
  }
}

/**
 * Clears the cached custom backdrop photo from localStorage.
 */
export function clearBackdropPhoto(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(BACKDROP_STORAGE_KEY);
  } catch {
    // Ignore restricted storage environments
  }
}

/**
 * Browser-side pipeline: decodes an uploaded File, center-crops it to 16:9 (1280x720),
 * applies a subtle cinema night-window vignette so it sits naturally behind the frosted
 * windowpane, and compresses it to a compact JPEG data URL suitable for localStorage caching.
 */
export async function processUploadedBackdropFile(file: File): Promise<string> {
  const check = validatePhotoFile({ type: file.type, size: file.size, name: file.name });
  if (!check.valid) {
    throw new Error(check.error || '无法读取照片');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('照片解码失败，请更换一张 JPG 或 PNG 照片'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_BACKDROP_WIDTH;
    canvas.height = TARGET_BACKDROP_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('浏览器画布初始化失败');
    }

    const crop = computeCoverCrop(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      TARGET_BACKDROP_WIDTH,
      TARGET_BACKDROP_HEIGHT
    );

    ctx.drawImage(
      img,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      TARGET_BACKDROP_WIDTH,
      TARGET_BACKDROP_HEIGHT
    );

    // Subtle photographic night-window edge vignette so uploaded bright daytime photos still harmonize with the dark candlelit room
    const grad = ctx.createRadialGradient(
      TARGET_BACKDROP_WIDTH * 0.5,
      TARGET_BACKDROP_HEIGHT * 0.48,
      TARGET_BACKDROP_WIDTH * 0.16,
      TARGET_BACKDROP_WIDTH * 0.5,
      TARGET_BACKDROP_HEIGHT * 0.5,
      TARGET_BACKDROP_WIDTH * 0.64
    );
    grad.addColorStop(0, 'rgba(6, 10, 18, 0.04)');
    grad.addColorStop(0.68, 'rgba(6, 10, 18, 0.18)');
    grad.addColorStop(1, 'rgba(4, 7, 14, 0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, TARGET_BACKDROP_WIDTH, TARGET_BACKDROP_HEIGHT);

    // Try high quality first, then step down if needed to keep localStorage footprint crisp & lightweight (< 500 KB)
    let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    if (dataUrl.length > 650_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
    if (dataUrl.length > 650_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.58);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
