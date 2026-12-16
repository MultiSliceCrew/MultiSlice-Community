import { settings } from './settings.js';
import { relabelAlphabet } from './alphabet.js';

const STRINGS = {
  en: {
    'title.start': 'Press Enter to Begin',
    'notice.title': 'Heads up',
    'notice.text': 'MultiSlice is a vibe coded project: most of its code, including this website, was written with the help of AI.',
    'notice.more': 'Some things may break or act strangely. If you find a bug, please report it on GitHub or Discord.',
    'notice.enter': 'Enter the site',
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
    'menu.desc.story': 'Follow the story of MultiSlice, week by week',
    'menu.desc.download': 'Get MultiSlice for your device',
    'menu.desc.features': 'Everything MultiSlice can do',
    'menu.desc.mods': 'Find mods and install them in one tap',
    'menu.desc.servers': 'Online servers to play with friends',
    'menu.desc.community': 'Join the Discord and meet other players',
    'menu.desc.changelog': 'What changed in the latest updates',
    'menu.desc.docs': 'Guides for modding, scripting and more',
    'menu.desc.faq': 'Answers to common questions',
    'menu.desc.options': 'Language, sound and site settings',
    'menu.desc.credits': 'Meet the people behind MultiSlice',
    'section.mods': 'Mods',
    'section.faq': 'FAQ',
    'section.community': 'Community',
    'section.github': 'GitHub',
    'section.credits': 'Credits',
    'download.title': 'Choose your build',
    'download.hint': 'Tap to pick, tap again to download',
    'features.share': '🔗 Share',
    'features.copied': 'Link copied! Paste it anywhere to show this feature.',
    'options.title': 'Options',
    'options.page.audio': 'Audio',
    'options.page.visuals': 'Visuals',
    'options.page.mods': 'Mods',
    'options.page.language': 'Language',
    'options.page.reset': 'Reset options',
    'options.page.exit': 'Exit',
    'options.hintRoot': '↑ ↓ to choose · Enter to open · Esc to go back',
    'options.resetAsk': 'Reset every option to default?',
    'options.yes': 'Yes',
    'options.no': 'No',
    'options.hint': '↑ ↓ to choose · ← → or Enter to change',
    'options.music': 'Menu music',
    'options.musicVolume': 'Music volume',
    'options.soundVolume': 'Sound volume',
    'options.clickEffects': 'Click effects',
    'options.motion': 'Animations',
    'options.loadingScreen': 'Loading screens',
    'options.language': 'Language',
    'options.installTarget': 'Install mods to',
    'options.installTarget.multislice': 'MultiSlice',
    'options.installTarget.fnf': 'FNF',
    'options.desc.installTarget': 'Where the Install button on the Mods page puts mods: MultiSlice or the base Friday Night Funkin\'.',
    'install.to': 'Install to',
    'install.multislice': 'MultiSlice',
    'install.fnf': 'Friday Night Funkin\'',
    'install.inMultislice': '▶ Install in MultiSlice',
    'install.inFnf': '⬇ Download for FNF',
    'install.button': 'Install',
    'install.noteMultislice': 'Install opens MultiSlice and adds the mod to its Mods menu. You need MultiSlice installed and opened once first.',
    'install.noteFnf': 'Base FNF has no one-click install, so the mod is downloaded and you put it in the mods folder.',
    'install.manual': 'This upload isn\'t a mod folder, so it has to be installed by hand.',
    'install.opening': 'Opening MultiSlice...',
    'install.nothing': ' Nothing happened? Get MultiSlice from the Download page first.',
    'install.downloading': 'Downloading... follow the steps to add it to FNF.',
    'install.engine': 'This mod is made for {engine}. Base FNF only runs V-Slice (Polymod) mods, so it may not work there. MultiSlice can run it.',
    'install.skins': 'Psych Online skins only work in MultiSlice.',
    'install.step1': 'Download the mod and open the .zip.',
    'install.step2': 'Open the folder where FNF is installed (the one with Funkin.exe). On macOS: right-click Funkin.app → Show Package Contents → Contents/Resources.',
    'install.step3': 'Put the mod folder inside the mods folder, so it ends up as mods/<mod>/_polymod_meta.json. Create the mods folder if it isn\'t there.',
    'install.step4': 'Open FNF. Mods in the mods folder load when the game starts. Mods only work in the PC version.',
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
    'notice.title': 'Aviso',
    'notice.text': 'A MultiSlice é um projeto vibe coded: a maior parte do código, incluindo este site, foi feita com a ajuda de IA.',
    'notice.more': 'Algumas coisas podem quebrar ou funcionar de um jeito estranho. Se encontrar um bug, reporte no GitHub ou no Discord.',
    'notice.enter': 'Entrar no site',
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
    'menu.desc.story': 'Acompanhe a história da MultiSlice, semana por semana',
    'menu.desc.download': 'Baixe a MultiSlice para o seu aparelho',
    'menu.desc.features': 'Tudo o que a MultiSlice faz',
    'menu.desc.mods': 'Ache mods e instale com um toque',
    'menu.desc.servers': 'Servidores online para jogar com amigos',
    'menu.desc.community': 'Entre no Discord e conheça outros jogadores',
    'menu.desc.changelog': 'O que mudou nas últimas atualizações',
    'menu.desc.docs': 'Guias de modding, scripts e mais',
    'menu.desc.faq': 'Respostas para as dúvidas mais comuns',
    'menu.desc.options': 'Idioma, som e ajustes do site',
    'menu.desc.credits': 'Conheça quem faz a MultiSlice',
    'section.mods': 'Mods',
    'section.faq': 'Duvidas',
    'section.community': 'Comunidade',
    'section.github': 'GitHub',
    'section.credits': 'Creditos',
    'download.title': 'Escolha sua build',
    'download.hint': 'Toque para escolher, toque de novo para baixar',
    'features.share': '🔗 Divulgar',
    'features.copied': 'Link copiado! Cole em qualquer lugar para mostrar esse recurso.',
    'options.title': 'Opções',
    'options.page.audio': 'Áudio',
    'options.page.visuals': 'Visual',
    'options.page.mods': 'Mods',
    'options.page.language': 'Idioma',
    'options.page.reset': 'Restaurar opções',
    'options.page.exit': 'Sair',
    'options.hintRoot': '↑ ↓ para escolher · Enter para abrir · Esc para voltar',
    'options.resetAsk': 'Restaurar todas as opções para o padrão?',
    'options.yes': 'Sim',
    'options.no': 'Não',
    'options.hint': '↑ ↓ para escolher · ← → ou Enter para mudar',
    'options.music': 'Música do menu',
    'options.musicVolume': 'Volume da música',
    'options.soundVolume': 'Volume dos sons',
    'options.clickEffects': 'Efeitos de clique',
    'options.motion': 'Animações',
    'options.loadingScreen': 'Telas de loading',
    'options.language': 'Idioma',
    'options.installTarget': 'Instalar mods em',
    'options.installTarget.multislice': 'MultiSlice',
    'options.installTarget.fnf': 'FNF',
    'options.desc.installTarget': 'Onde o botão Instalar da página de Mods coloca os mods: na MultiSlice ou no Friday Night Funkin\' padrão.',
    'install.to': 'Instalar em',
    'install.multislice': 'MultiSlice',
    'install.fnf': 'Friday Night Funkin\'',
    'install.inMultislice': '▶ Instalar na MultiSlice',
    'install.inFnf': '⬇ Baixar para o FNF',
    'install.button': 'Instalar',
    'install.noteMultislice': 'Instalar abre a MultiSlice e coloca o mod no menu de Mods. Você precisa ter a MultiSlice instalada e ter aberto ela uma vez.',
    'install.noteFnf': 'O FNF padrão não tem instalação com um clique, então o mod é baixado e você coloca ele na pasta mods.',
    'install.manual': 'Esse arquivo não é uma pasta de mod, então precisa ser instalado na mão.',
    'install.opening': 'Abrindo a MultiSlice...',
    'install.nothing': ' Não abriu? Baixe a MultiSlice na página de Download primeiro.',
    'install.downloading': 'Baixando... siga os passos para colocar no FNF.',
    'install.engine': 'Esse mod é feito para {engine}. O FNF padrão só roda mods V-Slice (Polymod), então pode não funcionar lá. A MultiSlice roda ele.',
    'install.skins': 'Skins do Psych Online só funcionam na MultiSlice.',
    'install.step1': 'Baixe o mod e abra o .zip.',
    'install.step2': 'Abra a pasta onde o FNF está instalado (a que tem o Funkin.exe). No macOS: botão direito no Funkin.app → Mostrar Conteúdo do Pacote → Contents/Resources.',
    'install.step3': 'Coloque a pasta do mod dentro da pasta mods, ficando mods/<mod>/_polymod_meta.json. Crie a pasta mods se ela não existir.',
    'install.step4': 'Abra o FNF. Os mods da pasta mods carregam quando o jogo abre. Mods só funcionam na versão de PC.',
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
