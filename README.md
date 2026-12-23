# Mystery dots

A connect-the-dots game for kids. Pick a crayon to choose how many dots (10, 20 or 40), join them to find the hidden picture, then color it in.

**Play:** https://jonasprobst.github.io/mystery-dots/

- **Always different:** 35+ pictures, and each one changes its shape a little every time.
- **Guided or free:** lines snap to the right dot, or draw them yourself.
- **On paper too:** print a puzzle or a finished picture, or save it as a file.
- **Works offline:** choose "Save to this device" on the first screen, or "Install" in the browser menu.

Nothing is sent anywhere. The current puzzle is kept in the browser on the device.

## Work on it

There is nothing to install or build. You need Node 20 or newer for the tests and for deploying.

```sh
python3 -m http.server --directory site   # then open http://localhost:8000
node --test                               # check the puzzles and the offline file list
```

The offline copy can show you old files while you work. In the browser's developer tools, turn on "Update on reload" for service workers, or use a private window.

| File | What it does |
| --- | --- |
| `site/index.html`, `site/style.css` | The page and its look |
| `site/pictures.js` | The picture library: one function per picture, with random parts |
| `site/puzzle.js` | Turns a picture into exactly N numbered dots and finds a clear spot for each number |
| `site/app.js` | The game: joining dots, coloring in, zoom, remembering the last puzzle |
| `site/files.js` | Printing and saving |
| `site/sw.js`, `site/manifest.webmanifest` | Offline use and installing on a device |
| `site/version.js` | The version number, shown on the first screen |

### Add a picture

Add an entry to `site/pictures.js`:

```js
add('kite', 10, 40, g => {
  const w = g.u(200, 280); // a random width, so every kite is different
  return {
    m: [[500, 90, 1], [500 + w, 380, 1], [500, 860, 1], [500 - w, 380, 1]], // main outline, closed
    x: [[[[500, 90], [500, 860]], 0]], // extra lines: [points, 1 if closed]
    d: [['o', 500, 380, 30]], // small details, never numbered
  };
});
```

- `10, 40` are the smallest and largest number of dots it suits.
- Draw in a 1000 x 1000 square. `[x, y]` is a point on a curve and `[x, y, 1]` is a sharp corner.
- Details are `['o', x, y, r]` for a circle, `['d', x, y, r]` for a filled dot, `['l', points]` for a line and `['p', points]` for a closed shape.
- Add `hat: [x, y, width, angle]` if it has a head that can wear one.

If you add a file to `site/`, also list it in `site/sw.js`. The tests remind you.

## Deploy

Commit your changes on `main`, then:

```sh
./deploy.sh            # small fix:      1.2.3 -> 1.2.4
./deploy.sh minor      # something new:  1.2.3 -> 1.3.0
./deploy.sh major      # big change:     1.2.3 -> 2.0.0
./deploy.sh --dry-run  # check only, change nothing
```

The script runs the tests, raises the version, and pushes `main`, a version tag and `gh-pages` together. Only the `site/` folder is published. Devices with an offline copy fetch the new version the next time they open the app with internet.

## Fonts

Andika and Fredoka, under the [SIL Open Font License](site/fonts/LICENSE.txt).
