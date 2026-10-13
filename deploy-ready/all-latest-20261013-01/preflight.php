<?php
declare(strict_types=1);
$root = '/home/u628766551/domains/purple-cat-180050.hostingersite.com';
$desired = json_decode(file_get_contents(__DIR__.'/backend-manifest.json'), true, 512, JSON_THROW_ON_ERROR);
$baseline = json_decode(file_get_contents(__DIR__.'/baseline.json'), true, 512, JSON_THROW_ON_ERROR);
$changed = json_decode(file_get_contents(__DIR__.'/changed.json'), true, 512, JSON_THROW_ON_ERROR);
$backup = ['public_html/index.html', 'public_html/admin-panel/index.html', 'laravel_backend/.env', 'laravel_backend/bootstrap/cache/config.php'];
foreach ($desired as $file => $hash) {
    $staged = __DIR__.'/backend/'.$file;
    if (hash('sha256', str_replace("\r\n", "\n", file_get_contents($staged))) !== $hash) throw new RuntimeException('Staged file changed: '.$file);
    $live = $root.'/laravel_backend/'.$file;
    $liveHash = is_file($live) ? hash('sha256', str_replace("\r\n", "\n", file_get_contents($live))) : null;
    if ($liveHash !== $baseline[$file]) throw new RuntimeException('Live source changed after comparison: '.$file);
    if (in_array($file, $changed, true) && is_file($live)) $backup[] = 'laravel_backend/'.$file;
}
file_put_contents(__DIR__.'/backup-files.txt', implode("\n", array_filter($backup, fn ($file) => is_file($root.'/'.$file)))."\n");
file_put_contents(__DIR__.'/changed-files.txt', implode("\n", $changed)."\n");
echo 'PREFLIGHT_OK '.count($changed).' pending files'.PHP_EOL;
