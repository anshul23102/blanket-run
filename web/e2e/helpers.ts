import { expect, type Page } from '@playwright/test';

/** Shelter screen first asks "First choose your shelter": pick the first one if the picker is showing. */
export async function pickShelter(page: Page) {
  const plus = page.getByRole('button', { name: /Blanket \+5|कंबल \+5/ });
  const search = page.getByRole('searchbox');
  await expect(plus.or(search).first()).toBeVisible();
  if (await search.isVisible().catch(() => false)) {
    await page.getByRole('listitem').getByRole('button').first().click();
    await expect(plus).toBeVisible();
  }
}
