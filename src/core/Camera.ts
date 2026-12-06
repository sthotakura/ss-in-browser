import { VIEW_H, VIEW_W } from '../config/display';
import { CAMERA, DT } from '../config/tuning';
import { approach, clamp } from './math';
import { Rng } from './Rng';

export interface CameraTarget {
  cx: number;
  cy: number;
  vy: number;
  facing: number;
  lookDir: number;
}

/** Follows a target with a dead zone, look-ahead, fall look-down and screen shake. Pure logic. */
export class Camera {
  x = 0;
  y = 0;
  boundsW = VIEW_W;
  boundsH = VIEW_H;
  private lookAhead = 0;
  private fallLook = 0;
  private lookY = 0;
  private shakeI = 0;
  private shakeFrames = 0;
  private shakeTotal = 1;
  shakeX = 0;
  shakeY = 0;
  shakeEnabled = true;
  private rng = new Rng(99);

  setBounds(w: number, h: number): void {
    this.boundsW = w;
    this.boundsH = h;
  }

  private focus(t: CameraTarget): { fx: number; fy: number } {
    return { fx: t.cx + this.lookAhead, fy: t.cy + this.fallLook + this.lookY - 16 };
  }

  /** Jump straight to the target (room entry). */
  snap(t: CameraTarget): void {
    this.lookAhead = t.facing * CAMERA.LOOKAHEAD * 0.5;
    this.fallLook = 0;
    this.lookY = 0;
    const { fx, fy } = this.focus(t);
    this.x = fx - VIEW_W / 2;
    this.y = fy - VIEW_H / 2;
    this.clampToBounds();
  }

  follow(t: CameraTarget): void {
    this.lookAhead = approach(this.lookAhead, t.facing * CAMERA.LOOKAHEAD, CAMERA.LOOKAHEAD_SPEED * DT);
    const wantFall = t.vy > CAMERA.FALL_LOOK_THRESHOLD ? CAMERA.FALL_LOOK : 0;
    this.fallLook = approach(this.fallLook, wantFall, CAMERA.FALL_LOOK_SPEED * DT);
    this.lookY = approach(this.lookY, t.lookDir * CAMERA.LOOK_UPDOWN, CAMERA.LOOK_SPEED * DT);
    const { fx, fy } = this.focus(t);
    const cx = this.x + VIEW_W / 2;
    const cy = this.y + VIEW_H / 2;
    const hw = CAMERA.DEADZONE_W / 2;
    const hh = CAMERA.DEADZONE_H / 2;
    if (fx > cx + hw) this.x += fx - (cx + hw);
    else if (fx < cx - hw) this.x += fx - (cx - hw);
    if (fy > cy + hh) this.y += fy - (cy + hh);
    else if (fy < cy - hh) this.y += fy - (cy - hh);
    this.clampToBounds();
    this.updateShake();
  }

  clampToBounds(): void {
    if (this.boundsW <= VIEW_W) this.x = (this.boundsW - VIEW_W) / 2;
    else this.x = clamp(this.x, 0, this.boundsW - VIEW_W);
    if (this.boundsH <= VIEW_H) this.y = (this.boundsH - VIEW_H) / 2;
    else this.y = clamp(this.y, 0, this.boundsH - VIEW_H);
  }

  shake(intensity: number, frames: number): void {
    if (!this.shakeEnabled) return;
    if (intensity >= this.shakeI * (this.shakeFrames / this.shakeTotal)) {
      this.shakeI = intensity;
      this.shakeFrames = frames;
      this.shakeTotal = frames;
    }
  }

  updateShake(): void {
    if (this.shakeFrames > 0 && this.shakeEnabled) {
      this.shakeFrames--;
      const k = this.shakeI * (this.shakeFrames / this.shakeTotal);
      this.shakeX = Math.round(this.rng.range(-k, k));
      this.shakeY = Math.round(this.rng.range(-k, k));
    } else {
      this.shakeX = this.shakeY = 0;
    }
  }

  get renderX(): number {
    return Math.round(this.x) + this.shakeX;
  }
  get renderY(): number {
    return Math.round(this.y) + this.shakeY;
  }
}
