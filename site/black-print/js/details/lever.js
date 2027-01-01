// The painted lever of Pull the Lever, next to the turnout, and the rods from it to the blades. As in the game
// (scene/cast/Lever.jsx) there are three pictures: the box, the same box with a green lamp, and the arm, which turns around
// the axle. The bolt of the axle shows once more, in front of the arm. All lengths are in the units of the game.
import { findFile, make } from '../make.js';
import { BLADE_GAP, getFarBladeY } from './tracks.js';
import { BRANCH_X } from './tram-way.js';

const PLACE = { x: 615, y: 526 }; // the middle of the ground under the box
const BOX = { x: -68, y: -82, width: 136, height: 82 };
const AXLE = { x: -8.4, y: -35, bolt: 9.5 };
const ARM = { x: -11.5, y: -126, width: 23, height: 126 };
const TOUCH = 'M-104 -184H104V24H-104Z'; // more than 44 px, also on a small phone
const PLATE = 'M-76 -14H90L76 9H-90Z';
// The arm is painted straight up. It rests to the right, and a pull brings it to the left.
const [REST_TURN, OVER_TURN] = [27, -20];
const toRadians = (degrees) => (degrees * Math.PI) / 180;
const REACH = ARM.height * (Math.sin(toRadians(REST_TURN)) - Math.sin(toRadians(OVER_TURN))); // the way of its knob
const PRESS = 4; // px: a hand that moves less only presses

// The rod from the box turns a crank, and the crank pushes the rod of the blades.
const CRANK = { x: BRANCH_X + 32, y: PLACE.y - 40, arm: 24 };
const CRANK_TURN = Math.asin(BLADE_GAP / 2 / CRANK.arm); // to each side of its middle

// It starts slowly, as a heavy one, and swings a bit on when it is over.
const OVER_AT = 0.8;
const SWING_ON = 0.1;
export const SWING_SECONDS = 0.45;
export function getSwing(time) {
  if (time < OVER_AT) return (time / OVER_AT) ** 2.4;
  return 1 + SWING_ON * Math.sin((Math.PI * (time - OVER_AT)) / (1 - OVER_AT));
}

export function makeLever() {
  const box = make('image', BOX);
  const greenBox = make('image', { ...BOX, class: 'lamp-green' });
  const arm = make('image', ARM);
  const bolt = make('image', { ...BOX, class: 'bolt' });
  bolt.style.clipPath = `circle(${AXLE.bolt}px at ${AXLE.x - BOX.x}px ${AXLE.y - BOX.y}px)`;
  const turning = make('g', {}, arm);
  const touch = make('path', { class: 'touch', d: TOUCH });
  const rods = make('path', { class: 'rods' });
  const joints = make('path', { class: 'joints' });
  const element = make(
    'g',
    { class: 'painted-lever' },
    rods,
    joints,
    make(
      'g',
      { transform: `translate(${PLACE.x} ${PLACE.y})` },
      make('path', { class: 'plate', d: PLATE }),
      box,
      greenBox,
      make('g', { transform: `translate(${AXLE.x} ${AXLE.y})` }, make('g', { class: 'arm' }, turning)),
      bolt,
      touch,
    ),
  );

  return {
    element,
    // share: from 0, at rest, to 1, over. It may swing a bit further, the rods do not.
    setShare(share) {
      turning.setAttribute('transform', `rotate(${(REST_TURN + (OVER_TURN - REST_TURN) * share).toFixed(2)})`);
      const rodShare = Math.min(1, Math.max(0, share));
      const turn = CRANK_TURN * (2 * rodShare - 1);
      const [up, along] = [Math.sin(turn) * CRANK.arm, Math.cos(turn) * CRANK.arm];
      const blades = `${CRANK.x - along} ${CRANK.y - up}`;
      const pull = `${CRANK.x - up} ${CRANK.y + along}`;
      const tip = `${CRANK.x - along} ${getFarBladeY(rodShare)}`;
      rods.setAttribute('d', `M${tip}L${blades}L${CRANK.x} ${CRANK.y}L${pull}H${PLACE.x + BOX.width / 2 - 4}`);
      joints.setAttribute('d', [blades, `${CRANK.x} ${CRANK.y}`, pull].map((place) => `M${place}h0`).join(''));
      greenBox.toggleAttribute('data-on', share >= 0.5);
    },
    load() {
      const files = [
        [box, 'box'],
        [greenBox, 'box-green'],
        [arm, 'arm'],
        [bolt, 'box'],
      ];
      for (const [image, name] of files)
        image.setAttribute('href', findFile(`img/pull-the-lever/drive-lever-${name}.webp`));
    },
    // A hand on the lever. canGrab: whether it may start. onMove gets how far the lever is over, and onLetGo whether the
    // hand only pressed. getPerPixel: the units of the drawing in one px.
    listen({ canGrab, getPerPixel, onMove, onLetGo }) {
      touch.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || !canGrab()) return;
        event.preventDefault();
        touch.setPointerCapture(event.pointerId);
        let hasMoved = false;
        const move = ({ clientX }) => {
          const way = event.clientX - clientX;
          hasMoved ||= Math.abs(way) >= PRESS;
          if (hasMoved) onMove(Math.min(1, Math.max(0, (way * getPerPixel()) / REACH)));
        };
        const letGo = ({ type }) => {
          touch.removeEventListener('pointermove', move);
          touch.removeEventListener('pointerup', letGo);
          touch.removeEventListener('pointercancel', letGo);
          onLetGo(!hasMoved && type === 'pointerup');
        };
        touch.addEventListener('pointermove', move);
        touch.addEventListener('pointerup', letGo);
        touch.addEventListener('pointercancel', letGo);
      });
    },
  };
}
