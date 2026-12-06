import { describe, expect, it } from 'vitest';
import { Body } from '../../src/physics/Body';
import { moveBody, type CollisionWorld } from '../../src/physics/collide';
import { TileMap } from '../../src/physics/TileMap';

const DT = 1 / 60;
function world(rows: string[]): CollisionWorld {
  return { map: TileMap.fromRows(rows), platforms: [] };
}

describe('collide', () => {
  it('a falling body lands exactly on the floor tile top', () => {
    const w = world(['..........', '..........', '..........', '..........', '##########']);
    const b = new Body(20, 0, 10, 22);
    for (let i = 0; i < 120; i++) {
      b.vy = Math.min(b.vy + 1800 * DT, 540);
      moveBody(b, w, DT);
      if (b.onGround) break;
    }
    expect(b.onGround).toBe(true);
    expect(b.y + b.h).toBe(64);
    expect(b.vy).toBe(0);
  });

  it('does not tunnel through a 1-tile wall at 600 px/s', () => {
    const w = world(['.....#....', '.....#....', '.....#....', '##########']);
    const b = new Body(40, 20, 10, 22);
    b.vx = 600;
    for (let i = 0; i < 30; i++) moveBody(b, w, DT);
    expect(b.x + b.w).toBeLessThanOrEqual(80);
    expect(b.onWallRight).toBe(true);
  });

  it('does not tunnel down through a floor at max speed', () => {
    const w = world(['..........', '..........', '##########', '..........', '..........']);
    const b = new Body(20, 0, 10, 10);
    b.vy = 2000;
    for (let i = 0; i < 10; i++) moveBody(b, w, DT);
    expect(b.y + b.h).toBe(32);
  });

  it('stops at ceilings', () => {
    const w = world(['##########', '..........', '..........', '..........', '##########']);
    const b = new Body(20, 30, 10, 22);
    b.vy = -400;
    for (let i = 0; i < 10; i++) moveBody(b, w, DT);
    expect(b.y).toBe(16);
  });

  describe('one-way platforms', () => {
    const rows = [
      '..........',
      '..........',
      '..........',
      '..====....',
      '..........',
      '..........',
      '##########',
    ];
    it('lands from above', () => {
      const w = world(rows);
      const b = new Body(40, 0, 10, 22);
      for (let i = 0; i < 120; i++) {
        b.vy = Math.min(b.vy + 1800 * DT, 540);
        moveBody(b, w, DT);
        if (b.onGround) break;
      }
      expect(b.y + b.h).toBe(48);
      expect(b.groundKind).toBe('oneway');
    });
    it('passes through from below', () => {
      const w = world(rows);
      const b = new Body(40, 80, 10, 22);
      b.vy = -500;
      for (let i = 0; i < 8; i++) moveBody(b, w, DT);
      expect(b.y + b.h).toBeLessThan(48);
    });
    it('drop-through works while dropFrames > 0', () => {
      const w = world(rows);
      const b = new Body(40, 48 - 22, 10, 22);
      b.vy = 1;
      moveBody(b, w, DT);
      expect(b.onGround).toBe(true);
      b.dropFrames = 12;
      for (let i = 0; i < 60; i++) {
        b.vy = Math.min(b.vy + 1800 * DT, 540);
        moveBody(b, w, DT);
      }
      expect(b.y + b.h).toBe(96);
    });
  });

  it('raycast is blocked by walls and clear in open space', () => {
    const m = TileMap.fromRows(['..........', '.....#....', '..........']);
    expect(m.raycastBlocked(8, 24, 150, 24)).toBe(true);
    expect(m.raycastBlocked(8, 8, 150, 8)).toBe(false);
    expect(m.raycastBlocked(8, 40, 150, 40)).toBe(false);
  });
});
