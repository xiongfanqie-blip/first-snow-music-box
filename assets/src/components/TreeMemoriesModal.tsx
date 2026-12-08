import { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Edit3,
  Heart,
  MapPin,
  Snowflake,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import {
  validateTreeMemoryInput,
  type MemoryValidationErrors,
  type OrnamentCharmKind,
  type TreeMemoryOrnament,
} from '../utils/treeMemories';

interface TreeMemoriesModalProps {
  open: boolean;
  memories: TreeMemoryOrnament[];
  activeMemoryId: string;
  onSelectMemory: (id: string) => void;
  onSaveMemory: (
    id: string,
    patch: { title: string; date: string; location: string; story: string }
  ) => void;
  onClose: () => void;
}

function CharmIcon({ kind, className }: { kind: OrnamentCharmKind; className?: string }) {
  switch (kind) {
    case 'bell':
      return <Bell className={className} aria-hidden="true" />;
    case 'snowflake':
      return <Snowflake className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'star':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'ticket':
      return <Ticket className={className} aria-hidden="true" />;
  }
}

export function TreeMemoriesModal({
  open,
  memories,
  activeMemoryId,
  onSelectMemory,
  onSaveMemory,
  onClose,
}: TreeMemoriesModalProps) {
  const activeMemory = memories.find((m) => m.id === activeMemoryId) ?? memories[0];
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(activeMemory.title);
  const [date, setDate] = useState(activeMemory.date);
  const [location, setLocation] = useState(activeMemory.location);
  const [story, setStory] = useState(activeMemory.story);
  const [errors, setErrors] = useState<MemoryValidationErrors>({});

  useEffect(() => {
    setEditing(false);
    setTitle(activeMemory.title);
    setDate(activeMemory.date);
    setLocation(activeMemory.location);
    setStory(activeMemory.story);
    setErrors({});
  }, [activeMemory, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateTreeMemoryInput({ title, date, story });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    onSaveMemory(activeMemory.id, {
      title: title.trim(),
      date: date.trim(),
      location: location.trim(),
      story: story.trim(),
    });
    setEditing(false);
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="tree-memory-title"
      className="fixed inset-x-3 bottom-24 z-30 mx-auto max-w-md rounded-2xl border border-[#c89b54]/38 bg-[#15100e]/96 text-[#f5ece0] shadow-[0_20px_60px_rgba(0,0,0,0.82)] md:inset-x-auto md:bottom-auto md:right-5 md:top-1/2 md:w-[392px] md:-translate-y-1/2"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#c89b54]/20 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#c89b54]/35 bg-[#241b16]"
            style={{ color: activeMemory.accentHex }}
          >
            <CharmIcon kind={activeMemory.kind} className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-medium tracking-wider text-[#c89b54]">
              圣诞树回忆挂饰 · {activeMemory.badge}
            </p>
            <h2 id="tree-memory-title" className="font-editorial text-base font-semibold text-[#f8efe0]">
              {editing ? '编辑这段挂饰回忆' : activeMemory.title}
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭回忆挂饰卡片"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#c89b54]/25 bg-[#221915] text-[#cfc0ad] transition-colors hover:border-[#c89b54]/60 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* 5-Charm Switcher (glides the 3D camera from ornament to ornament) */}
      <div
        role="tablist"
        aria-label="切换圣诞树挂饰"
        className="flex flex-wrap gap-1.5 border-b border-[#c89b54]/15 bg-[#1b1411] px-4 py-2.5"
      >
        {memories.map((item) => {
          const active = item.id === activeMemory.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectMemory(item.id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                  : 'border-[#c89b54]/20 bg-[#231a16] text-[#d1c2ae] hover:border-[#c89b54]/55 hover:text-white'
              }`}
            >
              <CharmIcon kind={item.kind} className="h-3 w-3" />
              <span>{item.badge}</span>
            </button>
          );
        })}
      </div>

      {/* Card Body or Inline Editor */}
      <div className="p-5">
        {!editing ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#bfa98c]">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="h-3.5 w-3.5 text-[#c89b54]" aria-hidden="true" />
                <span>{activeMemory.date}</span>
              </span>
              {activeMemory.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#c89b54]" aria-hidden="true" />
                  <span>{activeMemory.location}</span>
                </span>
              )}
            </div>

            <p className="rounded-xl border border-[#c89b54]/18 bg-[#1d1613] p-4 font-editorial text-sm leading-relaxed text-[#ece1d0]">
              {activeMemory.story}
            </p>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-[#9b8b78]">
                点击树上任意挂饰均可切换视角查看
              </span>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/45 bg-[#2d2018] px-3 py-1.5 text-xs font-medium text-[#f5e7cf] transition-colors hover:bg-[#3d2b20]"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                <span>编辑回忆</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="memory-title-input" className="block text-xs font-medium text-[#d6c6b1]">
                回忆标题
              </label>
              <input
                id="memory-title-input"
                type="text"
                maxLength={24}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-1.5 text-sm text-[#f7f0e6] focus:border-[#d4a853] focus:outline-none"
              />
              {errors.title && (
                <p role="alert" className="mt-1 text-xs text-[#ef8d96]">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="memory-date-input" className="block text-xs font-medium text-[#d6c6b1]">
                  日期
                </label>
                <input
                  id="memory-date-input"
                  type="text"
                  maxLength={18}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-1.5 text-sm text-[#f7f0e6] focus:border-[#d4a853] focus:outline-none"
                />
                {errors.date && (
                  <p role="alert" className="mt-1 text-xs text-[#ef8d96]">
                    {errors.date}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="memory-location-input" className="block text-xs font-medium text-[#d6c6b1]">
                  地点（选填）
                </label>
                <input
                  id="memory-location-input"
                  type="text"
                  maxLength={20}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-1.5 text-sm text-[#f7f0e6] focus:border-[#d4a853] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="memory-story-input" className="block text-xs font-medium text-[#d6c6b1]">
                回忆故事
              </label>
              <textarea
                id="memory-story-input"
                rows={4}
                maxLength={220}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                className="mt-1 w-full resize-none rounded-lg border border-[#c89b54]/28 bg-[#1f1714] px-3 py-2 text-sm leading-relaxed text-[#f7f0e6] focus:border-[#d4a853] focus:outline-none"
              />
              {errors.story && (
                <p role="alert" className="mt-1 text-xs text-[#ef8d96]">
                  {errors.story}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setErrors({});
                }}
                className="rounded-lg border border-[#c89b54]/25 bg-[#1f1714] px-3 py-1.5 text-xs text-[#cfc0ad] hover:text-white"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#c89b54] px-4 py-1.5 text-xs font-semibold text-[#17110c] hover:bg-[#d8ad64]"
              >
                保存回忆
              </button>
            </div>
          </form>
        )}
      </div>
    </aside>
  );
}
