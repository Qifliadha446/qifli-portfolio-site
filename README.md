# Qifli Adha · portfolio

A static portfolio site: a scroll-driven flight across eight hand-drawn floating islands, built with Three.js. No build step and no dependencies to install.

## Put it online with GitHub Pages

1. On GitHub, create a new public repository named exactly `Qifliadha446.github.io`.
2. Upload everything in this folder to the root of that repository, keeping the folder structure (`index.html`, `css/`, `js/`, `assets/`, `.nojekyll`). Three.js loads from the jsDelivr CDN.
3. Go to Settings → Pages. Under "Build and deployment", choose "Deploy from a branch", pick `main` and `/ (root)`, and save.
4. After a minute or two the site is live at https://qifliadha446.github.io

To update the site later, edit the files and push again.

## Run it on your computer

The site uses JavaScript modules, so it needs a small local server. Opening the file by double-clicking won't work.

```
cd path/to/this/folder
python -m http.server 8000
```

Then open http://localhost:8000

## Where things live

| What | File |
|---|---|
| All English text | `index.html` |
| Indonesian text | `js/i18n.js` (same keys as the `data-i18n` attributes in `index.html`) |
| Colours, fonts, layout | `css/site.css` |
| The islands (buildings, people, animals, water) | `js/islands.js`, one function per island |
| Renderer, ink outlines, screentone, sky | `js/engine.js` |
| Camera flight, time of day, language switch | `js/main.js` |
| CV download | `assets/Qifli_Adha_CV.pdf` |

## Add Snapsi screenshots

1. Put the images in `assets/snapsi/` (PNG or JPG, about 1080 px tall is plenty).
2. In `js/main.js`, fill in the list at the top:

```js
const SNAPSI_SHOTS = ['assets/snapsi/home.png', 'assets/snapsi/payment.png', 'assets/snapsi/print.png'];
```

The gallery appears in the Snapsi section automatically.

## Performance notes

- Phones and low-core devices get about half the people and decorations, and a lower render resolution.
- If the frame rate drops, the site lowers its resolution by itself.
- Visitors who turn on "reduce motion" get a still world that only moves when they scroll.
- Without WebGL, the page shows a plain sky gradient and all the text still works.
