import type { StorageLike } from './backdropStorage';

export const RITUALS_STORAGE_KEY = 'first_snow_musicbox_couple_rituals_v1';
export const STRIP_STEPS = 16;
export const STRIP_SPLIT_COL = 8; // 0..7 Partner A, 8..15 Partner B

export interface StripNoteDef {
  row: number;
  label: string;
  solfege: string;
  freq: number;
}

/**
 * 8-tine C-major warm Christmas lullaby scale (top = highest note).
 * Harmonically curated so any spontaneous duet pattern sounds pleasant and music-box authentic.
 */
export const STRIP_NOTES: StripNoteDef[] = [
  { row: 0, label: 'C6', solfege: '高音 1', freq: 1046.5 },
  { row: 1, label: 'B5', solfege: '7', freq: 987.77 },
  { row: 2, label: 'A5', solfege: '6', freq: 880.0 },
  { row: 3, label: 'G5', solfege: '5', freq: 783.99 },
  { row: 4, label: 'E5', solfege: '3', freq: 659.25 },
  { row: 5, label: 'D5', solfege: '2', freq: 587.33 },
  { row: 6, label: 'C5', solfege: '1', freq: 523.25 },
  { row: 7, label: 'G4', solfege: '低音 5', freq: 392.0 },
];

export type CapsuleStatus = 'draft' | 'waiting_b' | 'date_locked' | 'unlocked';

export interface TimeCapsuleState {
  letterA: string;
  sealedA: boolean;
  letterB: string;
  sealedB: boolean;
  /** Optional YYYY-MM-DD unlock date; empty string means unlock as soon as both seal */
  unlockDate: string;
}

export interface WishVoucher {
  id: string;
  author: 'A' | 'B';
  title: string;
  secretText: string;
  revealed: boolean;
  redeemed: boolean;
}

export interface CoupleRitualsState {
  capsule: TimeCapsuleState;
  /** 16 columns, each an 8-bit bitmask where bit `row` (0..7) indicates a punched hole */
  stripSteps: number[];
  wishes: WishVoucher[];
}

// Helper to build bitmask for a column from row indices
function colMask(...rows: number[]): number {
  return rows.reduce((mask, r) => mask | (1 << r), 0);
}

export const STRIP_PRESETS: Record<'first_snow' | 'hearth_waltz' | 'empty', number[]> = {
  // Tender wintry duet: Partner A opens with descending crystal arpeggio, Partner B answers warmly
  first_snow: [
    colMask(3, 7),
    colMask(4),
    colMask(3),
    colMask(0, 6),
    colMask(1),
    colMask(2),
    colMask(3, 6),
    0,
    colMask(2, 6),
    colMask(3),
    colMask(4, 7),
    colMask(5),
    colMask(4, 6),
    colMask(3),
    colMask(6, 7),
    0,
  ],
  hearth_waltz: [
    colMask(6, 7),
    colMask(4),
    colMask(3),
    colMask(2, 6),
    colMask(3),
    colMask(4),
    colMask(5, 7),
    colMask(4),
    colMask(3, 7),
    colMask(2),
    colMask(0, 6),
    colMask(1),
    colMask(2, 6),
    colMask(3),
    colMask(4, 6),
    0,
  ],
  empty: new Array(STRIP_STEPS).fill(0),
};

export const DEFAULT_WISHES: WishVoucher[] = [
  {
    id: 'wish-mulled-wine',
    author: 'A',
    title: '冬夜热红酒主厨券',
    secretText: '任意一个下班很累的晚上出示此签，我负责炖一锅肉桂热红酒，再亲手做两道你最爱的热菜。',
    revealed: false,
    redeemed: false,
  },
  {
    id: 'wish-snow-walk',
    author: 'B',
    title: '无目的慢走约会券',
    secretText: '找一个不用看手机的周末下午，手牵手从街头走到街尾，挑一家亮着暖灯的小店喝热可可。',
    revealed: false,
    redeemed: false,
  },
  {
    id: 'wish-midnight-call',
    author: 'A',
    title: '随时生效 · 哄睡专线',
    secretText: '不管多晚、不管我们在不在同一座城市，只要你想听声音，我就陪你聊天直到你安心睡着。',
    revealed: false,
    redeemed: false,
  },
  {
    id: 'wish-newyear-sunrise',
    author: 'B',
    title: '新年第一场日出约定',
    secretText: '裹上最厚的围巾，在天还没亮的时候一起出门，看新年的第一束太阳升起来并拍一张合照。',
    revealed: false,
    redeemed: false,
  },
];

export const DEFAULT_RITUALS: CoupleRitualsState = {
  capsule: {
    letterA:
      '想把今年冬天和你一起走过的每个傍晚都折进这封信里。等你也写下回信、盖上第二枚火漆的那一刻，我们再一起在烛光下拆开。',
    sealedA: false,
    letterB: '',
    sealedB: false,
    unlockDate: '',
  },
  stripSteps: [...STRIP_PRESETS.first_snow],
  wishes: DEFAULT_WISHES.map((w) => ({ ...w })),
};

/**
 * Evaluates the current lock/unlock state of the dual-seal time capsule.
 */
export function getCapsuleStatus(
  capsule: TimeCapsuleState,
  referenceDate: Date = new Date()
): CapsuleStatus {
  if (!capsule.sealedA) return 'draft';
  if (!capsule.sealedB) return 'waiting_b';

  const unlockStr = capsule.unlockDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(unlockStr)) {
    const [y, m, d] = unlockStr.split('-').map(Number);
    const unlockUtc = Date.UTC(y, m - 1, d);
    const refUtc = Date.UTC(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate()
    );
    if (refUtc < unlockUtc) {
      return 'date_locked';
    }
  }
  return 'unlocked';
}

export function validateCapsuleLetter(text: string): { valid: boolean; error?: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: false, error: '先写几句想封存的话，再盖上火漆印吧' };
  }
  if (trimmed.length > 320) {
    return { valid: false, error: '胶囊信笺请控制在 320 字以内' };
  }
  return { valid: true };
}

export function isStripNoteActive(steps: number[], row: number, col: number): boolean {
  if (row < 0 || row >= STRIP_NOTES.length || col < 0 || col >= STRIP_STEPS) return false;
  return ((steps[col] ?? 0) & (1 << row)) !== 0;
}

export function toggleStripNote(steps: number[], row: number, col: number): number[] {
  if (row < 0 || row >= STRIP_NOTES.length || col < 0 || col >= STRIP_STEPS) return [...steps];
  const next = Array.from({ length: STRIP_STEPS }, (_, i) => (steps[i] ?? 0) & 0xff);
  next[col] = next[col] ^ (1 << row);
  return next;
}

export function countPartnerNotes(steps: number[]): {
  aCount: number;
  bCount: number;
  total: number;
} {
  let aCount = 0;
  let bCount = 0;
  for (let col = 0; col < STRIP_STEPS; col++) {
    let mask = (steps[col] ?? 0) & 0xff;
    let bits = 0;
    while (mask > 0) {
      bits += mask & 1;
      mask >>= 1;
    }
    if (col < STRIP_SPLIT_COL) aCount += bits;
    else bCount += bits;
  }
  return { aCount, bCount, total: aCount + bCount };
}

export function getStepFrequencies(steps: number[], col: number): number[] {
  if (col < 0 || col >= STRIP_STEPS) return [];
  const mask = (steps[col] ?? 0) & 0xff;
  const freqs: number[] = [];
  for (let row = 0; row < STRIP_NOTES.length; row++) {
    if ((mask & (1 << row)) !== 0) {
      freqs.push(STRIP_NOTES[row].freq);
    }
  }
  return freqs;
}

export function validateWishInput(
  title: string,
  secretText: string
): { valid: boolean; errors: { title?: string; secretText?: string } } {
  const errors: { title?: string; secretText?: string } = {};
  const t = title.trim();
  const s = secretText.trim();
  if (!t) {
    errors.title = '请给这张心愿签起一个短标题';
  } else if (t.length > 22) {
    errors.title = '标题请控制在 22 字以内';
  }
  if (!s) {
    errors.secretText = '请写下需要烛火烘烤才会显出的秘密心愿内容';
  } else if (s.length > 140) {
    errors.secretText = '心愿内容请控制在 140 字以内';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function sanitizeRitualsState(raw: unknown): CoupleRitualsState {
  if (!raw || typeof raw !== 'object') {
    return cloneDefaultRituals();
  }
  const obj = raw as Record<string, unknown>;

  const capRaw = (obj.capsule && typeof obj.capsule === 'object'
    ? obj.capsule
    : {}) as Record<string, unknown>;
  const capsule: TimeCapsuleState = {
    letterA:
      typeof capRaw.letterA === 'string'
        ? capRaw.letterA.slice(0, 320)
        : DEFAULT_RITUALS.capsule.letterA,
    sealedA: Boolean(capRaw.sealedA),
    letterB: typeof capRaw.letterB === 'string' ? capRaw.letterB.slice(0, 320) : '',
    sealedB: Boolean(capRaw.sealedB),
    unlockDate:
      typeof capRaw.unlockDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(capRaw.unlockDate)
        ? capRaw.unlockDate
        : '',
  };

  const rawSteps = Array.isArray(obj.stripSteps) ? obj.stripSteps : DEFAULT_RITUALS.stripSteps;
  const stripSteps = Array.from({ length: STRIP_STEPS }, (_, idx) => {
    const val = Number(rawSteps[idx]);
    return Number.isFinite(val) ? Math.max(0, Math.min(255, Math.floor(val))) : 0;
  });

  const rawWishes = Array.isArray(obj.wishes) ? obj.wishes : null;
  const wishes: WishVoucher[] =
    rawWishes && rawWishes.length > 0
      ? rawWishes
          .slice(0, 12)
          .map((item, idx): WishVoucher | null => {
            if (!item || typeof item !== 'object') return null;
            const w = item as Record<string, unknown>;
            const title = typeof w.title === 'string' ? w.title.trim().slice(0, 22) : '';
            const secretText =
              typeof w.secretText === 'string' ? w.secretText.trim().slice(0, 140) : '';
            if (!title || !secretText) return null;
            return {
              id: typeof w.id === 'string' && w.id ? w.id : `wish-${idx}`,
              author: w.author === 'B' ? 'B' : 'A',
              title,
              secretText,
              revealed: Boolean(w.revealed),
              redeemed: Boolean(w.redeemed),
            };
          })
          .filter((w): w is WishVoucher => w !== null)
      : DEFAULT_WISHES.map((w) => ({ ...w }));

  return {
    capsule,
    stripSteps,
    wishes: wishes.length > 0 ? wishes : DEFAULT_WISHES.map((w) => ({ ...w })),
  };
}

export function cloneDefaultRituals(): CoupleRitualsState {
  return {
    capsule: { ...DEFAULT_RITUALS.capsule },
    stripSteps: [...DEFAULT_RITUALS.stripSteps],
    wishes: DEFAULT_WISHES.map((w) => ({ ...w })),
  };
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

export function loadRitualsFromStorage(
  storage: StorageLike | null = getDefaultStorage()
): CoupleRitualsState | null {
  if (!storage) return null;
  try {
    const text = storage.getItem(RITUALS_STORAGE_KEY);
    if (!text) return null;
    return sanitizeRitualsState(JSON.parse(text));
  } catch {
    return null;
  }
}

export function saveRitualsToStorage(
  state: CoupleRitualsState,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(RITUALS_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Compact URL-safe hash encoding for sharing dual-seal capsule + punched strip + secret wishes
 * directly between partners (`#ritual=...`).
 */
export function encodeRitualsToHash(state: CoupleRitualsState): string {
  const compact = {
    c: [
      state.capsule.letterA,
      state.capsule.sealedA ? 1 : 0,
      state.capsule.letterB,
      state.capsule.sealedB ? 1 : 0,
      state.capsule.unlockDate,
    ],
    s: state.stripSteps,
    w: state.wishes.slice(0, 10).map((w) => [
      w.id,
      w.author,
      w.title,
      w.secretText,
      w.revealed ? 1 : 0,
      w.redeemed ? 1 : 0,
    ]),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#ritual=${b64}`;
}

export function decodeRitualsFromHash(hash: string): CoupleRitualsState | null {
  const trimmed = hash.trim();
  if (!trimmed.startsWith('#ritual=')) return null;
  const token = trimmed.slice('#ritual='.length);
  if (!token) return null;
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    const c = Array.isArray(parsed.c) ? parsed.c : [];
    const w = Array.isArray(parsed.w) ? parsed.w : [];
    return sanitizeRitualsState({
      capsule: {
        letterA: typeof c[0] === 'string' ? c[0] : '',
        sealedA: Boolean(c[1]),
        letterB: typeof c[2] === 'string' ? c[2] : '',
        sealedB: Boolean(c[3]),
        unlockDate: typeof c[4] === 'string' ? c[4] : '',
      },
      stripSteps: Array.isArray(parsed.s) ? parsed.s : DEFAULT_RITUALS.stripSteps,
      wishes: w.map((entry: unknown, idx: number) => {
        if (!Array.isArray(entry)) return null;
        return {
          id: typeof entry[0] === 'string' ? entry[0] : `shared-wish-${idx}`,
          author: entry[1] === 'B' ? 'B' : 'A',
          title: typeof entry[2] === 'string' ? entry[2] : '',
          secretText: typeof entry[3] === 'string' ? entry[3] : '',
          revealed: Boolean(entry[4]),
          redeemed: Boolean(entry[5]),
        };
      }),
    });
  } catch {
    return null;
  }
}
