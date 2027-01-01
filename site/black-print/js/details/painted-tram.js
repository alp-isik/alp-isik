// The painted tram of Pull the Lever, in the colors of Oslo. There are 4 paintings of it, from the side to turned toward
// the viewer, and the one that fits the direction of the track shows, as in the game (scene/tram/tramViews.js and
// tramPose.js). Its two cars bend at the bellows between them, so the wheels of both stay on the rail in a curve.
// All lengths are in the units of the game.
import { findFile, make } from '../make.js';

// Measured in the paintings. slope: the angle of the line under the wheels, in degrees. middle: how far the middle of that
// line is from the left side. joint: the place of the bellows on that line. wheels: from the joint to the first and to the
// last wheel.
const VIEWS = [
  { name: 0, slope: 0, width: 381.6, height: 174.7, middle: 190.3, joint: [190.3, 172.5], wheels: [-154, 154] },
  { name: 15, slope: 7.5, width: 388.1, height: 203.7, middle: 161.2, joint: [150.6, 183], wheels: [-121.3, 142.6] },
  { name: 30, slope: 15.1, width: 365.5, height: 229, middle: 138.1, joint: [124.6, 192], wheels: [-100.7, 127.8] },
  { name: 45, slope: 25, width: 348.3, height: 259.1, middle: 117.4, joint: [102.7, 203.3], wheels: [-83.1, 112.6] },
];
// The lines of each painting: around the tram without its wheels, and then the front door, or around the front and its
// windscreen. From the left top corner of the painting.
// prettier-ignore
const OUTLINES = [
  [[[6, 37], [13, 25], [26, 18], [70, 18], [70, 12], [83, 4], [127, 4], [139, 12], [139, 18], [239, 18], [239, 12], [252, 4], [295, 4], [307, 12], [307, 18], [356, 18], [370, 25], [375, 37], [376, 153], [371, 157], [11, 157], [5, 153], [6, 37]], [[330, 138], [330, 52], [367, 52], [367, 138], [330, 138]]],
  [[[6, 40], [13, 28], [56, 16], [57, 13], [70, 3], [105, 3], [119, 6], [139, 13], [141, 18], [177, 25], [203, 25], [217, 14], [274, 13], [292, 23], [295, 28], [344, 31], [371, 39], [379, 49], [383, 86], [383, 157], [376, 163], [318, 186], [11, 152], [6, 145], [6, 40]], [[318, 186], [317, 86], [324, 75], [334, 69], [379, 53]], [[330, 74], [376, 60], [381, 70], [381, 101], [376, 106], [334, 117], [329, 112], [330, 74]]],
  [[[6, 39], [15, 26], [51, 17], [64, 4], [86, 3], [114, 8], [130, 19], [175, 31], [194, 23], [252, 25], [269, 38], [342, 52], [354, 62], [360, 97], [361, 186], [355, 196], [277, 216], [10, 148], [5, 141], [6, 39]], [[276, 216], [278, 97], [286, 88], [297, 83], [355, 66]], [[292, 102], [297, 97], [350, 84], [356, 88], [357, 130], [353, 137], [297, 150], [291, 146], [292, 102]]],
  [[[6, 35], [14, 23], [47, 15], [62, 4], [86, 4], [111, 11], [125, 23], [166, 35], [173, 34], [201, 33], [234, 43], [252, 52], [325, 74], [336, 86], [344, 129], [346, 215], [339, 228], [238, 239], [10, 143], [5, 134], [6, 35]], [[238, 239], [249, 115], [257, 104], [269, 97], [338, 85]], [[258, 131], [263, 126], [331, 111], [336, 114], [340, 159], [334, 167], [260, 182], [255, 177], [258, 131]]],
];
const getRise = (degrees) => Math.tan((degrees * Math.PI) / 180);
const OVERLAP = 1; // the cars share this much of the bellows, so no line shows between them
const BLEND = 0.12; // one painting goes over into the next in this share of the way between them
const NEAR = '800px';

// Where an angle lies between the slopes: 1.5 is halfway between the second painting and the third.
function getPosition(angle) {
  const next = VIEWS.findIndex(({ slope }) => slope >= angle);
  if (next === -1) return VIEWS.length - 1;
  if (next === 0) return 0;
  const [before, after] = [VIEWS[next - 1].slope, VIEWS[next].slope];
  return next - 1 + (angle - before) / (after - before);
}

// Halfway through a change both paintings show in full, so the tram is never see-through.
function getOpacity(index, position) {
  const share = (0.5 - Math.abs(index - position)) / BLEND + 0.5; // from 0 to 1 in the change
  return Math.min(1, Math.max(0, 2 * share));
}

// How far a painting reaches from its joint.
function getSize({ width, middle, joint }) {
  return { back: joint[0], front: width - joint[0], top: joint[1], aside: joint[0] - middle };
}

// The size that goes evenly from one painting to the next.
function getSizeAt(position) {
  const [before, after] = [Math.floor(position), Math.ceil(position)].map((index) => getSize(VIEWS[index]));
  const mix = ([name, from]) => [name, from + (after[name] - from) * (position % 1)];
  return Object.fromEntries(Object.entries(before).map(mix));
}

// The tram with its middle at x and this turn, in degrees. getRailY: how low the rail is at an x.
// Near a change a painting stretches a little to the size between both, so the tram does not jump.
// A car leans along the rail and does not rotate: what stands straight up stays so.
export function getViewPoses({ x, turn }, getRailY) {
  const position = getPosition(turn);
  const size = getSizeAt(position);
  const jointX = x + size.aside;
  const jointY = getRailY(jointX);
  return VIEWS.map((view, index) => {
    const own = getSize(view);
    const scaleY = size.top / own.top;
    const cars = [size.back / own.back, size.front / own.front].map((scaleX, car) => {
      const way = view.wheels[car];
      const lean = (getRailY(jointX + way * scaleX) - jointY) / way - getRise(view.slope) * scaleY;
      return [scaleX, lean, 0, scaleY, jointX, jointY];
    });
    return { cars, opacity: getOpacity(index, position) };
  });
}

// These lines of the tram as it stands then, as a path: those of the painting which shows, with the lean of each car.
export function getOutline(pose, getRailY) {
  const shown = Math.round(getPosition(pose.turn));
  const { cars } = getViewPoses(pose, getRailY)[shown];
  const [jointX, jointY] = VIEWS[shown].joint;
  const toPath = (points) =>
    points.map(([x, y], index) => {
      const [scaleX, lean, , scaleY, toX, toY] = cars[x < jointX ? 0 : 1];
      const place = [(x - jointX) * scaleX + toX, (x - jointX) * lean + (y - jointY) * scaleY + toY];
      return `${index ? 'L' : 'M'}${place.map((value) => value.toFixed(1)).join(' ')}`;
    });
  return OUTLINES[shown].flatMap(toPath).join('');
}

// One of the two cars: the painting from one x to another, around the joint.
function makeCar({ width, height, joint }, from, to) {
  const box = { x: from - joint[0], y: -joint[1], width: to - from, height };
  const image = make('image', { width, height });
  const window = make('svg', { ...box, viewBox: `${from} 0 ${to - from} ${height}` }, image);
  return { element: make('g', {}, window), image };
}

export function makePaintedTram() {
  const views = VIEWS.map((view) => {
    const cars = [makeCar(view, 0, view.joint[0] + OVERLAP), makeCar(view, view.joint[0] - OVERLAP, view.width)];
    return { cars, element: make('g', { class: 'tram-view' }, ...cars.map(({ element }) => element)) };
  });
  return {
    element: make('g', { class: 'tram' }, ...views.map(({ element }) => element)),
    setPoses(poses) {
      poses.forEach(({ cars, opacity }, index) => {
        views[index].element.setAttribute('opacity', opacity.toFixed(2));
        cars.forEach((matrix, car) => {
          const transform = `matrix(${matrix.map((value) => value.toFixed(4)).join(' ')})`;
          views[index].cars[car].element.setAttribute('transform', transform);
        });
      });
    },
    // The paintings load when the drawing comes near.
    loadNear(scene) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
          observer.disconnect();
          views.forEach(({ cars }, index) => {
            const file = findFile(`img/pull-the-lever/drive-tram-${VIEWS[index].name}.webp`);
            for (const { image } of cars) image.setAttribute('href', file);
          });
        },
        { rootMargin: NEAR },
      );
      observer.observe(scene);
    },
  };
}
