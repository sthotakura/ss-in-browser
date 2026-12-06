import { TILE } from '../../config/display';
import { PROPS } from '../../config/tuning';
import type { AbilityId } from '../../core/events';
import type { Renderer } from '../../core/Renderer';
import { STR } from '../../content/strings';
import { T } from '../../physics/TileMap';
import type { SimApi } from '../../world/SimApi';
import { Entity } from '../Entity';

type Def = ConstructorParameters<typeof Entity>[0];

/** Save point: sit to heal fully, set respawn and save. */
export class RestSpindle extends Entity {
  private glow = 0;
  constructor(def: Def) {
    super(def);
    this.w = 20;
    this.h = 28;
    this.placeBottomCenter();
    this.interactPrompt = STR.prompts.rest;
    this.layer = 10;
  }
  override interact(sim: SimApi): void {
    const p = sim.player;
    p.body.x = this.cx - p.body.w / 2;
    sim.rest(this.id);
    this.glow = 60;
    sim.particles.burst(this.cx, this.y + 8, 20, '#ffd27a', 60, { life: 50, shape: 'glow' });
    sim.events.emit('toast', { text: STR.saved });
  }
  override update(sim: SimApi): void {
    if (this.glow > 0) this.glow--;
    this.interactPrompt = sim.player.state === 'Rest' ? null : STR.prompts.rest;
    if (sim.frame % 14 === 0)
      sim.particles.spawn({
        x: this.cx + sim.rng.range(-3, 3),
        y: this.y + 6,
        vy: -10,
        vx: sim.rng.range(-4, 4),
        life: 50,
        color: '#ffcf70',
        shape: 'glow',
      });
  }
  override render(r: Renderer, sim: SimApi): void {
    const active = sim.save.spindleId === this.id && sim.save.room === sim.room.id;
    r.sprite(`spindle.${active ? 1 : 0}.${Math.floor(sim.frame / 10) % 4}`, this.cx, this.y + this.h);
  }
  override light() {
    return { x: this.cx, y: this.y + 8, r: 60 + this.glow / 2 };
  }
}

/** A character you can talk to. `dialogue` = key in content/dialogue.ts; `shop: true` opens the shop after. */
export class Npc extends Entity {
  constructor(def: Def) {
    super(def);
    this.w = 18;
    this.h = 26;
    this.placeBottomCenter();
    this.interactPrompt = this.bool('shop') ? STR.prompts.shop : STR.prompts.talk;
    this.layer = 15;
  }
  override interact(sim: SimApi): void {
    sim.request({ kind: 'dialogue', id: this.str('dialogue', 'missing'), shop: this.bool('shop') });
  }
  override render(r: Renderer, sim: SimApi): void {
    const face = sim.player.body.cx < this.cx;
    const style = this.str('look', 'lorekeeper');
    r.sprite(`npc.${style}.${Math.floor(sim.frame / 30) % 2}`, this.cx, this.y + this.h, { flip: face });
  }
  override light() {
    return { x: this.cx, y: this.cy, r: 40 };
  }
}

/** A readable sign / lore tablet. */
export class Sign extends Entity {
  constructor(def: Def) {
    super(def);
    this.w = 14;
    this.h = 16;
    this.placeBottomCenter();
    this.interactPrompt = STR.prompts.read;
    this.layer = 8;
  }
  override interact(sim: SimApi): void {
    sim.request({ kind: 'dialogue', id: this.str('dialogue', this.str('text', 'missing')) });
  }
  override render(r: Renderer): void {
    r.sprite(this.type === 'lore' ? 'lore.0' : 'sign.0', this.cx, this.y + this.h);
  }
}

/** Explicit transition to another room's entity (elevators, boss doors). */
export class Door extends Entity {
  constructor(def: Def) {
    super(def);
    this.w = 20;
    this.h = 32;
    this.placeBottomCenter();
    this.interactPrompt = STR.prompts.enter;
    this.layer = 5;
  }
  override interact(sim: SimApi): void {
    sim.events.emit('sound', { name: 'door' });
    sim.travel(this.str('targetRoom', ''), this.str('targetEntityId', ''));
  }
  override render(r: Renderer): void {
    r.sprite('door.0', this.cx, this.y + this.h);
  }
  override light() {
    return { x: this.cx, y: this.cy, r: 34 };
  }
}

/** Grants an ability after a short cutscene. */
export class AbilityShrine extends Entity {
  private timer = 0;
  readonly ability: AbilityId;
  constructor(def: Def) {
    super(def);
    this.w = 24;
    this.h = 32;
    this.placeBottomCenter();
    this.ability = this.str('ability', 'dash') as AbilityId;
    this.interactPrompt = STR.prompts.touch;
    this.layer = 6;
    this.alwaysUpdate = true;
  }
  override init(sim: SimApi): void {
    if (sim.hasAbility(this.ability)) this.interactPrompt = null;
  }
  override interact(sim: SimApi): void {
    if (sim.hasAbility(this.ability) || this.timer > 0) return;
    this.timer = PROPS.SHRINE_CUTSCENE_FRAMES;
    this.interactPrompt = null;
    sim.cutscene(PROPS.SHRINE_CUTSCENE_FRAMES + 10);
    sim.events.emit('sound', { name: 'shrine' });
  }
  override update(sim: SimApi): void {
    if (this.timer > 0) {
      this.timer--;
      const p = sim.player.body;
      for (let i = 0; i < 2; i++) {
        const a = sim.rng.range(0, Math.PI * 2);
        const d = 40 + sim.rng.range(0, 20);
        sim.particles.spawn({
          x: p.cx + Math.cos(a) * d,
          y: p.cy + Math.sin(a) * d,
          vx: -Math.cos(a) * d * 1.6,
          vy: -Math.sin(a) * d * 1.6,
          life: 34,
          color: '#fff0c0',
          shape: 'glow',
        });
      }
      if (this.timer === 0) {
        sim.grantAbility(this.ability);
        sim.events.emit('flash', { frames: 12, color: '#fff4d8' });
        sim.particles.burst(p.cx, p.cy, 40, '#ffe7a0', 160, { life: 40 });
        sim.request({
          kind: 'text',
          speaker: STR.abilities[this.ability].name,
          lines: [STR.abilities[this.ability].desc, STR.abilityHint[this.ability]],
        });
      }
    }
  }
  override render(r: Renderer, sim: SimApi): void {
    const used = sim.hasAbility(this.ability) && this.timer === 0;
    r.sprite(`shrine.${used ? 1 : 0}`, this.cx, this.y + this.h);
    if (!used) {
      const pulse = 0.5 + Math.sin(sim.frame / 12) * 0.3;
      r.circle(this.cx, this.y + 10, 4, '#fff1c4', pulse);
    }
  }
  override light() {
    return { x: this.cx, y: this.y + 10, r: 70 };
  }
}

/** The Weftspire door: opens once three guardian seals are held. Solid while sealed. */
export class SealGate extends Entity {
  private opening = 0;
  private tilesW: number;
  private tilesH: number;
  constructor(def: Def) {
    super(def);
    this.tilesW = this.num('w', 2);
    this.tilesH = this.num('h', 4);
    this.w = this.tilesW * TILE;
    this.h = this.tilesH * TILE;
    this.x = def.x * TILE;
    this.y = def.y * TILE;
    this.interactPrompt = STR.prompts.touch;
    this.layer = 4;
  }
  override init(sim: SimApi): void {
    if (sim.isCollected(this.id)) {
      this.alive = false;
      return;
    }
    this.setTiles(sim, T.GATE);
  }
  private setTiles(sim: SimApi, t: (typeof T)[keyof typeof T]): void {
    for (let ty = this.def.y; ty < this.def.y + this.tilesH; ty++)
      for (let tx = this.def.x; tx < this.def.x + this.tilesW; tx++) sim.map.set(tx, ty, t);
  }
  override interact(sim: SimApi): void {
    const n = sim.sealCount();
    if (n >= 3) {
      sim.request({ kind: 'text', speaker: '', lines: [STR.sealGateOpen] });
      this.opening = 1;
      this.interactPrompt = null;
      sim.cutscene(70);
    } else sim.request({ kind: 'text', speaker: '', lines: [STR.sealGate(n)] });
  }
  /** Interaction happens from the side, so widen the interaction area. */
  override update(sim: SimApi): void {
    if (this.opening > 0) {
      this.opening++;
      sim.camera.shake(2, 2);
      if (this.opening % 4 === 0)
        sim.particles.burst(this.cx, this.y + this.h - this.opening, 3, '#e6c36a', 60);
      if (this.opening > 60) {
        this.setTiles(sim, T.EMPTY);
        sim.markCollected(this.id);
        sim.events.emit('gateOpen', { x: this.cx, y: this.cy });
        this.alive = false;
      }
    }
  }
  override render(r: Renderer, sim: SimApi): void {
    const n = sim.sealCount();
    const lift = Math.max(0, this.opening);
    r.ctx.save();
    r.ctx.beginPath();
    r.ctx.rect(this.x, this.y, this.w, this.h);
    r.ctx.clip();
    r.rect(this.x, this.y - lift, this.w, this.h, '#2a1f3a');
    for (let i = 0; i < this.tilesH * 2; i++)
      r.rect(this.x + 2, this.y - lift + i * 8 + 3, this.w - 4, 1, '#5b4680');
    for (let i = 0; i < 3; i++) {
      const lit = i < n;
      r.circle(this.cx, this.y - lift + 12 + i * 14, 3, lit ? '#ffd76a' : '#4a3a5a');
    }
    r.ctx.restore();
  }
  override light() {
    return { x: this.cx, y: this.cy, r: 50 };
  }
}
