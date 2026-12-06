import type { EntityDef } from '../../world/RoomLoader';
import type { Entity } from '../Entity';

type BossFactory = (def: EntityDef) => Entity;

const factories = new Map<string, BossFactory>();

export function registerBoss(id: string, f: BossFactory): void {
  factories.set(id, f);
}

export function createBoss(id: string, def: EntityDef): Entity | null {
  const f = factories.get(id);
  return f ? f(def) : null;
}

export const BOSS_IDS = ['bobbinWarden', 'thornmother', 'gearjaw', 'chorister', 'unraveler'] as const;
