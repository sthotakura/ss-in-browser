import {
  ACTIONS,
  GAMEPAD_BUTTONS,
  GAMEPAD_DEADZONE,
  type Action,
  type Keybinds,
  cloneKeybinds,
  DEFAULT_KEYBINDS,
} from '../config/keybinds';
import type { Device } from './Input';

/** DOM side of input: keyboard listeners and gamepad polling → a set of down actions. */
export class InputDevices {
  private keysDown = new Set<string>();
  /** Keys pressed since the last sample, so very short taps are not lost. */
  private keysTapped = new Set<string>();
  private keybinds: Keybinds = cloneKeybinds(DEFAULT_KEYBINDS);
  private codeToActions = new Map<string, Action[]>();
  private out = new Set<Action>();
  lastDevice: Device = 'keyboard';
  /** Set when any key/button was pressed (used to unlock audio, "press any key"). */
  anyPressed = false;
  /** If set, the next keydown is captured for rebinding instead of being an action. */
  captureNext: ((code: string) => void) | null = null;
  private padPrev = new Set<number>();

  constructor(target: Window = window) {
    this.rebuild();
    target.addEventListener('keydown', (e) => this.onKeyDown(e));
    target.addEventListener('keyup', (e) => this.onKeyUp(e));
    target.addEventListener('blur', () => {
      this.keysDown.clear();
    });
  }

  setKeybinds(k: Keybinds): void {
    this.keybinds = cloneKeybinds(k);
    this.rebuild();
  }

  private rebuild(): void {
    this.codeToActions.clear();
    for (const a of ACTIONS) {
      for (const code of this.keybinds[a]) {
        const list = this.codeToActions.get(code) ?? [];
        list.push(a);
        this.codeToActions.set(code, list);
      }
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (this.captureNext) {
      e.preventDefault();
      const cb = this.captureNext;
      this.captureNext = null;
      cb(e.code);
      return;
    }
    if (
      this.codeToActions.has(e.code) ||
      e.code === 'Tab' ||
      e.code === 'Space' ||
      e.code.startsWith('Arrow')
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;
    this.keysDown.add(e.code);
    this.keysTapped.add(e.code);
    this.lastDevice = 'keyboard';
    this.anyPressed = true;
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.code);
  }

  /** Called once per fixed update. */
  sample(): ReadonlySet<Action> {
    this.out.clear();
    for (const code of this.keysDown) this.addCode(code);
    for (const code of this.keysTapped) this.addCode(code);
    this.keysTapped.clear();
    this.pollGamepads();
    return this.out;
  }

  private addCode(code: string): void {
    const acts = this.codeToActions.get(code);
    if (acts) for (const a of acts) this.out.add(a);
  }

  private pollGamepads(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads();
    } catch {
      return;
    }
    const nowDown = new Set<number>();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      pad.buttons.forEach((b, i) => {
        if (b.pressed || b.value > 0.5) nowDown.add(i);
      });
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (ax < -GAMEPAD_DEADZONE) this.out.add('left');
      if (ax > GAMEPAD_DEADZONE) this.out.add('right');
      if (ay < -GAMEPAD_DEADZONE) this.out.add('up');
      if (ay > GAMEPAD_DEADZONE) this.out.add('down');
      if (Math.abs(ax) > GAMEPAD_DEADZONE || Math.abs(ay) > GAMEPAD_DEADZONE) this.markPad();
    }
    for (const a of ACTIONS) {
      for (const b of GAMEPAD_BUTTONS[a]) if (nowDown.has(b)) this.out.add(a);
    }
    for (const b of nowDown) if (!this.padPrev.has(b)) this.markPad();
    this.padPrev = nowDown;
  }

  private markPad(): void {
    this.lastDevice = 'gamepad';
    this.anyPressed = true;
  }

  get currentKeybinds(): Keybinds {
    return this.keybinds;
  }
}
