<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Module;
use App\Services\TenantProvisioner;
use Illuminate\Http\Request;

class ClienteController extends Controller
{
    public function index()
    {
        return response()->json(
            Cliente::with('suite')->orderBy('nombre')->get()
        );
    }

    public function store(Request $request)
    {
        if ($request->has('slug')) {
            $request->merge([
                'slug' => strtolower(trim((string) $request->input('slug'))),
            ]);
        }

        $data = $request->validate([
            'nombre'   => 'required|string|max:255',
            'slug'     => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:clientes,slug'],
            'email'    => 'nullable|email|max:255',
            'plan'     => 'required|in:starter,pro,enterprise',
            'suite_id' => 'nullable|exists:suites,id',
        ]);

        $data['status']  = 'trial';
        $data['db_name'] = 'erp_' . $data['slug'];

        $cliente = Cliente::create($data);
        $cliente->load('suite');

        app(TenantProvisioner::class)->provisionTempAdmin($cliente);

        return response()->json(
            $cliente->fresh()->load('suite'),
            201
        );
    }

    public function show(int $id)
    {
        $cliente = Cliente::with('suite')->findOrFail($id);
        app(TenantProvisioner::class)->attachLiveTenantAccess($cliente);

        return response()->json($cliente);
    }

    public function update(Request $request, int $id)
    {
        $cliente = Cliente::findOrFail($id);

        $data = $request->validate([
            'nombre'      => 'sometimes|string|max:255',
            'email'       => 'sometimes|nullable|email',
            'plan'        => 'sometimes|in:starter,pro,enterprise',
            'status'      => 'sometimes|in:activo,trial,config,suspendido',
            'suite_id'    => 'sometimes|nullable|exists:suites,id',
            'api_enabled' => 'sometimes|boolean',
        ]);

        $cliente->update($data);
        $cliente->load('suite');

        app(TenantProvisioner::class)->syncCompany($cliente);

        return response()->json($cliente);
    }

    public function destroy(int $id)
    {
        Cliente::findOrFail($id)->delete();
        return response()->json(null, 204);
    }

    public function resetAdmin(Request $request, int $id)
    {
        $cliente = Cliente::with('suite')->findOrFail($id);

        $data = $request->validate([
            'email' => 'sometimes|nullable|email|max:150',
        ]);

        app(TenantProvisioner::class)->provisionTempAdmin(
            $cliente,
            $data['email'] ?? null
        );

        $fresh = $cliente->fresh()->load('suite');
        app(TenantProvisioner::class)->attachLiveTenantAccess($fresh);

        return response()->json($fresh);
    }

    public function modules(int $id)
    {
        $cliente = Cliente::with(['suite.modules:id,slug', 'moduleOverrides:id,slug'])->findOrFail($id);
        $allModules = Module::where('is_active', true)
            ->orderBy('origin_suite_slug')
            ->orderBy('nombre')
            ->get();

        $suiteModuleIds = $cliente->suite
            ? $cliente->suite->modules->pluck('id')->all()
            : [];

        $overrides = $cliente->moduleOverrides->keyBy('id');

        $items = $allModules->map(function (Module $m) use ($suiteModuleIds, $overrides) {
            $inSuite  = in_array($m->id, $suiteModuleIds, true);
            $override = $overrides->get($m->id);
            $enabled  = $override ? (bool) $override->pivot->enabled : $inSuite;

            return [
                'id'                => $m->id,
                'slug'              => $m->slug,
                'nombre'            => $m->nombre,
                'origin_suite_slug' => $m->origin_suite_slug,
                'categoria'         => $m->categoria,
                'descripcion'       => $m->descripcion,
                'requires'          => $m->requires ?? [],
                'is_addon'          => (bool) $m->is_addon,
                'in_suite'          => $inSuite,
                'enabled'           => $enabled,
                'is_cross_suite'    => !$inSuite && $enabled,
            ];
        })->values();

        return response()->json([
            'cliente_id'   => $cliente->id,
            'suite_slug'   => $cliente->suite?->slug,
            'suite_nombre' => $cliente->suite?->nombre,
            'active_slugs' => $items->where('enabled', true)->pluck('slug')->values(),
            'modules'      => $items,
        ]);
    }

    public function syncModules(Request $request, int $id)
    {
        $cliente = Cliente::with('suite.modules:id,slug')->findOrFail($id);

        $data = $request->validate([
            'enabled_module_ids'   => 'required|array',
            'enabled_module_ids.*' => 'integer|exists:modules,id',
        ]);

        $allModules = Module::where('is_active', true)->get();
        $byId   = $allModules->keyBy('id');
        $bySlug = $allModules->keyBy('slug');

        $suiteModuleIds = $cliente->suite
            ? $cliente->suite->modules->pluck('id')->all()
            : [];

        // Expand dependencies only for cross-suite/add-on modules (never pull external
        // modules automatically from a suite's own native modules, e.g. Gerencia's inventario/compras)
        $enabledSet = [];
        $queue = array_map('intval', $data['enabled_module_ids']);
        while (!empty($queue)) {
            $mid = array_shift($queue);
            if (isset($enabledSet[$mid]) || !$byId->has($mid)) {
                continue;
            }
            $enabledSet[$mid] = true;
            if (in_array($mid, $suiteModuleIds, true)) {
                continue;
            }
            $requires = $byId->get($mid)->requires ?? [];
            foreach ($requires as $reqSlug) {
                $reqMod = $bySlug->get($reqSlug);
                if ($reqMod && !isset($enabledSet[$reqMod->id])) {
                    $queue[] = $reqMod->id;
                }
            }
        }

        $syncPayload = [];
        foreach ($allModules as $m) {
            $inSuite = in_array($m->id, $suiteModuleIds, true);
            $enabled = isset($enabledSet[$m->id]);

            // Persist only overrides relative to the suite default
            if ($enabled !== $inSuite) {
                $syncPayload[$m->id] = [
                    'enabled'  => $enabled,
                    'is_addon' => !$inSuite && $enabled,
                ];
            }
        }

        $cliente->moduleOverrides()->sync($syncPayload);

        $activeSlugs = $allModules
            ->filter(fn($m) => isset($enabledSet[$m->id]))
            ->pluck('slug')
            ->values()
            ->all();

        app(TenantProvisioner::class)->syncCompany($cliente, $activeSlugs);

        return $this->modules($id);
    }
}
