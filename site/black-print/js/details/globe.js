// The detail of Meanwhile: the globe with the light of this moment, and the way of the sun over one city from midnight to
// midnight. One button plays 24 hours. A drag turns the globe, a press on a dot picks its city, and the ruler moves the hour.
import { make } from '../make.js';
import { prefersCalm } from '../motion.js';
import { circle, line, paint } from '../shapes.js';
import { getBall, paintBall, toVector } from './globe-ball.js';
import { makeScale } from './scale.js';
import { DAY_MS, getSunDay, getSunHeight, getSunPoint, HOUR_MS, isSunUp, toDegrees, toHalfTurn, wrap } from './sun.js';

// Cities all around the Earth, so at each moment some have day and some have night.
const CITIES = [
  { name: 'Oslo', latitude: 59.91, longitude: 10.75, timeZone: 'Europe/Oslo' },
  { name: 'Tromsø', latitude: 69.65, longitude: 18.96, timeZone: 'Europe/Oslo' }, // has days with no sunrise
  { name: 'London', latitude: 51.51, longitude: -0.13, timeZone: 'Europe/London' },
  { name: 'Paris', latitude: 48.85, longitude: 2.35, timeZone: 'Europe/Paris' },
  { name: 'Istanbul', latitude: 41.01, longitude: 28.95, timeZone: 'Europe/Istanbul' },
  { name: 'Tokyo', latitude: 35.69, longitude: 139.69, timeZone: 'Asia/Tokyo' },
  { name: 'Sydney', latitude: -33.87, longitude: 151.21, timeZone: 'Australia/Sydney' },
  { name: 'New York', latitude: 40.71, longitude: -74.01, timeZone: 'America/New_York' }, // the longest name has room at the end
];
// A place in the north stands this far above the middle of the ball. In the south the view goes half the way down.
const ABOVE_MIDDLE = 35;
const SOUTH_SHARE = 0.5;
// The view goes this far east or west of the city, in degrees, to have both day and night in it.
const MOST_ASIDE = 60;
// The globe turns up and down only this far, so north stays up.
const MOST_TILT = 70;
const GLIDE_MS = 800;
// One day takes this long. With less motion it goes in a few steps.
const PLAY_MS = 7000;
const CALM_STEPS = 8;
// A press that moves less than this is a click, and it picks a city that is this near. In pixels.
const CLICK = 5;
const NEAR = 24;
const MINUTE_MS = 60 * 1000;

function getClockAhead(timeZone, time) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }).format(time);
  const [, sign, hours, minutes] = /GMT([+-])(\d+):(\d+)/.exec(name) ?? [null, '+', 0, 0];
  return Number(`${sign}1`) * (Number(hours) + Number(minutes) / 60);
}

function toClock(hour) {
  const minutes = Math.round(hour * 60) % (24 * 60);
  return [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':');
}

const hasSunrise = ({ sunrise, sunset }) => sunset > sunrise && sunset - sunrise < 24;

export function makeGlobe() {
  const canvas = make('canvas', { 'aria-hidden': 'true' });
  const cityButtons = CITIES.map((city) => {
    const button = make('button', { type: 'button', 'aria-pressed': 'false' }, city.name);
    button.addEventListener('click', () => pickCity(city));
    return make('li', {}, button);
  });
  const clock = make('p', { class: 'clock' });
  const dayOrNight = make('span');
  const nextChange = make('span');
  const play = make('button', { class: 'button main', type: 'button' }, 'Play one day');
  const now = make('button', { class: 'quiet', type: 'button' }, 'Back to now');
  const graph = make('svg', { class: 'lines', 'aria-hidden': 'true' });
  const riseTimeText = make('b');
  const setTimeText = make('b');
  const rise = make('span', { class: 'rise', hidden: '' }, 'Sunrise', riseTimeText);
  const set = make('span', { class: 'set', hidden: '' }, 'Sunset', setTimeText);
  const { element: ruler, slider } = makeScale({
    name: 'The hour of the day',
    max: 24,
    gaps: 4,
    small: 12,
    words: ['00:00', '06:00', '12:00', '18:00', '24:00'],
    keep: keepTime,
  });
  let city = null;
  let midnight = 0; // when the day of the city starts
  let sunDay = null;
  let nextSunDay = null;
  let hour = 0;
  let view = { latitude: 0, longitude: 0 }; // the point of the Earth in the middle of the ball
  let isShown = false;
  let isLive = true; // the hour is the real one, until the visitor moves it
  let minute = 0;
  let frame = 0;
  let glide = 0;
  let playing = 0; // the next frame of the day that plays, 0 when none does
  let playedFrom = 0;
  let turnStart = null;
  let pointed = null; // the city under the mouse
  let drag = null; // of the handle on the ruler

  function setTime(time) {
    const clockAhead = getClockAhead(city.timeZone, time);
    const local = time + clockAhead * HOUR_MS;
    midnight = Math.floor(local / DAY_MS) * DAY_MS - clockAhead * HOUR_MS;
    sunDay = getSunDay(city, midnight, clockAhead);
    nextSunDay = getSunDay(city, midnight + DAY_MS, clockAhead);
    setHour((time - midnight) / HOUR_MS);
  }

  function sayNextChange(isUp) {
    const day = isUp || hour < sunDay.noon ? sunDay : nextSunDay;
    if (!hasSunrise(day)) return isUp ? 'The sun stays up all night.' : 'The sun stays down all day.';
    return isUp ? `The sun goes down at ${toClock(day.sunset)}.` : `The sun comes up at ${toClock(day.sunrise)}.`;
  }

  function setHour(value) {
    hour = value;
    const isUp = isSunUp(hour, sunDay);
    dayOrNight.textContent = `${isUp ? 'Day' : 'Night'} in ${city.name}. `;
    nextChange.textContent = sayNextChange(isUp);
    clock.textContent = toClock(hour);
    slider.value = hour;
    now.style.visibility = isLive ? 'hidden' : 'visible';
    slider.setAttribute('aria-valuetext', `${toClock(hour)}. ${dayOrNight.textContent}${nextChange.textContent}`);
    requestDraw();
  }

  // In the middle of the view the sun rises or sets, or is as near to that as the city allows, which stays in view too.
  function getView({ latitude, longitude }) {
    const sunTurn = toHalfTurn((hour - sunDay.noon) * 15); // 0 at noon, 180 at midnight
    const aside = (sunTurn < 0 ? -90 : 90) - sunTurn;
    return {
      latitude: latitude < 0 ? latitude * SOUTH_SHARE : Math.max(0, latitude - ABOVE_MIDDLE),
      longitude: longitude + Math.min(MOST_ASIDE, Math.max(-MOST_ASIDE, aside)),
    };
  }

  // Another city, at the same moment: its clock shows another hour.
  function pickCity(next) {
    stopPlaying();
    const time = midnight + hour * HOUR_MS;
    city = next;
    CITIES.forEach((one, index) => cityButtons[index].firstChild.setAttribute('aria-pressed', one === city));
    setTime(time);
    glideTo(getView(city));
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

  // The globe stands still, and 24 hours go over it. They end where they began, so what was live is live again.
  function playDay() {
    playedFrom = hour;
    const began = performance.now();
    const step = (time) => {
      const share = Math.min(1, Math.max(0, time - began) / PLAY_MS);
      if (share === 1) return endPlaying(playedFrom);
      const shown = prefersCalm() ? Math.floor(share * CALM_STEPS) / CALM_STEPS : share;
      setHour(wrap(playedFrom + shown * 24, 24));
      playing = requestAnimationFrame(step);
    };
    play.textContent = 'Stop';
    playing = requestAnimationFrame(step);
  }

  function endPlaying(at) {
    cancelAnimationFrame(playing);
    playing = 0;
    play.textContent = 'Play one day';
    setHour(at);
    followClock();
  }

  // The visitor takes over at the hour that shows.
  function stopPlaying() {
    if (!playing) return;
    isLive = false;
    endPlaying(hour);
  }

  // For a finger that only scrolls the page: the hour from before it came down, and from before the day that it ended.
  function keepTime() {
    const before = { isLive, hour: playing ? playedFrom : hour };
    return () => {
      isLive = before.isLive;
      setHour(before.hour);
      followClock();
    };
  }

  const followClock = () => isLive && !playing && setTime(Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS);

  function requestDraw() {
    if (!isShown) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }

  function draw() {
    // A page in a hidden frame has no size. When it shows again, its new size draws it.
    if (canvas.clientWidth === 0) return;
    paintBall(canvas, { view, sunPoint: getSunPoint(city, hour, sunDay), cities: CITIES, picked: city, pointed });
    drawSunWay();
  }

  // The way of the sun over the day: under the horizon, over it, and under it again. A line goes from the ruler to the sun.
  function drawSunWay() {
    const { clientWidth: width, clientHeight: height } = graph;
    const horizon = height / 2;
    const toPoint = (at) => [(at / 24) * width, horizon - (getSunHeight(at, sunDay) / 180) * height];
    const quarters = Array.from({ length: 97 }, (_, index) => index / 4);
    const { sunrise, sunset } = sunDay;
    const crossings = hasSunrise(sunDay) ? [sunrise, sunset] : [];
    const day = [...quarters.filter((at) => isSunUp(at, sunDay)), ...crossings].sort((a, b) => a - b);
    const [x, y] = toPoint(hour);
    paint(graph, [
      line('leader', [
        [0, horizon],
        [width, horizon],
      ]),
      line('assembly', quarters.map(toPoint)),
      line('strong', (day.length ? day : [0, 0]).map(toPoint)),
      line('leader', [
        [x, height],
        [x, y],
      ]),
      ...crossings.map((at) => circle('ring', toPoint(at), 3.5)),
      ...(isSunUp(hour, sunDay)
        ? [circle('light-glow', [x, y], 13), circle('light', [x, y], 6)]
        : [circle('ring', [x, y], 6)]),
    ]);
    // Next to a short day there is room for the words, and under a long one.
    graph.parentElement.classList.toggle('has-long-day', sunset - sunrise > 12);
    rise.hidden = set.hidden = !hasSunrise(sunDay);
    riseTimeText.textContent = toClock(sunrise);
    setTimeText.textContent = toClock(sunset);
    rise.style.left = `${toPoint(sunrise)[0]}px`;
    set.style.left = `${toPoint(sunset)[0]}px`;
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

  function findCity({ clientX, clientY }) {
    const { left, top } = canvas.getBoundingClientRect();
    const { place, isFront } = getBall(canvas, view);
    const getDistance = (one) => {
      const [x, y] = place(toVector(one));
      return Math.hypot(x + left - clientX, y + top - clientY);
    };
    const [nearest] = CITIES.filter((one) => isFront(toVector(one))).sort((a, b) => getDistance(a) - getDistance(b));
    return nearest && getDistance(nearest) < NEAR ? nearest : null;
  }

  // A city under the mouse shows its name, and the pointer says that it can be pressed.
  function pointAt(next) {
    if (next === pointed) return;
    pointed = next;
    canvas.toggleAttribute('data-on-city', Boolean(pointed));
    requestDraw();
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || turnStart) return; // one finger turns it
    const putTimeBack = keepTime();
    stopPlaying();
    cancelAnimationFrame(glide);
    canvas.setPointerCapture(event.pointerId);
    pointAt(null);
    turnStart = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, view, putTimeBack };
  });
  const isTurning = ({ pointerId }) => turnStart?.pointerId === pointerId;
  canvas.addEventListener('pointermove', (event) => {
    if (isTurning(event)) return turn(event);
    if (event.pointerType === 'mouse') pointAt(findCity(event));
  });
  canvas.addEventListener('pointerleave', () => pointAt(null));
  canvas.addEventListener('pointerup', (event) => {
    if (!isTurning(event)) return;
    const moved = Math.hypot(event.clientX - turnStart.x, event.clientY - turnStart.y);
    turnStart = null;
    const pressed = moved < CLICK && findCity(event);
    if (pressed) pickCity(pressed);
  });
  canvas.addEventListener('pointercancel', (event) => {
    if (!isTurning(event)) return;
    view = turnStart.view;
    turnStart.putTimeBack();
    turnStart = null;
  });

  // The ruler is a day, so past its end it goes on at its start. The browser stops the handle there, so a drag takes the hour
  // from the pointer.
  const getLine = () => slider.parentElement.getBoundingClientRect();
  slider.addEventListener('pointerdown', ({ button, pointerId, clientX }) => {
    if (button !== 0 || drag) return;
    stopPlaying();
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
    const value = drag?.hasMoved ? hour : slider.valueAsNumber;
    stopPlaying();
    isLive = false;
    setHour(value);
  });
  // At an end the key starts from the other one, and the browser takes the step.
  slider.addEventListener('keydown', ({ key }) => {
    if (hour === 24 && ['ArrowRight', 'ArrowUp', 'PageUp'].includes(key)) setHour(0);
    if (hour === 0 && ['ArrowLeft', 'ArrowDown', 'PageDown'].includes(key)) setHour(24);
  });
  play.addEventListener('click', () => (playing ? stopPlaying() : playDay()));
  now.addEventListener('click', () => {
    stopPlaying();
    isLive = true;
    followClock();
    glideTo(getView(city));
    play.focus({ preventScroll: true }); // the button that was pressed is gone
  });

  [city] = CITIES;
  cityButtons[0].firstChild.setAttribute('aria-pressed', 'true');
  followClock();
  view = getView(city);

  return {
    parts: [
      canvas,
      make(
        'div',
        { class: 'sun-side' },
        make('ul', { class: 'cities', 'aria-label': 'City' }, ...cityButtons),
        clock,
        make('p', { class: 'says' }, dayOrNight, nextChange),
        make('div', { class: 'buttons' }, play, now),
        make('div', { class: 'graph' }, graph, rise, set),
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
      if (playing) endPlaying(playedFrom);
    },
  };
}
