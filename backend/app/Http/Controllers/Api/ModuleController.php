<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Module;
use Illuminate\Http\Request;

class ModuleController extends Controller
{
    public function index()
    {
        return response()->json(
            Module::with('suites:id,slug,nombre')
                ->orderBy('origin_suite_slug')
                ->orderBy('nombre')
                ->get()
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
            'nombre'            => 'required|string|max:120',
            'slug'              => ['required', 'string', 'max:80', 'regex:/^[a-z0-9_]+$/', 'unique:modules,slug'],
            'origin_suite_slug' => 'nullable|string|max:50',
            'categoria'         => 'sometimes|string|max:50',
            'descripcion'       => 'nullable|string|max:255',
            'requires'          => 'nullable|array',
            'requires.*'        => 'string|max:80',
            'is_addon'          => 'sometimes|boolean',
            'suite_ids'         => 'sometimes|array',
            'suite_ids.*'       => 'integer|exists:suites,id',
        ]);

        $suiteIds = $data['suite_ids'] ?? [];
        unset($data['suite_ids']);

        $module = Module::create([
            'nombre'            => $data['nombre'],
            'slug'              => $data['slug'],
            'origin_suite_slug' => $data['origin_suite_slug'] ?? 'addon',
            'categoria'         => $data['categoria'] ?? 'General',
            'descripcion'       => $data['descripcion'] ?? null,
            'requires'          => $data['requires'] ?? null,
            'is_addon'          => $data['is_addon'] ?? false,
            'is_active'         => true,
        ]);

        if (!empty($suiteIds)) {
            $module->suites()->sync($suiteIds);
        }

        return response()->json($module->load('suites:id,slug,nombre'), 201);
    }

    public function update(Request $request, int $id)
    {
        $module = Module::findOrFail($id);

        $data = $request->validate([
            'nombre'            => 'sometimes|string|max:120',
            'origin_suite_slug' => 'sometimes|nullable|string|max:50',
            'categoria'         => 'sometimes|string|max:50',
            'descripcion'       => 'sometimes|nullable|string|max:255',
            'requires'          => 'sometimes|nullable|array',
            'requires.*'        => 'string|max:80',
            'is_addon'          => 'sometimes|boolean',
            'is_active'         => 'sometimes|boolean',
        ]);

        $module->update($data);

        return response()->json($module->load('suites:id,slug,nombre'));
    }
}
