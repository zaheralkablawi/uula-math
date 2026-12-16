#!/bin/sh
# Rolls the live tool back to its last stable version: the files that make the tool are taken from the stable point
# and committed on main as a new commit (history is kept, nothing is rewritten). Pushing main publishes it
# (GitHub Pages, about a minute); users then close and reopen the tool's pane.
#   sh src/rollback_to_stable.sh                 # to origin/stable-pre-core: a branch that stays at main before
#                                                 # raqeem-core was linked (c836433; a branch, since tags cannot be
#                                                 # pushed from Claude's sessions). Never commit to that branch.
#   sh src/rollback_to_stable.sh <branch-tag-or-commit>   # to another stable point
#   git push origin main                          # only after checking the result (the script never pushes)
# raqeem-core/ (the library and its tests) is left in place: without the link it is not used by the tool.
set -eu
TO="${1:-origin/stable-pre-core}"
cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "uncommitted changes: commit or stash them first"; exit 1; }
git fetch -q --tags origin
git checkout -q main
git pull -q --rebase origin main
git rev-parse -q --verify "$TO^{commit}" >/dev/null || { echo "unknown branch, tag or commit: $TO"; exit 1; }
# everything the published tool is built from or served as
FILES="app.html classic next taskpane.html src/arabic-eq src/build_addin.py src/visual src/omml src/classic CLAUDE.md .github/workflows/raqeem-core.yml"
for f in $FILES; do
  if git cat-file -e "$TO:$f" 2>/dev/null; then git rm -rq --ignore-unmatch -- "$f"; git checkout "$TO" -- "$f"
  else git rm -rq --ignore-unmatch -- "$f"; fi
done
git checkout HEAD -- src/rollback_to_stable.sh 2>/dev/null || true   # keep this script itself
if git diff --cached --quiet; then echo "main already matches $TO: nothing to roll back"; exit 0; fi
git commit -q -m "Roll back the live tool to $TO"
echo "committed: $(git log -1 --format='%h %s')"
echo "app.html is now byte-identical to $TO: $(git diff --quiet "$TO" HEAD -- app.html && echo yes || echo NO)"
echo "check it, then publish with: git push origin main"
