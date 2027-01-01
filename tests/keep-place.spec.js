// A phone that turns: the black print goes on where the visitor was.
import { expect, test } from '@playwright/test';

const UPRIGHT = { width: 390, height: 664 };
const ON_ITS_SIDE = { width: 844, height: 340 };

test.use({ viewport: UPRIGHT, hasTouch: true, isMobile: true });

const isWholeInView = (page, element) =>
  expect
    .poll(async () => {
      const { y, height } = await element.boundingBox();
      return y >= 0 && y + height <= page.viewportSize().height;
    })
    .toBe(true);

for (const top of [90, 180]) {
  test(`the tram stays in view when the phone turns, and back, from ${top} px under the edge`, async ({ page }) => {
    await page.goto('/');
    const tracks = page.locator('.drive .view');
    await tracks.evaluate((element, edge) => scrollBy(0, element.getBoundingClientRect().top - edge), top);
    await page.waitForTimeout(400); // the scroll has come to rest
    await page.setViewportSize(ON_ITS_SIDE);
    await isWholeInView(page, tracks);
    await page.waitForTimeout(400);
    await page.setViewportSize(UPRIGHT);
    await isWholeInView(page, tracks);
  });
}

test('at the top of the page a turn stays at the top', async ({ page }) => {
  await page.goto('/');
  await page.setViewportSize(ON_ITS_SIDE);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
