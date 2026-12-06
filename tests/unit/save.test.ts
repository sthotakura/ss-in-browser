import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../../src/save/SaveData';
import { MemoryStore, SaveManager, SLOT_KEY, SETTINGS_KEY } from '../../src/save/SaveManager';

describe('SaveManager', () => {
  let store: MemoryStore;
  let mgr: SaveManager;
  beforeEach(() => {
    store = new MemoryStore();
    mgr = new SaveManager('loom_01', store);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('round-trips a save', () => {
    const s = defaultSave(1, 'loom_01');
    s.glimmer = 123;
    s.abilities = ['dash'];
    s.collected = ['loom_02:f1'];
    s.lostSkein = { room: 'loom_03', x: 10, y: 20, amount: 50 };
    expect(mgr.save(s)).toBe(true);
    expect(mgr.load(1)).toEqual(s);
  });

  it('empty slot loads as null', () => {
    expect(mgr.load(0)).toBeNull();
  });

  it('corrupt JSON is treated as an empty slot without throwing', () => {
    store.setItem(SLOT_KEY(0), '{not json');
    expect(mgr.load(0)).toBeNull();
    store.setItem(SLOT_KEY(0), '"a string"');
    expect(mgr.load(0)).toBeNull();
  });

  it('fills missing fields with defaults', () => {
    store.setItem(SLOT_KEY(2), JSON.stringify({ version: 1, room: 'moss_01', glimmer: 7 }));
    const s = mgr.load(2);
    expect(s).not.toBeNull();
    expect(s?.glimmer).toBe(7);
    expect(s?.room).toBe('moss_01');
    expect(s?.abilities).toEqual([]);
    expect(s?.maxHealth).toBe(5);
    expect(s?.slot).toBe(2);
  });

  it('migrates an older version', () => {
    store.setItem(SLOT_KEY(0), JSON.stringify({ version: 0, room: 'loom_02', geo: 40, rooms: ['loom_01'] }));
    const s = mgr.load(0);
    expect(s?.version).toBe(1);
    expect(s?.glimmer).toBe(40);
    expect(s?.visitedRooms).toEqual(['loom_01']);
  });

  it('rejects saves from a newer version', () => {
    store.setItem(SLOT_KEY(0), JSON.stringify({ version: 99, room: 'x' }));
    expect(mgr.load(0)).toBeNull();
  });

  it('settings round-trip and fall back to defaults', () => {
    const s = mgr.loadSettings();
    s.musicVolume = 0.25;
    s.keybinds.jump = ['KeyQ'];
    mgr.saveSettings(s);
    expect(mgr.loadSettings().musicVolume).toBe(0.25);
    expect(mgr.loadSettings().keybinds.jump).toEqual(['KeyQ']);
    store.setItem(SETTINGS_KEY, 'garbage');
    expect(mgr.loadSettings().musicVolume).toBe(0.6);
  });

  it('survives a storage that throws', () => {
    const bad = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    const m = new SaveManager('loom_01', bad);
    expect(m.load(0)).toBeNull();
    expect(m.save(defaultSave(0, 'loom_01'))).toBe(false);
  });
});
