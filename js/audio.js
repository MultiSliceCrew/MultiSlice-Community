import { MUSIC, SOUNDS, asset } from './config.js';
import { settings } from './settings.js';

class SiteAudio {
  constructor() {
    this.enabled = settings.get('music');
    this.unlocked = false;
    this.music = new Audio(asset(MUSIC.path));
    this.music.loop = true;
    this.music.volume = 0;
    this.music.preload = 'none';
    this.sounds = {};
    this.listeners = new Set();
    this.fallbackStart = performance.now();
    this.fading = false;
    settings.onChange((key, value) => {
      if (key === 'music' && value !== this.enabled) this.toggle();
      if (key === 'musicVolume' && !this.fading && !this.music.paused) this.music.volume = this.musicVolume;
    });
  }

  get musicVolume() {
    return Math.max(0, Math.min(1, settings.get('musicVolume') / 100));
  }

  get soundVolume() {
    return Math.max(0, Math.min(1, settings.get('soundVolume') / 100));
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
    this.fading = true;
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - start) / 4000));
      this.music.volume = t * this.musicVolume;
      if (t < 1 && !this.music.paused) requestAnimationFrame(step);
      else this.fading = false;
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
    settings.set('music', this.enabled);
    if (this.enabled && this.unlocked && !this.suspended) this.startMusic();
    else this.music.pause();
    for (const listener of this.listeners) listener(this.enabled);
  }

  play(name, volume = 0.6) {
    if (!this.unlocked || !SOUNDS[name] || this.soundVolume <= 0) return;
    this.sounds[name] ??= new Audio(asset(SOUNDS[name]));
    const sound = this.sounds[name].cloneNode();
    sound.volume = Math.min(1, volume * this.soundVolume / 0.6);
    sound.play().catch(() => {});
  }

  get beat() {
    const seconds = !this.music.paused && this.music.currentTime > 0 ? this.music.currentTime : (performance.now() - this.fallbackStart) / 1000;
    return (seconds * MUSIC.bpm) / 60;
  }
}

export const audio = new SiteAudio();
