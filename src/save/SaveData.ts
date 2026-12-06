import { DEFAULT_KEYBINDS, cloneKeybinds, type Keybinds, ACTIONS } from '../config/keybinds';
import { PLAYER } from '../config/tuning';

export const SAVE_VERSION = 1;

export interface LostSkein {
  room: string;
  x: number;
  y: number;
  amount: number;
}

export interface SaveData {
  version: 1;
  slot: 0 | 1 | 2;
  createdAt: string;
  playTimeSeconds: number;
  /** Last rest spindle room. */
  room: string;
  spindleId: string;
  maxHealth: number;
  health: number;
  glimmer: number;
  lostSkein: LostSkein | null;
  abilities: string[];
  items: string[];
  /** Partial fragments toward the next max-health upgrade (0–3). */
  spoolFragments: number;
  /** Total fragments ever collected (for completion %). */
  spoolFragmentsTotal: number;
  collected: string[];
  bossesDefeated: string[];
  visitedRooms: string[];
  flags: Record<string, boolean>;
  /** Region of the last save, for the slot select screen. */
  region: string;
  completion: number;
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  screenShake: boolean;
  keybinds: Keybinds;
  showTimer: boolean;
  reduceFlashing: boolean;
  assistMode: boolean;
  highContrastHud: boolean;
}

export function defaultSave(slot: 0 | 1 | 2, startRoom: string, now = new Date().toISOString()): SaveData {
  return {
    version: 1,
    slot,
    createdAt: now,
    playTimeSeconds: 0,
    room: startRoom,
    spindleId: '',
    maxHealth: PLAYER.START_HEALTH,
    health: PLAYER.START_HEALTH,
    glimmer: 0,
    lostSkein: null,
    abilities: [],
    items: [],
    spoolFragments: 0,
    spoolFragmentsTotal: 0,
    collected: [],
    bossesDefeated: [],
    visitedRooms: [],
    flags: {},
    region: 'hollowLoom',
    completion: 0,
  };
}

export function defaultSettings(): Settings {
  return {
    musicVolume: 0.6,
    sfxVolume: 0.8,
    screenShake: true,
    keybinds: cloneKeybinds(DEFAULT_KEYBINDS),
    showTimer: false,
    reduceFlashing: false,
    assistMode: false,
    highContrastHud: false,
  };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d: string): string => (typeof v === 'string' ? v : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/**
 * Bring any stored object up to the current version and fill missing fields with defaults.
 * Returns null if the data is not recognisable as a save at all.
 */
export function migrateSave(raw: unknown, slot: 0 | 1 | 2, startRoom: string): SaveData | null {
  if (!isObj(raw)) return null;
  let data: Obj = { ...raw };
  const version = num(data.version, 0);
  if (version > SAVE_VERSION) return null;
  if (version < 1) {
    // v0 (pre-release) stored `geo` instead of `glimmer` and `rooms` instead of `visitedRooms`.
    data = {
      ...data,
      glimmer: data.glimmer ?? data.geo,
      visitedRooms: data.visitedRooms ?? data.rooms,
      version: 1,
    };
  }
  if (typeof data.room !== 'string') return null;
  const d = defaultSave(slot, startRoom);
  const flagsIn = isObj(data.flags) ? data.flags : {};
  const flags: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(flagsIn)) if (typeof v === 'boolean') flags[k] = v;
  let skein: LostSkein | null = null;
  if (isObj(data.lostSkein)) {
    const s = data.lostSkein;
    if (typeof s.room === 'string' && typeof s.x === 'number' && typeof s.y === 'number') {
      skein = { room: s.room, x: s.x, y: s.y, amount: num(s.amount, 0) };
    }
  }
  const maxHealth = Math.min(
    PLAYER.MAX_HEALTH_CAP,
    Math.max(1, Math.round(num(data.maxHealth, d.maxHealth))),
  );
  return {
    version: 1,
    slot,
    createdAt: str(data.createdAt, d.createdAt),
    playTimeSeconds: Math.max(0, num(data.playTimeSeconds, 0)),
    room: str(data.room, d.room),
    spindleId: str(data.spindleId, ''),
    maxHealth,
    health: Math.min(maxHealth, Math.max(1, num(data.health, maxHealth))),
    glimmer: Math.max(0, Math.floor(num(data.glimmer, 0))),
    lostSkein: skein,
    abilities: strArr(data.abilities),
    items: strArr(data.items),
    spoolFragments: Math.max(0, Math.min(3, Math.floor(num(data.spoolFragments, 0)))),
    spoolFragmentsTotal: Math.max(0, Math.floor(num(data.spoolFragmentsTotal, 0))),
    collected: strArr(data.collected),
    bossesDefeated: strArr(data.bossesDefeated),
    visitedRooms: strArr(data.visitedRooms),
    flags,
    region: str(data.region, d.region),
    completion: num(data.completion, 0),
  };
}

export function migrateSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const kb = cloneKeybinds(DEFAULT_KEYBINDS);
  if (isObj(raw.keybinds)) {
    for (const a of ACTIONS) {
      const v = strArr(raw.keybinds[a]);
      if (v.length) kb[a] = v;
    }
  }
  const vol = (v: unknown, dv: number): number => Math.max(0, Math.min(1, num(v, dv)));
  return {
    musicVolume: vol(raw.musicVolume, d.musicVolume),
    sfxVolume: vol(raw.sfxVolume, d.sfxVolume),
    screenShake: bool(raw.screenShake, d.screenShake),
    keybinds: kb,
    showTimer: bool(raw.showTimer, d.showTimer),
    reduceFlashing: bool(raw.reduceFlashing, d.reduceFlashing),
    assistMode: bool(raw.assistMode, d.assistMode),
    highContrastHud: bool(raw.highContrastHud, d.highContrastHud),
  };
}
