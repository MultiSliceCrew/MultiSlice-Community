import { audio } from './audio.js';
import { LINKS } from './config.js';
import { mountAlphabet } from './alphabet.js';
import { onLanguage, t } from './i18n.js';
import { renderMarkdown } from './markdown.js';
import { escapeHTML, safeUrl } from './util.js';

const RELEASES = 'https://api.github.com/repos/MultiSliceCrew/MultiSlice/releases?per_page=20';
const CACHE_KEY = 'multislice-releases';
const CACHE_TIME = 30 * 60 * 1000;

async function loadReleases() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null');
    if (cached && Date.now() - cached.time < CACHE_TIME) return cached.data;
  } catch {}
  try {
    const response = await fetch(RELEASES, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return [];
    const data = (await response.json())
      .filter((release) => !release.draft)
      .map((release) => ({
        version: release.name || release.tag_name,
        tag: release.tag_name,
        date: (release.published_at ?? '').slice(0, 10),
        notes: release.body ?? '',
        url: release.html_url,
        prerelease: release.prerelease,
        release: true
      }));
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), data }));
    } catch {}
    return data;
  } catch {
    return [];
  }
}

async function loadLog() {
  try {
    const response = await fetch('data/changelog.json');
    if (!response.ok) return [];
    const { entries } = await response.json();
    return entries.map((entry) => {
      const [year, month] = entry.tag.split('-').map(Number);
      const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
      return { ...entry, url: `${LINKS.github}/commits/dev?since=${entry.tag}-01&until=${next}-01`, release: false };
    });
  } catch {
    return [];
  }
}

function formatDate(date) {
  if (!date) return '';
  try {
    return new Date(`${date}T12:00:00`).toLocaleDateString(document.documentElement.lang, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return date;
  }
}

export function setupChangelog() {
  const root = document.getElementById('cl');
  const list = document.getElementById('cl-list');
  const body = document.getElementById('cl-body');
  const name = document.getElementById('cl-name');
  const meta = document.getElementById('cl-meta');
  const link = document.getElementById('cl-link');
  if (!root || !list || !body) return;
  const section = root.closest('[data-screen]');
  let entries = [];
  let buttons = [];
  let selected = 0;
  let loaded = null;

  const show = (index, sound = true) => {
    if (entries.length === 0) return;
    index = Math.max(0, Math.min(entries.length - 1, index));
    if (sound && index !== selected) audio.play('scroll', 0.4);
    selected = index;
    const entry = entries[index];
    for (const [i, button] of buttons.entries()) {
      button.classList.toggle('selected', i === index);
      button.setAttribute('aria-selected', String(i === index));
    }
    buttons[index]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    name.textContent = entry.version;
    const tags = [];
    if (entry.release && index === entries.findIndex((item) => item.release)) tags.push(`<span class="cl-tag">${escapeHTML(t('changelog.latest'))}</span>`);
    if (entry.prerelease) tags.push(`<span class="cl-tag alt">${escapeHTML(t('changelog.prerelease'))}</span>`);
    if (!entry.release && entry.commits) tags.push(`<span class="cl-tag dev">${entry.commits} commits</span>`);
    meta.innerHTML = `${escapeHTML(formatDate(entry.date))} ${tags.join(' ')}`;
    const url = safeUrl(entry.url);
    link.hidden = !url;
    if (url) link.href = url;
    body.innerHTML = renderMarkdown(entry.notes || '').html;
    body.scrollTop = 0;
    root.classList.remove('swap');
    void root.offsetWidth;
    root.classList.add('swap');
  };

  const build = () => {
    list.innerHTML = '';
    buttons = entries.map((entry, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `cl-item${entry.release ? ' release' : ''}`;
      button.setAttribute('role', 'option');
      button.innerHTML = `<strong>${escapeHTML(entry.version)}</strong><span>${escapeHTML(formatDate(entry.date))}</span>`;
      button.addEventListener('click', () => {
        audio.unlock();
        show(index);
      });
      list.append(button);
      return button;
    });
    show(Math.min(selected, entries.length - 1), false);
  };

  const load = () => {
    loaded ??= (async () => {
      body.innerHTML = `<p class="empty">${escapeHTML(t('changelog.loading'))}</p>`;
      const [releases, log] = await Promise.all([loadReleases(), loadLog()]);
      entries = [...releases, ...log];
      if (entries.length === 0) {
        body.innerHTML = `<p class="empty">${escapeHTML(t('changelog.error'))}</p>`;
        return;
      }
      build();
    })();
    return loaded;
  };

  window.addEventListener('keydown', (event) => {
    if (section?.hidden || document.body.dataset.screen !== 'changelog') return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowDown' || event.key === 's') {
      event.preventDefault();
      show(selected + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'w') {
      event.preventDefault();
      show(selected - 1);
    }
  });

  onLanguage(() => {
    if (entries.length > 0) build();
  });
  mountAlphabet(root);
  if (section) {
    const check = () => {
      if (!section.hidden) load();
    };
    new MutationObserver(check).observe(section, { attributes: true, attributeFilter: ['hidden'] });
    check();
  }
  return { load };
}
