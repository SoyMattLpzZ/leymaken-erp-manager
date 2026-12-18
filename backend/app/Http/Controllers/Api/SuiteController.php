<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Suite;
use App\Services\TenantProvisioner;
use Illuminate\Http\Request;

class SuiteController extends Controller
{
    public function index()
    {
        $suites = Suite::with([
                'modules:id,slug,nombre,origin_suite_slug,categoria,is_addon',
                'demo',
            ])
            ->withCount([
                'clientes' => fn($q) => $q->where('is_demo', false),
            ])
            ->orderBy('nombre')
            ->get();

        $provisioner = app(TenantProvisioner::class);
        $suites->each(function ($s) use ($provisioner) {
            if ($s->demo) {
                $provisioner->attachLiveTenantAccess($s->demo);
            }
        });

        return response()->json($suites);
    }

    public function syncModules(Request $request, int $id)
    {
        $suite = Suite::findOrFail($id);

        $data = $request->validate([
            'module_ids'   => 'required|array',
            'module_ids.*' => 'integer|exists:modules,id',
        ]);

        $suite->modules()->sync($data['module_ids']);

        return response()->json(
            $suite->load([
                'modules:id,slug,nombre,origin_suite_slug,categoria,is_addon',
                'demo',
            ])->loadCount([
                'clientes' => fn($q) => $q->where('is_demo', false),
            ])
        );
    }

    public function launchDemo(Request $request, int $id)
    {
        $suite = Suite::findOrFail($id);

        $data = $request->validate([
            'days' => 'sometimes|integer|min:1|max:365',
        ]);

        $days     = $data['days'] ?? 30;
        $slug     = 'demo-' . $suite->slug;
        $email    = 'demo@' . $suite->slug . '.leymaken.com';
        $password = 'Demo' . ucfirst(substr($suite->slug, 0, 4)) . '!' . random_int(100, 999);

        $demo = Cliente::updateOrCreate(
            ['slug' => $slug],
            [
                'nombre'          => 'Demo ' . $suite->nombre,
                'email'           => $email,
                'plan'            => 'enterprise',
                'status'          => 'activo',
                'suite_id'        => $suite->id,
                'db_name'         => 'erp_demo_' . $suite->slug,
                'api_enabled'     => true,
                'is_demo'         => true,
                'demo_email'      => $email,
                'demo_password'   => $password,
                'demo_expires_at' => now()->addDays($days),
            ]
        );

        $demo->load('suite');
        app(TenantProvisioner::class)->provisionTempAdmin($demo, $email, $password);

        return response()->json($demo->fresh()->load('suite'), 201);
    }

    public function toggleDemo(int $id)
    {
        $demo = Cliente::where('suite_id', $id)
            ->where('is_demo', true)
            ->latest()
            ->firstOrFail();

        $demo->update([
            'status' => $demo->status === 'activo' ? 'suspendido' : 'activo',
        ]);
        $demo->load('suite');
        app(TenantProvisioner::class)->syncCompany($demo);

        return response()->json($demo);
    }
}
