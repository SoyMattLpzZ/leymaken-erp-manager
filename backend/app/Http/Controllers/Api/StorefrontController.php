<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\ClienteStorefront;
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

        return response()->json(array_merge(
            ['configured' => true],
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
