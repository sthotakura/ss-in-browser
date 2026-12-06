import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../src/config/tuning';
import { blank, makeTestWorld, settle, simulate, step } from '../helpers';

function flat(abilities: Parameters<typeof makeTestWorld>[1] = []) {
  const w = makeTestWorld(blank(40, 12, 1), abilities);
  w.player.placeAtTile(10, 10);
  settle(w);
  return w;
}

/** Peak rise in px of a jump with the given hold frames (Infinity = full hold). */
function jumpHeight(hold: number): number {
  const w = flat();
  const startY = w.player.body.y;
  let minY = startY;
  for (let f = 0; f < 120; f++) {
    step(w, { jump: f < hold });
    minY = Math.min(minY, w.player.body.y);
    if (f > 2 && w.player.body.onGround) break;
  }
  return startY - minY;
}

describe('player movement', () => {
  it('stands on the ground after settling', () => {
    const w = flat();
    expect(w.player.body.onGround).toBe(true);
    expect(w.player.state).toBe('Idle');
  });

  it('reaches run speed quickly and turns instantly', () => {
    const w = flat();
    simulate(w, { right: true }, 6);
    expect(w.player.body.vx).toBeCloseTo(PLAYER.RUN_SPEED, 0);
    expect(w.player.state).toBe('Run');
    step(w, { left: true });
    expect(w.player.body.vx).toBeLessThan(0);
    expect(w.player.facing).toBe(-1);
  });

  it('full jump height is ~50 px (±2) and a tap is much lower', () => {
    const full = jumpHeight(Infinity);
    expect(full).toBeGreaterThan(48);
    expect(full).toBeLessThan(52);
    const tap = jumpHeight(2);
    expect(tap).toBeLessThan(full * 0.6);
  });

  it('jump buffer: pressing jump 5 frames before landing still jumps', () => {
    const w = flat();
    w.player.body.y -= 60;
    w.player.body.vy = 0;
    w.player.setState('Fall');
    simulate(w, {}, (t) => t.player.body.y + t.player.body.h > 176 - 14 && t.player.body.vy > 0);
    // Press just before landing, then release.
    step(w, { jump: true });
    simulate(w, {}, (t) => t.player.body.onGround || t.player.state === 'JumpRise');
    simulate(w, {}, 3);
    expect(w.player.body.vy).toBeLessThan(0);
  });

  describe('coyote time', () => {
    const ledge = () => {
      const rows = blank(40, 12, 0);
      rows[11] = '#'.repeat(12) + '.'.repeat(28);
      rows.push('.'.repeat(40));
      const w = makeTestWorld(rows);
      w.player.placeAtTile(9, 10);
      settle(w);
      return w;
    };
    const tryCoyote = (framesAfter: number): boolean => {
      const w = ledge();
      simulate(w, { right: true }, (t) => !t.player.body.onGround);
      // We are now 1 frame after leaving the ground.
      simulate(w, { right: true }, framesAfter - 1);
      step(w, { right: true, jump: true });
      return w.player.body.vy < -300;
    };
    it('allows a jump 6 frames after leaving a ledge', () => expect(tryCoyote(6)).toBe(true));
    it('does not allow it at frame 7', () => expect(tryCoyote(7)).toBe(false));
  });

  it('drop-through a one-way platform with down + jump', () => {
    const rows = blank(20, 12, 1);
    rows[6] = '.....======.........';
    const w = makeTestWorld(rows);
    w.player.placeAtTile(7, 5);
    settle(w);
    expect(w.player.body.groundKind).toBe('oneway');
    step(w, { down: true, jump: true });
    simulate(w, {}, 40);
    expect(w.player.body.bottom).toBe(11 * 16);
  });

  it('dash covers ~53 px and is blocked without the ability', () => {
    const w = flat(['dash']);
    const x0 = w.player.body.x;
    step(w, { dash: true });
    expect(w.player.state).toBe('Dash');
    simulate(w, {}, PLAYER.DASH_FRAMES);
    const dist = w.player.body.x - x0;
    expect(dist).toBeGreaterThan(50);
    expect(dist).toBeLessThan(62);
    const w2 = flat();
    step(w2, { dash: true });
    expect(w2.player.state).not.toBe('Dash');
  });

  it('only one air dash per airtime; refilled on landing', () => {
    const w = flat(['dash']);
    w.player.body.y -= 150;
    w.player.setState('Fall');
    step(w, {});
    step(w, { dash: true });
    expect(w.player.state).toBe('Dash');
    simulate(w, {}, PLAYER.DASH_COOLDOWN_FRAMES + 2);
    step(w, { dash: true });
    expect(w.player.state).not.toBe('Dash');
    simulate(w, {}, (t) => t.player.body.onGround);
    expect(w.player.airDash).toBe(true);
  });

  it('wall jump pushes away from the wall', () => {
    const rows = blank(30, 20, 1);
    for (let y = 0; y < 19; y++) rows[y] = '.'.repeat(15) + '#' + '.'.repeat(14);
    const w = makeTestWorld(rows, ['wallGrip']);
    w.player.placeAtTile(13, 18);
    settle(w);
    step(w, { right: true, jump: true });
    simulate(w, { right: true, jump: true }, 10);
    simulate(w, { right: true }, (t) => t.player.state === 'WallSlide');
    expect(w.player.state).toBe('WallSlide');
    expect(w.player.body.vy).toBeLessThanOrEqual(PLAYER.WALL_SLIDE_MAX);
    step(w, { right: true, jump: true });
    expect(w.player.state).toBe('WallJump');
    expect(w.player.body.vx).toBeLessThan(0);
    expect(w.player.body.vy).toBeLessThan(0);
  });

  it('double jump only with the ability, once per airtime', () => {
    const w = flat(['doubleJump']);
    step(w, { jump: true });
    simulate(w, { jump: true }, 12);
    simulate(w, {}, 2);
    step(w, { jump: true });
    expect(w.player.body.vy).toBeLessThan(-300);
    simulate(w, {}, 2);
    step(w, { jump: true });
    expect(w.player.body.vy).toBeGreaterThan(-300);
    const w2 = flat();
    step(w2, { jump: true });
    simulate(w2, { jump: true }, 12);
    simulate(w2, {}, 2);
    step(w2, { jump: true });
    expect(w2.player.body.vy).toBeGreaterThan(-300);
  });

  it('thread line pulls toward an anchor in sight but not through walls', () => {
    const w = flat(['threadLine']);
    w.anchors.push({ x: w.player.body.cx + 60, y: w.player.body.cy - 50 });
    step(w, { weave: true });
    expect(w.player.state).toBe('ThreadPull');
    const rows = blank(40, 12, 1);
    for (let y = 0; y < 11; y++) rows[y] = '.'.repeat(13) + '#' + '.'.repeat(26);
    const w2 = makeTestWorld(rows, ['threadLine']);
    w2.player.placeAtTile(10, 10);
    settle(w2);
    w2.anchors.push({ x: w2.player.body.cx + 80, y: w2.player.body.cy - 30 });
    step(w2, { weave: true });
    expect(w2.player.state).not.toBe('ThreadPull');
  });

  it('measured movement limits used by the world validator', () => {
    // Double jump total rise must clear 4 tiles (64 px) but single jump must not clear 3 (48 px + margin).
    const w = flat(['doubleJump']);
    const y0 = w.player.body.y;
    let minY = y0;
    let phase = 0;
    for (let f = 0; f < 120; f++) {
      if (phase === 0 && f > 2 && w.player.body.vy >= -20) phase = 1;
      else if (phase === 1) phase = 2;
      step(w, { jump: phase !== 1 });
      minY = Math.min(minY, w.player.body.y);
    }
    expect(y0 - minY).toBeGreaterThan(80);
    expect(jumpHeight(Infinity)).toBeLessThan(54);
  });
});
