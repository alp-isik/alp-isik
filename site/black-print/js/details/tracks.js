// The drawn tracks of the drive of Pull the Lever: the rails, the boards under them, and the blades of the turnout, which
// lead the wheels to one track or the other. All lengths are in the units of the game.
import { make } from '../make.js';
import { BRANCH_X, getPlaceAside, makeWay, NEAR_RAIL, RAIL_STEP, TRACK_Y } from './tram-way.js';

export const SLEEPER_STEP = 60;
const SLEEPER_WIDTH = 22;
const SLEEPER_END = 36;
// The blades turn around their heel. The open one lies this far from its rail at the tip.
const HEEL_X = BRANCH_X + 190;
export const BLADE_GAP = 16;

const toPath = (places) => `M${places.map((place) => place.map((value) => value.toFixed(1)).join(' ')).join('L')}`;

function getRails(points) {
  const way = makeWay(points);
  const steps = Array.from({ length: Math.ceil(way.length / RAIL_STEP) + 1 }, (_, index) =>
    Math.min(way.length, index * RAIL_STEP),
  );
  return [-NEAR_RAIL, NEAR_RAIL].map((aside) => steps.map((step) => getPlaceAside(way, step, aside)));
}

const makeRail = (points, name) => make('path', { class: name, d: toPath(points) });

export function makeRails(points) {
  const [far, near] = getRails(points);
  return make('g', { class: 'rails' }, makeRail(far), makeRail(near, 'near'));
}

// The flat boards under the rails. first: the boards before this one belong to another track.
export function makeSleepers(points, first = 0) {
  const way = makeWay(points);
  const boards = Array.from({ length: Math.floor(way.length / SLEEPER_STEP) }, (_, index) => {
    const [from, to] = [-SLEEPER_WIDTH / 2, SLEEPER_WIDTH / 2].map((side) => (index + 0.5) * SLEEPER_STEP + side);
    const corners = [
      [from, -SLEEPER_END],
      [to, -SLEEPER_END],
      [to, SLEEPER_END],
      [from, SLEEPER_END],
    ];
    return `${toPath(corners.map(([distance, aside]) => getPlaceAside(way, distance, aside)))}Z`;
  });
  return make('path', { class: 'sleepers', d: boards.slice(first).join('') });
}

// The rails of the two ways after the turnout. The outer rail of each way lies still, and the inner one starts with a
// blade: the one of the way that is set touches the outer rail of the other way, so the wheels go over.
export function makeTurnout(mainPoints, sidePoints) {
  const [mainFar, mainNear] = getRails(mainPoints);
  const [sideFar, sideNear] = getRails(sidePoints);
  const cut = (rail, name) => {
    const heel = rail.findIndex(([x]) => x >= HEEL_X);
    return [makeRail(rail.slice(0, heel + 1), name), makeRail(rail.slice(heel), name)];
  };
  const [mainBlade, mainRest] = cut(mainNear, 'near');
  const [sideBlade, sideRest] = cut(sideFar);
  // A blade leans, so its tip lies lower by this much and its heel stays.
  const lean = (blade, lower) => {
    const slope = lower / (BRANCH_X - HEEL_X);
    blade.setAttribute('transform', `matrix(1 ${slope.toFixed(5)} 0 1 0 ${(-slope * HEEL_X).toFixed(3)})`);
  };
  return {
    main: make('g', { class: 'rails' }, makeRail(mainFar), mainBlade, mainRest),
    side: make('g', { class: 'rails' }, makeRail(sideNear, 'near'), sideBlade, sideRest),
    // share: from 0, set for the main track, to 1, set for the side track.
    setBlades(share) {
      lean(mainBlade, -BLADE_GAP * share);
      lean(sideBlade, BLADE_GAP * (1 - share));
    },
  };
}

// The place of the far blade at its tip: there the rod of the lever holds both.
export const getFarBladeY = (share) => TRACK_Y.main - NEAR_RAIL + BLADE_GAP * (1 - share);
