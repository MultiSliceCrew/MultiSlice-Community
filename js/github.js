import { GITHUB } from './config.js';
import { escapeHTML, safeUrl, timeAgo } from './util.js';
import { observeReveal } from './site.js';

const API = 'https://api.github.com';
const CACHE_KEY = 'multislice.github.commits';

let loaded = false;
let loading = null;
let commits = [];
let filter = 'all';

function readCache() {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    if (data && Date.now() - data.time < GITHUB.cacheMinutes * 60000 && Array.isArray(data.commits)) return data;
  } catch {}
  return null;
}

function writeCache(list) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), commits: list }));
  } catch {}
}

function staleCache() {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    return Array.isArray(data?.commits) ? data : null;
  } catch {
    return null;
  }
}

async function request(path) {
  const response = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
  if (response.status === 403 || response.status === 429) {
    const reset = Number(response.headers.get('x-ratelimit-reset'));
    const error = new Error('rate');
    error.reset = reset ? reset * 1000 : 0;
    throw error;
  }
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

async function fetchCommits() {
  const repos = await request(`/orgs/${encodeURIComponent(GITHUB.org)}/repos?sort=pushed&direction=desc&per_page=${GITHUB.repos}&type=public`);
  const results = await Promise.allSettled(
    repos
      .filter((repo) => !repo.archived && repo.size > 0)
      .map(async (repo) => {
        const branch = GITHUB.branches[repo.name] ?? repo.default_branch;
        const list = await request(`/repos/${GITHUB.org}/${encodeURIComponent(repo.name)}/commits?sha=${encodeURIComponent(branch)}&per_page=${GITHUB.perRepo}`);
        return list.map((item) => ({
          repo: repo.name,
          branch,
          sha: item.sha,
          url: item.html_url,
          message: item.commit?.message ?? '',
          date: item.commit?.committer?.date ?? item.commit?.author?.date ?? '',
          author: item.author?.login ?? item.commit?.author?.name ?? 'unknown',
          authorUrl: item.author?.html_url ?? '',
          avatar: item.author?.avatar_url ?? ''
        }));
      })
  );
  const rate = results.find((result) => result.status === 'rejected' && result.reason?.message === 'rate');
  const list = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  if (list.length === 0 && rate) throw rate.reason;
  list.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  return list.slice(0, GITHUB.limit);
}

function commitHTML(commit) {
  const [title, ...rest] = commit.message.split('\n');
  const body = rest.join('\n').trim();
  const seconds = Date.parse(commit.date) / 1000;
  const avatar = safeUrl(commit.avatar);
  const url = safeUrl(commit.url);
  const authorUrl = safeUrl(commit.authorUrl);
  return `
    <li class="commit reveal" data-repo="${escapeHTML(commit.repo)}">
      ${avatar ? `<img class="commit-avatar" src="${escapeHTML(avatar)}&s=80" alt="" width="40" height="40" loading="lazy">` : '<span class="commit-avatar"></span>'}
      <div class="commit-main">
        <a class="commit-title" href="${escapeHTML(url)}" target="_blank" rel="noopener">${escapeHTML(title)}</a>
        ${body ? `<p class="commit-body">${escapeHTML(body.length > 220 ? body.slice(0, 220) + '…' : body)}</p>` : ''}
        <p class="commit-meta">
          ${authorUrl ? `<a href="${escapeHTML(authorUrl)}" target="_blank" rel="noopener">${escapeHTML(commit.author)}</a>` : escapeHTML(commit.author)}
          <span class="sep">·</span><button class="commit-repo" type="button" data-filter="${escapeHTML(commit.repo)}">${escapeHTML(commit.repo)}</button>
          <span class="commit-branch">${escapeHTML(commit.branch)}</span>
          <span class="sep">·</span><time datetime="${escapeHTML(commit.date)}" title="${escapeHTML(new Date(commit.date).toLocaleString())}">${escapeHTML(timeAgo(seconds))}</time>
        </p>
      </div>
      <a class="commit-sha" href="${escapeHTML(url)}" target="_blank" rel="noopener">${escapeHTML(commit.sha.slice(0, 7))}</a>
    </li>`;
}

function render(root) {
  const list = root.querySelector('#commit-list');
  const select = root.querySelector('#commit-filter');
  const repos = [...new Set(commits.map((commit) => commit.repo))].sort((a, b) => a.localeCompare(b));
  select.innerHTML = `<option value="all">All repositories (${commits.length})</option>` +
    repos.map((repo) => `<option value="${escapeHTML(repo)}">${escapeHTML(repo)} (${commits.filter((c) => c.repo === repo).length})</option>`).join('');
  if (filter !== 'all' && !repos.includes(filter)) filter = 'all';
  select.value = filter;
  const shown = filter === 'all' ? commits : commits.filter((commit) => commit.repo === filter);
  list.innerHTML = shown.map(commitHTML).join('');
  observeReveal(list);
}

function setStatus(root, text, retry = false) {
  const status = root.querySelector('#commit-status');
  status.hidden = !text;
  status.innerHTML = text ? escapeHTML(text) + (retry ? ' <button class="button small" type="button" data-commit-retry>Try again</button>' : '') : '';
}

async function load(root, force = false) {
  if (loading) return loading;
  const cached = force ? null : readCache();
  if (cached) {
    commits = cached.commits;
    render(root);
    setStatus(root, '');
    loaded = true;
    return;
  }
  root.classList.add('loading');
  setStatus(root, 'Loading the latest commits…');
  loading = fetchCommits()
    .then((list) => {
      commits = list;
      writeCache(list);
      render(root);
      setStatus(root, list.length ? '' : 'No commits found.');
      loaded = true;
    })
    .catch((error) => {
      const stale = staleCache();
      if (stale) {
        commits = stale.commits;
        render(root);
      }
      if (error.message === 'rate') {
        const later = error.reset ? timeAgo(error.reset / 1000) : '';
        const when = later && later !== 'just now' ? ` Try again ${later}.` : '';
        setStatus(root, `GitHub is limiting requests right now.${stale ? ' Showing saved commits.' : ''}${when}`, true);
      } else {
        setStatus(root, stale ? 'Could not reach GitHub. Showing saved commits.' : 'Could not reach GitHub.', true);
      }
    })
    .finally(() => {
      loading = null;
      root.classList.remove('loading');
    });
  return loading;
}

export function setupGitHub() {
  const root = document.getElementById('github');
  if (!root) return { show() {} };
  const link = root.querySelector('[data-commit-org]');
  if (link) link.href = `https://github.com/${GITHUB.org}`;
  root.querySelector('#commit-filter').addEventListener('change', (event) => {
    filter = event.target.value;
    render(root);
  });
  root.addEventListener('click', (event) => {
    const repo = event.target.closest('[data-filter]');
    if (repo) {
      filter = filter === repo.dataset.filter ? 'all' : repo.dataset.filter;
      render(root);
      root.querySelector('.commit-toolbar').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (event.target.closest('[data-commit-retry]')) load(root, true);
    if (event.target.closest('[data-commit-refresh]')) load(root, true);
  });
  return {
    show() {
      return loaded ? null : load(root);
    }
  };
}
