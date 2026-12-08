import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Heart, ImagePlus, RotateCcw, X } from 'lucide-react';
import {
  calculateDaysTogether,
  encodeKeepsakeToHash,
  MAKER_COUPLE_IDEAS,
  validateKeepsakeInput,
  type AtmospherePreset,
  type BaseFinish,
  type CameraPreset,
  type CoupleKeepsake,
  type KeepsakeValidationErrors,
  type MakerIdea,
} from '../utils/keepsake';

export type ModalTab = 'read' | 'customize' | 'ideas';

interface LoveLetterModalProps {
  open: boolean;
  initialTab: ModalTab;
  keepsake: CoupleKeepsake;
  finish: BaseFinish;
  atmosphere: AtmospherePreset;
  customBackdrop: string | null;
  backdropBusy: boolean;
  onUploadBackdrop: (file: File) => void;
  onResetBackdrop: () => void;
  onClose: () => void;
  onSaveKeepsake: (updated: CoupleKeepsake) => void;
  onPreviewIdea: (idea: MakerIdea) => void;
  onOpenRingBoxFromLetter: () => void;
}

export function LoveLetterModal({
  open,
  initialTab,
  keepsake,
  finish,
  atmosphere,
  customBackdrop,
  backdropBusy,
  onUploadBackdrop,
  onResetBackdrop,
  onClose,
  onSaveKeepsake,
  onPreviewIdea,
  onOpenRingBoxFromLetter,
}: LoveLetterModalProps) {
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [draft, setDraft] = useState<CoupleKeepsake>(keepsake);
  const [errors, setErrors] = useState<KeepsakeValidationErrors>({});
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const modalFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDraft(keepsake);
      setErrors({});
      setSavedNotice(false);
      setCopiedLink(false);
    }
  }, [open, initialTab, keepsake]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const daysTogether = calculateDaysTogether(keepsake.anniversaryDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateKeepsakeInput(draft);
    if (!result.valid) {
      setErrors(result.errors);
      setSavedNotice(false);
      return;
    }
    setErrors({});
    const cleaned: CoupleKeepsake = {
      partnerA: draft.partnerA.trim(),
      partnerB: draft.partnerB.trim(),
      anniversaryDate: draft.anniversaryDate.trim(),
      plaqueMotto: draft.plaqueMotto.trim() || 'Winter With You',
      letterTitle: draft.letterTitle.trim() || '见字如晤，初雪安暖',
      letterBody: draft.letterBody.trim(),
    };
    onSaveKeepsake(cleaned);
    setSavedNotice(true);
  };

  const handleCopyShareLink = async () => {
    const hash = encodeKeepsakeToHash({ keepsake, finish, atmosphere });
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
    } catch {
      window.location.hash = hash;
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2600);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="letter-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border border-[#c89b54]/35 bg-[#181210] text-[#f5efe6] shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#c89b54]/20 px-6 py-4">
          <div className="min-w-0">
            <h2 id="letter-modal-title" className="font-editorial text-lg font-semibold tracking-wide text-[#f6ebd8]">
              圣诞手作信笺与铭牌
            </h2>
            <p className="mt-0.5 text-xs text-[#b5a490]">
              {keepsake.partnerA} · {keepsake.partnerB}
              {daysTogether ? ` · 相伴第 ${daysTogether} 天` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#c89b54]/25 bg-[#241b17] text-[#d5c5b0] transition-colors hover:border-[#c89b54]/55 hover:text-white shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="信笺与创客功能"
          className="flex items-center gap-2 border-b border-[#c89b54]/15 bg-[#140f0d] px-6 py-2.5"
        >
          {(
            [
              { id: 'read', label: '拆阅圣诞情书' },
              { id: 'customize', label: '铭牌定制与分享' },
              { id: 'ideas', label: '情侣创客礼物灵感' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#c89b54] text-[#17110c]'
                    : 'text-[#bfb19e] hover:bg-[#231a16] hover:text-[#f5efe6]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Modal Body */}
        <div className="letter-scroll flex-1 overflow-y-auto px-6 py-5">
          {tab === 'read' && (
            <div className="space-y-5">
              {/* Warm tactile cotton parchment letter sheet */}
              <article className="rounded-xl border border-[#d6c2a1] bg-[#f4ead8] px-7 py-7 text-[#342419] shadow-inner">
                <div className="flex items-center justify-between border-b border-[#cbb591] pb-3 text-xs text-[#735840]">
                  <span>致 {keepsake.partnerB}</span>
                  <span className="tabular-nums">
                    {keepsake.anniversaryDate.replace(/-/g, '.')}
                    {daysTogether ? ` · 第 ${daysTogether} 天` : ''}
                  </span>
                </div>

                <h3 className="font-editorial mt-5 text-xl font-semibold text-[#2a1b12]">
                  {keepsake.letterTitle}
                </h3>

                <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-[#3e2b1d]">
                  {keepsake.letterBody}
                </p>

                <div className="mt-7 flex items-end justify-between border-t border-[#cbb591]/70 pt-4">
                  <div className="flex items-center gap-2 text-xs text-[#7c5d42]">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#8f1822] text-[#f7dfb9] shadow-sm"
                      aria-hidden="true"
                    >
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </span>
                    <span>{keepsake.plaqueMotto}</span>
                  </div>
                  <div className="text-right">
                    <p className="font-editorial text-base font-semibold text-[#2e1e14]">
                      爱你的 {keepsake.partnerA}
                    </p>
                    <p className="text-xs text-[#7c5d42]">平安夜 · 封存</p>
                  </div>
                </div>
              </article>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onOpenRingBoxFromLetter();
                    onClose();
                  }}
                  className="rounded-lg border border-[#c89b54]/45 bg-[#2c1f18] px-4 py-2 text-xs font-medium text-[#f5e7cf] transition-colors hover:bg-[#3c2b20] whitespace-nowrap"
                >
                  去桌面打开丝绒戒指盒
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('customize')}
                    className="rounded-lg border border-[#c89b54]/30 bg-[#211915] px-4 py-2 text-xs font-medium text-[#e0d2be] transition-colors hover:border-[#c89b54]/60 whitespace-nowrap"
                  >
                    修改铭牌与内容
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c89b54] px-4 py-2 text-xs font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad68] whitespace-nowrap"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>已复制礼物链接</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>复制专属链接送给 TA</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'customize' && (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <p className="text-xs leading-relaxed text-[#bdb09e]">
                保存后将实时激光雕刻到 3D 八音盒底座正面的金属铭牌与桌面火漆信封上，你也可以生成专属链接发给另一半。
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="partner-a" className="block text-xs font-medium text-[#ded0bc]">
                    你的名字（落款）
                  </label>
                  <input
                    id="partner-a"
                    type="text"
                    value={draft.partnerA}
                    onChange={(e) => setDraft({ ...draft, partnerA: e.target.value })}
                    maxLength={16}
                    className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3 py-2 text-sm text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                    placeholder="例如：林屿"
                  />
                  {errors.partnerA && (
                    <p role="alert" className="mt-1 text-xs text-[#f08b8b]">
                      {errors.partnerA}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="partner-b" className="block text-xs font-medium text-[#ded0bc]">
                    TA 的名字（收信人）
                  </label>
                  <input
                    id="partner-b"
                    type="text"
                    value={draft.partnerB}
                    onChange={(e) => setDraft({ ...draft, partnerB: e.target.value })}
                    maxLength={16}
                    className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3 py-2 text-sm text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                    placeholder="例如：苏晚"
                  />
                  {errors.partnerB && (
                    <p role="alert" className="mt-1 text-xs text-[#f08b8b]">
                      {errors.partnerB}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="anniversary-date" className="block text-xs font-medium text-[#ded0bc]">
                    相爱纪念日
                  </label>
                  <input
                    id="anniversary-date"
                    type="date"
                    value={draft.anniversaryDate}
                    onChange={(e) => setDraft({ ...draft, anniversaryDate: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3 py-2 text-sm text-[#f5efe6] tabular-nums focus:border-[#d4a853] focus:outline-none"
                  />
                  {errors.anniversaryDate && (
                    <p role="alert" className="mt-1 text-xs text-[#f08b8b]">
                      {errors.anniversaryDate}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="plaque-motto" className="block text-xs font-medium text-[#ded0bc]">
                    底座铭牌短语
                  </label>
                  <input
                    id="plaque-motto"
                    type="text"
                    value={draft.plaqueMotto}
                    onChange={(e) => setDraft({ ...draft, plaqueMotto: e.target.value })}
                    maxLength={28}
                    className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3 py-2 text-sm text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                    placeholder="例如：Winter With You"
                  />
                  {errors.plaqueMotto && (
                    <p role="alert" className="mt-1 text-xs text-[#f08b8b]">
                      {errors.plaqueMotto}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="letter-title" className="block text-xs font-medium text-[#ded0bc]">
                  信笺标题
                </label>
                <input
                  id="letter-title"
                  type="text"
                  value={draft.letterTitle}
                  onChange={(e) => setDraft({ ...draft, letterTitle: e.target.value })}
                  maxLength={40}
                  className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3 py-2 text-sm text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="letter-body" className="block text-xs font-medium text-[#ded0bc]">
                  圣诞情书正文
                </label>
                <textarea
                  id="letter-body"
                  rows={4}
                  value={draft.letterBody}
                  onChange={(e) => setDraft({ ...draft, letterBody: e.target.value })}
                  maxLength={360}
                  className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3 py-2 text-sm leading-relaxed text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                />
                {errors.letterBody && (
                  <p role="alert" className="mt-1 text-xs text-[#f08b8b]">
                    {errors.letterBody}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[#c89b54]/22 bg-[#140f0d] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {customBackdrop ? (
                      <img
                        src={customBackdrop}
                        alt="当前缓存的窗外背景照片"
                        className="h-11 w-20 rounded-md border border-[#c89b54]/35 object-cover shrink-0"
                      />
                    ) : (
                      <div className="flex h-11 w-20 items-center justify-center rounded-md border border-dashed border-[#c89b54]/30 bg-[#1e1714] text-[11px] text-[#9f8f7c] shrink-0">
                        默认雪夜
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#eadbc6]">窗外回忆照片（本地自动缓存）</p>
                      <p className="mt-0.5 text-[11px] text-[#a59581]">
                        上传合影或旅行夜景替换木窗背景，刷新页面后仍会自动保留。
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={modalFileRef}
                      type="file"
                      accept="image/*"
                      aria-label="从定制窗口上传窗外背景照片"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onUploadBackdrop(file);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={backdropBusy}
                      onClick={() => modalFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/40 bg-[#251b16] px-3 py-1.5 text-xs font-medium text-[#f2e2c8] transition-colors hover:border-[#c89b54]/70 whitespace-nowrap"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                      <span>{backdropBusy ? '处理中…' : customBackdrop ? '更换照片' : '上传照片'}</span>
                    </button>
                    {customBackdrop && (
                      <button
                        type="button"
                        onClick={onResetBackdrop}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#c89b54]/25 bg-[#1e1613] px-2.5 py-1.5 text-xs font-medium text-[#c5b5a0] transition-colors hover:border-[#c89b54]/55 hover:text-[#f5efe6] whitespace-nowrap"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>恢复默认</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-[#9ed6a5]" aria-live="polite">
                  {savedNotice ? '已实时更新至 3D 黄铜铭牌与火漆信封' : ''}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/40 bg-[#241b17] px-3.5 py-2 text-xs font-medium text-[#e6d7c1] transition-colors hover:border-[#c89b54]/70 whitespace-nowrap"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedLink ? '链接已复制' : '复制分享链接'}</span>
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#c89b54] px-4 py-2 text-xs font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad68] whitespace-nowrap"
                  >
                    应用到 3D 铭牌
                  </button>
                </div>
              </div>
            </form>
          )}

          {tab === 'ideas' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-[#c6b8a5]">
                如果你想把这份 3D 创意进一步做成送给男/女朋友的实体创客手作礼物，以下是 4 个兼顾写实美学与互动仪式感的实现方案。点击任意方案可在 3D 场景中切换对应光影与材质预览：
              </p>

              <div className="divide-y divide-[#c89b54]/15">
                {MAKER_COUPLE_IDEAS.map((idea) => (
                  <div key={idea.id} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-editorial text-base font-semibold text-[#f5e7cf]">
                        {idea.number}. {idea.title}
                      </h3>
                      <span className="text-xs text-[#b5a38d]">{idea.subtitle}</span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#d9ccb9]">{idea.concept}</p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-[#9e8e7a]">材料清单：{idea.materials}</p>
                      <button
                        type="button"
                        onClick={() => {
                          onPreviewIdea(idea);
                          onClose();
                        }}
                        className="rounded-lg border border-[#c89b54]/40 bg-[#271d17] px-3 py-1.5 text-xs font-medium text-[#f0dec0] transition-colors hover:bg-[#382920] whitespace-nowrap shrink-0"
                      >
                        在 3D 中预览此方案
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
