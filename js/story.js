import { audio } from './audio.js';
import { Atlas, AnimatedSprite } from './atlas.js';
import { mountAlphabet } from './alphabet.js';
import { t } from './i18n.js';
import { still } from './settings.js';

const PROPS = 'ui/story-mode/props/';

const WEEKS = [
  {
    id: 'gameplay',
    title: 'Gameplay',
    name: 'PLAY YOUR WAY',
    color: '#F9CF51',
    opponent: { id: 'dad', scale: 1 },
    shots: [
      { name: 'Freeplay', video: 'media/freeplay-showcase.mp4', poster: 'media/freeplay-showcase.jpg', alt: 'MultiSlice Freeplay on a phone' },
      { name: 'Character skins', image: 'media/skins-preview.jpg', alt: 'The skin picker with Boyfriend' }
    ]
  },
  {
    id: 'editors',
    title: 'Editors',
    name: 'MAKE IT YOURSELF',
    color: '#9AE6F9',
    opponent: { id: 'spooky', scale: 1.15 },
    shots: [
      { name: 'Stage Editor', video: 'media/stage-editor-preview.mp4', poster: 'media/stage-editor-preview.jpg', alt: 'The new Stage Editor' },
      { name: 'Chart Editor', image: 'media/chart-editor-preview.jpg', alt: 'The Chart Editor on a phone' }
    ]
  },
  {
    id: 'mobile',
    title: 'Mobile',
    name: 'FUNKIN ON THE GO',
    color: '#B7F99A',
    opponent: { id: 'pico', scale: 1.25 },
    shots: [{ name: 'Bluetooth controllers', video: 'media/bluetooth-controller-preview.mp4', poster: 'media/bluetooth-controller-preview.jpg', alt: 'Playing with an Xbox controller on a phone' }]
  },
  {
    id: 'mods',
    title: 'Mods',
    name: 'CHOOSE YOUR MODS',
    color: '#F99AD6',
    opponent: { id: 'mom', scale: 0.9 },
    shots: [{ name: 'Mod menu', image: 'media/mod-menu-preview.jpg', alt: 'The mod menu with Disabled and Enabled lists' }]
  }
];

function prop(canvas, id) {
  return Atlas.load(PROPS + id)
    .then((atlas) => {
      const sprite = new AnimatedSprite(canvas, atlas, { idle: atlas.animation('idle'), confirm: atlas.animation('confirm') });
      sprite.play('idle', { loop: true });
      canvas.classList.add('ready');
      return sprite;
    })
    .catch(() => null);
}

export function setupStory() {
  const root = document.getElementById('story');
  if (!root) return;
  const section = root.closest('[data-screen]');
  const band = root.querySelector('.story-band');
  const weekList = document.getElementById('story-weeks');
  const trackList = document.getElementById('story-tracks');
  const weekName = document.getElementById('story-week-name');
  const count = document.getElementById('story-count');
  const media = document.getElementById('story-media');
  const shotLabel = document.getElementById('story-shot');
  const opponentCanvas = root.querySelector('.story-opponent');
  const dialog = document.getElementById('story-dialog');
  const dialogBody = document.getElementById('story-dialog-body');
  let week = 0;
  let shot = 0;
  let opponent = null;
  let opponentId = '';
  let bf = null;
  let gf = null;
  let raf = 0;
  let last = 0;
  let started = false;

  const weekButtons = WEEKS.map((entry, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'story-week';
    button.setAttribute('role', 'option');
    button.innerHTML = `<span data-alphabet="${entry.title}" data-scale="0.8"></span>`;
    button.addEventListener('click', () => {
      audio.unlock();
      if (index === week) openShot();
      else selectWeek(index);
    });
    weekList.append(button);
    return button;
  });
  mountAlphabet(weekList);

  const arrows = {};
  Atlas.load('ui/story-mode/arrows')
    .then((atlas) => {
      for (const side of ['left', 'right']) {
        const canvas = root.querySelector(`.story-arrow[data-step="${side === 'left' ? -1 : 1}"] canvas`);
        if (!canvas) continue;
        const sprite = new AnimatedSprite(canvas, atlas, { idle: atlas.animation(`${side}Idle`), confirm: atlas.animation(`${side}Confirm`) });
        sprite.play('idle', { loop: true });
        arrows[side] = sprite;
      }
      root.classList.add('has-arrows');
    })
    .catch(() => {});

  const tick = (time) => {
    raf = 0;
    if (section?.hidden || document.visibilityState !== 'visible') return;
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (!still.matches) {
      for (const sprite of [opponent, bf, gf, arrows.left, arrows.right]) sprite?.update(delta);
      for (const side of ['left', 'right']) {
        const sprite = arrows[side];
        if (sprite?.current === 'confirm' && sprite.finished) sprite.play('idle', { loop: true });
      }
      if (bf?.current === 'confirm' && bf.finished) bf.play('idle', { loop: true });
    }
    raf = requestAnimationFrame(tick);
  };

  const run = () => {
    if (raf || section?.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (started) return;
    started = true;
    prop(root.querySelector('.story-bf'), 'bf').then((sprite) => (bf = sprite));
    prop(root.querySelector('.story-gf'), 'gf').then((sprite) => (gf = sprite));
    showWeek(false);
  };

  const renderMedia = () => {
    const entry = WEEKS[week].shots[shot];
    media.innerHTML = '';
    if (entry.video) {
      const video = document.createElement('video');
      video.src = entry.video;
      video.poster = entry.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute('aria-label', entry.alt);
      if (!still.matches) video.autoplay = true;
      media.append(video);
    } else {
      const image = document.createElement('img');
      image.src = entry.image;
      image.alt = entry.alt;
      image.decoding = 'async';
      media.append(image);
    }
    shotLabel.textContent = `${entry.name}`;
    count.textContent = `${t('story.tracks')}: ${shot + 1}/${WEEKS[week].shots.length}`;
    for (const [index, item] of [...trackList.children].entries()) item.classList.toggle('current', index === shot);
    root.classList.remove('swap');
    void root.offsetWidth;
    root.classList.add('swap');
  };

  const showWeek = (sound = true) => {
    const entry = WEEKS[week];
    band.style.backgroundColor = entry.color;
    weekName.textContent = entry.name;
    for (const [index, button] of weekButtons.entries()) {
      button.classList.toggle('selected', index === week);
      button.setAttribute('aria-selected', String(index === week));
      button.style.setProperty('--offset', String(index - week));
    }
    trackList.innerHTML = entry.shots.map((item) => `<li>${item.name}</li>`).join('');
    if (opponentId !== entry.opponent.id) {
      opponentId = entry.opponent.id;
      opponentCanvas.classList.remove('ready');
      opponentCanvas.style.setProperty('--prop-scale', String(entry.opponent.scale));
      opponent = null;
      const id = opponentId;
      prop(opponentCanvas, id).then((sprite) => {
        if (id === opponentId) opponent = sprite;
      });
    }
    if (sound) audio.play('scroll', 0.4);
    renderMedia();
    run();
  };

  const selectWeek = (index) => {
    const next = (index + WEEKS.length) % WEEKS.length;
    if (next === week) return;
    week = next;
    shot = 0;
    showWeek();
  };

  const selectShot = (step) => {
    const shots = WEEKS[week].shots;
    const side = step < 0 ? 'left' : 'right';
    arrows[side]?.play('confirm');
    if (shots.length < 2) return;
    shot = (shot + step + shots.length) % shots.length;
    audio.play('scroll', 0.4);
    renderMedia();
  };

  const openShot = () => {
    const entry = WEEKS[week].shots[shot];
    audio.play('confirm', 0.6);
    bf?.play('confirm');
    if (!dialog) return;
    dialogBody.innerHTML = '';
    if (entry.video) {
      const video = document.createElement('video');
      video.src = entry.video;
      video.poster = entry.poster;
      video.controls = true;
      video.playsInline = true;
      video.autoplay = true;
      video.setAttribute('aria-label', entry.alt);
      dialogBody.append(video);
      audio.suspend('story');
    } else {
      const image = document.createElement('img');
      image.src = entry.image;
      image.alt = entry.alt;
      dialogBody.append(image);
    }
    const caption = document.createElement('p');
    caption.textContent = entry.name;
    dialogBody.append(caption);
    dialog.showModal();
  };

  dialog?.addEventListener('close', () => {
    dialogBody.innerHTML = '';
    audio.release('story');
  });
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('.dialog-close')) dialog.close();
  });

  for (const button of root.querySelectorAll('.story-arrow')) {
    button.addEventListener('click', () => {
      audio.unlock();
      selectShot(Number(button.dataset.step));
    });
  }
  media.addEventListener('click', () => {
    audio.unlock();
    openShot();
  });

  let touchX = null;
  media.addEventListener('touchstart', (event) => (touchX = event.touches[0].clientX), { passive: true });
  media.addEventListener('touchend', (event) => {
    if (touchX === null) return;
    const delta = event.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(delta) > 50) selectShot(delta < 0 ? 1 : -1);
  });

  window.addEventListener('keydown', (event) => {
    if (section?.hidden || document.body.dataset.screen !== 'story' || dialog?.open) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowDown' || event.key === 's') {
      event.preventDefault();
      selectWeek(week + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'w') {
      event.preventDefault();
      selectWeek(week - 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'a') {
      event.preventDefault();
      selectShot(-1);
    } else if (event.key === 'ArrowRight' || event.key === 'd') {
      event.preventDefault();
      selectShot(1);
    } else if (event.key === 'Enter' && !event.target.closest?.('button, a')) {
      event.preventDefault();
      openShot();
    }
  });

  document.addEventListener('visibilitychange', run);
  if (section) {
    const check = () => {
      if (section.hidden) {
        for (const video of media.querySelectorAll('video')) video.pause();
        return;
      }
      start();
      for (const video of media.querySelectorAll('video')) if (!still.matches) video.play().catch(() => {});
      run();
    };
    new MutationObserver(check).observe(section, { attributes: true, attributeFilter: ['hidden'] });
    check();
  }
}
