import { navigate, setupPageLoading } from './loading.js';
import { setupDownloads } from './downloads.js';
import { optionsBack, setupOptions } from './options.js';
import { setupChangelog } from './changelog.js';
import { setupStory } from './story.js';
import { Atlas, AnimatedSprite } from './atlas.js';
import { audio } from './audio.js';
import { listMods, prefetchMod } from './gamebanana.js';
import { escapeHTML, safeUrl, compactNumber } from './util.js';
import { onBeat, onFrame, observeReveal, startSite } from './site.js';
import { Screens } from './screens.js';
import { onLanguage, t } from './i18n.js';
import { createBackButton } from './backbutton.js';
import { setupFeatures } from './features.js';
import { captureRedirect } from './discord.js';
import { setupOnlineChip, setupQuickPanel } from './quickpanel.js';
import { startCommunity } from './community.js';
import { setupGitHub } from './github.js';

let screens = null;
let github = null;
let resetTitle = () => {};
let playMenuIntro = () => {};

async function setupTitle() {
  const logoCanvas = document.getElementById('title-logo');
  const gfCanvas = document.getElementById('title-gf');

  try {
    const logoAtlas = await Atlas.load('ui/title/logo-bumpin');
    const logo = new AnimatedSprite(logoCanvas, logoAtlas, { bump: logoAtlas.animation('logo bumpin') });
    logo.play('bump');
    onFrame((delta) => logo.update(delta));
    onBeat(() => logo.play('bump'));
  } catch {
    logoCanvas.replaceWith(Object.assign(document.createElement('h1'), { className: 'title-fallback', textContent: 'MultiSlice' }));
  }

  try {
    const gfAtlas = await Atlas.load('ui/title/gf-dance-title');
    const frames = gfAtlas.animation('gfDance');
    const left = [frames.length - 1, ...Array.from({ length: 15 }, (_, i) => i)];
    const right = Array.from({ length: frames.length - 15 }, (_, i) => i + 15);
    const gf = new AnimatedSprite(gfCanvas, gfAtlas, {
      danceLeft: gfAtlas.animation('gfDance', left),
      danceRight: gfAtlas.animation('gfDance', right)
    });
    let danceLeft = true;
    gf.play('danceRight');
    onFrame((delta) => gf.update(delta));
    onBeat(() => {
      danceLeft = !danceLeft;
      gf.play(danceLeft ? 'danceLeft' : 'danceRight');
    });
  } catch {
    gfCanvas.remove();
  }
}

function setupEnter() {
  const title = document.getElementById('title');
  const flash = document.getElementById('flash');
  const prompt = document.getElementById('press-start');
  let entering = false;

  resetTitle = () => {
    entering = false;
    prompt.classList.remove('pressed');
  };

  const enter = () => {
    if (entering || screens.state !== 'title') return;
    entering = true;
    audio.unlock();
    audio.play('confirm', 0.7);
    prompt.classList.add('pressed');
    flash.classList.remove('active');
    void flash.offsetWidth;
    flash.classList.add('active');
    setTimeout(() => {
      if (screens.state === 'title') screens.go('menu', { instant: true });
    }, 650);
  };

  title.addEventListener('click', enter);
  window.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && screens.state === 'title') {
      event.preventDefault();
      enter();
    }
  });
}

function setupMenu() {
  const menu = document.getElementById('menu');
  const items = [...menu.querySelectorAll('.menu-item')];
  const magenta = document.getElementById('menu-magenta');
  let selected = 0;
  let busy = false;

  const frame = document.getElementById('menu-frame');
  const list = menu.querySelector('.menu-list');
  const desc = document.getElementById('menu-desc');
  const accent = menu.querySelector('.menu-accent');
  let itemBump = 0;
  let cameraBump = 0;

  const restart = (element, name) => {
    if (!element) return;
    element.classList.remove(name);
    void element.offsetWidth;
    element.classList.add(name);
  };

  const describe = (animate = true) => {
    const key = items[selected]?.dataset.desc;
    const text = key ? t(key) : '';
    if (desc) desc.textContent = text;
    accent?.classList.toggle('empty', text === '');
    if (animate) {
      restart(desc, 'show');
      restart(accent, 'show');
    }
  };

  playMenuIntro = () => {
    items.forEach((item, index) => item.style.setProperty('--intro-index', String(index)));
    restart(menu, 'intro');
    clearTimeout(playMenuIntro.timer);
    playMenuIntro.timer = setTimeout(() => menu.classList.remove('intro'), 600 + items.length * 40);
  };

  onBeat((beat) => {
    if (menu.hidden || busy) return;
    itemBump = 0.05;
    if (beat % 2 === 0) cameraBump = 0.012;
  });

  onFrame((delta) => {
    if (menu.hidden) return;
    itemBump += (0 - itemBump) * (1 - Math.exp(-8 * delta));
    cameraBump += (0 - cameraBump) * (1 - Math.exp(-5 * delta));
    menu.style.setProperty('--item-bump', itemBump.toFixed(4));
    menu.style.setProperty('--camera-zoom', (1 + cameraBump).toFixed(4));
  });

  onLanguage(() => describe(false));

  const center = () => {
    if (!frame || !list || menu.hidden) return;
    const area = frame.clientHeight;
    const height = list.offsetHeight;
    const scrolling = height > area;
    frame.classList.toggle('scrolling', scrolling);
    if (!scrolling) {
      list.style.transform = '';
      return;
    }
    const item = items[selected];
    const offset = Math.max(area - height - 12, Math.min(12, area / 2 - (item.offsetTop + item.offsetHeight / 2)));
    list.style.transform = `translateY(${Math.round(offset)}px)`;
  };

  const select = (index, sound = true, follow = true) => {
    index = (index + items.length) % items.length;
    if (index === selected && items[index].classList.contains('selected')) return;
    items[selected]?.classList.remove('selected');
    selected = index;
    items[selected].classList.add('selected');
    if (sound) audio.play('scroll', 0.4);
    if (follow) center();
    menu.style.setProperty('--menu-scroll', items.length > 1 ? (selected / (items.length - 1) - 0.5).toFixed(3) : '0');
    describe(sound);
  };

  let wheel = 0;
  frame?.addEventListener(
    'wheel',
    (event) => {
      if (!frame.classList.contains('scrolling') || busy) return;
      event.preventDefault();
      wheel += event.deltaY;
      while (Math.abs(wheel) >= 60) {
        const step = Math.sign(wheel);
        wheel -= step * 60;
        select(selected + step);
      }
    },
    { passive: false }
  );
  let touchY = null;
  let moved = 0;
  let swiped = false;
  frame?.addEventListener('touchstart', (event) => {
    touchY = event.touches[0].clientY;
    moved = 0;
    swiped = false;
  }, { passive: true });
  frame?.addEventListener('touchmove', (event) => {
    if (touchY === null || !frame.classList.contains('scrolling') || busy) return;
    const y = event.touches[0].clientY;
    moved += touchY - y;
    touchY = y;
    while (Math.abs(moved) >= 56) {
      const step = Math.sign(moved);
      moved -= step * 56;
      swiped = true;
      select(selected + step);
    }
  }, { passive: true });
  frame?.addEventListener('touchend', () => (touchY = null));

  addEventListener('resize', center);
  new MutationObserver(() => requestAnimationFrame(center)).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
  new ResizeObserver(() => center()).observe(list);

  const confirm = (index) => {
    if (busy) return;
    busy = true;
    select(index, false);
    audio.play('confirm', 0.7);
    menu.classList.add('confirming');
    magenta.classList.add('flicker');
    for (const [i, item] of items.entries()) {
      item.classList.toggle('chosen', i === selected);
      item.classList.toggle('faded', i !== selected);
    }
    setTimeout(() => {
      menu.classList.remove('confirming');
      magenta.classList.remove('flicker');
      for (const item of items) item.classList.remove('chosen', 'faded');
      busy = false;
      const target = items[selected].getAttribute('href');
      if (target?.startsWith('#')) screens.go(target.slice(1));
      else if (target && new URL(target, location.href).origin === location.origin) navigate(target);
      else if (target) window.open(target, '_blank', 'noopener');
    }, 1000);
  };

  items.forEach((item, index) => {
    item.addEventListener('pointerenter', (event) => select(index, true, event.pointerType !== 'mouse'));
    item.addEventListener('focus', () => select(index));
    item.addEventListener('click', (event) => {
      event.preventDefault();
      if (document.body.classList.contains('panel-open')) return;
      if (swiped) {
        swiped = false;
        return;
      }
      audio.unlock();
      confirm(index);
    });
  });

  window.addEventListener('keydown', (event) => {
    if (screens.state !== 'menu' || busy || document.body.classList.contains('panel-open')) return;
    if (event.key === 'ArrowDown' || event.key === 's') {
      event.preventDefault();
      select(selected + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'w') {
      event.preventDefault();
      select(selected - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      confirm(selected);
    }
  });

  select(0, false);
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

async function setupMods() {
  const grid = document.getElementById('mods-grid');
  try {
    const { mods } = await listMods({ sort: 'popular' });
    const picks = mods.filter((mod) => mod.image).slice(0, 6);
    if (picks.length === 0) throw new Error('No mods');
    grid.innerHTML = picks
      .map(
        (mod) => `<a class="card mod-tile reveal" href="mods.html#mod=${mod.id}">
          <div class="mod-thumb"><img src="${escapeHTML(safeUrl(mod.image))}" alt="" loading="lazy"></div>
          <div class="mod-info">
            <h3>${escapeHTML(mod.name)}</h3>
            <p class="by">by ${escapeHTML(mod.author)}</p>
            <p class="stats"><span>♥ ${compactNumber(mod.likes)}</span><span>👁 ${compactNumber(mod.views)}</span></p>
          </div>
        </a>`
      )
      .join('');
    observeReveal(grid);
    const warm = (event) => {
      const match = /#mod=(\d+)/.exec(event.target.closest?.('a.mod-tile')?.getAttribute('href') ?? '');
      if (match) prefetchMod(Number(match[1]));
    };
    for (const type of ['pointerover', 'touchstart', 'focusin']) grid.addEventListener(type, warm, { passive: true });
  } catch {
    grid.innerHTML = '<p class="empty">Could not reach GameBanana right now. <a href="mods.html">Open the mod browser</a>.</p>';
  }
}

async function setupCredits() {
  const grid = document.getElementById('credits-grid');
  try {
    const groups = await loadJson('data/credits.json');
    grid.innerHTML = groups
      .map(
        (group) => `<div class="credit-group">
          <h3>${escapeHTML(group.title)}</h3>
          <ul>${group.people
            .map((person) => {
              const url = safeUrl(person.url);
              const name = url ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener">${escapeHTML(person.name)}</a>` : escapeHTML(person.name);
              return `<li>${name}<span>${escapeHTML(person.role)}</span></li>`;
            })
            .join('')}</ul>
        </div>`
      )
      .join('');
  } catch {
    grid.innerHTML = '<p class="empty">Could not load the credits.</p>';
  }
}

function setupScreens() {
  let panel = null;
  const backButton = createBackButton(() => {
    if (panel?.isOpen()) panel.close();
    else if (screens.state === 'options' && optionsBack()) return;
    else screens.back();
  });
  screens = new Screens({
    prepare: (name) => (name === 'github' ? github?.show() : null),
    onChange: (name) => {
      panel?.close();
      document.body.classList.toggle('entered', name !== 'title');
      backButton.setVisible(name !== 'title');
      if (name === 'title') resetTitle();
      if (name === 'menu') playMenuIntro();
      if (name === 'github') github?.show();
      observeReveal();
    }
  });

  panel = setupQuickPanel({ isActive: () => screens.state === 'menu' });
  if (discordReturn) panel.open();

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' && event.key !== 'Backspace') return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('dialog[open], .maintenance-screen.visible')) return;
    if (screens.state === 'options' && optionsBack()) {
      event.preventDefault();
      return;
    }
    if (!screens.parent()) return;
    event.preventDefault();
    audio.unlock();
    audio.play('cancel', 0.6);
    screens.back();
  });
}

const discordReturn = captureRedirect();
github = setupGitHub();
if (window.matchMedia('(pointer: coarse)').matches) document.getElementById('press-start').dataset.i18nAlphabet = 'title.tap';
setupScreens();
startSite();
setupPageLoading(document.fonts?.ready);
setupFeatures();
setupDownloads();
setupOptions({
  exit: () => {
    audio.play('cancel', 0.6);
    screens.back();
  }
});
setupChangelog();
setupStory();
setupOnlineChip();
startCommunity();
setupTitle();
setupEnter();
setupMenu();
setupMods();
setupCredits();
