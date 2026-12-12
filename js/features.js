import { still as stillQuery } from './settings.js';
import { audio } from './audio.js';
import { Atlas, AnimatedSprite } from './atlas.js';
import { AnimateAtlas, AnimatePlayer } from './animate.js';
import { NoteFall } from './notefall.js';
import { showHint } from './install.js';
import { t } from './i18n.js';

const IDLE_TIME = 2500;

function slug(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const VIDEOS = [
  {
    id: 'freeplay',
    icon: 'bf',
    name: 'Freeplay',
    category: 'gameplay',
    src: 'media/freeplay-showcase.mp4',
    poster: 'media/freeplay-showcase.jpg',
    label: 'MultiSlice Freeplay running on a phone',
    caption: 'Freeplay in MultiSlice on a phone: the DJ, album art and song list, at 60 FPS.'
  },
  {
    id: 'stage-editor',
    icon: 'darnell',
    name: 'New Stage Editor',
    category: 'editors',
    src: 'media/stage-editor-preview.mp4',
    poster: 'media/stage-editor-preview.jpg',
    label: 'Preview of the new MultiSlice Stage Editor',
    caption: 'Preview of the new Stage Editor: pick a stage from the list, place the characters, swap their variations and edit every property on the side.'
  },
  {
    id: 'debug-display',
    icon: 'pico',
    name: 'Debug Display',
    category: 'gameplay',
    clips: [
      { src: 'media/debug-display-system.mp4', poster: 'media/debug-display-system.jpg', label: 'The MultiSlice Debug Display in System mode during a song on a phone, part 1' },
      { src: 'media/debug-display-system-2.mp4', poster: 'media/debug-display-system-2.jpg', label: 'The MultiSlice Debug Display in System mode during a song on a phone, part 2' }
    ],
    caption: 'The Debug Display in System mode during a song: FPS, memory, device, CPU, GPU and VRAM, live on a phone.'
  },
  {
    id: 'bluetooth',
    icon: 'gf',
    name: 'Bluetooth',
    category: 'mobile',
    src: 'media/bluetooth-controller-preview.mp4',
    poster: 'media/bluetooth-controller-preview.jpg',
    label: 'Preview of Bluetooth controller support in MultiSlice on a phone',
    caption: 'Bluetooth controllers on a phone: the game shows when an Xbox controller connects, with a button to disconnect it, and you play the song with the controller.'
  }
];

const STYLES = {
  bf: { dj: 'ui/freeplay/dj/bf/freeplay-boyfriend', capsule: 'ui/freeplay/interface/freeplay-capsule/capsule/capsule-bf', name: 'Boyfriend' },
  pico: { dj: 'ui/freeplay/dj/pico/freeplay-pico', capsule: 'ui/freeplay/interface/freeplay-capsule/capsule/capsule-pico', name: 'Pico' }
};
const CATEGORY_ICONS = { gameplay: 'bf', mods: 'pico', scripting: 'dad', editors: 'spooky', mobile: 'gf', online: 'mom' };
const ICON_PATH = 'ui/freeplay/characters/';
const ICON_SCALE = 2;
const STAGE_BOTTOM = 720;
const WHEEL_STEP = 60;
const SWIPE_STEP = 46;

function readTopics() {
  const topics = VIDEOS.map((video) => ({ ...(video.clips ? video.clips[0] : {}), ...video, clips: video.clips ?? [{ src: video.src, poster: video.poster, label: video.label }], video: true }));
  for (const card of document.querySelectorAll('#feature-grid [data-category]')) {
    topics.push({
      id: slug(card.querySelector('h3')?.textContent.trim() ?? '') || `feature-${topics.length}`,
      name: card.querySelector('h3')?.textContent.trim() ?? '',
      category: card.dataset.category,
      tag: card.querySelector('.feature-tag')?.textContent.trim() ?? '',
      html: card.querySelector('p')?.innerHTML ?? '',
      icon: CATEGORY_ICONS[card.dataset.category] ?? 'bf',
      image: card.dataset.image ?? '',
      effect: card.dataset.effect ?? '',
      imageAlt: card.dataset.imageAlt ?? '',
      video: false
    });
  }
  return topics;
}

async function capsuleImages(path) {
  try {
    const atlas = await Atlas.load(path);
    const render = (prefix) => {
      const frame = atlas.animation(prefix)[0];
      if (!frame) return '';
      const canvas = document.createElement('canvas');
      canvas.width = frame.frameWidth;
      canvas.height = frame.frameHeight;
      atlas.drawFrame(canvas.getContext('2d'), frame, 0, 0);
      return canvas.toDataURL('image/png');
    };
    return { selected: render('mp3 capsule w backing'), idle: render('mp3 capsule w backing NOT SELECTED') };
  } catch {
    return null;
  }
}

class CapsuleIcon {
  constructor(canvas, character) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.atlas = null;
    this.frames = [];
    this.timer = 0;
    Atlas.load(ICON_PATH + character)
      .then((atlas) => {
        this.atlas = atlas;
        const first = atlas.animation('idle')[0] ?? atlas.frames[0];
        if (!first) return;
        canvas.width = first.frameWidth * ICON_SCALE;
        canvas.height = first.frameHeight * ICON_SCALE;
        this.ctx.imageSmoothingEnabled = false;
        this.show(first);
        canvas.classList.add('ready');
      })
      .catch(() => canvas.remove());
  }

  show(frame) {
    if (!frame) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.imageSmoothingEnabled = false;
    this.atlas.drawFrame(this.ctx, frame, 0, 0, ICON_SCALE);
  }

  confirm() {
    if (!this.atlas) return;
    const frames = [...this.atlas.animation('confirm'), ...this.atlas.animation('confirm-hold')];
    if (frames.length === 0) return;
    clearInterval(this.timer);
    let index = 0;
    this.timer = setInterval(() => {
      this.show(frames[index]);
      index++;
      if (index >= frames.length) {
        clearInterval(this.timer);
        setTimeout(() => this.show(this.atlas.animation('idle')[0]), 600);
      }
    }, 1000 / 24);
  }
}

function setupDJ(root, onConfirm) {
  const button = document.getElementById('fp-dj');
  const canvas = button?.querySelector('canvas');
  if (!button || !canvas) return { confirm() {} };
  const still = stillQuery;
  const section = root.closest('[data-screen]');
  let style = 'bf';
  let player = null;
  let request = 0;
  let last = 0;
  let raf = 0;

  const active = () => !section?.hidden && document.visibilityState === 'visible';

  const tick = (time) => {
    raf = 0;
    if (!player || !active()) return;
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (!still.matches) player.update(delta);
    raf = requestAnimationFrame(tick);
  };

  const run = () => {
    if (raf || !player || !active()) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const idle = () => player?.play('Idle', { loop: true });

  const load = async (name) => {
    const id = ++request;
    button.classList.add('loading');
    try {
      const atlas = await AnimateAtlas.load(STYLES[name].dj);
      if (id !== request) return;
      player = new AnimatePlayer(canvas, atlas, { maxBottom: STAGE_BOTTOM });
      if (still.matches) idle();
      else player.play('Intro', { onEnd: idle });
      button.classList.remove('loading');
      run();
    } catch {
      if (id === request) button.classList.remove('loading');
    }
  };

  button.addEventListener('click', () => {
    audio.play('confirm', 0.5);
    style = style === 'bf' ? 'pico' : 'bf';
    root.dataset.dj = style;
    const other = style === 'bf' ? 'pico' : 'bf';
    button.setAttribute('aria-label', `Switch the DJ to ${STYLES[other].name}`);
    root.dispatchEvent(new CustomEvent('djchange', { detail: style }));
    load(style);
  });

  if (section) new MutationObserver(run).observe(section, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', run);
  addEventListener('resize', () => player?.resize());

  root.dataset.dj = style;
  const start = () => load(style);
  if (section?.hidden) {
    const observer = new MutationObserver(() => {
      if (section.hidden) return;
      observer.disconnect();
      start();
    });
    observer.observe(section, { attributes: true, attributeFilter: ['hidden'] });
  } else start();

  return {
    confirm() {
      if (!player || still.matches) return;
      player.play('Confirm', { onEnd: idle });
      onConfirm?.();
    }
  };
}

export function setupFeatures() {
  const root = document.getElementById('freeplay');
  const list = document.getElementById('fp-list');
  const filters = document.getElementById('fp-filters');
  const video = document.getElementById('showcase-video');
  const playButton = document.getElementById('showcase-play');
  const soundButton = document.getElementById('showcase-sound');
  const controls = document.getElementById('showcase-controls');
  const caption = document.getElementById('showcase-caption');
  const nameLabel = document.getElementById('fp-name');
  const clipPager = document.getElementById('fp-clips');
  const clipCount = document.getElementById('fp-clip-count');
  const shareButton = document.getElementById('fp-share');
  const preview = root?.querySelector('.fp-preview');
  const textPanel = document.getElementById('fp-text');
  const textTag = document.getElementById('fp-text-tag');
  const textTitle = document.getElementById('fp-text-title');
  const imagePanel = document.getElementById('fp-image');
  const notesCanvas = document.getElementById('fp-notes');
  const noteFall = notesCanvas ? new NoteFall(notesCanvas) : null;
  const updateEffect = () => {
    if (!noteFall) return;
    const on = current?.effect === 'notes' && !section?.hidden && document.visibilityState === 'visible';
    if (on) noteFall.start();
    else noteFall.stop();
  };
  if (!root || !list || !video) return;

  const section = root.closest('[data-screen]');
  const still = stillQuery;
  const topics = readTopics();
  let shown = topics;
  let selected = 0;
  let current = null;
  let wantsPlay = !still.matches;
  let visible = false;
  let clip = 0;

  const capsules = topics.map((topic) => {
    const capsule = document.createElement('button');
    capsule.type = 'button';
    capsule.className = 'fp-capsule';
    capsule.setAttribute('role', 'option');
    capsule.dataset.id = topic.id;
    capsule.innerHTML = `<canvas class="fp-icon" aria-hidden="true"></canvas><span class="fp-capsule-name"></span>${topic.video ? '<span class="fp-capsule-badge">▶</span>' : ''}`;
    capsule.querySelector('.fp-capsule-name').textContent = topic.name;
    list.append(capsule);
    return capsule;
  });
  const icons = new Map();
  const ensureIcons = () => {
    for (const [i, topic] of topics.entries()) {
      if (icons.has(i) || capsules[i].hidden || Math.abs(Number(capsules[i].style.getPropertyValue('--offset'))) > 7) continue;
      icons.set(i, new CapsuleIcon(capsules[i].querySelector('.fp-icon'), topic.icon));
    }
  };

  const applyCapsules = async (style) => {
    const images = await capsuleImages(STYLES[style].capsule);
    if (!images?.selected || root.dataset.dj !== style) return;
    root.style.setProperty('--capsule-on', `url("${images.selected}")`);
    root.style.setProperty('--capsule-off', `url("${images.idle || images.selected}")`);
    root.classList.add('has-capsules');
  };
  applyCapsules('bf');
  root.addEventListener('djchange', (event) => applyCapsules(event.detail));

  const updateButtons = () => {
    const playing = !video.paused;
    playButton.textContent = playing ? '❚❚' : '▶';
    playButton.setAttribute('aria-label', playing ? 'Pause the video' : 'Play the video');
    soundButton.textContent = video.muted ? '🔇 Sound off' : '🔊 Sound on';
    soundButton.setAttribute('aria-pressed', String(!video.muted));
  };

  let idleTimer = 0;
  const hideControls = () => {
    if (current?.video && !video.paused && !preview.querySelector(':focus-visible')) preview.classList.add('controls-hidden');
  };
  const wake = () => {
    preview.classList.remove('controls-hidden');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(hideControls, IDLE_TIME);
  };

  const sync = () => {
    const active = visible && current?.video && (!section || !section.hidden) && document.visibilityState === 'visible';
    if (active && wantsPlay) video.play().catch(() => {});
    else video.pause();
    if (!active && !video.muted) {
      video.muted = true;
      audio.release('showcase');
    }
    updateButtons();
  };

  const layout = () => {
    const index = selected;
    for (const [i, topic] of topics.entries()) {
      const capsule = capsules[i];
      const position = shown.indexOf(topic);
      capsule.hidden = position === -1;
      if (position === -1) continue;
      const offset = position - index;
      capsule.style.setProperty('--offset', String(offset));
      capsule.style.setProperty('--distance', String(Math.min(Math.abs(offset), 6)));
      const active = offset === 0;
      capsule.classList.toggle('selected', active);
      capsule.setAttribute('aria-selected', String(active));
      capsule.tabIndex = -1;
    }
    ensureIcons();
  };

  const showTopic = (topic) => {
    if (topic === current) return;
    current = topic;
    nameLabel.textContent = topic.name;
    imagePanel.hidden = true;
    if (topic.video) {
      textPanel.hidden = true;
      video.hidden = false;
      controls.hidden = false;
      clip = 0;
      loadClip();
      caption.textContent = topic.caption;
      wantsPlay = !still.matches;
    } else {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.hidden = true;
      controls.hidden = true;
      if (clipPager) clipPager.hidden = true;
      if (topic.image) {
        textPanel.hidden = true;
        imagePanel.src = topic.image;
        imagePanel.alt = topic.imageAlt;
        imagePanel.hidden = false;
      } else {
        textPanel.hidden = false;
        textTag.textContent = topic.tag;
        textTitle.textContent = topic.name;
      }
      caption.innerHTML = topic.html;
    }
    root.classList.remove('swap');
    void root.offsetWidth;
    root.classList.add('swap');
    updateEffect();
    sync();
  };

  function loadClip() {
    const source = current.clips[clip];
    const muted = video.muted;
    video.pause();
    video.poster = source.poster;
    video.src = source.src;
    video.setAttribute('aria-label', source.label);
    video.muted = muted;
    if (clipPager) {
      clipPager.hidden = current.clips.length < 2;
      clipCount.textContent = `${clip + 1} / ${current.clips.length}`;
    }
  }

  const clipArrows = setupClipArrows(clipPager);
  const selectClip = (step) => {
    if (!current?.video || current.clips.length < 2) return;
    clipArrows.confirm(step < 0 ? 'left' : 'right');
    audio.play('scroll', 0.4);
    clip = (clip + step + current.clips.length) % current.clips.length;
    loadClip();
    wantsPlay = true;
    sync();
  };
  clipPager?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (button) selectClip(Number(button.dataset.step));
  });

  const dj = setupDJ(root);

  const confirmTopic = () => {
    const index = topics.indexOf(shown[selected]);
    if (index !== -1) icons.get(index)?.confirm();
    audio.play('confirm', 0.5);
    dj.confirm();
    if (current?.video) {
      wantsPlay = true;
      sync();
    }
  };

  const select = (index, sound = true) => {
    if (shown.length === 0) return;
    const next = ((index % shown.length) + shown.length) % shown.length;
    if (next !== selected && sound) audio.play('scroll', 0.4);
    selected = next;
    layout();
    showTopic(shown[selected]);
  };

  const applyFilter = (filter) => {
    const keep = shown[selected];
    shown = topics.filter((topic) => filter === 'all' || (filter === 'videos' ? topic.video : topic.category === filter));
    const position = shown.indexOf(keep);
    selected = position === -1 ? 0 : position;
    layout();
    if (shown.length > 0) showTopic(shown[selected]);
  };

  filters?.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-filter]');
    if (!chip || chip.classList.contains('active')) return;
    audio.play('scroll', 0.4);
    for (const other of filters.querySelectorAll('[data-filter]')) {
      const active = other === chip;
      other.classList.toggle('active', active);
      other.setAttribute('aria-selected', String(active));
    }
    applyFilter(chip.dataset.filter);
  });

  let dragged = false;
  list.addEventListener('click', (event) => {
    if (dragged) return;
    const capsule = event.target.closest('.fp-capsule');
    if (!capsule) return;
    const position = shown.indexOf(topics[capsules.indexOf(capsule)]);
    if (position === -1) return;
    if (position === selected) {
      confirmTopic();
      return;
    }
    select(position);
  });

  let wheel = 0;
  list.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      wheel += event.deltaY;
      while (Math.abs(wheel) >= WHEEL_STEP) {
        const step = Math.sign(wheel);
        wheel -= step * WHEEL_STEP;
        select(selected + step);
      }
    },
    { passive: false }
  );

  let touchY = null;
  let moved = 0;
  list.addEventListener(
    'touchstart',
    (event) => {
      touchY = event.touches[0].clientY;
      moved = 0;
      dragged = false;
    },
    { passive: true }
  );
  list.addEventListener(
    'touchmove',
    (event) => {
      if (touchY === null) return;
      event.preventDefault();
      const y = event.touches[0].clientY;
      moved += touchY - y;
      touchY = y;
      while (Math.abs(moved) >= SWIPE_STEP) {
        const step = Math.sign(moved);
        moved -= step * SWIPE_STEP;
        dragged = true;
        select(selected + step);
      }
    },
    { passive: false }
  );
  list.addEventListener('touchend', () => {
    touchY = null;
    setTimeout(() => (dragged = false), 0);
  });

  window.addEventListener('keydown', (event) => {
    if (section?.hidden || document.body.dataset.screen !== 'features') return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowDown' || event.key === 's') {
      event.preventDefault();
      select(selected + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'w') {
      event.preventDefault();
      select(selected - 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'a') {
      if (current?.clips?.length > 1) event.preventDefault();
      selectClip(-1);
    } else if (event.key === 'ArrowRight' || event.key === 'd') {
      if (current?.clips?.length > 1) event.preventDefault();
      selectClip(1);
    } else if ((event.key === 'Enter' || event.key === ' ') && (event.target === list || event.target === document.body)) {
      event.preventDefault();
      confirmTopic();
    }
  });

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }, { threshold: 0.35 }).observe(root.querySelector('.fp-preview'));
  if (section) new MutationObserver(() => { sync(); updateEffect(); }).observe(section, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', () => { sync(); updateEffect(); });

  playButton.addEventListener('click', () => {
    wantsPlay = video.paused;
    sync();
  });

  let wasHidden = false;
  preview.addEventListener('pointerdown', () => {
    wasHidden = preview.classList.contains('controls-hidden');
    wake();
  });
  preview.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') wake();
  });
  preview.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(hideControls, 600);
  });
  preview.addEventListener('focusin', wake);

  video.addEventListener('click', () => {
    if (wasHidden) return;
    wantsPlay = video.paused;
    sync();
  });

  soundButton.addEventListener('click', () => {
    audio.unlock();
    video.muted = !video.muted;
    if (video.muted) {
      audio.release('showcase');
    } else {
      audio.suspend('showcase');
      wantsPlay = true;
      video.play().catch(() => {});
    }
    updateButtons();
  });

  video.addEventListener('play', () => {
    updateButtons();
    wake();
  });
  video.addEventListener('pause', () => {
    updateButtons();
    clearTimeout(idleTimer);
    preview.classList.remove('controls-hidden');
  });

  const shareUrl = () => {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('feature', current.id);
    if (current.video && current.clips.length > 1 && clip > 0) url.searchParams.set('clip', String(clip + 1));
    url.hash = 'features';
    return url.href;
  };
  shareButton?.addEventListener('click', async () => {
    if (!current) return;
    audio.play('confirm', 0.5);
    const url = shareUrl();
    const data = { title: `MultiSlice: ${current.name}`, text: `${current.name} in MultiSlice`, url };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showHint(t('features.copied'));
    } catch {
      showHint(url);
    }
  });

  const params = new URLSearchParams(location.search);
  const linked = params.get('feature');
  if (linked) {
    const target = topics.find((topic) => topic.id === linked);
    params.delete('feature');
    const clipParam = Number(params.get('clip'));
    params.delete('clip');
    const query = params.toString();
    history.replaceState(history.state, '', location.pathname + (query ? `?${query}` : '') + location.hash);
    if (target) {
      select(shown.indexOf(target), false);
      if (target.video && clipParam > 1 && clipParam <= target.clips.length) {
        clip = clipParam - 1;
        loadClip();
        sync();
      }
      return;
    }
  }

  select(0, false);
}

function setupClipArrows(pager) {
  const sprites = {};
  let raf = 0;
  let last = 0;
  if (pager) {
    Atlas.load('ui/story-mode/arrows')
      .then((atlas) => {
        for (const side of ['left', 'right']) {
          const canvas = pager.querySelector(`[data-step="${side === 'left' ? -1 : 1}"] canvas`);
          if (!canvas) continue;
          const sprite = new AnimatedSprite(canvas, atlas, { idle: atlas.animation(`${side}Idle`), confirm: atlas.animation(`${side}Confirm`) });
          sprite.play('idle', { loop: true });
          sprite.update(0);
          sprites[side] = sprite;
        }
        pager.classList.add('has-arrows');
      })
      .catch(() => {});
  }
  const tick = (time) => {
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    let busy = false;
    for (const sprite of Object.values(sprites)) {
      if (sprite.current !== 'confirm') continue;
      sprite.update(delta);
      if (sprite.finished) {
        sprite.play('idle', { loop: true });
        sprite.update(0);
      } else busy = true;
    }
    raf = busy ? requestAnimationFrame(tick) : 0;
  };
  return {
    confirm(side) {
      const sprite = sprites[side];
      if (!sprite || stillQuery.matches) return;
      sprite.play('confirm');
      sprite.update(0);
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }
  };
}
