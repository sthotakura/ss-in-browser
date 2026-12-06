import type { AbilityId } from '../../core/events';

export interface BossStart {
  room: string;
  pos?: { x: number; y: number };
  abilities: AbilityId[];
  maxHealth: number;
}

/** `?boss=<id>`: spawn in the arena with the abilities expected at that point. */
const STARTS: Record<string, BossStart> = {
  bobbinWarden: { room: 'loom_08', pos: { x: 4, y: 14 }, abilities: [], maxHealth: 5 },
  thornmother: { room: 'moss_08', pos: { x: 24, y: 14 }, abilities: ['dash', 'wallGrip'], maxHealth: 6 },
  gearjaw: {
    room: 'mine_08',
    pos: { x: 4, y: 14 },
    abilities: ['dash', 'wallGrip', 'threadLine', 'doubleJump'],
    maxHealth: 7,
  },
  chorister: {
    room: 'glass_08',
    pos: { x: 4, y: 14 },
    abilities: ['dash', 'wallGrip', 'threadLine', 'doubleJump', 'shear'],
    maxHealth: 7,
  },
  unraveler: {
    room: 'spire_06',
    pos: { x: 34, y: 14 },
    abilities: ['dash', 'wallGrip', 'threadLine', 'doubleJump', 'shear', 'lantern'],
    maxHealth: 9,
  },
};

export function bossStartFor(id: string): BossStart | null {
  return STARTS[id] ?? null;
}
