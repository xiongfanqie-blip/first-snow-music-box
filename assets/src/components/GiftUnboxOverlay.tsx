import { useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';

interface GiftUnboxOverlayProps {
  open: boolean;
  partnerA: string;
  partnerB: string;
  onUnboxComplete: () => void;
}

/**
 * Luxury Crimson Velvet & Brushed-Gold Ribbon Gift Box Unboxing Ceremony.
 * Triggered on demand via "🎁 礼盒开箱" (or ?unbox=1 share link) for short-video hooks & partner gifting.
 */
export function GiftUnboxOverlay({
  open,
  partnerA,
  partnerB,
  onUnboxComplete,
}: GiftUnboxOverlayProps) {
  const [opening, setOpening] = useState(false);

  if (!open) return null;

  const handleOpen = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(() => {
      setOpening(false);
      onUnboxComplete();
    }, 980);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090607]/92 backdrop-blur-md transition-opacity duration-700 ${
        opening ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Warm ambient golden spotlight behind gift box */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(216,166,86,0.28)_0%,rgba(122,22,34,0.14)_45%,transparent_72%)] blur-2xl"
      />

      {/* Interactive Luxury Crimson Velvet Gift Box */}
      <button
        type="button"
        onClick={handleOpen}
        className={`group relative flex flex-col items-center focus:outline-none transition-transform duration-700 ${
          opening ? 'scale-110 -translate-y-6' : 'hover:scale-[1.02]'
        }`}
      >
        {/* Gift Box Lid + Silk Ribbon Bow */}
        <div
          className={`relative z-10 h-16 w-64 rounded-t-2xl border border-[#e3b978]/55 bg-gradient-to-b from-[#6b141f] via-[#510d16] to-[#3b080f] shadow-[0_14px_34px_rgba(0,0,0,0.65)] transition-all duration-700 ${
            opening ? '-translate-y-20 -rotate-6 opacity-0' : ''
          }`}
        >
          {/* Gold Satin Horizontal Ribbon on Lid */}
          <div className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gradient-to-r from-[#b88940] via-[#f0cf88] to-[#b88940] opacity-90" />
          {/* Sculpted Ribbon Bow */}
          <div className="absolute -top-7 left-1/2 flex -translate-x-1/2 items-center gap-1">
            <div className="h-7 w-11 -rotate-18 rounded-full border-2 border-[#f2d48f] bg-gradient-to-br from-[#d9a959] to-[#8f6224] shadow-md" />
            <div className="h-6 w-6 rounded-full border border-[#fff0c4] bg-gradient-to-br from-[#f2d28a] to-[#a67630] shadow-inner" />
            <div className="h-7 w-11 rotate-18 rounded-full border-2 border-[#f2d48f] bg-gradient-to-bl from-[#d9a959] to-[#8f6224] shadow-md" />
          </div>
        </div>

        {/* Gift Box Body */}
        <div className="relative -mt-1 flex h-44 w-60 flex-col items-center justify-center rounded-b-2xl border-x border-b border-[#d4a853]/45 bg-gradient-to-b from-[#4a0b13] to-[#260509] shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
          {/* Vertical Gold Satin Ribbon */}
          <div className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gradient-to-r from-[#a67832] via-[#e7c276] to-[#a67832] opacity-85" />

          {/* Engraved Brass Keepsake Tag */}
          <div className="relative z-10 rounded-xl border border-[#e8c682]/75 bg-[#1b120e]/95 px-5 py-3 text-center shadow-[0_6px_22px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-center gap-1.5 text-[10px] tracking-[0.22em] text-[#d8b068] uppercase">
              <Sparkles className="h-3 w-3" />
              <span>EXCLUSIVE KEEPSAKE</span>
            </div>
            <div className="mt-1 font-editorial text-lg font-semibold tracking-wider text-[#f8eedc]">
              {partnerA} ♥ {partnerB}
            </div>
            <div className="mt-0.5 text-[11px] text-[#c7b394]">初雪八音盒 · 专属圣诞礼盒</div>
          </div>
        </div>

        {/* Call to Action Pill */}
        <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#e3b978]/60 bg-[#221610]/90 px-6 py-2.5 text-sm font-medium text-[#f7e7c8] shadow-[0_0_26px_rgba(227,185,120,0.28)] transition-all group-hover:border-[#f5d590] group-hover:bg-[#312016]">
          <Gift className="h-4 w-4 text-[#f0c975]" />
          <span>{opening ? '正在拆开礼盒…' : '轻点解开丝带 · 拆开你的圣诞礼物'}</span>
        </div>
      </button>
    </div>
  );
}
