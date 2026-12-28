<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Suite;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/** Pestaña Dominio: entrar a cada sistema por el dominio del cliente, con el Worker común "erp-accesos" de Cloudflare. */
class DominioController extends Controller
{
    private const WORKER = 'erp-accesos';
    private const BASE   = 'leymaken.com';
    // Los mismos que KNOWN_SUITES en frontend/src/utils/portal.ts
    private const CON_PREFIJO = ['commerce', 'ecommerce', 'construccion', 'agrimensura', 'prestamos', 'gerencia', 'booking'];
    private const PROPIOS = '/(^|\.)(leymaken\.com|smkgroup\.com\.do)$/';

    // GET /clientes/{id}/dominios
    public function index(int $id)
    {
        $cliente = Cliente::with(['suites', 'storefront'])->findOrFail($id);
        $falta = null;
        $zonas = [];
        $servicios = [];
        try {
            $this->almacen();
            $zonas     = $this->zonas();
            $servicios = array_column($this->dominiosCf(), 'service', 'hostname');
        } catch (HttpResponseException $e) {
            $falta = $e->getResponse()->getData()->message;
        }
        $web = (string) $cliente->storefront?->domain;

        return response()->json([
            'aviso'    => $falta,
            'zonas'    => $zonas,
            // La del sitio web del cliente, si está en la cuenta
            'sugerida' => collect($zonas)->first(fn ($z) => $web === $z['name'] || str_ends_with($web, '.' . $z['name']))['id'] ?? null,
            'sistemas' => $cliente->suites->map(fn ($s) => [
                'suite_id' => $s->id,
                'dominio'  => $s->pivot->dominio,
                'activo'   => (bool) $s->pivot->dominio_activo,
                // Solo se desconecta de Cloudflare lo que conectó el Manager
                'propio'   => ($servicios[$s->pivot->dominio] ?? null) === self::WORKER,
            ])->values(),
        ]);
    }

    // POST /clientes/{id}/suites/{suiteId}/dominio/conectar  { zona, sub }
    public function conectar(Request $request, int $id, int $suiteId)
    {
        [$cliente, $suite] = $this->buscar($id, $suiteId);
        $request->merge(['sub' => strtolower(trim((string) $request->input('sub')))]);
        $data = $request->validate([
            'zona' => 'required|string|max:64',
            'sub'  => ['required', 'string', 'max:63', 'regex:/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/D'],
        ], ['sub.regex' => 'Usa solo letras, números y guiones, por ejemplo gerencia.']);
        if ($suite->pivot->dominio) {
            $this->parar('Este sistema ya tiene un dominio. Desconéctalo antes de poner otro.');
        }

        $zona = collect($this->zonas())->firstWhere('id', $data['zona']) ?? $this->parar('Ese dominio no está en tu cuenta de Cloudflare.');
        $host = "{$data['sub']}.{$zona['name']}";
        if (preg_match(self::PROPIOS, $host)) {
            $this->parar('Aquí va el dominio del cliente, no uno de la plataforma.');
        }
        $this->libre($host, $cliente->id, $suiteId);

        $ocupado = collect($this->dominiosCf())->firstWhere('hostname', $host);
        $destino = $this->destino($cliente, $suite);
        $dns     = $ocupado ? [] : $this->cf('get', "/zones/{$zona['id']}/dns_records", ['name' => $host]);

        // Ya conectada por otra vía: si ella misma dice que lleva a este sistema de este cliente, solo falta anotarla.
        if ((($ocupado && $ocupado['service'] !== self::WORKER) || $dns) && $this->lleva($host, $destino)) {
            $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => $host, 'dominio_activo' => true]);
            rescue(fn () => $this->sincronizar($cliente), null, false);

            return $this->cliente($id);
        }

        // Nunca se reemplaza una dirección que ya use otra cosa (la web, el correo, otro Worker).
        if ($ocupado && $ocupado['service'] !== self::WORKER) {
            $this->parar("{$host} ya está conectado a otro Worker ({$ocupado['service']}). Si ya abre este sistema, guárdalo a mano.");
        }
        if ($dns) {
            $this->parar("{$host} ya existe en el DNS. Elige otro nombre o bórralo antes en Cloudflare.");
        }
        if (! $this->abre("https://{$destino}/")) {
            $this->parar("{$destino} no abre todavía. Primero hay que publicar este sistema.");
        }

        $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => $host, 'dominio_activo' => false]);
        try {
            $this->apuntar($host, ['destino' => $destino, 'enlaces' => (object) $this->enlaces($cliente)]);
            $this->cf('put', '/accounts/' . $this->cuenta() . '/workers/domains', [
                'environment' => 'production', 'hostname' => $host, 'service' => self::WORKER, 'zone_id' => $zona['id'],
            ]);
        } catch (\Throwable $e) {
            $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => null, 'dominio_activo' => true]);
            rescue(fn () => $this->olvidar($host));
            throw $e;
        }

        return $this->cliente($id);
    }

    // POST /clientes/{id}/suites/{suiteId}/dominio/comprobar — lo activa en cuanto Cloudflare lo tenga listo
    public function comprobar(int $id, int $suiteId)
    {
        [$cliente, $suite] = $this->buscar($id, $suiteId);
        $host = $suite->pivot->dominio ?? $this->parar('Este sistema no tiene dominio.');
        if (! $suite->pivot->dominio_activo) {
            $listo = $this->lleva($host, $this->destino($cliente, $suite));
            if ($listo) {
                $cliente->suites()->updateExistingPivot($suiteId, ['dominio_activo' => true]);
                rescue(fn () => $this->sincronizar($cliente));
            }
        }

        return $this->cliente($id);
    }

    // PUT /clientes/{id}/suites/{suiteId}/dominio  { dominio } — uno configurado a mano en Cloudflare
    public function guardar(Request $request, int $id, int $suiteId)
    {
        [$cliente, $suite] = $this->buscar($id, $suiteId);
        $request->merge(['dominio' => strtolower(trim((string) $request->input('dominio')))]);
        $host = $request->validate([
            'dominio' => ['required', 'string', 'max:190', 'regex:/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/D'],
        ], ['dominio.*' => 'Escribe solo la dirección, por ejemplo gerencia.empresa.com.'])['dominio'];
        if ($suite->pivot->dominio && $suite->pivot->dominio !== $host) {
            $this->parar('Este sistema ya tiene un dominio. Desconéctalo antes de poner otro.');
        }
        if (preg_match(self::PROPIOS, $host)) {
            $this->parar('Aquí va el dominio del cliente, no uno de la plataforma.');
        }
        $this->libre($host, $cliente->id, $suiteId);
        if (! $this->abre("https://{$host}/")) {
            $this->parar('Esa dirección todavía no responde. Configúrala en Cloudflare y vuelve a guardar.');
        }
        $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => $host, 'dominio_activo' => true]);
        rescue(fn () => $this->sincronizar($cliente), null, false);

        return $this->cliente($id);
    }

    // DELETE /clientes/{id}/suites/{suiteId}/dominio
    public function desconectar(int $id, int $suiteId)
    {
        [$cliente, $suite] = $this->buscar($id, $suiteId);
        if ($host = $suite->pivot->dominio) {
            try {
                $en = collect($this->dominiosCf())->firstWhere('hostname', $host);
            } catch (HttpResponseException $e) {
                // Sin acceso a Cloudflare no se sabe quién lo conectó: si lo hizo el Manager, no se deja a medias.
                if (! $suite->pivot->dominio_activo) {
                    throw $e;
                }
                $en = null;
            }
            if ($en && $en['service'] === self::WORKER) {
                $this->cf('delete', '/accounts/' . $this->cuenta() . '/workers/domains/' . $en['id']);
                $this->olvidar($host);
            }
            $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => null, 'dominio_activo' => true]);
            rescue(fn () => $this->sincronizar($cliente), null, false);
        }

        return $this->cliente($id);
    }

    // ── Ayudas ────────────────────────────────────────────────────────────────

    private function buscar(int $id, int $suiteId): array
    {
        $cliente = Cliente::findOrFail($id);

        return [$cliente, $cliente->suites()->findOrFail($suiteId)];
    }

    private function cliente(int $id)
    {
        return app(ClienteController::class)->show($id);
    }

    private function parar(string $mensaje, int $codigo = 422): never
    {
        throw new HttpResponseException(response()->json(['message' => $mensaje], $codigo));
    }

    private function destino(Cliente $cliente, Suite $suite): string
    {
        return (in_array($suite->slug, self::CON_PREFIJO, true) ? "{$suite->slug}-" : '') . $cliente->slug . '.' . self::BASE;
    }

    private function libre(string $host, int $clienteId, int $suiteId): void
    {
        $usado = DB::table('cliente_suite')->where('dominio', $host)
            ->where(fn ($q) => $q->where('cliente_id', '!=', $clienteId)->orWhere('suite_id', '!=', $suiteId))->exists();
        if ($usado || DB::table('cliente_storefronts')->where('domain', $host)->exists()) {
            $this->parar('Ese dominio ya lo usa otro sistema, otro cliente o una página web.');
        }
    }

    /** La dirección contesta a qué sistema lleva. Es la única prueba de que es de este cliente: la pantalla de entrada es igual para todos. */
    private function lleva(string $host, string $destino): bool
    {
        // Se pregunta directo a Cloudflare: el DNS del servidor puede recordar un rato que la dirección no existía.
        $ip   = gethostbyname($destino);
        $curl = $ip !== $destino ? ['curl' => [CURLOPT_RESOLVE => ["{$host}:443:{$ip}"]]] : [];

        return rescue(fn () => Http::timeout(8)->withoutRedirecting()->withOptions($curl)
            ->get("https://{$host}/.well-known/erp-acceso")->json('destino') === $destino, false, false);
    }

    private function abre(string $url): bool
    {
        return rescue(fn () => Http::timeout(8)->withoutRedirecting()->get($url)->successful(), false, false);
    }

    /** Dirección de siempre => dominio propio, para que los avisos de un sistema lleven al otro por el dominio del cliente. */
    private function enlaces(Cliente $cliente): array
    {
        return $cliente->suites()->get()->filter(fn ($s) => $s->pivot->dominio && $s->pivot->dominio_activo)
            ->mapWithKeys(fn ($s) => [$this->destino($cliente, $s) => $s->pivot->dominio])->all();
    }

    private function sincronizar(Cliente $cliente): void
    {
        $propios = collect($this->dominiosCf())->where('service', self::WORKER)->pluck('hostname')->all();
        $enlaces = $this->enlaces($cliente);
        foreach ($cliente->suites()->get() as $s) {
            if (in_array($s->pivot->dominio, $propios, true)) {
                $this->apuntar($s->pivot->dominio, ['destino' => $this->destino($cliente, $s), 'enlaces' => (object) $enlaces]);
            }
        }
    }

    // ── Cloudflare ────────────────────────────────────────────────────────────

    private function cuenta(): string
    {
        return env('CF_ACCOUNT_ID') && env('CF_API_TOKEN') ? env('CF_ACCOUNT_ID')
            : $this->parar('Falta la clave de Cloudflare en el servidor del Manager.', 503);
    }

    private function cf(string $metodo, string $ruta, array|string $datos = [])
    {
        $this->cuenta();
        $http = Http::withToken(env('CF_API_TOKEN'))->acceptJson()->timeout(20);
        try {
            $r = is_string($datos)
                ? $http->withBody($datos, 'text/plain')->send(strtoupper($metodo), "https://api.cloudflare.com/client/v4{$ruta}")
                : $http->{$metodo}("https://api.cloudflare.com/client/v4{$ruta}", $datos);
        } catch (ConnectionException) {
            $this->parar('Cloudflare no responde. Intenta de nuevo en un momento.', 502);
        }
        if (in_array($r->status(), [401, 403], true)) {
            $this->parar('La clave de Cloudflare no tiene permiso para esto. Necesita: Workers Scripts (editar), Workers KV Storage (editar), Zone (leer) y DNS (leer).', 503);
        }
        if (! $r->successful()) {
            $this->parar('Cloudflare no aceptó el cambio: ' . ($r->json('errors.0.message') ?? 'error ' . $r->status()), 502);
        }

        return $r->json('result');
    }

    private function zonas(): array
    {
        return once(function () {
            $todas = [];
            for ($p = 1; $p <= 10; $p++) {
                $lote  = $this->cf('get', '/zones', ['account.id' => $this->cuenta(), 'status' => 'active', 'per_page' => 50, 'page' => $p]) ?? [];
                $todas = array_merge($todas, $lote);
                if (count($lote) < 50) {
                    break;
                }
            }

            return collect($todas)->map(fn ($z) => ['id' => $z['id'], 'name' => $z['name']])
                ->reject(fn ($z) => preg_match(self::PROPIOS, $z['name']))->sortBy('name')->values()->all();
        });
    }

    private function dominiosCf(): array
    {
        return $this->cf('get', '/accounts/' . $this->cuenta() . '/workers/domains') ?? [];
    }

    /** Almacén del Worker: se lee de su configuración para no guardar otro dato en el servidor. */
    private function almacen(): string
    {
        return once(function () {
            $r = $this->cf('get', '/accounts/' . $this->cuenta() . '/workers/scripts') ?? [];
            if (! collect($r)->contains('id', self::WORKER)) {
                $this->parar('Falta publicar en Cloudflare el Worker "' . self::WORKER . '".', 503);
            }
            $b = $this->cf('get', '/accounts/' . $this->cuenta() . '/workers/scripts/' . self::WORKER . '/settings')['bindings'] ?? [];

            return collect($b)->firstWhere('name', 'ACCESOS')['namespace_id']
                ?? $this->parar('El Worker "' . self::WORKER . '" no tiene su almacén ACCESOS.', 503);
        });
    }

    private function apuntar(string $host, array $valor): void
    {
        $this->cf('put', $this->clave($host), json_encode($valor, JSON_UNESCAPED_SLASHES));
    }

    private function olvidar(string $host): void
    {
        $this->cf('delete', $this->clave($host));
    }

    private function clave(string $host): string
    {
        return '/accounts/' . $this->cuenta() . '/storage/kv/namespaces/' . $this->almacen() . '/values/' . rawurlencode($host);
    }
}
