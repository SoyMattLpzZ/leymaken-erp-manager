<?php

namespace App\Support;

use Illuminate\Http\Client\Pool;
use Illuminate\Support\Facades\Cache;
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

    /**
     * Dominios que sirve cada Worker por rutas de zona (así están anigames.com.do y otros): [worker => [dominios]].
     * Solo rutas que cubren el dominio entero (dominio/*). Si Cloudflare falla, devuelve [] y todo sigue igual.
     */
    public static function dominiosPorRuta(): array
    {
        $token = self::token();
        if (! $token) {
            return [];
        }

        return rescue(function () use ($token) {
            if ($listo = Cache::get('cf_dominios_por_ruta')) {
                return $listo;
            }
            $zonas = Http::withToken($token)->acceptJson()->timeout(10)->get(self::API . '/zones?per_page=50&status=active')->json('result') ?? [];
            $resp  = Http::pool(fn (Pool $p) => array_map(
                fn ($z) => $p->as($z['id'])->withToken($token)->acceptJson()->timeout(10)->get(self::API . "/zones/{$z['id']}/workers/routes"), $zonas));
            $mapa = [];
            foreach ($resp as $r) {
                foreach (($r instanceof \Illuminate\Http\Client\Response ? $r->json('result') : null) ?? [] as $ruta) {
                    if (! empty($ruta['script']) && preg_match('#^(?:https?://)?([a-z0-9.-]+)/\*$#i', $ruta['pattern'] ?? '', $m)) {
                        $mapa[$ruta['script']][] = strtolower($m[1]);
                    }
                }
            }
            // El dominio limpio va primero y su «www» no se repite
            foreach ($mapa as &$d) {
                $d = array_values(array_filter(array_unique($d), fn ($h) => ! (str_starts_with($h, 'www.') && in_array(substr($h, 4), $d, true))));
                usort($d, fn ($a, $b) => strlen($a) <=> strlen($b));
            }
            unset($d);
            if ($mapa) {
                Cache::put('cf_dominios_por_ruta', $mapa, 300);
            }

            return $mapa;
        }, [], false);
    }

    private static function leer(string $clave): ?string
    {
        return once(function () use ($clave) {
            $v = DB::table('system_settings')->where('key', $clave)->value('value');

            return $v ? rescue(fn () => Crypt::decryptString($v), null, false) : null;
        });
    }
}
