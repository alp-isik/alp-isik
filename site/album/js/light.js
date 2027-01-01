// Day and night: the lamp on the desk is the switch, and by day the light of a window lies on the desk.
import { loadDesk, playSound } from './desk.js';
import { fileOf, warm } from './pictures.js';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const systemNight = matchMedia('(prefers-color-scheme: dark)');
const lamp = document.querySelector('.lamp');

// What the light needs from the book, and album.js gives it: getPictures gives those of the open page, finish ends the turn
// that runs, and onChange shows the book in the new light.
let album = null;
export const connectLight = (parts) => (album = parts);

// The light of a window lies on the desk where the sun of this hour would put it: long and golden in the
// morning and the evening, short and white at noon.
function setSunlight() {
  const now = new Date();
  const hour = Math.min(20, Math.max(6, now.getHours() + now.getMinutes() / 60));
  const side = (hour - 13) / 7; // -1 in the morning, 0 at one o'clock, 1 in the evening
  const low = side * side;
  const style = root.style;
  style.setProperty('--sun-x', `${(-side * 16).toFixed(1)}vw`);
  style.setProperty('--sun-lean', `${(side * 26).toFixed(1)}deg`);
  style.setProperty('--sun-long', (1 + low * 0.35).toFixed(2));
  style.setProperty('--sun-gold', low.toFixed(2));
}
setInterval(setSunlight, 10 * 60 * 1000);

export function setTheme(theme) {
  root.dataset.theme = theme;
  lamp.setAttribute('aria-checked', String(theme === 'night'));
  loadDesk();
  setSunlight();
  album.onChange();
}

const readChoice = () => {
  try {
    return localStorage.getItem('album-theme');
  } catch {
    return null;
  }
};

let wanted = root.dataset.theme; // the last choice, also while its pictures still load
let light = null; // the soft change that runs now

async function changeTheme(theme) {
  wanted = theme;
  album.finish();
  const shown = album.getPictures().map((img) => warm(fileOf(img, theme === 'night')));
  await Promise.race([Promise.all(shown), new Promise((r) => setTimeout(r, 400))]);
  if (theme !== wanted) return; // somebody pressed again
  if (calm.matches || !document.startViewTransition || document.hidden) return setTheme(theme);
  // The whole desk goes softly from one light to the other.
  light = document.startViewTransition(async () => {
    const list = album.getPictures();
    setTheme(theme);
    await Promise.race([
      Promise.all(list.map((img) => img.decode().catch(() => {}))),
      new Promise((r) => setTimeout(r, 200)),
    ]);
  });
  light.ready.catch(() => {}); // the next press may end it early
}

// While the light changes, the browser gives each click to the root: end the change, and give the click to what lies
// there.
document.addEventListener('click', async (e) => {
  if (e.target !== root || !light) return;
  light.skipTransition();
  await light.finished;
  light = null;
  document.elementFromPoint(e.clientX, e.clientY)?.dispatchEvent(new MouseEvent('click', e));
});

function pickTheme() {
  const theme = wanted === 'night' ? 'day' : 'night';
  try {
    localStorage.setItem('album-theme', theme);
  } catch {
    /* not saved: it still works for this visit */
  }
  playSound('switch');
  changeTheme(theme);
}
systemNight.addEventListener('change', (e) => !readChoice() && changeTheme(e.matches ? 'night' : 'day'));
lamp.addEventListener('click', pickTheme);
