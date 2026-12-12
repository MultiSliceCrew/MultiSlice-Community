import { COMMUNITY } from './config.js';
import { onUserChange, token as discordToken } from './discord.js';

const VISITOR_KEY = 'multislice-visitor';
const SESSION_KEY = 'multislice-community';
const PING_MS = 30000;

const statsListeners = new Set();
const sessionListeners = new Set();
let stats = null;
let session = readSession();
let pingTimer = 0;
let loggingIn = null;
let lastError = '';

function base() {
  return (COMMUNITY.server || '').replace(/\/+$/, '');
}

export function configured() {
  return base().length > 0;
}

function visitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      id = 'v' + [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return 'v' + Math.random().toString(16).slice(2).padEnd(16, '0');
  }
}

function readSession() {
  try {
    const data = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
    return data?.session && data.expires > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function writeSession(value) {
  session = value;
  try {
    if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
  for (const listener of sessionListeners) listener(me());
}

export class CommunityError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function call(method, route, body, auth = true) {
  if (!configured()) throw new CommunityError('not_configured', 'The community server is not set up yet.');
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth && session?.session) headers.Authorization = `Bearer ${session.session}`;
  let response;
  try {
    response = await fetch(`${base()}/community/${route}`, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  } catch {
    throw new CommunityError('offline', 'Could not reach the community server.');
  }
  let data = {};
  try {
    data = await response.json();
  } catch {}
  if (response.status === 401 && auth && session) writeSession(null);
  if (!response.ok) throw new CommunityError(data.error || 'error', data.message || `The server answered ${response.status}.`);
  return data;
}

export function me() {
  return session?.me ?? null;
}

export function error() {
  return lastError;
}

export function currentStats() {
  return stats;
}

export function onStats(listener) {
  statsListeners.add(listener);
  if (stats) listener(stats);
  return () => statsListeners.delete(listener);
}

export function onSession(listener) {
  sessionListeners.add(listener);
  listener(me());
  return () => sessionListeners.delete(listener);
}

export async function ping() {
  if (!configured() || document.visibilityState !== 'visible') return stats;
  try {
    stats = await call('POST', 'ping', { visitor: visitorId() });
    lastError = '';
  } catch (exception) {
    lastError = exception.message;
    stats = null;
  }
  for (const listener of statsListeners) listener(stats);
  return stats;
}

async function login(discord) {
  if (!configured() || !discord) return;
  if (loggingIn) return loggingIn;
  loggingIn = (async () => {
    try {
      const data = await call('POST', 'login', { token: discord }, false);
      writeSession({ session: data.session, expires: data.expires, me: data.me });
      lastError = '';
      ping();
    } catch (exception) {
      lastError = exception.message;
      for (const listener of sessionListeners) listener(me());
    } finally {
      loggingIn = null;
    }
  })();
  return loggingIn;
}

export async function logout() {
  if (!session) return;
  try {
    await call('POST', 'logout', {});
  } catch {}
  writeSession(null);
  ping();
}

export async function friends() {
  const data = await call('GET', 'friends');
  if (data.me && session) writeSession({ ...session, me: data.me });
  return data;
}

export function addFriend(value) {
  const text = String(value || '').trim();
  const looksLikeCode = /^ms[-\s]?[a-z0-9]{4}[-\s]?[a-z0-9]{4}$/i.test(text) || /^[a-z0-9]{4}-[a-z0-9]{4}$/i.test(text);
  return call('POST', 'friends/request', looksLikeCode ? { code: text } : { username: text });
}

export function friendAction(action, id) {
  return call('POST', `friends/${action}`, { id });
}

export function startCommunity() {
  if (!configured()) return;
  ping();
  clearInterval(pingTimer);
  pingTimer = setInterval(ping, PING_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ping();
  });
  onUserChange(() => {
    const discord = discordToken();
    if (discord && !session) login(discord);
    else if (!discord && session) logout();
  });
}
