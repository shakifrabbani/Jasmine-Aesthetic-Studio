#!/usr/bin/env bash
set -euo pipefail
ROOT=/home/u628766551/domains/purple-cat-180050.hostingersite.com
REL="$ROOT/releases/all-latest-20261013-01"
APP="$ROOT/laravel_backend"
cd "$REL"
test ! -e deployed.ok
test ! -e files-before.tar.gz
sha256sum -c release.sha256
tar -xzf release.tar.gz
php preflight.php
while IFS= read -r file; do php -l "backend/$file"; done < changed-files.txt
php backup.php
tar -czf files-before.tar.gz -C "$ROOT" -T backup-files.txt
chmod 600 files-before.tar.gz database-before.sql.gz
gzip -t database-before.sql.gz
cd "$APP"
php artisan down --retry=15
restore_on_error() {
  if [ "${INSTALLED:-0}" != 1 ]; then tar -xzf "$REL/files-before.tar.gz" -C "$ROOT"; fi
  php artisan up
}
trap restore_on_error EXIT
# The nullable column is backward compatible, so install it before new callers.
cp "$REL/backend/database/migrations/2026_10_13_100000_add_idempotency_key_to_invoices_table.php" database/migrations/
php artisan migrate --force --path=database/migrations/2026_10_13_100000_add_idempotency_key_to_invoices_table.php
while IFS= read -r file; do
  cp "$REL/backend/$file" "$APP/$file.new"
  chmod 644 "$APP/$file.new"
  mv "$APP/$file.new" "$APP/$file"
done < "$REL/changed-files.txt"
php artisan config:cache
php artisan route:cache
cp -R "$REL/admin/assets/." "$ROOT/public_html/admin-panel/assets/"
cp "$REL/admin/favicon-tnb-v2.svg" "$ROOT/public_html/admin-panel/favicon-tnb-v2.svg"
cp -R "$REL/public/assets/." "$ROOT/public_html/assets/"
cp "$REL/public/favicon-tnb-v2.svg" "$ROOT/public_html/favicon-tnb-v2.svg"
cp "$REL/admin/index.html" "$ROOT/public_html/admin-panel/index.html.new"
mv "$ROOT/public_html/admin-panel/index.html.new" "$ROOT/public_html/admin-panel/index.html"
cp "$REL/public/index.html" "$ROOT/public_html/index.html.new"
mv "$ROOT/public_html/index.html.new" "$ROOT/public_html/index.html"
INSTALLED=1
php artisan up
trap - EXIT
touch "$REL/deployed.ok"
printf '%s\n' 'ALL_LATEST_WEB_BACKEND_DEPLOYED'
