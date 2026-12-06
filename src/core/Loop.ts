import { DT } from '../config/tuning';

/** Fixed-timestep loop: simulation at exactly 60 Hz, rendering on requestAnimationFrame. */
export class Loop {
  private acc = 0;
  private last = -1;
  private running = false;
  private rafId = 0;
  fps = 60;
  private fpsFrames = 0;
  private fpsTime = 0;

  constructor(
    private readonly update: (dt: number) => void,
    private readonly render: () => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = -1;
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  /** Drop accumulated time (e.g. after the tab was hidden). */
  resetClock(): void {
    this.last = -1;
    this.acc = 0;
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (typeof document !== 'undefined' && document.hidden) {
      this.last = -1;
      return;
    }
    if (this.last < 0) this.last = now;
    let elapsed = (now - this.last) / 1000;
    this.last = now;
    if (elapsed > 0.25) elapsed = 0.25;
    this.acc += elapsed;
    this.fpsFrames++;
    this.fpsTime += elapsed;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
    let steps = 0;
    while (this.acc >= DT && steps < 8) {
      this.update(DT);
      this.acc -= DT;
      steps++;
    }
    if (steps >= 8) this.acc = 0;
    this.render();
  };
}
