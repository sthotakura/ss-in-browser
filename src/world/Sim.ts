import { TILE } from '../config/display';
import { ATTACK, DT, ECONOMY, PLAYER, TRANSITION } from '../config/tuning';
import { Camera } from '../core/Camera';
import { EventBus } from '../core/EventBus';
import type { AbilityId, GameEvents } from '../core/events';
import type { ActionInput } from '../core/Input';
import { Rng } from '../core/Rng';
import { Time } from '../core/Time';
import { resolvePlayerAttack, resolvePlayerDamage } from '../combat/CombatSystem';
import type { Entity } from '../entities/Entity';
import { Player, type PlayerEnv } from '../entities/player/Player';
import { createEntity } from '../entities/registry';
import { Glimmer } from '../entities/props/Glimmer';
import { LostSkein } from '../entities/props/LostSkein';
import { Particles } from '../gfx/particles';
import { T, isBreakable } from '../physics/TileMap';
import type { SaveData } from '../save/SaveData';
import { STR, abilityName } from '../content/strings';
import { Room } from './Room';
import type { SimApi, SimRequest } from './SimApi';
import type { World } from './World';
import { completionPercent } from './progression';

export interface SimOptions {
  world: World;
  save: SaveData;
  input: ActionInput;
  seed?: number;
  assist?: boolean;
  god?: boolean;
}

type Spawn =
  | { kind: 'pos'; x: number; y: number; vx: number; vy: number; facing: 1 | -1 }
  | { kind: 'entity'; id: string }
  | { kind: 'spindle' }
  | { kind: 'start' };

type Pending = { kind: 'room'; roomId: string; spawn: Spawn } | { kind: 'hazard' } | { kind: 'death' };

interface Fade {
  phase: 'none' | 'out' | 'in';
  frame: number;
  frames: number;
  pending: Pending | null;
}

/** The whole gameplay simulation for one save file. No DOM access. */
export class Sim implements SimApi {
  readonly world: World;
  readonly save: SaveData;
  readonly input: ActionInput;
  readonly events = new EventBus<GameEvents>();
  readonly rng: Rng;
  readonly time = new Time();
  readonly camera = new Camera();
  readonly particles: Particles;
  readonly player: Player;
  readonly abilities = new Set<AbilityId>();
  room!: Room;
  frame = 0;
  assist: boolean;
  fade: Fade = { phase: 'none', frame: 0, frames: 1, pending: null };
  readonly requests: SimRequest[] = [];
  /** Boss currently being fought, if any. */
  activeBoss: string | null = null;
  private spawnQueue: Entity[] = [];
  private cutsceneFrames = 0;
  private deathFrames = 0;
  private diedByHazard = false;
  private env: PlayerEnv;
  /** Room-local player position at death (for the Lost Skein). */
  private deathPos: { room: string; x: number; y: number } | null = null;
  lightOverride: number | null = null;
  /** Frames of white/coloured screen flash requested by gameplay. */
  flashFrames = 0;
  flashColor = '#ffffff';
  /** Big "region name" title card timer. */
  areaTitle = { text: '', frames: 0 };
  private lastRegion = '';

  constructor(o: SimOptions) {
    this.world = o.world;
    this.save = o.save;
    this.input = o.input;
    this.rng = new Rng(o.seed ?? 12345);
    this.particles = new Particles(new Rng((o.seed ?? 12345) ^ 0x5bd1e995));
    this.assist = o.assist ?? false;
    for (const a of this.save.abilities) this.abilities.add(a as AbilityId);
    this.player = new Player(0, 0);
    this.player.maxHealth = this.save.maxHealth;
    this.player.health = this.save.maxHealth;
    this.player.godMode = o.god ?? false;
    this.env = {
      input: this.input,
      col: { map: undefined as never, platforms: [] },
      events: this.events,
      abilities: this.abilities,
      anchors: [],
      attackDamage: ATTACK.DAMAGE,
    };
    this.player.env = this.env;
    this.events.on('flash', (f) => {
      this.flashFrames = f.frames;
      this.flashColor = f.color;
    });
    this.events.on('shake', (s) => this.camera.shake(s.intensity, s.frames));
  }

  // ---------- SimApi getters ----------
  get map() {
    return this.room.map;
  }
  get col() {
    return this.env.col;
  }

  // ---------- starting / rooms ----------

  /** Begin play: at the last rest spindle, or the world start, or a debug room. */
  start(roomId?: string, pos?: { x: number; y: number }): void {
    if (roomId) {
      const spawn: Spawn = pos
        ? { kind: 'pos', x: pos.x * TILE + 8, y: (pos.y + 1) * TILE, vx: 0, vy: 0, facing: 1 }
        : { kind: 'start' };
      this.enterRoom(roomId, spawn);
    } else if (this.save.spindleId) {
      this.enterRoom(this.save.room, { kind: 'spindle' });
    } else {
      this.enterRoom(this.world.startRoom, {
        kind: 'pos',
        x: this.world.startPos.x * TILE + 8,
        y: (this.world.startPos.y + 1) * TILE,
        vx: 0,
        vy: 0,
        facing: 1,
      });
    }
    this.camera.snap(this.camTarget());
  }

  enterRoom(roomId: string, spawn: Spawn): void {
    const placement = this.world.get(roomId);
    if (!placement) throw new Error(`Unknown room "${roomId}"`);
    if (this.room) for (const e of this.room.entities) e.dispose(this);
    this.room = new Room(placement, this.world);
    this.env.col = { map: this.room.map, platforms: this.room.platforms };
    this.env.anchors = this.room.anchors;
    this.particles.clear();
    this.activeBoss = null;
    this.lightOverride = null;
    // Persistent broken walls.
    const map = this.room.map;
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        const t = map.get(tx, ty);
        if ((isBreakable(t) || t === T.THORN) && this.isCollected(`t:${tx},${ty}`)) map.set(tx, ty, T.EMPTY);
      }
    for (const def of this.room.data.entities) {
      const e = createEntity(def);
      if (!e) continue;
      this.room.entities.push(e);
      e.init(this);
    }
    const sk = this.save.lostSkein;
    if (sk && sk.room === roomId) {
      const e = new LostSkein(sk.x, sk.y, sk.amount);
      this.room.entities.push(e);
      e.init(this);
    }
    this.room.entities = this.room.entities.filter((e) => e.alive);
    this.placePlayer(spawn);
    this.camera.setBounds(this.room.pxW, this.room.pxH);
    this.camera.snap(this.camTarget());
    if (!this.save.visitedRooms.includes(roomId)) this.save.visitedRooms.push(roomId);
    this.events.emit('roomEntered', { roomId, region: this.room.region });
    this.events.emit('musicChange', { track: this.room.data.music });
    if (this.room.region !== this.lastRegion && !placement.isolated) {
      this.areaTitle = { text: STR.regions[this.room.region as keyof typeof STR.regions] ?? '', frames: 150 };
      this.lastRegion = this.room.region;
    }
  }

  private placePlayer(spawn: Spawn): void {
    const p = this.player;
    const b = p.body;
    const placeFeet = (x: number, feetY: number): void => {
      b.x = x - b.w / 2;
      b.y = feetY - b.h;
    };
    if (spawn.kind === 'pos') {
      placeFeet(spawn.x, spawn.y);
      b.vx = spawn.vx;
      b.vy = spawn.vy;
      p.facing = spawn.facing;
    } else if (spawn.kind === 'entity' || spawn.kind === 'spindle') {
      const id = spawn.kind === 'entity' ? spawn.id : this.save.spindleId;
      const e = this.room.entities.find((en) => en.id === id);
      if (e) placeFeet(e.cx, e.y + e.h);
      else placeFeet(this.world.startPos.x * TILE + 8, (this.world.startPos.y + 1) * TILE);
      b.vx = b.vy = 0;
    } else {
      // Debug start: first rest spindle, else first door, else room center-bottom-ish.
      const e = this.room.entities.find((en) => en.type === 'restSpindle' || en.type === 'start');
      if (e) placeFeet(e.cx, e.y + e.h);
      else placeFeet(this.world.startPos.x * TILE + 8, (this.world.startPos.y + 1) * TILE);
      b.vx = b.vy = 0;
    }
    // Make sure contact flags are fresh.
    b.onGround = false;
    p.lastSafe = { x: b.x, y: b.y };
    p.safeFrames = 0;
  }

  camTarget() {
    const p = this.player;
    return { cx: p.body.cx, cy: p.body.cy, vy: p.body.vy, facing: p.facing, lookDir: p.lookDir };
  }

  // ---------- main update ----------

  update(): void {
    this.frame++;
    if (this.areaTitle.frames > 0) this.areaTitle.frames--;
    if (this.flashFrames > 0) this.flashFrames--;
    if (this.fade.phase !== 'none') {
      this.updateFade();
      return;
    }
    if (!this.time.tick()) {
      this.camera.updateShake();
      return;
    }
    this.env.attackDamage = this.hasItem('temperedSpindle') ? ATTACK.TEMPERED_DAMAGE : ATTACK.DAMAGE;
    const p = this.player;

    if (this.cutsceneFrames > 0) {
      this.cutsceneFrames--;
      if (this.cutsceneFrames === 0 && p.state === 'Cutscene') p.setState('Idle');
    }

    // Entities first (moving platforms carry riders before the player moves).
    const ents = this.room.entities;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i] as Entity;
      if (e.alive) e.update(this);
    }
    p.update(this.env);
    this.checkInteract();
    resolvePlayerAttack(this, this.room.entities);
    resolvePlayerDamage(this, this.room.entities);
    this.flushSpawns();
    this.compactEntities();
    this.particles.update(DT);

    if (p.state === 'Dead') {
      this.deathFrames++;
      if (this.deathFrames === 1) {
        this.deathPos = { room: this.room.id, x: p.body.cx, y: p.body.bottom };
        this.events.emit('playerDied', { x: p.body.cx, y: p.body.cy });
        this.time.slowmo(40, 2);
      }
      if (this.deathFrames > 50) this.startFade({ kind: 'death' }, TRANSITION.DEATH_FADE_FRAMES);
    } else {
      this.deathFrames = 0;
      this.checkTransition();
    }
    this.camera.follow(this.camTarget());
  }

  private flushSpawns(): void {
    if (!this.spawnQueue.length) return;
    for (const e of this.spawnQueue) {
      this.room.entities.push(e);
      e.init(this);
    }
    this.spawnQueue.length = 0;
  }

  private compactEntities(): void {
    const arr = this.room.entities;
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i] as Entity;
      if (e.alive) arr[j++] = e;
      else e.dispose(this);
    }
    arr.length = j;
  }

  private checkInteract(): void {
    const p = this.player;
    if (!p.canAct || !p.body.onGround || p.state === 'Heal' || p.state === 'Dash') return;
    if (!this.input.justPressed('up')) return;
    const e = this.nearestInteractable();
    if (e) {
      this.input.consume('up');
      e.interact(this);
    }
  }

  /** The interactable entity the player is standing at, if any. */
  nearestInteractable(): Entity | null {
    const p = this.player;
    let best: Entity | null = null;
    let bestD = Infinity;
    for (const e of this.room.entities) {
      if (!e.alive || !e.interactPrompt) continue;
      const dx = Math.abs(e.cx - p.body.cx);
      const dy = Math.abs(e.y + e.h - p.body.bottom);
      if (dx <= e.w / 2 + PLAYER.INTERACT_RANGE && dy < 24 && dx < bestD) {
        best = e;
        bestD = dx;
      }
    }
    return best;
  }

  private checkTransition(): void {
    const p = this.player;
    const b = p.body;
    const cx = b.cx;
    const cy = b.cy;
    const room = this.room;
    if (cx >= 0 && cx < room.pxW && cy >= 0 && cy < room.pxH) return;
    const pl = room.placement;
    const wpx = pl.wx * TILE + cx;
    const wpy = pl.wy * TILE + cy;
    const next = pl.isolated
      ? undefined
      : this.world.roomAtTile(Math.floor(wpx / TILE), Math.floor(wpy / TILE));
    if (next) {
      const lx = wpx - next.wx * TILE;
      const feet = pl.wy * TILE + b.bottom - next.wy * TILE;
      let vy = b.vy;
      if (cy < 0 && vy < 0) vy = Math.min(vy, PLAYER.ENTER_FROM_BELOW_VY);
      this.startFade(
        {
          kind: 'room',
          roomId: next.id,
          spawn: { kind: 'pos', x: lx, y: feet, vx: b.vx, vy, facing: p.facing },
        },
        TRANSITION.FADE_FRAMES,
      );
      return;
    }
    if (cy >= room.pxH) this.hazardRespawn(1, true);
  }

  private startFade(pending: Pending, frames: number): void {
    if (this.fade.phase === 'out') return;
    this.fade = { phase: 'out', frame: 0, frames, pending };
  }

  private updateFade(): void {
    const f = this.fade;
    f.frame++;
    if (f.phase === 'out' && f.frame >= f.frames) {
      const pending = f.pending;
      f.pending = null;
      if (pending) this.applyPending(pending);
      this.fade = { phase: 'in', frame: 0, frames: pending?.kind === 'death' ? 30 : f.frames, pending: null };
    } else if (f.phase === 'in' && f.frame >= f.frames) {
      this.fade.phase = 'none';
    }
    this.camera.updateShake();
  }

  /** 0 = clear, 1 = fully black. */
  get fadeAmount(): number {
    const f = this.fade;
    if (f.phase === 'out') return Math.min(1, f.frame / f.frames);
    if (f.phase === 'in') return 1 - Math.min(1, f.frame / f.frames);
    return 0;
  }

  private applyPending(pd: Pending): void {
    const p = this.player;
    if (pd.kind === 'room') {
      this.enterRoom(pd.roomId, pd.spawn);
      return;
    }
    if (pd.kind === 'hazard') {
      p.body.x = p.lastSafe.x;
      p.body.y = p.lastSafe.y;
      p.body.vx = p.body.vy = 0;
      p.setState('Idle');
      p.iframes = Math.max(p.iframes, 40);
      this.camera.snap(this.camTarget());
      return;
    }
    // Death: drop the Lost Skein, respawn at the last spindle.
    const amount = this.save.glimmer;
    if (amount > 0 && this.deathPos) {
      const pos = this.diedByHazard
        ? { x: p.lastSafe.x + p.body.w / 2, y: p.lastSafe.y + p.body.h }
        : this.deathPos;
      this.save.lostSkein = { room: this.deathPos.room, x: pos.x, y: pos.y, amount };
      this.save.glimmer = 0;
    }
    this.diedByHazard = false;
    this.deathPos = null;
    p.health = p.maxHealth;
    p.resonance = 0;
    p.iframes = 0;
    p.setState('Idle');
    if (this.save.spindleId) this.enterRoom(this.save.room, { kind: 'spindle' });
    else
      this.enterRoom(this.world.startRoom, {
        kind: 'pos',
        x: this.world.startPos.x * TILE + 8,
        y: (this.world.startPos.y + 1) * TILE,
        vx: 0,
        vy: 0,
        facing: 1,
      });
    this.request({ kind: 'save' });
  }

  // ---------- SimApi ----------

  spawn(e: Entity): void {
    this.spawnQueue.push(e);
  }

  entitiesOfType<E extends Entity>(type: string): E[] {
    return this.room.entities.filter((e) => e.type === type && e.alive) as E[];
  }

  dropGlimmer(x: number, y: number, amount: number): void {
    let left = Math.floor(amount);
    const coins: number[] = [];
    for (const d of [25, 5, 1]) {
      while (left >= d && coins.length < 24) {
        coins.push(d);
        left -= d;
      }
    }
    for (const v of coins) {
      const g = new Glimmer(x, y, v);
      g.vx = this.rng.range(-70, 70);
      g.vy = this.rng.range(-220, -120);
      this.spawn(g);
    }
  }

  isCollected(key: string): boolean {
    return this.save.collected.includes(`${this.room.id}:${key}`);
  }

  markCollected(key: string): void {
    const k = `${this.room.id}:${key}`;
    if (!this.save.collected.includes(k)) this.save.collected.push(k);
  }

  hasAbility(a: AbilityId): boolean {
    return this.abilities.has(a);
  }

  grantAbility(a: AbilityId): void {
    if (this.abilities.has(a)) return;
    this.abilities.add(a);
    this.save.abilities = [...this.abilities];
    this.events.emit('abilityAcquired', { id: a });
    this.events.emit('toast', { text: STR.abilityAcquired(abilityName(a)), sub: a });
    this.request({ kind: 'save' });
  }

  addItem(id: string): void {
    if (!this.save.items.includes(id)) this.save.items.push(id);
  }

  hasItem(id: string): boolean {
    return this.save.items.includes(id);
  }

  addSpoolFragment(): void {
    this.save.spoolFragments++;
    this.save.spoolFragmentsTotal++;
    if (this.save.spoolFragments >= ECONOMY.SPOOL_FRAGMENTS_PER_HEALTH) {
      this.save.spoolFragments = 0;
      this.raiseMaxHealth();
      this.events.emit('toast', { text: STR.maxHealthUp });
    } else {
      this.events.emit('toast', { text: STR.fragmentProgress(this.save.spoolFragments) });
    }
  }

  raiseMaxHealth(): void {
    this.save.maxHealth = Math.min(PLAYER.MAX_HEALTH_CAP, this.save.maxHealth + 1);
    this.player.maxHealth = this.save.maxHealth;
    this.player.health = this.player.maxHealth;
  }

  addGlimmer(n: number): void {
    this.save.glimmer += n;
    this.events.emit('glimmerPicked', { amount: n, total: this.save.glimmer });
  }

  request(r: SimRequest): void {
    this.requests.push(r);
  }

  rest(spindleId: string): void {
    const p = this.player;
    p.setState('Rest');
    p.health = p.maxHealth;
    this.save.room = this.room.id;
    this.save.spindleId = spindleId;
    this.events.emit('rested', { roomId: this.room.id });
    this.request({ kind: 'save' });
  }

  startBoss(bossId: string): void {
    if (this.activeBoss) return;
    this.activeBoss = bossId;
    for (const g of this.room.entities)
      if (g.type === 'gate' && g.bool('arena')) (g as unknown as { close(s: SimApi): void }).close(this);
    this.events.emit('bossStarted', { id: bossId });
    this.events.emit('musicChange', { track: 'boss' });
  }

  bossDefeated(bossId: string): void {
    if (!this.save.bossesDefeated.includes(bossId)) this.save.bossesDefeated.push(bossId);
    this.activeBoss = null;
    for (const g of this.room.entities)
      if (g.type === 'gate' && g.bool('arena')) (g as unknown as { open(s: SimApi): void }).open(this);
    this.events.emit('bossDefeated', { id: bossId });
    this.events.emit('musicChange', { track: this.room.data.music });
    this.request({ kind: 'save' });
  }

  isBossDefeated(bossId: string): boolean {
    return this.save.bossesDefeated.includes(bossId);
  }

  setFlag(k: string, v = true): void {
    this.save.flags[k] = v;
  }

  flag(k: string): boolean {
    return this.save.flags[k] === true;
  }

  cutscene(frames: number): void {
    this.cutsceneFrames = frames;
    this.player.setState('Cutscene');
  }

  travel(roomId: string, entityId: string): void {
    this.startFade({ kind: 'room', roomId, spawn: { kind: 'entity', id: entityId } }, TRANSITION.FADE_FRAMES);
  }

  setLightRadius(r: number | null): void {
    this.lightOverride = r;
  }

  hazardRespawn(damage: number, isPit = false): void {
    if (this.fade.phase !== 'none') return;
    const p = this.player;
    if (!p.alive) return;
    const takes = isPit || p.iframes === 0;
    if (takes && damage > 0 && !p.godMode) {
      p.health = Math.max(0, p.health - damage);
      this.events.emit('playerDamaged', { amount: damage, health: p.health, x: p.body.cx, y: p.body.cy });
      this.time.hitstop(PLAYER.HURT_HITSTOP);
    }
    if (p.health <= 0) {
      this.diedByHazard = true;
      p.setState('Dead');
      return;
    }
    p.body.vx = 0;
    p.body.vy = 0;
    this.startFade({ kind: 'hazard' }, TRANSITION.HAZARD_FADE_FRAMES);
  }

  sealCount(): number {
    return ['thornmother', 'gearjaw', 'chorister'].filter((b) => this.save.bossesDefeated.includes(b)).length;
  }

  /** Copy live player state into the save object before writing it. */
  syncSave(): SaveData {
    this.save.maxHealth = this.player.maxHealth;
    this.save.health = this.player.health;
    this.save.abilities = [...this.abilities];
    this.save.region = this.world.get(this.save.room)?.data.region ?? this.save.region;
    this.save.completion = completionPercent(this.save, this.world);
    return this.save;
  }

  /** Effective light radius in dark rooms. */
  get playerLight(): number {
    if (this.lightOverride !== null) return this.lightOverride;
    return this.hasAbility('lantern') ? 130 : 70;
  }
}
