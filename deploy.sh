#!/usr/bin/env bash
# Publish the app: test, raise the version, then push main, a version tag and gh-pages together.
#
#   ./deploy.sh            1.2.3 -> 1.2.4   small fix
#   ./deploy.sh minor      1.2.3 -> 1.3.0   something new
#   ./deploy.sh major      1.2.3 -> 2.0.0   big change
#   ./deploy.sh --dry-run  check everything, change nothing (can be added to the others)
#
# Only the site/ folder goes to gh-pages.
set -euo pipefail
cd "$(dirname "$0")"

bump=patch
dry_run=false
for arg in "$@"; do
  case "$arg" in
    patch | minor | major) bump=$arg ;;
    --dry-run) dry_run=true ;;
    *) sed -n '2,9s/^# \{0,1\}//p' "$0"; exit 1 ;;
  esac
done
stop() { echo "Stopped: $1" >&2; exit 1; }

[ "$(git branch --show-current)" = main ] || stop "switch to the main branch first."
[ -z "$(git status --porcelain)" ] || stop "commit or discard your changes first."
git fetch --quiet origin
git merge-base --is-ancestor origin/main HEAD || stop "main on GitHub has newer commits. Run: git pull"

echo "Testing..."
node --test >/dev/null || stop "tests failed. Run: node --test"

old=$(node -p "global.self = {}; require('./site/version.js'); self.APP_VERSION")
new=$(node -p "
  const [major, minor, patch] = '$old'.split('.').map(Number);
  ({ major: [major + 1, 0, 0], minor: [major, minor + 1, 0], patch: [major, minor, patch + 1] })['$bump'].join('.')")
echo "Version $old -> $new"
git rev-parse --quiet --verify "refs/tags/v$new" >/dev/null && stop "tag v$new already exists."
if $dry_run; then echo "Dry run: nothing was changed."; exit 0; fi

node -e "
  const fs = require('fs'), file = 'site/version.js';
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('$old', '$new'));"
git commit --quiet --all --message "Release v$new"
git tag "v$new"

# A commit on gh-pages that holds exactly the site/ folder, on top of what is there now.
parent=$(git rev-parse --quiet --verify refs/remotes/origin/gh-pages || true)
site=$(git commit-tree "HEAD:site" ${parent:+-p "$parent"} -m "Deploy v$new")

# All or nothing: if GitHub refuses one of them, none is published and the version goes back.
if ! git push --atomic origin main "v$new" "$site:refs/heads/gh-pages"; then
  git tag --delete "v$new" >/dev/null
  git reset --quiet --hard HEAD~1
  stop "GitHub refused the push. Nothing was published."
fi
echo "Published v$new. It is live in about a minute: https://jonasprobst.github.io/mystery-dots/"
