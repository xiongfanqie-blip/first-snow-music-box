import { useEffect, useRef, useState } from 'react';
import { Frame, ImagePlus, RotateCcw, Sparkles, X } from 'lucide-react';
import type { CoupleKeepsake } from '../utils/keepsake';
import {
  DEFAULT_PHOTO_FRAME,
  processUploadedFramePhoto,
  validatePhotoFrameConfig,
  type PhotoFrameConfig,
  type PhotoFrameStyle,
  type PhotoFrameValidationErrors,
} from '../utils/photoFrameStorage';

interface PhotoFrameModalProps {
  open: boolean;
  config: PhotoFrameConfig;
  keepsake: CoupleKeepsake;
  onClose: () => void;
  onChangeConfig: (next: PhotoFrameConfig, notice?: string) => void;
}

export function PhotoFrameModal({
  open,
  config,
  keepsake,
  onClose,
  onChangeConfig,
}: PhotoFrameModalProps) {
  const [style, setStyle] = useState<PhotoFrameStyle>(config.style);
  const [dateText, setDateText] = useState(config.dateText);
  const [caption, setCaption] = useState(config.caption);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(config.photoDataUrl);
  const [errors, setErrors] = useState<PhotoFrameValidationErrors>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStyle(config.style);
    setDateText(config.dateText);
    setCaption(config.caption);
    setPhotoDataUrl(config.photoDataUrl);
    setErrors({});
    setUploadError(null);
    setSavedFeedback(false);
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleStyleSwitch = (nextStyle: PhotoFrameStyle) => {
    setStyle(nextStyle);
    onChangeConfig({
      style: nextStyle,
      photoDataUrl,
      dateText: dateText.trim() || config.dateText,
      caption: caption.trim() || config.caption,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusy(true);
    setUploadError(null);
    try {
      const processed = await processUploadedFramePhoto(file);
      setPhotoDataUrl(processed);
      onChangeConfig(
        {
          style,
          photoDataUrl: processed,
          dateText: dateText.trim() || config.dateText,
          caption: caption.trim() || config.caption,
        },
        '已将合照装入桌面相框'
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '照片处理失败，请重试');
    } finally {
      setBusy(false);
    }
  };

  const handleClearPhoto = () => {
    setPhotoDataUrl(null);
    setUploadError(null);
    onChangeConfig(
      {
        style,
        photoDataUrl: null,
        dateText: dateText.trim() || config.dateText,
        caption: caption.trim() || config.caption,
      },
      '已恢复默认极光插画合照'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validatePhotoFrameConfig({ dateText, caption });
    if (!check.valid) {
      setErrors(check.errors);
      setSavedFeedback(false);
      return;
    }
    setErrors({});
    onChangeConfig(
      {
        style,
        photoDataUrl,
        dateText: dateText.trim(),
        caption: caption.trim(),
      },
      '桌面相框样式与手写批注已更新'
    );
    setSavedFeedback(true);
  };

  const isPolaroid = style === 'polaroid';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-frame-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-[#c89b54]/35 bg-[#16100e] text-[#f5ece0] shadow-[0_24px_70px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c89b54]/20 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Frame className="h-4.5 w-4.5 text-[#d9ad60]" aria-hidden="true" />
            <div>
              <h2 id="photo-frame-modal-title" className="font-editorial text-lg font-semibold text-[#f8efe0]">
                桌面相框 · 合照定制
              </h2>
              <p className="text-xs text-[#b5a591]">
                摆放在雪球右侧的实体拍立得与胡桃木相框，可实时换上你们的合照
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭桌面相框弹窗"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#c89b54]/25 bg-[#221915] text-[#cfc0ad] transition-colors hover:border-[#c89b54]/60 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-[240px_1fr]">
          {/* Left: Live miniature preview */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#c89b54]/20 bg-[#0e0a09] p-5">
            <div
              className={`w-[192px] transition-all duration-200 ${
                isPolaroid
                  ? 'rounded-sm bg-[#e9dfcc] p-2.5 pb-4 shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
                  : 'rounded-sm border-[6px] border-[#b88d44] bg-[#e2d4bc] p-2.5 pb-3.5 shadow-[0_12px_28px_rgba(0,0,0,0.65)]'
              }`}
            >
              <div
                className={`relative aspect-[14/15] w-full overflow-hidden ${
                  isPolaroid ? 'border border-black/15' : 'border-2 border-[#9f7531]/65'
                } bg-[#0c2028]`}
              >
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt="桌面相框合照预览"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-between bg-[linear-gradient(180deg,#091822_0%,#153942_55%,#221f27_100%)] p-3 text-center">
                    <span className="text-[10px] tracking-wider text-[#f3e3c6]/85">
                      {keepsake.partnerA} ♥ {keepsake.partnerB}
                    </span>
                    <Sparkles className="h-7 w-7 text-[#8cd8c8]/80" aria-hidden="true" />
                    <span className="text-[10px] text-[#c8d8e6]/80">默认极光冬夜插画</span>
                  </div>
                )}
              </div>
              <div className="mt-2.5 text-center">
                <p className="truncate font-editorial text-xs font-semibold italic text-[#342316]">
                  {caption.trim() || DEFAULT_PHOTO_FRAME.caption}
                </p>
                <p className="mt-0.5 truncate text-[10px] tracking-wide text-[#7a6044] tabular-nums">
                  {dateText.trim() || DEFAULT_PHOTO_FRAME.dateText}
                </p>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-[#9e8f7b]">
              {isPolaroid ? '黄铜夹座 · 圣诞拍立得卡片' : '胡桃木镶金 · 复古支架相框'}
            </p>
          </div>

          {/* Right: Controls & Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="上传桌面相框合照"
              data-testid="photo-frame-file-input"
              onChange={handleFileChange}
              className="sr-only"
            />

            {/* Style switcher */}
            <div>
              <span className="block text-xs font-medium text-[#d6c6b1]">相框款式</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={style === 'polaroid'}
                  onClick={() => handleStyleSwitch('polaroid')}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    style === 'polaroid'
                      ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                      : 'border-[#c89b54]/25 bg-[#201815] text-[#ddd0be] hover:border-[#c89b54]/60'
                  }`}
                >
                  圣诞拍立得
                </button>
                <button
                  type="button"
                  aria-pressed={style === 'brass'}
                  onClick={() => handleStyleSwitch('brass')}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    style === 'brass'
                      ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                      : 'border-[#c89b54]/25 bg-[#201815] text-[#ddd0be] hover:border-[#c89b54]/60'
                  }`}
                >
                  胡桃木镶金相框
                </button>
              </div>
            </div>

            {/* Photo upload */}
            <div>
              <span className="block text-xs font-medium text-[#d6c6b1]">合照照片</span>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/45 bg-[#2d2018] px-3.5 py-2 text-xs font-medium text-[#f7ecdb] transition-colors hover:bg-[#3d2b20]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                  <span>{busy ? '裁剪照片中…' : photoDataUrl ? '更换双人合照' : '上传双人合照'}</span>
                </button>
                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#c89b54]/25 bg-[#1e1714] px-3 py-2 text-xs text-[#c6b7a3] transition-colors hover:border-[#c89b54]/55 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>恢复默认插画</span>
                  </button>
                )}
              </div>
              {uploadError && (
                <p role="alert" className="mt-1.5 text-xs text-[#ef8d96]">
                  {uploadError}
                </p>
              )}
            </div>

            {/* Date input */}
            <div>
              <label htmlFor="frame-date-input" className="block text-xs font-medium text-[#d6c6b1]">
                拍摄 / 纪念日期
              </label>
              <input
                id="frame-date-input"
                type="text"
                maxLength={18}
                value={dateText}
                onChange={(e) => {
                  setDateText(e.target.value);
                  setSavedFeedback(false);
                }}
                placeholder="例如：2024.12.24"
                className="mt-1.5 w-full rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-2 text-sm text-[#f7f0e6] placeholder:text-[#7f705f] focus:border-[#d4a853] focus:outline-none"
              />
              {errors.dateText && (
                <p role="alert" className="mt-1 text-xs text-[#ef8d96]">
                  {errors.dateText}
                </p>
              )}
            </div>

            {/* Caption input */}
            <div>
              <label htmlFor="frame-caption-input" className="block text-xs font-medium text-[#d6c6b1]">
                手写批注短句
              </label>
              <input
                id="frame-caption-input"
                type="text"
                maxLength={26}
                value={caption}
                onChange={(e) => {
                  setCaption(e.target.value);
                  setSavedFeedback(false);
                }}
                placeholder="例如：和你的第一个平安夜"
                className="mt-1.5 w-full rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-2 text-sm text-[#f7f0e6] placeholder:text-[#7f705f] focus:border-[#d4a853] focus:outline-none"
              />
              {errors.caption && (
                <p role="alert" className="mt-1 text-xs text-[#ef8d96]">
                  {errors.caption}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[#b89f76]">
                {savedFeedback ? '已刻印至桌面相框并保存' : '保存后将即时同步至 3D 桌面'}
              </span>
              <button
                type="submit"
                className="rounded-lg bg-[#c89b54] px-4 py-2 text-xs font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad64]"
              >
                保存相框设置
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
