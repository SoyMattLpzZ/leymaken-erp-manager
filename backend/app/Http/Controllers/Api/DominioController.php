<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Suite;
use App\Support\Cloudflare;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/** Pestaña Dominio: entrar a cada sistema por el dominio del cliente, con un Worker de Cloudflare por cliente ("anigames-accesos"). */
class DominioController extends Controller
{
    // Guarda la llave del almacén y sirve de reserva. Los de cada cliente llevan el mismo código (app/Support/accesos-worker.mjs).
    private const WORKER = 'erp-accesos';
    private const BASE   = 'leymaken.com';
    private const AGENTES     = 'agents.smkgroup.com.do';
    private const AGENTES_API = 'agents-api.smkgroup.com.do';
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
                'propio'   => $falta === null && $this->nuestro($servicios[$s->pivot->dominio] ?? null),
            ])->values(),
        ]);
    }

    // POST /clientes/{id}/suites/{suiteId}/dominio/conectar  { zona, sub }
    public function conectar(Request $request, int $id, int $suiteId)
    {
        [$cliente, $suite] = $this->buscar($id, $suiteId);
        if ($suite->pivot->dominio) {
            $this->parar('Este sistema ya tiene un dominio. Desconéctalo antes de poner otro.');
        }
        [$zona, $host] = $this->direccion($request);
        $this->libre($host, $cliente->id, $suiteId);
        $destino = $this->destino($cliente, $suite);

        $yaEstaba = $this->unir($zona, $host, $destino, ['destino' => $destino, 'enlaces' => (object) $this->enlaces($cliente)],
            fn (?string $d, bool $activo) => $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => $d, 'dominio_activo' => $activo]));
        if ($yaEstaba) {
            rescue(fn () => $this->sincronizar($cliente), null, false);
        }

        return $this->cliente($id);
    }

    // ── Para el sistema de Agentes (X-Internal-Secret) ────────────────────────
    // El portal de cada agente entra por el mismo Worker. Agentes guarda el dominio; aquí solo se habla con Cloudflare.

    // GET /internal/dominios?portal=
    public function portalVer(Request $request)
    {
        $portal = $this->portal($request);
        $aviso = null;
        $zonas = [];
        try {
            $this->almacen();
            $zonas = $this->zonas();
        } catch (HttpResponseException $e) {
            $aviso = $e->getResponse()->getData()->message;
        }
        $web = (string) Cliente::with('storefront')->where('slug', $portal)->first()?->storefront?->domain;

        return response()->json(['aviso' => $aviso, 'zonas' => $zonas,
            'sugerida' => collect($zonas)->first(fn ($z) => $web === $z['name'] || str_ends_with($web, '.' . $z['name']))['id'] ?? null]);
    }

    // POST /internal/dominios/conectar  { portal, zona, sub }
    public function portalConectar(Request $request)
    {
        $portal = $this->portal($request);
        [$zona, $host] = $this->direccion($request);
        $this->libre($host, 0, 0);
        $activo = false;
        $this->unir($zona, $host, $this->identidad($portal), ['destino' => self::AGENTES, 'api' => self::AGENTES_API, 'portal' => $portal],
            function (?string $d, bool $a) use (&$activo) { $activo = $d && $a; });

        return response()->json(['dominio' => $host, 'activo' => $activo]);
    }

    // POST /internal/dominios/comprobar  { portal, host }
    public function portalComprobar(Request $request)
    {
        return response()->json(['activo' => $this->lleva($this->host($request), $this->identidad($this->portal($request)))]);
    }

    // POST /internal/dominios/desconectar  { portal, host }
    public function portalDesconectar(Request $request)
    {
        $portal = $this->portal($request);
        $host   = $this->host($request);
        $en     = collect($this->dominiosCf())->firstWhere('hostname', $host);
        if ($en && $this->nuestro($en['service'])) {
            if ($this->quien($this->leer($host)) !== $this->identidad($portal)) {
                $this->parar("{$host} no es de este portal.");
            }
            $this->cf('delete', '/accounts/' . $this->cuenta() . '/workers/domains/' . $en['id']);
            $this->olvidar($host);
        }

        return response()->json(['ok' => true]);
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
            if ($en && $this->nuestro($en['service'])) {
                $this->cf('delete', '/accounts/' . $this->cuenta() . '/workers/domains/' . $en['id']);
                $this->olvidar($host);
            }
            $cliente->suites()->updateExistingPivot($suiteId, ['dominio' => null, 'dominio_activo' => true]);
            rescue(fn () => $this->sincronizar($cliente), null, false);
        }

        return $this->cliente($id);
    }

    // ── Ayudas ────────────────────────────────────────────────────────────────

    private function portal(Request $request): string
    {
        $clave = (string) DB::table('system_settings')->where('key', 'internal_bridge_token')->value('value');
        if ($clave === '' || ! hash_equals($clave, (string) $request->header('X-Internal-Secret', ''))) {
            $this->parar('Clave de conexión incorrecta.', 401);
        }

        return $request->validate(['portal' => ['required', 'string', 'max:120', 'regex:/^[a-z0-9-]+$/D']])['portal'];
    }

    private function host(Request $request): string
    {
        return $request->validate(['host' => ['required', 'string', 'max:190', 'regex:/^[a-z0-9.-]+$/D']])['host'];
    }

    private function identidad(string $portal): string
    {
        return self::AGENTES . "/portal/{$portal}";
    }

    private function quien(?array $valor): ?string
    {
        return $valor ? (isset($valor['portal']) ? $this->identidad($valor['portal']) : $valor['destino'] ?? null) : null;
    }

    /** Zona y dirección elegidas, ya revisadas. */
    private function direccion(Request $request): array
    {
        $request->merge(['sub' => strtolower(trim((string) $request->input('sub')))]);
        $data = $request->validate([
            'zona' => 'required|string|max:64',
            'sub'  => ['required', 'string', 'max:63', 'regex:/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/D'],
        ], ['sub.regex' => 'Usa solo letras, números y guiones, por ejemplo gerencia.']);
        $zona = collect($this->zonas())->firstWhere('id', $data['zona']) ?? $this->parar('Ese dominio no está en tu cuenta de Cloudflare.');
        $host = "{$data['sub']}.{$zona['name']}";
        if (preg_match(self::PROPIOS, $host)) {
            $this->parar('Aquí va el dominio del cliente, no uno de la plataforma.');
        }

        return [$zona, $host];
    }

    /**
     * Conecta la dirección al Worker. $guardar(dominio, activo) lo anota donde corresponda; si algo falla se llama con null.
     * Devuelve true si ya estaba conectada por otra vía y solo hizo falta anotarla.
     */
    private function unir(array $zona, string $host, string $identidad, array $valor, callable $guardar): bool
    {
        $ocupado = collect($this->dominiosCf())->firstWhere('hostname', $host);
        $dns     = $ocupado ? [] : $this->cf('get', "/zones/{$zona['id']}/dns_records", ['name' => $host]);

        // Ya conectada por otra vía: si ella misma dice que lleva a este sistema de este cliente, solo falta anotarla.
        if ((($ocupado && ! $this->nuestro($ocupado['service'])) || $dns) && $this->lleva($host, $identidad)) {
            $guardar($host, true);

            return true;
        }

        // Nunca se reemplaza una dirección que ya use otra cosa (la web, el correo, otro Worker, otro sistema).
        if ($ocupado && ! $this->nuestro($ocupado['service'])) {
            $this->parar("{$host} ya está conectado a otro Worker ({$ocupado['service']}). Si ya abre este sistema, guárdalo a mano.");
        }
        if ($ocupado && ! in_array($this->quien($this->leer($host)), [null, $identidad], true)) {
            $this->parar("{$host} ya lo usa otro sistema u otro cliente.");
        }
        if ($dns) {
            $this->parar("{$host} ya existe en el DNS. Elige otro nombre o bórralo antes en Cloudflare.");
        }
        if (! $this->abre("https://{$valor['destino']}/")) {
            $this->parar("{$valor['destino']} no abre todavía. Primero hay que publicar este sistema.");
        }

        $guardar($host, false);
        try {
            $worker = $this->trabajador($zona['name']);
            $this->apuntar($host, $valor);
            $this->cf('put', '/accounts/' . $this->cuenta() . '/workers/domains', [
                'environment' => 'production', 'hostname' => $host, 'service' => $worker, 'zone_id' => $zona['id'],
            ]);
        } catch (\Throwable $e) {
            $guardar(null, true);
            if (! $ocupado) {
                rescue(fn () => $this->olvidar($host));
            }
            throw $e;
        }

        return false;
    }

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
    private function lleva(string $host, string $identidad): bool
    {
        // Se pregunta directo a Cloudflare: el DNS del servidor puede recordar un rato que la dirección no existía.
        $servidor = strtok($identidad, '/');
        $ip   = gethostbyname($servidor);
        $curl = $ip !== $servidor ? ['curl' => [CURLOPT_RESOLVE => ["{$host}:443:{$ip}"]]] : [];

        return rescue(fn () => Http::timeout(8)->withoutRedirecting()->withOptions($curl)
            ->get("https://{$host}/.well-known/erp-acceso")->json('destino') === $identidad, false, false);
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
        $propios = collect($this->dominiosCf())->filter(fn ($d) => $this->nuestro($d['service']))->pluck('hostname')->all();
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
        return Cloudflare::cuenta() && Cloudflare::token() ? Cloudflare::cuenta()
            : $this->parar('Falta la clave de Cloudflare en el servidor del Manager.', 503);
    }

    private function cf(string $metodo, string $ruta, array|string $datos = [])
    {
        $this->cuenta();
        $http = Http::withToken(Cloudflare::token())->acceptJson()->timeout(20);
        try {
            $r = is_string($datos)
                ? $http->withBody($datos, 'text/plain')->send(strtoupper($metodo), "https://api.cloudflare.com/client/v4{$ruta}")
                : $http->{$metodo}("https://api.cloudflare.com/client/v4{$ruta}", $datos);
        } catch (ConnectionException) {
            $this->parar('Cloudflare no responde. Intenta de nuevo en un momento.', 502);
        }

        return $this->respuesta($r);
    }

    private function respuesta($r)
    {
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
            if (! in_array(self::WORKER, $this->workers(), true)) {
                $this->parar('Falta publicar en Cloudflare el Worker "' . self::WORKER . '".', 503);
            }

            return $this->llave(self::WORKER) ?? $this->parar('El Worker "' . self::WORKER . '" no tiene su almacén ACCESOS.', 503);
        });
    }

    private function workers(): array
    {
        return once(fn () => array_column($this->cf('get', '/accounts/' . $this->cuenta() . '/workers/scripts') ?? [], 'id'));
    }

    /** Almacén ACCESOS que usa un Worker, o null si no usa ninguno. */
    private function llave(string $worker): ?string
    {
        return once(fn () => collect($this->cf('get', '/accounts/' . $this->cuenta() . "/workers/scripts/{$worker}/settings")['bindings'] ?? [])
            ->firstWhere('name', 'ACCESOS')['namespace_id'] ?? null);
    }

    /** Un Worker de accesos del Manager: se llama así y lee el mismo almacén. "licorlab-accesos", hecho a mano, no lo es. */
    private function nuestro(?string $worker): bool
    {
        return $worker === self::WORKER
            || ($worker && str_ends_with($worker, '-accesos') && $this->llave($worker) === $this->almacen());
    }

    /** El Worker del cliente, por su dominio: anigames.com.do => anigames-accesos. Si no existe, lo crea. */
    private function trabajador(string $zona): string
    {
        $worker = substr(preg_replace('/[^a-z0-9-]/', '-', strtok($zona, '.')), 0, 50) . '-accesos';
        if (in_array($worker, $this->workers(), true)) {
            // Uno con ese nombre que no es del Manager no se toca: se usa el de reserva.
            return $this->nuestro($worker) ? $worker : self::WORKER;
        }
        $ruta = 'https://api.cloudflare.com/client/v4/accounts/' . $this->cuenta() . "/workers/scripts/{$worker}";
        try {
            $this->respuesta(Http::withToken(Cloudflare::token())->acceptJson()->timeout(30)->asMultipart()
                ->attach('worker.mjs', file_get_contents(app_path('Support/accesos-worker.mjs')), 'worker.mjs', ['Content-Type' => 'application/javascript+module'])
                ->put($ruta, [['name' => 'metadata', 'contents' => json_encode([
                    'main_module' => 'worker.mjs', 'compatibility_date' => '2026-04-01',
                    'bindings' => [['type' => 'kv_namespace', 'name' => 'ACCESOS', 'namespace_id' => $this->almacen()]],
                ]), 'headers' => ['Content-Type' => 'application/json']]]));
        } catch (ConnectionException) {
            $this->parar('Cloudflare no responde. Intenta de nuevo en un momento.', 502);
        }
        // Solo atiende por el dominio del cliente, no por workers.dev
        rescue(fn () => $this->cf('post', '/accounts/' . $this->cuenta() . "/workers/scripts/{$worker}/subdomain", ['enabled' => false, 'previews_enabled' => false]), null, false);

        return $worker;
    }

    private function apuntar(string $host, array $valor): void
    {
        $this->cf('put', $this->clave($host), json_encode($valor, JSON_UNESCAPED_SLASHES));
    }

    private function leer(string $host): ?array
    {
        // El valor llega tal cual, sin el sobre de respuesta de Cloudflare
        $r = rescue(fn () => Http::withToken(Cloudflare::token())->timeout(20)->get('https://api.cloudflare.com/client/v4' . $this->clave($host)));
        if (! $r || ! ($r->successful() || $r->status() === 404)) {
            $this->parar('Cloudflare no responde. Intenta de nuevo en un momento.', 502);
        }

        return $r->successful() ? $r->json() : null;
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
