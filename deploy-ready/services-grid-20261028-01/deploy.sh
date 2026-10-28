#!/usr/bin/env bash
# Release services-grid-20261028-01 — website only: the Services page as a
# category-by-category grid of service pictures (four to a row).
# No backend, database, admin panel or POS change.
#   bash deploy.sh apply | rollback
set -euo pipefail
umask 0022
MODE=${1:-apply}
ROOT=/home/u628766551/domains/trendingnailbarbylaybs.com
WEB="$ROOT/public_html"
REL="$ROOT/releases/services-grid-20261028-01"
SITE=https://trendingnailbarbylaybs.com
cd "$REL"

case "$MODE" in
apply)
  sha256sum -c web.sha256
  test -f "$WEB/index.html"
  test ! -e index-before.html
  (umask 0077 && cp -p "$WEB/index.html" index-before.html)
  rm -rf stage && mkdir stage && tar -xzf web.tar.gz -C stage
  test -f stage/index.html && test -d stage/assets
  # New hashed assets beside the old ones (a page already open keeps working), then the page shell.
  cp -R stage/assets/. "$WEB/assets/"
  cp stage/index.html "$WEB/index.html.new"
  chmod 644 "$WEB/index.html.new"
  mv "$WEB/index.html.new" "$WEB/index.html"
  rm -rf stage
  for p in / /services /deals /book-appointment; do test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE$p")" = 200; done
  grep -o 'assets/index-[A-Za-z0-9_-]*\.js' "$WEB/index.html"
  echo SERVICES_GRID_PUBLISHED
  ;;
rollback)
  test -f index-before.html
  cp index-before.html "$WEB/index.html.new"
  chmod 644 "$WEB/index.html.new"
  mv "$WEB/index.html.new" "$WEB/index.html"
  rm -f index-before.html
  echo ROLLED_BACK_TO_PREVIOUS_PAGE
  ;;
*) echo "usage: deploy.sh apply|rollback"; exit 2 ;;
esac
