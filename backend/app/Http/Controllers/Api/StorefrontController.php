<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\ClienteStorefront;
use App\Models\Module;
use App\Support\Cloudflare;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StorefrontController extends Controller
{
    private const ALLOWED_TEMPLATES = [
        'ecommerce',
        'tours-booking',
        'real-estate',
        'portfolio',
        'licorlab',
    ];

    /**
     * Qué enciende en la suite del cliente cada tipo de web: [suites donde buscar, módulos].
     * Solo los que ya funcionan. Pagos en línea, envíos, cupones, reseñas y rifas se activan a mano en la pestaña Módulos.
     */
    private const MODULOS_WEB = [
        'ecommerce'     => [['commerce', 'ecommerce', 'licorlab'], ['web_storefront', 'pedidos_web']],
        'licorlab'      => [['commerce', 'ecommerce', 'licorlab'], ['web_storefront', 'pedidos_web', 'editor_tienda']],
        'tours-booking' => [['booking', 'tour'], ['web_storefront', 'reservas']],
        'real-estate'   => [[], ['web_storefront', 'propiedades']],
        'portfolio'     => [[], ['web_storefront']],
    ];

    /**
     * Al enlazar una web se encienden sus módulos: el ERP los lee de aquí al momento.
     * Se hace al enlazar (o la primera vez, si la web ya estaba enlazada). Después manda lo que se elija a mano en Módulos.
     * Desenlazar no apaga nada: puede haber pedidos web por atender. Devuelve los nombres de lo que encendió.
     */
    private function activarModulosWeb(Cliente $cliente, string $template, bool $recienEnlazada): array
    {
        [$buscar, $slugs] = self::MODULOS_WEB[$template] ?? [[], []];
        $cliente->load(['suite.modules:id,slug', 'suites.modules:id,slug']);
        $suites = $cliente->suites->concat($cliente->suite ? [$cliente->suite] : [])->unique('id');
        $suite  = collect($buscar)->map(fn ($s) => $suites->firstWhere('slug', $s))->filter()->first()
            ?? ($buscar ? null : ($cliente->suite ?? $suites->first()));
        if (! $suite || ! $slugs) {
            return [];
        }

        $modulos = Module::where('is_active', true)->get()->keyBy('slug');
        $filas   = fn () => DB::table('cliente_module')->where('cliente_id', $cliente->id)->where('suite_id', $suite->id);
        $webIds  = $modulos->toBase()->only($slugs)->pluck('id');
        if (! $recienEnlazada && $filas()->whereIn('module_id', $webIds)->exists()) {
            return [];
        }

        // Con lo que cada módulo necesita (pedidos_web pide productos y clientes)
        $lista = [];
        $cola  = $slugs;
        while ($cola) {
            $s = array_shift($cola);
            if (isset($lista[$s]) || ! $modulos->has($s)) {
                continue;
            }
            $lista[$s] = $modulos[$s];
            array_push($cola, ...($modulos[$s]->requires ?? []));
        }

        $deLaSuite = $suite->modules->pluck('id')->all();
        $puestos   = $filas()->pluck('enabled', 'module_id');
        $nuevos    = [];
        DB::transaction(function () use ($lista, $deLaSuite, $puestos, $cliente, $suite, $filas, &$nuevos) {
            foreach ($lista as $m) {
                $enSuite = in_array($m->id, $deLaSuite, true);
                if ($puestos->has($m->id) ? (bool) $puestos[$m->id] : $enSuite) {
                    continue;
                }
                if ($enSuite) {
                    $filas()->where('module_id', $m->id)->delete();
                } else {
                    DB::table('cliente_module')->updateOrInsert(
                        ['cliente_id' => $cliente->id, 'suite_id' => $suite->id, 'module_id' => $m->id],
                        ['enabled' => 1, 'is_addon' => 1, 'created_at' => now(), 'updated_at' => now()]);
                }
                $nuevos[] = $m->nombre;
            }
        });

        return $nuevos;
    }

    private function normalizeHost(?string $host): ?string
    {
        if ($host === null) {
            return null;
        }
        $clean = strtolower(trim($host));
        $clean = preg_replace('#^https?://#', '', $clean);
        $clean = explode('/', $clean)[0];
        $clean = explode(':', $clean)[0];
        $clean = rtrim($clean, '.');
        return $clean !== '' ? $clean : null;
    }

    private function defaultApiBase(): string
    {
        $row = DB::table('system_settings')->where('key', 'erp_v2_api_url')->first();
        return $row && $row->value ? rtrim($row->value, '/') : 'https://apiv2.leymaken.com';
    }

    public function show(int $id)
    {
        $cliente = Cliente::with('storefront')->findOrFail($id);

        if (!$cliente->storefront) {
            return response()->json([
                'configured'      => false,
                'cliente_id'      => $cliente->id,
                'domain'          => null,
                'cf_project_name' => null,
                'template_slug'   => 'ecommerce',
                'company_id'      => null,
                'api_base'        => $this->defaultApiBase(),
                'theme'           => [
                    'name'     => $cliente->nombre,
                    'primary'  => '#22c55e',
                    'font'     => 'Inter',
                    'logo_url' => '',
                ],
                'integrations'    => [
                    'ga4'               => '',
                    'fb_pixel'          => '',
                    'tiktok_pixel'      => '',
                    'whatsapp_instance' => '',
                ],
                'is_active'       => false,
            ]);
        }

        return response()->json(array_merge(
            ['configured' => true],
            $cliente->storefront->toArray()
        ));
    }

    public function upsert(Request $request, int $id)
    {
        $cliente    = Cliente::with('storefront')->findOrFail($id);
        $existingId = $cliente->storefront?->id;
        $antes      = $cliente->storefront?->cf_project_name;

        // Si se enlaza un Worker sin escribir el dominio, se toma el que ya tiene en Cloudflare
        if ($request->filled('cf_project_name') && ! $request->filled('domain')) {
            $suyo = Cloudflare::dominiosPorRuta()[$request->input('cf_project_name')][0] ?? null;
            if ($suyo && ! ClienteStorefront::where('domain', $suyo)->where('cliente_id', '!=', $cliente->id)->exists()) {
                $request->merge(['domain' => $suyo]);
            }
        }

        if ($request->has('domain')) {
            $request->merge(['domain' => $this->normalizeHost($request->input('domain'))]);
        }

        $data = $request->validate([
            'domain'                         => [
                'nullable', 'string', 'max:190',
                Rule::unique('cliente_storefronts', 'domain')->ignore($existingId),
            ],
            'cf_project_name'                => [
                'nullable', 'string', 'max:120',
                Rule::unique('cliente_storefronts', 'cf_project_name')->ignore($existingId),
            ],
            'template_slug'                  => ['required', Rule::in(self::ALLOWED_TEMPLATES)],
            'company_id'                     => 'nullable|integer|min:1',
            'api_base'                       => 'nullable|url|max:255',
            'is_active'                      => 'boolean',
            'theme'                          => 'nullable|array',
            'theme.name'                     => 'nullable|string|max:120',
            'theme.primary'                  => 'nullable|string|max:30',
            'theme.font'                     => 'nullable|string|max:80',
            'theme.logo_url'                 => 'nullable|string|max:500',
            'integrations'                   => 'nullable|array',
            'integrations.ga4'               => 'nullable|string|max:60',
            'integrations.fb_pixel'          => 'nullable|string|max:60',
            'integrations.tiktok_pixel'      => 'nullable|string|max:60',
            'integrations.whatsapp_instance' => 'nullable|string|max:120',
        ]);

        $storefront = ClienteStorefront::updateOrCreate(
            ['cliente_id' => $cliente->id],
            [
                'domain'          => $data['domain'] ?? null,
                'cf_project_name' => $data['cf_project_name'] ?? null,
                'template_slug'   => $data['template_slug'],
                'company_id'      => $data['company_id'] ?? null,
                'api_base'        => !empty($data['api_base']) ? rtrim($data['api_base'], '/') : $this->defaultApiBase(),
                'theme'           => $data['theme'] ?? [],
                'integrations'    => $data['integrations'] ?? [],
                'is_active'       => $data['is_active'] ?? true,
            ]
        );

        $activados = $storefront->cf_project_name
            ? $this->activarModulosWeb($cliente, $storefront->template_slug, $storefront->cf_project_name !== $antes)
            : [];

        return response()->json(array_merge(
            ['configured' => true, 'modulos_activados' => $activados],
            $storefront->fresh()->toArray()
        ));
    }

    public function destroy(int $id)
    {
        $cliente = Cliente::findOrFail($id);
        ClienteStorefront::where('cliente_id', $cliente->id)->delete();
        return response()->json(null, 204);
    }

    /**
     * Internal Bridge Endpoint for leymaken-storefront (Cloudflare Workers / Next.js).
     * GET /api/internal/storefront/tenant?host=example.com
     * Auth: X-Internal-Secret or X-Storefront-Token matching system_settings.internal_bridge_token
     */
    public function internalTenant(Request $request)
    {
        $expectedRow = DB::table('system_settings')->where('key', 'internal_bridge_token')->first();
        $expected    = $expectedRow ? (string) $expectedRow->value : '';
        $provided    = (string) ($request->header('X-Internal-Secret') ?: $request->header('X-Storefront-Token', ''));

        if ($expected === '' || $provided === '' || !hash_equals($expected, $provided)) {
            return response()->json(['message' => 'Unauthorized bridge token.'], 401);
        }

        $host = $this->normalizeHost($request->query('host'));
        if (!$host) {
            return response()->json(['message' => 'Missing host parameter.'], 400);
        }

        $candidates = [$host];
        if (str_starts_with($host, 'www.')) {
            $candidates[] = substr($host, 4);
        } else {
            $candidates[] = 'www.' . $host;
        }

        $storefront = ClienteStorefront::with(['cliente.suite.modules:id,slug', 'cliente.moduleOverrides:id,slug'])
            ->where('is_active', true)
            ->whereIn('domain', $candidates)
            ->first();

        if (!$storefront || !$storefront->cliente || $storefront->cliente->status === 'suspendido') {
            return response()->json(['message' => 'Tenant not found.'], 404);
        }

        $cliente    = $storefront->cliente;
        $suiteSlugs = $cliente->suite
            ? $cliente->suite->modules->pluck('slug')->all()
            : [];
        $activeMap = array_fill_keys($suiteSlugs, true);

        foreach ($cliente->moduleOverrides as $override) {
            if ($override->pivot->enabled) {
                $activeMap[$override->slug] = true;
            } else {
                unset($activeMap[$override->slug]);
            }
        }

        return response()->json([
            'id'              => $storefront->id,
            'cliente_id'      => $cliente->id,
            'cliente_slug'    => $cliente->slug,
            'domain'          => $storefront->domain,
            'cf_project_name' => $storefront->cf_project_name,
            'template_slug'   => $storefront->template_slug,
            'company_id'      => $storefront->company_id,
            'api_base'        => $storefront->api_base ?: $this->defaultApiBase(),
            'theme'           => $storefront->theme ?? [],
            'integrations'    => $storefront->integrations ?? [],
            'active_modules'  => array_values(array_keys($activeMap)),
        ]);
    }
}
