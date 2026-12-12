import { navigate, setupPageLoading } from './loading.js';
import { audio } from './audio.js';
import { SERVERS } from './config.js';
import { compactNumber, escapeHTML, safeUrl, timeAgo } from './util.js';
import { mountAlphabet } from './alphabet.js';
import { observeReveal, startSite } from './site.js';
import { createBackButton } from './backbutton.js';

const PAGE_SIZE = 20;
const GISCUS_ORIGIN = 'https://giscus.app';
const NO_NEW_TOPICS = new Set(['announcements', 'polls']);
const SORTS = {
  active: (a, b) => b.updated - a.updated,
  new: (a, b) => b.created - a.created,
  top: (a, b) => b.upvotes - a.upvotes || b.replies - a.replies || b.updated - a.updated,
  replies: (a, b) => b.replies - a.replies || b.updated - a.updated
};

const state = {
  server: null,
  sort: 'active',
  query: '',
  shown: PAGE_SIZE,
  index: null
};

const serverList = document.getElementById('server-list');
const serverTitle = document.getElementById('server-title');
const serverDescription = document.getElementById('server-description');
const topicList = document.getElementById('topic-list');
const topicStatus = document.getElementById('topic-status');
const topicMore = document.getElementById('topic-more');
const sortSelect = document.getElementById('topic-sort');
const searchForm = document.getElementById('topic-search');
const searchInput = document.getElementById('topic-search-input');
const newTopicButton = document.getElementById('new-topic');
const dialog = document.getElementById('topic-dialog');
const dialogBody = document.getElementById('topic-dialog-body');

const repoUrl = `https://github.com/${SERVERS.repo}`;
document.getElementById('discussions-link').href = `${repoUrl}/discussions`;

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const topic = params.get('topic');
  return {
    server: params.get('server') || null,
    sort: SORTS[params.get('sort')] ? params.get('sort') : 'active',
    query: params.get('q') ?? '',
    topic: topic && /^\d+$/.test(topic) ? Number(topic) : null,
    create: params.has('new')
  };
}

function writeHash({ topic = null, create = false } = {}) {
  const params = new URLSearchParams();
  if (state.server) params.set('server', state.server);
  if (state.sort !== 'active') params.set('sort', state.sort);
  if (state.query) params.set('q', state.query);
  if (topic !== null) params.set('topic', String(topic));
  if (create) params.set('new', '');
  const hash = params.toString();
  history.replaceState(null, '', hash ? `#${hash}` : location.pathname);
}

function servers() {
  return state.index?.servers ?? [];
}

function serverBySlug(slug) {
  return servers().find((server) => server.slug === slug) ?? null;
}

function avatarUrl(value) {
  const url = safeUrl(value);
  if (!url) return '';
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('s', '80');
    return parsed.href;
  } catch {
    return '';
  }
}

function serverIcon(server) {
  return `<span class="server-emoji" aria-hidden="true">${escapeHTML(server?.emoji || '💬')}</span>`;
}

function renderServers() {
  const button = (slug, name, count, icon) => {
    const active = slug === state.server;
    return `<button class="category-button${active ? ' active' : ''}" type="button" data-server="${escapeHTML(slug ?? '')}" aria-pressed="${active}">
      ${icon}
      <span class="category-name">${escapeHTML(name)}</span>
      ${count ? `<span class="category-count">${compactNumber(count)}</span>` : ''}
    </button>`;
  };
  const total = state.index?.topics.length ?? 0;
  serverList.innerHTML =
    button(null, 'All Servers', total, '<span class="server-emoji" aria-hidden="true">🌌</span>') +
    servers().map((server) => button(server.slug, server.name, server.topics, serverIcon(server))).join('');
}

function filteredTopics() {
  const query = state.query.toLowerCase();
  return (state.index?.topics ?? [])
    .filter((topic) => !state.server || topic.server === state.server)
    .filter((topic) => !query || topic.title.toLowerCase().includes(query) || topic.snippet.toLowerCase().includes(query) || topic.author.toLowerCase().includes(query))
    .sort(SORTS[state.sort]);
}

function topicHTML(topic) {
  const server = serverBySlug(topic.server);
  const avatar = avatarUrl(topic.avatar);
  const badges = [
    topic.answered ? '<span class="topic-badge answered">✓ Answered</span>' : '',
    topic.locked ? '<span class="topic-badge locked">Locked</span>' : '',
    !state.server && server ? `<span class="topic-badge">${escapeHTML(server.emoji)} ${escapeHTML(server.name)}</span>` : ''
  ].join('');
  return `<button class="topic-card reveal" type="button" data-topic="${topic.number}">
    ${avatar ? `<img class="topic-avatar" src="${escapeHTML(avatar)}" alt="" loading="lazy">` : '<span class="topic-avatar"></span>'}
    <span class="topic-main">
      <span class="topic-title">${escapeHTML(topic.title)}</span>
      ${topic.snippet ? `<span class="topic-snippet">${escapeHTML(topic.snippet)}</span>` : ''}
      <span class="topic-meta">${badges}<span>by ${escapeHTML(topic.author)}</span><span>${escapeHTML(timeAgo(topic.updated))}</span></span>
    </span>
    <span class="topic-stats">
      <span title="Replies">💬 ${compactNumber(topic.replies)}</span>
      <span title="Upvotes">▲ ${compactNumber(topic.upvotes)}</span>
    </span>
  </button>`;
}

function renderTopics() {
  const server = serverBySlug(state.server);
  serverTitle.textContent = state.query ? `Results for "${state.query}"` : server ? `${server.emoji} ${server.name}`.trim() : 'All Servers';
  serverDescription.textContent = server?.description ?? '';
  serverDescription.hidden = !server?.description;
  newTopicButton.disabled = !canCreate();

  const topics = filteredTopics();
  topicList.innerHTML = topics.slice(0, state.shown).map(topicHTML).join('');
  topicMore.hidden = topics.length <= state.shown;
  if (topics.length === 0) {
    topicStatus.textContent = state.query ? 'No topics match your search.' : 'No topics here yet. Start the first one!';
    topicStatus.hidden = false;
  } else {
    topicStatus.hidden = true;
  }
  observeReveal(topicList);
}

function creatableServers() {
  return servers().filter((server) => !NO_NEW_TOPICS.has(server.slug));
}

function canCreate() {
  return Boolean(state.index?.repoId) && creatableServers().length > 0;
}

function selectServer(slug) {
  if (slug === state.server) return;
  audio.play('scroll', 0.4);
  state.server = slug;
  state.shown = PAGE_SIZE;
  writeHash();
  renderServers();
  renderTopics();
  if (matchMedia('(max-width: 900px)').matches) document.querySelector('.mods-content').scrollIntoView({ behavior: 'smooth' });
}

function giscusTheme() {
  return location.protocol === 'https:' ? new URL('css/giscus.css', location.href).href : 'dark_dimmed';
}

function mountGiscus(container, options) {
  container.innerHTML = '<div class="giscus"></div><p class="giscus-loading">Loading the conversation...</p>';
  const script = document.createElement('script');
  script.src = `${GISCUS_ORIGIN}/client.js`;
  script.async = true;
  script.crossOrigin = 'anonymous';
  const attributes = {
    repo: SERVERS.repo,
    'repo-id': state.index.repoId,
    mapping: options.mapping,
    term: options.term,
    strict: '1',
    'reactions-enabled': '1',
    'emit-metadata': '1',
    'input-position': 'top',
    theme: giscusTheme(),
    lang: 'en',
    loading: 'eager'
  };
  if (options.category) {
    attributes.category = options.category.name;
    attributes['category-id'] = options.category.id;
  }
  for (const [key, value] of Object.entries(attributes)) script.setAttribute(`data-${key}`, value);
  script.addEventListener('error', () => {
    container.querySelector('.giscus-loading').textContent = 'Could not load the conversation. Open it on GitHub instead.';
  });
  container.append(script);
}

function openDialog() {
  if (!dialog.open) dialog.showModal();
  backButton.mountIn(dialog);
}

function openTopic(number) {
  const topic = state.index?.topics.find((item) => item.number === number);
  audio.play('confirm', 0.5);
  writeHash({ topic: number });
  const server = serverBySlug(topic?.server);
  const url = topic?.url ?? `${repoUrl}/discussions/${number}`;
  dialogBody.innerHTML = `<article class="topic-detail">
    <header class="topic-detail-head">
      <p class="topic-detail-server">${server ? `${escapeHTML(server.emoji)} ${escapeHTML(server.name)}` : 'Topic'} · #${number}</p>
      <h2 id="topic-dialog-title">${escapeHTML(topic?.title ?? `Topic #${number}`)}</h2>
      ${topic ? `<p class="by">by ${topic.authorUrl ? `<a href="${escapeHTML(safeUrl(topic.authorUrl))}" target="_blank" rel="noopener">${escapeHTML(topic.author)}</a>` : escapeHTML(topic.author)} · started ${escapeHTML(timeAgo(topic.created))}</p>` : ''}
      <a class="button small" href="${escapeHTML(safeUrl(url))}" target="_blank" rel="noopener">Open on GitHub</a>
    </header>
    <div class="topic-thread"></div>
  </article>`;
  openDialog();
  mountGiscus(dialogBody.querySelector('.topic-thread'), { mapping: 'number', term: String(number) });
}

function openNewTopic() {
  if (!canCreate()) return;
  audio.play('confirm', 0.5);
  writeHash({ create: true });
  const choices = creatableServers();
  const preferred = choices.find((server) => server.slug === state.server) ?? choices[0];
  dialogBody.innerHTML = `<article class="topic-detail">
    <header class="topic-detail-head">
      <div class="dialog-heading" data-alphabet="New Topic" data-scale="0.55"></div>
    </header>
    <form class="new-topic-form">
      <label>
        <span>Server</span>
        <select name="server" required>${choices
          .map((server) => `<option value="${escapeHTML(server.slug)}"${server === preferred ? ' selected' : ''}>${escapeHTML(`${server.emoji} ${server.name}`.trim())}</option>`)
          .join('')}</select>
      </label>
      <label>
        <span>Title</span>
        <input name="title" type="text" maxlength="120" required placeholder="What do you want to talk about?" autocomplete="off">
      </label>
      <p class="new-topic-help">Next, write the first message below. The topic is created on GitHub when you post it.</p>
      <div class="new-topic-actions">
        <button class="button" type="submit">Continue</button>
        <a class="button small secondary" data-github-new href="#" target="_blank" rel="noopener">Start it on GitHub</a>
      </div>
    </form>
    <div class="topic-thread"></div>
  </article>`;
  mountAlphabet(dialogBody);
  const form = dialogBody.querySelector('.new-topic-form');
  const githubLink = dialogBody.querySelector('[data-github-new]');
  const updateLink = () => {
    const params = new URLSearchParams({ category: form.server.value });
    if (form.title.value.trim()) params.set('title', form.title.value.trim());
    githubLink.href = `${repoUrl}/discussions/new?${params}`;
  };
  form.addEventListener('input', updateLink);
  updateLink();
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = form.title.value.trim();
    const server = serverBySlug(form.server.value);
    if (!title || !server) return;
    audio.play('confirm', 0.5);
    form.hidden = true;
    const thread = dialogBody.querySelector('.topic-thread');
    thread.dataset.creating = 'true';
    const heading = document.createElement('p');
    heading.className = 'new-topic-title';
    heading.textContent = `${server.emoji} ${server.name} · ${title}`.trim();
    thread.before(heading);
    mountGiscus(thread, { mapping: 'specific', term: title, category: server });
  });
  openDialog();
  form.title.focus();
}

function closeDialog(sound = true) {
  if (!dialog.open) return;
  if (sound) audio.play('cancel', 0.5);
  dialog.close();
}

const backButton = createBackButton(() => {
  if (dialog.open) closeDialog(false);
  else navigate('./#menu');
});

function onGiscusMessage(event) {
  if (event.origin !== GISCUS_ORIGIN || typeof event.data !== 'object' || !event.data?.giscus) return;
  const loading = dialogBody.querySelector('.giscus-loading');
  loading?.remove();
  const discussion = event.data.giscus.discussion;
  const thread = dialogBody.querySelector('.topic-thread[data-creating]');
  if (!thread || !discussion?.number) return;
  delete thread.dataset.creating;
  writeHash({ topic: discussion.number });
  const note = document.createElement('p');
  note.className = 'new-topic-help';
  note.innerHTML = `Topic created! It shows up in the list in a few minutes. <a href="${escapeHTML(safeUrl(discussion.url ?? `${repoUrl}/discussions/${discussion.number}`))}" target="_blank" rel="noopener">Open on GitHub</a>`;
  thread.before(note);
}

async function loadIndex() {
  const response = await fetch(`${SERVERS.index}?t=${Math.floor(Date.now() / 60000)}`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(String(response.status));
  const data = await response.json();
  if (!Array.isArray(data.topics) || !Array.isArray(data.servers)) throw new Error('Bad index');
  return data;
}

function setupEvents() {
  sortSelect.value = state.sort;
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    state.shown = PAGE_SIZE;
    writeHash();
    renderTopics();
  });
  searchInput.value = state.query;
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    state.query = searchInput.value.trim();
    state.shown = PAGE_SIZE;
    writeHash();
    renderTopics();
  });
  serverList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-server]');
    if (button && !button.disabled) selectServer(button.dataset.server || null);
  });
  topicList.addEventListener('click', (event) => {
    const card = event.target.closest('[data-topic]');
    if (card) openTopic(Number(card.dataset.topic));
  });
  topicMore.addEventListener('click', () => {
    state.shown += PAGE_SIZE;
    renderTopics();
  });
  newTopicButton.addEventListener('click', openNewTopic);
  dialog.querySelector('.dialog-close').addEventListener('click', () => closeDialog());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog();
  });
  dialog.addEventListener('cancel', () => audio.play('cancel', 0.5));
  dialog.addEventListener('close', () => {
    writeHash();
    dialogBody.innerHTML = '';
    backButton.mountIn(document.body);
  });
  addEventListener('message', onGiscusMessage);
}

async function start() {
  const initial = readHash();
  state.server = initial.server;
  state.sort = initial.sort;
  state.query = initial.query;
  setupEvents();
  newTopicButton.disabled = true;
  try {
    state.index = await loadIndex();
  } catch {
    serverList.innerHTML = '';
    topicStatus.innerHTML = `Could not load the servers right now. <a href="${repoUrl}/discussions" target="_blank" rel="noopener">Open them on GitHub</a>.`;
    topicStatus.hidden = false;
    return;
  }
  if (!state.index.enabled || state.index.servers.length === 0) {
    serverList.innerHTML = '';
    topicStatus.textContent = 'The servers are not open yet. Come back soon!';
    topicStatus.hidden = false;
    return;
  }
  if (state.server && !serverBySlug(state.server)) state.server = null;
  renderServers();
  renderTopics();
  if (initial.topic !== null) openTopic(initial.topic);
  else if (initial.create) openNewTopic();
}

startSite();
setupPageLoading(start());
