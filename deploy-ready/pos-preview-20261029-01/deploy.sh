#!/usr/bin/env bash
# Release pos-preview-20261029-01 — the browser POS preview only: the same
# service or deal can be put on a bill any number of times (tap = one more,
# a quantity on the bill line), like a product.
# No backend, database, admin panel, website or installer change — the live
# server already accepts a service repeated in a sale.
#
#   bash deploy.sh check     verify; changes nothing
#   bash deploy.sh apply     publish the preview (the site stays up)
#   bash deploy.sh rollback  put the previous preview page back
set -euo pipefail
umask 0022 # web files must stay readable; the backup is made owner-only below
MODE="${1:-check}"
ROOT="${DEPLOY_ROOT:-/home/u628766551/domains/trendingnailbarbylaybs.com}"
REL="$ROOT/releases/pos-preview-20261029-01"
WEB="$ROOT/public_html"
SITE="${DEPLOY_SITE:-https://trendingnailbarbylaybs.com}"
cd "$REL"

verify() {
  sha256sum -c release.sha256
  rm -rf stage && mkdir stage && tar -xzf release.tar.gz -C stage
  test -f stage/pos-preview/index.html
  test -d stage/pos-preview/assets
  test -f "$WEB/pos-preview/index.html"
  echo "CHECK_OK"
}

case "$MODE" in
check)
  verify
  echo "nothing on the server was changed"
  ;;
apply)
  test ! -e deployed.ok
  verify
  test ! -e files-before.tar.gz
  (umask 0077 && tar --force-local -czf files-before.tar.gz -C "$ROOT" public_html/pos-preview/index.html)
  # New hashed assets beside the old ones (a till page already open keeps working), then the page shell.
  cp -R "$REL/stage/pos-preview/assets/." "$WEB/pos-preview/assets/"
  cp "$REL/stage/pos-preview/index.html" "$WEB/pos-preview/index.html.new"
  mv "$WEB/pos-preview/index.html.new" "$WEB/pos-preview/index.html"
  find "$WEB/pos-preview" -type d -exec chmod 755 {} + && find "$WEB/pos-preview" -type f -exec chmod 644 {} +
  if [ "${DEPLOY_SKIP_HTTP_SMOKE:-0}" != 1 ]; then
    test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/pos-preview/")" = 200
    curl -fsS "$SITE/backend/api/v1/ping" | grep -q pong
  fi
  grep -o 'assets/index-[A-Za-z0-9_-]*\.js' "$WEB/pos-preview/index.html"
  touch deployed.ok
  echo "POS_PREVIEW_PUBLISHED"
  ;;
rollback)
  test -f files-before.tar.gz
  tar --force-local -p -xzf files-before.tar.gz -C "$ROOT"
  rm -f deployed.ok
  echo "ROLLED_BACK — the previous preview page is back (the new assets stay beside the old, unused)"
  ;;
*)
  echo "usage: bash deploy.sh check|apply|rollback" >&2
  exit 2
  ;;
esac
