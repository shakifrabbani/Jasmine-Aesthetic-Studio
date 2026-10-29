#!/usr/bin/env bash
# Release pos-1.6.1-20261029-01 — POS 1.6.1: the same service or deal can be on
# a bill any number of times (tap = one more, a quantity on the bill line).
# Publishes the installer, points the admin panel's POS Logins page (version +
# Download button) at it, and adds the server's backstop of 100 services per
# bill (one backend file). No database change; the site stays up.
#
#   bash deploy.sh check     verify; changes nothing
#   bash deploy.sh apply     back up, publish 1.6.1
#   bash deploy.sh rollback  back to 1.6.0 in .env and the previous code
#
# Upload next to this script: release.tar.gz, release.sha256, preflight.php,
# backend-manifest.json, baseline.json, changed.json, exe.sha256,
# Trending-Nail-Bar-POS-Setup-1.6.1.exe (+ .blockmap).
set -euo pipefail
umask 0022 # web files must stay readable; the backup is made owner-only below
MODE="${1:-check}"
ROOT="${DEPLOY_ROOT:-/home/u628766551/domains/trendingnailbarbylaybs.com}"
REL="$ROOT/releases/pos-1.6.1-20261029-01"
APP="$ROOT/laravel_backend"
WEB="$ROOT/public_html"
SITE="${DEPLOY_SITE:-https://trendingnailbarbylaybs.com}"
EXE=Trending-Nail-Bar-POS-Setup-1.6.1.exe
cd "$REL"

set_env() {
  if grep -q "^$1=" "$APP/.env"; then sed -i "s|^$1=.*|$1=$2|" "$APP/.env"; else printf '%s=%s\n' "$1" "$2" >> "$APP/.env"; fi
}

verify() {
  sha256sum -c release.sha256
  sha256sum -c exe.sha256
  rm -rf stage && mkdir stage && tar -xzf release.tar.gz -C stage
  cp preflight.php backend-manifest.json baseline.json changed.json stage/
  (cd stage && php preflight.php)
  while IFS= read -r file; do php -l "stage/backend/$file" > /dev/null; done < stage/changed-files.txt
  echo "PHP_SYNTAX_OK"
  grep -q '^POS_APP_VERSION=1.6.0' "$APP/.env" || { echo "live POS_APP_VERSION is not 1.6.0:"; grep '^POS_APP_VERSION' "$APP/.env"; exit 1; }
  test -f "$WEB/downloads/Trending-Nail-Bar-POS-Setup-1.6.0.exe"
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
  # Everything this release touches, as it is now — rollback puts exactly this back.
  (umask 0077 && tar --force-local -czf files-before.tar.gz -C "$ROOT" -T stage/backup-files.txt)
  restore_on_error() {
    tar --force-local -p -xzf "$REL/files-before.tar.gz" -C "$ROOT"
    (cd "$APP" && php artisan config:cache) || true
    echo "APPLY_FAILED — .env and the code are back as they were"
  }
  trap restore_on_error ERR
  while IFS= read -r file; do
    mkdir -p "$(dirname "$APP/$file")"
    cp "$REL/stage/backend/$file" "$APP/$file.new"
    chmod 644 "$APP/$file.new"
    mv "$APP/$file.new" "$APP/$file"
  done < "$REL/stage/changed-files.txt"
  mkdir -p "$WEB/downloads"
  cp "$REL/$EXE" "$WEB/downloads/$EXE.new" && chmod 644 "$WEB/downloads/$EXE.new" && mv "$WEB/downloads/$EXE.new" "$WEB/downloads/$EXE"
  if [ -f "$REL/$EXE.blockmap" ]; then cp "$REL/$EXE.blockmap" "$WEB/downloads/" && chmod 644 "$WEB/downloads/$EXE.blockmap"; fi
  set_env POS_APP_VERSION 1.6.1
  set_env POS_APP_DOWNLOAD_URL "$SITE/downloads/$EXE"
  (cd "$APP" && php artisan config:cache)
  trap - ERR
  if [ "${DEPLOY_SKIP_HTTP_SMOKE:-0}" != 1 ]; then
    test "$(curl -s -o /dev/null -w '%{http_code}' -I "$SITE/downloads/$EXE")" = 200
    curl -fsS "$SITE/backend/api/v1/ping" | grep -q pong
    test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/pos-preview/")" = 200
    test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/admin-panel/")" = 200
  fi
  grep -E '^POS_APP_(VERSION|DOWNLOAD_URL)=' "$APP/.env"
  touch deployed.ok
  echo "POS_1_6_1_PUBLISHED"
  ;;
rollback)
  test -f files-before.tar.gz
  tar --force-local -p -xzf files-before.tar.gz -C "$ROOT"
  (cd "$APP" && php artisan config:cache)
  rm -f deployed.ok
  echo "ROLLED_BACK — .env and the code are back at 1.6.0 (the 1.6.1 installer file stays in downloads, unlinked)"
  ;;
*)
  echo "usage: bash deploy.sh check|apply|rollback" >&2
  exit 2
  ;;
esac
