import worldJson from '../content/world/world.json';
import { World } from './World';

/** All room files, bundled at build time. */
const modules = import.meta.glob('../content/world/rooms/*.json', { eager: true });

let cached: World | null = null;
export function loadWorld(): World {
  if (!cached) cached = World.fromModules(worldJson, modules);
  return cached;
}
