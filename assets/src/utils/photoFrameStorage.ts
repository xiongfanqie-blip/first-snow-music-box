import { computeCoverCrop, validatePhotoFile, type StorageLike } from './backdropStorage';

export type PhotoFrameStyle = 'polaroid' | 'brass';

export interface PhotoFrameConfig {
  style: PhotoFrameStyle;
  photoDataUrl: string | null;
  dateText: string;
  caption: string;
}

export interface PhotoFrameValidationErrors {
  dateText?: string;
  caption?: string;
}

export const PHOTO_FRAME_STORAGE_KEY = 'first_snow_musicbox_photo_frame_v1';
export const TARGET_FRAME_PHOTO_WIDTH = 560;
export const TARGET_FRAME_PHOTO_HEIGHT = 600;

export const DEFAULT_PHOTO_FRAME: PhotoFrameConfig = {
  style: 'polaroid',
  photoDataUrl: null,
  dateText: '2024.12.24',
  caption: '和你的第一个平安夜',
};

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

export function validatePhotoFrameConfig(input: Pick<PhotoFrameConfig, 'dateText' | 'caption'>): {
  valid: boolean;
  errors: PhotoFrameValidationErrors;
} {
  const errors: PhotoFrameValidationErrors = {};
  const dateText = input.dateText.trim();
  const caption = input.caption.trim();

  if (!dateText) {
    errors.dateText = '请填写拍摄或纪念日期';
  } else if (dateText.length > 18) {
    errors.dateText = '日期文字请控制在 18 个字符以内';
  }

  if (!caption) {
    errors.caption = '请写下一句留给相框的短句';
  } else if (caption.length > 26) {
    errors.caption = '相框短句请控制在 26 个字符以内';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function savePhotoFrameConfig(
  config: PhotoFrameConfig,
  storage: StorageLike | null = getDefaultStorage()
): { ok: boolean; error?: string } {
  if (!storage) {
    return { ok: false, error: '当前浏览器环境不支持本地缓存' };
  }
  try {
    storage.setItem(PHOTO_FRAME_STORAGE_KEY, JSON.stringify(config));
    return { ok: true };
  } catch {
    return { ok: false, error: '本地存储空间不足，相框合照仅在本次浏览生效' };
  }
}

export function loadPhotoFrameConfig(
  storage: StorageLike | null = getDefaultStorage()
): PhotoFrameConfig {
  if (!storage) return { ...DEFAULT_PHOTO_FRAME };
  try {
    const raw = storage.getItem(PHOTO_FRAME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PHOTO_FRAME };
    const parsed = JSON.parse(raw) as Partial<PhotoFrameConfig>;
    const style: PhotoFrameStyle = parsed.style === 'brass' ? 'brass' : 'polaroid';
    const photoDataUrl =
      typeof parsed.photoDataUrl === 'string' && parsed.photoDataUrl.startsWith('data:image/')
        ? parsed.photoDataUrl
        : null;
    const dateText =
      typeof parsed.dateText === 'string' && parsed.dateText.trim()
        ? parsed.dateText.trim().slice(0, 18)
        : DEFAULT_PHOTO_FRAME.dateText;
    const caption =
      typeof parsed.caption === 'string' && parsed.caption.trim()
        ? parsed.caption.trim().slice(0, 26)
        : DEFAULT_PHOTO_FRAME.caption;

    return {
      style,
      photoDataUrl,
      dateText,
      caption,
    };
  } catch {
    return { ...DEFAULT_PHOTO_FRAME };
  }
}

/**
 * Browser-side pipeline: decodes an uploaded File, crops it to match the tabletop
 * Polaroid / brass portrait frame cleanly without distortion, and compresses it to a compact JPEG data URL.
 */
export async function processUploadedFramePhoto(file: File): Promise<string> {
  const check = validatePhotoFile({ type: file.type, size: file.size, name: file.name });
  if (!check.valid) {
    throw new Error(check.error || '无法读取照片');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('照片解码失败，请更换 JPG 或 PNG 格式'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_FRAME_PHOTO_WIDTH;
    canvas.height = TARGET_FRAME_PHOTO_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('浏览器画布初始化失败');
    }

    const crop = computeCoverCrop(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      TARGET_FRAME_PHOTO_WIDTH,
      TARGET_FRAME_PHOTO_HEIGHT
    );

    ctx.drawImage(
      img,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      TARGET_FRAME_PHOTO_WIDTH,
      TARGET_FRAME_PHOTO_HEIGHT
    );

    let dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    if (dataUrl.length > 360_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    }
    if (dataUrl.length > 360_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.58);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
