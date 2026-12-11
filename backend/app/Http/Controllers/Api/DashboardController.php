<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Suite;

class DashboardController extends Controller
{
    public function index()
    {
        $bySuite = Suite::withCount('clientes')
            ->get()
            ->filter(fn($s) => $s->clientes_count > 0)
            ->map(fn($s) => [
                'suite' => $s->slug,
                'count' => $s->clientes_count,
                'color' => $s->color,
            ])
            ->values();

        $byPlan = Cliente::selectRaw('plan, COUNT(*) as count')
            ->groupBy('plan')
            ->get()
            ->map(fn($row) => [
                'plan'  => $row->plan,
                'count' => (int) $row->count,
            ])
            ->values();

        return response()->json([
            'total_clientes'       => Cliente::count(),
            'clientes_activos'     => Cliente::where('status', 'activo')->count(),
            'clientes_trial'       => Cliente::where('status', 'trial')->count(),
            'clientes_api_enabled' => Cliente::where('api_enabled', true)->count(),
            'by_suite'             => $bySuite,
            'by_plan'              => $byPlan,
            'recientes'            => Cliente::with('suite')->latest()->take(5)->get(),
        ]);
    }
}
