#!/usr/bin/env bash
# Release cash-register-20261019-01 — POS 1.5.0: Day Open / Counter Close,
# billing tabs, offline-first till; discounts only through coupons (made by
# the Super Admin, or by a Branch Admin for their own branch); plus the POS
# requirements release (menu-only bills, open-price category, coupons,
# required client/served-by, black receipts, ROBONEX credit).
#
#   bash deploy.sh check     verify everything; changes nothing on the server
#   bash deploy.sh apply     back up, install, migrate, publish POS 1.5.0
#   bash deploy.sh rollback  put the previous code and front-ends back
#
# Upload next to this script: release.tar.gz, release.sha256, preflight.php,
# backend-manifest.json, baseline.json, changed.json,
# Trending-Nail-Bar-POS-Setup-1.5.0.exe (+ .blockmap).
set -euo pipefail
# Web files must stay world-readable (the web server reads them); backups and
# the database credentials file are made owner-only explicitly below.
umask 0022
MODE="${1:-check}"
ROOT="${DEPLOY_ROOT:-/home/u628766551/domains/trendingnailbarbylaybs.com}"   # override only for a local rehearsal
REL="$ROOT/releases/cash-register-20261019-01"
APP="$ROOT/laravel_backend"
WEB="$ROOT/public_html"
SITE="${DEPLOY_SITE:-https://trendingnailbarbylaybs.com}"
EXE=Trending-Nail-Bar-POS-Setup-1.5.0.exe
MIGRATIONS=(2026_10_18_100000_pos_pricing_coupons_and_served_by 2026_10_19_100000_add_cash_register_tabs_and_offline_sync 2026_10_19_110000_add_owner_branch_to_coupons)
cd "$REL"

set_env() { # KEY VALUE — replace or append one .env line
  if grep -q "^$1=" "$APP/.env"; then sed -i "s|^$1=.*|$1=$2|" "$APP/.env"; else printf '%s=%s\n' "$1" "$2" >> "$APP/.env"; fi
}

boot='require "vendor/autoload.php"; $a = require "bootstrap/app.php"; $a->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();'

verify() {
  sha256sum -c release.sha256
  rm -rf stage && mkdir stage && tar -xzf release.tar.gz -C stage
  cp preflight.php backend-manifest.json baseline.json changed.json stage/
  (cd stage && php preflight.php)
  # The files this release adds (absent on live before it).
  (cd stage && php -r 'foreach (json_decode(file_get_contents("baseline.json"), true) as $f => $h) { if ($h === null) { echo $f, chr(10); } }') > stage/new-files.txt
  while IFS= read -r file; do php -l "stage/backend/$file" > /dev/null; done < stage/changed-files.txt
  echo "PHP_SYNTAX_OK"
  test -f stage/admin/index.html
  test -f stage/pos-preview/index.html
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
  # Database: mysqldump from the shell (PHP cannot spawn processes on this host).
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

remove_added_files() { # code this release added; migration files stay (their tables stay)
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
    # Code back as it was. The schema changes are additive (new tables and
    # nullable columns) and are left in place: the previous code ignores them.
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
  # Tills still on 1.4.x keep selling until each is updated; set to true once all run 1.5.0.
  set_env POS_REQUIRE_CASH_SESSION false
  set_env POS_APP_VERSION 1.5.0
  set_env POS_APP_DOWNLOAD_URL "$SITE/downloads/$EXE"
  php artisan config:cache
  php artisan route:cache
  php artisan view:clear
  # Front-ends: new assets beside the old ones (an open tab keeps working), then index.html.
  cp -R "$REL/stage/admin/assets/." "$WEB/admin-panel/assets/"
  cp "$REL/stage/admin/index.html" "$WEB/admin-panel/index.html.new"
  mv "$WEB/admin-panel/index.html.new" "$WEB/admin-panel/index.html"
  cp -R "$REL/stage/pos-preview/assets/." "$WEB/pos-preview/assets/"
  cp "$REL/stage/pos-preview/index.html" "$WEB/pos-preview/index.html.new"
  mv "$WEB/pos-preview/index.html.new" "$WEB/pos-preview/index.html"
  mkdir -p "$WEB/downloads"
  cp "$REL/$EXE" "$WEB/downloads/$EXE.new"
  chmod 644 "$WEB/downloads/$EXE.new"
  mv "$WEB/downloads/$EXE.new" "$WEB/downloads/$EXE"
  if [ -f "$REL/$EXE.blockmap" ]; then cp "$REL/$EXE.blockmap" "$WEB/downloads/"; chmod 644 "$WEB/downloads/$EXE.blockmap"; fi
  php artisan up
  trap - ERR
  # Smoke: the API answers, a till endpoint needs a login, the installer downloads.
  if [ "${DEPLOY_SKIP_HTTP_SMOKE:-0}" != 1 ]; then
  curl -fsS "$SITE/backend/api/v1/ping" | grep -q pong
  test "$(curl -s -o /dev/null -w '%{http_code}' -H 'Accept: application/json' "$SITE/backend/api/v1/pos/counter?device_id=smoke")" = 401
  test "$(curl -s -o /dev/null -w '%{http_code}' -I "$SITE/downloads/$EXE")" = 200
  fi
  php artisan migrate:status | grep -E "$(IFS='|'; echo "${MIGRATIONS[*]}")"
  touch "$REL/deployed.ok"
  echo "CASH_REGISTER_RELEASE_DEPLOYED"
  ;;

rollback)
  test -f files-before.tar.gz
  cd "$APP"
  php artisan down --retry=15
  # A half-restored app must not serve: on any failure it stays in maintenance.
  trap 'echo "ROLLBACK_FAILED — the site is left in maintenance mode on purpose; fix the step above, then run rollback again (it is safe to repeat)"' ERR
  tar --force-local -p -xzf "$REL/files-before.tar.gz" -C "$ROOT"
  # The new tables and their records (counter sessions, cash movements) are
  # KEPT — they are financial records; the previous code simply ignores them.
  remove_added_files
  php artisan config:cache
  php artisan route:cache
  php artisan view:clear
  php artisan up
  rm -f "$REL/deployed.ok"
  echo "ROLLED_BACK — previous code and front-ends restored; schema and all records kept"
  ;;

*)
  echo "usage: bash deploy.sh check|apply|rollback" >&2
  exit 2
  ;;
esac
