import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/config/tuning';
import type { Action } from '../../src/config/keybinds';
import { InputState } from '../../src/core/Input';
import { knockbackDir, scaledDamage } from '../../src/combat/Damage';
import { Crawler } from '../../src/entities/enemies/Crawler';
import '../../src/entities/registry';
import { defaultSave } from '../../src/save/SaveData';
import { Sim } from '../../src/world/Sim';
import { blank, makeTestWorld, settle, simulate } from '../helpers';
import { loadWorld } from '../worldFromDisk';

function standing(): ReturnType<typeof makeTestWorld> {
  const w = makeTestWorld(blank(40, 12), ['dash', 'doubleJump']);
  w.player.placeAtTile(20, 10);
  settle(w);
  return w;
}

describe('player damage', () => {
  it('takes damage, then ignores hits during i-frames, then can be hurt again', () => {
    const w = standing();
    const p = w.player;
    const hp = p.health;
    expect(p.hurt(1, p.body.cx - 20)).toBe(true);
    expect(p.health).toBe(hp - 1);
    expect(p.iframes).toBe(PLAYER.HURT_IFRAMES);
    expect(p.hurt(1, p.body.cx - 20)).toBe(false);
    expect(p.health).toBe(hp - 1);
    simulate(w, {}, PLAYER.HURT_IFRAMES + 1);
    expect(p.hurt(1, p.body.cx - 20)).toBe(true);
    expect(p.health).toBe(hp - 2);
  });

  it('is knocked away from the source', () => {
    const w = standing();
    w.player.hurt(1, w.player.body.cx - 30);
    simulate(w, {}, 2);
    expect(w.player.body.vx).toBeGreaterThan(0);
    const w2 = standing();
    w2.player.hurt(1, w2.player.body.cx + 30);
    simulate(w2, {}, 2);
    expect(w2.player.body.vx).toBeLessThan(0);
  });

  it('dies at 0 health', () => {
    const w = standing();
    w.player.health = 1;
    w.player.hurt(1, 0);
    expect(w.player.health).toBe(0);
    expect(w.player.state).toBe('Dead');
  });

  it('pogo refills the air dash and double jump', () => {
    const w = standing();
    const p = w.player;
    p.airDash = false;
    p.doubleJump = false;
    p.pogo();
    expect(p.airDash).toBe(true);
    expect(p.doubleJump).toBe(true);
    expect(p.body.vy).toBeLessThan(0);
  });

  it('helpers: knockback direction and assist scaling', () => {
    expect(knockbackDir(10, 0)).toBe(1);
    expect(knockbackDir(0, 10)).toBe(-1);
    expect(knockbackDir(5, 5, -1)).toBe(-1);
    expect(scaledDamage(2, false, 0.5)).toBe(2);
    expect(scaledDamage(2, true, 0.5)).toBe(1);
    expect(scaledDamage(1, true, 0.5)).toBe(1);
  });
});

describe('combat in the simulation', () => {
  const world = loadWorld();

  function simIn(room: string, x: number, y: number): { sim: Sim; input: InputState } {
    const input = new InputState();
    const sim = new Sim({
      world,
      save: defaultSave(0, world.startRoom, '2026-01-01T00:00:00Z'),
      input,
      seed: 5,
    });
    sim.start(room, { x, y });
    for (let i = 0; i < 30; i++) sim.update();
    return { sim, input };
  }

  function frame(sim: Sim, input: InputState, held: Action[] = []): void {
    input.update(new Set(held));
    sim.update();
  }

  it('one swing hits a target only once', () => {
    const { sim, input } = simIn('gym_move', 10, 31);
    const p = sim.player.body;
    const c = new Crawler({ id: 'dummy', type: 'crawler', x: Math.floor((p.cx + 22) / 16), y: 31 });
    c.knockback = 0;
    c.ai = () => {};
    sim.spawn(c);
    frame(sim, input);
    sim.player.facing = 1;
    const hp = c.hp;
    frame(sim, input, ['attack']);
    for (let i = 0; i < 14; i++) frame(sim, input);
    expect(c.hp).toBe(hp - 1);
  });

  it('assist mode halves damage taken', () => {
    const input = new InputState();
    const sim = new Sim({
      world,
      save: defaultSave(0, world.startRoom, '2026-01-01T00:00:00Z'),
      input,
      seed: 5,
      assist: true,
    });
    sim.start('gym_move', { x: 10, y: 31 });
    expect(sim.assist).toBe(true);
    expect(scaledDamage(2, sim.assist, 0.5)).toBe(1);
  });
});
