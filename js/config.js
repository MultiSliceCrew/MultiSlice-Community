export const ASSETS = 'https://cdn.jsdelivr.net/gh/MultiSliceCrew/multi.assets@multislice/';

export const LINKS = {
  github: 'https://github.com/MultiSliceCrew/MultiSlice',
  releases: 'https://github.com/MultiSliceCrew/MultiSlice/releases',
  actions: 'https://github.com/MultiSliceCrew/MultiSlice/actions',
  organization: 'https://github.com/MultiSliceCrew',
  issues: 'https://github.com/MultiSliceCrew/MultiSlice/issues',
  discord: ''
};

export const DISCORD = {
  clientId: '1577022886256975993',
  scopes: ['identify'],
  redirectUri: ''
};

export const COMMUNITY = {
  server: ''
};

export const SERVERS = {
  repo: 'MultiSliceCrew/MultiSlice-Community',
  index: 'https://raw.githubusercontent.com/MultiSliceCrew/MultiSlice-Community/servers-data/servers.json'
};

export const MUSIC = {
  path: 'ui/main-menu/freaky-menu/freaky-menu.ogg',
  bpm: 102
};

export const SOUNDS = {
  scroll: 'ui/main-menu/scroll-menu.ogg',
  confirm: 'ui/main-menu/confirm-menu.ogg',
  cancel: 'ui/main-menu/cancel-menu.ogg'
};

export function asset(path) {
  return ASSETS + path.split('/').map(encodeURIComponent).join('/');
}
