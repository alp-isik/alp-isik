// The scale of a ruler with its handle, like the one over the layers. gaps: from one long tick to the next, small: the
// short steps in each. words: what stands under the long ticks. keep: runs when a hand comes down, and gives the function that
// puts everything back when the finger only scrolled the page.
import { make } from '../make.js';

export function makeScale({ name, max, gaps, small, words, keep }) {
  const slider = make('input', { type: 'range', min: 0, max, step: 'any', value: 0, 'aria-label': name });
  let putBack = null;
  slider.addEventListener('pointerdown', ({ isPrimary }) => {
    if (isPrimary) putBack = keep();
  });
  // The browser takes the finger away when it scrolls the page, and by then the handle has moved already.
  slider.addEventListener('pointercancel', ({ isPrimary }) => isPrimary && putBack?.());
  const scale = make('div', { class: 'scale' }, slider);
  const texts = words.map((word, index) => make('span', { style: `left:${(100 * index) / gaps}%` }, word));
  const element = make(
    'div',
    { class: 'detail-ruler', style: `--gaps:${gaps};--small:${small}` },
    scale,
    make('div', { class: 'scale-words', 'aria-hidden': 'true' }, ...texts),
  );
  return { element, slider };
}
