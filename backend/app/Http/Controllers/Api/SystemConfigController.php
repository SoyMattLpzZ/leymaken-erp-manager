<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class SystemConfigController extends Controller
{
    private function getSetting(string $key, ?string $default = null): ?string
    {
        $row = DB::table('system_settings')->where('key', $key)->first();
        return $row ? $row->value : $default;
    }

    private function setSetting(string $key, ?string $value): void
    {
        DB::table('system_settings')->updateOrInsert(
            ['key' => $key],
            ['value' => $value, 'updated_at' => now(), 'created_at' => now()]
        );
    }

    private function ensureBridgeToken(): string
    {
        $token = $this->getSetting('internal_bridge_token');
        if (!$token) {
            $token = 'lk_bridge_' . Str::random(40);
            $this->setSetting('internal_bridge_token', $token);
        }
        return $token;
    }

    public function index()
    {
        $bridgeToken = $this->ensureBridgeToken();
        $admins = User::orderBy('id')->get(['id', 'name', 'email', 'created_at'])
            ->map(fn($u) => [
                'id'         => $u->id,
                'name'       => $u->name,
                'email'      => $u->email,
                'role'       => 'admin',
                'created_at' => $u->created_at,
            ]);

        return response()->json([
            'internal_bridge_token' => $bridgeToken,
            'agent_manager_url'     => $this->getSetting('agent_manager_url', 'https://agents-api.leymaken.com'),
            'agent_manager_token'   => $this->getSetting('agent_manager_token', ''),
            'erp_v2_api_url'        => $this->getSetting('erp_v2_api_url', 'https://apiv2.leymaken.com'),
            'shared_wa_enabled'     => $this->getSetting('shared_wa_enabled', '1') === '1',
            'last_bridge_status'    => $this->getSetting('last_bridge_status', 'unknown'),
            'last_bridge_checked_at'=> $this->getSetting('last_bridge_checked_at'),
            'admins'                => $admins,
        ]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'agent_manager_url'   => 'sometimes|nullable|url|max:300',
            'agent_manager_token' => 'sometimes|nullable|string|max:500',
            'erp_v2_api_url'      => 'sometimes|nullable|url|max:300',
            'shared_wa_enabled'   => 'sometimes|boolean',
        ]);

        if (array_key_exists('agent_manager_url', $data)) {
            $this->setSetting('agent_manager_url', rtrim((string) $data['agent_manager_url'], '/'));
        }
        if (array_key_exists('agent_manager_token', $data)) {
            $this->setSetting('agent_manager_token', (string) $data['agent_manager_token']);
        }
        if (array_key_exists('erp_v2_api_url', $data)) {
            $this->setSetting('erp_v2_api_url', rtrim((string) $data['erp_v2_api_url'], '/'));
        }
        if (array_key_exists('shared_wa_enabled', $data)) {
            $this->setSetting('shared_wa_enabled', $data['shared_wa_enabled'] ? '1' : '0');
        }

        return $this->index();
    }

    public function rotateBridgeToken()
    {
        $token = 'lk_bridge_' . Str::random(40);
        $this->setSetting('internal_bridge_token', $token);

        return response()->json(['internal_bridge_token' => $token]);
    }

    public function testAgentBridge()
    {
        $url   = rtrim((string) $this->getSetting('agent_manager_url', 'https://agents-api.leymaken.com'), '/');
        $token = (string) $this->getSetting('agent_manager_token', '');
        $start = microtime(true);

        try {
            $headers = ['Accept' => 'application/json'];
            if ($token !== '') {
                $headers['X-Internal-Secret'] = $token;
            }
            $resp = Http::timeout(6)->withHeaders($headers)->get($url . '/api/internal/wa/health');
            $ms = (int) round((microtime(true) - $start) * 1000);
            $ok = $resp->successful();

            $this->setSetting('last_bridge_status', $ok ? 'online' : 'offline');
            $this->setSetting('last_bridge_checked_at', now()->toIso8601String());

            return response()->json([
                'ok'         => $ok,
                'http_code'  => $resp->status(),
                'latency_ms' => $ms,
                'body'       => substr(trim($resp->body()), 0, 300),
            ]);
        } catch (\Throwable $e) {
            $ms = (int) round((microtime(true) - $start) * 1000);
            $this->setSetting('last_bridge_status', 'error');
            $this->setSetting('last_bridge_checked_at', now()->toIso8601String());

            return response()->json([
                'ok'         => false,
                'http_code'  => null,
                'latency_ms' => $ms,
                'body'       => substr($e->getMessage(), 0, 300),
            ]);
        }
    }

    public function createAdmin(Request $request)
    {
        $data = $request->validate([
            'name'     => 'required|string|max:120',
            'email'    => 'required|email|max:190|unique:users,email',
            'password' => 'required|string|min:6|max:100',
        ]);

        $user = User::create([
            'name'     => $data['name'],
            'email'    => strtolower(trim($data['email'])),
            'password' => Hash::make($data['password']),
        ]);

        return response()->json([
            'id'         => $user->id,
            'name'       => $user->name,
            'email'      => $user->email,
            'role'       => 'admin',
            'created_at' => $user->created_at,
        ], 201);
    }

    public function deleteAdmin(Request $request, int $id)
    {
        if ($request->user()->id === $id) {
            return response()->json(['message' => 'No puedes eliminar tu propia cuenta.'], 422);
        }
        User::findOrFail($id)->delete();
        return response()->json(null, 204);
    }

    /**
     * Internal Bridge Endpoint: exposes ERP Manager clients to sister systems (Agent Manager)
     * Authenticated via X-Internal-Secret header matching system_settings.internal_bridge_token.
     */
    public function internalClients(Request $request)
    {
        $expected = $this->ensureBridgeToken();
        $provided = (string) $request->header('X-Internal-Secret', '');

        if ($provided === '' || !hash_equals($expected, $provided)) {
            return response()->json(['message' => 'Unauthorized bridge token.'], 401);
        }

        $clients = Cliente::with('suite:id,slug,nombre')
            ->where(fn($q) => $q->where('is_demo', false)->orWhereNull('is_demo'))
            ->orderBy('nombre')
            ->get()
            ->map(fn(Cliente $c) => [
                'id'         => $c->id,
                'nombre'     => $c->nombre,
                'slug'       => $c->slug,
                'email'      => $c->email ?: $c->admin_email,
                'plan'       => $c->plan,
                'status'     => $c->status,
                'suite_slug' => $c->suite?->slug,
                'suite_name' => $c->suite?->nombre,
                'db_name'    => $c->db_name,
                'created_at' => $c->created_at,
            ]);

        return response()->json([
            'source'  => 'leymaken-erp-manager',
            'count'   => $clients->count(),
            'clients' => $clients,
        ]);
    }

    /**
     * Authenticated proxy for ERP Manager UI: fetches clients from Agent Manager
     * so "Nueva empresa" can autocomplete & import existing Agent Manager clients.
     */
    public function agentClients()
    {
        $url   = rtrim((string) $this->getSetting('agent_manager_url', 'https://agents-api.leymaken.com'), '/');
        $token = (string) $this->getSetting('agent_manager_token', '');

        try {
            $headers = ['Accept' => 'application/json'];
            if ($token !== '') {
                $headers['X-Internal-Secret'] = $token;
            }
            $resp = Http::timeout(6)->withHeaders($headers)->get($url . '/api/internal/clients');

            if (!$resp->successful()) {
                return response()->json(['source' => 'agents-manager', 'clients' => [], 'error' => 'HTTP ' . $resp->status()]);
            }
            $json = $resp->json() ?: [];
            return response()->json([
                'source'  => 'agents-manager',
                'clients' => $json['clients'] ?? [],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['source' => 'agents-manager', 'clients' => [], 'error' => $e->getMessage()]);
        }
    }
}
