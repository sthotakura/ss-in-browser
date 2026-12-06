import { TILE } from '../../config/display';
import { ATTACK, DT, PLAYER, RESONANCE } from '../../config/tuning';
import type { AbilityId, AttackDir, Events } from '../../core/events';
import type { ActionInput } from '../../core/Input';
import { approach, sign, type Rect } from '../../core/math';
import { Body } from '../../physics/Body';
import { moveBody, type CollisionWorld } from '../../physics/collide';
import { T, isSolidTile, isSpikeTile } from '../../physics/TileMap';
import { AttackLayer, attackRect } from './PlayerAttack';
import { findAnchor, type AnchorPoint } from './PlayerAbilities';
import { STATES, type PlayerStateName } from './PlayerStates';

export interface PlayerEnv {
  input: ActionInput;
  col: CollisionWorld;
  events: Events;
  abilities: ReadonlySet<AbilityId>;
  anchors: readonly AnchorPoint[];
  attackDamage: number;
}

export interface PlayerHit {
  rect: Rect;
  damage: number;
  dir: AttackDir;
  shear: boolean;
  /** Identity used for "hit each target once per swing". */
  swing: number;
}

export type HitKind = 'enemy' | 'blocked' | 'spike' | 'bounce' | 'wall' | 'prop';

/** Wren. Pure logic: no DOM access. */
export class Player {
  readonly body: Body;
  facing: 1 | -1 = 1;
  state: PlayerStateName = 'Idle';
  stateFrames = 0;
  health: number = PLAYER.START_HEALTH;
  maxHealth: number = PLAYER.START_HEALTH;
  resonance = 0;
  iframes = 0;
  coyote = 0;
  /** True once the jump has been cut (or may not be cut, e.g. after a pogo). */
  jumpCut = false;
  dashCooldown = 0;
  airDash = true;
  doubleJump = true;
  wallJumpLock = 0;
  wallDir: -1 | 0 | 1 = 0;
  wallStick = 0;
  dashFrames = 0;
  dashDir: -1 | 1 = 1;
  readonly attack = new AttackLayer();
  shearCharge = 0;
  shearCharged = false;
  shearFrames = 0;
  shearSwing = 0;
  shearHits = new Set<unknown>();
  healFrames = 0;
  threadTarget: AnchorPoint | null = null;
  threadFrames = 0;
  hurtFrames = 0;
  recoilVx = 0;
  recoilFrames = 0;
  lastSafe = { x: 0, y: 0 };
  safeFrames = 0;
  lookFrames = 0;
  lookDir: -1 | 0 | 1 = 0;
  wasOnGround = false;
  jumpedThisFrame = false;
  godMode = false;
  /** Frames since last landing, for squash animation. */
  landFrames = 99;
  landImpact = 0;
  animTime = 0;
  /** Horizontal velocity forced by a cutscene. */
  cutsceneVx = 0;
  env!: PlayerEnv;

  constructor(x: number, y: number) {
    this.body = new Body(x, y, PLAYER.WIDTH, PLAYER.HEIGHT);
    this.lastSafe = { x, y };
  }

  /** Place feet at tile (tx, ty) — the body stands on top of tile row ty+1. */
  placeAtTile(tx: number, ty: number): void {
    this.body.x = tx * TILE + TILE / 2 - this.body.w / 2;
    this.body.y = (ty + 1) * TILE - this.body.h;
    this.body.vx = this.body.vy = 0;
    this.lastSafe = { x: this.body.x, y: this.body.y };
  }

  has(a: AbilityId): boolean {
    return this.env.abilities.has(a);
  }

  setState(name: PlayerStateName, arg?: unknown): void {
    const prev = STATES[this.state];
    prev.exit?.(this, name);
    this.state = name;
    this.stateFrames = 0;
    STATES[name].enter?.(this, arg);
  }

  get inputX(): number {
    const i = this.env.input;
    return (i.isDown('right') ? 1 : 0) - (i.isDown('left') ? 1 : 0);
  }

  get alive(): boolean {
    return this.state !== 'Dead';
  }

  get canAct(): boolean {
    return (
      this.state !== 'Dead' && this.state !== 'Cutscene' && this.state !== 'Rest' && this.state !== 'Hurt'
    );
  }

  /** One fixed simulation step. */
  update(env: PlayerEnv): void {
    this.env = env;
    const b = this.body;
    this.animTime++;
    this.jumpedThisFrame = false;
    if (this.iframes > 0) this.iframes--;
    if (this.dashCooldown > 0) this.dashCooldown--;
    if (this.wallJumpLock > 0) this.wallJumpLock--;
    this.landFrames++;
    this.wasOnGround = b.onGround;
    const preVy = b.vy;

    STATES[this.state].update(this);
    this.stateFrames++;
    if (this.coyote > 0 && !b.onGround) this.coyote--;

    this.updateAttack();

    // Recoil is an additive push for a few frames, so the normal acceleration cannot swallow it.
    const push = this.recoilFrames > 0 ? this.recoilVx : 0;
    if (this.recoilFrames > 0) this.recoilFrames--;
    b.vx += push;
    const fallVy = Math.max(preVy, b.vy);
    moveBody(b, env.col, DT);
    if (b.vx !== 0) b.vx -= push;

    // Landing.
    if (!this.wasOnGround && b.onGround) {
      this.airDash = true;
      this.doubleJump = true;
      this.landFrames = 0;
      this.landImpact = fallVy;
      env.events.emit('land', { vy: fallVy, x: b.cx, y: b.bottom });
      const s = this.state;
      if (s === 'Fall' || s === 'JumpRise' || s === 'WallJump' || s === 'WallSlide') {
        this.setState(Math.abs(b.vx) > 1 || this.inputX !== 0 ? 'Run' : 'Idle');
      }
    }
    // Walked off a ledge: start coyote time.
    if (this.wasOnGround && !b.onGround && !this.jumpedThisFrame && b.vy >= 0) {
      this.coyote = PLAYER.COYOTE_FRAMES;
    }
    if (b.onGround) this.coyote = 0;
    this.trackSafeGround();
  }

  // ---------- movement helpers (used by states) ----------

  horizontal(mult = 1): void {
    const b = this.body;
    const ix = this.inputX;
    const water = b.inWater ? PLAYER.WATER_SPEED_MULT : 1;
    const max = PLAYER.RUN_SPEED * water * mult;
    if (ix !== 0) {
      if (b.onGround && PLAYER.TURN_INSTANT && sign(b.vx) === -ix) b.vx = 0;
      const acc = b.onGround ? PLAYER.GROUND_ACCEL : PLAYER.AIR_ACCEL;
      // Above top speed (after a dash-jump): bleed off at air decel instead of snapping.
      if (Math.abs(b.vx) > max && sign(b.vx) === ix) b.vx = approach(b.vx, ix * max, PLAYER.AIR_DECEL * DT);
      else b.vx = approach(b.vx, ix * max, acc * DT);
    } else {
      b.vx = approach(b.vx, 0, (b.onGround ? PLAYER.GROUND_DECEL : PLAYER.AIR_DECEL) * DT);
    }
  }

  gravity(mult = 1): void {
    const b = this.body;
    let g = PLAYER.GRAVITY * mult * (b.inWater ? PLAYER.WATER_GRAVITY_MULT : 1);
    if (Math.abs(b.vy) < PLAYER.APEX_THRESHOLD && this.env.input.isDown('jump'))
      g *= PLAYER.APEX_GRAVITY_MULT;
    const maxFall = PLAYER.MAX_FALL_SPEED * (b.inWater ? 0.6 : 1);
    b.vy = Math.min(b.vy + g * DT, maxFall);
  }

  updateFacing(): void {
    if (this.state === 'Dash' || this.wallJumpLock > 0 || this.attack.phase === 'active') return;
    if (this.state === 'WallSlide') return;
    const ix = this.inputX;
    if (ix !== 0) this.facing = ix > 0 ? 1 : -1;
  }

  jumpVelocity(base: number): number {
    return base * (this.body.inWater ? PLAYER.WATER_JUMP_MULT : 1);
  }

  doJump(): void {
    const i = this.env.input;
    i.consume('jump');
    this.body.vy = -this.jumpVelocity(PLAYER.JUMP_VELOCITY);
    this.jumpCut = false;
    this.coyote = 0;
    this.jumpedThisFrame = true;
    this.env.events.emit('jump', { kind: 'ground', x: this.body.cx, y: this.body.bottom });
    this.setState('JumpRise');
  }

  canWallJump(): boolean {
    const b = this.body;
    return this.has('wallGrip') && !b.onGround && (b.gripLeft || b.gripRight);
  }

  doWallJump(): void {
    const b = this.body;
    this.env.input.consume('jump');
    const away: -1 | 1 = b.gripLeft ? 1 : -1;
    b.vx = away * PLAYER.WALL_JUMP_VX;
    b.vy = -this.jumpVelocity(PLAYER.WALL_JUMP_VY);
    this.facing = away;
    this.wallJumpLock = PLAYER.WALL_JUMP_LOCK_FRAMES;
    this.jumpCut = false;
    this.jumpedThisFrame = true;
    this.env.events.emit('jump', { kind: 'wall', x: b.cx, y: b.cy });
    this.setState('WallJump');
  }

  doDoubleJump(): void {
    this.env.input.consume('jump');
    this.doubleJump = false;
    this.body.vy = -this.jumpVelocity(PLAYER.DOUBLE_JUMP_VELOCITY);
    this.jumpCut = false;
    this.jumpedThisFrame = true;
    this.env.events.emit('jump', { kind: 'double', x: this.body.cx, y: this.body.bottom });
    this.setState('JumpRise');
  }

  /** Shared air-state input handling. Returns true if a transition happened. */
  airActions(): boolean {
    const i = this.env.input;
    if (i.buffer('jump', PLAYER.JUMP_BUFFER_FRAMES)) {
      if (this.coyote > 0) {
        this.doJump();
        return true;
      }
      if (this.canWallJump()) {
        this.doWallJump();
        return true;
      }
      if (this.has('doubleJump') && this.doubleJump && i.justPressed('jump')) {
        this.doDoubleJump();
        return true;
      }
    }
    return this.tryDash() || this.tryThread();
  }

  tryDash(): boolean {
    const b = this.body;
    if (!this.has('dash') || this.dashCooldown > 0) return false;
    if (!this.env.input.buffer('dash', 4)) return false;
    if (!b.onGround && !this.airDash) return false;
    this.env.input.consume('dash');
    if (!b.onGround) this.airDash = false;
    this.setState('Dash');
    return true;
  }

  tryThread(): boolean {
    if (!this.has('threadLine') || !this.env.input.buffer('weave', 4)) return false;
    const b = this.body;
    const target = this.findAnchor();
    this.env.input.consume('weave');
    if (!target) {
      this.env.events.emit('sound', { name: 'threadMiss' });
      return false;
    }
    this.env.events.emit('threadFire', { x: b.cx, y: b.cy, tx: target.x, ty: target.y });
    this.setState('ThreadPull', target);
    return true;
  }

  findAnchor(): AnchorPoint | null {
    const b = this.body;
    return findAnchor(b.cx, b.cy, this.facing, this.env.anchors, this.env.col.map);
  }

  tryHeal(): boolean {
    const b = this.body;
    if (!b.onGround || this.inputX !== 0) return false;
    if (!this.env.input.isDown('heal')) return false;
    if (this.resonance < RESONANCE.HEAL_COST || this.health >= this.maxHealth) return false;
    this.setState('Heal');
    return true;
  }

  // ---------- attack layer ----------

  private canStartAttack(): boolean {
    const s = this.state;
    return (
      s === 'Idle' || s === 'Run' || s === 'JumpRise' || s === 'Fall' || s === 'WallSlide' || s === 'WallJump'
    );
  }

  private updateAttack(): void {
    const i = this.env.input;
    const a = this.attack;
    a.tick();
    if (
      !a.active &&
      a.cooldown === 0 &&
      this.canStartAttack() &&
      i.buffer('attack', PLAYER.ATTACK_BUFFER_FRAMES)
    ) {
      i.consume('attack');
      let dir: AttackDir = 'side';
      if (i.isDown('up')) dir = 'up';
      else if (i.isDown('down') && !this.body.onGround) dir = 'down';
      if (this.state === 'WallSlide' && dir === 'side') this.facing = this.wallDir === -1 ? 1 : -1;
      a.start(dir);
      this.env.events.emit('attack', { dir, x: this.body.cx, y: this.body.cy, facing: this.facing });
    }
    // Shear: hold attack to charge, release to lunge.
    if (this.has('shear') && this.canAct && this.state !== 'Shear' && this.state !== 'Heal') {
      if (i.isDown('attack')) {
        this.shearCharge++;
        if (this.shearCharge === ATTACK.SHEAR_CHARGE_FRAMES) {
          this.shearCharged = true;
          this.env.events.emit('shearCharged', { x: this.body.cx, y: this.body.cy });
        }
      } else {
        if (this.shearCharged && i.justReleased('attack')) {
          this.shearCharge = 0;
          this.shearCharged = false;
          this.setState('Shear');
          return;
        }
        this.shearCharge = 0;
        this.shearCharged = false;
      }
    } else if (this.state !== 'Shear') {
      this.shearCharge = 0;
      this.shearCharged = false;
    }
  }

  /** The active damaging hitbox this frame, if any. */
  currentHit(): PlayerHit | null {
    const b = this.body;
    if (this.state === 'Shear') {
      const x = this.facing > 0 ? b.x + b.w - 6 : b.x - ATTACK.SHEAR_W + 6;
      return {
        rect: { x, y: b.cy - ATTACK.SHEAR_H / 2, w: ATTACK.SHEAR_W, h: ATTACK.SHEAR_H },
        damage: ATTACK.SHEAR_DAMAGE + (this.env.attackDamage - ATTACK.DAMAGE),
        dir: 'side',
        shear: true,
        swing: -this.shearSwing,
      };
    }
    const r = this.attack.hitbox(b.x, b.y, b.w, b.h, this.facing);
    if (!r) return null;
    return {
      rect: r,
      damage: this.env.attackDamage,
      dir: this.attack.dir,
      shear: false,
      swing: this.attack.swingId,
    };
  }

  /** Has this target already been hit by the current swing? Marks it as hit. */
  markHit(target: unknown): boolean {
    const set = this.state === 'Shear' ? this.shearHits : this.attack.hits;
    if (set.has(target)) return false;
    set.add(target);
    return true;
  }

  /** Called by the combat system when the current swing connects. */
  onHitResult(kind: HitKind, dir: AttackDir): void {
    if (kind === 'enemy') this.resonance = Math.min(RESONANCE.MAX, this.resonance + RESONANCE.PER_HIT);
    if (dir === 'down' && (kind === 'enemy' || kind === 'spike' || kind === 'bounce' || kind === 'blocked')) {
      this.pogo();
      return;
    }
    if (dir === 'side' && this.state !== 'Shear' && (kind === 'enemy' || kind === 'blocked')) {
      this.recoilVx = -this.facing * (kind === 'blocked' ? ATTACK.RECOIL_VX * 2.5 : ATTACK.RECOIL_VX);
      this.recoilFrames = kind === 'blocked' ? 10 : 6;
    }
  }

  pogo(): void {
    const b = this.body;
    b.vy = ATTACK.POGO_VY;
    this.airDash = true;
    this.doubleJump = true;
    this.dashCooldown = 0;
    this.jumpCut = true;
    this.env.events.emit('pogo', { x: b.cx, y: b.bottom });
    this.setState('JumpRise');
  }

  /** Down-attack hitbox for spike pogo checks. */
  downAttackRect(): Rect {
    const b = this.body;
    return attackRect('down', b.x, b.y, b.w, b.h, this.facing);
  }

  // ---------- damage ----------

  /** Apply damage from a source at x = fromX. Returns true if damage was taken. */
  hurt(amount: number, fromX: number, iframes: number = PLAYER.HURT_IFRAMES): boolean {
    if (this.iframes > 0 || this.state === 'Dead' || this.state === 'Cutscene') return false;
    if (!this.godMode) this.health = Math.max(0, this.health - amount);
    this.iframes = iframes;
    this.attack.cancel();
    this.env.events.emit('playerDamaged', { amount, health: this.health, x: this.body.cx, y: this.body.cy });
    if (this.health <= 0) {
      this.setState('Dead');
      return true;
    }
    this.setState('Hurt', fromX);
    return true;
  }

  // ---------- hazard respawn bookkeeping ----------

  private trackSafeGround(): void {
    const b = this.body;
    if (!b.onGround || b.groundKind !== 'solid' || this.state === 'Dead') {
      this.safeFrames = 0;
      return;
    }
    const map = this.env.col.map;
    const tx0 = Math.floor((b.x - 2) / TILE) - 1;
    const tx1 = Math.floor((b.x + b.w + 2) / TILE) + 1;
    const ty = Math.floor((b.bottom + 1) / TILE);
    for (let tx = tx0; tx <= tx1; tx++) {
      for (let dy = -2; dy <= 0; dy++)
        if (isSpikeTile(map.get(tx, ty + dy))) return void (this.safeFrames = 0);
      // Edge tile next to a pit counts as unsafe on the outermost columns.
      const below = map.get(tx, ty);
      if (tx >= tx0 + 1 && tx <= tx1 - 1 && !isSolidTile(below) && below !== T.ONEWAY)
        return void (this.safeFrames = 0);
    }
    this.safeFrames++;
    if (this.safeFrames >= PLAYER.SAFE_GROUND_FRAMES) this.lastSafe = { x: b.x, y: b.y };
  }

  refill(): void {
    this.airDash = true;
    this.doubleJump = true;
  }
}
