import type { Renderer } from '../core/Renderer';
import type { Sim } from '../world/Sim';

/** Hitboxes, FPS, player state, position/velocity, room id. Toggle with F3 or backtick. */
export function drawDebugWorld(r: Renderer, sim: Sim): void {
  const p = sim.player;
  const b = p.body;
  r.strokeRect(b.x, b.y, b.w, b.h, '#00ff88');
  const hit = p.currentHit();
  if (hit) r.strokeRect(hit.rect.x, hit.rect.y, hit.rect.w, hit.rect.h, '#ff3355');
  for (const e of sim.room.entities) {
    const rc = e.rect();
    r.strokeRect(
      rc.x,
      rc.y,
      rc.w,
      rc.h,
      e.contactDamage > 0 ? '#ff8800' : e.hurtable ? '#ffee00' : '#4488ff',
      0.7,
    );
    for (const d of e.damageBoxes()) r.strokeRect(d.rect.x, d.rect.y, d.rect.w, d.rect.h, '#ff0000');
  }
  for (const pl of sim.room.platforms) if (pl.active) r.strokeRect(pl.x, pl.y, pl.w, pl.h, '#88ffff', 0.6);
  for (const a of sim.room.anchors) r.circle(a.x, a.y, 2, '#ffffff', 0.8);
  r.strokeRect(p.lastSafe.x, p.lastSafe.y, b.w, b.h, '#ffffff', 0.3);
}

export function drawDebugHud(r: Renderer, sim: Sim, fps: number, sceneNames: string[]): void {
  const p = sim.player;
  const b = p.body;
  const lines = [
    `FPS ${fps}  room ${sim.room.id}  scenes ${sceneNames.join('>')}`,
    `state ${p.state}${p.attack.active ? '+atk:' + p.attack.dir : ''}  facing ${p.facing}`,
    `pos ${b.x.toFixed(1)},${b.y.toFixed(1)}  vel ${b.vx.toFixed(0)},${b.vy.toFixed(0)}`,
    `ground ${b.onGround ? b.groundKind : 'no'} wallL ${b.onWallLeft ? 1 : 0} wallR ${b.onWallRight ? 1 : 0} coyote ${p.coyote}`,
    `hp ${p.health}/${p.maxHealth} res ${p.resonance} iframes ${p.iframes} ents ${sim.room.entities.length} parts ${sim.particles.count}`,
    `abilities ${[...sim.abilities].join(',') || '-'}`,
  ];
  const y0 = 34;
  r.rect(0, y0 - 2, 330, lines.length * 10 + 4, '#000000', 0.45);
  lines.forEach((l, i) => r.text(l, 3, y0 + i * 10, { color: '#a8ffb8', shadow: null }));
}
