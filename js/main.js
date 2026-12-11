import { LINKS, asset } from './config.js';
import { Atlas, AnimatedSprite } from './atlas.js';
import { mountAlphabet, updateAlphabet } from './alphabet.js';
import { audio } from './audio.js';

const sprites = [];
const beatListeners = [];
let lastBeat = -1;

function onBeat(listener) {
  beatListeners.push(listener);
}

function applyAssetImages() {
  for (const element of document.querySelectorAll('[data-asset-bg]')) {
    element.style.backgroundImage = `url("${asset(element.dataset.assetBg)}")`;
  }
  for (const image of document.querySelectorAll('img[data-asset]')) {
    image.src = asset(image.dataset.asset);
  }
}

function applyLinks() {
  for (const link of document.querySelectorAll('[data-link]')) {
    const url = LINKS[link.dataset.link];
    if (url) link.href = url;
    else link.closest('[data-optional]')?.remove();
  }
}

async function setupTitle() {
  const logoCanvas = document.getElementById('title-logo');
  const gfCanvas = document.getElementById('title-gf');

  try {
    const logoAtlas = await Atlas.load('ui/title/logo-bumpin');
    const logo = new AnimatedSprite(logoCanvas, logoAtlas, { bump: logoAtlas.animation('logo bumpin') });
    logo.play('bump');
    sprites.push(logo);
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
    sprites.push(gf);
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
  let entered = false;

  const enter = () => {
    if (entered) return;
    entered = true;
    audio.unlock();
    audio.play('confirm', 0.7);
    prompt.classList.add('pressed');
    flash.classList.remove('active');
    void flash.offsetWidth;
    flash.classList.add('active');
    setTimeout(() => {
      document.body.classList.add('entered');
      document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
    }, 650);
  };

  title.addEventListener('click', enter);
  window.addEventListener('keydown', (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && !entered && isInView(title)) {
      event.preventDefault();
      enter();
    }
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
}

function isInView(element) {
  const rect = element.getBoundingClientRect();
  return rect.bottom > window.innerHeight * 0.4 && rect.top < window.innerHeight * 0.6;
}

function setupMenu() {
  const menu = document.getElementById('menu');
  const items = [...menu.querySelectorAll('.menu-item')];
  const magenta = document.getElementById('menu-magenta');
  let selected = 0;
  let busy = false;

  const select = (index, sound = true) => {
    index = (index + items.length) % items.length;
    if (index === selected && items[index].classList.contains('selected')) return;
    items[selected]?.classList.remove('selected');
    selected = index;
    items[selected].classList.add('selected');
    if (sound) audio.play('scroll', 0.4);
  };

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
      if (target?.startsWith('#')) document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
      else if (target) window.open(target, '_blank', 'noopener');
    }, 1000);
  };

  items.forEach((item, index) => {
    item.addEventListener('pointerenter', () => select(index));
    item.addEventListener('focus', () => select(index));
    item.addEventListener('click', (event) => {
      event.preventDefault();
      audio.unlock();
      confirm(index);
    });
  });

  window.addEventListener('keydown', (event) => {
    if (!isInView(menu) || busy) return;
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

  const background = document.getElementById('menu-bg');
  const onScroll = () => {
    const rect = menu.getBoundingClientRect();
    const progress = Math.max(-1, Math.min(1, rect.top / window.innerHeight));
    background.style.transform = `translateY(${progress * -40}px) scale(1.15)`;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function setupMusicButton() {
  const button = document.getElementById('music-toggle');
  button.addEventListener('click', () => {
    audio.unlock();
    audio.toggle();
  });
  audio.onChange((enabled) => {
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? '♪ Music: On' : '♪ Music: Off';
  });
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function safeUrl(value) {
  try {
    const url = new URL(value, location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

async function setupMods() {
  const grid = document.getElementById('mods-grid');
  try {
    const mods = await loadJson('data/mods.json');
    if (mods.length === 0) {
      grid.innerHTML = '<p class="empty">No mods yet. Be the first to submit one!</p>';
      return;
    }
    grid.innerHTML = mods
      .map((mod) => {
        const url = safeUrl(mod.url);
        const icon = mod.icon ? `<img src="${escapeHTML(safeUrl(mod.icon))}" alt="" loading="lazy">` : '<div class="mod-icon-placeholder">?</div>';
        const tags = (mod.tags ?? []).map((tag) => `<span class="tag">${escapeHTML(tag)}</span>`).join('');
        return `<article class="card mod-card">
          ${icon}
          <div>
            <h3>${escapeHTML(mod.name)}</h3>
            <p class="by">by ${escapeHTML(mod.author)}</p>
            <p>${escapeHTML(mod.description)}</p>
            <div class="tags">${tags}</div>
            ${url ? `<a class="button small" href="${escapeHTML(url)}" target="_blank" rel="noopener">Get it</a>` : ''}
          </div>
        </article>`;
      })
      .join('');
  } catch {
    grid.innerHTML = '<p class="empty">Could not load the mod list.</p>';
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

function setupReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.15 }
  );
  for (const element of document.querySelectorAll('.reveal')) observer.observe(element);
}

function loop() {
  let last = performance.now();
  const frame = (now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    const beat = Math.floor(audio.beat);
    if (beat !== lastBeat) {
      lastBeat = beat;
      for (const listener of beatListeners) listener(beat);
      document.documentElement.style.setProperty('--beat', String(beat % 2));
      document.body.classList.remove('bump');
      void document.body.offsetWidth;
      document.body.classList.add('bump');
    }
    for (const sprite of sprites) sprite.update(delta);
    updateAlphabet(delta);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (window.matchMedia('(pointer: coarse)').matches) document.getElementById('press-start').dataset.alphabet = 'Tap to Begin';
applyAssetImages();
applyLinks();
mountAlphabet();
setupTitle();
setupEnter();
setupMenu();
setupMusicButton();
setupMods();
setupCredits();
setupReveal();
loop();
document.getElementById('year').textContent = String(new Date().getFullYear());
