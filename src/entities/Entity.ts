import { TILE } from '../config/display';
import type { Renderer } from '../core/Renderer';
import type { Rect } from '../core/math';
import type { PlayerHit } from './player/Player';
import type { EntityDef } from '../world/RoomLoader';
import type { SimApi } from '../world/SimApi';

export interface DamageBox {
  rect: Rect;
  damage: number;
  /** Knockback source x (defaults to the box center). */
  fromX?: number;
}

/** How an entity responded to a player attack. */
export type HitResponse = 'hit' | 'blocked' | 'bounce' | 'prop' | 'ignore';

export interface Light {
  x: number;
  y: number;
  r: number;
}

const NO_BOXES: readonly DamageBox[] = [];

/** Base class for everything in a room that isn't a tile. Logic is DOM-free; render() gets a Renderer. */
export abstract class Entity {
  readonly def: EntityDef;
  readonly id: string;
  readonly type: string;
  x = 0;
  y = 0;
  w = 16;
  h = 16;
  alive = true;
  /** Draw order: lower first. Player is drawn at 50. */
  layer = 20;
  /** Can be struck by player attacks. */
  hurtable = false;
  /** Damage dealt on touch (0 = harmless). */
  contactDamage = 0;
  /** Shown as "▲ <prompt>" when the player stands nearby. */
  interactPrompt: string | null = null;
  /** Keeps updating while the sim is in a boss intro / cutscene. */
  alwaysUpdate = false;

  constructor(def: EntityDef) {
    this.def = def;
    this.id = def.id;
    this.type = def.type;
  }

  /** Place this entity bottom-center on tile (def.x, def.y). */
  placeBottomCenter(): void {
    this.x = this.def.x * TILE + TILE / 2 - this.w / 2;
    this.y = (this.def.y + 1) * TILE - this.h;
  }

  /** Place this entity centered on tile (def.x, def.y). */
  placeCenter(): void {
    this.x = this.def.x * TILE + TILE / 2 - this.w / 2;
    this.y = this.def.y * TILE + TILE / 2 - this.h / 2;
  }

  get cx(): number {
    return this.x + this.w / 2;
  }
  get cy(): number {
    return this.y + this.h / 2;
  }

  rect(): Rect {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  num(key: string, d: number): number {
    const v = this.def[key];
    return typeof v === 'number' ? v : d;
  }
  str(key: string, d: string): string {
    const v = this.def[key];
    return typeof v === 'string' ? v : d;
  }
  bool(key: string, d = false): boolean {
    const v = this.def[key];
    return typeof v === 'boolean' ? v : d;
  }

  init(_sim: SimApi): void {}
  update(_sim: SimApi): void {}
  render(_r: Renderer, _sim: SimApi): void {}
  onHit(_hit: PlayerHit, _sim: SimApi): HitResponse {
    return 'ignore';
  }
  damageBoxes(): readonly DamageBox[] {
    return NO_BOXES;
  }
  interact(_sim: SimApi): void {}
  light(): Light | null {
    return null;
  }
  /** Called when the room is unloaded. */
  dispose(_sim: SimApi): void {}
}
