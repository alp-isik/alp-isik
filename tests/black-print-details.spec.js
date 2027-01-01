// The details of the black print: one hard thing of each project, drawn from the rules of the real app, to play with.
import { expect, test } from '@playwright/test';
import { DRIVE_LENGTH, DRIVE_SECONDS, getDistanceAt, getSecondsAt } from '../site/black-print/js/details/tram-way.js';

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

  test('shows the hour and the height of the sun in Oslo, right now', async ({ page }) => {
    const { detail, problems } = await openDetail(page, 'meanwhile');
    await expect(detail.locator('.clock')).toHaveText('12:15');
    await expect(detail.locator('.height')).toHaveText(/^Sun 6\.[67]° above the horizon$/);
    expect(problems).toEqual([]);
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
    await expect(detail.locator('.height')).toContainText('below the horizon');
  });

  test('the ruler moves the hour, and "Back to now" brings it back', async ({ page }) => {
    const { detail } = await openDetail(page, 'meanwhile');
    const slider = detail.getByRole('slider', { name: 'The hour of the day' });
    await drag(page, slider, 0);
    await expect(detail.locator('.clock')).toHaveText('00:00');
    await expect(slider).toHaveAttribute('aria-valuetext', /^00:00 in Oslo, the sun is 5\d\.\d° below the horizon$/);
    await detail.getByRole('button', { name: 'Back to now' }).click();
    await expect(detail.locator('.clock')).toHaveText('12:15');
  });

  test('a drag over the end of the day goes on at its start, as often as you like, and back', async ({ page }) => {
    const { detail } = await openDetail(page, 'meanwhile');
    const slider = detail.getByRole('slider', { name: 'The hour of the day' });
    const clock = detail.locator('.clock');
    // At noon, one day is as long as the line of the ruler.
    await page.clock.setFixedTime(new Date('2026-12-21T11:00:00Z'));
    await detail.getByRole('button', { name: 'Back to now' }).click();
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
    const sunAtTheEnd = await detail.locator('.height').textContent();
    await slider.press('ArrowRight');
    await expect(clock).toHaveText(/^00:[1-5]\d$/);
    await slider.press('Home');
    await expect(slider).toHaveValue('0');
    await expect(clock).toHaveText('00:00');
    await expect(detail.locator('.height')).toHaveText(sunAtTheEnd);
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

  test('a drag turns it, and a click on a point picks that city', async ({ page }) => {
    const { detail } = await openDetail(page, 'meanwhile');
    const canvas = detail.locator('canvas');
    const { x, y, width, height } = await canvas.boundingBox();
    const radius = Math.min(width, height) / 2 - 2;
    const middle = [x + width / 2, y + height / 2];
    // The middle of the view is at 24.91 north and 10.75 east. Istanbul, at 41.01 north and 28.95 east, is here:
    const [right, up] = [0.236, 0.293];
    await page.mouse.click(middle[0] + right * radius, middle[1] - up * radius);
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
  const readCounts = async (detail) => (await detail.locator('.count-rows b').allTextContents()).map(Number);
  const readIds = (detail) => detail.locator('tbody td:last-child').filter({ hasText: /./ }).allTextContents();

  test('a log with a lost answer is sent again with the same id, and stays one row', async ({ page }) => {
    const { detail, problems } = await openDetail(page, 'chorelog');
    const { height } = await detail.boundingBox();
    await detail.getByRole('button', { name: 'Lose the signal' }).click();
    await detail.getByRole('button', { name: 'Log a chore' }).click();
    await expect(detail.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(detail.getByRole('status')).toContainText('The answer got lost');
    await expect(detail).toContainText('Not logged: no connection.');
    const kept = await detail.locator('.kept code').textContent();
    expect(await readCounts(detail)).toEqual([1, 1]);
    expect(await readIds(detail)).toEqual([kept]);

    await detail.getByRole('button', { name: 'Fix the signal' }).click();
    await detail.getByRole('button', { name: 'Try again' }).click();
    await expect(detail).toContainText('+3 pts');
    expect(await readCounts(detail)).toEqual([2, 1]);
    expect(await readIds(detail)).toEqual([kept]);
    // Nothing jumps.
    expect((await detail.boundingBox()).height).toBe(height);
    expect(problems).toEqual([]);
  });

  test('a new log gets a new id and a new row', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'chorelog');
    for (const rows of [1, 2]) {
      await detail.getByRole('button', { name: 'Log a chore' }).click();
      await expect(detail.getByRole('status')).toContainText('The answer is here');
      expect(await readCounts(detail)).toEqual([rows, rows]);
    }
    const [first, second] = await readIds(detail);
    expect(first).not.toBe(second);
  });

  for (const width of [320, 360, 390, 430]) {
    test(`the answer passes next to the button on a screen of ${width} px, not over it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const { detail } = await openDetail(page, 'chorelog');
      await detail.getByRole('button', { name: 'Log a chore' }).click();
      const answer = detail.locator('.answer .packet');
      await expect(answer).toBeVisible();
      const [label, button, sheet] = await Promise.all(
        [answer, detail.locator('.cut'), detail.locator('.detail-paper')].map((one) => one.boundingBox()),
      );
      expect(label.x + label.width).toBeLessThan(button.x);
      expect(button.x + button.width).toBeLessThan(sheet.x + sheet.width);
    });
  }
});

test.describe('the drive of the tram', () => {
  const getSlider = (detail) => detail.getByRole('slider', { name: 'The place of the tram' });
  const countAhead = (detail) => detail.locator('.outline[data-planned]:not([data-passed])').count();
  const waitForStop = (detail) => expect(detail.getByRole('button', { name: 'Rewind' })).toBeVisible();

  test('the speed is the one of the game', () => {
    // 1800 faster in a second, up to 900: 900 * t * t while it speeds up, and then 900 in a second.
    expect([0, 0.25, 0.5, 1].map(getDistanceAt)).toEqual([0, 56.25, 225, 675]);
    expect(getDistanceAt(DRIVE_SECONDS)).toBe(DRIVE_LENGTH);
    for (const seconds of [0.1, 0.5, 1.2, DRIVE_SECONDS - 0.1]) {
      expect(getSecondsAt(getDistanceAt(seconds))).toBeCloseTo(seconds, 6);
    }
  });

  test('a pull shows the whole plan, and only then the tram drives through it', async ({ page }) => {
    const { detail, problems } = await openDetail(page, 'pull-the-lever');
    const { height } = await detail.boundingBox();
    expect(await countAhead(detail)).toBe(0);
    await expect(getSlider(detail)).toBeDisabled();
    await detail.getByRole('button', { name: 'Pull the lever' }).click();
    await expect.poll(() => countAhead(detail)).toBe(9);
    await expect(getSlider(detail)).toHaveValue('0');
    await expect.poll(async () => (await countAhead(detail)) < 9).toBe(true);
    await waitForStop(detail);
    expect(await countAhead(detail)).toBe(0);
    await expect(getSlider(detail)).toHaveValue('100');
    await expect(detail.getByText('Drag the tram')).toBeVisible();
    // The plan was right: the last outline lies exactly around the tram.
    const paths = await detail
      .locator('.scene')
      .evaluate((scene) =>
        ['[data-planned]', '.tram-focus'].map((one) => scene.querySelector(`path${one}`).getAttribute('d')),
      );
    expect(paths[0]).toBe(paths[1]);
    expect((await detail.boundingBox()).height).toBe(height);
    expect(problems).toEqual([]);
  });

  test('more presses while it drives change nothing', async ({ page }) => {
    const { detail } = await openDetail(page, 'pull-the-lever');
    await detail.getByRole('button', { name: 'Pull the lever' }).dblclick();
    await expect.poll(() => countAhead(detail)).toBe(9);
    await detail.getByRole('button', { name: 'Pull the lever' }).click();
    await waitForStop(detail);
    await expect(getSlider(detail)).toHaveValue('100');
  });

  test('"Rewind" drives the tram back, and everything is as before', async ({ page }) => {
    const { detail } = await openDetail(page, 'pull-the-lever');
    await detail.getByRole('button', { name: 'Pull the lever' }).click();
    await waitForStop(detail);
    await detail.getByRole('button', { name: 'Rewind' }).click();
    await expect(detail.getByRole('button', { name: 'Pull the lever' })).toBeVisible();
    await expect(getSlider(detail)).toHaveValue('0');
    await expect(getSlider(detail)).toBeDisabled();
    await expect(detail.locator('.outline[data-planned]')).toHaveCount(0);
    await expect(detail.locator('.scene')).toHaveAttribute('viewBox', '236.0 150 1350 384');
  });

  for (const moment of ['plan', 'drive']) {
    test(`a ${moment} that the visitor scrolls away from is over when they come back`, async ({ page }) => {
      const { detail } = await openDetail(page, 'pull-the-lever');
      await detail.getByRole('button', { name: 'Pull the lever' }).click();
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
      await detail.getByRole('button', { name: 'Pull the lever' }).click();
      const scene = await detail.locator('.scene').boundingBox();
      const [x, y] = [scene.x + scene.width * (width === 390 ? 0.7 : 0.82), scene.y + scene.height * 0.75];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - scene.width * 0.2, y, { steps: 5 });
      const value = Number(await getSlider(detail).inputValue());
      expect(value).toBeGreaterThan(30);
      expect(value).toBeLessThan(80);
      expect(await countAhead(detail)).toBeGreaterThan(1);
      await expect(detail.getByText('Drag the tram')).toBeHidden();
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
    await detail.getByRole('button', { name: 'Pull the lever' }).click();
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
    await detail.getByRole('button', { name: 'Pull the lever' }).click();
    for (const percent of [0, 20, 30, 35, 40, 45, 55, 60, 70, 100]) {
      await slider.fill(String(percent));
      await check();
    }
    // In the curve it is turned, as far as the last painting shows it.
    expect(Math.max(...views)).toBe(3);
    expect([views[0], views.at(-1)]).toEqual([0, 0]);
  });

  test('the paintings of the tram load only when the drawing comes near', async ({ page }) => {
    const paintings = [];
    page.on('response', (response) => {
      if (response.url().includes('/drive-tram-')) paintings.push(response.status());
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(paintings).toEqual([]);
    await page.locator('#project-pull-the-lever .scene').scrollIntoViewIfNeeded();
    await expect.poll(() => paintings.length).toBeGreaterThanOrEqual(4);
    expect(paintings.every((status) => status === 200)).toBe(true);
  });

  test('with less motion the plan and the end are there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const { detail } = await openDetail(page, 'pull-the-lever');
    await detail.getByRole('button', { name: 'Pull the lever' }).click();
    expect(await getSlider(detail).inputValue()).toBe('100');
    await expect(detail.locator('.outline[data-planned]')).toHaveCount(9);
    await detail.getByRole('button', { name: 'Rewind' }).click();
    await expect(detail.locator('.outline[data-planned]')).toHaveCount(0);
  });
});

test.describe('the servings', () => {
  const readFile = (detail) => detail.locator('.file-line code').allTextContents();
  const readList = (detail) => detail.locator('.page-made li').allTextContents();
  const STEP = '.page-made p:last-child';

  // The answers are those of the app itself, for the same lines.
  for (const [servings, list, step] of [
    [2, ['100 g flour', '1 egg', '125 ml milk'], 'Whisk in 1 egg, 125 ml milk and the melted butter.'],
    [3, ['150 g flour', '1 1/2 eggs', '190 ml milk'], 'Whisk in 1 1/2 eggs, 190 ml milk and the melted butter.'],
    [8, ['400 g flour', '4 eggs', '500 ml milk'], 'Whisk in 4 eggs, 500 ml milk and the melted butter.'],
    [12, ['600 g flour', '6 eggs', '750 ml milk'], 'Whisk in 6 eggs, 750 ml milk and the melted butter.'],
  ]) {
    test(`${servings} servings change the list and the step, and never the file`, async ({ page }) => {
      const { detail, problems } = await openDetail(page, 'chef-sloth');
      const file = await readFile(detail);
      expect(file).toContain('- 2 egg(s)');
      await detail.getByRole('slider', { name: 'Servings' }).fill(String(servings));
      expect(await readList(detail)).toEqual(list);
      await expect(detail.locator(STEP)).toHaveText(step);
      expect(await readFile(detail)).toEqual(file);
      expect(problems).toEqual([]);
    });
  }

  test('the arrow keys change the servings one by one, from 2 to 12', async ({ page }) => {
    const { detail } = await openDetail(page, 'chef-sloth');
    const slider = detail.getByRole('slider', { name: 'Servings' });
    await expect(slider).toHaveAttribute('aria-valuetext', '4 servings');
    await slider.press('ArrowRight');
    await expect(slider).toHaveAttribute('aria-valuetext', '5 servings');
    await expect(detail.getByRole('status')).toContainText('2 1/2 eggs in the list and in the step');
    await slider.press('Home');
    await expect(slider).toHaveAttribute('aria-valuetext', '2 servings');
    await slider.press('End');
    await expect(slider).toHaveAttribute('aria-valuetext', '12 servings');
  });

  test('without the curly brackets the build stops with the words of the app, until they are back', async ({
    page,
  }) => {
    const { detail } = await openDetail(page, 'chef-sloth');
    const slider = detail.getByRole('slider', { name: 'Servings' });
    await slider.fill('6');
    const file = await readFile(detail);
    const button = detail.locator('.file button');
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(detail.locator('.file-line.is-on')).toContainText('Whisk in 2 egg(s)');
    await expect(detail.locator('.build-stops code')).toHaveText(
      'recipes/american-pancakes.md:27 - "2 eggs" does not change with the servings. Write {2}, or write the number as a word when it must stay the same.',
    );
    await expect(slider).toBeHidden();
    await expect(detail.getByRole('status')).toContainText('never goes online');

    await expect(button).toHaveText('Put them back');
    await page.keyboard.press('Enter');
    await expect(detail.locator('.build-stops')).toBeHidden();
    expect(await readFile(detail)).toEqual(file);
    await expect(detail.locator(STEP)).toContainText('Whisk in 3 eggs');
  });

  for (const width of [320, 360, 390, 1366]) {
    test(`nothing jumps on a screen of ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      const { detail } = await openDetail(page, 'chef-sloth');
      await page.evaluate(() => document.fonts.ready);
      const slider = detail.getByRole('slider', { name: 'Servings' });
      const measure = () =>
        detail.evaluate((element) => {
          const { top } = element.getBoundingClientRect();
          const parts = [element, ...element.querySelectorAll('.station, .button, .page-made > *, .story')];
          return parts.map((part) => Math.round(part.getBoundingClientRect().top - top)).concat(element.offsetHeight);
        });
      const before = await measure();
      for (let servings = 2; servings <= 12; servings += 1) {
        await slider.fill(String(servings));
        expect(await measure(), `${servings} servings`).toEqual(before);
      }
      const button = detail.locator('.file button');
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await button.click();
      expect(await measure(), 'the build stops').toEqual(before);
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
