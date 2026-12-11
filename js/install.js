let deferredPrompt = null;

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function showHint(text) {
  let hint = document.getElementById('install-hint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'install-hint';
    hint.className = 'install-hint';
    hint.setAttribute('role', 'status');
  }
  const container = document.querySelector('dialog[open]') ?? document.body;
  if (hint.parentElement !== container) container.append(hint);
  hint.textContent = text;
  hint.classList.add('visible');
  clearTimeout(showHint.timer);
  showHint.timer = setTimeout(() => hint.classList.remove('visible'), 6000);
}

export function setupInstall() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  const buttons = [...document.querySelectorAll('[data-install]')];
  if (buttons.length === 0) return;

  const setVisible = (visible) => {
    for (const button of buttons) button.hidden = !visible;
  };

  setVisible(!isStandalone() && isIOS());

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    setVisible(true);
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setVisible(false);
    showHint('MultiSlice was installed!');
  });

  for (const button of buttons) {
    button.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (outcome === 'accepted') setVisible(false);
      } else if (isIOS()) {
        showHint('Tap the Share button, then "Add to Home Screen".');
      }
    });
  }
}
