// The amounts of a recipe for another number of servings, by the rules of Chef Sloth (src/amounts/amounts.js), and its check
// that finds a number in a step that would stay the same (build/stepAmounts.js, build/checkRecipe.js). Only what the lines
// of this detail need: whole numbers and the units g and ml.
const INGREDIENT = /^(\d+)(?: (g|ml)\b)? /;
// "{2}" in curly brackets, or a number with a unit, such as "250 ml"
const IN_TEXT = /\{(\d+)\}|(\d+) (g|ml)\b/g;
const NUMBER_AND_WORD = /(\d+) (\p{L}+)/gu;

const FRACTIONS = [
  { value: 0, text: '' },
  { value: 1 / 8, text: '1/8' },
  { value: 1 / 4, text: '1/4' },
  { value: 1 / 3, text: '1/3' },
  { value: 1 / 2, text: '1/2' },
  { value: 2 / 3, text: '2/3' },
  { value: 3 / 4, text: '3/4' },
  { value: 1, text: '' },
];

// Nobody weighs 187.5 g: a small amount goes in steps of 0.5 or 1, a larger one in steps of 5.
function roundWeight(value) {
  let step = 5;
  if (value < 50) step = 1;
  if (value < 10) step = 0.5;
  return String(Math.max(Math.round(value / step) * step, step));
}

// 1.5 is "1 1/2", as a cook says it.
export function roundToFraction(value) {
  if (value < 1 / 8) return '1/8';
  const whole = Math.floor(value);
  const rest = value - whole;
  const nearest = FRACTIONS.reduce((best, one) =>
    Math.abs(one.value - rest) < Math.abs(best.value - rest) ? one : best,
  );
  if (nearest.value === 1) return String(whole + 1);
  return whole === 0 ? nearest.text : `${whole} ${nearest.text}`.trim();
}

function writeAmount({ number, unit }, factor) {
  return unit ? `${roundWeight(number * factor)} ${unit}` : roundToFraction(number * factor);
}

// "egg(s)" is "egg" for one or less, and "eggs" for more.
const isPlural = ({ number, unit }, factor) => Boolean(unit) || number * factor > 1;
const writeEndings = (text, plural) => text.replace(/\(s\)/g, plural ? 's' : '');

// "2 egg(s)" for the double is { amount: "4", name: "eggs" }.
export function scaleIngredient(text, factor) {
  const [start, number, unit] = text.match(INGREDIENT);
  const amount = { number: Number(number), unit };
  return {
    amount: writeAmount(amount, factor),
    name: writeEndings(text.slice(start.length), isPlural(amount, factor)),
  };
}

// Cuts a step in pieces: [{ text: "Whisk in " }, { text: "4", isAmount: true }, { text: " eggs" }]
export function scaleText(text, factor) {
  const pieces = [];
  let end = 0;
  let plural = true;
  for (const match of text.matchAll(IN_TEXT)) {
    const amount = { number: Number(match[1] ?? match[2]), unit: match[3] };
    pieces.push({ text: writeEndings(text.slice(end, match.index), plural) });
    pieces.push({ text: writeAmount(amount, factor), isAmount: true });
    end = match.index + match[0].length;
    plural = isPlural(amount, factor);
  }
  return [...pieces, { text: writeEndings(text.slice(end), plural) }];
}

// In "Whisk in 2 eggs" the 2 never changes, but the eggs in the list do. Gives the words of the app for each such number.
export function findProblems(step, ingredients) {
  const getKey = (word) => word.replace(/s$/, '');
  const counted = ingredients
    .map((ingredient) => scaleIngredient(ingredient, 1))
    .filter(({ amount }) => /^\d+$/.test(amount))
    .map(({ name }) => getKey(name));
  return scaleText(step, 1)
    .filter(({ isAmount }) => !isAmount)
    .flatMap(({ text }) => [...text.matchAll(NUMBER_AND_WORD)])
    .filter(([, , word]) => counted.includes(getKey(word)))
    .map(
      ([words, number]) =>
        `"${words}" does not change with the servings. Write {${number}}, or write the number as a word when it must stay the same.`,
    );
}
