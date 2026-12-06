import type { Camera } from '../core/Camera';
import type { AbilityId, Events } from '../core/events';
import type { ActionInput } from '../core/Input';
import type { Rng } from '../core/Rng';
import type { Time } from '../core/Time';
import type { Entity } from '../entities/Entity';
import type { Player } from '../entities/player/Player';
import type { Particles } from '../gfx/particles';
import type { CollisionWorld } from '../physics/collide';
import type { TileMap } from '../physics/TileMap';
import type { SaveData } from '../save/SaveData';
import type { Room } from './Room';

/** Requests from gameplay to the scene layer (open overlays, etc.). */
export type SimRequest =
  | { kind: 'dialogue'; id: string; shop?: boolean }
  | { kind: 'text'; speaker: string; lines: string[] }
  | { kind: 'shop' }
  | { kind: 'ending' }
  | { kind: 'save' };

/** What entities may use from the simulation. Implemented by Sim. */
export interface SimApi {
  readonly player: Player;
  readonly room: Room;
  readonly map: TileMap;
  readonly col: CollisionWorld;
  readonly rng: Rng;
  readonly events: Events;
  readonly time: Time;
  readonly camera: Camera;
  readonly particles: Particles;
  readonly save: SaveData;
  readonly input: ActionInput;
  readonly frame: number;
  readonly assist: boolean;
  spawn(e: Entity): void;
  entitiesOfType<T extends Entity>(type: string): T[];
  dropGlimmer(x: number, y: number, amount: number): void;
  /** Persistent per-room state, keyed "<roomId>:<key>". */
  isCollected(key: string): boolean;
  markCollected(key: string): void;
  hasAbility(a: AbilityId): boolean;
  grantAbility(a: AbilityId): void;
  addItem(id: string): void;
  hasItem(id: string): boolean;
  addSpoolFragment(): void;
  raiseMaxHealth(): void;
  addGlimmer(n: number): void;
  request(r: SimRequest): void;
  rest(spindleId: string): void;
  startBoss(bossId: string): void;
  bossDefeated(bossId: string): void;
  isBossDefeated(bossId: string): boolean;
  setFlag(k: string, v?: boolean): void;
  flag(k: string): boolean;
  /** Freeze player input for n frames (cutscenes). */
  cutscene(frames: number): void;
  /** Teleport to another room via an explicit door. */
  travel(roomId: string, entityId: string): void;
  setLightRadius(r: number | null): void;
  /** Hazard respawn now (spikes, crushing). */
  hazardRespawn(damage: number): void;
  sealCount(): number;
}
