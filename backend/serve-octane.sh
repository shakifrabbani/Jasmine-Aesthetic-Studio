#!/usr/bin/env bash
# Real concurrent local dev server — replaces `php artisan serve`, which is
# single-threaded on Windows (no pcntl/fork) and serializes every request,
# turning a page that fires 6 API calls into 6x its actual latency. This
# spawns RoadRunner (Laravel Octane's server) directly with 4 PHP workers,
# bypassing `php artisan octane:start` because that command crashes on
# Windows (`Undefined constant SIGINT` — it references pcntl signal
# constants that don't exist there). See backend/README.md or memory for
# the full story.
cd "$(dirname "$0")"
APP_BASE_PATH="D:\Saloon\backend" ./rr.exe serve -c .rr.yaml
