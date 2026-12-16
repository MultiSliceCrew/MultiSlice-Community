# MultiSlice-Community

MultiSlice's official website.

A static site with no build step, ready for GitHub Pages. It uses the Friday Night Funkin' art, fonts and sounds from [multi.assets](https://github.com/MultiSliceCrew/multi.assets), loaded straight from that repository, so they are not copied here.

## Running it

Any static server works:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` as a file won't work, because the scripts are modules.

## Build

`tools/build` is a Rust tool that prepares the site for publishing:

- minifies every script with oxc and every stylesheet with Lightning CSS;
- adds `<link rel="modulepreload">` for each page's whole import tree, so the browser downloads all modules at once instead of one level at a time;
- trims whitespace and comments from the HTML;
- fills the `SHELL_FILES` list in `sw.js` with every page, stylesheet and script, so new files are cached without editing the list.

```sh
cargo run --release --manifest-path tools/build/Cargo.toml -- . dist
```

The source files stay readable. On every push to `main`, the `Deploy site` workflow runs the tool and publishes `dist` to GitHub Pages; in the repository settings, Pages has to use **GitHub Actions** as its source.

## App

The site can be installed as an app (PWA) on Android, iOS, Windows, macOS, Linux and ChromeOS. The "Install app" button shows up in browsers that support it; on iOS it explains how to use "Add to Home Screen".

`sw.js` keeps the site working offline: pages and scripts come from the network first and fall back to the copy saved last time, the FNF assets and mod images are saved as they are used, and the last GameBanana answers stay available. The cache is named after the version in `version.json`.

## Updates and maintenance

`version.json` controls updates:

```json
{
  "version": "2026.12.11.1",
  "maintenance": false,
  "message": ""
}
```

- **Releasing an update:** change `version` in the same push as the changes. Open pages check it when loaded, every 5 minutes and when the tab comes back. When it changes they show the "Updating" screen, install the new service worker, clear the old cache and reload.
- **Maintenance:** set `maintenance` to `true` (and optionally a `message`). Every open page shows the "Maintenance" screen and checks again every 30 seconds. Set it back to `false`, with a new `version` if files changed, to bring the site back.

The icons in `icons/` come from the MultiSlice planet logo.

## Structure

| Path | What it is |
| --- | --- |
| `index.html` | The page: title screen, main menu and the sections |
| `mods.html` | The mod browser: GameBanana categories, search, sorting and mod pages |
| `css/style.css` | Styles |
| `js/config.js` | Links, the assets address, the menu music and sounds |
| `js/atlas.js` | Loads Sparrow atlases (`.png` + `.xml`) and plays their animations on a canvas |
| `js/alphabet.js` | Draws text with the FNF bold alphabet. Use `data-alphabet="Text"` on any element |
| `js/audio.js` | Menu music, sounds and the beat |
| `js/site.js` | What every page shares: links, music button, beat, reveal |
| `js/main.js` | The home page |
| `js/gamebanana.js` | Talks to the GameBanana API (Friday Night Funkin' is game 8694) |
| `js/mods.js` | The mod browser |
| `js/install.js` | Registers the service worker and shows the install button |
| `sw.js` | The service worker: offline pages and caching |
| `manifest.webmanifest` | The app's name, icons, colors and shortcuts |
| `js/util.js` | Escaping, safe links and HTML cleaning for mod descriptions |
| `data/mods.json` | Mods picked by the MultiSlice team, shown at the top of the mod browser |
| `data/credits.json` | People shown in the Credits section |

## Mods

The mod browser reads GameBanana live: its categories, subcategories, search, sorting and each mod's page with screenshots, files and credits. Results are kept for 10 minutes in the browser so GameBanana isn't asked again on every click. Mod descriptions are cleaned before they are shown.

Links can open a category, a search or a mod directly, like `mods.html#cat=43771&sort=newest` or `mods.html#mod=666603`.

### Picking a mod

Add it to `data/mods.json` by its GameBanana id:

```json
[
  { "gamebanana": 666603 }
]
```

A mod that isn't on GameBanana can be added by hand:

```json
{
  "name": "My Mod",
  "author": "Me",
  "url": "https://example.com/my-mod",
  "icon": "https://example.com/icon.png"
}
```

## Servers

`servers.html` is a forum built on GitHub Discussions. Each discussion category is a server, and each discussion is a topic.

- `.github/workflows/servers.yml` runs `tools/servers-index.mjs` when a discussion changes and every 30 minutes. It publishes `servers.json` to the `servers-data` branch, and the page reads it from `raw.githubusercontent.com`.
- Topics open inside the site with [giscus](https://giscus.app), which shows the replies and lets people answer or start a topic after signing in with GitHub. `css/giscus.css` is the MultiSlice theme for it.
- Announcements and Polls only list topics. New topics can't be started there from the site.

To set it up: turn on Discussions in the repository settings, add the categories you want as servers, install the [giscus app](https://github.com/apps/giscus) on this repository, then run the "Servers index" workflow once from the Actions tab.

## Links

The Discord card only shows once `discord` is set in `js/config.js`.

## Credits

Friday Night Funkin' and its art, music and sounds belong to The Funkin' Crew Inc. MultiSlice is a fan-made project and is not made or endorsed by them.
