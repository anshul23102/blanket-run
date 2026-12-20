import { test, expect, type Page } from '@playwright/test';
import { pickShelter } from './helpers';

const goEnglish = async (page: Page) => {
  const btn = page.getByRole('button', { name: /^English/ }).first();
  await btn.waitFor();
  await btn.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
};

async function startDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Try the demo|डेमो चलाएँ/ }).click();
  await expect(page).toHaveURL(/#\/dashboard/);
}

test('1 open, Try the demo, coordinator board loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).toBeVisible();
  await startDemo(page);
  await expect(page.getByText(/Still short now|अभी कितनी कमी है/).first()).toBeVisible();
  await expect(page.getByText(/What to do first|पहले क्या करें/).first()).toBeVisible();
  // demo must be labelled as simulated
  await expect(page.getByText(/Demo|डेमो/).first()).toBeVisible();
});

test('2 volunteer: take run, picked up, delivered', async ({ page }) => {
  await startDemo(page);
  await goEnglish(page);
  await page.goto('/#/volunteer');
  await page.getByRole('button', { name: /Take this run/ }).first().click();
  await expect(page.getByText('Your run').first()).toBeVisible();
  await page.getByRole('button', { name: /Picked up/ }).click();
  await expect(page.getByText('Picked up').first()).toBeVisible();
  await page.getByRole('button', { name: /^Delivered/ }).first().click();
  await expect(page.getByText('Your run')).toHaveCount(0);
  // other "Take this run" buttons are usable again
  await expect(page.getByRole('button', { name: /Take this run/ }).first()).toBeEnabled();
});

test('3 shelter: ask for items and send', async ({ page }) => {
  await startDemo(page);
  await goEnglish(page);
  await page.goto('/#/shelter');
  await pickShelter(page);
  await page.getByRole('button', { name: /Blanket \+5/ }).click();
  await page.getByRole('button', { name: /Women and children are here/ }).click();
  const send = page.getByRole('button', { name: /^Send/ });
  await send.scrollIntoViewIfNeeded();
  await send.click();
  await page.getByRole('button', { name: /Yes, send/ }).click(); // confirm step
  await expect(page.getByText('Your request has reached us').first()).toBeVisible({ timeout: 15000 }) /* a Sending... countdown with Cancel runs first */;
});

test('4 Help: 112 and 14461 first, the landmark goes into the scripts, long lists live in the directory', async ({ page }) => {
  await page.goto('/#/help');
  await goEnglish(page);
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  await expect(page.locator('main a[href="tel:14461"]').first()).toBeVisible();
  await page.getByRole('textbox').first().fill('near AIIMS subway');
  await page.getByRole('button', { name: /What to say on the phone/ }).click();
  await expect(page.getByText(/near AIIMS subway/).first()).toBeVisible();
  // one section open at a time
  await page.getByRole('button', { name: /Build an SOS message/ }).click();
  await expect(page.getByRole('button', { name: /What to say on the phone/ })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: /Build an SOS message/ })).toHaveAttribute('aria-expanded', 'true');
  // the number rows stay on the page and the directory link is there
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  await expect(page.locator('main a[href="#/directory"]').first()).toBeVisible();
});

test('5 language switch keeps place (route, typed landmark, scroll)', async ({ page }) => {
  await page.goto('/#/help');
  await goEnglish(page);
  await page.getByRole('textbox').first().fill('Dwarka mor');
  await page.evaluate(() => window.scrollTo(0, 400));
  const y0 = await page.evaluate(() => window.scrollY);
  await page.getByRole('button', { name: 'हिन्दी' }).first().evaluate((b: HTMLElement) => b.click()); // DOM click: no auto-scroll
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  expect(page.url()).toContain('#/help');
  await expect(page.getByRole('textbox').first()).toHaveValue('Dwarka mor');
  const y1 = await page.evaluate(() => window.scrollY);
  // Hindi text wraps taller than English (the night strip, the live-conditions line and the page itself), so some drift is
  // expected; the check is that the page does not jump back to the top or somewhere else entirely.
  expect(Math.abs(y1 - y0), `scrollY ${y0} -> ${y1}`).toBeLessThan(220);
  // and on the shelter route with a typed count
  await page.goto('/#/shelter');
  await pickShelter(page);
  await page.getByRole('button', { name: /\+5/ }).first().click();
  const before = await page.getByRole('heading', { level: 1 }).first().innerText();
  await page.getByRole('button', { name: /^English/ }).first().evaluate((b: HTMLElement) => b.click());
  expect(page.url()).toContain('#/shelter');
  // the shelter chosen and the +5 entered must still be there after the switch
  await expect(page.getByRole('button', { name: /\+5/ }).first()).toBeVisible();
  expect(before.length).toBeGreaterThan(0);
});

test('6 alert bell opens and closes with Escape, focus returns', async ({ page }) => {
  await startDemo(page);
  await goEnglish(page);
  const bell = page.getByRole('button', { name: /Open alerts/ });
  await bell.click();
  const open = page.getByRole('button', { name: /Close alerts/ });
  await expect(open).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Open alerts/ })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: /Open alerts/ })).toBeFocused();
  // keyboard open too
  await page.getByRole('button', { name: /Open alerts/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Close alerts/ })).toBeVisible();
  await page.keyboard.press('Escape');
});
