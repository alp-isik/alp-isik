// What everything that moves needs: whether the visitor asked for less motion, and a pause.
export const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
