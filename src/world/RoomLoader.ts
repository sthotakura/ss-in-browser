import { SCREEN_TILES_H, SCREEN_TILES_W } from '../config/display';
import { TILE_CHARS } from '../physics/TileMap';

export interface EntityDef {
  id: string;
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

export interface RoomData {
  id: string;
  region: string;
  name: string;
  music: string;
  dark: boolean;
  tiles: string[];
  entities: EntityDef[];
  background: string;
  notes: string;
  pitEdges: boolean;
  w: number;
  h: number;
}

export class RoomError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Parse + validate one room file. Throws RoomError with room id, row and column on problems. */
export function parseRoom(raw: unknown, source = '?'): RoomData {
  const errs = roomErrors(raw, source);
  if (errs.length) throw new RoomError(errs.join('\n'));
  const r = raw as Record<string, unknown>;
  const tiles = r.tiles as string[];
  return {
    id: r.id as string,
    region: (r.region as string) ?? 'hollowLoom',
    name: (r.name as string) ?? (r.id as string),
    music: (r.music as string) ?? (r.region as string) ?? 'none',
    dark: r.dark === true,
    tiles,
    entities: ((r.entities as EntityDef[]) ?? []).map((e) => ({ ...e })),
    background: (r.background as string) ?? (r.region as string) ?? 'none',
    notes: (r.notes as string) ?? '',
    pitEdges: r.pitEdges === true,
    w: tiles[0]?.length ?? 0,
    h: tiles.length,
  };
}

/** All structural problems in a room file, as readable messages. */
export function roomErrors(raw: unknown, source = '?'): string[] {
  const errs: string[] = [];
  if (!isObj(raw)) return [`${source}: room file is not an object`];
  const id = typeof raw.id === 'string' ? raw.id : `(${source})`;
  const p = `room ${id}`;
  if (typeof raw.id !== 'string' || !raw.id) errs.push(`${p}: missing "id"`);
  if (typeof raw.region !== 'string') errs.push(`${p}: missing "region"`);
  if (!Array.isArray(raw.tiles) || raw.tiles.length === 0) {
    errs.push(`${p}: "tiles" must be a non-empty array of strings`);
    return errs;
  }
  const tiles = raw.tiles as unknown[];
  const w = typeof tiles[0] === 'string' ? tiles[0].length : 0;
  const h = tiles.length;
  if (w % SCREEN_TILES_W !== 0 || w === 0)
    errs.push(`${p}: width ${w} is not a multiple of ${SCREEN_TILES_W}`);
  if (h % SCREEN_TILES_H !== 0) errs.push(`${p}: height ${h} is not a multiple of ${SCREEN_TILES_H}`);
  tiles.forEach((row, y) => {
    if (typeof row !== 'string') {
      errs.push(`${p}: row ${y} is not a string`);
      return;
    }
    if (row.length !== w) errs.push(`${p}: row ${y} has length ${row.length}, expected ${w}`);
    for (let x = 0; x < row.length; x++) {
      const ch = row[x] as string;
      if (!TILE_CHARS.includes(ch)) errs.push(`${p}: unknown tile '${ch}' at row ${y}, column ${x}`);
    }
  });
  if (raw.entities !== undefined && !Array.isArray(raw.entities))
    errs.push(`${p}: "entities" must be an array`);
  const seen = new Set<string>();
  ((raw.entities as unknown[]) ?? []).forEach((e, i) => {
    if (!isObj(e)) return void errs.push(`${p}: entity #${i} is not an object`);
    const eid = typeof e.id === 'string' ? e.id : `#${i}`;
    if (typeof e.id !== 'string') errs.push(`${p}: entity #${i} has no "id"`);
    else if (seen.has(e.id)) errs.push(`${p}: duplicate entity id "${e.id}"`);
    else seen.add(e.id);
    if (typeof e.type !== 'string') errs.push(`${p}: entity ${eid} has no "type"`);
    if (typeof e.x !== 'number' || typeof e.y !== 'number')
      errs.push(`${p}: entity ${eid} needs numeric x and y`);
  });
  return errs;
}
