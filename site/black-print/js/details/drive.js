// The detail of Pull the Lever: the whole drive of the tram, worked out before it starts. The lever picks the track, and
// the ruler goes through the drive. The rules and the numbers are those of the game: where the tracks lie
// (scene/geometry.js), the speed (scene/motion/timing.js) and the wheels on the rails (scene/tram/tramPose.js). Only the
// curve is longer here, so it is never steeper than the tram is painted. All lengths are in the units of the game.
import { make } from '../make.js';
import { prefersCalm } from '../motion.js';
import { circle, line, paint } from '../shapes.js';
import { makeScale } from './frame.js';
import { getViewPoses, makePaintedTram } from './painted-tram.js';

const TRACK_Y = { main: 315, side: 485 };
const [WAIT_X, STOP_X] = [470, 1972];
// The side track leaves the main track here, on a curve: start, two control points, end.
const BRANCH_X = 692;
const CURVE = [
  [BRANCH_X, TRACK_Y.main],
  [BRANCH_X + 380, TRACK_Y.main],
  [BRANCH_X + 380, TRACK_Y.side],
  [BRANCH_X + 760, TRACK_Y.side],
];
const CURVE_STEPS = 300;
const TOP_SPEED = 900; // in a second
const POWER = 1800; // how much faster it gets in a second, and how it brakes
const LEVER_SECONDS = 0.4; // the tram waits until the lever is over
const WHEEL_BASE = 240; // from the back wheels to the front ones
// The track is seen from above and from the side: what goes away from the viewer looks this much shorter.
const FLAT = 0.47;
const NEAR_RAIL = 22; // from the middle of the track, where it goes straight on
const SHARED_SLEEPERS = 4; // after the turnout, until the two tracks lie apart
const RAIL_STEP = 10;
const SLEEPER_END = 36;
const SAMPLES = 90; // the browser gets this many steps of the drive, and draws what is between them
const [SLEEPER_STEP, SLEEPER_WIDTH] = [60, 22];

const LONGEST = 3; // the ruler, in seconds
const MOST_TURN = 45; // the top of the picture, for the line of the turn, in degrees
// The drawing shows a part of the tracks, and goes along with the tram, as the camera of the game does.
const SCENE = { left: 236, right: 2200, top: 150, height: 384 };
const [WIDE, NARROW] = [1350, 800];
const NARROW_SCREEN = 700;

function getCurvePoints([a, b, c, d], count) {
  return Array.from({ length: count + 1 }, (_, index) => {
    const [t, k] = [index / count, 1 - index / count];
    return [0, 1].map(
      (axis) => k ** 3 * a[axis] + 3 * k * k * t * b[axis] + 3 * k * t * t * c[axis] + t ** 3 * d[axis],
    );
  });
}

// A way with the distance from its start to each of its points, so a place on it can be found by its distance.
function makeWay(points) {
  const distances = [0];
  points.slice(1).forEach(([x, y], index) => {
    distances.push(distances[index] + Math.hypot(x - points[index][0], y - points[index][1]));
  });
  return { points, distances, length: distances.at(-1) };
}

const WAYS = {
  main: makeWay([
    [WAIT_X, TRACK_Y.main],
    [STOP_X, TRACK_Y.main],
  ]),
  side: makeWay([[WAIT_X, TRACK_Y.main], ...getCurvePoints(CURVE, CURVE_STEPS), [STOP_X, TRACK_Y.side]]),
};

// The place at a distance. Before its start and past its end the way goes straight on.
function getPlaceAt({ points, distances }, distance) {
  const after = distances.findIndex((one, index) => index > 0 && one >= distance);
  const index = after === -1 ? points.length - 1 : after;
  const [[x0, y0], [x1, y1]] = [points[index - 1], points[index]];
  const share = (distance - distances[index - 1]) / (distances[index] - distances[index - 1]);
  return [x0 + (x1 - x0) * share, y0 + (y1 - y0) * share];
}

// The place next to the middle of the track, straight across it on the ground. aside: on a straight track, more is nearer.
function getPlaceAside(way, distance, aside) {
  const [x, y] = getPlaceAt(way, distance);
  const [[x0, y0], [x1, y1]] = [getPlaceAt(way, distance - 6), getPlaceAt(way, distance + 6)];
  const angle = Math.atan2((y1 - y0) / FLAT, x1 - x0);
  return [x - (Math.sin(angle) * aside) / FLAT, y + Math.cos(angle) * aside];
}

// The wheels stay on the near rail, and the tram turns as the line between the first and the last one.
function getPose(way, distance) {
  const [frontX, frontY] = getPlaceAside(way, distance + WHEEL_BASE / 2, NEAR_RAIL);
  const [backX, backY] = getPlaceAside(way, distance - WHEEL_BASE / 2, NEAR_RAIL);
  const angle = Math.atan2(frontY - backY, frontX - backX);
  return { x: (frontX + backX) / 2, turn: (angle * 180) / Math.PI };
}

// Gives how low the near rail of a way is at any x.
function makeRailReader(way) {
  const count = Math.ceil(way.length / RAIL_STEP);
  const points = Array.from({ length: count + 1 }, (_, index) => getPlaceAside(way, index * RAIL_STEP, NEAR_RAIL));
  return (x) => {
    const after = points.findIndex((point) => point[0] >= x);
    if (after === -1) return points.at(-1)[1];
    if (after === 0) return points[0][1];
    const [[x0, y0], [x1, y1]] = [points[after - 1], points[after]];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  };
}

const RAMP_SECONDS = TOP_SPEED / POWER;
const RAMP_DISTANCE = (TOP_SPEED * RAMP_SECONDS) / 2;

// It speeds up, drives on at its top speed, and brakes the same way.
function getDrive(side) {
  const way = WAYS[side];
  const getRailY = makeRailReader(way);
  const delay = side === 'side' ? LEVER_SECONDS : 0;
  const cruiseSeconds = (way.length - 2 * RAMP_DISTANCE) / TOP_SPEED;
  const driveSeconds = 2 * RAMP_SECONDS + cruiseSeconds;
  const getSpeed = (time) =>
    Math.max(0, Math.min(TOP_SPEED, POWER * (time - delay), POWER * (delay + driveSeconds - time)));
  const getDistance = (time) => {
    const seconds = Math.min(driveSeconds, Math.max(0, time - delay));
    const left = driveSeconds - seconds;
    if (seconds <= RAMP_SECONDS) return (POWER * seconds * seconds) / 2;
    if (left <= RAMP_SECONDS) return way.length - (POWER * left * left) / 2;
    return RAMP_DISTANCE + TOP_SPEED * (seconds - RAMP_SECONDS);
  };
  const samples = Array.from({ length: SAMPLES + 1 }, (_, index) => {
    const time = delay + (driveSeconds * index) / SAMPLES;
    const distance = getDistance(time);
    return { time, place: getPlaceAt(way, distance), turn: getPose(way, distance).turn };
  });
  return {
    end: delay + driveSeconds,
    corners: [0, RAMP_SECONDS, RAMP_SECONDS + cruiseSeconds, driveSeconds].map((time) => time + delay),
    samples,
    getSpeed,
    getPose: (time) => getPose(way, getDistance(time)),
    getViews: (time) => getViewPoses(getPose(way, getDistance(time)), getRailY),
  };
}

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

export function makeDrive() {
  // The track before the turnout belongs to both ways, and its last sleepers carry the rails of both.
  const startX = BRANCH_X - 8 * SLEEPER_STEP;
  const sharedX = BRANCH_X + SHARED_SLEEPERS * SLEEPER_STEP;
  const toMain = (from, to) => [from, to].map((x) => [x, TRACK_Y.main]);
  const sidePoints = [...getCurvePoints(CURVE, CURVE_STEPS), [SCENE.right, TRACK_Y.side]];
  const shared = [makeSleepers(toMain(startX, sharedX)), makeRails(toMain(startX, BRANCH_X))];
  const tracks = {
    main: [makeSleepers(toMain(sharedX, SCENE.right)), makeRails(toMain(BRANCH_X, SCENE.right))],
    side: [makeSleepers(sidePoints, SHARED_SLEEPERS), makeRails(sidePoints)],
  };
  shared.forEach((part) => part.toggleAttribute('data-taken', true));
  const allTracks = [shared, tracks.side, tracks.main];
  const steps = make('path', { class: 'steps-ahead' });
  const tram = makePaintedTram();
  const scene = make(
    'svg',
    { class: 'lines scene', 'aria-hidden': 'true' },
    ...allTracks.map(([sleepers]) => sleepers),
    ...allTracks.map(([, rails]) => rails),
    steps,
    tram.element,
  );

  const leverIcon = make(
    'svg',
    { viewBox: '0 0 64 48', 'aria-hidden': 'true' },
    make('g', { class: 'stick' }, make('path', { d: 'M32 38V12' }), make('circle', { cx: 32, cy: 9, r: 5 })),
    make('path', { class: 'base', d: 'M14 46V38Q14 34 18 34H46Q50 34 50 38V46Z' }),
  );
  const leverWord = make('span', {}, 'Pull the lever');
  const lever = make('button', { class: 'button main lever', type: 'button' }, leverIcon, leverWord);
  const makeReading = (name) => {
    const value = make('dd', {});
    return { value, element: make('div', {}, make('dt', {}, name), value) };
  };
  const [time, speed, turn] = ['Time', 'Speed', 'Turn'].map(makeReading);
  const graph = make('svg', { class: 'lines', 'aria-hidden': 'true' });
  const speedWord = make('span', {}, 'speed');
  const turnWord = make('span', {}, 'turn');
  const { element: ruler, slider } = makeScale({
    name: 'The time of the drive',
    max: LONGEST,
    gaps: LONGEST,
    small: 10,
    words: ['0 s', '1 s', '2 s', '3 s'],
  });
  let side = 'main';
  let drive = getDrive(side);
  let now = 0; // seconds after the lever
  let frame = 0;
  let isPlaying = false;

  function draw() {
    const width = scene.clientWidth < NARROW_SCREEN ? NARROW : WIDE;
    // It starts and stops as softly as the tram.
    const way = (drive.getPose(now).x - WAIT_X) / (STOP_X - WAIT_X);
    const left = SCENE.left + (SCENE.right - SCENE.left - width) * way * way * (3 - 2 * way);
    scene.setAttribute('viewBox', `${left.toFixed(1)} ${SCENE.top} ${width} ${SCENE.height}`);
    tram.setPoses(drive.getViews(now));
    drawGraph();
  }

  // The speed and the turn over the time, with a line from the ruler up to where the drive is now.
  function drawGraph() {
    const { clientWidth: width, clientHeight: height } = graph;
    const foot = height - 1;
    const room = foot - 28;
    const toX = (at) => (at / LONGEST) * width;
    const toSpeedPoint = (at) => [toX(at), foot - (drive.getSpeed(at) / TOP_SPEED) * room];
    const toTurnPoint = ({ time, turn }) => [toX(time), foot - (turn / MOST_TURN) * room];
    const inCurve = drive.samples.filter(({ turn }) => turn > 0);
    const here = [toSpeedPoint(now), toTurnPoint({ time: now, turn: drive.getPose(now).turn })];
    paint(graph, [
      line('assembly', inCurve.length ? inCurve.map(toTurnPoint) : [[0, foot]]),
      line('strong', drive.corners.map(toSpeedPoint)),
      line('leader', [
        [toX(now), height],
        [toX(now), Math.min(here[0][1], here[1][1])],
      ]),
      circle('ring', here[1], 3.5),
      circle('light-glow', here[0], drive.getSpeed(now) > 0 ? 11 : 0),
      circle('light', here[0], 5),
    ]);
    const middle = toX((drive.corners[1] + drive.corners[2]) / 2);
    speedWord.style.left = `${middle}px`;
    const peak = drive.samples.reduce((most, sample) => (sample.turn > most.turn ? sample : most));
    const [peakX, peakY] = toTurnPoint(peak);
    turnWord.style.left = `${peakX}px`;
    turnWord.style.top = `${peakY}px`;
    turnWord.hidden = peak.turn === 0;
  }

  function setTime(value) {
    now = value;
    const pose = drive.getPose(now);
    time.value.textContent = `${now.toFixed(2)} s`;
    speed.value.textContent = `${Math.round(drive.getSpeed(now))} px/s`;
    turn.value.textContent = `${Math.round(pose.turn)}°`;
    slider.value = now;
    slider.setAttribute('aria-valuetext', [time, speed, turn].map(({ value }) => value.textContent).join(', '));
    draw();
  }

  function stopPlaying() {
    cancelAnimationFrame(frame);
    isPlaying = false;
  }

  function play() {
    stopPlaying();
    if (prefersCalm()) return setTime(drive.end);
    isPlaying = true;
    const began = performance.now();
    const step = (at) => {
      setTime(Math.min(drive.end, Math.max(0, at - began) / 1000));
      if (now < drive.end) frame = requestAnimationFrame(step);
      else isPlaying = false;
    };
    frame = requestAnimationFrame(step);
  }

  function setSide(value) {
    side = value;
    drive = getDrive(side);
    lever.toggleAttribute('data-pulled', side === 'side');
    leverWord.textContent = side === 'side' ? 'Put it back' : 'Pull the lever';
    for (const [name, parts] of Object.entries(tracks)) {
      parts.forEach((part) => part.toggleAttribute('data-taken', name === side));
    }
    // One dot for each step: where the middle of the tram is then.
    steps.setAttribute('d', drive.samples.map(({ place: [x, y] }) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join(''));
  }

  lever.addEventListener('click', () => {
    setSide(side === 'main' ? 'side' : 'main');
    play();
  });
  slider.addEventListener('input', () => {
    stopPlaying();
    setTime(slider.valueAsNumber);
  });

  tram.loadNear(scene);
  setSide('main');
  setTime(0);

  return {
    parts: [
      scene,
      make(
        'div',
        { class: 'controls' },
        lever,
        make('dl', { class: 'readings' }, time.element, speed.element, turn.element),
      ),
      make('div', { class: 'over-time' }, make('div', { class: 'graph' }, graph, speedWord, turnWord), ruler),
    ],
    draw,
    // A drive that nobody sees any more is over.
    onHide() {
      if (!isPlaying) return;
      stopPlaying();
      setTime(drive.end);
    },
  };
}
