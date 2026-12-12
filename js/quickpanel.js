import { audio } from './audio.js';
import { asset } from './config.js';
import { avatarUrl, bannerColor, bannerUrl, configured, decorationUrl, displayName, error, login, logout, onUserChange, user } from './discord.js';
import { escapeHTML, safeUrl, timeAgo } from './util.js';
import { addFriend, configured as communityConfigured, error as communityError, friendAction, friends, onSession, onStats } from './community.js';

const SHEET = { url: 'ui/quick-panel/pullTab/spritemap1.png', width: 528, height: 952 };
const SPRITES = {
  outline: { x: 2, y: 567, w: 176, h: 174 },
  blob: { x: 346, y: 619, w: 169, h: 167 },
  arrow: { x: 478, y: 2, w: 42, h: 84 }
};

const DISCORD_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 13c4-3 8-4 10-4l1 2c-3 1-6 2-8 4 7-4 15-4 22 0-2-2-5-3-8-4l1-2c2 0 6 1 10 4 4 6 6 13 6 21-3 3-7 5-11 5l-2-4c2-1 4-2 5-3-8 4-18 4-26 0 1 1 3 2 5 3l-2 4c-4 0-8-2-11-5 0-8 2-15 6-21z" fill="currentColor"/><circle cx="18" cy="27" r="3.4" fill="#000"/><circle cx="30" cy="27" r="3.4" fill="#000"/></svg>`;
const FRIENDS_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="17" cy="15" r="7" fill="currentColor"/><path d="M4 38c0-8 6-13 13-13s13 5 13 13z" fill="currentColor"/><circle cx="33" cy="17" r="6" fill="currentColor"/><path d="M31 26c7 0 13 4 13 12H33c0-4-1-8-4-11z" fill="currentColor"/></svg>`;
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
        <div class="qp-friends" hidden></div>
        <p class="qp-status" role="status"></p>
      </div>
    </aside>`;
  host.append(root);

  const tab = root.querySelector('.qp-tab');
  const panel = root.querySelector('.qp-panel');
  const profileBox = root.querySelector('.qp-profile');
  const buttons = root.querySelector('.qp-buttons');
  const status = root.querySelector('.qp-status');
  const friendsBox = root.querySelector('.qp-friends');
  let open = false;
  let selected = 0;
  let view = 'main';
  let friendsTimer = 0;
  let friendsData = null;
  let friendsMessage = '';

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
      buttons.innerHTML =
        (communityConfigured() ? `<button class="qp-button" type="button" role="menuitem" data-action="friends">${FRIENDS_ICON}<span>Friends</span></button>` : '') +
        `<button class="qp-button" type="button" role="menuitem" data-action="logout">${LOGOUT_ICON}<span>Log Out</span></button>`;
      tab.classList.add('logged-in');
      tab.style.setProperty('--qp-avatar', `url("${safeUrl(avatarUrl(profile, 64))}")`);
    } else {
      profileBox.hidden = true;
      profileBox.innerHTML = '';
      buttons.innerHTML = `<button class="qp-button" type="button" role="menuitem" data-action="login"${configured() ? '' : ' disabled'}>${DISCORD_ICON}<span>Login With Discord</span></button>`;
      tab.classList.remove('logged-in');
      tab.style.removeProperty('--qp-avatar');
      if (view === 'friends') showMain();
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
      else if (action === 'friends') showFriends();
    }, 450);
  };

  const avatarFor = (person) => safeUrl(avatarUrl({ id: person.id, avatar: person.avatar }, 64));

  const personHTML = (person, actions) => `<li class="qp-person${person.online ? ' online' : ''}">
      <span class="qp-person-avatar"><img src="${escapeHTML(avatarFor(person))}" alt="" width="40" height="40" loading="lazy"><i aria-hidden="true"></i></span>
      <span class="qp-person-name">
        <strong>${escapeHTML(person.globalName || person.username)}</strong>
        <small>@${escapeHTML(person.username)} · ${person.online ? 'online' : person.lastSeen ? escapeHTML(timeAgo(person.lastSeen / 1000)) : 'offline'}</small>
      </span>
      <span class="qp-person-actions">${actions
        .map(([action, label, symbol]) => `<button type="button" class="qp-mini" data-friend-action="${action}" data-id="${escapeHTML(person.id)}" aria-label="${escapeHTML(label)} ${escapeHTML(person.username)}" title="${escapeHTML(label)}">${symbol}</button>`)
        .join('')}</span>
    </li>`;

  const renderFriends = () => {
    const data = friendsData;
    const section = (title, list, actions, empty) => (!list.length && !empty ? '' : `<section class="qp-section">
        <h3>${title}${list.length ? ` <span>${list.length}</span>` : ''}</h3>
        ${list.length ? `<ul>${list.map((person) => personHTML(person, actions)).join('')}</ul>` : `<p class="qp-empty">${empty}</p>`}
      </section>`);
    friendsBox.innerHTML = `
      <button class="qp-back" type="button" data-friend-action="back">◀ <span>Friends</span></button>
      <div class="qp-code">
        <span>Your friend code</span>
        <strong>${escapeHTML(data?.me?.code ?? '········')}</strong>
        <button type="button" class="qp-mini wide" data-friend-action="copy"${data?.me?.code ? '' : ' disabled'}>Copy</button>
      </div>
      <form class="qp-add">
        <input name="friend" type="text" maxlength="40" autocomplete="off" placeholder="@username or MS-XXXX-XXXX" aria-label="Discord username or friend code" required>
        <button type="submit" class="qp-mini wide">Add</button>
      </form>
      <p class="qp-friends-message" role="status">${escapeHTML(friendsMessage)}</p>
      ${data ? section('Requests', data.incoming, [['accept', 'Accept', '✓'], ['decline', 'Decline', '✕']], '') : ''}
      ${data ? section('Friends', data.friends, [['remove', 'Remove', '✕']], 'No friends yet. Share your code or add someone by their Discord @username.') : '<p class="qp-empty">Loading...</p>'}
      ${data && data.outgoing.length ? section('Sent', data.outgoing, [['cancel', 'Cancel', '✕']], '') : ''}`;
  };

  const loadFriends = async () => {
    try {
      friendsData = await friends();
      friendsMessage = '';
    } catch (exception) {
      friendsMessage = exception.message;
    }
    if (view === 'friends') renderFriends();
  };

  const showFriends = () => {
    view = 'friends';
    root.classList.add('friends-view');
    profileBox.hidden = true;
    buttons.hidden = true;
    friendsBox.hidden = false;
    friendsMessage = '';
    renderFriends();
    loadFriends();
    clearInterval(friendsTimer);
    friendsTimer = setInterval(() => {
      if (open && view === 'friends' && document.visibilityState === 'visible') loadFriends();
    }, 30000);
  };

  function showMain() {
    view = 'main';
    root.classList.remove('friends-view');
    clearInterval(friendsTimer);
    friendsBox.hidden = true;
    friendsBox.innerHTML = '';
    buttons.hidden = false;
    profileBox.hidden = !profileBox.innerHTML;
    select(selected, false);
  }

  friendsBox.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-friend-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.friendAction;
    audio.unlock();
    if (action === 'back') {
      audio.play('cancel', 0.5);
      showMain();
      return;
    }
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(friendsData?.me?.code ?? '');
        friendsMessage = 'Code copied!';
      } catch {
        friendsMessage = `Your code: ${friendsData?.me?.code ?? ''}`;
      }
      audio.play('confirm', 0.4);
      renderFriends();
      return;
    }
    if (action === 'remove' && !button.classList.contains('armed')) {
      button.classList.add('armed');
      button.textContent = 'Sure?';
      setTimeout(() => button.isConnected && button.classList.remove('armed'), 3000);
      return;
    }
    button.disabled = true;
    try {
      friendsData = await friendAction(action, button.dataset.id);
      friendsMessage = action === 'accept' ? 'You are friends now!' : '';
      audio.play(action === 'accept' ? 'confirm' : 'scroll', 0.5);
    } catch (exception) {
      friendsMessage = exception.message;
      audio.play('cancel', 0.4);
    }
    renderFriends();
  });

  friendsBox.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = event.target.elements.friend;
    const value = input.value.trim();
    if (!value) return;
    audio.unlock();
    input.disabled = true;
    try {
      const data = await addFriend(value);
      friendsData = data;
      friendsMessage = data.sent ? `Request sent to @${data.sent.username}.` : 'You are friends now!';
      audio.play('confirm', 0.5);
    } catch (exception) {
      friendsMessage = exception.message;
      audio.play('cancel', 0.4);
    }
    renderFriends();
    friendsBox.querySelector('input[name="friend"]')?.focus();
  });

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
    if (event.key === 'Escape' || (event.key === 'Backspace' && !event.target.closest?.('input'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (view === 'friends') showMain();
      else setOpen(false);
    } else if (view === 'friends' || event.target.closest?.('input, button.qp-mini')) {
      return;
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
  onSession(() => {
    const message = communityError();
    if (message && user()) {
      status.textContent = message;
      status.hidden = false;
    }
  });

  return {
    view: () => view,
    isOpen: () => open,
    close: () => setOpen(false, false),
    open: () => setOpen(true)
  };
}

export function setupOnlineChip() {
  const host = document.getElementById('menu');
  if (!host || !communityConfigured()) return;
  const chip = document.createElement('p');
  chip.className = 'online-chip';
  chip.setAttribute('role', 'status');
  chip.hidden = true;
  host.append(chip);
  onStats((stats) => {
    if (!stats) {
      chip.hidden = true;
      return;
    }
    const parts = [`<span class="dot" aria-hidden="true"></span><strong>${stats.online}</strong> online`, `<strong>${stats.loggedIn}</strong> logged in`];
    if (Number.isInteger(stats.friendsOnline) && stats.friendsOnline > 0) parts.push(`<strong>${stats.friendsOnline}</strong> ${stats.friendsOnline === 1 ? 'friend' : 'friends'}`);
    chip.innerHTML = parts.join('<span class="sep">·</span>');
    chip.hidden = false;
  });
}
