// The bar with the name: the title block grows small when it has scrolled away, and is whole again at the top.
import { expect, test } from '@playwright/test';

const SIZES = [
  ['desktop', { width: 1440, height: 900 }, 56],
  ['phone', { width: 390, height: 844 }, 52],
  ['narrow phone', { width: 320, height: 640 }, 52],
  ['laptop at 200%', { width: 720, height: 540 }, 56],
];
const CONTACT = ['alp@isik.no', 'CV', 'GitHub', 'LinkedIn'];

const getBlock = (page) => page.locator('.title-block');
const getName = (page) => page.getByRole('heading', { level: 1 }).getByRole('link', { name: 'Alp Işık' });
const getContact = (page) => page.locator('.contact').getByRole('link');
const readTop = (locator) => locator.evaluate((element) => element.getBoundingClientRect().top);

async function openAt(page, viewport, place) {
  await page.setViewportSize(viewport);
  await page.goto('/');
  await expect(page.locator('.project')).toHaveCount(4);
  await page.evaluate((top) => scrollTo(0, top), place);
}

for (const [name, viewport, bar] of SIZES) {
  test(`on a ${name} the name and the contact stay at the top, side by side`, async ({ page }) => {
    await openAt(page, viewport, 0);
    await expect(getName(page)).toHaveCount(0); // at the top the name leads nowhere
    await page.evaluate(() => scrollTo(0, 2000));

    await expect(getContact(page)).toHaveText(CONTACT);
    let end = 0;
    for (const link of [getName(page), ...(await getContact(page).all())]) {
      await expect(link).toBeInViewport({ ratio: 1 });
      const { x, y, width, height } = await link.boundingBox();
      expect(x).toBeGreaterThanOrEqual(end);
      expect(y + height).toBeLessThanOrEqual(bar);
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
      end = x + width;
    }
    expect(end).toBeLessThanOrEqual(viewport.width);
  });

  test(`on a ${name} the page does not move when the bar comes and goes`, async ({ page }) => {
    await openAt(page, viewport, 0);
    const list = page.locator('#projects');
    const readPlace = () => list.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    const place = await readPlace();
    await page.evaluate(() => scrollTo(0, 2000));
    await expect(getBlock(page)).toHaveAttribute('data-small');
    expect(await readPlace()).toBeCloseTo(place, 0);
    await page.evaluate(() => scrollTo(0, 0));
    await expect(getBlock(page)).not.toHaveAttribute('data-small');
    expect(await readPlace()).toBeCloseTo(place, 0);
  });
}

test('a stop right where the bar comes does not keep it small', async ({ page }) => {
  // At this width the edge is a whole pixel, so a scroll can stop on it.
  await openAt(page, { width: 1920, height: 900 }, 0);
  const edge = await getBlock(page).evaluate((block) => block.getBoundingClientRect().bottom - 48);
  expect(edge).toBe(Math.round(edge));
  await page.evaluate(() => scrollTo(0, 2000));
  await expect(getBlock(page)).toHaveAttribute('data-small');
  await page.evaluate((place) => scrollTo(0, place), edge);
  await page.waitForTimeout(200);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(getBlock(page)).not.toHaveAttribute('data-small');
});

test('in a frame of another site the block is whole again at the top too', async ({ page, baseURL }) => {
  await page.setContent(`<iframe src="${baseURL}" style="width: 1200px; height: 600px"></iframe>`);
  const frame = await (await page.locator('iframe').elementHandle()).contentFrame();
  const block = frame.locator('.title-block');
  await expect(frame.locator('.project').first()).toBeVisible();
  await frame.evaluate(() => scrollTo(0, 2000));
  await expect(block).toHaveAttribute('data-small');
  // As with a mouse wheel: the block comes back bit by bit, not in one jump.
  const edge = await block.evaluate((element) => element.getBoundingClientRect().bottom + scrollY);
  for (let place = edge + 30; place > 0; place -= 20) {
    await frame.evaluate((top) => scrollTo(0, top), place);
    await page.waitForTimeout(50);
  }
  await frame.evaluate(() => scrollTo(0, 0));
  await expect(block).not.toHaveAttribute('data-small');
});

test('a press on the name goes to the top', async ({ page }) => {
  await openAt(page, SIZES[0][1], 2000);
  await getName(page).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(getBlock(page)).not.toHaveAttribute('data-small');
});

test('the name and each way to reach him are there once', async ({ page }) => {
  await openAt(page, SIZES[0][1], 2000);
  await expect(getBlock(page)).toHaveAttribute('data-small');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(getBlock(page).getByRole('link')).toHaveText(['Alp Işık', ...CONTACT, 'Photo album']);
});

for (const [name, viewport] of SIZES.slice(0, 2)) {
  test(`on a ${name} what has the focus is never under the bar`, async ({ page }) => {
    await openAt(page, viewport, 0);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.locator('footer a').focus();
    // Backwards, so each next one comes in from the top.
    for (let step = 0; step < 45; step++) {
      await page.keyboard.press('Shift+Tab');
      const covered = await page.evaluate(() => {
        const element = document.activeElement;
        if (element === document.body) return false; // past the first link nothing has the focus
        const block = document.querySelector('.title-block');
        const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        const isUnder = element.getBoundingClientRect().top < bar - 1;
        return (
          'small' in block.dataset &&
          isUnder &&
          !element.closest('.who, .contact, [data-in-bar] nav') &&
          element.outerHTML
        );
      });
      expect(covered).toBe(false);
    }
  });
}

test('the switch of looks can still be reached with the keyboard from the bar', async ({ page }) => {
  await openAt(page, SIZES[1][1], 2000);
  await page.locator('.contact a').last().focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Photo album' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Photo album' })).toBeInViewport({ ratio: 1 });
  await expect(getBlock(page)).not.toHaveAttribute('data-small');
});

test('on a phone the bar of an action stays under the bar with the name', async ({ page }) => {
  await openAt(page, SIZES[1][1], 0);
  const project = page.locator('#project-meanwhile');
  await project.getByRole('button', { name: 'Turn to the night side' }).click();
  await expect(project.locator('.count')).toHaveText('2 of 5', { timeout: 10_000 });
  await project.getByRole('button', { name: 'Next step' }).click();
  await expect(getBlock(page)).toHaveAttribute('data-small');
  await expect.poll(() => readTop(project.locator('.action'))).toBeGreaterThanOrEqual(52);
});

test('the box with the code lies over the bar', async ({ page }) => {
  await openAt(page, SIZES[0][1], 0);
  await page.locator('#project-chorelog').scrollIntoViewIfNeeded();
  await page.locator('#project-chorelog .has-code').last().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const isOver = await page
    .locator('.contact a')
    .last()
    .evaluate((link) => {
      const { x, y, width, height } = link.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2).closest('dialog') !== null;
    });
  expect(isOver).toBe(true);
});

test('a phone on its side gets no bar, and turned up again it has one', async ({ page }) => {
  await openAt(page, { width: 844, height: 390 }, 2000);
  await expect(page.locator('.contact')).not.toBeInViewport();
  await expect(getName(page)).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(getName(page)).toBeInViewport();
});

test('on paper the block is whole', async ({ page }) => {
  await openAt(page, SIZES[0][1], 2000);
  await expect(getBlock(page)).toHaveAttribute('data-small');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.contact')).toHaveCSS('position', 'static');
  await expect(page.locator('.photo')).toHaveCSS('position', 'static');
});

const PROJECTS = ['Meanwhile', 'ChoreLog', 'Pull the Lever', 'Chef Sloth'];
const WIDE = [
  ['small laptop', { width: 1280, height: 720 }],
  ['desktop', { width: 1440, height: 900 }],
  ['tall screen', { width: 2560, height: 1440 }],
];
const getNames = (page) => page.getByRole('navigation', { name: 'Projects' }).getByRole('link');
const getMarked = (page) => page.locator('.project-names [aria-current]');
const readBox = (locator) => locator.evaluate((element) => element.getBoundingClientRect().toJSON());
const scrollToTop = (page, id) =>
  page.evaluate((id) => scrollBy(0, document.getElementById(id).getBoundingClientRect().top - 60), id);

for (const [size, viewport] of WIDE) {
  test(`on a ${size} the names of the projects come into the bar and leave it again`, async ({ page }) => {
    await openAt(page, viewport, 0);
    const list = page.locator('#projects');
    const readPlace = () => list.evaluate((element) => element.getBoundingClientRect().top + scrollY);
    const place = await readPlace();
    const before = await readBox(getNames(page).first());
    await scrollToTop(page, 'project-chorelog');

    await expect(getNames(page)).toHaveText(PROJECTS);
    await expect.poll(async () => (await readBox(getNames(page).first())).top).toBeLessThan(56);
    let end = (await readBox(getName(page))).right;
    for (const link of [...(await getNames(page).all()), getContact(page).first()]) {
      const { left, right, top, bottom, height } = await readBox(link);
      expect(left).toBeGreaterThan(end);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(bottom).toBeLessThanOrEqual(56);
      expect(height).toBeGreaterThanOrEqual(44);
      end = right;
    }
    expect(await readPlace()).toBeCloseTo(place, 0);

    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(() => readBox(getNames(page).first())).toEqual(before);
    expect(await readPlace()).toBeCloseTo(place, 0);
  });

  test(`on a ${size} a press on a name in the bar lands on that project and marks it`, async ({ page }) => {
    await openAt(page, viewport, 0);
    await scrollToTop(page, 'project-pull-the-lever');
    for (const name of [...PROJECTS].reverse()) {
      await getNames(page).filter({ hasText: name }).click();
      await expect(getMarked(page)).toHaveText([name]);
      const heading = page.getByRole('heading', { level: 3, name, exact: true });
      await expect.poll(() => readTop(heading)).toBeGreaterThanOrEqual(56);
      expect(await readTop(heading)).toBeLessThan(120);
      expect((await readBox(getNames(page).first())).top).toBeLessThan(56); // still in the bar
      expect(new URL(page.url()).hash).toBe(`#project-${name.toLowerCase().replaceAll(' ', '-')}`);
    }
  });

  test(`on a ${size} the mark follows the scroll and moves no name`, async ({ page }) => {
    await openAt(page, viewport, 0);
    await expect(getMarked(page)).toHaveCount(0);
    const places = new Set();
    const seen = [];
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let place = 0; place <= end + 200; place += 200) {
      await page.evaluate((top) => scrollTo(0, top), place);
      await page.waitForTimeout(40);
      const inBar = await page.locator('[data-in-bar]').count();
      const marked = (await getMarked(page).allTextContents()).join();
      if (marked !== seen.at(-1)) seen.push(marked);
      if (inBar) places.add(JSON.stringify(await readBox(getNames(page).last())));
    }
    expect(seen).toEqual(['', ...PROJECTS, '']);
    expect(places.size).toBe(1);
  });
}

for (const [size, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['tablet', { width: 1100, height: 800 }],
  ['low window', { width: 1440, height: 480 }],
]) {
  test(`on a ${size} the names stay over the first project`, async ({ page }) => {
    await openAt(page, viewport, 0);
    await scrollToTop(page, 'project-chorelog');
    await expect(getMarked(page)).toHaveText(['ChoreLog']);
    await expect(getNames(page).first()).not.toBeInViewport();
  });
}

test('a jump from the top brings the names right next to the name', async ({ page }) => {
  // Which part of the bar hears of the jump first differs from load to load.
  for (let load = 0; load < 12; load++) {
    await openAt(page, WIDE[0][1], 0);
    await getNames(page).last().click();
    await expect(page.locator('[data-in-bar]')).toHaveCount(1);
    const { right } = await readBox(getName(page));
    expect((await readBox(getNames(page).first())).left - right).toBeLessThan(50);
  }
});

test('a smaller window sends the names out of the bar, and a reload brings them back', async ({ page }) => {
  await openAt(page, WIDE[1][1], 0);
  await scrollToTop(page, 'project-chorelog');
  await expect(getNames(page).first()).toBeInViewport();
  await page.setViewportSize({ width: 1000, height: 900 });
  await expect(getNames(page).first()).not.toBeInViewport();
  await page.setViewportSize(WIDE[1][1]);
  await scrollToTop(page, 'project-chorelog');
  await expect(getNames(page).first()).toBeInViewport();
  await page.reload();
  await expect(getNames(page).first()).toBeInViewport();
  await expect(getMarked(page)).toHaveCount(1);
});

test('the photo album has no bar', async ({ page }) => {
  await page.goto('/album/');
  await expect(page.locator('.title-block')).toHaveCount(0);
});
