// The ball of the globe, painted on a canvas: the half with daylight, the grid, the land, the sun and the cities. It is seen
// from so far away that half of the Earth shows.
import { LAND, STEP } from './land.js';
import { cos, sin } from './sun.js';

// The sky still has light while the sun is less than this under the horizon (DUSK_DEGREES in the app).
const TWILIGHT = 6;
// The colors of css/page.css: --paper, --ink and --line, and the line color with less strength.
const [PAPER, INK, LINE] = ['#0c0e11', '#eef2f4', '#cfdae1'];
const DAYLIGHT = '#434a50'; // white letters on it stay easy to read
const FONT = 'Jost, "Century Gothic", sans-serif';
const fadeLine = (percent) => `rgb(207 218 225 / ${percent}%)`;
const FULL_TURN = 2 * Math.PI;
// Even places in the lower part of the ball, right and up from its middle, in its radius. The words of its two sides stand there.
const LOW_PLACES = Array.from({ length: 33 * 8 }, (_, index) => [
  (index % 33) / 16 - 1,
  Math.floor(index / 33) / 16 - 0.85,
]).filter(([x, y]) => Math.hypot(x, y) < 0.97);
const LEAST_SIDE = 0.1;

let landDots = null; // made with the first picture of the globe, and the grid too
let grid = null;

// A point of the Earth, as a direction from its middle.
export const toVector = ({ latitude, longitude }) => [
  cos(latitude) * cos(longitude),
  cos(latitude) * sin(longitude),
  sin(latitude),
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The dots of the land, in the order in which scripts/globe/make-land.py wrote them.
function getLandDots() {
  const bits = Uint8Array.from(atob(LAND), (letter) => letter.charCodeAt(0));
  const dots = [];
  let place = 0;
  for (let latitude = 90 - STEP / 2; latitude > -90; latitude -= STEP) {
    const count = Math.floor((360 / STEP) * cos(latitude) + 0.5);
    for (let index = 0; index < count; index += 1, place += 1) {
      const isLand = (bits[place >> 3] >> (place & 7)) & 1;
      if (isLand) dots.push(toVector({ latitude, longitude: -180 + (360 * (index + 0.5)) / count }));
    }
  }
  return dots;
}

// One line each hour from pole to pole, and one each 30 degrees around.
function getGrid() {
  const range = (from, to, step) => Array.from({ length: (to - from) / step + 1 }, (_, index) => from + index * step);
  return [
    ...range(-180, 165, 15).map((longitude) => range(-90, 90, 5).map((latitude) => toVector({ latitude, longitude }))),
    ...range(-60, 60, 30).map((latitude) => range(-180, 180, 5).map((longitude) => toVector({ latitude, longitude }))),
  ];
}

// The line between day and night: the circle a quarter of the Earth away from the point under the sun.
function getNightLine({ latitude, longitude }) {
  const east = toVector({ latitude: 0, longitude: longitude + 90 });
  const north = toVector({ latitude: latitude + 90, longitude });
  return Array.from({ length: 91 }, (_, index) =>
    east.map((value, axis) => value * cos(index * 4) + north[axis] * sin(index * 4)),
  );
}

// Where the middle of the ball is, how large it is, and how a point of the Earth comes on it. view: the point of the Earth
// in the middle.
export function getBall(canvas, view) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const radius = Math.min(width, height) / 2 - 2;
  const right = toVector({ latitude: 0, longitude: view.longitude + 90 });
  const up = toVector({ latitude: view.latitude + 90, longitude: view.longitude });
  const front = toVector(view);
  const place = (point) => [width / 2 + radius * dot(point, right), height / 2 - radius * dot(point, up)];
  return { width, height, radius, right, up, front, place, isFront: (point) => dot(point, front) > 0 };
}

// Gives the canvas a pixel for each pixel of the screen, and wipes it.
function clear(canvas, context, { width, height }) {
  const sharp = devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * sharp) || canvas.height !== Math.round(height * sharp)) {
    canvas.width = Math.round(width * sharp);
    canvas.height = Math.round(height * sharp);
  }
  context.setTransform(sharp, 0, 0, sharp, 0, 0);
  context.clearRect(0, 0, width, height);
}

function fillCircle(context, [x, y], radius, color) {
  context.beginPath();
  context.arc(x, y, radius, 0, FULL_TURN);
  context.fillStyle = color;
  context.fill();
}

function drawRing(context, middle, radius, color) {
  fillCircle(context, middle, radius, color);
  context.strokeStyle = LINE;
  context.stroke();
}

// Only the part of the line on the front of the ball.
function drawLine(context, { place, isFront }, points, color) {
  context.beginPath();
  let isDown = false;
  for (const point of points) {
    if (isFront(point)) context[isDown ? 'lineTo' : 'moveTo'](...place(point));
    isDown = isFront(point);
  }
  context.strokeStyle = color;
  context.stroke();
}

// From the edge at the side of the sun to the line between day and night.
function paintDaylight(context, { width, height, radius, right, up, front }, sun) {
  const toSun = dot(sun, front);
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(Math.atan2(-dot(sun, up), dot(sun, right)));
  context.beginPath();
  context.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
  context.ellipse(0, 0, Math.abs(toSun) * radius, radius, 0, Math.PI / 2, -Math.PI / 2, toSun < 0);
  context.fillStyle = DAYLIGHT;
  context.fill();
  context.restore();
}

// Bright by day, dark at night, and something between them in the twilight.
function paintLand(context, { radius, place, isFront }, sun) {
  const size = Math.max(1.1, radius / 150);
  const twilight = -sin(TWILIGHT);
  for (const [color, least, most] of [
    [INK, 0, 2],
    [fadeLine(62), twilight, 0],
    [fadeLine(32), -2, twilight],
  ]) {
    context.beginPath();
    for (const point of landDots) {
      if (!isFront(point)) continue;
      const light = dot(point, sun);
      if (light < least || light >= most) continue;
      const [x, y] = place(point);
      context.rect(x - size / 2, y - size / 2, size, size);
    }
    context.fillStyle = color;
    context.fill();
  }
}

// On an edge in the color behind it, so a line of the grid never runs through a letter.
function paintWord(context, word, [x, y], isDay) {
  context.lineWidth = 5;
  context.lineJoin = 'round';
  context.strokeStyle = isDay ? DAYLIGHT : PAPER;
  context.strokeText(word, x, y);
  context.fillStyle = INK;
  context.fillText(word, x, y);
}

// "Day" and "Night" stand in the middle of their side, in the lower part of the ball where no name of a city is, and go along
// with the light. A side that is too small there has no word.
function paintSides(context, { width, height, radius, right, up, front }, sun) {
  const [sunRight, sunUp, sunFront] = [right, up, front].map((axis) => dot(sun, axis));
  const sides = { Day: [], Night: [] };
  for (const [x, y] of LOW_PLACES) {
    const light = x * sunRight + y * sunUp + Math.sqrt(1 - x * x - y * y) * sunFront;
    sides[light > 0 ? 'Day' : 'Night'].push([x, y]);
  }
  context.font = `500 15px ${FONT}`;
  context.textAlign = 'center';
  for (const [word, places] of Object.entries(sides)) {
    const share = places.length / LOW_PLACES.length;
    if (share < LEAST_SIDE) continue;
    const [x, y] = [0, 1].map((axis) => places.reduce((sum, place) => sum + place[axis], 0) / places.length);
    context.globalAlpha = Math.min(1, (share - LEAST_SIDE) * 12);
    paintWord(context, word, [width / 2 + x * radius, height / 2 - y * radius], word === 'Day');
  }
  context.globalAlpha = 1;
  context.textAlign = 'start';
}

// The city that is picked is a light, and the one under the mouse a light ring.
function paintCityMark(context, middle, isPicked) {
  fillCircle(context, middle, 11, 'rgb(255 255 255 / 30%)');
  context.lineWidth = 1;
  drawRing(context, middle, 4.5, isPicked ? '#ffffff' : PAPER);
}

// The name next to the city, at the left when it would stand too far over the edge of the ball.
function paintCityName(context, { width, height, radius }, [x, y], name, isDay) {
  context.font = `500 17px ${FONT}`;
  const length = context.measureText(name).width;
  const isInside = Math.hypot(x + 18 + length - width / 2, y - height / 2) < radius + 14;
  paintWord(context, name, [isInside ? x + 18 : x - 18 - length, y + 6], isDay);
}

// sunPoint: the point of the Earth where the sun stands straight overhead. picked and pointed: two of the cities,
// or none under the mouse.
export function paintBall(canvas, { view, sunPoint, cities, picked, pointed }) {
  landDots ??= getLandDots();
  grid ??= getGrid();
  const context = canvas.getContext('2d');
  const ball = getBall(canvas, view);
  const { width, height, radius, place, isFront } = ball;
  const middle = [width / 2, height / 2];
  const sun = toVector(sunPoint);

  clear(canvas, context, ball);
  fillCircle(context, middle, radius, PAPER);
  paintDaylight(context, ball, sun);
  context.lineWidth = 1;
  for (const points of grid) drawLine(context, ball, points, fadeLine(11));
  paintLand(context, ball, sun);
  context.lineWidth = 2;
  drawLine(context, ball, getNightLine(sunPoint), INK);
  context.lineWidth = 1;
  context.beginPath();
  context.arc(...middle, radius, 0, FULL_TURN);
  context.strokeStyle = LINE;
  context.stroke();

  if (isFront(sun)) {
    drawRing(context, place(sun), 6, PAPER);
    drawRing(context, place(sun), 1, LINE);
  }
  paintSides(context, ball, sun);
  context.lineWidth = 1;
  for (const city of cities) {
    if (city !== picked && isFront(toVector(city))) drawRing(context, place(toVector(city)), 3.5, PAPER);
  }
  // The one under the mouse comes last, over the name of a neighbor.
  for (const city of pointed && pointed !== picked ? [picked, pointed] : [picked]) {
    const point = toVector(city);
    if (!isFront(point)) continue;
    paintCityMark(context, place(point), city === picked);
    paintCityName(context, ball, place(point), city.name, dot(point, sun) > 0);
  }
}
