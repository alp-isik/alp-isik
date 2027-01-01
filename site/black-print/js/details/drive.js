// The detail of Pull the Lever: the whole drive of the tram, worked out before it starts. A pull of the lever shows the plan
// as outlines of the tram along the track, and then the tram drives through them. After that it can be dragged along its
// way, and the drive runs back. The math stands in tram-way.js.
import { make } from '../make.js';
import { prefersCalm } from '../motion.js';
import { getOutline, getViewPoses, makePaintedTram } from './painted-tram.js';
import {
  BRANCH_X,
  DRIVE_LENGTH,
  DRIVE_SECONDS,
  getDistanceAt,
  getDistanceAtX,
  getPlaceAside,
  getPose,
  getRailY,
  getSecondsAt,
  makeWay,
  NEAR_RAIL,
  RAIL_STEP,
  SIDE_TRACK,
  STOP_X,
  TRACK_Y,
  WAIT_X,
} from './tram-way.js';

const SHARED_SLEEPERS = 4; // after the turnout, until the two tracks lie apart
const SLEEPER_END = 36;
const [SLEEPER_STEP, SLEEPER_WIDTH] = [60, 22];

// The plan: this many moments of the drive, each as long after the one before. The last one is the stop.
const MOMENTS = 9;
const PLAN_SECONDS = 1.2; // the outlines appear, and the view goes along with them
const BACK_SECONDS = 1; // the view goes back to the tram, before it leaves
const REWIND_SPEED = 1.3; // as in the game

// The drawing shows a part of the tracks, and goes along with the tram, as the camera of the game does.
const SCENE = { left: 236, right: 2200, top: 150, height: 384 };
const [WIDE, NARROW] = [1350, 800];
const NARROW_SCREEN = '(max-width: 799px)'; // the same as in drive.css

const soften = (share) => share * share * (3 - 2 * share);

const toPath = (places) => `M${places.map((place) => place.map((value) => value.toFixed(1)).join(' ')).join('L')}`;

function makeRails(points) {
  const way = makeWay(points);
  const steps = Array.from({ length: Math.ceil(way.length / RAIL_STEP) + 1 }, (_, index) =>
    Math.min(way.length, index * RAIL_STEP),
  );
  const getRail = (aside) => toPath(steps.map((step) => getPlaceAside(way, step, aside)));
  return make(
    'g',
    { class: 'rails' },
    make('path', { d: getRail(-NEAR_RAIL) }),
    make('path', { class: 'near', d: getRail(NEAR_RAIL) }),
  );
}

// The flat boards under the rails. first: the boards before this one belong to another track.
function makeSleepers(points, first = 0) {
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

const plan = Array.from({ length: MOMENTS }, (_, index) => {
  const distance = getDistanceAt((DRIVE_SECONDS * (index + 1)) / MOMENTS);
  return { distance, shape: getOutline(getPose(distance), getRailY) };
});

export function makeDrive() {
  // The track before the turnout belongs to both ways, and its last sleepers carry the rails of both.
  const startX = BRANCH_X - 8 * SLEEPER_STEP;
  const sharedX = BRANCH_X + SHARED_SLEEPERS * SLEEPER_STEP;
  const toMain = (from, to) => [from, to].map((x) => [x, TRACK_Y.main]);
  const sidePoints = [...SIDE_TRACK, [SCENE.right, TRACK_Y.side]];
  const shared = [makeSleepers(toMain(startX, sharedX)), makeRails(toMain(startX, BRANCH_X))];
  const main = [makeSleepers(toMain(sharedX, SCENE.right)), makeRails(toMain(BRANCH_X, SCENE.right))];
  const side = [makeSleepers(sidePoints, SHARED_SLEEPERS), makeRails(sidePoints)];
  shared.forEach((part) => part.toggleAttribute('data-taken', true));
  const allTracks = [shared, side, main];
  const outlines = plan.map(({ shape }) => make('path', { class: 'outline', d: shape }));
  const tram = makePaintedTram();
  const focusRing = make('path', { class: 'tram-focus' });
  const scene = make(
    'svg',
    { class: 'lines scene', 'aria-hidden': 'true' },
    ...allTracks.map(([sleepers]) => sleepers),
    ...allTracks.map(([, rails]) => rails),
    ...outlines.toReversed(), // the next one lies over the later ones, so of each the front shows
    tram.element,
    focusRing,
  );
  // It lies over the drawing and is not seen: the tram is its handle, and shows its focus.
  const slider = make('input', { type: 'range', min: 0, max: 100, 'aria-label': 'The place of the tram' });
  const hint = make('p', { class: 'drag-hint', hidden: true }, 'Drag the tram');
  const view = make('div', { class: 'view' }, scene, slider, hint);

  const leverIcon = make(
    'svg',
    { viewBox: '0 0 64 48', 'aria-hidden': 'true' },
    make('g', { class: 'stick' }, make('path', { d: 'M32 38V12' }), make('circle', { cx: 32, cy: 9, r: 5 })),
    make('path', { class: 'base', d: 'M14 46V38Q14 34 18 34H46Q50 34 50 38V46Z' }),
  );
  const leverWord = make('span', {});
  const lever = make('button', { class: 'button main lever', type: 'button' }, leverIcon, leverWord);

  let phase; // rest, plan, drive, stop or rewind
  let distance = 0; // how far the tram is on its way
  let lookX = WAIT_X; // the view stands where it shows a tram at this x
  let planned = 0; // how many outlines there are
  let hasDragged = false;
  let frame = 0;

  const getWidth = () => (matchMedia(NARROW_SCREEN).matches ? NARROW : WIDE);

  function draw() {
    const width = getWidth();
    const left = SCENE.left + ((SCENE.right - SCENE.left - width) * (lookX - WAIT_X)) / (STOP_X - WAIT_X);
    scene.setAttribute('viewBox', `${left.toFixed(1)} ${SCENE.top} ${width} ${SCENE.height}`);
    const pose = getPose(distance);
    tram.setPoses(getViewPoses(pose, getRailY));
    focusRing.setAttribute('d', getOutline(pose, getRailY));
    outlines.forEach((outline, index) => {
      outline.toggleAttribute('data-planned', index < planned);
      outline.toggleAttribute('data-passed', plan[index].distance <= distance);
    });
  }

  function setDistance(value) {
    distance = value;
    lookX = getPose(distance).x;
    slider.value = (100 * distance) / DRIVE_LENGTH;
    slider.setAttribute('aria-valuetext', `${slider.value}% of the way`);
    draw();
  }

  function setPhase(value) {
    phase = value;
    const isAtRest = phase === 'rest';
    const canDrag = phase !== 'rest' && phase !== 'plan';
    view.toggleAttribute('data-can-drag', canDrag);
    slider.disabled = !canDrag;
    hint.hidden = phase !== 'stop' || hasDragged;
    lever.toggleAttribute('data-pulled', !isAtRest && phase !== 'rewind');
    if (isAtRest || phase === 'stop') leverWord.textContent = isAtRest ? 'Pull the lever' : 'Rewind';
    lever.setAttribute('aria-disabled', !isAtRest && phase !== 'stop');
    main.forEach((part) => part.toggleAttribute('data-taken', isAtRest));
    side.forEach((part) => part.toggleAttribute('data-taken', !isAtRest));
  }

  // Runs onFrame with the seconds since now, until they are over.
  function play(seconds, onFrame, onEnd) {
    const began = performance.now();
    const step = (at) => {
      const now = Math.min(seconds, Math.max(0, at - began) / 1000);
      onFrame(now);
      if (now < seconds) frame = requestAnimationFrame(step);
      else onEnd();
    };
    frame = requestAnimationFrame(step);
  }

  function rest() {
    planned = 0;
    setPhase('rest');
    setDistance(0);
  }

  function stop() {
    cancelAnimationFrame(frame);
    planned = MOMENTS;
    setPhase('stop');
  }

  function stopAtEnd() {
    stop();
    setDistance(DRIVE_LENGTH);
  }

  function showPlan() {
    setPhase('plan');
    const lookTo = (share) => (lookX = WAIT_X + (STOP_X - WAIT_X) * soften(share));
    play(
      PLAN_SECONDS + BACK_SECONDS,
      (now) => {
        planned = Math.min(MOMENTS, Math.ceil((MOMENTS * now) / PLAN_SECONDS));
        lookTo(now < PLAN_SECONDS ? now / PLAN_SECONDS : 1 - (now - PLAN_SECONDS) / BACK_SECONDS);
        draw();
      },
      drive,
    );
  }

  function drive() {
    setPhase('drive');
    play(DRIVE_SECONDS, (now) => setDistance(getDistanceAt(now)), stopAtEnd);
  }

  function rewind() {
    setPhase('rewind');
    const from = getSecondsAt(distance);
    play(from / REWIND_SPEED, (now) => setDistance(getDistanceAt(Math.max(0, from - now * REWIND_SPEED))), rest);
  }

  lever.addEventListener('click', () => {
    if (phase === 'rest') return prefersCalm() ? stopAtEnd() : showPlan();
    if (phase === 'stop') return prefersCalm() ? rest() : rewind();
  });

  function moveByHand(value) {
    hasDragged = true;
    stop();
    setDistance(value);
  }

  slider.addEventListener('input', () => moveByHand((slider.valueAsNumber / 100) * DRIVE_LENGTH));

  // The view goes along, so the tram moves less on the screen than on its way. It stays under the hand.
  tram.element.addEventListener('pointerdown', (event) => {
    if (slider.disabled || event.button !== 0) return;
    event.preventDefault();
    tram.element.setPointerCapture(event.pointerId);
    const grabbedX = getPose(distance).x;
    const width = getWidth();
    const seen = 1 - (SCENE.right - SCENE.left - width) / (STOP_X - WAIT_X);
    const perPixel = width / scene.clientWidth / seen;
    const move = ({ clientX }) => moveByHand(getDistanceAtX(grabbedX + (clientX - event.clientX) * perPixel));
    const letGo = () => {
      tram.element.removeEventListener('pointermove', move);
      view.removeAttribute('data-dragged');
    };
    stop();
    view.toggleAttribute('data-dragged', true);
    tram.element.addEventListener('pointermove', move);
    tram.element.addEventListener('lostpointercapture', letGo, { once: true });
  });

  tram.loadNear(scene);
  rest();

  return {
    parts: [
      view,
      make(
        'div',
        { class: 'controls' },
        lever,
        make(
          'p',
          {},
          'Place and tilt are ready for every moment before the first frame, so the drive also runs backwards.',
        ),
      ),
    ],
    draw,
    // What nobody sees any more is over.
    onHide() {
      if (phase === 'rewind') {
        cancelAnimationFrame(frame);
        rest();
      } else if (phase === 'plan' || phase === 'drive') stopAtEnd();
    },
  };
}
