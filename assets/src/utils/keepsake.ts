export type CameraPreset = 'overview' | 'couple' | 'mechanism' | 'keepsake' | 'photoframe';
export type AtmospherePreset = 'hearth' | 'bluehour' | 'aurora';
export type BaseFinish = 'walnut_brass' | 'mahogany_rosegold' | 'maple_silver';
export type TreeLightMode = 'warm_steady' | 'twinkle' | 'off';

export interface CoupleKeepsake {
  partnerA: string;
  partnerB: string;
  anniversaryDate: string; // YYYY-MM-DD
  plaqueMotto: string;
  letterTitle: string;
  letterBody: string;
}

export interface KeepsakeValidationErrors {
  partnerA?: string;
  partnerB?: string;
  anniversaryDate?: string;
  plaqueMotto?: string;
  letterBody?: string;
}

export interface SnowParticleState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  speed: number;
}

export const DEFAULT_KEEPSAKE: CoupleKeepsake = {
  partnerA: 'ai熊番茄',
  partnerB: 'ai熊香蕉',
  anniversaryDate: '2024-12-24',
  plaqueMotto: 'Winter With You',
  letterTitle: '见字如晤，初雪安暖',
  letterBody:
    '这一年里最温柔的时刻，都是和你并肩走过的平凡傍晚。把今年的圣诞初雪、亮着暖灯的小木屋和这首八音盒旋律封存在这只玻璃球里送给你——愿以后每一个飘雪的冬夜，我都在你身旁。',
};

export interface MakerIdea {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  concept: string;
  materials: string;
  atmosphere: AtmospherePreset;
  finish: BaseFinish;
  camera: CameraPreset;
}

export const MAKER_COUPLE_IDEAS: MakerIdea[] = [
  {
    id: 'nfc-musicbox',
    number: '01',
    title: 'NFC 语音发条雪球八音盒',
    subtitle: '物理手作 + 隐藏声音彩蛋',
    concept:
      '在胡桃木八音盒底座内暗藏一枚超薄 NFC 芯片与微型蓝牙音箱。转动机械发条听《平安夜》，手机轻贴黄铜铭牌即可自动弹出你提前录制的圣诞情话与今年两人的相册。',
    materials: '车床胡桃木底座 · 18音黄铜机芯 · 12cm 玻璃罩 · NTAG215 贴片 · 激光蚀刻铜牌',
    atmosphere: 'hearth',
    finish: 'walnut_brass',
    camera: 'mechanism',
  },
  {
    id: 'synced-lamps',
    number: '02',
    title: '异地感应「同频初雪」双联微景灯',
    subtitle: 'ESP32 物联网 + 触碰传情',
    concept:
      '做两只一模一样的圣诞微缩雪景球，分别放在两人书桌。任意一方轻拍玻璃罩或摇动雪球，另一方的树顶暖灯和路灯就会同步亮起，并驱动底座微型风扇吹起漫天雪花。',
    materials: 'ESP32-C3 开发板 · 电容触摸传感器 · 暖白 2700K LED 铜线灯 · 微型磁力搅拌转子',
    atmosphere: 'bluehour',
    finish: 'maple_silver',
    camera: 'couple',
  },
  {
    id: 'wax-seal-ring',
    number: '03',
    title: '火漆机关信笺与磁吸丝绒戒盒',
    subtitle: '仪式感开箱 + 定制暗格',
    concept:
      '用热敏变色油墨写下隐藏的圣诞承诺，放在蜂蜡蜡烛旁微微烘暖才会显现字迹；旁边搭配内置霍尔传感器的胡桃木丝绒盒，揭盖瞬间自动点亮内部微光并播放专属纪念旋律。',
    materials: '250g 棉浆信纸 · 定制双人姓名黄铜火漆印 · 热敏笔 · 磁控微光丝绒戒盒',
    atmosphere: 'hearth',
    finish: 'mahogany_rosegold',
    camera: 'keepsake',
  },
  {
    id: 'aurora-projection',
    number: '04',
    title: '极光折射圣诞水晶穹顶',
    subtitle: '光学棱镜 + 极光氛围投影',
    concept:
      '在雪球底座边缘嵌入可编程 WS2812 柔光环与全息折射膜，夜晚关灯后玻璃罩不仅呈现内部恋人微缩雪景，还会在房间天花板投射出缓缓流动的北欧极光波纹。',
    materials: '高硼硅光学玻璃罩 · WS2812B 环形灯带 · 极光水纹光学片 · 3D打印树脂恋人微雕',
    atmosphere: 'aurora',
    finish: 'walnut_brass',
    camera: 'overview',
  },
];

/**
 * Computes inclusive days together from a YYYY-MM-DD anniversary date up to `referenceDate`.
 * Returns null if the date string is malformed or in the future relative to `referenceDate`.
 */
export function calculateDaysTogether(
  anniversaryDate: string,
  referenceDate: Date = new Date()
): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(anniversaryDate.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const startUtc = Date.UTC(year, month - 1, day);
  const verify = new Date(startUtc);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }

  const refUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffDays = Math.floor((refUtc - startUtc) / 86_400_000);
  if (diffDays < 0) return null;
  return diffDays + 1;
}

/**
 * Validates couple keepsake customization form inputs.
 * Never substitutes silent fallbacks for missing required fields.
 */
export function validateKeepsakeInput(input: CoupleKeepsake): {
  valid: boolean;
  errors: KeepsakeValidationErrors;
} {
  const errors: KeepsakeValidationErrors = {};

  const a = input.partnerA.trim();
  const b = input.partnerB.trim();
  const motto = input.plaqueMotto.trim();
  const body = input.letterBody.trim();

  if (!a) {
    errors.partnerA = '请输入第一位恋人的名字或昵称';
  } else if (a.length > 16) {
    errors.partnerA = '名字请控制在 16 个字符以内';
  }

  if (!b) {
    errors.partnerB = '请输入第二位恋人的名字或昵称';
  } else if (b.length > 16) {
    errors.partnerB = '名字请控制在 16 个字符以内';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.anniversaryDate.trim())) {
    errors.anniversaryDate = '请选择有效的纪念日期';
  } else {
    const parts = input.anniversaryDate.split('-').map(Number);
    const check = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    if (
      check.getUTCFullYear() !== parts[0] ||
      check.getUTCMonth() !== parts[1] - 1 ||
      check.getUTCDate() !== parts[2]
    ) {
      errors.anniversaryDate = '日期无效，请重新选择';
    }
  }

  if (motto.length > 28) {
    errors.plaqueMotto = '铭牌短语请控制在 28 个字符以内';
  }

  if (!body) {
    errors.letterBody = '请写下想对 TA 说的一段圣诞情话';
  } else if (body.length > 360) {
    errors.letterBody = '信件正文请控制在 360 字以内';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Encodes a CoupleKeepsake + finish + atmosphere into a URL-safe hash string.
 */
export function encodeKeepsakeToHash(payload: {
  keepsake: CoupleKeepsake;
  finish: BaseFinish;
  atmosphere: AtmospherePreset;
}): string {
  const compact = {
    a: payload.keepsake.partnerA.trim(),
    b: payload.keepsake.partnerB.trim(),
    d: payload.keepsake.anniversaryDate.trim(),
    m: payload.keepsake.plaqueMotto.trim(),
    t: payload.keepsake.letterTitle.trim(),
    l: payload.keepsake.letterBody.trim(),
    f: payload.finish,
    at: payload.atmosphere,
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#gift=${base64}`;
}

/**
 * Decodes a URL hash created by encodeKeepsakeToHash. Returns null if absent or malformed.
 */
export function decodeKeepsakeFromHash(hash: string): {
  keepsake: CoupleKeepsake;
  finish: BaseFinish;
  atmosphere: AtmospherePreset;
} | null {
  const trimmed = hash.trim();
  if (!trimmed.startsWith('#gift=')) return null;
  const token = trimmed.slice('#gift='.length);
  if (!token) return null;

  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (
      typeof parsed.a !== 'string' ||
      typeof parsed.b !== 'string' ||
      typeof parsed.d !== 'string' ||
      typeof parsed.l !== 'string'
    ) {
      return null;
    }

    const validFinishes: BaseFinish[] = ['walnut_brass', 'mahogany_rosegold', 'maple_silver'];
    const validAtmospheres: AtmospherePreset[] = ['hearth', 'bluehour', 'aurora'];

    const finish: BaseFinish = validFinishes.includes(parsed.f as BaseFinish)
      ? (parsed.f as BaseFinish)
      : 'walnut_brass';
    const atmosphere: AtmospherePreset = validAtmospheres.includes(parsed.at as AtmospherePreset)
      ? (parsed.at as AtmospherePreset)
      : 'hearth';

    const keepsake: CoupleKeepsake = {
      partnerA: parsed.a.slice(0, 16),
      partnerB: parsed.b.slice(0, 16),
      anniversaryDate: parsed.d,
      plaqueMotto: typeof parsed.m === 'string' ? parsed.m.slice(0, 28) : DEFAULT_KEEPSAKE.plaqueMotto,
      letterTitle: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t.slice(0, 40) : DEFAULT_KEEPSAKE.letterTitle,
      letterBody: parsed.l.slice(0, 360),
    };

    const validation = validateKeepsakeInput(keepsake);
    if (!validation.valid) return null;

    return { keepsake, finish, atmosphere };
  } catch {
    return null;
  }
}

/**
 * Pure physics step for a single snowflake particle inside a spherical glass snow globe.
 * Keeps particles strictly inside radius `domeRadius` around center `(0, domeCenterY, 0)`
 * and above `floorY`. When `shakeEnergy > 0`, applies an upward swirling vortex.
 */
export function stepSnowParticle(
  p: SnowParticleState,
  dt: number,
  elapsed: number,
  shakeEnergy: number,
  domeCenterY: number,
  domeRadius: number,
  floorY: number
): void {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);

  if (shakeEnergy > 0.02) {
    // Swirling tangential + upward vortex force during globe shake
    const swirlForce = shakeEnergy * 4.2;
    const tangentX = -p.z;
    const tangentZ = p.x;
    const rHoriz = Math.hypot(p.x, p.z) + 0.08;
    p.vx += ((tangentX / rHoriz) * swirlForce - p.x * 0.45 * shakeEnergy) * clampedDt;
    p.vz += ((tangentZ / rHoriz) * swirlForce - p.z * 0.45 * shakeEnergy) * clampedDt;
    p.vy += (shakeEnergy * 2.8 * (0.4 + 0.6 * Math.sin(p.phase + elapsed * 3.1))) * clampedDt;
  }

  // Gentle winter drift + gravity settling
  const driftX = Math.sin(elapsed * 0.9 + p.phase) * 0.14 * p.speed;
  const driftZ = Math.cos(elapsed * 0.75 + p.phase * 1.3) * 0.14 * p.speed;
  const targetVy = -(0.22 + 0.18 * p.speed);

  const damping = 1 - Math.exp(-2.6 * clampedDt);
  p.vx += (driftX - p.vx) * damping;
  p.vz += (driftZ - p.vz) * damping;
  p.vy += (targetVy - p.vy) * (1 - Math.exp(-1.5 * clampedDt));

  p.x += p.vx * clampedDt;
  p.y += p.vy * clampedDt;
  p.z += p.vz * clampedDt;

  // Respawn flakes near the top inner dome when they gently reach the snowdrift floor
  if (p.y < floorY) {
    const angle = p.phase * 2.7 + elapsed * 0.4;
    const rad = Math.sqrt(Math.abs(Math.sin(p.phase * 1.9 + elapsed * 0.2))) * (domeRadius * 0.72);
    p.x = Math.cos(angle) * rad;
    p.z = Math.sin(angle) * rad;
    const maxY = domeCenterY + Math.sqrt(Math.max(0.05, domeRadius * domeRadius - rad * rad)) * 0.92;
    p.y = maxY;
    p.vy = -0.12 * p.speed;
  }

  // Confine smoothly inside inner spherical glass boundary
  const dy = p.y - domeCenterY;
  const distSq = p.x * p.x + dy * dy + p.z * p.z;
  const maxR = domeRadius * 0.94;
  if (distSq > maxR * maxR) {
    const dist = Math.sqrt(distSq);
    const scale = maxR / dist;
    p.x *= scale;
    p.y = domeCenterY + dy * scale;
    p.z *= scale;
    // Reflect slightly inward
    p.vx *= -0.35;
    p.vz *= -0.35;
    if (p.vy > 0) p.vy *= -0.25;
  }
}
