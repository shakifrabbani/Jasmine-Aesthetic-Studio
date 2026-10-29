<?php

declare(strict_types=1);

/*
 * Refuses to go on unless every live file this release replaces is exactly
 * the version this release was built against (the committed one), and every
 * file it adds does not exist yet. A file changed on the server since then
 * stops the release instead of being overwritten.
 */
$root = getenv('DEPLOY_ROOT') ?: '/home/u628766551/domains/trendingnailbarbylaybs.com';
$desired = json_decode(file_get_contents(__DIR__.'/backend-manifest.json'), true, 512, JSON_THROW_ON_ERROR);
$baseline = json_decode(file_get_contents(__DIR__.'/baseline.json'), true, 512, JSON_THROW_ON_ERROR);
$changed = json_decode(file_get_contents(__DIR__.'/changed.json'), true, 512, JSON_THROW_ON_ERROR);
$hash = fn (string $path) => hash('sha256', str_replace("\r\n", "\n", file_get_contents($path)));

$problems = [];
$backup = ['laravel_backend/.env', 'laravel_backend/bootstrap/cache/config.php', 'laravel_backend/bootstrap/cache/routes-v7.php', 'public_html/admin-panel/index.html', 'public_html/pos-preview/index.html', 'public_html/index.html'];
foreach ($changed as $file) {
    $staged = __DIR__.'/backend/'.$file;
    if (! is_file($staged) || $hash($staged) !== $desired[$file]) {
        $problems[] = 'staged file differs from the manifest: '.$file;
        continue;
    }
    $live = $root.'/laravel_backend/'.$file;
    $liveHash = is_file($live) ? $hash($live) : null;
    if ($liveHash !== $baseline[$file]) {
        $problems[] = ($baseline[$file] === null ? 'already exists on live: ' : 'live differs from the release base: ').$file;
    }
    if (is_file($live)) {
        $backup[] = 'laravel_backend/'.$file;
    }
}
if ($problems !== []) {
    fwrite(STDERR, "PREFLIGHT_FAILED\n  ".implode("\n  ", $problems)."\n");
    exit(1);
}

file_put_contents(__DIR__.'/backup-files.txt', implode("\n", array_values(array_filter($backup, fn ($f) => is_file($root.'/'.$f))))."\n");
file_put_contents(__DIR__.'/changed-files.txt', implode("\n", $changed)."\n");
echo 'PREFLIGHT_OK '.count($changed).' backend files ('.count(array_filter($baseline, fn ($h) => $h === null))." new), live matches the release base\n";
