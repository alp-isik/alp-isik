// The pictures of the album: a day and a night file each. The ones of the open page load first, then the rest of the book.
const root = document.documentElement;
export const spreads = [...document.querySelectorAll('.spread')];
// A phone shows one page at a time. Its cover and its tabs have pictures of their own.
export const onePage = matchMedia('(max-width: 1099px), (max-height: 599px)');

/* ---- One picture ---- */

export const isNight = () => root.dataset.theme === 'night';
export const fileOf = (img, atNight = isNight()) => (atNight && img.dataset.night) || img.dataset.day;
// Done when the picture is ready to show. One that failed loads again.
export function setPicture(img) {
  const src = fileOf(img);
  const hasFailed = img.complete && !img.naturalWidth;
  if (img.getAttribute('src') !== src || hasFailed) img.src = src;
  return img.decode().catch(() => {});
}
// The other half of the day waits in the cache, so the light changes without a gap.
export const warm = (src) => new Promise((done) => Object.assign(new Image(), { onload: done, onerror: done, src }));

/* ---- The backgrounds of the wood, the book and its tabs: css/base.css, css/tabs.css and css/phone.css ---- */

export const frontCover = () => (onePage.matches ? ['cover-tall', 'closed-tall'] : ['cover', 'closed']);
export const backCover = () => (onePage.matches ? [] : ['back', 'closed-back']);
export const tabSides = () => (onePage.matches ? ['-up'] : ['', '-left']);
export const backgroundsOf = (atNight, covers = [...frontCover(), ...backCover()], sides = tabSides()) => [
  ...['desk/oak', ...['page-left', 'page-right', 'board-left', 'board-right', ...covers].map((n) => `book/${n}`)].map(
    (name) => `img/${name}-${atNight ? 'night' : 'day'}.webp`,
  ),
  ...['hello', 'meanwhile', 'chorelog', 'lever', 'sloth', 'about'].flatMap((name) =>
    sides.map((side) => `img/tabs/${name}${side}${atNight ? '-night' : ''}.webp`),
  ),
];

/* ---- The whole book, one picture after the other. s is the place of a spread in the book ---- */

export const picturesOf = (s) => (spreads[s] ? [...spreads[s].querySelectorAll('img[data-day]')] : []);

let loading = 0;
export async function loadPictures(s) {
  const mine = ++loading;
  await Promise.all(picturesOf(s).map(setPicture));
  // The neighbors first, then the rest of the book.
  const order = spreads.map((_, i) => i).sort((a, b) => Math.abs(a - s) - Math.abs(b - s));
  for (const i of order)
    for (const img of picturesOf(i)) {
      // The first look has the network for itself, and a page that moves the computer.
      while (root.dataset.loading || root.dataset.turning) await new Promise((r) => setTimeout(r, 150));
      if (mine === loading) await setPicture(img);
    }
  if (mine === loading) await Promise.all(backgroundsOf(!isNight()).map(warm));
}
