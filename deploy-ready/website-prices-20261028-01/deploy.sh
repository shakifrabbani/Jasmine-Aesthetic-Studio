#!/usr/bin/env bash
# Release website-prices-20261028-01 — the Super Admin can choose whether the
# public website shows the prices of services and deals (Website CMS → Website
# Settings → "Prices on the website"). On by default: every site keeps its prices
# until it is turned off. Backend (one additive column), the admin panel and the
# public website.
#
# NOT in this release: the POS installer and the browser POS preview.
#
#   bash deploy.sh check     verify everything; changes nothing on the server
#   bash deploy.sh apply     back up (database + files), install, migrate, publish
#   bash deploy.sh rollback  put the previous code and front-ends back
set -euo pipefail
umask 0022
MODE="${1:-check}"
ROOT="${DEPLOY_ROOT:-/home/u628766551/domains/trendingnailbarbylaybs.com}"
REL="$ROOT/releases/website-prices-20261028-01"
APP="$ROOT/laravel_backend"
WEB="$ROOT/public_html"
SITE="${DEPLOY_SITE:-https://trendingnailbarbylaybs.com}"
MIGRATIONS=(2026_10_28_100000_add_show_service_prices_to_website_settings)
cd "$REL"

boot='require "vendor/autoload.php"; $a = require "bootstrap/app.php"; $a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'

verify() {
  sha256sum -c release.sha256
  rm -rf stage && mkdir stage && tar -xzf release.tar.gz -C stage
  cp preflight.php backend-manifest.json baseline.json changed.json stage/
  (cd stage && php preflight.php)
  (cd stage && php -r 'foreach (json_decode(file_get_contents("baseline.json"), true) as $f => $h) { if ($h === null) { echo $f, chr(10); } }') > stage/new-files.txt
  while IFS= read -r file; do php -l "stage/backend/$file" > /dev/null; done < stage/changed-files.txt
  echo "PHP_SYNTAX_OK"
  test -f stage/admin/index.html
  test -f stage/web/index.html
  test -f "$WEB/index.html"
  command -v mysqldump > /dev/null
  echo "MYSQLDUMP_OK"
  local pending
  pending=$(cd "$APP" && php artisan migrate:status --pending 2>/dev/null | grep -c Pending || true)
  echo "LIVE_PENDING_MIGRATIONS_BEFORE_INSTALL=$pending (expected 0)"
  test "$pending" = 0
  df -h "$ROOT" | tail -1
}

backup() {
  test ! -e files-before.tar.gz
  (umask 0077 && tar --force-local -czf files-before.tar.gz -C "$ROOT" -T stage/backup-files.txt)
  (umask 0077 && cd "$APP" && php -r "$boot"' $d = config("database.connections.mysql"); $q = fn ($v) => "\"".addcslashes((string) $v, "\"\\")."\""; echo "[client]", PHP_EOL, "host=", $q($d["host"]), PHP_EOL, "port=", $q($d["port"]), PHP_EOL, "user=", $q($d["username"]), PHP_EOL, "password=", $q($d["password"]), PHP_EOL;' > "$REL/mysql-backup.cnf")
  local db tables
  db=$(cd "$APP" && php -r "$boot"' echo config("database.connections.mysql.database");')
  (umask 0077 && mysqldump --defaults-extra-file=mysql-backup.cnf --single-transaction --quick --no-tablespaces "$db" | gzip -6 > database-before.sql.gz)
  rm -f mysql-backup.cnf
  gzip -t database-before.sql.gz
  tables=$(zcat database-before.sql.gz | grep -c '^CREATE TABLE')
  echo "DATABASE_BACKUP_OK tables=$tables"
  test "$tables" -ge 40
  chmod 600 files-before.tar.gz database-before.sql.gz
}

remove_added_files() { # code this release added; migration files stay (their column stays)
  while IFS= read -r file; do
    case "$file" in ''|database/migrations/*) ;; *) rm -f "$APP/$file" ;; esac
  done < <(tr -d '\r' < "$REL/stage/new-files.txt")
}

case "$MODE" in
check)
  verify
  echo "CHECK_OK — nothing on the server was changed"
  ;;

apply)
  test ! -e deployed.ok
  verify
  backup
  cd "$APP"
  php artisan down --retry=15
  restore_on_error() {
    # Code back as it was. The new column is additive (default: prices shown)
    # and is left in place: the previous code ignores it.
    tar --force-local -p -xzf "$REL/files-before.tar.gz" -C "$ROOT"
    remove_added_files
    php artisan config:cache || true
    php artisan route:cache || true
    php artisan up
    echo "APPLY_FAILED — previous code restored; database backup at $REL/database-before.sql.gz"
  }
  trap restore_on_error ERR
  while IFS= read -r file; do
    mkdir -p "$(dirname "$APP/$file")"
    cp "$REL/stage/backend/$file" "$APP/$file.new"
    chmod 644 "$APP/$file.new"
    mv "$APP/$file.new" "$APP/$file"
  done < "$REL/stage/changed-files.txt"
  for m in "${MIGRATIONS[@]}"; do php artisan migrate --force --path="database/migrations/$m.php"; done
  php artisan config:cache
  php artisan route:cache
  php artisan view:clear
  # The public settings are cached for a while: start from the new shape.
  php artisan cache:clear
  # Front-ends: new assets beside the old ones (an open tab keeps working), then the page shell.
  cp -R "$REL/stage/admin/assets/." "$WEB/admin-panel/assets/"
  cp "$REL/stage/admin/index.html" "$WEB/admin-panel/index.html.new"
  mv "$WEB/admin-panel/index.html.new" "$WEB/admin-panel/index.html"
  cp -R "$REL/stage/web/assets/." "$WEB/assets/"
  cp "$REL/stage/web/index.html" "$WEB/index.html.new"
  mv "$WEB/index.html.new" "$WEB/index.html"
  php artisan up
  trap - ERR
  if [ "${DEPLOY_SKIP_HTTP_SMOKE:-0}" != 1 ]; then
  curl -fsS "$SITE/backend/api/v1/ping" | grep -q pong
  curl -fsS "$SITE/backend/api/v1/public/settings" | grep -q '"show_service_prices":true'
  test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/")" = 200
  test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/services")" = 200
  test "$(curl -s -o /dev/null -w '%{http_code}' "$SITE/admin-panel/")" = 200
  fi
  php artisan migrate:status | grep -E "$(IFS='|'; echo "${MIGRATIONS[*]}")"
  touch "$REL/deployed.ok"
  echo "WEBSITE_PRICES_RELEASE_DEPLOYED"
  ;;

rollback)
  test -f files-before.tar.gz
  cd "$APP"
  php artisan down --retry=15
  trap 'echo "ROLLBACK_FAILED — the site is left in maintenance mode on purpose; fix the step above, then run rollback again (it is safe to repeat)"' ERR
  tar --force-local -p -xzf "$REL/files-before.tar.gz" -C "$ROOT"
  remove_added_files
  php artisan config:cache
  php artisan route:cache
  php artisan view:clear
  php artisan cache:clear
  php artisan up
  rm -f "$REL/deployed.ok"
  echo "ROLLED_BACK — previous code and front-ends restored; the added column is kept (harmless)"
  ;;

*)
  echo "usage: bash deploy.sh check|apply|rollback" >&2
  exit 2
  ;;
esac
