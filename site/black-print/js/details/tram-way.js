// The math of the drive of Pull the Lever: where the tram is at each moment and how it is turned, from the lever to its
// stop. The rules and the numbers are those of the game: where the tracks lie (scene/geometry.js), the speed
// (scene/motion/timing.js) and the wheels on the rails (scene/tram/tramPose.js). Only the curve is longer here, so it is
// never steeper than the tram is painted. All lengths are in the units of the game.

export const TRACK_Y = { main: 315, side: 485 };
export const [WAIT_X, STOP_X] = [470, 1972];
// The side track leaves the main track here, on a curve: start, two control points, end.
export const BRANCH_X = 692;
const CURVE = [
  [BRANCH_X, TRACK_Y.main],
  [BRANCH_X + 380, TRACK_Y.main],
  [BRANCH_X + 380, TRACK_Y.side],
  [BRANCH_X + 760, TRACK_Y.side],
];
const CURVE_STEPS = 300;
const TOP_SPEED = 900; // in a second
const POWER = 1800; // how much faster it gets in a second, and how it brakes
const WHEEL_BASE = 240; // from the back wheels to the front ones
// The track is seen from above and from the side: what goes away from the viewer looks this much shorter.
const FLAT = 0.47;
export const NEAR_RAIL = 22; // from the middle of the track, where it goes straight on
export const RAIL_STEP = 10;
const HALVINGS = 20; // finds a place on the way to less than a 100th of a unit

function getCurvePoints([a, b, c, d]) {
  return Array.from({ length: CURVE_STEPS + 1 }, (_, index) => {
    const [t, k] = [index / CURVE_STEPS, 1 - index / CURVE_STEPS];
    return [0, 1].map(
      (axis) => k ** 3 * a[axis] + 3 * k * k * t * b[axis] + 3 * k * t * t * c[axis] + t ** 3 * d[axis],
    );
  });
}

export const SIDE_TRACK = getCurvePoints(CURVE);

// A way with the distance from its start to each of its points, so a place on it can be found by its distance.
export function makeWay(points) {
  const distances = [0];
  points.slice(1).forEach(([x, y], index) => {
    distances.push(distances[index] + Math.hypot(x - points[index][0], y - points[index][1]));
  });
  return { points, distances, length: distances.at(-1) };
}

const WAY = makeWay([[WAIT_X, TRACK_Y.main], ...SIDE_TRACK, [STOP_X, TRACK_Y.side]]);
export const DRIVE_LENGTH = WAY.length;

// The place at a distance. Before its start and past its end the way goes straight on.
function getPlaceAt({ points, distances }, distance) {
  const after = distances.findIndex((one, index) => index > 0 && one >= distance);
  const index = after === -1 ? points.length - 1 : after;
  const [[x0, y0], [x1, y1]] = [points[index - 1], points[index]];
  const share = (distance - distances[index - 1]) / (distances[index] - distances[index - 1]);
  return [x0 + (x1 - x0) * share, y0 + (y1 - y0) * share];
}

// The place next to the middle of the track, straight across it on the ground. aside: on a straight track, more is nearer.
export function getPlaceAside(way, distance, aside) {
  const [x, y] = getPlaceAt(way, distance);
  const [[x0, y0], [x1, y1]] = [getPlaceAt(way, distance - 6), getPlaceAt(way, distance + 6)];
  const angle = Math.atan2((y1 - y0) / FLAT, x1 - x0);
  return [x - (Math.sin(angle) * aside) / FLAT, y + Math.cos(angle) * aside];
}

// The wheels stay on the near rail, and the tram turns as the line between the first and the last one.
export function getPose(distance) {
  const [frontX, frontY] = getPlaceAside(WAY, distance + WHEEL_BASE / 2, NEAR_RAIL);
  const [backX, backY] = getPlaceAside(WAY, distance - WHEEL_BASE / 2, NEAR_RAIL);
  const angle = Math.atan2(frontY - backY, frontX - backX);
  return { x: (frontX + backX) / 2, turn: (angle * 180) / Math.PI };
}

// The way always goes to the right, so each half tells on which side of it the place lies.
export function getDistanceAtX(x) {
  let [from, to] = [0, DRIVE_LENGTH];
  for (let halving = 0; halving < HALVINGS; halving += 1) {
    const middle = (from + to) / 2;
    if (getPose(middle).x < x) from = middle;
    else to = middle;
  }
  return (from + to) / 2;
}

const railPoints = Array.from({ length: Math.ceil(DRIVE_LENGTH / RAIL_STEP) + 1 }, (_, index) =>
  getPlaceAside(WAY, index * RAIL_STEP, NEAR_RAIL),
);

// How low the near rail is at an x.
export function getRailY(x) {
  const after = railPoints.findIndex((point) => point[0] >= x);
  if (after === -1) return railPoints.at(-1)[1];
  if (after === 0) return railPoints[0][1];
  const [[x0, y0], [x1, y1]] = [railPoints[after - 1], railPoints[after]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// It speeds up, drives on at its top speed, and brakes the same way.
const RAMP_SECONDS = TOP_SPEED / POWER;
const RAMP_DISTANCE = (TOP_SPEED * RAMP_SECONDS) / 2;
export const DRIVE_SECONDS = 2 * RAMP_SECONDS + (DRIVE_LENGTH - 2 * RAMP_DISTANCE) / TOP_SPEED;

// How far the tram has driven, seconds after it set off.
export function getDistanceAt(seconds) {
  const left = DRIVE_SECONDS - seconds;
  if (seconds <= RAMP_SECONDS) return (POWER * seconds * seconds) / 2;
  if (left <= RAMP_SECONDS) return DRIVE_LENGTH - (POWER * left * left) / 2;
  return RAMP_DISTANCE + TOP_SPEED * (seconds - RAMP_SECONDS);
}

// The other way round: how long it needs to get this far.
export function getSecondsAt(distance) {
  const left = DRIVE_LENGTH - distance;
  if (distance <= RAMP_DISTANCE) return Math.sqrt((2 * distance) / POWER);
  if (left <= RAMP_DISTANCE) return DRIVE_SECONDS - Math.sqrt((2 * left) / POWER);
  return RAMP_SECONDS + (distance - RAMP_DISTANCE) / TOP_SPEED;
}
