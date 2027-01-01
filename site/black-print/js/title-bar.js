// The title block grows small when it has scrolled away: its photo, name and contact stay at the top (css/title-bar.css).
// Without this script it scrolls away as a whole. The names of the projects join it when their own row is under the bar.
const block = document.querySelector('.title-block');
const name = block.querySelector('h1 a');
const LOW = matchMedia('(max-height: 480px)');
const contact = block.querySelector('.contact');
const row = document.querySelector('.projects-head');
const names = row.querySelector('.project-names');
// So much of the block is still in view when the bar takes its place, in pixels.
const LEFT = 48;
const BAR = 56;
// The room on each side of the names
const AIR = 28;
// Here in the window the project that is read now is marked, as a share of the height.
const READ_AT = 20;

function fitBlock(how) {
  // First the whole block, to measure it in the window as it is now
  block.removeAttribute('data-small');
  const { bottom, height } = block.getBoundingClientRect();
  // Exactly at the edge the observer still counts the block as in view and does not call again, so there it is whole.
  const isSmall = bottom < LEFT && !LOW.matches;
  if (isSmall) {
    block.style.setProperty('--held', `${height}px`);
    block.dataset.small = how;
  }
  // The name leads to the top, and at the top it leads nowhere.
  if (isSmall) name.setAttribute('href', '#');
  else name.removeAttribute('href');
}

// The names stand between the name and the contact, when all of them fit there in one line.
function fitNames(how) {
  row.removeAttribute('data-in-bar');
  const { bottom, height } = row.getBoundingClientRect();
  if (bottom >= BAR || LOW.matches) return;
  // After a jump the browser can tell about the row before it tells about the block, and the names measure the bar.
  if (!block.dataset.small) fitBlock('comes');
  const start = name.getBoundingClientRect().right + AIR;
  row.style.setProperty('--held', `${height}px`);
  row.style.setProperty('--start', `${start}px`);
  row.dataset.inBar = how;
  const end = names.getBoundingClientRect().right + AIR;
  if (end > contact.getBoundingClientRect().left) row.removeAttribute('data-in-bar');
}

// Without the root, a browser skips the margin when this page stands in a frame of another site.
const watch = (element, edge, onCross) =>
  new IntersectionObserver(onCross, { root: document, rootMargin: `-${edge}px 0px 0px` }).observe(element);
watch(block, LEFT, () => fitBlock('comes'));
watch(row, BAR, () => fitNames('comes'));

function fitAgain() {
  fitBlock('stays');
  fitNames('stays');
}

// Only the width changes the height of the block. A phone also changes the height of the window at each scroll.
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  fitAgain();
});
LOW.addEventListener('change', fitAgain);

// Marks the project that is read now. Right between two projects both count, and the lower one is marked. In a tall window
// the last project is still high up at the end of the page, so the foot ends it too.
const projects = [...document.querySelectorAll('.project')];
const foot = document.querySelector('footer').lastElementChild;
const reached = new Set();

function mark(entries) {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting) reached.add(target);
    else reached.delete(target);
  }
  const now = [...projects, foot].findLast((part) => reached.has(part));
  for (const link of names.querySelectorAll('a')) {
    if (link.hash === `#${now?.id}`) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}

const reader = new IntersectionObserver(mark, {
  root: document,
  rootMargin: `-${READ_AT}% 0px -${100 - READ_AT}%`,
});
for (const project of projects) reader.observe(project);
new IntersectionObserver(mark, { root: document }).observe(foot);
