import { VIEW_H, VIEW_W } from '../config/display';
import {
  ALT_KEYBINDS,
  DEFAULT_KEYBINDS,
  REBINDABLE,
  cloneKeybinds,
  keyLabel,
  type Action,
} from '../config/keybinds';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { STR } from '../content/strings';
import { defaultSettings } from '../save/SaveData';
import { Menu, type MenuItem } from '../ui/Menu';
import type { Scene } from './Scene';

/** Volumes, toggles, control preset, key rebinding. */
export class SettingsScene implements Scene {
  readonly opaque = false;
  readonly name = 'settings';
  private game!: Game;
  private menu!: Menu;
  private bindMenu!: Menu;
  private mode: 'main' | 'binds' | 'capture' = 'main';
  private capturing: Action | null = null;
  private msg = '';
  private msgFrames = 0;
  private onClose: (() => void) | undefined;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    this.onClose = (params as { onClose?: () => void } | undefined)?.onClose;
    const s = (): typeof game.settings => game.settings;
    const onOff = (v: boolean): string => (v ? STR.settings.on : STR.settings.off);
    const vol = (v: number): string => '|'.repeat(Math.round(v * 10)).padEnd(10, '.');
    const toggle = (
      k: 'screenShake' | 'reduceFlashing' | 'assistMode' | 'highContrastHud' | 'showTimer',
    ): MenuItem => ({
      label: {
        screenShake: STR.settings.shake,
        reduceFlashing: STR.settings.flashing,
        assistMode: STR.settings.assist,
        highContrastHud: STR.settings.contrast,
        showTimer: STR.settings.timer,
      }[k],
      value: () => onOff(s()[k]),
      onAdjust: () => {
        s()[k] = !s()[k];
        this.commit();
      },
    });
    const items: MenuItem[] = [
      {
        label: STR.settings.music,
        value: () => vol(s().musicVolume),
        onAdjust: (d) => {
          s().musicVolume = Math.max(0, Math.min(1, Math.round((s().musicVolume + d * 0.1) * 10) / 10));
          this.commit();
        },
      },
      {
        label: STR.settings.sfx,
        value: () => vol(s().sfxVolume),
        onAdjust: (d) => {
          s().sfxVolume = Math.max(0, Math.min(1, Math.round((s().sfxVolume + d * 0.1) * 10) / 10));
          this.commit();
          game.sfx('glimmer');
        },
      },
      toggle('screenShake'),
      toggle('reduceFlashing'),
      toggle('assistMode'),
      toggle('highContrastHud'),
      toggle('showTimer'),
      {
        label: STR.settings.preset,
        value: () => (s().keybinds.left[0] === 'KeyA' ? STR.settings.presetAlt : STR.settings.presetDefault),
        onAdjust: () => {
          s().keybinds = cloneKeybinds(s().keybinds.left[0] === 'KeyA' ? DEFAULT_KEYBINDS : ALT_KEYBINDS);
          this.commit();
        },
      },
      { label: STR.settings.controls, value: () => '>', onSelect: () => this.openBinds() },
      {
        label: STR.settings.resetDefaults,
        value: () => '',
        onSelect: () => {
          game.settings = defaultSettings();
          this.commit();
          this.flash('Defaults restored');
        },
      },
      { label: STR.menu.back, value: () => '', onSelect: () => this.close() },
    ];
    this.menu = new Menu(items, { width: 260, lineH: 13 }, (n) => game.sfx(n));
    this.buildBindMenu();
  }

  private buildBindMenu(): void {
    const s = this.game.settings;
    const items: MenuItem[] = REBINDABLE.map((a) => ({
      label: STR.actions[a] ?? a,
      value: () => s.keybinds[a].map(keyLabel).slice(0, 2).join(' / ') || '-',
      onSelect: () => this.startCapture(a),
    }));
    items.push({ label: STR.menu.back, value: () => '', onSelect: () => (this.mode = 'main') });
    this.bindMenu = new Menu(items, { width: 280, lineH: 12 }, (n) => this.game.sfx(n));
  }

  private openBinds(): void {
    this.buildBindMenu();
    this.mode = 'binds';
  }

  private startCapture(a: Action): void {
    this.mode = 'capture';
    this.capturing = a;
    this.game.devices.captureNext = (code) => {
      // Defer to the next update so the key press doesn't leak into the menu.
      setTimeout(() => this.finishCapture(code), 0);
    };
  }

  private finishCapture(code: string): void {
    const a = this.capturing;
    this.capturing = null;
    this.mode = 'binds';
    this.game.input.reset();
    if (!a || code === 'Escape') return;
    const kb = this.game.settings.keybinds;
    // Conflict: a key can only drive one gameplay action.
    for (const other of REBINDABLE) {
      if (other !== a && kb[other].includes(code)) {
        kb[other] = kb[other].filter((c) => c !== code);
        this.flash(STR.settings.movedFrom(keyLabel(code), STR.actions[other] ?? other));
      }
    }
    kb[a] = [code, ...kb[a].filter((c) => c !== code)].slice(0, 3);
    this.commit();
  }

  private flash(m: string): void {
    this.msg = m;
    this.msgFrames = 150;
  }

  private commit(): void {
    this.game.saveSettings();
    this.onClose?.();
  }

  private close(): void {
    this.commit();
    this.game.pop();
  }

  exit(): void {
    this.game.devices.captureNext = null;
  }

  update(): void {
    if (this.msgFrames > 0) this.msgFrames--;
    const i = this.game.input;
    if (this.mode === 'capture') return;
    if (this.mode === 'binds') {
      if (this.bindMenu.update(i) === 'back') this.mode = 'main';
      return;
    }
    if (this.menu.update(i) === 'back') this.close();
  }

  render(r: Renderer): void {
    r.rect(0, 0, VIEW_W, VIEW_H, '#07050a', 0.94);
    r.text(STR.settings.title, VIEW_W / 2, 14, { color: '#ffcf80', align: 'center' });
    if (this.mode === 'main') this.menu.render(r, VIEW_W / 2, 40);
    else {
      r.text(STR.settings.controls, VIEW_W / 2, 28, { color: '#c8a070', align: 'center' });
      this.bindMenu.render(r, VIEW_W / 2, 44);
      r.text(STR.settings.gamepadNote, VIEW_W / 2, VIEW_H - 26, { color: '#6a6058', align: 'center' });
    }
    if (this.mode === 'capture') {
      r.rect(VIEW_W / 2 - 120, VIEW_H / 2 - 16, 240, 32, '#0c0806', 0.95);
      r.strokeRect(VIEW_W / 2 - 120, VIEW_H / 2 - 16, 240, 32, '#ffb347');
      r.text(STR.settings.pressKey, VIEW_W / 2, VIEW_H / 2 - 4, { color: '#ffe2a8', align: 'center' });
    }
    if (this.msgFrames > 0) r.text(this.msg, VIEW_W / 2, VIEW_H - 14, { color: '#fff0c0', align: 'center' });
  }
}
