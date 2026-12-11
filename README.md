# MultiSlice-Community

MultiSlice's official website.

A static site with no build step, ready for GitHub Pages. It uses the Friday Night Funkin' art, fonts and sounds from [multi.assets](https://github.com/MultiSliceCrew/multi.assets), loaded straight from that repository, so they are not copied here.

## Running it

Any static server works:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` as a file won't work, because the scripts are modules.

## Structure

| Path | What it is |
| --- | --- |
| `index.html` | The page: title screen, main menu and the sections |
| `css/style.css` | Styles |
| `js/config.js` | Links, the assets address, the menu music and sounds |
| `js/atlas.js` | Loads Sparrow atlases (`.png` + `.xml`) and plays their animations on a canvas |
| `js/alphabet.js` | Draws text with the FNF bold alphabet. Use `data-alphabet="Text"` on any element |
| `js/audio.js` | Menu music, sounds and the beat |
| `js/main.js` | Puts it all together |
| `data/mods.json` | Mods shown in the Mods section |
| `data/credits.json` | People shown in the Credits section |

## Adding a mod

Add an entry to `data/mods.json`:

```json
{
  "name": "My Mod",
  "author": "Me",
  "description": "What the mod is about.",
  "url": "https://gamebanana.com/mods/000000",
  "icon": "https://example.com/icon.png",
  "tags": ["Psych", "Mobile"]
}
```

## Links

The Discord card only shows once `discord` is set in `js/config.js`.

## Credits

Friday Night Funkin' and its art, music and sounds belong to The Funkin' Crew Inc. MultiSlice is a fan-made project and is not made or endorsed by them.
