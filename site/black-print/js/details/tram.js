// The tram of Pull the Lever from its side, as a technical drawing: two joined cars with the bellows between them, each on
// one bogie. Its parts stand where the painted tram of the game has them. x goes from the middle of the tram, y up from the rail.
import { make } from '../make.js';

export const WHEEL_GAP = 36; // between the two wheels of a bogie

const WINDOWS = [23, 57, 91];
const DOOR_GLASS = [130, 145];

// A box with round corners: its left top corner, its size and its corners.
const box = (x, y, width, height, r) =>
  `M${x + r} ${y}h${width - 2 * r}q${r} 0 ${r} ${r}v${height - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - width}` +
  `q${-r} 0 ${-r} ${-r}v${2 * r - height}q0 ${-r} ${r} ${-r}z`;

const CAR = {
  outline: [
    box(50, -141, 46, 13, 3), // on the roof
    'M14 -128H150Q161 -128 163 -116L168 -62V-33L165 -21Q164 -17 160 -17H14Z',
  ].join(''),
  thin: ['M56 -134H90', 'M14 -119H162M14 -33H168', `${box(126, -113, 33, 80, 3)}M142.5 -113V-33`].join(''),
  stripe: 'M14 -61H126V-51H14ZM159 -61H168V-51H159Z', // up to the door, and behind it
  glass: [...WINDOWS.map((x) => box(x, -107, 28, 36, 5)), ...DOOR_GLASS.map((x) => box(x, -107, 10, 42, 3))].join(''),
};
const BELLOWS = { outline: 'M-14 -122H14V-19H-14Z', folds: 'M-7 -122V-19M0 -122V-19M7 -122V-19' };
const PANTOGRAPH = {
  arms: 'M-85 -144L-96 -156L-77 -168M-61 -144L-50 -156L-69 -168',
  head: 'M-92 -144H-54M-94 -165L-89 -169H-57L-52 -165',
};

const draw = (kind, d) => make('path', { class: kind, d });

function makeCar(...lights) {
  return [
    draw('outline', CAR.outline),
    draw('stripe', CAR.stripe),
    draw('thin', CAR.thin),
    draw('glass', CAR.glass),
    ...lights,
  ];
}

// Its middle stands on the rail. The flange, the rim that keeps a wheel on the rail, goes a little below the top of it.
function makeBogie() {
  const wheels = [-WHEEL_GAP / 2, WHEEL_GAP / 2].flatMap((cx) => [
    make('circle', { class: 'flange', cx, cy: -10, r: 12 }),
    make('circle', { class: 'wheel', cx, cy: -10, r: 9.5 }),
    make('circle', { class: 'hub', cx, cy: -10, r: 2.5 }),
  ]);
  return make('g', {}, draw('frame', 'M-18 -10H18'), ...wheels);
}

// The bogies lie behind the cars, so the skirt hides the upper half of their wheels.
export function makeTram() {
  const bogies = [makeBogie(), makeBogie()];
  const element = make(
    'g',
    { class: 'tram' },
    ...bogies,
    draw('outline', BELLOWS.outline),
    draw('thin', BELLOWS.folds),
    draw('arms', PANTOGRAPH.arms),
    draw('outline', PANTOGRAPH.head),
    make('g', { transform: 'scale(-1 1)' }, ...makeCar()),
    make('g', {}, ...makeCar(draw('lamp', box(161, -47, 7, 9, 3)))),
  );
  return { element, bogies };
}
