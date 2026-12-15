import { LINKS, asset } from './config.js';
import { mountAlphabet, updateAlphabet } from './alphabet.js';
import { audio } from './audio.js';
import { setupInstall } from './install.js';
import { mountGalaxy, pulseGalaxy, updateGalaxy } from './galaxy.js';
import { updateBackButton } from './backbutton.js';
import { setupClickEffects } from './clickfx.js';
import { setupOrientation } from './orientation.js';
import { setupLanguage } from './i18n.js';
import { showVibeNotice } from './vibenotice.js';

const frameListeners = new Set();
const beatListeners = new Set();

export function onFrame(listener) {
  frameListeners.add(listener);
}

export function onBeat(listener) {
  beatListeners.add(listener);
}

export function applyAssetImages(root = document) {
  for (const element of root.querySelectorAll('[data-asset-bg]')) {
    element.style.backgroundImage = `url("${asset(element.dataset.assetBg)}")`;
  }
  for (const image of root.querySelectorAll('img[data-asset]')) {
    image.src = asset(image.dataset.asset);
  }
}

export function applyLinks(root = document) {
  for (const link of root.querySelectorAll('[data-link]')) {
    const url = LINKS[link.dataset.link];
    if (url) link.href = url;
    else link.closest('[data-optional]')?.remove();
  }
}

function setupMusicButton() {
  const button = document.getElementById('music-toggle');
  if (!button) return;
  button.addEventListener('click', () => {
    audio.unlock();
    audio.toggle();
  });
  audio.onChange((enabled) => {
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? '♪ Music: On' : '♪ Music: Off';
  });
}

let revealObserver = null;

export function observeReveal(root = document) {
  revealObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.1 }
  );
  for (const element of root.querySelectorAll('.reveal:not(.visible)')) revealObserver.observe(element);
}

function startLoop() {
  let last = performance.now();
  let lastBeat = -1;
  const frame = (now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    const beat = Math.floor(audio.beat);
    if (beat !== lastBeat) {
      lastBeat = beat;
      pulseGalaxy();
      for (const listener of beatListeners) listener(beat);
      document.body.classList.remove('bump');
      void document.body.offsetWidth;
      document.body.classList.add('bump');
    }
    updateGalaxy(delta);
    updateBackButton(delta);
    for (const listener of frameListeners) listener(delta);
    updateAlphabet(delta);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export function startSite() {
  setupLanguage();
  setupOrientation();
  mountGalaxy();
  setupClickEffects();
  applyAssetImages();
  applyLinks();
  mountAlphabet();
  setupMusicButton();
  observeReveal();
  setupInstall();
  startLoop();
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
  showVibeNotice();
}
