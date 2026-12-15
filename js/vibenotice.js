import { mountAlphabet } from './alphabet.js';
import { t } from './i18n.js';

const KEY = 'ms-vibe-notice';
const REVISION = '1';

function seen() {
  try {
    return localStorage.getItem(KEY) === REVISION;
  } catch {
    return false;
  }
}

function remember() {
  try {
    localStorage.setItem(KEY, REVISION);
  } catch {}
}

function fill(dialog) {
  const title = dialog.querySelector('.vibe-notice-title');
  title.textContent = '';
  const inner = document.createElement('div');
  inner.dataset.alphabet = t('notice.title');
  inner.dataset.scale = '0.75';
  inner.setAttribute('aria-label', t('notice.title'));
  title.append(inner);
  mountAlphabet(title);
  dialog.querySelector('.vibe-notice-text').textContent = t('notice.text');
  dialog.querySelector('.vibe-notice-more').textContent = t('notice.more');
  dialog.querySelector('.vibe-notice-enter').textContent = t('notice.enter');
}

export function showVibeNotice() {
  if (seen() || document.querySelector('.vibe-notice')) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'vibe-notice';
  dialog.setAttribute('aria-labelledby', 'vibe-notice-text');
  dialog.innerHTML = `<div class="vibe-notice-badge" aria-hidden="true">AI</div>
    <div class="vibe-notice-title"></div>
    <p class="vibe-notice-text" id="vibe-notice-text"></p>
    <p class="vibe-notice-more"></p>
    <button class="button vibe-notice-enter" type="button"></button>`;
  fill(dialog);

  const button = dialog.querySelector('.vibe-notice-enter');
  const block = (event) => {
    if (!dialog.open) return;
    event.stopImmediatePropagation();
    if (event.type !== 'keydown') return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) button.click();
    } else if (event.key !== 'Tab') {
      event.preventDefault();
    }
  };
  window.addEventListener('keydown', block, true);
  window.addEventListener('keyup', block, true);

  dialog.addEventListener('cancel', (event) => event.preventDefault());
  button.addEventListener('click', () => {
    if (dialog.classList.contains('leaving')) return;
    remember();
    window.removeEventListener('keydown', block, true);
    window.removeEventListener('keyup', block, true);
    dialog.classList.add('leaving');
    setTimeout(() => {
      dialog.close();
      dialog.remove();
    }, 200);
  });

  document.body.append(dialog);
  dialog.showModal();
  button.focus();
}
