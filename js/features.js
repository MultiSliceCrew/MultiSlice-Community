import { audio } from './audio.js';
import { observeReveal } from './site.js';

function setupShowcase() {
  const video = document.getElementById('showcase-video');
  const playButton = document.getElementById('showcase-play');
  const soundButton = document.getElementById('showcase-sound');
  if (!video || !playButton || !soundButton) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const section = video.closest('[data-screen]');
  let wantsPlay = !still.matches;
  let visible = false;

  const updateButtons = () => {
    const playing = !video.paused;
    playButton.textContent = playing ? '❚❚' : '▶';
    playButton.setAttribute('aria-label', playing ? 'Pause the video' : 'Play the video');
    soundButton.textContent = video.muted ? '🔇 Sound off' : '🔊 Sound on';
    soundButton.setAttribute('aria-pressed', String(!video.muted));
  };

  const sync = () => {
    const shown = visible && (!section || !section.hidden) && document.visibilityState === 'visible';
    if (shown && wantsPlay) video.play().catch(() => {});
    else video.pause();
    if (!shown && !video.muted) {
      video.muted = true;
      audio.release('showcase');
    }
    updateButtons();
  };

  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }, { threshold: 0.35 }).observe(video);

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
  updateButtons();
}

function setupFilters() {
  const filters = document.getElementById('feature-filters');
  const grid = document.getElementById('feature-grid');
  if (!filters || !grid) return;

  filters.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-filter]');
    if (!chip || chip.classList.contains('active')) return;
    audio.play('scroll', 0.4);
    const filter = chip.dataset.filter;
    for (const other of filters.querySelectorAll('[data-filter]')) {
      const active = other === chip;
      other.classList.toggle('active', active);
      other.setAttribute('aria-selected', String(active));
    }
    for (const card of grid.querySelectorAll('[data-category]')) {
      const show = filter === 'all' || card.dataset.category === filter;
      card.hidden = !show;
      if (show) {
        card.classList.remove('visible');
        void card.offsetWidth;
      }
    }
    observeReveal(grid);
  });
}

export function setupFeatures() {
  setupShowcase();
  setupFilters();
}
