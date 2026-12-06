import { TILE } from '../../config/display';
import { BOSS } from '../../config/tuning';
import type { Renderer } from '../../core/Renderer';
import type { Rng } from '../../core/Rng';
import { STR } from '../../content/strings';
import type { EntityDef } from '../../world/RoomLoader';
import type { SimApi } from '../../world/SimApi';
import type { PlayerHit } from '../player/Player';
import type { HitResponse } from '../Entity';
import { Enemy } from '../enemies/Enemy';

export interface AttackDef {
  id: string;
  weight: number;
  /** Telegraph length in frames at phase 1 (never below BOSS.MIN_TELEGRAPH). */
  tele: number;
  /** First phase that may use this attack. */
  minPhase?: number;
}

/**
 * Weighted random choice that never repeats `last` (unless it is the only option).
 * Exported for tests.
 */
export function pickWeighted(list: readonly AttackDef[], last: string | null, rng: Rng): AttackDef {
  const pool = list.length > 1 ? list.filter((a) => a.id !== last) : list;
  const total = pool.reduce((s, a) => s + a.weight, 0);
  let roll = rng.next() * total;
  for (const a of pool) {
    roll -= a.weight;
    if (roll < 0) return a;
  }
  return pool[pool.length - 1] as AttackDef;
}

export interface ArenaPx {
  left: number;
  right: number;
  top: number;
  floor: number;
}

type State = 'intro' | 'idle' | 'tele' | 'act' | 'roar' | 'dying';

/**
 * Shared boss behaviour: intro → (idle → telegraph → attack)* with phases by health,
 * weighted no-repeat attack choice, death slow-motion and rewards.
 */
export abstract class Boss extends Enemy {
  readonly isBoss = true;
  abstract readonly bossName: string;
  readonly bossId: string;
  phase = 1;
  /** Health fractions at which the next phase starts, e.g. [0.5] or [0.66, 0.33]. */
  protected phaseAt: number[] = [0.5];
  protected bstate: State = 'intro';
  protected t = 0;
  protected current: AttackDef | null = null;
  private last: string | null = null;
  protected teleLen = 0;
  readonly arena: ArenaPx;
  protected dyingFrames = 0;

  constructor(def: EntityDef, w: number, h: number, hp: number, bossId: string) {
    super(def, w, h, hp);
    this.bossId = bossId;
    this.knockback = 0;
    this.drop = 0;
    this.layer = 28;
    this.alwaysUpdate = true;
    const a = (def.arena ?? {}) as Record<string, unknown>;
    const n = (k: string, d: number): number => (typeof a[k] === 'number' ? (a[k] as number) : d);
    const ax = n('x', def.x - 10);
    const ay = n('y', def.y - 10);
    this.arena = {
      left: ax * TILE,
      right: (ax + n('w', 20)) * TILE,
      top: ay * TILE,
      floor: (ay + n('h', 11)) * TILE,
    };
  }

  abstract attacks(): AttackDef[];

  /** Frames to wait between attacks. */
  protected idleFrames(): number {
    return [0, 50, 38, 28][this.phase] ?? 30;
  }

  /** Telegraph length for an attack in the current phase. */
  teleFor(a: AttackDef): number {
    const mult = [1, 1, 0.85, 0.75][this.phase] ?? 0.75;
    return Math.max(BOSS.MIN_TELEGRAPH, Math.round(a.tele * mult));
  }

  get speedMult(): number {
    return [1, 1, 1.2, 1.35][this.phase] ?? 1.35;
  }

  protected set(s: State): void {
    this.bstate = s;
    this.t = 0;
  }

  get telegraphing(): boolean {
    return this.bstate === 'tele';
  }

  /** 0..1 progress through the current telegraph. */
  get teleProgress(): number {
    return this.bstate === 'tele' && this.teleLen > 0 ? this.t / this.teleLen : 0;
  }

  get dying(): boolean {
    return this.bstate === 'dying';
  }

  override ai(sim: SimApi): void {
    this.t++;
    switch (this.bstate) {
      case 'intro':
        this.hurtable = this.t > 20;
        this.onIntro(sim, this.t);
        if (this.t >= 60) this.set('idle');
        break;
      case 'roar':
        this.onRoar(sim, this.t);
        if (this.t >= 45) {
          this.hurtable = true;
          this.set('idle');
        }
        break;
      case 'idle':
        this.onIdle(sim, this.t);
        if (this.t >= this.idleFrames()) {
          const avail = this.attacks().filter((a) => (a.minPhase ?? 1) <= this.phase);
          this.current = pickWeighted(avail, this.last, sim.rng);
          this.last = this.current.id;
          this.teleLen = this.teleFor(this.current);
          this.set('tele');
          this.onTeleStart(sim, this.current.id);
        }
        break;
      case 'tele':
        if (this.current) this.onTele(sim, this.current.id, this.t);
        if (this.t >= this.teleLen && this.current) {
          this.set('act');
          this.onAttackStart(sim, this.current.id);
        }
        break;
      case 'act':
        if (this.current && this.onAttack(sim, this.current.id, this.t)) {
          this.current = null;
          this.set('idle');
        }
        break;
      case 'dying':
        this.dyingFrames++;
        this.onDying(sim, this.dyingFrames);
        if (this.dyingFrames % 6 === 0)
          sim.particles.burst(
            this.cx + sim.rng.range(-this.w / 2, this.w / 2),
            this.cy + sim.rng.range(-this.h / 2, this.h / 2),
            6,
            '#fff1d0',
            120,
            { life: 24 },
          );
        if (this.dyingFrames >= 100) this.finishDeath(sim);
        break;
    }
  }

  // ---------- hooks ----------
  protected onIntro(_sim: SimApi, _t: number): void {}
  protected onRoar(_sim: SimApi, _t: number): void {}
  protected onIdle(_sim: SimApi, _t: number): void {}
  protected onTeleStart(sim: SimApi, _id: string): void {
    sim.events.emit('sound', { name: 'bossTell' });
  }
  protected onTele(_sim: SimApi, _id: string, _t: number): void {}
  protected abstract onAttackStart(sim: SimApi, id: string): void;
  /** Return true when the attack is over. */
  protected abstract onAttack(sim: SimApi, id: string, t: number): boolean;
  protected onDying(_sim: SimApi, _f: number): void {}
  /** Called after the death animation: grant the reward. */
  protected abstract reward(sim: SimApi): void;

  // ---------- damage / phases ----------

  override onHit(hit: PlayerHit, sim: SimApi): HitResponse {
    if (!this.hurtable || this.bstate === 'dying') return 'ignore';
    const res = super.onHit(hit, sim);
    if (this.alive && !this.dying) {
      const frac = this.hp / this.maxHp;
      const next = this.phaseAt[this.phase - 1];
      if (next !== undefined && frac <= next) {
        this.phase++;
        this.current = null;
        this.hurtable = false;
        this.set('roar');
        clearHazards(sim);
        sim.camera.shake(4, 24);
        sim.events.emit('sound', { name: 'bossRoar' });
        sim.particles.burst(this.cx, this.cy, 30, '#ffe0b0', 160, { life: 30 });
      }
    }
    return res;
  }

  override die(sim: SimApi): void {
    // Not removed yet: play the death animation first.
    this.alive = true;
    this.hp = 0;
    this.hurtable = false;
    this.contactDamage = 0;
    this.current = null;
    this.set('dying');
    this.dyingFrames = 0;
    clearHazards(sim);
    sim.time.slowmo(BOSS.DEATH_SLOWMO_FRAMES, 2);
    sim.camera.shake(5, 40);
    sim.events.emit('sound', { name: 'bossDie' });
    sim.events.emit('flash', { frames: 10, color: '#fff4e0' });
  }

  private finishDeath(sim: SimApi): void {
    this.alive = false;
    sim.particles.burst(this.cx, this.cy, 60, '#fff2cf', 220, { life: 50 });
    sim.particles.burst(this.cx, this.cy, 20, '#ffd27a', 80, { life: 60, shape: 'glow' });
    sim.dropGlimmer(this.cx, this.cy - 10, BOSS_GLIMMER[this.bossId] ?? 60);
    sim.bossDefeated(this.bossId);
    this.reward(sim);
  }

  /** Grant an ability with the same reveal text as a shrine. */
  protected grant(sim: SimApi, a: 'dash' | 'threadLine' | 'shear'): void {
    sim.grantAbility(a);
    sim.request({
      kind: 'text',
      speaker: STR.abilities[a].name,
      lines: [STR.abilities[a].desc, STR.abilityHint[a]],
    });
  }

  // ---------- helpers ----------

  protected faceToPlayer(sim: SimApi): void {
    this.facing = sim.player.body.cx < this.cx ? -1 : 1;
  }

  protected get arenaMid(): number {
    return (this.arena.left + this.arena.right) / 2;
  }

  /** Telegraph glow for render: white pulse while telegraphing. */
  protected teleGlow(sim: SimApi): number {
    if (this.bstate !== 'tele') return 0;
    return 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(sim.frame * 0.6)) * Math.min(1, this.teleProgress * 2);
  }

  override render(r: Renderer, sim: SimApi): void {
    const shake = this.bstate === 'dying' ? Math.sin(this.dyingFrames * 1.7) * 2 : 0;
    this.draw(r, sim, shake);
  }

  protected abstract draw(r: Renderer, sim: SimApi, shake: number): void;

  override light() {
    return { x: this.cx, y: this.cy, r: 90 };
  }
}

const BOSS_GLIMMER: Record<string, number> = {
  bobbinWarden: 50,
  thornmother: 80,
  gearjaw: 110,
  chorister: 140,
  unraveler: 0,
};

/** Remove every live boss hazard (on phase change and death). */
export function clearHazards(sim: SimApi): void {
  for (const e of sim.entitiesOfType('bossHazard')) e.alive = false;
  for (const e of sim.entitiesOfType('projectile')) e.alive = false;
  for (const e of sim.entitiesOfType('flier')) if (e.def.summoned === true) e.alive = false;
}
