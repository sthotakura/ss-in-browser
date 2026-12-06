import { expect, test, type Page } from '@playwright/test';

interface Hooks {
  scene: string;
  scenes: string[];
  room: string;
  player: { x: number; y: number; onGround: boolean; state: string };
  save: { room: string; spindleId: string };
  rest(): boolean;
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const hooks = (page: Page, expr: string): Promise<unknown> =>
  page.evaluate((e) => {
    const g = (window as unknown as { __game?: Hooks }).__game;
    if (!g) return null;
    return new Function('g', `return ${e}`)(g);
  }, expr);

async function waitForScene(page: Page, name: string): Promise<void> {
  await expect.poll(() => hooks(page, 'g.scene'), { timeout: 10_000 }).toBe(name);
}

test('loads without console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.locator('canvas#game')).toBeVisible();
  await page.waitForTimeout(5000);
  expect(errors).toEqual([]);
});

test('title → new game → game scene', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?debug=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(1200);
  await page.keyboard.press('Enter'); // press any key
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter'); // New Game (Continue is disabled with no saves)
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter'); // slot 1
  await waitForScene(page, 'game');
  expect(await hooks(page, 'g.room')).toBe('loom_01');
  expect(errors).toEqual([]);
});

test('dash covers roughly the dash distance in the dash gym', async ({ page }) => {
  await page.goto('/?debug=1&room=gym_dash&abilities=all');
  await waitForScene(page, 'game');
  await expect.poll(() => hooks(page, 'g.player.onGround')).toBe(true);
  // Face right, stop, then dash from a standstill: the distance is the dash alone (~53 px).
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(100);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(300);
  const x0 = (await hooks(page, 'g.player.x')) as number;
  await page.keyboard.press('KeyC');
  await page.waitForTimeout(400);
  const x1 = (await hooks(page, 'g.player.x')) as number;
  expect(x1 - x0).toBeGreaterThan(40);
  expect(x1 - x0).toBeLessThan(75);
});

test('rest, reload, continue → same room', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/?debug=1&room=loom_03&play=1');
  await waitForScene(page, 'game');
  await page.waitForTimeout(500);
  expect(await hooks(page, 'g.rest()')).toBe(true);
  await page.waitForTimeout(500);
  await expect
    .poll(() =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('loomlight.save')).length),
    )
    .toBeGreaterThan(0);
  await page.goto('/?debug=1');
  await page.waitForTimeout(1200);
  await page.keyboard.press('Enter'); // press any key
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter'); // Continue
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter'); // first saved slot
  await waitForScene(page, 'game');
  expect(await hooks(page, 'g.room')).toBe('loom_03');
});
