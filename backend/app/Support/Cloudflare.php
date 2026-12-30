<?php

namespace App\Support;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Clave de Cloudflare del Manager. Vive cifrada en system_settings: el .env del contenedor se reescribe en cada arranque
 * (docker/entrypoint.sh) y lo que se añada a mano allí se pierde. Se cambia con app/Support/cloudflare-clave.php.
 */
class Cloudflare
{
    private const API = 'https://api.cloudflare.com/client/v4';

    public static function token(): ?string
    {
        return self::leer('cloudflare_token') ?? (env('CF_API_TOKEN') ?: null);
    }

    public static function cuenta(): ?string
    {
        return self::leer('cloudflare_cuenta') ?? (env('CF_ACCOUNT_ID') ?: null);
    }

    /** Prueba la clave y, solo si sirve para la pestaña Dominio, la guarda. Devuelve lo que falta, o [] si quedó guardada. */
    public static function guardar(string $token): array
    {
        $pedir = fn (string $ruta) => Http::withToken($token)->acceptJson()->timeout(20)->get(self::API . $ruta);
        if ($pedir('/user/tokens/verify')->json('result.status') !== 'active') {
            return ['Cloudflare no reconoce esa clave. Cópiala otra vez, completa.'];
        }
        $zonas  = $pedir('/zones?per_page=50&status=active')->json('result') ?? [];
        $cuentas = array_values(array_unique(array_filter(array_map(fn ($z) => $z['account']['id'] ?? null, $zonas))));
        if (count($cuentas) !== 1) {
            return [$cuentas ? 'La clave ve más de una cuenta. Limítala a la tuya.' : 'Falta: Zona, leer.'];
        }
        $c = "/accounts/{$cuentas[0]}";
        $falta = [];
        if (! $pedir("/zones/{$zonas[0]['id']}/dns_records?per_page=1")->successful()) {
            $falta[] = 'Falta: DNS, leer.';
        }
        $bind = $pedir("{$c}/workers/scripts/erp-accesos/settings");
        $kv   = collect($bind->json('result.bindings') ?? [])->firstWhere('name', 'ACCESOS')['namespace_id'] ?? null;
        if (! $bind->successful() || ! $kv) {
            $falta[] = 'Falta: Scripts de Workers, leer y editar.';
        } else {
            // Se escribe y se borra una marca propia; ningún dominio se llama así.
            $marca = self::API . "{$c}/storage/kv/namespaces/{$kv}/values/prueba-del-manager";
            $puso  = Http::withToken($token)->timeout(20)->withBody('1', 'text/plain')->put($marca)->successful();
            if (! $puso || ! Http::withToken($token)->timeout(20)->delete($marca)->successful()) {
                $falta[] = 'Falta: Workers KV Storage, editar.';
            }
        }
        if ($falta) {
            return $falta;
        }
        DB::transaction(function () use ($token, $cuentas) {
            foreach (['cloudflare_token' => $token, 'cloudflare_cuenta' => $cuentas[0]] as $k => $v) {
                DB::table('system_settings')->updateOrInsert(['key' => $k], ['value' => Crypt::encryptString($v)]);
            }
        });

        return [];
    }

    private static function leer(string $clave): ?string
    {
        return once(function () use ($clave) {
            $v = DB::table('system_settings')->where('key', $clave)->value('value');

            return $v ? rescue(fn () => Crypt::decryptString($v), null, false) : null;
        });
    }
}
