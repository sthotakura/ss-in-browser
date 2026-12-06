import { ATTACK } from '../../config/tuning';
import type { AttackDir } from '../../core/events';
import type { Rect } from '../../core/math';

export type AttackPhase = 'none' | 'startup' | 'active' | 'recovery';

/** The attack "layer": runs in parallel to the movement state. */
export class AttackLayer {
  active = false;
  dir: AttackDir = 'side';
  frame = 0;
  cooldown = 0;
  /** Targets already hit by the current swing (each target at most once per swing). */
  readonly hits = new Set<unknown>();
  swingId = 0;

  start(dir: AttackDir): void {
    this.active = true;
    this.dir = dir;
    this.frame = 0;
    this.cooldown = ATTACK.COOLDOWN;
    this.hits.clear();
    this.swingId++;
  }

  cancel(): void {
    this.active = false;
  }

  tick(): void {
    if (this.cooldown > 0) this.cooldown--;
    if (!this.active) return;
    this.frame++;
    if (this.frame >= ATTACK.STARTUP + ATTACK.ACTIVE + ATTACK.RECOVERY) this.active = false;
  }

  get phase(): AttackPhase {
    if (!this.active) return 'none';
    if (this.frame < ATTACK.STARTUP) return 'startup';
    if (this.frame < ATTACK.STARTUP + ATTACK.ACTIVE) return 'active';
    return 'recovery';
  }

  /** Attack hitbox for a body at (x, y, w, h) facing `facing`, or null when not in the active window. */
  hitbox(bx: number, by: number, bw: number, bh: number, facing: number): Rect | null {
    if (this.phase !== 'active') return null;
    return attackRect(this.dir, bx, by, bw, bh, facing);
  }
}

export function attackRect(
  dir: AttackDir,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  facing: number,
): Rect {
  switch (dir) {
    case 'up':
      return {
        x: bx + bw / 2 - ATTACK.VERT_W / 2,
        y: by - ATTACK.VERT_H + 4,
        w: ATTACK.VERT_W,
        h: ATTACK.VERT_H,
      };
    case 'down':
      return { x: bx + bw / 2 - ATTACK.VERT_W / 2, y: by + bh - 4, w: ATTACK.VERT_W, h: ATTACK.VERT_H };
    default: {
      const x = facing > 0 ? bx + bw - 4 : bx - ATTACK.SIDE_W + 4;
      return { x, y: by + bh / 2 - ATTACK.SIDE_H / 2, w: ATTACK.SIDE_W, h: ATTACK.SIDE_H };
    }
  }
}
