import { Game } from './core/Game';
import { parseFlags } from './debug/flags';
import { BootScene } from './scenes/BootScene';
import { loadWorld } from './world/content';

function boot(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('Missing <canvas id="game">');
  const flags = parseFlags(window.location.search);
  const world = loadWorld();
  const game = new Game(canvas, world, flags);
  game.start(new BootScene());
  canvas.focus();
}

boot();
