#!/usr/bin/env bash
#
# Invoice integrity release (2026-10-13). Run on the server from the folder
# this archive was extracted into:
#
#   bash deploy.sh check      read-only pre-flight: paths, PHP, and that every
#                             file about to be replaced is the version this
#                             release was built on (no surprises overwritten)
#   bash deploy.sh apply      backup (database + replaced files), then install
#   bash deploy.sh rollback   put the previous files back and drop the new column
#
# Nothing is deleted from the database. The only schema change is one new
# nullable column (invoices.idempotency_key); no existing row is modified.
set -euo pipefail

DOMAIN="purple-cat-180050.hostingersite.com"
STAMP="invoice-integrity-20261013-01"
MIGRATION="database/migrations/2026_10_13_100000_add_idempotency_key_to_invoices_table.php"

BASE="$HOME/domains/$DOMAIN"
APP="$BASE/laravel_backend"
WEB="$BASE/public_html"
ADMIN="$WEB/admin-panel"
BACKUP="$BASE/backups/$STAMP"
REL="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODE="${1:-check}"

say()  { printf '%s\n' "$*"; }
fail() { printf 'ABORT: %s\n' "$*" >&2; exit 1; }
# Line-ending-insensitive hash: files reach the server from Windows and Linux.
hash_of() { tr -d '\r' < "$1" | sha256sum | cut -d' ' -f1; }

preflight() {
  [ -f "$APP/artisan" ]        || fail "no Laravel app at $APP"
  [ -f "$ADMIN/index.html" ]   || fail "no admin panel at $ADMIN"
  [ -f "$REL/baseline.sha256" ] && [ -d "$REL/backend" ] && [ -f "$REL/admin/index.html" ] || fail "release is incomplete in $REL"
  command -v php >/dev/null    || fail "php not on PATH"

  say "App:    $APP"
  say "Admin:  $ADMIN"
  say "PHP:    $(php -r 'echo PHP_VERSION;')   Laravel: $(cd "$APP" && php artisan --version 2>/dev/null | head -1)"

  local drift=0 state
  while read -r expected path; do
    [ -n "$path" ] || continue
    if [ "$expected" = "NEW" ]; then
      if [ ! -e "$APP/$path" ]; then state="new"
      elif [ "$(hash_of "$APP/$path")" = "$(hash_of "$REL/backend/$path")" ]; then state="already installed"
      else state="UNEXPECTED: exists with different content"; drift=1; fi
    else
      [ -f "$APP/$path" ] || { say "  MISSING   $path"; drift=1; continue; }
      local live; live="$(hash_of "$APP/$path")"
      if   [ "$live" = "$expected" ]; then state="as expected"
      elif [ "$live" = "$(hash_of "$REL/backend/$path")" ]; then state="already installed"
      else state="DRIFT: differs from the version this release was built on"; drift=1; fi
    fi
    printf '  %-34s %s\n' "$state" "$path"
  done < "$REL/baseline.sha256"

  [ "$drift" -eq 0 ] || fail "the server's code is not what this release expects (see above). Nothing was changed."
  say "Pre-flight passed."
}

env_value() { grep -E "^$1=" "$APP/.env" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"; }

backup() {
  command -v mysqldump >/dev/null || fail "mysqldump not available — refusing to migrate without a database backup"
  mkdir -p "$BACKUP"
  chmod 700 "$BACKUP"

  local cnf; cnf="$(mktemp)"; chmod 600 "$cnf"
  printf '[client]\nhost=%s\nport=%s\nuser=%s\npassword="%s"\n' \
    "$(env_value DB_HOST)" "$(env_value DB_PORT)" "$(env_value DB_USERNAME)" "$(env_value DB_PASSWORD)" > "$cnf"
  mysqldump --defaults-extra-file="$cnf" --single-transaction --no-tablespaces "$(env_value DB_DATABASE)" | gzip > "$BACKUP/database.sql.gz"
  rm -f "$cnf"
  [ "$(gzip -dc "$BACKUP/database.sql.gz" | grep -c 'CREATE TABLE')" -gt 10 ] || fail "database backup looks empty — stopping before any change"
  say "Database backed up: $BACKUP/database.sql.gz ($(du -h "$BACKUP/database.sql.gz" | cut -f1))"

  # The exact files about to be replaced (new files have nothing to keep).
  if [ ! -f "$BACKUP/backend-before.tar.gz" ]; then
    (cd "$APP" && awk '$1 != "NEW" {print $2}' "$REL/baseline.sha256" | tar -czf "$BACKUP/backend-before.tar.gz" -T -)
    cp -p "$ADMIN/index.html" "$BACKUP/admin-index-before.html"
  fi
  say "Replaced files backed up in $BACKUP"
}

apply() {
  preflight
  backup

  cd "$APP"
  php artisan down --retry=15 >/dev/null
  trap 'cd "$APP" && php artisan up >/dev/null; say "Site is back up."' EXIT

  (cd "$REL/backend" && find . -type f -print0 | while IFS= read -r -d '' file; do
     mkdir -p "$APP/$(dirname "$file")"
     cp -f "$file" "$APP/$file"
   done)
  say "Backend files installed."

  php artisan migrate --force
  php artisan tinker --execute='exit(Illuminate\Support\Facades\Schema::hasColumn("invoices", "idempotency_key") ? 0 : 1);' >/dev/null \
    || fail "migration did not add invoices.idempotency_key — run: bash deploy.sh rollback"

  # New hashed assets first, the page that points at them last: a browser
  # never loads an index.html whose script is not there yet. Old assets stay,
  # so a tab left open on the previous build keeps working until refreshed.
  cp -f "$REL"/admin/assets/* "$ADMIN/assets/"
  cp -f "$REL/admin/index.html" "$ADMIN/index.html.new" && mv -f "$ADMIN/index.html.new" "$ADMIN/index.html"
  say "Admin panel installed."

  php artisan up >/dev/null
  trap - EXIT
  say "Site is back up."
  verify
}

verify() {
  cd "$APP"
  say "--- verification"
  php artisan migrate:status | grep -E "idempotency_key" || fail "migration not recorded"
  say "API ping:    $(curl -s -m 20 "https://$DOMAIN/backend/api/v1/ping" || echo 'no response')"
  say "Guest check: HTTP $(curl -s -m 20 -o /dev/null -w '%{http_code}' -H 'Accept: application/json' "https://$DOMAIN/backend/api/v1/invoices") (401 expected: invoices need a login)"
  say "Admin page:  $(curl -s -m 20 "https://$DOMAIN/admin-panel/" | grep -o 'assets/index-[A-Za-z0-9_-]*\.js' | head -1)"
  say "--- read-only reconciliation of the live books (php artisan invoices:audit)"
  php artisan invoices:audit || true
}

rollback() {
  [ -f "$BACKUP/backend-before.tar.gz" ] || fail "no backup at $BACKUP — nothing to roll back to"
  cd "$APP"
  php artisan down --retry=15 >/dev/null
  trap 'cd "$APP" && php artisan up >/dev/null' EXIT
  php artisan migrate:rollback --path="$MIGRATION" --force || true
  tar -xzf "$BACKUP/backend-before.tar.gz" -C "$APP"
  awk '$1 == "NEW" {print $2}' "$REL/baseline.sha256" | while read -r path; do rm -f "$APP/$path"; done
  cp -f "$BACKUP/admin-index-before.html" "$ADMIN/index.html"
  php artisan up >/dev/null
  trap - EXIT
  say "Rolled back to the previous code. The database backup is still at $BACKUP/database.sql.gz (not restored — no data was changed by this release)."
}

case "$MODE" in
  check)    preflight ;;
  apply)    apply ;;
  verify)   verify ;;
  rollback) rollback ;;
  *)        fail "usage: bash deploy.sh check|apply|verify|rollback" ;;
esac
