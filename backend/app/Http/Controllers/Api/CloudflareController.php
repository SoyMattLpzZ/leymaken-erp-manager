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

        $http = Http::withToken($token)->timeout(10);

        $scriptsResp = $http->get("https://api.cloudflare.com/client/v4/accounts/{$accountId}/workers/scripts");
        if (! $scriptsResp->successful()) {
            return response()->json(['error' => 'Error al contactar Cloudflare API: ' . $scriptsResp->status()], 502);
        }

        $domainsResp = $http->get("https://api.cloudflare.com/client/v4/accounts/{$accountId}/workers/domains");
        $rawDomains  = $domainsResp->successful() ? $domainsResp->json('result', []) : [];

        // Build map: service_name → [hostnames]
        $domainMap = [];
        foreach ($rawDomains as $d) {
            $svc = $d['service'] ?? '';
            if ($svc) {
                $domainMap[$svc][] = $d['hostname'];
            }
        }

        $assigned = ClienteStorefront::whereNotNull('cf_project_name')
            ->with('cliente:id,nombre')
            ->get()
            ->keyBy('cf_project_name');

        $projects = collect($scriptsResp->json('result', []))->map(function (array $p) use ($assigned, $domainMap) {
            $name    = $p['id'] ?? $p['name'] ?? '';
            $sf      = $assigned->get($name);
            $domains = $domainMap[$name] ?? [];
            $url     = $domains[0] ?? null;

            return [
                'name'        => $name,
                'url'         => $url,
                'subdomain'   => null,
                'domains'     => $domains,
                'assigned_to' => $sf ? [
                    'cliente_id' => $sf->cliente_id,
                    'nombre'     => $sf->cliente->nombre ?? '—',
                ] : null,
            ];
        })->sortBy('name')->values();

        return response()->json($projects);
    }
}
