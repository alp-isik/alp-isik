// The people of the question of Pull the Lever, tied to the tracks as in the game: five on the main track, one on the side
// track. Where each one is follows only from how far the tram is, so they fall when it drives and stand up when it goes
// back. They fly as in the game (scene/motion/flight.js), but there is no blood. All lengths are in the units of the game.
import { findFile, make } from '../make.js';
import { getFrontX } from './painted-tram.js';
import { ROUTES } from './tram-way.js';

// The paintings are one file: a column for each person, a row for each face.
const CELL = { width: 72, height: 124 };
const FACES = ['calm', 'scared', 'gone'];
const SHEET = { width: 6 * CELL.width, height: FACES.length * CELL.height };
const MIDDLE = 57; // from the soles up to the middle of a person, around which they turn
const SOLES_UNDER_RAIL = 15.5; // the soles are this far under the near rail
const HALF_WIDTH = 29; // from the middle of a person to the side that the tram touches

const FLIGHT_SECONDS = 0.65;
const FLIGHT_HEIGHT = { main: 16, side: 60 }; // over the main track is less room
const TOUCHDOWN = 0.75; // after this share of the flight they touch the ground, and then they hop once
const HOP = 0.12;
const LYING_SCALE = 1.17; // who lies on the ground is seen in full length

// x: where they are tied, all behind the turnout, and the one next to the middle of the five. to: where they land, next to the stop of
// the tram, and how far they are turned there.
const PEOPLE = {
  main: [
    { x: 1160, to: [1538, 190, -4] },
    { x: 1230, to: [1668, 187, 3] },
    { x: 1300, to: [1472, 247, 4] },
    { x: 1370, to: [1600, 244, -3] },
    { x: 1440, to: [1728, 248, 2] },
  ],
  side: [{ x: 1300, to: [1640, 390, -5] }],
};

const getArc = (share) => 4 * share * (1 - share);

function getHeight(share) {
  if (share < TOUCHDOWN) return getArc(share / TOUCHDOWN);
  return HOP * getArc((share - TOUCHDOWN) / (1 - TOUCHDOWN));
}

// share: from 0, tied to the track, to 1, on the ground.
function getFlight({ x, y, to: [toX, toY, tilt], height }, share) {
  const way = 1 - (1 - share) ** 2.5; // fast at the hit, then slower
  const turn = Math.sin((Math.min(1, share / TOUCHDOWN) * Math.PI) / 2) * (90 + tilt);
  const scale = 1 + (LYING_SCALE - 1) * Math.min(1, share / 0.4);
  const place = [x + (toX - x) * way, y + (toY - y) * way - height * getHeight(share)];
  return `translate(${place.map((value) => value.toFixed(1)).join(' ')}) rotate(${turn.toFixed(1)}) scale(${scale.toFixed(3)})`;
}

function makePerson(side, { x, to }, column) {
  const { getRailY, getDistanceAtX, getSecondsAt } = ROUTES[side];
  const image = make('image', SHEET);
  const box = { x: -CELL.width / 2, y: MIDDLE + 1 - CELL.height, ...CELL };
  const face = make('svg', box, image);
  const spot = { x, y: getRailY(x) + SOLES_UNDER_RAIL - MIDDLE, to, height: FLIGHT_HEIGHT[side] };
  const hitSeconds = getSecondsAt(getDistanceAtX(x - HALF_WIDTH, (pose) => getFrontX(pose, getRailY)));
  return { side, element: make('g', { class: 'tied-person' }, face), image, face, column, spot, hitSeconds };
}

export function makePeople() {
  const people = [...PEOPLE.main, ...PEOPLE.side].map((person, column) =>
    makePerson(column < PEOPLE.main.length ? 'main' : 'side', person, column),
  );
  return {
    element: make('g', {}, ...people.map(({ element }) => element)),
    // picked: the track that the tram takes, or null before an answer. distance: how far the tram is on it.
    // Says whether everybody on it is hit.
    show(picked, distance) {
      const seconds = picked ? ROUTES[picked].getSecondsAt(distance) : 0;
      const shares = people.map(({ side, element, face, column, spot, hitSeconds }) => {
        const isInDanger = side === picked;
        const share = isInDanger ? Math.min(1, Math.max(0, (seconds - hitSeconds) / FLIGHT_SECONDS)) : 0;
        element.setAttribute('transform', getFlight(spot, share));
        const row = FACES.indexOf(share === 1 ? 'gone' : isInDanger ? 'scared' : 'calm');
        face.setAttribute('viewBox', `${column * CELL.width} ${row * CELL.height} ${CELL.width} ${CELL.height}`);
        return isInDanger ? share : 1;
      });
      return picked !== null && shares.every((share) => share === 1);
    },
    load() {
      for (const { image } of people) image.setAttribute('href', findFile('img/pull-the-lever/drive-people.webp'));
    },
  };
}
