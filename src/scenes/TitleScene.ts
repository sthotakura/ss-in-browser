import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { Rng } from '../core/Rng';
import { STR, formatTime } from '../content/strings';
import { drawBackground } from '../gfx/parallax';
import { defaultSave, type SaveData } from '../save/SaveData';
import { SLOTS } from '../save/SaveManager';
import { Menu } from '../ui/Menu';
import type { Scene } from './Scene';
import { GameScene } from './GameScene';
import { SettingsScene } from './SettingsScene';
import { CreditsScene } from './CreditsScene';

interface Thread {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

/** Title: "Press any key", then Continue / New Game / Settings / Credits and slot select. */
export class TitleScene implements Scene {
  readonly opaque = true;
  readonly name = 'title';
  private game!: Game;
  private phase: 'press' | 'menu' | 'slots' | 'confirm' = 'press';
  private menu!: Menu;
  private slotMenu!: Menu;
  private confirmMenu!: Menu;
  private slotMode: 'continue' | 'new' = 'continue';
  private saves: (SaveData | null)[] = [null, null, null];
  private threads: Thread[] = [];
  private rng = new Rng(3);
  private t = 0;
  private pendingSlot: 0 | 1 | 2 = 0;
  private confirmKind: 'overwrite' | 'erase' = 'overwrite';

  enter(game: Game, params?: unknown): void {
    this.game = game;
    if ((params as { skipPress?: boolean } | undefined)?.skipPress) this.phase = 'menu';
    this.refresh();
    game.audio.playMusic('title');
  }

  private refresh(): void {
    this.saves = SLOTS.map((s) => this.game.saves.load(s));
    const any = this.saves.some((s) => s);
    const g = this.game;
    this.menu = new Menu(
      [
        { label: STR.menu.continue, disabled: !any, onSelect: () => this.openSlots('continue') },
        { label: STR.menu.newGame, onSelect: () => this.openSlots('new') },
        { label: STR.menu.settings, onSelect: () => g.push(new SettingsScene()) },
        {
          label: STR.menu.credits,
          onSelect: () => g.push(new CreditsScene(), { save: null, ending: false }),
        },
      ],
      {},
      (n) => g.sfx(n),
    );
  }

  private openSlots(mode: 'continue' | 'new'): void {
    this.slotMode = mode;
    this.phase = 'slots';
    const items = SLOTS.map((slot) => ({
      label: () => this.slotLabel(slot),
      disabled: () => mode === 'continue' && !this.saves[slot],
      onSelect: () => this.pickSlot(slot),
    }));
    this.slotMenu = new Menu(
      [...items, { label: STR.menu.back, onSelect: () => (this.phase = 'menu') }],
      { lineH: 30 },
      (n) => this.game.sfx(n),
    );
    if (mode === 'continue') {
      const first = this.saves.findIndex((s) => s);
      if (first >= 0) this.slotMenu.index = first;
    }
  }

  private slotLabel(slot: 0 | 1 | 2): string {
    const s = this.saves[slot];
    if (!s) return `${STR.menu.slot(slot)}   ${STR.menu.empty}`;
    const region = STR.regions[s.region as keyof typeof STR.regions] ?? '';
    return `${STR.menu.slot(slot)}   ${region}   ${formatTime(s.playTimeSeconds)}   ${s.completion}%`;
  }

  private pickSlot(slot: 0 | 1 | 2): void {
    const s = this.saves[slot];
    if (this.slotMode === 'continue' && s) return this.startGame(slot, s);
    if (this.slotMode === 'new') {
      if (s) {
        this.pendingSlot = slot;
        this.confirmKind = 'overwrite';
        this.openConfirm();
      } else this.startGame(slot, defaultSave(slot, this.game.world.startRoom));
    }
  }

  private openConfirm(): void {
    this.phase = 'confirm';
    this.confirmMenu = new Menu(
      [
        {
          label: STR.menu.yes,
          onSelect: () => {
            if (this.confirmKind === 'overwrite')
              this.startGame(this.pendingSlot, defaultSave(this.pendingSlot, this.game.world.startRoom));
            else {
              this.game.saves.erase(this.pendingSlot);
              this.refresh();
              this.openSlots(this.slotMode);
            }
          },
        },
        { label: STR.menu.no, onSelect: () => this.openSlots(this.slotMode) },
      ],
      {},
      (n) => this.game.sfx(n),
    );
    this.confirmMenu.index = 1;
  }

  private startGame(slot: 0 | 1 | 2, save: SaveData): void {
    this.game.activeSlot = slot;
    this.game.saves.save(save);
    this.game.replaceAll(new GameScene(), { save });
  }

  exit(): void {}

  update(): void {
    this.t++;
    const i = this.game.input;
    if (this.t % 3 === 0) {
      this.threads.push({
        x: this.rng.range(0, VIEW_W),
        y: VIEW_H + 4,
        vx: this.rng.range(-8, 8),
        vy: this.rng.range(-30, -12),
        life: 400,
      });
    }
    for (const th of this.threads) {
      th.x += th.vx / 60;
      th.y += th.vy / 60;
      th.life--;
    }
    this.threads = this.threads.filter((th) => th.life > 0 && th.y > -10);
    switch (this.phase) {
      case 'press':
        if (
          this.t > 20 &&
          this.game.devices.anyPressed &&
          (i.justPressed('confirm') ||
            i.justPressed('jump') ||
            i.justPressed('attack') ||
            i.justPressed('pause') ||
            this.anyAction())
        ) {
          this.phase = 'menu';
          this.game.sfx('menuConfirm');
        }
        break;
      case 'menu':
        this.menu.update(i);
        break;
      case 'slots': {
        if (this.slotMenu.update(i) === 'back') this.phase = 'menu';
        const slot = this.slotMenu.index;
        // Erase with the heal / weave key.
        if ((i.justPressed('heal') || i.justPressed('weave')) && slot < 3 && this.saves[slot]) {
          this.pendingSlot = slot as 0 | 1 | 2;
          this.confirmKind = 'erase';
          this.openConfirm();
        }
        break;
      }
      case 'confirm':
        if (this.confirmMenu.update(i) === 'back') this.openSlots(this.slotMode);
        break;
    }
  }

  private anyAction(): boolean {
    const i = this.game.input;
    return (['left', 'right', 'up', 'down', 'dash', 'heal', 'weave', 'cancel', 'map'] as const).some((a) =>
      i.justPressed(a),
    );
  }

  render(r: Renderer): void {
    drawBackground(r, 'hollowLoom', this.t * 0.3, 0, 270);
    r.rect(0, 0, VIEW_W, VIEW_H, '#000000', 0.35);
    const g = r.ctx;
    for (const th of this.threads) {
      g.globalAlpha = Math.min(1, th.life / 100) * 0.8;
      g.fillStyle = '#ffcf80';
      g.fillRect(Math.round(th.x), Math.round(th.y), 1, 3);
    }
    g.globalAlpha = 1;
    // Title: big letters by drawing the pixel font at 3× scale.
    const title = STR.title;
    const scale = 3;
    const w = r.measure(title) * scale;
    const tmpY = 50;
    g.save();
    g.translate(Math.round(VIEW_W / 2 - w / 2), tmpY);
    g.scale(scale, scale);
    r.text(title, 0, 0, { color: '#ffe2a8', shadow: '#5a2a10' });
    g.restore();
    const lineW = w + 20;
    const shimmer = (this.t * 2) % (lineW + 40);
    r.rect(VIEW_W / 2 - lineW / 2, tmpY + 30, lineW, 1, '#ffb347', 0.7);
    r.rect(VIEW_W / 2 - lineW / 2 + shimmer - 20, tmpY + 30, 12, 1, '#ffffff', 0.9);
    r.text(STR.subtitle, VIEW_W / 2, tmpY + 38, { color: '#c8a878', align: 'center' });
    switch (this.phase) {
      case 'press':
        if (Math.floor(this.t / 30) % 2 === 0)
          r.text(STR.pressAnyKey, VIEW_W / 2, 170, { color: '#f4e6c8', align: 'center' });
        break;
      case 'menu':
        this.menu.render(r, VIEW_W / 2, 140);
        break;
      case 'slots':
        r.text(STR.menu.selectSlot, VIEW_W / 2, 118, { color: '#c8a878', align: 'center' });
        this.slotMenu.render(r, VIEW_W / 2, 136);
        r.text('HEAL: erase slot', VIEW_W / 2, VIEW_H - 14, { color: '#6a5a4a', align: 'center' });
        break;
      case 'confirm':
        r.textBox(
          this.confirmKind === 'erase' ? STR.menu.eraseConfirm : STR.menu.overwriteConfirm,
          VIEW_W / 2 - 120,
          130,
          240,
          { color: '#f4e6c8' },
        );
        this.confirmMenu.render(r, VIEW_W / 2, 160);
        break;
    }
    r.text(STR.version, VIEW_W - 6, VIEW_H - 12, { color: '#4a4038', align: 'right' });
  }
}
