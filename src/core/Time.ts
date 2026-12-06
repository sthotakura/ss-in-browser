import { FPS } from '../config/tuning';

/** Gameplay time control: hitstop and slow motion, counted in simulation frames. */
export class Time {
  frame = 0;
  private hitstopFrames = 0;
  private slowFrames = 0;
  private slowEvery = 1;
  private slowCounter = 0;

  hitstop(seconds: number): void {
    this.hitstopFrames = Math.max(this.hitstopFrames, Math.round(seconds * FPS));
  }

  /** Run gameplay at 1/every speed for `frames` real frames. */
  slowmo(frames: number, every = 2): void {
    this.slowFrames = frames;
    this.slowEvery = every;
    this.slowCounter = 0;
  }

  get inHitstop(): boolean {
    return this.hitstopFrames > 0;
  }

  /** Call once per fixed update. Returns true if the gameplay simulation should step this frame. */
  tick(): boolean {
    this.frame++;
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      return false;
    }
    if (this.slowFrames > 0) {
      this.slowFrames--;
      this.slowCounter++;
      return this.slowCounter % this.slowEvery === 0;
    }
    return true;
  }

  reset(): void {
    this.hitstopFrames = 0;
    this.slowFrames = 0;
  }
}
