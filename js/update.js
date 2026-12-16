import { mountAlphabet } from './alphabet.js';
import { loading } from './loading.js';

const VERSION_URL = 'version.json';
const CHECK_INTERVAL = 5 * 60 * 1000;
const MAINTENANCE_INTERVAL = 30 * 1000;
const MIN_SCREEN_TIME = 1500;
const SWITCH_TIMEOUT = 15000;

let current = null;
let busy = false;
let started = false;
let maintenanceTimer = 0;
let screenEl = null;

async function fetchVersion() {
  const response = await fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(String(response.status));
  const data = await response.json();
  return {
    version: String(data.version ?? ''),
    maintenance: data.maintenance === true,
    message: typeof data.message === 'string' ? data.message : ''
  };
}

function workerVersion(worker) {
  try {
    return new URL(worker.scriptURL).searchParams.get('v');
  } catch {
    return null;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildScreen() {
  if (screenEl) return screenEl;
  screenEl = document.createElement('div');
  screenEl.className = 'maintenance-screen';
  screenEl.setAttribute('role', 'alertdialog');
  screenEl.setAttribute('aria-modal', 'true');
  screenEl.setAttribute('aria-live', 'assertive');
  screenEl.innerHTML = `<div class="maintenance-box">
    <div class="maintenance-title"></div>
    <p class="maintenance-text"></p>
    <div class="maintenance-bar" aria-hidden="true"><span></span></div>
    <p class="maintenance-meta"></p>
    <button class="button maintenance-retry" type="button" hidden>Check again</button>
  </div>`;
  screenEl.querySelector('.maintenance-retry').addEventListener('click', () => check());
  document.body.append(screenEl);
  return screenEl;
}

function setTitle(text) {
  const holder = buildScreen().querySelector('.maintenance-title');
  if (holder.dataset.text === text) return;
  holder.dataset.text = text;
  holder.removeAttribute('data-alphabet-mounted');
  holder.textContent = '';
  const inner = document.createElement('div');
  inner.dataset.alphabet = text;
  inner.dataset.scale = '0.7';
  inner.setAttribute('aria-label', text);
  holder.append(inner);
  mountAlphabet(holder);
}

function showScreen(mode, text, meta) {
  const element = buildScreen();
  element.dataset.mode = mode;
  setTitle(mode === 'maintenance' ? 'Maintenance' : 'Updating');
  element.querySelector('.maintenance-text').textContent = text;
  element.querySelector('.maintenance-meta').textContent = meta;
  element.querySelector('.maintenance-retry').hidden = mode !== 'maintenance';
  document.documentElement.classList.add('in-maintenance');
  document.querySelector('dialog[open]')?.close();
  requestAnimationFrame(() => element.classList.add('visible'));
}

function hideScreen() {
  if (!screenEl) return;
  screenEl.classList.remove('visible');
  document.documentElement.classList.remove('in-maintenance');
}

function waitForController(previous) {
  return new Promise((resolve) => {
    const done = () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      clearTimeout(timer);
      resolve();
    };
    const onChange = () => {
      if (navigator.serviceWorker.controller !== previous) done();
    };
    const timer = setTimeout(done, SWITCH_TIMEOUT);
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
  });
}

async function registerWorker(version) {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(`sw.js?v=${encodeURIComponent(version)}`);
  } catch {
    return null;
  }
}

function alreadyTried(version) {
  try {
    const key = `multislice-update-${version}`;
    if (sessionStorage.getItem(key)) return true;
    sessionStorage.setItem(key, '1');
  } catch {}
  return false;
}

async function applyUpdate(version) {
  if (busy) return;
  if (alreadyTried(version)) {
    current = version;
    registerWorker(version);
    return;
  }
  busy = true;
  document.querySelector('dialog[open]')?.close();
  hideScreen();
  document.documentElement.classList.add('in-maintenance');
  await loading.show({ style: 'funkay', caption: `${updateCaption()} ${version}` });
  const started = performance.now();
  const controller = 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;
  if (controller && workerVersion(controller) !== version) {
    const switching = waitForController(controller);
    const registration = await registerWorker(version);
    loading.setProgress(0.35);
    if (registration) {
      registration.update().catch(() => {});
      await switching;
    }
  } else {
    await registerWorker(version);
  }
  loading.setProgress(0.9);
  await wait(Math.max(0, MIN_SCREEN_TIME - (performance.now() - started)));
  loading.setProgress(1);
  await Promise.race([loading.waitFilled(), wait(1500)]);
  location.reload();
}

function updateCaption() {
  const lang = (document.documentElement.lang || navigator.language || 'en').toLowerCase();
  return lang.startsWith('pt') ? 'Atualizando o site para a versão' : 'Updating the site to version';
}

function enterMaintenance(info) {
  showScreen(
    'maintenance',
    info.message || 'The site is getting an update. It will be back in a moment.',
    'Checking again every 30 seconds'
  );
  clearTimeout(maintenanceTimer);
  maintenanceTimer = setTimeout(() => check(), MAINTENANCE_INTERVAL);
}

async function check() {
  if (busy) return;
  let info;
  try {
    info = await fetchVersion();
  } catch {
    if (screenEl?.dataset.mode === 'maintenance') {
      clearTimeout(maintenanceTimer);
      maintenanceTimer = setTimeout(() => check(), MAINTENANCE_INTERVAL);
    }
    return;
  }

  if (info.maintenance) {
    if (current === null) current = info.version;
    enterMaintenance(info);
    return;
  }

  if (screenEl?.dataset.mode === 'maintenance') {
    clearTimeout(maintenanceTimer);
    if (info.version !== current) {
      applyUpdate(info.version);
    } else {
      hideScreen();
      screenEl.dataset.mode = '';
    }
    return;
  }

  if (current === null) {
    current = info.version;
    const controller = 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;
    if (controller && workerVersion(controller) !== info.version) applyUpdate(info.version);
    else registerWorker(info.version);
    return;
  }

  if (info.version !== current) applyUpdate(info.version);
}

export function setupUpdates() {
  if (started) return;
  started = true;
  check();
  setInterval(() => check(), CHECK_INTERVAL);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  addEventListener('online', () => check());
}
