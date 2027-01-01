// The details of the black print: one hard thing of each project, drawn from the rules of the real app, to play with.
import { expect, test } from '@playwright/test';
import { ROUTES } from '../site/black-print/js/details/tram-way.js';

test.use({ viewport: { width: 1600, height: 900 } });

async function openDetail(page, id) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/#project-${id}`);
  const detail = page.locator(`#project-${id} .detail`);
  await detail.scrollIntoViewIfNeeded();
  return { detail, problems };
}

// Puts a range slider at a value, as a hand does.
async function drag(page, slider, value) {
  const { x, y, width, height } = await slider.boundingBox();
  const at = (share) => [x + 8 + share * (width - 16), y + height / 2];
  const max = Number(await slider.getAttribute('max'));
  await page.mouse.move(...at(Number(await slider.inputValue()) / max));
  await page.mouse.down();
  await page.mouse.move(...at(value / max), { steps: 8 });
  await page.mouse.up();
}

const picture = (canvas) => canvas.evaluate((element) => element.toDataURL());

test.describe('the globe', () => {
  // The shortest day: the sun gets 90 - 59.91 - 23.44 = 6.65 degrees high in Oslo, at about 12:15.
  test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2026-12-21T11:15:00Z')));

  // The times of the sun in Oslo are those of timeanddate.com, give or take a minute.
  for (const { name, now, clock, says } of [
    {
      name: 'a winter night',
      now: '2026-12-21T00:30:00Z',
      clock: '01:30',
      says: /^Night in Oslo\. The sun comes up at 09:1[789]\.$/,
    },
    {
      name: 'a winter day',
      now: '2026-12-21T11:15:00Z',
      clock: '12:15',
      says: /^Day in Oslo\. The sun goes down at 15:1[123]\.$/,
    },
    {
      name: 'a winter evening',
      now: '2026-12-21T19:00:00Z',
      clock: '20:00',
      says: /^Night in Oslo\. The sun comes up at 09:1[789]\.$/,
    },
    {
      name: 'a summer day',
      now: '2026-06-21T10:00:00Z',
      clock: '12:00',
      says: /^Day in Oslo\. The sun goes down at 22:4[345]\.$/,
    },
  ]) {
    test(`says whether it is day in Oslo, and until when: ${name}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(now));
      const { detail, problems } = await openDetail(page, 'meanwhile');
      await expect(detail.locator('.clock')).toHaveText(clock);
      await expect(detail.locator('.says')).toHaveText(says);
      expect(problems).toEqual([]);
    });
  }

  for (const { name, now, says } of [
    { name: 'winter', now: '2026-12-21T11:15:00Z', says: 'Night in Tromsø. The sun stays down all day.' },
    { name: 'summer', now: '2026-06-21T22:00:00Z', says: 'Day in Tromsø. The sun stays up all night.' },
  ]) {
    test(`a city with no sunrise on that day: ${name}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(now));
      const { detail } = await openDetail(page, 'meanwhile');
      await detail.getByRole('button', { name: 'Tromsø' }).click();
      await expect(detail.locator('.says')).toHaveText(says);
      await expect(detail.locator('.rise')).toBeHidden();
      await expect(detail.locator('.set')).toBeHidden();
    });
  }

  for (const hour of [0, 3, 6, 9, 12, 15, 18, 21]) {
    test(`both day and night are in the first picture, at ${hour}:30 UTC`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 21, hour, 30)));
      const { detail } = await openDetail(page, 'meanwhile');
      // How much of the ball has the color of daylight.
      const getDaylight = () =>
        detail.locator('canvas').evaluate((ball) => {
          const { data } = ball.getContext('2d').getImageData(0, 0, ball.width, ball.height);
          let day = 0;
          for (let at = 0; at < data.length; at += 4) day += data[at] === 0x43 && data[at + 1] === 0x4a;
          return day / (Math.PI * (Math.min(ball.width, ball.height) / 2) ** 2);
        });
      await expect.poll(getDaylight).toBeGreaterThan(0.15);
      expect(await getDaylight()).toBeLessThan(0.75);
    });
  }

  test.describe('"Play one day"', () => {
    const play = (detail) => detail.getByRole('button', { name: 'Play one day' });
    const stop = (detail) => detail.getByRole('button', { name: 'Stop' });

    test('runs through 24 hours, and ends at now', async ({ page }) => {
      const { detail, problems } = await openDetail(page, 'meanwhile');
      const clock = detail.locator('.clock');
      const { height } = await detail.boundingBox();
      await play(detail).click();
      await expect(clock).toHaveText(/^2[0-3]:/);
      await expect(detail.locator('.says')).toHaveText(/^Night in Oslo/);
      await expect(clock).toHaveText(/^0[0-8]:/);
      await expect(play(detail)).toBeVisible({ timeout: 8000 });
      await expect(clock).toHaveText('12:15');
      await expect(detail.getByRole('button', { name: 'Back to now' })).toBeHidden();
      expect((await detail.boundingBox()).height).toBe(height);
      expect(problems).toEqual([]);
    });

    test('a second press stops it there, and "Back to now" ends that', async ({ page }) => {
      const { detail } = await openDetail(page, 'meanwhile');
      const clock = detail.locator('.clock');
      await play(detail).click();
      await expect(clock).toHaveText(/^1[5-9]:/);
      await stop(detail).click();
      const stopped = await clock.textContent();
      await page.waitForTimeout(200);
      await expect(clock).toHaveText(stopped);
      await detail.getByRole('button', { name: 'Back to now' }).click();
      await expect(clock).toHaveText('12:15');
      await expect(play(detail)).toBeFocused();
    });

    for (const [name, takeOver] of [
      ['the ruler', (detail) => detail.getByRole('slider').press('ArrowRight')],
      ['the globe', (detail) => detail.locator('canvas').click({ position: { x: 300, y: 430 } })],
      ['a city', (detail) => detail.getByRole('button', { name: 'Tokyo' }).click()],
    ]) {
      test(`a hand on ${name} takes over`, async ({ page }) => {
        const { detail } = await openDetail(page, 'meanwhile');
        await play(detail).click();
        await expect(stop(detail)).toBeVisible();
        await takeOver(detail);
        await expect(play(detail)).toBeVisible({ timeout: 1000 });
      });
    }

    test('out of view it ends, and with less motion it goes in steps', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { detail } = await openDetail(page, 'meanwhile');
      const clock = detail.locator('.clock');
      await play(detail).click();
      await expect(clock).toHaveText('15:15');
      await expect(clock).toHaveText('18:15');
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await expect(clock).toHaveText('12:15', { timeout: 1000 });
    });
  });

  test('a page in a frame that hides and shows again has no error, and its globe is back', async ({ page }) => {
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await page.goto('/');
    await page.evaluate(() => {
      document.body.innerHTML =
        '<iframe src="/?framed#project-meanwhile" style="width: 1500px; height: 800px"></iframe>';
    });
    const canvas = page.frameLocator('iframe').locator('#project-meanwhile .detail canvas').first();
    await canvas.scrollIntoViewIfNeeded();
    const isPainted = () =>
      canvas.evaluate((ball) => {
        const { data } = ball.getContext('2d').getImageData(0, 0, ball.width, ball.height);
        return data.some((value) => value > 0);
      });
    await expect.poll(isPainted).toBe(true);
    const setDisplay = (value) => page.locator('iframe').evaluate((frame, to) => (frame.style.display = to), value);
    await setDisplay('none');
    await page.waitForTimeout(300);
    await setDisplay('block');
    await expect.poll(isPainted).toBe(true);
    expect(problems).toEqual([]);
  });

  test('another city shows its own clock at the same moment', async ({ page }) => {
    const { detail } = await openDetail(page, 'meanwhile');
    const sydney = detail.getByRole('button', { name: 'Sydney' });
    await sydney.click();
    await expect(sydney).toHaveAttribute('aria-pressed', 'true');
    await expect(detail.locator('.clock')).toHaveText('22:15');
    await expect(detail.locator('.says')).toContainText('Night in Sydney. The sun comes up at 05:4');
  });

  test('the ruler moves the hour, and "Back to now" brings it back', async ({ page }) => {
    const { detail } = await openDetail(page, 'meanwhile');
    const slider = detail.getByRole('slider', { name: 'The hour of the day' });
    await drag(page, slider, 0);
    await expect(detail.locator('.clock')).toHaveText('00:00');
    await expect(slider).toHaveAttribute('aria-valuetext', /^00:00\. Night in Oslo\. The sun comes up at 09:1\d\.$/);
    await detail.getByRole('button', { name: 'Back to now' }).click();
    await expect(detail.locator('.clock')).toHaveText('12:15');
  });

  test('a drag over the end of the day goes on at its start, as often as you like, and back', async ({ page }) => {
    // At noon, one day is as long as the line of the ruler.
    await page.clock.setFixedTime(new Date('2026-12-21T11:00:00Z'));
    const { detail } = await openDetail(page, 'meanwhile');
    const slider = detail.getByRole('slider', { name: 'The hour of the day' });
    const clock = detail.locator('.clock');
    await expect(clock).toHaveText('12:00');
    const { x, y, width } = await detail.locator('.scale').boundingBox();
    const moveTo = (hour) => page.mouse.move(x + (hour / 24) * width, y + 22, { steps: 12 });
    await page.mouse.move(x + width / 2, y + 22);
    await page.mouse.down();
    for (const [hour, text] of [
      [23, '23:00'],
      [25, '01:00'],
      [27, '03:00'],
      [23, '23:00'],
      [-1, '23:00'],
      [-14, '10:00'],
      [-26, '22:00'],
      [6, '06:00'],
    ]) {
      await moveTo(hour);
      await expect(clock).toHaveText(text);
      expect(Math.round(Number(await slider.inputValue()) * 60), text).toBe(Number(text.slice(0, 2)) * 60);
    }
    await page.mouse.up();
    await moveTo(9);
    await expect(clock).toHaveText('06:00');
  });

  test('both ends of the day are the same moment, and an arrow key goes on past them', async ({ page }) => {
    const { detail } = await openDetail(page, 'meanwhile');
    const slider = detail.getByRole('slider', { name: 'The hour of the day' });
    const clock = detail.locator('.clock');
    await slider.press('End');
    await expect(slider).toHaveValue('24');
    await expect(clock).toHaveText('00:00');
    const sun = detail.locator('.graph .ring').last();
    const { width } = await detail.locator('.graph').boundingBox();
    await expect.poll(async () => Math.round(await sun.getAttribute('cx'))).toBe(Math.round(width));
    const heightAtTheEnd = await sun.getAttribute('cy');
    await slider.press('ArrowRight');
    await expect(clock).toHaveText(/^00:[1-5]\d$/);
    await slider.press('Home');
    await expect(slider).toHaveValue('0');
    await expect(clock).toHaveText('00:00');
    await expect(sun).toHaveAttribute('cx', '0');
    await expect(sun).toHaveAttribute('cy', heightAtTheEnd);
    await slider.press('ArrowLeft');
    await expect(clock).toHaveText(/^23:[0-5]\d$/);
  });

  test('a finger drags the hour over the end too', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const { detail } = await openDetail(page, 'meanwhile');
    await detail.locator('.scale').scrollIntoViewIfNeeded();
    const slider = detail.getByRole('slider', { name: 'The hour of the day' });
    await slider.press('End');
    const { x, y, width } = await detail.locator('.scale').boundingBox();
    const fingers = await context.newCDPSession(page);
    const touch = (type, hour) =>
      fingers.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: hour === undefined ? [] : [{ x: x + (hour / 24) * width, y: y + 22 }],
      });
    await touch('touchStart', 24);
    for (const hour of [23, 22, 23, 24, 25]) await touch('touchMove', hour);
    await expect(detail.locator('.clock')).toHaveText('01:00');
    await touch('touchEnd');
    await expect(detail.locator('.clock')).toHaveText('01:00');
    await context.close();
  });

  // After noon the view stands 60 degrees east of Oslo, at 24.91 north and 70.75 east. Istanbul, at 41.01 north and 28.95
  // east, is here:
  const findIstanbul = async (canvas) => {
    const { x, y, width, height } = await canvas.boundingBox();
    const radius = Math.min(width, height) / 2 - 2;
    return [x + width / 2 - 0.503 * radius, y + height / 2 - 0.358 * radius];
  };

  test('a city on the globe shows under the mouse that it can be pressed', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
    const { detail } = await openDetail(page, 'meanwhile');
    const canvas = detail.locator('canvas');
    const [x, y] = await findIstanbul(canvas);
    await page.mouse.move(x + 200, y + 200);
    await expect(canvas).toHaveCSS('cursor', 'grab');
    await page.mouse.move(x, y);
    await expect(canvas).toHaveCSS('cursor', 'pointer');
    await page.waitForTimeout(200);
    const named = await picture(canvas);
    await page.mouse.move(x + 200, y + 200);
    await expect(canvas).toHaveCSS('cursor', 'grab');
    // Its name is gone. Only whether it changed: a whole picture in the report helps nobody.
    await expect.poll(async () => (await picture(canvas)) === named).toBe(false);
  });

  test('a finger picks a city on the globe, also 20 px beside its dot, and a finger to the side turns it', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'meanwhile');
    const canvas = detail.locator('canvas');
    await canvas.evaluate((ball) => ball.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const [x, y] = await findIstanbul(canvas);
    await page.touchscreen.tap(x + 14, y + 14);
    await expect(detail.getByRole('button', { name: 'Istanbul' })).toHaveAttribute('aria-pressed', 'true');

    await page.waitForTimeout(200);
    const before = await picture(canvas);
    const fingers = await context.newCDPSession(page);
    const touch = (type, ...touchPoints) => fingers.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', { x, y });
    for (const far of [20, 40, 60, 80]) await touch('touchMove', { x: x + far, y });
    await touch('touchEnd');
    await expect.poll(() => picture(canvas)).not.toBe(before);
    await context.close();
  });

  for (const [width, height] of [
    [390, 844],
    [360, 740],
  ]) {
    test(`the globe, the cities, the time and the button are in one view on a phone of ${width} x ${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      const { detail } = await openDetail(page, 'meanwhile');
      const bar = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop));
      const from = await detail.locator(width === 390 ? '.detail-head' : 'canvas').boundingBox();
      const ruler = await detail.locator('.detail-ruler').boundingBox();
      expect(ruler.y + ruler.height - from.y).toBeLessThan(height - bar);
      const cities = await detail.locator('.cities').boundingBox();
      const clock = await detail.locator('.clock').boundingBox();
      expect(cities.y + cities.height).toBeLessThanOrEqual(clock.y);
      for (const button of await detail.locator('.cities button').all()) {
        const box = await button.boundingBox();
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test('a drag turns it, and a click on a point picks that city', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00Z'));
    const { detail } = await openDetail(page, 'meanwhile');
    const canvas = detail.locator('canvas');
    const { x, y, width, height } = await canvas.boundingBox();
    const middle = [x + width / 2, y + height / 2];
    await page.mouse.click(...(await findIstanbul(canvas)));
    await expect(detail.getByRole('button', { name: 'Istanbul' })).toHaveAttribute('aria-pressed', 'true');

    await expect.poll(async () => (await picture(canvas)) === (await picture(canvas))).toBe(true);
    const before = await picture(canvas);
    await page.mouse.move(...middle);
    await page.mouse.down();
    await page.mouse.move(middle[0] + 120, middle[1] + 30, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => picture(canvas)).not.toBe(before);
    await expect(detail.getByRole('button', { name: 'Istanbul' })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('the double log', () => {
  const press = (detail, name) => detail.getByRole('button', { name, exact: true }).click();
  const isReady = (detail, name) => expect(detail.getByRole('button', { name, exact: true })).toBeVisible();

  async function expectStory(detail, { sent, counted, cards }) {
    await expect(detail.locator('.tally')).toHaveText([`Sent${sent}`, `Counted${counted}`]);
    await expect(detail.locator('.server .chore-card')).toHaveCount(cards);
  }

  async function playToTheEnd(detail, first) {
    await press(detail, first);
    await isReady(detail, 'Try again');
    await expectStory(detail, { sent: 1, counted: 1, cards: 1 });
    await expect(detail.locator('.phone .says')).toHaveText('Not logged: no connection.');
    await expect(detail.locator('.server .says')).toHaveText('Saved. Your phone does not know.');
    await expect(detail.getByRole('status')).toContainText('The answer gets lost');

    await press(detail, 'Try again');
    await isReady(detail, 'Play again');
    await expectStory(detail, { sent: 2, counted: 1, cards: 1 });
    await expect(detail.locator('.server .says')).toHaveText('Already have it');
    await expect(detail.locator('.phone .says')).toHaveText('+3 pts');
    await expect(detail.getByRole('status')).toContainText('Sent 2, counted 1');
  }

  test('one press and one more: the chore is sent twice and counted once', async ({ page }) => {
    const { detail, problems } = await openDetail(page, 'chorelog');
    const { height } = await detail.boundingBox();
    await expect(detail.getByRole('button')).toHaveCount(1);
    await expectStory(detail, { sent: 0, counted: 0, cards: 0 });
    await playToTheEnd(detail, 'Log a chore');
    // Nothing jumps.
    expect((await detail.boundingBox()).height).toBe(height);
    expect(problems).toEqual([]);
  });

  test('playing again starts from zero, and with less motion nothing flies', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail, problems } = await openDetail(page, 'chorelog');
    await page.evaluate(() => {
      window.moves = 0;
      const { animate } = Element.prototype;
      Element.prototype.animate = function count(...settings) {
        window.moves += 1;
        return animate.apply(this, settings);
      };
    });
    await playToTheEnd(detail, 'Log a chore');
    await playToTheEnd(detail, 'Play again');
    expect(await page.evaluate(() => window.moves)).toBe(0);
    expect(problems).toEqual([]);
  });

  test('the button that sends stays easy to read under the mouse', async ({ page }) => {
    const { detail } = await openDetail(page, 'chorelog');
    const button = detail.getByRole('button');
    for (const name of ['Log a chore', 'Try again']) {
      await isReady(detail, name);
      await button.click(); // the mouse stays on it
      await expect(button).toHaveText('Sending…');
      await expect(button).toHaveCSS('color', 'rgb(238, 242, 244)');
      await expect(button).toHaveCSS('background-color', 'rgb(20, 24, 28)');
    }
  });

  test('two fast presses send one chore', async ({ page }) => {
    const { detail } = await openDetail(page, 'chorelog');
    await detail.getByRole('button').dblclick();
    await isReady(detail, 'Try again');
    await expectStory(detail, { sent: 1, counted: 1, cards: 1 });
    await detail.getByRole('button').dblclick();
    await isReady(detail, 'Play again');
    await expectStory(detail, { sent: 2, counted: 1, cards: 1 });
  });

  for (const [width, height] of [
    [390, 844],
    [360, 740],
    [320, 640],
  ]) {
    test(`the whole story is in one view on a phone of ${width} x ${height}, and nothing in it moves`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { detail } = await openDetail(page, 'chorelog');
      await page.evaluate(() => document.fonts.ready);
      const measure = () =>
        detail.evaluate((element) => {
          const { top } = element.getBoundingClientRect();
          const parts = element.querySelectorAll('.device, .slot, .count, .count b, .button, .detail-note');
          return [...parts].map((part) => Math.round(part.getBoundingClientRect().top - top));
        });
      const before = await measure();
      const bar = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop));
      expect((await detail.locator('.detail-paper').boundingBox()).height).toBeLessThan(height - bar);

      await press(detail, 'Log a chore');
      await isReady(detail, 'Try again');
      expect(await measure()).toEqual(before);
      await press(detail, 'Try again');
      // The longest answer passes next to the words of the signal, not over them.
      const answer = detail.locator('.answer');
      await expect(answer).toBeVisible();
      const [label, words] = await Promise.all([answer, detail.locator('.signal')].map((one) => one.boundingBox()));
      expect(label.x + label.width).toBeLessThan(words.x);
      await isReady(detail, 'Play again');
      expect(await measure()).toEqual(before);
    });
  }
});

test.describe('with large text on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the card of the chore holds its words, and nothing moves when it comes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'chorelog');
    await page.addStyleTag({ content: 'html { font-size: 130% }' });
    const { height } = await detail.boundingBox();
    await detail.getByRole('button', { name: 'Log a chore' }).click();
    const card = detail.locator('.server .chore-card');
    await expect(card).toBeVisible();
    expect(await card.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
    expect((await detail.boundingBox()).height).toBe(height);
  });
});

test.describe('a finger that scrolls the page over a ruler', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  async function scrollFrom(page, element, share) {
    await element.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    const { x, y, width, height } = await element.boundingBox();
    const start = await page.evaluate(() => scrollY);
    const hand = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => hand.send('Input.dispatchTouchEvent', { type, touchPoints });
    const at = (up) => ({ x: x + share * width, y: y + height / 2 - up });
    await touch('touchStart', at(0));
    for (const up of [20, 60, 100, 140]) await touch('touchMove', at(up));
    await touch('touchEnd');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(start + 50);
  }

  test('leaves the hour of the globe, and it is still now', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T11:15:00Z'));
    const { detail } = await openDetail(page, 'meanwhile');
    await scrollFrom(page, detail.getByRole('slider'), 0.1);
    await expect(detail.locator('.clock')).toHaveText('12:15');
    await expect(detail.getByRole('button', { name: 'Back to now' })).toBeHidden();
  });

  test('leaves how many people eat', async ({ page }) => {
    const { detail } = await openDetail(page, 'chef-sloth');
    await scrollFrom(page, detail.getByRole('slider'), 0.8);
    await expect(detail.getByRole('slider')).toHaveValue('4');
    await expect(detail.locator('.people p')).toHaveText('American pancakes for 4 people');
  });
});

test.describe('the drive of the tram', () => {
  const getSlider = (detail) => detail.getByRole('slider', { name: 'The place of the tram' });
  const getAnswer = (detail, name) => detail.getByRole('button', { name });
  const countAhead = (detail) => detail.locator('.outline[data-planned]:not([data-passed])').count();
  // From the pull to the stop it takes more than 4 seconds.
  const waitForStop = (detail) =>
    expect(detail.getByRole('button', { name: 'Rewind' })).toBeVisible({ timeout: 10_000 });

  test('the speed is the one of the game', () => {
    for (const { length, seconds, getDistanceAt, getSecondsAt } of Object.values(ROUTES)) {
      // 1800 faster in a second, up to 900: 900 * t * t while it speeds up, and then 900 in a second.
      expect([0, 0.25, 0.5, 1].map(getDistanceAt)).toEqual([0, 56.25, 225, 675]);
      expect(getDistanceAt(seconds)).toBe(length);
      for (const now of [0.1, 0.5, 1.2, seconds - 0.1]) {
        expect(getSecondsAt(getDistanceAt(now))).toBeCloseTo(now, 6);
      }
    }
  });

  const getTakenRails = (detail) =>
    detail.locator('.rails').evaluateAll((rails) => rails.map((rail) => rail.hasAttribute('data-taken')));
  const getLeverTurn = (detail) =>
    detail.locator('.arm > g').evaluate((arm) => Number(arm.getAttribute('transform').match(/-?[\d.]+/)[0]));

  // How many people on each track are still tied to it: who is hit lies turned.
  const countTied = (detail) =>
    detail.locator('.tied-person').evaluateAll((people) => {
      const isTied = people.map((person) => person.getAttribute('transform').includes('rotate(0.0)'));
      return [isTied.slice(0, 5), isTied.slice(5)].map((track) => track.filter(Boolean).length);
    });

  for (const { answer, tied, says } of [
    { answer: 'Leave it kills 5 people', tied: [0, 1], says: 'Five people are gone. The lever is fine.' },
    { answer: 'Pull it kills 1 person', tied: [5, 0], says: 'One person is gone. Five go home.' },
  ]) {
    test(`"${answer}": the whole plan, then the drive through it, and "Rewind" brings all back`, async ({ page }) => {
      const { detail, problems } = await openDetail(page, 'pull-the-lever');
      const { height } = await detail.boundingBox();
      const status = detail.getByRole('status');
      const [lever, rails] = [await getLeverTurn(detail), await getTakenRails(detail)];
      expect(await countAhead(detail)).toBe(0);
      expect(await countTied(detail)).toEqual([5, 1]);
      await expect(getSlider(detail)).toBeDisabled();
      await getAnswer(detail, answer).click();
      await detail.evaluate(async (element) => {
        const isWholePlan = () =>
          element.querySelectorAll('.outline[data-planned]:not([data-passed])').length === 9 &&
          element.querySelector('input').value === '0';
        while (!isWholePlan()) await new Promise(requestAnimationFrame);
      });
      await expect(status).toHaveText(''); // the answers still stand there
      await waitForStop(detail);
      expect(await countAhead(detail)).toBe(0);
      await expect(getSlider(detail)).toHaveValue('100');
      await expect(detail.getByText('Drag the tram', { exact: true })).toBeVisible();
      await expect(status).toHaveText(says);
      expect(await countTied(detail)).toEqual(tied);
      // The plan was right: the last outline lies exactly around the tram.
      const paths = await detail
        .locator('.scene')
        .evaluate((scene) =>
          ['[data-planned]', '.tram-focus'].map((one) => scene.querySelector(`path${one}`).getAttribute('d')),
        );
      expect(paths[0]).toBe(paths[1]);
      expect((await detail.boundingBox()).height).toBe(height);

      await detail.getByRole('button', { name: 'Rewind' }).click();
      await expect(getAnswer(detail, 'Leave it')).toBeVisible();
      await expect(getAnswer(detail, 'Leave it')).toHaveAttribute('aria-disabled', 'false');
      await expect(status).toHaveText('');
      expect(await countTied(detail)).toEqual([5, 1]);
      expect(await getLeverTurn(detail)).toBe(lever);
      expect(await getTakenRails(detail)).toEqual(rails);
      await expect(getSlider(detail)).toHaveValue('0');
      await expect(getSlider(detail)).toBeDisabled();
      await expect(detail.locator('.outline[data-planned]')).toHaveCount(0);
      await expect(detail.locator('.scene')).toHaveAttribute('viewBox', '236.0 150 1350 400');
      expect((await detail.boundingBox()).height).toBe(height);
      expect(problems).toEqual([]);
    });
  }

  for (const width of [320, 390, 1440]) {
    test(`the lever, both answers, the tram and all six people are in the first picture, and nothing moves, at ${width} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      const { detail } = await openDetail(page, 'pull-the-lever');
      await detail.evaluate((element) => element.scrollIntoView({ block: 'end', behavior: 'instant' }));
      for (const part of ['.painted-lever .touch', '.tram-view >> nth=0', '.pick >> nth=0', '.pick >> nth=1'])
        await expect(detail.locator(part), part).toBeInViewport({ ratio: 0.9 });
      // The paintings of the people are one file, so the box of one person is too large to measure.
      const rooms = await detail.locator('.tied-person').evaluateAll((people) =>
        people.map((person) => {
          const halfPerson = 29;
          const { right } = person.ownerSVGElement.getBoundingClientRect();
          return right - new DOMPoint(halfPerson, 0).matrixTransform(person.getScreenCTM()).x;
        }),
      );
      expect(rooms).toHaveLength(6);
      expect(Math.min(...rooms)).toBeGreaterThan(0);
      // After the drive nothing under it moves.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { height } = await detail.boundingBox();
      for (const name of ['Leave it', 'Pull it']) {
        await getAnswer(detail, name).click();
        expect((await detail.boundingBox()).height).toBe(height);
        await detail.getByRole('button', { name: 'Rewind' }).click();
      }
    });
  }

  test('the keys go from the answer to "Rewind" and back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'pull-the-lever');
    await getAnswer(detail, 'Leave it').press('Enter');
    await expect(detail.getByRole('button', { name: 'Rewind' })).toBeFocused();
    await expect(detail.getByRole('status')).toHaveText('Five people are gone. The lever is fine.');
    await page.keyboard.press('Enter');
    await expect(getAnswer(detail, 'Leave it')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(detail.getByRole('status')).toHaveText('One person is gone. Five go home.');
  });

  test('who drags the tram back sees the people stand up', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'pull-the-lever');
    await getAnswer(detail, 'Leave it').click();
    expect(await countTied(detail)).toEqual([0, 1]);
    await getSlider(detail).fill('10');
    expect(await countTied(detail)).toEqual([5, 1]);
    await expect(detail.getByRole('status')).toHaveText('');
  });

  test('more presses on both answers while it drives change nothing', async ({ page }) => {
    const { detail } = await openDetail(page, 'pull-the-lever');
    for (let press = 0; press < 5; press += 1) {
      await getAnswer(detail, 'Pull it').click({ force: true });
      await getAnswer(detail, 'Leave it').click({ force: true });
    }
    await expect.poll(() => countAhead(detail)).toBe(9);
    await waitForStop(detail);
    await expect(getSlider(detail)).toHaveValue('100');
    await expect(detail.getByRole('status')).toHaveText('One person is gone. Five go home.');
  });

  // Takes the knob of the lever, and moves it by this share of the width of its touch area.
  async function grabLever(page, detail, share) {
    const { x, y, width, height } = await detail.locator('.touch').boundingBox();
    await page.mouse.move(x + width * 0.75, y + height * 0.2);
    await page.mouse.down();
    await page.mouse.move(x + width * (0.75 + share), y + height * 0.2, { steps: 5 });
  }

  for (const width of [320, 1600]) {
    test(`the lever can be pulled over by hand on a screen of ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const { detail, problems } = await openDetail(page, 'pull-the-lever');
      const { width: wide, height: high } = await detail.locator('.touch').boundingBox();
      expect(Math.min(wide, high)).toBeGreaterThanOrEqual(44);
      const [atRest, straight] = [await getLeverTurn(detail), await getTakenRails(detail)];

      // Let go before the middle, it goes back, and nothing drives.
      await grabLever(page, detail, -0.15);
      expect(await getLeverTurn(detail)).toBeLessThan(atRest);
      expect(await getTakenRails(detail)).toEqual(straight);
      await page.mouse.up();
      await expect.poll(() => getLeverTurn(detail)).toBe(atRest);
      await expect(detail.locator('.view')).toHaveAttribute('data-phase', 'rest');
      expect(await countAhead(detail)).toBe(0);

      // Past the middle the other track lights up, and let go there, the lever goes over and the tram drives.
      await grabLever(page, detail, -0.35);
      expect(await getTakenRails(detail)).not.toEqual(straight);
      await page.mouse.up();
      await expect.poll(() => countAhead(detail)).toBe(9);
      expect(await getLeverTurn(detail)).toBeLessThan(0);
      await waitForStop(detail);
      expect(problems).toEqual([]);
    });
  }

  test('a press on the painted lever pulls it, and after "Rewind" it stands as before', async ({ page }) => {
    const { detail } = await openDetail(page, 'pull-the-lever');
    const [atRest, straight] = [await getLeverTurn(detail), await getTakenRails(detail)];
    await detail.locator('.touch').click();
    await waitForStop(detail);
    expect(await getTakenRails(detail)).not.toEqual(straight);
    await detail.getByRole('button', { name: 'Rewind' }).press('Enter');
    await expect(getAnswer(detail, 'Pull it')).toBeVisible();
    expect(await getLeverTurn(detail)).toBe(atRest);
    expect(await getTakenRails(detail)).toEqual(straight);
  });

  test('the lever moves by itself only until the first answer, and never with less motion', async ({ page }) => {
    const { detail } = await openDetail(page, 'pull-the-lever');
    const countLeans = () => detail.locator('.arm').evaluate((arm) => arm.getAnimations().length);
    expect(await countLeans()).toBe(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await countLeans()).toBe(0);
    await getAnswer(detail, 'Pull it').click();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await countLeans()).toBe(0);
  });

  test('the front of the tram stays in the picture while the plan shows on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { detail } = await openDetail(page, 'pull-the-lever');
    await getAnswer(detail, 'Pull it').click();
    const seen = await detail.locator('.scene').evaluate(async (scene) => {
      const view = scene.parentElement;
      const rights = [];
      while (view.dataset.phase !== 'drive') {
        rights.push(scene.querySelector('.tram').getBoundingClientRect().right - scene.getBoundingClientRect().left);
        await new Promise(requestAnimationFrame);
      }
      return Math.min(...rights);
    });
    expect(seen).toBeGreaterThan(40);
  });

  for (const moment of ['plan', 'drive']) {
    test(`a ${moment} that the visitor scrolls away from is over when they come back`, async ({ page }) => {
      const { detail } = await openDetail(page, 'pull-the-lever');
      await getAnswer(detail, 'Pull it').click();
      if (moment === 'drive') await expect(getSlider(detail)).toBeEnabled();
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await waitForStop(detail);
      await expect(getSlider(detail)).toHaveValue('100');
    });
  }

  for (const width of [390, 1600]) {
    test(`the tram can be dragged on a screen of ${width} px, and the plan comes back`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { detail } = await openDetail(page, 'pull-the-lever');
      await getAnswer(detail, 'Pull it').click();
      const scene = await detail.locator('.scene').boundingBox();
      const [x, y] = [scene.x + scene.width * (width === 390 ? 0.7 : 0.82), scene.y + scene.height * 0.72];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - scene.width * 0.2, y, { steps: 5 });
      const value = Number(await getSlider(detail).inputValue());
      expect(value).toBeGreaterThan(30);
      expect(value).toBeLessThan(80);
      expect(await countAhead(detail)).toBeGreaterThan(1);
      await expect(detail.getByText('Drag the tram', { exact: true })).toBeHidden();
      // Past the end it stays at its stop.
      await page.mouse.move(x + 100, y, { steps: 5 });
      await expect(getSlider(detail)).toHaveValue('100');
      await page.mouse.up();
      await page.mouse.move(x - 100, y);
      await expect(getSlider(detail)).toHaveValue('100');
    });
  }

  test('the arrow keys move the tram', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'pull-the-lever');
    await getAnswer(detail, 'Pull it').click();
    const slider = getSlider(detail);
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuetext', '99% of the way');
    await expect(detail.locator('.tram-focus')).toBeVisible();
    await page.keyboard.press('Home');
    await expect(slider).toHaveAttribute('aria-valuetext', '0% of the way');
    expect(await countAhead(detail)).toBe(9);
  });

  // Where the wheels touch the rail in each painting, from its left top corner, in the units of the drawing.
  const WHEELS = [
    { back: [36, 172.5], front: [344, 172.5] },
    { back: [29, 167], front: [293, 201.5] },
    { back: [24, 165], front: [252.5, 226.5] },
    { back: [19.5, 165.5], front: [215, 256] },
  ];

  // How far each of these wheels is above the near rail (or below it), in the units of the drawing.
  const measureWheels = (detail) =>
    detail.locator('.scene').evaluate((scene, wheels) => {
      const toNumbers = (path) =>
        path
          .slice(1)
          .split('L')
          .map((point) => point.split(' ').map(Number));
      const rails = [...scene.querySelectorAll('.rails[data-taken] .near')].map((rail) =>
        toNumbers(rail.getAttribute('d')),
      );
      const getRailY = (x) => {
        const rail = rails.find((points) => points[0][0] <= x && x <= points.at(-1)[0]);
        const next = rail.findIndex((point) => point[0] > x);
        const [[x0, y0], [x1, y1]] = [rail[next - 1], rail[next]];
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      };
      const views = [...scene.querySelectorAll('.tram-view')];
      const shown = views.findIndex((view) => view.getAttribute('opacity') === '1.00');
      const images = [...views[shown].querySelectorAll('image')];
      const heights = [wheels[shown].back, wheels[shown].front].map((wheel, car) => {
        const toScene = scene.getScreenCTM().inverse().multiply(images[car].getScreenCTM());
        const { x, y } = new DOMPoint(...wheel).matrixTransform(toScene);
        return y - getRailY(x);
      });
      return { shown, heights };
    }, WHEELS);

  test('the wheels stand on the rail at the start, in the curve and at the end', async ({ page }) => {
    const { detail } = await openDetail(page, 'pull-the-lever');
    const slider = getSlider(detail);
    const views = [];
    const check = async () => {
      const { shown, heights } = await measureWheels(detail);
      const place = await slider.getAttribute('aria-valuetext');
      for (const height of heights) expect(Math.abs(height), place).toBeLessThan(1.5);
      views.push(shown);
    };
    await check();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await getAnswer(detail, 'Pull it').click();
    for (const percent of [0, 20, 30, 35, 40, 45, 55, 60, 70, 100]) {
      await slider.fill(String(percent));
      await check();
    }
    // In the curve it is turned, as far as the last painting shows it.
    expect(Math.max(...views)).toBe(3);
    expect([views[0], views.at(-1)]).toEqual([0, 0]);
  });

  test('the paintings of the tram and the people load only when the drawing comes near', async ({ page }) => {
    const paintings = [];
    page.on('response', (response) => {
      if (/\/drive-(tram|people)/.test(response.url())) paintings.push(response.status());
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(paintings).toEqual([]);
    await page.locator('#project-pull-the-lever .scene').scrollIntoViewIfNeeded();
    await expect.poll(() => paintings.length).toBeGreaterThanOrEqual(5);
    expect(paintings.every((status) => status === 200)).toBe(true);
  });

  test('with less motion the plan and the end are there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'pull-the-lever');
    await getAnswer(detail, 'Pull it').click();
    expect(await getSlider(detail).inputValue()).toBe('100');
    await expect(detail.locator('.outline[data-planned]')).toHaveCount(9);
    await detail.getByRole('button', { name: 'Rewind' }).click();
    await expect(detail.locator('.outline[data-planned]')).toHaveCount(0);
  });
});

test.describe('the servings', () => {
  const findSlider = (detail) => detail.getByRole('slider', { name: 'How many people eat' });
  const readFile = (detail) => detail.locator('.file-line code').allTextContents();
  const readList = (detail) => detail.locator('.amounts p').allTextContents();
  // For each amount: how many whole signs, and how many half ones.
  const readSigns = (detail) =>
    detail
      .locator('.signs')
      .evaluateAll((rows) =>
        rows.map((row) => ['whole', 'half'].map((full) => row.querySelectorAll(`[data-full="${full}"]`).length)),
      );
  const STEP = '.recipe-step p:last-child';

  // The answers are those of the app itself, for the same lines.
  for (const [people, list, step, signs] of [
    [2, ['100 g flour', '1 egg', '125 ml milk'], 'Whisk in 1 egg, 125 ml milk and the melted butter.', [1, 0]],
    [
      3,
      ['150 g flour', '1 1/2 eggs', '190 ml milk'],
      'Whisk in 1 1/2 eggs, 190 ml milk and the melted butter.',
      [1, 1],
    ],
    [8, ['400 g flour', '4 eggs', '500 ml milk'], 'Whisk in 4 eggs, 500 ml milk and the melted butter.', [4, 0]],
    [12, ['600 g flour', '6 eggs', '750 ml milk'], 'Whisk in 6 eggs, 750 ml milk and the melted butter.', [6, 0]],
  ]) {
    test(`${people} people change the list, its signs and the step, and never the file`, async ({ page }) => {
      const { detail, problems } = await openDetail(page, 'chef-sloth');
      const file = await readFile(detail);
      expect(file).toContain('- 2 egg(s)');
      await findSlider(detail).fill(String(people));
      await expect(detail.locator('.people p')).toHaveText(`American pancakes for ${people} people`);
      expect(await readList(detail)).toEqual(list);
      expect(await readSigns(detail)).toEqual([signs, signs, signs]);
      await expect(detail.locator(STEP)).toHaveText(step);
      expect(await readFile(detail)).toEqual(file);
      expect(problems).toEqual([]);
    });
  }

  test('the arrow keys change the people one by one, from 2 to 12, and say the amounts', async ({ page }) => {
    const { detail } = await openDetail(page, 'chef-sloth');
    const slider = findSlider(detail);
    await expect(slider).toHaveAttribute('aria-valuetext', '4 people: 200 g flour, 2 eggs, 250 ml milk');
    await slider.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuetext', /^5 people: 250 g flour, 2 1\/2 eggs/);
    await slider.press('Home');
    await expect(slider).toHaveAttribute('aria-valuetext', /^2 people/);
    await slider.press('End');
    await expect(slider).toHaveAttribute('aria-valuetext', /^12 people/);
  });

  test('the file is closed until the first mistake, and its button does not move', async ({ page }) => {
    const { detail } = await openDetail(page, 'chef-sloth');
    const button = detail.getByRole('button');
    const file = detail.locator('.recipe-file');
    await expect(file).toBeHidden();
    await expect(button).toHaveText('Make a mistake');
    const before = await button.boundingBox();
    for (const name of ['Fix the mistake', 'Make a mistake']) {
      await button.press('Enter');
      await expect(button).toHaveText(name);
      await expect(file).toBeVisible();
      expect(await button.boundingBox()).toEqual(before);
    }
  });

  // The number of eggs is the one of the app, and without the check the step would keep the 2 of the file.
  for (const [people, harm] of [
    [2, '2 eggs for 2 people, not 1.'],
    [3, '2 eggs for 3 people, not 1 1/2.'],
    [4, '2 eggs for 12 people, not 6.'], // for the 4 of the file, 2 is right
    [12, '2 eggs for 12 people, not 6.'],
  ]) {
    test(`the mistake says what would have gone wrong for ${people} people`, async ({ page }) => {
      const { detail } = await openDetail(page, 'chef-sloth');
      await detail.getByRole('button', { name: 'Make a mistake' }).click();
      await findSlider(detail).fill(String(people));
      await expect(detail.locator('.harm')).toHaveText(`Without this check: ${harm}`);
    });
  }

  test('a mistake in the file is caught with the words of the app, and the amounts stay', async ({ page }) => {
    const { detail } = await openDetail(page, 'chef-sloth');
    await findSlider(detail).fill('6');
    const file = await readFile(detail);
    const button = detail.getByRole('button');
    await expect(button).toHaveText('Make a mistake');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(detail.locator('.file-line.is-on')).toContainText('Whisk in 2 egg(s)');
    await expect(detail.getByText('Nothing wrong went online')).toBeVisible();
    await expect(detail.locator('.build-report code')).toHaveText(
      'recipes/american-pancakes.md:27 - "2 eggs" does not change with the servings. Write {2}, or write the number as a word when it must stay the same.',
    );
    await expect(detail.locator(STEP)).toContainText('Whisk in 3 eggs');

    await expect(button).toHaveText('Fix the mistake');
    await page.keyboard.press('Enter');
    await expect(detail.locator('.build-report code')).toBeHidden();
    expect(await readFile(detail)).toEqual(file);
  });

  for (const width of [320, 360, 390, 1000, 1366]) {
    test(`nothing jumps on a screen of ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const { detail } = await openDetail(page, 'chef-sloth');
      await page.evaluate(() => document.fonts.ready);
      const slider = findSlider(detail);
      const measure = () =>
        detail.evaluate((element) => {
          const { top } = element.getBoundingClientRect();
          const parts = [
            element,
            ...element.querySelectorAll('.detail-paper > *, .amounts p, .signs, .button, .quiet'),
          ];
          return parts.map((part) => Math.round(part.getBoundingClientRect().top - top)).concat(element.offsetHeight);
        });
      const button = detail.getByRole('button');
      await button.click();
      const before = await measure();
      for (let people = 2; people <= 12; people += 1) {
        await slider.fill(String(people));
        expect(await measure(), `${people} people`).toEqual(before);
      }
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await button.click();
      expect(await measure(), 'the mistake is fixed').toEqual(before);
    });
  }

  for (const width of [360, 390]) {
    test(`the people, the slider and all amounts are in one view on a phone of ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const { detail } = await openDetail(page, 'chef-sloth');
      const people = await detail.locator('.people').boundingBox();
      const amounts = await detail.locator('.amounts').boundingBox();
      // The bar with the name takes its part of the screen, and so does the browser.
      expect(amounts.y + amounts.height - people.y).toBeLessThan(600);
    });
  }
});

for (const width of [320, 390, 700, 1000]) {
  test(`no detail is wider than a screen of ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.locator('.detail')).toHaveCount(4);
    const wide = await page.locator('.detail').evaluateAll((details) =>
      details.flatMap((detail) => {
        const { left, right } = detail.getBoundingClientRect();
        return (
          [...detail.querySelectorAll('button, p, h4, h5, li, td, th, dd, .scale-words span, .graph span')]
            // What does not show has no box.
            .filter((one) => [...one.getClientRects()].some((box) => box.left < left - 1 || box.right > right + 1))
            .map((one) => one.textContent)
        );
      }),
    );
    expect(wide).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const width of [320, 390]) {
  test(`with text of twice the size the page never scrolls to the side on a screen of ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.locator('.detail')).toHaveCount(4);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
