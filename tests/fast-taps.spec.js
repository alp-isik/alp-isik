// Fast taps on one spot: a tap reaches what the visitor aimed at, and not what the tap before it put there.
import { expect, test } from '@playwright/test';

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const isReady = (page) => page.waitForFunction(() => !('loading' in document.documentElement.dataset));
const getTheme = (page) => page.evaluate(() => document.documentElement.dataset.theme);

// The clock of the page stands still, so taps are quick ones on a slow computer too.
const START = Date.UTC(2027, 0, 1, 12);
test.beforeEach(({ page }) => page.clock.setFixedTime(START));

async function getMiddle(locator) {
  await locator.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
}

test('a double click on "Photo album" does not press the lamp of the album', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => sessionStorage.setItem('album-opened', 'yes'));
  await page.goto('/');
  const link = await getMiddle(page.getByRole('link', { name: 'Photo album' }));
  await page.mouse.click(...link);
  await page.waitForURL(/\/album\//);
  await isReady(page);
  const theme = await getTheme(page);
  const lamp = await page.evaluate((spot) => document.elementFromPoint(...spot).closest('.lamp') !== null, link);
  expect(lamp).toBe(true);

  await page.mouse.click(...link);
  await page.waitForTimeout(600);
  expect(await getTheme(page)).toBe(theme);

  // Who waits a moment wants the lamp.
  await page.clock.setFixedTime(START + 1000);
  await page.mouse.click(...link);
  await expect.poll(() => getTheme(page)).not.toBe(theme);
});

test('each fast press on the lamp counts, also while the light changes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/album/#hello');
  await isReady(page);
  const day = await getTheme(page);
  const lamp = await getMiddle(page.locator('.lamp .switch'));
  for (const isOther of [false, true]) {
    for (let i = 0; i < (isOther ? 3 : 2); i++) {
      await page.mouse.click(...lamp);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(1200);
    expect((await getTheme(page)) !== day).toBe(isOther);
    await page.clock.setFixedTime(START + 5000);
  }
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('a double tap on the name of a project does not start its action', async ({ page }) => {
    await page.goto('/');
    // With the link in the middle of the screen, a button of the action comes to the same place.
    const link = page.locator('#project-names a', { hasText: 'Chef Sloth' });
    await link.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const spot = await getMiddle(link);
    await page.touchscreen.tap(...spot);
    await expect(page).toHaveURL(/#project-chef-sloth$/);
    await page.waitForTimeout(100);
    await page.touchscreen.tap(...spot);
    await page.waitForTimeout(300);
    await expect(page.locator('[data-on]')).toHaveCount(0);
  });

  test('fast taps through the album turn a page each, and never follow a link on the way', async ({ page }) => {
    await page.goto('/album/#cover');
    await isReady(page);
    const spot = await getMiddle(page.getByRole('button', { name: 'Open the album' }));
    for (let i = 0; i < 4; i++) {
      await page.touchscreen.tap(...spot);
      await page.waitForTimeout(250);
    }
    await expect(page).toHaveURL(/\/album\/#meanwhile$/);
  });
});
