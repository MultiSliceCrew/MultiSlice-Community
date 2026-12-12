const STORAGE_KEY = 'multislice-options';
const OLD_MUSIC_KEY = 'multislice-music';

export const DEFAULTS = {
  music: true,
  musicVolume: 70,
  soundVolume: 60,
  clickEffects: true,
  motion: 'auto',
  loadingScreen: true,
  language: 'auto',
  installTarget: 'multislice'
};

function read() {
  const values = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved && typeof saved === 'object') {
      for (const key of Object.keys(DEFAULTS)) {
        if (typeof saved[key] === typeof DEFAULTS[key]) values[key] = saved[key];
      }
    } else if (localStorage.getItem(OLD_MUSIC_KEY) === 'off') {
      values.music = false;
    }
  } catch {}
  return values;
}

class Settings {
  constructor() {
    this.values = read();
    this.listeners = new Set();
  }

  get(key) {
    return this.values[key];
  }

  set(key, value) {
    if (!(key in DEFAULTS) || this.values[key] === value) return;
    this.values[key] = value;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values));
    } catch {}
    for (const listener of this.listeners) listener(key, value);
  }

  reset() {
    for (const key of Object.keys(DEFAULTS)) this.set(key, DEFAULTS[key]);
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const settings = new Settings();

const systemStill = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Works like `matchMedia('(prefers-reduced-motion: reduce)')`, but follows the Animations option too.
 */
class MotionQuery {
  constructor() {
    this.listeners = new Set();
    const notify = () => {
      document.documentElement.classList.toggle('still', this.matches);
      for (const listener of this.listeners) listener({ matches: this.matches });
    };
    systemStill.addEventListener?.('change', notify);
    settings.onChange((key) => {
      if (key === 'motion') notify();
    });
    document.documentElement.classList.toggle('still', this.matches);
  }

  get matches() {
    const mode = settings.get('motion');
    if (mode === 'reduced') return true;
    if (mode === 'full') return false;
    return systemStill.matches;
  }

  addEventListener(type, listener) {
    if (type === 'change') this.listeners.add(listener);
  }

  removeEventListener(type, listener) {
    if (type === 'change') this.listeners.delete(listener);
  }
}

export const still = new MotionQuery();
