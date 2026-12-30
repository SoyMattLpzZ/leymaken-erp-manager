<?php

// Guarda la clave de Cloudflare del Manager. La lee de la entrada estándar para que no quede en el historial ni en la lista de procesos.
//   docker exec -i erp_manager_backend php app/Support/cloudflare-clave.php          (pide la clave por la entrada)
//   docker exec erp_manager_backend php app/Support/cloudflare-clave.php estado
if (PHP_SAPI !== 'cli') {
    exit(1);
}
require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Support\Cloudflare;

if (($argv[1] ?? '') === 'estado') {
    $t = Cloudflare::token();
    echo $t ? '     clave guardada: ...' . substr($t, -4) . "\n" : "     el Manager no tiene clave de Cloudflare\n";
    exit($t ? 0 : 2);
}
$token = trim((string) stream_get_contents(STDIN));
if (! preg_match('/^[A-Za-z0-9_-]{30,200}$/D', $token)) {
    echo "  [ALTO]  Eso no parece una clave de Cloudflare. No se guardó nada.\n";
    exit(1);
}
try {
    $falta = Cloudflare::guardar($token);
} catch (Throwable $e) {
    echo '  [ALTO]  No se pudo comprobar (' . class_basename($e) . "). No se guardó nada.\n";
    exit(1);
}
foreach ($falta as $f) {
    echo "  [ALTO]  {$f}\n";
}
echo $falta ? "          No se guardó nada.\n" : '  LISTO: el Manager ya usa la clave ...' . substr($token, -4) . "\n";
exit($falta ? 1 : 0);
