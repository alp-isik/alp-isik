// No page is white before its styles are here, or when they never come.
import { expect, test } from '@playwright/test';

// The color near the lower edge, as the screen shows it: 0 is black, 255 is white.
async function readLightness(page) {
  const shot = await page.screenshot({ clip: { x: 640, y: 700, width: 1, height: 1 } });
  return page.evaluate(
    async (base64) => {
      const picture = await createImageBitmap(await (await fetch(base64)).blob());
      const context = new OffscreenCanvas(1, 1).getContext('2d');
      context.drawImage(picture, 0, 0);
      return Math.max(...context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    },
    `data:image/png;base64,${shot.toString('base64')}`,
  );
}

for (const [address, colorScheme] of [
  ['/', 'light'],
  ['/', 'dark'],
  ['/404.html', 'light'],
  ['/album/', 'dark'],
]) {
  test(`${address} is dark without its styles on a ${colorScheme} system`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.emulateMedia({ colorScheme });
    await page.route(/\.(css|js|webp)$/, (route) => route.abort());
    await page.goto(address);
    // Only the page behind the words counts.
    await page.evaluate(() => (document.body.style.visibility = 'hidden'));
    expect(await readLightness(page)).toBeLessThan(80);
  });
}
