import { audio } from './audio.js';
import { LINKS } from './config.js';
import { navigate, setupPageLoading } from './loading.js';
import { renderMarkdown } from './markdown.js';
import { startSite } from './site.js';
import { createBackButton } from './backbutton.js';
import { escapeHTML } from './util.js';

const SOURCES = [
  'https://cdn.jsdelivr.net/gh/MultiSliceCrew/MultiSlice@dev/docs/',
  'https://raw.githubusercontent.com/MultiSliceCrew/MultiSlice/dev/docs/'
];
const BLOB = `${LINKS.github}/blob/dev/docs/`;

const GROUPS = [
  {
    title: 'Getting started',
    pages: [
      ['INSTALLING_MODS', 'Installing mods'],
      ['MOD_JSON', 'Mod metadata'],
      ['GLOBAL_MODS', 'Global mods'],
      ['MOD_IMAGES', 'Mod images'],
      ['TROUBLESHOOTING', 'Troubleshooting']
    ]
  },
  {
    title: 'Scripting',
    pages: [
      ['LUA', 'Lua'],
      ['HSCRIPT', 'HScript'],
      ['PYTHON', 'Python'],
      ['MULTISCRIPT', 'MultiScript'],
      ['MENUS', 'Custom menus'],
      ['MENU_SCRIPTS', 'Menu scripts']
    ]
  },
  {
    title: 'Other engines',
    pages: [
      ['PSYCH_MODS', 'Psych Engine mods'],
      ['NIGHTMAREVISION_MODS', 'NightmareVision mods']
    ]
  },
  {
    title: 'Charts',
    pages: [['FNFC-SPEC', 'FNFC chart files']]
  },
  {
    title: 'Building the game',
    pages: [
      ['COMPILING', 'Compiling'],
      ['COMPILING_MOBILE', 'Compiling for mobile'],
      ['COMPILING_MAC', 'Compiling for macOS'],
      ["Funkin' Debug Hotkeys", 'Debug hotkeys'],
      ['TRACY', 'Profiling with Tracy'],
      ['CONTRIBUTING', 'Contributing'],
      ['style-guide', 'Style guide']
    ]
  }
];

const PAGES = new Map(GROUPS.flatMap((group) => group.pages.map(([id, title]) => [id, { id, title, group: group.title }])));
const DEFAULT_PAGE = 'INSTALLING_MODS';
const cache = new Map();

function pageFromHash() {
  const raw = decodeURIComponent(location.hash.slice(1));
  const [id, anchor] = raw.split('/');
  return { id: PAGES.has(id) ? id : DEFAULT_PAGE, anchor: anchor ?? '' };
}

async function fetchPage(id) {
  if (cache.has(id)) return cache.get(id);
  const promise = (async () => {
    let lastError = null;
    for (const source of SOURCES) {
      try {
        const response = await fetch(source + encodeURIComponent(id) + '.md');
        if (response.ok) return await response.text();
        lastError = new Error(`HTTP ${response.status}`);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError ?? new Error('Could not load the page');
  })();
  cache.set(id, promise);
  promise.catch(() => cache.delete(id));
  return promise;
}

function normalizeTarget(target) {
  return target.replace(/^\.\//, '').replace(/\.md$/i, '');
}

function setupSidebar(nav, onPick) {
  nav.innerHTML = GROUPS.map(
    (group) => `<div class="docs-group"><h2>${escapeHTML(group.title)}</h2><ul>${group.pages
      .map(([id, title]) => `<li><a href="#${encodeURIComponent(id)}" data-page="${escapeHTML(id)}">${escapeHTML(title)}</a></li>`)
      .join('')}</ul></div>`
  ).join('');
  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-page]');
    if (!link) return;
    event.preventDefault();
    onPick(link.dataset.page);
  });
}

function setupSearch(input, results, onPick) {
  let token = 0;
  const run = async () => {
    const query = input.value.trim().toLowerCase();
    const id = ++token;
    if (query.length < 2) {
      results.hidden = true;
      results.innerHTML = '';
      return;
    }
    const hits = [];
    for (const page of PAGES.values()) {
      if (page.title.toLowerCase().includes(query)) hits.push({ page, snippet: page.group, score: 2 });
    }
    results.hidden = false;
    results.innerHTML = '<p class="docs-search-empty">Searching...</p>';
    const texts = await Promise.all([...PAGES.keys()].map((pageId) => fetchPage(pageId).then((text) => [pageId, text]).catch(() => [pageId, ''])));
    if (id !== token) return;
    for (const [pageId, text] of texts) {
      const index = text.toLowerCase().indexOf(query);
      if (index === -1) continue;
      const page = PAGES.get(pageId);
      if (hits.some((hit) => hit.page === page)) continue;
      const start = Math.max(0, index - 40);
      const snippet = text.slice(start, index + query.length + 60).replace(/[#*`|>\n]+/g, ' ').trim();
      hits.push({ page, snippet: (start > 0 ? '…' : '') + snippet + '…', score: 1 });
    }
    hits.sort((a, b) => b.score - a.score);
    results.innerHTML = hits.length
      ? hits.slice(0, 12).map((hit) => `<button type="button" data-page="${escapeHTML(hit.page.id)}"><strong>${escapeHTML(hit.page.title)}</strong><span>${escapeHTML(hit.snippet)}</span></button>`).join('')
      : '<p class="docs-search-empty">Nothing found.</p>';
  };
  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      input.value = '';
      run();
    } else if (event.key === 'Enter') {
      results.querySelector('button')?.click();
    }
  });
  results.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-page]');
    if (!button) return;
    input.value = '';
    results.hidden = true;
    onPick(button.dataset.page, input.dataset.query);
  });
}

function start() {
  const nav = document.getElementById('docs-nav');
  const content = document.getElementById('docs-content');
  const toc = document.getElementById('docs-toc');
  const title = document.getElementById('docs-page-title');
  const edit = document.getElementById('docs-edit');
  const sidebar = document.getElementById('docs-sidebar');
  const toggle = document.getElementById('docs-menu-toggle');
  let current = null;
  let ready = null;

  const open = async (id, anchor = '', push = true) => {
    const page = PAGES.get(id) ?? PAGES.get(DEFAULT_PAGE);
    sidebar.classList.remove('open');
    toggle?.setAttribute('aria-expanded', 'false');
    if (push) history.pushState(null, '', `#${encodeURIComponent(page.id)}${anchor ? '/' + anchor : ''}`);
    for (const link of nav.querySelectorAll('a[data-page]')) link.classList.toggle('active', link.dataset.page === page.id);
    title.textContent = page.title;
    document.title = `${page.title} — MultiSlice Docs`;
    edit.href = BLOB + encodeURIComponent(page.id) + '.md';
    if (current !== page.id) {
      current = page.id;
      content.innerHTML = '<p class="empty">Loading...</p>';
      toc.innerHTML = '';
      try {
        const text = await fetchPage(page.id);
        if (current !== page.id) return;
        const { html, headings } = renderMarkdown(text, { base: SOURCES[0] });
        content.innerHTML = html;
        for (const link of content.querySelectorAll('a[data-doc-link]')) {
          const target = link.getAttribute('href').slice(1);
          const [file, hash] = target.split('#');
          const pageId = normalizeTarget(file);
          if (file && PAGES.has(pageId)) link.setAttribute('href', `#${encodeURIComponent(pageId)}${hash ? '/' + hash : ''}`);
          else if (file && !target.startsWith('#') && !PAGES.has(pageId) && target.includes('/')) {
            link.href = `${LINKS.github}/blob/dev/docs/${file}`;
            link.target = '_blank';
            link.rel = 'noopener';
            link.removeAttribute('data-doc-link');
          }
        }
        const sub = headings.filter((heading) => heading.level === 2 || heading.level === 3);
        toc.innerHTML = sub.length > 1 ? `<h2>On this page</h2><ul>${sub.map((heading) => `<li class="l${heading.level}"><a href="#${encodeURIComponent(page.id)}/${heading.id}" data-anchor="${heading.id}">${escapeHTML(heading.text.replace(/`/g, ''))}</a></li>`).join('')}</ul>` : '';
      } catch {
        content.innerHTML = `<p class="empty">Could not load this page. <a href="${escapeHTML(BLOB + encodeURIComponent(page.id) + '.md')}" target="_blank" rel="noopener">Open it on GitHub</a>.</p>`;
        return;
      }
    }
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ block: 'start' });
    else window.scrollTo({ top: 0 });
  };

  content.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-doc-link]');
    if (!link) return;
    const target = decodeURIComponent(link.getAttribute('href').slice(1));
    event.preventDefault();
    const [id, anchor] = target.split('/');
    if (PAGES.has(id)) open(id, anchor ?? '');
    else {
      document.getElementById(target)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      history.replaceState(null, '', `#${encodeURIComponent(current)}/${target}`);
    }
  });
  toc.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-anchor]');
    if (!link) return;
    event.preventDefault();
    document.getElementById(link.dataset.anchor)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    history.replaceState(null, '', link.getAttribute('href'));
  });

  setupSidebar(nav, (id) => {
    audio.play('scroll', 0.4);
    open(id);
  });
  setupSearch(document.getElementById('docs-search'), document.getElementById('docs-results'), (id) => open(id));
  toggle?.addEventListener('click', () => {
    const opened = sidebar.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(opened));
  });
  addEventListener('popstate', () => {
    const { id, anchor } = pageFromHash();
    open(id, anchor, false);
  });

  const back = createBackButton(() => navigate('./#menu'));
  back.mountIn(document.body);
  back.setVisible(true);

  const { id, anchor } = pageFromHash();
  ready = open(id, anchor, false);
  history.replaceState(null, '', `#${encodeURIComponent(id)}${anchor ? '/' + anchor : ''}`);
  return ready;
}

startSite();
setupPageLoading(start());
