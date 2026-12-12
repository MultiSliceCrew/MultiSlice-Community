import { MUSIC, SOUNDS, asset } from './config.js';

const STORAGE_KEY = 'multislice-music';

function readSetting() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeSetting(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {}
}

class SiteAudio {
  constructor() {
    this.enabled = readSetting();
    this.unlocked = false;
    this.music = new Audio(asset(MUSIC.path));
    this.music.loop = true;
    this.music.volume = 0;
    this.music.preload = 'none';
    this.sounds = {};
    this.listeners = new Set();
    this.fallbackStart = performance.now();
  }

  onChange(listener) {
    this.listeners.add(listener);
    listener(this.enabled);
  }

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    if (this.enabled) this.startMusic();
  }

  startMusic() {
    this.music.play().then(() => this.fadeIn()).catch(() => {});
  }

  fadeIn() {
    const start = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / 4000));
      this.music.volume = t * 0.7;
      if (t < 1 && !this.music.paused) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  suspend(owner) {
    this.holds ??= new Set();
    this.holds.add(owner);
    this.music.pause();
  }

  release(owner) {
    if (!this.holds?.delete(owner) || this.holds.size > 0) return;
    if (this.enabled && this.unlocked) this.startMusic();
  }

  get suspended() {
    return (this.holds?.size ?? 0) > 0;
  }

  toggle() {
    this.enabled = !this.enabled;
    writeSetting(this.enabled);
    if (this.enabled && this.unlocked && !this.suspended) this.startMusic();
    else this.music.pause();
    for (const listener of this.listeners) listener(this.enabled);
  }

  play(name, volume = 0.6) {
    if (!this.enabled || !this.unlocked || !SOUNDS[name]) return;
    this.sounds[name] ??= new Audio(asset(SOUNDS[name]));
    const sound = this.sounds[name].cloneNode();
    sound.volume = volume;
    sound.play().catch(() => {});
  }

  get beat() {
    const seconds = !this.music.paused && this.music.currentTime > 0 ? this.music.currentTime : (performance.now() - this.fallbackStart) / 1000;
    return (seconds * MUSIC.bpm) / 60;
  }
}

export const audio = new SiteAudio();
