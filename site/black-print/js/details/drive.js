// The detail of Pull the Lever: a pull of the lever turns the switch and shows the plan of the drive, as outlines of the tram
// along the track, and then the tram drives through them. After that it can be dragged along its way, and the drive runs
// back. The lever stands in lever.js, the tracks in tracks.js, and the math in tram-way.js.
import { make } from '../make.js';
import { prefersCalm } from '../motion.js';
import { getSwing, makeLever, SWING_SECONDS } from './lever.js';
import { getOutline, getViewPoses, makePaintedTram } from './painted-tram.js';
import { makeRails, makeSleepers, makeTurnout, SLEEPER_STEP } from './tracks.js';
import {
  BRANCH_X,
  DRIVE_LENGTH,
  DRIVE_SECONDS,
  getDistanceAt,
  getDistanceAtX,
  getPose,
  getRailY,
  getSecondsAt,
  SIDE_TRACK,
  STOP_X,
  TRACK_Y,
  WAIT_X,
} from './tram-way.js';

const SHARED_SLEEPERS = 4; // after the turnout, until the two tracks lie apart

// The plan: this many moments of the drive, each as long after the one before. The last one is the stop.
const MOMENTS = 9;
const PLAN_SECONDS = 1.1; // the outlines appear, and the view goes along with them
const BACK_SECONDS = 0.6; // the view goes back to the tram, before it leaves
const REWIND_SPEED = 1.3; // as in the game

// The drawing shows a part of the tracks, and goes along with the tram, as the camera of the game does.
const SCENE = { left: 236, right: 2200, top: 150 };
// On a narrow screen there is room for the word under the lever. Both are the same in drive.css.
const WIDE = { width: 1350, height: 400 };
const NARROW = { width: 800, height: 520 };
const PLAN_LEFT = 530; // the view goes along the plan only this far, so the front of the waiting tram stays in it
const NARROW_SCREEN = '(max-width: 799px)'; // the same as in drive.css

const soften = (share) => share * share * (3 - 2 * share);

const NEAR = '800px';

const plan = Array.from({ length: MOMENTS }, (_, index) => {
  const distance = getDistanceAt((DRIVE_SECONDS * (index + 1)) / MOMENTS);
  return { distance, shape: getOutline(getPose(distance), getRailY) };
});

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
  const outlines = plan.map(({ shape }) => make('path', { class: 'outline', d: shape }));
  const tram = makePaintedTram();
  const lever = makeLever();
  const focusRing = make('path', { class: 'tram-focus' });
  const scene = make(
    'svg',
    { class: 'lines scene', 'aria-hidden': 'true' },
    ...allTracks.map(([sleepers]) => sleepers),
    ...allTracks.map(([, rails]) => rails),
    ...outlines.toReversed(), // the next one lies over the later ones, so of each the front shows
    lever.element,
    tram.element,
    focusRing,
  );
  // It lies over the drawing and is not seen: the tram is its handle, and shows its focus.
  const slider = make('input', { type: 'range', min: 0, max: 100, 'aria-label': 'The place of the tram' });
  const hint = make('p', { class: 'drag-hint', hidden: true }, 'Drag the tram');
  // The word at the lever is the button of both. The painted one is for a hand.
  const button = make('button', { class: 'button lever-word', type: 'button' });
  const view = make('div', { class: 'view', 'data-untouched': true }, scene, slider, hint, button);

  let phase; // rest, hold (a hand has the lever), pull, plan, drive, stop, rewind or back (the lever swings back)
  let leverShare = 0; // how far the lever is over
  let distance = 0; // how far the tram is on its way
  let lookX = WAIT_X; // the view stands where it shows a tram at this x
  let planned = 0; // how many outlines there are
  let hasDragged = false;
  let frame = 0;

  const getSize = () => (matchMedia(NARROW_SCREEN).matches ? NARROW : WIDE);
  const getLastLeft = () => SCENE.right - SCENE.left - getSize().width; // how far the view can go

  function draw() {
    const { width, height } = getSize();
    const left = SCENE.left + (getLastLeft() * (lookX - WAIT_X)) / (STOP_X - WAIT_X);
    scene.setAttribute('viewBox', `${left.toFixed(1)} ${SCENE.top} ${width} ${height}`);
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
    if (phase === 'rest') button.textContent = 'Pull the lever';
    if (phase === 'stop') button.textContent = 'Rewind';
    button.classList.toggle('main', button.textContent === 'Rewind');
    button.setAttribute('aria-disabled', phase !== 'rest' && phase !== 'stop');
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
    setLever(0);
    setPhase('rest');
    setDistance(0);
  }

  function stop() {
    cancelAnimationFrame(frame);
    planned = MOMENTS;
    setLever(1);
    setPhase('stop');
  }

  function stopAtEnd() {
    stop();
    setDistance(DRIVE_LENGTH);
  }

  // From where it is now to one of its sides. share: 0 or 1.
  function swingLever(share, onEnd) {
    const from = leverShare;
    play(SWING_SECONDS, (now) => setLever(from + (share - from) * getSwing(now / SWING_SECONDS)), onEnd);
  }

  function pull() {
    view.removeAttribute('data-untouched');
    if (prefersCalm()) return stopAtEnd();
    setPhase('pull');
    swingLever(1, showPlan);
  }

  function swingBack() {
    if (prefersCalm()) return rest();
    setPhase('back');
    swingLever(0, rest);
  }

  function showPlan() {
    setLever(1);
    setPhase('plan');
    const farthest = ((PLAN_LEFT - SCENE.left) * (STOP_X - WAIT_X)) / getLastLeft();
    const lookTo = (share) => (lookX = WAIT_X + farthest * soften(share));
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
    play(from / REWIND_SPEED, (now) => setDistance(getDistanceAt(Math.max(0, from - now * REWIND_SPEED))), swingBack);
  }

  function press() {
    if (phase === 'rest') return pull();
    if (phase === 'stop') return prefersCalm() ? rest() : rewind();
  }

  button.addEventListener('click', press);

  lever.listen({
    canGrab: () => phase === 'rest' || phase === 'stop',
    getPerPixel: () => getSize().width / scene.clientWidth,
    onMove(share) {
      if (phase === 'stop') return; // it goes back only after the tram
      view.removeAttribute('data-untouched');
      setPhase('hold');
      setLever(share);
    },
    onLetGo(isPress) {
      if (isPress) return press();
      if (phase !== 'hold') return;
      if (leverShare >= 0.5) pull();
      else swingBack();
    },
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
    const seen = 1 - getLastLeft() / (STOP_X - WAIT_X);
    const perPixel = getSize().width / scene.clientWidth / seen;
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

  whenNear(scene, () => {
    tram.load();
    lever.load();
  });
  rest();

  return {
    parts: [
      view,
      make(
        'p',
        { class: 'drive-note' },
        'The game works out the whole drive before the tram leaves, so the tram can also go back.',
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
