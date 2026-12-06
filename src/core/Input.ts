import { ACTIONS, type Action } from '../config/keybinds';

export type Device = 'keyboard' | 'gamepad';

/** What gameplay code sees. Implemented by InputState (real and scripted). */
export interface ActionInput {
  isDown(a: Action): boolean;
  justPressed(a: Action): boolean;
  justReleased(a: Action): boolean;
  heldFrames(a: Action): number;
  /** True if `a` was pressed within the last `frames` frames and not consumed. */
  buffer(a: Action, frames: number): boolean;
  consume(a: Action): void;
  /** Menu-style auto-repeat: true on press, then every few frames while held. */
  repeat(a: Action): boolean;
  readonly lastDevice: Device;
}

const N = ACTIONS.length;
const INDEX = new Map<Action, number>(ACTIONS.map((a, i) => [a, i]));
const idx = (a: Action): number => INDEX.get(a) ?? 0;

/**
 * Pure per-frame action state. Call `update(downSet)` exactly once at the start of each
 * fixed simulation step, so justPressed is never lost or doubled.
 */
export class InputState implements ActionInput {
  frame = 0;
  lastDevice: Device = 'keyboard';
  private down = new Uint8Array(N);
  private prev = new Uint8Array(N);
  private held = new Int32Array(N);
  private pressFrame = new Int32Array(N).fill(-1_000_000);
  private consumed = new Uint8Array(N).fill(1);
  /** Disabled during cutscenes: everything reads as released. */
  enabled = true;

  update(downSet: ReadonlySet<Action>, device?: Device): void {
    this.frame++;
    if (device) this.lastDevice = device;
    for (let i = 0; i < N; i++) {
      const a = ACTIONS[i] as Action;
      this.prev[i] = this.down[i] ?? 0;
      const d = this.enabled && downSet.has(a) ? 1 : 0;
      this.down[i] = d;
      if (d) {
        this.held[i] = (this.held[i] ?? 0) + 1;
        if (!this.prev[i]) {
          this.pressFrame[i] = this.frame;
          this.consumed[i] = 0;
        }
      } else {
        this.held[i] = 0;
      }
    }
  }

  isDown(a: Action): boolean {
    return this.down[idx(a)] === 1;
  }
  justPressed(a: Action): boolean {
    const i = idx(a);
    return this.down[i] === 1 && this.prev[i] === 0;
  }
  justReleased(a: Action): boolean {
    const i = idx(a);
    return this.down[i] === 0 && this.prev[i] === 1;
  }
  heldFrames(a: Action): number {
    return this.held[idx(a)] ?? 0;
  }
  buffer(a: Action, frames: number): boolean {
    const i = idx(a);
    return this.consumed[i] === 0 && this.frame - (this.pressFrame[i] ?? 0) < frames;
  }
  consume(a: Action): void {
    this.consumed[idx(a)] = 1;
  }
  repeat(a: Action): boolean {
    const h = this.heldFrames(a);
    return h === 1 || (h > 18 && h % 5 === 0);
  }
  /** Clear all state (e.g. when a menu opens) so a held key doesn't leak into the next scene. */
  reset(): void {
    this.down.fill(0);
    this.prev.fill(0);
    this.held.fill(0);
    this.consumed.fill(1);
  }
}
