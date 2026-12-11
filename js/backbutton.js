import { Atlas, AnimatedSprite } from './atlas.js';
import { audio } from './audio.js';

const CONFIRM_FRAMES = Array.from({ length: 17 }, (_, i) => i + 6);

class BackButton {
  constructor(onBack) {
    this.onBack = onBack;
    this.sprite = null;
    this.held = false;
    this.confirming = false;
    this.visible = true;
    this.element = document.createElement('button');
    this.element.type = 'button';
    this.element.className = 'back-button';
    this.element.setAttribute('aria-label', 'Back');
    this.canvas = document.createElement('canvas');
    this.canvas.width = 297;
    this.canvas.height = 270;
    this.element.append(this.canvas);
    document.body.append(this.element);
    this.bind();
    this.load();
  }

  async load() {
    try {
      const atlas = await Atlas.load('ui/back-button');
      this.sprite = new AnimatedSprite(this.canvas, atlas, {
        idle: atlas.animation('back', [0]),
        hold: atlas.animation('back', [5]),
        confirm: atlas.animation('back', CONFIRM_FRAMES)
      });
      this.sprite.play('idle');
      this.element.classList.add('ready');
    } catch {
      this.element.classList.add('fallback');
      this.element.textContent = '←';
    }
  }

  bind() {
    const element = this.element;
    element.addEventListener('pointerdown', (event) => {
      if (this.confirming) return;
      element.setPointerCapture?.(event.pointerId);
      this.held = true;
      element.classList.add('held');
      navigator.vibrate?.(10);
      this.sprite?.play('hold');
    });
    element.addEventListener('pointerup', (event) => {
      if (!this.held) return;
      const rect = element.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (inside) this.confirm();
      else this.release();
    });
    element.addEventListener('pointercancel', () => this.release());
    element.addEventListener('click', (event) => {
      event.preventDefault();
      if (event.detail === 0) this.confirm();
    });
  }

  release() {
    if (this.confirming) return;
    this.held = false;
    this.element.classList.remove('held');
    this.sprite?.play('idle');
  }

  confirm() {
    if (this.confirming || !this.visible) return;
    this.confirming = true;
    this.held = false;
    this.element.classList.add('held');
    navigator.vibrate?.(25);
    audio.unlock();
    audio.play('cancel', 0.6);
    if (!this.sprite) {
      this.finish();
      return;
    }
    this.sprite.play('confirm');
  }

  finish() {
    this.confirming = false;
    this.element.classList.remove('held');
    this.sprite?.play('idle');
    this.onBack();
  }

  update(delta) {
    if (!this.sprite) return;
    this.sprite.update(delta);
    if (this.confirming && this.sprite.current === 'confirm' && this.sprite.finished) this.finish();
  }

  setVisible(visible) {
    this.visible = visible;
    this.element.hidden = !visible;
  }

  mountIn(container) {
    if (this.element.parentElement !== container) container.append(this.element);
  }
}

let button = null;

export function createBackButton(onBack) {
  button ??= new BackButton(onBack);
  button.onBack = onBack;
  return button;
}

export function updateBackButton(delta) {
  button?.update(delta);
}
