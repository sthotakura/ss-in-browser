import { AudioEngine } from '../audio/AudioEngine';
import { cloneKeybinds } from '../config/keybinds';
import type { DebugFlags } from '../debug/flags';
import { SaveManager } from '../save/SaveManager';
import type { Settings } from '../save/SaveData';
import type { Scene } from '../scenes/Scene';
import type { World } from '../world/World';
import { InputState } from './Input';
import { InputDevices } from './InputDevices';
import { Loop } from './Loop';
import { Renderer } from './Renderer';

/** Owns the scene stack, the loop and shared services. */
export class Game {
  readonly renderer: Renderer;
  readonly devices: InputDevices;
  readonly input = new InputState();
  readonly audio = new AudioEngine();
  readonly saves: SaveManager;
  settings: Settings;
  readonly loop: Loop;
  private stack: Scene[] = [];
  debugOverlay = false;
  frame = 0;
  /** Slot of the game in progress (for saving). */
  activeSlot: 0 | 1 | 2 = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly world: World,
    readonly flags: DebugFlags,
  ) {
    this.renderer = new Renderer(canvas);
    this.devices = new InputDevices(window);
    this.saves = new SaveManager(world.startRoom);
    this.settings = this.saves.loadSettings();
    this.applySettings();
    this.debugOverlay = flags.debug;
    this.loop = new Loop(
      (dt) => this.update(dt),
      () => this.render(),
    );
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F3' || e.code === 'Backquote') {
        this.debugOverlay = !this.debugOverlay;
        e.preventDefault();
      }
    });
    document.addEventListener('visibilitychange', () => {
      this.audio.setMuted(document.hidden);
      if (document.hidden) this.onBlur();
      else this.loop.resetClock();
    });
    window.addEventListener('blur', () => this.onBlur());
    const unlock = (): void => this.audio.unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  applySettings(): void {
    this.devices.setKeybinds(cloneKeybinds(this.settings.keybinds));
    this.audio.setVolumes(this.settings.musicVolume, this.settings.sfxVolume);
  }

  saveSettings(): void {
    this.saves.saveSettings(this.settings);
    this.applySettings();
  }

  start(first: Scene, params?: unknown): void {
    this.push(first, params);
    this.loop.start();
  }

  get top(): Scene | undefined {
    return this.stack[this.stack.length - 1];
  }

  get sceneNames(): string[] {
    return this.stack.map((s) => s.name);
  }

  push(s: Scene, params?: unknown): void {
    this.input.reset();
    this.stack.push(s);
    s.enter(this, params);
  }

  pop(): void {
    const s = this.stack.pop();
    s?.exit();
    this.input.reset();
  }

  /** Replace the whole stack with one scene. */
  replaceAll(s: Scene, params?: unknown): void {
    while (this.stack.length) this.pop();
    this.push(s, params);
  }

  find<T extends Scene>(name: string): T | undefined {
    return this.stack.find((s) => s.name === name) as T | undefined;
  }

  private onBlur(): void {
    const top = this.top as (Scene & { onBlur?: () => void }) | undefined;
    top?.onBlur?.();
  }

  sfx(name: string): void {
    this.audio.play(name);
  }

  private update(dt: number): void {
    this.frame++;
    const down = this.devices.sample();
    this.input.update(down, this.devices.lastDevice);
    this.input.lastDevice = this.devices.lastDevice;
    if (this.devices.anyPressed) {
      this.audio.unlock();
    }
    this.top?.update(dt);
  }

  private render(): void {
    const r = this.renderer;
    let from = this.stack.length - 1;
    while (from > 0 && !this.stack[from]?.opaque) from--;
    r.clear('#000');
    for (let i = Math.max(0, from); i < this.stack.length; i++) {
      r.endWorld();
      this.stack[i]?.render(r);
    }
    r.endWorld();
    r.present();
  }
}
