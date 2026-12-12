import { audio } from './audio.js';
import { Atlas, AnimatedSprite } from './atlas.js';
import { mountAlphabet } from './alphabet.js';
import { LANGUAGES, applyLanguage, onLanguage, t } from './i18n.js';
import { DEFAULTS, settings, still } from './settings.js';
import { showHint } from './install.js';

const CHECKBOX = 'ui/options/checkbox';

const OPTIONS = [
  { key: 'music', type: 'bool' },
  { key: 'musicVolume', type: 'range', min: 0, max: 100, step: 10 },
  { key: 'soundVolume', type: 'range', min: 0, max: 100, step: 10 },
  { key: 'clickEffects', type: 'bool' },
  { key: 'motion', type: 'enum', values: ['auto', 'full', 'reduced'] },
  { key: 'loadingScreen', type: 'bool' },
  { key: 'installTarget', type: 'enum', values: ['multislice', 'fnf'] },
  { key: 'language', type: 'enum', values: LANGUAGES.map(([code]) => code) },
  { key: 'reset', type: 'action' }
];

let checkboxAtlas = null;

function loadCheckbox() {
  checkboxAtlas ??= Atlas.load(CHECKBOX).catch(() => null);
  return checkboxAtlas;
}

function valueText(option) {
  const value = settings.get(option.key);
  switch (option.type) {
    case 'range':
      return `${value}%`;
    case 'enum':
      if (option.key === 'language') return value === 'auto' ? t('options.language.auto') : LANGUAGES.find(([code]) => code === value)?.[1] ?? value;
      return t(`options.${option.key}.${value}`);
    default:
      return '';
  }
}

export function setupOptions() {
  const root = document.getElementById('opt');
  const list = document.getElementById('opt-list');
  const description = document.getElementById('opt-desc');
  if (!root || !list) return;
  const section = root.closest('[data-screen]');
  const rows = [];
  const boxes = new Map();
  let selected = 0;
  let last = performance.now();
  let raf = 0;

  for (const option of OPTIONS) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `opt-row opt-${option.type}`;
    row.setAttribute('role', 'option');
    row.dataset.key = option.key;
    const label = option.key === 'reset' ? 'options.reset' : `options.${option.key}`;
    row.innerHTML = `${option.type === 'bool' ? '<canvas class="opt-check" aria-hidden="true"></canvas>' : '<span class="opt-spacer" aria-hidden="true"></span>'}<span class="opt-label" data-alphabet="${t(label)}" data-i18n-alphabet="${label}" data-scale="0.62"></span>${option.type === 'range' || option.type === 'enum' ? '<span class="opt-value"><span class="opt-arrow" data-step="-1">&lt;</span><span class="opt-value-text"></span><span class="opt-arrow" data-step="1">&gt;</span></span>' : ''}`;
    list.append(row);
    rows.push({ option, row });
  }
  applyLanguage(list);
  mountAlphabet(list);

  loadCheckbox().then((atlas) => {
    if (!atlas) {
      root.classList.add('no-checkbox');
      return;
    }
    for (const { option, row } of rows) {
      if (option.type !== 'bool') continue;
      const canvas = row.querySelector('.opt-check');
      const sprite = new AnimatedSprite(canvas, atlas, {
        off: atlas.animation('Check Box unselected'),
        on: atlas.animation('Check Box selecting animation'),
        held: atlas.animation('Check Box Selected Static')
      });
      sprite.play(settings.get(option.key) ? 'held' : 'off', { loop: true });
      boxes.set(option.key, sprite);
    }
    tick(performance.now());
  });

  const tick = (time) => {
    raf = 0;
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    let busy = false;
    for (const sprite of boxes.values()) {
      if (!still.matches) sprite.update(delta);
      if (sprite.current === 'on' && sprite.finished) sprite.play('held', { loop: true });
      busy = true;
    }
    if (busy && !section?.hidden) raf = requestAnimationFrame(tick);
  };

  const run = () => {
    if (raf || section?.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const center = () => {
    const item = rows[selected]?.row;
    if (!item) return;
    const area = list.parentElement.clientHeight;
    const height = list.scrollHeight;
    let offset = 0;
    if (height > area) {
      offset = area / 2 - (item.offsetTop + item.offsetHeight / 2);
      offset = Math.max(area - height, Math.min(0, offset));
    }
    list.style.transform = `translateY(${Math.round(offset)}px)`;
  };

  const refresh = () => {
    for (const { option, row } of rows) {
      if (option.type === 'bool') {
        row.setAttribute('aria-checked', String(settings.get(option.key)));
        row.classList.toggle('on', settings.get(option.key));
      }
      const text = row.querySelector('.opt-value-text');
      if (text) text.textContent = valueText(option);
    }
    const current = rows[selected].option;
    description.textContent = t(`options.desc.${current.key}`);
  };

  const select = (index, sound = true) => {
    index = (index + rows.length) % rows.length;
    if (sound && index !== selected) audio.play('scroll', 0.4);
    selected = index;
    for (const [i, { row }] of rows.entries()) {
      row.classList.toggle('selected', i === selected);
      row.setAttribute('aria-selected', String(i === selected));
    }
    refresh();
    center();
  };

  const change = (index, step) => {
    const { option } = rows[index];
    switch (option.type) {
      case 'bool': {
        const value = !settings.get(option.key);
        settings.set(option.key, value);
        audio.play(value ? 'confirm' : 'cancel', 0.5);
        const sprite = boxes.get(option.key);
        if (sprite) {
          if (value) sprite.play('on');
          else sprite.play('off', { loop: true });
          run();
        }
        break;
      }
      case 'range': {
        const value = Math.max(option.min, Math.min(option.max, settings.get(option.key) + step * option.step));
        if (value === settings.get(option.key)) return;
        settings.set(option.key, value);
        audio.play('scroll', 0.5);
        break;
      }
      case 'enum': {
        const values = option.values;
        const next = values[(values.indexOf(settings.get(option.key)) + step + values.length) % values.length];
        settings.set(option.key, next);
        audio.play('scroll', 0.5);
        break;
      }
      case 'action':
        settings.reset();
        audio.play('confirm', 0.6);
        for (const [key, sprite] of boxes) sprite.play(DEFAULTS[key] ? 'held' : 'off', { loop: true });
        showHint(t('options.resetDone'));
        break;
    }
    refresh();
  };

  for (const [index, { row }] of rows.entries()) {
    row.addEventListener('click', (event) => {
      audio.unlock();
      const arrow = event.target.closest('.opt-arrow');
      if (index !== selected) select(index, !arrow);
      change(index, arrow ? Number(arrow.dataset.step) : 1);
    });
  }

  window.addEventListener('keydown', (event) => {
    if (section?.hidden || document.body.dataset.screen !== 'options') return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowDown' || event.key === 's') {
      event.preventDefault();
      select(selected + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'w') {
      event.preventDefault();
      select(selected - 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'a') {
      if (rows[selected].option.type === 'bool' || rows[selected].option.type === 'action') return;
      event.preventDefault();
      change(selected, -1);
    } else if (event.key === 'ArrowRight' || event.key === 'd') {
      if (rows[selected].option.type === 'bool' || rows[selected].option.type === 'action') return;
      event.preventDefault();
      change(selected, 1);
    } else if (event.key === 'Enter' && !event.target.closest?.('button, a')) {
      event.preventDefault();
      change(selected, 1);
    }
  });

  settings.onChange(refresh);
  onLanguage(() => {
    refresh();
    requestAnimationFrame(center);
  });
  addEventListener('resize', center);
  if (section) {
    new MutationObserver(() => {
      if (section.hidden) return;
      run();
      requestAnimationFrame(center);
    }).observe(section, { attributes: true, attributeFilter: ['hidden'] });
  }
  select(0, false);
}
