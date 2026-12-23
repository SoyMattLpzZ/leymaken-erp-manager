<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClienteStorefront;
use Illuminate\Support\Facades\Http;

class CloudflareController extends Controller
{
    public function pages()
    {
        $token     = env('CF_API_TOKEN');
        $accountId = env('CF_ACCOUNT_ID');

        if (! $token || ! $accountId) {
            return response()->json(['error' => 'Cloudflare no configurado. Agrega CF_API_TOKEN y CF_ACCOUNT_ID al .env del backend.'], 503);
        }

        $page    = 1;
        $perPage = 100;
        $all     = [];

        do {
            $resp = Http::withToken($token)
                ->timeout(10)
                ->get("https://api.cloudflare.com/client/v4/accounts/{$accountId}/pages/projects", [
                    'page'     => $page,
                    'per_page' => $perPage,
                ]);

            if (! $resp->successful()) {
                return response()->json(['error' => 'Error al contactar Cloudflare API: ' . $resp->status()], 502);
            }

            $result = $resp->json('result', []);
            $all    = array_merge($all, $result);
            $info   = $resp->json('result_info', []);
            $total  = (int) ($info['total_count'] ?? count($result));
            $page++;
        } while (count($all) < $total && count($result) === $perPage);

        // Which projects are already assigned (and to which client)
        $assigned = ClienteStorefront::whereNotNull('cf_project_name')
            ->with('cliente:id,nombre')
            ->get()
            ->keyBy('cf_project_name');

        $projects = collect($all)->map(function (array $p) use ($assigned) {
            $sf = $assigned->get($p['name'] ?? '');

            // Best URL: first custom domain, then .pages.dev subdomain
            $domain = $p['domains'][0] ?? $p['subdomain'] ?? null;

            return [
                'name'        => $p['name'],
                'url'         => $domain,
                'subdomain'   => $p['subdomain'] ?? null,
                'domains'     => $p['domains'] ?? [],
                'assigned_to' => $sf ? [
                    'cliente_id' => $sf->cliente_id,
                    'nombre'     => $sf->cliente->nombre ?? '—',
                ] : null,
            ];
        })->sortBy('name')->values();

        return response()->json($projects);
    }
}
