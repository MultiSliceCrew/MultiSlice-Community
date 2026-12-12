import { settings, still as stillQuery } from './settings.js';
import { loading } from './loading.js';

const PARENTS = { title: null, menu: 'title' };
const WIPE_TIME = 320;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class Screens {
  constructor({ initial = 'title', onChange = () => {}, prepare = () => null } = {}) {
    this.prepare = prepare;
    this.screens = new Map([...document.querySelectorAll('[data-screen]')].map((element) => [element.dataset.screen, element]));
    this.onChange = onChange;
    this.state = null;
    this.busy = false;
    this.still = stillQuery;
    this.wipe = document.createElement('div');
    this.wipe.className = 'screen-wipe';
    this.wipe.setAttribute('aria-hidden', 'true');
    document.body.append(this.wipe);

    const start = this.fromHash() ?? initial;
    history.replaceState({ multislice: true, screen: start, from: null }, '', this.url(start));
    this.show(start);

    addEventListener('popstate', (event) => {
      const target = event.state?.screen ?? this.fromHash() ?? 'title';
      this.transition(target);
    });
    addEventListener('hashchange', () => {
      if (history.state?.multislice) return;
      const target = this.fromHash();
      if (target && target !== this.state) this.go(target, { replace: true });
    });
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
      const target = link.getAttribute('href').slice(1);
      if (!this.screens.has(target)) return;
      event.preventDefault();
      this.go(target);
    });
  }

  fromHash() {
    const name = decodeURIComponent(location.hash.slice(1));
    return this.screens.has(name) ? name : null;
  }

  url(name) {
    return name === 'title' ? location.pathname + location.search : `#${name}`;
  }

  parent(name = this.state) {
    if (name in PARENTS) return PARENTS[name];
    return 'menu';
  }

  isSection(name = this.state) {
    return !(name in PARENTS);
  }

  show(name) {
    const previous = this.state;
    this.state = name;
    for (const [key, element] of this.screens) {
      const active = key === name;
      element.classList.toggle('active', active);
      element.hidden = !active;
      element.toggleAttribute('inert', !active);
    }
    document.body.dataset.screen = name;
    document.body.classList.toggle('in-section', this.isSection(name));
    scrollTo(0, 0);
    this.onChange(name, previous);
  }

  async transition(name) {
    if (name === this.state || !this.screens.has(name)) return;
    if (this.busy) {
      this.show(name);
      return;
    }
    this.busy = true;
    if (!this.still.matches) {
      this.wipe.className = 'screen-wipe cover';
      await wait(WIPE_TIME);
    }
    const useLoading = !this.still.matches && settings.get('loadingScreen');
    if (useLoading) await loading.show({ instant: true });
    this.show(name);
    if (!this.still.matches) {
      if (useLoading) await loading.finish(this.prepare(name), { instant: true });
      this.wipe.className = 'screen-wipe reveal';
      await wait(WIPE_TIME);
    }
    this.wipe.className = 'screen-wipe';
    this.busy = false;
  }

  go(name, { replace = false, instant = false } = {}) {
    if (!this.screens.has(name) || name === this.state) return;
    const entry = { multislice: true, screen: name, from: this.state };
    if (replace) history.replaceState(entry, '', this.url(name));
    else history.pushState(entry, '', this.url(name));
    if (instant) this.show(name);
    else this.transition(name);
  }

  back() {
    const parent = this.parent();
    if (!parent) return false;
    if (history.state?.multislice && history.state.from === parent) history.back();
    else this.go(parent, { replace: true });
    return true;
  }
}
