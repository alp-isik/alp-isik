// The painted tram of Pull the Lever, in the colors of Oslo. There are 4 paintings of it, from the side to turned toward
// the viewer. The one that fits the direction of the track shows, and the rest of the turn is a small rotation, as in the
// game (scene/tram/tramViews.js and tramPose.js). All lengths are in the units of the game.
import { findFile, make } from '../make.js';

// slope: the angle of the line under the wheels in the painting, in degrees. anchor: the middle of that line, as shares of
// the width and the height.
const VIEWS = [
  { name: 0, slope: 0, width: 381.8, height: 174.6, anchor: [0.5, 0.985] },
  { name: 15, slope: 8, width: 387.9, height: 203.8, anchor: [0.411, 0.901] },
  { name: 30, slope: 16, width: 365.5, height: 228.8, anchor: [0.375, 0.855] },
  { name: 45, slope: 25, width: 348.3, height: 258.9, anchor: [0.338, 0.812] },
];
const getReach = ({ width, anchor }) => width * (1 - anchor[0]); // from the anchor to the front
const BLEND = 0.3; // one painting goes over into the next in this share of the way between them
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

// getPoseAt: the pose of the wheels on the rail, { x, y, turn }, so far before or behind the place of the tram.
// Each painting moves a little along the rail, so the front of the tram does not jump when the next one takes its place.
export function getViewPoses(getPoseAt) {
  const position = getPosition(getPoseAt(0).turn);
  const [before, after] = [Math.floor(position), Math.ceil(position)].map((index) => getReach(VIEWS[index]));
  const reach = before + (after - before) * (position % 1);
  return VIEWS.map((view, index) => {
    const { x, y, turn } = getPoseAt(reach - getReach(view));
    return { x, y, tilt: turn - view.slope, opacity: getOpacity(index, position) };
  });
}

export function makePaintedTram() {
  const images = VIEWS.map(({ width, height, anchor }) =>
    make('image', { width, height, x: -anchor[0] * width, y: -anchor[1] * height }),
  );
  return {
    element: make('g', { class: 'tram' }, ...images),
    setPoses(poses) {
      poses.forEach(({ x, y, tilt, opacity }, index) => {
        const transform = `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${tilt.toFixed(2)})`;
        images[index].setAttribute('transform', transform);
        images[index].setAttribute('opacity', opacity.toFixed(2));
      });
    },
    // The paintings load when the drawing comes near.
    loadNear(scene) {
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
          observer.disconnect();
          images.forEach((image, index) =>
            image.setAttribute('href', findFile(`img/pull-the-lever/drive-tram-${VIEWS[index].name}.webp`)),
          );
        },
        { rootMargin: NEAR },
      );
      observer.observe(scene);
    },
  };
}
