// For both looks. The second tap of a double tap is meant for what stood there at the first one. When that one opened a page or
// jumped down, something else is under the finger now: a double click on "Photo album" also pressed the lamp of the album. So
// a quick next tap inside the place of the link or button that was pressed does nothing when something else is there. All
// other taps go through at once, also each one on the same button.
// The time and the place decide, and not event.detail: an iPhone can say 1 for each tap.
// It loads before the other scripts of a page, so it hears each tap first.

// A page of the album that turns has its own rule (album/js/album.js).
const PRESSABLE = 'a, button:not([data-turn])';
const SOON_MS = 500;
const LONGEST_MS = 2000; // who still taps after this time wants what is there now
const KEY = 'last-press';

// The press that led to this page, from the page before it.
function readPress() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY));
    sessionStorage.removeItem(KEY);
    return saved;
  } catch {
    return null; // storage is blocked
  }
}

function keepPress({ place, firstAt, lastAt }) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ place, firstAt, lastAt }));
  } catch {
    /* storage is blocked: the next page hears each tap */
  }
}

// The last press that went through: { part, place, firstAt, lastAt }. One from the page before has no part.
let last = readPress();
let press = null; // the one that goes on now
let isStopped = false;

function isSecondTap(part, { target, clientX, clientY }) {
  // While the light of the album changes, the browser gives each tap to the root, also one on the lamp (album/js/light.js).
  if (!last || target === document.documentElement || (part && part === last.part)) return false;
  const now = Date.now();
  if (now - last.lastAt >= SOON_MS || now - last.firstAt >= LONGEST_MS) return false;
  const { left, right, top, bottom } = last.place;
  return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
}

function stop(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

const listen = (type, hear) => addEventListener(type, hear, { capture: true });

listen('pointerdown', (event) => {
  if (!event.isPrimary) return;
  const part = event.target.closest(PRESSABLE);
  isStopped = isSecondTap(part, event);
  if (isStopped) {
    last.lastAt = Date.now();
    return stop(event);
  }
  // The place from before the press: the page may have moved after it.
  const now = Date.now();
  press = part && { part, place: part.getBoundingClientRect(), firstAt: now, lastAt: now };
});
listen('pointerup', (event) => isStopped && event.isPrimary && stop(event));
listen('click', (event) => {
  if (event.detail === 0) return; // a key, or the page itself
  if (isStopped) return stop(event);
  last = press;
  // A link down this page has the same path, and needs no note for the next page.
  const { pathname } = last?.part ?? {};
  if (pathname && pathname !== location.pathname) keepPress(last);
});
