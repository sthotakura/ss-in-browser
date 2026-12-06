/**
 * Progression reachability (used by the world validator tests).
 *
 * The whole world is flattened into one tile grid. A breadth-first search runs over a simplified
 * movement model of Wren (see MOVE below) for a given ability set. Reaching ability shrines and
 * bosses adds abilities; the search repeats until nothing changes (a fixed point).
 *
 * The model is deliberately a little conservative compared with the real physics, so that "reachable"
 * here means reachable in the game.
 */
import { TILE } from '../config/display';
import { CHAR_TO_TILE, T } from '../physics/TileMap';
import type { EntityDef } from './RoomLoader';
import type { World } from './World';

/** Movement model, in tiles. Derived from tuning.ts and checked by tests/unit/player.test.ts. */
export const MOVE = {
  /** Full single jump rise (≈50 px). */
  JUMP_UP: 3,
  /** Extra rise from a double jump (≈34 px). */
  DOUBLE_UP: 2,
  /** Rise from a wall jump (≈40 px). */
  WALL_UP: 2,
  /** Horizontal tiles covered by a dash at constant height (≈53 px). */
  DASH: 3,
  /** Thread range in px (real: 112). */
  THREAD_RANGE: 104,
  /** Horizontal "credit" in tenths of a tile. */
  CREDIT_JUMP: 3,
  CREDIT_WALKOFF: 5,
  CREDIT_UP: 8,
  CREDIT_FALL: 7,
  CREDIT_FALL_FAST: 4,
  CREDIT_MAX: 60,
} as const;

export type Ability = 'dash' | 'wallGrip' | 'threadLine' | 'doubleJump' | 'shear' | 'lantern';

export const BOSS_REWARDS: Record<string, Ability[]> = {
  bobbinWarden: ['dash'],
  thornmother: ['threadLine'],
  gearjaw: ['shear'],
  chorister: [],
  unraveler: [],
};
export const SEAL_BOSSES = ['thornmother', 'gearjaw', 'chorister'];

// Extra cell codes beyond TileType.
const VOID = 100;
const PLAT = 101;
const GATE_C = 102;
const SEAL_C = 103;

interface Grid {
  x0: number;
  y0: number;
  w: number;
  h: number;
  cells: Uint8Array;
  room: Int16Array;
  roomIds: string[];
  /** Gate cell → gate key ("room:id"). */
  gateAt: Map<number, string>;
  anchors: { x: number; y: number }[];
  doors: Map<number, number>;
  entities: { room: string; def: EntityDef; cx: number; cy: number }[];
}

export function buildGrid(world: World): Grid {
  const rooms = world.worldRooms;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of rooms) {
    x0 = Math.min(x0, p.wx);
    y0 = Math.min(y0, p.wy);
    x1 = Math.max(x1, p.wx + p.w);
    y1 = Math.max(y1, p.wy + p.h);
  }
  // A margin of VOID around everything.
  x0 -= 2;
  y0 -= 2;
  x1 += 2;
  y1 += 2;
  const w = x1 - x0;
  const h = y1 - y0;
  const cells = new Uint8Array(w * h).fill(VOID);
  const room = new Int16Array(w * h).fill(-1);
  const roomIds: string[] = [];
  const gateAt = new Map<number, string>();
  const anchors: { x: number; y: number }[] = [];
  const doorDefs: { room: string; def: EntityDef; cell: number }[] = [];
  const entities: Grid['entities'] = [];
  const idx = (x: number, y: number): number => (y - y0) * w + (x - x0);
  rooms.forEach((p, ri) => {
    roomIds.push(p.id);
    for (let ty = 0; ty < p.h; ty++) {
      const row = p.data.tiles[ty] ?? '';
      for (let tx = 0; tx < p.w; tx++) {
        const i = idx(p.wx + tx, p.wy + ty);
        cells[i] = CHAR_TO_TILE[row[tx] ?? '#'] ?? T.SOLID;
        room[i] = ri;
      }
    }
    for (const e of p.data.entities) {
      const cx = p.wx + e.x;
      const cy = p.wy + e.y;
      entities.push({ room: p.id, def: e, cx, cy });
      const num = (k: string, d: number): number => (typeof e[k] === 'number' ? (e[k] as number) : d);
      switch (e.type) {
        case 'breakableWall':
          for (let yy = 0; yy < num('h', 1); yy++)
            for (let xx = 0; xx < num('w', 1); xx++)
              cells[idx(cx + xx, cy + yy)] = e.secret ? T.SECRET : T.BREAKABLE;
          break;
        case 'gate':
          if (e.arena !== true)
            for (let yy = 0; yy < num('h', 3); yy++) {
              cells[idx(cx, cy + yy)] = GATE_C;
              gateAt.set(idx(cx, cy + yy), `${p.id}:${e.id}`);
            }
          break;
        case 'sealGate':
          for (let yy = 0; yy < num('h', 4); yy++)
            for (let xx = 0; xx < num('w', 2); xx++) cells[idx(cx + xx, cy + yy)] = SEAL_C;
          break;
        case 'movingPlatform': {
          const pts = [
            { x: e.x, y: e.y },
            ...((Array.isArray(e.path) ? e.path : []) as { x: number; y: number }[]),
          ];
          const pw = num('w', 3);
          for (let k = 0; k < pts.length; k++) {
            const a = pts[k] as { x: number; y: number };
            const b = pts[Math.min(pts.length - 1, k + 1)] as { x: number; y: number };
            const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
            for (let s = 0; s <= steps; s++) {
              const px = Math.round(a.x + ((b.x - a.x) * s) / steps);
              const py = Math.round(a.y + ((b.y - a.y) * s) / steps);
              for (let xx = 0; xx < pw; xx++) {
                const i = idx(p.wx + px + xx, p.wy + py);
                if (cells[i] === T.EMPTY) cells[i] = PLAT;
              }
            }
          }
          break;
        }
        case 'crumblePlatform':
          for (let xx = 0; xx < num('w', 2); xx++) {
            const i = idx(cx + xx, cy);
            if (cells[i] === T.EMPTY) cells[i] = PLAT;
          }
          break;
        case 'anchor':
          anchors.push({ x: cx * TILE + 8, y: cy * TILE + 8 });
          break;
        case 'door':
          doorDefs.push({ room: p.id, def: e, cell: idx(cx, cy) });
          break;
      }
    }
  });
  const doors = new Map<number, number>();
  for (const d of doorDefs) {
    const target = doorDefs.find((o) => o.room === d.def.targetRoom && o.def.id === d.def.targetEntityId);
    if (target) doors.set(d.cell, target.cell);
  }
  return { x0, y0, w, h, cells, room, roomIds, gateAt, anchors, doors, entities };
}

export interface SearchContext {
  abilities: ReadonlySet<string>;
  openGates: ReadonlySet<string>;
  seals: number;
}

export interface SearchResult {
  /** Cells the player's body occupied (feet or head). */
  touched: Uint8Array;
  /** Cells where the player stood (feet). */
  stood: Uint8Array;
}

/** One BFS over the movement model from the start position. */
export function search(g: Grid, start: { x: number; y: number }, ctx: SearchContext): SearchResult {
  const { w, h, cells } = g;
  const N = w * h;
  const has = (a: string): boolean => ctx.abilities.has(a);
  const shear = has('shear');
  const sealsOpen = ctx.seals >= 3;
  const gateOpen = (i: number): boolean => ctx.openGates.has(g.gateAt.get(i) ?? '');

  const pass = new Uint8Array(N);
  const support = new Uint8Array(N);
  const grip = new Uint8Array(N);
  const blocksFall = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const c = cells[i] as number;
    let p = 0;
    let s = 0;
    let gr = 0;
    switch (c) {
      case T.EMPTY:
      case T.WATER:
      case T.DARK:
        p = 1;
        break;
      case T.ONEWAY:
      case PLAT:
        p = 1;
        s = 1;
        blocksFall[i] = 1;
        break;
      case T.BREAKABLE:
      case T.SECRET:
        p = 1;
        s = 1;
        break;
      case T.THORN:
        p = shear ? 1 : 0;
        s = 1;
        gr = 1;
        break;
      case T.SOLID:
        s = 1;
        gr = 1;
        break;
      case T.SLICK:
        s = 1;
        break;
      case GATE_C:
        if (gateOpen(i)) p = 1;
        else s = 1;
        break;
      case SEAL_C:
        if (sealsOpen) p = 1;
        else {
          s = 1;
          gr = 1;
        }
        break;
      default:
        // spikes, VOID
        break;
    }
    pass[i] = p;
    support[i] = s;
    grip[i] = gr;
  }
  const bodyPass = (i: number): boolean => i >= w && pass[i] === 1 && pass[i - w] === 1;

  // State store: best credit (+1, 0 = unseen) per (cell, v, flags).
  // v: 0 apex, 1..5 rising budget, 6..8 falling (fast after 2), 9 grounded.
  // flags: dashUsed (1) | djUsed (2) | wallLock*4 (0 none, 1 left, 2 right) → 12 values.
  const V = 10;
  const F = 12;
  const best = new Int8Array(N * V * F);
  const touched = new Uint8Array(N);
  const stood = new Uint8Array(N);
  const QN = 1 << 22;
  const qCell = new Int32Array(QN);
  const qMeta = new Int32Array(QN);
  let qh = 0;
  let qt = 0;
  const push = (cell: number, v: number, fl: number, cr: number): void => {
    if (cell < 0 || cell >= N) return;
    // Falling or apex with support below = landed.
    if ((v === 0 || v >= 6) && v !== 9 && support[cell + w] === 1) {
      v = 9;
      fl = 0;
      cr = 0;
    }
    if (v === 9) {
      fl = 0;
      cr = 0;
    }
    const k = (cell * V + v) * F + fl;
    const crv = Math.min(MOVE.CREDIT_MAX, cr);
    if ((best[k] as number) > crv) return;
    best[k] = crv + 1;
    touched[cell] = 1;
    touched[cell - w] = 1;
    if (v === 9) stood[cell] = 1;
    qCell[qt] = cell;
    qMeta[qt] = v | (fl << 4) | (crv << 8);
    qt = (qt + 1) & (QN - 1);
  };

  const startCell = (start.y - g.y0) * w + (start.x - g.x0);
  push(startCell, 9, 0, 0);

  const anchorsNear = (cell: number): number[] => {
    const out: number[] = [];
    const cx = ((cell % w) + g.x0) * TILE + 8;
    const cy = (Math.floor(cell / w) + g.y0) * TILE - 3;
    for (const a of g.anchors) {
      const dx = a.x - cx;
      const dy = a.y - cy;
      if (dx * dx + dy * dy > MOVE.THREAD_RANGE * MOVE.THREAD_RANGE) continue;
      if (!losClear(cx, cy, a.x, a.y)) continue;
      const ax = Math.floor(a.x / TILE) - g.x0;
      const ay = Math.floor(a.y / TILE) - g.y0;
      out.push((ay + 1) * w + ax);
    }
    return out;
  };
  const losClear = (x0: number, y0: number, x1: number, y1: number): boolean => {
    const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 4);
    for (let s = 1; s < steps; s++) {
      const x = x0 + ((x1 - x0) * s) / steps;
      const y = y0 + ((y1 - y0) * s) / steps;
      const i = (Math.floor(y / TILE) - g.y0) * w + (Math.floor(x / TILE) - g.x0);
      if (pass[i] !== 1 && cells[i] !== T.ONEWAY) return false;
    }
    return true;
  };

  const dashMoves = (c: number, nfl: number, air: boolean, cr: number): void => {
    for (const d of [-1, 1]) {
      for (let k = 1; k <= MOVE.DASH; k++) {
        const n = c + d * k;
        if (!bodyPass(n)) break;
        push(n, air ? 0 : 6, air ? nfl : 1, air ? cr + 3 : MOVE.CREDIT_WALKOFF);
      }
    }
  };

  let guard = 0;
  while (qh !== qt && guard++ < 60_000_000) {
    const cell = qCell[qh] as number;
    const meta = qMeta[qh] as number;
    qh = (qh + 1) & (QN - 1);
    const v = meta & 15;
    const fl = (meta >> 4) & 15;
    const cr = meta >> 8;
    const dashUsed = (fl & 1) === 1;
    const djUsed = (fl & 2) === 2;
    const wl = fl >> 2;

    if (has('threadLine')) for (const t of anchorsNear(cell)) if (bodyPass(t)) push(t, 1, 0, 8);

    if (v === 9) {
      // Grounded.
      for (const d of [-1, 1]) {
        const n = cell + d;
        if (bodyPass(n)) push(n, 6, 0, MOVE.CREDIT_WALKOFF);
      }
      push(cell, MOVE.JUMP_UP, 0, MOVE.CREDIT_JUMP);
      if (blocksFall[cell + w] === 1 && bodyPass(cell + w)) push(cell + w, 7, 0, MOVE.CREDIT_JUMP);
      if (has('dash')) dashMoves(cell, 1, false, cr);
      const door = g.doors.get(cell);
      if (door !== undefined) push(door, 9, 0, 0);
      continue;
    }

    // Airborne.
    if (v >= 1 && v <= 5) {
      const up = cell - w;
      if (bodyPass(up)) {
        let nv = v - 1;
        // Entering a room from below gives a small upward boost.
        if (nv < 1 && g.room[up - w] !== g.room[cell]) nv = 1;
        push(up, nv, fl, cr + MOVE.CREDIT_UP);
      }
      push(cell, 0, fl, cr); // release jump early
    } else {
      const dn = cell + w;
      if (bodyPass(dn) && blocksFall[dn] !== 1) {
        const nv = v === 0 ? 7 : Math.min(8, v + 1);
        push(dn, nv, fl, cr + (v === 8 ? MOVE.CREDIT_FALL_FAST : MOVE.CREDIT_FALL));
      }
    }
    if (cr >= 10)
      for (const d of [-1, 1]) {
        const n = cell + d;
        if (bodyPass(n)) push(n, v, fl, cr - 10);
      }
    if (has('doubleJump') && !djUsed) push(cell, MOVE.DOUBLE_UP, fl | 2, cr + 5);
    if (has('dash') && !dashUsed) dashMoves(cell, fl | 1, true, cr);
    if (has('wallGrip')) {
      if (wl !== 1 && grip[cell - 1] === 1 && grip[cell - 1 - w] === 1) push(cell, MOVE.WALL_UP, 1 << 2, 5);
      if (wl !== 2 && grip[cell + 1] === 1 && grip[cell + 1 - w] === 1) push(cell, MOVE.WALL_UP, 2 << 2, 5);
    }
  }
  return { touched, stood };
}

export interface ProgressionReport {
  stages: string[][];
  abilities: Set<string>;
  bosses: Set<string>;
  openGates: Set<string>;
  /** Entities that are never reachable, even with everything. */
  unreachable: { room: string; id: string; type: string }[];
  finalBossReached: boolean;
  grid: Grid;
  last: SearchResult;
}

/** Fixed-point search: keep collecting abilities until nothing new is reachable. */
export function analyzeProgression(world: World): ProgressionReport {
  const g = buildGrid(world);
  const start = {
    x: world.get(world.startRoom)!.wx + world.startPos.x,
    y: world.get(world.startRoom)!.wy + world.startPos.y,
  };
  const abilities = new Set<string>();
  const bosses = new Set<string>();
  const openGates = new Set<string>();
  const stages: string[][] = [];
  let last: SearchResult | null = null;
  for (let iter = 0; iter < 30; iter++) {
    const seals = SEAL_BOSSES.filter((b) => bosses.has(b)).length;
    const res = search(g, start, { abilities, openGates, seals });
    last = res;
    const gained: string[] = [];
    for (const e of g.entities) {
      const { def } = e;
      if (def.type === 'abilityShrine' && standNear(g, res, e.cx, e.cy, 1)) {
        const a = String(def.ability);
        if (!abilities.has(a)) {
          abilities.add(a);
          gained.push(a);
        }
      } else if (def.type === 'bossArena') {
        const boss = String(def.boss);
        if (!bosses.has(boss) && standInRect(g, res, e.cx, e.cy, num(def, 'w', 10), num(def, 'h', 8))) {
          bosses.add(boss);
          gained.push(`boss:${boss}`);
          for (const a of BOSS_REWARDS[boss] ?? []) if (!abilities.has(a)) abilities.add(a);
        }
      } else if (def.type === 'lever') {
        const key = `${e.room}:${String(def.targetId)}`;
        if (!openGates.has(key) && touchNear(g, res, e.cx, e.cy, 2)) {
          openGates.add(key);
          gained.push(`gate:${key}`);
        }
      }
    }
    if (!gained.length) break;
    stages.push(gained);
  }
  const res = last as SearchResult;
  const unreachable: ProgressionReport['unreachable'] = [];
  for (const e of g.entities) {
    const t = e.def.type;
    let ok: boolean;
    if (t === 'spoolFragment') ok = touchNear(g, res, e.cx, e.cy, 1);
    else if (t === 'glimmerCache' || t === 'lever') ok = touchNear(g, res, e.cx, e.cy, 2);
    else if (t === 'abilityShrine' || t === 'restSpindle' || t === 'npc' || t === 'door')
      ok = standNear(g, res, e.cx, e.cy, 1);
    else continue;
    if (!ok) unreachable.push({ room: e.room, id: e.def.id, type: t });
  }
  const finalBossReached = bosses.has('unraveler');
  return { stages, abilities, bosses, openGates, unreachable, finalBossReached, grid: g, last: res };
}

const num = (d: EntityDef, k: string, def: number): number =>
  typeof d[k] === 'number' ? (d[k] as number) : def;

function cellIdx(g: Grid, x: number, y: number): number {
  return (y - g.y0) * g.w + (x - g.x0);
}

function touchNear(g: Grid, r: SearchResult, x: number, y: number, rad: number): boolean {
  for (let dy = -rad; dy <= rad; dy++)
    for (let dx = -rad; dx <= rad; dx++) if (r.touched[cellIdx(g, x + dx, y + dy)]) return true;
  return false;
}

function standNear(g: Grid, r: SearchResult, x: number, y: number, rad: number): boolean {
  for (let dx = -rad; dx <= rad; dx++) if (r.stood[cellIdx(g, x + dx, y)]) return true;
  return false;
}

function standInRect(g: Grid, r: SearchResult, x: number, y: number, w: number, h: number): boolean {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) if (r.stood[cellIdx(g, xx, yy)]) return true;
  return false;
}

/** Which rooms are reachable (any stood cell) for a search result. */
export function reachedRooms(g: Grid, r: SearchResult): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < r.stood.length; i++) if (r.stood[i]) out.add(g.roomIds[g.room[i] as number] ?? '?');
  return out;
}
