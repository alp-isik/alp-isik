// The things on the desk: their pictures, their small moves, the puzzle cube, and the speaker, which is the sound switch.
import { setPicture } from './pictures.js';
import { play, setSound } from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const deskPictures = [...document.querySelectorAll('.desk img[data-day]')];
// Only the things that this layout shows: a phone has no desk.
export const loadDesk = () => Promise.all(deskPictures.filter((img) => img.getClientRects().length).map(setPicture));
addEventListener('resize', loadDesk);

// Plays the small move of a thing once, and its sound if it has one.
function touch(selector, className, sound) {
  const thing = document.querySelector('.thing' + selector);
  thing.addEventListener('click', () => {
    if (!calm.matches) thing.classList.add(className);
    if (sound) playSound(sound);
  });
  thing.addEventListener(
    'animationend',
    (e) => (e.target.tagName !== 'I' || !e.target.nextElementSibling) && thing.classList.remove(className),
  );
}
touch('.tram', 'rolls', 'tram');
touch('.latte', 'steams');

// The puzzle cube opens large, and can be solved. Its code and its look come with the first click, not before.
const cube = document.querySelector('.cube');
cube.addEventListener('click', async (e) => {
  cube.ariaBusy = 'true';
  try {
    const { openCube } = await import('./cube.js');
    await openCube(cube, { withKeys: e.detail === 0 });
  } finally {
    cube.ariaBusy = null;
  }
});

// It starts off, and the choice is not saved: a page that makes a sound by itself is rude.
const speaker = document.querySelector('.speaker');
const isLoud = () => speaker.getAttribute('aria-checked') === 'true';

// Each sound comes out of the speaker: notes float up.
export function playSound(name) {
  if (!isLoud()) return;
  play(name);
  if (!calm.matches) speaker.classList.add('beats');
}
speaker.addEventListener(
  'animationend',
  (e) => e.target.matches('.notes svg:last-child') && speaker.classList.remove('beats'),
);
speaker.addEventListener('click', () => {
  speaker.setAttribute('aria-checked', String(setSound(!isLoud())));
  playSound('hello');
});
