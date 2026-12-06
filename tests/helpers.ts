import type { Action } from '../src/config/keybinds';
import { EventBus } from '../src/core/EventBus';
import type { AbilityId, GameEvents } from '../src/core/events';
import { InputState } from '../src/core/Input';
import { Player, type PlayerEnv } from '../src/entities/player/Player';
import type { AnchorPoint } from '../src/entities/player/PlayerAbilities';
import type { Platform } from '../src/physics/Body';
import type { CollisionWorld } from '../src/physics/collide';
import { TileMap } from '../src/physics/TileMap';

export interface TestWorld {
  map: TileMap;
  col: CollisionWorld & { platforms: Platform[] };
  input: InputState;
  player: Player;
  env: PlayerEnv;
  events: EventBus<GameEvents>;
  abilities: Set<AbilityId>;
  anchors: AnchorPoint[];
  frame: number;
}

export function makeTestWorld(rows: string[], abilities: AbilityId[] = []): TestWorld {
  const map = TileMap.fromRows(rows);
  const col = { map, platforms: [] as Platform[] };
  const input = new InputState();
  const events = new EventBus<GameEvents>();
  const abil = new Set<AbilityId>(abilities);
  const anchors: AnchorPoint[] = [];
  const player = new Player(0, 0);
  const env: PlayerEnv = { input, col, events, abilities: abil, anchors, attackDamage: 1 };
  player.env = env;
  return { map, col, input, player, env, events, abilities: abil, anchors, frame: 0 };
}

/** Input for one frame: true = held; 'press' = held (a fresh press if it was up last frame). */
export type FrameInput = Partial<Record<Action, boolean | 'press'>>;

/** Step the player one frame with the given held actions. */
export function step(w: TestWorld, inp: FrameInput = {}): void {
  const down = new Set<Action>();
  for (const [k, v] of Object.entries(inp)) if (v) down.add(k as Action);
  w.input.update(down);
  w.player.update(w.env);
  w.frame++;
}

/** Simulate n frames, or until `until` returns true (max 2000 frames). Returns frames simulated. */
export function simulate(w: TestWorld, inp: FrameInput, n: number | ((w: TestWorld) => boolean)): number {
  let i = 0;
  if (typeof n === 'number') {
    for (; i < n; i++) step(w, inp);
    return i;
  }
  while (!n(w) && i < 2000) {
    step(w, inp);
    i++;
  }
  return i;
}

/** Let the player settle on the ground (no input). */
export function settle(w: TestWorld): void {
  simulate(w, {}, (t) => t.player.body.onGround && t.player.body.vy === 0);
  simulate(w, {}, 2);
}

export const blank = (w: number, h: number, floorRows = 1): string[] => {
  const rows: string[] = [];
  for (let y = 0; y < h - floorRows; y++) rows.push('.'.repeat(w));
  for (let y = 0; y < floorRows; y++) rows.push('#'.repeat(w));
  return rows;
};
