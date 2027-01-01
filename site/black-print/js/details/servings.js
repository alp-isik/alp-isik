// The detail of Chef Sloth: pick how many people eat, and the amounts of a recipe follow, also those inside a step. Under it
// waits the recipe file, closed: a number without its curly brackets would not grow, so there the build stops, with the
// words of the app. The rules stand in amounts.js, and the lines are those of recipes/american-pancakes.md in the app, each
// with its real number.
import { make, makePlus } from '../make.js';
import { findProblems, scaleIngredient, scaleText } from './amounts.js';
import { makeScale } from './scale.js';

const FILE = 'recipes/american-pancakes.md';
const WRITTEN = 4; // the servings in the file
const [FEWEST, MOST] = [2, 12];
// Each amount is also a row of signs, for 2 people one of each: a scoop of 100 g, an egg and a glass of 125 ml. A sign is one
// line, whole or half full. What is closed in it gets the light fill, and a single stroke has no inside. left: where it
// starts, so each row stands under its words.
const INGREDIENTS = [
  {
    line: 13,
    text: '200 g flour',
    sign: {
      left: 4,
      whole: 'M5 22c4-11 22-11 26 0l-3 18H8zM5 22h26M31 25h13',
      half: 'M6.5 31h23L28 40H8zM5 22l1.5 9M31 22l-1.5 9M31 25h13',
    },
  },
  {
    line: 17,
    text: '2 egg(s)',
    sign: {
      left: 9.5,
      whole: 'M24 6c8 0 13.5 12 13.5 21a13.5 13.5 0 0 1-27 0C10.5 18 16 6 24 6z',
      half: 'M10.5 25l4.5 4 4.5-5 4.5 5 4.5-5 4.5 5 4.5-4v2a13.5 13.5 0 0 1-27 0z',
    },
  },
  {
    line: 18,
    text: '250 ml milk',
    sign: {
      left: 11.5,
      whole: 'M13 14h22l-2.4 27H15.4zM12.4 7l.6 7M35.6 7l-.6 7',
      half: 'M14.2 28h19.6l-1.2 13H15.4zM12.4 7l1.8 21M35.6 7l-1.8 21',
    },
  },
];
const PEOPLE_FOR_A_SIGN = 2;
const STEP = { line: 27, number: 3, name: 'Wet', time: '3 min' };
const STEP_TEXT = 'Whisk in {2} egg(s), 250 ml milk and the melted butter.';
const WRONG_TEXT = STEP_TEXT.replace(/[{}]/g, '');

function makeAmount({ text, sign }) {
  const words = make('p', {});
  const signs = Array.from({ length: MOST / PEOPLE_FOR_A_SIGN }, () =>
    make(
      'svg',
      { viewBox: `${sign.left} 5 42 38` },
      make('path', { class: 'whole', d: sign.whole }),
      make('path', { class: 'half', d: sign.half }),
    ),
  );
  const element = make('li', {}, words, make('div', { class: 'signs', 'aria-hidden': 'true' }, ...signs));

  // Gives the amount in words: "3 eggs".
  function show(people) {
    const { amount, name } = scaleIngredient(text, people / WRITTEN);
    words.replaceChildren(make('b', {}, amount), ` ${name}`);
    signs.forEach((one, index) => {
      const full = people / PEOPLE_FOR_A_SIGN - index;
      one.dataset.full = full >= 1 ? 'whole' : full > 0 ? 'half' : 'none';
    });
    return `${amount} ${name}`;
  }
  return { element, show };
}

function makeLine(line, ...text) {
  return make('p', { class: 'file-line' }, make('span', {}, String(line)), make('code', {}, ...text));
}

// The recipe file, and what the build says when a number in a step has lost its curly brackets.
function makeFile() {
  const stepText = make('span', {});
  // The step goes on in the file, and here it ends with its first sentence.
  const start = `${STEP.number}. ${STEP.name} (${STEP.time}): `;
  const stepLine = makeLine(STEP.line, start, stepText, ' …');
  stepLine.dataset.room = `${start}${STEP_TEXT} …`;
  const button = make('button', { class: 'button', type: 'button' });
  const fine = make('p', {}, 'The {2} in curly brackets grows with the people. A plain 2 would stay 2.');
  const [problem] = findProblems(
    WRONG_TEXT,
    INGREDIENTS.map(({ text }) => text),
  );
  const caught = make(
    'div',
    {},
    make('p', {}, make('b', {}, 'The build caught it.'), ' Nothing wrong went online. It says what to fix:'),
    make('code', {}, `${FILE}:${STEP.line} - ${problem}`),
  );
  const element = make(
    'div',
    { class: 'recipe-file', id: 'recipe-file', hidden: true },
    make(
      'div',
      {},
      make('p', { class: 'file-name' }, FILE),
      makeLine(5, `servings: ${WRITTEN}`),
      ...INGREDIENTS.map(({ line, text }) => makeLine(line, `- ${text}`)),
      stepLine,
    ),
    make('div', {}, button, make('div', { class: 'build-says', role: 'status' }, fine, caught)),
  );

  let isRight = true;
  function show() {
    stepText.textContent = isRight ? STEP_TEXT : WRONG_TEXT;
    stepLine.classList.toggle('is-on', !isRight);
    button.textContent = isRight ? 'Make a mistake in the file' : 'Fix the mistake';
    fine.toggleAttribute('data-away', !isRight);
    caught.toggleAttribute('data-away', isRight);
  }
  button.addEventListener('click', () => {
    isRight = !isRight;
    show();
  });
  show();
  return element;
}

export function makeServings() {
  const count = make('b', {});
  const { element: ruler, slider } = makeScale({
    name: 'How many people eat',
    max: MOST,
    gaps: (MOST - FEWEST) / 2,
    small: 2,
    words: ['2', '4', '6', '8', '10', '12'],
  });
  slider.min = FEWEST;
  slider.step = 1;
  slider.value = WRITTEN;
  const amounts = INGREDIENTS.map(makeAmount);
  const step = make('p', {});

  function show() {
    const people = slider.valueAsNumber;
    count.textContent = `${people} people`;
    const words = amounts.map((amount) => amount.show(people));
    slider.setAttribute('aria-valuetext', `${people} people: ${words.join(', ')}`);
    step.replaceChildren(
      ...scaleText(STEP_TEXT, people / WRITTEN).map(({ text, isAmount }) => (isAmount ? make('b', {}, text) : text)),
    );
  }
  slider.addEventListener('input', () => {
    step.classList.add('is-new'); // each new number in the step lights up, but not the first ones
    show();
  });
  show();

  const file = makeFile();
  const open = make(
    'button',
    { class: 'quiet', type: 'button', 'aria-expanded': 'false', 'aria-controls': file.id },
    'See the file',
    makePlus(),
  );
  open.addEventListener('click', () => {
    file.hidden = !file.hidden;
    open.setAttribute('aria-expanded', !file.hidden);
  });

  return {
    parts: [
      make('div', { class: 'people' }, make('p', {}, 'American pancakes for ', count), ruler),
      make('ul', { class: 'amounts' }, ...amounts.map(({ element }) => element)),
      make('div', { class: 'recipe-step' }, make('p', {}, `Step ${STEP.number}`), step),
      make(
        'div',
        { class: 'for-developers' },
        make('p', {}, 'Each recipe is one text file. A number that would not grow stops the build.'),
        open,
      ),
      file,
    ],
  };
}
