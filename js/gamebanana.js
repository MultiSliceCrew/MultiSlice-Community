const API = 'https://gamebanana.com/apiv11';
export const GAME_ID = 8694;
export const GAME_URL = `https://gamebanana.com/games/${GAME_ID}`;
const HIDDEN_CATEGORY = /don'?t upload|legacy/i;
export const INSTALL_SCHEME = 'multislice';
export const PSYCH_ONLINE_SKINS = 43788;
export const SHORTCUTS = [{ id: PSYCH_ONLINE_SKINS, name: 'Psych Online Skins', count: 0, icon: '', shortcut: true }];
const INSTALLABLE_CATEGORIES = new Set([43771, 29202, PSYCH_ONLINE_SKINS]);
const NOT_INSTALLABLE_CATEGORIES = new Set([3827, 3828]);

export function installLink(modId, fileId) {
  return `${INSTALL_SCHEME}:https://gamebanana.com/mmdl/${fileId},Mod,${modId}`;
}

export function canInstall(categoryIds) {
  const ids = categoryIds.filter((id) => typeof id === 'number' && id > 0);
  if (ids.some((id) => NOT_INSTALLABLE_CATEGORIES.has(id))) return false;
  if (ids.length === 0) return true;
  return ids.some((id) => INSTALLABLE_CATEGORIES.has(id));
}

const ARCHIVE = /\.(zip|7z|rar|tar|tar\.gz|tgz)$/i;
const FRESH_TIME = 10 * 60 * 1000;
const STALE_TIME = 24 * 60 * 60 * 1000;
const TIMEOUT = 9000;
const STORE_PREFIX = 'gb:';
const STORE_LIMIT = 60;
const memory = new Map();
const pending = new Map();

export const SORTS = {
  popular: { label: 'Popular', feed: 'popular', index: 'Generic_MostLiked' },
  newest: { label: 'Newest', feed: 'default', index: 'Generic_Newest' },
  updated: { label: 'Updated', feed: 'updated', index: 'Generic_LatestModified' },
  viewed: { label: 'Most viewed', feed: 'popular', index: 'Generic_MostViewed' }
};

function readStore(key) {
  try {
    const entry = JSON.parse(localStorage.getItem(STORE_PREFIX + key) ?? 'null');
    if (entry && Date.now() - entry.time < STALE_TIME) return entry;
  } catch {}
  return null;
}

function trimStore() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(STORE_PREFIX)) keys.push(key);
    }
    if (keys.length <= STORE_LIMIT) return;
    const dated = keys.map((key) => {
      try {
        return { key, time: JSON.parse(localStorage.getItem(key)).time ?? 0 };
      } catch {
        return { key, time: 0 };
      }
    });
    dated.sort((a, b) => a.time - b.time);
    for (const { key } of dated.slice(0, dated.length - STORE_LIMIT)) localStorage.removeItem(key);
  } catch {}
}

function writeStore(key, entry) {
  try {
    localStorage.setItem(STORE_PREFIX + key, JSON.stringify(entry));
  } catch {
    trimStore();
  }
}

function buildUrl(path, params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.append(key, String(value));
  }
  return `${API}/${path}${query.size > 0 ? `?${query}` : ''}`;
}

async function download(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    if (!response.ok) throw new Error(`GameBanana answered ${response.status}`);
    const data = await response.json();
    if (data && data._sErrorCode) throw new Error(data._sMsg ?? 'GameBanana error');
    const entry = { time: Date.now(), data };
    memory.set(url, entry);
    writeStore(url, entry);
    trimStore();
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function fetchOnce(url) {
  let promise = pending.get(url);
  if (!promise) {
    promise = download(url).finally(() => pending.delete(url));
    pending.set(url, promise);
  }
  return promise;
}

async function request(path, params = {}) {
  const url = buildUrl(path, params);
  let entry = memory.get(url);
  if (!entry) {
    entry = readStore(url);
    if (entry) memory.set(url, entry);
  }
  if (entry && Date.now() - entry.time < FRESH_TIME) return entry.data;
  if (entry) {
    fetchOnce(url).catch(() => {});
    return entry.data;
  }
  return fetchOnce(url);
}

export function prefetch(path, params = {}) {
  request(path, params).catch(() => {});
}

function imageUrl(media, size = 530) {
  const image = media?._aImages?.[0];
  if (!image) return '';
  const file = (size >= 530 && image._sFile530) || (size >= 220 && image._sFile220) || image._sFile100 || image._sFile;
  return `${image._sBaseUrl}/${file}`;
}

function categoryId(url) {
  const match = /cats\/(\d+)/.exec(url ?? '');
  return match ? Number(match[1]) : null;
}

export function normalizeMod(record) {
  return {
    id: record._idRow,
    name: record._sName ?? 'Untitled',
    url: record._sProfileUrl ?? `https://gamebanana.com/mods/${record._idRow}`,
    image: imageUrl(record._aPreviewMedia),
    thumbnail: imageUrl(record._aPreviewMedia, 220),
    author: record._aSubmitter?._sName ?? 'Unknown',
    authorUrl: record._aSubmitter?._sProfileUrl ?? '',
    authorAvatar: record._aSubmitter?._sAvatarUrl ?? '',
    category: record._aSubCategory?._sName ?? record._aRootCategory?._sName ?? '',
    categoryIcon: record._aSubCategory?._sIconUrl || record._aRootCategory?._sIconUrl || '',
    rootCategoryId: categoryId(record._aRootCategory?._sProfileUrl),
    subCategoryId: categoryId(record._aSubCategory?._sProfileUrl),
    likes: record._nLikeCount ?? 0,
    views: record._nViewCount ?? 0,
    posts: record._nPostCount ?? 0,
    version: record._sVersion ?? '',
    tags: (record._aTags ?? []).map((tag) => (typeof tag === 'string' ? tag : tag?._sValue ?? '')).filter(Boolean),
    added: record._tsDateAdded ?? 0,
    updated: record._tsDateUpdated ?? record._tsDateModified ?? 0,
    gameId: record._aGame?._idRow ?? GAME_ID,
    obsolete: Boolean(record._bIsObsolete)
  };
}

function normalizeList(data, perPage) {
  const records = (data?._aRecords ?? []).filter((record) => !record._sModelName || record._sModelName === 'Mod');
  const mods = records.map(normalizeMod).filter((mod) => mod.gameId === GAME_ID);
  const total = data?._aMetadata?._nRecordCount ?? mods.length;
  return { mods, total, complete: Boolean(data?._aMetadata?._bIsComplete) || records.length < perPage };
}

export async function getCategories() {
  const data = await request(`Game/${GAME_ID}/ProfilePage`);
  return (data._aModRootCategories ?? [])
    .filter((category) => !HIDDEN_CATEGORY.test(category._sName ?? ''))
    .map((category) => ({
      id: category._idRow,
      name: category._sName,
      count: category._nItemCount ?? 0,
      icon: category._sIconUrl ?? ''
    }));
}

export async function getSubcategories(id) {
  try {
    const data = await request('Mod/Categories', { _idCategoryRow: id, _sSort: 'a_to_z', _bShowEmpty: 'false' });
    return (Array.isArray(data) ? data : [])
      .filter((category) => !HIDDEN_CATEGORY.test(category._sName ?? ''))
      .map((category) => ({
        id: category._idRow,
        name: category._sName,
        count: category._nItemCount ?? 0,
        icon: category._sIconUrl ?? ''
      }));
  } catch {
    return [];
  }
}

export async function listMods({ category = null, sort = 'popular', page = 1, perPage = 15 } = {}) {
  const order = SORTS[sort] ?? SORTS.popular;
  if (category === null) {
    const feed = (sorting) => request(`Game/${GAME_ID}/Subfeed`, { _nPage: page, _sSort: sorting, _csvModelInclusions: 'Mod' });
    const data = await feed(order.feed).catch(() => feed('default'));
    return normalizeList(data, 15);
  }
  const index = (sorting) =>
    request('Mod/Index', {
      _nPage: page,
      _nPerpage: perPage,
      '_aFilters[Generic_Category]': category,
      _sSort: sorting
    });
  const data = await index(order.index).catch(() => index(undefined));
  return normalizeList(data, perPage);
}

export async function searchMods(text, page = 1) {
  const data = await request('Util/Search/Results', {
    _sModelName: 'Mod',
    _sOrder: 'best_match',
    _idGameRow: GAME_ID,
    _sSearchString: text,
    _nPage: page
  });
  return normalizeList(data, 15);
}

export async function getMod(id) {
  const data = await request(`Mod/${id}/ProfilePage`);
  const mod = normalizeMod(data);
  mod.text = data._sText ?? '';
  mod.description = data._sDescription ?? '';
  mod.images = (data._aPreviewMedia?._aImages ?? []).map((image) => ({
    url: `${image._sBaseUrl}/${image._sFile}`,
    thumbnail: `${image._sBaseUrl}/${image._sFile220 ?? image._sFile100 ?? image._sFile}`,
    caption: image._sCaption ?? ''
  }));
  mod.categoryId = data._aCategory?._idRow ?? 0;
  mod.superCategory = data._aSuperCategory?._sName ?? '';
  mod.category = data._aCategory?._sName ?? mod.category;
  mod.installable = canInstall([data._aCategory?._idRow, data._aSuperCategory?._idRow, mod.rootCategoryId, categoryId(data._aCategory?._sProfileUrl)]);
  mod.files = (data._aFiles ?? []).map((file) => ({
    id: file._idRow,
    archive: ARCHIVE.test(file._sFile ?? ''),
    name: file._sFile,
    size: file._nFilesize ?? 0,
    downloads: file._nDownloadCount ?? 0,
    url: file._sDownloadUrl,
    description: file._sDescription ?? ''
  }));
  mod.credits = (data._aCredits ?? []).map((group) => ({
    title: group._sGroupName ?? '',
    people: (group._aAuthors ?? []).map((author) => ({ name: author._sName ?? '', role: author._sRole ?? '' }))
  }));
  mod.downloads = data._nDownloadCount ?? mod.files.reduce((sum, file) => sum + file.downloads, 0);
  return mod;
}

export function prefetchMod(id) {
  if (id) prefetch(`Mod/${id}/ProfilePage`);
}

export function prefetchMods(options = {}) {
  listMods(options).catch(() => {});
}
