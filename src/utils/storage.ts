import { CarConfig, GachaReward, GachaRewardId, SlotPartType } from '../types/game';

const KEYS = {
  clearedStages: 'pitagora-block-car-cleared-v1',
  carConfig: 'pitagora-block-car-config-v1',
  unlockedRewards: 'pitagora-block-car-rewards-v1',
  sandboxBanks: 'pitagora-block-car-sandbox-banks-v1',
  sandboxActiveBank: 'pitagora-block-car-sandbox-active-v1',
  legacySandbox: 'pitagora-block-car-sandbox-v1'
} as const;

export const DEFAULT_CAR: CarConfig = {
  body: 'fire',
  wheel: 'big',
  gadget: 'rocket',
  driver: 'dino',
  paint: 'default'
};

export const INITIAL_SANDBOX_SLOTS: Record<string, SlotPartType | null> = {
  'sb-0-0': 'bridge',
  'sb-0-1': 'ramp',
  'sb-1-2': 'tower',
  'sb-0-3': 'slope_down',
  'sb-0-5': 'xylophone'
};

/** 6 joyful Gacha Capsule rewards (alternates cute new animal drivers & shiny special car paints!) */
export const GACHA_REWARDS: GachaReward[] = [
  { id: 'driver:panda', kind: 'driver', driver: 'panda', capsuleTopColor: '#ef4444' },
  { id: 'paint:gold', kind: 'paint', paint: 'gold', capsuleTopColor: '#f59e0b' },
  { id: 'driver:bunny', kind: 'driver', driver: 'bunny', capsuleTopColor: '#ec4899' },
  { id: 'paint:rainbow', kind: 'paint', paint: 'rainbow', capsuleTopColor: '#3b82f6' },
  { id: 'driver:giraffe', kind: 'driver', driver: 'giraffe', capsuleTopColor: '#22c55e' },
  { id: 'paint:pink', kind: 'paint', paint: 'pink', capsuleTopColor: '#a855f7' }
];

export type SandboxBanks = [
  Record<string, SlotPartType | null>,
  Record<string, SlotPartType | null>,
  Record<string, SlotPartType | null>
];

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore private-mode or quota errors
  }
}

export function loadClearedStages(): Record<number, boolean> {
  const data = safeReadJson<Record<number, boolean>>(KEYS.clearedStages);
  return data && typeof data === 'object' ? data : {};
}

export function saveClearedStages(map: Record<number, boolean>) {
  safeWriteJson(KEYS.clearedStages, map);
}

export function loadCarConfig(): CarConfig {
  const data = safeReadJson<Partial<CarConfig>>(KEYS.carConfig);
  if (!data || typeof data !== 'object') return { ...DEFAULT_CAR };
  return {
    body: data.body ?? DEFAULT_CAR.body,
    wheel: data.wheel ?? DEFAULT_CAR.wheel,
    gadget: data.gadget ?? DEFAULT_CAR.gadget,
    driver: data.driver ?? DEFAULT_CAR.driver,
    paint: data.paint ?? 'default'
  };
}

export function saveCarConfig(config: CarConfig) {
  safeWriteJson(KEYS.carConfig, config);
}

export function loadUnlockedRewards(): GachaRewardId[] {
  const data = safeReadJson<unknown>(KEYS.unlockedRewards);
  if (!Array.isArray(data)) return [];
  const valid = new Set(GACHA_REWARDS.map((r) => r.id));
  return data.filter((item): item is GachaRewardId => typeof item === 'string' && valid.has(item as GachaRewardId));
}

export function saveUnlockedRewards(ids: GachaRewardId[]) {
  safeWriteJson(KEYS.unlockedRewards, ids);
}

export function loadSandboxBanks(): SandboxBanks {
  const saved = safeReadJson<unknown>(KEYS.sandboxBanks);
  if (Array.isArray(saved) && saved.length === 3) {
    return [
      saved[0] && typeof saved[0] === 'object' ? (saved[0] as Record<string, SlotPartType | null>) : {},
      saved[1] && typeof saved[1] === 'object' ? (saved[1] as Record<string, SlotPartType | null>) : {},
      saved[2] && typeof saved[2] === 'object' ? (saved[2] as Record<string, SlotPartType | null>) : {}
    ];
  }
  // Gracefully migrate any previous single-slot sandbox course into Bank 1!
  const legacy = safeReadJson<Record<string, SlotPartType | null>>(KEYS.legacySandbox);
  const bank0 = legacy && typeof legacy === 'object' ? legacy : { ...INITIAL_SANDBOX_SLOTS };
  return [bank0, {}, {}];
}

export function saveSandboxBanks(banks: SandboxBanks) {
  safeWriteJson(KEYS.sandboxBanks, banks);
}

export function loadActiveSandboxBank(): 0 | 1 | 2 {
  const saved = safeReadJson<number>(KEYS.sandboxActiveBank);
  return saved === 1 || saved === 2 ? saved : 0;
}

export function saveActiveSandboxBank(idx: 0 | 1 | 2) {
  safeWriteJson(KEYS.sandboxActiveBank, idx);
}

export function isDriverUnlocked(driver: string, unlocked: GachaRewardId[]): boolean {
  if (driver === 'dino' || driver === 'bear' || driver === 'robot' || driver === 'hero') return true;
  return unlocked.includes(`driver:${driver}` as GachaRewardId);
}

export function isPaintUnlocked(paint: string, unlocked: GachaRewardId[]): boolean {
  if (paint === 'default') return true;
  return unlocked.includes(`paint:${paint}` as GachaRewardId);
}

export function getNextLockedReward(unlocked: GachaRewardId[]): GachaReward | null {
  return GACHA_REWARDS.find((r) => !unlocked.includes(r.id)) ?? null;
}
