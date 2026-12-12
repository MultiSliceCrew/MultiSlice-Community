import { audio } from './audio.js';
import { Atlas } from './atlas.js';

const VIDEOS = [
  {
    id: 'freeplay',
    name: 'Freeplay',
    category: 'gameplay',
    src: 'media/freeplay-showcase.mp4',
    poster: 'media/freeplay-showcase.jpg',
    label: 'MultiSlice Freeplay running on a phone',
    caption: 'Freeplay in MultiSlice on a phone: the DJ, album art and song list, at 60 FPS.'
  },
  {
    id: 'stage-editor',
    name: 'New Stage Editor',
    category: 'editors',
    src: 'media/stage-editor-preview.mp4',
    poster: 'media/stage-editor-preview.jpg',
    label: 'Preview of the new MultiSlice Stage Editor',
    caption: 'Preview of the new Stage Editor: pick a stage from the list, place the characters, swap their variations and edit every property on the side.'
  },
  {
    id: 'bluetooth',
    name: 'Bluetooth',
    category: 'mobile',
    src: 'media/bluetooth-controller-preview.mp4',
    poster: 'media/bluetooth-controller-preview.jpg',
    label: 'Preview of Bluetooth controller support in MultiSlice on a phone',
    caption: 'Bluetooth controllers on a phone: the game shows when an Xbox controller connects, with a button to disconnect it, and you play the song with the controller.'
  }
];

const CAPSULE = 'ui/freeplay/interface/freeplay-capsule/capsule/capsule-bf';
const WHEEL_STEP = 60;
const SWIPE_STEP = 46;

function readTopics() {
  const topics = VIDEOS.map((video) => ({ ...video, video: true }));
  for (const card of document.querySelectorAll('#feature-grid [data-category]')) {
    topics.push({
      id: `feature-${topics.length}`,
      name: card.querySelector('h3')?.textContent.trim() ?? '',
      category: card.dataset.category,
      tag: card.querySelector('.feature-tag')?.textContent.trim() ?? '',
      html: card.querySelector('p')?.innerHTML ?? '',
      video: false
    });
  }
  return topics;
}

async function capsuleImages() {
  try {
    const atlas = await Atlas.load(CAPSULE);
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
  const textPanel = document.getElementById('fp-text');
  const textTag = document.getElementById('fp-text-tag');
  const textTitle = document.getElementById('fp-text-title');
  if (!root || !list || !video) return;

  const section = root.closest('[data-screen]');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const topics = readTopics();
  let shown = topics;
  let selected = 0;
  let current = null;
  let wantsPlay = !still.matches;
  let visible = false;

  const capsules = topics.map((topic) => {
    const capsule = document.createElement('button');
    capsule.type = 'button';
    capsule.className = 'fp-capsule';
    capsule.setAttribute('role', 'option');
    capsule.dataset.id = topic.id;
    capsule.innerHTML = `<span class="fp-capsule-name"></span>${topic.video ? '<span class="fp-capsule-badge">▶</span>' : ''}`;
    capsule.querySelector('.fp-capsule-name').textContent = topic.name;
    list.append(capsule);
    return capsule;
  });

  capsuleImages().then((images) => {
    if (!images?.selected) return;
    root.style.setProperty('--capsule-on', `url("${images.selected}")`);
    root.style.setProperty('--capsule-off', `url("${images.idle || images.selected}")`);
    root.classList.add('has-capsules');
  });

  const updateButtons = () => {
    const playing = !video.paused;
    playButton.textContent = playing ? '❚❚' : '▶';
    playButton.setAttribute('aria-label', playing ? 'Pause the video' : 'Play the video');
    soundButton.textContent = video.muted ? '🔇 Sound off' : '🔊 Sound on';
    soundButton.setAttribute('aria-pressed', String(!video.muted));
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
  };

  const showTopic = (topic) => {
    if (topic === current) return;
    current = topic;
    nameLabel.textContent = topic.name;
    if (topic.video) {
      textPanel.hidden = true;
      video.hidden = false;
      controls.hidden = false;
      const muted = video.muted;
      video.pause();
      video.poster = topic.poster;
      video.src = topic.src;
      video.setAttribute('aria-label', topic.label);
      video.muted = muted;
      caption.textContent = topic.caption;
      wantsPlay = !still.matches;
    } else {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.hidden = true;
      controls.hidden = true;
      textPanel.hidden = false;
      textTag.textContent = topic.tag;
      textTitle.textContent = topic.name;
      caption.innerHTML = topic.html;
    }
    root.classList.remove('swap');
    void root.offsetWidth;
    root.classList.add('swap');
    sync();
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
      if (current?.video) {
        wantsPlay = video.paused;
        sync();
      }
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
    } else if ((event.key === 'Enter' || event.key === ' ') && event.target === list && current?.video) {
      event.preventDefault();
      wantsPlay = video.paused;
      sync();
    }
  });

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }, { threshold: 0.35 }).observe(root.querySelector('.fp-preview'));
  if (section) new MutationObserver(sync).observe(section, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('visibilitychange', sync);

  playButton.addEventListener('click', () => {
    wantsPlay = video.paused;
    sync();
  });

  video.addEventListener('click', () => {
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

  video.addEventListener('play', updateButtons);
  video.addEventListener('pause', updateButtons);

  select(0, false);
}
