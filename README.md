# Mystery dots

A connect-the-dots game for kids and grown-ups. Pick a crayon to choose how many dots (10, 20, 40, 80 or 150), join them to find the hidden picture, then color it in. Puzzles and pictures can be saved or printed as a PDF.

**Play:** https://jonasprobst.github.io/mystery-dots/

## Run it

There is nothing to install or build. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server
```

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page, layout and styles |
| `pictures.js` | The picture library. Each picture is a function that varies its shape at random |
| `puzzle.js` | Turns a picture into exactly N numbered dots and places the numbers |
| `app.js` | The game: joining dots, coloring in, zoom, saving and PDF export |

The current puzzle is kept in the browser's `localStorage`. Nothing is sent to a server. The fonts load from Google Fonts.

## Add a picture

Add an `add(name, min, max, g => ...)` entry in `pictures.js`. `min` and `max` are the smallest and largest dot counts it suits. Draw in a 1000 x 1000 square: `[x, y]` is a point on a curve and `[x, y, 1]` is a sharp corner.

## Publish

The site is served from the `gh-pages` branch. To publish what is on `main`:

```sh
git push origin main:gh-pages
```
