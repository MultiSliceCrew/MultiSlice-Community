import { Atlas } from './atlas.js';

const SYMBOLS = {
  '.': '-period-',
  ',': '-comma-',
  '-': '-dash-',
  '!': '-exclamation point-',
  '?': '-question mark-',
  "'": '-apostraphie-',
  '"': '-start quote-',
  '&': '-andpersand-',
  '/': '-forward slash-',
  '\\': '-back slash-',
  '<': '-less than-',
  '>': '-greater than-',
  '♥': '-heart-',
  '×': '-multiply x-',
  '←': '-left arrow-',
  '→': '-right arrow-',
  '↑': '-up arrow-',
  '↓': '-down arrow-'
};

const LINE_HEIGHT = 74;
const SPACE_WIDTH = 40;
const LETTER_GAP = 2;
const FALLBACK_FONT = '62px "VCR OSD Mono", monospace';

let atlasPromise = null;
const texts = new Set();

function getAtlas() {
  atlasPromise ??= Atlas.load('ui/fonts/bold');
  return atlasPromise;
}

function prefixFor(char) {
  if (/[A-Z]/.test(char)) return char;
  return SYMBOLS[char] ?? char;
}

export class AlphabetText {
  constructor(text, { scale = 1, className = '' } = {}) {
    this.text = text.toUpperCase();
    this.scale = scale;
    this.frame = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.className = `alphabet ${className}`.trim();
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', text);
    this.ready = getAtlas().then((atlas) => {
      this.atlas = atlas;
      this.glyphs = [...this.text].map((char) => {
        if (char === ' ') return { char, frames: [] };
        return { char, frames: atlas.animation(prefixFor(char)) };
      });
      this.layout();
      this.draw();
      texts.add(this);
      return this;
    }).catch(() => {
      this.canvas.replaceWith(Object.assign(document.createElement('span'), { className: 'alphabet-fallback', textContent: text }));
    });
  }

  layout() {
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = FALLBACK_FONT;
    let x = 0;
    for (const glyph of this.glyphs) {
      glyph.x = x;
      if (glyph.char === ' ') x += SPACE_WIDTH;
      else if (glyph.frames.length > 0) x += glyph.frames[0].width + LETTER_GAP;
      else {
        glyph.fallbackWidth = measure.measureText(glyph.char).width;
        x += glyph.fallbackWidth + LETTER_GAP;
      }
    }
    this.width = Math.max(1, Math.ceil(x));
    const ratio = window.devicePixelRatio || 1;
    this.canvas.width = Math.ceil(this.width * this.scale * ratio);
    this.canvas.height = Math.ceil(LINE_HEIGHT * this.scale * ratio);
    this.canvas.style.width = `${this.width * this.scale}px`;
    this.canvas.style.height = `${LINE_HEIGHT * this.scale}px`;
    this.pixelScale = this.scale * ratio;
  }

  draw() {
    const ctx = this.canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    ctx.imageSmoothingEnabled = true;
    for (const glyph of this.glyphs) {
      if (glyph.char === ' ') continue;
      if (glyph.frames.length === 0) {
        ctx.font = FALLBACK_FONT;
        ctx.textBaseline = 'bottom';
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#000';
        ctx.fillStyle = '#fff';
        ctx.strokeText(glyph.char, glyph.x, LINE_HEIGHT - 2);
        ctx.fillText(glyph.char, glyph.x, LINE_HEIGHT - 2);
        continue;
      }
      const frame = glyph.frames[this.frame % glyph.frames.length];
      const y = LINE_HEIGHT - frame.height - (glyph.char === '-' ? 24 : 0);
      ctx.drawImage(this.atlas.image, frame.x, frame.y, frame.width, frame.height, glyph.x, y, frame.width, frame.height);
    }
  }

  destroy() {
    texts.delete(this);
  }
}

let elapsed = 0;

export function updateAlphabet(delta) {
  elapsed += delta;
  if (elapsed < 1 / 24) return;
  elapsed %= 1 / 24;
  for (const text of texts) {
    if (!text.canvas.isConnected) continue;
    text.frame++;
    text.draw();
  }
}

export function mountAlphabet(root = document) {
  for (const element of root.querySelectorAll('[data-alphabet]')) {
    if (element.dataset.alphabetMounted) continue;
    element.dataset.alphabetMounted = 'true';
    const scale = Number(element.dataset.scale ?? 1);
    const text = new AlphabetText(element.dataset.alphabet || element.textContent.trim(), { scale });
    element.textContent = '';
    element.append(text.canvas);
    mounted.set(element, text);
  }
}

const mounted = new WeakMap();

export function relabelAlphabet(element, value) {
  element.dataset.alphabet = value;
  const old = mounted.get(element);
  if (old) {
    old.destroy();
    mounted.delete(element);
  }
  delete element.dataset.alphabetMounted;
  element.textContent = '';
  mountAlphabet(element.parentElement ?? document);
}
