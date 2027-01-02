// The small prints under a big picture: a click on one makes it the big picture.
import { isNight, setPicture, warm } from './pictures.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

document.addEventListener('click', async (e) => {
  const button = e.target.closest('.row button');
  if (!button || button.getAttribute('aria-pressed') === 'true') return;
  const row = button.closest('.row');
  row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  const big = row.parentElement.querySelector('img[data-main]');
  await warm(isNight() ? button.dataset.night : button.dataset.day);
  if (button.getAttribute('aria-pressed') !== 'true') return;
  // The old picture lies on top for a moment and fades, so the light changes and nothing blinks.
  if (!calm.matches) {
    const old = big.cloneNode();
    ['data-main', 'data-day', 'data-night'].forEach((name) => old.removeAttribute(name));
    old.alt = '';
    old.className = 'old';
    big.after(old);
    old.animate({ opacity: [1, 0] }, { duration: 420, easing: 'ease-out' }).finished.finally(() => old.remove());
  }
  Object.assign(big.dataset, { day: button.dataset.day, night: button.dataset.night });
  big.alt = button.dataset.alt;
  row.parentElement.querySelector('[data-caption]').textContent = button.dataset.name;
  await setPicture(big);
});
