// Films ChoreLog, Pull the Lever and Chef Sloth while somebody uses them, and takes their pictures:
// npm run film:apps [chorelog] [pull-the-lever] [chef-sloth]
// The apps run on this computer, the first two with their demo data (see .env.example). The raw films and pictures go to
// raw/, the films to site/films. Then scripts/pictures/prints.py makes the prints.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { encodeOnce, ffmpeg, RAW } from './encode.js';
import { saveFilmed } from './filmed.js';

const THEMES = [
  ['day', 'light'],
  ['night', 'dark'],
];
const TRAMS = ['oslo', 'istanbul', 'lisbon', 'melbourne', 'countryside'];

// Films in real time, from the frames that Chrome paints.
async function record(page, name, seconds, act) {
  const folder = `${RAW}${name}-frames`;
  mkdirSync(folder, { recursive: true });
  const session = await page.context().newCDPSession(page);
  const frames = [];
  session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = `${String(frames.length).padStart(4, '0')}.jpg`;
    writeFileSync(`${folder}/${file}`, Buffer.from(data, 'base64'));
    frames.push({ file, time: metadata.timestamp });
    session.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); // the page may be closed already
  });
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 96, everyNthFrame: 1 });
  await act();
  await page.waitForTimeout(seconds * 1000);
  const end = Date.now() / 1000; // Chrome paints nothing while the page stands still: the last frame stays until here
  await session.send('Page.stopScreencast');

  frames.sort((a, b) => a.time - b.time); // on a busy computer Chrome can send one too late
  const lines = frames.map(({ file, time }, i) => {
    const next = frames[i + 1]?.time ?? end;
    return `file '${file}'\nduration ${(next - time).toFixed(4)}`;
  });
  writeFileSync(`${folder}/list.txt`, `${lines.join('\n')}\nfile '${frames.at(-1).file}'\n`);
  const source = ['-f', 'concat', '-safe', '0', '-i', `${folder}/list.txt`, '-vf', 'fps=30'];
  ffmpeg(...source, '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv444p', `${RAW}${name}-raw.mp4`);
}

// The demo data of ChoreLog fills the last 2 weeks: this is the month that most of it lies in.
const DEMO_MONTH = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

// Takes a chore back, so the demo data stays the same.
async function takeBack(page, logId) {
  const status = await page.evaluate(async (id) => {
    const answer = await fetch(`/api/logs/${id}`, { method: 'DELETE' });
    return answer.status;
  }, logId);
  if (status >= 400) throw new Error(`ChoreLog did not take the chore back (${status})`);
}

async function filmChorelog(browser) {
  const { CHORELOG_URL: url, CHORELOG_EMAIL: email, CHORELOG_PASSWORD: password } = process.env;
  const login = await browser.newPage();
  await login.goto(`${url}/login`);
  await login.getByLabel('Email').fill(email);
  await login.getByLabel('Password', { exact: true }).fill(password);
  const [answer] = await Promise.all([
    login.waitForResponse((one) => one.url().endsWith('/api/auth/login')),
    login.keyboard.press('Enter'),
  ]);
  if (!answer.ok()) throw new Error(`ChoreLog did not let us in (${answer.status()}): check .env`);
  const storageState = await login.context().storageState(); // the login is a cookie
  await login.close();

  for (const [time, colorScheme] of THEMES) {
    const phone = { deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, storageState };
    const open = async (height, path) => {
      const context = await browser.newContext({ ...phone, viewport: { width: 390, height } });
      const page = await context.newPage();
      await page.goto(url + path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(2500);
      return page;
    };

    const views = {
      points: '/points?period=all',
      history: `/history?chart=month&day=${DEMO_MONTH}`,
      often: '/history/how-often',
    };
    for (const [name, path] of Object.entries(views)) {
      const page = await open(844, path);
      await page.screenshot({ path: `${RAW}chorelog-${name}-${time}.png` });
      await page.context().close();
    }

    const page = await open(742, '/');
    const logged = page.waitForResponse((one) => /\/api\/chores\/\d+\/logs$/.test(one.url()));
    await record(page, `chorelog-list-${time}`, 4.8, async () => {
      await page.waitForTimeout(1200);
      await page.getByRole('button', { name: 'Log Take out the trash' }).first().tap();
    });
    const { log } = await (await logged).json();
    await takeBack(page, log.id);
    await page.context().close();
    encodeOnce(`chorelog-list-${time}`, `chorelog/list-${time}`, { seconds: 6.1, crf: 28 });
  }
}

// The player leaves the lever in these dilemmas and pulls it in all the others. So the group photo has strangers, a
// dog, robots, the player and the car.
const LEFT_DILEMMAS = ['classic', 'firefighter-or-kid', 'strangers-or-mom', 'mom-shouts', 'derail', 'classic-again'];

// Votes without the page: on every dilemma before stopKey, or on all of them without a stopKey.
async function answerDilemmas(page, stopKey = null) {
  const api = `${process.env.LEVER_URL}/api/dilemmas`;
  const answer = await page.request.get(api);
  for (const { id, key, options } of await answer.json()) {
    if (key === stopKey) return;
    const { id: optionId } = options[LEFT_DILEMMAS.includes(key) ? 0 : 1]; // first "Leave it", then "Pull it"
    const vote = await page.request.post(`${api}/${id}/votes`, { data: { optionId } });
    if (!vote.ok()) throw new Error(`The vote on ${key} failed (${vote.status()}): the game takes 60 in a minute`);
  }
  if (stopKey) throw new Error(`The game has no dilemma ${stopKey}`);
}

// The edges of the game fade into its page. A print has its own edges, so there the picture goes on to the end.
const NO_FADE = '.scene-window, .photo { mask-image: none !important; }';

async function filmLever(browser) {
  for (const [time, colorScheme] of THEMES) {
    const open = async (tram, { width = 450, height = 573, deviceScaleFactor = 2, answerFirst } = {}) => {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, colorScheme });
      await context.addInitScript((value) => localStorage.setItem('tram', value), tram);
      const page = await context.newPage();
      await answerFirst?.(page);
      await page.goto(`${process.env.LEVER_URL}/play`);
      // The page holds the room of a scroll bar free: in the film it would be an empty strip.
      await page.addStyleTag({
        content: 'main { scrollbar-gutter: auto !important; scrollbar-width: none !important; }',
      });
      await page.waitForTimeout(4500);
      return page;
    };

    for (const tram of TRAMS) {
      const page = await open(tram, { deviceScaleFactor: 2.6 });
      await page.addStyleTag({ content: NO_FADE });
      await page.evaluate(() => {
        const isText = (e) => /trolley is heading|Dilemma 1/.test(e.textContent);
        const words = [...document.querySelectorAll('h1, h2, p')].filter(isText);
        for (const e of words) e.style.visibility = 'hidden';
      });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${RAW}tram-${tram}-${time}.png` });
      await page.context().close();
    }

    const end = await open('oslo', { width: 1000, height: 768, answerFirst: (page) => answerDilemmas(page) });
    await end.locator('.photo canvas').waitFor();
    await end.addStyleTag({ content: NO_FADE });
    await end.locator('.photo').screenshot({ path: `${RAW}lever-group-${time}.png` });
    await end.context().close();

    const page = await open('oslo', { answerFirst: (one) => answerDilemmas(one, 'stranger-or-car') });
    await record(page, `lever-vote-${time}`, 8, async () => {
      await page.waitForTimeout(900);
      await page.getByRole('button', { name: /Pull it/ }).click();
    });
    await page.context().close();
    encodeOnce(`lever-vote-${time}`, `pull-the-lever/vote-${time}`, { seconds: 9, crf: 27 });
  }
}

// The sloth goes all the way to the right, with a short rest at 15 minutes, and the list gets shorter at each stop. The
// other prints are a part of the list on a computer, and the way to a meal: pick a recipe, shop for it, cook it.
// The prints are small. So the window of the list is only a little wider than the menu at the left needs (64rem), and the
// words stay large. That part has 3 recipes, so no dish is cut. The frame of a print hides the last 20 px of the windows of
// a computer: their heights are made for that.
async function filmSloth(browser) {
  const url = process.env.SLOTH_URL;
  for (const [time, colorScheme] of THEMES) {
    const computer = await browser.newPage({
      viewport: { width: 1060, height: 558 },
      deviceScaleFactor: 2,
      colorScheme,
    });
    await computer.goto(`${url}/?kind=dish&group=Greek+and+Lebanese`);
    await computer.waitForLoadState('networkidle');
    await computer.screenshot({ path: `${RAW}sloth-wall-${time}.png` });
    await computer.setViewportSize({ width: 1200, height: 632 });
    await computer.goto(`${url}/smash-burger-tacos`);
    await computer.getByRole('heading', { name: 'Steps' }).evaluate((steps) => {
      scrollTo(0, steps.getBoundingClientRect().top - 92); // the bar of the app covers the top
    });
    await computer.screenshot({ path: `${RAW}sloth-cook-${time}.png` });
    await computer.close();

    const phone = { deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme };
    const kitchen = await browser.newContext({ ...phone, viewport: { width: 402, height: 870 } });
    const recipe = await kitchen.newPage();
    for (const name of ['butter-chicken', 'smash-burger-tacos']) {
      await recipe.goto(`${url}/${name}`);
      await recipe.waitForLoadState('networkidle');
      if (name === 'smash-burger-tacos') await recipe.screenshot({ path: `${RAW}sloth-recipe-${time}.png` });
      await recipe.getByRole('button', { name: 'Add to shopping list' }).click();
    }
    await recipe.getByRole('link', { name: 'Open the shopping list' }).click();
    await recipe.waitForTimeout(1000);
    await recipe.setViewportSize({ width: 412, height: 892 }); // here the last line in the picture is whole
    await recipe.evaluate(() => scrollTo(0, 0));
    await recipe.screenshot({ path: `${RAW}sloth-shopping-${time}.png` });
    await kitchen.close();

    const context = await browser.newContext({ ...phone, viewport: { width: 390, height: 742 } });
    const page = await context.newPage();
    // Each stop once before the film, so every photo is there when the list changes.
    for (const minutes of ['25', '20', '15', '10', '5', '']) {
      await page.goto(`${url}/?lazy=${minutes}`);
      await page.waitForLoadState('networkidle');
    }
    const slider = await page.getByRole('slider', { name: 'How lazy are you today?' }).boundingBox();
    const middle = slider.y + slider.height / 2;
    const half = slider.height / 2; // the sloth is as wide as the slider is high
    const placeOf = (share) => slider.x + half + share * (slider.width - 2 * half);
    // By the clock, so it takes one second on a busy computer too: the black print shows a moment of this film.
    const slide = async (from, to) => {
      const start = Date.now();
      let share = 0;
      while (share < 1) {
        share = Math.min((Date.now() - start) / 1000, 1);
        const eased = share * share * (3 - 2 * share);
        await page.mouse.move(placeOf(from + (to - from) * eased), middle);
        await page.waitForTimeout(16);
      }
    };
    await record(page, `sloth-slider-${time}`, 3.6, async () => {
      await page.waitForTimeout(1200);
      await page.mouse.move(placeOf(0), middle);
      await page.mouse.down();
      await slide(0, 0.6);
      await page.waitForTimeout(500);
      await slide(0.6, 1);
      await page.mouse.up();
    });
    await context.close();
    encodeOnce(`sloth-slider-${time}`, `chef-sloth/slider-${time}`, { seconds: 7, crf: 28 });
  }
}

const APPS = { chorelog: filmChorelog, 'pull-the-lever': filmLever, 'chef-sloth': filmSloth };
const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(APPS);
if (names.some((name) => !APPS[name])) throw new Error(`The names are: ${Object.keys(APPS).join(', ')}`);

mkdirSync(RAW, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--force-device-scale-factor=2'] });
for (const name of names) await APPS[name](browser);
await browser.close();
saveFilmed(names);
