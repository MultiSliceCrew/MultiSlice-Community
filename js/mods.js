import { navigate, setupPageLoading } from './loading.js';
import { audio } from './audio.js';
import { GAME_URL, PSYCH_ONLINE_SKINS, SHORTCUTS, SORTS, canInstall, getCategories, getMod, getSubcategories, installLink, listMods, normalizeMod, prefetchMod, prefetchMods, searchMods } from './gamebanana.js';
import { LINKS } from './config.js';
import { showHint } from './install.js';
import { compactNumber, escapeHTML, fileSize, safeUrl, sanitizeHTML, timeAgo } from './util.js';
import { observeReveal, startSite } from './site.js';
import { createBackButton } from './backbutton.js';
import { settings } from './settings.js';
import { t } from './i18n.js';
import { setupModsGuide } from './modsguide.js';

const ENGINES = [
  [/psych\s*online/i, 'Psych Online'],
  [/psych/i, 'Psych Engine'],
  [/codename/i, 'Codename Engine'],
  [/nightmare\s*vision/i, 'NightmareVision'],
  [/kade/i, 'Kade Engine'],
  [/forever/i, 'Forever Engine'],
  [/leather/i, 'Leather Engine'],
  [/fps\s*plus/i, 'FPS Plus'],
  [/js\s*engine/i, 'JS Engine']
];

const state = {
  category: null,
  subcategory: null,
  sort: 'popular',
  query: '',
  page: 1,
  complete: false,
  loading: false,
  request: 0,
  seen: new Set()
};

const grid = document.getElementById('mod-grid');
const status = document.getElementById('mod-status');
const loadMore = document.getElementById('load-more');
const listTitle = document.getElementById('list-title');
const categoryList = document.getElementById('category-list');
const subcategoryList = document.getElementById('subcategory-list');
const sortSelect = document.getElementById('sort-select');
const searchForm = document.getElementById('mod-search');
const searchInput = document.getElementById('mod-search-input');
const dialog = document.getElementById('mod-dialog');
const dialogBody = document.getElementById('mod-dialog-body');

let categories = [];

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const number = (key) => (params.has(key) && /^\d+$/.test(params.get(key)) ? Number(params.get(key)) : null);
  return {
    category: number('cat'),
    subcategory: number('sub'),
    sort: SORTS[params.get('sort')] ? params.get('sort') : 'popular',
    query: params.get('q') ?? '',
    mod: number('mod')
  };
}

function writeHash(mod = null) {
  const params = new URLSearchParams();
  if (state.category !== null) params.set('cat', String(state.category));
  if (state.subcategory !== null) params.set('sub', String(state.subcategory));
  if (state.sort !== 'popular') params.set('sort', state.sort);
  if (state.query) params.set('q', state.query);
  if (mod !== null) params.set('mod', String(mod));
  const hash = params.toString();
  history.replaceState(null, '', hash ? `#${hash}` : location.pathname);
}

function statsHTML(mod) {
  const updated = timeAgo(mod.updated || mod.added);
  return `<p class="stats">
    <span title="Likes">♥ ${compactNumber(mod.likes)}</span>
    <span title="Views">👁 ${compactNumber(mod.views)}</span>
    ${updated ? `<span title="Updated">⟳ ${escapeHTML(updated)}</span>` : ''}
  </p>`;
}

function cardHTML(mod, link = '') {
  const image = safeUrl(mod.image);
  const icon = safeUrl(mod.categoryIcon);
  const avatar = safeUrl(mod.authorAvatar);
  const tag = link ? 'a' : 'button';
  const open = link ? `<a class="card mod-tile reveal" href="${escapeHTML(link)}" target="_blank" rel="noopener">` : `<button class="card mod-tile reveal" type="button" data-mod="${mod.id}">`;
  return `${open}
    <div class="mod-thumb">
      ${image ? `<img src="${escapeHTML(image)}" alt="" loading="lazy">` : '<div class="mod-thumb-empty">?</div>'}
      ${!link && canInstall([mod.rootCategoryId, mod.subCategoryId]) && mod.rootCategoryId ? '<span class="one-click" title="Installs in MultiSlice with one click">1-Click</span>' : ''}
      ${mod.category ? `<span class="mod-category">${icon ? `<img src="${escapeHTML(icon)}" alt="">` : ''}${escapeHTML(mod.category)}</span>` : ''}
    </div>
    <div class="mod-info">
      <h3>${escapeHTML(mod.name)}</h3>
      <p class="by">${avatar ? `<img class="avatar" src="${escapeHTML(avatar)}" alt="" loading="lazy">` : ''}${escapeHTML(mod.author)}</p>
      ${statsHTML(mod)}
    </div>
  </${tag}>`;
}

function skeletons(count) {
  return Array.from({ length: count }, () => '<div class="card mod-tile skeleton-card" aria-hidden="true"><div class="mod-thumb"></div><div class="mod-info"><span></span><span></span></div></div>').join('');
}

function setStatus(text) {
  status.hidden = !text;
  status.innerHTML = text;
}

async function loadPage(reset) {
  const request = ++state.request;
  if (reset) {
    state.page = 1;
    state.complete = false;
    state.seen.clear();
    grid.innerHTML = skeletons(12);
    setStatus('');
  }
  state.loading = true;
  loadMore.disabled = true;
  loadMore.textContent = 'Loading...';

  try {
    const category = state.subcategory ?? state.category;
    const result = state.query
      ? await searchMods(state.query, state.page)
      : await listMods({ category, sort: state.sort, page: state.page, perPage: 15 });
    if (request !== state.request) return;

    const mods = result.mods.filter((mod) => {
      if (state.seen.has(mod.id)) return false;
      state.seen.add(mod.id);
      return true;
    });
    if (reset) grid.innerHTML = '';
    grid.insertAdjacentHTML('beforeend', mods.map((mod) => cardHTML(mod)).join(''));
    observeReveal(grid);
    state.complete = result.complete || result.mods.length === 0;
    state.page++;
    if (!state.complete && !state.query) prefetchMods({ category, sort: state.sort, page: state.page, perPage: 15 });

    if (grid.children.length === 0) setStatus(state.query ? 'No mods match your search.' : 'No mods here yet.');
  } catch {
    if (request !== state.request) return;
    if (reset) grid.innerHTML = '';
    setStatus(`Could not reach GameBanana right now. You can still <a href="${GAME_URL}" target="_blank" rel="noopener">browse the mods there</a>.`);
    state.complete = true;
  } finally {
    if (request === state.request) {
      state.loading = false;
      loadMore.disabled = false;
      loadMore.textContent = 'Load more';
      loadMore.hidden = state.complete;
    }
  }
}

function updateTitle() {
  if (state.query) {
    listTitle.textContent = `Results for "${state.query}"`;
    return;
  }
  const root = [...categories, ...SHORTCUTS].find((category) => category.id === state.category);
  const sub = subcategoryList.querySelector(`[data-sub="${state.subcategory}"]`);
  listTitle.textContent = sub ? `${root?.name ?? 'Mods'} · ${sub.dataset.name}` : root?.name ?? 'All Mods';
}

function renderCategories() {
  const button = (id, name, count, icon, shortcut = false) => {
    const active = (id === null && state.category === null) || id === state.category;
    return `<button class="category-button${active ? ' active' : ''}${shortcut ? ' shortcut' : ''}" type="button" data-category="${id ?? ''}" aria-pressed="${active}">
      ${icon ? `<img src="${escapeHTML(safeUrl(icon))}" alt="">` : '<span class="category-dot"></span>'}
      <span class="category-name">${escapeHTML(name)}</span>
      ${shortcut ? '<span class="one-click" title="Installs in MultiSlice with one click">1-Click</span>' : ''}
      ${count ? `<span class="category-count">${compactNumber(count)}</span>` : ''}
    </button>`;
  };
  const shortcuts = SHORTCUTS.filter((s) => !categories.some((c) => c.id === s.id));
  categoryList.innerHTML = button(null, 'All Mods', 0, '') + shortcuts.map((c) => button(c.id, c.name, c.count, c.icon, true)).join('') + categories.map((c) => button(c.id, c.name, c.count, c.icon)).join('');
}

async function renderSubcategories() {
  subcategoryList.hidden = true;
  subcategoryList.innerHTML = '';
  if (state.category === null || state.query) return;
  const category = state.category;
  const subs = await getSubcategories(category);
  if (category !== state.category || subs.length === 0) return;
  const chip = (id, name, count) =>
    `<button class="chip${state.subcategory === id ? ' active' : ''}" type="button" data-sub="${id ?? ''}" data-name="${escapeHTML(name)}">${escapeHTML(name)}${count ? ` <small>${compactNumber(count)}</small>` : ''}</button>`;
  subcategoryList.innerHTML = chip(null, 'All', 0) + subs.map((sub) => chip(sub.id, sub.name, sub.count)).join('');
  subcategoryList.hidden = false;
  updateTitle();
}

function selectCategory(id) {
  if (id === state.category && !state.query) return;
  audio.play('scroll', 0.4);
  state.category = id;
  state.subcategory = null;
  state.query = '';
  searchInput.value = '';
  renderCategories();
  renderSubcategories();
  updateTitle();
  writeHash();
  loadPage(true);
}

function selectSubcategory(id) {
  if (id === state.subcategory) return;
  audio.play('scroll', 0.4);
  state.subcategory = id;
  for (const chip of subcategoryList.querySelectorAll('.chip')) chip.classList.toggle('active', (chip.dataset.sub || null) === (id === null ? null : String(id)));
  updateTitle();
  writeHash();
  loadPage(true);
}

function galleryHTML(images) {
  if (images.length === 0) return '';
  const main = safeUrl(images[0].url);
  return `<div class="gallery">
    <img class="gallery-main" src="${escapeHTML(main)}" alt="${escapeHTML(images[0].caption)}">
    ${images.length > 1 ? `<div class="gallery-strip">${images
      .map((image, i) => `<button type="button" class="gallery-thumb${i === 0 ? ' active' : ''}" data-full="${escapeHTML(safeUrl(image.url))}" data-caption="${escapeHTML(image.caption)}"><img src="${escapeHTML(safeUrl(image.thumbnail))}" alt="" loading="lazy"></button>`)
      .join('')}</div>` : ''}
  </div>`;
}

function filesHTML(mod, modUrl) {
  const files = mod.files;
  if (files.length === 0) return `<a class="button" href="${escapeHTML(modUrl)}" target="_blank" rel="noopener">Open on GameBanana</a>`;
  return `<ul class="file-list">${files
    .map((file) => {
      const url = safeUrl(file.url);
      const install = mod.installable && file.archive && file.id ? `<a class="button small install for-multislice" href="${escapeHTML(installLink(mod.id, file.id))}" data-install-link>${escapeHTML(t('install.button'))}</a>` : '';
      const fnf = mod.installable && file.archive && url ? `<a class="button small install for-fnf" href="${escapeHTML(url)}" rel="noopener nofollow" data-fnf-link>${escapeHTML(t('install.inFnf'))}</a>` : '';
      return `<li>
        <div>
          <strong>${escapeHTML(file.name)}</strong>
          <span>${escapeHTML(fileSize(file.size))}${file.downloads ? ` · ${compactNumber(file.downloads)} downloads` : ''}</span>
          ${file.description ? `<small>${escapeHTML(file.description)}</small>` : ''}
        </div>
        <div class="file-actions">
          ${install}
          ${fnf}
          ${url ? `<a class="button small secondary" href="${escapeHTML(url)}" rel="noopener nofollow">Download</a>` : ''}
        </div>
      </li>`;
    })
    .join('')}</ul>`;
}

function creditsHTML(credits) {
  const groups = credits.filter((group) => group.people.length > 0);
  if (groups.length === 0) return '';
  return `<div class="mod-credits"><h3>Credits</h3>${groups
    .map((group) => `<div><h4>${escapeHTML(group.title)}</h4><ul>${group.people.map((person) => `<li>${escapeHTML(person.name)}${person.role ? ` <span>${escapeHTML(person.role)}</span>` : ''}</li>`).join('')}</ul></div>`)
    .join('')}</div>`;
}

function modEngine(mod) {
  if ([mod.rootCategoryId, mod.subCategoryId, mod.categoryId].includes(PSYCH_ONLINE_SKINS)) return 'Psych Online';
  const text = [mod.category, mod.superCategory, ...mod.tags].join(' ');
  return ENGINES.find(([pattern]) => pattern.test(text))?.[1] ?? '';
}

function fnfAllowed(mod) {
  return modEngine(mod) !== 'Psych Online';
}

function targetOf(mod) {
  return fnfAllowed(mod) ? settings.get('installTarget') : 'multislice';
}

function targetPicker(mod) {
  if (!mod.installable || !mod.files.some((file) => file.archive)) return '';
  const target = targetOf(mod);
  const option = (value) => `<button type="button" class="target-option" data-target="${value}" aria-pressed="${target === value}"${value === 'fnf' && !fnfAllowed(mod) ? ' disabled' : ''}>${escapeHTML(t(`install.${value}`))}</button>`;
  return `<div class="install-target" role="group" aria-label="${escapeHTML(t('install.to'))}"><span>${escapeHTML(t('install.to'))}</span>${option('multislice')}${option('fnf')}</div>`;
}

function primaryInstall(mod) {
  if (!mod.installable) return '';
  const file = mod.files.find((candidate) => candidate.archive && candidate.id);
  if (!file) return '';
  const url = safeUrl(file.url);
  return `<a class="button install big for-multislice" href="${escapeHTML(installLink(mod.id, file.id))}" data-install-link>${escapeHTML(t('install.inMultislice'))}</a>${url ? `<a class="button install big for-fnf" href="${escapeHTML(url)}" rel="noopener nofollow" data-fnf-link>${escapeHTML(t('install.inFnf'))}</a>` : ''}`;
}

function installNote(mod) {
  if (!mod.installable) return `<p class="install-note">${escapeHTML(t('install.manual'))}</p>`;
  const engine = modEngine(mod);
  const warning = engine === 'Psych Online' ? t('install.skins') : engine ? t('install.engine').replace('{engine}', engine) : '';
  const steps = ['install.step1', 'install.step2', 'install.step3', 'install.step4'].map((key) => `<li>${escapeHTML(t(key))}</li>`).join('');
  return `<p class="install-note for-multislice">${escapeHTML(t('install.noteMultislice'))}</p>
    <div class="for-fnf">
      <p class="install-note">${escapeHTML(t('install.noteFnf'))}</p>
      ${warning ? `<p class="install-warning">${escapeHTML(warning)}</p>` : ''}
      <ol class="fnf-steps">${steps}</ol>
    </div>`;
}

function onInstallClick() {
  audio.play('confirm', 0.6);
  showHint(t('install.opening') + (LINKS.releases ? t('install.nothing') : ''));
}

function onFnfClick() {
  audio.play('confirm', 0.6);
  showHint(t('install.downloading'));
  dialog.querySelector('.fnf-steps')?.classList.add('flash');
}

function setTarget(value) {
  const detail = dialog.querySelector('.mod-detail');
  if (!detail || detail.dataset.target === value) return;
  audio.play('scroll', 0.5);
  settings.set('installTarget', value);
  detail.dataset.target = value;
  for (const option of detail.querySelectorAll('.target-option')) option.setAttribute('aria-pressed', String(option.dataset.target === value));
}

async function openMod(id) {
  audio.play('confirm', 0.5);
  writeHash(id);
  dialogBody.innerHTML = '<div class="dialog-loading" data-alphabet="Loading" data-scale="0.6"></div>';
  if (!dialog.open) dialog.showModal();
  backButton.mountIn(dialog);
  const { mountAlphabet } = await import('./alphabet.js');
  mountAlphabet(dialogBody);

  try {
    const mod = await getMod(id);
    if (!dialog.open) return;
    const url = safeUrl(mod.url);
    dialogBody.innerHTML = `<article class="mod-detail" data-target="${targetOf(mod)}">
      ${galleryHTML(mod.images)}
      <div class="mod-detail-head">
        <div>
          <h2 id="mod-dialog-title">${escapeHTML(mod.name)}</h2>
          <p class="by">by ${mod.authorUrl ? `<a href="${escapeHTML(safeUrl(mod.authorUrl))}" target="_blank" rel="noopener">${escapeHTML(mod.author)}</a>` : escapeHTML(mod.author)}${mod.version ? ` · ${escapeHTML(mod.version)}` : ''}${mod.category ? ` · ${escapeHTML(mod.category)}` : ''}</p>
          ${statsHTML(mod)}
          ${mod.tags.length ? `<div class="tags">${mod.tags.map((tag) => `<span class="tag">${escapeHTML(tag)}</span>`).join('')}</div>` : ''}
        </div>
        <div class="mod-detail-actions">
          ${targetPicker(mod)}
          ${primaryInstall(mod)}
          <a class="button secondary" href="${escapeHTML(url)}" target="_blank" rel="noopener">GameBanana</a>
        </div>
      </div>
      ${mod.description ? `<p class="mod-summary">${escapeHTML(mod.description)}</p>` : ''}
      <section class="mod-downloads"><h3>Downloads</h3>${installNote(mod)}${filesHTML(mod, url)}</section>
      <section class="mod-text">${sanitizeHTML(mod.text)}</section>
      ${creditsHTML(mod.credits)}
    </article>`;
  } catch {
    dialogBody.innerHTML = `<p class="empty">Could not load this mod. <a href="https://gamebanana.com/mods/${id}" target="_blank" rel="noopener">Open it on GameBanana</a>.</p>`;
  }
}

function closeMod(sound = true) {
  if (!dialog.open) return;
  if (sound) audio.play('cancel', 0.5);
  dialog.close();
}

const backButton = createBackButton(() => {
  if (dialog.open) closeMod(false);
  else navigate('./#mods');
});

async function setupPicks() {
  const section = document.getElementById('picks');
  const pickGrid = document.getElementById('picks-grid');
  try {
    const response = await fetch('data/mods.json');
    const entries = await response.json();
    if (!Array.isArray(entries) || entries.length === 0) return;
    const mods = await Promise.all(
      entries.map(async (entry) => {
        if (entry.gamebanana) {
          try {
            return await getMod(entry.gamebanana);
          } catch {
            return null;
          }
        }
        return {
          ...normalizeMod({ _idRow: 0, _sName: entry.name, _sProfileUrl: entry.url }),
          image: entry.icon ?? '',
          author: entry.author ?? '',
          external: safeUrl(entry.url)
        };
      })
    );
    const valid = mods.filter(Boolean);
    if (valid.length === 0) return;
    pickGrid.innerHTML = valid.map((mod) => (mod.external ? cardHTML(mod, mod.external) : cardHTML(mod))).join('');
    section.hidden = false;
    observeReveal(pickGrid);
  } catch {}
}

function setupEvents() {
  for (const [key, sort] of Object.entries(SORTS)) sortSelect.add(new Option(sort.label, key, false, key === state.sort));
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    writeHash();
    loadPage(true);
  });

  categoryList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (button) selectCategory(button.dataset.category ? Number(button.dataset.category) : null);
  });

  subcategoryList.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-sub]');
    if (chip) selectSubcategory(chip.dataset.sub ? Number(chip.dataset.sub) : null);
  });

  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.query = searchInput.value.trim();
    sortSelect.disabled = Boolean(state.query);
    if (state.query) {
      state.category = null;
      state.subcategory = null;
      renderCategories();
      subcategoryList.hidden = true;
    }
    updateTitle();
    writeHash();
    loadPage(true);
  });

  loadMore.addEventListener('click', () => {
    if (!state.loading && !state.complete) loadPage(false);
  });

  const openFrom = (event) => {
    const tile = event.target.closest('[data-mod]');
    if (tile && tile.dataset.mod !== '0') openMod(Number(tile.dataset.mod));
  };
  const warm = (event) => {
    const tile = event.target.closest?.('[data-mod]');
    if (tile) prefetchMod(Number(tile.dataset.mod));
  };
  for (const type of ['pointerover', 'touchstart', 'focusin']) {
    grid.addEventListener(type, warm, { passive: true });
    document.getElementById('picks-grid').addEventListener(type, warm, { passive: true });
  }
  grid.addEventListener('click', openFrom);
  document.getElementById('picks-grid').addEventListener('click', openFrom);

  dialog.querySelector('.dialog-close').addEventListener('click', closeMod);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeMod();
    const thumb = event.target.closest('.gallery-thumb');
    if (thumb) {
      const main = dialog.querySelector('.gallery-main');
      main.src = thumb.dataset.full;
      main.alt = thumb.dataset.caption;
      for (const other of dialog.querySelectorAll('.gallery-thumb')) other.classList.toggle('active', other === thumb);
    }
  });
  dialog.addEventListener('close', () => {
    writeHash();
    backButton.mountIn(document.body);
  });
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-install-link]')) onInstallClick();
    if (event.target.closest('[data-fnf-link]')) onFnfClick();
    const option = event.target.closest('.target-option');
    if (option && !option.disabled) setTarget(option.dataset.target);
  });
  dialog.addEventListener('cancel', () => audio.play('cancel', 0.5));

  const sentinel = document.createElement('div');
  loadMore.parentElement.append(sentinel);
  new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting && !state.loading && !state.complete && state.page > 1) loadPage(false);
  }, { rootMargin: '600px' }).observe(sentinel);
}

async function setupCategories() {
  try {
    categories = await getCategories();
  } catch {
    categories = [];
  }
  renderCategories();
  renderSubcategories();
  updateTitle();
}

const initial = readHash();
state.category = initial.category;
state.subcategory = initial.subcategory;
state.sort = initial.sort;
state.query = initial.query;
searchInput.value = state.query;

startSite();
setupEvents();
sortSelect.disabled = Boolean(state.query);
const firstLoad = Promise.allSettled([setupCategories(), loadPage(true)]);
setupPicks();
setupPageLoading(firstLoad);
setupModsGuide(firstLoad);
if (initial.mod !== null) openMod(initial.mod);
