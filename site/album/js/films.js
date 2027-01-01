// The films of the album: a print comes alive while its page is open.
import { isNight } from './pictures.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let film = null; // { box, video }
const pauseButton = (box) => box.querySelector('.pause');

function setPaused(box, isPaused) {
  box.classList.toggle('is-paused', isPaused);
  pauseButton(box).ariaLabel = isPaused ? 'Play the film' : 'Stop the film';
}

export function stopFilm() {
  if (!film) return;
  film.video.pause();
  film.video.removeAttribute('src');
  film.video.load();
  film.video.remove();
  setPaused(film.box, false);
  film = null;
}

// The film lies over its first picture and shows when it runs, so there is never an empty hole.
function startFilm(box) {
  stopFilm();
  const video = Object.assign(document.createElement('video'), {
    muted: true,
    loop: true,
    playsInline: true,
    ariaHidden: 'true',
    tabIndex: -1,
  });
  video.src = `../films/${box.dataset.film}-${isNight() ? 'night' : 'day'}.mp4`;
  video.addEventListener('playing', () => video.classList.add('is-on'), { once: true });
  box.querySelector('img').after(video);
  film = { box, video };
  setPaused(box, false);
  // A hidden tab stops it too: it goes on when the tab is back.
  video.play().catch(() => film?.video === video && !document.hidden && setPaused(box, true));
}

// Quiet by itself for people who asked for less motion, and on a connection that saves data. A film that the
// visitor stopped stays so in the other light. box: the film of the open page, if it has one.
export function wakeFilm(box) {
  if (!box) return stopFilm();
  if (film?.box === box && film.video.src.includes(`/${box.dataset.film}-${isNight() ? 'night' : 'day'}.`)) return;
  const isStopped = box.classList.contains('is-paused') && !film?.video.error;
  if (isStopped || calm.matches || navigator.connection?.saveData) {
    stopFilm();
    return setPaused(box, true);
  }
  startFilm(box);
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('.pause');
  if (!button) return;
  const box = button.closest('.film');
  if (film?.box !== box || film.video.error) return startFilm(box);
  if (film.video.paused) film.video.play();
  else film.video.pause();
  setPaused(box, film.video.paused);
});
document.addEventListener('visibilitychange', () => {
  if (!film || film.box.classList.contains('is-paused')) return;
  if (document.hidden) film.video.pause();
  else film.video.play().catch(() => {});
});
