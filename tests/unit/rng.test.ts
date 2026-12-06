import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/Rng';

describe('Rng', () => {
  it('same seed gives the same sequence', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('different seeds differ', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });
  it('int stays in range', () => {
    const r = new Rng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 5);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(5);
    }
  });
});
