// Takes the prints of Meanwhile in the album: npm run pictures:meanwhile [name ...], for example `... app globe-day`.
// The app runs on this computer with its saved answers (npm run dev:saved there), at MEANWHILE_URL, and only its own server is
// reached. A name without its "-day" or "-night" takes both. istanbul and london are not here: so near, the app shows land that
// it has no saved answers for.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { ffmpeg, RAW } from '../films/encode.js';
import { openOwnPage } from '../films/own-page.js';

const PRINTS = fileURLToPath(new URL('../../site/img/meanwhile/', import.meta.url));
// The maps, the clouds and all dots are there, and the buttons are not gone yet.
const LOADED_MS = 8_000;

const APP = { width: 1200, height: 632, scale: 2, quality: 84 };
// A tall print has one and a half times the pixels of its window, so the dots are large enough to see on a small print.
// Under a whole Earth the app keeps room for its words: that room is cut off, so the Earth stands in the middle.
const TALL = { width: 600, height: 720, cutOff: 131, scale: 1.5, isOnlyGlobe: true, hasSmall: true, quality: 86 };
const WINDOW = { width: 1080, height: 748, scale: 1, isOnlyGlobe: true, quality: 86 };

// at: the moment. view: latitude, longitude and distance from the middle of the Earth, whose radius is 1.
// The saved clouds are of December, and then the far north has no light and no clouds. So a whole Earth is of December too, and
// only the land from near, which shows no clouds, is of June.
const DAY = '2026-12-25T10:40Z';
const SUMMER_DAY = '2026-06-21T10:40Z';
const NIGHT = '2026-12-25T20:00Z';
const PICTURES = {
  'app-day': { ...APP, at: DAY, view: '30,20,3.1' },
  'app-night': { ...APP, at: '2026-12-25T18:30Z', view: '30,20,3.1' },
  'window-day': { ...WINDOW, at: DAY, view: '30,18,3.3' },
  'window-night': { ...WINDOW, at: NIGHT, view: '30,18,3.3' },
  'globe-day': { ...TALL, at: DAY, view: '15,20,9' },
  'globe-night': { ...TALL, at: NIGHT, view: '15,20,9' },
  'europe-day': { ...TALL, at: SUMMER_DAY, view: '45.5,11,1.5' },
  'europe-night': { ...TALL, at: NIGHT, view: '45.5,11,1.5' },
  'nordics-day': { ...TALL, at: SUMMER_DAY, view: '63.5,15,1.55' },
  'nordics-night': { ...TALL, at: NIGHT, view: '63.5,15,1.55' },
  'nile-day': { ...TALL, at: SUMMER_DAY, view: '27.3,33,1.4' },
  'nile-night': { ...TALL, at: NIGHT, view: '27.3,33,1.4' },
  evening: { ...TALL, at: '2026-12-25T16:30Z', view: '20,8,9' },
  dusk: { ...TALL, at: '2026-12-25T16:00Z', view: '37,10,1.8' },
  japan: { ...TALL, at: '2026-12-25T18:00Z', view: '36.5,137,1.3' },
  moon: { ...TALL, at: '2026-12-23T17:00Z', view: '-17,-73,12' },
};
const ONLY_GLOBE = 'main > :not(#globe) { display: none !important; }';

async function take(browser, name) {
  const { width, height, cutOff = 0, scale, at, view, isOnlyGlobe, hasSmall, quality } = PICTURES[name];
  const page = await openOwnPage(browser, process.env.MEANWHILE_URL, {
    viewport: { width, height: height + cutOff },
    deviceScaleFactor: scale,
  });
  // The webcams of Windy may only show with their name next to them, so a print of only the globe is without them.
  const without = isOnlyGlobe ? '&broken=windy' : '';
  await page.goto(`${process.env.MEANWHILE_URL}/?at=${at}&view=${view}${without}`);
  if (isOnlyGlobe) await page.addStyleTag({ content: ONLY_GLOBE });
  await page.waitForTimeout(LOADED_MS);
  const raw = `${RAW}meanwhile-${name}.png`;
  await page.screenshot({ path: raw, clip: { x: 0, y: 0, width, height } });
  await page.close();

  const save = (to, filter) => {
    const small = ['-c:v', 'libwebp', '-quality', String(quality)];
    ffmpeg('-i', raw, '-vf', filter, ...small, `${PRINTS}${to}.webp`);
  };
  // The words of the app are sharper when its picture shrinks to its size.
  save(name, isOnlyGlobe ? 'null' : `scale=${width}:${height}:flags=lanczos`);
  // The little print under the big one: the middle of the picture.
  if (hasSmall) save(`${name}-s`, 'crop=iw:iw*214/300,scale=300:214:flags=lanczos');
  console.log(name);
}

const all = Object.keys(PICTURES);
const asked = process.argv.slice(2);
const isAsked = (name) => asked.some((word) => name === word || name.startsWith(`${word}-`));
const names = asked.length ? all.filter(isAsked) : all;
if (!names.length) throw new Error(`Unknown: ${asked.join(', ')}. The names are: ${all.join(', ')}`);

mkdirSync(RAW, { recursive: true });
// A Chrome of its own for each picture: after a dozen globes, one Chrome has no room left and its page crashes.
for (const name of names) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu'] });
  await take(browser, name);
  await browser.close();
}
