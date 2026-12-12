<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Demo fields on clientes
        Schema::table('clientes', function (Blueprint $table) {
            if (!Schema::hasColumn('clientes', 'is_demo')) {
                $table->boolean('is_demo')->default(false)->after('api_enabled');
            }
            if (!Schema::hasColumn('clientes', 'demo_expires_at')) {
                $table->timestamp('demo_expires_at')->nullable()->after('is_demo');
            }
            if (!Schema::hasColumn('clientes', 'demo_email')) {
                $table->string('demo_email', 150)->nullable()->after('demo_expires_at');
            }
            if (!Schema::hasColumn('clientes', 'demo_password')) {
                $table->string('demo_password', 100)->nullable()->after('demo_email');
            }
        });

        // 2. Canonical modules catalog
        if (!Schema::hasTable('modules')) {
            Schema::create('modules', function (Blueprint $table) {
                $table->id();
                $table->string('slug', 80)->unique();
                $table->string('nombre', 120);
                $table->string('origin_suite_slug', 50)->nullable();
                $table->string('categoria', 50)->default('general');
                $table->string('descripcion', 255)->nullable();
                $table->json('requires')->nullable();
                $table->boolean('is_addon')->default(false);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        // 3. Default modules per suite
        if (!Schema::hasTable('suite_module')) {
            Schema::create('suite_module', function (Blueprint $table) {
                $table->foreignId('suite_id')->constrained('suites')->cascadeOnDelete();
                $table->foreignId('module_id')->constrained('modules')->cascadeOnDelete();
                $table->primary(['suite_id', 'module_id']);
            });
        }

        // 4. Per-client module overrides (cross-suite & add-ons)
        if (!Schema::hasTable('cliente_module')) {
            Schema::create('cliente_module', function (Blueprint $table) {
                $table->id();
                $table->foreignId('cliente_id')->constrained('clientes')->cascadeOnDelete();
                $table->foreignId('module_id')->constrained('modules')->cascadeOnDelete();
                $table->boolean('enabled')->default(true);
                $table->boolean('is_addon')->default(false);
                $table->timestamps();
                $table->unique(['cliente_id', 'module_id']);
            });
        }

        // Seed canonical modules
        $now = now();
        $modules = [
            // Core
            ['slug' => 'dashboard',        'nombre' => 'Dashboard',          'origin_suite_slug' => 'core',         'categoria' => 'Core',         'descripcion' => 'Panel principal y KPIs',                 'requires' => null,                              'is_addon' => false],
            ['slug' => 'clientes',         'nombre' => 'Clientes',           'origin_suite_slug' => 'core',         'categoria' => 'Core',         'descripcion' => 'Directorio y CRM basico de clientes',    'requires' => null,                              'is_addon' => false],
            ['slug' => 'facturas',         'nombre' => 'Facturas',           'origin_suite_slug' => 'core',         'categoria' => 'Finanzas',     'descripcion' => 'Emision y control de facturas',          'requires' => json_encode(['clientes']),         'is_addon' => false],
            ['slug' => 'cotizaciones',     'nombre' => 'Cotizaciones',       'origin_suite_slug' => 'core',         'categoria' => 'Ventas',       'descripcion' => 'Presupuestos y propuestas comerciales',  'requires' => json_encode(['clientes']),         'is_addon' => false],
            ['slug' => 'reportes',         'nombre' => 'Reportes',           'origin_suite_slug' => 'core',         'categoria' => 'Analitica',    'descripcion' => 'Reportes operativos y financieros',      'requires' => null,                              'is_addon' => false],

            // Commerce / eCommerce
            ['slug' => 'productos',        'nombre' => 'Productos',          'origin_suite_slug' => 'commerce',     'categoria' => 'Comercio',     'descripcion' => 'Catalogo de productos y precios',        'requires' => null,                              'is_addon' => false],
            ['slug' => 'inventario',       'nombre' => 'Inventario',         'origin_suite_slug' => 'commerce',     'categoria' => 'Comercio',     'descripcion' => 'Control de stock, entradas y salidas',   'requires' => json_encode(['productos']),        'is_addon' => false],
            ['slug' => 'pos',              'nombre' => 'POS (Punto de Venta)','origin_suite_slug' => 'commerce',    'categoria' => 'Comercio',     'descripcion' => 'Caja rapida y ventas en mostrador',      'requires' => json_encode(['productos', 'inventario']), 'is_addon' => false],
            ['slug' => 'compras',          'nombre' => 'Compras',            'origin_suite_slug' => 'commerce',     'categoria' => 'Comercio',     'descripcion' => 'Proveedores y ordenes de compra',        'requires' => json_encode(['productos']),        'is_addon' => false],
            ['slug' => 'pedidos_web',      'nombre' => 'Pedidos Web',        'origin_suite_slug' => 'ecommerce',    'categoria' => 'eCommerce',    'descripcion' => 'Ordenes recibidas desde tienda online',  'requires' => json_encode(['productos', 'clientes']), 'is_addon' => false],

            // Construccion
            ['slug' => 'proyectos',        'nombre' => 'Proyectos',          'origin_suite_slug' => 'construccion', 'categoria' => 'Operaciones',  'descripcion' => 'Gestion de obras y proyectos',           'requires' => json_encode(['clientes']),         'is_addon' => false],
            ['slug' => 'actas',            'nombre' => 'Actas y Contratos',  'origin_suite_slug' => 'construccion', 'categoria' => 'Operaciones',  'descripcion' => 'Actas de entrega y contratos de obra',   'requires' => json_encode(['proyectos']),        'is_addon' => false],

            // Agrimensura
            ['slug' => 'caja',             'nombre' => 'Caja',               'origin_suite_slug' => 'agrimensura',  'categoria' => 'Finanzas',     'descripcion' => 'Control de caja chica y movimientos',    'requires' => null,                              'is_addon' => false],
            ['slug' => 'herramientas_geo', 'nombre' => 'Herramientas Geo',   'origin_suite_slug' => 'agrimensura',  'categoria' => 'Agrimensura',  'descripcion' => 'Levantamientos, planos y coordenadas',   'requires' => json_encode(['proyectos']),        'is_addon' => false],

            // Prestamos
            ['slug' => 'solicitudes',      'nombre' => 'Solicitudes',        'origin_suite_slug' => 'prestamos',    'categoria' => 'Fintech',      'descripcion' => 'Evaluacion de solicitudes de credito',   'requires' => json_encode(['clientes']),         'is_addon' => false],
            ['slug' => 'prestamos',        'nombre' => 'Prestamos',          'origin_suite_slug' => 'prestamos',    'categoria' => 'Fintech',      'descripcion' => 'Cartera, cuotas y amortizacion',         'requires' => json_encode(['clientes']),         'is_addon' => false],
            ['slug' => 'garantias',        'nombre' => 'Garantias',          'origin_suite_slug' => 'prestamos',    'categoria' => 'Fintech',      'descripcion' => 'Registro de garantias y colaterales',    'requires' => json_encode(['prestamos']),        'is_addon' => false],
            ['slug' => 'calculadora',      'nombre' => 'Calculadora',        'origin_suite_slug' => 'prestamos',    'categoria' => 'Fintech',      'descripcion' => 'Simulador de tasas y cuotas',            'requires' => null,                              'is_addon' => false],

            // Gerencia
            ['slug' => 'ventas_gerencia',  'nombre' => 'Ventas (BI)',        'origin_suite_slug' => 'gerencia',     'categoria' => 'Gerencia',     'descripcion' => 'Consolidado y proyeccion de ventas',     'requires' => null,                              'is_addon' => false],
            ['slug' => 'cuentas',          'nombre' => 'Cuentas CxC / CxP',  'origin_suite_slug' => 'gerencia',     'categoria' => 'Finanzas',     'descripcion' => 'Cuentas por cobrar y por pagar',         'requires' => null,                              'is_addon' => false],
            ['slug' => 'alertas',          'nombre' => 'Alertas Gerenciales','origin_suite_slug' => 'gerencia',     'categoria' => 'Gerencia',     'descripcion' => 'Notificaciones automaticas de umbrales', 'requires' => null,                              'is_addon' => false],
            ['slug' => 'metas',            'nombre' => 'Metas y OKRs',       'origin_suite_slug' => 'gerencia',     'categoria' => 'Gerencia',     'descripcion' => 'Objetivos comerciales por equipo',       'requires' => null,                              'is_addon' => false],
            ['slug' => 'empleados',        'nombre' => 'Empleados',          'origin_suite_slug' => 'gerencia',     'categoria' => 'RRHH',         'descripcion' => 'Directorio, comisiones y desempeno',     'requires' => null,                              'is_addon' => false],

            // Booking
            ['slug' => 'reservas',         'nombre' => 'Reservas',           'origin_suite_slug' => 'booking',      'categoria' => 'Booking',      'descripcion' => 'Gestion de reservas y calendarios',      'requires' => json_encode(['clientes']),         'is_addon' => false],
            ['slug' => 'atracciones',      'nombre' => 'Atracciones / Tours','origin_suite_slug' => 'booking',      'categoria' => 'Booking',      'descripcion' => 'Catalogo de tours, servicios y cupos',   'requires' => null,                              'is_addon' => false],
            ['slug' => 'disponibilidad',   'nombre' => 'Disponibilidad',     'origin_suite_slug' => 'booking',      'categoria' => 'Booking',      'descripcion' => 'Horarios, cupos y bloqueos',             'requires' => json_encode(['atracciones']),      'is_addon' => false],
            ['slug' => 'ofertas',          'nombre' => 'Ofertas y Cupones',  'origin_suite_slug' => 'booking',      'categoria' => 'Marketing',    'descripcion' => 'Descuentos y promociones temporales',    'requires' => null,                              'is_addon' => false],

            // Transversal Add-ons
            ['slug' => 'whatsapp_agent',   'nombre' => 'Agente WhatsApp IA', 'origin_suite_slug' => 'addon',        'categoria' => 'Add-ons',      'descripcion' => 'Bot de ventas y soporte conectado al ERP','requires' => null,                             'is_addon' => true],
            ['slug' => 'dgii_ecf',         'nombre' => 'Facturacion e-CF',   'origin_suite_slug' => 'addon',        'categoria' => 'Add-ons',      'descripcion' => 'Comprobantes fiscales electronicos DGII','requires' => json_encode(['facturas']),         'is_addon' => true],
            ['slug' => 'multi_sucursal',   'nombre' => 'Multi-sucursal',     'origin_suite_slug' => 'addon',        'categoria' => 'Add-ons',      'descripcion' => 'Operacion en multiples sedes/almacenes', 'requires' => null,                              'is_addon' => true],
            ['slug' => 'api_webhooks',     'nombre' => 'API y Webhooks',     'origin_suite_slug' => 'addon',        'categoria' => 'Add-ons',      'descripcion' => 'Integraciones externas con API keys',    'requires' => null,                              'is_addon' => true],
        ];

        foreach ($modules as $m) {
            DB::table('modules')->updateOrInsert(
                ['slug' => $m['slug']],
                array_merge($m, ['is_active' => true, 'created_at' => $now, 'updated_at' => $now])
            );
        }

        // Seed default suite -> module mapping
        $suiteMap = [
            'commerce'     => ['dashboard', 'clientes', 'facturas', 'cotizaciones', 'productos', 'inventario', 'pos', 'compras', 'reportes'],
            'ecommerce'    => ['dashboard', 'clientes', 'facturas', 'productos', 'pedidos_web', 'reportes'],
            'construccion' => ['dashboard', 'clientes', 'cotizaciones', 'facturas', 'proyectos', 'actas', 'reportes'],
            'agrimensura'  => ['dashboard', 'clientes', 'proyectos', 'cotizaciones', 'facturas', 'caja', 'herramientas_geo', 'reportes'],
            'prestamos'    => ['dashboard', 'solicitudes', 'prestamos', 'clientes', 'garantias', 'caja', 'calculadora', 'reportes'],
            'gerencia'     => ['dashboard', 'ventas_gerencia', 'cuentas', 'inventario', 'compras', 'alertas', 'metas', 'empleados', 'reportes'],
            'booking'      => ['dashboard', 'reservas', 'clientes', 'atracciones', 'disponibilidad', 'facturas', 'ofertas', 'reportes'],
        ];

        $suitesBySlug  = DB::table('suites')->pluck('id', 'slug');
        $modulesBySlug = DB::table('modules')->pluck('id', 'slug');

        foreach ($suiteMap as $suiteSlug => $modSlugs) {
            $suiteId = $suitesBySlug[$suiteSlug] ?? null;
            if (!$suiteId) continue;
            foreach ($modSlugs as $modSlug) {
                $modId = $modulesBySlug[$modSlug] ?? null;
                if (!$modId) continue;
                DB::table('suite_module')->insertOrIgnore([
                    'suite_id'  => $suiteId,
                    'module_id' => $modId,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cliente_module');
        Schema::dropIfExists('suite_module');
        Schema::dropIfExists('modules');
        Schema::table('clientes', function (Blueprint $table) {
            $table->dropColumn(['is_demo', 'demo_expires_at', 'demo_email', 'demo_password']);
        });
    }
};
