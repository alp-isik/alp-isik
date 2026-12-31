// The title block grows small when it has scrolled away: its photo, name and contact stay at the top (css/title-bar.css).
// Without this script it scrolls away as a whole.
const block = document.querySelector('.title-block');
const name = block.querySelector('h1 a');
const LOW = matchMedia('(max-height: 480px)');
// So much of the block is still in view when the bar takes its place, in pixels.
const LEFT = 48;

function fit(how) {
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

// Without the root, a browser skips the margin when this page stands in a frame of another site.
new IntersectionObserver(() => fit('comes'), { root: document, rootMargin: `-${LEFT}px 0px 0px` }).observe(block);

// Only the width changes the height of the block. A phone also changes the height of the window at each scroll.
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return;
  width = innerWidth;
  fit('stays');
});
LOW.addEventListener('change', () => fit('stays'));
