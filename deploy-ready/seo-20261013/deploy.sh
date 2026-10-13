#!/usr/bin/env bash
# Publishes the website build with the SEO changes (static page shell,
# site-name structured data, stable homepage heading, sitemap dates).
# Website only — the backend, admin panel and POS are not touched.
#   bash deploy.sh
set -euo pipefail

ROOT="$HOME/domains/trendingnailbarbylaybs.com"
WEB="$ROOT/public_html"
REL="$(cd "$(dirname "$0")" && pwd)"
BAK="$ROOT/backups/seo-20261013"

test -f "$WEB/index.html"
test -f "$REL/web.tar.gz"

mkdir -p "$BAK"
chmod 700 "$BAK"
if [ ! -f "$BAK/web-before.tar.gz" ]; then
  tar -czf "$BAK/web-before.tar.gz" -C "$WEB" index.html sitemap.xml
fi

STAGE="$REL/stage"
rm -rf "$STAGE"
mkdir "$STAGE"
tar -xzf "$REL/web.tar.gz" -C "$STAGE"
# New hashed assets first, the HTML that names them last.
cp -R "$STAGE/public/assets/." "$WEB/assets/"
cp "$STAGE/public/sitemap.xml" "$WEB/sitemap.xml.new" && mv "$WEB/sitemap.xml.new" "$WEB/sitemap.xml"
cp "$STAGE/public/index.html" "$WEB/index.html.new" && mv "$WEB/index.html.new" "$WEB/index.html"
rm -rf "$STAGE"

grep -o 'assets/index-[A-Za-z0-9_-]*\.js' "$WEB/index.html"
echo SEO_RELEASE_DONE
