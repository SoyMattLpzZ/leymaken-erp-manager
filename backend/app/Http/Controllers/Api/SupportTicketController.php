<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SupportTicketController extends Controller
{
    public function index(Request $request)
    {
        $query = DB::table('support_tickets as t')
            ->leftJoin('clientes as c', 'c.id', '=', 't.company_id')
            ->select(
                't.*',
                'c.nombre as cliente_nombre',
                'c.slug as cliente_slug'
            )
            ->orderByRaw("FIELD(t.status, 'open', 'in_progress', 'resolved', 'closed')")
            ->orderByDesc('t.created_at');

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('t.status', $request->status);
        }
        if ($request->filled('priority') && $request->priority !== 'all') {
            $query->where('t.priority', $request->priority);
        }
        if ($request->filled('q')) {
            $q = '%' . $request->q . '%';
            $query->where(function ($sub) use ($q) {
                $sub->where('t.subject', 'like', $q)
                    ->orWhere('t.message', 'like', $q)
                    ->orWhere('t.user_email', 'like', $q)
                    ->orWhere('c.nombre', 'like', $q);
            });
        }

        $tickets = $query->limit(200)->get();

        $counts = DB::table('support_tickets')
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_count,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_count,
                SUM(CASE WHEN status IN ('resolved','closed') THEN 1 ELSE 0 END) as resolved_count
            ")
            ->first();

        return response()->json([
            'tickets' => $tickets,
            'counts'  => [
                'total'       => (int) ($counts->total ?? 0),
                'open'        => (int) ($counts->open_count ?? 0),
                'in_progress' => (int) ($counts->in_progress_count ?? 0),
                'resolved'    => (int) ($counts->resolved_count ?? 0),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'company_id' => 'nullable|integer|exists:clientes,id',
            'suite'      => 'nullable|string|max:50',
            'module'     => 'nullable|string|max:100',
            'user_email' => 'nullable|email|max:190',
            'subject'    => 'required|string|max:255',
            'message'    => 'required|string|max:5000',
            'priority'   => 'nullable|in:low,medium,high,urgent',
        ]);

        $now = now();
        $id = DB::table('support_tickets')->insertGetId([
            'company_id' => $data['company_id'] ?? null,
            'suite'      => $data['suite'] ?? null,
            'module'     => $data['module'] ?? null,
            'user_email' => $data['user_email'] ?? $request->user()?->email,
            'subject'    => $data['subject'],
            'message'    => $data['message'],
            'status'     => 'open',
            'priority'   => $data['priority'] ?? 'medium',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return response()->json(DB::table('support_tickets')->where('id', $id)->first(), 201);
    }

    public function update(Request $request, int $id)
    {
        $ticket = DB::table('support_tickets')->where('id', $id)->first();
        if (! $ticket) {
            return response()->json(['message' => 'Ticket no encontrado.'], 404);
        }

        $data = $request->validate([
            'status'   => 'nullable|in:open,in_progress,resolved,closed',
            'priority' => 'nullable|in:low,medium,high,urgent',
            'reply'    => 'nullable|string|max:5000',
        ]);

        $payload = ['updated_at' => now()];
        if (isset($data['status'])) {
            $payload['status'] = $data['status'];
            if (in_array($data['status'], ['resolved', 'closed'], true)) {
                $payload['resolved_at'] = now();
            }
        }
        if (isset($data['priority'])) {
            $payload['priority'] = $data['priority'];
        }
        if (array_key_exists('reply', $data) && trim((string) $data['reply']) !== '') {
            $payload['reply']      = trim((string) $data['reply']);
            $payload['replied_at'] = now();
            if (! isset($data['status']) && $ticket->status === 'open') {
                $payload['status'] = 'in_progress';
            }
        }

        DB::table('support_tickets')->where('id', $id)->update($payload);

        return response()->json(DB::table('support_tickets')->where('id', $id)->first());
    }

    public function destroy(int $id)
    {
        DB::table('support_tickets')->where('id', $id)->delete();
        return response()->json(['ok' => true]);
    }
}
