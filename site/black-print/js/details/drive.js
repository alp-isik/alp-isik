// The detail of Pull the Lever: one question of the game. An answer shows the plan of the drive, as outlines of the tram along
// the track that it takes, and then the tram drives through them. After that it can be dragged along its way, and the drive
// runs back. The answers stand in question.js, the people in people.js, the lever in lever.js, the tracks in tracks.js, and
// the math in tram-way.js.
import { make } from '../make.js';
import { prefersCalm } from '../motion.js';
import { getSwing, makeLever, SWING_SECONDS } from './lever.js';
import { getOutline, getViewPoses, makePaintedTram } from './painted-tram.js';
import { makePeople } from './people.js';
import { makeQuestion } from './question.js';
import { makeRails, makeSleepers, makeTurnout, SLEEPER_STEP } from './tracks.js';
import { BRANCH_X, ROUTES, SIDE_TRACK, STOP_X, TRACK_Y, WAIT_X } from './tram-way.js';

const SHARED_SLEEPERS = 4; // after the turnout, until the two tracks lie apart

// The plan: this many moments of the drive, each as long after the one before. The last one is the stop.
const MOMENTS = 9;
const PLAN_SECONDS = 1.1; // the outlines appear, and the view goes along with them
const BACK_SECONDS = 0.6; // the view goes back to the tram, before it leaves
const REWIND_SPEED = 1.3; // as in the game

// The drawing shows a part of the tracks, and goes along with the tram, as the camera of the game does.
// left, width: what shows before the drive, from the tram to the last of the five. driveWidth: what shows from the turnout
// on. On a phone that is less, so the tram gets larger there.
// planX: the view goes along the plan as far as for a tram at this x, so the front of the waiting tram stays in it.
const SCENE = { right: 2200, middleY: 350, driveHeight: 400 };
const WIDE = { left: 236, width: 1350, driveWidth: 1350, planX: 1287 };
const NARROW = { left: 250, width: 1240, driveWidth: 870, planX: WAIT_X };
const NARROW_SCREEN = '(max-width: 799px)'; // the same as in drive.css, and so are both shapes

const soften = (share) => share * share * (3 - 2 * share);

// Where the tram stands in the picture, as a share of its width: before the drive, and at its stop.
const getTramShares = ({ left, width, driveWidth }) => [
  (WAIT_X - left) / width,
  (STOP_X - (SCENE.right - driveWidth)) / driveWidth,
];

// The part of the scene that shows a tram at this x. The tram goes evenly from its first place in the picture to its last.
function getViewBox(view, x) {
  const [first, last] = getTramShares(view);
  const tramShare = first + ((last - first) * (x - WAIT_X)) / (STOP_X - WAIT_X);
  const closer = soften(Math.min(1, (x - WAIT_X) / (BRANCH_X - WAIT_X)));
  const width = view.width + (view.driveWidth - view.width) * closer;
  const height = (SCENE.driveHeight * width) / view.driveWidth;
  return `${(x - tramShare * width).toFixed(1)} ${SCENE.middleY - height / 2} ${width} ${height}`;
}

const NEAR = '800px';

const getPlan = ({ seconds, getDistanceAt, getPose, getRailY }) =>
  Array.from({ length: MOMENTS }, (_, index) => {
    const distance = getDistanceAt((seconds * (index + 1)) / MOMENTS);
    return { distance, shape: getOutline(getPose(distance), getRailY) };
  });
const PLANS = { main: getPlan(ROUTES.main), side: getPlan(ROUTES.side) };

// The paintings load when the drawing comes near.
function whenNear(element, onNear) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      onNear();
    },
    { rootMargin: NEAR },
  );
  observer.observe(element);
}

export function makeDrive() {
  // The track before the turnout belongs to both ways, and its last sleepers carry the rails of both.
  const startX = BRANCH_X - 8 * SLEEPER_STEP;
  const sharedX = BRANCH_X + SHARED_SLEEPERS * SLEEPER_STEP;
  const toMain = (from, to) => [from, to].map((x) => [x, TRACK_Y.main]);
  const sidePoints = [...SIDE_TRACK, [SCENE.right, TRACK_Y.side]];
  const turnout = makeTurnout(toMain(BRANCH_X, SCENE.right), sidePoints);
  const shared = [makeSleepers(toMain(startX, sharedX)), makeRails(toMain(startX, BRANCH_X))];
  const main = [makeSleepers(toMain(sharedX, SCENE.right)), turnout.main];
  const side = [makeSleepers(sidePoints, SHARED_SLEEPERS), turnout.side];
  shared.forEach((part) => part.toggleAttribute('data-taken', true));
  const allTracks = [shared, side, main];
  const outlines = Array.from({ length: MOMENTS }, () => make('path', { class: 'outline' }));
  const people = makePeople();
  const tram = makePaintedTram();
  const lever = makeLever();
  const focusRing = make('path', { class: 'tram-focus' });
  const scene = make(
    'svg',
    { class: 'lines scene', 'aria-hidden': 'true' },
    ...allTracks.map(([sleepers]) => sleepers),
    ...allTracks.map(([, rails]) => rails),
    ...outlines.toReversed(), // the next one lies over the later ones, so of each the front shows
    people.element,
    lever.element,
    tram.element,
    focusRing,
  );
  // It lies over the drawing and is not seen: the tram is its handle, and shows its focus.
  const slider = make('input', { type: 'range', min: 0, max: 100, 'aria-label': 'The place of the tram' });
  const hint = make('p', { class: 'drag-hint', hidden: true }, 'Drag the tram');
  const question = makeQuestion({ onPick: pick, onRewind: rewind });
  const view = make('div', { class: 'view', 'data-untouched': true }, scene, slider, hint);

  let phase; // rest, hold (a hand has the lever), pull, plan, drive, stop, rewind or back (the lever swings back)
  let picked = null; // the answer: the track that the tram takes, main or side
  let route = ROUTES.main;
  let leverShare = 0; // how far the lever is over
  let distance = 0; // how far the tram is on its way
  let lookX = WAIT_X; // the view stands where it shows a tram at this x
  let planned = 0; // how many outlines there are
  let hasDragged = false;
  let frame = 0;

  const getView = () => (matchMedia(NARROW_SCREEN).matches ? NARROW : WIDE);

  function draw() {
    scene.setAttribute('viewBox', getViewBox(getView(), lookX));
    const pose = route.getPose(distance);
    tram.setPoses(getViewPoses(pose, route.getRailY));
    focusRing.setAttribute('d', getOutline(pose, route.getRailY));
    question.tell(picked, people.show(picked, distance));
    outlines.forEach((outline, index) => {
      outline.toggleAttribute('data-planned', index < planned);
      outline.toggleAttribute('data-passed', PLANS[picked ?? 'main'][index].distance <= distance);
    });
  }

  function setDistance(value) {
    distance = value;
    lookX = route.getPose(distance).x;
    slider.value = (100 * distance) / route.length;
    slider.setAttribute('aria-valuetext', `${slider.value}% of the way`);
    draw();
  }

  // The blades go with the lever, and the track that they lead to lights up.
  function setLever(share) {
    leverShare = share;
    lever.setShare(share);
    turnout.setBlades(Math.min(1, Math.max(0, share)));
    main.forEach((part) => part.toggleAttribute('data-taken', share < 0.5));
    side.forEach((part) => part.toggleAttribute('data-taken', share >= 0.5));
  }

  function setPhase(value) {
    phase = value;
    const canDrag = ['drive', 'stop', 'rewind'].includes(phase);
    view.dataset.phase = phase;
    slider.disabled = !canDrag;
    hint.hidden = phase !== 'stop' || hasDragged;
    question.show({ picked, isAfter: ['stop', 'rewind', 'back'].includes(phase), canRewind: phase === 'stop' });
  }

  function setPicked(side) {
    picked = side;
    if (!side) return view.removeAttribute('data-picked');
    route = ROUTES[side];
    view.dataset.picked = side;
    PLANS[side].forEach(({ shape }, index) => outlines[index].setAttribute('d', shape));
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
    cancelAnimationFrame(frame);
    planned = 0;
    setPicked(null);
    setLever(0);
    setPhase('rest');
    setDistance(0);
  }

  function stop() {
    cancelAnimationFrame(frame);
    planned = MOMENTS;
    setLever(picked === 'side' ? 1 : 0);
    setPhase('stop');
  }

  function stopAtEnd() {
    stop();
    setDistance(route.length);
  }

  // From where it is now to one of its sides. share: 0 or 1.
  function swingLever(share, onEnd) {
    const from = leverShare;
    play(SWING_SECONDS, (now) => setLever(from + (share - from) * getSwing(now / SWING_SECONDS)), onEnd);
  }

  function pick(side) {
    if (phase !== 'rest' && phase !== 'hold') return;
    view.removeAttribute('data-untouched');
    setPicked(side);
    if (prefersCalm()) return stopAtEnd();
    if (side === 'main') return showPlan();
    setPhase('pull');
    swingLever(1, showPlan);
  }

  function swingBack() {
    if (prefersCalm()) return rest();
    setPhase('back');
    swingLever(0, rest);
  }

  function showPlan() {
    setPhase('plan');
    const { planX } = getView();
    const lookTo = (share) => (lookX = WAIT_X + (planX - WAIT_X) * soften(share));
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
    play(route.seconds, (now) => setDistance(route.getDistanceAt(now)), stopAtEnd);
  }

  function rewind() {
    if (phase !== 'stop') return;
    if (prefersCalm()) return rest();
    setPhase('rewind');
    const from = route.getSecondsAt(distance);
    const goBack = (now) => setDistance(route.getDistanceAt(Math.max(0, from - now * REWIND_SPEED)));
    play(from / REWIND_SPEED, goBack, picked === 'side' ? swingBack : rest);
  }

  lever.listen({
    canGrab: () => phase === 'rest',
    getPerPixel: () => getView().width / scene.clientWidth,
    onMove(share) {
      view.removeAttribute('data-untouched');
      setPhase('hold');
      setLever(share);
    },
    onLetGo(isPress) {
      if (isPress || leverShare >= 0.5) pick('side');
      else swingBack();
    },
  });

  function moveByHand(value) {
    hasDragged = true;
    stop();
    setDistance(value);
  }

  slider.addEventListener('input', () => moveByHand((slider.valueAsNumber / 100) * route.length));

  // The view goes along, so the tram moves less on the screen than on its way. It stays under the hand.
  tram.element.addEventListener('pointerdown', (event) => {
    if (slider.disabled || event.button !== 0) return;
    event.preventDefault();
    tram.element.setPointerCapture(event.pointerId);
    const grabbedX = route.getPose(distance).x;
    const [first, last] = getTramShares(getView());
    const perPixel = (STOP_X - WAIT_X) / (last - first) / scene.clientWidth;
    const toDistance = (clientX) => route.getDistanceAtX(grabbedX + (clientX - event.clientX) * perPixel);
    const move = ({ clientX }) => moveByHand(toDistance(clientX));
    const letGo = () => {
      tram.element.removeEventListener('pointermove', move);
      view.removeAttribute('data-dragged');
    };
    stop();
    view.toggleAttribute('data-dragged', true);
    tram.element.addEventListener('pointermove', move);
    tram.element.addEventListener('lostpointercapture', letGo, { once: true });
  });

  whenNear(scene, () => {
    tram.load();
    people.load();
    lever.load();
  });
  rest();

  return {
    parts: [
      view,
      question.element,
      make(
        'p',
        { class: 'drive-note' },
        'White outlines show the drive before the tram leaves: it is all worked out first, so it can also go back.',
      ),
    ],
    draw,
    // What nobody sees any more is over.
    onHide() {
      if (phase === 'rewind' || phase === 'back') rest();
      else if (['pull', 'plan', 'drive'].includes(phase)) stopAtEnd();
    },
  };
}
