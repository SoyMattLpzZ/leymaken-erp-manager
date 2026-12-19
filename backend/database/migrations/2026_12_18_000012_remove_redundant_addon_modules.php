<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Remove redundant modules already handled in Settings / Alerts / Implementations
        DB::table('modules')
            ->whereIn('slug', ['api_webhooks', 'alertas', 'notificaciones_auto'])
            ->delete();

        // Clarify multi_sucursal lives inside Inventario
        DB::table('modules')
            ->where('slug', 'multi_sucursal')
            ->update([
                'descripcion' => 'Habilita gestión de múltiples almacenes y sucursales dentro del módulo Inventario',
                'updated_at'  => now(),
            ]);
    }

    public function down(): void
    {
        // No-op
    }
};
