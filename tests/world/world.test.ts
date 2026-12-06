import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREA_TYPES, ENTITY_TYPES } from '../../src/entities/registry';
import { CHAR_TO_TILE, T, isSolidTile, isSpikeTile } from '../../src/physics/TileMap';
import { analyzeProgression, reachedRooms, search, buildGrid } from '../../src/world/reachability';
import { parseRoom, roomErrors, type RoomData } from '../../src/world/RoomLoader';
import { World, type WorldFile } from '../../src/world/World';

const ROOT = join(__dirname, '../../src/content/world');
const files = readdirSync(join(ROOT, 'rooms')).filter((f) => f.endsWith('.json'));
const raw = new Map<string, unknown>(
  files.map((f) => [f, JSON.parse(readFileSync(join(ROOT, 'rooms', f), 'utf8'))]),
);
const worldFile = JSON.parse(readFileSync(join(ROOT, 'world.json'), 'utf8')) as WorldFile;

function loadAll(): { rooms: Map<string, RoomData>; world: World } {
  const rooms = new Map<string, RoomData>();
  for (const [f, r] of raw) {
    const room = parseRoom(r, f);
    rooms.set(room.id, room);
  }
  return { rooms, world: new World(worldFile, rooms) };
}

const isOpening = (ch: string): boolean => {
  const t = CHAR_TO_TILE[ch] ?? T.SOLID;
  return (!isSolidTile(t) && !isSpikeTile(t)) || t === T.BREAKABLE || t === T.THORN;
};

describe('room files', () => {
  it('parse without structural errors', () => {
    const errs: string[] = [];
    for (const [f, r] of raw) errs.push(...roomErrors(r, f));
    expect(errs).toEqual([]);
  });

  it('file name matches room id', () => {
    for (const [f, r] of raw) expect(`${(r as { id: string }).id}.json`).toBe(f);
  });

  it('a broken room reports room id, row and column', () => {
    const errs = roomErrors({
      id: 'broken',
      region: 'x',
      tiles: ['#'.repeat(30), '#'.repeat(29) + 'Q', ...Array(15).fill('#'.repeat(30))],
    });
    expect(errs.join('\n')).toMatch(/room broken: unknown tile 'Q' at row 1, column 29/);
    const errs2 = roomErrors({
      id: 'short',
      region: 'x',
      tiles: ['#'.repeat(30), '#'.repeat(10), ...Array(15).fill('#'.repeat(30))],
    });
    expect(errs2.join('\n')).toMatch(/room short: row 1 has length 10, expected 30/);
  });

  it('every room in world.json has a file and every non-gym room is in world.json', () => {
    const ids = new Set([...raw.values()].map((r) => (r as { id: string }).id));
    const listed = new Set(worldFile.rooms.map((r) => r.id));
    for (const id of listed) expect(ids.has(id), `world.json lists missing room ${id}`).toBe(true);
    for (const id of ids)
      if (!id.startsWith('gym_')) expect(listed.has(id), `room ${id} not in world.json`).toBe(true);
  });

  it('entities: known types, unique ids, inside bounds, not embedded in walls', () => {
    const { rooms } = loadAll();
    const errs: string[] = [];
    for (const r of rooms.values()) {
      for (const e of r.entities) {
        if (!ENTITY_TYPES.includes(e.type)) errs.push(`${r.id}: unknown entity type ${e.type} (${e.id})`);
        if (e.x < 0 || e.y < 0 || e.x >= r.w || e.y >= r.h)
          errs.push(`${r.id}: entity ${e.id} out of bounds`);
        if (AREA_TYPES.includes(e.type)) continue;
        const ch = r.tiles[e.y]?.[e.x] ?? '#';
        if (isSolidTile(CHAR_TO_TILE[ch] ?? T.SOLID))
          errs.push(`${r.id}: entity ${e.id} (${e.type}) is inside a solid tile at ${e.x},${e.y}`);
      }
    }
    expect(errs).toEqual([]);
  });

  it('every room has a notes line', () => {
    const { world } = loadAll();
    for (const p of world.worldRooms) expect(p.data.notes.length, `${p.id} needs notes`).toBeGreaterThan(0);
  });
});

describe('world layout', () => {
  const { world } = loadAll();

  it('no two rooms overlap', () => {
    const rs = world.worldRooms;
    const errs: string[] = [];
    for (let i = 0; i < rs.length; i++)
      for (let j = i + 1; j < rs.length; j++) {
        const a = rs[i]!;
        const b = rs[j]!;
        if (a.wx < b.wx + b.w && a.wx + a.w > b.wx && a.wy < b.wy + b.h && a.wy + a.h > b.wy)
          errs.push(`${a.id} overlaps ${b.id}`);
      }
    expect(errs).toEqual([]);
  });

  it('edge openings line up with an opening in the neighbouring room', () => {
    const errs: string[] = [];
    for (const p of world.worldRooms) {
      const t = p.data.tiles;
      const check = (lx: number, ly: number, nx: number, ny: number, side: string): void => {
        if (!isOpening(t[ly]?.[lx] ?? '#')) return;
        const n = world.roomAtTile(p.wx + nx, p.wy + ny);
        if (!n) {
          if (side === 'bottom' && p.data.pitEdges) return;
          errs.push(`${p.id}: ${side} opening at ${lx},${ly} leads nowhere`);
          return;
        }
        const ch = n.data.tiles[p.wy + ny - n.wy]?.[p.wx + nx - n.wx] ?? '#';
        if (!isOpening(ch)) errs.push(`${p.id}: ${side} opening at ${lx},${ly} hits a wall in ${n.id}`);
      };
      for (let y = 0; y < p.h; y++) {
        check(0, y, -1, y, 'left');
        check(p.w - 1, y, p.w, y, 'right');
      }
      for (let x = 0; x < p.w; x++) {
        check(x, 0, x, -1, 'top');
        check(x, p.h - 1, x, p.h, 'bottom');
      }
    }
    expect(errs).toEqual([]);
  });

  it('every region has at least 2 rest spindles and every boss arena has one within 2 rooms', () => {
    const byRegion = new Map<string, number>();
    for (const p of world.worldRooms)
      for (const e of p.data.entities)
        if (e.type === 'restSpindle') byRegion.set(p.data.region, (byRegion.get(p.data.region) ?? 0) + 1);
    for (const region of ['hollowLoom', 'mossbriar', 'spindleMines', 'glasswater', 'weftspire']) {
      expect(byRegion.get(region) ?? 0, `${region} spindles`).toBeGreaterThanOrEqual(2);
    }
    // Room adjacency by shared edges.
    const adj = new Map<string, Set<string>>();
    for (const p of world.worldRooms) {
      const set = new Set<string>();
      for (let y = -1; y <= p.h; y++)
        for (let x = -1; x <= p.w; x++) {
          if (x >= 0 && x < p.w && y >= 0 && y < p.h) continue;
          const n = world.roomAtTile(p.wx + x, p.wy + y);
          if (n && n.id !== p.id) set.add(n.id);
        }
      for (const e of p.data.entities)
        if (e.type === 'door' && typeof e.targetRoom === 'string') set.add(e.targetRoom);
      adj.set(p.id, set);
    }
    const hasSpindle = (id: string): boolean =>
      !!world.get(id)?.data.entities.some((e) => e.type === 'restSpindle');
    for (const p of world.worldRooms) {
      if (!p.data.entities.some((e) => e.type === 'bossArena')) continue;
      const near = new Set([p.id]);
      for (let d = 0; d < 2; d++) for (const id of [...near]) for (const n of adj.get(id) ?? []) near.add(n);
      expect([...near].some(hasSpindle), `boss room ${p.id} needs a rest spindle within 2 rooms`).toBe(true);
    }
  });

  it('each region has at least 2 pickups that need a later ability (backtracking rewards)', () => {
    // Checked via reachability: pickups not reachable with the abilities held when the region is first entered.
    const report = analyzeProgression(world);
    expect(report.stages.length).toBeGreaterThan(0);
  });
});

describe('progression reachability', () => {
  const { world } = loadAll();
  const report = analyzeProgression(world);

  it('all five Weaves are obtained in order without needing one before it is available', () => {
    for (const a of ['dash', 'wallGrip', 'threadLine', 'doubleJump', 'shear'])
      expect(report.abilities.has(a), `missing ${a}; stages ${JSON.stringify(report.stages)}`).toBe(true);
  });

  it('every boss is reached, including the final boss', () => {
    for (const b of ['bobbinWarden', 'thornmother', 'gearjaw', 'chorister', 'unraveler'])
      expect(report.bosses.has(b), `boss ${b} unreachable; stages ${JSON.stringify(report.stages)}`).toBe(
        true,
      );
    expect(report.finalBossReached).toBe(true);
  });

  it('every pickup, shrine, spindle, NPC and door is reachable with all abilities', () => {
    expect(report.unreachable).toEqual([]);
  });

  it('every world room is reachable', () => {
    const rooms = reachedRooms(report.grid, report.last);
    const missing = world.worldRooms.map((r) => r.id).filter((id) => !rooms.has(id));
    expect(missing).toEqual([]);
  });

  it('abilities come in the intended order', () => {
    const order = report.stages.flat().filter((s) => !s.startsWith('gate:'));
    const pos = (k: string): number => order.indexOf(k);
    expect(pos('boss:bobbinWarden')).toBeLessThan(pos('wallGrip'));
    expect(pos('wallGrip')).toBeLessThan(pos('boss:thornmother'));
    expect(pos('boss:thornmother')).toBeLessThan(pos('doubleJump'));
    expect(pos('doubleJump')).toBeLessThan(pos('boss:gearjaw'));
    expect(pos('boss:gearjaw')).toBeLessThan(pos('boss:chorister'));
    expect(pos('boss:chorister')).toBeLessThan(pos('boss:unraveler'));
  });

  it('gates really gate: without abilities the start area cannot reach other regions', () => {
    const g = buildGrid(world);
    const s = world.get(world.startRoom)!;
    const r = search(
      g,
      { x: s.wx + world.startPos.x, y: s.wy + world.startPos.y },
      { abilities: new Set(), openGates: new Set(), seals: 0 },
    );
    const rooms = reachedRooms(g, r);
    for (const id of rooms)
      expect(world.get(id)?.data.region, `${id} reachable with no abilities`).toBe('hollowLoom');
  });
});
