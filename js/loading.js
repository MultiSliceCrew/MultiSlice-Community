import { settings, still as stillQuery } from './settings.js';
import { Atlas } from './atlas.js';
import { asset } from './config.js';

const CHARACTERS = [
  { path: 'ui/loading/characters/bf/bf', offsets: [40, 105], scale: 0.38, weight: 400 },
  { path: 'ui/loading/characters/gf/gf', offsets: [70, 110], scale: 0.38, weight: 400 }
];
const MIC_STAND = 'ui/loading/mic-stand.png';
const FUNKAY = 'ui/loading/funkay.png';
const MIC_SCALE = 0.34;
const BAR_PAD = 16;
const FILL_TIME = 0.35;
const FPS = 24;
const FADE_TIME = 180;
const CREEP_LIMIT = 0.85;
const CREEP_TIME = 1.6;
const GIVE_UP = 10000;
const FLAG = 'ms-loading';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pickCharacter() {
  const total = CHARACTERS.reduce((sum, character) => sum + character.weight, 0);
  let roll = Math.random() * total;
  for (const character of CHARACTERS) {
    roll -= character.weight;
    if (roll <= 0) return character;
  }
  return CHARACTERS[0];
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${url}`));
    image.src = url;
  });
}

class LoadingScreen {
  constructor() {
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.mic = null;
    this.atlases = new Map();
    this.preloading = null;
    this.character = null;
    this.frames = [];
    this.frameTime = 0;
    this.active = false;
    this.target = 0;
    this.display = 0;
    this.started = 0;
    this.creep = true;
    this.last = 0;
    this.raf = 0;
    this.filled = null;
    this.still = stillQuery;
    this.coverColor = '#000';
  }

  preload() {
    this.preloading ??= Promise.allSettled([
      loadImage(asset(MIC_STAND)).then((image) => {
        this.mic = image;
      }),
      ...CHARACTERS.map((character) =>
        Atlas.load(character.path).then((atlas) => {
          this.atlases.set(character.path, atlas);
        })
      )
    ]);
    return this.preloading;
  }

  preloadWhenIdle() {
    const run = () => this.preload();
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 1200);
  }

  build() {
    if (this.root) return;
    this.root = document.createElement('div');
    this.root.className = 'loading-screen';
    this.root.setAttribute('role', 'progressbar');
    this.root.setAttribute('aria-label', 'Loading');
    this.root.setAttribute('aria-valuemin', '0');
    this.root.setAttribute('aria-valuemax', '100');
    this.root.hidden = true;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.caption = document.createElement('p');
    this.caption.className = 'loading-caption';
    this.root.append(this.canvas, this.caption);
    document.body.append(this.root);
    addEventListener('resize', () => {
      if (this.active) this.draw();
    });
  }

  get isActive() {
    return this.active;
  }

  async show({ instant = false, progress = 0, style = '', caption = '' } = {}) {
    this.build();
    this.preload();
    this.root.classList.toggle('funkay', style === 'funkay');
    this.coverColor = style === 'funkay' ? '#caff4d' : '#000';
    if (style === 'funkay') this.root.style.backgroundImage = `url("${asset(FUNKAY)}")`;
    else this.root.style.backgroundImage = '';
    this.caption.textContent = caption;
    this.caption.hidden = caption === '';
    this.root.setAttribute('aria-label', caption || 'Loading');
    const character = pickCharacter();
    this.character = character;
    this.frames = [];
    this.frameTime = 0;
    this.target = progress;
    this.display = progress;
    this.started = performance.now();
    this.creep = true;
    this.filled = null;
    if (!this.active) {
      this.active = true;
      this.root.hidden = false;
      this.root.classList.toggle('instant', instant);
      this.root.classList.remove('visible');
      void this.root.offsetWidth;
      this.root.classList.add('visible');
      this.last = performance.now();
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame((time) => this.tick(time));
    } else {
      this.root.classList.toggle('instant', instant);
      this.root.classList.add('visible');
    }
    this.draw();
    if (!instant) await wait(FADE_TIME);
  }

  waitFilled() {
    if (!this.active || this.display >= 1) return Promise.resolve();
    return new Promise((resolve) => {
      const previous = this.filled;
      this.filled = () => {
        previous?.();
        resolve();
      };
    });
  }

  setProgress(progress) {
    this.target = Math.max(this.target, Math.min(1, Math.max(0, progress)));
  }

  track(tasks) {
    const list = tasks.filter(Boolean);
    if (list.length === 0) return Promise.resolve();
    let done = 0;
    this.creep = false;
    return Promise.allSettled(
      list.map((task) =>
        Promise.resolve(task).finally(() => {
          done++;
          this.setProgress((done / list.length) * 0.95);
        })
      )
    );
  }

  async finish(ready, { instant = false } = {}) {
    if (!this.active) return;
    if (ready) await Promise.race([Promise.resolve(ready).catch(() => {}), wait(GIVE_UP)]);
    if (!this.active) return;
    this.setProgress(1);
    if (this.display < 1) await new Promise((resolve) => (this.filled = resolve));
    await this.hide({ instant });
  }

  async hide({ instant = false } = {}) {
    if (!this.active) return;
    this.root.classList.toggle('instant', instant);
    this.root.classList.remove('visible');
    if (!instant) await wait(FADE_TIME);
    if (this.root.classList.contains('visible')) return;
    this.active = false;
    this.root.hidden = true;
    cancelAnimationFrame(this.raf);
    this.filled?.();
    this.filled = null;
  }

  tick(time) {
    if (!this.active) return;
    const elapsed = Math.min(0.1, (time - this.last) / 1000);
    this.last = time;
    if (this.creep) {
      const seconds = (time - this.started) / 1000;
      this.setProgress(CREEP_LIMIT * (1 - Math.exp(-seconds / CREEP_TIME)));
    }
    if (this.display < this.target) {
      const eased = this.display + (this.target - this.display) * (1 - Math.pow(0.2, elapsed * 4));
      this.display = Math.min(this.target, Math.max(eased, this.display + elapsed / FILL_TIME));
    }
    if (this.display >= 1 && this.filled) {
      const resolve = this.filled;
      this.filled = null;
      resolve();
    }
    this.frameTime += elapsed;
    this.root.setAttribute('aria-valuenow', String(Math.round(this.display * 100)));
    this.draw();
    this.raf = requestAnimationFrame((next) => this.tick(next));
  }

  draw() {
    if (!this.canvas) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const width = innerWidth;
    const height = innerHeight;
    if (this.canvas.width !== Math.round(width * ratio) || this.canvas.height !== Math.round(height * ratio)) {
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(height * ratio);
    }
    const ctx = this.ctx;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const scale = Math.max(0.3, Math.min(width / 700, height / 720, 1.6));

    let micX = width - 45 * scale;
    let micY = height - 30 * scale;
    let micWidth = 0;
    let micHeight = 0;
    if (this.mic) {
      micWidth = this.mic.width * MIC_SCALE * scale;
      micHeight = this.mic.height * MIC_SCALE * scale;
      micX = width - (micWidth + 45 * scale);
      micY = height - (micHeight + 30 * scale);
      ctx.drawImage(this.mic, micX, micY, micWidth, micHeight);
      const barWidth = micWidth + BAR_PAD * scale;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = this.coverColor;
      ctx.fillRect(micX + (barWidth - BAR_PAD * scale) * this.display, micY, barWidth, micHeight + BAR_PAD * scale);
      ctx.globalAlpha = 1;
    }

    const character = this.character;
    const atlas = character ? this.atlases.get(character.path) : null;
    if (!atlas) return;
    if (this.frames.length === 0) this.frames = atlas.animation('run');
    if (this.frames.length === 0) return;
    const frame = this.frames[Math.floor(this.frameTime * (this.still.matches ? 0 : FPS)) % this.frames.length];
    const first = this.frames[0];
    const size = character.scale * scale;
    const x = width - (first.frameWidth * size + character.offsets[0] * scale);
    const y = height - (first.frameHeight * size + character.offsets[1] * scale);
    atlas.drawFrame(ctx, frame, x, y, size);
  }
}

export const loading = new LoadingScreen();

function isPageLink(url) {
  if (url.origin !== location.origin) return false;
  if (url.pathname === location.pathname) return false;
  const file = url.pathname.split('/').pop();
  return file === '' || file.endsWith('.html');
}

export async function navigate(target) {
  const url = new URL(target, location.href);
  if (!isPageLink(url)) {
    location.assign(url.href);
    return;
  }
  if (loading.still.matches || !settings.get('loadingScreen')) {
    location.assign(url.href);
    return;
  }
  await loading.show();
  try {
    sessionStorage.setItem(FLAG, String(loading.display));
  } catch {}
  location.assign(url.href);
}

export function setupPageLoading(ready) {
  let carried = null;
  try {
    carried = sessionStorage.getItem(FLAG);
    sessionStorage.removeItem(FLAG);
  } catch {}
  document.documentElement.classList.remove('loading-pending');

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    const url = new URL(link.getAttribute('href'), location.href);
    if (!isPageLink(url)) return;
    event.preventDefault();
    navigate(url.href);
  });

  addEventListener('pageshow', (event) => {
    if (event.persisted) loading.hide({ instant: true });
  });

  if (carried === null) {
    loading.preloadWhenIdle();
    return;
  }
  const progress = Number(carried) || 0;
  loading.show({ instant: true, progress });
  loading.finish(Promise.all([ready, loading.preload()]));
}
