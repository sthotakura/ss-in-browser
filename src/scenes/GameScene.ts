import { TILE, VIEW_H, VIEW_W } from '../config/display';
import { DT } from '../config/tuning';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import type { Entity } from '../entities/Entity';
import { drawDebugHud, drawDebugWorld } from '../debug/DebugOverlay';
import { drawBackground, drawForeground } from '../gfx/parallax';
import { drawDarkness, drawVignette, type LightSource } from '../gfx/lighting';
import { paletteFor } from '../gfx/palette';
import { renderSlash, renderWren, wrenFrameKey } from '../gfx/sprites/wrenRender';
import { drawCovers, renderTileLayer } from '../gfx/tiles';
import { ambient, attachEffects, runDust } from '../gfx/effects';
import { T } from '../physics/TileMap';
import type { SaveData } from '../save/SaveData';
import { Hud } from '../ui/Hud';
import { Toasts } from '../ui/Toast';
import { Sim } from '../world/Sim';
import type { Scene } from './Scene';
import { PauseScene } from './PauseScene';
import { MapScene } from './MapScene';
import { DialogueScene } from './DialogueScene';
import { ShopScene } from './ShopScene';
import { CreditsScene } from './CreditsScene';
import { wireAudio } from '../audio/wire';
import type { AbilityId } from '../core/events';
import { STR } from '../content/strings';

export interface GameSceneParams {
  save: SaveData;
  room?: string;
  pos?: { x: number; y: number };
  abilities?: AbilityId[];
}

interface BossLike {
  isBoss: true;
  bossName: string;
  hp: number;
  maxHp: number;
  alive: boolean;
}

/** The gameplay scene: runs the Sim and draws the world. */
export class GameScene implements Scene {
  readonly opaque = true;
  readonly name = 'game';
  game!: Game;
  sim!: Sim;
  private tileLayer: HTMLCanvasElement | null = null;
  private tileVersion = -1;
  private tileRoom = '';
  private hud = new Hud();
  readonly toasts = new Toasts();
  private sorted: Entity[] = [];
  private trail: { x: number; y: number; key: string; flip: boolean; life: number }[] = [];
  private unsub: (() => void)[] = [];
  private lights: LightSource[] = [];

  enter(game: Game, params?: unknown): void {
    this.game = game;
    const p = params as GameSceneParams;
    this.sim = new Sim({
      world: game.world,
      save: p.save,
      input: game.input,
      seed: game.flags.seed ?? undefined,
      assist: game.settings.assistMode,
      god: game.flags.god,
    });
    for (const a of p.abilities ?? []) this.sim.abilities.add(a);
    if (p.abilities?.length) p.save.abilities = [...this.sim.abilities];
    this.applySettings();
    const ev = this.sim.events;
    this.unsub.push(
      ev.on('toast', (t) =>
        this.toasts.push(t.text, t.sub && t.sub.startsWith('+') ? t.sub : this.abilitySub(t.sub)),
      ),
      ev.on('glimmerPicked', (g) => this.hud.onGlimmer(g.amount)),
    );
    this.unsub.push(...attachEffects(this.sim));
    this.unsub.push(...wireAudio(this.sim.events, game.audio));
    this.sim.start(p.room, p.pos);
    this.exposeDebug();
  }

  private abilitySub(sub?: string): string | undefined {
    if (!sub) return undefined;
    const hint = STR.abilityHint[sub as AbilityId];
    if (!hint) return sub;
    return hint;
  }

  applySettings(): void {
    const s = this.game.settings;
    this.sim.camera.shakeEnabled = s.screenShake;
    this.sim.assist = s.assistMode;
  }

  exit(): void {
    for (const u of this.unsub) u();
    this.unsub = [];
  }

  onBlur(): void {
    if (this.game.top === this) this.openPause();
  }

  private openPause(): void {
    this.persistPlayTime();
    this.game.push(new PauseScene(), { gameScene: this });
  }

  /** Write play time etc. without moving the respawn point. */
  persistPlayTime(): void {
    this.game.saves.save(this.sim.syncSave());
  }

  update(dt: number): void {
    const g = this.game;
    const i = g.input;
    const sim = this.sim;
    if (i.justPressed('pause') && sim.fade.phase === 'none') {
      this.openPause();
      return;
    }
    if (i.justPressed('map') && sim.fade.phase === 'none') {
      g.push(new MapScene(), { gameScene: this });
      return;
    }
    sim.update();
    if (sim.fade.phase === 'none') {
      ambient(sim);
      runDust(sim);
    }
    sim.save.playTimeSeconds += dt;
    this.toasts.update();
    this.updateTrail();
    this.hud.update(this.hudState());
    this.drainRequests();
  }

  private drainRequests(): void {
    const sim = this.sim;
    while (sim.requests.length) {
      const r = sim.requests.shift();
      if (!r) break;
      switch (r.kind) {
        case 'save':
          this.game.saves.save(sim.syncSave());
          break;
        case 'dialogue':
          this.game.push(new DialogueScene(), {
            id: r.id,
            then: r.shop ? 'shop' : undefined,
            gameScene: this,
          });
          return;
        case 'text':
          this.game.push(new DialogueScene(), { speaker: r.speaker, lines: r.lines, gameScene: this });
          return;
        case 'shop':
          this.game.push(new ShopScene(), { gameScene: this });
          return;
        case 'ending':
          this.game.saves.save(sim.syncSave());
          this.game.replaceAll(new CreditsScene(), { save: sim.save, ending: true });
          return;
      }
    }
  }

  private updateTrail(): void {
    const p = this.sim.player;
    for (const t of this.trail) t.life--;
    this.trail = this.trail.filter((t) => t.life > 0);
    if ((p.state === 'Dash' || p.state === 'Shear') && this.sim.frame % 2 === 0) {
      this.trail.push({
        x: p.body.cx,
        y: p.body.bottom + 1,
        key: wrenFrameKey(p),
        flip: p.facing < 0,
        life: 10,
      });
    }
  }

  private hudState() {
    const sim = this.sim;
    const p = sim.player;
    let boss: { name: string; hp: number; maxHp: number } | null = null;
    for (const e of sim.room.entities) {
      const b = e as unknown as BossLike;
      if (b.isBoss && b.alive) boss = { name: b.bossName, hp: Math.max(0, b.hp), maxHp: b.maxHp };
    }
    return {
      health: p.health,
      maxHealth: p.maxHealth,
      resonance: p.resonance,
      glimmer: sim.save.glimmer,
      healing: p.state === 'Heal',
      frame: sim.frame,
      boss,
      timer: this.game.settings.showTimer ? sim.save.playTimeSeconds : null,
      highContrast: this.game.settings.highContrastHud,
    };
  }

  render(r: Renderer): void {
    const sim = this.sim;
    const room = sim.room;
    const cam = sim.camera;
    const cx = cam.renderX;
    const cy = cam.renderY;
    const pal = paletteFor(room.region);
    drawBackground(r, room.region, cx, cy, room.pxH);

    // Static tiles (rebuilt only when the map changes).
    if (this.tileRoom !== room.id || this.tileVersion !== room.map.version || !this.tileLayer) {
      this.tileLayer = renderTileLayer(
        room.map,
        room.region,
        this.tileRoom === room.id ? (this.tileLayer ?? undefined) : undefined,
      );
      this.tileVersion = room.map.version;
      this.tileRoom = room.id;
    }
    r.beginWorld(cx, cy);
    const sx = Math.max(0, cx);
    const sy = Math.max(0, cy);
    const sw = Math.min(VIEW_W, this.tileLayer.width - sx);
    const sh = Math.min(VIEW_H, this.tileLayer.height - sy);
    if (sw > 0 && sh > 0) r.ctx.drawImage(this.tileLayer, sx, sy, sw, sh, sx, sy, sw, sh);

    // Entities behind the player, player, entities in front.
    const ents = this.sorted;
    ents.length = 0;
    for (const e of room.entities) ents.push(e);
    ents.sort((a, b) => a.layer - b.layer);
    let i = 0;
    for (; i < ents.length && (ents[i] as Entity).layer < 50; i++)
      this.drawEntity(r, ents[i] as Entity, cx, cy);
    for (const t of this.trail)
      r.sprite(t.key, t.x, t.y, { flip: t.flip, alpha: t.life / 20, tint: '#ffcf80' });
    renderWren(r, sim.player);
    renderSlash(r, sim.player);
    for (; i < ents.length; i++) this.drawEntity(r, ents[i] as Entity, cx, cy);
    drawCovers(r.ctx, room.map, room.region);

    // Water (animated) over everything in it.
    this.drawWater(r, cx, cy, pal.water);
    sim.particles.render(r);
    if (this.game.debugOverlay) drawDebugWorld(r, sim);
    r.endWorld();

    drawForeground(r, room.region, cx, cy, room.pxH);
    this.drawLighting(r, cx, cy);
    drawVignette(r, pal.vignette, room.data.dark ? 0.3 : 0.6);

    this.hud.render(r, this.hudState());
    this.toasts.render(r);
    this.drawPrompt(r, cx, cy);
    if (sim.areaTitle.frames > 0 && sim.areaTitle.text) {
      const f = sim.areaTitle.frames;
      const a = Math.min(1, f / 30, (150 - f) / 30);
      r.text(sim.areaTitle.text, VIEW_W / 2, 92, { color: '#f4e6c8', align: 'center', alpha: a });
      const w = r.measure(sim.areaTitle.text);
      r.rect(VIEW_W / 2 - w / 2 - 10, 104, w + 20, 1, '#ffb347', a * 0.8);
    }
    if (sim.flashFrames > 0 && !this.game.settings.reduceFlashing)
      r.rect(0, 0, VIEW_W, VIEW_H, sim.flashColor, Math.min(0.7, sim.flashFrames / 14));
    const fade = sim.fadeAmount;
    if (fade > 0) r.rect(0, 0, VIEW_W, VIEW_H, '#000000', fade);
    if (sim.player.state === 'Dead' && sim.fade.phase !== 'in') {
      r.text(STR.gameOver, VIEW_W / 2, VIEW_H / 2 - 4, {
        color: '#e8c8a0',
        align: 'center',
        alpha: Math.min(1, sim.player.stateFrames / 40),
      });
    }
    if (this.game.debugOverlay) drawDebugHud(r, sim, this.game.loop.fps, this.game.sceneNames);
  }

  private drawEntity(r: Renderer, e: Entity, cx: number, cy: number): void {
    if (e.x + e.w < cx - 48 || e.x > cx + VIEW_W + 48 || e.y + e.h < cy - 64 || e.y > cy + VIEW_H + 64) {
      // Bosses draw big; let them decide.
      if (!(e as unknown as BossLike).isBoss) return;
    }
    e.render(r, this.sim);
  }

  private drawWater(r: Renderer, cx: number, cy: number, color: string): void {
    const map = this.sim.room.map;
    const x0 = Math.max(0, Math.floor(cx / TILE));
    const y0 = Math.max(0, Math.floor(cy / TILE));
    const x1 = Math.min(map.w - 1, Math.floor((cx + VIEW_W) / TILE));
    const y1 = Math.min(map.h - 1, Math.floor((cy + VIEW_H) / TILE));
    const g = r.ctx;
    const f = this.sim.frame;
    for (let ty = y0; ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        if (map.get(tx, ty) !== T.WATER) continue;
        const surface = map.get(tx, ty - 1) !== T.WATER;
        g.globalAlpha = 0.45;
        g.fillStyle = color;
        g.fillRect(tx * TILE, ty * TILE + (surface ? 4 : 0), TILE, surface ? 12 : TILE);
        if (surface) {
          g.globalAlpha = 0.8;
          g.fillStyle = '#e8ffff';
          for (let x = 0; x < TILE; x += 2) {
            const wy = Math.round(Math.sin((tx * TILE + x) / 6 + f / 15) * 1.5);
            g.fillRect(tx * TILE + x, ty * TILE + 4 + wy, 2, 1);
          }
        }
      }
    g.globalAlpha = 1;
  }

  private drawLighting(r: Renderer, cx: number, cy: number): void {
    const sim = this.sim;
    const room = sim.room;
    if (room.darkness <= 0) return;
    const L = this.lights;
    L.length = 0;
    const p = sim.player.body;
    const flick = Math.sin(sim.frame / 7) + Math.sin(sim.frame / 3.1) * 0.5;
    if (sim.player.alive) L.push({ x: p.cx - cx, y: p.cy - cy, r: sim.playerLight });
    for (const e of room.entities) {
      const l = e.light();
      if (l && !room.map.coveredAt(l.x, l.y)) L.push({ x: l.x - cx, y: l.y - cy, r: l.r });
    }
    drawDarkness(r, L, room.darkness, flick);
  }

  private drawPrompt(r: Renderer, cx: number, cy: number): void {
    const sim = this.sim;
    const p = sim.player;
    if (!p.canAct || !p.body.onGround || sim.fade.phase !== 'none') return;
    const e = sim.nearestInteractable();
    if (!e || !e.interactPrompt) return;
    const txt = `^ ${e.interactPrompt}`;
    const x = e.cx - cx;
    const y = e.y - cy - 12 + Math.round(Math.sin(sim.frame / 10));
    const w = r.measure(txt) + 8;
    r.rect(x - w / 2, y - 2, w, 12, '#0c0806', 0.7);
    r.text(txt, x, y, { color: '#ffe8b8', align: 'center' });
  }

  private exposeDebug(): void {
    if (!this.game.flags.debug) return;
    const w = window as unknown as { __game?: unknown };
    const sim = this.sim;
    const game = this.game;
    w.__game = {
      get scene() {
        return game.top?.name;
      },
      get scenes() {
        return game.sceneNames;
      },
      get room() {
        return sim.room.id;
      },
      get player() {
        const b = sim.player.body;
        return {
          x: b.x,
          y: b.y,
          vx: b.vx,
          vy: b.vy,
          state: sim.player.state,
          health: sim.player.health,
          onGround: b.onGround,
        };
      },
      get save() {
        return sim.save;
      },
      rest: () => {
        const sp = sim.room.entities.find((e) => e.type === 'restSpindle');
        if (sp) sp.interact(sim);
        return !!sp;
      },
      sim,
    };
  }
}

export const FRAME_DT = DT;
