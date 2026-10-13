<?php
declare(strict_types=1);
umask(0077);
$appRoot = '/home/u628766551/domains/purple-cat-180050.hostingersite.com/laravel_backend';
require $appRoot.'/vendor/autoload.php';
$app = require $appRoot.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$db = config('database.connections.mysql');
$target = __DIR__.'/database-before.sql.gz';
if (file_exists($target)) throw new RuntimeException('Database backup already exists');
$options = __DIR__.'/mysql-backup.cnf';
$escape = fn ($value) => '"'.strtr((string) $value, ["\\" => "\\\\", '"' => '\\"', "\n" => '\\n', "\r" => '\\r']).'"';
file_put_contents($options, "[client]\n".implode("\n", array_map(fn ($key, $value) => $key.'='.$escape($value), ['host', 'port', 'user', 'password'], [$db['host'], $db['port'], $db['username'], $db['password']]))."\n");
$gz = gzopen($target, 'wb6');
if (!$gz) throw new RuntimeException('Cannot open database backup');
try {
    $process = new Symfony\Component\Process\Process(['mysqldump', '--defaults-extra-file='.$options, '--single-transaction', '--quick', '--no-tablespaces', $db['database']]);
    $process->setTimeout(120);
    $bytes = 0;
    $tables = 0;
    $process->run(function ($type, $chunk) use ($gz, &$bytes, &$tables): void {
        if ($type !== Symfony\Component\Process\Process::OUT) return;
        $bytes += strlen($chunk);
        $tables += substr_count($chunk, 'CREATE TABLE');
        if (gzwrite($gz, $chunk) === false) throw new RuntimeException('Backup write failed');
    });
    if (!$process->isSuccessful() || $bytes < 1000 || $tables < 10) throw new RuntimeException('Database backup failed validation');
    echo 'DATABASE_BACKUP_OK tables='.$tables.' bytes='.$bytes.PHP_EOL;
} finally {
    gzclose($gz);
    if (is_file($options)) unlink($options);
}
