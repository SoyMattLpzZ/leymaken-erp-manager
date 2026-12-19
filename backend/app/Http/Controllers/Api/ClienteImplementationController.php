<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\ClienteImplementation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class ClienteImplementationController extends Controller
{
    public function index(int $clienteId)
    {
        Cliente::findOrFail($clienteId);

        $items = ClienteImplementation::where('cliente_id', $clienteId)
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->get();

        return response()->json($items);
    }

    public function store(Request $request, int $clienteId)
    {
        Cliente::findOrFail($clienteId);

        $data = $request->validate([
            'name'                  => 'required|string|max:160',
            'type'                  => 'required|in:zkteco_biometric,custom_api,webhook,erp_sync,ecommerce_api',
            'module_slug'           => 'nullable|string|max:80',
            'base_url'              => 'required|url|max:500',
            'health_path'           => 'nullable|string|max:200',
            'auth_type'             => 'sometimes|in:none,bearer,api_key,basic',
            'auth_header'           => 'nullable|string|max:80',
            'auth_token'            => 'nullable|string|max:1000',
            'poll_interval_seconds' => 'sometimes|integer|min:5|max:86400',
            'config'                => 'nullable|array',
            'is_active'             => 'sometimes|boolean',
            'notes'                 => 'nullable|string|max:2000',
        ]);

        $data['cliente_id']  = $clienteId;
        $data['base_url']    = rtrim($data['base_url'], '/');
        $data['health_path'] = $data['health_path'] ?: '/';
        $data['auth_type']   = $data['auth_type'] ?? 'none';
        $data['is_active']   = $data['is_active'] ?? true;

        $impl = ClienteImplementation::create($data);

        return response()->json($impl, 201);
    }

    public function update(Request $request, int $clienteId, int $implId)
    {
        $impl = ClienteImplementation::where('cliente_id', $clienteId)->findOrFail($implId);

        $data = $request->validate([
            'name'                  => 'sometimes|string|max:160',
            'type'                  => 'sometimes|in:zkteco_biometric,custom_api,webhook,erp_sync,ecommerce_api',
            'module_slug'           => 'sometimes|nullable|string|max:80',
            'base_url'              => 'sometimes|url|max:500',
            'health_path'           => 'sometimes|nullable|string|max:200',
            'auth_type'             => 'sometimes|in:none,bearer,api_key,basic',
            'auth_header'           => 'sometimes|nullable|string|max:80',
            'auth_token'            => 'sometimes|nullable|string|max:1000',
            'poll_interval_seconds' => 'sometimes|integer|min:5|max:86400',
            'config'                => 'sometimes|nullable|array',
            'is_active'             => 'sometimes|boolean',
            'notes'                 => 'sometimes|nullable|string|max:2000',
        ]);

        if (isset($data['base_url'])) {
            $data['base_url'] = rtrim($data['base_url'], '/');
        }
        if (array_key_exists('health_path', $data) && !$data['health_path']) {
            $data['health_path'] = '/';
        }

        $impl->update($data);

        return response()->json($impl->fresh());
    }

    public function destroy(int $clienteId, int $implId)
    {
        $impl = ClienteImplementation::where('cliente_id', $clienteId)->findOrFail($implId);
        $impl->delete();

        return response()->json(null, 204);
    }

    public function test(int $clienteId, int $implId)
    {
        $impl = ClienteImplementation::where('cliente_id', $clienteId)->findOrFail($implId);

        $path = '/' . ltrim($impl->health_path ?: '/', '/');
        $url  = rtrim($impl->base_url, '/') . $path;

        $headers = ['Accept' => 'application/json'];
        if ($impl->auth_type === 'bearer' && $impl->auth_token) {
            $headers['Authorization'] = 'Bearer ' . $impl->auth_token;
        } elseif ($impl->auth_type === 'api_key' && $impl->auth_token) {
            $headerName = $impl->auth_header ?: 'X-API-Key';
            $headers[$headerName] = $impl->auth_token;
        } elseif ($impl->auth_type === 'basic' && $impl->auth_token) {
            $headers['Authorization'] = 'Basic ' . base64_encode($impl->auth_token);
        }

        $start = microtime(true);
        try {
            $resp = Http::timeout(6)->withHeaders($headers)->get($url);
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $code = $resp->status();
            $body = trim(substr($resp->body(), 0, 400));

            $impl->update([
                'last_status'           => $code >= 200 && $code < 400 ? 'online' : 'offline',
                'last_http_code'        => $code,
                'last_latency_ms'       => $latencyMs,
                'last_checked_at'       => now(),
                'last_response_preview' => $body !== '' ? $body : "HTTP {$code}",
            ]);
        } catch (\Throwable $e) {
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $impl->update([
                'last_status'           => 'error',
                'last_http_code'        => null,
                'last_latency_ms'       => $latencyMs,
                'last_checked_at'       => now(),
                'last_response_preview' => substr($e->getMessage(), 0, 400),
            ]);
        }

        return response()->json($impl->fresh());
    }

    public function sync(Request $request, int $clienteId, int $implId)
    {
        $cliente = Cliente::findOrFail($clienteId);
        $impl    = ClienteImplementation::where('cliente_id', $clienteId)->findOrFail($implId);

        $url = rtrim($impl->base_url, '/') . '/sync';

        $headers = ['Accept' => 'application/json'];
        if ($impl->auth_type === 'bearer' && $impl->auth_token) {
            $headers['Authorization'] = 'Bearer ' . $impl->auth_token;
        } elseif ($impl->auth_type === 'api_key' && $impl->auth_token) {
            $headerName = $impl->auth_header ?: 'X-API-Key';
            $headers[$headerName] = $impl->auth_token;
        } elseif ($impl->auth_type === 'basic' && $impl->auth_token) {
            $headers['Authorization'] = 'Basic ' . base64_encode($impl->auth_token);
        }

        $payload = [
            'target_company_id' => $cliente->id,
            'source_company_id' => (int) ($request->input('source_company_id') ?? ($impl->config['source_company_id'] ?? 13)),
            'include_commerce'  => (bool) ($request->input('include_commerce', true)),
        ];

        $start = microtime(true);
        try {
            $resp = Http::timeout(90)->withHeaders($headers)->post($url, $payload);
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $code = $resp->status();
            $body = trim(substr($resp->body(), 0, 400));

            $impl->update([
                'last_status'           => $code >= 200 && $code < 400 ? 'online' : 'offline',
                'last_http_code'        => $code,
                'last_latency_ms'       => $latencyMs,
                'last_checked_at'       => now(),
                'last_response_preview' => $body !== '' ? $body : "HTTP {$code}",
            ]);

            if (! $resp->successful()) {
                return response()->json([
                    'message'        => 'Error al sincronizar datos desde el origen.',
                    'implementation' => $impl->fresh(),
                    'result'         => $resp->json() ?? $body,
                ], $code >= 400 ? $code : 502);
            }

            return response()->json([
                'implementation' => $impl->fresh(),
                'result'         => $resp->json(),
            ]);
        } catch (\Throwable $e) {
            $latencyMs = (int) round((microtime(true) - $start) * 1000);
            $impl->update([
                'last_status'           => 'error',
                'last_http_code'        => null,
                'last_latency_ms'       => $latencyMs,
                'last_checked_at'       => now(),
                'last_response_preview' => substr($e->getMessage(), 0, 400),
            ]);

            return response()->json([
                'message'        => 'No se pudo conectar al endpoint de sincronización: ' . $e->getMessage(),
                'implementation' => $impl->fresh(),
            ], 502);
        }
    }
}
