import type { SaveData } from '../save/SaveData';
import type { World } from './World';

export const TOTAL_ABILITIES = 6;
export const TOTAL_BOSSES = 5;

/** Count world objects for completion %. */
export function worldTotals(world: World): { fragments: number; rooms: number; caches: number } {
  let fragments = 0;
  let caches = 0;
  for (const p of world.worldRooms) {
    for (const e of p.data.entities) {
      if (e.type === 'spoolFragment') fragments++;
      if (e.type === 'glimmerCache') caches++;
    }
  }
  return { fragments, rooms: world.worldRooms.length, caches };
}

/** 0–100. Equal weight to Weaves, guardians, Spool Fragments and rooms explored. */
export function completionPercent(save: SaveData, world: World): number {
  const t = worldTotals(world);
  const worldIds = new Set(world.worldRooms.map((r) => r.id));
  const visited = save.visitedRooms.filter((r) => worldIds.has(r)).length;
  const part = (n: number, of: number): number => (of > 0 ? Math.min(1, n / of) : 1);
  const pct =
    25 * part(save.abilities.length, TOTAL_ABILITIES) +
    25 * part(save.bossesDefeated.length, TOTAL_BOSSES) +
    25 * part(save.spoolFragmentsTotal, t.fragments) +
    25 * part(visited, t.rooms);
  return Math.round(pct);
}
