import { DISCORD } from './config.js';

const STORAGE_KEY = 'multislice-discord';
const STATE_KEY = 'multislice-discord-state';
const RETURN_KEY = 'multislice-discord-return';
const API = 'https://discord.com/api/v10';
const CDN = 'https://cdn.discordapp.com';

const listeners = new Set();
let session = readSession();
let lastError = '';

function readSession() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!data?.token || !data.expires || data.expires <= Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function writeSession(value) {
  session = value;
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {}
  for (const listener of listeners) listener(user());
}

function randomState() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function redirectUri() {
  return DISCORD.redirectUri || location.origin + location.pathname;
}

export function configured() {
  return Boolean(DISCORD.clientId);
}

export function token() {
  return session?.token ?? null;
}

export function user() {
  return session?.user ?? null;
}

export function error() {
  return lastError;
}

export function onUserChange(listener) {
  listeners.add(listener);
  listener(user());
  return () => listeners.delete(listener);
}

export function login(returnTo = 'menu') {
  if (!configured()) return;
  const state = randomState();
  try {
    sessionStorage.setItem(STATE_KEY, state);
    sessionStorage.setItem(RETURN_KEY, returnTo);
  } catch {}
  const params = new URLSearchParams({
    client_id: DISCORD.clientId,
    response_type: 'token',
    redirect_uri: redirectUri(),
    scope: DISCORD.scopes.join(' '),
    state,
    prompt: 'consent'
  });
  location.assign(`https://discord.com/oauth2/authorize?${params}`);
}

export async function logout() {
  const token = session?.token;
  writeSession(null);
  if (!token) return;
  try {
    await fetch(`${API}/oauth2/token/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token, token_type_hint: 'access_token', client_id: DISCORD.clientId })
    });
  } catch {}
}

async function fetchUser(token) {
  const response = await fetch(`${API}/users/@me`, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) throw new Error('expired');
  if (!response.ok) throw new Error(`Discord answered ${response.status}`);
  const data = await response.json();
  return {
    id: String(data.id),
    username: String(data.username ?? ''),
    globalName: data.global_name ? String(data.global_name) : '',
    avatar: data.avatar ? String(data.avatar) : '',
    banner: data.banner ? String(data.banner) : '',
    bannerColor: typeof data.banner_color === 'string' ? data.banner_color : '',
    accentColor: Number.isInteger(data.accent_color) ? data.accent_color : null,
    decoration: data.avatar_decoration_data?.asset ? String(data.avatar_decoration_data.asset) : '',
    premium: Number(data.premium_type ?? 0)
  };
}

export async function refresh() {
  if (!session?.token) return user();
  try {
    const profile = await fetchUser(session.token);
    writeSession({ ...session, user: profile });
  } catch (exception) {
    if (exception.message === 'expired') writeSession(null);
  }
  return user();
}

/**
 * Reads the token Discord sends back in the address, before anything else uses the hash.
 * Returns the screen to open after the login, or null when this page load is not a login.
 */
export function captureRedirect() {
  const hash = location.hash.slice(1);
  if (!hash.includes('access_token=') && !hash.includes('error=')) return null;
  const params = new URLSearchParams(hash);
  let expected = null;
  let returnTo = 'menu';
  try {
    expected = sessionStorage.getItem(STATE_KEY);
    returnTo = sessionStorage.getItem(RETURN_KEY) || 'menu';
    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(RETURN_KEY);
  } catch {}
  history.replaceState(null, '', `${location.pathname}${location.search}#${returnTo}`);

  if (params.has('error')) {
    lastError = params.get('error') === 'access_denied' ? 'Login was canceled.' : 'Discord could not log you in.';
    return returnTo;
  }
  if (!expected || params.get('state') !== expected) {
    lastError = 'The login link was not started here, so it was ignored.';
    return returnTo;
  }

  const token = params.get('access_token');
  const seconds = Number(params.get('expires_in') ?? 604800);
  writeSession({ token, expires: Date.now() + Math.max(60, seconds - 60) * 1000, user: null });
  refresh().then((profile) => {
    if (!profile) {
      lastError = 'Could not read your Discord profile.';
      for (const listener of listeners) listener(user());
    }
  });
  return returnTo;
}

export function displayName(profile) {
  return profile?.globalName || profile?.username || '';
}

export function avatarUrl(profile, size = 128) {
  if (!profile) return '';
  if (profile.avatar) {
    const animated = profile.avatar.startsWith('a_');
    return `${CDN}/avatars/${profile.id}/${profile.avatar}.${animated ? 'gif' : 'png'}?size=${size}`;
  }
  let index = 0;
  try {
    index = Number((BigInt(profile.id) >> 22n) % 6n);
  } catch {}
  return `${CDN}/embed/avatars/${index}.png`;
}

export function bannerUrl(profile, size = 600) {
  if (!profile?.banner) return '';
  const animated = profile.banner.startsWith('a_');
  return `${CDN}/banners/${profile.id}/${profile.banner}.${animated ? 'gif' : 'png'}?size=${size}`;
}

export function decorationUrl(profile) {
  return profile?.decoration ? `${CDN}/avatar-decoration-presets/${profile.decoration}.png?size=160&passthrough=true` : '';
}

export function bannerColor(profile) {
  if (profile?.bannerColor) return profile.bannerColor;
  if (Number.isInteger(profile?.accentColor)) return `#${profile.accentColor.toString(16).padStart(6, '0')}`;
  return '#5865f2';
}
