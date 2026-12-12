import { still as stillQuery } from './settings.js';
const SETTLE_TIME = 160;
const FADE_TIME = 220;

const portrait = matchMedia('(orientation: portrait)');
const listeners = new Set();
let current = null;
let busy = false;
let started = false;

function read() {
  return portrait.matches ? 'portrait' : 'landscape';
}

function frames(count) {
  return new Promise((resolve) => {
    const step = () => (count-- <= 0 ? resolve() : requestAnimationFrame(step));
    step();
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scrollAnchor() {
  const max = document.documentElement.scrollHeight - innerHeight;
  return max > 0 ? scrollY / max : 0;
}

function restoreScroll(ratio) {
  const max = document.documentElement.scrollHeight - innerHeight;
  if (max > 0) scrollTo({ top: Math.round(ratio * max), behavior: 'instant' });
}

async function apply() {
  const next = read();
  if (next === current || busy) return;
  busy = true;
  const root = document.documentElement;
  const ratio = scrollAnchor();
  const still = stillQuery.matches;
  if (current !== null && !still) {
    root.classList.add('reorienting');
    await wait(FADE_TIME / 2);
  }
  current = read();
  root.dataset.orientation = current;
  await frames(2);
  await wait(SETTLE_TIME);
  dispatchEvent(new Event('resize'));
  for (const listener of listeners) listener(current);
  await frames(1);
  restoreScroll(ratio);
  root.classList.remove('reorienting');
  busy = false;
  if (read() !== current) apply();
}

export function onOrientation(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function orientation() {
  return current ?? read();
}

export function setupOrientation() {
  if (started) return;
  started = true;
  current = read();
  document.documentElement.dataset.orientation = current;
  portrait.addEventListener('change', apply);
  screen.orientation?.addEventListener?.('change', apply);
  addEventListener('orientationchange', apply);
}
