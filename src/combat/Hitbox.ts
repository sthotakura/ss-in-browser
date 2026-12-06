import type { Rect } from '../core/math';

export type Team = 'player' | 'enemy' | 'neutral';

export interface Hitbox {
  rect: Rect;
  team: Team;
  damage: number;
  knockbackX: number;
  knockbackY: number;
}

/** Set of targets already struck by one swing. */
export class HitSet {
  private set = new Set<unknown>();
  private swing = -1;
  /** Returns true the first time a target is seen during swing `swingId`. */
  tryHit(swingId: number, target: unknown): boolean {
    if (swingId !== this.swing) {
      this.swing = swingId;
      this.set.clear();
    }
    if (this.set.has(target)) return false;
    this.set.add(target);
    return true;
  }
}
