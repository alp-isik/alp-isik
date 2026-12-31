// The black print while it loads: the list of projects has its room from the start, so nothing jumps.
import { expect, test } from '@playwright/test';
import { projects } from '../site/black-print/js/projects.js';

for (const [name, width, height] of [
  ['phone', 390, 844],
  ['small phone', 360, 640],
  ['desktop', 1440, 900],
]) {
  test(`nothing jumps while it loads on a ${name}, also when the font is late`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // The page is painted before its script is here.
    await page.route('**/js/main.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.route('**/*.woff2', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 350));
      await route.continue();
    });
    await page.addInitScript(() => {
      window.jumps = 0;
      new PerformanceObserver((list) => {
        for (const { value } of list.getEntries()) window.jumps += value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/');
    await expect(page.locator('.project')).toHaveCount(4);
    await page.evaluate(() => document.fonts.ready);
    // Two frames later the jump is counted.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    // 0.1 is what the web calls good. The font that comes in may move a word by a few pixels.
    expect(await page.evaluate(() => window.jumps)).toBeLessThan(0.03);
  });
}

test('without its script the page still says who he is, how he got here and where the code is', async ({ page }) => {
  await page.route('**/js/main.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('.without-script')).toBeVisible();
  await expect(page.getByRole('region', { name: 'How I got here' }).getByRole('listitem')).toHaveCount(6);
  await expect(page.locator('#films')).toBeHidden();
});

test('without its script the page shows each project as text, in the words of its drawing', async ({ page }) => {
  await page.route('**/js/main.js', (route) => route.abort());
  await page.goto('/');
  const list = page.locator('.without-script');
  await expect(list.getByRole('heading')).toHaveText(projects.map(({ name }) => name));
  for (const { name, about, links, layers } of projects) {
    await expect(list).toContainText(about);
    await expect(list.getByRole('link', { name: `Code of ${name}` })).toHaveAttribute('href', links.code);
    if (links.live) await expect(list.locator(`a[href="${links.live}"]`)).toHaveText('Open it live');
    const madeWith = list.locator(`h3:text-is("${name}") ~ p`, { hasText: 'Made with' }).first();
    const tools = layers.flatMap((layer) => layer.tools);
    for (const tool of (await madeWith.innerText()).replace(/^Made with |\.$/g, '').split(/, | and /)) {
      expect(tools).toContain(tool);
    }
  }
});

test('the button of the videos keeps its place and its width when its words change', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('#films');
  await expect(button).toHaveAccessibleName('Pause the videos');
  const before = await button.boundingBox();
  await button.click();
  await expect(button).toHaveAccessibleName('Play the videos');
  const after = await button.boundingBox();
  expect(after.x).toBeCloseTo(before.x, 1);
  expect(after.width).toBeCloseTo(before.width, 1);
});
