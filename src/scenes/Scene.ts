import type { Renderer } from '../core/Renderer';
import type { Game } from '../core/Game';

export interface Scene {
  readonly opaque: boolean;
  readonly name: string;
  enter(game: Game, params?: unknown): void;
  exit(): void;
  update(dt: number): void;
  render(r: Renderer): void;
}
