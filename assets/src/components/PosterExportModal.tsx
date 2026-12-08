import { useEffect, useState } from 'react';
import { Camera, Download, RefreshCw, X } from 'lucide-react';
import type { CoupleKeepsake } from '../utils/keepsake';
import {
  buildPosterFilename,
  composeKeepsakePoster,
  getPosterDimensions,
  type PosterFormat,
  type PosterTheme,
} from '../utils/posterComposer';

interface PosterExportModalProps {
  open: boolean;
  snapshotDataUrl: string | null;
  keepsake: CoupleKeepsake;
  onRecapture: () => void;
  onClose: () => void;
}

export function PosterExportModal({
  open,
  snapshotDataUrl,
  keepsake,
  onRecapture,
  onClose,
}: PosterExportModalProps) {
  const [format, setFormat] = useState<PosterFormat>('postcard');
  const [theme, setTheme] = useState<PosterTheme>('aurora_night');
  const [showQuote, setShowQuote] = useState(true);
  const [quoteText, setQuoteText] = useState(keepsake.letterBody);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuoteText(keepsake.letterBody);
    setDownloadedNotice(false);
  }, [open, keepsake.letterBody]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !snapshotDataUrl) return;
    let cancelled = false;
    setRendering(true);
    setRenderError(null);

    composeKeepsakePoster(snapshotDataUrl, {
      format,
      theme,
      keepsake,
      quoteText,
      showQuote,
    })
      .then((url) => {
        if (!cancelled) {
          setPreviewUrl(url);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : '海报生成失败，请重试');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, snapshotDataUrl, format, theme, keepsake, quoteText, showQuote]);

  if (!open) return null;

  const dims = getPosterDimensions(format);
  const filename = buildPosterFilename(keepsake, format);

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloadedNotice(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="poster-export-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#c89b54]/35 bg-[#16100e] text-[#f5ece0] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#c89b54]/20 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Camera className="h-4.5 w-4.5 text-[#d9ad60]" aria-hidden="true" />
            <div>
              <h2 id="poster-export-title" className="font-editorial text-lg font-semibold text-[#f8efe0]">
                生成圣诞纪念海报与手机壁纸
              </h2>
              <p className="text-xs text-[#b5a591]">
                按当前 3D 视角、流光灯光、铭牌刻字与背景图即时合成高清 PNG
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭纪念海报弹窗"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#c89b54]/25 bg-[#221915] text-[#cfc0ad] transition-colors hover:border-[#c89b54]/60 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-[1fr_320px]">
          {/* Left: High-res Poster Preview */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#c89b54]/20 bg-[#0d0a09] p-4">
            {renderError ? (
              <p role="alert" className="text-sm text-[#ef8d96]">
                {renderError}
              </p>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="圣诞纪念海报预览"
                data-testid="poster-preview-image"
                className="max-h-[58vh] w-auto rounded-lg border border-[#c89b54]/25 shadow-[0_18px_48px_rgba(0,0,0,0.75)]"
              />
            ) : (
              <div className="flex h-72 items-center justify-center text-xs text-[#a99a87]">
                正在渲染高清海报…
              </div>
            )}
            <p className="mt-3 text-xs text-[#9f8f7b] tabular-nums">
              输出尺寸：{dims.width} × {dims.height} px · {rendering ? '更新预览中…' : filename}
            </p>
          </div>

          {/* Right: Style & Caption Controls */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Format selector */}
              <div>
                <span className="block text-xs font-medium text-[#d6c6b1]">导出画幅</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={format === 'postcard'}
                    onClick={() => {
                      setFormat('postcard');
                      setDownloadedNotice(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      format === 'postcard'
                        ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                        : 'border-[#c89b54]/25 bg-[#201815] text-[#ddd0be] hover:border-[#c89b54]/60'
                    }`}
                  >
                    圣诞明信片 (3:4)
                  </button>
                  <button
                    type="button"
                    aria-pressed={format === 'wallpaper'}
                    onClick={() => {
                      setFormat('wallpaper');
                      setDownloadedNotice(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      format === 'wallpaper'
                        ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                        : 'border-[#c89b54]/25 bg-[#201815] text-[#ddd0be] hover:border-[#c89b54]/60'
                    }`}
                  >
                    手机壁纸 (9:16)
                  </button>
                </div>
              </div>

              {/* Theme selector */}
              <div>
                <span className="block text-xs font-medium text-[#d6c6b1]">版式质感</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={theme === 'aurora_night'}
                    onClick={() => {
                      setTheme('aurora_night');
                      setDownloadedNotice(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      theme === 'aurora_night'
                        ? 'border-[#d4a853] bg-[#2a232e] text-[#f6eedf]'
                        : 'border-[#c89b54]/25 bg-[#201815] text-[#cfc0ad] hover:border-[#c89b54]/60'
                    }`}
                  >
                    极光深夜
                  </button>
                  <button
                    type="button"
                    aria-pressed={theme === 'parchment_card'}
                    onClick={() => {
                      setTheme('parchment_card');
                      setDownloadedNotice(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      theme === 'parchment_card'
                        ? 'border-[#d4a853] bg-[#3a2d1f] text-[#f8efe0]'
                        : 'border-[#c89b54]/25 bg-[#201815] text-[#cfc0ad] hover:border-[#c89b54]/60'
                    }`}
                  >
                    羊皮纸贺卡
                  </button>
                </div>
              </div>

              {/* Quote toggle + editor */}
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="poster-quote-input" className="text-xs font-medium text-[#d6c6b1]">
                    海报情书摘录
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#bfa98c]">
                    <input
                      type="checkbox"
                      checked={showQuote}
                      onChange={(e) => setShowQuote(e.target.checked)}
                      className="accent-[#c89b54]"
                    />
                    <span>显示摘录</span>
                  </label>
                </div>
                <textarea
                  id="poster-quote-input"
                  rows={4}
                  maxLength={96}
                  disabled={!showQuote}
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  placeholder="写下一句印在海报下方的圣诞寄语…"
                  className="mt-1.5 w-full resize-none rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-2 text-xs leading-relaxed text-[#f7f0e6] placeholder:text-[#7f705f] focus:border-[#d4a853] focus:outline-none disabled:opacity-45"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#c89b54]/18 pt-4">
              <button
                type="button"
                onClick={() => {
                  setDownloadedNotice(false);
                  onRecapture();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#221915] px-4 py-2 text-xs font-medium text-[#e7dac7] transition-colors hover:border-[#c89b54]/65 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#d9ad60]" aria-hidden="true" />
                <span>重新截取当前 3D 画面</span>
              </button>

              <button
                type="button"
                disabled={!previewUrl || rendering}
                onClick={handleDownload}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#c89b54] px-4 py-2.5 text-sm font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad64] disabled:opacity-50"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>下载高清 PNG</span>
              </button>

              {downloadedNotice && (
                <p role="status" className="text-center text-xs text-[#d9b372]">
                  已开始下载 {filename}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
