<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ApiKey;
use App\Models\Cliente;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ApiKeyController extends Controller
{
    public function index(int $id)
    {
        $cliente = Cliente::findOrFail($id);
        return response()->json(
            ApiKey::where('cliente_id', $cliente->id)->orderByDesc('created_at')->get()
        );
    }

    public function store(Request $request, int $id)
    {
        $cliente = Cliente::findOrFail($id);

        $data = $request->validate([
            'name'     => 'sometimes|string|max:100',
            'scopes'   => 'sometimes|array',
            'scopes.*' => 'string|max:50',
        ]);

        $plainKey = 'lk_live_' . Str::random(32);
        $prefix   = substr($plainKey, 0, 16);

        $apiKey = ApiKey::create([
            'cliente_id' => $cliente->id,
            'name'       => $data['name'] ?? 'Default',
            'key_hash'   => hash('sha256', $plainKey),
            'key_prefix' => $prefix,
            'scopes'     => $data['scopes'] ?? ['catalog', 'orders', 'clients'],
            'is_active'  => true,
        ]);

        return response()->json([
            'api_key'   => $apiKey,
            'plain_key' => $plainKey,
        ], 201);
    }

    public function destroy(int $id, int $keyId)
    {
        $key = ApiKey::where('cliente_id', $id)->findOrFail($keyId);
        $key->delete();
        return response()->json(null, 204);
    }
}
