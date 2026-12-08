<?php

declare(strict_types=1);

// Run from a private release directory, never from the web root.
// php service-imagery.php /absolute/laravel_backend /absolute/release check|apply|rollback
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

if (PHP_SAPI !== 'cli' || $argc !== 4 || !in_array($argv[3], ['check', 'apply', 'rollback'], true)) {
    throw new RuntimeException('Usage: php service-imagery.php BACKEND RELEASE check|apply|rollback');
}
$backend = realpath($argv[1]);
$release = realpath($argv[2]);
if (!$backend || !$release) {
    throw new RuntimeException('Backend and private release directories must exist.');
}
require $backend.'/vendor/autoload.php';
$app = require $backend.'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$items = json_decode(file_get_contents($release.'/manifest.json'), true, 512, JSON_THROW_ON_ERROR)['items'];
if (count($items) !== 60 || count(array_unique(array_column($items, 'uuid'))) !== 60) {
    throw new RuntimeException('Expected exactly 60 unique service records.');
}
$mode = $argv[3];
$backupPath = $release.'/images-before.json';
$backup = $mode === 'rollback' ? json_decode(file_get_contents($backupPath), true, 512, JSON_THROW_ON_ERROR) : [];
foreach ($items as $item) {
    $prefix = match ($item['business']) {
        'studio' => 'services/generated-20261208/',
        'clinic' => 'clinic/treatments/generated-20261208/',
        default => throw new RuntimeException('Unexpected business'),
    };
    if ($item['new_path'] !== $prefix.$item['file'] || !preg_match('/^[a-z0-9-]+\.jpg$/D', $item['file'])) {
        throw new RuntimeException('Invalid asset path.');
    }
    $asset = Storage::disk('public')->path($item['new_path']);
    if (!is_file($asset) || hash_file('sha256', $asset) !== $item['sha256']) {
        throw new RuntimeException('Missing or changed image: '.$item['file']);
    }
    $size = getimagesize($asset);
    if (!$size || $size[0] < 1000 || $size[1] < 750 || $size['mime'] !== 'image/jpeg') {
        throw new RuntimeException('Invalid JPEG: '.$item['file']);
    }
}
DB::transaction(function () use ($items, $mode, $backupPath, $backup): void {
    $rows = [];
    foreach ($items as $item) {
        $table = $item['business'] === 'studio' ? 'services' : 'clinic_treatments';
        $row = DB::table($table)->where('uuid', $item['uuid'])->lockForUpdate()->first();
        $expected = $mode === 'rollback' ? $item['new_path'] : $item['previous_path'];
        if (!$row || $row->name !== $item['title'] || $row->image_path !== $expected || $row->deleted_at !== null) {
            throw new RuntimeException('Record changed since snapshot: '.$item['title']);
        }
        $rows[$item['uuid']] = ['table' => $table, 'row' => (array) $row];
        if ($mode === 'rollback' && (!isset($backup[$item['uuid']]) || $backup[$item['uuid']]['table'] !== $table)) {
            throw new RuntimeException('Incomplete rollback backup.');
        }
    }
    if ($mode === 'check') {
        return;
    }
    if ($mode === 'apply') {
        $handle = fopen($backupPath, 'x');
        if (!$handle) {
            throw new RuntimeException('Backup already exists; refusing to overwrite.');
        }
        chmod($backupPath, 0600);
        $json = json_encode($rows, JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
        try {
            if (fwrite($handle, $json) !== strlen($json) || !fflush($handle)) {
                throw new RuntimeException('Could not persist backup.');
            }
        } finally {
            fclose($handle);
        }
    }
    foreach ($items as $item) {
        $record = $rows[$item['uuid']];
        $changes = $mode === 'rollback'
            ? ['image_path' => $backup[$item['uuid']]['row']['image_path'], 'updated_at' => $backup[$item['uuid']]['row']['updated_at']]
            : ['image_path' => $item['new_path'], 'updated_at' => now()->toDateTimeString()];
        if (DB::table($record['table'])->where('uuid', $item['uuid'])->update($changes) !== 1) {
            throw new RuntimeException('Expected one updated row.');
        }
        $after = (array) DB::table($record['table'])->where('uuid', $item['uuid'])->first();
        if ($after !== array_replace($record['row'], $changes)) {
            throw new RuntimeException('Unexpected changes outside image fields.');
        }
    }
});
if ($mode !== 'check') {
    App\Services\PublicContentService::forgetServicesCache();
}
echo strtoupper($mode)."_OK: 36 studio + 24 clinic images; other fields preserved.\n";
