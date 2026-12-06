import { VIEW_H, VIEW_W } from '../config/display';
import type { Game } from '../core/Game';
import type { Renderer } from '../core/Renderer';
import { STR } from '../content/strings';
import { makeCanvas, ctx2d } from '../gfx/canvas';
import { paletteFor, mix } from '../gfx/palette';
import { CHAR_TO_TILE, T, isSolidTile, isSpikeTile } from '../physics/TileMap';
import type { Placement } from '../world/World';
import { withPrompts } from '../ui/prompts';
import type { Scene } from './Scene';
import type { GameScene } from './GameScene';

const mini = new Map<string, HTMLCanvasElement>();

function minimap(p: Placement, dim: boolean): HTMLCanvasElement {
  const key = p.id + (dim ? ':d' : '');
  const hit = mini.get(key);
  if (hit) return hit;
  const c = makeCanvas(p.w, p.h);
  const g = ctx2d(c);
  const pal = paletteFor(p.data.region);
  const fill = dim ? mix(pal.tileLight, '#000000', 0.5) : mix(pal.tileLight, pal.accent, 0.25);
  const edge = dim ? mix(pal.tileEdge, '#000000', 0.5) : pal.tileEdge;
  for (let y = 0; y < p.h; y++) {
    const row = p.data.tiles[y] ?? '';
    for (let x = 0; x < p.w; x++) {
      const t = CHAR_TO_TILE[row[x] ?? '#'] ?? T.SOLID;
      if (isSolidTile(t) && t !== T.BREAKABLE) {
        const below = CHAR_TO_TILE[(p.data.tiles[y - 1] ?? '')[x] ?? '#'] ?? T.SOLID;
        if (y > 0 && !isSolidTile(below)) {
          g.fillStyle = edge;
          g.fillRect(x, y, 1, 1);
        }
        continue;
      }
      g.fillStyle = isSpikeTile(t) ? '#a04040' : t === T.WATER ? '#4a8a9a' : fill;
      g.fillRect(x, y, 1, 1);
    }
  }
  mini.set(key, c);
  return c;
}

/** World map: visited rooms at world coordinates, current room + player highlighted. */
export class MapScene implements Scene {
  readonly opaque = false;
  readonly name = 'map';
  private game!: Game;
  private gs!: GameScene;
  private zoom = 1;
  private cx = 0;
  private cy = 0;
  private age = 0;

  enter(game: Game, params?: unknown): void {
    this.game = game;
    this.gs = (params as { gameScene: GameScene }).gameScene;
    const sim = this.gs.sim;
    const pl = sim.room.placement;
    this.cx = pl.wx + sim.player.body.cx / 16;
    this.cy = pl.wy + sim.player.body.cy / 16;
  }
  exit(): void {}

  update(): void {
    const i = this.game.input;
    this.age++;
    const s = 2 / this.zoom;
    if (i.isDown('left')) this.cx -= s;
    if (i.isDown('right')) this.cx += s;
    if (i.isDown('up')) this.cy -= s;
    if (i.isDown('down')) this.cy += s;
    if (i.justPressed('jump') || i.justPressed('confirm')) {
      this.zoom = this.zoom === 1 ? 2 : 1;
      this.game.sfx('menuMove');
    }
    if (this.age > 2 && (i.justPressed('cancel') || i.justPressed('map') || i.justPressed('pause'))) {
      this.game.sfx('menuBack');
      this.game.pop();
    }
  }

  render(r: Renderer): void {
    const sim = this.gs.sim;
    const world = sim.world;
    const z = this.zoom;
    r.rect(0, 0, VIEW_W, VIEW_H, '#07050a', 0.92);
    const ox = Math.round(VIEW_W / 2 - this.cx * z);
    const oy = Math.round(VIEW_H / 2 - this.cy * z);
    const visited = new Set(sim.save.visitedRooms);
    const showAll = sim.hasItem('mapPin');
    const g = r.ctx;
    for (const p of world.worldRooms) {
      const seen = visited.has(p.id);
      if (!seen && !showAll) continue;
      const x = ox + p.wx * z;
      const y = oy + p.wy * z;
      if (x > VIEW_W || y > VIEW_H || x + p.w * z < 0 || y + p.h * z < 0) continue;
      r.rect(x - 1, y - 1, p.w * z + 2, p.h * z + 2, seen ? '#2a2018' : '#141010');
      g.drawImage(minimap(p, !seen), x, y, p.w * z, p.h * z);
      if (p.id === sim.room.id)
        r.strokeRect(x - 2, y - 2, p.w * z + 4, p.h * z + 4, '#ffe2a8', 0.5 + 0.5 * Math.sin(this.age / 8));
      // Icons.
      for (const e of p.data.entities) {
        const ex = x + (e.x + 0.5) * z;
        const ey = y + (e.y + 0.5) * z;
        if (e.type === 'restSpindle' && seen) r.rect(ex - 1, ey - 2, 3, 4, '#ffcf70');
        if (e.type === 'bossArena' && seen && sim.isBossDefeated(String(e.boss)))
          r.circle(ex, ey, 2, '#e05a4a');
      }
      // Stubs: openings that lead to rooms not yet visited.
      if (seen) this.drawStubs(r, p, x, y, z, visited);
    }
    // Player dot.
    const pl = sim.room.placement;
    if (!pl.isolated) {
      const px = ox + (pl.wx + sim.player.body.cx / 16) * z;
      const py = oy + (pl.wy + sim.player.body.cy / 16) * z;
      if (Math.floor(this.age / 10) % 2 === 0) r.rect(px - 1, py - 1, 3, 3, '#ffffff');
    }
    r.text(STR.map.title, 10, 8, { color: '#ffcf80' });
    r.text(STR.regions[sim.room.region as keyof typeof STR.regions] ?? '', VIEW_W - 10, 8, {
      color: '#c8b89a',
      align: 'right',
    });
    r.rect(10, VIEW_H - 15, 3, 4, '#ffcf70');
    r.text('Spindle', 17, VIEW_H - 16, { color: '#a89878' });
    r.circle(70, VIEW_H - 13, 2, '#e05a4a');
    r.text('Guardian', 76, VIEW_H - 16, { color: '#a89878' });
    r.rect(130, VIEW_H - 14, 3, 3, '#ffffff');
    r.text('You', 136, VIEW_H - 16, { color: '#a89878' });
    r.text(withPrompts(this.game, 'Move: pan   JUMP: zoom   MAP: close'), VIEW_W - 10, VIEW_H - 16, {
      color: '#a89878',
      align: 'right',
    });
  }

  private drawStubs(r: Renderer, p: Placement, x: number, y: number, z: number, visited: Set<string>): void {
    const world = this.gs.sim.world;
    const open = (lx: number, ly: number): boolean => {
      const t = CHAR_TO_TILE[(p.data.tiles[ly] ?? '')[lx] ?? '#'] ?? T.SOLID;
      return !isSolidTile(t);
    };
    const check = (lx: number, ly: number, nx: number, ny: number, sx: number, sy: number): void => {
      if (!open(lx, ly)) return;
      const n = world.roomAtTile(p.wx + nx, p.wy + ny);
      if (!n || visited.has(n.id)) return;
      r.rect(x + sx, y + sy, z, z, '#ffb347', 0.8);
    };
    for (let ly = 0; ly < p.h; ly += 2) {
      check(0, ly, -1, ly, -z * 2, ly * z);
      check(p.w - 1, ly, p.w, ly, p.w * z + z, ly * z);
    }
    for (let lx = 0; lx < p.w; lx += 2) {
      check(lx, 0, lx, -1, lx * z, -z * 2);
      check(lx, p.h - 1, lx, p.h, lx * z, p.h * z + z);
    }
  }
}
