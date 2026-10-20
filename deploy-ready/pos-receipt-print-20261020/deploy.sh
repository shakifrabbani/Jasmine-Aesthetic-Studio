#!/usr/bin/env bash
# Release pos-receipt-print-20261020 — POS 1.5.5 (replaces 1.5.4, which was
# never published): receipts print on the printer driver's own roll paper
# (the POS-80 driver cut a made-up page size to the middle 48 mm, and printed
# a 48 mm one blank), and the bill's text is Tahoma 13px with grouped phone
# numbers (Consolas 11px digits filled in: 9 and 0 read as 8); the footer
# has "Powered by" in the left corner and ROBONEX centred.
# No backend code or database change: the installer, the POS preview and
# POS_APP_VERSION / POS_APP_DOWNLOAD_URL only.
#
#   bash deploy.sh check     verify; changes nothing
#   bash deploy.sh apply     publish 1.5.5 (the site stays up)
#   bash deploy.sh rollback  back to 1.5.3 in .env and the old preview
#
# Upload next to this script: release.tar.gz, release.sha256,
# Trending-Nail-Bar-POS-Setup-1.5.5.exe (+ .blockmap).
set -euo pipefail
umask 0022 # web files must stay readable; the backup is made owner-only below
MODE="${1:-check}"
ROOT="${DEPLOY_ROOT:-/home/u628766551/domains/trendingnailbarbylaybs.com}"
REL="$ROOT/releases/pos-receipt-print-20261020"
APP="$ROOT/laravel_backend"
WEB="$ROOT/public_html"
SITE="${DEPLOY_SITE:-https://trendingnailbarbylaybs.com}"
EXE=Trending-Nail-Bar-POS-Setup-1.5.5.exe
cd "$REL"

set_env() {
  if grep -q "^$1=" "$APP/.env"; then sed -i "s|^$1=.*|$1=$2|" "$APP/.env"; else printf '%s=%s\n' "$1" "$2" >> "$APP/.env"; fi
}

verify() {
  sha256sum -c release.sha256
  rm -rf stage && mkdir stage && tar -xzf release.tar.gz -C stage
  test -f stage/pos-preview/index.html
  grep -q '^POS_APP_VERSION=1.5.3' "$APP/.env" || { echo "live POS_APP_VERSION is not 1.5.3:"; grep '^POS_APP_VERSION' "$APP/.env"; exit 1; }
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
  (umask 0077 && tar --force-local -czf files-before.tar.gz -C "$ROOT" laravel_backend/.env laravel_backend/bootstrap/cache/config.php public_html/pos-preview/index.html)
  mkdir -p "$WEB/downloads"
  cp "$REL/$EXE" "$WEB/downloads/$EXE.new" && chmod 644 "$WEB/downloads/$EXE.new" && mv "$WEB/downloads/$EXE.new" "$WEB/downloads/$EXE"
  if [ -f "$REL/$EXE.blockmap" ]; then cp "$REL/$EXE.blockmap" "$WEB/downloads/" && chmod 644 "$WEB/downloads/$EXE.blockmap"; fi
  cp -R "$REL/stage/pos-preview/assets/." "$WEB/pos-preview/assets/"
  cp "$REL/stage/pos-preview/index.html" "$WEB/pos-preview/index.html.new" && mv "$WEB/pos-preview/index.html.new" "$WEB/pos-preview/index.html"
  find "$WEB/pos-preview" "$WEB/downloads" -type d -exec chmod 755 {} + && find "$WEB/pos-preview" "$WEB/downloads" -type f -exec chmod 644 {} +
  set_env POS_APP_VERSION 1.5.5
  set_env POS_APP_DOWNLOAD_URL "$SITE/downloads/$EXE"
  (cd "$APP" && php artisan config:cache)
  if [ "${DEPLOY_SKIP_HTTP_SMOKE:-0}" != 1 ]; then
    test "$(curl -s -o /dev/null -w '%{http_code}' -I "$SITE/downloads/$EXE")" = 200
    test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/pos-preview/")" = 200
    curl -fsS "$SITE/backend/api/v1/ping" | grep -q pong
  fi
  touch deployed.ok
  echo "POS_1_5_5_PUBLISHED"
  ;;
rollback)
  test -f files-before.tar.gz
  tar --force-local -p -xzf files-before.tar.gz -C "$ROOT"
  (cd "$APP" && php artisan config:cache)
  rm -f deployed.ok
  echo "ROLLED_BACK — .env and the preview point at 1.5.3 again (the 1.5.5 installer file stays in downloads)"
  ;;
*)
  echo "usage: bash deploy.sh check|apply|rollback" >&2
  exit 2
  ;;
esac
