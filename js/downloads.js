import { audio } from './audio.js';
import { AnimateAtlas, AnimatePlayer } from './animate.js';

const CHARACTER_PATH = 'ui/mods/characters/';
const SHOCK_TIME = 1400;

function detectPlatform() {
  const agent = navigator.userAgent;
  if (/android/i.test(agent)) return 'android';
  if (/iphone|ipad|ipod/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/mac os x|macintosh/i.test(agent)) return 'macos';
  if (/windows/i.test(agent)) return 'windows';
  if (/linux|x11|cros/i.test(agent)) return 'linux';
  return 'windows';
}

function setupChairs(root) {
  const section = root.closest('[data-screen]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const players = [];
  let raf = 0;
  let last = 0;
  let started = false;

  const visible = () => !section?.hidden && document.visibilityState === 'visible' && root.querySelector('.dl-chairs').offsetParent !== null;

  const tick = (time) => {
    raf = 0;
    if (!visible()) return;
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (!still.matches) for (const player of players) player.update(delta);
    raf = requestAnimationFrame(tick);
  };

  const run = () => {
    if (raf || players.length === 0 || !visible()) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (started) return;
    started = true;
    for (const canvas of root.querySelectorAll('[data-character]')) {
      AnimateAtlas.load(CHARACTER_PATH + canvas.dataset.character)
        .then((atlas) => {
          const player = new AnimatePlayer(canvas, atlas, { fit: ['idle'] });
          player.play('idle', { loop: true });
          players.push(player);
          canvas.classList.add('ready');
          run();
        })
        .catch(() => canvas.remove());
    }
  };

  const check = () => {
    if (section?.hidden) return;
    start();
    run();
  };

  if (section) new MutationObserver(check).observe(section, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', check);
  addEventListener('resize', () => {
    for (const player of players) player.resize();
    run();
  });
  check();

  return {
    shock() {
      if (still.matches) return;
      for (const player of players) {
        player.play('electrocuted', { onEnd: () => player.play('idle', { loop: true }) });
      }
      root.classList.add('shocked');
      setTimeout(() => root.classList.remove('shocked'), SHOCK_TIME);
    }
  };
}

export function setupDownloads() {
  const root = document.getElementById('dl');
  if (!root) return;
  const items = [...root.querySelectorAll('.dl-item')];
  const button = document.getElementById('dl-download');
  const section = root.closest('[data-screen]');
  const chairs = setupChairs(root);
  let selected = null;

  const select = (item, sound = true) => {
    if (!item || item === selected) return;
    if (sound) audio.play('scroll', 0.4);
    selected = item;
    for (const other of items) {
      const active = other === item;
      other.classList.toggle('selected', active);
      other.setAttribute('aria-selected', String(active));
      other.tabIndex = active ? 0 : -1;
    }
    const name = item.querySelector('strong')?.textContent ?? '';
    button.setAttribute('aria-label', `Download MultiSlice for ${name}`);
  };

  const download = () => {
    if (!selected) return;
    audio.play('confirm', 0.6);
    chairs.shock();
    selected.classList.remove('picked');
    void selected.offsetWidth;
    selected.classList.add('picked');
    window.open(button.href, '_blank', 'noopener');
  };

  for (const item of items) {
    item.addEventListener('click', () => {
      if (item === selected) download();
      else select(item);
    });
  }

  button.addEventListener('click', (event) => {
    event.preventDefault();
    download();
  });

  window.addEventListener('keydown', (event) => {
    if (section?.hidden || document.body.dataset.screen !== 'download') return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('dialog[open]')) return;
    const index = items.indexOf(selected);
    if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'ArrowRight' || event.key === 'd') {
      event.preventDefault();
      select(items[(index + 1) % items.length]);
      selected.focus({ preventScroll: true });
    } else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'ArrowLeft' || event.key === 'a') {
      event.preventDefault();
      select(items[(index - 1 + items.length) % items.length]);
      selected.focus({ preventScroll: true });
    } else if (event.key === 'Enter' && !event.target.closest?.('a, button')) {
      event.preventDefault();
      download();
    }
  });

  const detected = detectPlatform();
  select(items.find((item) => item.dataset.platform === detected) ?? items[0], false);
  selected?.querySelector('span span')?.insertAdjacentHTML('beforeend', ' · <em>your device</em>');
}
