import { test, expect, type Page } from '@playwright/test';
import { pickShelter } from './helpers';

async function startDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Try the demo|डेमो चलाएँ/ }).click();
  await expect(page).toHaveURL(/#\/dashboard/);
  await page.waitForTimeout(800);
}

test('keyboard-only pass over the board: order, focus visible, no trap', async ({ page }) => {
  await startDemo(page);
  await page.reload(); // fresh load: focus starts at the document, first Tab must hit the skip link
  await page.waitForTimeout(800);
  const seen: { desc: string; y: number; x: number; outline: string; vis: boolean }[] = [];
  const keys = new Set<string>();
  let wrapped = false;
  for (let i = 0; i < 250; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return null;
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
      return { desc: `${e.tagName.toLowerCase()}${e.closest('.leaflet-container') ? '[map]' : ''}:${(e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}`, y: r.top + window.scrollY, x: r.left, outline: ring ? 'ring' : 'none', vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' };
    });
    if (!info) { wrapped = true; break; }
    const k = info.desc + '@' + Math.round(info.y) + ',' + Math.round(info.x);
    if (keys.has(k)) { wrapped = true; break; }
    keys.add(k); seen.push(info);
  }
  console.log('TAB ORDER:\n' + seen.map((s, i) => `${i + 1}. ${s.desc} y=${Math.round(s.y)} ${s.outline}`).join('\n'));
  expect(seen.length, 'should reach several controls').toBeGreaterThan(5);
  expect(seen[0].desc, 'first stop is the skip link').toMatch(/main|मुख्य|skip/i);
  expect(wrapped, `focus never left/wrapped after ${seen.length} Tabs (possible trap)`).toBe(true);
  const mapStops = seen.filter((s) => s.desc.includes('[map]')).length;
  expect.soft(mapStops, `${mapStops} keyboard stops inside the map; Tab should cost a keyboard user a handful of stops at most`).toBeLessThanOrEqual(8);
  expect.soft(seen.filter((s) => !s.vis).map((s) => s.desc), 'focused invisible elements').toEqual([]);
  expect.soft(seen.filter((s) => s.outline === 'none').map((s) => s.desc), 'no focus ring').toEqual([]);
  // Shift+Tab walks back out
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Tab');
  // vertical order should not jump back by more than a header's worth more than a few times
  let backJumps = 0;
  for (let i = 1; i < seen.length; i++) if (seen[i].y < seen[i - 1].y - 200) backJumps++;
  expect(backJumps, 'tab order jumps backwards on page').toBeLessThanOrEqual(3);
});

test('offline: demo stays usable and shows the offline state', async ({ page, context }) => {
  await startDemo(page);
  await page.getByRole('button', { name: /^English/ }).first().click();
  // Warm every route online first: under `vite dev` there is no service worker, so lazy chunks and data
  // must already be in memory/HTTP cache. (Production offline is covered by the PWA, not testable here.)
  for (const r of ['help', 'shelter', 'volunteer']) { await page.evaluate((h) => { location.hash = h; }, '#/' + r); await page.waitForTimeout(1200); }
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await page.waitForTimeout(800);
  await expect(page.getByText(/No internet|offline|ऑफ़लाइन|इंटरनेट नहीं/i).first(), 'offline state visible').toBeVisible();
  // still usable: take a run, navigate between hash routes, open help
  await page.getByRole('button', { name: /Take this run/ }).first().click();
  await expect(page.getByText('Your run').first()).toBeVisible();
  await page.getByRole('button', { name: /Picked up/ }).click();
  await page.evaluate(() => { location.hash = '#/help'; });
  await expect(page.locator('a[href="tel:112"]:visible').first()).toBeVisible(); // the side-nav copy is hidden on a phone
  await page.evaluate(() => { location.hash = '#/shelter'; });
  await pickShelter(page);
  await page.getByRole('button', { name: /Blanket \+5/ }).click();
  await page.getByRole('button', { name: /^Send/ }).click();
  await page.getByRole('button', { name: /Yes, send/ }).click(); // confirm step
  await expect(page.getByText(/reached us|Saved on your phone/).first()).toBeVisible({ timeout: 15000 });
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForTimeout(800);
});
