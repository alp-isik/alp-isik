// The two looks of the site: each one leads to the other, they say the same facts, and old addresses still work.
import { expect, test } from '@playwright/test';

const SIZES = [
  ['phone', { width: 390, height: 664 }],
  ['desktop', { width: 1440, height: 900 }],
];
const ALBUM_PAGES = [
  ...['cover', 'hi', 'hello', 'meanwhile', 'meanwhile-2', 'chorelog', 'chorelog-2'],
  ...['lever', 'lever-2', 'about', 'next', 'end'],
];

// Every answer must be fine, nothing comes from another site, and the console must stay empty.
function watch(page, baseURL) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('response', (response) => response.status() >= 400 && problems.push(response.url()));
  page.on('request', (request) => request.url().startsWith(baseURL) || problems.push(request.url()));
  return problems;
}

const isReady = (page) => page.waitForFunction(() => !('loading' in document.documentElement.dataset));
const getLooks = (page) => page.getByRole('navigation', { name: 'Look of this page' });

for (const [name, viewport] of SIZES) {
  test(`the black print leads to the album and back on a ${name}`, async ({ page, baseURL }) => {
    const problems = watch(page, baseURL);
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(getLooks(page).getByRole('listitem')).toHaveText(['Black print', 'Photo album']);
    await expect(getLooks(page).locator('[aria-current]')).toHaveText('Black print');
    await getLooks(page).getByRole('link', { name: 'Photo album' }).click();

    await expect(page).toHaveURL(/\/album\/(#.*)?$/);
    await page.goto('/album/#hello');
    await isReady(page);
    // One way at a time: the sheet on the desk, or the strip on the page of a phone.
    const back = page.getByRole('link', { name: 'Black print' });
    await expect(back).toHaveCount(1);
    await expect(back).toBeInViewport();
    await back.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/');
    await expect(page.locator('.project')).toHaveCount(4);
    expect(problems).toEqual([]);
  });
}

test('without a desk, the strip of black print lies on free paper', async ({ page }) => {
  for (const viewport of [
    ...[320, 360, 390, 412].map((width) => ({ width, height: 640 })),
    ...[
      [390, 844],
      [768, 1024],
      [1024, 768],
    ].map(([width, height]) => ({ width, height })),
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/album/#hello');
    await isReady(page);
    const [strip, ...others] = await Promise.all(
      ['.black-strip', '.photo', '.who', '.postcard'].map((name) => page.locator(`#hello ${name}`).boundingBox()),
    );
    const covered = others.some((other) => strip.y < other.y + other.height && other.y < strip.y + strip.height);
    expect(covered, `${viewport.width} x ${viewport.height}`).toBe(false);
    expect(strip.height).toBeGreaterThanOrEqual(44);
  }
});

test('the sheet of black print has its real size, and a click on its words opens it from every page', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1100, height: 620 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    for (const id of ['cover', 'meanwhile', 'end']) {
      await page.goto('about:blank');
      await page.goto(`/album/#${id}`);
      await isReady(page);
      const sheet = await page.locator('.black-sheet').boundingBox();
      const latte = await page.locator('.latte').boundingBox();
      expect(sheet.width / latte.width).toBeCloseTo(14.8 / 15, 2); // an A5 next to a saucer of 15 cm
      // Nothing lies on the words: each end of them takes the click.
      const words = page.locator('.black-sheet .words');
      const { width, height } = await words.boundingBox();
      for (const x of [2, width - 2]) await words.click({ trial: true, position: { x, y: height / 2 } });
    }
  }
  await page.locator('.black-sheet .words').click();
  await expect(page).toHaveURL('/');
});

// The album has no page of Chef Sloth yet, so only the first three projects stand in both looks.
const IN_BOTH = 3;

test('both looks say the same facts', async ({ page }) => {
  const read = async (locator) => (await locator.textContent()).replace(/\s+/g, ' ').replaceAll('‑', '-').trim();
  const readLinks = (selector) =>
    page.locator(selector).evaluateAll((links) => links.map((link) => link.href).toSorted());
  const isCode = 'a[href*="github.com/alp-isik/"]';

  await page.goto('/');
  await expect(page.locator('.project')).toHaveCount(4);
  const school = await read(page.locator('.looking'));
  const contact = await readLinks('.contact a');
  const code = await readLinks(`.project:nth-child(-n + ${IN_BOTH}) .project-head ${isCode}`);
  const names = (await page.locator('.project h3').allTextContents()).slice(0, IN_BOTH);
  const about = await page.locator('.project-head .about').allTextContents();
  // The stops of his road that stand in both looks with a date
  const readDates = (stops, title) =>
    page.locator(stops).evaluateAll(
      (all, name) =>
        all.flatMap((stop) => {
          const date = stop.querySelector('.date');
          return date ? [`${stop.querySelector(name).textContent}, ${date.textContent}`] : [];
        }),
      title,
    );
  const dates = await readDates('.road > li', 'h3');

  await page.goto('/album/#hello');
  await isReady(page);
  // The front page says more about him: his marks here, and his road next to the name.
  for (const fact of [
    'I study back-end development at Noroff in Oslo',
    'looking for a position as a full-stack developer',
  ]) {
    expect(school).toContain(fact);
    expect(await read(page.locator('#hello .who'))).toContain(fact);
  }
  expect(await readLinks('#hello .postcard a')).toEqual(contact);
  expect(await readLinks(`#hello ${isCode}`)).toEqual(code);
  expect(await page.locator('#hello h3').allTextContents()).toEqual(names);
  for (const [index, id] of ['meanwhile', 'chorelog', 'lever'].entries()) {
    expect(await read(page.locator(`#${id} .what`))).toBe(about[index]);
  }
  const albumDates = await readDates('.way > li', 'h4');
  expect(albumDates).toHaveLength(4);
  expect(dates).toEqual(expect.arrayContaining(albumDates));
});

test('an old address of an album page opens that page in the album', async ({ page }) => {
  // Meanwhile took the pages of Postcard Earth.
  const oldPages = { 'postcard-earth': 'meanwhile', 'postcard-earth-2': 'meanwhile-2' };
  for (const name of [...Object.keys(oldPages), ...ALBUM_PAGES]) {
    await page.goto('about:blank');
    await page.goto(`/#${name}`);
    await expect(page).toHaveURL(/\/album\/#/);
    await expect(page.locator('html')).toHaveAttribute('data-open', oldPages[name] ?? name);
  }
});

test('/black-print/ leads to the front page, also to one of its projects', async ({ page }) => {
  await page.goto('/black-print');
  await expect(page).toHaveURL('/');
  await page.goto('/black-print/#project-chorelog');
  await expect(page).toHaveURL('/#project-chorelog');
  await expect(page.getByRole('heading', { name: 'ChoreLog', exact: true })).toBeInViewport();
});

// The bar with his name covers this much at the top, in pixels (black-print/css/title-bar.css).
const BAR = 56;

for (const [size, viewport] of SIZES) {
  test(`a link to a project lands on its name, right under the bar, on a ${size}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    for (const name of ['ChoreLog', 'Pull the Lever', 'Chef Sloth']) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.getByRole('navigation', { name: 'Projects' }).getByRole('link', { name }).click();
      const top = () =>
        page.locator('.project h3', { hasText: name }).evaluate((one) => one.getBoundingClientRect().top);
      await expect.poll(top).toBeLessThan(BAR + 60);
      expect(await top()).toBeGreaterThan(BAR);
    }
  });
}

test('the files that others may have saved are still there', async ({ request }) => {
  for (const [file, type] of [
    ['/alp-isik-cv.pdf', 'application/pdf'],
    ['/share.jpg', 'image/jpeg'],
    ['/black-print/share.jpg', 'image/jpeg'],
    ['/icon.svg', 'image/svg+xml'],
    ['/icon.png', 'image/png'],
    ['/apple-touch-icon.png', 'image/png'],
    ['/robots.txt', 'text/plain; charset=utf-8'],
  ]) {
    const answer = await request.get(file);
    expect(answer.status(), file).toBe(200);
    expect(answer.headers()['content-type'], file).toBe(type);
  }
});

test('each look can be found, and has its own address, icon and preview', async ({ page, request }) => {
  for (const address of ['/', '/album/']) {
    await page.goto(address);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://alp.isik.no${address}`);
    const share = await page.locator('meta[property="og:image"]').getAttribute('content');
    const icons = await page.locator('link[rel*="icon"]').evaluateAll((links) => links.map((link) => link.href));
    expect(icons).toHaveLength(3);
    for (const file of [new URL(share).pathname, ...icons]) expect((await request.get(file)).status(), file).toBe(200);
  }
});

test('a wrong address, also in a folder, leads to both looks', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL);
  await page.route('**/no/such/page', async (route) => {
    // As GitHub Pages does it: the 404 page at the wrong address.
    await route.fulfill({ response: await route.fetch({ url: `${baseURL}/404.html` }) });
  });
  for (const [name, address] of [
    ['See my projects', '/'],
    ['Photo album', /\/album\//],
  ]) {
    await page.goto('/no/such/page');
    await page.getByRole('link', { name }).click();
    await expect(page).toHaveURL(address);
  }
  expect(problems).toEqual([]);
});
