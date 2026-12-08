import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { MusicBoxMode } from '../audio/musicBoxAudio';
import type { CoupleKeepsake } from '../utils/keepsake';
import {
  countPartnerNotes,
  encodeRitualsToHash,
  getCapsuleStatus,
  isStripNoteActive,
  STRIP_NOTES,
  STRIP_PRESETS,
  STRIP_SPLIT_COL,
  STRIP_STEPS,
  toggleStripNote,
  validateCapsuleLetter,
  validateWishInput,
  type CoupleRitualsState,
  type WishVoucher,
} from '../utils/coupleRituals';

export type RitualModalTab = 'capsule' | 'strip' | 'wishes';

interface CoupleRitualsModalProps {
  open: boolean;
  initialTab: RitualModalTab;
  keepsake: CoupleKeepsake;
  rituals: CoupleRitualsState;
  musicPlaying: boolean;
  musicMode: MusicBoxMode;
  activeStripStep: number | null;
  onClose: () => void;
  onUpdateRituals: (next: CoupleRitualsState) => void;
  onPreviewNote: (freq: number) => void;
  onPlayStrip: () => void;
  onPauseMusic: () => void;
  onUseSilentNight: () => void;
  onWarmCandle: () => void;
  onChime: () => void;
}

export function CoupleRitualsModal({
  open,
  initialTab,
  keepsake,
  rituals,
  musicPlaying,
  musicMode,
  activeStripStep,
  onClose,
  onUpdateRituals,
  onPreviewNote,
  onPlayStrip,
  onPauseMusic,
  onUseSilentNight,
  onWarmCandle,
  onChime,
}: CoupleRitualsModalProps) {
  const [tab, setTab] = useState<RitualModalTab>(initialTab);
  const [copiedHash, setCopiedHash] = useState(false);

  // Capsule state
  const [activeSeat, setActiveSeat] = useState<'A' | 'B'>('A');
  const [draftA, setDraftA] = useState(rituals.capsule.letterA);
  const [draftB, setDraftB] = useState(rituals.capsule.letterB);
  const [draftUnlockDate, setDraftUnlockDate] = useState(rituals.capsule.unlockDate);
  const [capsuleError, setCapsuleError] = useState<string | null>(null);

  // Wish voucher state
  const [selectedWishId, setSelectedWishId] = useState<string>(rituals.wishes[0]?.id ?? '');
  const [heating, setHeating] = useState(false);
  const [heatProgress, setHeatProgress] = useState(0);
  const [newWishAuthor, setNewWishAuthor] = useState<'A' | 'B'>('A');
  const [newWishTitle, setNewWishTitle] = useState('');
  const [newWishSecret, setNewWishSecret] = useState('');
  const [wishErrors, setWishErrors] = useState<{ title?: string; secretText?: string }>({});
  const heatTimerRef = useRef<number | null>(null);
  const heatLastMsRef = useRef<number>(0);
  const heatValueRef = useRef<number>(0);
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setTab(initialTab);
      setCopiedHash(false);
      setDraftA(rituals.capsule.letterA);
      setDraftB(rituals.capsule.letterB);
      setDraftUnlockDate(rituals.capsule.unlockDate);
      setCapsuleError(null);
      if (rituals.capsule.sealedA && !rituals.capsule.sealedB) {
        setActiveSeat('B');
      } else {
        setActiveSeat('A');
      }
      if (!rituals.wishes.some((w) => w.id === selectedWishId) && rituals.wishes[0]) {
        setSelectedWishId(rituals.wishes[0].id);
      }
      setHeating(false);
      setHeatProgress(0);
      heatValueRef.current = 0;
    }
    wasOpenRef.current = open;
  }, [open, initialTab, rituals, selectedWishId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const activeWish: WishVoucher | undefined =
    rituals.wishes.find((w) => w.id === selectedWishId) ?? rituals.wishes[0];

  // Smooth wall-clock candle-heat reveal loop (reliable across 120Hz GPU & low-FPS software WebGL)
  useEffect(() => {
    if (!open || tab !== 'wishes' || !activeWish || activeWish.revealed) {
      if (heatTimerRef.current !== null) {
        window.clearInterval(heatTimerRef.current);
        heatTimerRef.current = null;
      }
      return;
    }

    if (!heating && heatValueRef.current <= 0.001) {
      return;
    }

    heatLastMsRef.current = performance.now();
    heatTimerRef.current = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - heatLastMsRef.current) / 1000, 0.25);
      heatLastMsRef.current = now;

      if (heating) {
        heatValueRef.current = Math.min(1, heatValueRef.current + dt / 1.05);
      } else {
        heatValueRef.current = Math.max(0, heatValueRef.current - dt / 1.6);
      }
      setHeatProgress(heatValueRef.current);

      if (heatValueRef.current >= 1) {
        if (heatTimerRef.current !== null) {
          window.clearInterval(heatTimerRef.current);
          heatTimerRef.current = null;
        }
        setHeating(false);
        onChime();
        const nextWishes = rituals.wishes.map((w) =>
          w.id === activeWish.id ? { ...w, revealed: true } : w
        );
        onUpdateRituals({ ...rituals, wishes: nextWishes });
      } else if (!heating && heatValueRef.current <= 0.001) {
        if (heatTimerRef.current !== null) {
          window.clearInterval(heatTimerRef.current);
          heatTimerRef.current = null;
        }
      }
    }, 32);

    return () => {
      if (heatTimerRef.current !== null) {
        window.clearInterval(heatTimerRef.current);
        heatTimerRef.current = null;
      }
    };
  }, [open, tab, heating, activeWish, rituals, onUpdateRituals, onChime]);

  if (!open) return null;

  const partnerA = keepsake.partnerA || '林屿';
  const partnerB = keepsake.partnerB || '苏晚';
  const capsuleStatus = getCapsuleStatus(rituals.capsule);
  const stripCounts = countPartnerNotes(rituals.stripSteps);
  const isStripPlaying = musicPlaying && musicMode === 'strip';

  const handleCopyRitualLink = async () => {
    const hash = encodeRitualsToHash(rituals);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.location.hash = hash;
    }
    setCopiedHash(true);
    window.setTimeout(() => setCopiedHash(false), 2600);
  };

  // --- Capsule handlers ---
  const handleSealSeat = (seat: 'A' | 'B') => {
    const text = seat === 'A' ? draftA : draftB;
    const check = validateCapsuleLetter(text);
    if (!check.valid) {
      setCapsuleError(check.error || '请填写信件内容');
      return;
    }
    setCapsuleError(null);
    onChime();
    const nextCapsule =
      seat === 'A'
        ? {
            ...rituals.capsule,
            letterA: draftA.trim(),
            sealedA: true,
            unlockDate: draftUnlockDate,
          }
        : {
            ...rituals.capsule,
            letterB: draftB.trim(),
            sealedB: true,
          };
    onUpdateRituals({ ...rituals, capsule: nextCapsule });
    if (seat === 'A' && !nextCapsule.sealedB) {
      setActiveSeat('B');
    }
  };

  const handleResetCapsule = () => {
    setDraftA('');
    setDraftB('');
    setDraftUnlockDate('');
    setCapsuleError(null);
    setActiveSeat('A');
    onUpdateRituals({
      ...rituals,
      capsule: {
        letterA: '',
        sealedA: false,
        letterB: '',
        sealedB: false,
        unlockDate: '',
      },
    });
  };

  // --- Punched Strip handlers ---
  const handlePunchCell = (row: number, col: number) => {
    const wasActive = isStripNoteActive(rituals.stripSteps, row, col);
    const nextSteps = toggleStripNote(rituals.stripSteps, row, col);
    if (!wasActive) {
      onPreviewNote(STRIP_NOTES[row].freq);
    }
    onUpdateRituals({ ...rituals, stripSteps: nextSteps });
  };

  const handleApplyPreset = (preset: keyof typeof STRIP_PRESETS) => {
    onUpdateRituals({ ...rituals, stripSteps: [...STRIP_PRESETS[preset]] });
  };

  // --- Wish Voucher handlers ---
  const handleDrawRandomUnrevealed = () => {
    const unrevealed = rituals.wishes.filter((w) => !w.revealed && w.id !== activeWish?.id);
    const pool = unrevealed.length > 0 ? unrevealed : rituals.wishes.filter((w) => w.id !== activeWish?.id);
    if (pool.length > 0) {
      const next = pool[Math.floor(Math.random() * pool.length)];
      setSelectedWishId(next.id);
      setHeating(false);
      setHeatProgress(0);
      heatValueRef.current = 0;
    }
  };

  const handleToggleRedeem = (id: string) => {
    onChime();
    const nextWishes = rituals.wishes.map((w) =>
      w.id === id ? { ...w, redeemed: !w.redeemed } : w
    );
    onUpdateRituals({ ...rituals, wishes: nextWishes });
  };

  const handleDeleteWish = (id: string) => {
    if (rituals.wishes.length <= 1) return;
    const nextWishes = rituals.wishes.filter((w) => w.id !== id);
    onUpdateRituals({ ...rituals, wishes: nextWishes });
    if (selectedWishId === id && nextWishes[0]) {
      setSelectedWishId(nextWishes[0].id);
    }
  };

  const handleAddWish = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateWishInput(newWishTitle, newWishSecret);
    if (!check.valid) {
      setWishErrors(check.errors);
      return;
    }
    setWishErrors({});
    const created: WishVoucher = {
      id: `wish-${Date.now()}`,
      author: newWishAuthor,
      title: newWishTitle.trim(),
      secretText: newWishSecret.trim(),
      revealed: false,
      redeemed: false,
    };
    const nextWishes = [created, ...rituals.wishes];
    onUpdateRituals({ ...rituals, wishes: nextWishes });
    setSelectedWishId(created.id);
    setHeating(false);
    setHeatProgress(0);
    heatValueRef.current = 0;
    setNewWishTitle('');
    setNewWishSecret('');
  };

  const startHeating = () => {
    if (!activeWish || activeWish.revealed) return;
    setHeating(true);
    onWarmCandle();
  };

  const stopHeating = () => {
    setHeating(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rituals-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/74 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-[#c89b54]/35 bg-[#17110e] text-[#f5efe6] shadow-[0_24px_64px_rgba(0,0,0,0.78)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#c89b54]/20 px-6 py-4">
          <div className="min-w-0">
            <h2 id="rituals-modal-title" className="font-editorial text-lg font-semibold tracking-wide text-[#f6ebd8]">
              双人共创仪式
            </h2>
            <p className="mt-0.5 text-xs text-[#b5a490]">
              {partnerA} · {partnerB} · 本地自动保存，也可生成链接接力发给对方
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭双人共创窗口"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#c89b54]/25 bg-[#241b17] text-[#d5c5b0] transition-colors hover:border-[#c89b54]/55 hover:text-white shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="双人共创玩法切换"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c89b54]/15 bg-[#130e0c] px-6 py-2.5"
        >
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'capsule', label: '双人时间胶囊' },
                { id: 'strip', label: '打孔纸带合谱' },
                { id: 'wishes', label: '烛火心愿签' },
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

          <button
            type="button"
            onClick={handleCopyRitualLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#221915] px-3 py-1.5 text-xs font-medium text-[#eddcc1] transition-colors hover:border-[#c89b54]/70 whitespace-nowrap"
          >
            {copiedHash ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#9ed6a5]" aria-hidden="true" />
                <span>已复制接力链接</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                <span>复制接力链接发给 TA</span>
              </>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="letter-scroll flex-1 overflow-y-auto px-6 py-5">
          {/* ==================== TAB 1: DUAL-SEAL TIME CAPSULE ==================== */}
          {tab === 'capsule' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c89b54]/15 pb-3">
                <div className="text-xs text-[#cbbba6]">
                  {capsuleStatus === 'draft' && (
                    <span>状态：待 {partnerA} 落笔并盖上第一枚火漆</span>
                  )}
                  {capsuleStatus === 'waiting_b' && (
                    <span>状态：{partnerA} 已封存 · 等待 {partnerB} 写下回信并盖第二枚火漆解锁互看</span>
                  )}
                  {capsuleStatus === 'date_locked' && (
                    <span>
                      状态：双方已合封 · 约定于{' '}
                      <span className="tabular-nums text-[#f2d6a2]">{rituals.capsule.unlockDate}</span>{' '}
                      开启
                    </span>
                  )}
                  {capsuleStatus === 'unlocked' && (
                    <span className="text-[#e9c88b]">状态：双枚火漆已集齐 · 两封信已在烛光下同时拆封</span>
                  )}
                </div>

                {capsuleStatus !== 'unlocked' && (
                  <div className="inline-flex items-center gap-1 rounded-lg bg-[#221915] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSeat('A');
                        setCapsuleError(null);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        activeSeat === 'A'
                          ? 'bg-[#c89b54] text-[#17110c]'
                          : 'text-[#c2b39f] hover:text-[#f5efe6]'
                      }`}
                    >
                      {partnerA} 执笔
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSeat('B');
                        setCapsuleError(null);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        activeSeat === 'B'
                          ? 'bg-[#942632] text-[#fff2f3]'
                          : 'text-[#c2b39f] hover:text-[#f5efe6]'
                      }`}
                    >
                      {partnerB} 回信
                    </button>
                  </div>
                )}
              </div>

              {capsuleStatus === 'unlocked' ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <article className="rounded-xl border border-[#d6c2a1] bg-[#f4ead8] p-5 text-[#342419]">
                      <div className="flex items-center justify-between border-b border-[#cbb591] pb-2.5 text-xs text-[#735840]">
                        <span>{partnerA} 的封存信笺</span>
                        <span className="font-medium text-[#8a6020]">古铜火漆 · 已启封</span>
                      </div>
                      <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#3a2719]">
                        {rituals.capsule.letterA}
                      </p>
                    </article>

                    <article className="rounded-xl border border-[#d6c2a1] bg-[#f4ead8] p-5 text-[#342419]">
                      <div className="flex items-center justify-between border-b border-[#cbb591] pb-2.5 text-xs text-[#735840]">
                        <span>{partnerB} 的圣诞回信</span>
                        <span className="font-medium text-[#8f1822]">绯红火漆 · 已启封</span>
                      </div>
                      <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#3a2719]">
                        {rituals.capsule.letterB}
                      </p>
                    </article>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-[#a99884]">
                      两封信已保存在当前浏览器，点击右上角即可把这份双人合封发给对方珍藏。
                    </p>
                    <button
                      type="button"
                      onClick={handleResetCapsule}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/30 bg-[#221915] px-3.5 py-2 text-xs font-medium text-[#ded0bc] transition-colors hover:border-[#c89b54]/60 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>重新封存一封新胶囊</span>
                    </button>
                  </div>
                </div>
              ) : capsuleStatus === 'date_locked' ? (
                <div className="space-y-4 py-4 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#c89b54]/45 bg-[#291b16] text-[#e8c383]">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-editorial text-lg font-semibold text-[#f5e7cf]">
                    两枚火漆都已盖下，静候约定之日
                  </h3>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[#bfb09d]">
                    {partnerA} 与 {partnerB} 的两封信都已封存妥当。到达{' '}
                    <span className="tabular-nums text-[#f2d6a2]">{rituals.capsule.unlockDate}</span>{' '}
                    当天打开此页面，两封信就会在烛光下同时拆封。
                  </p>
                  <button
                    type="button"
                    onClick={handleResetCapsule}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/30 bg-[#221915] px-3.5 py-2 text-xs font-medium text-[#ded0bc] hover:border-[#c89b54]/60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>清空并重设日期</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Seat A */}
                  {activeSeat === 'A' && (
                    <div className="space-y-4">
                      {rituals.capsule.sealedA ? (
                        <div className="rounded-xl border border-[#c89b54]/30 bg-[#1f1713] p-5">
                          <div className="flex items-center justify-between">
                            <p className="font-editorial text-base font-semibold text-[#f3e3c6]">
                              {partnerA} 的第一枚火漆已封存
                            </p>
                            <Lock className="h-4 w-4 text-[#d4a853]" aria-hidden="true" />
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#bca994]">
                            信件正文已用火漆封起，在 {partnerB} 写完回信并盖上第二枚火漆之前不会透漏内容。你可以复制上方「接力链接」发给 {partnerB}，或直接切到对方视角体验。
                          </p>
                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveSeat('B')}
                              className="rounded-lg bg-[#942632] px-4 py-2 text-xs font-semibold text-[#fff3f4] transition-colors hover:bg-[#ad2e3c]"
                            >
                              切换到 {partnerB} 写回信
                            </button>
                            <button
                              type="button"
                              onClick={handleResetCapsule}
                              className="rounded-lg border border-[#c89b54]/30 bg-[#241b17] px-3.5 py-2 text-xs font-medium text-[#d5c6b3] hover:border-[#c89b54]/60"
                            >
                              撤回重写
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          <div>
                            <label htmlFor="capsule-letter-a" className="block text-xs font-medium text-[#e6d7c1]">
                              {partnerA} 写给 {partnerB} 的秘密信笺
                            </label>
                            <textarea
                              id="capsule-letter-a"
                              rows={4}
                              maxLength={320}
                              value={draftA}
                              onChange={(e) => setDraftA(e.target.value)}
                              placeholder={`写一段只给 ${partnerB} 的圣诞话语，盖章后对方必须也写完回信才能同时拆开…`}
                              className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3.5 py-2.5 text-sm leading-relaxed text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                            />
                          </div>

                          <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                              <label htmlFor="capsule-unlock-date" className="block text-xs text-[#b8a793]">
                                约定解锁日期（留空则双方盖章后立刻互看）
                              </label>
                              <input
                                id="capsule-unlock-date"
                                type="date"
                                value={draftUnlockDate}
                                onChange={(e) => setDraftUnlockDate(e.target.value)}
                                className="mt-1 rounded-lg border border-[#c89b54]/28 bg-[#221a16] px-3 py-1.5 text-xs text-[#f5efe6] tabular-nums focus:border-[#d4a853] focus:outline-none"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => handleSealSeat('A')}
                              className="rounded-lg bg-[#c89b54] px-4 py-2 text-xs font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad68] whitespace-nowrap"
                            >
                              盖上第一枚火漆封存
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Seat B */}
                  {activeSeat === 'B' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-[#c89b54]/15 pb-3 text-xs text-[#b9a894]">
                        <span>
                          {rituals.capsule.sealedA
                            ? `${partnerA} 已封存好第一封信（内容已保密隐藏）`
                            : `${partnerA} 尚未封存第一封信，你可以先写下回信`}
                        </span>
                        <Lock className="h-3.5 w-3.5 text-[#c89b54]" aria-hidden="true" />
                      </div>

                      <div>
                        <label htmlFor="capsule-letter-b" className="block text-xs font-medium text-[#e6d7c1]">
                          {partnerB} 写给 {partnerA} 的圣诞回信
                        </label>
                        <textarea
                          id="capsule-letter-b"
                          rows={4}
                          maxLength={320}
                          value={draftB}
                          onChange={(e) => setDraftB(e.target.value)}
                          placeholder={`写下你想对 ${partnerA} 说的话，按下第二枚绯红火漆即可解锁互看…`}
                          className="mt-1.5 w-full rounded-lg border border-[#c89b54]/30 bg-[#221a16] px-3.5 py-2.5 text-sm leading-relaxed text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleSealSeat('B')}
                          className="rounded-lg bg-[#942632] px-4 py-2 text-xs font-semibold text-[#fff3f4] transition-colors hover:bg-[#ae2f3d] whitespace-nowrap"
                        >
                          {rituals.capsule.sealedA ? '盖上第二枚火漆 · 解锁互看' : '先盖第二枚火漆等待对方'}
                        </button>
                      </div>
                    </div>
                  )}

                  {capsuleError && (
                    <p role="alert" className="text-xs text-[#f08b8b]">
                      {capsuleError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: PUNCHED-PAPER MUSIC BOX STRIP ==================== */}
          {tab === 'strip' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#c5b5a0]">
                <p>
                  点击纸带打孔即刻发声，两人接力编织属于你们的八音盒曲子。
                </p>
                <p className="tabular-nums text-[#dfcfb7]">
                  {partnerA} 前 8 拍 ({stripCounts.aCount} 孔) · {partnerB} 后 8 拍 ({stripCounts.bCount} 孔)
                </p>
              </div>

              {/* Vintage Cream-Parchment Punched Paper Strip */}
              <div className="overflow-x-auto rounded-xl border border-[#c89b54]/40 bg-[#efe2c7] p-3 text-[#3a2819] shadow-inner">
                {/* Partner half headers */}
                <div className="mb-1.5 grid grid-cols-[54px_1fr] items-center gap-2 text-[11px] font-medium">
                  <span className="text-right text-[#7a5d3e]">音阶</span>
                  <div className="grid grid-cols-16 gap-1 text-center">
                    <span className="col-span-8 border-b border-[#b58c47]/50 pb-0.5 text-[#7a541a]">
                      {partnerA} · 第 1–8 拍
                    </span>
                    <span className="col-span-8 border-b border-[#9b303c]/45 pb-0.5 text-[#85212c]">
                      {partnerB} · 第 9–16 拍
                    </span>
                  </div>
                </div>

                {/* 8 tone rows x 16 beat columns */}
                <div className="space-y-1">
                  {STRIP_NOTES.map((note) => (
                    <div key={note.label} className="grid grid-cols-[54px_1fr] items-center gap-2">
                      <div className="flex items-center justify-end gap-1 text-[11px] tabular-nums text-[#6d5237]">
                        <span className="font-semibold">{note.label}</span>
                      </div>

                      <div className="grid grid-cols-16 gap-1">
                        {Array.from({ length: STRIP_STEPS }, (_, col) => {
                          const punched = isStripNoteActive(rituals.stripSteps, note.row, col);
                          const isCurrent = isStripPlaying && activeStripStep === col;
                          const isPartnerB = col >= STRIP_SPLIT_COL;
                          const isMidSeam = col === STRIP_SPLIT_COL;
                          return (
                            <button
                              key={col}
                              type="button"
                              aria-pressed={punched}
                              aria-label={`第 ${col + 1} 拍 ${note.label} 音孔`}
                              onClick={() => handlePunchCell(note.row, col)}
                              className={`relative flex h-7 w-full min-w-[26px] items-center justify-center rounded transition-colors focus-visible:outline-2 focus-visible:outline-[#7a5219] ${
                                isMidSeam ? 'border-l border-[#a5865b]/60' : ''
                              } ${
                                isCurrent
                                  ? 'bg-[#e3b868]/45'
                                  : 'hover:bg-[#d8c199]/55'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`block rounded-full transition-all ${
                                  punched
                                    ? isPartnerB
                                      ? 'h-4 w-4 border-2 border-[#8c1f2b] bg-[#2a1714] shadow-inner'
                                      : 'h-4 w-4 border-2 border-[#8c601c] bg-[#261a11] shadow-inner'
                                    : 'h-1.5 w-1.5 bg-[#b29873]/75'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Beat numbers footer */}
                <div className="mt-1.5 grid grid-cols-[54px_1fr] items-center gap-2 text-[10px] tabular-nums text-[#8a6e4d]">
                  <span className="text-right">节拍</span>
                  <div className="grid grid-cols-16 gap-1 text-center">
                    {Array.from({ length: STRIP_STEPS }, (_, col) => (
                      <span
                        key={col}
                        className={
                          isStripPlaying && activeStripStep === col
                            ? 'font-bold text-[#7c4d0f]'
                            : ''
                        }
                      >
                        {col + 1}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Strip Transport & Preset Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={isStripPlaying ? onPauseMusic : onPlayStrip}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c89b54] px-4 py-2 text-xs font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad68] whitespace-nowrap"
                  >
                    {isStripPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>暂停合谱演奏</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>播放合谱旋律</span>
                      </>
                    )}
                  </button>

                  {musicMode === 'strip' && (
                    <button
                      type="button"
                      onClick={onUseSilentNight}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/30 bg-[#221915] px-3 py-2 text-xs font-medium text-[#e0d2be] transition-colors hover:border-[#c89b54]/60 whitespace-nowrap"
                    >
                      <Music className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>切回经典《平安夜》</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('first_snow')}
                    className="rounded-lg border border-[#c89b54]/25 bg-[#201814] px-2.5 py-1.5 text-xs text-[#d6c6b0] hover:border-[#c89b54]/55"
                  >
                    初雪八音
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('hearth_waltz')}
                    className="rounded-lg border border-[#c89b54]/25 bg-[#201814] px-2.5 py-1.5 text-xs text-[#d6c6b0] hover:border-[#c89b54]/55"
                  >
                    炉火华尔兹
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('empty')}
                    className="rounded-lg border border-[#c89b54]/25 bg-[#201814] px-2.5 py-1.5 text-xs text-[#bfb09d] hover:border-[#c89b54]/55"
                  >
                    清空纸带
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: CANDLE-HEAT WISH VOUCHERS ==================== */}
          {tab === 'wishes' && (
            <div className="space-y-6">
              {/* Active Folded Kraft-Paper Card & Candle Heat Reveal Stage */}
              {activeWish && (
                <div className="space-y-4">
                  <div
                    className="relative overflow-hidden rounded-xl border border-[#bfa173] px-6 py-6 text-[#352315] shadow-inner transition-colors"
                    style={{
                      backgroundColor: '#e5d1ab',
                      backgroundImage: activeWish.revealed
                        ? 'radial-gradient(circle at 50% 88%, rgba(212, 130, 48, 0.22), transparent 70%)'
                        : `radial-gradient(circle at 50% 100%, rgba(232, 138, 42, ${0.08 + heatProgress * 0.44}), rgba(180, 92, 24, ${heatProgress * 0.16}) 52%, transparent 76%)`,
                    }}
                  >
                    <div className="flex items-center justify-between border-b border-[#bfa173]/70 pb-2.5 text-xs text-[#6f5235]">
                      <span>来自 {activeWish.author === 'A' ? partnerA : partnerB} 的心愿签</span>
                      <span>
                        {activeWish.redeemed
                          ? '已收入约会清单'
                          : activeWish.revealed
                            ? '烛火已显字'
                            : '隐形柠檬墨水 · 需烛火烘烤'}
                      </span>
                    </div>

                    <h3 className="font-editorial mt-4 text-lg font-semibold text-[#2d1c10]">
                      {activeWish.title}
                    </h3>

                    {activeWish.revealed ? (
                      <p className="mt-3 text-[15px] leading-relaxed text-[#3a2516]">
                        {activeWish.secretText}
                      </p>
                    ) : (
                      <div className="relative mt-3 min-h-[68px]">
                        <p
                          aria-hidden="true"
                          className="select-none text-[15px] leading-relaxed text-[#4f3117] transition-all duration-75"
                          style={{
                            opacity: 0.06 + heatProgress * 0.94,
                            filter: `blur(${Math.max(0, (1 - heatProgress) * 6.5)}px)`,
                          }}
                        >
                          {activeWish.secretText}
                        </p>
                        {heatProgress < 0.25 && (
                          <p className="pointer-events-none absolute inset-0 flex items-center text-xs text-[#7b5d3e]">
                            纸面只有淡淡折痕与暗纹——按住下方按钮把心愿签凑近烛火烘烤，隐藏字迹会慢慢浮现。
                          </p>
                        )}
                      </div>
                    )}

                    {/* Heat progress hairline */}
                    {!activeWish.revealed && (
                      <div className="mt-4">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#cbb286]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#d48b35] to-[#e86a25] transition-all duration-75"
                            style={{ width: `${Math.round(heatProgress * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Interactive Candle Heat Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {!activeWish.revealed ? (
                      <button
                        type="button"
                        onPointerDown={startHeating}
                        onPointerUp={stopHeating}
                        onPointerLeave={stopHeating}
                        onPointerCancel={stopHeating}
                        onKeyDown={(e) => {
                          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                            e.preventDefault();
                            startHeating();
                          }
                        }}
                        onKeyUp={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            stopHeating();
                          }
                        }}
                        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-all select-none whitespace-nowrap ${
                          heating
                            ? 'bg-[#e38b34] text-[#1a0e05] shadow-[0_0_24px_rgba(235,142,48,0.45)]'
                            : 'bg-[#c89b54] text-[#17110c] hover:bg-[#d8ad68]'
                        }`}
                      >
                        <Flame
                          className={`h-4 w-4 ${heating ? 'animate-pulse text-[#7b1e08]' : ''}`}
                          aria-hidden="true"
                        />
                        <span>
                          {heating
                            ? `正在烛火上烘烤显字… ${Math.round(heatProgress * 100)}%`
                            : '按住靠近烛火烘烤显字'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleRedeem(activeWish.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          activeWish.redeemed
                            ? 'border border-[#b94a56] bg-[#78202a] text-[#fff2f3]'
                            : 'bg-[#c89b54] text-[#17110c] hover:bg-[#d8ad68]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{activeWish.redeemed ? '已盖章收入约会清单' : '盖章收入约会清单'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleDrawRandomUnrevealed}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#231a16] px-3.5 py-2 text-xs font-medium text-[#e6d7c1] transition-colors hover:border-[#c89b54]/65 whitespace-nowrap"
                    >
                      <Shuffle className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                      <span>再抽一张心愿签</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Deck List */}
              <div className="border-t border-[#c89b54]/18 pt-4">
                <p className="text-xs font-medium text-[#d8c8b2]">
                  桌面心愿签叠（共 <span className="tabular-nums">{rituals.wishes.length}</span> 张 · 点击切换）
                </p>
                <div className="mt-2.5 divide-y divide-[#c89b54]/12">
                  {rituals.wishes.map((w) => {
                    const isSelected = w.id === activeWish?.id;
                    return (
                      <div
                        key={w.id}
                        className={`flex items-center justify-between gap-3 py-2.5 px-2 rounded-lg transition-colors ${
                          isSelected ? 'bg-[#251b16]' : 'hover:bg-[#1e1613]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWishId(w.id);
                            setHeating(false);
                            setHeatProgress(0);
                            heatValueRef.current = 0;
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <p className="truncate text-xs font-medium text-[#f2e4ce]">{w.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#a79783]">
                            {w.author === 'A' ? partnerA : partnerB} 偷偷写下 ·{' '}
                            {w.redeemed ? '已收入约会清单' : w.revealed ? '已显字' : '未烘烤显字'}
                          </p>
                        </button>

                        {rituals.wishes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteWish(w.id)}
                            aria-label={`删除心愿签「${w.title}」`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#9a8976] transition-colors hover:bg-[#31231d] hover:text-[#f0a5a5] shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Add New Secret Wish Card Form */}
              <form onSubmit={handleAddWish} noValidate className="border-t border-[#c89b54]/18 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#e6d7c1]">偷偷写一张新的隐形墨水心愿签</p>
                  <div className="inline-flex items-center gap-1 rounded-lg bg-[#221915] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setNewWishAuthor('A')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        newWishAuthor === 'A'
                          ? 'bg-[#c89b54] text-[#17110c]'
                          : 'text-[#baa995] hover:text-[#f5efe6]'
                      }`}
                    >
                      {partnerA} 写
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewWishAuthor('B')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                        newWishAuthor === 'B'
                          ? 'bg-[#942632] text-[#fff2f3]'
                          : 'text-[#baa995] hover:text-[#f5efe6]'
                      }`}
                    >
                      {partnerB} 写
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="new-wish-title" className="block text-[11px] text-[#b9a894]">
                      签面标题
                    </label>
                    <input
                      id="new-wish-title"
                      type="text"
                      maxLength={22}
                      value={newWishTitle}
                      onChange={(e) => setNewWishTitle(e.target.value)}
                      placeholder="例如：陪看跨年电影券"
                      className="mt-1 w-full rounded-lg border border-[#c89b54]/28 bg-[#221a16] px-3 py-1.5 text-xs text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                    />
                    {wishErrors.title && (
                      <p role="alert" className="mt-1 text-[11px] text-[#f08b8b]">
                        {wishErrors.title}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="new-wish-secret" className="block text-[11px] text-[#b9a894]">
                      隐藏心愿内容（烘烤后才可见）
                    </label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id="new-wish-secret"
                        type="text"
                        maxLength={140}
                        value={newWishSecret}
                        onChange={(e) => setNewWishSecret(e.target.value)}
                        placeholder="写下想给对方的兑现承诺或约会惊喜…"
                        className="flex-1 rounded-lg border border-[#c89b54]/28 bg-[#221a16] px-3 py-1.5 text-xs text-[#f5efe6] focus:border-[#d4a853] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#c89b54] px-3.5 py-1.5 text-xs font-semibold text-[#17110c] transition-colors hover:bg-[#d8ad68] whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>塞进签叠</span>
                      </button>
                    </div>
                    {wishErrors.secretText && (
                      <p role="alert" className="mt-1 text-[11px] text-[#f08b8b]">
                        {wishErrors.secretText}
                      </p>
                    )}
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
