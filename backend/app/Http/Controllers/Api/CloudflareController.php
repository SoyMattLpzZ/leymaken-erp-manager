<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ClienteStorefront;
use App\Support\Cloudflare;
use Illuminate\Support\Facades\Http;

class CloudflareController extends Controller
{
    public function pages()
    {
        $token     = Cloudflare::token();
        $accountId = Cloudflare::cuenta();

        if (! $token || ! $accountId) {
            return response()->json(['error' => 'Falta la clave de Cloudflare en el servidor del Manager.'], 503);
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

        foreach (Cloudflare::dominiosPorRuta() as $svc => $hosts) {
            $domainMap[$svc] = array_values(array_unique(array_merge($domainMap[$svc] ?? [], $hosts)));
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
