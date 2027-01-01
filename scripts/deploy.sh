#!/bin/sh
# dist를 gh-pages 브랜치에 올린다.
set -e
cd "$(dirname "$0")/.."
if grep -rnE "sb_secret_|service_role['\"]" src; then echo 'secret 키가 코드에 있습니다. 배포를 멈춥니다.'; exit 1; fi
npm run build
url=$(git remote get-url origin); name=$(git config user.name); email=$(git config user.email); rev=$(git rev-parse --short HEAD)
touch dist/.nojekyll
cd dist
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$email" commit -q -m "Deploy $rev" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
git push -q -f "$url" gh-pages
rm -rf .git
