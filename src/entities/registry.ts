import type { EntityDef } from '../world/RoomLoader';
import type { Entity } from './Entity';
import { Burrower } from './enemies/Burrower';
import { Charger } from './enemies/Charger';
import { Crawler } from './enemies/Crawler';
import { Flier } from './enemies/Flier';
import { Hopper } from './enemies/Hopper';
import { Shield } from './enemies/Shield';
import { Spitter } from './enemies/Spitter';
import { BossArena } from './props/BossArena';
import { AbilityShrine, Door, Npc, RestSpindle, SealGate, Sign } from './props/Interactables';
import {
  Anchor,
  BreakableWall,
  CheckpointTrigger,
  CrumblePlatform,
  DarkZone,
  FallingRock,
  Gate,
  Lamp,
  Lever,
  MovingPlatform,
} from './props/Mechanisms';
import { BouncePod, GlimmerCache, SpoolFragment } from './props/Pickups';
import './bosses/index';

type Ctor = new (def: EntityDef) => Entity;

const TYPES: Record<string, Ctor> = {
  crawler: Crawler,
  hopper: Hopper,
  flier: Flier,
  spitter: Spitter,
  shield: Shield,
  burrower: Burrower,
  charger: Charger,
  restSpindle: RestSpindle,
  glimmerCache: GlimmerCache,
  spoolFragment: SpoolFragment,
  anchor: Anchor,
  breakableWall: BreakableWall,
  lever: Lever,
  gate: Gate,
  movingPlatform: MovingPlatform,
  fallingRock: FallingRock,
  crumblePlatform: CrumblePlatform,
  abilityShrine: AbilityShrine,
  bossArena: BossArena,
  npc: Npc,
  sign: Sign,
  lore: Sign,
  door: Door,
  checkpointTrigger: CheckpointTrigger,
  darkZone: DarkZone,
  lamp: Lamp,
  bouncePod: BouncePod,
  sealGate: SealGate,
};

export const ENEMY_TYPES = ['crawler', 'hopper', 'flier', 'spitter', 'shield', 'burrower', 'charger'];
export const ENTITY_TYPES = Object.keys(TYPES);

/** Entity types that are areas/markers rather than physical objects (skip the "embedded in wall" check). */
export const AREA_TYPES = [
  'breakableWall',
  'gate',
  'bossArena',
  'checkpointTrigger',
  'darkZone',
  'sealGate',
  'movingPlatform',
  'crumblePlatform',
  'fallingRock',
  'anchor',
];

export function createEntity(def: EntityDef): Entity | null {
  const C = TYPES[def.type];
  if (!C) {
    console.warn(`Unknown entity type "${def.type}" (id ${def.id})`);
    return null;
  }
  return new C(def);
}
