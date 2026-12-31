// The old addresses of the apps lead to their new ones, and take along what the browser kept for the app.
import { expect, test } from '@playwright/test';

// The new homes answer from here: a test asks no live site.
test.beforeEach(async ({ context }) => {
  await context.route(/^https:\/\/(meanwhile|chef-sloth)\.isik\.no\//, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>The app</title>' }),
  );
});

for (const [from, to] of [
  ['/meanwhile/', 'https://meanwhile.isik.no/'],
  ['/meanwhile', 'https://meanwhile.isik.no/'],
  ['/meanwhile/?x=1#y', 'https://meanwhile.isik.no/?x=1#y'],
  ['/chef-sloth/?q=beans', 'https://chef-sloth.isik.no/?q=beans'],
]) {
  test(`${from} leads to ${to}`, async ({ page }) => {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  });
}

test('an address deep in an app leads there too, through the page for a wrong address', async ({ page, baseURL }) => {
  await page.route('**/chef-sloth/bbq-ribs/*', async (route) => {
    // As GitHub Pages does it: the 404 page at the wrong address.
    await route.fulfill({ response: await route.fetch({ url: `${baseURL}/404.html` }), status: 404 });
  });
  await page.goto('/chef-sloth/bbq-ribs/?servings=2#steps');
  await expect(page).toHaveURL('https://chef-sloth.isik.no/bbq-ribs/?servings=2#steps');
});

test('a wrong address that is of no app stays', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.getByRole('heading', { name: 'There is no page here' })).toBeVisible();
});

test('what the browser kept for the app goes along, and nothing else', async ({ page }) => {
  await page.goto('/404.html');
  await page.evaluate(() => {
    localStorage.setItem('meanwhile-saved', '["live-oslo-harbor"]');
    localStorage.setItem('recipes.allergies', '["nuts"]');
    localStorage.setItem('album-theme', 'dark');
  });
  await page.goto('/meanwhile/?x=1#y');
  await page.waitForURL(/^https:\/\/meanwhile/);
  const [address, kept] = page.url().split('~kept=');
  expect(address).toBe('https://meanwhile.isik.no/?x=1#y');
  expect(JSON.parse(decodeURIComponent(kept))).toEqual({ 'meanwhile-saved': '["live-oslo-harbor"]' });
});
