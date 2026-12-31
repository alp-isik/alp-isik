// The detail of Chef Sloth: some lines of a recipe file, and next to them what the page makes of them for each number of
// servings. Without the curly brackets the build stops, with the words of the app. The rules stand in amounts.js, and the
// lines are those of recipes/american-pancakes.md in the app, each with its real number.
import { make } from '../make.js';
import { findProblems, roundToFraction, scaleIngredient, scaleText } from './amounts.js';
import { makeScale } from './frame.js';

const FILE = 'recipes/american-pancakes.md';
const WRITTEN = 4; // the servings in the file
const [FEWEST, MOST] = [2, 12];
const INGREDIENTS = [
  { line: 13, text: '200 g flour' },
  { line: 17, text: '2 egg(s)' },
  { line: 18, text: '250 ml milk' },
];
const STEP = { line: 27, number: 3, name: 'Wet', time: '3 min' };
const STEP_TEXT = 'Whisk in {2} egg(s), 250 ml milk and the melted butter.';
const REMOVE = 'Remove the curly brackets';

const joinWords = ({ amount, name }) => `${amount} ${name}`;

function makeLine(line, ...text) {
  return make('p', { class: 'file-line' }, make('span', {}, String(line)), make('code', {}, ...text));
}

export function makeServings() {
  let servings = WRITTEN;
  let hasBrackets = true;

  const stepText = make('span', {});
  // The step goes on in the file, and here it ends with its first sentence.
  const start = `${STEP.number}. ${STEP.name} (${STEP.time}): `;
  const stepLine = makeLine(STEP.line, start, stepText, ' …');
  stepLine.dataset.room = `${start}${STEP_TEXT} …`;
  const brackets = make('button', { class: 'button', type: 'button' }, REMOVE);
  const file = make(
    'div',
    { class: 'station file' },
    make('h5', {}, 'The file'),
    make('p', { class: 'file-name' }, FILE),
    makeLine(5, `servings: ${WRITTEN}`),
    ...INGREDIENTS.map(({ line, text }) => makeLine(line, `- ${text}`)),
    stepLine,
    brackets,
  );

  const title = make('p', { class: 'servings-now' });
  const { element: ruler, slider } = makeScale({
    name: 'Servings',
    max: MOST,
    gaps: (MOST - FEWEST) / 2,
    small: 2,
    words: ['2', '4', '6', '8', '10', '12'],
  });
  slider.min = FEWEST;
  slider.step = 1;
  const list = make('ul', {});
  const pageStep = make('p', {});
  const page = make(
    'div',
    { class: 'page-made' },
    title,
    ruler,
    list,
    make('p', { class: 'step-name' }, `${STEP.number}. ${STEP.name} `, make('span', {}, STEP.time)),
    pageStep,
  );
  const message = make('code', {});
  const stop = make('div', { class: 'build-stops' }, make('p', { class: 'stop-title' }, 'The build stops'), message);
  const status = make('p', { class: 'story', role: 'status' });

  function showPage() {
    const factor = servings / WRITTEN;
    title.textContent = `${servings} servings`;
    slider.value = servings;
    slider.setAttribute('aria-valuetext', `${servings} servings`);
    const scaled = INGREDIENTS.map(({ text }) => scaleIngredient(text, factor));
    list.replaceChildren(...scaled.map(({ amount, name }) => make('li', {}, make('b', {}, amount), ` ${name}`)));
    pageStep.replaceChildren(
      ...scaleText(STEP_TEXT, factor).map(({ text, isAmount }) => (isAmount ? make('b', {}, text) : text)),
    );
    const eggs = joinWords(scaled[1]);
    const share = `${roundToFraction(factor)} ${factor < 1 ? 'of' : 'times'}`;
    status.textContent =
      factor === 1
        ? `The file is written for ${WRITTEN} servings: ${eggs} in the list and in the step.`
        : `${servings} servings need ${share} the amounts in the file: ${eggs} in the list and in the step.`;
  }

  function show() {
    const text = hasBrackets ? STEP_TEXT : STEP_TEXT.replace(/[{}]/g, '');
    const problems = findProblems(
      text,
      INGREDIENTS.map((ingredient) => ingredient.text),
    );
    const isStopped = problems.length > 0;
    stepText.textContent = text;
    stepLine.classList.toggle('is-on', isStopped);
    brackets.textContent = hasBrackets ? REMOVE : 'Put them back';
    page.toggleAttribute('data-away', isStopped);
    stop.toggleAttribute('data-away', !isStopped);
    showPage();
    if (!isStopped) return;
    message.textContent = `${FILE}:${STEP.line} - ${problems[0]}`;
    status.textContent = 'The app finds the mistake while it builds its pages, so the wrong amount never goes online.';
  }

  slider.addEventListener('input', () => {
    servings = slider.valueAsNumber;
    showPage();
  });
  brackets.addEventListener('click', () => {
    hasBrackets = !hasBrackets;
    show();
  });
  show();

  return {
    parts: [
      file,
      make('div', { class: 'link', 'aria-hidden': 'true' }),
      make('div', { class: 'station' }, make('h5', {}, 'The page'), make('div', { class: 'made' }, page, stop)),
      status,
    ],
  };
}
