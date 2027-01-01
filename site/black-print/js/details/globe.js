// The detail of Meanwhile: the globe with the light of this moment, and the way of the sun over one city from midnight to
// midnight. A drag turns the globe, and the ruler moves the hour.
import { make } from '../make.js';
import { prefersCalm } from '../motion.js';
import { circle, line, paint } from '../shapes.js';
import { getBall, paintBall, toVector } from './globe-ball.js';
import { makeScale } from './scale.js';
import { DAY_MS, getSunDay, getSunHeight, getSunPoint, HOUR_MS, toDegrees, toHalfTurn, wrap } from './sun.js';

// Cities all around the Earth, so at each moment some have day and some have night.
const CITIES = [
  { name: 'Oslo', latitude: 59.91, longitude: 10.75, timeZone: 'Europe/Oslo' },
  { name: 'London', latitude: 51.51, longitude: -0.13, timeZone: 'Europe/London' },
  { name: 'Paris', latitude: 48.85, longitude: 2.35, timeZone: 'Europe/Paris' },
  { name: 'Istanbul', latitude: 41.01, longitude: 28.95, timeZone: 'Europe/Istanbul' },
  { name: 'Tokyo', latitude: 35.69, longitude: 139.69, timeZone: 'Asia/Tokyo' },
  { name: 'New York', latitude: 40.71, longitude: -74.01, timeZone: 'America/New_York' },
  { name: 'Sydney', latitude: -33.87, longitude: 151.21, timeZone: 'Australia/Sydney' },
];
// A place in the north stands this far above the middle of the ball. In the south the view goes half the way down.
const ABOVE_MIDDLE = 35;
const SOUTH_SHARE = 0.5;
// The globe turns up and down only this far, so north stays up.
const MOST_TILT = 70;
const GLIDE_MS = 800;
// A press that moves less than this is a click, and it picks a city that is this near. In pixels.
const CLICK = 5;
const NEAR = 24;
const MINUTE_MS = 60 * 1000;
// The heights with a line in the way of the sun, in degrees.
const HEIGHTS = [60, 30, -30, -60];

function getClockAhead(timeZone, time) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).format(time);
  const [, sign, hours, minutes] = /GMT([+-])(\d+):(\d+)/.exec(name) ?? [null, '+', 0, 0];
  return Number(`${sign}1`) * (Number(hours) + Number(minutes) / 60);
}

function toClock(hour) {
  const minutes = Math.round(hour * 60) % (24 * 60);
  return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

const sayHeight = (height) => `${Math.abs(height).toFixed(1)}° ${height < 0 ? 'below' : 'above'} the horizon`;

export function makeGlobe() {
  const canvas = make('canvas', { 'aria-hidden': 'true' });
  const cityButtons = CITIES.map((city) => {
    const button = make('button', { type: 'button', 'aria-pressed': 'false' }, city.name);
    button.addEventListener('click', () => pickCity(city));
    return make('li', {}, button);
  });
  const clock = make('p', { class: 'clock' });
  const heightText = make('p', { class: 'height' });
  const now = make('button', { class: 'quiet', type: 'button' }, 'Back to now');
  const graph = make('svg', { class: 'lines', 'aria-hidden': 'true' });
  const rise = make('span', { class: 'rise' });
  const set = make('span', { class: 'set' });
  const heightWords = HEIGHTS.map((height) =>
    make('span', { class: 'degrees', style: `top:${50 - height / 1.8}%` }, `${height}°`),
  );
  const { element: ruler, slider } = makeScale({
    name: 'The hour of the day',
    max: 24,
    gaps: 4,
    small: 12,
    words: ['00:00', '06:00', '12:00', '18:00', '24:00'],
  });
  let city = null;
  let midnight = 0; // when the day of the city starts
  let sunDay = null;
  let hour = 0;
  let view = { latitude: 0, longitude: 0 }; // the point of the Earth in the middle of the ball
  let isShown = false;
  let isLive = true; // the hour is the real one, until the visitor moves it
  let minute = 0;
  let frame = 0;
  let glide = 0;
  let turnStart = null;
  let drag = null; // of the handle on the ruler

  function setTime(time) {
    const clockAhead = getClockAhead(city.timeZone, time);
    const local = time + clockAhead * HOUR_MS;
    midnight = Math.floor(local / DAY_MS) * DAY_MS - clockAhead * HOUR_MS;
    sunDay = getSunDay(city, midnight, clockAhead);
    setHour((time - midnight) / HOUR_MS);
  }

  function setHour(value) {
    hour = value;
    const height = getSunHeight(hour, sunDay);
    slider.value = hour;
    slider.setAttribute('aria-valuetext', `${toClock(hour)} in ${city.name}, the sun is ${sayHeight(height)}`);
    clock.textContent = toClock(hour);
    heightText.textContent = `Sun ${sayHeight(height)}`;
    requestDraw();
  }

  const getCityView = ({ latitude, longitude }) => ({
    latitude: latitude < 0 ? latitude * SOUTH_SHARE : Math.max(0, latitude - ABOVE_MIDDLE),
    longitude,
  });

  // Another city, at the same moment: its clock shows another hour.
  function pickCity(next) {
    const time = midnight + hour * HOUR_MS;
    city = next;
    CITIES.forEach((one, index) => cityButtons[index].firstChild.setAttribute('aria-pressed', one === city));
    setTime(time);
    glideTo(getCityView(city));
  }

  function glideTo(to) {
    cancelAnimationFrame(glide);
    const from = view;
    const east = toHalfTurn(to.longitude - from.longitude);
    const began = performance.now();
    const step = (time) => {
      const share = prefersCalm() ? 1 : Math.min(1, Math.max(0, time - began) / GLIDE_MS);
      const eased = share * share * (3 - 2 * share);
      view = {
        latitude: from.latitude + (to.latitude - from.latitude) * eased,
        longitude: from.longitude + east * eased,
      };
      requestDraw();
      if (share < 1) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  }

  function requestDraw() {
    if (!isShown) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }

  function draw() {
    // A page in a hidden frame has no size. When it shows again, its new size draws it.
    if (canvas.clientWidth === 0) return;
    paintBall(canvas, { view, sunPoint: getSunPoint(city, hour, sunDay), cities: CITIES, picked: city });
    drawSunWay();
  }

  // The height of the sun over the day: a line from the ruler up to the sun, and the horizon in the middle.
  function drawSunWay() {
    const { clientWidth: width, clientHeight: height } = graph;
    const toRow = (degrees) => height / 2 - (degrees / 180) * height;
    const toPoint = (at) => [(at / 24) * width, toRow(getSunHeight(at, sunDay))];
    const way = Array.from({ length: 97 }, (_, index) => index / 4);
    const horizon = height / 2;
    const [x, y] = toPoint(hour);
    const { sunrise, sunset } = sunDay;
    const hasSunrise = sunset > sunrise && sunset - sunrise < 24;
    const day = [sunrise, ...way.filter((at) => at > sunrise && at < sunset), sunset].map(toPoint);
    const crossings = hasSunrise ? [toPoint(sunrise), toPoint(sunset)] : [];
    paint(graph, [
      ...HEIGHTS.map((degrees) =>
        line('faint', [
          [0, toRow(degrees)],
          [width, toRow(degrees)],
        ]),
      ),
      line('leader', [
        [0, horizon],
        [width, horizon],
      ]),
      line('assembly', way.map(toPoint)),
      line('strong', hasSunrise ? day : [[0, 0]]),
      line('leader', [
        [x, height],
        [x, y],
      ]),
      ...crossings.map((point) => circle('ring', point, 3.5)),
      circle('light-glow', [x, y], 11),
      circle('light', [x, y], 5),
    ]);
    [rise, set].forEach((mark, index) => {
      mark.textContent = hasSunrise ? toClock([sunrise, sunset][index]) : '';
      mark.style.left = `${crossings[index]?.[0] ?? 0}px`;
    });
  }

  function turn({ clientX, clientY }) {
    const { radius } = getBall(canvas, view);
    const degrees = toDegrees(1 / radius);
    const tilt = turnStart.view.latitude + (clientY - turnStart.y) * degrees;
    view = {
      latitude: Math.min(MOST_TILT, Math.max(-MOST_TILT, tilt)),
      longitude: turnStart.view.longitude - (clientX - turnStart.x) * degrees,
    };
    requestDraw();
  }

  function pickNearest({ clientX, clientY }) {
    const { left, top } = canvas.getBoundingClientRect();
    const { place, isFront } = getBall(canvas, view);
    const getDistance = (one) => {
      const [x, y] = place(toVector(one));
      return Math.hypot(x + left - clientX, y + top - clientY);
    };
    const [nearest] = CITIES.filter((one) => isFront(toVector(one))).sort((a, b) => getDistance(a) - getDistance(b));
    if (nearest && getDistance(nearest) < NEAR) pickCity(nearest);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || turnStart) return; // one finger turns it
    cancelAnimationFrame(glide);
    canvas.setPointerCapture(event.pointerId);
    turnStart = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, view };
  });
  const isTurning = ({ pointerId }) => turnStart?.pointerId === pointerId;
  canvas.addEventListener('pointermove', (event) => isTurning(event) && turn(event));
  canvas.addEventListener('pointerup', (event) => {
    if (!isTurning(event)) return;
    const moved = Math.hypot(event.clientX - turnStart.x, event.clientY - turnStart.y);
    turnStart = null;
    if (moved < CLICK) pickNearest(event);
  });
  canvas.addEventListener('pointercancel', (event) => {
    if (isTurning(event)) turnStart = null;
  });

  // The ruler is a day, so past its end it goes on at its start. The browser stops the handle there, so a drag takes the hour
  // from the pointer.
  const getLine = () => slider.parentElement.getBoundingClientRect();
  slider.addEventListener('pointerdown', ({ button, pointerId, clientX }) => {
    if (button !== 0 || drag) return;
    const { left, width } = getLine();
    const aside = clientX - left - (hour / 24) * width;
    const isOnHandle = Math.abs(aside) <= (slider.offsetWidth - width) / 2;
    // A press beside the middle of the handle does not move it.
    drag = { pointerId, aside: isOnHandle ? aside : 0, hasMoved: false };
  });
  // The pointer may leave the ruler, so the whole page listens.
  document.addEventListener('pointermove', ({ pointerId, clientX }) => {
    if (drag?.pointerId !== pointerId) return;
    drag.hasMoved = true;
    isLive = false;
    const { left, width } = getLine();
    setHour(wrap(((clientX - drag.aside - left) / width) * 24, 24));
  });
  for (const end of ['pointerup', 'pointercancel']) {
    document.addEventListener(end, ({ pointerId }) => {
      if (drag?.pointerId === pointerId) drag = null;
    });
  }
  slider.addEventListener('input', () => {
    isLive = false;
    setHour(drag?.hasMoved ? hour : slider.valueAsNumber);
  });
  // At an end the key starts from the other one, and the browser takes the step.
  slider.addEventListener('keydown', ({ key }) => {
    if (hour === 24 && ['ArrowRight', 'ArrowUp', 'PageUp'].includes(key)) setHour(0);
    if (hour === 0 && ['ArrowLeft', 'ArrowDown', 'PageDown'].includes(key)) setHour(24);
  });
  now.addEventListener('click', () => {
    isLive = true;
    setTime(Date.now());
  });

  const followClock = () => isLive && setTime(Date.now());
  [city] = CITIES;
  cityButtons[0].firstChild.setAttribute('aria-pressed', 'true');
  view = getCityView(city);
  setTime(Date.now());

  return {
    parts: [
      canvas,
      make(
        'div',
        { class: 'sun-side' },
        make('ul', { class: 'cities', 'aria-label': 'City' }, ...cityButtons),
        clock,
        now,
        heightText,
        make(
          'div',
          { class: 'graph' },
          graph,
          make('span', { class: 'horizon' }, 'Horizon'),
          rise,
          set,
          ...heightWords,
        ),
        ruler,
      ),
    ],
    draw,
    onShow() {
      isShown = true;
      followClock();
      minute = setInterval(followClock, MINUTE_MS);
    },
    onHide() {
      isShown = false;
      clearInterval(minute);
    },
  };
}
