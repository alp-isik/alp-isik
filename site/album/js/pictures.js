// A picture of the album: a day and a night file, and loading the one that shows now.
export const isNight = () => document.documentElement.dataset.theme === 'night';
export const fileOf = (img, atNight = isNight()) => (atNight && img.dataset.night) || img.dataset.day;
// Done when the picture is ready to show. One that failed loads again.
export function setPicture(img) {
  const src = fileOf(img);
  const hasFailed = img.complete && !img.naturalWidth;
  if (img.getAttribute('src') !== src || hasFailed) img.src = src;
  return img.decode().catch(() => {});
}
// The other half of the day waits in the cache, so the light changes without a gap.
export const warm = (src) => new Promise((done) => Object.assign(new Image(), { onload: done, onerror: done, src }));
