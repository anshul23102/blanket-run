import { test, expect, type Page } from '@playwright/test';

const ROUTES = ['', 'dashboard', 'needs', 'runs', 'stock', 'map', 'districts', 'directory', 'reports', 'more', 'board', 'volunteer', 'shelter', 'point', 'help', 'token', 'replay', 'onboarding', 'report'];

test.describe('first load is clean', () => {
  for (const r of ROUTES) {
    test(`route /#/${r}: zero console errors, zero failed requests`, async ({ browser }, info) => {
      const ctx = await browser.newContext({ ...info.project.use });
      const page = await ctx.newPage();
      const errs: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(`${m.type()}: ${m.text()}`); });
      page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
      page.on('requestfailed', (q) => errs.push(`requestfailed: ${q.url()} ${q.failure()?.errorText}`));
      page.on('response', (s) => { if (s.status() >= 400) errs.push(`HTTP ${s.status()}: ${s.url()}`); });
      await page.goto('/#/' + r);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
      expect(errs, errs.join('\n')).toEqual([]);
      await ctx.close();
    });
  }
});

async function overflow(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > vw + 1) out.push(`page scrollWidth ${doc.scrollWidth} > ${vw}`);
    for (const el of document.querySelectorAll<HTMLElement>('main *, header *, nav *, footer *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      // inside a deliberately scrollable ancestor? skip
      let a: HTMLElement | null = el.parentElement, scroller = false;
      while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if ((o === 'auto' || o === 'scroll') && a.scrollWidth > a.clientWidth) { scroller = true; break; } a = a.parentElement; }
      if (scroller) continue;
      if (el.closest('.leaflet-container, svg, .sr-only, .visually-hidden')) continue;
      const clamp = (cs as any).webkitLineClamp ?? (cs as any)['-webkit-line-clamp'];
      if (clamp && clamp !== 'none') continue; // intentional line-clamp with a Show more control
      const label = `${el.tagName.toLowerCase()}.${(el.className?.toString?.() ?? '').split(' ')[0]} "${(el.textContent ?? '').trim().slice(0, 30)}"`;
      if (r.right > vw + 1 || r.left < -1) out.push(`offscreen ${label} [${Math.round(r.left)}..${Math.round(r.right)}]`);
      const clipX = (cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1 && (el.textContent ?? '').trim().length > 0;
      const clipY = cs.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 2 && cs.display !== 'inline' && (el.textContent ?? '').trim().length > 0 && !el.closest('[aria-hidden="true"]');
      if (clipX) out.push(`clippedX ${label} ${el.scrollWidth}>${el.clientWidth}`);
      if (clipY) out.push(`clippedY ${label} ${el.scrollHeight}>${el.clientHeight}`);
    }
    return [...new Set(out)].slice(0, 25);
  });
}

test.describe('320px: nothing clipped', () => {
  test.skip(({ viewport }, ) => (viewport?.width ?? 0) > 400, 'one run is enough: this suite sets its own 320px viewport');
  for (const lang of ['hi', 'en']) {
    for (const r of ROUTES) {
      test(`${lang} /#/${r}`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
        const page = await ctx.newPage();
        await page.goto('/');
        if (lang === 'en') { await page.getByRole('button', { name: /^English/ }).first().click(); }
        if (r === 'dashboard') { await page.goto('/'); await page.getByRole('button', { name: /demo|डेमो/i }).first().click(); }
        else await page.goto('/#/' + r);
        await page.waitForTimeout(1200);
        const problems = await overflow(page);
        expect(problems, problems.join('\n')).toEqual([]);
        await ctx.close();
      });
    }
  }
});
