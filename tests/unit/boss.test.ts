import { describe, expect, it } from 'vitest';
import { BOSS } from '../../src/config/tuning';
import { InputState } from '../../src/core/Input';
import { Rng } from '../../src/core/Rng';
import { ALL_ABILITIES } from '../../src/core/events';
import { Boss, pickWeighted, type AttackDef } from '../../src/entities/bosses/Boss';
import { BOSS_IDS, createBoss } from '../../src/entities/bosses/bossRegistry';
import '../../src/entities/registry';
import { defaultSave } from '../../src/save/SaveData';
import { Sim } from '../../src/world/Sim';
import { loadWorld } from '../worldFromDisk';

const world = loadWorld();

function arenaOf(bossId: string): { room: string; def: Record<string, unknown> } {
  for (const p of world.worldRooms) {
    const a = p.data.entities.find((e) => e.type === 'bossArena' && e.boss === bossId);
    if (a) return { room: p.id, def: a };
  }
  throw new Error(`no arena for ${bossId}`);
}

describe('attack selection', () => {
  it('never repeats the previous attack', () => {
    const list: AttackDef[] = [
      { id: 'a', weight: 5, tele: 20 },
      { id: 'b', weight: 1, tele: 20 },
      { id: 'c', weight: 1, tele: 20 },
    ];
    const rng = new Rng(7);
    let last: string | null = null;
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const a = pickWeighted(list, last, rng);
      expect(a.id).not.toBe(last);
      seen.add(a.id);
      last = a.id;
    }
    expect(seen.size).toBe(3);
  });

  it('respects weights', () => {
    const list: AttackDef[] = [
      { id: 'a', weight: 9, tele: 20 },
      { id: 'b', weight: 1, tele: 20 },
    ];
    const rng = new Rng(3);
    let a = 0;
    for (let i = 0; i < 1000; i++) if (pickWeighted(list, null, rng).id === 'a') a++;
    expect(a).toBeGreaterThan(820);
  });
});

describe.each(BOSS_IDS.map((id) => [id]))('boss %s', (bossId) => {
  const { room, def } = arenaOf(bossId);

  it('every telegraph is at least the minimum in every phase', () => {
    const boss = createBoss(bossId, { id: 'b', type: 'boss', x: 10, y: 10, arena: def }) as Boss;
    expect(boss).toBeInstanceOf(Boss);
    for (let phase = 1; phase <= 3; phase++) {
      boss.phase = phase;
      for (const a of boss.attacks())
        expect(boss.teleFor(a), `${a.id} phase ${phase}`).toBeGreaterThanOrEqual(BOSS.MIN_TELEGRAPH);
    }
  });

  it('fights, cycles attacks, dies and grants its reward', () => {
    const save = defaultSave(0, world.startRoom, '2026-01-01T00:00:00Z');
    save.abilities = [...ALL_ABILITIES];
    const sim = new Sim({ world, save, input: new InputState(), god: true, seed: 99 });
    const ax = def.x as number;
    const ay = def.y as number;
    sim.start(room, { x: ax + 2, y: ay + (def.h as number) - 1 });
    let boss: Boss | undefined;
    for (let i = 0; i < 120 && !boss; i++) {
      sim.update();
      boss = sim.room.entities.find((e) => (e as Boss).isBoss) as Boss | undefined;
    }
    expect(boss, 'boss spawned').toBeDefined();
    if (!boss) return;
    expect(sim.activeBoss).toBe(bossId);
    const used = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      sim.update();
      const cur = (boss as unknown as { current: AttackDef | null }).current;
      if (cur) used.add(cur.id);
    }
    expect(used.size).toBeGreaterThanOrEqual(2);
    expect(boss.alive).toBe(true);
    // Beat it down (bypassing reach), letting phases change.
    const before = sim.player.maxHealth;
    for (let i = 0; i < 400 && boss.hp > 0; i++) {
      if (boss.hurtable) boss.onHit({ damage: 3, dir: 'side', kind: 'slash' } as never, sim);
      sim.update();
    }
    expect(boss.phase).toBeGreaterThan(1);
    for (let i = 0; i < 400 && boss.alive; i++) sim.update();
    expect(boss.alive).toBe(false);
    expect(sim.save.bossesDefeated).toContain(bossId);
    expect(sim.activeBoss).toBeNull();
    if (bossId === 'bobbinWarden') expect(sim.save.abilities).toContain('dash');
    if (bossId === 'chorister') expect(sim.player.maxHealth).toBe(before + 1);
    if (bossId === 'unraveler') expect(sim.requests.some((r) => r.kind === 'ending')).toBe(true);
  });
});
