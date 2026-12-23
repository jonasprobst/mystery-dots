// Run with: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const site = path.join(__dirname, '..', 'site');
global.PICTURES = require(path.join(site, 'pictures.js'));
const PUZZLE = require(path.join(site, 'puzzle.js'));
const SEEDS = 12;

for (const level of PUZZLE.LEVELS) {
  const pictures = PICTURES.list.filter(p => p.min <= level && p.max >= level);

  test(`1 to ${level}: ${pictures.length} pictures make good puzzles`, () => {
    assert.ok(pictures.length >= 10, 'enough pictures for variety');
    let crowded = 0;
    for (const { name } of pictures) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const puzzle = PUZZLE.make(name, seed, level);
        const where = `${name}, seed ${seed}`;
        assert.equal(puzzle.dots.length, level, `${where}: number of dots`);
        assert.equal(puzzle.labels.length, level, `${where}: number of labels`);
        for (const [x, y] of [...puzzle.dots, ...puzzle.labels.map(l => [l.x, l.y])]) {
          assert.ok(x > 0 && x < 1000 && y > 0 && y < 1000, `${where}: everything is on the paper`);
        }
        // Every dot belongs to exactly one line, in order.
        let next = 0;
        for (const line of puzzle.lines) {
          assert.equal(line.from, next, `${where}: lines follow each other`);
          next = line.to + 1;
        }
        assert.equal(next, level, `${where}: lines cover all dots`);
        if (puzzle.bad) crowded++;
      }
    }
    // The app tries up to six seeds to avoid these, so a few are fine.
    const share = crowded / (pictures.length * SEEDS);
    assert.ok(share < 0.1, `crowded numbers in ${Math.round(share * 100)}% of puzzles`);
  });
}

test('the same seed always gives the same puzzle', () => {
  assert.deepEqual(PUZZLE.make('fish', 7, 20), PUZZLE.make('fish', 7, 20));
});

test('every file of the site is saved for offline use', () => {
  const worker = fs.readFileSync(path.join(site, 'sw.js'), 'utf8');
  const skip = ['sw.js', '.nojekyll', 'fonts/LICENSE.txt'];
  const files = fs
    .readdirSync(site, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry =>
      path
        .relative(site, path.join(entry.parentPath || entry.path, entry.name))
        .split(path.sep)
        .join('/'),
    )
    .filter(file => !skip.includes(file));
  for (const file of files) assert.ok(worker.includes(`'${file}'`), `${file} is missing from FILES in sw.js`);
  for (const [, file] of worker.matchAll(/^ {2}'([^']+)',$/gm)) {
    if (file !== './') assert.ok(files.includes(file), `sw.js lists ${file}, which does not exist`);
  }
});
