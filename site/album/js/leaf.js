// One leaf of the album while it turns. It is a copy of its two pages, cut into upright strips that hang on each other, so
// the outer edge goes first and the card bends. Far away means more leaves, each a little later than the one before. Only
// transform and opacity move, so the browser paints nothing on the way.
export const TURN = 460; // one page, in ms
const RIFFLE = 880; // the whole way through many pages
const STEPS = 14; // key frames for a turn
const MOST_LEAVES = 10; // more than this at once looks the same

export const el = (className, parent) => {
  const e = document.createElement('div');
  e.className = className;
  parent?.append(e);
  return e;
};

export function copyOf(node) {
  const copy = node.cloneNode(true);
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  // It is painted with all its pictures at once, not one after the other.
  copy.querySelectorAll('img').forEach((img) => (img.decoding = 'sync'));
  // A copy of a film would start to load again: the turning page carries the frame of this moment.
  const video = node.querySelector?.('video.is-on');
  const still = copy.querySelector('video');
  if (video && still) {
    const canvas = Object.assign(document.createElement('canvas'), {
      width: video.clientWidth,
      height: video.clientHeight,
      className: 'is-on',
    });
    const { videoWidth: vw, videoHeight: vh } = video;
    const scale = Math.max(canvas.width / vw, canvas.height / vh);
    canvas
      .getContext('2d')
      .drawImage(video, (canvas.width - vw * scale) / 2, (canvas.height - vh * scale) / 2, vw * scale, vh * scale);
    still.replaceWith(canvas);
  } else still?.remove();
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}

const swing = (t) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

// The angle of each strip at each step, 0 to `end` degrees. The outer edge leads, the fold follows.
export function anglesOf(count, end, back) {
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const p = i / STEPS;
    const outer = end * swing(p / 0.8);
    const fold = end * swing((p - 0.2) / 0.8);
    const row = Array.from({ length: count }, (_, k) =>
      count === 1 ? end * swing(p) : fold + ((outer - fold) * k) / (count - 1),
    );
    return back ? row.map((a) => end - a) : row;
  });
}

export function buildLeaf({ width, height, left, count, front, back }) {
  const leaf = el('leaf');
  Object.assign(leaf.style, { left: left + 'px', width: width + 'px', height: height + 'px' });
  const w = width / count;
  const parts = [];
  let parent = leaf;
  for (let k = 0; k < count; k++) {
    const strip = el('strip', parent);
    Object.assign(strip.style, { width: w + 'px', left: k ? w + 'px' : 0 });
    const sides = [
      [front, 'front', k * w],
      [back, 'back', width - (k + 1) * w],
    ].map(([fill, name, shift]) => {
      if (!fill) return null;
      const face = el('face ' + name, strip);
      // Two pixels more, so nothing shines through between two strips.
      if (k < count - 1) face.style[name === 'front' ? 'right' : 'left'] = '-2px';
      fill(face, shift);
      return el('shade', face);
    });
    parts.push({ strip, sides });
    parent = strip;
  }
  return { leaf, parts, w };
}

// From degrees, at most half a turn.
export const rad = (a) => (Math.min(180, a) * Math.PI) / 180;

// lift: how high the leaf lies over the page at its start and at its end, in pixels. Each strip hangs on the one before it,
// so only the first one is lifted, and each of the others turns by the difference.
export function moveLeaf({ parts, angles, time, play, lift: [start, end] }) {
  parts.forEach(({ strip, sides }, k) => {
    const isFirst = k === 0;
    play(
      strip,
      angles.map((row, i) => {
        if (!isFirst) return { transform: `rotateY(${row[k - 1] - row[k]}deg)` };
        const height = start + ((end - start) * i) / STEPS;
        return { transform: `translateZ(${height.toFixed(2)}px) rotateY(${-row[0]}deg)` };
      }),
      time,
    );
    sides.forEach((shade, side) => {
      if (!shade) return;
      const darkest = side ? 0.26 : 0.34;
      play(
        shade,
        angles.map((a) => ({ opacity: darkest * Math.sin(rad(a[k])) })),
        time,
      );
    });
  });
}

// When each of n leaves starts, and how long it takes. The last one lands softly.
export function plan(n) {
  if (n === 1) return [{ delay: 0, duration: TURN }];
  const total = Math.min(RIFFLE, TURN + 90 + n * 55);
  const last = TURN + 40;
  return Array.from({ length: n }, (_, i) => ({
    delay: ((total - last) * i) / (n - 1),
    duration: i === n - 1 ? last : TURN - 30,
  }));
}

// Which leaves fly by: all of them, or an even pick with the first and the last one.
export function pick(from, to) {
  const all = Array.from({ length: Math.abs(to - from) }, (_, i) => (from < to ? from + i : from - 1 - i));
  if (all.length <= MOST_LEAVES) return all;
  return Array.from({ length: MOST_LEAVES }, (_, i) => all[Math.round((i * (all.length - 1)) / (MOST_LEAVES - 1))]);
}

export function player(list) {
  return (node, frames, { delay, duration }) =>
    list.push(node.animate(frames, { delay, duration, easing: 'linear', fill: 'both' }));
}
