<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Module;
use App\Models\TenantUser;
use App\Services\TenantProvisioner;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class ClienteController extends Controller
{
    public function index()
    {
        return response()->json(
            Cliente::with(['suite', 'suites:id,slug,nombre,color,badge_class'])->orderBy('nombre')->get()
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
            'nombre'      => 'required|string|max:255',
            'slug'        => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:clientes,slug'],
            'email'       => 'nullable|email|max:255',
            'plan'        => 'required|in:starter,pro,enterprise',
            'suite_id'    => 'nullable|exists:suites,id',
            'suite_ids'   => 'nullable|array',
            'suite_ids.*' => 'integer|exists:suites,id',
        ]);

        $suiteIds = collect($data['suite_ids'] ?? [])->map(fn($v) => (int) $v)->unique()->values();
        if (!empty($data['suite_id']) && !$suiteIds->contains((int) $data['suite_id'])) {
            $suiteIds->prepend((int) $data['suite_id']);
        }
        $primarySuiteId = !empty($data['suite_id'])
            ? (int) $data['suite_id']
            : ($suiteIds->first() ?: null);

        $data['suite_id'] = $primarySuiteId;
        unset($data['suite_ids']);
        $data['status']  = 'trial';
        $data['db_name'] = 'erp_' . $data['slug'];

        $cliente = Cliente::create($data);

        if ($suiteIds->isNotEmpty()) {
            $syncPayload = [];
            foreach ($suiteIds as $sid) {
                $syncPayload[$sid] = ['is_primary' => $sid === $primarySuiteId];
            }
            $cliente->suites()->sync($syncPayload);
        }

        $cliente->load(['suite', 'suites:id,slug,nombre,color,badge_class']);

        app(TenantProvisioner::class)->provisionTempAdmin($cliente);

        return response()->json(
            $cliente->fresh()->load(['suite', 'suites:id,slug,nombre,color,badge_class']),
            201
        );
    }

    public function show(int $id)
    {
        $cliente = Cliente::with(['suite', 'suites:id,slug,nombre,color,badge_class'])->findOrFail($id);
        app(TenantProvisioner::class)->attachLiveTenantAccess($cliente);

        return response()->json($cliente);
    }

    public function update(Request $request, int $id)
    {
        $cliente = Cliente::findOrFail($id);

        if ($request->has('slug')) {
            $request->merge([
                'slug' => strtolower(trim((string) $request->input('slug'))),
            ]);
        }

        $data = $request->validate([
            'nombre'       => 'sometimes|string|max:255',
            'slug'         => ['sometimes', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:clientes,slug,' . $cliente->id],
            'razon_social' => 'sometimes|nullable|string|max:255',
            'rnc'          => 'sometimes|nullable|string|max:50',
            'email'        => 'sometimes|nullable|email',
            'telefono'     => 'sometimes|nullable|string|max:50',
            'direccion'    => 'sometimes|nullable|string|max:255',
            'plan'         => 'sometimes|in:starter,pro,enterprise',
            'status'       => 'sometimes|in:activo,trial,config,suspendido',
            'suite_id'     => 'sometimes|nullable|exists:suites,id',
            'suite_ids'    => 'sometimes|array',
            'suite_ids.*'  => 'integer|exists:suites,id',
            'api_enabled'  => 'sometimes|boolean',
        ]);

        $hasSuiteIds = array_key_exists('suite_ids', $data);
        $suiteIds    = $hasSuiteIds
            ? collect($data['suite_ids'])->map(fn($v) => (int) $v)->unique()->values()
            : null;
        unset($data['suite_ids']);

        // El dominio propio apunta a un sistema y a un slug concretos: si cambian, dejaría de abrir.
        $conDominio = DB::table('cliente_suite')->where('cliente_id', $cliente->id)->whereNotNull('dominio')->pluck('suite_id');
        if ($conDominio->isNotEmpty() && (($data['slug'] ?? $cliente->slug) !== $cliente->slug || ($hasSuiteIds && $conDominio->diff($suiteIds)->isNotEmpty()))) {
            return response()->json(['message' => 'Este cliente tiene un dominio conectado. Desconéctalo en la pestaña Dominio antes de cambiar el slug o quitar ese sistema.'], 422);
        }

        if ($hasSuiteIds) {
            $primarySuiteId = array_key_exists('suite_id', $data) && $data['suite_id']
                ? (int) $data['suite_id']
                : ($suiteIds->contains($cliente->suite_id) ? $cliente->suite_id : ($suiteIds->first() ?: null));
            $data['suite_id'] = $primarySuiteId;
        }

        $cliente->update($data);

        if ($hasSuiteIds) {
            $syncPayload = [];
            foreach ($suiteIds as $sid) {
                $syncPayload[$sid] = ['is_primary' => $sid === $cliente->suite_id];
            }
            $cliente->suites()->sync($syncPayload);
        } elseif (array_key_exists('suite_id', $data) && $data['suite_id']) {
            $cliente->suites()->syncWithoutDetaching([(int) $data['suite_id'] => ['is_primary' => true]]);
        }

        $cliente->load(['suite', 'suites:id,slug,nombre,color,badge_class']);

        app(TenantProvisioner::class)->syncCompany($cliente);

        return response()->json($cliente);
    }

    public function destroy(int $id)
    {
        $cliente = Cliente::findOrFail($id);
        if (DB::table('cliente_suite')->where('cliente_id', $cliente->id)->whereNotNull('dominio')->exists()) {
            return response()->json(['message' => 'Este cliente tiene un dominio conectado. Desconéctalo en la pestaña Dominio antes de eliminarlo.'], 422);
        }
        $cliente->delete();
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

        $fresh = $cliente->fresh()->load(['suite', 'suites:id,slug,nombre,color,badge_class']);
        app(TenantProvisioner::class)->attachLiveTenantAccess($fresh);

        return response()->json($fresh);
    }

    public function listTenantUsers(int $id)
    {
        $cliente = Cliente::findOrFail($id);
        $users = TenantUser::where('company_id', $cliente->id)
            ->orderByRaw("CASE WHEN role='admin' THEN 0 ELSE 1 END")
            ->orderBy('id')
            ->get(['id', 'name', 'email', 'role', 'active', 'status', 'is_first_login', 'last_login_at', 'created_at']);

        return response()->json($users);
    }

    public function resetTenantUserPassword(Request $request, int $id, int $uid)
    {
        $cliente = Cliente::findOrFail($id);
        $user = TenantUser::where('company_id', $cliente->id)->findOrFail($uid);

        // Temporal: el ERP le pide poner la suya al entrar.
        $newPass = Str::password(12, symbols: false);
        $user->update(['password' => Hash::make($newPass), 'is_first_login' => true]);

        // If this user is the admin, update stored temp password
        if ($user->email === $cliente->admin_email) {
            $cliente->update(['admin_temp_password' => $newPass]);
        }

        return response()->json([
            'ok'       => true,
            'email'    => $user->email,
            'password' => $newPass,
        ]);
    }

    public function toggleTenantUser(int $id, int $uid)
    {
        $cliente = Cliente::findOrFail($id);
        $user = TenantUser::where('company_id', $cliente->id)->findOrFail($uid);
        if ($user->active && $user->role === 'admin'
            && ! TenantUser::where('company_id', $cliente->id)->where('role', 'admin')->where('active', true)->whereKeyNot($user->id)->exists()) {
            return response()->json(['message' => 'Es el único administrador con acceso. Si lo quitas, el cliente no podrá entrar a su ERP.'], 422);
        }

        $user->update(['active' => ! $user->active]);
        return response()->json(['ok' => true, 'active' => $user->active]);
    }

    public function modules(Request $request, int $id)
    {
        $cliente = Cliente::with(['suite.modules:id,slug', 'suites.modules:id,slug'])->findOrFail($id);
        $allModules = Module::where('is_active', true)
            ->orderBy('origin_suite_slug')
            ->orderBy('nombre')
            ->get();

        $requestedSuiteId = $request->query('suite_id') ? (int) $request->query('suite_id') : null;
        $targetSuite = null;
        if ($requestedSuiteId) {
            $targetSuite = $cliente->suites->firstWhere('id', $requestedSuiteId)
                ?? ($cliente->suite && $cliente->suite->id === $requestedSuiteId ? $cliente->suite : null)
                ?? \App\Models\Suite::with('modules:id,slug')->find($requestedSuiteId);
        }
        if (! $targetSuite) {
            $targetSuite = $cliente->suite ?? $cliente->suites->first();
        }
        $targetSuiteId = $targetSuite?->id;

        $suiteModuleIds = $targetSuite
            ? $targetSuite->modules->pluck('id')->unique()->values()->all()
            : [];

        $overrideRows = DB::table('cliente_module')
            ->where('cliente_id', $cliente->id)
            ->when($targetSuiteId, fn($q) => $q->where('suite_id', $targetSuiteId))
            ->get()
            ->keyBy('module_id');

        $items = $allModules->map(function (Module $m) use ($suiteModuleIds, $overrideRows) {
            $inSuite  = in_array($m->id, $suiteModuleIds, true);
            $override = $overrideRows->get($m->id);
            $enabled  = $override ? (bool) $override->enabled : $inSuite;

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
            'suite_id'     => $targetSuiteId,
            'suite_slug'   => $targetSuite?->slug,
            'suite_nombre' => $targetSuite?->nombre,
            'active_slugs' => $items->where('enabled', true)->pluck('slug')->values(),
            'modules'      => $items,
        ]);
    }

    public function syncModules(Request $request, int $id)
    {
        $cliente = Cliente::with(['suite.modules:id,slug', 'suites.modules:id,slug'])->findOrFail($id);

        $data = $request->validate([
            'suite_id'             => 'sometimes|nullable|integer|exists:suites,id',
            'enabled_module_ids'   => 'required|array',
            'enabled_module_ids.*' => 'integer|exists:modules,id',
        ]);

        $requestedSuiteId = isset($data['suite_id']) && $data['suite_id'] ? (int) $data['suite_id'] : null;
        $targetSuite = $requestedSuiteId
            ? ($cliente->suites->firstWhere('id', $requestedSuiteId) ?? \App\Models\Suite::with('modules:id,slug')->find($requestedSuiteId))
            : ($cliente->suite ?? $cliente->suites->first());
        $targetSuiteId = $targetSuite?->id;

        $allModules = Module::where('is_active', true)->get();
        $byId   = $allModules->keyBy('id');
        $bySlug = $allModules->keyBy('slug');

        $suiteModuleIds = $targetSuite
            ? $targetSuite->modules->pluck('id')->all()
            : [];

        // Expand dependencies only for cross-suite/add-on modules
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

        // Persist only overrides for (cliente_id, targetSuiteId) without touching other suites
        DB::transaction(function () use ($cliente, $targetSuiteId, $allModules, $suiteModuleIds, $enabledSet) {
            DB::table('cliente_module')
                ->where('cliente_id', $cliente->id)
                ->where('suite_id', $targetSuiteId)
                ->delete();

            $now = now();
            $inserts = [];
            foreach ($allModules as $m) {
                $inSuite = in_array($m->id, $suiteModuleIds, true);
                $enabled = isset($enabledSet[$m->id]);
                if ($enabled !== $inSuite) {
                    $inserts[] = [
                        'cliente_id' => $cliente->id,
                        'suite_id'   => $targetSuiteId,
                        'module_id'  => $m->id,
                        'enabled'    => $enabled ? 1 : 0,
                        'is_addon'   => (!$inSuite && $enabled) ? 1 : 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }

            if (!empty($inserts)) {
                DB::table('cliente_module')->insert($inserts);
            }
        });

        $activeSlugs = $allModules
            ->filter(fn($m) => isset($enabledSet[$m->id]))
            ->pluck('slug')
            ->values()
            ->all();

        app(TenantProvisioner::class)->syncCompany($cliente, $activeSlugs);

        $request->query->set('suite_id', $targetSuiteId);
        return $this->modules($request, $id);
    }
}
