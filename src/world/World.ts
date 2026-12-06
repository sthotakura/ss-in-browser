import { CHAR_TO_TILE, T, type TileType } from '../physics/TileMap';
import { parseRoom, type RoomData } from './RoomLoader';

export interface WorldFile {
  startRoom: string;
  startPos: { x: number; y: number };
  rooms: { id: string; wx: number; wy: number }[];
}

export interface Placement {
  id: string;
  wx: number;
  wy: number;
  w: number;
  h: number;
  data: RoomData;
  /** Gym/test rooms are loaded but not part of the world graph. */
  isolated: boolean;
}

/** Static world: every room and where it sits, in tiles. */
export class World {
  readonly placements = new Map<string, Placement>();
  readonly startRoom: string;
  readonly startPos: { x: number; y: number };
  private placed: Placement[] = [];

  constructor(file: WorldFile, rooms: Map<string, RoomData>) {
    this.startRoom = file.startRoom;
    this.startPos = file.startPos;
    for (const r of file.rooms) {
      const data = rooms.get(r.id);
      if (!data) throw new Error(`world.json lists room "${r.id}" but no room file exists`);
      const p: Placement = { id: r.id, wx: r.wx, wy: r.wy, w: data.w, h: data.h, data, isolated: false };
      this.placements.set(r.id, p);
      this.placed.push(p);
    }
    let i = 0;
    for (const [id, data] of rooms) {
      if (this.placements.has(id)) continue;
      // Isolated rooms live far away so nothing is adjacent to them.
      this.placements.set(id, {
        id,
        wx: -100000 - i * 1000,
        wy: -100000,
        w: data.w,
        h: data.h,
        data,
        isolated: true,
      });
      i++;
    }
  }

  get(id: string): Placement | undefined {
    return this.placements.get(id);
  }

  get worldRooms(): readonly Placement[] {
    return this.placed;
  }

  /** The (non-isolated) room containing world tile (wtx, wty). */
  roomAtTile(wtx: number, wty: number): Placement | undefined {
    for (const p of this.placed) {
      if (wtx >= p.wx && wtx < p.wx + p.w && wty >= p.wy && wty < p.wy + p.h) return p;
    }
    return undefined;
  }

  /** Raw tile type at a world tile, or null if no room covers it. */
  tileAt(wtx: number, wty: number): TileType | null {
    const p = this.roomAtTile(wtx, wty);
    if (!p) return null;
    const ch = p.data.tiles[wty - p.wy]?.[wtx - p.wx] ?? '#';
    return CHAR_TO_TILE[ch] ?? T.SOLID;
  }

  static fromModules(worldJson: unknown, modules: Record<string, unknown>): World {
    const rooms = new Map<string, RoomData>();
    for (const [path, mod] of Object.entries(modules)) {
      const raw = (mod as { default?: unknown }).default ?? mod;
      const room = parseRoom(raw, path);
      rooms.set(room.id, room);
    }
    return new World(worldJson as WorldFile, rooms);
  }
}
