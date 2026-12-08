import { useCallback, useEffect, useRef, useState } from 'react';
import { MusicBoxAudio, type MusicBoxMode } from './audio/musicBoxAudio';
import { ControlDock } from './components/ControlDock';
import { CoupleRitualsModal, type RitualModalTab } from './components/CoupleRitualsModal';
import { LoveLetterModal, type ModalTab } from './components/LoveLetterModal';
import { PhotoFrameModal } from './components/PhotoFrameModal';
import { PosterExportModal } from './components/PosterExportModal';
import { TreeMemoriesModal } from './components/TreeMemoriesModal';
import { GiftUnboxOverlay } from './components/GiftUnboxOverlay';
import { SimulatedGestureHud, type SimGestureState } from './components/SimulatedGestureHud';
import { SnowGlobeScene, type HotspotAction } from './scene/SnowGlobeScene';
import type { ParticleTreeMode, TreeCustomConfig } from './scene/particleTreeAddon';
import type { FigurineMode } from './scene/funnyFigurinesAddon';

const DEFAULT_CUSTOM_TREE: TreeCustomConfig = {
  primaryHex: '#52d4ff',
  accentHex: '#e6f9ff',
  brightness: 1.0,
  flowSpeed: 1.0,
  treeScale: 1.0,
  topper: 'star',
  snowIntensity: 1.4,
  syncAurora: true,
};

function hslToHex(h: number, s: number, l: number): string {
  const sN = s / 100;
  const lN = l / 100;
  const c = (1 - Math.abs(2 * lN - 1)) * sN;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lN - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
import {
  CandleMicBlowDetector,
  MusicBoxGestureController,
} from './utils/handGestureController';
import {
  calculateDaysTogether,
  decodeKeepsakeFromHash,
  DEFAULT_KEEPSAKE,
  encodeKeepsakeToHash,
  type AtmospherePreset,
  type BaseFinish,
  type CameraPreset,
  type CoupleKeepsake,
  type MakerIdea,
  type TreeLightMode,
} from './utils/keepsake';

import {
  clearBackdropPhoto,
  loadBackdropPhoto,
  processUploadedBackdropFile,
  saveBackdropPhoto,
} from './utils/backdropStorage';
import {
  cloneDefaultRituals,
  decodeRitualsFromHash,
  getCapsuleStatus,
  loadRitualsFromStorage,
  saveRitualsToStorage,
  type CoupleRitualsState,
} from './utils/coupleRituals';
import {
  loadPhotoFrameConfig,
  savePhotoFrameConfig,
  type PhotoFrameConfig,
} from './utils/photoFrameStorage';
import {
  loadTreeMemories,
  saveTreeMemories,
  updateTreeMemoryById,
  type TreeMemoryOrnament,
} from './utils/treeMemories';

function getInitialGiftState() {
  const cachedBackdrop = loadBackdropPhoto();
  const cachedPhotoFrame = loadPhotoFrameConfig();
  const cachedMemories = loadTreeMemories();
  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const sharedRituals = hash ? decodeRitualsFromHash(hash) : null;
  const initialRituals = sharedRituals ?? loadRitualsFromStorage() ?? cloneDefaultRituals();
  if (sharedRituals) {
    saveRitualsToStorage(sharedRituals);
  }

  if (hash) {
    const decoded = decodeKeepsakeFromHash(hash);
    if (decoded) {
      return {
        ...decoded,
        atmosphere: 'aurora' as AtmospherePreset,
        customBackdrop: cachedBackdrop,
        photoFrame: cachedPhotoFrame,
        treeMemories: cachedMemories,
        rituals: initialRituals,
        openRitualsOnBoot: Boolean(sharedRituals),
      };
    }
  }
  return {
    keepsake: DEFAULT_KEEPSAKE,
    finish: 'walnut_brass' as BaseFinish,
    atmosphere: 'aurora' as AtmospherePreset,
    customBackdrop: cachedBackdrop,
    photoFrame: cachedPhotoFrame,
    treeMemories: cachedMemories,
    rituals: initialRituals,
    openRitualsOnBoot: Boolean(sharedRituals),
  };
}

export default function App() {
  const initialState = useRef(getInitialGiftState()).current;
  const atmosphere: AtmospherePreset = 'aurora';

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SnowGlobeScene | null>(null);
  const audioRef = useRef<MusicBoxAudio | null>(null);

  const [keepsake, setKeepsake] = useState<CoupleKeepsake>(initialState.keepsake);
  const [finish, setFinish] = useState<BaseFinish>(initialState.finish);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMode, setMusicMode] = useState<MusicBoxMode>('silent_night');
  const [activeStripStep, setActiveStripStep] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const [ringBoxOpen, setRingBoxOpen] = useState(false);
  const [treeLightMode, setTreeLightMode] = useState<TreeLightMode>('twinkle');
  const [particleTreeMode, setParticleTreeMode] = useState<ParticleTreeMode>('ice');
  const [figurineMode, setFigurineMode] = useState<FigurineMode>('couple');
  const [customTree, setCustomTree] = useState<TreeCustomConfig>(DEFAULT_CUSTOM_TREE);
  const [ribbonLooping, setRibbonLooping] = useState(true);
  const isRecordMode =
    typeof window !== 'undefined' && window.location.search.includes('record=1');
  const [cinemaMode, setCinemaMode] = useState(false);
  const [showSimGestureHud, setShowSimGestureHud] = useState(true);
  const [simGestureState, setSimGestureState] = useState<SimGestureState>({
    stage: 'unbox',
    timeSec: 0,
    durationSec: 45,
    label: '👆 轻点拆开礼盒',
    subtitle: '上发条 · 点亮初雪',
  });
  const [auroraFireworks, setAuroraFireworks] = useState(false);
  const [starProjection, setStarProjection] = useState(false);
  const [gestureActive, setGestureActive] = useState(false);
  const [micBlowActive, setMicBlowActive] = useState(false);
  const [ringShowcaseActive, setRingShowcaseActive] = useState(false);
  const [unboxOpen, setUnboxOpen] = useState(() =>
    typeof window !== 'undefined' && window.location.search.includes('unbox=1')
  );
  const [magicToast, setMagicToast] = useState<string | null>(null);

  const gestureCtrlRef = useRef<MusicBoxGestureController | null>(null);
  const micBlowRef = useRef<CandleMicBlowDetector | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const magicToastTimerRef = useRef<number | null>(null);

  const showMagicToast = useCallback((msg: string) => {
    setMagicToast(msg);
    if (magicToastTimerRef.current) window.clearTimeout(magicToastTimerRef.current);
    magicToastTimerRef.current = window.setTimeout(() => setMagicToast(null), 3600);
  }, []);
  const [candleBreezeCount, setCandleBreezeCount] = useState(0);
  const [customBackdrop, setCustomBackdrop] = useState<string | null>(initialState.customBackdrop);
  const [backdropBusy, setBackdropBusy] = useState(false);
  const [backdropNotice, setBackdropNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [letterModalOpen, setLetterModalOpen] = useState(false);
  const [letterModalTab, setLetterModalTab] = useState<ModalTab>('read');
  const [rituals, setRituals] = useState<CoupleRitualsState>(initialState.rituals);
  const [ritualsModalOpen, setRitualsModalOpen] = useState(initialState.openRitualsOnBoot);
  const [ritualsModalTab, setRitualsModalTab] = useState<RitualModalTab>('capsule');
  const [photoFrame, setPhotoFrame] = useState<PhotoFrameConfig>(initialState.photoFrame);
  const [photoFrameModalOpen, setPhotoFrameModalOpen] = useState(false);
  const [treeMemories, setTreeMemories] = useState<TreeMemoryOrnament[]>(initialState.treeMemories);
  const [memoriesModalOpen, setMemoriesModalOpen] = useState(false);
  const [activeMemoryId, setActiveMemoryId] = useState<string>(initialState.treeMemories[0].id);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [posterSnapshotUrl, setPosterSnapshotUrl] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Refs so Three.js event callbacks never require remounting the WebGL canvas
  const musicPlayingRef = useRef(musicPlaying);
  musicPlayingRef.current = musicPlaying;
  const ringBoxOpenRef = useRef(ringBoxOpen);
  ringBoxOpenRef.current = ringBoxOpen;
  const treeLightModeRef = useRef(treeLightMode);
  treeLightModeRef.current = treeLightMode;
  const particleTreeModeRef = useRef(particleTreeMode);
  particleTreeModeRef.current = particleTreeMode;

  const handleToggleMusic = useCallback(() => {
    const next = !musicPlayingRef.current;
    setMusicPlaying(next);
    sceneRef.current?.setMusicPlaying(next);
    if (next) {
      audioRef.current?.start();
    } else {
      audioRef.current?.stop();
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleRingBox = useCallback(() => {
    const next = !ringBoxOpenRef.current;
    setRingBoxOpen(next);
    sceneRef.current?.setRingBoxOpen(next);
    if (next) {
      setCameraPreset('keepsake');
      sceneRef.current?.setCameraPreset('keepsake');
    }
  }, []);

  const handleToggleTreeLights = useCallback(() => {
    const curr = treeLightModeRef.current;
    const next: TreeLightMode =
      curr === 'twinkle' ? 'warm_steady' : curr === 'warm_steady' ? 'off' : 'twinkle';
    setTreeLightMode(next);
    sceneRef.current?.setTreeLightMode(next);
  }, []);

  const handleCycleParticleTree = useCallback(() => {
    const order: ParticleTreeMode[] = ['ice', 'pink', 'gold', 'classic'];
    const curr = particleTreeModeRef.current;
    const next = order[(order.indexOf(curr) + 1) % order.length];
    setParticleTreeMode(next);
    sceneRef.current?.setParticleTreeMode(next);
    if (next === 'ice') setCustomTree((c) => ({ ...c, primaryHex: '#52d4ff', accentHex: '#e6f9ff' }));
    else if (next === 'pink') setCustomTree((c) => ({ ...c, primaryHex: '#ff4da2', accentHex: '#ffd1ea' }));
    else if (next === 'gold') setCustomTree((c) => ({ ...c, primaryHex: '#ffcc52', accentHex: '#70f5c8' }));
  }, []);

  const handleSetParticleTreeMode = useCallback((mode: ParticleTreeMode) => {
    setParticleTreeMode(mode);
    sceneRef.current?.setParticleTreeMode(mode);
    if (mode !== 'classic') {
      sceneRef.current?.setCustomTreeStyle(customTree);
    }
    audioRef.current?.playSnowChime();
  }, [customTree]);

  const handleUpdateCustomTree = useCallback((patch: Partial<TreeCustomConfig>) => {
    setCustomTree((prev) => {
      const next = { ...prev, ...patch };
      if (patch.primaryHex || patch.accentHex) {
        setParticleTreeMode((m) => (m === 'classic' ? 'ice' : m));
      }
      sceneRef.current?.setCustomTreeStyle(next);
      return next;
    });
  }, []);

  const handleUploadTopperPhoto = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        sceneRef.current?.setTopperPhotoUrl(reader.result);
        handleUpdateCustomTree({ topper: 'photo' });
        setMagicToast('🖼️ 已更换树顶专属照片！');
        window.setTimeout(() => setMagicToast(null), 2600);
      }
    };
    reader.readAsDataURL(file);
  }, [handleUpdateCustomTree]);

  const handleCycleFigurineMode = useCallback(() => {
    setFigurineMode((prev) => {
      const order: FigurineMode[] = ['couple', 'dragon', 'penguin', 'frog', 'cat', 'panda'];
      const idx = order.indexOf(prev);
      const next = order[(idx + 1) % order.length];
      sceneRef.current?.setFigurineMode(next);
      const toastMap: Record<FigurineMode, string> = {
        couple: '💑 已切回浪漫恋人木偶',
        dragon: '🦖 搞笑模式：肥肚小黄龙双宝上线！',
        penguin: '🐧 搞笑模式：胖企鹅 & 竹蜻蜓小黄鸭！',
        frog: '🐸 搞笑模式：墨镜端咖啡摸鱼蛙！',
        cat: '🐱 搞笑模式：戴皇冠暴躁橘猫大爷！',
        panda: '🐼 搞笑模式：抱竹笋摇摆胖熊猫！',
        custom: '🧸 自定义导入玩偶已上线！',
      };
      setMagicToast(toastMap[next]);
      window.setTimeout(() => setMagicToast(null), 2600);
      audioRef.current?.playSnowChime();
      return next;
    });
  }, []);

  const handleUploadCustomFigurine = useCallback(async (file: File) => {
    try {
      await sceneRef.current?.setCustomFigurineFile(file);
      setFigurineMode('custom');
      setMagicToast(`🧸 已导入自定义角色：${file.name}`);
      window.setTimeout(() => setMagicToast(null), 2800);
      audioRef.current?.playSnowChime();
    } catch {
      setMagicToast('⚠️ 角色文件读取失败，请上传 PNG/JPG 图片或 GLB 模型');
      window.setTimeout(() => setMagicToast(null), 2800);
    }
  }, []);

  const handleRandomizeDualColor = useCallback(() => {
    const h1 = Math.floor(Math.random() * 360);
    const h2 = (h1 + 95 + Math.floor(Math.random() * 110)) % 360;
    const primaryHex = hslToHex(h1, 88, 60);
    const accentHex = hslToHex(h2, 92, 74);
    handleUpdateCustomTree({ primaryHex, accentHex });
    audioRef.current?.playSnowChime();
  }, [handleUpdateCustomTree]);

  const handleResetCustomTree = useCallback(() => {
    setCustomTree(DEFAULT_CUSTOM_TREE);
    setParticleTreeMode('ice');
    sceneRef.current?.setParticleTreeMode('ice');
    sceneRef.current?.setCustomTreeStyle(DEFAULT_CUSTOM_TREE);
    audioRef.current?.playSnowChime();
  }, []);

  const handleToggleRibbonLoop = useCallback(() => {
    setRibbonLooping((prev) => {
      const next = !prev;
      sceneRef.current?.setParticleRibbonLoop(next);
      return next;
    });
  }, []);

  const handleToggleAuroraFireworks = useCallback(() => {
    setAuroraFireworks((prev) => {
      const next = !prev;
      sceneRef.current?.setAuroraFireworks(next);
      if (next) showMagicToast('🎆 窗外流动极光与跨年烟花已点亮');
      return next;
    });
  }, [showMagicToast]);

  const handleToggleStarProjection = useCallback(() => {
    setStarProjection((prev) => {
      const next = !prev;
      sceneRef.current?.setStarProjection(next);
      if (next) showMagicToast('🌌 暗房星空雪花投影已开启');
      return next;
    });
  }, [showMagicToast]);

  const handleTriggerCandleWish = useCallback(() => {
    sceneRef.current?.triggerCandleWish();
    audioRef.current?.playSnowChime();
    showMagicToast('🕯️ 烛火已吹灭 · 暖金许愿萤火升起，5 秒后自动复燃');
  }, [showMagicToast]);

  const handleTriggerSnowShake = useCallback(() => {
    sceneRef.current?.triggerSnowShake(1.3);
    audioRef.current?.playSnowChime();
    showMagicToast('❄️ 暴风雪漩涡已触发！');
  }, [showMagicToast]);

  const handleToggleRingShowcase = useCallback(() => {
    setRingShowcaseActive((prev) => {
      const next = !prev;
      if (next) setRingBoxOpen(true);
      sceneRef.current?.setRingShowcase(next);
      audioRef.current?.playSnowChime();
      showMagicToast(next ? '💍 钻戒已悬空递到镜头前 3D 特写' : '💍 钻戒已优雅落回丝绒盒');
      return next;
    });
  }, [showMagicToast]);

  const handleTriggerHeartFirework = useCallback(() => {
    setParticleTreeMode('pink');
    sceneRef.current?.setParticleTreeMode('pink');
    sceneRef.current?.launchHeartFirework();
    audioRef.current?.playSnowChime();
    showMagicToast('💖 粉色心形烟花绽放 · 樱花粉粒子树点亮！');
  }, [showMagicToast]);

  const handleToggleMicBlow = useCallback(async () => {
    if (micBlowActive) {
      micBlowRef.current?.stop();
      setMicBlowActive(false);
      showMagicToast('🎤 已关闭麦克风吹烛监听');
      return;
    }
    if (!micBlowRef.current) micBlowRef.current = new CandleMicBlowDetector();
    const ok = await micBlowRef.current.start(
      () => {
        sceneRef.current?.triggerCandleWish();
        audioRef.current?.playSnowChime();
        showMagicToast('🕯️ 检测到吹气！许愿萤火已升起');
      },
      (errMsg) => showMagicToast(errMsg)
    );
    if (ok) {
      setMicBlowActive(true);
      showMagicToast('🎤 请对着麦克风轻轻吹一口气，吹灭烛火许愿！');
    }
  }, [micBlowActive, showMagicToast]);

  const handleToggleGesture = useCallback(async () => {
    if (gestureActive) {
      gestureCtrlRef.current?.stop();
      setGestureActive(false);
      showMagicToast('已关闭隔空手势操控');
      return;
    }
    if (!gestureCtrlRef.current) gestureCtrlRef.current = new MusicBoxGestureController();
    setGestureActive(true);
    window.setTimeout(async () => {
      if (!camVideoRef.current || !camCanvasRef.current || !gestureCtrlRef.current) return;
      const ok = await gestureCtrlRef.current.start(camVideoRef.current, camCanvasRef.current, {
        onShakeSnow: () => sceneRef.current?.triggerSnowShake(1.1),
        onFistReleaseMagic: () => {
          setRingBoxOpen(true);
          sceneRef.current?.setRingBoxOpen(true);
          sceneRef.current?.launchFirework();
          audioRef.current?.playSnowChime();
        },
        onWaveNextStyle: () => {
          setParticleTreeMode((prev) => {
            const order: ParticleTreeMode[] = ['ice', 'pink', 'gold', 'classic'];
            const next = order[(order.indexOf(prev) + 1) % order.length];
            sceneRef.current?.setParticleTreeMode(next);
            return next;
          });
          sceneRef.current?.nextAlbumPhotoOnDesk();
        },
        onPinchRing: (active) => {
          setRingShowcaseActive(active);
          if (active) setRingBoxOpen(true);
          sceneRef.current?.setRingShowcase(active);
          if (active) audioRef.current?.playSnowChime();
        },
        onTwoHandHeart: () => {
          setParticleTreeMode('pink');
          sceneRef.current?.setParticleTreeMode('pink');
          sceneRef.current?.launchHeartFirework();
          audioRef.current?.playSnowChime();
        },
        onTwoHandCupOrbit: (nx, ny) => {
          sceneRef.current?.applyGestureOrbit(nx, ny);
        },
        onStatus: (text) => showMagicToast(text),
      });
      if (!ok) setGestureActive(false);
    }, 60);
  }, [gestureActive, showMagicToast]);

  const handleUnboxComplete = useCallback(() => {
    setUnboxOpen(false);
    setMusicPlaying(true);
    sceneRef.current?.setMusicPlaying(true);
    audioRef.current?.start();
    sceneRef.current?.setParticleTreeMode('ice');
    sceneRef.current?.launchFirework();
    sceneRef.current?.triggerSnowShake(0.9);
    showMagicToast('🎁 礼盒已开启 · 圣诞初雪八音盒为你点亮');
  }, [showMagicToast]);

  useEffect(() => {
    return () => {
      gestureCtrlRef.current?.stop();
      micBlowRef.current?.stop();
    };
  }, []);

  const handleToggleCinemaMode = useCallback(() => {
    setCinemaMode((prev) => {
      const next = !prev;
      sceneRef.current?.setCinemaMode(next);
      setDockCollapsed(next);
      if (next) {
        setMusicPlaying(true);
      }
      return next;
    });
  }, []);

  const handleOpenLetter = useCallback((tab: ModalTab = 'read') => {
    setLetterModalTab(tab);
    setLetterModalOpen(true);
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleSelectFinish = useCallback((next: BaseFinish) => {
    setFinish(next);
    sceneRef.current?.setFinish(next);
  }, []);

  const handleSaveKeepsake = useCallback(
    (updated: CoupleKeepsake) => {
      setKeepsake(updated);
      sceneRef.current?.updateKeepsakeTextures(updated);
      const hash = encodeKeepsakeToHash({ keepsake: updated, finish, atmosphere });
      window.history.replaceState(null, '', hash);
    },
    [finish]
  );

  const handlePreviewIdea = useCallback((idea: MakerIdea) => {
    setFinish(idea.finish);
    sceneRef.current?.setFinish(idea.finish);
    setCameraPreset(idea.camera);
    sceneRef.current?.setCameraPreset(idea.camera);
    if (idea.id === 'wax-seal-ring') {
      setRingBoxOpen(true);
      sceneRef.current?.setRingBoxOpen(true);
    } else if (idea.id === 'nfc-musicbox' && !musicPlayingRef.current) {
      setMusicPlaying(true);
      sceneRef.current?.setMusicPlaying(true);
      audioRef.current?.start();
    } else if (idea.id === 'synced-lamps') {
      setTreeLightMode('twinkle');
      sceneRef.current?.setTreeLightMode('twinkle');
    }
  }, []);

  const showBackdropNotice = useCallback((msg: string) => {
    setBackdropNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setBackdropNotice(null);
      noticeTimerRef.current = null;
    }, 3400);
  }, []);

  const handleUploadBackdrop = useCallback(
    async (file: File) => {
      setBackdropBusy(true);
      try {
        const dataUrl = await processUploadedBackdropFile(file);
        setCustomBackdrop(dataUrl);
        sceneRef.current?.setCustomBackdrop(dataUrl);
        const persisted = saveBackdropPhoto(dataUrl);
        if (persisted.ok) {
          showBackdropNotice('已换上你的窗外背景照片，并自动缓存到本地');
        } else {
          showBackdropNotice(persisted.error || '照片已生效（本地缓存空间不足）');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '照片处理失败，请重试';
        showBackdropNotice(msg);
      } finally {
        setBackdropBusy(false);
      }
    },
    [showBackdropNotice]
  );

  const handleResetBackdrop = useCallback(() => {
    clearBackdropPhoto();
    setCustomBackdrop(null);
    sceneRef.current?.setCustomBackdrop(null);
    showBackdropNotice('已恢复默认圣诞雪夜窗景');
  }, [showBackdropNotice]);

  const handleCandleBreeze = useCallback(() => {
    sceneRef.current?.triggerCandleBreeze(0.92);
    setCandleBreezeCount((c) => c + 1);
  }, []);

  const handleUploadAlbumPhotos = useCallback(
    async (files: FileList) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, 6);
      if (!list.length) return;
      const urls = await Promise.all(
        list.map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ''));
              reader.onerror = () => reject(new Error('读取图片失败'));
              reader.readAsDataURL(file);
            })
        )
      );
      const validUrls = urls.filter(Boolean);
      if (!validUrls.length) return;
      sceneRef.current?.setAlbumCustomPhotos(validUrls);
      setPhotoFrame((prev) => {
        const next = { ...prev, photoDataUrl: validUrls[0] };
        return next;
      });
    },
    []
  );

  const handleOpenRituals = useCallback((tab: RitualModalTab = 'capsule') => {
    setRitualsModalTab(tab);
    setRitualsModalOpen(true);
  }, []);

  const handleUpdateRituals = useCallback((next: CoupleRitualsState) => {
    setRituals(next);
    saveRitualsToStorage(next);
    audioRef.current?.setStripSteps(next.stripSteps);
  }, []);

  const handlePlayStrip = useCallback(() => {
    setMusicMode('strip');
    audioRef.current?.setMode('strip');
    setMusicPlaying(true);
    sceneRef.current?.setMusicPlaying(true);
    audioRef.current?.start();
  }, []);

  const handlePauseMusic = useCallback(() => {
    setMusicPlaying(false);
    sceneRef.current?.setMusicPlaying(false);
    audioRef.current?.stop();
  }, []);

  const handleUseSilentNight = useCallback(() => {
    setMusicMode('silent_night');
    audioRef.current?.setMode('silent_night');
    setActiveStripStep(null);
  }, []);

  const handlePreviewNote = useCallback((freq: number) => {
    audioRef.current?.previewNote(freq);
  }, []);

  const handleChime = useCallback(() => {
    audioRef.current?.playSnowChime();
  }, []);

  const handleOpenPhotoFrame = useCallback(() => {
    setMemoriesModalOpen(false);
    sceneRef.current?.focusMemoryOrnament(null);
    setCameraPreset('photoframe');
    sceneRef.current?.setCameraPreset('photoframe');
    setPhotoFrameModalOpen(true);
  }, []);

  const handleUpdatePhotoFrame = useCallback(
    (next: PhotoFrameConfig, notice?: string) => {
      setPhotoFrame(next);
      sceneRef.current?.setPhotoFrameConfig(next);
      const saved = savePhotoFrameConfig(next);
      if (notice) {
        showBackdropNotice(saved.ok ? notice : saved.error || notice);
      }
    },
    [showBackdropNotice]
  );

  const handleOpenMemories = useCallback((memoryId?: string) => {
    const targetId = memoryId || activeMemoryId || treeMemories[0].id;
    setActiveMemoryId(targetId);
    setMemoriesModalOpen(true);
    sceneRef.current?.focusMemoryOrnament(targetId);
    audioRef.current?.playSnowChime();
  }, [activeMemoryId, treeMemories]);

  const handleSelectMemory = useCallback((memoryId: string) => {
    setActiveMemoryId(memoryId);
    sceneRef.current?.focusMemoryOrnament(memoryId);
  }, []);

  const handleCloseMemories = useCallback(() => {
    setMemoriesModalOpen(false);
    sceneRef.current?.focusMemoryOrnament(null);
  }, []);

  const handleSaveMemory = useCallback(
    (id: string, patch: { title: string; date: string; location: string; story: string }) => {
      setTreeMemories((prev) => {
        const updated = updateTreeMemoryById(prev, id, patch);
        const saved = saveTreeMemories(updated);
        showBackdropNotice(saved.ok ? '已保存这枚挂饰的专属回忆' : saved.error || '回忆已更新');
        return updated;
      });
    },
    [showBackdropNotice]
  );

  const handleCaptureAndOpenPoster = useCallback(() => {
    const snap = sceneRef.current?.captureSnapshotDataUrl() ?? null;
    setPosterSnapshotUrl(snap);
    setPosterModalOpen(true);
  }, []);

  const handleRecapturePoster = useCallback(() => {
    const snap = sceneRef.current?.captureSnapshotDataUrl() ?? null;
    setPosterSnapshotUrl(snap);
  }, []);

  const hotspotHandlerRef = useRef<(action: HotspotAction, meta?: { memoryId?: string }) => void>(() => {});
  hotspotHandlerRef.current = (action: HotspotAction, meta?: { memoryId?: string }) => {
    switch (action) {
      case 'music':
        handleToggleMusic();
        break;
      case 'letter':
        handleOpenLetter('read');
        break;
      case 'ringbox':
        handleToggleRingBox();
        break;
      case 'tree':
        handleToggleTreeLights();
        break;
      case 'candle':
        handleCandleBreeze();
        break;
      case 'wishes':
        handleOpenRituals('wishes');
        break;
      case 'photoframe':
        handleOpenPhotoFrame();
        break;
      case 'memory':
        handleOpenMemories(meta?.memoryId);
        break;
    }
  };

  // Mount Three.js WebGL scene & Audio engine ONCE inside isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const audio = new MusicBoxAudio();
    audio.setStripSteps(initialState.rituals.stripSteps);
    audio.setOnStepChange((step) => setActiveStripStep(step));
    audioRef.current = audio;

    const sceneController = new SnowGlobeScene(
      mountEl,
      {
        keepsake: initialState.keepsake,
        finish: initialState.finish,
        cameraPreset: 'overview',
        photoFrame: initialState.photoFrame,
        customBackdropDataUrl: initialState.customBackdrop,
      },
      {
        onHotspotClick: (action, meta) => hotspotHandlerRef.current(action, meta),
        onHoverChange: (label) => setHoverHint(label),
        onContextLost: (lost) => setContextLost(lost),
        onCinemaState: (st) => setSimGestureState(st),
      }
    );
    sceneRef.current = sceneController;

    if (isRecordMode) {
      setCinemaMode(true);
      setMusicPlaying(true);
      setDockCollapsed(true);
      sceneController.setCinemaMode(true);
      (window as unknown as { __seekCinemaTime?: (sec: number) => void }).__seekCinemaTime = (sec: number) => {
        sceneController.seekCinemaTimeExact(sec);
      };
    }

    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
      sceneController.dispose();
      sceneRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, [initialState]);

  // Keyboard shortcut: 'H' toggles HUD Zen Mode when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const daysTogether = calculateDaysTogether(keepsake.anniversaryDate);

  return (
    <main
      data-testid="snowglobe-app"
      data-music-playing={String(musicPlaying)}
      data-music-mode={musicMode}
      data-ringbox-open={String(ringBoxOpen)}
      data-camera={cameraPreset}
      data-atmosphere={atmosphere}
      data-finish={finish}
      data-tree-light-mode={treeLightMode}
      data-candle-breeze-count={String(candleBreezeCount)}
      data-custom-backdrop={String(Boolean(customBackdrop))}
      data-capsule-status={getCapsuleStatus(rituals.capsule)}
      data-wishes-count={String(rituals.wishes.length)}
      data-photo-frame-style={photoFrame.style}
      data-memories-open={String(memoriesModalOpen)}
      data-poster-open={String(posterModalOpen)}
      className="relative h-screen w-screen overflow-hidden bg-[#0e0b0a] select-none"
    >
      {/* Dedicated isolated WebGL canvas container (never re-created on React UI updates) */}
      <div
        ref={canvasMountRef}
        data-testid="webgl-canvas-container"
        className="absolute inset-0 h-full w-full"
      />

      {/* Natural 50mm cinema prime lens optical vignette framing the candlelit table */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0)_56%,rgba(1,2,4,0.48)_100%)]"
      />

      {/* WebGL context-lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#120d0c]/95 px-6 text-center">
          <div className="max-w-sm space-y-2">
            <h2 className="font-editorial text-xl font-semibold text-[#f5e7cf]">3D 渲染暂已暂停</h2>
            <p className="text-sm text-[#c5b7a4]">浏览器图形上下文已重置，请刷新页面重新加载圣诞雪球。</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Editorial Title Lockup (no pill boxes, no side cards, unobstructed center) */}
      <header className="pointer-events-none fixed left-5 top-5 z-20 max-w-[80vw]">
        <h1 className="font-editorial text-xl font-semibold tracking-wide text-[#f6ede0] sm:text-2xl">
          初雪八音盒
        </h1>
        <p className="mt-1 text-xs text-[#c7b8a3] tabular-nums">
          <span>{keepsake.partnerA}</span>
          <span aria-hidden="true" className="mx-1.5 text-[#c89b54]">
            ·
          </span>
          <span>{keepsake.partnerB}</span>
          {daysTogether && (
            <>
              <span aria-hidden="true" className="mx-1.5 text-[#c89b54]">
                ·
              </span>
              <span>相伴第 {daysTogether} 天</span>
            </>
          )}
        </p>
      </header>

      {/* Discreet interactive hover label near top-center when hovering clickable 3D props */}
      {hoverHint &&
        !letterModalOpen &&
        !ritualsModalOpen &&
        !photoFrameModalOpen &&
        !posterModalOpen && (
          <div
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 top-5 z-20 -translate-x-1/2 rounded-lg border border-[#c89b54]/35 bg-[#16100e]/92 px-3.5 py-1.5 text-xs font-medium text-[#f5e7cf]"
          >
            点击交互：{hoverHint}
          </div>
        )}

      {/* Sleek Collapsible Bottom Control Dock (hidden in clean ?record=1 capture mode) */}
      {!isRecordMode && (
        <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        musicPlaying={musicPlaying}
        musicMode={musicMode}
        onToggleMusic={handleToggleMusic}
        muted={muted}
        onToggleMute={handleToggleMute}
        ringBoxOpen={ringBoxOpen}
        onToggleRingBox={handleToggleRingBox}
        treeLightMode={treeLightMode}
        onToggleTreeLights={handleToggleTreeLights}
        particleTreeMode={particleTreeMode}
        onCycleParticleTree={handleCycleParticleTree}
        onSetParticleTreeMode={handleSetParticleTreeMode}
        customTree={customTree}
        onUpdateCustomTree={handleUpdateCustomTree}
        onUploadTopperPhoto={handleUploadTopperPhoto}
        figurineMode={figurineMode}
        onCycleFigurineMode={handleCycleFigurineMode}
        onUploadCustomFigurine={handleUploadCustomFigurine}
        onRandomizeDualColor={handleRandomizeDualColor}
        onResetCustomTree={handleResetCustomTree}
        ribbonLooping={ribbonLooping}
        onToggleRibbonLoop={handleToggleRibbonLoop}
        cinemaMode={cinemaMode}
        onToggleCinemaMode={handleToggleCinemaMode}
        gestureActive={gestureActive}
        onToggleGesture={handleToggleGesture}
        auroraFireworks={auroraFireworks}
        onToggleAuroraFireworks={handleToggleAuroraFireworks}
        starProjection={starProjection}
        onToggleStarProjection={handleToggleStarProjection}
        micBlowActive={micBlowActive}
        onToggleMicBlow={handleToggleMicBlow}
        ringShowcaseActive={ringShowcaseActive}
        onToggleRingShowcase={handleToggleRingShowcase}
        onTriggerHeartFirework={handleTriggerHeartFirework}
        onTriggerCandleWish={handleTriggerCandleWish}
        onTriggerSnowShake={handleTriggerSnowShake}
        onReplayUnbox={() => setUnboxOpen(true)}
        onUploadAlbumPhotos={handleUploadAlbumPhotos}
        memoriesOpen={memoriesModalOpen}
        onOpenMemories={() => handleOpenMemories()}
        onOpenPhotoFrame={handleOpenPhotoFrame}
        onOpenPoster={handleCaptureAndOpenPoster}
        onOpenLetter={handleOpenLetter}
        onOpenRituals={handleOpenRituals}
        cameraPreset={cameraPreset}
        onSelectCamera={handleSelectCamera}
        finish={finish}
        onSelectFinish={handleSelectFinish}
        hasCustomBackdrop={Boolean(customBackdrop)}
        backdropBusy={backdropBusy}
        backdropNotice={backdropNotice}
        onUploadBackdrop={handleUploadBackdrop}
        onResetBackdrop={handleResetBackdrop}
        />
      )}

      {/* Love Letter, Custom 3D Brass Plaque Engraving & Maker Gift Ideas Modal */}
      <LoveLetterModal
        open={letterModalOpen}
        initialTab={letterModalTab}
        keepsake={keepsake}
        finish={finish}
        atmosphere={atmosphere}
        customBackdrop={customBackdrop}
        backdropBusy={backdropBusy}
        onUploadBackdrop={handleUploadBackdrop}
        onResetBackdrop={handleResetBackdrop}
        onClose={() => setLetterModalOpen(false)}
        onSaveKeepsake={handleSaveKeepsake}
        onPreviewIdea={handlePreviewIdea}
        onOpenRingBoxFromLetter={() => {
          setRingBoxOpen(true);
          sceneRef.current?.setRingBoxOpen(true);
          setCameraPreset('keepsake');
          sceneRef.current?.setCameraPreset('keepsake');
        }}
      />

      {/* Co-Created Couple Rituals Modal: Dual-Seal Capsule, Punched-Paper Duet Strip & Candle-Heat Wishes */}
      <CoupleRitualsModal
        open={ritualsModalOpen}
        initialTab={ritualsModalTab}
        keepsake={keepsake}
        rituals={rituals}
        musicPlaying={musicPlaying}
        musicMode={musicMode}
        activeStripStep={activeStripStep}
        onClose={() => setRitualsModalOpen(false)}
        onUpdateRituals={handleUpdateRituals}
        onPreviewNote={handlePreviewNote}
        onPlayStrip={handlePlayStrip}
        onPauseMusic={handlePauseMusic}
        onUseSilentNight={handleUseSilentNight}
        onWarmCandle={handleCandleBreeze}
        onChime={handleChime}
      />

      {/* Tabletop Polaroid / Antique Brass Photo Frame Customization Modal */}
      <PhotoFrameModal
        open={photoFrameModalOpen}
        config={photoFrame}
        keepsake={keepsake}
        onClose={() => setPhotoFrameModalOpen(false)}
        onChangeConfig={handleUpdatePhotoFrame}
      />

      {/* Floating Christmas Tree Memory Ornaments Card */}
      <TreeMemoriesModal
        open={memoriesModalOpen}
        memories={treeMemories}
        activeMemoryId={activeMemoryId}
        onSelectMemory={handleSelectMemory}
        onSaveMemory={handleSaveMemory}
        onClose={handleCloseMemories}
      />

      {/* High-Res Christmas Postcard & Phone Wallpaper Export Modal */}
      <PosterExportModal
        open={posterModalOpen}
        snapshotDataUrl={posterSnapshotUrl}
        keepsake={keepsake}
        onRecapture={handleRecapturePoster}
        onClose={() => setPosterModalOpen(false)}
      />

      {/* Top-right sleek controls during 45s Viral Cinema Showcase Mode (hidden in clean ?record=1 mode) */}
      {cinemaMode && !isRecordMode && (
        <div className="fixed right-5 top-5 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSimGestureHud((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e3b978]/35 bg-[#16100e]/75 px-3 py-1.5 text-xs font-medium text-[#e8dac2] backdrop-blur-md transition-colors hover:border-[#e3b978]/70 hover:bg-[#241813]/90"
          >
            <span>{showSimGestureHud ? '🖐️ 隐藏仿真手势' : '🖐️ 显示仿真手势'}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleCinemaMode}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e3b978]/45 bg-[#16100e]/80 px-3.5 py-1.5 text-xs font-medium text-[#f5e7cf] backdrop-blur-md transition-colors hover:border-[#e3b978]/75 hover:bg-[#241813]/90"
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#e3b978]" />
            <span>电影运镜中 · 退出</span>
          </button>
        </div>
      )}

      {/* Holographic Simulated Hand-Gesture PIP synced 1:1 with 45s Viral Cinema Mode */}
      <SimulatedGestureHud
        visible={cinemaMode && showSimGestureHud && !gestureActive}
        state={simGestureState}
        onSwitchToRealCam={
          isRecordMode
            ? undefined
            : () => {
                void handleToggleGesture();
              }
        }
      />

      {/* Subtle AI-generated demo image disclaimer watermark */}
      <div
        aria-label="演示图片由 AI 生成"
        className="pointer-events-none fixed bottom-3 right-4 z-20 select-none rounded-md bg-black/28 px-2 py-0.5 text-[11px] tracking-wide text-[#f6ede0]/60 backdrop-blur-[2px]"
      >
        演示图片由 AI 生成
      </div>

      {/* Magic effect / gesture live status toast */}
      {magicToast && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-5 z-30 -translate-x-1/2 rounded-full border border-[#e3b978]/45 bg-[#16100e]/90 px-4 py-1.5 text-xs font-medium text-[#f8ead2] shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md"
        >
          {magicToast}
        </div>
      )}

      {/* Compact mirrored webcam PIP when Hand Gesture mode is active */}
      {gestureActive && (
        <div
          style={{ width: 176, height: 128 }}
          className="fixed bottom-24 left-5 z-30 overflow-hidden rounded-xl border border-[#e3b978]/55 bg-[#120d0b]/92 shadow-[0_12px_32px_rgba(0,0,0,0.68)]"
        >
          <video
            ref={camVideoRef}
            playsInline
            muted
            className="absolute inset-0 h-full w-full -scale-x-100 object-cover opacity-75"
          />
          <canvas
            ref={camCanvasRef}
            width={176}
            height={128}
            className="absolute inset-0 h-full w-full -scale-x-100"
          />
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between">
            <span className="rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-[#f5e3be]">
              🖐️ 隔空手势追踪中
            </span>
            <button
              type="button"
              onClick={() => {
                gestureCtrlRef.current?.stop();
                setGestureActive(false);
              }}
              className="rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-[#e3b978] hover:bg-black/90"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Luxury Crimson Velvet Gift Box Unboxing Ceremony */}
      <GiftUnboxOverlay
        open={unboxOpen}
        partnerA={keepsake.partnerA}
        partnerB={keepsake.partnerB}
        onUnboxComplete={handleUnboxComplete}
      />
    </main>
  );
}
