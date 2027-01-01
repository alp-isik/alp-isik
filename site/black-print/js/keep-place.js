// A phone that turns shows the same part of the page again. The page gets a new height then, and without this what the
// visitor looked at is two screens away.
const UPRIGHT = matchMedia('(pointer: coarse) and (orientation: portrait)');
// What lies at this share of the height of the window is what the visitor looks at.
const LOOK_AT = 0.3;
const REST_MS = 150; // after the last scroll

let place = null;
let resting = 0;

// The parts under that line, from the smallest to the largest, and how far down in each one the line is. The parts of a
// drawing are made again when it gets a new size, so they do not count.
function findPlace() {
  if (scrollY === 0) return null;
  const y = innerHeight * LOOK_AT;
  const isPart = (element) => element instanceof HTMLElement && element.closest('main');
  const parts = document.elementsFromPoint(innerWidth / 2, y).filter(isPart);
  return parts.map((part) => {
    const { top, height } = part.getBoundingClientRect();
    return { part, share: (y - top) / height };
  });
}

function goBack() {
  const isThere = ({ part }) => part.getClientRects().length > 0;
  const here = place?.filter(isThere) ?? [];
  if (here.length === 0) return;
  const [{ part, share }] = here;
  const { top, height } = part.getBoundingClientRect();
  const way = top + share * height - innerHeight * LOOK_AT;

  // The largest part that fits in the window shows as a whole.
  const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const box = here.map((one) => one.part.getBoundingClientRect()).findLast((one) => one.height <= innerHeight - bar);
  const whole = box ? Math.min(box.top - bar, Math.max(box.bottom - innerHeight, way)) : way;
  scrollBy({ top: whole, behavior: 'instant' });
}

addEventListener(
  'scroll',
  () => {
    clearTimeout(resting);
    resting = setTimeout(() => (place = findPlace()), REST_MS);
  },
  { passive: true },
);
UPRIGHT.addEventListener('change', goBack);
