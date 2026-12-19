<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Update dgii_ecf dependency before removing facturas/cotizaciones
        DB::table('modules')
            ->where('slug', 'dgii_ecf')
            ->update([
                'requires'   => json_encode(['reportes']),
                'updated_at' => now(),
            ]);

        // 2. Remove redundant facturas & cotizaciones (handled inside reportes)
        DB::table('modules')->whereIn('slug', ['facturas', 'cotizaciones'])->delete();

        // 3. Upsert missing transversal, storefront & real-estate modules
        $now = now();
        $newModules = [
            [
                'slug'              => 'web_storefront',
                'nombre'            => 'Sitio Web / Storefront',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Tienda Web',
                'descripcion'       => 'Sitio web multi-tenant en Cloudflare (dominio, template, tema y pixeles)',
                'requires'          => null,
                'is_addon'          => true,
                'is_active'         => true,
            ],
            [
                'slug'              => 'whatsapp_agent',
                'nombre'            => 'Agente WhatsApp IA',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Add-ons',
                'descripcion'       => 'Bot de ventas y soporte conectado al ERP y Leymaken Agents',
                'requires'          => null,
                'is_addon'          => true,
                'is_active'         => true,
            ],
            [
                'slug'              => 'pagos_online',
                'nombre'            => 'Pagos Online',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Tienda Web',
                'descripcion'       => 'Pasarelas de pago (Azul, CardNET, Stripe, PayPal) para pedidos y reservas',
                'requires'          => json_encode(['web_storefront']),
                'is_addon'          => true,
                'is_active'         => true,
            ],
            [
                'slug'              => 'envios_delivery',
                'nombre'            => 'Envíos y Delivery',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Tienda Web',
                'descripcion'       => 'Zonas de entrega, tarifas, mensajeros y seguimiento de pedidos web',
                'requires'          => json_encode(['pedidos_web']),
                'is_addon'          => true,
                'is_active'         => true,
            ],
            [
                'slug'              => 'cms_paginas',
                'nombre'            => 'Páginas y Blog (CMS)',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Tienda Web',
                'descripcion'       => 'Páginas informativas, landing corporativa, FAQ, términos y portafolio',
                'requires'          => json_encode(['web_storefront']),
                'is_addon'          => true,
                'is_active'         => true,
            ],
            [
                'slug'              => 'notificaciones_auto',
                'nombre'            => 'Notificaciones Auto',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Transversal',
                'descripcion'       => 'Confirmaciones automáticas por WhatsApp y correo de pedidos y reservas',
                'requires'          => null,
                'is_addon'          => true,
                'is_active'         => true,
            ],
            [
                'slug'              => 'propiedades',
                'nombre'            => 'Propiedades (Inmobiliaria)',
                'origin_suite_slug' => 'addon',
                'categoria'         => 'Inmobiliaria',
                'descripcion'       => 'Catálogo de inmuebles, captaciones y portal inmobiliario',
                'requires'          => json_encode(['clientes']),
                'is_addon'          => true,
                'is_active'         => true,
            ],
        ];

        foreach ($newModules as $m) {
            DB::table('modules')->updateOrInsert(
                ['slug' => $m['slug']],
                array_merge($m, ['created_at' => $now, 'updated_at' => $now])
            );
        }

        // 4. Per-client storefront config table (replaces leymaken-hub storefront registry)
        if (!Schema::hasTable('cliente_storefronts')) {
            Schema::create('cliente_storefronts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('cliente_id')->unique()->constrained('clientes')->cascadeOnDelete();
                $table->string('domain', 190)->nullable()->unique();
                $table->string('template_slug', 50)->default('ecommerce');
                $table->unsignedBigInteger('company_id')->nullable();
                $table->string('api_base', 255)->nullable();
                $table->json('theme')->nullable();
                $table->json('integrations')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cliente_storefronts');
    }
};
