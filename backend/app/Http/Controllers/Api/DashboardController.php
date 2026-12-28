<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\Module;
use App\Models\Suite;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DashboardController extends Controller
{
    public function index()
    {
        $realQuery = Cliente::where(function ($q) {
            $q->where('is_demo', false)->orWhereNull('is_demo');
        });

        $suites = Suite::withCount([
            'clientes as real_clientes_count' => fn($q) => $q->where(fn($s) => $s->where('is_demo', false)->orWhereNull('is_demo')),
            'clientes as demo_clientes_count' => fn($q) => $q->where('is_demo', true),
            'modules',
        ])->get();

        $demosBySuite = Cliente::where('is_demo', true)
            ->latest()
            ->get()
            ->keyBy('suite_id');

        $suitesOverview = $suites->map(function ($s) use ($demosBySuite) {
            $demo = $demosBySuite->get($s->id);
            return [
                'id'            => $s->id,
                'slug'          => $s->slug,
                'nombre'        => $s->nombre,
                'color'         => $s->color,
                'clientes_count'=> (int) $s->real_clientes_count,
                'modules_count' => (int) $s->modules_count,
                'has_demo'      => (bool) $demo,
                'demo_slug'     => $demo?->slug,
            ];
        })->values();

        $bySuite = $suites->map(fn($s) => [
            'suite' => $s->slug,
            'nombre'=> $s->nombre,
            'count' => (int) $s->real_clientes_count,
            'color' => $s->color,
        ])->values();

        $byPlan = (clone $realQuery)
            ->selectRaw('plan, COUNT(*) as count')
            ->groupBy('plan')
            ->get()
            ->map(fn($row) => [
                'plan'  => $row->plan,
                'count' => (int) $row->count,
            ])
            ->values();

        $byStatus = (clone $realQuery)
            ->selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->get()
            ->mapWithKeys(fn($row) => [$row->status => (int) $row->count]);

        $support = [
            'total'       => 0,
            'open'        => 0,
            'in_progress' => 0,
            'resolved'    => 0,
            'urgent_open' => 0,
            'recent'      => [],
        ];

        if (Schema::hasTable('support_tickets')) {
            $counts = DB::table('support_tickets')
                ->selectRaw("
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_count,
                    SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_count,
                    SUM(CASE WHEN status IN ('resolved','closed') THEN 1 ELSE 0 END) as resolved_count,
                    SUM(CASE WHEN status IN ('open','in_progress') AND priority IN ('high','urgent') THEN 1 ELSE 0 END) as urgent_open
                ")
                ->first();

            $recentTickets = DB::table('support_tickets as t')
                ->leftJoin('clientes as c', 'c.id', '=', 't.company_id')
                ->select('t.id', 't.subject', 't.status', 't.priority', 't.suite as suite_slug', 't.created_at', 'c.nombre as cliente_nombre')
                ->whereIn('t.status', ['open', 'in_progress'])
                ->orderByRaw("FIELD(t.priority, 'urgent', 'high', 'medium', 'low')")
                ->orderByDesc('t.created_at')
                ->limit(4)
                ->get();

            $support = [
                'total'       => (int) ($counts->total ?? 0),
                'open'        => (int) ($counts->open_count ?? 0),
                'in_progress' => (int) ($counts->in_progress_count ?? 0),
                'resolved'    => (int) ($counts->resolved_count ?? 0),
                'urgent_open' => (int) ($counts->urgent_open ?? 0),
                'recent'      => $recentTickets,
            ];
        }

        return response()->json([
            'total_clientes'       => (clone $realQuery)->count(),
            'clientes_activos'     => (clone $realQuery)->where('status', 'activo')->count(),
            'clientes_trial'       => (clone $realQuery)->where('status', 'trial')->count(),
            'clientes_config'      => (clone $realQuery)->where('status', 'config')->count(),
            'clientes_suspendidos' => (clone $realQuery)->where('status', 'suspendido')->count(),
            'demos_activas'        => Cliente::where('is_demo', true)->count(),
            'clientes_api_enabled' => (clone $realQuery)->where('api_enabled', true)->count(),
            'total_suites'         => $suites->count(),
            'total_modulos'        => Module::where('is_active', true)->count(),
            'total_addons'         => Module::where('is_active', true)->where('is_addon', true)->count(),
            'suites_overview'      => $suitesOverview,
            'by_suite'             => $bySuite,
            'by_plan'              => $byPlan,
            'by_status'            => $byStatus,
            'support'              => $support,
            'recientes'            => Cliente::with(['suite', 'suites:id,slug,nombre'])->latest()->take(6)->get(),
        ]);
    }
}
