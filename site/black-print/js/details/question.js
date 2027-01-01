// The question of the drive of Pull the Lever: its two answers, and after the drive the line of the game for the answer, with
// "Rewind". The words are those of the game (server/src/db/dilemmas.json). Each answer is named after the track that the
// tram takes then.
import { make } from '../make.js';

const ANSWERS = {
  main: { name: 'Leave it', price: 'kills 5 people', outcome: 'Five people are gone. The lever is fine.' },
  side: { name: 'Pull it', price: 'kills 1 person', outcome: 'One person is gone. Five go home.' },
};

export function makeQuestion({ onPick, onRewind }) {
  const buttons = Object.entries(ANSWERS).map(([side, { name, price }]) => {
    const button = make(
      'button',
      { class: 'button pick', type: 'button' },
      make('b', {}, name),
      ' ',
      make('span', {}, price),
    );
    button.addEventListener('click', () => onPick(side));
    return { side, button };
  });
  const outcome = make('p', { role: 'status' });
  const rewind = make('button', { class: 'button main', type: 'button' }, 'Rewind');
  rewind.addEventListener('click', onRewind);
  const element = make(
    'div',
    { class: 'question' },
    make('div', { class: 'picks' }, ...buttons.map(({ button }) => button)),
    make('div', { class: 'after' }, outcome, rewind),
  );

  return {
    element,
    // picked: the answer, or null. isAfter: the tram was at its stop, so the line and "Rewind" take the place of the answers.
    show({ picked, isAfter, canRewind }) {
      const hadFocus = element.contains(document.activeElement);
      const wasAfter = element.hasAttribute('data-after');
      element.toggleAttribute('data-after', isAfter);
      rewind.setAttribute('aria-disabled', !canRewind);
      for (const { side, button } of buttons) {
        button.classList.toggle('main', side === picked);
        button.setAttribute('aria-disabled', picked !== null);
      }
      // The focus goes along, or the keys start at the top of the page again.
      if (hadFocus && isAfter && !wasAfter) rewind.focus({ preventScroll: true });
      if (hadFocus && !isAfter && wasAfter) buttons[0].button.focus({ preventScroll: true });
    },
    // After the drive, and only while it is true: who drags the tram back sees them stand up.
    tell(picked, areGone) {
      const line = areGone && element.hasAttribute('data-after') ? ANSWERS[picked].outcome : '';
      if (outcome.textContent !== line) outcome.textContent = line;
    },
  };
}
