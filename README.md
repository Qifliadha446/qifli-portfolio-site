# Muhammad Qifli Adha · portfolio

My portfolio site: a journey across eight floating islands, one per section, built with Three.js. Each island is its own little world (a fantasy dawn, a training ground, a night market, a neon city, a foggy old town, a guild town, a campus and a harbour), and each card is styled like an object from that world.

No build step and nothing to install. English by default, with an Indonesian toggle.

Live: https://qifliadha446.github.io/qifli-portfolio-site/

## How it works

- The site opens on a night sky where each world is a star. Press Follow the stars, or click a star to go straight to that island.
- One island per page. Scroll on the island (or use the arrow keys or the top bar) to travel: the view zooms out to the stars, a comet hops to the next star, then zooms into the next island.
- Scroll on a card to go through its tabs and pages.
- Quick view opens the whole CV as one plain page with no 3D.

## Run it locally

The site uses JavaScript modules, so it needs a small local server:

```
python -m http.server 8000
```

Then open http://localhost:8000

## Where things live

| What | File |
|---|---|
| English text | `index.html` |
| Indonesian text | `js/i18n.js` |
| Layout, top bar, cards | `css/site.css` |
| Each island's card style | `css/themes.css` |
| Fonts (self-hosted) | `fonts/`, `css/fonts.css` |
| The islands | `js/islands.js`, one function per island |
| Sky, light, backdrops, transitions per world | `js/worlds.js` |
| Navigation, camera, travel | `js/main.js` |
| Rendering and post-processing | `js/engine.js`, `js/post.js` |
| 3D models | `assets/models/` (my own Blender models plus CC0 kits) |
| CV | `assets/Qifli_Adha_CV.pdf` |
| Music | `assets/music/` (one track is picked at random on each page load) |

## Credits

- 3D: Three.js, pmndrs postprocessing, N8AO (ISC licence, in `js/vendor`).
- Models: my own Blender models, plus free CC0 models by KayKit (Kay Lousberg), Kenney and Quaternius.
- Fonts: Bricolage Grotesque, Plus Jakarta Sans, Courier Prime, Special Elite, Caveat, Permanent Marker, Cinzel and JetBrains Mono, all under the SIL Open Font License, via Fontsource.
- Music: seven lofi tracks by Holizna, released as CC0 (public domain), in `assets/music/`.
