import { audio } from './audio.js';
import { Atlas, AnimatedSprite } from './atlas.js';
import { mountAlphabet } from './alphabet.js';
import { LANGUAGES, applyLanguage, onLanguage, t } from './i18n.js';
import { settings, still } from './settings.js';
import { showHint } from './install.js';

const CHECKBOX = 'ui/options/checkbox';

const OPTIONS = {
  music: { type: 'bool' },
  musicVolume: { type: 'range', min: 0, max: 100, step: 10 },
  soundVolume: { type: 'range', min: 0, max: 100, step: 10 },
  clickEffects: { type: 'bool' },
  motion: { type: 'enum', values: ['auto', 'full', 'reduced'] },
  loadingScreen: { type: 'bool' },
  installTarget: { type: 'enum', values: ['multislice', 'fnf'] },
  language: { type: 'enum', values: LANGUAGES.map(([code]) => code) }
};

const PAGES = [
  { id: 'audio', keys: ['music', 'musicVolume', 'soundVolume'] },
  { id: 'visuals', keys: ['clickEffects', 'motion', 'loadingScreen'] },
  { id: 'mods', keys: ['installTarget'] },
  { id: 'language', keys: ['language'] },
  { id: 'reset', action: 'reset' },
  { id: 'exit', action: 'exit' }
];

let checkboxAtlas = null;
let backHandler = () => false;

function loadCheckbox() {
  checkboxAtlas ??= Atlas.load(CHECKBOX).catch(() => null);
  return checkboxAtlas;
}

function valueText(key) {
  const option = OPTIONS[key];
  const value = settings.get(key);
  switch (option.type) {
    case 'range':
      return `${value}%`;
    case 'enum':
      if (key === 'language') return value === 'auto' ? t('options.language.auto') : LANGUAGES.find(([code]) => code === value)?.[1] ?? value;
      return t(`options.${key}.${value}`);
    default:
      return '';
  }
}

export function optionsBack() {
  return backHandler();
}

export function setupOptions({ exit = () => {} } = {}) {
  const root = document.getElementById('opt');
  const pageList = document.getElementById('opt-pages');
  const list = document.getElementById('opt-list');
  const description = document.getElementById('opt-desc');
  const prompt = document.getElementById('opt-prompt');
  if (!root || !list || !pageList) return;
  const section = root.closest('[data-screen]');
  const pageRows = [];
  const boxes = new Map();
  let rows = [];
  let page = null;
  let selected = 0;
  let pageSelected = 0;
  let promptChoice = 1;
  let last = performance.now();
  let raf = 0;

  for (const entry of PAGES) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `opt-page${entry.action ? ` opt-page-${entry.action}` : ''}`;
    row.setAttribute('role', 'option');
    row.innerHTML = `<span class="opt-label" data-alphabet="${t(`options.page.${entry.id}`)}" data-i18n-alphabet="options.page.${entry.id}" data-scale="0.85"></span>`;
    pageList.append(row);
    pageRows.push({ entry, row });
  }

  const tick = (time) => {
    raf = 0;
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    let busy = false;
    for (const sprite of boxes.values()) {
      if (!sprite.canvas.isConnected) continue;
      if (!still.matches) sprite.update(delta);
      if (sprite.current === 'on' && sprite.finished) sprite.play('held', { loop: true });
      busy = true;
    }
    if (busy && !section?.hidden && page) raf = requestAnimationFrame(tick);
  };

  const run = () => {
    if (raf || section?.hidden || !page) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const follow = (container, item) => {
    if (!item) return;
    const area = container.parentElement.clientHeight;
    const height = container.scrollHeight;
    let offset = 0;
    if (height > area) {
      offset = area / 2 - (item.offsetTop + item.offsetHeight / 2);
      offset = Math.max(area - height, Math.min(0, offset));
    }
    container.style.transform = `translateY(${Math.round(offset)}px)`;
  };

  const center = () => {
    if (page) follow(list, rows[selected]?.row);
    else follow(pageList, pageRows[pageSelected]?.row);
  };

  const describe = () => {
    const text = page ? t(`options.desc.${rows[selected].key}`) : '';
    description.textContent = text;
    description.hidden = text === '';
  };

  const refresh = () => {
    for (const { key, row } of rows) {
      if (OPTIONS[key].type === 'bool') {
        row.setAttribute('aria-checked', String(settings.get(key)));
        row.classList.toggle('on', settings.get(key));
      }
      const text = row.querySelector('.opt-value-text');
      if (text) text.textContent = valueText(key);
    }
    describe();
  };

  const buildRows = (entry) => {
    for (const sprite of boxes.values()) sprite.canvas.remove();
    boxes.clear();
    list.textContent = '';
    rows = entry.keys.map((key) => {
      const option = OPTIONS[key];
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `opt-row opt-${option.type}`;
      row.setAttribute('role', 'option');
      row.dataset.key = key;
      row.innerHTML = `${option.type === 'bool' ? '<canvas class="opt-check" aria-hidden="true"></canvas>' : '<span class="opt-spacer" aria-hidden="true"></span>'}<span class="opt-label" data-alphabet="${t(`options.${key}`)}" data-i18n-alphabet="options.${key}" data-scale="0.62"></span>${option.type === 'bool' ? '' : '<span class="opt-value"><span class="opt-arrow" data-step="-1">&lt;</span><span class="opt-value-text"></span><span class="opt-arrow" data-step="1">&gt;</span></span>'}`;
      list.append(row);
      return { key, row };
    });
    applyLanguage(list);
    mountAlphabet(list);
    for (const [index, { row }] of rows.entries()) {
      row.addEventListener('click', (event) => {
        audio.unlock();
        const arrow = event.target.closest('.opt-arrow');
        if (index !== selected) select(index, !arrow);
        change(index, arrow ? Number(arrow.dataset.step) : 1);
      });
    }
    loadCheckbox().then((atlas) => {
      if (!atlas) {
        root.classList.add('no-checkbox');
        return;
      }
      for (const { key, row } of rows) {
        if (OPTIONS[key].type !== 'bool') continue;
        const canvas = row.querySelector('.opt-check');
        if (!canvas?.isConnected) continue;
        const sprite = new AnimatedSprite(canvas, atlas, {
          off: atlas.animation('Check Box unselected'),
          on: atlas.animation('Check Box selecting animation'),
          held: atlas.animation('Check Box Selected Static')
        });
        sprite.play(settings.get(key) ? 'held' : 'off', { loop: true });
        boxes.set(key, sprite);
      }
      run();
    });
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

  const selectPage = (index, sound = true) => {
    index = (index + pageRows.length) % pageRows.length;
    if (sound && index !== pageSelected) audio.play('scroll', 0.4);
    pageSelected = index;
    for (const [i, { row }] of pageRows.entries()) {
      row.classList.toggle('selected', i === pageSelected);
      row.setAttribute('aria-selected', String(i === pageSelected));
    }
    center();
  };

  const showRoot = (sound = false) => {
    if (sound) audio.play('cancel', 0.6);
    page = null;
    root.classList.remove('in-page');
    root.dataset.page = '';
    cancelAnimationFrame(raf);
    raf = 0;
    describe();
    requestAnimationFrame(center);
  };

  const openPage = (entry) => {
    page = entry;
    root.classList.add('in-page');
    root.dataset.page = entry.id;
    buildRows(entry);
    selected = 0;
    select(0, false);
    requestAnimationFrame(center);
  };

  const openPrompt = () => {
    promptChoice = 1;
    prompt.hidden = false;
    root.classList.add('prompting');
    paintPrompt();
  };

  const closePrompt = () => {
    prompt.hidden = true;
    root.classList.remove('prompting');
  };

  const paintPrompt = () => {
    for (const button of prompt.querySelectorAll('[data-choice]')) button.classList.toggle('selected', Number(button.dataset.choice) === promptChoice);
  };

  const answerPrompt = (yes) => {
    closePrompt();
    if (!yes) {
      audio.play('cancel', 0.6);
      return;
    }
    settings.reset();
    audio.play('confirm', 0.6);
    showHint(t('options.resetDone'));
  };

  const choosePage = (index) => {
    const { entry, row } = pageRows[index];
    if (index !== pageSelected) selectPage(index, false);
    audio.unlock();
    if (entry.action === 'exit') {
      exit();
      return;
    }
    audio.play('confirm', 0.6);
    if (entry.action === 'reset') {
      openPrompt();
      return;
    }
    row.classList.add('chosen');
    setTimeout(() => {
      row.classList.remove('chosen');
      openPage(entry);
    }, still.matches ? 0 : 180);
  };

  const change = (index, step) => {
    const { key } = rows[index];
    const option = OPTIONS[key];
    switch (option.type) {
      case 'bool': {
        const value = !settings.get(key);
        settings.set(key, value);
        audio.play(value ? 'confirm' : 'cancel', 0.5);
        const sprite = boxes.get(key);
        if (sprite) {
          if (value) sprite.play('on');
          else sprite.play('off', { loop: true });
          run();
        }
        break;
      }
      case 'range': {
        const value = Math.max(option.min, Math.min(option.max, settings.get(key) + step * option.step));
        if (value === settings.get(key)) return;
        settings.set(key, value);
        audio.play('scroll', 0.5);
        break;
      }
      case 'enum': {
        const values = option.values;
        const next = values[(values.indexOf(settings.get(key)) + step + values.length) % values.length];
        settings.set(key, next);
        audio.play('scroll', 0.5);
        break;
      }
    }
    refresh();
  };

  for (const [index, { row }] of pageRows.entries()) {
    row.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' && !page) selectPage(index);
    });
    row.addEventListener('click', () => choosePage(index));
  }

  prompt.addEventListener('click', (event) => {
    const button = event.target.closest('[data-choice]');
    if (button) answerPrompt(button.dataset.choice === '0');
    else if (event.target === prompt) answerPrompt(false);
  });

  backHandler = () => {
    if (section?.hidden) return false;
    if (!prompt.hidden) {
      answerPrompt(false);
      return true;
    }
    if (page) {
      showRoot(true);
      return true;
    }
    return false;
  };

  window.addEventListener('keydown', (event) => {
    if (section?.hidden || document.body.dataset.screen !== 'options') return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const down = event.key === 'ArrowDown' || event.key === 's';
    const up = event.key === 'ArrowUp' || event.key === 'w';
    const left = event.key === 'ArrowLeft' || event.key === 'a';
    const right = event.key === 'ArrowRight' || event.key === 'd';
    const enter = event.key === 'Enter' && !event.target.closest?.('button, a');
    if (!prompt.hidden) {
      if (left || right || up || down) {
        event.preventDefault();
        promptChoice = promptChoice === 0 ? 1 : 0;
        audio.play('scroll', 0.4);
        paintPrompt();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        answerPrompt(promptChoice === 0);
      }
      return;
    }
    if (!page) {
      if (down || up) {
        event.preventDefault();
        selectPage(pageSelected + (down ? 1 : -1));
      } else if (enter) {
        event.preventDefault();
        choosePage(pageSelected);
      }
      return;
    }
    if (down || up) {
      event.preventDefault();
      select(selected + (down ? 1 : -1));
    } else if (left || right) {
      if (OPTIONS[rows[selected].key].type === 'bool') return;
      event.preventDefault();
      change(selected, left ? -1 : 1);
    } else if (enter) {
      event.preventDefault();
      change(selected, 1);
    }
  });

  settings.onChange(() => {
    if (!page) return;
    for (const [key, sprite] of boxes) {
      const on = settings.get(key);
      if (on && sprite.current === 'off') sprite.play('held', { loop: true });
      else if (!on && sprite.current !== 'off') sprite.play('off', { loop: true });
    }
    run();
    refresh();
  });
  onLanguage(() => {
    if (page) refresh();
    requestAnimationFrame(center);
  });
  addEventListener('resize', center);
  if (section) {
    new MutationObserver(() => {
      if (section.hidden) {
        closePrompt();
        showRoot();
        return;
      }
      requestAnimationFrame(center);
    }).observe(section, { attributes: true, attributeFilter: ['hidden'] });
  }

  applyLanguage(pageList);
  mountAlphabet(pageList);
  selectPage(0, false);
  showRoot();
}
