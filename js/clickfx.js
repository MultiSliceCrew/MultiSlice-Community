import { settings, still } from './settings.js';

const PRESSABLE = [
  '.button',
  'a.card',
  '.mod-tile',
  '.topic-card',
  '.category-button',
  '.chip',
  '.topnav a',
  '.brand',
  '.menu-item',
  '.music-toggle',
  '.install-button',
  '.dialog-close',
  '.gallery-thumb',
  '.maintenance-retry'
].join(',');
const IGNORED = 'input, textarea, select, [contenteditable], .back-button, iframe';
const NOTE_COLORS = ['#c24b99', '#00ffff', '#12fa05', '#f9393f'];
const MAX_BURSTS = 5;

let layer = null;
let bursts = 0;
let pressed = null;

function getLayer() {
  if (!layer || !layer.isConnected) {
    layer = document.createElement('div');
    layer.className = 'click-layer';
    layer.setAttribute('aria-hidden', 'true');
  }
  const host = document.querySelector('dialog[open]') ?? document.body;
  if (layer.parentElement !== host) host.append(layer);
  return layer;
}

function pressTarget(target) {
  const element = target.closest?.(PRESSABLE);
  if (!element || element.disabled || element.getAttribute('aria-disabled') === 'true') return null;
  return element;
}

function press(element) {
  release();
  pressed = element;
  element.getAnimations?.().filter((animation) => animation.id === 'click-release').forEach((animation) => animation.cancel());
  element.animate([{ scale: '1' }, { scale: '0.94' }], { id: 'click-press', duration: 90, easing: 'ease-out', fill: 'forwards' });
}

function release() {
  if (!pressed) return;
  const element = pressed;
  pressed = null;
  element.getAnimations?.().filter((animation) => animation.id === 'click-press').forEach((animation) => animation.cancel());
  element.animate([{ scale: '0.94' }, { scale: '1.04', offset: 0.55 }, { scale: '1' }], {
    id: 'click-release',
    duration: 240,
    easing: 'ease-out'
  });
}

function burst(x, y) {
  if (bursts >= MAX_BURSTS) return;
  bursts++;
  const host = getLayer();
  const group = document.createElement('div');
  group.className = 'click-burst';
  group.style.left = `${x}px`;
  group.style.top = `${y}px`;

  const ring = document.createElement('span');
  ring.className = 'click-ring';
  group.append(ring);
  const animations = [
    ring.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.2)', opacity: 1 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
      ],
      { duration: 460, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }
    )
  ];

  const count = 6;
  const offset = Math.random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const note = document.createElement('span');
    note.className = 'click-note';
    note.style.background = NOTE_COLORS[i % NOTE_COLORS.length];
    group.append(note);
    const angle = offset + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const distance = 34 + Math.random() * 26;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const spin = (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 180);
    animations.push(
      note.animate(
        [
          { transform: 'translate(-50%, -50%) rotate(45deg) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${45 + spin}deg) scale(0.3)`, opacity: 0 }
        ],
        { duration: 560 + Math.random() * 160, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)', fill: 'forwards' }
      )
    );
  }

  host.append(group);
  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    group.remove();
    bursts--;
  });
}

export function setupClickEffects() {
  if (!document.body || document.body.dataset.clickFx) return;
  document.body.dataset.clickFx = 'on';

  document.addEventListener(
    'pointerdown',
    (event) => {
      if (still.matches || !settings.get('clickEffects') || event.button !== 0) return;
      const element = pressTarget(event.target);
      if (element) press(element);
    },
    { passive: true }
  );
  for (const type of ['pointerup', 'pointercancel', 'dragstart']) document.addEventListener(type, release, { passive: true });
  addEventListener('blur', release);
  addEventListener('scroll', release, { passive: true, capture: true });

  document.addEventListener('click', (event) => {
    if (still.matches || !settings.get('clickEffects') || event.target.closest?.(IGNORED)) return;
    let x = event.clientX;
    let y = event.clientY;
    if (event.detail === 0 || (x === 0 && y === 0)) {
      const rect = event.target.getBoundingClientRect?.();
      if (!rect) return;
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
    burst(x, y);
  });
}
