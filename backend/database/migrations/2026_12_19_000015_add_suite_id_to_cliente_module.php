<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('cliente_module', 'suite_id')) {
            Schema::table('cliente_module', function (Blueprint $table) {
                $table->unsignedBigInteger('suite_id')->nullable()->after('cliente_id');
                $table->index('suite_id', 'cliente_module_suite_id_index');
            });

            // Backfill existing rows with each client's primary suite_id
            DB::statement('
                UPDATE cliente_module cm
                INNER JOIN clientes c ON c.id = cm.cliente_id
                SET cm.suite_id = c.suite_id
                WHERE cm.suite_id IS NULL
            ');

            // Replace unique (cliente_id, module_id) with (cliente_id, suite_id, module_id)
            try {
                Schema::table('cliente_module', function (Blueprint $table) {
                    $table->dropUnique(['cliente_id', 'module_id']);
                });
            } catch (\Throwable $e) {
                // Index may already have a different name or be absent
            }

            try {
                Schema::table('cliente_module', function (Blueprint $table) {
                    $table->unique(['cliente_id', 'suite_id', 'module_id'], 'cliente_suite_module_unique');
                });
            } catch (\Throwable $e) {
                // Already exists
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('cliente_module', 'suite_id')) {
            try {
                Schema::table('cliente_module', function (Blueprint $table) {
                    $table->dropUnique('cliente_suite_module_unique');
                    $table->dropIndex('cliente_module_suite_id_index');
                    $table->dropColumn('suite_id');
                });
            } catch (\Throwable $e) {
            }
        }
    }
};
