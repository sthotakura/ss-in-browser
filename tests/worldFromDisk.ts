import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseRoom, type RoomData } from '../src/world/RoomLoader';
import { World, type WorldFile } from '../src/world/World';

const ROOT = join(__dirname, '../src/content/world');

/** Load the real world (rooms + world.json) from disk, as the game does through Vite. */
export function loadWorld(): World {
  const rooms = new Map<string, RoomData>();
  for (const f of readdirSync(join(ROOT, 'rooms')).filter((n) => n.endsWith('.json'))) {
    const room = parseRoom(JSON.parse(readFileSync(join(ROOT, 'rooms', f), 'utf8')), f);
    rooms.set(room.id, room);
  }
  return new World(JSON.parse(readFileSync(join(ROOT, 'world.json'), 'utf8')) as WorldFile, rooms);
}
