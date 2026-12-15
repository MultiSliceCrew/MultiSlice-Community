import { audio } from './audio.js';
import { LINKS } from './config.js';
import { language } from './i18n.js';
import { escapeHTML } from './util.js';

const TOUR_KEY = 'ms-mods-tour';
const TOUR_REVISION = '1';

const META_EXAMPLE = `{
  "title": "My Mod",
  "description": "My first MultiSlice mod.",
  "contributors": [{ "name": "You", "role": "Everything" }],
  "api_version": "0.9.0",
  "mod_version": "1.0.0",
  "license": "CC-BY-4.0"
}`;

const TREE_EXAMPLE = `mods/
└─ my-mod/
   ├─ _polymod_meta.json
   ├─ _polymod_icon.png
   ├─ images/
   ├─ songs/my-song/Inst.ogg
   ├─ data/songs/my-song/
   │  ├─ my-song-metadata.json
   │  └─ my-song-chart.json
   └─ scripts/`;

const SCRIPT_EXAMPLE = `function onCreate()
  makeLuaSprite('sky', 'stages/my-stage/sky', -600, -300)
  addLuaSprite('sky', false)
end

function goodNoteHit(id, direction, noteType, isSustain)
  setProperty('camGame.zoom', getProperty('camGame.zoom') + 0.015)
end`;

const TEXT = {
  en: {
    open: 'How mods work',
    title: 'Mods in MultiSlice',
    close: 'Close',
    tabs: { tour: 'Tour', install: 'Install', create: 'Create' },
    intro: 'Everything about finding, installing and making mods for MultiSlice.',
    tourText: 'A quick walk through this page: where to search, how to filter and how to install a mod in one tap.',
    tourStart: 'Start the tour',
    tourCards: [
      ['🔎', 'Find', 'Search GameBanana or browse by category and sort.'],
      ['📥', 'Install', 'One tap in MultiSlice, or a download with steps for FNF.'],
      ['🛠️', 'Create', 'Make your own mod with assets, charts and scripts.']
    ],
    install: [
      {
        title: 'One tap from this site',
        body: [
          'Open a mod and pick **MultiSlice** in *Install to*. The **Install in MultiSlice** button opens the game and installs the mod for you.',
          'You need MultiSlice installed first. Get it in [Download](./#download).'
        ]
      },
      {
        title: 'From a .zip in the game',
        body: [
          'Download the mod, open **Mods** in the main menu and choose **Import mod (.zip)**. On iPhone and iPad the zip is picked from the Files app.'
        ]
      },
      {
        title: 'By hand',
        body: [
          'Extract the zip and put the mod folder inside the `mods` folder, so it ends up as `mods/<mod>/_polymod_meta.json`. A `.zip` left in the `mods` folder also works.'
        ],
        list: [
          ['Windows and Linux', '`mods` next to the game executable.'],
          ['macOS', 'Right click `MultiSlice.app`, pick **Show Package Contents** and open `Contents/Resources/mods`.'],
          ['Android', 'By default `Android/data/funkin.multislice/files/mods`. In **Options → Mobile Options → Storage** you can switch to **External** to use `.MultiSlice/mods` on your storage, which is easier to reach with a file manager.'],
          ['iOS', '**Files** app → **On My iPhone** → **MultiSlice** → `mods`.']
        ]
      },
      {
        title: 'Mods from other engines',
        body: [
          '**Psych Engine**, **Codename Engine** and **NightmareVision** mods load without changes. MultiSlice converts their charts, weeks, characters and stages the first time it finds them.',
          'Old V-Slice mods made for any version also load. Psych Online skins only work in Psych Online.'
        ],
        links: [['PSYCH_MODS', 'Psych Engine mods'], ['NIGHTMAREVISION_MODS', 'NightmareVision mods'], ['TROUBLESHOOTING', 'Troubleshooting']]
      },
      {
        title: 'After installing',
        body: [
          'Restart the game or open the **Mods** menu, where you can turn mods on and off and change their order. Mods higher in the list win when two mods change the same file.'
        ]
      }
    ],
    create: [
      {
        title: '1. Make the folder',
        body: ['Create a folder inside `mods` and add a `_polymod_meta.json`. A square `_polymod_icon.png` gives it an icon in the Mods menu.'],
        code: META_EXAMPLE
      },
      {
        title: '2. Add or replace files',
        body: [
          'A mod works like a layer on top of the game: a file with the same path as a base game file replaces it, and a new path adds something new.',
          'Make songs with the **Chart Editor** in the game. It saves the `-metadata.json` and `-chart.json` files for you.'
        ],
        code: TREE_EXAMPLE
      },
      {
        title: '3. Change JSON without copying it',
        body: ['Put a partial file in `_append/` or `_merge/` with the same path as the original, and only your changes are applied. Other mods can still change the same file.'],
        links: [['MOD_JSON', 'Mod JSON merging']]
      },
      {
        title: '4. Write scripts',
        body: ['Scripts go in `scripts/`, `data/scripts/`, `scripts/songs/<song>/` or `scripts/stages/<stage>/`. Pick the language you like:'],
        list: [
          ['HScript', '`.hxc` classes with the full engine API.'],
          ['Lua and Luau', '`.lua` and `.luau`, with the Psych Engine functions plus the MultiSlice ones.'],
          ['Python', '`.py`, same functions and callbacks as Lua.'],
          ['JavaScript', '`.js`, same functions and callbacks as Lua.'],
          ['MultiScript', '`.ms`, the MultiSlice scripting language.']
        ],
        code: SCRIPT_EXAMPLE,
        links: [['LUA', 'Lua'], ['HSCRIPT', 'HScript'], ['PYTHON', 'Python'], ['MULTISCRIPT', 'MultiScript']]
      },
      {
        title: '5. Global scripts',
        body: ['By default scripts in `scripts/` only run in your mod\'s songs. Add `"isGlobal": true` to `_polymod_meta.json` to run them in every song.'],
        links: [['GLOBAL_MODS', 'Global mods']]
      },
      {
        title: '6. Test and share',
        body: [
          'Press **F5** to reload changed files while playing. The game shows script errors on screen and keeps running.',
          'To share, zip the mod folder so `_polymod_meta.json` is at the top of the zip and upload it to GameBanana. Players can then install it from this page.'
        ]
      }
    ],
    docs: 'Read the docs',
    steps: [
      ['#mod-search', 'Search', 'Look for any mod on GameBanana by name.'],
      ['.mods-sidebar', 'Categories', 'Filter by category: songs, skins, characters, engines and more.'],
      ['#picks', 'Picked by MultiSlice', 'Mods the MultiSlice team tested and liked.'],
      ['.toolbar-controls', 'Sort', 'Sort by popular, newest, most downloaded and more.'],
      ['#mod-grid', 'Mods', 'Tap a mod to see its images, files, credits and install buttons.'],
      [null, 'Install to', 'In a mod\'s page, choose **MultiSlice** to install in one tap, or **FNF** to download it with the steps for base Friday Night Funkin\'.'],
      ['#mods-guide-open', 'Need help?', 'This button opens the guides for installing and making mods any time.']
    ],
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    done: 'Done'
  },
  pt: {
    open: 'Como funcionam os mods',
    title: 'Mods na MultiSlice',
    close: 'Fechar',
    tabs: { tour: 'Tour', install: 'Instalar', create: 'Criar' },
    intro: 'Tudo sobre achar, instalar e fazer mods para a MultiSlice.',
    tourText: 'Um passeio rápido por esta página: onde buscar, como filtrar e como instalar um mod com um toque.',
    tourStart: 'Começar o tour',
    tourCards: [
      ['🔎', 'Achar', 'Busque no GameBanana ou navegue por categoria e ordem.'],
      ['📥', 'Instalar', 'Um toque na MultiSlice, ou download com passos para o FNF.'],
      ['🛠️', 'Criar', 'Faça seu próprio mod com assets, charts e scripts.']
    ],
    install: [
      {
        title: 'Com um toque por este site',
        body: [
          'Abra um mod e escolha **MultiSlice** em *Instalar em*. O botão **Instalar na MultiSlice** abre o jogo e instala o mod para você.',
          'Você precisa ter a MultiSlice instalada antes. Baixe em [Download](./#download).'
        ]
      },
      {
        title: 'De um .zip dentro do jogo',
        body: [
          'Baixe o mod, abra **Mods** no menu principal e escolha **Import mod (.zip)**. No iPhone e no iPad o zip é escolhido pelo app Arquivos.'
        ]
      },
      {
        title: 'Na mão',
        body: [
          'Extraia o zip e coloque a pasta do mod dentro da pasta `mods`, ficando `mods/<mod>/_polymod_meta.json`. Um `.zip` deixado na pasta `mods` também funciona.'
        ],
        list: [
          ['Windows e Linux', '`mods` ao lado do executável do jogo.'],
          ['macOS', 'Clique com o botão direito em `MultiSlice.app`, escolha **Mostrar Conteúdo do Pacote** e abra `Contents/Resources/mods`.'],
          ['Android', 'Por padrão `Android/data/funkin.multislice/files/mods`. Em **Options → Mobile Options → Storage** você pode trocar para **External** e usar `.MultiSlice/mods` no armazenamento, que é mais fácil de achar com um gerenciador de arquivos.'],
          ['iOS', 'App **Arquivos** → **No Meu iPhone** → **MultiSlice** → `mods`.']
        ]
      },
      {
        title: 'Mods de outras engines',
        body: [
          'Mods de **Psych Engine**, **Codename Engine** e **NightmareVision** carregam sem mudar nada. A MultiSlice converte charts, weeks, personagens e stages na primeira vez que acha o mod.',
          'Mods antigos de V-Slice de qualquer versão também carregam. Skins do Psych Online só funcionam no Psych Online.'
        ],
        links: [['PSYCH_MODS', 'Mods de Psych Engine'], ['NIGHTMAREVISION_MODS', 'Mods de NightmareVision'], ['TROUBLESHOOTING', 'Problemas comuns']]
      },
      {
        title: 'Depois de instalar',
        body: [
          'Reinicie o jogo ou abra o menu **Mods**, onde dá para ligar e desligar mods e mudar a ordem. O mod mais alto na lista ganha quando dois mods mudam o mesmo arquivo.'
        ]
      }
    ],
    create: [
      {
        title: '1. Crie a pasta',
        body: ['Crie uma pasta dentro de `mods` e coloque um `_polymod_meta.json`. Um `_polymod_icon.png` quadrado vira o ícone no menu Mods.'],
        code: META_EXAMPLE
      },
      {
        title: '2. Adicione ou troque arquivos',
        body: [
          'Um mod funciona como uma camada por cima do jogo: um arquivo com o mesmo caminho de um arquivo do jogo substitui ele, e um caminho novo adiciona algo novo.',
          'Faça músicas com o **Chart Editor** do jogo. Ele salva os arquivos `-metadata.json` e `-chart.json` para você.'
        ],
        code: TREE_EXAMPLE
      },
      {
        title: '3. Mude JSON sem copiar',
        body: ['Coloque um arquivo parcial em `_append/` ou `_merge/` com o mesmo caminho do original, e só as suas mudanças são aplicadas. Outros mods continuam podendo mudar o mesmo arquivo.'],
        links: [['MOD_JSON', 'Mesclar JSON']]
      },
      {
        title: '4. Escreva scripts',
        body: ['Scripts ficam em `scripts/`, `data/scripts/`, `scripts/songs/<música>/` ou `scripts/stages/<stage>/`. Escolha a linguagem que preferir:'],
        list: [
          ['HScript', 'Classes `.hxc` com a API completa da engine.'],
          ['Lua e Luau', '`.lua` e `.luau`, com as funções do Psych Engine e as da MultiSlice.'],
          ['Python', '`.py`, mesmas funções e callbacks do Lua.'],
          ['JavaScript', '`.js`, mesmas funções e callbacks do Lua.'],
          ['MultiScript', '`.ms`, a linguagem de script da MultiSlice.']
        ],
        code: SCRIPT_EXAMPLE,
        links: [['LUA', 'Lua'], ['HSCRIPT', 'HScript'], ['PYTHON', 'Python'], ['MULTISCRIPT', 'MultiScript']]
      },
      {
        title: '5. Scripts globais',
        body: ['Por padrão os scripts em `scripts/` só rodam nas músicas do seu mod. Coloque `"isGlobal": true` no `_polymod_meta.json` para rodarem em todas as músicas.'],
        links: [['GLOBAL_MODS', 'Mods globais']]
      },
      {
        title: '6. Teste e compartilhe',
        body: [
          'Aperte **F5** para recarregar os arquivos mudados enquanto joga. O jogo mostra erros de script na tela e continua rodando.',
          'Para compartilhar, compacte a pasta do mod de forma que o `_polymod_meta.json` fique no topo do zip e envie para o GameBanana. Aí os jogadores podem instalar por esta página.'
        ]
      }
    ],
    docs: 'Ler a documentação',
    steps: [
      ['#mod-search', 'Busca', 'Procure qualquer mod do GameBanana pelo nome.'],
      ['.mods-sidebar', 'Categorias', 'Filtre por categoria: músicas, skins, personagens, engines e mais.'],
      ['#picks', 'Escolhidos pela MultiSlice', 'Mods que a equipe da MultiSlice testou e curtiu.'],
      ['.toolbar-controls', 'Ordem', 'Ordene por populares, mais novos, mais baixados e mais.'],
      ['#mod-grid', 'Mods', 'Toque num mod para ver imagens, arquivos, créditos e os botões de instalar.'],
      [null, 'Instalar em', 'Na página de um mod, escolha **MultiSlice** para instalar com um toque, ou **FNF** para baixar com os passos do Friday Night Funkin\' original.'],
      ['#mods-guide-open', 'Precisa de ajuda?', 'Este botão abre os guias de instalar e criar mods quando quiser.']
    ],
    back: 'Voltar',
    next: 'Próximo',
    skip: 'Pular',
    done: 'Pronto'
  }
};

function text() {
  return TEXT[language()] ?? TEXT.en;
}

function format(value) {
  return escapeHTML(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => /^(\.\/|https:\/\/)/.test(url) ? `<a href="${url}">${label}</a>` : label);
}

function docLink(page, label) {
  return `<a class="guide-doc" href="docs.html#${encodeURIComponent(page)}">📖 ${escapeHTML(label)}</a>`;
}

function sectionHTML(section) {
  const body = (section.body ?? []).map((line) => `<p>${format(line)}</p>`).join('');
  const list = section.list ? `<dl class="guide-list">${section.list.map(([term, detail]) => `<div><dt>${format(term)}</dt><dd>${format(detail)}</dd></div>`).join('')}</dl>` : '';
  const code = section.code ? `<pre class="guide-code"><code>${escapeHTML(section.code)}</code></pre>` : '';
  const links = section.links ? `<div class="guide-docs">${section.links.map(([page, label]) => docLink(page, label)).join('')}</div>` : '';
  return `<section class="guide-section"><h3>${format(section.title)}</h3>${body}${list}${code}${links}</section>`;
}

function tourPanelHTML(copy) {
  return `<p class="guide-lead">${format(copy.tourText)}</p>
    <div class="guide-cards">${copy.tourCards.map(([icon, title, detail]) => `<div class="guide-card"><span aria-hidden="true">${icon}</span><strong>${escapeHTML(title)}</strong><p>${escapeHTML(detail)}</p></div>`).join('')}</div>
    <div class="center"><button class="button guide-start" type="button">▶ ${escapeHTML(copy.tourStart)}</button></div>`;
}

let dialog = null;
let current = 'tour';

function renderGuide() {
  const copy = text();
  dialog.querySelector('.guide-title').textContent = copy.title;
  dialog.querySelector('.guide-intro').textContent = copy.intro;
  dialog.querySelector('.dialog-close').setAttribute('aria-label', copy.close);
  for (const tab of dialog.querySelectorAll('.guide-tab')) {
    tab.textContent = copy.tabs[tab.dataset.tab];
    tab.setAttribute('aria-selected', String(tab.dataset.tab === current));
  }
  const panel = dialog.querySelector('.guide-panel');
  if (current === 'tour') panel.innerHTML = tourPanelHTML(copy);
  else panel.innerHTML = copy[current].map(sectionHTML).join('') + `<div class="guide-docs end"><a class="button small" href="docs.html">${escapeHTML(copy.docs)}</a>${LINKS.github ? ` <a class="button small" href="${escapeHTML(LINKS.github)}" target="_blank" rel="noopener">GitHub</a>` : ''}</div>`;
  panel.scrollTop = 0;
}

function buildGuide() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'mod-dialog guide-dialog';
  dialog.setAttribute('aria-labelledby', 'guide-title');
  dialog.innerHTML = `<button class="dialog-close" type="button">×</button>
    <div class="guide-head">
      <h2 class="guide-title" id="guide-title"></h2>
      <p class="guide-intro"></p>
      <div class="guide-tabs" role="tablist">
        <button class="guide-tab" type="button" role="tab" data-tab="tour"></button>
        <button class="guide-tab" type="button" role="tab" data-tab="install"></button>
        <button class="guide-tab" type="button" role="tab" data-tab="create"></button>
      </div>
    </div>
    <div class="guide-panel" role="tabpanel"></div>`;
  dialog.querySelector('.dialog-close').addEventListener('click', () => closeGuide());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeGuide();
    const tab = event.target.closest('.guide-tab');
    if (tab && tab.dataset.tab !== current) {
      audio.play('scroll', 0.5);
      current = tab.dataset.tab;
      renderGuide();
    }
    if (event.target.closest('.guide-start')) {
      closeGuide(false);
      startTour();
    }
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (!event.target.closest('.guide-tab')) return;
    const tabs = [...dialog.querySelectorAll('.guide-tab')];
    const index = tabs.findIndex((tab) => tab.dataset.tab === current);
    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    current = next.dataset.tab;
    audio.play('scroll', 0.5);
    renderGuide();
    dialog.querySelector(`.guide-tab[data-tab="${current}"]`).focus();
  });
  document.body.append(dialog);
  return dialog;
}

export function openGuide(tab = 'tour') {
  buildGuide();
  current = tab;
  renderGuide();
  audio.play('confirm', 0.5);
  if (!dialog.open) dialog.showModal();
}

function closeGuide(sound = true) {
  if (!dialog?.open) return;
  if (sound) audio.play('cancel', 0.5);
  dialog.close();
}

let tour = null;

function visibleTarget(selector) {
  if (!selector) return null;
  const element = document.querySelector(selector);
  if (!element || element.hidden || element.closest('[hidden]')) return null;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? element : null;
}

function placeTour() {
  if (!tour) return;
  const { spot, bubble, target } = tour;
  const pad = 8;
  if (!target) {
    spot.classList.add('centered');
    spot.style.cssText = '';
    bubble.classList.add('centered');
    bubble.style.cssText = '';
    return;
  }
  spot.classList.remove('centered');
  bubble.classList.remove('centered');
  const rect = target.getBoundingClientRect();
  const height = Math.min(rect.height, window.innerHeight * 0.6);
  spot.style.cssText = `left:${rect.left - pad}px;top:${rect.top - pad}px;width:${rect.width + pad * 2}px;height:${height + pad * 2}px`;
  const box = bubble.getBoundingClientRect();
  const margin = 12;
  const below = rect.top + height + pad + margin;
  const top = below + box.height < window.innerHeight - margin ? below : Math.max(margin, rect.top - pad - margin - box.height);
  const left = Math.min(Math.max(margin, rect.left + rect.width / 2 - box.width / 2), window.innerWidth - box.width - margin);
  bubble.style.cssText = `left:${left}px;top:${top}px`;
}

function showStep(index) {
  const copy = text();
  const steps = copy.steps.filter(([selector]) => selector === null || visibleTarget(selector));
  tour.steps = steps;
  tour.index = Math.max(0, Math.min(index, steps.length - 1));
  const [selector, title, body] = steps[tour.index];
  tour.target = visibleTarget(selector);
  if (tour.target) tour.target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const bubble = tour.bubble;
  bubble.querySelector('.tour-count').textContent = `${tour.index + 1}/${steps.length}`;
  bubble.querySelector('.tour-title').textContent = title;
  bubble.querySelector('.tour-body').innerHTML = format(body);
  bubble.querySelector('.tour-back').textContent = copy.back;
  bubble.querySelector('.tour-back').disabled = tour.index === 0;
  bubble.querySelector('.tour-skip').textContent = copy.skip;
  bubble.querySelector('.tour-next').textContent = tour.index === steps.length - 1 ? copy.done : copy.next;
  placeTour();
  setTimeout(placeTour, 350);
  bubble.querySelector('.tour-next').focus({ preventScroll: true });
}

function endTour() {
  if (!tour) return;
  try {
    localStorage.setItem(TOUR_KEY, TOUR_REVISION);
  } catch {}
  window.removeEventListener('resize', placeTour);
  window.removeEventListener('scroll', placeTour, true);
  window.removeEventListener('keydown', tour.onKey, true);
  tour.root.remove();
  document.documentElement.classList.remove('in-tour');
  tour = null;
}

export function startTour() {
  if (tour) return;
  const root = document.createElement('div');
  root.className = 'mods-tour';
  root.innerHTML = `<div class="tour-spot"></div>
    <div class="tour-bubble" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div class="tour-top"><span class="tour-count"></span><button class="tour-skip" type="button"></button></div>
      <h3 class="tour-title" id="tour-title"></h3>
      <p class="tour-body"></p>
      <div class="tour-actions"><button class="button small tour-back" type="button"></button><button class="button small tour-next" type="button"></button></div>
    </div>`;
  document.body.append(root);
  document.documentElement.classList.add('in-tour');

  const move = (step) => {
    const next = tour.index + step;
    if (next >= tour.steps.length) {
      audio.play('confirm', 0.6);
      endTour();
      return;
    }
    if (next < 0) return;
    audio.play('scroll', 0.5);
    showStep(next);
  };

  const onKey = (event) => {
    if (!tour) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      audio.play('cancel', 0.5);
      endTour();
    } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      move(-1);
    } else {
      return;
    }
    event.stopImmediatePropagation();
  };

  tour = { root, spot: root.querySelector('.tour-spot'), bubble: root.querySelector('.tour-bubble'), target: null, steps: [], index: 0, onKey };
  root.querySelector('.tour-next').addEventListener('click', () => move(1));
  root.querySelector('.tour-back').addEventListener('click', () => move(-1));
  root.querySelector('.tour-skip').addEventListener('click', () => {
    audio.play('cancel', 0.5);
    endTour();
  });
  window.addEventListener('resize', placeTour);
  window.addEventListener('scroll', placeTour, true);
  window.addEventListener('keydown', onKey, true);
  showStep(0);
}

function tourSeen() {
  try {
    return localStorage.getItem(TOUR_KEY) === TOUR_REVISION;
  } catch {
    return true;
  }
}

function whenFree() {
  return new Promise((resolve) => {
    const check = () => {
      const busy = document.querySelector('dialog[open]') || document.querySelector('.loading-screen.visible') || document.documentElement.classList.contains('loading-pending');
      if (busy) setTimeout(check, 400);
      else resolve();
    };
    check();
  });
}

export function setupModsGuide(ready) {
  const opener = document.getElementById('mods-guide-open');
  if (opener) {
    opener.textContent = `❓ ${text().open}`;
    opener.addEventListener('click', () => openGuide('tour'));
  }
  if (tourSeen()) return;
  Promise.resolve(ready)
    .then(() => new Promise((resolve) => setTimeout(resolve, 600)))
    .then(whenFree)
    .then(() => {
      if (!tourSeen() && !location.hash.includes('mod=')) startTour();
    });
}
