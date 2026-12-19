<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        // 1. Classify transversal add-ons into clear functional groups
        $addonGroups = [
            'addon_web' => [
                'web_storefront',
                'editor_tienda',
                'pedidos_web',
                'pagos_online',
                'envios_delivery',
                'cupones',
                'resenas',
                'rifas',
                'cms_paginas',
            ],
            'addon_ai' => [
                'whatsapp_agent',
                'notificaciones_auto',
                'alertas',
            ],
            'addon_infra' => [
                'dgii_ecf',
                'multi_sucursal',
                'api_webhooks',
            ],
            'addon_inmobiliaria' => [
                'propiedades',
            ],
        ];

        foreach ($addonGroups as $originSlug => $slugs) {
            DB::table('modules')
                ->whereIn('slug', $slugs)
                ->update([
                    'origin_suite_slug' => $originSlug,
                    'is_addon'          => true,
                    'updated_at'        => $now,
                ]);
        }

        // 2. Add missing executive / BI modules for Gerencia suite
        $gerenciaModules = [
            [
                'slug'              => 'flujo_caja',
                'nombre'            => 'Flujo de Caja / Tesorería',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Finanzas',
                'descripcion'       => 'Proyección de liquidez, cuentas bancarias, ingresos y egresos',
                'requires'          => null,
                'is_addon'          => false,
                'is_active'         => true,
            ],
            [
                'slug'              => 'gastos_operativos',
                'nombre'            => 'Gastos y Centros de Costo',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Finanzas',
                'descripcion'       => 'Control de gastos fijos y variables por sucursal, área o proyecto',
                'requires'          => null,
                'is_addon'          => false,
                'is_active'         => true,
            ],
            [
                'slug'              => 'estado_resultados',
                'nombre'            => 'Estado de Resultados (P&L)',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Gerencia',
                'descripcion'       => 'Utilidad neta, márgenes operativos y rentabilidad por sucursal',
                'requires'          => null,
                'is_addon'          => false,
                'is_active'         => true,
            ],
            [
                'slug'              => 'conciliacion_bancaria',
                'nombre'            => 'Conciliación Bancaria',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Finanzas',
                'descripcion'       => 'Cuadre automático de depósitos, tarjetas y movimientos bancarios',
                'requires'          => json_encode(['flujo_caja']),
                'is_addon'          => false,
                'is_active'         => true,
            ],
            [
                'slug'              => 'aprobaciones',
                'nombre'            => 'Aprobaciones Gerenciales',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Gerencia',
                'descripcion'       => 'Flujos de autorización para compras, descuentos y egresos',
                'requires'          => null,
                'is_addon'          => false,
                'is_active'         => true,
            ],
            [
                'slug'              => 'auditoria_logs',
                'nombre'            => 'Auditoría y Bitácora',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Gerencia',
                'descripcion'       => 'Trazabilidad de anulaciones, cambios de precios y cierres de caja',
                'requires'          => null,
                'is_addon'          => false,
                'is_active'         => true,
            ],
            [
                'slug'              => 'kardex_valoracion',
                'nombre'            => 'Kardex y Valoración',
                'origin_suite_slug' => 'gerencia',
                'categoria'         => 'Gerencia',
                'descripcion'       => 'Costo promedio ponderado, rotación de stock y control de mermas',
                'requires'          => json_encode(['inventario']),
                'is_addon'          => false,
                'is_active'         => true,
            ],
        ];

        foreach ($gerenciaModules as $m) {
            DB::table('modules')->updateOrInsert(
                ['slug' => $m['slug']],
                array_merge($m, ['created_at' => $now, 'updated_at' => $now])
            );
        }

        // 3. Attach new Gerencia modules + missing base modules to Gerencia suite
        $gerenciaSuiteId = DB::table('suites')->where('slug', 'gerencia')->value('id');
        if ($gerenciaSuiteId) {
            $slugsToAttach = [
                'flujo_caja',
                'gastos_operativos',
                'estado_resultados',
                'conciliacion_bancaria',
                'aprobaciones',
                'auditoria_logs',
                'kardex_valoracion',
                'caja',
                'clientes',
                'rrhh',
                'configuracion',
            ];

            $moduleIds = DB::table('modules')->whereIn('slug', $slugsToAttach)->pluck('id');
            foreach ($moduleIds as $moduleId) {
                DB::table('suite_module')->insertOrIgnore([
                    'suite_id'  => $gerenciaSuiteId,
                    'module_id' => $moduleId,
                ]);
            }
        }
    }

    public function down(): void
    {
        // Non-destructive rollback: restore addon origin_suite_slug
        DB::table('modules')
            ->whereIn('origin_suite_slug', ['addon_web', 'addon_ai', 'addon_infra', 'addon_inmobiliaria'])
            ->update(['origin_suite_slug' => 'addon']);
    }
};
