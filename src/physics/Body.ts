import type { Rect } from '../core/math';

/** A rectangle that moving bodies can stand on (moving / crumbling platforms). One-way from above. */
export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Movement applied this frame (riders are carried by it). */
  dx: number;
  dy: number;
  active: boolean;
  /** Called each frame something stands on it. */
  onStand?: () => void;
}

/** Kinematic AABB body. x, y = top-left in px. */
export class Body implements Rect {
  vx = 0;
  vy = 0;
  onGround = false;
  onWallLeft = false;
  onWallRight = false;
  /** Wall contact on a grippable (non-slick) wall. */
  gripLeft = false;
  gripRight = false;
  onCeiling = false;
  inWater = false;
  /** Frames left during which one-way platforms are ignored (drop-through). */
  dropFrames = 0;
  /** What the body is standing on. */
  groundKind: 'none' | 'solid' | 'oneway' | 'platform' = 'none';
  platform: Platform | null = null;

  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
  ) {}

  get cx(): number {
    return this.x + this.w / 2;
  }
  get cy(): number {
    return this.y + this.h / 2;
  }
  get bottom(): number {
    return this.y + this.h;
  }
  get right(): number {
    return this.x + this.w;
  }

  rect(): Rect {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }
}
