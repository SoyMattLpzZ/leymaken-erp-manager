<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Cliente;
use Illuminate\Http\Request;

class ClienteController extends Controller
{
    public function index()
    {
        return response()->json(
            Cliente::with('suite')->orderBy('nombre')->get()
        );
    }

    public function store(Request $request)
    {
        if ($request->has('slug')) {
            $request->merge([
                'slug' => strtolower(trim((string) $request->input('slug'))),
            ]);
        }

        $data = $request->validate([
            'nombre'   => 'required|string|max:255',
            'slug'     => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:clientes,slug'],
            'email'    => 'nullable|email|max:255',
            'plan'     => 'required|in:starter,pro,enterprise',
            'suite_id' => 'nullable|exists:suites,id',
        ]);

        $data['status']  = 'config';
        $data['db_name'] = 'erp_' . $data['slug'];

        $cliente = Cliente::create($data);

        return response()->json(
            $cliente->load('suite'),
            201
        );
    }

    public function show(int $id)
    {
        return response()->json(
            Cliente::with('suite')->findOrFail($id)
        );
    }

    public function update(Request $request, int $id)
    {
        $cliente = Cliente::findOrFail($id);

        $data = $request->validate([
            'nombre'      => 'sometimes|string|max:255',
            'email'       => 'sometimes|nullable|email',
            'plan'        => 'sometimes|in:starter,pro,enterprise',
            'status'      => 'sometimes|in:activo,trial,config,suspendido',
            'suite_id'    => 'sometimes|nullable|exists:suites,id',
            'api_enabled' => 'sometimes|boolean',
        ]);

        $cliente->update($data);

        return response()->json($cliente->load('suite'));
    }

    public function destroy(int $id)
    {
        Cliente::findOrFail($id)->delete();
        return response()->json(null, 204);
    }
}
