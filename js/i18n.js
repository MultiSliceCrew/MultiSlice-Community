import { settings } from './settings.js';
import { relabelAlphabet } from './alphabet.js';

const STRINGS = {
  en: {
    'title.start': 'Press Enter to Begin',
    'title.tap': 'Tap to Begin',
    'menu.story': 'Story Mode',
    'menu.download': 'Download',
    'menu.features': 'Features',
    'menu.mods': 'Mods',
    'menu.servers': 'Servers',
    'menu.community': 'Community',
    'menu.changelog': 'Changelog',
    'menu.docs': 'Docs',
    'menu.faq': 'FAQ',
    'menu.options': 'Options',
    'menu.credits': 'Credits',
    'menu.hint': '↑ ↓ to choose · Enter to pick',
    'section.mods': 'Mods',
    'section.faq': 'FAQ',
    'section.community': 'Community',
    'section.github': 'GitHub',
    'section.credits': 'Credits',
    'download.title': 'Choose your build',
    'download.hint': 'Tap to pick, tap again to download',
    'options.title': 'Options',
    'options.hint': '↑ ↓ to choose · ← → or Enter to change',
    'options.music': 'Menu music',
    'options.musicVolume': 'Music volume',
    'options.soundVolume': 'Sound volume',
    'options.clickEffects': 'Click effects',
    'options.motion': 'Animations',
    'options.loadingScreen': 'Loading screens',
    'options.language': 'Language',
    'options.reset': 'Reset to default',
    'options.motion.auto': 'Auto',
    'options.motion.full': 'Full',
    'options.motion.reduced': 'Reduced',
    'options.language.auto': 'Auto',
    'options.on': 'On',
    'options.off': 'Off',
    'options.resetDone': 'Options reset',
    'options.desc.music': 'Plays Freaky Menu in the background.',
    'options.desc.musicVolume': 'How loud the menu music is.',
    'options.desc.soundVolume': 'How loud the scroll, confirm and cancel sounds are.',
    'options.desc.clickEffects': 'Bounces and sparks when you tap or click things.',
    'options.desc.motion': 'Auto follows your device. Reduced turns off wipes, bops and moving backgrounds.',
    'options.desc.loadingScreen': 'Shows the FNF loading screen when you change screens or pages.',
    'options.desc.language': 'Language of the menus. Some longer texts are only in English for now.',
    'options.desc.reset': 'Puts every option back to how it started.',
    'changelog.title': 'Changelog',
    'changelog.hint': '↑ ↓ to choose a version',
    'changelog.loading': 'Loading the changelog...',
    'changelog.error': 'Could not load the changelog.',
    'changelog.github': 'View on GitHub',
    'changelog.latest': 'Latest',
    'changelog.prerelease': 'Pre-release',
    'story.title': 'Story Mode',
    'story.hint': '↑ ↓ week · ← → shot · Enter to view',
    'story.tracks': 'SHOTS',
    'docs.open': 'Open the docs'
  },
  pt: {
    'title.start': 'Aperte Enter para Comecar',
    'title.tap': 'Toque para Comecar',
    'menu.story': 'Story Mode',
    'menu.download': 'Baixar',
    'menu.features': 'Recursos',
    'menu.mods': 'Mods',
    'menu.servers': 'Servidores',
    'menu.community': 'Comunidade',
    'menu.changelog': 'Novidades',
    'menu.docs': 'Docs',
    'menu.faq': 'Duvidas',
    'menu.options': 'Opcoes',
    'menu.credits': 'Creditos',
    'menu.hint': '↑ ↓ para escolher · Enter para abrir',
    'section.mods': 'Mods',
    'section.faq': 'Duvidas',
    'section.community': 'Comunidade',
    'section.github': 'GitHub',
    'section.credits': 'Creditos',
    'download.title': 'Escolha sua build',
    'download.hint': 'Toque para escolher, toque de novo para baixar',
    'options.title': 'Opções',
    'options.hint': '↑ ↓ para escolher · ← → ou Enter para mudar',
    'options.music': 'Música do menu',
    'options.musicVolume': 'Volume da música',
    'options.soundVolume': 'Volume dos sons',
    'options.clickEffects': 'Efeitos de clique',
    'options.motion': 'Animações',
    'options.loadingScreen': 'Telas de loading',
    'options.language': 'Idioma',
    'options.reset': 'Restaurar padrão',
    'options.motion.auto': 'Auto',
    'options.motion.full': 'Completas',
    'options.motion.reduced': 'Reduzidas',
    'options.language.auto': 'Auto',
    'options.on': 'Ligado',
    'options.off': 'Desligado',
    'options.resetDone': 'Opções restauradas',
    'options.desc.music': 'Toca a Freaky Menu no fundo.',
    'options.desc.musicVolume': 'O volume da música do menu.',
    'options.desc.soundVolume': 'O volume dos sons de rolar, confirmar e cancelar.',
    'options.desc.clickEffects': 'Pulos e faíscas quando você toca ou clica nas coisas.',
    'options.desc.motion': 'Auto segue o seu aparelho. Reduzidas desliga as transições, os pulos no ritmo e os fundos animados.',
    'options.desc.loadingScreen': 'Mostra a tela de loading do FNF ao trocar de tela ou de página.',
    'options.desc.language': 'Idioma dos menus. Alguns textos longos ainda estão só em inglês.',
    'options.desc.reset': 'Volta todas as opções para o padrão.',
    'changelog.title': 'Novidades',
    'changelog.hint': '↑ ↓ para escolher uma versão',
    'changelog.loading': 'Carregando as novidades...',
    'changelog.error': 'Não deu para carregar as novidades.',
    'changelog.github': 'Ver no GitHub',
    'changelog.latest': 'Mais recente',
    'changelog.prerelease': 'Pré-lançamento',
    'story.title': 'Story Mode',
    'story.hint': '↑ ↓ semana · ← → print · Enter para ver',
    'story.tracks': 'PRINTS',
    'docs.open': 'Abrir a documentação'
  }
};

export const LANGUAGES = [
  ['auto', null],
  ['en', 'English'],
  ['pt', 'Português']
];

const listeners = new Set();

export function language() {
  const chosen = settings.get('language');
  if (chosen === 'en' || chosen === 'pt') return chosen;
  return (navigator.language ?? 'en').toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

export function t(key) {
  return STRINGS[language()]?.[key] ?? STRINGS.en[key] ?? key;
}

function plain(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export function applyLanguage(root = document) {
  document.documentElement.lang = language() === 'pt' ? 'pt-BR' : 'en';
  for (const element of root.querySelectorAll('[data-i18n]')) element.textContent = t(element.dataset.i18n);
  for (const element of root.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', t(element.dataset.i18nLabel));
  for (const element of root.querySelectorAll('[data-i18n-alphabet]')) {
    const text = plain(t(element.dataset.i18nAlphabet));
    if (element.dataset.alphabet === text) continue;
    if (element.dataset.alphabetMounted) relabelAlphabet(element, text);
    else element.dataset.alphabet = text;
  }
}

export function onLanguage(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let started = false;

export function setupLanguage() {
  if (started) return;
  started = true;
  applyLanguage();
  settings.onChange((key) => {
    if (key !== 'language') return;
    applyLanguage();
    for (const listener of listeners) listener(language());
  });
}
