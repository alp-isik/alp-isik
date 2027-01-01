// The detail of ChoreLog, a story in two presses: a chore goes to the server, its answer gets lost, and the phone sends it
// again. The server has it already, so it counts once.
// The rules are those of the app: both tries carry the same random id (frontend/src/chores/sendLog.js), and the server looks
// for that id before it saves (findSentLog in backend/services/completion.js).
import { make } from '../make.js';
import { prefersCalm, wait } from '../motion.js';

const FLY_MS = 900;
const LOOK_MS = 700; // to read what is new before the next thing moves
const FALL_MS = 800;
const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';

const makeCard = () =>
  make('div', { class: 'chore-card' }, make('b', {}, 'Take out the trash'), make('span', {}, '3 pts'));

function makeCount(name) {
  const number = make('b', {}, '0');
  return { element: make('p', { class: 'tally' }, make('span', {}, name), number), number };
}

// The same words twice, each time one half of them: whole until they come apart.
const makeAnswer = (words) =>
  make('div', { class: 'answer' }, ...['left', 'right'].map((side) => make('span', { class: side }, words)));

export function makeDoubleLog() {
  let step = 'start'; // start, busy, lost or done

  const button = make('button', { class: 'button main', type: 'button' }, 'Log a chore');
  const phoneCard = makeCard();
  const phoneSays = make('p', { class: 'says' });
  const phone = make(
    'div',
    { class: 'device phone' },
    make('h5', {}, 'Your phone'),
    make('div', { class: 'slot' }, phoneCard),
    phoneSays,
    button,
  );
  const signal = make('p', { class: 'signal' });
  const wire = make('div', { class: 'wire' }, make('i', {}), make('i', {}), signal);
  const slot = make('div', { class: 'slot' });
  const serverSays = make('p', { class: 'says' });
  const server = make('div', { class: 'device server' }, make('h5', {}, 'The server'), slot, serverSays);
  const sent = makeCount('Sent');
  const counted = makeCount('Counted');
  const status = make('p', { class: 'for-reader', role: 'status' });

  function setStep(next, label) {
    step = next;
    button.textContent = label;
    button.setAttribute('aria-disabled', step === 'busy');
    button.classList.toggle('main', step !== 'done');
  }

  function setSignal(state, words) {
    wire.dataset.signal = state;
    signal.textContent = words;
  }

  function startAgain() {
    slot.replaceChildren();
    for (const one of [sent, counted]) one.number.textContent = '0';
    for (const one of [phoneSays, serverSays, status]) one.textContent = '';
    setSignal('weak', 'Weak signal');
  }

  // A copy of the card flies from the phone into the place on the server. A card that is there already lies under it.
  async function sendCard() {
    sent.number.textContent = Number(sent.number.textContent) + 1;
    const card = makeCard();
    const [from, to] = [phoneCard, slot].map((one) => one.getBoundingClientRect());
    if (prefersCalm()) {
      await wait(LOOK_MS);
      slot.replaceChildren(card);
      return;
    }
    slot.append(card);
    const start = `translate(${from.x - to.x}px, ${from.y - to.y}px)`;
    await card.animate({ transform: [start, 'none'] }, { duration: FLY_MS, easing: EASE }).finished;
    slot.replaceChildren(card);
  }

  // The answer goes along the wire, from 0 at the server to 1 at the phone.
  async function sendAnswer(words, end) {
    const answer = makeAnswer(words);
    wire.append(answer);
    if (prefersCalm()) {
      answer.style.setProperty('--at', 0.5);
      await wait(FLY_MS);
    } else {
      answer.style.setProperty('--at', end);
      await answer.animate({ '--at': [0, end] }, { duration: FLY_MS * Math.max(end, 0.75), easing: EASE }).finished;
    }
    return answer;
  }

  async function sendFirst() {
    setStep('busy', 'Sending…');
    status.textContent = 'Your phone sends the chore.';
    await sendCard();
    counted.number.textContent = '1';
    serverSays.textContent = 'Saved';
    status.textContent = 'The server saves it, and answers.';
    await wait(LOOK_MS);

    const answer = await sendAnswer('Saved', 0.5);
    setSignal('lost', 'Signal lost');
    answer.classList.add('is-lost');
    await wait(FALL_MS);
    answer.remove();
    phoneSays.textContent = 'Not logged: no connection.';
    serverSays.textContent = 'Saved. Your phone does not know.';
    status.textContent =
      'The answer gets lost. The server has the chore, but the phone says: Not logged, no connection.';
    setStep('lost', 'Try again');
  }

  async function sendSecond() {
    setStep('busy', 'Sending…');
    phoneSays.textContent = '';
    serverSays.textContent = '';
    setSignal('back', 'Signal is back');
    status.textContent = 'Your phone sends the same chore again.';
    await sendCard();
    serverSays.textContent = 'Already have it';
    status.textContent = 'The server already has it, and saves nothing new.';
    await wait(LOOK_MS);

    const answer = await sendAnswer('Already have it', 1);
    answer.remove();
    phoneSays.textContent = '+3 pts';
    status.textContent = 'The answer arrives: 3 points. Sent 2, counted 1.';
    setStep('done', 'Play again');
  }

  button.addEventListener('click', () => {
    if (step === 'busy') return;
    if (step === 'lost') return sendSecond();
    startAgain();
    sendFirst();
  });
  startAgain();

  return { parts: [sent.element, phone, wire, server, counted.element, status] };
}
