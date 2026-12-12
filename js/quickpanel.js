import { audio } from './audio.js';
import { asset } from './config.js';
import { avatarUrl, bannerColor, bannerUrl, configured, decorationUrl, displayName, error, login, logout, onUserChange } from './discord.js';
import { escapeHTML, safeUrl } from './util.js';

const SHEET = { url: 'ui/quick-panel/pullTab/spritemap1.png', width: 528, height: 952 };
const SPRITES = {
  outline: { x: 2, y: 567, w: 176, h: 174 },
  blob: { x: 346, y: 619, w: 169, h: 167 },
  arrow: { x: 478, y: 2, w: 42, h: 84 }
};

const DISCORD_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 13c4-3 8-4 10-4l1 2c-3 1-6 2-8 4 7-4 15-4 22 0-2-2-5-3-8-4l1-2c2 0 6 1 10 4 4 6 6 13 6 21-3 3-7 5-11 5l-2-4c2-1 4-2 5-3-8 4-18 4-26 0 1 1 3 2 5 3l-2 4c-4 0-8-2-11-5 0-8 2-15 6-21z" fill="currentColor"/><circle cx="18" cy="27" r="3.4" fill="#000"/><circle cx="30" cy="27" r="3.4" fill="#000"/></svg>`;
const LOGOUT_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M20 8h16a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H20v-6h14V14H20z" fill="currentColor"/><path d="M8 24l10-9v6h12v6H18v6z" fill="currentColor"/></svg>`;

function sprite(name, scale) {
  const s = SPRITES[name];
  return `width:${s.w * scale}px;height:${s.h * scale}px;background-image:url("${asset(SHEET.url)}");background-size:${SHEET.width * scale}px ${SHEET.height * scale}px;background-position:${-s.x * scale}px ${-s.y * scale}px;`;
}

export function setupQuickPanel({ isActive = () => true } = {}) {
  const host = document.getElementById('menu');
  if (!host) return { isOpen: () => false, close: () => {} };

  const root = document.createElement('div');
  root.className = 'quick-panel';
  root.innerHTML = `
    <button class="qp-tab" type="button" aria-expanded="false" aria-controls="qp-panel" aria-label="Open the quick panel">
      <span class="qp-sprite qp-outline" style='${sprite('outline', 0.5)}'></span>
      <span class="qp-sprite qp-blob" style='${sprite('blob', 0.5)}'></span>
      <span class="qp-sprite qp-arrow" style='${sprite('arrow', 0.5)}'></span>
    </button>
    <aside id="qp-panel" class="qp-panel" aria-label="Quick panel" aria-hidden="true">
      <svg class="qp-edge" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">
        <path d="M24 0 C10 120 30 200 16 320 C6 420 28 520 14 640 C4 760 26 860 12 1000 L100 1000 L100 0 Z" fill="#000" stroke="#fff" stroke-width="5" vector-effect="non-scaling-stroke"/>
      </svg>
      <div class="qp-content">
        <div class="qp-profile" hidden></div>
        <div class="qp-buttons" role="menu"></div>
        <p class="qp-status" role="status"></p>
      </div>
    </aside>`;
  host.append(root);

  const tab = root.querySelector('.qp-tab');
  const panel = root.querySelector('.qp-panel');
  const profileBox = root.querySelector('.qp-profile');
  const buttons = root.querySelector('.qp-buttons');
  const status = root.querySelector('.qp-status');
  let open = false;
  let selected = 0;

  const setOpen = (value, sound = true) => {
    if (open === value) return;
    open = value;
    root.classList.toggle('open', open);
    document.body.classList.toggle('panel-open', open);
    tab.setAttribute('aria-expanded', String(open));
    tab.setAttribute('aria-label', open ? 'Close the quick panel' : 'Open the quick panel');
    panel.setAttribute('aria-hidden', String(!open));
    panel.toggleAttribute('inert', !open);
    if (sound) {
      audio.unlock();
      audio.play(open ? 'scroll' : 'cancel', 0.5);
    }
    if (open) select(selected, false);
  };

  const items = () => [...buttons.querySelectorAll('.qp-button')];

  const select = (index, sound = true) => {
    const list = items();
    if (list.length === 0) return;
    selected = (index + list.length) % list.length;
    list.forEach((item, i) => item.classList.toggle('selected', i === selected));
    if (sound) audio.play('scroll', 0.4);
  };

  const render = (profile) => {
    const message = error();
    status.textContent = message;
    status.hidden = !message;

    if (profile) {
      const banner = safeUrl(bannerUrl(profile));
      const decoration = safeUrl(decorationUrl(profile));
      profileBox.hidden = false;
      profileBox.innerHTML = `
        <div class="qp-banner" style="background-color:${escapeHTML(bannerColor(profile))}${banner ? `;background-image:url('${escapeHTML(banner)}')` : ''}"></div>
        <div class="qp-avatar-wrap">
          <img class="qp-avatar" src="${escapeHTML(safeUrl(avatarUrl(profile)))}" alt="" width="88" height="88">
          ${decoration ? `<img class="qp-decoration" src="${escapeHTML(decoration)}" alt="" width="106" height="106">` : ''}
        </div>
        <p class="qp-name">${escapeHTML(displayName(profile))}</p>
        <p class="qp-handle">@${escapeHTML(profile.username)}</p>`;
      buttons.innerHTML = `<button class="qp-button" type="button" role="menuitem" data-action="logout">${LOGOUT_ICON}<span>Log Out</span></button>`;
      tab.classList.add('logged-in');
      tab.style.setProperty('--qp-avatar', `url("${safeUrl(avatarUrl(profile, 64))}")`);
    } else {
      profileBox.hidden = true;
      profileBox.innerHTML = '';
      buttons.innerHTML = `<button class="qp-button" type="button" role="menuitem" data-action="login"${configured() ? '' : ' disabled'}>${DISCORD_ICON}<span>Login With Discord</span></button>`;
      tab.classList.remove('logged-in');
      tab.style.removeProperty('--qp-avatar');
    }
    selected = 0;
    if (open) select(0, false);
  };

  const activate = (button) => {
    if (!button || button.disabled) return;
    audio.unlock();
    audio.play('confirm', 0.6);
    button.classList.add('confirm');
    const action = button.dataset.action;
    setTimeout(() => {
      button.classList.remove('confirm');
      if (action === 'login') login('menu');
      else if (action === 'logout') logout();
    }, 450);
  };

  tab.addEventListener('click', () => setOpen(!open));
  buttons.addEventListener('click', (event) => activate(event.target.closest('.qp-button')));
  buttons.addEventListener('pointermove', (event) => {
    const button = event.target.closest('.qp-button');
    const index = items().indexOf(button);
    if (index >= 0 && index !== selected) select(index);
  });
  host.addEventListener('click', (event) => {
    if (open && !root.contains(event.target)) setOpen(false);
  });

  window.addEventListener('keydown', (event) => {
    if (!isActive()) return;
    if (event.key === 'Tab' && !event.shiftKey && !open && event.target === document.body) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopImmediatePropagation();
      select(selected + (event.key === 'ArrowUp' ? -1 : 1));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopImmediatePropagation();
      activate(items()[selected]);
    }
  }, true);

  onUserChange(render);

  return {
    isOpen: () => open,
    close: () => setOpen(false, false),
    open: () => setOpen(true)
  };
}
