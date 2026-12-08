import type { StorageLike } from './backdropStorage';

export type OrnamentCharmKind = 'bell' | 'star' | 'heart' | 'snowflake' | 'ticket';

export interface TreeMemoryOrnament {
  id: string;
  kind: OrnamentCharmKind;
  badge: string;
  title: string;
  date: string;
  location: string;
  story: string;
  accentHex: string;
}

export interface MemoryValidationErrors {
  title?: string;
  date?: string;
  story?: string;
}

export const TREE_MEMORIES_STORAGE_KEY = 'first_snow_musicbox_tree_memories_v1';

export const DEFAULT_TREE_MEMORIES: TreeMemoryOrnament[] = [
  {
    id: 'first-meet',
    kind: 'bell',
    badge: '初遇铜铃',
    title: '街角咖啡店的第一次心跳',
    date: '2024.10.18',
    location: '梧桐街拐角',
    story:
      '那天傍晚下着细雨，你把伞往我这边偏了一半，递来一杯还冒着热气的肉桂拿铁。后来每次听见清脆的铜铃声，都会想起你笑着回头看我的样子。',
    accentHex: '#d8a64c',
  },
  {
    id: 'first-snow',
    kind: 'snowflake',
    badge: '初雪雪花',
    title: '路灯下接住的第一片雪',
    date: '2024.12.24',
    location: '湖畔长椅旁',
    story:
      '平安夜零点刚过，天空突然飘起细雪。我们站在暖黄色路灯下数落在大衣袖口的雪花，你把围巾绕在我脖子上，说今年冬天一定不会冷。',
    accentHex: '#9ac8eb',
  },
  {
    id: 'anniversary-heart',
    kind: 'heart',
    badge: '绯红心锁',
    title: '写给彼此的圣诞约定',
    date: '2025.02.14',
    location: '小木屋窗边',
    story:
      '不管工作多忙，每个纪念日都要一起吃一顿热气腾腾的晚餐，留一张新的拍立得合照，把所有琐碎的温柔都好好收藏起来。',
    accentHex: '#c84b5c',
  },
  {
    id: 'first-trip',
    kind: 'star',
    badge: '极光星辰',
    title: '看海与追星的那趟远行',
    date: '2025.07.12',
    location: '北方海岸线',
    story:
      '凌晨四点裹着厚外套在海风里等日出，天边泛起青蓝色微光的时候，我们约好以后还要一起去北欧看真正的极光。',
    accentHex: '#6eb8d8',
  },
  {
    id: 'future-ticket',
    kind: 'ticket',
    badge: '未来车票',
    title: '开往下一个冬天的双人票',
    date: '2026.12.25',
    location: '下一站 · 我们的家',
    story:
      '这张车票没有终点站，有效期是一辈子。下一场初雪落下的时候，我们还要在同一个窗台前点亮这只圣诞雪球。',
    accentHex: '#c89b6e',
  },
];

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

export function cloneDefaultTreeMemories(): TreeMemoryOrnament[] {
  return DEFAULT_TREE_MEMORIES.map((item) => ({ ...item }));
}

export function validateTreeMemoryInput(
  input: Pick<TreeMemoryOrnament, 'title' | 'date' | 'story'>
): {
  valid: boolean;
  errors: MemoryValidationErrors;
} {
  const errors: MemoryValidationErrors = {};
  const title = input.title.trim();
  const date = input.date.trim();
  const story = input.story.trim();

  if (!title) {
    errors.title = '请填写这段回忆的标题';
  } else if (title.length > 24) {
    errors.title = '标题请控制在 24 个字符以内';
  }

  if (!date) {
    errors.date = '请填写回忆日期';
  } else if (date.length > 18) {
    errors.date = '日期请控制在 18 个字符以内';
  }

  if (!story) {
    errors.story = '请写下挂在这枚挂饰里的回忆故事';
  } else if (story.length > 220) {
    errors.story = '回忆故事请控制在 220 字以内';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function updateTreeMemoryById(
  memories: TreeMemoryOrnament[],
  id: string,
  patch: Pick<TreeMemoryOrnament, 'title' | 'date' | 'location' | 'story'>
): TreeMemoryOrnament[] {
  return memories.map((item) =>
    item.id === id
      ? {
          ...item,
          title: patch.title.trim(),
          date: patch.date.trim(),
          location: patch.location.trim().slice(0, 20),
          story: patch.story.trim(),
        }
      : item
  );
}

export function saveTreeMemories(
  memories: TreeMemoryOrnament[],
  storage: StorageLike | null = getDefaultStorage()
): { ok: boolean; error?: string } {
  if (!storage) {
    return { ok: false, error: '当前浏览器环境不支持本地缓存' };
  }
  try {
    storage.setItem(TREE_MEMORIES_STORAGE_KEY, JSON.stringify(memories));
    return { ok: true };
  } catch {
    return { ok: false, error: '本地存储空间不足，回忆修改仅在本次浏览生效' };
  }
}

export function loadTreeMemories(
  storage: StorageLike | null = getDefaultStorage()
): TreeMemoryOrnament[] {
  const defaults = cloneDefaultTreeMemories();
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(TREE_MEMORIES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults;

    const byId = new Map<string, Partial<TreeMemoryOrnament>>();
    for (const item of parsed) {
      if (item && typeof item === 'object' && typeof item.id === 'string') {
        byId.set(item.id, item as Partial<TreeMemoryOrnament>);
      }
    }

    return defaults.map((def) => {
      const saved = byId.get(def.id);
      if (!saved) return def;
      return {
        ...def,
        title: typeof saved.title === 'string' && saved.title.trim() ? saved.title.trim().slice(0, 24) : def.title,
        date: typeof saved.date === 'string' && saved.date.trim() ? saved.date.trim().slice(0, 18) : def.date,
        location:
          typeof saved.location === 'string' ? saved.location.trim().slice(0, 20) : def.location,
        story: typeof saved.story === 'string' && saved.story.trim() ? saved.story.trim().slice(0, 220) : def.story,
      };
    });
  } catch {
    return defaults;
  }
}
