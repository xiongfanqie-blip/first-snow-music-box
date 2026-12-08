import { useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Frame,
  Gem,
  HeartHandshake,
  ImagePlus,
  Mail,
  Music,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MusicBoxMode } from '../audio/musicBoxAudio';
import type {
  BaseFinish,
  CameraPreset,
  TreeLightMode,
} from '../utils/keepsake';
import type { RitualModalTab } from './CoupleRitualsModal';

import type { ParticleTreeMode } from '../scene/particleTreeAddon';

type DockPanel = 'actions' | 'magic' | 'camera' | 'craft';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  musicPlaying: boolean;
  musicMode: MusicBoxMode;
  onToggleMusic: () => void;
  muted: boolean;
  onToggleMute: () => void;
  ringBoxOpen: boolean;
  onToggleRingBox: () => void;
  treeLightMode: TreeLightMode;
  onToggleTreeLights: () => void;
  particleTreeMode: ParticleTreeMode;
  onCycleParticleTree: () => void;
  ribbonLooping: boolean;
  onToggleRibbonLoop: () => void;
  cinemaMode: boolean;
  onToggleCinemaMode: () => void;
  gestureActive: boolean;
  onToggleGesture: () => void;
  auroraFireworks: boolean;
  onToggleAuroraFireworks: () => void;
  starProjection: boolean;
  onToggleStarProjection: () => void;
  micBlowActive: boolean;
  onToggleMicBlow: () => void;
  ringShowcaseActive: boolean;
  onToggleRingShowcase: () => void;
  onTriggerHeartFirework: () => void;
  onTriggerCandleWish: () => void;
  onTriggerSnowShake: () => void;
  onReplayUnbox: () => void;
  onUploadAlbumPhotos: (files: FileList) => void;
  memoriesOpen: boolean;
  onOpenMemories: () => void;
  onOpenPhotoFrame: () => void;
  onOpenPoster: () => void;
  onOpenLetter: (initialTab?: 'read' | 'customize' | 'ideas') => void;
  onOpenRituals: (initialTab?: RitualModalTab) => void;
  cameraPreset: CameraPreset;
  onSelectCamera: (preset: CameraPreset) => void;
  finish: BaseFinish;
  onSelectFinish: (finish: BaseFinish) => void;
  hasCustomBackdrop: boolean;
  backdropBusy: boolean;
  backdropNotice: string | null;
  onUploadBackdrop: (file: File) => void;
  onResetBackdrop: () => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: '桌面全景' },
  { id: 'couple', label: '恋人特写' },
  { id: 'mechanism', label: '黄铜发条' },
  { id: 'keepsake', label: '信笺与戒盒' },
  { id: 'photoframe', label: '桌面相框' },
];

const FINISH_OPTIONS: Array<{ id: BaseFinish; label: string; swatch: string }> = [
  { id: 'walnut_brass', label: '胡桃木 · 黄铜', swatch: '#b98c3e' },
  { id: 'mahogany_rosegold', label: '红木 · 玫瑰金', swatch: '#c98773' },
  { id: 'maple_silver', label: '白枫木 · 复古银', swatch: '#b9c0c8' },
];

export function ControlDock(props: ControlDockProps) {
  const [activePanel, setActivePanel] = useState<DockPanel>('actions');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      props.onUploadBackdrop(file);
    }
    e.target.value = '';
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center px-3"
      aria-label="场景控制栏"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        aria-label="上传窗外背景照片"
        data-testid="backdrop-file-input"
        onChange={handleFileChange}
        className="sr-only"
      />

      {props.backdropNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto mb-1.5 rounded-lg border border-[#c89b54]/40 bg-[#1a1310]/95 px-3.5 py-1.5 text-xs text-[#f3e3c6] shadow-lg"
        >
          {props.backdropNotice}
        </div>
      )}

      {/* Collapse / Expand tab attached cleanly to the top edge of the dock */}
      <button
        type="button"
        onClick={props.onToggleCollapse}
        aria-expanded={!props.collapsed}
        aria-label={props.collapsed ? '显示控制栏' : '隐藏控制栏'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-lg border border-[#c89b54]/25 bg-[#15100e]/92 px-3.5 py-1 text-xs font-medium text-[#d8cbb8] transition-colors hover:border-[#c89b54]/55 hover:text-[#f7f1e7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4a853] whitespace-nowrap shrink-0"
      >
        {props.collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>显示控制栏</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>隐藏控制栏</span>
          </>
        )}
      </button>

      {/* Collapsible unified bottom control dock (solid/rgba surface, zero backdrop-filter over WebGL) */}
      <div
        className={`pointer-events-auto w-full max-w-[1220px] rounded-xl border border-[#c89b54]/28 bg-[#140f0d]/95 px-3 py-2 shadow-[0_14px_36px_rgba(0,0,0,0.65)] transition-all duration-200 ${
          props.collapsed ? 'pointer-events-none translate-y-24 opacity-0 h-0 overflow-hidden py-0 border-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          {/* Segmented panel switch */}
          <div
            role="tablist"
            aria-label="控制面板切换"
            className="inline-flex items-center gap-1 rounded-lg bg-[#201815] p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'actions', label: '互动' },
                { id: 'magic', label: '✨ 魔法特效' },
                { id: 'camera', label: '视角与背景' },
                { id: 'craft', label: '手作材质' },
              ] as const
            ).map((tab) => {
              const active = activePanel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActivePanel(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#d4a853] ${
                    active
                      ? 'bg-[#c89b54] text-[#17110c]'
                      : 'text-[#bfb19e] hover:text-[#f5efe6]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active panel content */}
          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
            {activePanel === 'actions' && (
              <>
                <button
                  type="button"
                  aria-pressed={props.musicPlaying}
                  onClick={props.onToggleMusic}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    props.musicPlaying
                      ? 'border-[#d4a853] bg-[#c89b54] text-[#16100b]'
                      : 'border-[#c89b54]/30 bg-[#1f1714] text-[#e8dccb] hover:border-[#c89b54]/60'
                  }`}
                >
                  <Music className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {props.musicPlaying
                      ? props.musicMode === 'strip'
                        ? '暂停合谱八音'
                        : '暂停八音盒'
                      : props.musicMode === 'strip'
                        ? '奏响合谱纸带'
                        : '上发条八音盒'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.ringBoxOpen}
                  onClick={props.onToggleRingBox}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    props.ringBoxOpen
                      ? 'border-[#b94a56] bg-[#78202a] text-[#fff3f4]'
                      : 'border-[#c89b54]/30 bg-[#1f1714] text-[#e8dccb] hover:border-[#c89b54]/60'
                  }`}
                >
                  <Gem className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{props.ringBoxOpen ? '合上戒指盒' : '打开戒指盒'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.cinemaMode}
                  onClick={props.onToggleCinemaMode}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    props.cinemaMode
                      ? 'border-[#f0c975] bg-[#d4a853] text-[#17110c]'
                      : 'border-[#d4a853]/55 bg-[#2a1f14] text-[#f6e3ba] hover:border-[#f0c975]'
                  }`}
                >
                  <span>🎬 {props.cinemaMode ? '停止运镜' : '电影运镜'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => albumInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/45 bg-[#241a13] px-3 py-1.5 text-xs font-medium text-[#f5e7cf] transition-colors whitespace-nowrap shrink-0 hover:border-[#e3b978] focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[#e3b978]" aria-hidden="true" />
                  <span>换相册照片</span>
                </button>
                <input
                  ref={albumInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      props.onUploadAlbumPhotos(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />

                <button
                  type="button"
                  aria-pressed={props.particleTreeMode !== 'classic'}
                  onClick={props.onCycleParticleTree}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    props.particleTreeMode === 'ice'
                      ? 'border-[#6ee7ff]/75 bg-[#122b3a] text-[#e0f9ff]'
                      : props.particleTreeMode === 'pink'
                        ? 'border-[#ff7ec4]/75 bg-[#38162c] text-[#ffe6f4]'
                        : props.particleTreeMode === 'gold'
                          ? 'border-[#f0c975]/75 bg-[#332612] text-[#fff4d4]'
                          : 'border-[#c89b54]/30 bg-[#1f1714] text-[#e8dccb] hover:border-[#c89b54]/65'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#8ae8ff]" aria-hidden="true" />
                  <span>
                    {props.particleTreeMode === 'ice'
                      ? '粒子树·冰晶蓝'
                      : props.particleTreeMode === 'pink'
                        ? '粒子树·樱花粉'
                        : props.particleTreeMode === 'gold'
                          ? '粒子树·香槟金'
                          : '实体松树'}
                  </span>
                </button>

                {props.particleTreeMode !== 'classic' && (
                  <button
                    type="button"
                    aria-pressed={props.ribbonLooping}
                    onClick={props.onToggleRibbonLoop}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                      props.ribbonLooping
                        ? 'border-[#7de2ff]/65 bg-[#162a36] text-[#dff7ff]'
                        : 'border-[#c89b54]/30 bg-[#1f1714] text-[#c7b8a3] hover:border-[#c89b54]/60'
                    }`}
                  >
                    <span>{props.ribbonLooping ? '流光导轨·循环' : '流光导轨·静谧'}</span>
                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={props.treeLightMode !== 'off'}
                  onClick={props.onToggleTreeLights}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    props.treeLightMode === 'twinkle'
                      ? 'border-[#b9a8e6]/75 bg-[#2a2338] text-[#efe9ff]'
                      : props.treeLightMode === 'off'
                        ? 'border-[#c89b54]/18 bg-[#181210] text-[#8f8272] hover:border-[#c89b54]/45 hover:text-[#d8cbb8]'
                        : 'border-[#c89b54]/40 bg-[#2a1f18] text-[#f5e7cf] hover:border-[#c89b54]/70'
                  }`}
                >
                  <Sparkles
                    className={`h-3.5 w-3.5 ${
                      props.treeLightMode === 'twinkle'
                        ? 'text-[#c9b4f5]'
                        : props.treeLightMode === 'off'
                          ? 'text-[#73675a]'
                          : 'text-[#e6c486]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {props.treeLightMode === 'twinkle'
                      ? '流光彩灯'
                      : props.treeLightMode === 'off'
                        ? '球灯已熄'
                        : '常亮暖灯'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.memoriesOpen}
                  onClick={props.onOpenMemories}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853] ${
                    props.memoriesOpen
                      ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                      : 'border-[#c89b54]/35 bg-[#1f1714] text-[#e8dccb] hover:border-[#c89b54]/65'
                  }`}
                >
                  <Star className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                  <span>回忆挂饰</span>
                </button>

                <button
                  type="button"
                  onClick={props.onOpenPhotoFrame}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#1f1714] px-2.5 py-1.5 text-xs font-medium text-[#e8dccb] transition-colors hover:border-[#c89b54]/65 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  <Frame className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                  <span>桌面相框</span>
                </button>

                <button
                  type="button"
                  onClick={() => props.onOpenLetter('read')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/45 bg-[#312218] px-2.5 py-1.5 text-xs font-medium text-[#f8efe0] transition-colors hover:bg-[#412d20] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                  <span>情书与定制</span>
                </button>

                <button
                  type="button"
                  onClick={() => props.onOpenRituals('capsule')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/55 bg-[#412a1d] px-2.5 py-1.5 text-xs font-medium text-[#fbf1e0] transition-colors hover:bg-[#533625] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  <HeartHandshake className="h-3.5 w-3.5 text-[#ecc785]" aria-hidden="true" />
                  <span>双人共创</span>
                </button>

                <button
                  type="button"
                  onClick={props.onOpenPoster}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4a853]/60 bg-[#362519] px-2.5 py-1.5 text-xs font-medium text-[#fcf3e3] transition-colors hover:bg-[#493221] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  <Camera className="h-3.5 w-3.5 text-[#ecc785]" aria-hidden="true" />
                  <span>纪念海报</span>
                </button>

                <button
                  type="button"
                  onClick={props.onToggleMute}
                  aria-label={props.muted ? '取消静音' : '静音八音盒'}
                  aria-pressed={props.muted}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#c89b54]/25 bg-[#1f1714] text-[#d6c7b4] transition-colors hover:border-[#c89b54]/60 hover:text-[#f5efe6] shrink-0 focus-visible:outline-2 focus-visible:outline-[#d4a853]"
                >
                  {props.muted ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </>
            )}

            {activePanel === 'magic' && (
              <>
                <button
                  type="button"
                  aria-pressed={props.gestureActive}
                  onClick={props.onToggleGesture}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    props.gestureActive
                      ? 'border-[#7de2ff] bg-[#14303e] text-[#e6fbff]'
                      : 'border-[#c89b54]/40 bg-[#1f1714] text-[#f2e4ce] hover:border-[#e3b978]'
                  }`}
                >
                  <span>🖐️ {props.gestureActive ? '关闭隔空手势' : '开启隔空手势'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.auroraFireworks}
                  onClick={props.onToggleAuroraFireworks}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    props.auroraFireworks
                      ? 'border-[#ff96d5] bg-[#3a1630] text-[#ffeaf7]'
                      : 'border-[#c89b54]/40 bg-[#1f1714] text-[#f2e4ce] hover:border-[#e3b978]'
                  }`}
                >
                  <span>🎆 {props.auroraFireworks ? '极光烟花·开' : '极光烟花'}</span>
                </button>

                <button
                  type="button"
                  onClick={props.onTriggerCandleWish}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3b978]/50 bg-[#2b1e14] px-3 py-1.5 text-xs font-medium text-[#fae8c8] transition-colors whitespace-nowrap shrink-0 hover:border-[#f5d590]"
                >
                  <span>🕯️ 吹烛许愿</span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.micBlowActive}
                  onClick={props.onToggleMicBlow}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    props.micBlowActive
                      ? 'border-[#f0c975] bg-[#3c2b14] text-[#fff3d6]'
                      : 'border-[#c89b54]/30 bg-[#1f1714] text-[#d8cbb8] hover:border-[#c89b54]/60'
                  }`}
                >
                  <span>🎤 {props.micBlowActive ? '麦克风吹烛·听' : '麦克风吹烛'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.starProjection}
                  onClick={props.onToggleStarProjection}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    props.starProjection
                      ? 'border-[#8cc8ff] bg-[#152538] text-[#e6f3ff]'
                      : 'border-[#c89b54]/35 bg-[#1f1714] text-[#f2e4ce] hover:border-[#e3b978]'
                  }`}
                >
                  <span>🌌 {props.starProjection ? '星空投影·开' : '星空投影'}</span>
                </button>

                <button
                  type="button"
                  onClick={props.onTriggerSnowShake}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#1f1714] px-3 py-1.5 text-xs font-medium text-[#e8dccb] transition-colors whitespace-nowrap shrink-0 hover:border-[#8ae8ff]"
                >
                  <span>❄️ 摇晃暴雪</span>
                </button>

                <button
                  type="button"
                  aria-pressed={props.ringShowcaseActive}
                  onClick={props.onToggleRingShowcase}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    props.ringShowcaseActive
                      ? 'border-[#f5d590] bg-[#442e12] text-[#fff4d6]'
                      : 'border-[#c89b54]/45 bg-[#241a13] text-[#f6e3ba] hover:border-[#f0c975]'
                  }`}
                >
                  <span>💍 {props.ringShowcaseActive ? '收回钻戒' : '悬空赏戒'}</span>
                </button>

                <button
                  type="button"
                  onClick={props.onTriggerHeartFirework}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff8cc6]/55 bg-[#361428] px-3 py-1.5 text-xs font-medium text-[#ffe6f3] transition-colors whitespace-nowrap shrink-0 hover:border-[#ffadd6]"
                >
                  <span>💖 爱心烟花</span>
                </button>

                <button
                  type="button"
                  onClick={props.onReplayUnbox}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c94a59]/65 bg-[#3d1118] px-3 py-1.5 text-xs font-medium text-[#ffe8eb] transition-colors whitespace-nowrap shrink-0 hover:border-[#ff7c8b]"
                >
                  <span>🎁 礼盒开箱</span>
                </button>
              </>
            )}

            {activePanel === 'camera' && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  {CAMERA_OPTIONS.map((cam) => {
                    const active = props.cameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => props.onSelectCamera(cam.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-[#d4a853] bg-[#c89b54] text-[#17110c]'
                            : 'border-[#c89b54]/25 bg-[#1f1714] text-[#ddd0be] hover:border-[#c89b54]/55'
                        }`}
                      >
                        {cam.label}
                      </button>
                    );
                  })}
                </div>
                <span aria-hidden="true" className="hidden h-4 w-px bg-[#c89b54]/25 lg:inline-block" />
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    disabled={props.backdropBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      props.hasCustomBackdrop
                        ? 'border-[#d4a853] bg-[#36271d] text-[#f5e7cf] hover:bg-[#463225]'
                        : 'border-[#c89b54]/35 bg-[#251b16] text-[#e8dccb] hover:border-[#c89b54]/65'
                    }`}
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                    <span>
                      {props.backdropBusy
                        ? '处理照片中…'
                        : props.hasCustomBackdrop
                          ? '更换背景照片'
                          : '上传背景照片'}
                    </span>
                  </button>
                  {props.hasCustomBackdrop && (
                    <button
                      type="button"
                      onClick={props.onResetBackdrop}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c89b54]/25 bg-[#1f1714] px-2.5 py-1.5 text-xs font-medium text-[#cbbca8] transition-colors hover:border-[#c89b54]/55 hover:text-[#f5efe6] whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>恢复雪夜</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={props.onOpenPhotoFrame}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c89b54]/35 bg-[#251b16] px-2.5 py-1.5 text-xs font-medium text-[#e8dccb] transition-colors hover:border-[#c89b54]/65 whitespace-nowrap shrink-0"
                  >
                    <Frame className="h-3.5 w-3.5 text-[#e6c486]" aria-hidden="true" />
                    <span>定制相框合照</span>
                  </button>
                </div>
              </>
            )}

            {activePanel === 'craft' && (
              <>
                {FINISH_OPTIONS.map((item) => {
                  const active = props.finish === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => props.onSelectFinish(item.id)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#d4a853] bg-[#35261b] text-[#f9f0e1]'
                          : 'border-[#c89b54]/25 bg-[#1f1714] text-[#d5c6b2] hover:border-[#c89b54]/55'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/25"
                        style={{ backgroundColor: item.swatch }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => props.onOpenLetter('ideas')}
                  className="rounded-lg border border-[#c89b54]/45 bg-[#291e17] px-3 py-1.5 text-xs font-medium text-[#f2dfbe] transition-colors hover:bg-[#3a2a20] whitespace-nowrap shrink-0"
                >
                  创客手作灵感
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
