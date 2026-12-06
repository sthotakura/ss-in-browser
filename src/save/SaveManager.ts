import { defaultSettings, migrateSave, migrateSettings, type SaveData, type Settings } from './SaveData';

/** Minimal Storage interface so tests can pass an in-memory implementation. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SLOT_KEY = (slot: number): string => `loomlight.save.${slot}`;
export const SETTINGS_KEY = 'loomlight.settings';
export const SLOTS = [0, 1, 2] as const;

function defaultStore(): KeyValueStore | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Three save slots + settings in localStorage. Never throws: corrupt data = empty slot. */
export class SaveManager {
  constructor(
    private readonly startRoom: string,
    private readonly store: KeyValueStore | null = defaultStore(),
  ) {}

  load(slot: 0 | 1 | 2): SaveData | null {
    const raw = this.read(SLOT_KEY(slot));
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      const data = migrateSave(parsed, slot, this.startRoom);
      if (!data) console.warn(`[save] slot ${slot} is not a valid save; treating as empty`);
      return data;
    } catch {
      console.warn(`[save] slot ${slot} is corrupt; treating as empty`);
      return null;
    }
  }

  save(data: SaveData): boolean {
    return this.write(SLOT_KEY(data.slot), JSON.stringify(data));
  }

  erase(slot: 0 | 1 | 2): void {
    try {
      this.store?.removeItem(SLOT_KEY(slot));
    } catch {
      /* ignore */
    }
  }

  loadSettings(): Settings {
    const raw = this.read(SETTINGS_KEY);
    if (raw === null) return defaultSettings();
    try {
      return migrateSettings(JSON.parse(raw));
    } catch {
      console.warn('[save] settings are corrupt; using defaults');
      return defaultSettings();
    }
  }

  saveSettings(s: Settings): boolean {
    return this.write(SETTINGS_KEY, JSON.stringify(s));
  }

  private read(key: string): string | null {
    try {
      return this.store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): boolean {
    try {
      if (!this.store) return false;
      this.store.setItem(key, value);
      return true;
    } catch (e) {
      console.warn('[save] write failed', e);
      return false;
    }
  }
}

export class MemoryStore implements KeyValueStore {
  readonly map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}
